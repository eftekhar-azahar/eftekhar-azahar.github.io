/*
 * Edit mode for the portfolio.
 * Open the site with ?edit at the end of the address to use it.
 * Nothing is saved on the server: "Download" gives you a new index.html,
 * and "Publish" walks you through uploading it to GitHub.
 */
(() => {
  const ED = 'data-editor';
  const UPLOAD_URL = 'https://github.com/eftekhar-azahar/eftekhar-azahar.github.io/upload/main';
  const AREAS = 'header.hero, body > section, footer';

  // [key, container selector, item selector, compact controls]
  const LISTS = [
    ['para',   '.about > div:first-child', 'p',            true],
    ['stat',   '.stats',                   '.stat',        false],
    ['skill',  '.skills',                  '.skill-group', false],
    ['chip',   '.chips',                   '.chip',        true],
    ['job',    '.timeline',                '.item',        false],
    ['bullet', '.item ul',                 'li',           true],
    ['card',   '.grid',                    '.card',        false],
    ['edu',    '.edu',                     '.card',        false],
    ['social', '.socials',                 'a',            true],
  ];
  const LABELS = { para: 'paragraph', stat: 'stat', skill: 'skill group', job: 'job', edu: 'education', social: 'link' };
  const templates = {};
  const inited = new WeakSet();
  let dirty = false;

  const h = (tag, attrs = {}, html = '') => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    e.setAttribute(ED, '');
    if (html) e.innerHTML = html;
    return e;
  };

  /* ---------- styles ---------- */
  document.head.append(h('style', {}, `
    body.ed-on { padding-bottom: 150px; }
    .ed-on [contenteditable="true"] { outline: 1px dashed transparent; outline-offset: 3px; border-radius: 4px; cursor: text; transition: outline-color .15s; }
    .ed-on [contenteditable="true"]:hover { outline-color: color-mix(in srgb, var(--accent) 60%, transparent); }
    .ed-on [contenteditable="true"]:focus { outline: 2px solid var(--accent); }
    .ed-on [contenteditable="true"]:empty::before { content: "Click to type"; opacity: .45; }
    .ed-item { position: relative; }
    .ed-ctrl {
      position: absolute; top: 8px; right: 8px; z-index: 4; display: flex; gap: 2px; padding: 2px;
      background: var(--surface); color: var(--text); border: 1px solid var(--line); border-radius: 8px;
      box-shadow: var(--shadow); visibility: hidden; opacity: 0; transition: opacity .15s;
      font: 500 13px/1 Inter, system-ui, sans-serif; font-style: normal; letter-spacing: 0; text-transform: none;
    }
    .ed-ctrl.sm { top: -14px; right: -10px; }
    .ed-item:focus-within > .ed-ctrl { visibility: visible; opacity: 1; }
    @media (hover: hover) { .ed-item:hover > .ed-ctrl { visibility: visible; opacity: 1; } }
    @media (max-width: 640px) { .ed-bar .ed-hint { display: none; } }
    .ed-ctrl > * { all: unset; box-sizing: border-box; cursor: pointer; width: 24px; height: 24px; display: grid; place-items: center; border-radius: 6px; }
    .ed-ctrl > *:hover { background: var(--line); }
    .ed-ctrl > .ed-handle { cursor: grab; }
    .ed-ghost { opacity: .35; }
    .ed-add {
      font: 600 14px Inter, system-ui, sans-serif; color: var(--accent); cursor: pointer;
      background: transparent; border: 1.5px dashed color-mix(in srgb, var(--accent) 55%, transparent);
      border-radius: 14px; padding: 14px; min-height: 52px;
    }
    .ed-add:hover { background: var(--accent-soft); }
    .ed-add.sm { border-radius: 6px; padding: 2px 10px; min-height: 0; font-size: 13px; }
    ul > .ed-add, .timeline > .ed-add, .about > div > .ed-add { display: block; margin: 6px 0 0; }
    .timeline > .ed-add { margin-left: 28px; }
    .ed-sec { position: relative; }
    .ed-sec-ctrl { position: absolute; top: 16px; right: 16px; display: flex; gap: 6px; z-index: 4; }
    .ed-sec-ctrl > * {
      all: unset; cursor: pointer; font: 500 12px Inter, system-ui, sans-serif; color: var(--muted);
      border: 1px solid var(--line); background: var(--surface); border-radius: 8px; padding: 5px 10px;
    }
    .ed-sec-ctrl > .ed-sec-handle { cursor: grab; }
    .ed-sec-ctrl > *:hover { color: var(--text); }
    .ed-photo-btn {
      all: unset; position: absolute; left: 10px; right: 10px; bottom: 10px; z-index: 3; cursor: pointer; text-align: center;
      font: 600 13px Inter, system-ui, sans-serif; padding: 10px; border-radius: 12px;
      background: color-mix(in srgb, #000 65%, transparent); color: #fff;
    }
    .photo.ed-drop { outline: 3px dashed var(--accent); outline-offset: 6px; }
    .ed-bar {
      position: fixed; left: 50%; bottom: 12px; transform: translateX(-50%); z-index: 50;
      width: min(980px, calc(100% - 24px)); display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px;
      padding: 12px 16px; border-radius: 14px; background: var(--surface); border: 1px solid var(--line); box-shadow: var(--shadow);
      font: 14px/1.4 Inter, system-ui, sans-serif; color: var(--text);
    }
    .ed-bar .ed-hint { color: var(--muted); font-size: 13px; flex: 1 1 320px; }
    .ed-bar .ed-status { font-size: 13px; color: var(--muted); }
    .ed-bar .ed-status.dirty { color: #d97706; font-weight: 600; }
    .ed-actions { display: flex; gap: 8px; flex-wrap: wrap; }
    .ed-btn {
      font: 600 14px Inter, system-ui, sans-serif; cursor: pointer; padding: 8px 14px; border-radius: 9px;
      border: 1px solid var(--line); background: var(--bg); color: var(--text);
    }
    .ed-btn.pri { background: var(--accent); border-color: var(--accent); color: #fff; }
    .ed-pop {
      position: absolute; z-index: 60; width: min(380px, calc(100vw - 32px)); padding: 12px; display: none;
      background: var(--surface); border: 1px solid var(--line); border-radius: 12px; box-shadow: var(--shadow);
      font: 13px Inter, system-ui, sans-serif; color: var(--muted);
    }
    .ed-pop input {
      display: block; width: 100%; margin: 6px 0 10px; padding: 8px 10px; border-radius: 8px;
      border: 1px solid var(--line); background: var(--bg); color: var(--text); font: 14px "JetBrains Mono", monospace;
    }
    .ed-pop div { display: flex; gap: 6px; }
    .ed-toast {
      position: fixed; left: 50%; bottom: 96px; transform: translateX(-50%); z-index: 70; display: none; gap: 12px; align-items: center;
      background: var(--text); color: var(--bg); padding: 10px 16px; border-radius: 10px; font: 500 14px Inter, system-ui, sans-serif;
    }
    .ed-toast button { all: unset; cursor: pointer; font-weight: 700; text-decoration: underline; }
    .ed-modal { position: fixed; inset: 0; z-index: 80; display: none; place-items: center; padding: 16px; background: rgba(0,0,0,.5); }
    .ed-modal > div {
      max-width: 520px; background: var(--surface); color: var(--text); border-radius: 16px; padding: 24px;
      font: 15px/1.6 Inter, system-ui, sans-serif; box-shadow: var(--shadow);
    }
    .ed-modal h3 { font-size: 20px; margin-bottom: 12px; }
    .ed-modal ol { padding-left: 20px; margin-bottom: 18px; color: var(--muted); }
    .ed-modal li { margin-bottom: 6px; }
    .ed-modal a { color: var(--accent); font-weight: 600; }
    .ed-modal code { font-family: "JetBrains Mono", monospace; font-size: 13px; }
  `));

  /* ---------- UI pieces ---------- */
  const bar = h('div', { class: 'ed-bar' }, `
    <strong>✎ Edit mode</strong>
    <span class="ed-hint">Click text to change it · drag ⠿ to reorder · ⧉ duplicate · ✕ delete · click a link to change its address</span>
    <span class="ed-status">No changes yet</span>
    <div class="ed-actions">
      <button type="button" class="ed-btn" data-bar="download">Download</button>
      <button type="button" class="ed-btn pri" data-bar="publish">Publish…</button>
      <button type="button" class="ed-btn" data-bar="exit">Exit</button>
    </div>`);
  const status = bar.querySelector('.ed-status');
  const pop = h('div', { class: 'ed-pop' }, `
    Link address <span style="opacity:.7">(for email use mailto:you@example.com)</span>
    <input type="text" spellcheck="false">
    <div>
      <button type="button" class="ed-btn pri" data-pop="save">Save link</button>
      <button type="button" class="ed-btn" data-pop="open">Open ↗</button>
      <button type="button" class="ed-btn" data-pop="close">Close</button>
    </div>`);
  const popInput = pop.querySelector('input');
  const toastEl = h('div', { class: 'ed-toast' });
  const modal = h('div', { class: 'ed-modal' }, `
    <div>
      <h3>Publish your changes</h3>
      <ol>
        <li>Your updated <code>index.html</code> was just downloaded. If your browser named it <code>index (1).html</code>, rename it to <code>index.html</code>.</li>
        <li>Open the <a href="${UPLOAD_URL}" target="_blank" rel="noopener">GitHub upload page ↗</a>.</li>
        <li>Drag <code>index.html</code> onto that page, then click <b>Commit changes</b>.</li>
        <li>Your site updates in about a minute.</li>
      </ol>
      <button type="button" class="ed-btn pri" data-bar="closemodal">Done</button>
    </div>`);
  const fileInput = h('input', { type: 'file', accept: 'image/*', hidden: '' });
  document.body.append(bar, pop, toastEl, modal, fileInput);

  let toastTimer;
  function toast(msg, actionLabel, action) {
    toastEl.innerHTML = '';
    toastEl.append(msg);
    if (actionLabel) {
      const b = document.createElement('button');
      b.textContent = actionLabel;
      b.onclick = () => { action(); toastEl.style.display = 'none'; };
      toastEl.append(b);
    }
    toastEl.style.display = 'flex';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.style.display = 'none'; }, actionLabel ? 7000 : 2500);
  }

  function markDirty() {
    dirty = true;
    status.textContent = 'Unsaved changes';
    status.classList.add('dirty');
  }

  /* ---------- editable text ---------- */
  function makeEditable() {
    document.querySelectorAll(`${AREAS.split(',').map(s => s.trim() + ' *').join(', ')}`).forEach(el => {
      if (/^(SCRIPT|STYLE|IMG|UL|OL|SVG|BUTTON|INPUT)$/.test(el.tagName)) return;
      if (el.parentElement.closest('[contenteditable], [' + ED + ']')) return;
      const hasText = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
      if (hasText || el.matches('.foot > span')) {
        el.setAttribute('contenteditable', 'true');
        el.setAttribute('spellcheck', 'true');
      }
    });
  }

  /* ---------- lists: drag, duplicate, delete, add ---------- */
  function ctrl(small) {
    return h('span', { class: 'ed-ctrl' + (small ? ' sm' : ''), contenteditable: 'false' },
      '<span class="ed-handle" title="Drag to move">⠿</span>' +
      '<button type="button" data-act="dup" title="Duplicate">⧉</button>' +
      '<button type="button" data-act="del" title="Delete">✕</button>');
  }

  function prepItem(it, small) {
    it.classList.add('ed-item');
    if (small) it.classList.add('ed-sm');
    if (!it.querySelector(':scope > .ed-ctrl')) it.append(ctrl(small));
  }

  function addLabel(c, key) {
    if (key === 'card') {
      const id = c.closest('section')?.id;
      return id === 'certifications' ? 'certificate' : id === 'projects' ? 'project' : 'card';
    }
    return LABELS[key] || '';
  }

  function initLists(root) {
    for (const [key, csel, isel, small] of LISTS) {
      const containers = [...root.querySelectorAll(csel)];
      if (root.matches && root.matches(csel)) containers.unshift(root);
      for (const c of containers) {
        if (inited.has(c)) continue;
        inited.add(c);
        c.setAttribute('data-ed-list', key);
        [...c.children].filter(x => x.matches(isel)).forEach(it => prepItem(it, small));
        const first = c.querySelector(':scope > .ed-item');
        if (!templates[key] && first) templates[key] = first.cloneNode(true);
        if (!c.querySelector(':scope > .ed-add')) {
          const label = addLabel(c, key);
          c.append(h('button', { type: 'button', class: 'ed-add' + (small ? ' sm' : ''), 'data-act': 'add', contenteditable: 'false' },
            small && !label ? '+' : '+ Add ' + label));
        }
        Sortable.create(c, {
          handle: '.ed-handle', draggable: '.ed-item', group: key, animation: 150, ghostClass: 'ed-ghost',
          onEnd: e => {
            [e.from, e.to].forEach(list => { const a = list.querySelector(':scope > .ed-add'); if (a) list.append(a); });
            markDirty();
          },
        });
      }
    }
  }

  function focusFirst(el) {
    const t = el.matches('[contenteditable="true"]') ? el : el.querySelector('[contenteditable="true"]');
    if (!t) return;
    t.focus();
    const r = document.createRange();
    r.selectNodeContents(t);
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  }

  function removeWithUndo(el, what) {
    const parent = el.parentNode, next = el.nextSibling;
    el.remove();
    markDirty();
    toast(`${what} deleted`, 'Undo', () => {
      parent.insertBefore(el, next && next.parentNode === parent ? next : parent.querySelector(':scope > .ed-add'));
    });
  }

  /* ---------- sections ---------- */
  function initSections() {
    document.querySelectorAll('body > section').forEach(s => {
      s.classList.add('ed-sec');
      s.append(h('div', { class: 'ed-sec-ctrl', contenteditable: 'false' },
        '<span class="ed-sec-handle" title="Drag to move this section">⠿ Move section</span>' +
        '<button type="button" data-act="secdel" title="Delete this section">✕ Delete section</button>'));
    });
    Sortable.create(document.body, {
      draggable: 'section', handle: '.ed-sec-handle', animation: 150, ghostClass: 'ed-ghost',
      onMove: e => e.related.tagName === 'SECTION', onEnd: markDirty,
    });
  }

  /* ---------- photo ---------- */
  const photo = document.querySelector('.photo');
  function setPhoto(file) {
    if (!file || !file.type.startsWith('image/')) { toast('That file is not an image'); return; }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 900 / Math.max(img.width, img.height));
      const cv = document.createElement('canvas');
      cv.width = Math.round(img.width * scale);
      cv.height = Math.round(img.height * scale);
      const cx = cv.getContext('2d');
      cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height);
      cx.drawImage(img, 0, 0, cv.width, cv.height);
      photo.querySelector('img').src = cv.toDataURL('image/jpeg', 0.86);
      URL.revokeObjectURL(url);
      markDirty();
      toast('Photo updated');
    };
    img.src = url;
  }
  if (photo) {
    photo.append(h('button', { type: 'button', class: 'ed-photo-btn', 'data-act': 'photo' }, '📷 Change photo, or drop an image here'));
    photo.addEventListener('dragover', e => { e.preventDefault(); photo.classList.add('ed-drop'); });
    photo.addEventListener('dragleave', () => photo.classList.remove('ed-drop'));
    photo.addEventListener('drop', e => {
      e.preventDefault(); photo.classList.remove('ed-drop');
      setPhoto(e.dataTransfer.files[0]);
    });
  }
  fileInput.addEventListener('change', () => { setPhoto(fileInput.files[0]); fileInput.value = ''; });
  // A file dropped anywhere else would open it and leave the page.
  ['dragover', 'drop'].forEach(t => document.addEventListener(t, e => {
    if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) e.preventDefault();
  }));

  /* ---------- links ---------- */
  let currentLink = null;
  function showPop(a) {
    currentLink = a;
    popInput.value = a.getAttribute('href') || '';
    const r = a.getBoundingClientRect();
    pop.style.display = 'block';
    const w = pop.offsetWidth;
    pop.style.top = (scrollY + r.bottom + 8) + 'px';
    pop.style.left = Math.max(16, Math.min(scrollX + r.left, scrollX + innerWidth - w - 16)) + 'px';
  }
  function hidePop() { pop.style.display = 'none'; currentLink = null; }
  function saveLink() {
    if (!currentLink) return;
    const v = popInput.value.trim();
    if (v !== currentLink.getAttribute('href')) { currentLink.setAttribute('href', v); markDirty(); toast('Link saved'); }
    hidePop();
  }
  popInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); saveLink(); }
    if (e.key === 'Escape') hidePop();
  });

  /* ---------- export ---------- */
  function exportHTML() {
    const root = document.documentElement.cloneNode(true);
    root.querySelectorAll('[' + ED + ']').forEach(e => e.remove());
    root.removeAttribute('data-theme');
    root.querySelectorAll('*').forEach(el => {
      el.removeAttribute('contenteditable');
      el.removeAttribute('spellcheck');
      el.removeAttribute('draggable');
      el.removeAttribute('data-ed-list');
      [...el.classList].forEach(c => { if (c.startsWith('ed-') || c.startsWith('sortable-') || c === 'in') el.classList.remove(c); });
      if (el.getAttribute('class') === '') el.removeAttribute('class');
      if (el.hasAttribute('style') && !el.getAttribute('style').trim()) el.removeAttribute('style');
      if (el.innerHTML === '<br>') el.innerHTML = '';
    });
    return '<!doctype html>\n' + root.outerHTML + '\n';
  }
  function download() {
    const blob = new Blob([exportHTML()], { type: 'text/html' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'index.html';
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    dirty = false;
    status.textContent = 'Downloaded, not published yet';
    status.classList.remove('dirty');
  }

  /* ---------- events ---------- */
  document.addEventListener('click', e => {
    const barBtn = e.target.closest('[data-bar]');
    if (barBtn) {
      const k = barBtn.dataset.bar;
      if (k === 'download') { download(); toast('index.html downloaded'); }
      if (k === 'publish') { download(); modal.style.display = 'grid'; }
      if (k === 'closemodal') modal.style.display = 'none';
      if (k === 'exit') location.href = location.pathname;
      return;
    }
    const popBtn = e.target.closest('[data-pop]');
    if (popBtn) {
      const k = popBtn.dataset.pop;
      if (k === 'save') saveLink();
      if (k === 'open' && popInput.value.trim()) window.open(popInput.value.trim(), '_blank', 'noopener');
      if (k === 'close') hidePop();
      return;
    }
    if (pop.contains(e.target)) return;

    const act = e.target.closest('[data-act]');
    if (act) {
      e.preventDefault(); e.stopPropagation();
      const k = act.dataset.act;
      if (k === 'dup') {
        const item = act.closest('.ed-item');
        const copy = item.cloneNode(true);
        item.after(copy);
        initLists(copy);
        markDirty();
        focusFirst(copy);
      } else if (k === 'del') {
        const item = act.closest('.ed-item');
        removeWithUndo(item, 'Item');
      } else if (k === 'add') {
        const list = act.parentElement;
        const key = list.getAttribute('data-ed-list');
        const items = list.querySelectorAll(':scope > .ed-item');
        const src = items[items.length - 1] || templates[key];
        if (!src) return;
        const copy = src.cloneNode(true);
        list.insertBefore(copy, act);
        initLists(copy);
        markDirty();
        focusFirst(copy);
      } else if (k === 'secdel') {
        const sec = act.closest('section');
        removeWithUndo(sec, 'Section');
      } else if (k === 'photo') {
        fileInput.click();
      }
      return;
    }

    const a = e.target.closest('a');
    if (a && a.closest(AREAS)) { e.preventDefault(); showPop(a); return; }
    hidePop();
  }, true);

  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.isContentEditable) { e.preventDefault(); e.target.blur(); }
    if (e.key === 'Escape') { hidePop(); modal.style.display = 'none'; }
  });
  document.addEventListener('paste', e => {
    if (!e.target.isContentEditable) return;
    e.preventDefault();
    const text = (e.clipboardData || window.clipboardData).getData('text/plain').replace(/\s*\n\s*/g, ' ');
    document.execCommand('insertText', false, text);
  });
  document.addEventListener('input', e => {
    if (!e.target.isContentEditable) return;
    markDirty();
    const item = e.target.closest('.ed-item');
    if (item && !item.querySelector(':scope > .ed-ctrl')) item.append(ctrl(item.classList.contains('ed-sm')));
  });
  addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

  /* ---------- start ---------- */
  document.body.classList.add('ed-on');
  document.querySelectorAll('.reveal').forEach(el => el.classList.add('in'));
  makeEditable();
  initLists(document);
  initSections();
  toast('Edit mode on. Click any text to change it.');
})();
