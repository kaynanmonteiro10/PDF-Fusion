(function () {
  'use strict';

  const P = window.PF;
  const { el, button, field, textInput, selectInput, toast, fmtSize, fmtPages, uid, makeProgress, makeResultBox, setBusy, makeInfoRow, svg, extractPdfLines, canvasToJpegBytes, wrapText } = P;

  const PDF = () => window.PDFLib;
  const A4 = { w: 595.28, h: 841.89 };

  /* ===== Helpers ===== */
  const scriptCache = {};
  function loadScript(src) {
    if (scriptCache[src]) return scriptCache[src];
    scriptCache[src] = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = () => resolve();
      s.onerror = () => {
        delete scriptCache[src];
        reject(new Error('Não foi possível carregar um componente necessário. Verifique a conexão e tente novamente.'));
      };
      document.head.appendChild(s);
    });
    return scriptCache[src];
  }
  const vendor = (p) => new URL('vendor/' + p, document.baseURI).href;

  function downloadBytes(bytes, name, type) {
    const blob = new Blob([bytes], { type: type || 'application/pdf' });
    const url = P.objectUrl(blob);
    P.triggerDownload(url, name);
    return { blob, url };
  }

  function canvasToPngBytes(canvas) {
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (!blob) { reject(new Error('Não foi possível gerar a imagem.')); return; }
        blob.arrayBuffer().then((ab) => resolve(new Uint8Array(ab))).catch(reject);
      }, 'image/png');
    });
  }

  async function renderPageCanvas(doc, pageNum, scale) {
    const page = await doc.getPage(pageNum);
    const vp = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(vp.width));
    canvas.height = Math.max(1, Math.floor(vp.height));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport: vp }).promise;
    return { canvas, page, vp, vp1: page.getViewport({ scale: 1 }) };
  }

  async function imageFileToCanvas(file, maxSide = 1900) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((resolve, reject) => {
        const i = new Image();
        i.onload = () => resolve(i);
        i.onerror = () => reject(new Error(`Não foi possível abrir a imagem "${file.name}".`));
        i.src = url;
      });
      const iw = img.naturalWidth || img.width || 1;
      const ih = img.naturalHeight || img.height || 1;
      const scale = Math.min(1, maxSide / Math.max(iw, ih));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(iw * scale));
      c.height = Math.max(1, Math.round(ih * scale));
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      return c;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function makeCheck(label, checked) {
    const wrap = el('label', 'check-field');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = !!checked;
    wrap.append(input, document.createTextNode(label));
    return { wrap, input };
  }

  function uidNum(v) { return Math.round(v * 1000) / 1000; }

  /* ===== 17. REMOVER PÁGINAS ===== */
  function mountRemovePages(panel) {
    let source = null;
    let busy = false;

    const dz = P.createDropzone({
      accept: '.pdf,application/pdf',
      title: 'Arraste o PDF para remover páginas',
      hint: 'ou clique para selecionar um arquivo',
      onFiles: loadFile
    });

    const setup = el('div', 'hidden');
    const info = makeInfoRow();
    info.actions.appendChild(button('btn btn-sm btn-ghost', 'Trocar arquivo', resetSetup));
    const pagesInput = textInput({ placeholder: 'Ex.: 2, 5-7' });
    const options = el('div', 'options-grid');
    options.append(field('Páginas para remover', pagesInput, 'Use vírgulas e hífens. As demais páginas continuam na ordem original.'));
    const actions = el('div', 'actions-row');
    const applyBtn = button('btn btn-primary btn-lg', 'Remover páginas', start);
    actions.appendChild(applyBtn);
    setup.append(info.row, options, actions);

    const prog = makeProgress();
    const result = makeResultBox();
    panel.append(dz.node, setup, prog.wrap, result.box);

    async function loadFile(files) {
      const file = files[0];
      if (!file) return;
      if (!P.isPdfFile(file)) { toast('Selecione um arquivo PDF.', 'error'); return; }
      try {
        const doc = await P.loadPdf(file);
        source = { file, pages: doc.getPageCount() };
        info.name.textContent = file.name;
        info.sub.textContent = `${fmtSize(file.size)} · ${fmtPages(source.pages)}`;
        pagesInput.value = '';
        dz.node.classList.add('hidden');
        setup.classList.remove('hidden');
        result.hide();
        prog.hide();
      } catch (err) {
        toast(err.message, 'error');
      }
    }

    function resetSetup() {
      source = null;
      setup.classList.add('hidden');
      dz.node.classList.remove('hidden');
      result.hide();
      prog.hide();
    }

    async function start() {
      if (!source || busy) return;
      const parsed = P.parsePageSet(pagesInput.value, source.pages);
      if (parsed.error) { toast(parsed.error, 'error'); pagesInput.focus(); return; }
      if (!pagesInput.value.trim()) { toast('Informe quais páginas deseja remover.', 'error'); pagesInput.focus(); return; }
      const removed = new Set(parsed.pages);
      if (removed.size >= source.pages) { toast('Você não pode remover todas as páginas do PDF.', 'error'); return; }
      busy = true;
      setBusy(applyBtn, true, 'Remover páginas', 'Removendo...');
      prog.show(25, 'Removendo páginas...');
      result.hide();
      result.actions.innerHTML = '';
      try {
        const src = await P.loadPdf(source.file);
        const out = await PDF().PDFDocument.create();
        const keep = src.getPageIndices().filter((i) => !removed.has(i));
        const copied = await out.copyPages(src, keep);
        copied.forEach((p) => out.addPage(p));
        prog.show(80, 'Montando o novo PDF...');
        const bytes = await out.save();
        const base = P.sanitizeName(P.baseName(source.file.name), 'documento');
        const fileName = `${base}_sem_paginas.pdf`;
        const { blob, url } = downloadBytes(bytes, fileName);
        prog.hide();
        result.actions.append(button('btn btn-primary', 'Baixar novamente', () => P.triggerDownload(url, fileName)));
        result.show('Páginas removidas!', `${fmtPages(removed.size)} removidas · ${fmtPages(keep.length)} restantes · ${fmtSize(blob.size)}`);
      } catch (err) {
        console.error(err);
        prog.hide();
        toast(err.message || 'Erro ao remover páginas.', 'error');
      } finally {
        busy = false;
        setBusy(applyBtn, false, 'Remover páginas');
      }
    }
  }

  /* ===== 18. EXTRAIR PÁGINAS ===== */
  function mountExtractPages(panel) {
    let source = null;
    let busy = false;

    const dz = P.createDropzone({
      accept: '.pdf,application/pdf',
      title: 'Arraste o PDF para extrair páginas',
      hint: 'ou clique para selecionar um arquivo',
      onFiles: loadFile
    });

    const setup = el('div', 'hidden');
    const info = makeInfoRow();
    info.actions.appendChild(button('btn btn-sm btn-ghost', 'Trocar arquivo', resetSetup));
    const pagesInput = textInput({ placeholder: 'Ex.: 1-3, 8' });
    const modeSel = selectInput([
      { value: 'single', label: 'Um único PDF com as páginas escolhidas' },
      { value: 'each', label: 'Um PDF por página (arquivo ZIP)' }
    ], 'single');
    const options = el('div', 'options-grid');
    options.append(
      field('Páginas para extrair', pagesInput, 'Use vírgulas e hífens. A ordem escolhida é respeitada.'),
      field('Formato de saída', modeSel)
    );
    const actions = el('div', 'actions-row');
    const applyBtn = button('btn btn-primary btn-lg', 'Extrair páginas', start);
    actions.appendChild(applyBtn);
    setup.append(info.row, options, actions);

    const prog = makeProgress();
    const result = makeResultBox();
    panel.append(dz.node, setup, prog.wrap, result.box);

    async function loadFile(files) {
      const file = files[0];
      if (!file) return;
      if (!P.isPdfFile(file)) { toast('Selecione um arquivo PDF.', 'error'); return; }
      try {
        const doc = await P.loadPdf(file);
        source = { file, pages: doc.getPageCount() };
        info.name.textContent = file.name;
        info.sub.textContent = `${fmtSize(file.size)} · ${fmtPages(source.pages)}`;
        pagesInput.value = '';
        modeSel.value = 'single';
        dz.node.classList.add('hidden');
        setup.classList.remove('hidden');
        result.hide();
        prog.hide();
      } catch (err) {
        toast(err.message, 'error');
      }
    }

    function resetSetup() {
      source = null;
      setup.classList.add('hidden');
      dz.node.classList.remove('hidden');
      result.hide();
      prog.hide();
    }

    async function buildPdfFor(indices, srcDoc) {
      const out = await PDF().PDFDocument.create();
      const copied = await out.copyPages(srcDoc, indices);
      copied.forEach((p) => out.addPage(p));
      return out.save();
    }

    async function start() {
      if (!source || busy) return;
      if (!pagesInput.value.trim()) { toast('Informe ao menos uma página para extrair (ex.: 1-3).', 'error'); pagesInput.focus(); return; }
      const parsed = P.parsePageSet(pagesInput.value, source.pages);
      if (parsed.error) { toast(parsed.error, 'error'); pagesInput.focus(); return; }
      const list = P.parsePageRanges(pagesInput.value, source.pages).parts.flat();
      busy = true;
      setBusy(applyBtn, true, 'Extrair páginas', 'Extraindo...');
      prog.show(20, 'Extraindo páginas...');
      result.hide();
      result.actions.innerHTML = '';
      try {
        const src = await P.loadPdf(source.file);
        const base = P.sanitizeName(P.baseName(source.file.name), 'documento');
        if (modeSel.value === 'each') {
          const entries = [];
          for (let i = 0; i < list.length; i += 1) {
            prog.show(15 + Math.round((i / list.length) * 70), `Montando página ${i + 1} de ${list.length}...`);
            const bytes = await buildPdfFor([list[i]], src);
            entries.push({ name: `${base}_pagina_${String(list[i] + 1).padStart(2, '0')}.pdf`, blob: new Blob([bytes], { type: 'application/pdf' }) });
          }
          prog.show(90, 'Compactando em ZIP...');
          const zip = await P.zipBlobs(entries);
          const url = P.objectUrl(zip);
          const fileName = `${base}_paginas.zip`;
          P.triggerDownload(url, fileName);
          prog.hide();
          result.actions.append(button('btn btn-primary', 'Baixar novamente', () => P.triggerDownload(url, fileName)));
          result.show('Páginas extraídas!', `${list.length} arquivos PDF em um ZIP · ${fmtSize(zip.size)}`);
        } else {
          const bytes = await buildPdfFor(list, src);
          prog.show(85, 'Finalizando...');
          const fileName = `${base}_paginas_extraidas.pdf`;
          const { blob, url } = downloadBytes(bytes, fileName);
          prog.hide();
          result.actions.append(button('btn btn-primary', 'Baixar novamente', () => P.triggerDownload(url, fileName)));
          result.show('Páginas extraídas!', `${fmtPages(list.length)} em um novo PDF · ${fmtSize(blob.size)}`);
        }
      } catch (err) {
        console.error(err);
        prog.hide();
        toast(err.message || 'Erro ao extrair páginas.', 'error');
      } finally {
        busy = false;
        setBusy(applyBtn, false, 'Extrair páginas');
      }
    }
  }

  /* ===== 19. HTML PARA PDF ===== */
  function mountHtmlToPdf(panel) {
    let sourceFile = null;
    let busy = false;

    const dz = P.createDropzone({
      accept: '.html,.htm,text/html',
      title: 'Arraste um arquivo HTML',
      hint: 'ou clique para selecionar — você também pode colar o código abaixo',
      onFiles: loadFile
    });

    const setup = el('div', 'hidden');
    const info = makeInfoRow();
    info.actions.appendChild(button('btn btn-sm btn-ghost', 'Remover arquivo', () => {
      sourceFile = null;
      info.row.classList.add('hidden');
      codeInput.value = '';
    }));
    info.row.classList.add('hidden');

    const codeInput = document.createElement('textarea');
    codeInput.className = 'input';
    codeInput.rows = 9;
    codeInput.spellcheck = false;
    codeInput.placeholder = '<h1>Meu documento</h1>\n<p>Cole aqui o HTML ou carregue um arquivo .html.</p>';
    codeInput.style.marginTop = '14px';
    codeInput.style.width = '100%';

    const options = el('div', 'options-grid');
    const nameInput = textInput({ value: 'pagina_html', placeholder: 'pagina_html' });
    options.append(
      field('Código HTML', codeInput, 'Scripts não são executados. Imagens e fontes externas (por URL) podem não aparecer; prefira estilos no próprio HTML.'),
      field('Nome do arquivo', nameInput)
    );
    codeInput.closest('.field').classList.add('span-2');

    const actions = el('div', 'actions-row');
    const goBtn = button('btn btn-primary btn-lg', 'Converter para PDF', start);
    actions.appendChild(goBtn);
    setup.append(info.row, options, actions);

    const prog = makeProgress();
    const result = makeResultBox();
    panel.append(dz.node, setup, prog.wrap, result.box);

    dz.node.addEventListener('click', () => {
      // o clique também abre o seletor; o setup continua visível para colar código
      setTimeout(() => { if (!sourceFile) setup.classList.remove('hidden'); }, 0);
    });
    dz.node.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') setTimeout(() => { if (!sourceFile) setup.classList.remove('hidden'); }, 0);
    });

    async function loadFile(files) {
      const file = files[0];
      if (!file) return;
      const okExt = /\.(html?|htm)$/i.test(file.name) || file.type === 'text/html';
      if (!okExt) { toast('Selecione um arquivo .html ou .htm.', 'error'); return; }
      try {
        const text = await file.text();
        sourceFile = file;
        info.name.textContent = file.name;
        info.sub.textContent = `${fmtSize(file.size)} · HTML`;
        info.row.classList.remove('hidden');
        codeInput.value = text;
        nameInput.value = P.baseName(file.name).replace(/[^\w\-À-ÿ ]+/g, '').trim() || 'pagina_html';
        setup.classList.remove('hidden');
        result.hide();
        prog.hide();
      } catch (err) {
        toast(err.message || 'Não foi possível ler o arquivo.', 'error');
      }
    }

    async function start() {
      if (busy) return;
      const html = codeInput.value.trim();
      if (!html) { toast('Cole o código HTML ou carregue um arquivo .html.', 'error'); codeInput.focus(); return; }
      busy = true;
      setBusy(goBtn, true, 'Converter para PDF', 'Convertendo...');
      prog.show(12, 'Preparando a página...');
      result.hide();
      result.actions.innerHTML = '';
      let iframe = null;
      try {
        await loadScript(vendor('html2canvas.min.js'));
        prog.show(28, 'Renderizando o HTML...');
        await P.sleep(30);
        iframe = document.createElement('iframe');
        iframe.setAttribute('sandbox', 'allow-same-origin');
        iframe.setAttribute('aria-hidden', 'true');
        iframe.style.cssText = 'position:fixed;left:-20000px;top:0;width:794px;height:1123px;border:0;background:#fff;';
        document.body.appendChild(iframe);
        const idoc = iframe.contentDocument;
        idoc.open();
        idoc.write('<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><style>html,body{margin:0;padding:32px;background:#ffffff;color:#111111;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;font-size:14px;line-height:1.5}img{max-width:100%;height:auto}table{border-collapse:collapse}td,th{padding:4px 8px}</style></head><body>' + html + '</body></html>');
        idoc.close();
        await P.sleep(120);
        const docH = Math.min(16000, Math.max(200, idoc.documentElement.scrollHeight || 0, idoc.body.scrollHeight || 0));
        iframe.style.height = `${docH}px`;
        await P.sleep(40);
        prog.show(48, 'Capturando a página...');
        const canvas = await window.html2canvas(idoc.body, {
          backgroundColor: '#ffffff',
          scale: 1.5,
          width: 794,
          height: docH,
          windowWidth: 794,
          windowHeight: docH,
          logging: false,
          useCORS: false
        });
        iframe.remove();
        iframe = null;
        prog.show(72, 'Montando as páginas A4...');
        const sliceH = Math.round(canvas.width * (A4.h / A4.w));
        const out = await PDF().PDFDocument.create();
        let count = 0;
        for (let y = 0; y < canvas.height; y += sliceH) {
          const hSlice = Math.min(sliceH, canvas.height - y);
          const slice = document.createElement('canvas');
          slice.width = canvas.width;
          slice.height = sliceH;
          const sctx = slice.getContext('2d');
          sctx.fillStyle = '#ffffff';
          sctx.fillRect(0, 0, slice.width, slice.height);
          sctx.drawImage(canvas, 0, y, canvas.width, hSlice, 0, 0, canvas.width, hSlice);
          const jpg = await canvasToJpegBytes(slice, 0.9);
          const img = await out.embedJpg(jpg);
          const page = out.addPage([A4.w, A4.h]);
          page.drawImage(img, { x: 0, y: 0, width: A4.w, height: A4.h });
          count += 1;
          prog.show(72 + Math.round((count / Math.ceil(canvas.height / sliceH)) * 22), 'Montando as páginas A4...');
          await P.sleep(0);
        }
        const bytes = await out.save();
        const name = P.sanitizeName(nameInput.value || P.baseName(sourceFile ? sourceFile.name : 'pagina_html'), 'pagina_html');
        const fileName = `${name}.pdf`;
        const { blob, url } = downloadBytes(bytes, fileName);
        prog.hide();
        result.actions.append(button('btn btn-primary', 'Baixar novamente', () => P.triggerDownload(url, fileName)));
        result.show('PDF gerado!', `${fmtPages(count)} A4 · ${fmtSize(blob.size)}`);
      } catch (err) {
        console.error(err);
        if (iframe) { try { iframe.remove(); } catch (_) { /* ignore */ } }
        prog.hide();
        toast(err.message || 'Não foi possível converter o HTML.', 'error');
      } finally {
        busy = false;
        setBusy(goBtn, false, 'Converter para PDF');
      }
    }
  }

  /* ===== 20. ESCANEAR PARA PDF ===== */
  function mountScanToPdf(panel) {
    const shots = [];
    let stream = null;
    let busy = false;

    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/png,image/jpeg,image/webp,image/*';
    fileInput.multiple = true;
    fileInput.hidden = true;

    const camBtn = button('btn btn-soft', 'Abrir câmera', toggleCamera);
    const filesBtn = button('btn btn-ghost', 'Enviar fotos do documento', () => fileInput.click());
    const filterSel = selectInput([
      { value: 'original', label: 'Foto original' },
      { value: 'doc', label: 'Documento (realça o texto)' }
    ], 'original');
    const filterField = field('Filtro ao capturar', filterSel);

    const bar = el('div', 'organizer-bar');
    bar.append(camBtn, filesBtn, filterField);

    const stage = el('div', 'scan-stage');
    const video = document.createElement('video');
    video.className = 'no-mirror hidden';
    video.playsInline = true;
    video.muted = true;
    video.setAttribute('playsinline', '');
    const offline = el('div', 'scan-offline', 'Abra a câmera para fotografar as páginas ou envie fotos do documento. As imagens ficam organizadas abaixo, na ordem de captura.');
    stage.append(video, offline);

    const captureRow = el('div', 'actions-row');
    const captureBtn = button('btn btn-primary', 'Capturar página', captureFrame);
    captureBtn.disabled = true;
    const clearBtn = button('btn btn-ghost btn-sm', 'Limpar tudo', () => {
      shots.length = 0;
      renderShots();
    });
    captureRow.append(captureBtn, clearBtn);

    const shotsWrap = el('div', 'scan-shots');
    const goRow = el('div', 'actions-row');
    const goBtn = button('btn btn-primary btn-lg', 'Gerar PDF', generate);
    goBtn.disabled = true;
    goRow.appendChild(goBtn);

    const prog = makeProgress();
    const result = makeResultBox();
    panel.append(bar, stage, captureRow, shotsWrap, goRow, prog.wrap, result.box, fileInput);

    fileInput.addEventListener('change', async () => {
      const files = Array.from(fileInput.files || []);
      fileInput.value = '';
      for (const f of files) {
        if (!P.isImageFile(f) && !/^image\//.test(f.type)) { toast(`"${f.name}" não é uma imagem suportada.`, 'error'); continue; }
        try {
          const canvas = await imageFileToCanvas(f, 1700);
          shots.push({ canvas });
        } catch (err) {
          toast(err.message, 'error');
        }
      }
      renderShots();
    });

    function applyFilter(ctx) {
      if (filterSel.value === 'doc') ctx.filter = 'grayscale(1) contrast(1.28) brightness(1.06)';
    }

    function captureFrame() {
      if (!stream || !video.videoWidth || !video.videoHeight) { toast('A câmera ainda não está pronta.', 'error'); return; }
      const vw = video.videoWidth;
      const vh = video.videoHeight;
      const scale = Math.min(1, 1700 / Math.max(vw, vh));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(vw * scale));
      c.height = Math.max(1, Math.round(vh * scale));
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, c.width, c.height);
      applyFilter(ctx);
      ctx.drawImage(video, 0, 0, c.width, c.height);
      ctx.filter = 'none';
      shots.push({ canvas: c });
      renderShots();
    }

    function renderShots() {
      shotsWrap.innerHTML = '';
      shots.forEach((shot, idx) => {
        const card = el('div', 'scan-shot');
        card.style.setProperty('--i', String(Math.min(idx, 10)));
        const img = document.createElement('img');
        img.alt = `Página capturada ${idx + 1}`;
        img.src = shot.canvas.toDataURL('image/jpeg', 0.72);
        const tools = el('div', 'row-actions');
        const prev = button('mini-btn', '‹', () => { P.moveItem(shots, idx, idx - 1); renderShots(); }, { ariaLabel: 'Mover para antes' });
        prev.disabled = idx === 0;
        const next = button('mini-btn', '›', () => { P.moveItem(shots, idx, idx + 1); renderShots(); }, { ariaLabel: 'Mover para depois' });
        next.disabled = idx === shots.length - 1;
        const del = button('mini-btn danger', '✕', () => { shots.splice(idx, 1); renderShots(); }, { ariaLabel: 'Remover página' });
        tools.append(prev, next, del);
        card.append(img, tools);
        shotsWrap.append(card);
      });
      goBtn.disabled = !shots.length || busy;
    }

    async function startCamera() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        offline.textContent = 'Câmera não disponível neste navegador. Use "Enviar fotos do documento" para adicionar imagens.';
        toast('Câmera não disponível neste dispositivo.', 'error');
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
        video.srcObject = stream;
        video.classList.remove('hidden');
        offline.classList.add('hidden');
        await video.play().catch(() => { /* alguns navegadores exigem novo toque */ });
        camBtn.textContent = 'Fechar câmera';
        captureBtn.disabled = false;
      } catch (err) {
        stream = null;
        offline.textContent = 'Não foi possível acessar a câmera. Verifique a permissão do navegador ou use "Enviar fotos do documento".';
        toast('Não foi possível acessar a câmera.', 'error');
      }
    }

    function stopCamera() {
      if (stream) {
        stream.getTracks().forEach((t) => { try { t.stop(); } catch (_) { /* ignore */ } });
        stream = null;
      }
      video.srcObject = null;
      video.classList.add('hidden');
      offline.classList.remove('hidden');
      camBtn.textContent = 'Abrir câmera';
      captureBtn.disabled = true;
    }

    function toggleCamera() {
      if (stream) stopCamera();
      else startCamera();
    }

    P.onCleanup(stopCamera);

    async function generate() {
      if (busy || !shots.length) return;
      busy = true;
      setBusy(goBtn, true, 'Gerar PDF', 'Gerando PDF...');
      prog.show(10, 'Montando o PDF...');
      result.hide();
      result.actions.innerHTML = '';
      try {
        const out = await PDF().PDFDocument.create();
        const maxW = A4.w - 36;
        const maxH = A4.h - 36;
        for (let i = 0; i < shots.length; i += 1) {
          const c = shots[i].canvas;
          const jpg = await canvasToJpegBytes(c, 0.86);
          const img = await out.embedJpg(jpg);
          const page = out.addPage([A4.w, A4.h]);
          const s = Math.min(maxW / c.width, maxH / c.height);
          const w = c.width * s;
          const h = c.height * s;
          page.drawImage(img, { x: (A4.w - w) / 2, y: (A4.h - h) / 2, width: w, height: h });
          prog.show(10 + Math.round(((i + 1) / shots.length) * 80), `Montando o PDF (${i + 1}/${shots.length})...`);
          await P.sleep(0);
        }
        const bytes = await out.save();
        const fileName = 'digitalizacao.pdf';
        const { blob, url } = downloadBytes(bytes, fileName);
        prog.hide();
        result.actions.append(button('btn btn-primary', 'Baixar novamente', () => P.triggerDownload(url, fileName)));
        result.show('PDF digitalizado!', `${fmtPages(shots.length)} · ${fmtSize(blob.size)}`);
      } catch (err) {
        console.error(err);
        prog.hide();
        toast(err.message || 'Erro ao gerar o PDF.', 'error');
      } finally {
        busy = false;
        setBusy(goBtn, false, 'Gerar PDF');
        goBtn.disabled = !shots.length;
      }
    }
  }

  /* ===== 21. REPARAR PDF ===== */
  function mountRepairPdf(panel) {
    let source = null;
    let busy = false;

    const dz = P.createDropzone({
      accept: '.pdf,application/pdf',
      title: 'Arraste o PDF com problemas',
      hint: 'ou clique para selecionar um arquivo',
      onFiles: loadFile
    });

    const setup = el('div', 'hidden');
    const info = makeInfoRow();
    info.actions.appendChild(button('btn btn-sm btn-ghost', 'Trocar arquivo', resetSetup));
    const note = el('p', 'summary-bar', 'O PDF é reconstruído página por página. Se a estrutura do arquivo estiver muito danificada, as páginas são recriadas como imagem (o texto deixa de ser selecionável).');
    const actions = el('div', 'actions-row');
    const goBtn = button('btn btn-primary btn-lg', 'Reparar PDF', start);
    actions.appendChild(goBtn);
    setup.append(info.row, note, actions);

    const prog = makeProgress();
    const result = makeResultBox();
    panel.append(dz.node, setup, prog.wrap, result.box);

    async function loadFile(files) {
      const file = files[0];
      if (!file) return;
      if (!P.isPdfFile(file)) { toast('Selecione um arquivo PDF.', 'error'); return; }
      source = { file };
      info.name.textContent = file.name;
      info.sub.textContent = `${fmtSize(file.size)} · pronto para análise`;
      dz.node.classList.add('hidden');
      setup.classList.remove('hidden');
      result.hide();
      prog.hide();
    }

    function resetSetup() {
      source = null;
      setup.classList.add('hidden');
      dz.node.classList.remove('hidden');
      result.hide();
      prog.hide();
    }

    async function start() {
      if (!source || busy) return;
      busy = true;
      setBusy(goBtn, true, 'Reparar PDF', 'Reparando...');
      prog.show(15, 'Analisando a estrutura do arquivo...');
      result.hide();
      result.actions.innerHTML = '';
      const file = source.file;
      const base = P.sanitizeName(P.baseName(file.name), 'documento');
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        let outBytes = null;
        let pages = 0;
        let mode = 'structure';

        // Estratégia 1: reler e regravar a estrutura com o pdf-lib
        try {
          const doc = await PDF().PDFDocument.load(bytes, { ignoreEncryption: true });
          if (doc.isEncrypted) throw new Error('PDF protegido por senha. Use "Desbloquear PDF" antes de reparar.');
          const out = await PDF().PDFDocument.create();
          const copied = await out.copyPages(doc, doc.getPageIndices());
          copied.forEach((p) => out.addPage(p));
          prog.show(55, 'Reconstruindo o arquivo...');
          outBytes = await out.save();
          pages = copied.length;
        } catch (err) {
          if (/protegido por senha/i.test(err.message || '')) throw err;
          // Estratégia 2: rasterizar as páginas com o pdf.js
          prog.show(35, 'Reconstruindo páginas danificadas...');
          const pdfDoc = await P.openPdfJs(file);
          try {
            const out = await PDF().PDFDocument.create();
            pages = pdfDoc.numPages;
            for (let p = 1; p <= pages; p += 1) {
              prog.show(35 + Math.round(((p - 1) / pages) * 55), `Reconstruindo página ${p} de ${pages}...`);
              const vp1 = (await pdfDoc.getPage(p)).getViewport({ scale: 1 });
              const scale = Math.min(2, 1700 / Math.max(1, vp1.width));
              const { canvas } = await renderPageCanvas(pdfDoc, p, scale);
              const jpg = await canvasToJpegBytes(canvas, 0.85);
              const img = await out.embedJpg(jpg);
              const page = out.addPage([vp1.width, vp1.height]);
              page.drawImage(img, { x: 0, y: 0, width: vp1.width, height: vp1.height });
              await P.sleep(0);
            }
            outBytes = await out.save();
            mode = 'raster';
          } finally {
            try { pdfDoc.destroy(); } catch (_) { /* ignore */ }
          }
        }

        prog.show(95, 'Finalizando...');
        const fileName = `${base}_reparado.pdf`;
        const { blob, url } = downloadBytes(outBytes, fileName);
        prog.hide();
        result.actions.append(button('btn btn-primary', 'Baixar novamente', () => P.triggerDownload(url, fileName)));
        const how = mode === 'raster'
          ? 'Páginas reconstruídas como imagem (texto não selecionável)'
          : 'Estrutura do arquivo reconstruída';
        result.show('PDF reparado!', `${how} · ${fmtPages(pages)} · ${fmtSize(blob.size)}`);
      } catch (err) {
        console.error(err);
        prog.hide();
        toast(err.message || 'Não foi possível reparar este PDF.', 'error');
      } finally {
        busy = false;
        setBusy(goBtn, false, 'Reparar PDF');
      }
    }
  }

  /* ===== 22. OCR PDF (PDF pesquisável) ===== */
  function sanitizePdfText(t) {
    return String(t || '')
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/[\u2013\u2014]/g, '-')
      .replace(/[^\x20-\x7E\xA0-\xFF]/g, '');
  }

  function collectOcrWords(data) {
    const out = [];
    const pushWord = (w) => {
      const t = (w && w.text ? w.text : '').trim();
      if (t && w.bbox && w.bbox.x1 > w.bbox.x0 && w.bbox.y1 > w.bbox.y0) out.push({ text: t, bbox: w.bbox });
    };
    if (data && Array.isArray(data.blocks) && data.blocks.length) {
      data.blocks.forEach((b) => (b.paragraphs || []).forEach((p) => (p.lines || []).forEach((l) => (l.words || []).forEach(pushWord))));
    } else if (data && Array.isArray(data.lines) && data.lines.length) {
      data.lines.forEach((l) => (l.words || []).forEach(pushWord));
    } else if (data && Array.isArray(data.words)) {
      data.words.forEach(pushWord);
    }
    return out;
  }

  function mountOcrPdf(panel) {
    let source = null;
    let busy = false;

    const dz = P.createDropzone({
      accept: '.pdf,application/pdf',
      title: 'Arraste o PDF digitalizado',
      hint: 'ou clique para selecionar um arquivo',
      onFiles: loadFile
    });

    const setup = el('div', 'hidden');
    const info = makeInfoRow();
    info.actions.appendChild(button('btn btn-sm btn-ghost', 'Trocar arquivo', resetSetup));

    const langSel = selectInput([
      { value: 'por', label: 'Português' },
      { value: 'eng', label: 'Inglês' },
      { value: 'por+eng', label: 'Português e inglês' }
    ], 'por');
    const pagesInput = textInput({ placeholder: 'Todas (ex.: 1-3, 5)' });
    const pdfCheck = makeCheck('Gerar PDF pesquisável (imagem + texto invisível)', true);
    const options = el('div', 'options-grid');
    options.append(
      field('Idioma do documento', langSel),
      field('Páginas', pagesInput, 'Deixe em branco para reconhecer todas.'),
      field('Saída', pdfCheck.wrap, 'O reconhecimento roda no seu dispositivo e pode levar alguns segundos por página. Funciona melhor com digitalizações nítidas.')
    );
    pdfCheck.wrap.closest('.field').classList.add('span-2');

    const actions = el('div', 'actions-row');
    const goBtn = button('btn btn-primary btn-lg', 'Reconhecer texto (OCR)', start);
    actions.appendChild(goBtn);
    setup.append(info.row, options, actions);

    const prog = makeProgress();
    const result = makeResultBox();
    panel.append(dz.node, setup, prog.wrap, result.box);

    async function loadFile(files) {
      const file = files[0];
      if (!file) return;
      if (!P.isPdfFile(file)) { toast('Selecione um arquivo PDF.', 'error'); return; }
      try {
        const doc = await P.loadPdf(file);
        source = { file, pages: doc.getPageCount() };
        info.name.textContent = file.name;
        info.sub.textContent = `${fmtSize(file.size)} · ${fmtPages(source.pages)}`;
        pagesInput.value = '';
        dz.node.classList.add('hidden');
        setup.classList.remove('hidden');
        result.hide();
        prog.hide();
      } catch (err) {
        toast(err.message, 'error');
      }
    }

    function resetSetup() {
      source = null;
      setup.classList.add('hidden');
      dz.node.classList.remove('hidden');
      result.hide();
      prog.hide();
    }

    async function start() {
      if (!source || busy) return;
      const parsed = P.parsePageSet(pagesInput.value, source.pages);
      if (parsed.error) { toast(parsed.error, 'error'); pagesInput.focus(); return; }
      const pageList = parsed.pages.map((i) => i + 1);
      const total = pageList.length;
      busy = true;
      setBusy(goBtn, true, 'Reconhecer texto (OCR)', 'Reconhecendo...');
      prog.show(3, 'Carregando o reconhecedor de texto...');
      result.hide();
      result.actions.innerHTML = '';
      let worker = null;
      let pdfDoc = null;
      try {
        await loadScript(vendor('tesseract/tesseract.min.js'));
        if (!window.Tesseract) throw new Error('O reconhecedor de texto não carregou.');
        const base = vendor('tesseract/');
        let currentPage = 0;
        let currentFrac = 0;
        const updateProgress = (msg) => {
          const pct = 3 + ((currentPage + currentFrac) / total) * 90;
          prog.show(Math.min(96, pct), msg || `Reconhecendo página ${Math.min(total, currentPage + 1)} de ${total}...`);
        };
        worker = await window.Tesseract.createWorker(langSel.value, 1, {
          workerPath: base + 'worker.min.js',
          corePath: base + 'tesseract-core-simd-lstm.wasm.js',
          langPath: base,
          gzip: true,
          logger: (m) => {
            if (m && m.status === 'recognizing text' && typeof m.progress === 'number') {
              currentFrac = m.progress;
              updateProgress();
            }
          },
          errorHandler: (e) => console.warn('OCR:', e)
        });

        pdfDoc = await P.openPdfJs(source.file);
        const wantPdf = pdfCheck.input.checked;
        const out = wantPdf ? await PDF().PDFDocument.create() : null;
        const font = wantPdf ? await out.embedFont(PDF().StandardFonts.Helvetica) : null;
        const texts = [];
        let wordsTotal = 0;
        let pagesWithText = 0;

        for (let idx = 0; idx < total; idx += 1) {
          currentPage = idx;
          currentFrac = 0;
          updateProgress(`Preparando página ${idx + 1} de ${total}...`);
          const pno = pageList[idx];
          const vp1 = (await pdfDoc.getPage(pno)).getViewport({ scale: 1 });
          const scale = Math.max(0.5, Math.min(2, 1800 / Math.max(1, vp1.width)));
          const { canvas } = await renderPageCanvas(pdfDoc, pno, scale);
          updateProgress();
          const res = await worker.recognize(canvas);
          const data = (res && res.data) || {};
          const text = String(data.text || '').trim();
          texts.push(text);
          const words = collectOcrWords(data);
          if (words.length) pagesWithText += 1;
          wordsTotal += words.length;

          if (wantPdf) {
            const jpg = await canvasToJpegBytes(canvas, 0.82);
            const img = await out.embedJpg(jpg);
            const wPt = vp1.width;
            const hPt = vp1.height;
            const page = out.addPage([wPt, hPt]);
            page.drawImage(img, { x: 0, y: 0, width: wPt, height: hPt });
            const sx = wPt / canvas.width;
            const sy = hPt / canvas.height;
            for (const w of words) {
              const txt = sanitizePdfText(w.text);
              if (!txt) continue;
              const bw = (w.bbox.x1 - w.bbox.x0) * sx;
              const bh = (w.bbox.y1 - w.bbox.y0) * sy;
              if (bw <= 0 || bh <= 0) continue;
              const wAt1 = font.widthOfTextAtSize(txt, 1) || 1;
              const fit = bw / wAt1;
              const size = Math.max(3, Math.min(Math.max(bh * 0.92, 3), fit));
              try {
                page.drawText(txt, {
                  x: w.bbox.x0 * sx,
                  y: hPt - w.bbox.y1 * sy,
                  size,
                  font,
                  opacity: 0
                });
              } catch (_) { /* caractere não suportado pela fonte padrão */ }
            }
            updateProgress(`Página ${idx + 1} de ${total} reconhecida`);
            await P.sleep(0);
          }
        }

        const baseName = P.sanitizeName(P.baseName(source.file.name), 'documento');
        const txtName = `${baseName}_ocr.txt`;
        const txtBytes = new TextEncoder().encode(texts.join('\n\n'));
        prog.show(96, 'Finalizando...');
        result.actions.innerHTML = '';

        if (wantPdf) {
          const pdfBytes = await out.save();
          const pdfName = `${baseName}_ocr.pdf`;
          const { blob, url } = downloadBytes(pdfBytes, pdfName);
          const txtUrl = P.objectUrl(new Blob([txtBytes], { type: 'text/plain;charset=utf-8' }));
          result.actions.append(
            button('btn btn-primary', 'Baixar PDF novamente', () => P.triggerDownload(url, pdfName)),
            button('btn btn-ghost', 'Baixar texto (.txt)', () => P.triggerDownload(txtUrl, txtName))
          );
          result.show('OCR concluído!', `${fmtPages(total)} · ${pagesWithText} com texto · ${wordsTotal} palavras · ${fmtSize(blob.size)}`);
        } else {
          const { blob, url } = downloadBytes(txtBytes, txtName, 'text/plain;charset=utf-8');
          result.actions.append(button('btn btn-primary', 'Baixar novamente', () => P.triggerDownload(url, txtName)));
          result.show('Texto reconhecido!', `${fmtPages(total)} · ${pagesWithText} com texto (${wordsTotal} palavras) · ${fmtSize(blob.size)}`);
        }
        prog.hide();
      } catch (err) {
        console.error(err);
        prog.hide();
        toast(err.message || 'Erro no reconhecimento de texto.', 'error');
      } finally {
        if (worker) { try { await worker.terminate(); } catch (_) { /* ignore */ } }
        if (pdfDoc) { try { pdfDoc.destroy(); } catch (_) { /* ignore */ } }
        busy = false;
        setBusy(goBtn, false, 'Reconhecer texto (OCR)');
      }
    }
  }

  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  function normRect(x0, y0, x1, y1) {
    return { x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0), h: Math.abs(y1 - y0) };
  }
  function colorInput(value, onInput) {
    const input = document.createElement('input');
    input.type = 'color';
    input.className = 'color-input';
    input.value = value;
    input.addEventListener('input', () => onInput(input.value));
    return input;
  }

  /* ===== 23. COMPARAR PDF ===== */
  function lcsDiff(a, b) {
    const n = a.length;
    const m = b.length;
    let pre = 0;
    while (pre < n && pre < m && a[pre] === b[pre]) pre += 1;
    let suf = 0;
    while (suf < n - pre && suf < m - pre && a[n - 1 - suf] === b[m - 1 - suf]) suf += 1;
    const A = a.slice(pre, n - suf);
    const B = b.slice(pre, m - suf);
    const rows = A.length;
    const cols = B.length;
    const out = [];
    for (let i = 0; i < pre; i += 1) out.push({ type: 'same', text: a[i] });
    if (rows * cols <= 1500000) {
      const W = cols + 1;
      const dp = new Uint16Array((rows + 1) * W);
      for (let i = rows - 1; i >= 0; i -= 1) {
        for (let j = cols - 1; j >= 0; j -= 1) {
          dp[i * W + j] = A[i] === B[j]
            ? dp[(i + 1) * W + j + 1] + 1
            : Math.max(dp[(i + 1) * W + j], dp[i * W + j + 1]);
        }
      }
      let i = 0;
      let j = 0;
      while (i < rows && j < cols) {
        if (A[i] === B[j]) { out.push({ type: 'same', text: A[i] }); i += 1; j += 1; }
        else if (dp[(i + 1) * W + j] >= dp[i * W + j + 1]) { out.push({ type: 'rem', text: A[i] }); i += 1; }
        else { out.push({ type: 'add', text: B[j] }); j += 1; }
      }
      while (i < rows) { out.push({ type: 'rem', text: A[i] }); i += 1; }
      while (j < cols) { out.push({ type: 'add', text: B[j] }); j += 1; }
    } else {
      const setB = new Set(B);
      const setA = new Set(A);
      A.forEach((t) => out.push(setB.has(t) ? { type: 'same', text: t } : { type: 'rem', text: t }));
      B.forEach((t) => { if (!setA.has(t)) out.push({ type: 'add', text: t }); });
    }
    for (let k = n - suf; k < n; k += 1) out.push({ type: 'same', text: a[k] });
    return out;
  }

  function mountComparePdf(panel) {
    let fileA = null;
    let fileB = null;
    let busy = false;
    let diffs = [];
    let totalPages = 0;
    let viewPage = 0;
    let stats = { add: 0, rem: 0, changed: 0 };
    let reportText = '';

    const dz = P.createDropzone({
      accept: '.pdf,application/pdf',
      multiple: true,
      title: 'Arraste os dois PDFs para comparar',
      hint: 'o original e a versão revisada — ou clique para selecionar os dois',
      onFiles: loadFiles
    });

    const setup = el('div', 'hidden');
    const rowA = makeInfoRow();
    const rowB = makeInfoRow();
    rowA.name.textContent = 'Original';
    rowB.name.textContent = 'Revisado';
    setup.append(rowA.row, rowB.row);
    rowA.row.style.marginTop = '12px';
    rowB.row.style.marginTop = '8px';

    const actionsTop = el('div', 'actions-row');
    const goBtn = button('btn btn-primary btn-lg', 'Comparar PDFs', start);
    actionsTop.append(goBtn, button('btn btn-ghost', 'Trocar arquivos', resetSetup));

    const outWrap = el('div', 'hidden');
    const statsRow = el('div', 'compare-stats');
    const nav = el('div', 'compare-nav');
    const prevBtn = button('btn btn-sm btn-ghost', '‹ Página anterior', () => { if (viewPage > 0) { viewPage -= 1; renderPage(); } });
    const nextBtn = button('btn btn-sm btn-ghost', 'Próxima página ›', () => { if (viewPage < totalPages - 1) { viewPage += 1; renderPage(); } });
    const pageLabel = el('span', 'status', '');
    pageLabel.style.marginLeft = '0';
    nav.append(prevBtn, nextBtn, pageLabel);
    const compareWrap = el('div', 'compare-wrap');
    const paneA = el('div', 'compare-pane');
    const paneB = el('div', 'compare-pane');
    const headA = el('div', 'compare-head');
    const headB = el('div', 'compare-head');
    const bodyA = el('div', 'compare-body');
    const bodyB = el('div', 'compare-body');
    paneA.append(headA, bodyA);
    paneB.append(headB, bodyB);
    compareWrap.append(paneA, paneB);
    const actionsBottom = el('div', 'actions-row');
    const reportBtn = button('btn btn-ghost', 'Baixar relatório (.txt)', () => {
      if (!reportText) return;
      const bytes = new TextEncoder().encode(reportText);
      const blob = new Blob([bytes], { type: 'text/plain;charset=utf-8' });
      const url = P.objectUrl(blob);
      P.triggerDownload(url, `comparacao_${P.sanitizeName(P.baseName(fileA.name), 'original')}_vs_${P.sanitizeName(P.baseName(fileB.name), 'revisado')}.txt`);
    });
    actionsBottom.append(reportBtn);
    outWrap.append(statsRow, nav, compareWrap, actionsBottom);
    setup.append(actionsTop);

    const prog = makeProgress();
    panel.append(dz.node, setup, prog.wrap, outWrap);

    async function loadFiles(files) {
      const pdfs = files.filter((f) => P.isPdfFile(f));
      if (pdfs.length < 2) {
        toast('Selecione dois arquivos PDF: o original e a versão revisada.', 'error');
        return;
      }
      const [fa, fb] = pdfs;
      try {
        const [da, db] = await Promise.all([P.loadPdf(fa), P.loadPdf(fb)]);
        fileA = fa; fileB = fb;
        rowA.name.textContent = `Original · ${fa.name}`;
        rowA.sub.textContent = `${fmtSize(fa.size)} · ${fmtPages(da.getPageCount())}`;
        rowB.name.textContent = `Revisado · ${fb.name}`;
        rowB.sub.textContent = `${fmtSize(fb.size)} · ${fmtPages(db.getPageCount())}`;
        dz.node.classList.add('hidden');
        setup.classList.remove('hidden');
        outWrap.classList.add('hidden');
        prog.hide();
      } catch (err) {
        toast(err.message, 'error');
      }
    }

    function resetSetup() {
      fileA = null; fileB = null;
      diffs = []; reportText = '';
      setup.classList.add('hidden');
      outWrap.classList.add('hidden');
      dz.node.classList.remove('hidden');
      prog.hide();
    }

    function paneLines(diff, side) {
      if (!diff) return null;
      return diff.filter((d) => (side === 'a' ? d.type !== 'add' : d.type !== 'rem'));
    }

    function fillPane(body, lines, missingText) {
      body.innerHTML = '';
      if (!lines) { body.append(el('div', 'diff-empty', missingText)); return; }
      if (!lines.length) { body.append(el('div', 'diff-empty', 'Sem texto nesta página.')); return; }
      lines.forEach((l) => {
        const div = el('div', `diff-line ${l.type}`, l.text || ' ');
        body.append(div);
      });
    }

    function renderPage() {
      const diff = diffs[viewPage];
      headA.textContent = `Original — página ${viewPage + 1}`;
      headB.textContent = `Revisado — página ${viewPage + 1}`;
      fillPane(bodyA, paneLines(diff, 'a'), 'Esta página não existe no arquivo original.');
      fillPane(bodyB, paneLines(diff, 'b'), 'Esta página não existe no arquivo revisado.');
      pageLabel.textContent = `Página ${viewPage + 1} de ${totalPages}`;
      prevBtn.disabled = viewPage === 0;
      nextBtn.disabled = viewPage >= totalPages - 1;
    }

    async function start() {
      if (!fileA || !fileB || busy) return;
      busy = true;
      setBusy(goBtn, true, 'Comparar PDFs', 'Comparando...');
      outWrap.classList.add('hidden');
      prog.show(4, 'Lendo os arquivos...');
      let docA = null;
      let docB = null;
      try {
        docA = await P.openPdfJs(fileA);
        docB = await P.openPdfJs(fileB);
        prog.show(10, 'Extraindo texto do original...');
        const pagesA = await extractPdfLines(docA, (p, t) => prog.show(10 + (p / t) * 35, `Lendo original (${p}/${t})...`));
        const pagesB = await extractPdfLines(docB, (p, t) => prog.show(45 + (p / t) * 45, `Lendo revisado (${p}/${t})...`));
        const totalA = pagesA.length;
        const totalB = pagesB.length;
        totalPages = Math.max(totalA, totalB, 1);
        diffs = [];
        stats = { add: 0, rem: 0, changed: 0 };
        reportText = `Comparação de PDFs\nOriginal: ${fileA.name}\nRevisado: ${fileB.name}\n\n`;
        for (let i = 0; i < totalPages; i += 1) {
          const linesA = i < totalA ? pagesA[i].lines.map((l) => l.text) : null;
          const linesB = i < totalB ? pagesB[i].lines.map((l) => l.text) : null;
          let diff;
          if (linesA === null) diff = (linesB || []).map((t) => ({ type: 'add', text: t }));
          else if (linesB === null) diff = linesA.map((t) => ({ type: 'rem', text: t }));
          else diff = lcsDiff(linesA, linesB);
          const pageAdd = diff.filter((d) => d.type === 'add').length;
          const pageRem = diff.filter((d) => d.type === 'rem').length;
          stats.add += pageAdd;
          stats.rem += pageRem;
          if (pageAdd || pageRem) stats.changed += 1;
          diffs.push(diff);
          reportText += `Página ${i + 1}: ${pageAdd || pageRem ? `${pageAdd + pageRem} alteração(ões) — +${pageAdd} adicionada(s), -${pageRem} removida(s)` : 'sem alterações'}\n`;
          diff.forEach((d) => {
            const mark = d.type === 'rem' ? '- ' : d.type === 'add' ? '+ ' : '  ';
            reportText += `${mark}${d.text}\n`;
          });
          reportText += '\n';
          if (i % 5 === 0) await P.sleep(0);
        }
        prog.hide();
        statsRow.innerHTML = '';
        if (stats.add === 0 && stats.rem === 0) {
          statsRow.append(el('span', 'stat-chip', 'Nenhuma diferença de texto encontrada'));
        } else {
          statsRow.append(
            el('span', 'stat-chip', `${stats.changed} de ${totalPages} página(s) com alterações`),
            el('span', 'stat-chip add', `+${stats.add} linha(s) adicionada(s)`),
            el('span', 'stat-chip rem', `−${stats.rem} linha(s) removida(s)`)
          );
        }
        viewPage = Math.max(0, diffs.findIndex((d) => d.some((x) => x.type !== 'same')));
        renderPage();
        outWrap.classList.remove('hidden');
      } catch (err) {
        console.error(err);
        prog.hide();
        toast(err.message || 'Erro ao comparar os PDFs.', 'error');
      } finally {
        if (docA) { try { docA.destroy(); } catch (_) { /* ignore */ } }
        if (docB) { try { docB.destroy(); } catch (_) { /* ignore */ } }
        busy = false;
        setBusy(goBtn, false, 'Comparar PDFs');
      }
    }
  }

  /* ===== 24. REDIGIR PDF (TARJAR) ===== */
  function mountRedactPdf(panel) {
    let source = null;
    let busy = false;
    let rendering = false;
    let pdfjsDoc = null;
    let pageCount = 0;
    let curPage = 1;
    let boxesByPage = {};
    let pageCanvas = null;
    let dragStart = null;
    let tempBox = null;

    const dz = P.createDropzone({
      accept: '.pdf,application/pdf',
      title: 'Arraste o PDF para tarjar informações',
      hint: 'ou clique para selecionar um arquivo',
      onFiles: loadFile
    });

    const setup = el('div', 'hidden');
    const info = makeInfoRow();
    info.actions.appendChild(button('btn btn-sm btn-ghost', 'Trocar arquivo', resetSetup));

    const nav = el('div', 'organizer-bar');
    const prevBtn = button('btn btn-sm btn-ghost', '‹ Anterior', () => goPage(curPage - 1));
    const nextBtn = button('btn btn-sm btn-ghost', 'Próxima ›', () => goPage(curPage + 1));
    const pageLabel = el('span', 'status', '');
    const clearPageBtn = button('btn btn-sm btn-ghost', 'Limpar página', () => {
      delete boxesByPage[curPage];
      renderBoxes();
      updateNav();
    });
    nav.append(prevBtn, nextBtn, pageLabel, clearPageBtn);

    const sameAll = makeCheck('Aplicar as mesmas faixas nas páginas sem marcações', false);
    const hint = el('p', 'note', 'Arraste sobre a página para marcar as áreas que devem ser tarjadas (ex.: dados pessoais, valores).');

    const stage = el('div', 'edit-stage');
    const wrap = el('div', 'edit-canvas-wrap');
    const overlay = el('div', 'draw-layer');
    wrap.append(overlay);
    stage.append(wrap);

    const actions = el('div', 'actions-row');
    const applyBtn = button('btn btn-primary btn-lg', 'Tarjar e baixar PDF', start);
    actions.appendChild(applyBtn);

    setup.append(info.row, nav, sameAll.wrap, hint, stage, actions);
    const prog = makeProgress();
    const result = makeResultBox();
    panel.append(dz.node, setup, prog.wrap, result.box);

    function updateNav() {
      pageLabel.textContent = `Página ${curPage} de ${pageCount}`;
      prevBtn.disabled = curPage <= 1;
      nextBtn.disabled = curPage >= pageCount;
    }

    function renderBoxes() {
      overlay.innerHTML = '';
      const list = (boxesByPage[curPage] || []).slice();
      if (tempBox) list.push(tempBox);
      list.forEach((b) => {
        const d = el('div', 'draw-box redact');
        d.style.left = `${b.x * 100}%`;
        d.style.top = `${b.y * 100}%`;
        d.style.width = `${b.w * 100}%`;
        d.style.height = `${b.h * 100}%`;
        overlay.append(d);
      });
    }

    function pointerPos(e) {
      const r = overlay.getBoundingClientRect();
      return { x: clamp01((e.clientX - r.left) / Math.max(1, r.width)), y: clamp01((e.clientY - r.top) / Math.max(1, r.height)) };
    }

    overlay.addEventListener('pointerdown', (e) => {
      if (!pageCanvas || rendering) return;
      e.preventDefault();
      try { overlay.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      const p = pointerPos(e);
      dragStart = p;
      tempBox = { x: p.x, y: p.y, w: 0, h: 0 };
      renderBoxes();
    });
    overlay.addEventListener('pointermove', (e) => {
      if (!dragStart) return;
      const p = pointerPos(e);
      tempBox = normRect(dragStart.x, dragStart.y, p.x, p.y);
      renderBoxes();
    });
    const endDrag = (e) => {
      if (!dragStart) return;
      const p = pointerPos(e);
      const box = normRect(dragStart.x, dragStart.y, p.x, p.y);
      dragStart = null;
      tempBox = null;
      if (box.w > 0.012 && box.h > 0.008) {
        if (!boxesByPage[curPage]) boxesByPage[curPage] = [];
        boxesByPage[curPage].push(box);
      }
      renderBoxes();
      updateNav();
    };
    overlay.addEventListener('pointerup', endDrag);
    overlay.addEventListener('pointercancel', () => { dragStart = null; tempBox = null; renderBoxes(); });

    async function renderPage() {
      rendering = true;
      try {
        const pg = await pdfjsDoc.getPage(curPage);
        const vp1 = pg.getViewport({ scale: 1 });
        const scale = Math.max(0.4, Math.min(2, 900 / Math.max(1, vp1.width)));
        const { canvas } = await renderPageCanvas(pdfjsDoc, curPage, scale);
        canvas.style.maxWidth = '100%';
        canvas.style.height = 'auto';
        canvas.style.display = 'block';
        if (pageCanvas && pageCanvas.parentNode === wrap) wrap.removeChild(pageCanvas);
        wrap.insertBefore(canvas, overlay);
        pageCanvas = canvas;
        renderBoxes();
        updateNav();
      } catch (err) {
        console.error(err);
        toast('Não foi possível exibir esta página.', 'error');
      } finally {
        rendering = false;
      }
    }

    function goPage(n) {
      if (rendering || n < 1 || n > pageCount || n === curPage) return;
      curPage = n;
      renderPage();
    }

    async function loadFile(files) {
      const file = files[0];
      if (!file) return;
      if (!P.isPdfFile(file)) { toast('Selecione um arquivo PDF.', 'error'); return; }
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const doc = await PDF().PDFDocument.load(bytes);
        if (doc.isEncrypted) { toast(`"${file.name}" está protegido por senha. Use "Desbloquear PDF" primeiro.`, 'error'); return; }
        const pdfDoc = await P.openPdfJs(file);
        if (pdfjsDoc) { try { pdfjsDoc.destroy(); } catch (_) { /* ignore */ } }
        pdfjsDoc = pdfDoc;
        source = { file, bytes, pages: doc.getPageCount() };
        pageCount = source.pages;
        curPage = 1;
        boxesByPage = {};
        info.name.textContent = file.name;
        info.sub.textContent = `${fmtSize(file.size)} · ${fmtPages(pageCount)}`;
        dz.node.classList.add('hidden');
        setup.classList.remove('hidden');
        result.hide();
        prog.hide();
        await renderPage();
      } catch (err) {
        toast(err.message || 'Não foi possível abrir o PDF.', 'error');
      }
    }

    function resetSetup() {
      source = null;
      boxesByPage = {};
      if (pdfjsDoc) { try { pdfjsDoc.destroy(); } catch (_) { /* ignore */ } pdfjsDoc = null; }
      if (pageCanvas && pageCanvas.parentNode === wrap) wrap.removeChild(pageCanvas);
      pageCanvas = null;
      overlay.innerHTML = '';
      setup.classList.add('hidden');
      dz.node.classList.remove('hidden');
      result.hide();
      prog.hide();
    }

    P.onCleanup(() => { if (pdfjsDoc) { try { pdfjsDoc.destroy(); } catch (_) { /* ignore */ } } });

    async function start() {
      if (!source || busy) return;
      const useAll = sameAll.input.checked;
      const fallback = boxesByPage[curPage] || [];
      const anyBoxes = Object.keys(boxesByPage).some((k) => (boxesByPage[k] || []).length) || (useAll && fallback.length);
      if (!anyBoxes) { toast('Desenhe ao menos uma faixa sobre o conteúdo que deseja tarjar.', 'error'); return; }
      busy = true;
      setBusy(applyBtn, true, 'Tarjar e baixar PDF', 'Tarjando...');
      prog.show(5, 'Aplicando as tarjas...');
      result.hide();
      result.actions.innerHTML = '';
      try {
        const src = await PDF().PDFDocument.load(source.bytes);
        const out = await PDF().PDFDocument.create();
        let touched = 0;
        let boxesCount = 0;
        for (let p = 1; p <= pageCount; p += 1) {
          let list = boxesByPage[p] || [];
          if (!list.length && useAll) list = fallback;
          if (!list.length) {
            const [copied] = await out.copyPages(src, [p - 1]);
            out.addPage(copied);
            continue;
          }
          touched += 1;
          boxesCount += list.length;
          const vp1 = (await pdfjsDoc.getPage(p)).getViewport({ scale: 1 });
          const scale = Math.max(0.5, Math.min(2, 1600 / Math.max(1, vp1.width)));
          const { canvas } = await renderPageCanvas(pdfjsDoc, p, scale);
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#111111';
          list.forEach((b) => {
            ctx.fillRect(Math.round(b.x * canvas.width), Math.round(b.y * canvas.height), Math.max(1, Math.round(b.w * canvas.width)), Math.max(1, Math.round(b.h * canvas.height)));
          });
          const jpg = await canvasToJpegBytes(canvas, 0.86);
          const img = await out.embedJpg(jpg);
          const page = out.addPage([vp1.width, vp1.height]);
          page.drawImage(img, { x: 0, y: 0, width: vp1.width, height: vp1.height });
          prog.show(5 + Math.round((p / pageCount) * 85), `Tarjando página ${p} de ${pageCount}...`);
          await P.sleep(0);
        }
        const bytes = await out.save();
        const base = P.sanitizeName(P.baseName(source.file.name), 'documento');
        const fileName = `${base}_tarjado.pdf`;
        const { blob, url } = downloadBytes(bytes, fileName);
        prog.hide();
        result.actions.append(button('btn btn-primary', 'Baixar novamente', () => P.triggerDownload(url, fileName)));
        result.show('PDF tarjado!', `${boxesCount} faixa(s) em ${touched} de ${pageCount} página(s) · ${fmtSize(blob.size)} · as áreas marcadas foram substituídas por blocos pretos`);
      } catch (err) {
        console.error(err);
        prog.hide();
        toast(err.message || 'Erro ao tarjar o PDF.', 'error');
      } finally {
        busy = false;
        setBusy(applyBtn, false, 'Tarjar e baixar PDF');
      }
    }
  }

  /* ===== 25. RECORTAR PDF ===== */
  function mountCropPdf(panel) {
    let source = null;
    let busy = false;
    let rendering = false;
    let pdfjsDoc = null;
    let pageCount = 0;
    let curPage = 1;
    let crop = { x: 0.06, y: 0.06, w: 0.88, h: 0.88 };
    let pageCanvas = null;
    let dragMode = null;
    let dragStart = null;
    let startCrop = null;

    const dz = P.createDropzone({
      accept: '.pdf,application/pdf',
      title: 'Arraste o PDF para recortar',
      hint: 'ou clique para selecionar um arquivo',
      onFiles: loadFile
    });

    const setup = el('div', 'hidden');
    const info = makeInfoRow();
    info.actions.appendChild(button('btn btn-sm btn-ghost', 'Trocar arquivo', resetSetup));

    const nav = el('div', 'organizer-bar');
    const prevBtn = button('btn btn-sm btn-ghost', '‹ Anterior', () => goPage(curPage - 1));
    const nextBtn = button('btn btn-sm btn-ghost', 'Próxima ›', () => goPage(curPage + 1));
    const pageLabel = el('span', 'status', '');
    const resetCropBtn = button('btn btn-sm btn-ghost', 'Página inteira', () => { crop = { x: 0, y: 0, w: 1, h: 1 }; renderOverlay(); });
    nav.append(prevBtn, nextBtn, pageLabel, resetCropBtn);

    const sameAll = makeCheck('Aplicar o mesmo corte em todas as páginas', true);
    const hint = el('p', 'note', 'Arraste sobre a prévia para marcar a área que deve ficar. Use o ponto no canto para ajustar o tamanho.');

    const stage = el('div', 'edit-stage');
    const wrap = el('div', 'edit-canvas-wrap');
    const overlay = el('div', 'draw-layer');
    wrap.append(overlay);
    stage.append(wrap);

    const actions = el('div', 'actions-row');
    const applyBtn = button('btn btn-primary btn-lg', 'Recortar e baixar PDF', start);
    actions.appendChild(applyBtn);

    setup.append(info.row, nav, sameAll.wrap, hint, stage, actions);
    const prog = makeProgress();
    const result = makeResultBox();
    panel.append(dz.node, setup, prog.wrap, result.box);

    function updateNav() {
      pageLabel.textContent = `Página ${curPage} de ${pageCount}`;
      prevBtn.disabled = curPage <= 1;
      nextBtn.disabled = curPage >= pageCount;
    }

    function renderOverlay() {
      overlay.innerHTML = '';
      const b = crop;
      const mk = (cls, l, t, w, h) => {
        const d = el('div', cls);
        d.style.left = `${l * 100}%`;
        d.style.top = `${t * 100}%`;
        d.style.width = `${Math.max(0, w) * 100}%`;
        d.style.height = `${Math.max(0, h) * 100}%`;
        overlay.append(d);
        return d;
      };
      mk('dim-mask', 0, 0, 1, b.y);
      mk('dim-mask', 0, b.y + b.h, 1, 1 - (b.y + b.h));
      mk('dim-mask', 0, b.y, b.x, b.h);
      mk('dim-mask', b.x + b.w, b.y, 1 - (b.x + b.w), b.h);
      const box = mk('draw-box', b.x, b.y, b.w, b.h);
      box.append(el('span', 'handle'));
    }

    function pointerPos(e) {
      const r = overlay.getBoundingClientRect();
      return { x: clamp01((e.clientX - r.left) / Math.max(1, r.width)), y: clamp01((e.clientY - r.top) / Math.max(1, r.height)) };
    }

    overlay.addEventListener('pointerdown', (e) => {
      if (!pageCanvas || rendering) return;
      e.preventDefault();
      try { overlay.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      const p = pointerPos(e);
      if (e.target && e.target.classList && e.target.classList.contains('handle')) {
        dragMode = 'resize';
        dragStart = p;
        startCrop = { x: crop.x, y: crop.y };
      } else {
        dragMode = 'draw';
        dragStart = p;
        startCrop = null;
        crop = { x: p.x, y: p.y, w: 0, h: 0 };
        renderOverlay();
      }
    });
    overlay.addEventListener('pointermove', (e) => {
      if (!dragMode) return;
      const p = pointerPos(e);
      if (dragMode === 'draw') {
        const r = normRect(dragStart.x, dragStart.y, p.x, p.y);
        crop = { x: r.x, y: r.y, w: Math.max(0.02, r.w), h: Math.max(0.02, r.h) };
        if (crop.x + crop.w > 1) crop.w = 1 - crop.x;
        if (crop.y + crop.h > 1) crop.h = 1 - crop.y;
      } else {
        crop = {
          x: startCrop.x,
          y: startCrop.y,
          w: Math.max(0.03, Math.min(1 - startCrop.x, p.x - startCrop.x)),
          h: Math.max(0.03, Math.min(1 - startCrop.y, p.y - startCrop.y))
        };
      }
      renderOverlay();
    });
    const endDrag = () => {
      if (!dragMode) return;
      dragMode = null;
      dragStart = null;
      startCrop = null;
    };
    overlay.addEventListener('pointerup', endDrag);
    overlay.addEventListener('pointercancel', endDrag);

    async function renderPage() {
      rendering = true;
      try {
        const pg = await pdfjsDoc.getPage(curPage);
        const vp1 = pg.getViewport({ scale: 1 });
        const scale = Math.max(0.4, Math.min(2, 900 / Math.max(1, vp1.width)));
        const { canvas } = await renderPageCanvas(pdfjsDoc, curPage, scale);
        canvas.style.maxWidth = '100%';
        canvas.style.height = 'auto';
        canvas.style.display = 'block';
        if (pageCanvas && pageCanvas.parentNode === wrap) wrap.removeChild(pageCanvas);
        wrap.insertBefore(canvas, overlay);
        pageCanvas = canvas;
        renderOverlay();
        updateNav();
      } catch (err) {
        console.error(err);
        toast('Não foi possível exibir esta página.', 'error');
      } finally {
        rendering = false;
      }
    }

    function goPage(n) {
      if (rendering || n < 1 || n > pageCount || n === curPage) return;
      curPage = n;
      renderPage();
    }

    async function loadFile(files) {
      const file = files[0];
      if (!file) return;
      if (!P.isPdfFile(file)) { toast('Selecione um arquivo PDF.', 'error'); return; }
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const doc = await PDF().PDFDocument.load(bytes);
        if (doc.isEncrypted) { toast(`"${file.name}" está protegido por senha. Use "Desbloquear PDF" primeiro.`, 'error'); return; }
        const pdfDoc = await P.openPdfJs(file);
        if (pdfjsDoc) { try { pdfjsDoc.destroy(); } catch (_) { /* ignore */ } }
        pdfjsDoc = pdfDoc;
        source = { file, bytes, pages: doc.getPageCount() };
        pageCount = source.pages;
        curPage = 1;
        crop = { x: 0.06, y: 0.06, w: 0.88, h: 0.88 };
        info.name.textContent = file.name;
        info.sub.textContent = `${fmtSize(file.size)} · ${fmtPages(pageCount)}`;
        dz.node.classList.add('hidden');
        setup.classList.remove('hidden');
        result.hide();
        prog.hide();
        await renderPage();
      } catch (err) {
        toast(err.message || 'Não foi possível abrir o PDF.', 'error');
      }
    }

    function resetSetup() {
      source = null;
      if (pdfjsDoc) { try { pdfjsDoc.destroy(); } catch (_) { /* ignore */ } pdfjsDoc = null; }
      if (pageCanvas && pageCanvas.parentNode === wrap) wrap.removeChild(pageCanvas);
      pageCanvas = null;
      overlay.innerHTML = '';
      setup.classList.add('hidden');
      dz.node.classList.remove('hidden');
      result.hide();
      prog.hide();
    }

    P.onCleanup(() => { if (pdfjsDoc) { try { pdfjsDoc.destroy(); } catch (_) { /* ignore */ } } });

    async function start() {
      if (!source || busy) return;
      if (crop.w < 0.02 || crop.h < 0.02) { toast('Marque uma área maior para recortar.', 'error'); return; }
      busy = true;
      setBusy(applyBtn, true, 'Recortar e baixar PDF', 'Recortando...');
      prog.show(15, 'Aplicando o recorte...');
      result.hide();
      result.actions.innerHTML = '';
      try {
        const doc = await PDF().PDFDocument.load(source.bytes);
        const targets = sameAll.input.checked ? Array.from({ length: pageCount }, (_, i) => i) : [curPage - 1];
        for (const idx of targets) {
          const page = doc.getPage(idx);
          const vp = (await pdfjsDoc.getPage(idx + 1)).getViewport({ scale: 1 });
          const x0 = crop.x * vp.width;
          const y0 = crop.y * vp.height;
          const x1 = (crop.x + crop.w) * vp.width;
          const y1 = (crop.y + crop.h) * vp.height;
          const [ax, ay] = vp.convertToPdfPoint(x0, y0);
          const [bx, by] = vp.convertToPdfPoint(x1, y1);
          const rx = Math.min(ax, bx);
          const ry = Math.min(ay, by);
          const rw = Math.abs(bx - ax);
          const rh = Math.abs(by - ay);
          page.setCropBox(rx, ry, rw, rh);
        }
        prog.show(80, 'Finalizando...');
        const bytes = await doc.save();
        const base = P.sanitizeName(P.baseName(source.file.name), 'documento');
        const fileName = `${base}_recortado.pdf`;
        const { blob, url } = downloadBytes(bytes, fileName);
        prog.hide();
        result.actions.append(button('btn btn-primary', 'Baixar novamente', () => P.triggerDownload(url, fileName)));
        result.show('PDF recortado!', `${fmtPages(targets.length)} com a área selecionada · ${fmtSize(blob.size)}`);
      } catch (err) {
        console.error(err);
        prog.hide();
        toast(err.message || 'Erro ao recortar o PDF.', 'error');
      } finally {
        busy = false;
        setBusy(applyBtn, false, 'Recortar e baixar PDF');
      }
    }
  }

  /* ===== 26. EDITAR PDF ===== */
  function mountEditPdf(panel) {
    let source = null;
    let busy = false;
    let rendering = false;
    let pdfjsDoc = null;
    let pageCount = 0;
    let curPage = 1;
    let pageW = 595;
    let pageH = 842;
    let itemsByPage = {};
    let activeId = null;
    let seq = 0;
    let previewCanvas = null;

    const dz = P.createDropzone({
      accept: '.pdf,application/pdf',
      title: 'Arraste o PDF para editar',
      hint: 'ou clique para selecionar um arquivo',
      onFiles: loadFile
    });

    const imgInput = document.createElement('input');
    imgInput.type = 'file';
    imgInput.accept = 'image/png,image/jpeg,image/webp,image/*';
    imgInput.hidden = true;
    imgInput.addEventListener('change', () => {
      const f = imgInput.files && imgInput.files[0];
      imgInput.value = '';
      if (f) addImage(f);
    });

    const setup = el('div', 'hidden');
    const info = makeInfoRow();
    info.actions.appendChild(button('btn btn-sm btn-ghost', 'Trocar arquivo', resetSetup));

    const bar = el('div', 'organizer-bar');
    const addTextBtn = button('btn btn-sm btn-soft', '+ Texto', addText);
    const addImgBtn = button('btn btn-sm btn-soft', '+ Imagem', () => imgInput.click());
    const addRectBtn = button('btn btn-sm btn-soft', '+ Retângulo', addRect);
    const prevBtn = button('mini-btn', '‹', () => goPage(curPage - 1), { ariaLabel: 'Página anterior' });
    const nextBtn = button('mini-btn', '›', () => goPage(curPage + 1), { ariaLabel: 'Próxima página' });
    const pageLabel = el('span', 'status', '');
    bar.append(addTextBtn, addImgBtn, addRectBtn, prevBtn, pageLabel, nextBtn);

    const hint = el('p', 'note', 'Adicione textos, imagens e formas. Arraste os itens para posicionar; toque em um item para editar ou remover.');

    const stage = el('div', 'edit-stage');
    const wrap = el('div', 'edit-canvas-wrap');
    const itemsLayer = el('div', 'draw-layer');
    itemsLayer.style.cursor = 'default';
    wrap.append(itemsLayer);
    stage.append(wrap);

    const inspector = el('div', 'options-grid hidden');

    const actions = el('div', 'actions-row');
    const applyBtn = button('btn btn-primary btn-lg', 'Salvar PDF editado', start);
    actions.appendChild(applyBtn);

    setup.append(info.row, bar, hint, stage, inspector, actions, imgInput);
    const prog = makeProgress();
    const result = makeResultBox();
    panel.append(dz.node, setup, prog.wrap, result.box);

    function activeItem() {
      const list = itemsByPage[curPage] || [];
      return list.find((it) => it.id === activeId) || null;
    }

    function updateNav() {
      pageLabel.textContent = `Página ${curPage} de ${pageCount}`;
      prevBtn.disabled = curPage <= 1 || rendering;
      nextBtn.disabled = curPage >= pageCount || rendering;
    }

    function scaleK() {
      const w = wrap.clientWidth || 0;
      if (!w || !pageW) return 0.6;
      return w / pageW;
    }

    function renderItems() {
      itemsLayer.innerHTML = '';
      const list = itemsByPage[curPage] || [];
      const k = scaleK();
      list.forEach((it) => {
        const d = el('div', 'edit-item' + (it.id === activeId ? ' active' : ''));
        d.dataset.id = String(it.id);
        d.style.left = `${it.x * 100}%`;
        d.style.top = `${it.y * 100}%`;
        if (it.type === 'text') {
          d.textContent = it.text || ' ';
          d.style.fontSize = `${Math.max(6, it.size * k)}px`;
          d.style.color = it.color;
          d.style.fontFamily = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif';
          d.style.whiteSpace = 'pre-wrap';
          d.style.lineHeight = '1.2';
          d.style.padding = '1px 2px';
        } else {
          d.style.width = `${it.w * 100}%`;
          d.style.height = `${it.h * 100}%`;
          if (it.type === 'image') {
            const img = document.createElement('img');
            img.src = it.thumb;
            img.alt = '';
            img.draggable = false;
            d.append(img);
          } else if (it.fill) {
            d.style.background = it.color;
          } else {
            d.style.border = `2px solid ${it.color}`;
          }
        }
        if (it.type !== 'text') d.append(el('span', 'item-handle'));
        const xBtn = button('item-x', '✕', (ev) => { ev.stopPropagation(); removeItem(it.id); }, { ariaLabel: 'Remover item', title: 'Remover item' });
        d.append(xBtn);
        itemsLayer.append(d);
      });
    }

    function renderInspector() {
      inspector.innerHTML = '';
      const it = activeItem();
      if (!it) { inspector.classList.add('hidden'); return; }
      inspector.classList.remove('hidden');
      if (it.type === 'text') {
        const ta = document.createElement('textarea');
        ta.className = 'input';
        ta.rows = 2;
        ta.value = it.text;
        ta.addEventListener('input', () => { it.text = ta.value; renderItems(); });
        const sizeIn = textInput({ value: String(it.size), type: 'number', min: 6, max: 160, step: 1 });
        sizeIn.addEventListener('input', () => {
          const v = parseFloat(sizeIn.value);
          if (v >= 4 && v <= 400) { it.size = v; renderItems(); }
        });
        const f1 = field('Texto do item', ta);
        f1.classList.add('span-2');
        inspector.append(f1, field('Tamanho (pt)', sizeIn), field('Cor do texto', colorInput(it.color, (v) => { it.color = v; renderItems(); })));
      } else if (it.type === 'rect') {
        const fillChk = makeCheck('Preencher a forma com a cor (em vez de só o contorno)', it.fill);
        fillChk.input.addEventListener('change', () => { it.fill = fillChk.input.checked; renderItems(); });
        inspector.append(field('Cor', colorInput(it.color, (v) => { it.color = v; renderItems(); })), field('Estilo', fillChk.wrap));
      } else {
        const p = el('p', 'note span-2', 'Arraste a imagem para mover e use o ponto no canto inferior direito para redimensionar.');
        p.style.margin = '0';
        inspector.append(p);
      }
    }

    function select(id) {
      if (activeId === id) return;
      activeId = id;
      renderItems();
      renderInspector();
    }

    function removeItem(id) {
      const list = itemsByPage[curPage] || [];
      const idx = list.findIndex((it) => it.id === id);
      if (idx >= 0) list.splice(idx, 1);
      if (activeId === id) activeId = null;
      renderItems();
      renderInspector();
    }

    function addItem(it) {
      if (!itemsByPage[curPage]) itemsByPage[curPage] = [];
      itemsByPage[curPage].push(it);
      activeId = it.id;
      renderItems();
      renderInspector();
    }

    function addText() {
      if (!source) return;
      addItem({ id: ++seq, type: 'text', text: 'Seu texto aqui', x: 0.3, y: 0.45, size: 18, color: '#111111' });
    }

    function addRect() {
      if (!source) return;
      addItem({ id: ++seq, type: 'rect', x: 0.3, y: 0.3, w: 0.4, h: 0.08, color: '#e5322d', fill: false });
    }

    async function addImage(file) {
      if (!source) return;
      if (!/^image\//.test(file.type || '') && !/\.(png|jpe?g|webp)$/i.test(file.name || '')) { toast('Selecione uma imagem PNG ou JPG.', 'error'); return; }
      try {
        const canvas = await imageFileToCanvas(file, 1600);
        const pngBytes = await canvasToPngBytes(canvas);
        const aspect = canvas.width / Math.max(1, canvas.height);
        const w = 0.35;
        const h = Math.max(0.04, Math.min(0.9, (w * pageW / aspect) / pageH));
        addItem({ id: ++seq, type: 'image', x: 0.3, y: 0.35, w, h, bytes: pngBytes, mime: 'image/png', thumb: canvas.toDataURL('image/png') });
      } catch (err) {
        toast(err.message || 'Não foi possível adicionar a imagem.', 'error');
      }
    }

    itemsLayer.addEventListener('pointerdown', (e) => {
      const itemEl = e.target && e.target.closest ? e.target.closest('.edit-item') : null;
      if (!itemEl) {
        if (activeId !== null) { activeId = null; renderItems(); renderInspector(); }
        return;
      }
      if (e.target.closest('.item-x')) return;
      e.preventDefault();
      const list = itemsByPage[curPage] || [];
      const it = list.find((x) => x.id === Number(itemEl.dataset.id));
      if (!it) return;
      select(it.id);
      const activeEl = itemsLayer.querySelector(`.edit-item[data-id="${it.id}"]`);
      if (!activeEl) return;
      const rect = itemsLayer.getBoundingClientRect();
      const startX = e.clientX;
      const startY = e.clientY;
      const start = { x: it.x, y: it.y, w: it.w || 0, h: it.h || 0 };
      const isHandle = !!(e.target && e.target.classList && e.target.classList.contains('item-handle'));
      try { activeEl.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      const move = (ev) => {
        const dx = (ev.clientX - startX) / Math.max(1, rect.width);
        const dy = (ev.clientY - startY) / Math.max(1, rect.height);
        if (isHandle) {
          it.w = Math.max(0.04, Math.min(1 - it.x, start.w + dx));
          it.h = Math.max(0.03, Math.min(1 - it.y, start.h + dy));
          activeEl.style.width = `${it.w * 100}%`;
          activeEl.style.height = `${it.h * 100}%`;
        } else {
          it.x = Math.max(-0.05, Math.min(0.98, start.x + dx));
          it.y = Math.max(-0.02, Math.min(0.98, start.y + dy));
          activeEl.style.left = `${it.x * 100}%`;
          activeEl.style.top = `${it.y * 100}%`;
        }
      };
      const up = () => {
        try { activeEl.releasePointerCapture(e.pointerId); } catch (_) { /* ignore */ }
        activeEl.removeEventListener('pointermove', move);
        activeEl.removeEventListener('pointerup', up);
        activeEl.removeEventListener('pointercancel', up);
      };
      activeEl.addEventListener('pointermove', move);
      activeEl.addEventListener('pointerup', up);
      activeEl.addEventListener('pointercancel', up);
    });

    async function renderPage() {
      rendering = true;
      updateNav();
      try {
        const pg = await pdfjsDoc.getPage(curPage);
        const vp1 = pg.getViewport({ scale: 1 });
        pageW = vp1.width;
        pageH = vp1.height;
        const scale = Math.max(0.4, Math.min(2, 820 / Math.max(1, pageW)));
        const { canvas } = await renderPageCanvas(pdfjsDoc, curPage, scale);
        canvas.style.maxWidth = '100%';
        canvas.style.height = 'auto';
        canvas.style.display = 'block';
        if (previewCanvas && previewCanvas.parentNode === wrap) wrap.removeChild(previewCanvas);
        wrap.insertBefore(canvas, itemsLayer);
        previewCanvas = canvas;
        renderItems();
        renderInspector();
      } catch (err) {
        console.error(err);
        toast('Não foi possível exibir esta página.', 'error');
      } finally {
        rendering = false;
        updateNav();
      }
    }

    function goPage(n) {
      if (rendering || !source || n < 1 || n > pageCount || n === curPage) return;
      curPage = n;
      activeId = null;
      renderPage();
    }

    const onResize = () => { if (source) renderItems(); };
    window.addEventListener('resize', onResize);
    P.onCleanup(() => window.removeEventListener('resize', onResize));

    async function loadFile(files) {
      const file = files[0];
      if (!file) return;
      if (!P.isPdfFile(file)) { toast('Selecione um arquivo PDF.', 'error'); return; }
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const doc = await PDF().PDFDocument.load(bytes);
        if (doc.isEncrypted) { toast(`"${file.name}" está protegido por senha. Use "Desbloquear PDF" primeiro.`, 'error'); return; }
        const pdfDoc = await P.openPdfJs(file);
        if (pdfjsDoc) { try { pdfjsDoc.destroy(); } catch (_) { /* ignore */ } }
        pdfjsDoc = pdfDoc;
        source = { file, bytes, pages: doc.getPageCount() };
        pageCount = source.pages;
        curPage = 1;
        itemsByPage = {};
        activeId = null;
        seq = 0;
        info.name.textContent = file.name;
        info.sub.textContent = `${fmtSize(file.size)} · ${fmtPages(pageCount)}`;
        dz.node.classList.add('hidden');
        setup.classList.remove('hidden');
        result.hide();
        prog.hide();
        await renderPage();
      } catch (err) {
        toast(err.message || 'Não foi possível abrir o PDF.', 'error');
      }
    }

    function resetSetup() {
      source = null;
      itemsByPage = {};
      activeId = null;
      if (pdfjsDoc) { try { pdfjsDoc.destroy(); } catch (_) { /* ignore */ } pdfjsDoc = null; }
      if (previewCanvas && previewCanvas.parentNode === wrap) wrap.removeChild(previewCanvas);
      previewCanvas = null;
      itemsLayer.innerHTML = '';
      inspector.classList.add('hidden');
      setup.classList.add('hidden');
      dz.node.classList.remove('hidden');
      result.hide();
      prog.hide();
    }

    P.onCleanup(() => { if (pdfjsDoc) { try { pdfjsDoc.destroy(); } catch (_) { /* ignore */ } } });

    async function start() {
      if (!source || busy) return;
      const pagesWithItems = Object.keys(itemsByPage).filter((k) => (itemsByPage[k] || []).length);
      if (!pagesWithItems.length) { toast('Adicione ao menos um texto, imagem ou forma antes de salvar.', 'error'); return; }
      busy = true;
      setBusy(applyBtn, true, 'Salvar PDF editado', 'Salvando...');
      prog.show(20, 'Aplicando as edições...');
      result.hide();
      result.actions.innerHTML = '';
      try {
        const doc = await PDF().PDFDocument.load(source.bytes);
        const { rgb, StandardFonts, degrees } = PDF();
        let font = null;
        let totalItems = 0;
        for (const key of pagesWithItems) {
          const pIdx = Number(key) - 1;
          if (pIdx < 0 || pIdx >= doc.getPageCount()) continue;
          const page = doc.getPage(pIdx);
          const { width: pw, height: ph } = page.getSize();
          for (const it of itemsByPage[key]) {
            totalItems += 1;
            if (it.type === 'text') {
              if (!font) font = await doc.embedFont(StandardFonts.Helvetica);
              const [r, g, b] = P.hexToRgb01(it.color || '#111111');
              const lines = String(it.text || '').split(/\r?\n/);
              lines.forEach((line, i) => {
                if (!line) return;
                const y = ph - it.y * ph - it.size * 0.82 - i * it.size * 1.2;
                page.drawText(sanitizePdfText(line), { x: it.x * pw, y, size: it.size, font, color: rgb(r, g, b) });
              });
            } else if (it.type === 'image') {
              const img = it.mime === 'image/jpeg' ? await doc.embedJpg(it.bytes) : await doc.embedPng(it.bytes);
              page.drawImage(img, { x: it.x * pw, y: ph - (it.y + it.h) * ph, width: it.w * pw, height: it.h * ph });
            } else if (it.type === 'rect') {
              const [r, g, b] = P.hexToRgb01(it.color || '#e5322d');
              const opts = { x: it.x * pw, y: ph - (it.y + it.h) * ph, width: it.w * pw, height: it.h * ph };
              if (it.fill) page.drawRectangle({ ...opts, color: rgb(r, g, b) });
              else page.drawRectangle({ ...opts, borderColor: rgb(r, g, b), borderWidth: Math.max(1, Math.min(4, it.h * ph * 0.2)) });
            }
          }
        }
        prog.show(85, 'Gerando o PDF...');
        const bytes = await doc.save();
        const base = P.sanitizeName(P.baseName(source.file.name), 'documento');
        const fileName = `${base}_editado.pdf`;
        const { blob, url } = downloadBytes(bytes, fileName);
        prog.hide();
        result.actions.append(button('btn btn-primary', 'Baixar novamente', () => P.triggerDownload(url, fileName)));
        result.show('PDF editado!', `${totalItems} item(ns) em ${pagesWithItems.length} página(s) · ${fmtSize(blob.size)}`);
      } catch (err) {
        console.error(err);
        prog.hide();
        toast(err.message || 'Erro ao salvar o PDF editado.', 'error');
      } finally {
        busy = false;
        setBusy(applyBtn, false, 'Salvar PDF editado');
      }
    }
  }

  /* ===== 27. ASSINAR PDF ===== */
  function mountSignPdf(panel) {
    let source = null;
    let busy = false;
    let padInk = false;
    let uploaded = null;
    let sawUploadPreviewUrl = null;

    const dz = P.createDropzone({
      accept: '.pdf,application/pdf',
      title: 'Arraste o PDF para assinar',
      hint: 'ou clique para selecionar um arquivo',
      onFiles: loadFile
    });

    const setup = el('div', 'hidden');
    const info = makeInfoRow();
    info.actions.appendChild(button('btn btn-sm btn-ghost', 'Trocar arquivo', resetSetup));

    // Área da assinatura
    const signArea = el('div', 'sign-area');
    const padWrap = el('div', 'sign-pad-wrap');
    const padCanvas = document.createElement('canvas');
    padCanvas.width = 640;
    padCanvas.height = 220;
    padCanvas.style.width = '100%';
    padCanvas.style.height = 'auto';
    padCanvas.style.display = 'block';
    const padHint = el('div', 'sign-pad-hint', 'Assine aqui com o mouse ou o dedo');
    padWrap.append(padCanvas, padHint);
    const padCtx = padCanvas.getContext('2d');
    padCtx.lineCap = 'round';
    padCtx.lineJoin = 'round';
    padCtx.lineWidth = 4.2;
    padCtx.strokeStyle = '#111111';

    const uploadPreview = document.createElement('img');
    uploadPreview.alt = 'Prévia da assinatura enviada';
    uploadPreview.className = 'hidden';
    uploadPreview.style.cssText = 'display:none;max-width:100%;max-height:180px;background:#fff;border:1px solid var(--border);border-radius:8px;padding:8px;';
    signArea.append(padWrap, uploadPreview);

    const inkSel = selectInput([
      { value: '#111111', label: 'Preto' },
      { value: '#1d4ed8', label: 'Azul' }
    ], '#111111');
    const sigFileInput = document.createElement('input');
    sigFileInput.type = 'file';
    sigFileInput.accept = 'image/png,image/jpeg,image/webp,image/*';
    sigFileInput.hidden = true;
    sigFileInput.addEventListener('change', onSigFile);

    const inkFieldWrap = field('Cor da tinta (para desenhar)', inkSel);
    inkFieldWrap.style.minWidth = '170px';
    const sigControls = el('div', 'actions-row');
    sigControls.style.marginTop = '10px';
    const clearSignBtn = button('btn btn-sm btn-ghost', 'Limpar assinatura', clearSignature);
    const uploadBtn = button('btn btn-sm btn-ghost', 'Enviar imagem (PNG/JPG)', () => sigFileInput.click());
    sigControls.append(inkFieldWrap, clearSignBtn, uploadBtn);

    signArea.append(sigControls, sigFileInput);

    let drawing = false;
    let lastPt = null;

    function padPoint(e) {
      const r = padCanvas.getBoundingClientRect();
      return {
        x: ((e.clientX - r.left) / Math.max(1, r.width)) * padCanvas.width,
        y: ((e.clientY - r.top) / Math.max(1, r.height)) * padCanvas.height
      };
    }
    padCanvas.addEventListener('pointerdown', (e) => {
      if (uploaded) return;
      e.preventDefault();
      try { padCanvas.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      drawing = true;
      lastPt = padPoint(e);
      padCtx.strokeStyle = inkSel.value;
      padCtx.beginPath();
      padCtx.moveTo(lastPt.x, lastPt.y);
      padCtx.lineTo(lastPt.x + 0.1, lastPt.y + 0.1);
      padCtx.stroke();
      if (!padInk) { padInk = true; padWrap.classList.add('has-ink'); }
    });
    padCanvas.addEventListener('pointermove', (e) => {
      if (!drawing) return;
      const p = padPoint(e);
      padCtx.beginPath();
      padCtx.moveTo(lastPt.x, lastPt.y);
      padCtx.lineTo(p.x, p.y);
      padCtx.stroke();
      lastPt = p;
    });
    const stopDraw = () => { drawing = false; lastPt = null; };
    padCanvas.addEventListener('pointerup', stopDraw);
    padCanvas.addEventListener('pointercancel', stopDraw);
    padCanvas.addEventListener('pointerleave', stopDraw);

    function clearSignature() {
      padCtx.clearRect(0, 0, padCanvas.width, padCanvas.height);
      padInk = false;
      padWrap.classList.remove('has-ink');
      uploaded = null;
      uploadPreview.classList.add('hidden');
      uploadPreview.style.display = 'none';
      uploadPreview.removeAttribute('src');
      if (sawUploadPreviewUrl) { try { URL.revokeObjectURL(sawUploadPreviewUrl); } catch (_) { /* ignore */ } sawUploadPreviewUrl = null; }
      padWrap.classList.remove('hidden');
      uploadBtn.textContent = 'Enviar imagem (PNG/JPG)';
    }
    P.onCleanup(() => { if (sawUploadPreviewUrl) { try { URL.revokeObjectURL(sawUploadPreviewUrl); } catch (_) { /* ignore */ } } });

    async function onSigFile() {
      const file = sigFileInput.files && sigFileInput.files[0];
      sigFileInput.value = '';
      if (!file) return;
      if (!/^image\//.test(file.type || '') && !/\.(png|jpe?g|webp)$/i.test(file.name || '')) { toast('Selecione uma imagem PNG ou JPG.', 'error'); return; }
      try {
        const url = URL.createObjectURL(file);
        const img = await new Promise((resolve, reject) => {
          const i = new Image();
          i.onload = () => resolve(i);
          i.onerror = () => reject(new Error('Não foi possível abrir a imagem.'));
          i.src = url;
        });
        const w0 = img.naturalWidth || img.width || 1;
        const h0 = img.naturalHeight || img.height || 1;
        let bytes;
        let mime;
        if (file.type === 'image/jpeg') {
          bytes = new Uint8Array(await file.arrayBuffer());
          mime = 'image/jpeg';
        } else if (file.type === 'image/png') {
          bytes = new Uint8Array(await file.arrayBuffer());
          mime = 'image/png';
        } else {
          const c = await imageFileToCanvas(file, 1200);
          bytes = await canvasToPngBytes(c);
          mime = 'image/png';
        }
        uploaded = { bytes, mime, w: w0, h: h0 };
        if (sawUploadPreviewUrl) { try { URL.revokeObjectURL(sawUploadPreviewUrl); } catch (_) { /* ignore */ } }
        sawUploadPreviewUrl = url;
        uploadPreview.src = url;
        uploadPreview.classList.remove('hidden');
        uploadPreview.style.display = 'block';
        padWrap.classList.add('hidden');
        uploadBtn.textContent = 'Trocar imagem';
      } catch (err) {
        toast(err.message || 'Não foi possível carregar a imagem.', 'error');
      }
    }

    const posSel = selectInput([
      { value: 'bottom-right', label: 'Rodapé direito' },
      { value: 'bottom-center', label: 'Rodapé centralizado' },
      { value: 'bottom-left', label: 'Rodapé esquerdo' },
      { value: 'middle', label: 'Meio da página' },
      { value: 'top-right', label: 'Topo direito' }
    ], 'bottom-right');
    const pageInput = textInput({ placeholder: 'Última' });
    const sizeInput = document.createElement('input');
    sizeInput.type = 'range';
    sizeInput.min = '10';
    sizeInput.max = '50';
    sizeInput.step = '1';
    sizeInput.value = '25';
    sizeInput.className = 'range';
    const sizeOut = el('output', 'range-out', '25%');
    sizeInput.addEventListener('input', () => { sizeOut.textContent = `${sizeInput.value}%`; });
    const sizeWrap = el('div', 'range-wrap');
    sizeWrap.append(sizeInput, sizeOut);
    const dateCheck = makeCheck('Incluir a data de hoje abaixo da assinatura', true);

    const options = el('div', 'options-grid');
    const signField = field('Assinatura', signArea, 'Desenhe com o mouse ou o dedo, ou envie uma imagem PNG/JPG da sua assinatura.');
    signField.classList.add('span-2');
    options.append(
      signField,
      field('Posição na página', posSel),
      field('Página', pageInput, 'Deixe em branco para assinar a última página.'),
      field('Tamanho (% da largura)', sizeWrap),
      field('Data', dateCheck.wrap)
    );

    const actions = el('div', 'actions-row');
    const applyBtn = button('btn btn-primary btn-lg', 'Assinar e baixar PDF', start);
    actions.appendChild(applyBtn);

    setup.append(info.row, options, actions);
    const prog = makeProgress();
    const result = makeResultBox();
    panel.append(dz.node, setup, prog.wrap, result.box);

    async function loadFile(files) {
      const file = files[0];
      if (!file) return;
      if (!P.isPdfFile(file)) { toast('Selecione um arquivo PDF.', 'error'); return; }
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const doc = await P.loadPdfBytes(bytes, file.name);
        source = { file, pages: doc.getPageCount(), bytes };
        info.name.textContent = file.name;
        info.sub.textContent = `${fmtSize(file.size)} · ${fmtPages(source.pages)}`;
        pageInput.value = '';
        dz.node.classList.add('hidden');
        setup.classList.remove('hidden');
        result.hide();
        prog.hide();
      } catch (err) {
        toast(err.message, 'error');
      }
    }

    function resetSetup() {
      source = null;
      setup.classList.add('hidden');
      dz.node.classList.remove('hidden');
      result.hide();
      prog.hide();
    }

    async function start() {
      if (!source || busy) return;
      let sig;
      if (uploaded) {
        sig = uploaded;
      } else if (padInk) {
        const bytes = await canvasToPngBytes(padCanvas);
        sig = { bytes, mime: 'image/png', w: padCanvas.width, h: padCanvas.height };
      } else {
        toast('Desenhe ou envie uma assinatura primeiro.', 'error');
        return;
      }
      let pageIdx = source.pages - 1;
      if (pageInput.value.trim()) {
        const n = parseInt(pageInput.value.trim(), 10);
        if (!Number.isFinite(n) || n < 1 || n > source.pages) { toast(`A página deve estar entre 1 e ${source.pages}.`, 'error'); pageInput.focus(); return; }
        pageIdx = n - 1;
      }
      busy = true;
      setBusy(applyBtn, true, 'Assinar e baixar PDF', 'Assinando...');
      prog.show(25, 'Aplicando a assinatura...');
      result.hide();
      result.actions.innerHTML = '';
      try {
        const { rgb, StandardFonts } = PDF();
        const doc = await PDF().PDFDocument.load(source.bytes);
        const page = doc.getPage(pageIdx);
        const { width: pw, height: ph } = page.getSize();
        const img = sig.mime === 'image/jpeg' ? await doc.embedJpg(sig.bytes) : await doc.embedPng(sig.bytes);
        const pct = parseInt(sizeInput.value, 10) || 25;
        const sigW = pw * (pct / 100);
        const sigH = sigW * (sig.h / Math.max(1, sig.w));
        const margin = Math.min(pw, ph) * 0.06;
        let x = pw - margin - sigW;
        let y = margin;
        if (posSel.value === 'bottom-center') { x = (pw - sigW) / 2; y = margin; }
        else if (posSel.value === 'bottom-left') { x = margin; y = margin; }
        else if (posSel.value === 'middle') { x = (pw - sigW) / 2; y = (ph - sigH) / 2; }
        else if (posSel.value === 'top-right') { x = pw - margin - sigW; y = ph - margin - sigH; }
        x = Math.max(0, x);
        y = Math.max(0, y);
        page.drawImage(img, { x, y, width: sigW, height: sigH });
        if (dateCheck.input.checked) {
          const font = await doc.embedFont(StandardFonts.Helvetica);
          const text = new Date().toLocaleDateString('pt-BR');
          const size = Math.max(8, Math.min(14, sigH * 0.3));
          const tw = font.widthOfTextAtSize(text, size);
          const ty = y - size * 1.25;
          if (ty > 4) page.drawText(text, { x: x + Math.max(0, (sigW - tw) / 2), y: ty, size, font, color: rgb(0.16, 0.16, 0.19) });
        }
        prog.show(85, 'Finalizando...');
        const bytes = await doc.save();
        const base = P.sanitizeName(P.baseName(source.file.name), 'documento');
        const fileName = `${base}_assinado.pdf`;
        const { blob, url } = downloadBytes(bytes, fileName);
        prog.hide();
        result.actions.append(button('btn btn-primary', 'Baixar novamente', () => P.triggerDownload(url, fileName)));
        result.show('PDF assinado!', `Página ${pageIdx + 1} de ${source.pages} · ${fmtSize(blob.size)}`);
      } catch (err) {
        console.error(err);
        prog.hide();
        toast(err.message || 'Erro ao assinar o PDF.', 'error');
      } finally {
        busy = false;
        setBusy(applyBtn, false, 'Assinar e baixar PDF');
      }
    }
  }

  /* ===== 28. PROTEGER PDF ===== */
  function randomOwnerPassword() {
    const a = new Uint8Array(18);
    (window.crypto || window.msCrypto).getRandomValues(a);
    return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
  }

  function mountProtectPdf(panel) {
    let source = null;
    let busy = false;

    const dz = P.createDropzone({
      accept: '.pdf,application/pdf',
      title: 'Arraste o PDF para proteger',
      hint: 'ou clique para selecionar um arquivo',
      onFiles: loadFile
    });

    const setup = el('div', 'hidden');
    const info = makeInfoRow();
    info.actions.appendChild(button('btn btn-sm btn-ghost', 'Trocar arquivo', resetSetup));
    const passInput = textInput({ type: 'password', placeholder: 'Digite uma senha' });
    passInput.autocomplete = 'new-password';
    const pass2Input = textInput({ type: 'password', placeholder: 'Repita a senha' });
    pass2Input.autocomplete = 'new-password';

    const permsWrap = el('div');
    permsWrap.style.cssText = 'display:flex;flex-wrap:wrap;gap:10px 18px;padding:2px 0;';
    const allowPrint = makeCheck('Permitir imprimir', true);
    const allowCopy = makeCheck('Permitir copiar texto', false);
    const allowEdit = makeCheck('Permitir editar o conteúdo', false);
    permsWrap.append(allowPrint.wrap, allowCopy.wrap, allowEdit.wrap);

    const options = el('div', 'options-grid');
    const permsField = field('Permissões para quem abrir com a senha', permsWrap, 'Leitores de PDF respeitam essas restrições. O arquivo é criptografado com AES-256.');
    permsField.classList.add('span-2');
    options.append(
      field('Senha de abertura', passInput, 'Guarde bem esta senha: ela não pode ser recuperada depois.'),
      field('Confirme a senha', pass2Input, 'Digite exatamente igual à senha acima.'),
      permsField
    );
    const actions = el('div', 'actions-row');
    const applyBtn = button('btn btn-primary btn-lg', 'Proteger PDF', start);
    actions.appendChild(applyBtn);
    setup.append(info.row, options, actions);

    const prog = makeProgress();
    const result = makeResultBox();
    panel.append(dz.node, setup, prog.wrap, result.box);

    async function loadFile(files) {
      const file = files[0];
      if (!file) return;
      if (!P.isPdfFile(file)) { toast('Selecione um arquivo PDF.', 'error'); return; }
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const doc = await PDF().PDFDocument.load(bytes, { ignoreEncryption: true });
        if (doc.isEncrypted) { toast('Este PDF já está protegido por senha. Use "Desbloquear PDF" se quiser removê-la.', 'info'); return; }
        source = { file, bytes, pages: doc.getPageCount() };
        info.name.textContent = file.name;
        info.sub.textContent = `${fmtSize(file.size)} · ${fmtPages(source.pages)}`;
        passInput.value = '';
        pass2Input.value = '';
        allowPrint.input.checked = true;
        allowCopy.input.checked = false;
        allowEdit.input.checked = false;
        dz.node.classList.add('hidden');
        setup.classList.remove('hidden');
        result.hide();
        prog.hide();
      } catch (err) {
        toast(err.message || 'Não foi possível abrir o PDF.', 'error');
      }
    }

    function resetSetup() {
      source = null;
      setup.classList.add('hidden');
      dz.node.classList.remove('hidden');
      result.hide();
      prog.hide();
    }

    async function start() {
      if (!source || busy) return;
      const pass = passInput.value;
      if (!pass) { toast('Digite uma senha para proteger o PDF.', 'error'); passInput.focus(); return; }
      if (pass !== pass2Input.value) { toast('As senhas não coincidem. Digite a mesma senha nos dois campos.', 'error'); pass2Input.focus(); return; }
      busy = true;
      setBusy(applyBtn, true, 'Proteger PDF', 'Protegendo...');
      prog.show(30, 'Criptografando o documento...');
      result.hide();
      result.actions.innerHTML = '';
      try {
        const doc = await PDF().PDFDocument.load(source.bytes);
        const allowEditVal = allowEdit.input.checked;
        await doc.encrypt({
          userPassword: pass,
          ownerPassword: randomOwnerPassword(),
          permissions: {
            printing: allowPrint.input.checked ? 'highResolution' : false,
            copying: allowCopy.input.checked,
            modifying: allowEditVal,
            annotating: allowEditVal,
            fillingForms: allowEditVal,
            documentAssembly: allowEditVal,
            contentAccessibility: true
          }
        });
        prog.show(80, 'Finalizando...');
        const bytes = await doc.save();
        const base = P.sanitizeName(P.baseName(source.file.name), 'documento');
        const fileName = `${base}_protegido.pdf`;
        const { blob, url } = downloadBytes(bytes, fileName);
        prog.hide();
        passInput.value = '';
        pass2Input.value = '';
        result.actions.append(button('btn btn-primary', 'Baixar novamente', () => P.triggerDownload(url, fileName)));
        result.show('PDF protegido!', `${fmtPages(source.pages)} · criptografia AES-256 · ${fmtSize(blob.size)}`);
      } catch (err) {
        console.error(err);
        prog.hide();
        toast(err.message || 'Erro ao proteger o PDF.', 'error');
      } finally {
        busy = false;
        setBusy(applyBtn, false, 'Proteger PDF');
      }
    }
  }

  /* ===== 29. DESBLOQUEAR PDF ===== */
  function mountUnlockPdf(panel) {
    let source = null;
    let busy = false;

    const dz = P.createDropzone({
      accept: '.pdf,application/pdf',
      title: 'Arraste o PDF protegido por senha',
      hint: 'ou clique para selecionar um arquivo',
      onFiles: loadFile
    });

    const setup = el('div', 'hidden');
    const info = makeInfoRow();
    info.actions.appendChild(button('btn btn-sm btn-ghost', 'Trocar arquivo', resetSetup));
    const passInput = textInput({ type: 'password', placeholder: 'Digite a senha do documento' });
    passInput.autocomplete = 'off';
    const options = el('div', 'options-grid');
    options.append(
      field('Senha do documento', passInput, 'A senha é usada apenas aqui, no seu navegador. Ela não é enviada para lugar nenhum e não fica salva.')
    );
    const actions = el('div', 'actions-row');
    const applyBtn = button('btn btn-primary btn-lg', 'Desbloquear PDF', start);
    actions.appendChild(applyBtn);
    setup.append(info.row, options, actions);

    const prog = makeProgress();
    const result = makeResultBox();
    panel.append(dz.node, setup, prog.wrap, result.box);

    async function loadFile(files) {
      const file = files[0];
      if (!file) return;
      if (!P.isPdfFile(file)) { toast('Selecione um arquivo PDF.', 'error'); return; }
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        let doc;
        try {
          doc = await PDF().PDFDocument.load(bytes, { ignoreEncryption: true });
        } catch (err) {
          toast('Não foi possível ler o PDF. Se ele estiver danificado, tente "Reparar PDF".', 'error');
          return;
        }
        if (!doc.isEncrypted) {
          toast('Este PDF não está protegido por senha.', 'info');
          return;
        }
        source = { file, bytes, pages: doc.getPageCount() };
        info.name.textContent = file.name;
        info.sub.textContent = `${fmtSize(file.size)} · ${fmtPages(source.pages)} · protegido por senha`;
        passInput.value = '';
        dz.node.classList.add('hidden');
        setup.classList.remove('hidden');
        result.hide();
        prog.hide();
        passInput.focus();
      } catch (err) {
        toast(err.message || 'Não foi possível abrir o PDF.', 'error');
      }
    }

    function resetSetup() {
      source = null;
      setup.classList.add('hidden');
      dz.node.classList.remove('hidden');
      result.hide();
      prog.hide();
    }

    async function start() {
      if (!source || busy) return;
      const pass = passInput.value;
      busy = true;
      setBusy(applyBtn, true, 'Desbloquear PDF', 'Desbloqueando...');
      prog.show(30, 'Abrindo o documento com a senha...');
      result.hide();
      result.actions.innerHTML = '';
      try {
        let doc;
        try {
          doc = await PDF().PDFDocument.load(source.bytes, { password: pass });
        } catch (err) {
          const msg = String((err && err.message) || '');
          if (/password|senha|incorrect|decrypt/i.test(msg)) {
            prog.hide();
            toast('Senha incorreta. Confira e tente novamente.', 'error');
            setBusy(applyBtn, false, 'Desbloquear PDF');
            busy = false;
            passInput.focus();
            passInput.select();
            return;
          }
          throw err;
        }
        prog.show(65, 'Removendo a proteção...');
        const out = await PDF().PDFDocument.create();
        const copied = await out.copyPages(doc, doc.getPageIndices());
        copied.forEach((p) => out.addPage(p));
        const bytes = await out.save();
        const base = P.sanitizeName(P.baseName(source.file.name), 'documento');
        const fileName = `${base}_desbloqueado.pdf`;
        const { blob, url } = downloadBytes(bytes, fileName);
        prog.hide();
        passInput.value = '';
        result.actions.append(button('btn btn-primary', 'Baixar novamente', () => P.triggerDownload(url, fileName)));
        result.show('PDF desbloqueado!', `${fmtPages(copied.length)} · ${fmtSize(blob.size)} · agora abre sem senha`);
      } catch (err) {
        console.error(err);
        prog.hide();
        toast(err.message || 'Não foi possível desbloquear este PDF.', 'error');
      } finally {
        busy = false;
        setBusy(applyBtn, false, 'Desbloquear PDF');
      }
    }
  }

  /* ===== 30. PDF PARA PDF/A ===== */
  function buildPdfaXmp(title) {
    const iso = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    const t = P.xmlEscape(title);
    return `<?xpacket begin="\uFEFF" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
 <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
  <rdf:Description rdf:about="" xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/">
   <pdfaid:part>1</pdfaid:part>
   <pdfaid:conformance>B</pdfaid:conformance>
  </rdf:Description>
  <rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/">
   <dc:title><rdf:Alt><rdf:li xml:lang="x-default">${t}</rdf:li></rdf:Alt></dc:title>
   <dc:creator><rdf:Seq><rdf:li>PDF Fusion</rdf:li></rdf:Seq></dc:creator>
  </rdf:Description>
  <rdf:Description rdf:about="" xmlns:xmp="http://ns.adobe.com/xap/1.0/">
   <xmp:CreatorTool>PDF Fusion</xmp:CreatorTool>
   <xmp:CreateDate>${iso}</xmp:CreateDate>
   <xmp:ModifyDate>${iso}</xmp:ModifyDate>
  </rdf:Description>
  <rdf:Description rdf:about="" xmlns:pdf="http://ns.adobe.com/pdf/1.3/">
   <pdf:Producer>PDF Fusion</pdf:Producer>
  </rdf:Description>
 </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`;
  }

  function mountPdfToPdfa(panel) {
    let source = null;
    let busy = false;

    const dz = P.createDropzone({
      accept: '.pdf,application/pdf',
      title: 'Arraste o PDF para converter em PDF/A',
      hint: 'ou clique para selecionar um arquivo',
      onFiles: loadFile
    });

    const setup = el('div', 'hidden');
    const info = makeInfoRow();
    info.actions.appendChild(button('btn btn-sm btn-ghost', 'Trocar arquivo', resetSetup));
    const resSel = selectInput([
      { value: '200', label: 'Alta — 200 dpi' },
      { value: '150', label: 'Média — 150 dpi' }
    ], '200');
    const options = el('div', 'options-grid');
    const resField = field('Qualidade das páginas', resSel, 'As páginas são recriadas como imagem para garantir um arquivo autocontido, com metadados PDF/A-1b e perfil de saída sRGB. O texto deixa de ser selecionável.');
    resField.classList.add('span-2');
    options.append(resField);
    const actions = el('div', 'actions-row');
    const applyBtn = button('btn btn-primary btn-lg', 'Converter para PDF/A', start);
    actions.appendChild(applyBtn);
    setup.append(info.row, options, actions);

    const prog = makeProgress();
    const result = makeResultBox();
    panel.append(dz.node, setup, prog.wrap, result.box);

    async function loadFile(files) {
      const file = files[0];
      if (!file) return;
      if (!P.isPdfFile(file)) { toast('Selecione um arquivo PDF.', 'error'); return; }
      try {
        const doc = await P.loadPdf(file);
        source = { file, pages: doc.getPageCount() };
        info.name.textContent = file.name;
        info.sub.textContent = `${fmtSize(file.size)} · ${fmtPages(source.pages)}`;
        dz.node.classList.add('hidden');
        setup.classList.remove('hidden');
        result.hide();
        prog.hide();
      } catch (err) {
        toast(err.message, 'error');
      }
    }

    function resetSetup() {
      source = null;
      setup.classList.add('hidden');
      dz.node.classList.remove('hidden');
      result.hide();
      prog.hide();
    }

    async function start() {
      if (!source || busy) return;
      busy = true;
      setBusy(applyBtn, true, 'Converter para PDF/A', 'Convertendo...');
      prog.show(4, 'Preparando a conversão...');
      result.hide();
      result.actions.innerHTML = '';
      let pdfDoc = null;
      try {
        const dpi = parseInt(resSel.value, 10) || 200;
        pdfDoc = await P.openPdfJs(source.file);
        const total = pdfDoc.numPages;
        const out = await PDF().PDFDocument.create();
        for (let p = 1; p <= total; p += 1) {
          const vp1 = (await pdfDoc.getPage(p)).getViewport({ scale: 1 });
          const longSide = Math.max(vp1.width, vp1.height);
          const scale = Math.min(dpi / 72, 3000 / Math.max(1, longSide));
          const { canvas } = await renderPageCanvas(pdfDoc, p, scale);
          const jpg = await canvasToJpegBytes(canvas, 0.9);
          const img = await out.embedJpg(jpg);
          const page = out.addPage([vp1.width, vp1.height]);
          page.drawImage(img, { x: 0, y: 0, width: vp1.width, height: vp1.height });
          prog.show(4 + Math.round((p / total) * 82), `Convertendo página ${p} de ${total}...`);
          await P.sleep(0);
        }
        const base = P.sanitizeName(P.baseName(source.file.name), 'documento');
        const now = new Date();
        out.setTitle(base);
        out.setCreator('PDF Fusion');
        out.setProducer('PDF Fusion');
        out.setCreationDate(now);
        out.setModificationDate(now);

        // Metadados XMP + OutputIntent (PDF/A-1b)
        try {
          const { PDFName, PDFHexString, PDFRawStream } = PDF();
          const ctx = out.context;
          const xmpBytes = new TextEncoder().encode(buildPdfaXmp(base));
          let stream;
          if (PDFRawStream && typeof PDFRawStream.of === 'function') {
            stream = PDFRawStream.of(ctx.obj({ Type: 'Metadata', Subtype: 'XML' }), xmpBytes);
          } else {
            stream = ctx.flateStream(xmpBytes, { Type: 'Metadata', Subtype: 'XML' });
          }
          const metaRef = ctx.register(stream);
          out.catalog.set(PDFName.of('Metadata'), metaRef);
          const oi = ctx.obj({
            Type: 'OutputIntent',
            S: 'GTS_PDFA1',
            OutputConditionIdentifier: PDFHexString.fromText('sRGB IEC61966-2.1'),
            Info: PDFHexString.fromText('sRGB IEC61966-2.1'),
            RegistryName: PDFHexString.fromText('http://www.color.org')
          });
          out.catalog.set(PDFName.of('OutputIntents'), ctx.obj([oi]));
        } catch (metaErr) {
          console.warn('PDF/A metadata:', metaErr);
        }

        prog.show(92, 'Finalizando...');
        const bytes = await out.save();
        const fileName = `${base}_pdfa.pdf`;
        const { blob, url } = downloadBytes(bytes, fileName);
        prog.hide();
        result.actions.append(button('btn btn-primary', 'Baixar novamente', () => P.triggerDownload(url, fileName)));
        result.show('PDF/A gerado!', `${fmtPages(total)} · PDF/A-1b simplificado (${dpi} dpi, páginas em imagem) · ${fmtSize(blob.size)}`);
      } catch (err) {
        console.error(err);
        prog.hide();
        toast(err.message || 'Erro ao converter para PDF/A.', 'error');
      } finally {
        if (pdfDoc) { try { pdfDoc.destroy(); } catch (_) { /* ignore */ } }
        busy = false;
        setBusy(applyBtn, false, 'Converter para PDF/A');
      }
    }
  }

  /* ===== 31. PDF PARA MARKDOWN ===== */
  async function extractStyledLines(doc, onProgress) {
    const pagesOut = [];
    const total = doc.numPages;
    for (let p = 1; p <= total; p += 1) {
      if (onProgress) onProgress(p, total);
      const page = await doc.getPage(p);
      const tc = await page.getTextContent();
      const rows = [];
      for (const item of tc.items) {
        const str = item.str;
        if (!str || !str.trim()) continue;
        const tr = item.transform || [1, 0, 0, 1, 0, 0];
        const x = tr[4];
        const y = tr[5];
        const size = Math.max(1, Math.hypot(tr[2], tr[3]) || Math.abs(tr[3]) || item.height || 10);
        let row = null;
        for (const r of rows) {
          if (Math.abs(r.y - y) <= Math.max(2, size * 0.45)) { row = r; break; }
        }
        if (!row) { row = { y, items: [], size: 0 }; rows.push(row); }
        row.items.push({ x, str, w: item.width || 0, size });
        if (size > row.size) row.size = size;
      }
      rows.sort((a, b) => b.y - a.y);
      const lines = [];
      for (const row of rows) {
        row.items.sort((a, b) => a.x - b.x);
        let cur = '';
        let prevEnd = null;
        for (const it of row.items) {
          const size = it.size || 10;
          if (prevEnd !== null) {
            const gap = it.x - prevEnd;
            if (gap > Math.max(8, size * 1.15)) cur += ' ';
            else if (gap > size * 0.15 && cur && !/\s$/.test(cur) && !/^\s/.test(it.str)) cur += ' ';
          }
          cur += it.str;
          prevEnd = it.x + it.w;
        }
        const text = cur.replace(/\s+/g, ' ').trim();
        if (text) lines.push({ text, size: row.size, y: row.y });
      }
      pagesOut.push({ page: p, lines });
      if (p % 4 === 0) await P.sleep(0);
    }
    return pagesOut;
  }

  function pagesToMarkdown(pages) {
    const weight = {};
    pages.forEach((pg) => pg.lines.forEach((l) => {
      const key = (Math.round(l.size * 2) / 2).toFixed(1);
      weight[key] = (weight[key] || 0) + l.text.length;
    }));
    let bodyKey = null;
    let best = -1;
    Object.keys(weight).forEach((k) => { if (weight[k] > best) { best = weight[k]; bodyKey = k; } });
    const bodySize = bodyKey ? parseFloat(bodyKey) : 11;
    const escapeMd = (s) => s.replace(/([*_`])/g, '\\$1').replace(/^(\s*)([#>+-])(\s)/, '$1\\$2$3');
    const blocks = [];

    pages.forEach((pg, idx) => {
      if (idx > 0) blocks.push({ md: '---', kind: 'other' });
      let para = [];
      let prevY = null;
      let prevSize = null;
      const flush = () => {
        if (para.length) { blocks.push({ md: para.join(' '), kind: 'p' }); para = []; }
      };
      pg.lines.forEach((line) => {
        const text = line.text;
        const ratio = line.size / bodySize;
        const heading = ratio >= 1.6 ? '#' : ratio >= 1.3 ? '##' : ratio >= 1.12 ? '###' : null;
        const bullet = /^[•▪◦●○·\-–—*]\s+(.*)$/.exec(text);
        const num = /^(\d{1,3})[.)]\s+(.*)$/.exec(text);
        if (heading) {
          flush();
          blocks.push({ md: `${heading} ${escapeMd(text)}`, kind: 'other' });
        } else if (bullet) {
          flush();
          blocks.push({ md: `- ${escapeMd(bullet[1])}`, kind: 'li' });
        } else if (num) {
          flush();
          blocks.push({ md: `${num[1]}. ${escapeMd(num[2])}`, kind: 'li' });
        } else {
          const bigGap = prevY !== null && (prevY - line.y) > Math.max(line.size, prevSize || line.size) * 1.9;
          const sizeJump = prevSize !== null && Math.abs(line.size - prevSize) > 1.2;
          if (para.length && (bigGap || sizeJump)) flush();
          para.push(escapeMd(text));
          if (/[.!?;:]$/.test(text)) flush();
        }
        prevY = line.y;
        prevSize = line.size;
      });
      flush();
    });

    let md = '';
    blocks.forEach((b, i) => {
      if (i === 0) md = b.md;
      else if (b.kind === 'li' && blocks[i - 1].kind === 'li') md += '\n' + b.md;
      else md += '\n\n' + b.md;
    });
    return `${md}\n`;
  }

  function mountPdfToMarkdown(panel) {
    let source = null;
    let busy = false;

    const dz = P.createDropzone({
      accept: '.pdf,application/pdf',
      title: 'Arraste o PDF para converter em Markdown',
      hint: 'ou clique para selecionar um arquivo',
      onFiles: loadFile
    });

    const setup = el('div', 'hidden');
    const info = makeInfoRow();
    info.actions.appendChild(button('btn btn-sm btn-ghost', 'Trocar arquivo', resetSetup));
    const note = el('p', 'summary-bar', 'Títulos são identificados pelo tamanho da fonte, listas por marcadores e o restante vira parágrafos. Tabelas e colunas lado a lado podem perder o alinhamento.');
    const actions = el('div', 'actions-row');
    const applyBtn = button('btn btn-primary btn-lg', 'Converter para Markdown', start);
    actions.appendChild(applyBtn);
    setup.append(info.row, note, actions);

    const prog = makeProgress();
    const result = makeResultBox();
    panel.append(dz.node, setup, prog.wrap, result.box);

    async function loadFile(files) {
      const file = files[0];
      if (!file) return;
      if (!P.isPdfFile(file)) { toast('Selecione um arquivo PDF.', 'error'); return; }
      try {
        const doc = await P.loadPdf(file);
        source = { file, pages: doc.getPageCount() };
        info.name.textContent = file.name;
        info.sub.textContent = `${fmtSize(file.size)} · ${fmtPages(source.pages)}`;
        dz.node.classList.add('hidden');
        setup.classList.remove('hidden');
        result.hide();
        prog.hide();
      } catch (err) {
        toast(err.message, 'error');
      }
    }

    function resetSetup() {
      source = null;
      setup.classList.add('hidden');
      dz.node.classList.remove('hidden');
      result.hide();
      prog.hide();
    }

    async function start() {
      if (!source || busy) return;
      busy = true;
      setBusy(applyBtn, true, 'Converter para Markdown', 'Convertendo...');
      prog.show(8, 'Lendo o texto...');
      result.hide();
      result.actions.innerHTML = '';
      let pdfDoc = null;
      try {
        pdfDoc = await P.openPdfJs(source.file);
        const pages = await extractStyledLines(pdfDoc, (p, t) => prog.show(8 + (p / t) * 77, `Lendo página ${p} de ${t}...`));
        const lineCount = pages.reduce((s, pg) => s + pg.lines.length, 0);
        if (!lineCount) throw new Error('Não encontramos texto neste PDF. Se ele for digitalizado, use "OCR PDF" primeiro.');
        prog.show(90, 'Montando o Markdown...');
        const md = pagesToMarkdown(pages);
        const bytes = new TextEncoder().encode(md);
        const base = P.sanitizeName(P.baseName(source.file.name), 'documento');
        const fileName = `${base}.md`;
        const { blob, url } = downloadBytes(bytes, fileName, 'text/markdown;charset=utf-8');
        prog.hide();
        result.actions.append(button('btn btn-primary', 'Baixar novamente', () => P.triggerDownload(url, fileName)));
        result.show('Markdown gerado!', `${fmtPages(pages.length)} · ${lineCount} linhas de texto · ${fmtSize(blob.size)}`);
      } catch (err) {
        console.error(err);
        prog.hide();
        toast(err.message || 'Erro ao converter para Markdown.', 'error');
      } finally {
        if (pdfDoc) { try { pdfDoc.destroy(); } catch (_) { /* ignore */ } }
        busy = false;
        setBusy(applyBtn, false, 'Converter para Markdown');
      }
    }
  }

  /* ===== 32. FORMULÁRIOS PDF ===== */
  function mountPdfForms(panel) {
    let source = null;
    let busy = false;
    let entries = [];

    const dz = P.createDropzone({
      accept: '.pdf,application/pdf',
      title: 'Arraste o PDF com formulário',
      hint: 'ou clique para selecionar um arquivo',
      onFiles: loadFile
    });

    const setup = el('div', 'hidden');
    const info = makeInfoRow();
    info.actions.appendChild(button('btn btn-sm btn-ghost', 'Trocar arquivo', resetSetup));
    const fieldsWrap = el('div', 'form-fields');
    const emptyBox = el('div', 'search-empty hidden');
    emptyBox.style.cssText = 'max-width:none;margin:16px 0 0;text-align:left;';
    const emptyStrong = el('strong', '', 'Nenhum campo de formulário encontrado');
    const emptyText = el('span', '', 'Este PDF não tem campos preenchíveis (AcroForm). Para escrever por cima use "Editar PDF", ou assine com "Assinar PDF".');
    emptyBox.append(emptyStrong, emptyText);
    const flattenCheck = makeCheck('Achatar formulário (os campos deixam de ser editáveis depois)', false);
    const flattenField = field('Ao salvar', flattenCheck.wrap, 'Achatar transforma os campos preenchidos em conteúdo fixo da página.');
    flattenField.classList.add('span-2');
    const options = el('div', 'options-grid');
    options.append(flattenField);

    const actions = el('div', 'actions-row');
    const applyBtn = button('btn btn-primary btn-lg', 'Preencher e baixar PDF', start);
    actions.appendChild(applyBtn);
    setup.append(info.row, fieldsWrap, emptyBox, options, actions);

    const prog = makeProgress();
    const result = makeResultBox();
    panel.append(dz.node, setup, prog.wrap, result.box);

    function fieldKind(f) {
      // A build minificada do pdf-lib troca os nomes das classes; usa instanceof com fallback por métodos.
      const L = window.PDFLib || {};
      if (L.PDFCheckBox && f instanceof L.PDFCheckBox) return 'check';
      if (L.PDFRadioGroup && f instanceof L.PDFRadioGroup) return 'radio';
      if (L.PDFDropdown && f instanceof L.PDFDropdown) return 'dropdown';
      if (L.PDFOptionList && f instanceof L.PDFOptionList) return 'optionlist';
      if (L.PDFTextField && f instanceof L.PDFTextField) return 'text';
      if (typeof f.isChecked === 'function') return 'check';
      if (typeof f.getText === 'function' || typeof f.isMultiline === 'function') return 'text';
      if (typeof f.getOptions === 'function' && typeof f.getSelected === 'function') return 'dropdown';
      return 'other';
    }

    function labelFor(name, kindLabel) {
      const lab = el('span', 'field-label');
      lab.append(document.createTextNode(name), document.createTextNode(' '), el('span', 'field-kind', kindLabel));
      return lab;
    }

    async function loadFile(files) {
      const file = files[0];
      if (!file) return;
      if (!P.isPdfFile(file)) { toast('Selecione um arquivo PDF.', 'error'); return; }
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const L = PDF();
        let doc;
        try {
          doc = await L.PDFDocument.load(bytes, { ignoreEncryption: true });
        } catch (err) {
          toast('Não foi possível ler o PDF.', 'error');
          return;
        }
        if (doc.isEncrypted) { toast(`"${file.name}" está protegido por senha. Use "Desbloquear PDF" primeiro.`, 'error'); return; }
        doc = await L.PDFDocument.load(bytes);
        const form = doc.getForm();
        const fields = form.getFields();
        source = { file, bytes, pages: doc.getPageCount() };
        entries = [];
        fieldsWrap.innerHTML = '';
        let fillable = 0;
        let ignored = 0;

        fields.forEach((f) => {
          let name = '';
          try { name = f.getName(); } catch (_) { name = ''; }
          const kind = fieldKind(f);
          if (!name || kind === 'other') { ignored += 1; return; }
          try {
            if (f.isReadOnly && f.isReadOnly()) { ignored += 1; return; }
          } catch (_) { /* ignore */ }
          if (kind === 'text') {
            let val = '';
            let multiline = false;
            try { val = f.getText() || ''; } catch (_) { val = ''; }
            try { multiline = !!(f.isMultiline && f.isMultiline()); } catch (_) { multiline = false; }
            let control;
            if (multiline) {
              control = document.createElement('textarea');
              control.className = 'input';
              control.rows = 2;
              control.value = val;
            } else {
              control = textInput({ value: val, placeholder: 'Digite aqui' });
            }
            const fw = el('div', 'field');
            fw.append(labelFor(name, 'Texto'), control);
            fieldsWrap.append(fw);
            entries.push({ name, kind, input: control });
            fillable += 1;
          } else if (kind === 'check') {
            let checked = false;
            try { checked = !!f.isChecked(); } catch (_) { checked = false; }
            const wrap = el('label', 'check-field');
            const input = document.createElement('input');
            input.type = 'checkbox';
            input.checked = checked;
            wrap.append(input, document.createTextNode(name), document.createTextNode(' '), el('span', 'field-kind', 'Caixa de seleção'));
            fieldsWrap.append(wrap);
            entries.push({ name, kind, input });
            fillable += 1;
          } else {
            let opts = [];
            let selected = '';
            try { opts = f.getOptions() || []; } catch (_) { opts = []; }
            try {
              const sel = f.getSelected ? f.getSelected() : [];
              selected = (sel && sel[0]) || '';
            } catch (_) { selected = ''; }
            const kindLabel = kind === 'radio' ? 'Opções' : 'Lista';
            const sel = document.createElement('select');
            sel.className = 'input';
            const blank = document.createElement('option');
            blank.value = '';
            blank.textContent = '(em branco)';
            sel.append(blank);
            opts.forEach((o) => {
              const op = document.createElement('option');
              op.value = o;
              op.textContent = o;
              if (o === selected) op.selected = true;
              sel.append(op);
            });
            const fw = el('div', 'field');
            fw.append(labelFor(name, kindLabel), sel);
            fieldsWrap.append(fw);
            entries.push({ name, kind, input: sel });
            fillable += 1;
          }
        });

        info.name.textContent = file.name;
        info.sub.textContent = `${fmtSize(file.size)} · ${fmtPages(source.pages)} · ${fields.length} campo(s) no formulário`;
        const hasFields = fillable > 0;
        fieldsWrap.classList.toggle('hidden', !hasFields);
        emptyBox.classList.toggle('hidden', hasFields);
        options.classList.toggle('hidden', !hasFields);
        actions.classList.toggle('hidden', !hasFields);
        if (!hasFields && ignored > 0) {
          emptyStrong.textContent = 'Nenhum campo preenchível encontrado';
          emptyText.textContent = `O PDF tem ${ignored} campo(s) que não podem ser preenchidos aqui (como botões ou assinaturas digitais). Para escrever por cima use "Editar PDF".`;
        } else if (hasFields && ignored > 0) {
          flattenField.querySelector('.note').textContent = `${ignored} campo(s) não preenchível(is) foram ignorados. Achatar transforma os campos preenchidos em conteúdo fixo da página.`;
        }
        flattenCheck.input.checked = false;
        dz.node.classList.add('hidden');
        setup.classList.remove('hidden');
        result.hide();
        prog.hide();
      } catch (err) {
        console.error(err);
        toast(err.message || 'Não foi possível ler o formulário deste PDF.', 'error');
      }
    }

    function resetSetup() {
      source = null;
      entries = [];
      fieldsWrap.innerHTML = '';
      setup.classList.add('hidden');
      dz.node.classList.remove('hidden');
      result.hide();
      prog.hide();
    }

    async function start() {
      if (!source || busy || !entries.length) return;
      busy = true;
      setBusy(applyBtn, true, 'Preencher e baixar PDF', 'Salvando...');
      prog.show(25, 'Preenchendo os campos...');
      result.hide();
      result.actions.innerHTML = '';
      try {
        const L = PDF();
        const doc = await L.PDFDocument.load(source.bytes);
        const form = doc.getForm();
        const map = new Map();
        form.getFields().forEach((f) => { try { map.set(f.getName(), f); } catch (_) { /* ignore */ } });
        let filled = 0;
        let errors = 0;
        for (const en of entries) {
          const f = map.get(en.name);
          if (!f) { errors += 1; continue; }
          try {
            if (en.kind === 'text') {
              const v = en.input.value;
              f.setText(v);
              if (v) filled += 1;
            } else if (en.kind === 'check') {
              if (en.input.checked) f.check(); else f.uncheck();
              if (en.input.checked) filled += 1;
            } else {
              const v = en.input.value;
              if (v) { f.select(v); filled += 1; }
              else if (typeof f.clear === 'function') { f.clear(); }
            }
          } catch (err) {
            console.warn('Campo', en.name, err);
            errors += 1;
          }
        }
        const flatten = flattenCheck.input.checked;
        let flattened = false;
        if (flatten) {
          prog.show(65, 'Achatando o formulário...');
          try {
            form.flatten();
            flattened = true;
          } catch (err) {
            console.warn('Flatten:', err);
          }
        }
        prog.show(82, 'Gerando o PDF...');
        const bytes = await doc.save();
        const base = P.sanitizeName(P.baseName(source.file.name), 'documento');
        const fileName = `${base}_preenchido.pdf`;
        const { blob, url } = downloadBytes(bytes, fileName);
        prog.hide();
        result.actions.append(button('btn btn-primary', 'Baixar novamente', () => P.triggerDownload(url, fileName)));
        const parts = [`${filled} campo(s) preenchido(s)`];
        if (flatten) parts.push(flattened ? 'formulário achatado' : 'não foi possível achatar o formulário');
        if (errors) parts.push(`${errors} campo(s) não puderam ser alterados`);
        parts.push(fmtSize(blob.size));
        result.show('Formulário preenchido!', parts.join(' · '));
      } catch (err) {
        console.error(err);
        prog.hide();
        toast(err.message || 'Erro ao preencher o formulário.', 'error');
      } finally {
        busy = false;
        setBusy(applyBtn, false, 'Preencher e baixar PDF');
      }
    }
  }

  /* ===== Ícones e registro das novas ferramentas ===== */
  const IC = {
    removePages: svg('<path d="M7 3h6l4 4v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M13 3v4h4"/><path d="m9.5 12.5 5 5M14.5 12.5l-5 5"/>'),
    extractPages: svg('<rect x="3" y="4" width="11" height="16" rx="2"/><path d="M9 12h12M17 8l4 4-4 4"/>'),
    scan: svg('<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M4 12h16"/>'),
    repair: svg('<path d="M7 3h6l4 4v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M13 3v4h4"/><path d="M6.5 15h2.6l1.2-2.4 2 4.2 1.2-1.8h2.5"/>'),
    ocr: svg('<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M8 9h8M8 12h8M8 15h5"/>'),
    compare: svg('<rect x="3" y="4" width="7" height="16" rx="1.5"/><rect x="14" y="4" width="7" height="16" rx="1.5"/><path d="M12 4v16"/>'),
    redact: svg('<path d="M7 3h6l4 4v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M13 3v4h4"/><rect x="8" y="13" width="8" height="2.8" rx=".6" fill="currentColor" stroke="none"/>'),
    crop: svg('<path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M2 6h14a2 2 0 0 1 2 2v14"/>'),
    edit: svg('<path d="M4 20h4L18.5 9.5a2.1 2.1 0 0 0-3-3L5 17v3z"/><path d="m13.5 7.5 3 3"/>'),
    sign: svg('<path d="M3 17c3 0 4-9 7-9 2 0 1.5 6 3.5 6 1.3 0 2-2 3-2s1.2 1.2 2.5 1.2c.8 0 1.3-.4 2-1.2"/><path d="M3 21h18"/>'),
    protect: svg('<rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15" r="1.2"/>'),
    unlock: svg('<rect x="4" y="10" width="16" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 7.5-2"/><circle cx="12" cy="15" r="1.2"/>'),
    pdfa: svg('<path d="M7 3h6l4 4v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M13 3v4h4"/><path d="m9 14.5 2 2 3.5-3.5"/>'),
    md: svg('<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 15V9l2.5 3L11 9v6M15 9v4.5M13.5 12.5 15 14l1.5-1.5"/>'),
    forms: svg('<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h3M14 8h2M8 12h8M8 16h5"/>'),
    html: svg('<path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 6l-3 12"/>')
  };

  P.TOOLS.push(
    {
      id: 'remover-paginas',
      name: 'Remover páginas',
      short: 'Apague páginas específicas do PDF',
      long: 'Escolha as páginas que devem sair do documento e baixe um novo PDF sem elas.',
      color: '#e5322d',
      icon: IC.removePages,
      mount: mountRemovePages
    },
    {
      id: 'extrair-paginas',
      name: 'Extrair páginas',
      short: 'Separe só as páginas que importam',
      long: 'Extraia as páginas escolhidas em um novo PDF ou em um arquivo PDF para cada página (ZIP).',
      color: '#e5322d',
      icon: IC.extractPages,
      mount: mountExtractPages
    },
    {
      id: 'escanear-para-pdf',
      name: 'Escanear para PDF',
      short: 'Fotografe documentos e gere um PDF',
      long: 'Use a câmera ou fotos do celular para digitalizar páginas e montar um PDF em A4.',
      color: '#e5322d',
      icon: IC.scan,
      mount: mountScanToPdf
    },
    {
      id: 'reparar-pdf',
      name: 'Reparar PDF',
      short: 'Recupere PDFs danificados',
      long: 'Reconstrua um PDF que não abre ou está corrompido. Se precisar, as páginas são recriadas como imagem.',
      color: '#c2740a',
      icon: IC.repair,
      mount: mountRepairPdf
    },
    {
      id: 'ocr-pdf',
      name: 'OCR PDF',
      short: 'Reconheça texto em PDFs digitalizados',
      long: 'Transforme páginas digitalizadas em um PDF pesquisável e extraia o texto reconhecido em português ou inglês.',
      color: '#c2740a',
      icon: IC.ocr,
      mount: mountOcrPdf
    },
    {
      id: 'pdf-para-pdfa',
      name: 'PDF para PDF/A',
      short: 'Gere um PDF pronto para arquivamento',
      long: 'Converta o PDF para o formato PDF/A-1b simplificado, com páginas em imagem e metadados de arquivamento.',
      color: '#0b6bcb',
      icon: IC.pdfa,
      mount: mountPdfToPdfa
    },
    {
      id: 'pdf-para-markdown',
      name: 'PDF para Markdown',
      short: 'Converta o texto em .md',
      long: 'Transforme o texto do PDF em Markdown, identificando títulos, listas e parágrafos.',
      color: '#0b6bcb',
      icon: IC.md,
      mount: mountPdfToMarkdown
    },
    {
      id: 'html-para-pdf',
      name: 'HTML para PDF',
      short: 'Converta páginas HTML em PDF',
      long: 'Carregue um arquivo .html ou cole o código para gerar um PDF em páginas A4.',
      color: '#1b8a4c',
      icon: IC.html,
      mount: mountHtmlToPdf
    },
    {
      id: 'recortar-pdf',
      name: 'Recortar PDF',
      short: 'Ajuste as margens e a área visível',
      long: 'Marque sobre a prévia a área que deve ficar e recorte uma ou todas as páginas do PDF.',
      color: '#0f8f8a',
      icon: IC.crop,
      mount: mountCropPdf
    },
    {
      id: 'editar-pdf',
      name: 'Editar PDF',
      short: 'Adicione texto, imagens e formas',
      long: 'Insira textos, imagens e retângulos sobre as páginas do PDF e posicione arrastando.',
      color: '#0f8f8a',
      icon: IC.edit,
      mount: mountEditPdf
    },
    {
      id: 'formularios-pdf',
      name: 'Formulários PDF',
      short: 'Preencha campos de formulários',
      long: 'Preencha campos de texto, caixas de seleção e listas de um PDF e baixe o formulário pronto — com opção de achatar.',
      color: '#0f8f8a',
      icon: IC.forms,
      mount: mountPdfForms
    },
    {
      id: 'proteger-pdf',
      name: 'Proteger PDF',
      short: 'Coloque senha e restrinja ações',
      long: 'Proteja o PDF com senha (AES-256) e escolha se será possível imprimir, copiar ou editar.',
      color: '#4b5563',
      icon: IC.protect,
      mount: mountProtectPdf
    },
    {
      id: 'desbloquear-pdf',
      name: 'Desbloquear PDF',
      short: 'Remova a senha de abertura',
      long: 'Informe a senha do documento para removê-la e baixar uma cópia que abre sem pedir senha.',
      color: '#4b5563',
      icon: IC.unlock,
      mount: mountUnlockPdf
    },
    {
      id: 'assinar-pdf',
      name: 'Assinar PDF',
      short: 'Desenhe ou envie sua assinatura',
      long: 'Desenhe a assinatura com o mouse ou o dedo, ou envie uma imagem, e posicione-a na página com data opcional.',
      color: '#4b5563',
      icon: IC.sign,
      mount: mountSignPdf
    },
    {
      id: 'redigir-pdf',
      name: 'Redigir PDF',
      short: 'Tarje informações confidenciais',
      long: 'Marque as áreas que devem ser escondidas e gere um novo PDF com blocos pretos — o conteúdo marcado é removido de verdade.',
      color: '#4b5563',
      icon: IC.redact,
      mount: mountRedactPdf
    },
    {
      id: 'comparar-pdf',
      name: 'Comparar PDF',
      short: 'Veja o que mudou entre duas versões',
      long: 'Compare dois PDFs lado a lado e destaque as linhas adicionadas, removidas e iguais em cada página.',
      color: '#4b5563',
      icon: IC.compare,
      mount: mountComparePdf
    }
  );
})();
