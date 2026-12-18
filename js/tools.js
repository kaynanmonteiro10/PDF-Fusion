(function () {
  'use strict';

  const P = window.PF;
  const { el, button, field, textInput, selectInput, rangeInput, toast, fmtSize, fmtPages, uid } = P;

  /* ===== Ícones das ferramentas ===== */
  const svg = (paths) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

  const ICONS = {
    merge: svg('<path d="M8 3h5l4 4v8a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M13 3v4h4"/><path d="M12 19v3"/><path d="m9.5 20 2.5 2 2.5-2"/>'),
    split: svg('<rect x="3" y="6" width="6" height="12" rx="1.5"/><rect x="15" y="6" width="6" height="12" rx="1.5"/><path d="M12 2v4M12 18v4"/>'),
    organize: svg('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'),
    rotate: svg('<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/>'),
    pdfImage: svg('<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>'),
    imagePdf: svg('<rect x="3" y="6" width="14" height="14" rx="2"/><circle cx="7.5" cy="10.5" r="1.2"/><path d="m17 17-3.5-3.5L6 20"/><path d="M19 2v5M16.5 4.5h5"/>'),
    watermark: svg('<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/><path d="M9.5 14.5c.4 1.4 1.3 2.2 2.5 2.5"/>'),
    compress: svg('<path d="M9 4v5H4"/><path d="M15 4v5h5"/><path d="M9 20v-5H4"/><path d="M15 20v-5h5"/>'),
    number: svg('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9.5 9.5 11 8v5"/><path d="M13.5 10.5a1.3 1.3 0 1 1 2.1 1c-.3.9-2.1 1.9-2.1 2.5h2.3"/>'),
    pdfText: svg('<path d="M7 3h6l4 4v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M13 3v4h4"/><path d="M9 12h6M9 15h4"/>'),
    pdfWord: svg('<path d="M7 3h6l4 4v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M13 3v4h4"/><path d="m8.5 12 1.3 4 1.7-2.8 1.7 2.8 1.3-4"/>'),
    pdfExcel: svg('<path d="M7 3h6l4 4v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M13 3v4h4"/><path d="m9 12 5.5 4M14.5 12 9 16"/>'),
    pdfPpt: svg('<path d="M7 3h6l4 4v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M13 3v4h4"/><rect x="9" y="11" width="6" height="4" rx=".8"/><path d="M12 15v1.6"/>'),
    wordPdf: svg('<path d="M6 3h6l4 4v6"/><path d="M12 3v4h4"/><path d="M6 3a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h6"/><path d="m5.8 8.5 1.2 5 1.6-3 1.6 3 1.2-5"/><path d="M13 17h7"/><path d="m17.5 14 3 3-3 3"/>'),
    excelPdf: svg('<path d="M6 3h6l4 4v6"/><path d="M12 3v4h4"/><path d="M6 3a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h6"/><path d="M6 8.5h6M6 11h6M6 13.5h6M9 8.5v5"/><path d="M13 17h7"/><path d="m17.5 14 3 3-3 3"/>'),
    pptPdf: svg('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M12 16v4M8 20h8"/><path d="m10 7.5 4 2.5-4 2.5z"/>')
  };

  /* ===== Componentes reutilizáveis ===== */
  function makeProgress() {
    const wrap = el('div', 'progress hidden');
    const info = el('p', 'progress-info', 'Processando...');
    const track = el('div', 'progress-track');
    const fill = el('div', 'progress-fill');
    track.appendChild(fill);
    wrap.append(info, track);
    return {
      wrap,
      show(pct, msg) {
        wrap.classList.remove('hidden');
        fill.style.width = Math.max(0, Math.min(100, pct)) + '%';
        if (msg !== undefined) info.textContent = msg;
      },
      hide() {
        wrap.classList.add('hidden');
        fill.style.width = '0%';
      }
    };
  }

  function makeResultBox() {
    const box = el('div', 'result hidden');
    const icon = el('div', 'result-icon');
    icon.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
    const title = el('h3', 'result-title');
    const sub = el('p', 'result-sub');
    const actions = el('div', 'result-actions');
    box.append(icon, title, sub, actions);
    return {
      box, title, sub, actions,
      show(t, s) { title.textContent = t; sub.textContent = s || ''; box.classList.remove('hidden'); },
      hide() { box.classList.add('hidden'); }
    };
  }

  function setBusy(btn, busy, idleLabel, busyLabel = 'Processando...') {
    btn.disabled = busy;
    btn.textContent = busy ? busyLabel : idleLabel;
    btn.classList.toggle('is-busy', busy);
  }

  function updateSummary(summaryEl, items) {
    summaryEl.innerHTML = '';
    const count = el('strong', '', String(items.length));
    const pages = items.reduce((s, it) => s + (it.pages || 0), 0);
    const size = items.reduce((s, it) => s + (it.file ? it.file.size : 0), 0);
    const pagesEl = el('strong', '', String(pages));
    const sizeEl = el('strong', '', fmtSize(size));
    summaryEl.append(count, ' arquivos · ', pagesEl, ' páginas · ', sizeEl);
  }

  function makeInfoRow() {
    const row = el('div', 'file-row static');
    const meta = el('div', 'file-meta');
    const name = el('span', 'file-name', '');
    const sub = el('span', 'file-sub', '');
    meta.append(name, sub);
    const actions = el('div', 'row-actions');
    row.append(meta, actions);
    return { row, name, sub, actions };
  }

  /* ===== 1. UNIR PDF ===== */
  function mountMerge(panel) {
    const state = { items: [], busy: false };

    const dz = P.createDropzone({
      accept: '.pdf,application/pdf',
      multiple: true,
      title: 'Arraste e solte seus PDFs aqui',
      hint: 'ou clique para selecionar vários arquivos',
      onFiles: addFiles
    });

    const listSection = el('div', 'hidden');
    const listEl = el('div', 'file-list');
    const summaryEl = el('p', 'summary-bar');
    const nameInput = textInput({ value: 'PDFs_Unidos', placeholder: 'PDFs_Unidos' });
    const nameField = field('Nome do arquivo final', nameInput);

    const actions = el('div', 'actions-row');
    const clearBtn = button('btn btn-ghost', 'Limpar tudo', resetAll);
    const mergeBtn = button('btn btn-primary btn-lg', 'Juntar PDFs', startMerge);
    mergeBtn.disabled = true;
    actions.append(clearBtn, mergeBtn);

    listSection.append(el('h3', 'section-title', 'Arquivos selecionados'), listEl, summaryEl, nameField, actions);

    const prog = makeProgress();
    const result = makeResultBox();
    panel.append(dz.node, listSection, prog.wrap, result.box);

    P.enableDragReorder(listEl, '.file-row', (from, to) => {
      P.moveItem(state.items, from, to);
      renderList();
    });

    async function addFiles(files) {
      const pdfs = files.filter(P.isPdfFile);
      const ignored = files.length - pdfs.length;
      if (ignored > 0) toast(`${ignored} arquivo(s) ignorado(s) por não serem PDF.`, 'info');
      if (!pdfs.length) {
        toast('Selecione pelo menos um arquivo PDF.', 'error');
        return;
      }
      for (const file of pdfs) {
        try {
          const doc = await P.loadPdf(file);
          state.items.push({ id: uid(), file, pages: doc.getPageCount() });
          renderList();
        } catch (err) {
          toast(err.message, 'error');
        }
      }
    }

    function renderList() {
      listEl.innerHTML = '';
      state.items.forEach((item, index) => {
        const row = el('div', 'file-row');
        row.dataset.index = String(index);
        row.draggable = true;

        const handle = el('span', 'drag-handle', '⋮⋮');
        handle.title = 'Arraste para reordenar';
        handle.setAttribute('aria-hidden', 'true');

        const order = el('span', 'order-badge', String(index + 1));
        const meta = el('div', 'file-meta');
        meta.append(
          el('span', 'file-name', item.file.name),
          el('span', 'file-sub', `${fmtSize(item.file.size)} · ${fmtPages(item.pages)}`)
        );

        const rowActions = el('div', 'row-actions');
        const up = button('mini-btn', '↑', () => move(index, -1), { title: 'Mover para cima', ariaLabel: 'Mover para cima' });
        up.disabled = index === 0;
        const down = button('mini-btn', '↓', () => move(index, 1), { title: 'Mover para baixo', ariaLabel: 'Mover para baixo' });
        down.disabled = index === state.items.length - 1;
        const rm = button('mini-btn danger', '✕', () => remove(index), { title: 'Remover arquivo', ariaLabel: 'Remover arquivo' });
        rowActions.append(up, down, rm);

        row.append(handle, order, meta, rowActions);
        listEl.appendChild(row);
      });

      const hasItems = state.items.length > 0;
      listSection.classList.toggle('hidden', !hasItems);
      mergeBtn.disabled = state.busy || state.items.length < 2;
      if (hasItems) updateSummary(summaryEl, state.items);
      result.hide();
    }

    function move(index, delta) {
      P.moveItem(state.items, index, index + delta);
      renderList();
    }

    function remove(index) {
      state.items.splice(index, 1);
      result.hide();
      renderList();
    }

    function resetAll() {
      state.items = [];
      nameInput.value = 'PDFs_Unidos';
      result.hide();
      prog.hide();
      renderList();
    }

    async function startMerge() {
      if (state.busy || state.items.length < 2) return;
      state.busy = true;
      setBusy(mergeBtn, true, 'Juntar PDFs', 'Juntando...');
      prog.show(0, 'Preparando...');
      result.hide();
      result.actions.innerHTML = '';
      try {
        const out = await window.PDFLib.PDFDocument.create();
        let totalPages = 0;
        for (let i = 0; i < state.items.length; i += 1) {
          const item = state.items[i];
          prog.show((i / state.items.length) * 85, `Processando ${item.file.name}...`);
          await P.nextFrame();
          const src = await P.loadPdf(item.file);
          const copied = await out.copyPages(src, src.getPageIndices());
          copied.forEach((page) => out.addPage(page));
          totalPages += copied.length;
        }
        prog.show(92, 'Finalizando...');
        const bytes = await out.save();
        const blob = new Blob([bytes], { type: 'application/pdf' });
        const fileName = P.sanitizeName(nameInput.value, 'PDFs_Unidos') + '.pdf';
        const url = P.objectUrl(blob);
        P.triggerDownload(url, fileName);
        prog.show(100, 'Concluído');
        await P.sleep(250);
        prog.hide();

        result.actions.append(
          button('btn btn-primary', 'Baixar novamente', () => P.triggerDownload(url, fileName)),
          button('btn btn-soft', 'Juntar outros PDFs', resetAll)
        );
        result.show('PDFs unidos com sucesso!', `${state.items.length} arquivos · ${fmtPages(totalPages)} · ${fmtSize(blob.size)}`);
      } catch (err) {
        console.error(err);
        prog.hide();
        toast(err.message || 'Erro ao juntar os PDFs.', 'error');
      } finally {
        state.busy = false;
        setBusy(mergeBtn, false, 'Juntar PDFs');
        mergeBtn.disabled = state.items.length < 2;
      }
    }
  }

  /* ===== 2. DIVIDIR PDF ===== */
  function mountSplit(panel) {
    let source = null;
    let busy = false;

    const dz = P.createDropzone({
      accept: '.pdf,application/pdf',
      title: 'Arraste o PDF que deseja dividir',
      hint: 'ou clique para selecionar um arquivo',
      onFiles: loadFile
    });

    const setup = el('div', 'hidden');
    const info = makeInfoRow();
    const changeBtn = button('btn btn-sm btn-ghost', 'Trocar arquivo', resetSetup);
    info.actions.appendChild(changeBtn);

    const modeSel = selectInput([
      { value: 'ranges', label: 'Por intervalos personalizados' },
      { value: 'every', label: 'A cada N páginas' }
    ], 'ranges');

    const rangesInput = textInput({ placeholder: 'Ex.: 1-3, 4-6, 8' });
    const rangesField = field('Intervalos (cada um vira um PDF)', rangesInput, 'Separe os intervalos por vírgula.');

    const everyInput = textInput({ type: 'number', value: '1', min: 1, step: 1 });
    const everyField = field('Páginas por arquivo', everyInput, 'Ex.: 2 gera arquivos com 2 páginas cada.');

    const nameInput = textInput({ value: 'documento_dividido', placeholder: 'documento_dividido' });
    const nameField = field('Prefixo dos arquivos', nameInput);

    const options = el('div', 'options-grid');
    options.append(field('Como dividir', modeSel), nameField, rangesField, everyField);

    const actions = el('div', 'actions-row');
    const splitBtn = button('btn btn-primary btn-lg', 'Dividir PDF', startSplit);
    actions.appendChild(splitBtn);

    setup.append(info.row, options, actions);

    const prog = makeProgress();
    const result = makeResultBox();
    panel.append(dz.node, setup, prog.wrap, result.box);

    modeSel.addEventListener('change', () => {
      const isRanges = modeSel.value === 'ranges';
      rangesField.classList.toggle('hidden', !isRanges);
      everyField.classList.toggle('hidden', isRanges);
    });
    everyField.classList.add('hidden');

    async function loadFile(files) {
      const file = files[0];
      if (!file) return;
      if (!P.isPdfFile(file)) {
        toast('Selecione um arquivo PDF.', 'error');
        return;
      }
      try {
        const doc = await P.loadPdf(file);
        source = { file, pages: doc.getPageCount() };
        info.name.textContent = file.name;
        info.sub.textContent = `${fmtSize(file.size)} · ${fmtPages(source.pages)}`;
        nameInput.value = P.sanitizeName(P.baseName(file.name), 'documento') + '_dividido';
        rangesInput.value = '';
        everyInput.value = '1';
        modeSel.value = 'ranges';
        rangesField.classList.remove('hidden');
        everyField.classList.add('hidden');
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

    async function startSplit() {
      if (!source || busy) return;
      const total = source.pages;
      let parts;

      if (modeSel.value === 'ranges') {
        const res = P.parsePageRanges(rangesInput.value, total);
        if (res.error) {
          toast(res.error, 'error');
          rangesInput.focus();
          return;
        }
        parts = res.parts;
      } else {
        const n = parseInt(everyInput.value, 10);
        if (!Number.isInteger(n) || n < 1) {
          toast('Informe um número válido de páginas por arquivo.', 'error');
          return;
        }
        parts = [];
        for (let start = 0; start < total; start += n) {
          const chunk = [];
          for (let i = start; i < Math.min(total, start + n); i += 1) chunk.push(i);
          parts.push(chunk);
        }
      }

      busy = true;
      setBusy(splitBtn, true, 'Dividir PDF', 'Dividindo...');
      prog.show(5, 'Preparando...');
      result.hide();
      result.actions.innerHTML = '';

      try {
        const src = await P.loadPdf(source.file);
        const base = P.sanitizeName(nameInput.value, 'documento_dividido');
        const entries = [];
        for (let i = 0; i < parts.length; i += 1) {
          prog.show(10 + (i / parts.length) * 80, `Gerando parte ${i + 1} de ${parts.length}...`);
          await P.nextFrame();
          const out = await window.PDFLib.PDFDocument.create();
          const copied = await out.copyPages(src, parts[i]);
          copied.forEach((page) => out.addPage(page));
          const bytes = await out.save();
          entries.push({
            name: parts.length === 1 ? `${base}.pdf` : `${base}_parte_${i + 1}.pdf`,
            blob: new Blob([bytes], { type: 'application/pdf' }),
            pages: parts[i].length
          });
        }
        prog.show(95, 'Preparando download...');

        if (entries.length === 1) {
          const only = entries[0];
          const url = P.objectUrl(only.blob);
          P.triggerDownload(url, only.name);
          result.actions.appendChild(button('btn btn-primary', 'Baixar novamente', () => P.triggerDownload(url, only.name)));
          result.show('PDF dividido com sucesso!', `${only.name} · ${fmtPages(only.pages)}`);
        } else {
          const zipBlob = await P.zipBlobs(entries.map((e) => ({ name: e.name, blob: e.blob })));
          const zipName = `${base}.zip`;
          const zipUrl = P.objectUrl(zipBlob);
          P.triggerDownload(zipUrl, zipName);
          result.actions.appendChild(button('btn btn-primary', 'Baixar ZIP novamente', () => P.triggerDownload(zipUrl, zipName)));
          result.show('PDF dividido com sucesso!', `${entries.length} arquivos em ${zipName} · ${fmtSize(zipBlob.size)}`);
        }
        prog.hide();
      } catch (err) {
        console.error(err);
        prog.hide();
        toast(err.message || 'Erro ao dividir o PDF.', 'error');
      } finally {
        busy = false;
        setBusy(splitBtn, false, 'Dividir PDF');
      }
    }
  }

  /* ===== 3. ORGANIZAR PÁGINAS ===== */
  function mountOrganize(panel) {
    const state = {
      file: null,
      pdfjsDoc: null,
      pages: [],
      cancelled: false,
      saving: false
    };

    const dz = P.createDropzone({
      accept: '.pdf,application/pdf',
      title: 'Arraste o PDF para organizar',
      hint: 'Reordene, gire, remova ou extraia páginas',
      onFiles: loadFile
    });

    const editor = el('div', 'hidden');

    const info = makeInfoRow();
    const changeBtn = button('btn btn-sm btn-ghost', 'Trocar arquivo', () => { resetEditor(); });
    info.actions.appendChild(changeBtn);

    const statusEl = el('span', 'status', '');

    const toolbar = el('div', 'organizer-bar');
    const selectAllBtn = button('btn btn-sm btn-soft', 'Selecionar todas', toggleSelectAll);
    const rotateSelBtn = button('btn btn-sm btn-soft', 'Girar selecionadas', rotateSelected);
    const extractBtn = button('btn btn-sm btn-soft', 'Extrair selecionadas', () => savePdf(true));
    toolbar.append(statusEl, selectAllBtn, rotateSelBtn, extractBtn);

    const grid = el('div', 'pages-grid');

    const actions = el('div', 'actions-row');
    const saveBtn = button('btn btn-primary btn-lg', 'Salvar PDF', () => savePdf(false));
    actions.appendChild(saveBtn);

    editor.append(info.row, toolbar, grid, actions);

    const prog = makeProgress();
    const result = makeResultBox();
    panel.append(dz.node, editor, prog.wrap, result.box);

    P.onCleanup(() => {
      state.cancelled = true;
      if (state.pdfjsDoc) {
        try { state.pdfjsDoc.destroy(); } catch (_) { /* ignore */ }
        state.pdfjsDoc = null;
      }
    });

    P.enableDragReorder(grid, '.page-card', (from, to) => {
      P.moveItem(state.pages, from, to);
      syncGrid();
    });

    function resetEditor() {
      state.cancelled = true;
      if (state.pdfjsDoc) {
        try { state.pdfjsDoc.destroy(); } catch (_) { /* ignore */ }
        state.pdfjsDoc = null;
      }
      state.file = null;
      state.pages = [];
      state.saving = false;
      grid.innerHTML = '';
      editor.classList.add('hidden');
      dz.node.classList.remove('hidden');
      result.hide();
      result.actions.innerHTML = '';
      prog.hide();
    }

    async function loadFile(files) {
      const file = files[0];
      if (!file) return;
      if (!P.isPdfFile(file)) {
        toast('Selecione um arquivo PDF.', 'error');
        return;
      }
      let doc;
      try {
        doc = await P.openPdfJs(file);
      } catch (err) {
        toast(err.message, 'error');
        return;
      }

      if (state.pdfjsDoc && state.pdfjsDoc !== doc) {
        try { state.pdfjsDoc.destroy(); } catch (_) { /* ignore */ }
      }
      state.cancelled = false;
      state.file = file;
      state.pdfjsDoc = doc;
      state.pages = [];
      state.saving = false;
      result.hide();
      result.actions.innerHTML = '';
      prog.hide();

      info.name.textContent = file.name;
      info.sub.textContent = `${fmtSize(file.size)} · ${fmtPages(doc.numPages)}`;
      statusEl.classList.remove('hidden');
      statusEl.textContent = 'Gerando miniaturas...';

      buildCards(doc.numPages);
      dz.node.classList.add('hidden');
      editor.classList.remove('hidden');
      renderAllThumbs();
    }

    function buildCards(count) {
      grid.innerHTML = '';
      state.pages = [];
      for (let i = 0; i < count; i += 1) {
        const item = {
          id: uid(),
          orig: i,
          rotation: 0,
          removed: false,
          selected: false,
          canvas: null
        };
        const card = el('div', 'page-card');
        card.draggable = true;
        card.dataset.index = String(i);

        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.className = 'page-select';
        cb.setAttribute('aria-label', `Selecionar página ${i + 1}`);
        cb.addEventListener('change', () => {
          item.selected = cb.checked;
          card.classList.toggle('selected', item.selected);
          updateToolbar();
        });
        item.checkbox = cb;

        const badge = el('span', 'page-badge', String(i + 1));
        item.badge = badge;

        const wrap = el('div', 'page-canvas-wrap');
        item.wrap = wrap;
        const placeholder = el('span', 'page-placeholder', 'Carregando...');
        item.placeholder = placeholder;
        wrap.appendChild(placeholder);

        const tools = el('div', 'page-tools');
        item.moveLeftBtn = button('mini-btn', '‹', () => movePage(item, -1), { title: 'Mover para a esquerda', ariaLabel: 'Mover página para a esquerda' });
        const rotL = button('mini-btn', '↺', () => rotatePage(item, -90), { title: 'Girar 90° para a esquerda', ariaLabel: 'Girar página 90 graus para a esquerda' });
        const rotR = button('mini-btn', '↻', () => rotatePage(item, 90), { title: 'Girar 90° para a direita', ariaLabel: 'Girar página 90 graus para a direita' });
        item.moveRightBtn = button('mini-btn', '›', () => movePage(item, 1), { title: 'Mover para a direita', ariaLabel: 'Mover página para a direita' });
        item.removeBtn = button('mini-btn danger', '✕', () => toggleRemoved(item), { title: 'Remover página', ariaLabel: 'Remover página' });
        tools.append(item.moveLeftBtn, rotL, rotR, item.moveRightBtn, item.removeBtn);
        item.tools = tools;

        card.append(cb, badge, wrap, tools);
        item.card = card;
        state.pages.push(item);
      }
      syncGrid();
    }

    function syncGrid() {
      const frag = document.createDocumentFragment();
      state.pages.forEach((item, index) => {
        item.card.dataset.index = String(index);
        item.badge.textContent = String(index + 1);
        item.checkbox.setAttribute('aria-label', `Selecionar página ${index + 1}`);
        item.moveLeftBtn.disabled = index === 0;
        item.moveRightBtn.disabled = index === state.pages.length - 1;
        frag.appendChild(item.card);
      });
      grid.appendChild(frag);
      updateToolbar();
    }

    function updateToolbar() {
      const remaining = state.pages.filter((p) => !p.removed);
      const selected = remaining.filter((p) => p.selected);
      statusEl.classList.remove('hidden');
      statusEl.textContent = `${remaining.length} de ${state.pages.length} páginas · ${selected.length} selecionada${selected.length === 1 ? '' : 's'}`;
      const allSelected = remaining.length > 0 && selected.length === remaining.length;
      selectAllBtn.textContent = allSelected ? 'Limpar seleção' : 'Selecionar todas';
      selectAllBtn.disabled = remaining.length === 0;
      rotateSelBtn.disabled = state.saving || selected.length === 0;
      extractBtn.disabled = state.saving || selected.length === 0;
      saveBtn.disabled = state.saving || remaining.length === 0;
    }

    function toggleSelectAll() {
      const remaining = state.pages.filter((p) => !p.removed);
      const allSelected = remaining.length > 0 && remaining.every((p) => p.selected);
      const flag = !allSelected;
      remaining.forEach((item) => {
        item.selected = flag;
        item.checkbox.checked = flag;
        item.card.classList.toggle('selected', flag);
      });
      updateToolbar();
    }

    function rotateItem(item, delta) {
      item.rotation = ((item.rotation + delta) % 360 + 360) % 360;
      applyRotation(item);
    }

    function rotatePage(item, delta) {
      if (item.removed) return;
      rotateItem(item, delta);
    }

    function rotateSelected() {
      state.pages.forEach((item) => {
        if (item.selected && !item.removed) rotateItem(item, 90);
      });
    }

    function movePage(item, dir) {
      const from = state.pages.indexOf(item);
      const to = from + dir;
      if (to < 0 || to >= state.pages.length) return;
      P.moveItem(state.pages, from, to);
      syncGrid();
    }

    function toggleRemoved(item) {
      item.removed = !item.removed;
      if (item.removed) {
        item.selected = false;
        item.checkbox.checked = false;
      }
      item.card.classList.toggle('removed', item.removed);
      item.card.classList.toggle('selected', item.selected);
      item.removeBtn.textContent = item.removed ? '↩' : '✕';
      item.removeBtn.title = item.removed ? 'Restaurar página' : 'Remover página';
      item.removeBtn.setAttribute('aria-label', item.removeBtn.title);
      updateToolbar();
    }

    function applyRotation(item) {
      if (!item.canvas) return;
      const rot = item.rotation;
      let transform = rot ? `rotate(${rot}deg)` : 'none';
      if (rot % 180 !== 0) {
        const w = item.wrap.clientWidth || 150;
        const h = item.wrap.clientHeight || 196;
        const cw = item.canvas.clientWidth || 1;
        const ch = item.canvas.clientHeight || 1;
        const s = Math.min(1, w / ch, h / cw);
        if (s < 1) transform += ` scale(${s})`;
      }
      item.canvas.style.transform = transform;
    }

    async function renderAllThumbs() {
      const doc = state.pdfjsDoc;
      if (!doc) return;
      const total = state.pages.length;
      for (let i = 0; i < total; i += 1) {
        if (state.cancelled || state.pdfjsDoc !== doc) return;
        const item = state.pages[i];
        statusEl.classList.remove('hidden');
        statusEl.textContent = `Gerando miniaturas... ${i + 1} de ${total}`;
        try {
          const page = await doc.getPage(item.orig + 1);
          const vp1 = page.getViewport({ scale: 1 });
          const targetCss = 176;
          const scale = Math.min(3, Math.max(0.4, targetCss / Math.max(1, vp1.width)));
          const viewport = page.getViewport({ scale });
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.floor(viewport.width * dpr));
          canvas.height = Math.max(1, Math.floor(viewport.height * dpr));
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({
            canvasContext: ctx,
            viewport,
            transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null
          }).promise;
          if (state.cancelled || state.pdfjsDoc !== doc) return;
          canvas.style.width = '100%';
          canvas.style.height = 'auto';
          item.canvas = canvas;
          item.wrap.appendChild(canvas);
          if (item.placeholder && item.placeholder.isConnected) item.placeholder.remove();
          applyRotation(item);
        } catch (err) {
          if (!state.cancelled) {
            console.warn('Falha ao gerar miniatura', err);
            if (item.placeholder && item.placeholder.isConnected) {
              item.placeholder.textContent = 'Prévia indisponível';
            }
          }
        }
      }
      if (!state.cancelled) updateToolbar();
    }

    async function savePdf(onlySelected) {
      if (!state.file || state.saving) return;
      const included = state.pages.filter((p) => (onlySelected ? p.selected && !p.removed : !p.removed));
      if (!included.length) {
        toast(onlySelected ? 'Selecione ao menos uma página.' : 'Nenhuma página para salvar.', 'error');
        return;
      }
      state.saving = true;
      updateToolbar();
      prog.show(5, 'Montando o PDF...');
      result.hide();
      result.actions.innerHTML = '';
      try {
        await P.nextFrame();
        const src = await P.loadPdf(state.file);
        const out = await window.PDFLib.PDFDocument.create();
        const copied = await out.copyPages(src, included.map((p) => p.orig));
        copied.forEach((page, i) => {
          const item = included[i];
          if (item.rotation) {
            const base = (page.getRotation() && page.getRotation().angle) || 0;
            page.setRotation(window.PDFLib.degrees((((base + item.rotation) % 360) + 360) % 360));
          }
          out.addPage(page);
        });
        prog.show(85, 'Finalizando...');
        const bytes = await out.save();
        const blob = new Blob([bytes], { type: 'application/pdf' });
        const base = P.sanitizeName(P.baseName(state.file.name), 'documento');
        const fileName = `${base}_${onlySelected ? 'extraido' : 'organizado'}.pdf`;
        const url = P.objectUrl(blob);
        P.triggerDownload(url, fileName);
        prog.hide();
        result.actions.append(
          button('btn btn-primary', 'Baixar novamente', () => P.triggerDownload(url, fileName)),
          button('btn btn-soft', 'Continuar editando', () => result.hide())
        );
        result.show('PDF salvo com sucesso!', `${fileName} · ${fmtPages(included.length)} · ${fmtSize(blob.size)}`);
      } catch (err) {
        console.error(err);
        prog.hide();
        toast(err.message || 'Erro ao salvar o PDF.', 'error');
      } finally {
        state.saving = false;
        updateToolbar();
      }
    }
  }

  /* ===== 4. ROTACIONAR PDF ===== */
  function mountRotate(panel) {
    let source = null;
    let busy = false;
    let previewCanvas = null;

    const dz = P.createDropzone({
      accept: '.pdf,application/pdf',
      title: 'Arraste o PDF para rotacionar',
      hint: 'ou clique para selecionar um arquivo',
      onFiles: loadFile
    });

    const setup = el('div', 'hidden');
    const info = makeInfoRow();
    info.actions.appendChild(button('btn btn-sm btn-ghost', 'Trocar arquivo', resetSetup));

    const pagesInput = textInput({ placeholder: 'Todas (ex.: 1-3, 5)' });
    const degSel = selectInput([
      { value: '90', label: '90° horário' },
      { value: '180', label: '180°' },
      { value: '270', label: '90° anti-horário' }
    ], '90');

    const previewWrap = el('div', 'preview-wrap');

    const options = el('div', 'options-grid');
    options.append(
      field('Páginas', pagesInput, 'Deixe em branco para girar todas.'),
      field('Rotação', degSel),
      field('Prévia da 1ª página', previewWrap)
    );
    previewWrap.closest('.field').classList.add('span-2');

    const actions = el('div', 'actions-row');
    const applyBtn = button('btn btn-primary btn-lg', 'Rotacionar PDF', startRotate);
    actions.appendChild(applyBtn);

    setup.append(info.row, options, actions);

    const prog = makeProgress();
    const result = makeResultBox();
    panel.append(dz.node, setup, prog.wrap, result.box);

    degSel.addEventListener('change', () => applyPreviewRotation());

    function applyPreviewRotation() {
      if (!previewCanvas) return;
      const deg = parseInt(degSel.value, 10) || 0;
      let transform = deg ? `rotate(${deg}deg)` : 'none';
      if (deg % 180 !== 0) {
        const w = previewWrap.clientWidth || 260;
        const h = previewWrap.clientHeight || 280;
        const cw = previewCanvas.clientWidth || 1;
        const ch = previewCanvas.clientHeight || 1;
        const s = Math.min(1, w / ch, h / cw);
        if (s < 1) transform += ` scale(${s})`;
      }
      previewCanvas.style.transform = transform;
    }

    async function renderPreview(file) {
      previewWrap.innerHTML = '';
      previewCanvas = null;
      try {
        const doc = await P.openPdfJs(file);
        try {
          const page = await doc.getPage(1);
          const vp1 = page.getViewport({ scale: 1 });
          const scale = Math.min(2, 260 / Math.max(1, vp1.width));
          const viewport = page.getViewport({ scale });
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.floor(viewport.width));
          canvas.height = Math.max(1, Math.floor(viewport.height));
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: ctx, viewport }).promise;
          canvas.style.width = 'min(220px, 100%)';
          canvas.style.height = 'auto';
          previewCanvas = canvas;
          previewWrap.appendChild(canvas);
          applyPreviewRotation();
        } finally {
          try { doc.destroy(); } catch (_) { /* ignore */ }
        }
      } catch (_) {
        previewWrap.appendChild(el('span', 'page-placeholder', 'Prévia indisponível'));
      }
    }

    async function loadFile(files) {
      const file = files[0];
      if (!file) return;
      if (!P.isPdfFile(file)) {
        toast('Selecione um arquivo PDF.', 'error');
        return;
      }
      try {
        const doc = await P.loadPdf(file);
        source = { file, pages: doc.getPageCount() };
        info.name.textContent = file.name;
        info.sub.textContent = `${fmtSize(file.size)} · ${fmtPages(source.pages)}`;
        pagesInput.value = '';
        degSel.value = '90';
        dz.node.classList.add('hidden');
        setup.classList.remove('hidden');
        result.hide();
        prog.hide();
        renderPreview(file);
      } catch (err) {
        toast(err.message, 'error');
      }
    }

    function resetSetup() {
      source = null;
      previewWrap.innerHTML = '';
      previewCanvas = null;
      setup.classList.add('hidden');
      dz.node.classList.remove('hidden');
      result.hide();
      prog.hide();
    }

    async function startRotate() {
      if (!source || busy) return;
      const deg = parseInt(degSel.value, 10) || 90;
      const parsed = P.parsePageSet(pagesInput.value, source.pages);
      if (parsed.error) {
        toast(parsed.error, 'error');
        pagesInput.focus();
        return;
      }
      busy = true;
      setBusy(applyBtn, true, 'Rotacionar PDF', 'Rotacionando...');
      prog.show(20, 'Rotacionando páginas...');
      result.hide();
      result.actions.innerHTML = '';
      try {
        const src = await P.loadPdf(source.file);
        const out = await window.PDFLib.PDFDocument.create();
        const copied = await out.copyPages(src, src.getPageIndices());
        copied.forEach((p) => out.addPage(p));
        const set = new Set(parsed.pages);
        out.getPages().forEach((page, idx) => {
          if (!set.has(idx)) return;
          const base = (page.getRotation() && page.getRotation().angle) || 0;
          page.setRotation(window.PDFLib.degrees((((base + deg) % 360) + 360) % 360));
        });
        prog.show(85, 'Finalizando...');
        const bytes = await out.save();
        const blob = new Blob([bytes], { type: 'application/pdf' });
        const base = P.sanitizeName(P.baseName(source.file.name), 'documento');
        const fileName = `${base}_rotacionado.pdf`;
        const url = P.objectUrl(blob);
        P.triggerDownload(url, fileName);
        prog.hide();
        result.actions.append(button('btn btn-primary', 'Baixar novamente', () => P.triggerDownload(url, fileName)));
        result.show('Páginas rotacionadas!', `${fmtPages(parsed.pages.length)} ${parsed.pages.length === 1 ? 'girada' : 'giradas'} · ${fmtSize(blob.size)}`);
      } catch (err) {
        console.error(err);
        prog.hide();
        toast(err.message || 'Erro ao rotacionar o PDF.', 'error');
      } finally {
        busy = false;
        setBusy(applyBtn, false, 'Rotacionar PDF');
      }
    }
  }

  /* ===== 5. PDF PARA IMAGEM ===== */
  function mountPdfToImages(panel) {
    let source = null;
    let busy = false;
    let thumbUrls = [];

    const dz = P.createDropzone({
      accept: '.pdf,application/pdf',
      title: 'Arraste o PDF para converter em imagens',
      hint: 'ou clique para selecionar um arquivo',
      onFiles: loadFile
    });

    const setup = el('div', 'hidden');
    const info = makeInfoRow();
    info.actions.appendChild(button('btn btn-sm btn-ghost', 'Trocar arquivo', resetSetup));

    const formatSel = selectInput([
      { value: 'png', label: 'PNG (sem perdas)' },
      { value: 'jpg', label: 'JPG (menor tamanho)' }
    ], 'png');

    const resSel = selectInput([
      { value: '1', label: 'Normal (72 dpi)' },
      { value: '2', label: 'Alta (144 dpi)' },
      { value: '3', label: 'Máxima (216 dpi)' }
    ], '2');

    const pagesInput = textInput({ placeholder: 'Todas (ex.: 1-3, 5)' });

    const quality = rangeInput({ min: 50, max: 100, step: 5, value: 92 });
    const qualityField = field('Qualidade (JPG)', quality.wrap);

    const options = el('div', 'options-grid');
    options.append(
      field('Formato', formatSel),
      field('Resolução', resSel),
      field('Páginas', pagesInput, 'Deixe em branco para converter todas.'),
      qualityField
    );

    const actions = el('div', 'actions-row');
    const convertBtn = button('btn btn-primary btn-lg', 'Converter para imagens', startConvert);
    actions.appendChild(convertBtn);

    setup.append(info.row, options, actions);

    const prog = makeProgress();
    const result = makeResultBox();
    const resultGrid = el('div', 'thumbs-grid');
    result.box.insertBefore(resultGrid, result.actions);

    panel.append(dz.node, setup, prog.wrap, result.box);

    formatSel.addEventListener('change', () => {
      quality.input.disabled = formatSel.value !== 'jpg';
      qualityField.style.opacity = formatSel.value === 'jpg' ? '1' : '.55';
    });
    quality.input.disabled = true;
    qualityField.style.opacity = '.55';

    function clearThumbs() {
      thumbUrls.forEach((u) => P.revokeUrl(u));
      thumbUrls = [];
      resultGrid.innerHTML = '';
    }

    async function loadFile(files) {
      const file = files[0];
      if (!file) return;
      if (!P.isPdfFile(file)) {
        toast('Selecione um arquivo PDF.', 'error');
        return;
      }
      try {
        const doc = await P.loadPdf(file);
        source = { file, pages: doc.getPageCount() };
        info.name.textContent = file.name;
        info.sub.textContent = `${fmtSize(file.size)} · ${fmtPages(source.pages)}`;
        pagesInput.value = '';
        dz.node.classList.add('hidden');
        setup.classList.remove('hidden');
        result.hide();
        result.actions.innerHTML = '';
        clearThumbs();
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
      result.actions.innerHTML = '';
      clearThumbs();
      prog.hide();
    }

    async function startConvert() {
      if (!source || busy) return;
      const fmt = formatSel.value;
      const scale = Number(resSel.value) || 2;
      const qualityVal = Number(quality.input.value) / 100;
      const parsed = P.parsePageSet(pagesInput.value, source.pages);
      if (parsed.error) {
        toast(parsed.error, 'error');
        pagesInput.focus();
        return;
      }
      busy = true;
      convertBtn.disabled = true;
      const idleLabel = 'Converter para imagens';
      convertBtn.textContent = 'Convertendo...';
      prog.show(0, 'Abrindo PDF...');
      result.hide();
      result.actions.innerHTML = '';
      clearThumbs();

      let doc;
      try {
        doc = await P.openPdfJs(source.file);
        const pad = String(doc.numPages).length;
        const base = P.sanitizeName(P.baseName(source.file.name), 'documento');
        const mime = fmt === 'png' ? 'image/png' : 'image/jpeg';
        const entries = [];

        for (let i = 0; i < parsed.pages.length; i += 1) {
          const pageIdx = parsed.pages[i];
          prog.show((i / parsed.pages.length) * 90, `Convertendo página ${pageIdx + 1} de ${doc.numPages}...`);
          await P.nextFrame();
          const page = await doc.getPage(pageIdx + 1);
          const viewport = page.getViewport({ scale });
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.floor(viewport.width));
          canvas.height = Math.max(1, Math.floor(viewport.height));
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: ctx, viewport }).promise;
          const blob = await new Promise((resolve, reject) => {
            canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Falha ao gerar a imagem.'))), mime, fmt === 'jpg' ? qualityVal : undefined);
          });
          canvas.width = 0;
          canvas.height = 0;
          entries.push({
            name: `${base}_pagina_${String(pageIdx + 1).padStart(pad, '0')}.${fmt}`,
            blob
          });
        }

        if (!entries.length) throw new Error('Nenhuma página selecionada.');
        prog.show(95, 'Preparando download...');

        entries.forEach((entry) => {
          const url = P.objectUrl(entry.blob);
          thumbUrls.push(url);
          const card = el('a', 'thumb-card');
          card.href = url;
          card.download = entry.name;
          const img = document.createElement('img');
          img.src = url;
          img.alt = entry.name;
          img.loading = 'lazy';
          card.append(img, el('span', 'thumb-caption', entry.name));
          resultGrid.appendChild(card);
        });

        if (entries.length === 1) {
          const only = entries[0];
          const url = P.objectUrl(only.blob);
          P.triggerDownload(url, only.name);
          result.actions.appendChild(button('btn btn-primary', 'Baixar imagem novamente', () => P.triggerDownload(url, only.name)));
          result.show('Imagem gerada com sucesso!', `${only.name} · ${fmtSize(only.blob.size)}`);
        } else {
          const zipBlob = await P.zipBlobs(entries.map((e) => ({ name: e.name, blob: e.blob })));
          const zipName = `${base}_imagens.zip`;
          const zipUrl = P.objectUrl(zipBlob);
          P.triggerDownload(zipUrl, zipName);
          result.actions.appendChild(button('btn btn-primary', 'Baixar todas (ZIP)', () => P.triggerDownload(zipUrl, zipName)));
          result.show('Imagens geradas com sucesso!', `${entries.length} imagens · ${zipName} · ${fmtSize(zipBlob.size)}`);
        }
        prog.hide();
      } catch (err) {
        console.error(err);
        prog.hide();
        toast(err.message || 'Erro ao converter o PDF.', 'error');
      } finally {
        if (doc) {
          try { doc.destroy(); } catch (_) { /* ignore */ }
        }
        busy = false;
        convertBtn.disabled = false;
        convertBtn.textContent = idleLabel;
      }
    }
  }

  /* ===== 6. IMAGEM PARA PDF ===== */
  async function imageFileToPngBytes(file) {
    const bmp = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    canvas.width = bmp.width;
    canvas.height = bmp.height;
    canvas.getContext('2d').drawImage(bmp, 0, 0);
    if (bmp.close) bmp.close();
    const blob = await new Promise((res, rej) => {
      canvas.toBlob((b) => (b ? res(b) : rej(new Error('Falha ao converter a imagem.'))), 'image/png');
    });
    canvas.width = 0;
    canvas.height = 0;
    return new Uint8Array(await blob.arrayBuffer());
  }

  function mountImagesToPdf(panel) {
    const state = { items: [], busy: false };

    const dz = P.createDropzone({
      accept: 'image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp',
      multiple: true,
      title: 'Arraste imagens JPG, PNG ou WebP',
      hint: 'ou clique para selecionar várias imagens',
      onFiles: addFiles
    });

    const listSection = el('div', 'hidden');
    const listEl = el('div', 'file-list');
    const summaryEl = el('p', 'summary-bar');

    const sizeSel = selectInput([
      { value: 'a4', label: 'A4 (retrato)' },
      { value: 'a4l', label: 'A4 (paisagem)' },
      { value: 'img', label: 'Tamanho da imagem' }
    ], 'a4');
    const nameInput = textInput({ value: 'meu_documento', placeholder: 'meu_documento' });

    const options = el('div', 'options-grid');
    options.append(
      field('Tamanho da página', sizeSel),
      field('Nome do arquivo final', nameInput)
    );

    const actions = el('div', 'actions-row');
    const clearBtn = button('btn btn-ghost', 'Limpar tudo', resetAll);
    const createBtn = button('btn btn-primary btn-lg', 'Criar PDF', createPdf);
    createBtn.disabled = true;
    actions.append(clearBtn, createBtn);

    listSection.append(el('h3', 'section-title', 'Imagens selecionadas'), listEl, summaryEl, options, actions);

    const prog = makeProgress();
    const result = makeResultBox();
    panel.append(dz.node, listSection, prog.wrap, result.box);

    P.enableDragReorder(listEl, '.file-row', (from, to) => {
      P.moveItem(state.items, from, to);
      renderList();
    });

    function updateCreateState() {
      const has = state.items.length > 0;
      listSection.classList.toggle('hidden', !has);
      createBtn.disabled = state.busy || !has;
      if (has) updateSummary(summaryEl, state.items.map((it) => ({ file: it.file, pages: 1 })));
    }

    async function addFiles(files) {
      const imgs = files.filter(P.isImageFile);
      const ignored = files.length - imgs.length;
      if (ignored > 0) toast(`${ignored} arquivo(s) ignorado(s): use JPG, PNG ou WebP.`, 'info');
      if (!imgs.length) {
        toast('Selecione imagens JPG, PNG ou WebP.', 'error');
        return;
      }
      for (const file of imgs) {
        try {
          const bmp = await createImageBitmap(file);
          const w = bmp.width;
          const h = bmp.height;
          if (bmp.close) bmp.close();
          state.items.push({ id: uid(), file, w, h, thumbUrl: P.objectUrl(file) });
          renderList();
        } catch (_) {
          toast(`"${file.name}" não pôde ser lida como imagem.`, 'error');
        }
      }
    }

    function renderList() {
      listEl.innerHTML = '';
      state.items.forEach((item, index) => {
        const row = el('div', 'file-row');
        row.dataset.index = String(index);
        row.draggable = true;

        const handle = el('span', 'drag-handle', '⋮⋮');
        handle.title = 'Arraste para reordenar';
        handle.setAttribute('aria-hidden', 'true');

        const order = el('span', 'order-badge', String(index + 1));
        const thumb = document.createElement('img');
        thumb.className = 'row-thumb';
        thumb.src = item.thumbUrl;
        thumb.alt = '';

        const meta = el('div', 'file-meta');
        meta.append(
          el('span', 'file-name', item.file.name),
          el('span', 'file-sub', `${item.w} × ${item.h} px · ${fmtSize(item.file.size)}`)
        );

        const rowActions = el('div', 'row-actions');
        const up = button('mini-btn', '↑', () => { P.moveItem(state.items, index, index - 1); renderList(); }, { title: 'Mover para cima', ariaLabel: 'Mover para cima' });
        up.disabled = index === 0;
        const down = button('mini-btn', '↓', () => { P.moveItem(state.items, index, index + 1); renderList(); }, { title: 'Mover para baixo', ariaLabel: 'Mover para baixo' });
        down.disabled = index === state.items.length - 1;
        const rm = button('mini-btn danger', '✕', () => {
          P.revokeUrl(item.thumbUrl);
          state.items.splice(index, 1);
          result.hide();
          renderList();
        }, { title: 'Remover imagem', ariaLabel: 'Remover imagem' });
        rowActions.append(up, down, rm);

        row.append(handle, order, thumb, meta, rowActions);
        listEl.appendChild(row);
      });
      updateCreateState();
    }

    function resetAll() {
      state.items.forEach((it) => P.revokeUrl(it.thumbUrl));
      state.items = [];
      nameInput.value = 'meu_documento';
      result.hide();
      result.actions.innerHTML = '';
      prog.hide();
      renderList();
    }

    async function createPdf() {
      if (state.busy || !state.items.length) return;
      state.busy = true;
      setBusy(createBtn, true, 'Criar PDF', 'Criando PDF...');
      prog.show(0, 'Preparando...');
      result.hide();
      result.actions.innerHTML = '';
      try {
        const out = await window.PDFLib.PDFDocument.create();
        const mode = sizeSel.value;
        const isA4 = mode !== 'img';
        const A4W = 595.28;
        const A4H = 841.89;
        const pageW = mode === 'a4l' ? A4H : A4W;
        const pageH = mode === 'a4l' ? A4W : A4H;
        const margin = 24;
        const pxToPt = 0.75;

        for (let i = 0; i < state.items.length; i += 1) {
          const item = state.items[i];
          prog.show(10 + (i / state.items.length) * 80, `Adicionando ${item.file.name}...`);
          await P.nextFrame();

          const bytes = new Uint8Array(await item.file.arrayBuffer());
          const type = item.file.type || '';
          const isPng = type === 'image/png' || /\.png$/i.test(item.file.name);
          const isJpg = type === 'image/jpeg' || /\.jpe?g$/i.test(item.file.name);

          let image;
          if (isPng) {
            try {
              image = await out.embedPng(bytes);
            } catch (_) {
              image = await out.embedPng(await imageFileToPngBytes(item.file));
            }
          } else if (isJpg) {
            image = await out.embedJpg(bytes);
          } else {
            image = await out.embedPng(await imageFileToPngBytes(item.file));
          }

          if (isA4) {
            const page = out.addPage([pageW, pageH]);
            const s = Math.min((pageW - margin * 2) / image.width, (pageH - margin * 2) / image.height);
            const w = image.width * s;
            const h = image.height * s;
            page.drawImage(image, { x: (pageW - w) / 2, y: (pageH - h) / 2, width: w, height: h });
          } else {
            const w = image.width * pxToPt;
            const h = image.height * pxToPt;
            const page = out.addPage([w, h]);
            page.drawImage(image, { x: 0, y: 0, width: w, height: h });
          }
        }

        prog.show(94, 'Finalizando...');
        const pdfBytes = await out.save();
        const blob = new Blob([pdfBytes], { type: 'application/pdf' });
        const fileName = P.sanitizeName(nameInput.value, 'meu_documento') + '.pdf';
        const url = P.objectUrl(blob);
        P.triggerDownload(url, fileName);
        prog.hide();
        result.actions.append(
          button('btn btn-primary', 'Baixar novamente', () => P.triggerDownload(url, fileName)),
          button('btn btn-soft', 'Novo PDF', resetAll)
        );
        result.show('PDF criado com sucesso!', `${state.items.length} ${state.items.length === 1 ? 'imagem' : 'imagens'} · ${fmtPages(state.items.length)} · ${fmtSize(blob.size)}`);
      } catch (err) {
        console.error(err);
        prog.hide();
        toast(err.message || 'Erro ao criar o PDF.', 'error');
      } finally {
        state.busy = false;
        setBusy(createBtn, false, 'Criar PDF');
        updateCreateState();
      }
    }
  }

  /* ===== 7. MARCA D'ÁGUA ===== */
  function mountWatermark(panel) {
    let source = null;
    let busy = false;

    const dz = P.createDropzone({
      accept: '.pdf,application/pdf',
      title: 'Arraste o PDF para marcar',
      hint: 'ou clique para selecionar um arquivo',
      onFiles: loadFile
    });

    const setup = el('div', 'hidden');
    const info = makeInfoRow();
    info.actions.appendChild(button('btn btn-sm btn-ghost', 'Trocar arquivo', resetSetup));

    const textInputEl = textInput({ value: 'CONFIDENCIAL', placeholder: 'Texto da marca d\'água' });
    const layoutSel = selectInput([
      { value: 'diagonal', label: 'Diagonal (centralizada)' },
      { value: 'horizontal', label: 'Horizontal (centralizada)' },
      { value: 'mosaic', label: 'Diagonal repetida (mosaico)' }
    ], 'diagonal');
    const sizeSel = selectInput([
      { value: '0.06', label: 'Pequeno' },
      { value: '0.10', label: 'Médio' },
      { value: '0.16', label: 'Grande' }
    ], '0.10');

    const colorInput = document.createElement('input');
    colorInput.type = 'color';
    colorInput.value = '#e11d48';
    colorInput.className = 'color-input';

    const opacity = rangeInput({ min: 5, max: 100, step: 5, value: 20 });
    const pagesInput = textInput({ placeholder: 'Todas (ex.: 1-3, 5)' });

    const options = el('div', 'options-grid');
    options.append(
      field('Texto', textInputEl),
      field('Posição', layoutSel),
      field('Tamanho', sizeSel),
      field('Cor', colorInput),
      field('Opacidade', opacity.wrap),
      field('Páginas', pagesInput, 'Deixe em branco para aplicar em todas.')
    );

    const actions = el('div', 'actions-row');
    const applyBtn = button('btn btn-primary btn-lg', 'Aplicar marca d\'água', startApply);
    actions.appendChild(applyBtn);

    setup.append(info.row, options, actions);

    const prog = makeProgress();
    const result = makeResultBox();
    panel.append(dz.node, setup, prog.wrap, result.box);

    async function loadFile(files) {
      const file = files[0];
      if (!file) return;
      if (!P.isPdfFile(file)) {
        toast('Selecione um arquivo PDF.', 'error');
        return;
      }
      try {
        const doc = await P.loadPdf(file);
        source = { file, pages: doc.getPageCount() };
        info.name.textContent = file.name;
        info.sub.textContent = `${fmtSize(file.size)} · ${fmtPages(source.pages)}`;
        pagesInput.value = '';
        dz.node.classList.add('hidden');
        setup.classList.remove('hidden');
        result.hide();
        result.actions.innerHTML = '';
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
      result.actions.innerHTML = '';
      prog.hide();
    }

    async function startApply() {
      if (!source || busy) return;
      const text = textInputEl.value.trim();
      if (!text) {
        toast('Digite o texto da marca d\'água.', 'error');
        textInputEl.focus();
        return;
      }
      const parsed = P.parsePageSet(pagesInput.value, source.pages);
      if (parsed.error) {
        toast(parsed.error, 'error');
        pagesInput.focus();
        return;
      }

      busy = true;
      setBusy(applyBtn, true, 'Aplicar marca d\'água', 'Aplicando...');
      prog.show(5, 'Aplicando marca d\'água...');
      result.hide();
      result.actions.innerHTML = '';

      try {
        const src = await P.loadPdf(source.file);
        const out = await window.PDFLib.PDFDocument.create();
        const copied = await out.copyPages(src, src.getPageIndices());
        copied.forEach((p) => out.addPage(p));
        const font = await out.embedFont(window.PDFLib.StandardFonts.HelveticaBold);

        const [r, g, b] = P.hexToRgb01(colorInput.value);
        const color = window.PDFLib.rgb(r, g, b);
        const opacityVal = Number(opacity.input.value) / 100;
        const factor = Number(sizeSel.value) || 0.10;
        const layout = layoutSel.value;
        const pages = out.getPages();
        const set = new Set(parsed.pages);

        for (const idx of set) {
          const page = pages[idx];
          const { width, height } = page.getSize();
          const size = Math.max(8, Math.min(width, height) * factor);
          const tw = font.widthOfTextAtSize(text, size);
          const cap = size * 0.35;

          if (layout === 'horizontal') {
            page.drawText(text, {
              x: (width - tw) / 2,
              y: height / 2 - size * 0.15,
              size, font, color, opacity: opacityVal
            });
          } else if (layout === 'diagonal') {
            const theta = Math.PI / 4;
            const cos = Math.cos(theta);
            const sin = Math.sin(theta);
            const x = width / 2 - (tw / 2) * cos + cap * sin;
            const y = height / 2 - (tw / 2) * sin - cap * cos;
            page.drawText(text, {
              x, y, size, font, color, opacity: opacityVal,
              rotate: window.PDFLib.degrees(45)
            });
          } else {
            const theta = Math.PI / 4;
            const cos = Math.cos(theta);
            const sin = Math.sin(theta);
            const diag = Math.hypot(width, height);
            const stepU = tw + size * 4;
            const stepV = size * 6;
            let row = 0;
            for (let v = -diag / 2; v <= diag / 2; v += stepV, row += 1) {
              const offset = (row % 2) ? stepU / 2 : 0;
              for (let u = -diag / 2 - offset; u <= diag / 2; u += stepU) {
                const lx = u + tw / 2;
                const cx = width / 2 + lx * cos - v * sin;
                const cy = height / 2 + lx * sin + v * cos;
                const x = cx - (tw / 2) * cos + cap * sin;
                const y = cy - (tw / 2) * sin - cap * cos;
                page.drawText(text, {
                  x, y, size, font, color, opacity: opacityVal,
                  rotate: window.PDFLib.degrees(45)
                });
              }
            }
          }
        }

        prog.show(90, 'Finalizando...');
        const bytes = await out.save();
        const blob = new Blob([bytes], { type: 'application/pdf' });
        const base = P.sanitizeName(P.baseName(source.file.name), 'documento');
        const fileName = `${base}_marca_dagua.pdf`;
        const url = P.objectUrl(blob);
        P.triggerDownload(url, fileName);
        prog.hide();
        result.actions.append(button('btn btn-primary', 'Baixar novamente', () => P.triggerDownload(url, fileName)));
        const markedLabel = parsed.pages.length === 1 ? '1 página marcada' : `${parsed.pages.length} páginas marcadas`;
        result.show('Marca d\'água aplicada!', `${fileName} · ${markedLabel} · ${fmtSize(blob.size)}`);
      } catch (err) {
        console.error(err);
        prog.hide();
        const raw = String((err && err.message) || '');
        const msg = /win.?ansi|encode|character/i.test(raw)
          ? 'O texto contém caracteres não suportados (como emojis). Use letras, números e acentos.'
          : (raw || 'Erro ao aplicar a marca d\'água.');
        toast(msg, 'error');
      } finally {
        busy = false;
        setBusy(applyBtn, false, 'Aplicar marca d\'água');
      }
    }
  }

  /* ===== Utilitários compartilhados das novas ferramentas ===== */
  function canvasToJpegBytes(canvas, quality) {
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (!blob) { reject(new Error('Não foi possível gerar a imagem.')); return; }
        blob.arrayBuffer().then((ab) => resolve(new Uint8Array(ab))).catch(reject);
      }, 'image/jpeg', quality);
    });
  }

  function xmlEscape(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
  }

  function b64ToBytes(b64) {
    const bin = atob(b64);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) arr[i] = bin.charCodeAt(i);
    return arr;
  }

  function wrapText(text, font, size, maxWidth) {
    const lines = [];
    String(text == null ? '' : text).split(/\r?\n/).forEach((para) => {
      const words = para.split(/\s+/).filter(Boolean);
      if (!words.length) { lines.push(''); return; }
      let cur = '';
      for (const w of words) {
        const test = cur ? cur + ' ' + w : w;
        if (font.widthOfTextAtSize(test, size) <= maxWidth) { cur = test; continue; }
        if (cur) { lines.push(cur); cur = ''; }
        if (font.widthOfTextAtSize(w, size) <= maxWidth) {
          cur = w;
        } else {
          let part = '';
          for (const ch of w) {
            if (part && font.widthOfTextAtSize(part + ch, size) > maxWidth) {
              lines.push(part);
              part = '';
            }
            part += ch;
          }
          cur = part;
        }
      }
      if (cur) lines.push(cur);
    });
    return lines.length ? lines : [''];
  }

  /* Extrai linhas e células de texto de um PDF aberto com pdf.js */
  async function extractPdfLines(doc, onProgress) {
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
        const w = item.width || 0;
        let row = null;
        for (const r of rows) {
          if (Math.abs(r.y - y) <= Math.max(2, size * 0.45)) { row = r; break; }
        }
        if (!row) { row = { y, items: [] }; rows.push(row); }
        row.items.push({ x, str, w, size });
      }
      rows.sort((a, b) => b.y - a.y);
      const lines = [];
      for (const row of rows) {
        row.items.sort((a, b) => a.x - b.x);
        const rawCells = [];
        let cur = '';
        let prevEnd = null;
        for (const it of row.items) {
          const size = it.size || 10;
          if (prevEnd !== null) {
            const gap = it.x - prevEnd;
            if (gap > Math.max(8, size * 1.15)) {
              rawCells.push(cur);
              cur = '';
            } else if (gap > size * 0.15 && cur && !/\s$/.test(cur) && !/^\s/.test(it.str)) {
              cur += ' ';
            }
          }
          cur += it.str;
          prevEnd = it.x + it.w;
        }
        rawCells.push(cur);
        const cells = rawCells.map((c) => c.replace(/\s+/g, ' ').trim()).filter((c) => c !== '');
        if (!cells.length) continue;
        lines.push({ text: cells.join(' '), cells });
      }
      pagesOut.push({ page: p, lines });
      if (p % 4 === 0) await P.sleep(0);
    }
    return pagesOut;
  }

  /* ===== 8. COMPRIMIR PDF ===== */
  function mountCompress(panel) {
    let source = null;
    let busy = false;

    const dz = P.createDropzone({
      accept: '.pdf,application/pdf',
      title: 'Arraste o PDF para comprimir',
      hint: 'ou clique para selecionar um arquivo',
      onFiles: loadFile
    });

    const setup = el('div', 'hidden');
    const info = makeInfoRow();
    info.actions.appendChild(button('btn btn-sm btn-ghost', 'Trocar arquivo', resetSetup));

    const levelSel = selectInput([
      { value: 'alta', label: 'Alta qualidade (menos compressão)' },
      { value: 'recomendado', label: 'Recomendado (equilíbrio)' },
      { value: 'forte', label: 'Forte (menor arquivo)' }
    ], 'recomendado');

    const options = el('div', 'options-grid');
    options.append(field('Nível de compressão', levelSel, 'As páginas são renderizadas como imagem para reduzir o tamanho — o texto deixa de ser selecionável.'));

    const actions = el('div', 'actions-row');
    const goBtn = button('btn btn-primary btn-lg', 'Comprimir PDF', start);
    actions.appendChild(goBtn);

    setup.append(info.row, options, actions);

    const prog = makeProgress();
    const result = makeResultBox();
    panel.append(dz.node, setup, prog.wrap, result.box);

    const PRESETS = {
      alta: { q: 0.86, maxDim: 2200 },
      recomendado: { q: 0.68, maxDim: 1500 },
      forte: { q: 0.48, maxDim: 1000 }
    };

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
      setBusy(goBtn, true, 'Comprimir PDF', 'Comprimindo...');
      prog.show(4, 'Abrindo PDF...');
      result.hide();
      result.actions.innerHTML = '';
      let pdfDoc = null;
      try {
        const preset = PRESETS[levelSel.value] || PRESETS.recomendado;
        pdfDoc = await P.openPdfJs(source.file);
        const out = await window.PDFLib.PDFDocument.create();
        const total = pdfDoc.numPages;
        for (let i = 1; i <= total; i += 1) {
          prog.show(4 + ((i - 1) / total) * 88, `Comprimindo página ${i} de ${total}...`);
          const page = await pdfDoc.getPage(i);
          const vp1 = page.getViewport({ scale: 1 });
          const scale = Math.min(3, Math.max(0.5, preset.maxDim / Math.max(vp1.width, vp1.height)));
          const viewport = page.getViewport({ scale });
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(viewport.width));
          canvas.height = Math.max(1, Math.round(viewport.height));
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: ctx, viewport }).promise;
          const jpegBytes = await canvasToJpegBytes(canvas, preset.q);
          const img = await out.embedJpg(jpegBytes);
          const newPage = out.addPage([vp1.width, vp1.height]);
          newPage.drawImage(img, { x: 0, y: 0, width: vp1.width, height: vp1.height });
          if (i % 3 === 0) await P.sleep(0);
        }
        try { pdfDoc.destroy(); } catch (_) { /* ignore */ }
        pdfDoc = null;
        prog.show(96, 'Finalizando...');
        const bytes = await out.save();
        const blob = new Blob([bytes], { type: 'application/pdf' });
        const base = P.sanitizeName(P.baseName(source.file.name), 'documento');
        const fileName = `${base}_comprimido.pdf`;
        const savedPct = Math.round((1 - blob.size / source.file.size) * 100);
        const url = P.objectUrl(blob);
        P.triggerDownload(url, fileName);
        prog.hide();
        result.actions.append(button('btn btn-primary', 'Baixar novamente', () => P.triggerDownload(url, fileName)));
        if (savedPct > 0) {
          result.show('PDF comprimido!', `${fmtSize(source.file.size)} → ${fmtSize(blob.size)} (${savedPct}% menor) · ${fileName}`);
        } else {
          result.show('PDF processado!', `${fileName} · ${fmtSize(source.file.size)} → ${fmtSize(blob.size)} (o original já estava otimizado)`);
        }
      } catch (err) {
        console.error(err);
        prog.hide();
        toast((err && err.message) || 'Erro ao comprimir o PDF.', 'error');
      } finally {
        if (pdfDoc) { try { pdfDoc.destroy(); } catch (_) { /* ignore */ } }
        busy = false;
        setBusy(goBtn, false, 'Comprimir PDF');
      }
    }
  }

  /* ===== 9. NUMERAR PÁGINAS ===== */
  function mountNumber(panel) {
    let source = null;
    let busy = false;

    const dz = P.createDropzone({
      accept: '.pdf,application/pdf',
      title: 'Arraste o PDF para numerar',
      hint: 'ou clique para selecionar um arquivo',
      onFiles: loadFile
    });

    const setup = el('div', 'hidden');
    const info = makeInfoRow();
    info.actions.appendChild(button('btn btn-sm btn-ghost', 'Trocar arquivo', resetSetup));

    const pagesInput = textInput({ placeholder: 'Todas (ex.: 1-3, 5)' });
    const posSel = selectInput([
      { value: 'bottom-center', label: 'Rodapé · centro' },
      { value: 'bottom-right', label: 'Rodapé · direita' },
      { value: 'bottom-left', label: 'Rodapé · esquerda' },
      { value: 'top-center', label: 'Topo · centro' },
      { value: 'top-right', label: 'Topo · direita' },
      { value: 'top-left', label: 'Topo · esquerda' }
    ], 'bottom-center');
    const fmtSel = selectInput([
      { value: 'num', label: 'Apenas o número (1, 2, 3)' },
      { value: 'page-of', label: 'Página X de N' },
      { value: 'slash', label: 'X / N' },
      { value: 'page', label: 'Página X' }
    ], 'num');
    const startInput = textInput({ type: 'number', value: '1', min: '0', max: '99999', step: '1' });
    const sizeSel = selectInput([
      { value: '9', label: 'Pequeno (9 pt)' },
      { value: '11', label: 'Médio (11 pt)' },
      { value: '14', label: 'Grande (14 pt)' }
    ], '11');

    const options = el('div', 'options-grid');
    options.append(
      field('Posição', posSel),
      field('Formato', fmtSel),
      field('Começar em', startInput, 'Número da primeira página numerada.'),
      field('Tamanho da fonte', sizeSel),
      field('Páginas', pagesInput, 'Deixe em branco para numerar todas.')
    );

    const actions = el('div', 'actions-row');
    const applyBtn = button('btn btn-primary btn-lg', 'Numerar páginas', start);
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
      if (parsed.error) {
        toast(parsed.error, 'error');
        pagesInput.focus();
        return;
      }
      const startNum = parseInt(startInput.value, 10);
      if (!Number.isFinite(startNum) || startNum < 0) {
        toast('Informe um número inicial válido (0 ou maior).', 'error');
        startInput.focus();
        return;
      }
      const fontSize = parseInt(sizeSel.value, 10) || 11;
      busy = true;
      setBusy(applyBtn, true, 'Numerar páginas', 'Numerando...');
      prog.show(30, 'Numerando páginas...');
      result.hide();
      result.actions.innerHTML = '';
      try {
        const { PDFDocument, StandardFonts, rgb } = window.PDFLib;
        const doc = await P.loadPdf(source.file);
        const font = await doc.embedFont(StandardFonts.Helvetica);
        const color = rgb(0.18, 0.2, 0.28);
        const pages = doc.getPages();
        const totalPages = pages.length;
        const totalLabel = parsed.pages.length;
        const set = new Set(parsed.pages);
        const margin = 28;
        let counter = startNum;
        pages.forEach((page, idx) => {
          if (!set.has(idx)) return;
          const { width, height } = page.getSize();
          let label = '';
          const ordinal = counter;
          if (fmtSel.value === 'page-of') label = `Página ${ordinal} de ${totalLabel}`;
          else if (fmtSel.value === 'slash') label = `${ordinal} / ${totalLabel}`;
          else if (fmtSel.value === 'page') label = `Página ${ordinal}`;
          else label = String(ordinal);
          counter += 1;

          const tw = font.widthOfTextAtSize(label, fontSize);
          const pos = posSel.value || 'bottom-center';
          const isTop = pos.startsWith('top-');
          const align = pos.endsWith('right') ? 'right' : pos.endsWith('left') ? 'left' : 'center';
          let x = (width - tw) / 2;
          if (align === 'right') x = width - margin - tw;
          else if (align === 'left') x = margin;
          const y = isTop ? height - margin - fontSize * 0.85 : margin;
          page.drawText(label, { x, y, size: fontSize, font, color });
        });
        prog.show(90, 'Finalizando...');
        const bytes = await doc.save();
        const blob = new Blob([bytes], { type: 'application/pdf' });
        const base = P.sanitizeName(P.baseName(source.file.name), 'documento');
        const fileName = `${base}_numerado.pdf`;
        const url = P.objectUrl(blob);
        P.triggerDownload(url, fileName);
        prog.hide();
        result.actions.append(button('btn btn-primary', 'Baixar novamente', () => P.triggerDownload(url, fileName)));
        const countLabel = parsed.pages.length === 1 ? '1 página numerada' : `${parsed.pages.length} páginas numeradas`;
        result.show('Numeração aplicada!', `${fileName} · ${countLabel} · ${fmtSize(blob.size)}`);
      } catch (err) {
        console.error(err);
        prog.hide();
        toast((err && err.message) || 'Erro ao numerar o PDF.', 'error');
      } finally {
        busy = false;
        setBusy(applyBtn, false, 'Numerar páginas');
      }
    }
  }

  /* ===== 10. PDF PARA TEXTO ===== */
  function mountPdfToText(panel) {
    let source = null;
    let busy = false;

    const dz = P.createDropzone({
      accept: '.pdf,application/pdf',
      title: 'Arraste o PDF para extrair o texto',
      hint: 'ou clique para selecionar um arquivo',
      onFiles: loadFile
    });

    const setup = el('div', 'hidden');
    const info = makeInfoRow();
    info.actions.appendChild(button('btn btn-sm btn-ghost', 'Trocar arquivo', resetSetup));

    const options = el('div', 'options-grid');
    options.append(field('Formato de saída', el('div', 'note', 'O texto é extraído na ordem de leitura e salvo em um arquivo .txt (UTF-8), com as páginas separadas por uma linha em branco.')));
    const actions = el('div', 'actions-row');
    const goBtn = button('btn btn-primary btn-lg', 'Extrair texto', start);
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
      setBusy(goBtn, true, 'Extrair texto', 'Extraindo...');
      prog.show(5, 'Lendo o PDF...');
      result.hide();
      result.actions.innerHTML = '';
      let pdfDoc = null;
      try {
        pdfDoc = await P.openPdfJs(source.file);
        const pagesLines = await extractPdfLines(pdfDoc, (p, total) => {
          prog.show(5 + ((p - 1) / total) * 85, `Extraindo texto da página ${p} de ${total}...`);
        });
        try { pdfDoc.destroy(); } catch (_) { /* ignore */ }
        pdfDoc = null;
        const lineCount = pagesLines.reduce((s, pg) => s + pg.lines.length, 0);
        if (!lineCount) {
          throw new Error('Não encontramos texto neste PDF. Ele pode ser composto apenas por imagens digitalizadas.');
        }
        const text = pagesLines
          .map((pg) => pg.lines.map((l) => l.text).join('\n'))
          .join('\n\n');
        const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
        const base = P.sanitizeName(P.baseName(source.file.name), 'documento');
        const fileName = `${base}.txt`;
        const url = P.objectUrl(blob);
        P.triggerDownload(url, fileName);
        prog.hide();
        result.actions.append(button('btn btn-primary', 'Baixar novamente', () => P.triggerDownload(url, fileName)));
        const words = text.split(/\s+/).filter(Boolean).length;
        result.show('Texto extraído!', `${fileName} · ${fmtPages(source.pages)} · ${words.toLocaleString('pt-BR')} palavras · ${fmtSize(blob.size)}`);
      } catch (err) {
        console.error(err);
        prog.hide();
        toast((err && err.message) || 'Erro ao extrair o texto.', 'error');
      } finally {
        if (pdfDoc) { try { pdfDoc.destroy(); } catch (_) { /* ignore */ } }
        busy = false;
        setBusy(goBtn, false, 'Extrair texto');
      }
    }
  }

  /* ===== 11. PDF PARA WORD ===== */
  function buildDocxBlob(pagesLines) {
    const contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
      + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
      + '<Default Extension="xml" ContentType="application/xml"/>'
      + '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
      + '</Types>';
    const rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>'
      + '</Relationships>';
    let body = '';
    pagesLines.forEach((pg, pi) => {
      if (pi > 0) body += '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
      pg.lines.forEach((line) => {
        body += `<w:p><w:r><w:t xml:space="preserve">${xmlEscape(line.text)}</w:t></w:r></w:p>`;
      });
    });
    const documentXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
      + '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'
      + body
      + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/>'
      + '<w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/>'
      + '</w:sectPr></w:body></w:document>';
    const zip = new window.JSZip();
    zip.file('[Content_Types].xml', contentTypes);
    zip.file('_rels/.rels', rels);
    zip.file('word/document.xml', documentXml);
    return zip.generateAsync({
      type: 'blob',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    });
  }

  function mountPdfToWord(panel) {
    let source = null;
    let busy = false;

    const dz = P.createDropzone({
      accept: '.pdf,application/pdf',
      title: 'Arraste o PDF para converter em Word',
      hint: 'ou clique para selecionar um arquivo',
      onFiles: loadFile
    });

    const setup = el('div', 'hidden');
    const info = makeInfoRow();
    info.actions.appendChild(button('btn btn-sm btn-ghost', 'Trocar arquivo', resetSetup));

    const options = el('div', 'options-grid');
    options.append(field('Como funciona', el('div', 'note', 'O texto do PDF vira um documento .docx editável, com uma página do Word para cada página do PDF. A aparência exata pode variar conforme a fonte.')));
    const actions = el('div', 'actions-row');
    const goBtn = button('btn btn-primary btn-lg', 'Converter para Word', start);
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
      setBusy(goBtn, true, 'Converter para Word', 'Convertendo...');
      prog.show(5, 'Lendo o PDF...');
      result.hide();
      result.actions.innerHTML = '';
      let pdfDoc = null;
      try {
        pdfDoc = await P.openPdfJs(source.file);
        const pagesLines = await extractPdfLines(pdfDoc, (p, total) => {
          prog.show(5 + ((p - 1) / total) * 80, `Extraindo texto da página ${p} de ${total}...`);
        });
        try { pdfDoc.destroy(); } catch (_) { /* ignore */ }
        pdfDoc = null;
        const lineCount = pagesLines.reduce((s, pg) => s + pg.lines.length, 0);
        if (!lineCount) {
          throw new Error('Não encontramos texto neste PDF. Ele pode ser composto apenas por imagens digitalizadas.');
        }
        prog.show(90, 'Montando o documento do Word...');
        const blob = await buildDocxBlob(pagesLines);
        const base = P.sanitizeName(P.baseName(source.file.name), 'documento');
        const fileName = `${base}.docx`;
        const url = P.objectUrl(blob);
        P.triggerDownload(url, fileName);
        prog.hide();
        result.actions.append(button('btn btn-primary', 'Baixar novamente', () => P.triggerDownload(url, fileName)));
        result.show('Documento do Word criado!', `${fileName} · ${fmtPages(source.pages)} · ${lineCount} linhas · ${fmtSize(blob.size)}`);
      } catch (err) {
        console.error(err);
        prog.hide();
        toast((err && err.message) || 'Erro ao converter para Word.', 'error');
      } finally {
        if (pdfDoc) { try { pdfDoc.destroy(); } catch (_) { /* ignore */ } }
        busy = false;
        setBusy(goBtn, false, 'Converter para Word');
      }
    }
  }

  /* ===== 12. PDF PARA EXCEL ===== */
  function mountPdfToExcel(panel) {
    let source = null;
    let busy = false;

    const dz = P.createDropzone({
      accept: '.pdf,application/pdf',
      title: 'Arraste o PDF para converter em Excel',
      hint: 'ou clique para selecionar um arquivo',
      onFiles: loadFile
    });

    const setup = el('div', 'hidden');
    const info = makeInfoRow();
    info.actions.appendChild(button('btn btn-sm btn-ghost', 'Trocar arquivo', resetSetup));

    const options = el('div', 'options-grid');
    options.append(field('Como funciona', el('div', 'note', 'Cada linha de texto do PDF vira uma linha da planilha .xlsx. Colunas com espaços largos entre si são separadas em células diferentes.')));
    const actions = el('div', 'actions-row');
    const goBtn = button('btn btn-primary btn-lg', 'Converter para Excel', start);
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
      setBusy(goBtn, true, 'Converter para Excel', 'Convertendo...');
      prog.show(5, 'Lendo o PDF...');
      result.hide();
      result.actions.innerHTML = '';
      let pdfDoc = null;
      try {
        pdfDoc = await P.openPdfJs(source.file);
        const pagesLines = await extractPdfLines(pdfDoc, (p, total) => {
          prog.show(5 + ((p - 1) / total) * 80, `Extraindo texto da página ${p} de ${total}...`);
        });
        try { pdfDoc.destroy(); } catch (_) { /* ignore */ }
        pdfDoc = null;

        const rows = [];
        pagesLines.forEach((pg, pi) => {
          if (pi > 0) rows.push([]);
          pg.lines.forEach((ln) => {
            rows.push(ln.cells.length ? ln.cells.slice() : [ln.text]);
          });
        });
        if (!rows.some((r) => r.length)) {
          throw new Error('Não encontramos texto neste PDF. Ele pode ser composto apenas por imagens digitalizadas.');
        }
        prog.show(90, 'Montando a planilha...');
        const XLSX = window.XLSX;
        const ws = XLSX.utils.aoa_to_sheet(rows);
        const cols = rows.reduce((m, r) => Math.max(m, r.length), 0);
        ws['!cols'] = Array.from({ length: cols }, (_, c) => {
          let max = 6;
          rows.forEach((r) => { max = Math.max(max, String(r[c] || '').length); });
          return { wch: Math.min(60, Math.max(10, max + 2)) };
        });
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'PDF');
        const array = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
        const blob = new Blob([array], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
        const base = P.sanitizeName(P.baseName(source.file.name), 'documento');
        const fileName = `${base}.xlsx`;
        const url = P.objectUrl(blob);
        P.triggerDownload(url, fileName);
        prog.hide();
        result.actions.append(button('btn btn-primary', 'Baixar novamente', () => P.triggerDownload(url, fileName)));
        result.show('Planilha criada!', `${fileName} · ${fmtPages(source.pages)} · ${rows.length} linhas · ${fmtSize(blob.size)}`);
      } catch (err) {
        console.error(err);
        prog.hide();
        toast((err && err.message) || 'Erro ao converter para Excel.', 'error');
      } finally {
        if (pdfDoc) { try { pdfDoc.destroy(); } catch (_) { /* ignore */ } }
        busy = false;
        setBusy(goBtn, false, 'Converter para Excel');
      }
    }
  }

  /* ===== 13. PDF PARA POWERPOINT ===== */
  function mountPdfToPptx(panel) {
    let source = null;
    let busy = false;

    const dz = P.createDropzone({
      accept: '.pdf,application/pdf',
      title: 'Arraste o PDF para converter em PowerPoint',
      hint: 'ou clique para selecionar um arquivo',
      onFiles: loadFile
    });

    const setup = el('div', 'hidden');
    const info = makeInfoRow();
    info.actions.appendChild(button('btn btn-sm btn-ghost', 'Trocar arquivo', resetSetup));

    const qualitySel = selectInput([
      { value: 'alta', label: 'Alta (arquivos maiores)' },
      { value: 'media', label: 'Média (recomendado)' },
      { value: 'basica', label: 'Básica (arquivo leve)' }
    ], 'media');

    const options = el('div', 'options-grid');
    options.append(field('Qualidade das imagens', qualitySel, 'Cada página do PDF vira um slide .pptx com o layout preservado como imagem — o texto não fica editável.'));
    const actions = el('div', 'actions-row');
    const goBtn = button('btn btn-primary btn-lg', 'Converter para PowerPoint', start);
    actions.appendChild(goBtn);
    setup.append(info.row, options, actions);

    const prog = makeProgress();
    const result = makeResultBox();
    panel.append(dz.node, setup, prog.wrap, result.box);

    const PRESETS = {
      alta: { maxDim: 2000, q: 0.9 },
      media: { maxDim: 1500, q: 0.8 },
      basica: { maxDim: 1000, q: 0.62 }
    };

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
      setBusy(goBtn, true, 'Converter para PowerPoint', 'Convertendo...');
      prog.show(4, 'Preparando os slides...');
      result.hide();
      result.actions.innerHTML = '';
      let pdfDoc = null;
      try {
        if (!window.PptxGenJS) throw new Error('Biblioteca de PowerPoint não carregou.');
        const preset = PRESETS[qualitySel.value] || PRESETS.media;
        pdfDoc = await P.openPdfJs(source.file);
        const total = pdfDoc.numPages;
        const first = await pdfDoc.getPage(1);
        const vpFirst = first.getViewport({ scale: 1 });
        const landscape = vpFirst.width >= vpFirst.height;
        const pptx = new window.PptxGenJS();
        let slideW;
        let slideH;
        if (landscape) {
          pptx.layout = 'LAYOUT_16x9';
          slideW = 13.333;
          slideH = 7.5;
        } else {
          pptx.defineLayout({ name: 'PDF_RETRATO', width: 7.5, height: 10 });
          pptx.layout = 'PDF_RETRATO';
          slideW = 7.5;
          slideH = 10;
        }
        const slideRatio = slideW / slideH;
        for (let i = 1; i <= total; i += 1) {
          prog.show(4 + ((i - 1) / total) * 86, `Gerando slide ${i} de ${total}...`);
          const page = i === 1 ? first : await pdfDoc.getPage(i);
          const vp1 = page.getViewport({ scale: 1 });
          const scale = Math.min(3.2, Math.max(0.6, preset.maxDim / Math.max(vp1.width, vp1.height)));
          const viewport = page.getViewport({ scale });
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(viewport.width));
          canvas.height = Math.max(1, Math.round(viewport.height));
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: ctx, viewport }).promise;
          const dataUrl = canvas.toDataURL('image/jpeg', preset.q);
          const b64 = dataUrl.split(',')[1];
          const imgRatio = vp1.width / vp1.height;
          let w;
          let h;
          if (imgRatio > slideRatio) { w = slideW; h = slideW / imgRatio; } else { h = slideH; w = slideH * imgRatio; }
          const slide = pptx.addSlide();
          slide.background = { color: 'FFFFFF' };
          slide.addImage({
            data: 'image/jpeg;base64,' + b64,
            x: (slideW - w) / 2,
            y: (slideH - h) / 2,
            w,
            h
          });
          if (i % 2 === 0) await P.sleep(0);
        }
        try { pdfDoc.destroy(); } catch (_) { /* ignore */ }
        pdfDoc = null;
        prog.show(94, 'Montando o arquivo .pptx...');
        const rawOut = await pptx.write({ outputType: 'blob' });
        const mime = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
        const blob = rawOut instanceof Blob && rawOut.type === mime
          ? rawOut
          : new Blob([rawOut], { type: mime });
        const base = P.sanitizeName(P.baseName(source.file.name), 'documento');
        const fileName = `${base}.pptx`;
        const url = P.objectUrl(blob);
        P.triggerDownload(url, fileName);
        prog.hide();
        result.actions.append(button('btn btn-primary', 'Baixar novamente', () => P.triggerDownload(url, fileName)));
        const slidesLabel = total === 1 ? '1 slide' : `${total} slides`;
        result.show('Apresentação criada!', `${fileName} · ${slidesLabel} · ${fmtSize(blob.size)}`);
      } catch (err) {
        console.error(err);
        prog.hide();
        toast((err && err.message) || 'Erro ao converter para PowerPoint.', 'error');
      } finally {
        if (pdfDoc) { try { pdfDoc.destroy(); } catch (_) { /* ignore */ } }
        busy = false;
        setBusy(goBtn, false, 'Converter para PowerPoint');
      }
    }
  }

  /* ===== 14. EXCEL PARA PDF ===== */
  function mountExcelToPdf(panel) {
    let source = null;
    let busy = false;

    const dz = P.createDropzone({
      accept: '.xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv',
      title: 'Arraste a planilha aqui',
      hint: 'Excel (.xlsx, .xls) ou CSV — ou clique para selecionar',
      onFiles: loadFile
    });

    const setup = el('div', 'hidden');
    const info = makeInfoRow();
    info.actions.appendChild(button('btn btn-sm btn-ghost', 'Trocar arquivo', resetSetup));

    const orientationSel = selectInput([
      { value: 'auto', label: 'Automático' },
      { value: 'portrait', label: 'Retrato (vertical)' },
      { value: 'landscape', label: 'Paisagem (horizontal)' }
    ], 'auto');
    const headerSel = selectInput([
      { value: 'sim', label: 'Sim (em negrito)' },
      { value: 'nao', label: 'Não' }
    ], 'sim');

    const options = el('div', 'options-grid');
    options.append(
      field('Orientação da página', orientationSel, 'No automático, planilhas com 5 colunas ou mais saem em paisagem.'),
      field('Primeira linha é cabeçalho?', headerSel),
      field('Como funciona', el('div', 'note', 'Todas as planilhas com conteúdo são convertidas em sequência, cada uma com seu título e tabela com bordas.'))
    );
    const actions = el('div', 'actions-row');
    const goBtn = button('btn btn-primary btn-lg', 'Converter para PDF', start);
    actions.appendChild(goBtn);
    setup.append(info.row, options, actions);

    const prog = makeProgress();
    const result = makeResultBox();
    panel.append(dz.node, setup, prog.wrap, result.box);

    async function readWorkbook(file) {
      const m = /\.([a-z0-9]+)$/i.exec(file.name || '');
      const ext = m ? m[1].toLowerCase() : '';
      const XLSX = window.XLSX;
      if (ext === 'csv' || file.type === 'text/csv') {
        const text = await file.text();
        return XLSX.read(text, { type: 'string' });
      }
      const buf = new Uint8Array(await file.arrayBuffer());
      return XLSX.read(buf, { type: 'array' });
    }

    async function loadFile(files) {
      const file = files[0];
      if (!file) return;
      if (!/\.(xlsx|xls|csv)$/i.test(file.name || '')) {
        toast('Selecione uma planilha .xlsx, .xls ou .csv.', 'error');
        return;
      }
      try {
        if (!window.XLSX) throw new Error('Biblioteca de planilhas não carregou.');
        const wb = await readWorkbook(file);
        const sheetNames = wb.SheetNames.filter((n) => {
          const ws = wb.Sheets[n];
          return ws && ws['!ref'];
        });
        if (!sheetNames.length) throw new Error('A planilha está vazia.');
        source = { file, wb, sheetNames };
        info.name.textContent = file.name;
        info.sub.textContent = `${fmtSize(file.size)} · ${sheetNames.length === 1 ? '1 planilha' : sheetNames.length + ' planilhas'}`;
        dz.node.classList.add('hidden');
        setup.classList.remove('hidden');
        result.hide();
        prog.hide();
      } catch (err) {
        toast(err.message || 'Não foi possível ler a planilha.', 'error');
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
      setBusy(goBtn, true, 'Converter para PDF', 'Convertendo...');
      prog.show(5, 'Montando o PDF...');
      result.hide();
      result.actions.innerHTML = '';
      try {
        const { PDFDocument, StandardFonts, rgb } = window.PDFLib;
        const XLSX = window.XLSX;
        const pdf = await PDFDocument.create();
        const fontN = await pdf.embedFont(StandardFonts.Helvetica);
        const fontB = await pdf.embedFont(StandardFonts.HelveticaBold);
        const INK = rgb(0.09, 0.1, 0.16);
        const MUTED = rgb(0.42, 0.45, 0.56);
        const GRID = rgb(0.78, 0.8, 0.86);
        const HEAD_BG = rgb(0.91, 0.92, 0.98);
        const MARGIN = 36;
        const headerBold = headerSel.value !== 'nao';
        let pagesMade = 0;
        let totalRows = 0;
        let sheetsUsed = 0;

        for (let si = 0; si < source.sheetNames.length; si += 1) {
          const sheetName = source.sheetNames[si];
          prog.show(5 + (si / source.sheetNames.length) * 82, `Convertendo planilha "${sheetName}"...`);
          const ws = source.wb.Sheets[sheetName];
          const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '' });
          const rows = aoa
            .map((r) => (Array.isArray(r) ? r.map((c) => String(c == null ? '' : c)) : ['']))
            .filter((r) => r.some((c) => c.trim() !== ''));
          if (!rows.length) continue;
          sheetsUsed += 1;
          let cols = 0;
          rows.forEach((r) => { cols = Math.max(cols, r.length); });
          while (cols > 1 && rows.every((r) => !String(r[cols - 1] || '').trim())) cols -= 1;
          if (cols < 1) cols = 1;
          const table = rows.map((r) => {
            const out = r.slice(0, cols);
            while (out.length < cols) out.push('');
            return out;
          });

          const landscape = orientationSel.value === 'landscape'
            || (orientationSel.value === 'auto' && cols >= 5);
          const PAGE_W = landscape ? 841.89 : 595.28;
          const PAGE_H = landscape ? 595.28 : 841.89;
          const MAX_W = PAGE_W - MARGIN * 2;
          const size = cols > 12 ? 6 : cols > 8 ? 6.8 : cols > 5 ? 7.5 : 8.5;

          const weights = [];
          for (let c = 0; c < cols; c += 1) {
            let maxLen = 4;
            table.forEach((r) => { maxLen = Math.max(maxLen, String(r[c] || '').length); });
            weights.push(Math.min(36, maxLen));
          }
          const sum = weights.reduce((a, b) => a + b, 0) || 1;
          let colW = weights.map((w) => Math.max(16, (MAX_W * w) / sum));
          const totalW = colW.reduce((a, b) => a + b, 0);
          if (totalW > MAX_W) colW = colW.map((w) => (w * MAX_W) / totalW);

          let page = pdf.addPage([PAGE_W, PAGE_H]);
          pagesMade += 1;
          let y = PAGE_H - MARGIN;
          page.drawText(sheetName, { x: MARGIN, y: y - 11, size: 11, font: fontB, color: MUTED });
          y -= 22;

          const ensure = (h) => {
            if (y - h < MARGIN) {
              page = pdf.addPage([PAGE_W, PAGE_H]);
              pagesMade += 1;
              y = PAGE_H - MARGIN;
            }
          };

          const drawRow = (row, isHeader) => {
            const font = isHeader && headerBold ? fontB : fontN;
            const wrapped = row.map((cell, c) => {
              const lines = wrapText(cell, font, size, Math.max(8, colW[c] - 6));
              if (lines.length > 24) {
                const cut = lines.slice(0, 24);
                cut[23] = cut[23].slice(0, Math.max(1, cut[23].length - 1)) + '…';
                return cut;
              }
              return lines;
            });
            const maxLines = wrapped.reduce((m, l) => Math.max(m, l.length), 1);
            const rowH = maxLines * size * 1.35 + 6;
            ensure(rowH);
            const top = y;
            if (isHeader && headerBold) {
              page.drawRectangle({ x: MARGIN, y: top - rowH, width: MAX_W, height: rowH, color: HEAD_BG });
            }
            let x = MARGIN;
            for (let c = 0; c < cols; c += 1) {
              let ty = top - 3 - size;
              for (const ln of wrapped[c]) {
                if (ln) page.drawText(ln, { x: x + 3, y: ty, size, font, color: INK });
                ty -= size * 1.35;
              }
              x += colW[c];
            }
            page.drawLine({ start: { x: MARGIN, y: top }, end: { x: MARGIN + MAX_W, y: top }, thickness: 0.5, color: GRID });
            page.drawLine({ start: { x: MARGIN, y: top - rowH }, end: { x: MARGIN + MAX_W, y: top - rowH }, thickness: 0.5, color: GRID });
            x = MARGIN;
            page.drawLine({ start: { x, y: top }, end: { x, y: top - rowH }, thickness: 0.5, color: GRID });
            for (let c = 0; c < cols; c += 1) {
              x += colW[c];
              page.drawLine({ start: { x, y: top }, end: { x, y: top - rowH }, thickness: 0.5, color: GRID });
            }
            y = top - rowH;
          };

          table.forEach((row, ri) => {
            drawRow(row, ri === 0);
            totalRows += 1;
          });
          await P.sleep(0);
        }

        if (!pagesMade) throw new Error('As planilhas estão vazias.');
        prog.show(92, 'Finalizando...');
        const bytes = await pdf.save();
        const blob = new Blob([bytes], { type: 'application/pdf' });
        const base = P.sanitizeName(P.baseName(source.file.name), 'planilha');
        const fileName = `${base}.pdf`;
        const url = P.objectUrl(blob);
        P.triggerDownload(url, fileName);
        prog.hide();
        result.actions.append(button('btn btn-primary', 'Baixar novamente', () => P.triggerDownload(url, fileName)));
        const sheetsLabel = sheetsUsed === 1 ? '1 planilha' : `${sheetsUsed} planilhas`;
        result.show('PDF criado!', `${fileName} · ${sheetsLabel} · ${totalRows} linhas · ${fmtSize(blob.size)}`);
      } catch (err) {
        console.error(err);
        prog.hide();
        toast((err && err.message) || 'Erro ao converter a planilha.', 'error');
      } finally {
        busy = false;
        setBusy(goBtn, false, 'Converter para PDF');
      }
    }
  }

  /* ===== 15. WORD PARA PDF ===== */
  const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const wKids = (node, name) => Array.from((node && node.children) || []).filter((c) => c.localName === name);
  const wKid = (node, name) => wKids(node, name)[0] || null;
  const wAttr = (node, name) => (node ? (node.getAttributeNS(W_NS, name) || node.getAttribute('w:' + name) || '') : '');
  const wOn = (node) => {
    if (!node) return null;
    const v = wAttr(node, 'val');
    return !(v === '0' || v === 'false' || v === 'off');
  };
  const WINANSI_REPLACE = /[^\u0009\u000A\u000D\u0020-\u007E\u00A0-\u00FF\u2013\u2014\u2018-\u201E\u2022\u2026\u20AC\u2122]/g;

  function parseWordStyles(xmlText) {
    const map = {};
    if (!xmlText) return map;
    try {
      const xml = new DOMParser().parseFromString(xmlText, 'application/xml');
      wKids(xml.documentElement, 'style').forEach((st) => {
        const id = wAttr(st, 'styleId');
        if (!id) return;
        const name = wAttr(wKid(st, 'name'), 'val').toLowerCase();
        const rPr = wKid(st, 'rPr');
        let size = null;
        let bold = null;
        let italic = null;
        if (rPr) {
          const sz = wAttr(wKid(rPr, 'sz'), 'val');
          if (sz) {
            const n = parseInt(sz, 10);
            if (n > 0) size = n / 2;
          }
          bold = wOn(wKid(rPr, 'b'));
          italic = wOn(wKid(rPr, 'i'));
        }
        map[id] = { name, size, bold, italic };
      });
    } catch (_) { /* estilos são opcionais */ }
    return map;
  }

  function parseWordParagraph(pEl, styles) {
    const pPr = wKid(pEl, 'pPr');
    const styleId = pPr ? wAttr(wKid(pPr, 'pStyle'), 'val') : '';
    const align = pPr ? wAttr(wKid(pPr, 'jc'), 'val') : '';
    const st = styles[styleId] || null;
    let baseSize = 11;
    let baseBold = false;
    let baseItalic = false;
    let heading = 0;
    const label = ((st ? (st.name || '') + ' ' : '') + styleId).toLowerCase();
    const hm = /(?:heading|t[ií]tulo)\s*([1-6])/.exec(label);
    if (hm) {
      heading = parseInt(hm[1], 10);
      baseSize = [0, 20, 16, 14, 12.5, 11.5, 11][heading] || 11;
      baseBold = true;
    } else if (styleId && /title|t[ií]tulo/.test(label)) {
      heading = 1;
      baseSize = 24;
      baseBold = true;
    }
    if (st) {
      if (st.size) baseSize = st.size;
      if (st.bold !== null) baseBold = st.bold;
      if (st.italic !== null) baseItalic = st.italic;
    }
    if (heading) baseBold = true;

    const runs = [];
    let pageBreak = false;
    const parseRun = (r) => {
      const rPr = wKid(r, 'rPr');
      let bold = baseBold;
      let italic = baseItalic;
      let size = baseSize;
      let color = null;
      if (rPr) {
        const b = wOn(wKid(rPr, 'b'));
        if (b !== null) bold = b;
        const i = wOn(wKid(rPr, 'i'));
        if (i !== null) italic = i;
        const sz = wAttr(wKid(rPr, 'sz'), 'val');
        if (sz) {
          const n = parseInt(sz, 10);
          if (n > 0) size = n / 2;
        }
        const c = wAttr(wKid(rPr, 'color'), 'val');
        if (/^[0-9a-fA-F]{6}$/.test(c)) color = c;
      }
      Array.from(r.children || []).forEach((ch) => {
        if (ch.localName === 't') {
          const t = ch.textContent || '';
          if (t) runs.push({ text: t, bold, italic, size, color });
        } else if (ch.localName === 'tab') {
          runs.push({ text: '    ', bold, italic, size, color });
        } else if (ch.localName === 'br') {
          if (wAttr(ch, 'type') === 'page') pageBreak = true;
          else runs.push({ text: '\n', bold, italic, size, color });
        } else if (ch.localName === 'cr') {
          runs.push({ text: '\n', bold, italic, size, color });
        }
      });
    };
    const walk = (node) => {
      Array.from(node.children || []).forEach((ch) => {
        if (ch.localName === 'r') parseRun(ch);
        else if (['hyperlink', 'ins', 'smartTag', 'fldSimple', 'sdt', 'sdtContent'].includes(ch.localName)) walk(ch);
      });
    };
    walk(pEl);
    return { runs, align, heading, baseSize, pageBreak };
  }

  function parseWordTable(tblEl) {
    const rows = [];
    wKids(tblEl, 'tr').forEach((tr) => {
      const cells = [];
      wKids(tr, 'tc').forEach((tc) => {
        const parts = [];
        wKids(tc, 'p').forEach((p) => {
          let t = '';
          const grab = (node) => {
            Array.from(node.children || []).forEach((ch) => {
              if (ch.localName === 'r') {
                Array.from(ch.children || []).forEach((rc) => {
                  if (rc.localName === 't') t += rc.textContent || '';
                  else if (rc.localName === 'tab') t += ' ';
                });
              } else if (['hyperlink', 'sdt', 'sdtContent', 'ins'].includes(ch.localName)) grab(ch);
            });
          };
          grab(p);
          parts.push(t.trim());
        });
        cells.push(parts.join('\n').trim());
      });
      rows.push(cells);
    });
    return rows;
  }

  function mountWordToPdf(panel) {
    let source = null;
    let busy = false;

    const dz = P.createDropzone({
      accept: '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      title: 'Arraste o Word (.docx) aqui',
      hint: 'ou clique para selecionar um arquivo do Word',
      onFiles: loadFile
    });

    const setup = el('div', 'hidden');
    const info = makeInfoRow();
    info.actions.appendChild(button('btn btn-sm btn-ghost', 'Trocar arquivo', resetSetup));

    const options = el('div', 'options-grid');
    options.append(field('Formatos suportados', el('div', 'note', 'Arquivos .docx do Word. Títulos, parágrafos, negrito, itálico, alinhamento, quebras de página e tabelas simples são preservados. Imagens e arquivos antigos .doc não são suportados.')));
    const actions = el('div', 'actions-row');
    const goBtn = button('btn btn-primary btn-lg', 'Converter para PDF', start);
    actions.appendChild(goBtn);
    setup.append(info.row, options, actions);

    const prog = makeProgress();
    const result = makeResultBox();
    panel.append(dz.node, setup, prog.wrap, result.box);

    async function loadFile(files) {
      const file = files[0];
      if (!file) return;
      if (!/\.docx$/i.test(file.name || '')) {
        toast('Selecione um arquivo .docx do Word (o formato .doc antigo não é suportado).', 'error');
        return;
      }
      try {
        const zip = await window.JSZip.loadAsync(file);
        if (!zip.file('word/document.xml')) throw new Error('Este arquivo não parece ser um .docx válido.');
        source = { file };
        info.name.textContent = file.name;
        info.sub.textContent = `${fmtSize(file.size)} · documento do Word`;
        dz.node.classList.add('hidden');
        setup.classList.remove('hidden');
        result.hide();
        prog.hide();
      } catch (err) {
        toast(err.message || 'Não foi possível abrir o arquivo.', 'error');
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
      setBusy(goBtn, true, 'Converter para PDF', 'Convertendo...');
      prog.show(6, 'Lendo o documento...');
      result.hide();
      result.actions.innerHTML = '';
      try {
        const zip = await window.JSZip.loadAsync(source.file);
        const docEntry = zip.file('word/document.xml');
        if (!docEntry) throw new Error('Este arquivo não parece ser um .docx válido.');
        const docXmlText = await docEntry.async('string');
        const stylesEntry = zip.file('word/styles.xml');
        const styles = parseWordStyles(stylesEntry ? await stylesEntry.async('string') : '');
        const xml = new DOMParser().parseFromString(docXmlText, 'application/xml');
        if (xml.querySelector('parsererror')) throw new Error('Não foi possível interpretar o documento.');
        const bodyEl = wKid(xml.documentElement, 'body');
        if (!bodyEl) throw new Error('Não foi possível ler o conteúdo do documento.');

        const { PDFDocument, StandardFonts, rgb } = window.PDFLib;
        const pdf = await PDFDocument.create();
        const fonts = {
          normal: await pdf.embedFont(StandardFonts.Helvetica),
          bold: await pdf.embedFont(StandardFonts.HelveticaBold),
          italic: await pdf.embedFont(StandardFonts.HelveticaOblique),
          boldItalic: await pdf.embedFont(StandardFonts.HelveticaBoldOblique)
        };
        const pickFont = (run) => (run.bold ? (run.italic ? fonts.boldItalic : fonts.bold) : (run.italic ? fonts.italic : fonts.normal));
        const parseColor = (hex) => (hex
          ? rgb(parseInt(hex.slice(0, 2), 16) / 255, parseInt(hex.slice(2, 4), 16) / 255, parseInt(hex.slice(4, 6), 16) / 255)
          : INK);
        const PAGE_W = 595.28;
        const PAGE_H = 841.89;
        const MARGIN = 56;
        const MAX_W = PAGE_W - MARGIN * 2;
        const INK = rgb(0.09, 0.1, 0.16);
        const GRID = rgb(0.78, 0.8, 0.86);
        const HEAD_BG = rgb(0.93, 0.94, 0.98);
        const cleanText = (s) => String(s || '').replace(WINANSI_REPLACE, '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ' ');

        let page = pdf.addPage([PAGE_W, PAGE_H]);
        let y = PAGE_H - MARGIN;
        const newPage = () => {
          page = pdf.addPage([PAGE_W, PAGE_H]);
          y = PAGE_H - MARGIN;
        };
        const ensure = (h) => {
          if (y - h < MARGIN) newPage();
        };

        function layoutRuns(runs, baseSize) {
          const lines = [];
          let line = [];
          let lineW = 0;
          let lineMax = baseSize;
          const flush = () => {
            lines.push({ pieces: line, width: lineW, size: lineMax });
            line = [];
            lineW = 0;
            lineMax = baseSize;
          };
          let pendingSpace = null;
          for (const run of runs) {
            const size = run.size || baseSize;
            const font = pickFont(run);
            const raw = cleanText(run.text);
            const parts = raw.split(/(\n|[ \t]+|[^ \t\n]+)/).filter((t) => t !== '');
            for (const tok of parts) {
              if (tok === '\n') { flush(); pendingSpace = null; continue; }
              if (/^[ \t]+$/.test(tok)) {
                if (line.length) pendingSpace = { run, font, size };
                continue;
              }
              const spaceW = pendingSpace ? pendingSpace.font.widthOfTextAtSize(' ', pendingSpace.size) : 0;
              const wordW = font.widthOfTextAtSize(tok, size);
              if (line.length && lineW + spaceW + wordW > MAX_W) {
                flush();
                pendingSpace = null;
              }
              if (line.length && pendingSpace) {
                line.push({ text: ' ', run: pendingSpace.run, font: pendingSpace.font, size: pendingSpace.size, x: lineW });
                lineW += spaceW;
              }
              pendingSpace = null;
              if (!line.length && wordW > MAX_W) {
                let piece = '';
                for (const ch of tok) {
                  if (piece && font.widthOfTextAtSize(piece + ch, size) > MAX_W) {
                    const pw = font.widthOfTextAtSize(piece, size);
                    line.push({ text: piece, run, font, size, x: lineW });
                    lineW += pw;
                    lineMax = Math.max(lineMax, size);
                    flush();
                    piece = ch;
                  } else {
                    piece += ch;
                  }
                }
                if (piece) {
                  const pw = font.widthOfTextAtSize(piece, size);
                  line.push({ text: piece, run, font, size, x: lineW });
                  lineW += pw;
                  lineMax = Math.max(lineMax, size);
                }
              } else {
                line.push({ text: tok, run, font, size, x: lineW });
                lineW += wordW;
                lineMax = Math.max(lineMax, size);
              }
            }
          }
          if (line.length || !lines.length) flush();
          return lines;
        }

        function drawParagraph(par) {
          const lines = layoutRuns(par.runs, par.baseSize);
          const before = par.heading ? 10 : 0;
          const after = par.heading ? 8 : 5;
          if (before) {
            ensure(before + par.baseSize * 1.5);
            y -= before;
          }
          for (const ln of lines) {
            if (!ln.pieces.length) {
              y -= Math.max(6, (par.baseSize || 11) * 1.05);
              continue;
            }
            const ls = ln.size || par.baseSize;
            const h = ls * 1.45;
            ensure(h);
            const offset = par.align === 'center'
              ? Math.max(0, (MAX_W - ln.width) / 2)
              : (par.align === 'right' || par.align === 'end') ? Math.max(0, MAX_W - ln.width) : 0;
            const baseline = y - ls;
            for (const piece of ln.pieces) {
              if (!piece.text) continue;
              page.drawText(piece.text, {
                x: MARGIN + offset + piece.x,
                y: baseline,
                size: piece.size,
                font: piece.font,
                color: parseColor(piece.run.color)
              });
            }
            y -= h;
          }
          y -= after;
        }

        function drawTable(rawRows) {
          if (!rawRows.length) return;
          let cols = 0;
          rawRows.forEach((r) => { cols = Math.max(cols, r.length); });
          if (!cols) return;
          const rows = rawRows.map((r) => {
            const out = r.slice();
            while (out.length < cols) out.push('');
            return out;
          });
          const size = cols > 8 ? 6.5 : cols > 5 ? 7.2 : 8;
          const cellPad = 4;
          const weights = [];
          for (let c = 0; c < cols; c += 1) {
            let maxLen = 3;
            rows.forEach((r) => { maxLen = Math.max(maxLen, String(r[c] || '').length); });
            weights.push(Math.min(40, maxLen));
          }
          const sum = weights.reduce((a, b) => a + b, 0) || 1;
          let colW = weights.map((w) => Math.max(24, (MAX_W * w) / sum));
          const totalW = colW.reduce((a, b) => a + b, 0);
          if (totalW > MAX_W) colW = colW.map((w) => (w * MAX_W) / totalW);
          rows.forEach((row, ri) => {
            const isHeader = ri === 0;
            const font = isHeader ? fonts.bold : fonts.normal;
            const wrapped = row.map((cell, c) => {
              const lines = wrapText(cleanText(cell), font, size, Math.max(8, colW[c] - cellPad * 2));
              if (lines.length > 20) {
                const cut = lines.slice(0, 20);
                cut[19] = cut[19].slice(0, Math.max(1, cut[19].length - 1)) + '…';
                return cut;
              }
              return lines;
            });
            const maxLines = wrapped.reduce((m, l) => Math.max(m, l.length), 1);
            const rowH = maxLines * size * 1.35 + cellPad * 2;
            ensure(rowH);
            const top = y;
            if (isHeader) {
              page.drawRectangle({ x: MARGIN, y: top - rowH, width: MAX_W, height: rowH, color: HEAD_BG });
            }
            let x = MARGIN;
            for (let c = 0; c < cols; c += 1) {
              let ty = top - cellPad - size;
              for (const ln of wrapped[c]) {
                if (ln) page.drawText(ln, { x: x + cellPad, y: ty, size, font, color: INK });
                ty -= size * 1.35;
              }
              x += colW[c];
            }
            page.drawLine({ start: { x: MARGIN, y: top }, end: { x: MARGIN + MAX_W, y: top }, thickness: 0.5, color: GRID });
            page.drawLine({ start: { x: MARGIN, y: top - rowH }, end: { x: MARGIN + MAX_W, y: top - rowH }, thickness: 0.5, color: GRID });
            x = MARGIN;
            page.drawLine({ start: { x, y: top }, end: { x, y: top - rowH }, thickness: 0.5, color: GRID });
            for (let c = 0; c < cols; c += 1) {
              x += colW[c];
              page.drawLine({ start: { x, y: top }, end: { x, y: top - rowH }, thickness: 0.5, color: GRID });
            }
            y = top - rowH;
          });
          y -= 10;
        }

        const blocks = [];
        const collectBlocks = (node) => {
          Array.from(node.children || []).forEach((ch) => {
            if (ch.localName === 'p' || ch.localName === 'tbl') blocks.push(ch);
            else if (ch.localName === 'sdt') collectBlocks(wKid(ch, 'sdtContent') || ch);
          });
        };
        collectBlocks(bodyEl);

        for (let i = 0; i < blocks.length; i += 1) {
          const child = blocks[i];
          if (child.localName === 'p') {
            const par = parseWordParagraph(child, styles);
            drawParagraph(par);
            if (par.pageBreak) newPage();
          } else if (child.localName === 'tbl') {
            drawTable(parseWordTable(child));
          }
          if (i % 40 === 0) {
            prog.show(10 + Math.round((i / Math.max(1, blocks.length)) * 75), 'Montando o PDF...');
            await P.sleep(0);
          }
        }

        prog.show(92, 'Finalizando...');
        const bytes = await pdf.save();
        const blob = new Blob([bytes], { type: 'application/pdf' });
        const base = P.sanitizeName(P.baseName(source.file.name), 'documento');
        const fileName = `${base}.pdf`;
        const url = P.objectUrl(blob);
        P.triggerDownload(url, fileName);
        prog.hide();
        result.actions.append(button('btn btn-primary', 'Baixar novamente', () => P.triggerDownload(url, fileName)));
        result.show('PDF criado!', `${fileName} · ${fmtPages(pdf.getPageCount())} · ${fmtSize(blob.size)}`);
      } catch (err) {
        console.error(err);
        prog.hide();
        toast((err && err.message) || 'Erro ao converter o documento do Word.', 'error');
      } finally {
        busy = false;
        setBusy(goBtn, false, 'Converter para PDF');
      }
    }
  }

  /* ===== 16. POWERPOINT PARA PDF ===== */
  const R_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const xKids = (node, name) => Array.from((node && node.children) || []).filter((c) => c.localName === name);
  const xKid = (node, name) => xKids(node, name)[0] || null;
  const xFind = (node, name) => {
    if (!node || !node.children) return null;
    for (const ch of Array.from(node.children)) {
      if (ch.localName === name) return ch;
      const found = xFind(ch, name);
      if (found) return found;
    }
    return null;
  };
  const rAttr = (node, name) => (node ? (node.getAttributeNS(R_NS, name) || node.getAttribute('r:' + name) || '') : '');
  const PPT_EXT_MIME = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    gif: 'image/gif',
    bmp: 'image/bmp',
    webp: 'image/webp',
    svg: 'image/svg+xml'
  };
  const PPT_SCHEME_COLORS = {
    bg1: '#FFFFFF', lt1: '#FFFFFF', tx1: '#000000', dk1: '#000000',
    bg2: '#EEF2F8', lt2: '#EEF2F8', tx2: '#1F2937', dk2: '#1F2937',
    accent1: '#4472C4', accent2: '#ED7D31', accent3: '#A5A5A5', accent4: '#FFC000',
    accent5: '#5B9BD5', accent6: '#70AD47', hlink: '#0563C1', folHlink: '#954F72'
  };

  function pptColor(parent) {
    if (!parent) return null;
    const srgb = xKid(parent, 'srgbClr');
    if (srgb) {
      const v = srgb.getAttribute('val') || '';
      if (/^[0-9a-fA-F]{6}$/.test(v)) return '#' + v;
    }
    const scheme = xKid(parent, 'schemeClr');
    if (scheme) {
      const v = scheme.getAttribute('val') || '';
      if (PPT_SCHEME_COLORS[v]) return PPT_SCHEME_COLORS[v];
    }
    return null;
  }
  function pptSolidFill(parent) {
    const sf = xKid(parent, 'solidFill');
    return sf ? pptColor(sf) : null;
  }
  function pptFirstGradColor(parent) {
    const grad = xKid(parent, 'gradFill');
    if (!grad) return null;
    const gsLst = xKid(grad, 'gsLst');
    if (!gsLst) return null;
    for (const gs of Array.from(gsLst.children || [])) {
      const c = pptColor(gs);
      if (c) return c;
    }
    return null;
  }
  function pptXfrm(spPr) {
    if (!spPr) return null;
    const xfrm = xKid(spPr, 'xfrm');
    if (!xfrm) return null;
    const off = xKid(xfrm, 'off');
    const ext = xKid(xfrm, 'ext');
    if (!off || !ext) return null;
    return {
      x: parseFloat(off.getAttribute('x')) || 0,
      y: parseFloat(off.getAttribute('y')) || 0,
      w: parseFloat(ext.getAttribute('cx')) || 0,
      h: parseFloat(ext.getAttribute('cy')) || 0,
      rot: (parseFloat(xfrm.getAttribute('rot')) || 0) / 60000
    };
  }
  function combinePptTf(p, c) {
    return {
      ox: p.ox + (c.ox - p.cx) * p.sx,
      oy: p.oy + (c.oy - p.cy) * p.sy,
      sx: p.sx * c.sx,
      sy: p.sy * c.sy,
      cx: c.cx,
      cy: c.cy
    };
  }
  function resolveZipPath(baseDir, target) {
    if (!target) return '';
    if (target.startsWith('/')) return target.slice(1);
    const parts = baseDir.split('/').filter(Boolean);
    target.split('/').forEach((p) => {
      if (p === '.' || p === '') return;
      if (p === '..') parts.pop();
      else parts.push(p);
    });
    return parts.join('/');
  }
  function parsePptRels(xmlText, baseDir) {
    const map = {};
    if (!xmlText) return map;
    const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
    Array.from((doc.documentElement && doc.documentElement.children) || []).forEach((rel) => {
      if (rel.localName !== 'Relationship') return;
      const id = rel.getAttribute('Id');
      const target = rel.getAttribute('Target');
      const mode = rel.getAttribute('TargetMode');
      if (id && target && mode !== 'External') map[id] = resolveZipPath(baseDir, target);
    });
    return map;
  }

  function layoutPptParagraphs(ctx, paragraphs, maxW, S) {
    const out = [];
    for (const par of paragraphs) {
      let segs = [];
      let lineW = 0;
      let lineSize = 0;
      const flush = () => {
        out.push({ segs, width: lineW, size: lineSize || 14 * S, algn: par.algn });
        segs = [];
        lineW = 0;
        lineSize = 0;
      };
      let pendingSpace = null;
      for (const run of par.runs) {
        if (run.breakLine) { flush(); pendingSpace = null; continue; }
        const px = Math.max(4, run.sz * S);
        const font = `${run.italic ? 'italic ' : ''}${run.bold ? '700 ' : '400 '}${px}px Calibri, "Segoe UI", Arial, sans-serif`;
        ctx.font = font;
        const parts = String(run.text || '').split(/(\n|[ \t]+|[^ \t\n]+)/).filter(Boolean);
        for (const tok of parts) {
          if (tok === '\n') { flush(); pendingSpace = null; continue; }
          if (/^[ \t]+$/.test(tok)) {
            if (segs.length) pendingSpace = { font, color: run.color, w: ctx.measureText(' ').width, px };
            continue;
          }
          const spaceW = pendingSpace ? pendingSpace.w : 0;
          const wordW = ctx.measureText(tok).width;
          if (segs.length && lineW + spaceW + wordW > maxW) {
            flush();
            pendingSpace = null;
          }
          if (segs.length && pendingSpace) {
            segs.push({ text: ' ', font: pendingSpace.font, color: pendingSpace.color, w: pendingSpace.w });
            lineW += pendingSpace.w;
            lineSize = Math.max(lineSize, pendingSpace.px);
          }
          pendingSpace = null;
          segs.push({ text: tok, font, color: run.color, w: wordW });
          lineW += wordW;
          lineSize = Math.max(lineSize, px);
        }
      }
      flush();
    }
    return out;
  }

  function drawPptTextBody(ctx, txBody, box, S) {
    if (!txBody) return;
    const bodyPr = xKid(txBody, 'bodyPr');
    const anchor = bodyPr ? (bodyPr.getAttribute('anchor') || 't') : 't';
    const lIns = (parseFloat((bodyPr && bodyPr.getAttribute('lIns')) || '91440') / 12700) * S;
    const rIns = (parseFloat((bodyPr && bodyPr.getAttribute('rIns')) || '91440') / 12700) * S;
    const tIns = (parseFloat((bodyPr && bodyPr.getAttribute('tIns')) || '45720') / 12700) * S;
    const bIns = (parseFloat((bodyPr && bodyPr.getAttribute('bIns')) || '45720') / 12700) * S;
    const maxW = Math.max(4, box.w - lIns - rIns);
    const paragraphs = [];
    xKids(txBody, 'p').forEach((p) => {
      const pPr = xKid(p, 'pPr');
      const algn = pPr ? (pPr.getAttribute('algn') || 'l') : 'l';
      const runs = [];
      Array.from(p.children || []).forEach((ch) => {
        if (ch.localName === 'r' || ch.localName === 'fld') {
          const rPr = xKid(ch, 'rPr');
          const t = xKid(ch, 't');
          const text = t ? (t.textContent || '') : '';
          let sz = 18;
          let bold = false;
          let italic = false;
          let color = '#111827';
          if (rPr) {
            const szv = parseFloat(rPr.getAttribute('sz'));
            if (szv) sz = szv / 100;
            bold = rPr.getAttribute('b') === '1' || rPr.getAttribute('b') === 'true';
            italic = rPr.getAttribute('i') === '1' || rPr.getAttribute('i') === 'true';
            const c = pptSolidFill(rPr);
            if (c) color = c;
          }
          if (text) runs.push({ text, sz, bold, italic, color });
        } else if (ch.localName === 'br') {
          runs.push({ breakLine: true });
        }
      });
      paragraphs.push({ algn, runs });
    });
    if (!paragraphs.length) return;
    const lines = layoutPptParagraphs(ctx, paragraphs, maxW, S);
    const lineHeight = (ln) => ln.size * 1.24;
    const totalH = lines.reduce((s, ln) => s + lineHeight(ln), 0);
    let y = box.y + tIns;
    if (anchor === 'ctr') y = box.y + (box.h - totalH) / 2;
    else if (anchor === 'b') y = box.y + box.h - bIns - totalH;
    ctx.textBaseline = 'top';
    for (const ln of lines) {
      let x = box.x + lIns;
      if (ln.algn === 'ctr') x = box.x + (box.w - ln.width) / 2;
      else if (ln.algn === 'r') x = box.x + box.w - rIns - ln.width;
      for (const seg of ln.segs) {
        ctx.font = seg.font;
        ctx.fillStyle = seg.color;
        ctx.fillText(seg.text, x, y);
        x += seg.w;
      }
      y += lineHeight(ln);
    }
  }

  function mountPptToPdf(panel) {
    let source = null;
    let busy = false;

    const dz = P.createDropzone({
      accept: '.pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation',
      title: 'Arraste o PowerPoint (.pptx) aqui',
      hint: 'ou clique para selecionar uma apresentação',
      onFiles: loadFile
    });

    const setup = el('div', 'hidden');
    const info = makeInfoRow();
    info.actions.appendChild(button('btn btn-sm btn-ghost', 'Trocar arquivo', resetSetup));

    const options = el('div', 'options-grid');
    options.append(field('Formatos suportados', el('div', 'note', 'Arquivos .pptx. Textos, formas, cores e imagens são reproduzidos em cada página do PDF. Tabelas, gráficos e SmartArt podem não aparecer; formatos antigos .ppt não são suportados.')));
    const actions = el('div', 'actions-row');
    const goBtn = button('btn btn-primary btn-lg', 'Converter para PDF', start);
    actions.appendChild(goBtn);
    setup.append(info.row, options, actions);

    const prog = makeProgress();
    const result = makeResultBox();
    panel.append(dz.node, setup, prog.wrap, result.box);

    async function loadFile(files) {
      const file = files[0];
      if (!file) return;
      if (!/\.pptx$/i.test(file.name || '')) {
        toast('Selecione um arquivo .pptx (o formato .ppt antigo não é suportado).', 'error');
        return;
      }
      try {
        const zip = await window.JSZip.loadAsync(file);
        if (!zip.file('ppt/presentation.xml')) throw new Error('Este arquivo não parece ser um .pptx válido.');
        source = { file };
        info.name.textContent = file.name;
        info.sub.textContent = `${fmtSize(file.size)} · apresentação do PowerPoint`;
        dz.node.classList.add('hidden');
        setup.classList.remove('hidden');
        result.hide();
        prog.hide();
      } catch (err) {
        toast(err.message || 'Não foi possível abrir a apresentação.', 'error');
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
      setBusy(goBtn, true, 'Converter para PDF', 'Convertendo...');
      prog.show(5, 'Lendo a apresentação...');
      result.hide();
      result.actions.innerHTML = '';
      try {
        const zip = await window.JSZip.loadAsync(source.file);
        const presEntry = zip.file('ppt/presentation.xml');
        if (!presEntry) throw new Error('Este arquivo não parece ser um .pptx válido.');
        const presDoc = new DOMParser().parseFromString(await presEntry.async('string'), 'application/xml');
        const sldSz = xFind(presDoc.documentElement, 'sldSz');
        if (!sldSz) throw new Error('Não foi possível ler as dimensões da apresentação.');
        const wPt = (parseFloat(sldSz.getAttribute('cx')) || 12192000) / 12700;
        const hPt = (parseFloat(sldSz.getAttribute('cy')) || 6858000) / 12700;
        const presRelsEntry = zip.file('ppt/_rels/presentation.xml.rels');
        const presRels = parsePptRels(presRelsEntry ? await presRelsEntry.async('string') : '', 'ppt/');
        const sldIdLst = xFind(presDoc.documentElement, 'sldIdLst');
        const slidePaths = [];
        if (sldIdLst) {
          Array.from(sldIdLst.children || []).forEach((sid) => {
            if (sid.localName !== 'sldId') return;
            const rid = rAttr(sid, 'id');
            const target = presRels[rid];
            if (target && zip.file(target)) slidePaths.push(target);
          });
        }
        if (!slidePaths.length) throw new Error('Não encontramos slides nesta apresentação.');

        const S = Math.max(0.8, Math.min(2.2, 2200 / Math.max(wPt, hPt)));
        const Wpx = Math.max(1, Math.round(wPt * S));
        const Hpx = Math.max(1, Math.round(hPt * S));
        const imgCache = new Map();

        const loadImage = async (path) => {
          if (imgCache.has(path)) return imgCache.get(path);
          let img = null;
          let entry = zip.file(path);
          if (!entry) {
            try { entry = zip.file(decodeURIComponent(path)); } catch (_) { entry = null; }
          }
          if (entry) {
            const m = /\.([a-z0-9]+)$/i.exec(path);
            const mime = PPT_EXT_MIME[m ? m[1].toLowerCase() : ''];
            if (mime) {
              try {
                const b64 = await entry.async('base64');
                img = await new Promise((resolve, reject) => {
                  const im = new Image();
                  im.onload = () => resolve(im);
                  im.onerror = () => reject(new Error('img'));
                  im.src = `data:${mime};base64,${b64}`;
                });
              } catch (_) { img = null; }
            }
          }
          imgCache.set(path, img);
          return img;
        };

        const renderSlide = async (xmlText, relsMap) => {
          const sdoc = new DOMParser().parseFromString(xmlText, 'application/xml');
          const canvas = document.createElement('canvas');
          canvas.width = Wpx;
          canvas.height = Hpx;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, Wpx, Hpx);

          const bg = xFind(sdoc.documentElement, 'bg');
          if (bg) {
            const bgPr = xKid(bg, 'bgPr');
            const bgRef = xKid(bg, 'bgRef');
            const bgColor = (bgPr && (pptSolidFill(bgPr) || pptFirstGradColor(bgPr))) || (bgRef ? pptColor(bgRef) : null);
            if (bgColor) {
              ctx.fillStyle = bgColor;
              ctx.fillRect(0, 0, Wpx, Hpx);
            }
          }

          const mapX = (v, tf) => {
            const emu = tf ? tf.ox + (v - tf.cx) * tf.sx : v;
            return (emu / 12700) * S;
          };
          const mapY = (v, tf) => {
            const emu = tf ? tf.oy + (v - tf.cy) * tf.sy : v;
            return (emu / 12700) * S;
          };
          const boxOf = (xfrm, tf) => ({
            x: mapX(xfrm.x, tf),
            y: mapY(xfrm.y, tf),
            w: (xfrm.w * (tf ? tf.sx : 1) / 12700) * S,
            h: (xfrm.h * (tf ? tf.sy : 1) / 12700) * S
          });

          const drawNode = async (node, tf) => {
            const name = node.localName;
            if (name === 'grpSp') {
              const grpPr = xKid(node, 'grpSpPr');
              const xfrm = grpPr ? xKid(grpPr, 'xfrm') : null;
              let childTf = tf;
              if (xfrm) {
                const off = xKid(xfrm, 'off');
                const ext = xKid(xfrm, 'ext');
                const chOff = xKid(xfrm, 'chOff');
                const chExt = xKid(xfrm, 'chExt');
                if (off && ext && chOff && chExt) {
                  const gtf = {
                    ox: parseFloat(off.getAttribute('x')) || 0,
                    oy: parseFloat(off.getAttribute('y')) || 0,
                    sx: (parseFloat(ext.getAttribute('cx')) || 1) / (parseFloat(chExt.getAttribute('cx')) || 1),
                    sy: (parseFloat(ext.getAttribute('cy')) || 1) / (parseFloat(chExt.getAttribute('cy')) || 1),
                    cx: parseFloat(chOff.getAttribute('x')) || 0,
                    cy: parseFloat(chOff.getAttribute('y')) || 0
                  };
                  childTf = tf ? combinePptTf(tf, gtf) : gtf;
                }
              }
              for (const ch of Array.from(node.children || [])) {
                if (['sp', 'pic', 'grpSp', 'cxnSp'].includes(ch.localName)) await drawNode(ch, childTf);
              }
              return;
            }
            if (name === 'sp') {
              const spPr = xKid(node, 'spPr');
              const xfrm = pptXfrm(spPr);
              if (!xfrm) return;
              const box = boxOf(xfrm, tf);
              if (box.w <= 0 || box.h <= 0) return;
              const prstNode = xKid(spPr, 'prstGeom');
              const prst = prstNode ? (prstNode.getAttribute('prst') || 'rect') : 'rect';
              const noFill = !!xKid(spPr, 'noFill');
              const fillColor = pptSolidFill(spPr) || pptFirstGradColor(spPr);
              const ln = xKid(spPr, 'ln');
              let strokeColor = null;
              let strokeW = Math.max(0.5, S);
              if (ln && !xKid(ln, 'noFill')) {
                strokeColor = pptSolidFill(ln);
                const lw = parseFloat(ln.getAttribute('w'));
                if (lw) strokeW = Math.max(0.5, (lw / 12700) * S);
              }
              const isLine = prst === 'line' || prst === 'straightConnector1';
              if (isLine && !strokeColor) strokeColor = fillColor;
              ctx.save();
              if (xfrm.rot) {
                ctx.translate(box.x + box.w / 2, box.y + box.h / 2);
                ctx.rotate((xfrm.rot * Math.PI) / 180);
                ctx.translate(-(box.x + box.w / 2), -(box.y + box.h / 2));
              }
              ctx.beginPath();
              if (prst === 'ellipse') {
                ctx.ellipse(box.x + box.w / 2, box.y + box.h / 2, box.w / 2, box.h / 2, 0, 0, Math.PI * 2);
              } else if (prst === 'roundRect') {
                const r = Math.min(box.w, box.h) * 0.16667;
                if (typeof ctx.roundRect === 'function') ctx.roundRect(box.x, box.y, box.w, box.h, r);
                else ctx.rect(box.x, box.y, box.w, box.h);
              } else if (isLine) {
                ctx.moveTo(box.x, box.y);
                ctx.lineTo(box.x + box.w, box.y + box.h);
              } else {
                ctx.rect(box.x, box.y, box.w, box.h);
              }
              if (!noFill && fillColor && !isLine) {
                ctx.fillStyle = fillColor;
                ctx.fill();
              }
              if (strokeColor) {
                ctx.strokeStyle = strokeColor;
                ctx.lineWidth = strokeW;
                ctx.stroke();
              }
              ctx.restore();
              const txBody = xKid(node, 'txBody');
              if (txBody) drawPptTextBody(ctx, txBody, box, S);
              return;
            }
            if (name === 'pic') {
              const spPr = xKid(node, 'spPr');
              const xfrm = pptXfrm(spPr);
              if (!xfrm) return;
              const blip = xFind(node, 'blip');
              const embedId = rAttr(blip, 'embed');
              const path = embedId ? relsMap[embedId] : '';
              if (!path) return;
              const img = await loadImage(path);
              if (!img) return;
              const box = boxOf(xfrm, tf);
              if (box.w <= 0 || box.h <= 0) return;
              ctx.save();
              if (xfrm.rot) {
                ctx.translate(box.x + box.w / 2, box.y + box.h / 2);
                ctx.rotate((xfrm.rot * Math.PI) / 180);
                ctx.translate(-(box.x + box.w / 2), -(box.y + box.h / 2));
              }
              try { ctx.drawImage(img, box.x, box.y, box.w, box.h); } catch (_) { /* ignore */ }
              ctx.restore();
            }
          };

          const spTree = xFind(sdoc.documentElement, 'spTree');
          if (spTree) {
            for (const ch of Array.from(spTree.children || [])) {
              if (['sp', 'pic', 'grpSp', 'cxnSp'].includes(ch.localName)) await drawNode(ch, null);
            }
          }
          return canvas;
        };

        const { PDFDocument } = window.PDFLib;
        const out = await PDFDocument.create();
        for (let i = 0; i < slidePaths.length; i += 1) {
          prog.show(5 + (i / slidePaths.length) * 85, `Convertendo slide ${i + 1} de ${slidePaths.length}...`);
          const sp = slidePaths[i];
          const xmlText = await zip.file(sp).async('string');
          const dir = sp.slice(0, sp.lastIndexOf('/') + 1);
          const base = sp.slice(sp.lastIndexOf('/') + 1);
          const relsEntry = zip.file(`${dir}_rels/${base}.rels`);
          const relsMap = parsePptRels(relsEntry ? await relsEntry.async('string') : '', dir);
          const canvas = await renderSlide(xmlText, relsMap);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
          const jpgBytes = b64ToBytes(dataUrl.split(',')[1]);
          const img = await out.embedJpg(jpgBytes);
          const page = out.addPage([wPt, hPt]);
          page.drawImage(img, { x: 0, y: 0, width: wPt, height: hPt });
          if (i % 2 === 0) await P.sleep(0);
        }

        prog.show(93, 'Finalizando...');
        const bytes = await out.save();
        const blob = new Blob([bytes], { type: 'application/pdf' });
        const baseNameOut = P.sanitizeName(P.baseName(source.file.name), 'apresentacao');
        const fileName = `${baseNameOut}.pdf`;
        const url = P.objectUrl(blob);
        P.triggerDownload(url, fileName);
        prog.hide();
        result.actions.append(button('btn btn-primary', 'Baixar novamente', () => P.triggerDownload(url, fileName)));
        const slidesLabel = slidePaths.length === 1 ? '1 slide' : `${slidePaths.length} slides`;
        result.show('PDF criado!', `${fileName} · ${slidesLabel} · ${fmtSize(blob.size)}`);
      } catch (err) {
        console.error(err);
        prog.hide();
        toast((err && err.message) || 'Erro ao converter a apresentação.', 'error');
      } finally {
        busy = false;
        setBusy(goBtn, false, 'Converter para PDF');
      }
    }
  }

  Object.assign(P, { svg, makeProgress, makeResultBox, setBusy, makeInfoRow, updateSummary, canvasToJpegBytes, extractPdfLines, wrapText, b64ToBytes, xmlEscape });

  /* ===== Registro das ferramentas ===== */
  P.TOOLS = [
    {
      id: 'unir',
      name: 'Unir PDF',
      short: 'Junte vários arquivos em um só',
      long: 'Combine vários PDFs em um único documento, na ordem que você quiser.',
      color: '#ef4444',
      icon: ICONS.merge,
      mount: mountMerge
    },
    {
      id: 'dividir',
      name: 'Dividir PDF',
      short: 'Separe páginas em vários PDFs',
      long: 'Divida um PDF por intervalos de páginas ou a cada N páginas.',
      color: '#f97316',
      icon: ICONS.split,
      mount: mountSplit
    },
    {
      id: 'organizar',
      name: 'Organizar páginas',
      short: 'Reordene, gire, remova e extraia',
      long: 'Veja as páginas em miniaturas, arraste para reordenar, gire, remova ou extraia as que precisar.',
      color: '#3b82f6',
      icon: ICONS.organize,
      mount: mountOrganize
    },
    {
      id: 'rotacionar',
      name: 'Rotacionar PDF',
      short: 'Gire páginas do documento',
      long: 'Gire as páginas do seu PDF em 90°, 180° ou 270° com prévia antes de baixar.',
      color: '#8b5cf6',
      icon: ICONS.rotate,
      mount: mountRotate
    },
    {
      id: 'comprimir',
      name: 'Comprimir PDF',
      short: 'Reduza o tamanho do arquivo',
      long: 'Diminua o tamanho do seu PDF escolhendo o equilíbrio entre qualidade e compressão.',
      color: '#f59e0b',
      icon: ICONS.compress,
      mount: mountCompress
    },
    {
      id: 'numerar',
      name: 'Numerar páginas',
      short: 'Adicione números às páginas',
      long: 'Insira números de página no topo ou no rodapé, com o formato e a posição que preferir.',
      color: '#6366f1',
      icon: ICONS.number,
      mount: mountNumber
    },
    {
      id: 'marca-dagua',
      name: 'Marca d\'água',
      short: 'Adicione texto sobre o PDF',
      long: 'Aplique um texto de marca d\'água em todas ou em algumas páginas do PDF.',
      color: '#ec4899',
      icon: ICONS.watermark,
      mount: mountWatermark
    },
    {
      id: 'pdf-para-imagem',
      name: 'PDF para Imagem',
      short: 'Converta páginas em PNG ou JPG',
      long: 'Transforme cada página do PDF em uma imagem PNG ou JPG, na resolução que preferir.',
      color: '#10b981',
      icon: ICONS.pdfImage,
      mount: mountPdfToImages
    },
    {
      id: 'pdf-para-texto',
      name: 'PDF para Texto',
      short: 'Extraia todo o texto em .txt',
      long: 'Extraia o texto de todas as páginas do PDF para um arquivo simples de texto.',
      color: '#64748b',
      icon: ICONS.pdfText,
      mount: mountPdfToText
    },
    {
      id: 'pdf-para-word',
      name: 'PDF para Word',
      short: 'Converta em um .docx editável',
      long: 'Transforme o texto do PDF em um documento do Word (.docx) que você pode editar.',
      color: '#2563eb',
      icon: ICONS.pdfWord,
      mount: mountPdfToWord
    },
    {
      id: 'pdf-para-excel',
      name: 'PDF para Excel',
      short: 'Transforme linhas em planilha .xlsx',
      long: 'Converta as linhas de texto do PDF em uma planilha do Excel (.xlsx), separando colunas por espaçamento.',
      color: '#059669',
      icon: ICONS.pdfExcel,
      mount: mountPdfToExcel
    },
    {
      id: 'pdf-para-powerpoint',
      name: 'PDF para PowerPoint',
      short: 'Cada página vira um slide .pptx',
      long: 'Coloque cada página do PDF em um slide de PowerPoint (.pptx), com o layout preservado como imagem.',
      color: '#e11d48',
      icon: ICONS.pdfPpt,
      mount: mountPdfToPptx
    },
    {
      id: 'imagem-para-pdf',
      name: 'Imagem para PDF',
      short: 'Junte JPG e PNG em um PDF',
      long: 'Monte um PDF a partir de várias imagens JPG, PNG ou WebP, na ordem que quiser.',
      color: '#06b6d4',
      icon: ICONS.imagePdf,
      mount: mountImagesToPdf
    },
    {
      id: 'word-para-pdf',
      name: 'Word para PDF',
      short: 'Converta .docx em PDF',
      long: 'Converta documentos do Word (.docx) em PDF, preservando títulos, parágrafos, formatação e tabelas simples.',
      color: '#4f46e5',
      icon: ICONS.wordPdf,
      mount: mountWordToPdf
    },
    {
      id: 'excel-para-pdf',
      name: 'Excel para PDF',
      short: 'Converta planilhas em PDF',
      long: 'Converta planilhas do Excel (.xlsx, .xls) ou CSV em um PDF com tabelas bem formatadas.',
      color: '#16a34a',
      icon: ICONS.excelPdf,
      mount: mountExcelToPdf
    },
    {
      id: 'powerpoint-para-pdf',
      name: 'PowerPoint para PDF',
      short: 'Converta slides .pptx em PDF',
      long: 'Converta apresentações do PowerPoint (.pptx) em um PDF com um slide por página.',
      color: '#ea580c',
      icon: ICONS.pptPdf,
      mount: mountPptToPdf
    }
  ];
})();
