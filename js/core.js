(function () {
  'use strict';

  /* ===== Cleanup registry (revoga URLs, destrói docs ao trocar de ferramenta) ===== */
  const cleanups = [];
  function onCleanup(fn) { cleanups.push(fn); }
  function runCleanups() {
    while (cleanups.length) {
      const fn = cleanups.pop();
      try { fn(); } catch (_) { /* ignore */ }
    }
  }

  let counter = 0;
  function uid() { counter += 1; return 'id' + counter + '_' + Date.now().toString(36); }

  /* ===== DOM helpers ===== */
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function button(className, label, onClick, opts = {}) {
    const b = el('button', className, label);
    b.type = 'button';
    if (opts.title) b.title = opts.title;
    if (opts.ariaLabel) b.setAttribute('aria-label', opts.ariaLabel);
    if (onClick) b.addEventListener('click', onClick);
    return b;
  }

  function field(labelText, control, hint) {
    const wrap = el('label', 'field');
    wrap.appendChild(el('span', 'field-label', labelText));
    if (control) wrap.appendChild(control);
    if (hint) wrap.appendChild(el('span', 'note', hint));
    return wrap;
  }

  function textInput({ value = '', placeholder = '', type = 'text', min, max, step } = {}) {
    const input = document.createElement('input');
    input.type = type;
    input.value = value;
    input.placeholder = placeholder;
    if (min !== undefined) input.min = min;
    if (max !== undefined) input.max = max;
    if (step !== undefined) input.step = step;
    input.className = 'input';
    return input;
  }

  function selectInput(options, value) {
    const s = el('select', 'input');
    options.forEach((o) => {
      const op = document.createElement('option');
      op.value = o.value;
      op.textContent = o.label;
      if (o.value === value) op.selected = true;
      s.appendChild(op);
    });
    return s;
  }

  function rangeInput({ min = 5, max = 100, step = 5, value = 15 } = {}) {
    const wrap = el('div', 'range-wrap');
    const input = document.createElement('input');
    input.type = 'range';
    input.min = min;
    input.max = max;
    input.step = step;
    input.value = value;
    input.className = 'range';
    const out = el('output', 'range-out', value + '%');
    input.addEventListener('input', () => { out.textContent = input.value + '%'; });
    wrap.append(input, out);
    return { wrap, input, out };
  }

  /* ===== Formatting ===== */
  function fmtSize(bytes) {
    if (!bytes) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB'];
    const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
    const v = bytes / Math.pow(1024, i);
    const digits = i === 0 ? 0 : v >= 100 ? 0 : v >= 10 ? 1 : 2;
    return v.toFixed(digits) + ' ' + units[i];
  }

  function fmtPages(n) { return n + (n === 1 ? ' página' : ' páginas'); }

  function baseName(name) { return String(name || 'arquivo').replace(/\.[^.]+$/, ''); }

  function sanitizeName(name, fallback = 'documento') {
    const cleaned = String(name || '')
      .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_')
      .trim()
      .replace(/\.+$/, '');
    return cleaned || fallback;
  }

  /* ===== Toasts ===== */
  function toast(message, type = 'info') {
    let host = document.getElementById('toasts');
    if (!host) {
      host = el('div', 'toasts');
      host.id = 'toasts';
      document.body.appendChild(host);
    }
    const t = el('div', 'toast ' + type, message);
    host.appendChild(t);
    requestAnimationFrame(() => t.classList.add('show'));
    const ttl = type === 'error' ? 6500 : 3500;
    setTimeout(() => {
      t.classList.remove('show');
      setTimeout(() => t.remove(), 300);
    }, ttl);
  }

  /* ===== File type validation (não confia só no MIME: alguns sistemas mandam vazio) ===== */
  function isPdfFile(file) {
    return file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
  }

  function isImageFile(file) {
    return /^image\/(png|jpeg|webp)$/i.test(file.type) || /\.(png|jpe?g|webp)$/i.test(file.name);
  }

  /* ===== PDF-lib ===== */
  function friendlyPdfError(err, name) {
    const msg = String((err && (err.name + ' ' + err.message)) || err);
    if (/encrypt/i.test(msg)) {
      return new Error(`"${name}" está protegido por senha e não pode ser processado.`);
    }
    return new Error(`"${name}" não pôde ser lido como PDF válido.`);
  }

  async function loadPdfBytes(bytes, name = 'arquivo') {
    try {
      return await window.PDFLib.PDFDocument.load(bytes);
    } catch (err) {
      throw friendlyPdfError(err, name);
    }
  }

  async function loadPdf(file) {
    const bytes = await file.arrayBuffer();
    return loadPdfBytes(bytes, file.name);
  }

  /* ===== pdf.js (miniaturas / prévia / conversão em imagem) ===== */
  function configurePdfJs() {
    if (window.pdfjsLib) {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('vendor/pdf.worker.min.js', document.baseURI).href;
    }
  }

  async function openPdfJs(file) {
    if (!window.pdfjsLib) throw new Error('Biblioteca de leitura de PDF não carregou.');
    const bytes = new Uint8Array(await file.arrayBuffer());
    try {
      return await window.pdfjsLib.getDocument({ data: bytes }).promise;
    } catch (err) {
      if (err && err.name === 'PasswordException') {
        throw new Error(`"${file.name}" está protegido por senha e não pode ser processado.`);
      }
      throw friendlyPdfError(err, file.name);
    }
  }

  /* ===== Object URLs / downloads / zip ===== */
  function objectUrl(blob) {
    const url = URL.createObjectURL(blob);
    onCleanup(() => URL.revokeObjectURL(url));
    return url;
  }

  function revokeUrl(url) {
    if (url) URL.revokeObjectURL(url);
  }

  function triggerDownload(url, filename) {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  async function zipBlobs(entries) {
    const zip = new window.JSZip();
    entries.forEach(({ name, blob }) => zip.file(name, blob));
    return zip.generateAsync({ type: 'blob' });
  }

  /* ===== Intervalos de páginas ===== */
  function parsePageRanges(input, total) {
    const str = String(input || '').trim();
    if (!str) return { error: 'Digite pelo menos um intervalo de páginas (ex.: 1-3, 5).' };
    const tokens = str.split(/[,;]/).map((t) => t.trim()).filter(Boolean);
    if (!tokens.length) return { error: 'Digite pelo menos um intervalo de páginas (ex.: 1-3, 5).' };
    const parts = [];
    for (const token of tokens) {
      const m = /^(\d+)\s*(?:-\s*(\d+))?$/.exec(token);
      if (!m) return { error: `Intervalo inválido: "${token}". Use algo como 1-3, 5, 7-9.` };
      const a = parseInt(m[1], 10);
      const b = m[2] ? parseInt(m[2], 10) : a;
      if (a > b) return { error: `Intervalo invertido: "${token}".` };
      if (a < 1 || b > total) {
        return { error: `As páginas devem estar entre 1 e ${total}.` };
      }
      const arr = [];
      for (let i = a; i <= b; i += 1) arr.push(i - 1);
      parts.push(arr);
    }
    return { parts };
  }

  function parsePageSet(input, total) {
    const str = String(input || '').trim();
    if (!str) {
      const pages = [];
      for (let i = 0; i < total; i += 1) pages.push(i);
      return { pages };
    }
    const res = parsePageRanges(str, total);
    if (res.error) return res;
    const pages = Array.from(new Set(res.parts.flat())).sort((a, b) => a - b);
    return { pages };
  }

  /* ===== Dropzone acessível ===== */
  const UPLOAD_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/></svg>';

  function createDropzone({ accept, multiple = false, title, hint, onFiles }) {
    const dz = el('div', 'dropzone');
    dz.tabIndex = 0;
    dz.setAttribute('role', 'button');
    dz.setAttribute('aria-label', title + '. Clique ou pressione Enter para selecionar arquivos, ou arraste aqui.');

    const icon = el('div', 'dz-icon');
    icon.innerHTML = UPLOAD_ICON;
    const h = el('p', 'dz-title', title);
    const hintEl = el('p', 'dz-hint', hint || '');
    const fakeBtn = el('span', 'btn btn-soft dz-btn', 'Selecionar arquivos');

    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.multiple = multiple;
    input.hidden = true;

    dz.append(icon, h, hintEl, fakeBtn, input);

    const open = () => input.click();
    dz.addEventListener('click', open);
    dz.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        open();
      }
    });
    input.addEventListener('change', () => {
      const files = Array.from(input.files || []);
      input.value = '';
      if (files.length) onFiles(files);
    });
    ['dragenter', 'dragover'].forEach((ev) => {
      dz.addEventListener(ev, (e) => {
        e.preventDefault();
        e.stopPropagation();
        dz.classList.add('dragover');
      });
    });
    ['dragleave', 'dragend'].forEach((ev) => {
      dz.addEventListener(ev, (e) => {
        e.preventDefault();
        if (!dz.contains(e.relatedTarget)) dz.classList.remove('dragover');
      });
    });
    dz.addEventListener('drop', (e) => {
      e.preventDefault();
      e.stopPropagation();
      dz.classList.remove('dragover');
      const files = Array.from((e.dataTransfer && e.dataTransfer.files) || []);
      if (files.length) onFiles(files);
    });

    return { node: dz, open };
  }

  /* ===== Reordenar por arrastar (desktop); setas continuam no mobile ===== */
  function enableDragReorder(container, itemSelector, onMove) {
    let fromIndex = null;

    container.addEventListener('dragstart', (e) => {
      const item = e.target.closest(itemSelector);
      if (!item || !container.contains(item)) return;
      fromIndex = Number(item.dataset.index);
      item.classList.add('dragging');
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        try { e.dataTransfer.setData('text/plain', String(fromIndex)); } catch (_) { /* ignore */ }
      }
    });

    container.addEventListener('dragover', (e) => {
      if (fromIndex === null) return;
      const item = e.target.closest(itemSelector);
      if (!item || !container.contains(item)) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      container.querySelectorAll(itemSelector + '.drag-over').forEach((n) => {
        if (n !== item) n.classList.remove('drag-over');
      });
      if (Number(item.dataset.index) !== fromIndex) item.classList.add('drag-over');
    });

    container.addEventListener('drop', (e) => {
      if (fromIndex === null) return;
      const item = e.target.closest(itemSelector);
      if (!item) return;
      e.preventDefault();
      const to = Number(item.dataset.index);
      item.classList.remove('drag-over');
      const from = fromIndex;
      fromIndex = null;
      if (!Number.isNaN(to) && to !== from) onMove(from, to);
    });

    container.addEventListener('dragend', () => {
      fromIndex = null;
      container.querySelectorAll('.dragging, .drag-over').forEach((n) => {
        n.classList.remove('dragging', 'drag-over');
      });
    });
  }

  function moveItem(arr, from, to) {
    if (from === to || from < 0 || to < 0 || from >= arr.length || to >= arr.length) return arr;
    const [item] = arr.splice(from, 1);
    arr.splice(to, 0, item);
    return arr;
  }

  /* ===== Misc ===== */
  function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }
  function nextFrame() { return new Promise((r) => setTimeout(r, 0)); }

  function hexToRgb01(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').trim());
    if (!m) return [0.88, 0.12, 0.28];
    const n = parseInt(m[1], 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  configurePdfJs();

  window.PF = {
    el, button, field, textInput, selectInput, rangeInput,
    uid, fmtSize, fmtPages, baseName, sanitizeName, toast,
    isPdfFile, isImageFile, loadPdf, loadPdfBytes, openPdfJs, configurePdfJs,
    objectUrl, revokeUrl, triggerDownload, zipBlobs,
    parsePageRanges, parsePageSet, hexToRgb01,
    createDropzone, enableDragReorder, moveItem,
    sleep, nextFrame, onCleanup, runCleanups,
    TOOLS: []
  };
})();
