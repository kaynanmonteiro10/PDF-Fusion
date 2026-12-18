(function () {
  'use strict';

  const P = window.PF;
  const { el } = P;

  /* ===== Tema ===== */
  const THEME_KEY = 'pf-theme';
  const themeBtn = document.getElementById('themeToggle');

  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    if (themeBtn) themeBtn.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
  }

  function initTheme() {
    let saved = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch (_) { /* ignore */ }
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    applyTheme(saved === 'dark' || saved === 'light' ? saved : (prefersDark ? 'dark' : 'light'));
  }

  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      try { localStorage.setItem(THEME_KEY, next); } catch (_) { /* ignore */ }
      themeBtn.classList.remove('is-spinning');
      void themeBtn.offsetWidth;
      themeBtn.classList.add('is-spinning');
    });
  }

  /* ===== Ripple global: toda ação clicável gera animação ===== */
  document.addEventListener('pointerdown', (e) => {
    const target = e.target && e.target.closest
      ? e.target.closest('.btn, .icon-btn, .filter-pill, .tool-card, .mini-btn, .back-link, .search-clear')
      : null;
    if (!target || target.disabled) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = target.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 1.15;
    const ink = document.createElement('span');
    ink.className = 'ripple-ink';
    ink.style.width = `${size}px`;
    ink.style.height = `${size}px`;
    ink.style.left = `${e.clientX - rect.left - size / 2}px`;
    ink.style.top = `${e.clientY - rect.top - size / 2}px`;
    target.appendChild(ink);
    const remove = () => ink.remove();
    ink.addEventListener('animationend', remove, { once: true });
    setTimeout(remove, 700);
  });

  /* ===== Categorias ===== */
  const CATEGORIES = [
    { id: 'organizar', name: 'Organizar PDF', color: '#e5322d', tint: '#fdeae8', tools: ['unir', 'dividir', 'remover-paginas', 'extrair-paginas', 'organizar', 'escanear-para-pdf'] },
    { id: 'otimizar', name: 'Otimizar PDF', color: '#c2740a', tint: '#fdf1dc', tools: ['comprimir', 'reparar-pdf', 'ocr-pdf'] },
    { id: 'converter-do-pdf', name: 'Converter do PDF', color: '#0b6bcb', tint: '#e1effc', tools: ['pdf-para-imagem', 'pdf-para-texto', 'pdf-para-word', 'pdf-para-excel', 'pdf-para-powerpoint', 'pdf-para-pdfa', 'pdf-para-markdown'] },
    { id: 'converter-para-pdf', name: 'Converter para PDF', color: '#1b8a4c', tint: '#e2f4e9', tools: ['imagem-para-pdf', 'word-para-pdf', 'excel-para-pdf', 'powerpoint-para-pdf', 'html-para-pdf'] },
    { id: 'editar', name: 'Editar PDF', color: '#0f8f8a', tint: '#dff3f2', tools: ['rotacionar', 'numerar', 'marca-dagua', 'recortar-pdf', 'editar-pdf', 'formularios-pdf'] },
    { id: 'seguranca', name: 'Segurança e documentos', color: '#4b5563', tint: '#e9eaee', tools: ['proteger-pdf', 'desbloquear-pdf', 'assinar-pdf', 'redigir-pdf', 'comparar-pdf'] }
  ];

  const toolById = () => {
    const map = new Map();
    (P.TOOLS || []).forEach((t) => map.set(t.id, t));
    return map;
  };

  const normalize = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  const svgUI = {
    search: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.2-3.2"/></svg>',
    close: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    back: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 5 6v5c0 4.4 2.9 8 7 10 4.1-2 7-5.6 7-10V6l-7-3z"/><path d="m9 12 2 2 4-4"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z"/></svg>',
    offline: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 8.8a16 16 0 0 1 4.2-2.7M10.7 5.1A16 16 0 0 1 22 8.8M5 12.4a11 11 0 0 1 3.2-2M13.5 9.7a11 11 0 0 1 5.5 2.7M8.5 16a6 6 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1"/><path d="m3 3 18 18"/></svg>'
  };

  /* ===== Home ===== */
  function renderHome() {
    const root = document.getElementById('app');
    const toolMap = toolById();
    const state = { query: '', cat: 'todas' };

    const home = el('div', 'home');
    const wrap = el('div', 'wrap');

    const hero = el('section', 'home-hero');
    const title = el('h1', 'home-title', 'Todas as ferramentas de PDF em um só lugar');
    const total = (P.TOOLS || []).length;
    const sub = el('p', 'home-sub', `${total} ferramentas para juntar, dividir, converter, comprimir e editar arquivos. Grátis, sem cadastro e sem limite de uso.`);

    const searchBox = el('div', 'search-box');
    searchBox.innerHTML = `<span class="search-icon">${svgUI.search}</span>`;
    searchBox.firstChild.style.cssText = 'position:absolute;left:13px;display:grid;place-items:center;color:var(--muted);pointer-events:none;';
    const searchInput = document.createElement('input');
    searchInput.type = 'search';
    searchInput.className = 'search-input';
    searchInput.placeholder = 'Buscar ferramenta (ex.: comprimir)';
    searchInput.setAttribute('aria-label', 'Buscar ferramenta');
    searchInput.autocomplete = 'off';
    const clearBtn = el('button', 'search-clear hidden');
    clearBtn.type = 'button';
    clearBtn.setAttribute('aria-label', 'Limpar busca');
    clearBtn.innerHTML = svgUI.close;
    searchBox.append(searchInput, clearBtn);
    hero.append(title, sub, searchBox);

    const filterBar = el('div', 'filter-bar');
    filterBar.setAttribute('role', 'group');
    filterBar.setAttribute('aria-label', 'Filtrar por categoria');

    const listWrap = el('div', 'tool-sections');
    listWrap.id = 'ferramentas';

    const makePill = (id, label) => {
      const b = el('button', 'filter-pill' + (id === 'todas' ? ' active' : ''), label);
      b.type = 'button';
      b.dataset.cat = id;
      b.setAttribute('aria-pressed', id === 'todas' ? 'true' : 'false');
      b.addEventListener('click', () => {
        state.cat = id;
        filterBar.querySelectorAll('.filter-pill').forEach((p) => {
          const on = p.dataset.cat === id;
          p.classList.toggle('active', on);
          p.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        renderList();
      });
      return b;
    };
    filterBar.append(makePill('todas', 'Todas'));
    CATEGORIES.forEach((c) => filterBar.append(makePill(c.id, c.name)));

    const info = el('section', 'info-strip');
    [
      { icon: svgUI.shield, title: 'Seus arquivos ficam com você', text: 'O processamento acontece no próprio navegador. Nada é enviado para servidores.' },
      { icon: svgUI.spark, title: 'Sem conta e sem limites', text: 'Não precisa criar login e não há limite diário de tarefas.' },
      { icon: svgUI.offline, title: 'Funciona offline', text: 'Depois do primeiro acesso, dá para abrir e usar o app sem internet.' }
    ].forEach((it) => {
      const item = el('div', 'info-item');
      item.innerHTML = it.icon;
      const txt = el('div');
      txt.append(el('strong', '', it.title), el('span', '', it.text));
      item.append(txt);
      info.append(item);
    });

    wrap.append(hero, filterBar, listWrap, info);
    home.append(wrap);
    root.innerHTML = '';
    root.append(home);

    function matches(tool, q) {
      if (!q) return true;
      const hay = normalize([tool.name, tool.short, tool.long].join(' '));
      return q.split(/\s+/).every((w) => hay.includes(w));
    }

    function renderList() {
      const q = normalize(state.query.trim());
      listWrap.innerHTML = '';
      let shown = 0;

      CATEGORIES.forEach((cat) => {
        if (state.cat !== 'todas' && state.cat !== cat.id) return;
        const tools = cat.tools.map((id) => toolMap.get(id)).filter(Boolean).filter((t) => matches(t, q));
        if (!tools.length) return;
        shown += tools.length;

        const section = el('section', 'tool-section');
        section.id = `cat-${cat.id}`;
        section.style.setProperty('--tc', cat.color);

        const head = el('div', 'section-head');
        head.append(el('span', 'section-dot'), el('h2', '', cat.name), el('span', 'cat-count', String(tools.length)));
        section.append(head);

        const grid = el('div', 'tools-grid');
        tools.forEach((tool, i) => {
          const card = document.createElement('a');
          card.className = 'tool-card';
          card.href = `#/${tool.id}`;
          card.dataset.tool = tool.id;
          card.style.setProperty('--tc', cat.color);
          card.style.setProperty('--tt', cat.tint);
          card.style.setProperty('--i', String(Math.min(i, 12)));

          const icon = el('span', 'tool-icon');
          icon.innerHTML = tool.icon;
          const body = el('div', 'tool-body');
          body.append(el('h3', 'tool-name', tool.name), el('p', 'tool-desc', tool.short));
          const arrow = el('span', 'tool-arrow');
          arrow.innerHTML = svgUI.arrow;
          card.append(icon, body, arrow);
          grid.append(card);
        });

        section.append(grid);
        listWrap.append(section);
      });

      if (!shown) {
        const empty = el('div', 'search-empty');
        const strong = el('strong', '', 'Nenhuma ferramenta encontrada');
        empty.append(strong, document.createTextNode(`Não encontramos nada para “${state.query.trim()}”. Tente outro termo, como “PDF”, “Word” ou “assinatura”.`));
        listWrap.append(empty);
      }
    }

    searchInput.addEventListener('input', () => {
      state.query = searchInput.value;
      clearBtn.classList.toggle('hidden', !state.query);
      renderList();
    });
    clearBtn.addEventListener('click', () => {
      searchInput.value = '';
      state.query = '';
      clearBtn.classList.add('hidden');
      renderList();
      searchInput.focus();
    });

    const onKey = (e) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (document.activeElement && document.activeElement.tagName) || '';
      if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
      e.preventDefault();
      searchInput.focus();
    };
    document.addEventListener('keydown', onKey);
    if (P.onCleanup) P.onCleanup(() => document.removeEventListener('keydown', onKey));

    renderList();
  }

  /* ===== Página da ferramenta ===== */
  function renderTool(tool) {
    const root = document.getElementById('app');
    const page = el('div', 'tool-page');
    const wrap = el('div', 'wrap');

    const back = document.createElement('a');
    back.className = 'back-link';
    back.href = '#/';
    back.innerHTML = `${svgUI.back}<span>Todas as ferramentas</span>`;

    const head = el('div', 'tool-head');
    const headIcon = el('div', 'tool-head-icon');
    headIcon.innerHTML = tool.icon;
    const headText = el('div');
    const h1 = el('h1', '', tool.name);
    const desc = el('p', '', tool.long || tool.short || '');
    headText.append(h1, desc);
    head.append(headIcon, headText);

    const panel = el('section', 'panel');

    wrap.append(back, head, panel);
    page.append(wrap);
    root.innerHTML = '';
    root.append(page);

    document.title = `${tool.name} — PDF Fusion`;

    // Cor da categoria para o ícone do cabeçalho
    const cat = CATEGORIES.find((c) => c.tools.includes(tool.id));
    if (cat) {
      headIcon.style.setProperty('--tc', cat.color);
      headIcon.style.setProperty('--tt', cat.tint);
    }

    if (typeof tool.mount === 'function') {
      try {
        tool.mount(panel);
      } catch (err) {
        console.error(err);
        panel.append(el('p', 'search-empty', 'Não foi possível abrir esta ferramenta. Recarregue a página e tente novamente.'));
      }
    }
  }

  function renderNotFound(id) {
    const root = document.getElementById('app');
    const page = el('div', 'tool-page');
    const wrap = el('div', 'wrap');
    const back = document.createElement('a');
    back.className = 'back-link';
    back.href = '#/';
    back.innerHTML = `${svgUI.back}<span>Todas as ferramentas</span>`;
    const panel = el('section', 'panel');
    const box = el('div', 'search-empty');
    box.append(el('strong', '', 'Ferramenta não encontrada'), document.createTextNode(`Não existe nenhuma ferramenta com o endereço “${id}”.`));
    panel.append(box);
    wrap.append(back, panel);
    page.append(wrap);
    root.innerHTML = '';
    root.append(page);
    document.title = 'PDF Fusion';
  }

  /* ===== Roteador ===== */
  function renderRoute() {
    if (P.runCleanups) P.runCleanups();
    const raw = location.hash.startsWith('#/') ? location.hash.slice(2) : '';
    const id = decodeURIComponent(raw).split('?')[0];
    if (!id) {
      document.title = 'PDF Fusion — Ferramentas de PDF e Office';
      renderHome();
      return;
    }
    const tool = (P.TOOLS || []).find((t) => t.id === id);
    if (tool) renderTool(tool);
    else renderNotFound(id);
  }

  function route() {
    const run = () => {
      renderRoute();
      window.scrollTo(0, 0);
    };
    if (document.startViewTransition && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      document.startViewTransition(run);
    } else {
      run();
    }
  }

  initTheme();
  window.addEventListener('hashchange', route);
  route();

  // Evita que o navegador abra arquivos soltos fora das áreas de upload
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('drop', (e) => e.preventDefault());

  // Service worker (offline)
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => { /* offline não essencial */ });
    });
  }
})();
