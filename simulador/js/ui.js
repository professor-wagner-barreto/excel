/* Simulador · faixa de opções, menus, caixas de diálogo, abas das planilhas e comandos. */
(function () {
  'use strict';
  const S = window.S, E = window.SimEngine;
  const $ = (id) => document.getElementById(id);
  const esc = S.esc;

  // ---------- ícones (traço simples, estilo Fluent) ----------
  const P = {
    undo: '<path d="M9 7 4 12l5 5"/><path d="M4 12h10a6 6 0 0 1 0 12h-2" transform="translate(0 -4)"/>',
    redo: '<path d="m15 7 5 5-5 5"/><path d="M20 12H10a6 6 0 0 0 0 12h2" transform="translate(0 -4)"/>',
    paste: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 9h6M9 13h6M9 17h4"/>',
    cut: '<circle cx="7" cy="17" r="3"/><circle cx="17" cy="17" r="3"/><path d="M9 15 18 4M15 15 6 4"/>',
    copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h2"/>',
    bold: '<path d="M7 4h6a4 4 0 0 1 0 8H7zM7 12h7a4 4 0 0 1 0 8H7z" stroke-width="2.4"/>',
    italic: '<path d="M10 4h8M6 20h8M14 4l-4 16"/>',
    underline: '<path d="M7 4v7a5 5 0 0 0 10 0V4M5 21h14"/>',
    fill: '<path d="m5 11 7-7 7 7-7 7z"/><path d="M19 13s2 2.5 2 4a2 2 0 0 1-4 0c0-1.5 2-4 2-4z"/>',
    fcolor: '<path d="m6 17 6-14 6 14M8.5 11h7"/>',
    aleft: '<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>',
    acenter: '<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>',
    aright: '<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>',
    wrap: '<path d="M4 6h16M4 12h13a3 3 0 0 1 0 6h-5M4 18h4"/><path d="m14 16-2 2 2 2"/>',
    cf: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18"/><rect x="9" y="9" width="6" height="6" fill="currentColor" stroke="none" opacity=".35"/>',
    table: '<rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M3 9h18M3 14h18M9 9v11M15 9v11"/><path d="M3 4h18v5H3z" fill="currentColor" opacity=".3" stroke="none"/>',
    sum: '<path d="M18 5H6l6 7-6 7h12"/>',
    sort: '<path d="M7 4v16M4 17l3 3 3-3M14 6h6M14 11h5M14 16h4"/>',
    sortaz: '<path d="M7 4v16M4 17l3 3 3-3"/><text x="13" y="10" font-size="8" fill="currentColor" stroke="none" font-weight="700">A</text><text x="13" y="20" font-size="8" fill="currentColor" stroke="none" font-weight="700">Z</text>',
    sortza: '<path d="M7 4v16M4 17l3 3 3-3"/><text x="13" y="10" font-size="8" fill="currentColor" stroke="none" font-weight="700">Z</text><text x="13" y="20" font-size="8" fill="currentColor" stroke="none" font-weight="700">A</text>',
    filter: '<path d="M4 5h16l-6 8v6l-4 2v-8z"/>',
    clearf: '<path d="M4 5h16l-6 8v6l-4 2v-8z"/><path d="m15 15 5 5m0-5-5 5"/>',
    text2col: '<rect x="3" y="5" width="7" height="14" rx="1"/><rect x="14" y="5" width="7" height="14" rx="1"/><path d="m10 12 4 0m-2-2 2 2-2 2"/>',
    flash: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    dv: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m8 12 3 3 5-6"/>',
    dup: '<rect x="3" y="4" width="12" height="12" rx="1"/><rect x="9" y="8" width="12" height="12" rx="1"/><path d="m13 12 4 4m0-4-4 4"/>',
    pivot: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 3v18"/><path d="m14 13 3 3-3 3" />',
    col: '<path d="M4 20h16"/><rect x="6" y="11" width="3" height="9"/><rect x="11" y="6" width="3" height="14"/><rect x="16" y="13" width="3" height="7"/>',
    line: '<path d="M4 20h16"/><path d="m4 16 5-6 4 3 7-8"/>',
    pie: '<path d="M12 3a9 9 0 1 0 9 9h-9z"/><path d="M15 3.5A9 9 0 0 1 20.5 9H15z"/>',
    bar: '<path d="M4 4v16"/><rect x="4" y="6" width="9" height="3"/><rect x="4" y="11" width="14" height="3"/><rect x="4" y="16" width="6" height="3"/>',
    combo: '<path d="M4 20h16"/><rect x="6" y="12" width="3" height="8"/><rect x="11" y="9" width="3" height="11"/><rect x="16" y="14" width="3" height="6"/><path d="m4 10 5-4 5 3 6-5" stroke-dasharray="0"/>',
    spark: '<rect x="3" y="7" width="18" height="10" rx="1"/><path d="m5 14 3-3 3 2 3-4 3 3 2-2"/>',
    sparkcol: '<rect x="3" y="7" width="18" height="10" rx="1"/><path d="M7 15v-3M10 15v-5M13 15v-2M16 15v-4"/>',
    fx: '<text x="3" y="17" font-size="14" font-style="italic" font-family="Georgia,serif" fill="currentColor" stroke="none">fx</text>',
    showf: '<text x="2" y="16" font-size="11" font-style="italic" font-family="Georgia,serif" fill="currentColor" stroke="none">fx</text><path d="M15 8h6M15 12h6M15 16h6"/>',
    grid: '<rect x="3" y="3" width="18" height="18"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
    freeze: '<rect x="3" y="3" width="18" height="18"/><path d="M3 8h18" stroke-width="2.6"/>',
    zoomin: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4M8 11h6M11 8v6"/>',
    zoomout: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4M8 11h6"/>',
    eraser: '<path d="m7 21-4-4 11-11 7 7-8 8z"/><path d="M7 21h14"/>',
    filld: '<path d="M12 4v14M6 12l6 6 6-6"/><path d="M4 21h16"/>',
    pct: '<path d="M19 5 5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>',
    cur: '<text x="1" y="16" font-size="11" font-weight="700" fill="currentColor" stroke="none">R$</text>',
    thou: '<text x="0" y="16" font-size="10" font-weight="700" fill="currentColor" stroke="none">000</text>',
    decup: '<text x="0" y="11" font-size="8" fill="currentColor" stroke="none">,0</text><text x="5" y="21" font-size="8" fill="currentColor" stroke="none">,00</text><path d="M3 15 1 17l2 2"/>',
    decdn: '<text x="0" y="11" font-size="8" fill="currentColor" stroke="none">,00</text><text x="6" y="21" font-size="8" fill="currentColor" stroke="none">,0</text><path d="M21 15l2 2-2 2"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2 6"/><path d="M20 4v7h-7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    home: '<path d="m3 11 9-7 9 7v9H3z"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
    reset: '<path d="M4 11a8 8 0 1 1 2 6"/><path d="M4 4v7h7"/>',
    border: '<rect x="4" y="4" width="16" height="16"/><path d="M4 12h16M12 4v16" stroke-dasharray="2 2"/>',
    chartel: '<path d="M12 5v14M5 12h14"/>',
  };
  const icon = S.icon = (n, size = 20) => `<svg class="ic" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`;

  // ---------- menus ----------
  let openMenu = null;
  S.closeMenus = () => { document.querySelectorAll('.menu').forEach((m) => m.remove()); openMenu = null; };
  S.menu = (anchor, items, opts = {}) => {
    if (!opts.sub) S.closeMenus();
    const m = document.createElement('div');
    m.className = 'menu';
    for (const it of items) {
      if (it === '-' || it.sep) { m.insertAdjacentHTML('beforeend', '<div class="msep"></div>'); continue; }
      if (it.header) { m.insertAdjacentHTML('beforeend', `<div class="mhead">${esc(it.header)}</div>`); continue; }
      const d = document.createElement('div');
      d.className = 'mi' + (it.disabled ? ' dis' : '') + (it.sub ? ' hassub' : '');
      d.innerHTML = `<span class="mic">${it.icon ? icon(it.icon, 16) : it.checked ? '✓' : ''}</span><span class="mil">${esc(it.label)}</span>${it.hint ? `<span class="mih">${esc(it.hint)}</span>` : ''}${it.sub ? '<span class="mia">›</span>' : ''}`;
      if (it.title) d.title = it.title;
      if (it.sub) {
        d.addEventListener('mouseenter', () => {
          m.querySelectorAll(':scope > .mi.open').forEach((x) => x.classList.remove('open'));
          document.querySelectorAll('.menu').forEach((x) => { if (x !== m && +x.dataset.level > +(m.dataset.level || 0)) x.remove(); });
          d.classList.add('open');
          const r = d.getBoundingClientRect();
          const sm = S.menu({ x: r.right - 2, y: r.top - 4, altX: r.left }, it.sub, { sub: true });
          sm.dataset.level = +(m.dataset.level || 0) + 1;
        });
      } else {
        d.addEventListener('mouseenter', () => {
          document.querySelectorAll('.menu').forEach((x) => { if (x !== m && +x.dataset.level > +(m.dataset.level || 0)) x.remove(); });
        });
      }
      if (!it.disabled && it.onClick) d.addEventListener('click', (ev) => { ev.stopPropagation(); S.closeMenus(); it.onClick(); });
      m.appendChild(d);
    }
    document.body.appendChild(m);
    let x, y;
    if (anchor instanceof Element) { const r = anchor.getBoundingClientRect(); x = r.left; y = r.bottom + 2; } else { x = anchor.x; y = anchor.y; }
    const mr = m.getBoundingClientRect();
    if (x + mr.width > innerWidth - 4) x = anchor.altX !== undefined ? Math.max(4, anchor.altX - mr.width + 2) : Math.max(4, innerWidth - mr.width - 4);
    if (y + mr.height > innerHeight - 4) y = Math.max(4, innerHeight - mr.height - 4);
    m.style.left = x + 'px'; m.style.top = y + 'px';
    if (!opts.sub) openMenu = m;
    return m;
  };
  document.addEventListener('mousedown', (ev) => { if (!ev.target.closest('.menu') && !ev.target.closest('[data-menu]')) S.closeMenus(); });

  // ---------- caixas de diálogo ----------
  S.dialog = ({ title, body, buttons = [], onOpen, width, help }) => {
    S.closeMenus();
    const back = document.createElement('div');
    back.className = 'dlg-back open';
    back.innerHTML = `<div class="dlg" role="dialog" aria-modal="true" style="${width ? `width:${width}px` : ''}"><div class="dlg-t"><span>${esc(title)}</span><button class="dlg-x" aria-label="Fechar">✕</button></div><div class="dlg-b">${body}</div>${help ? `<div class="dlg-help">${help}</div>` : ''}<div class="dlg-f"></div></div>`;
    document.body.appendChild(back);
    const dlg = back.querySelector('.dlg');
    const close = () => { back.remove(); if (S.edit) { const ed = document.getElementById('editor'); ed.focus(); } else S.focusKb(); };
    back.querySelector('.dlg-x').onclick = close;
    const f = back.querySelector('.dlg-f');
    for (const b of buttons) {
      const btn = document.createElement('button');
      btn.className = 'btn' + (b.primary ? ' pri' : '');
      btn.textContent = b.label;
      if (b.left) btn.style.marginRight = 'auto';
      if (b.focus) btn.dataset.focus = '1';
      btn.onclick = () => { const keep = b.onClick ? b.onClick(dlg, close) : undefined; if (keep !== false) close(); };
      f.appendChild(btn);
    }
    back.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') { ev.preventDefault(); close(); }
      if (ev.key === 'Enter' && ev.target.tagName !== 'TEXTAREA' && ev.target.tagName !== 'BUTTON') {
        const pri = buttons.find((b) => b.primary);
        if (pri) { ev.preventDefault(); const keep = pri.onClick ? pri.onClick(dlg, close) : undefined; if (keep !== false) close(); }
      }
    });
    // arrastar pelo título
    const t = back.querySelector('.dlg-t');
    t.addEventListener('mousedown', (ev) => {
      if (ev.target.closest('button')) return;
      const r = dlg.getBoundingClientRect();
      const ox = ev.clientX - r.left, oy = ev.clientY - r.top;
      const mv = (e) => { dlg.style.position = 'fixed'; dlg.style.margin = '0'; dlg.style.left = e.clientX - ox + 'px'; dlg.style.top = e.clientY - oy + 'px'; };
      const up = () => { removeEventListener('mousemove', mv); removeEventListener('mouseup', up); };
      addEventListener('mousemove', mv); addEventListener('mouseup', up);
    });
    if (onOpen) onOpen(dlg, close);
    const first = dlg.querySelector('[data-focus]') || dlg.querySelector('input:not([type=checkbox]):not([type=radio]),select,textarea') || dlg.querySelector('.btn.pri');
    if (first) setTimeout(() => { first.focus(); if (first.select) first.select(); }, 0);
    return { dlg, close };
  };
  S.alert = (msg, title = 'Simulador de Planilhas') => {
    S.dialog({ title, body: `<div class="alert">${esc(msg).replace(/\n/g, '<br>')}</div>`, buttons: [{ label: 'OK', primary: true }] });
  };
  S.confirm = (msg, title, onYes, yes = 'OK', no = 'Cancelar') => {
    S.dialog({ title, body: `<div class="alert">${esc(msg).replace(/\n/g, '<br>')}</div>`, buttons: [{ label: yes, primary: true, onClick: () => { onYes(); } }, { label: no }] });
  };
  // campo de intervalo com botão para pegar a seleção atual
  S.rangeField = (id, value) => `<input class="rngf" id="${id}" value="${esc(value)}" spellcheck="false">`;

  // ---------- comandos ----------
  const CMD = {};
  S.registerCmd = (name, fn) => { CMD[name] = fn; };
  S.cmd = (name, ...args) => {
    if (S.edit && !['insertFn'].includes(name)) { if (!S.commitEdit()) return; }
    const fn = CMD[name];
    if (!fn) { S.toast('Recurso ainda não disponível neste simulador.'); return; }
    fn(...args);
    S.updateBar && S.updateBar();
  };

  // formatação simples
  S.toggleFmt = (k) => {
    const g = S.sel.rng;
    const cur = (S.style(S.sel.r, S.sel.c) || {})[k];
    S.mutate(() => { eachSel(g, (r, c) => S.setStyle(r, c, { [k]: cur ? null : 1 })); }, { batch: false });
  };
  function eachSel(g, fn) {
    const r2 = Math.min(g.r2, S.nrows - 1), c2 = Math.min(g.c2, S.ncols - 1);
    for (let r = g.r1; r <= r2; r++) for (let c = g.c1; c <= c2; c++) fn(r, c);
  }
  S.eachSel = eachSel;
  S.applyStyle = (patch) => { S.mutate(() => eachSel(S.sel.rng, (r, c) => S.setStyle(r, c, patch)), { batch: false }); };

  S.registerCmd('bold', () => S.toggleFmt('b'));
  S.registerCmd('italic', () => S.toggleFmt('i'));
  S.registerCmd('underline', () => S.toggleFmt('u'));
  S.registerCmd('wrap', () => S.toggleFmt('wr'));
  S.registerCmd('align', (h) => S.applyStyle({ ha: h }));
  S.registerCmd('undo', () => S.doUndo(false));
  S.registerCmd('redo', () => S.doUndo(true));
  S.registerCmd('copy', () => { if (S.copySel(false) === null) return; try { navigator.clipboard.writeText(S.clip.tsv); } catch (e) { /* sem permissão */ } S.toast('Copiado. Selecione o destino e cole (Ctrl+V).'); });
  S.registerCmd('cut', () => { if (S.copySel(true) === null) return; S.toast('Recortado. Selecione o destino e cole (Ctrl+V).'); });
  S.registerCmd('paste', () => S.pasteAny('all', false));
  S.registerCmd('pasteValues', () => S.pasteAny('values', false));
  S.registerCmd('pasteFormats', () => S.pasteAny('formats', false));
  S.registerCmd('pasteTranspose', () => S.pasteAny('all', true));
  S.registerCmd('pasteSpecial', () => {
    if (!S.clip) { S.alert('Primeiro copie as células (Ctrl+C). Depois selecione o destino e abra o Colar Especial.', 'Colar Especial'); return; }
    S.dialog({
      title: 'Colar Especial', width: 380,
      body: `<fieldset><legend>Colar</legend>
        <label><input type="radio" name="ps" value="all" checked> Tudo</label>
        <label><input type="radio" name="ps" value="values"> Valores</label>
        <label><input type="radio" name="ps" value="formats"> Formatos</label></fieldset>
        <label class="chk"><input type="checkbox" id="ps-t"> Transpor</label>`,
      buttons: [{ label: 'OK', primary: true, onClick: (d) => { const mode = d.querySelector('input[name=ps]:checked').value; const t = d.querySelector('#ps-t').checked; setTimeout(() => S.pasteInternal(mode, t), 0); } }, { label: 'Cancelar' }],
    });
  });
  S.registerCmd('clearAll', () => S.mutate(() => { const g = S.sel.rng; S.clearRange(g); eachSel(g, (r, c) => delete S.meta().st[r + ',' + c]); }));
  S.registerCmd('clearFormats', () => S.mutate(() => eachSel(S.sel.rng, (r, c) => delete S.meta().st[r + ',' + c]), { batch: false }));
  S.registerCmd('clearContents', () => S.clearContents());
  S.registerCmd('fillDown', () => S.fillDown());
  S.registerCmd('fillRight', () => S.fillRight());
  S.registerCmd('showFormulas', () => { S.showFormulas = !S.showFormulas; S.renderGrid(); S.renderRibbon(); });
  S.registerCmd('gridlines', () => S.mutate(() => { S.meta().grid = !S.meta().grid; }, { batch: false }));
  S.registerCmd('zoom', (d) => { S.zoom = Math.max(0.5, Math.min(2, Math.round((S.zoom + d) * 10) / 10)); S.renderGrid(); mostraZoom(); try { localStorage.setItem('wb-zoom-planilha', S.zoom); } catch (e) { /* sem gravação: vale só agora */ } });
  const mostraZoom = () => { $('zoomv').textContent = Math.round(S.zoom * 100) + '%'; };
  /* zoom escolhido pelo aluno; em tela larga começa maior, porque as aulas cabem em cerca de 1300 px */
  S.initZoom = () => {
    let z = 0;
    try { z = +localStorage.getItem('wb-zoom-planilha'); } catch (e) { /* usa o padrão */ }
    S.zoom = z >= 0.5 && z <= 2 ? z : innerWidth >= 1700 ? 1.2 : 1;
    mostraZoom();
  };
  S.registerCmd('freezeTop', () => S.mutate(() => { S.meta().frz = { r: 1, c: 0 }; }, { batch: false }));
  S.registerCmd('freezeHere', () => S.mutate(() => { S.meta().frz = { r: S.sel.r, c: 0 }; }, { batch: false }));
  S.registerCmd('unfreeze', () => S.mutate(() => { S.meta().frz = { r: 0, c: 0 }; }, { batch: false }));
  S.registerCmd('fontSize', (v) => S.applyStyle({ sz: +v }));
  S.registerCmd('fillColor', (c) => S.applyStyle({ bg: c }));
  S.registerCmd('fontColor', (c) => S.applyStyle({ fc: c }));
  S.registerCmd('borders', (kind) => S.applyStyle(kind === 'none' ? { bd: null, bc: null } : { bd: kind === 'thick' ? 'm' : 't', bc: kind === 'thick' ? '000000' : '000000' }));
  const NF = {
    geral: null, numero: '#,##0.00', moeda: 'R$ #,##0.00', data: 'dd/mm/yyyy', hora: 'hh:mm', pct: '0%', pct2: '0.00%', texto: '@', milhar: '#,##0',
  };
  S.registerCmd('numfmt', (k) => S.applyStyle({ nf: NF[k] === undefined ? k : NF[k] }));
  S.registerCmd('decimals', (d) => {
    const st = S.style(S.sel.r, S.sel.c) || {};
    let nf = st.nf || '';
    if (!nf || nf === 'General') { const v = S.val(S.sel.r, S.sel.c); const dec = typeof v === 'number' ? (String(v).split('.')[1] || '').length : 0; nf = dec ? '0.' + '0'.repeat(dec) : '0'; }
    let dec = (/0\.(0+)/.exec(nf) || [, ''])[1].length;
    dec = Math.max(0, dec + d);
    const base = nf.replace(/0(\.0+)?/, dec ? '0.' + '0'.repeat(dec) : '0');
    S.applyStyle({ nf: base });
  });
  S.registerCmd('autosum', (fn = 'SOMA') => {
    const g = S.sel.rng;
    const { r, c } = S.sel;
    // se a seleção tem números, coloca o total logo abaixo de cada coluna
    if (g.r2 > g.r1 || g.c2 > g.c1) {
      S.mutate(() => {
        for (let cc = g.c1; cc <= g.c2; cc++) {
          let rr = g.r2 + 1;
          if (S.isBlankVal(S.val(g.r2, cc))) rr = g.r2;
          const top = g.r1, bot = rr - 1;
          if (bot >= top) S.setCell(rr, cc, `=${fn}(${S.addr(top, cc)}:${S.addr(bot, cc)})`);
        }
      });
      return;
    }
    // procura números acima; se não houver, à esquerda
    let top = r - 1;
    while (top >= 0 && typeof S.val(top, c) === 'number') top--;
    let ref = '';
    if (top < r - 1) ref = `${S.addr(top + 1, c)}:${S.addr(r - 1, c)}`;
    else {
      let left = c - 1;
      while (left >= 0 && typeof S.val(r, left) === 'number') left--;
      if (left < c - 1) ref = `${S.addr(r, left + 1)}:${S.addr(r, c - 1)}`;
    }
    S.startEdit('enter', `=${fn}(${ref})`);
    const ed = $('editor');
    if (ref) { const p = ed.value.length - 1; ed.setSelectionRange(p - ref.length, p); }
    else ed.setSelectionRange(ed.value.length - 1, ed.value.length - 1);
  });
  S.registerCmd('insertFn', () => {
    const cats = ['Todas', ...new Set(S.FUNCS.filter((f) => f.d).map((f) => f.cat))];
    S.dialog({
      title: 'Inserir Função', width: 520,
      body: `<label>Procure por uma função:<input id="if-q" placeholder="Ex.: soma, procurar, texto"></label>
        <label>Ou selecione uma categoria: <select id="if-c">${cats.map((c) => `<option>${esc(c)}</option>`).join('')}</select></label>
        <div class="iflist" id="if-l" tabindex="0"></div><div class="ifdesc" id="if-d"></div>`,
      onOpen: (d) => {
        let sel = null;
        const draw = () => {
          const q = d.querySelector('#if-q').value.trim().toLowerCase();
          const cat = d.querySelector('#if-c').value;
          const list = S.FUNCS.filter((f) => f.d && (cat === 'Todas' || f.cat === cat) && (!q || f.n.toLowerCase().includes(q) || f.d.toLowerCase().includes(q)));
          d.querySelector('#if-l').innerHTML = list.map((f) => `<div class="ifi" data-n="${esc(f.n)}">${esc(f.n)}</div>`).join('');
          sel = list[0] ? list[0].n : null; mark();
        };
        const mark = () => {
          d.querySelectorAll('.ifi').forEach((x) => x.classList.toggle('on', x.dataset.n === sel));
          const f = S.FUNCS.find((x) => x.n === sel);
          d.querySelector('#if-d').innerHTML = f ? `<b>${esc(f.n)}(${esc(f.a)})</b><br>${esc(f.d)}` : '';
        };
        d.querySelector('#if-q').addEventListener('input', draw);
        d.querySelector('#if-c').addEventListener('change', draw);
        d.querySelector('#if-l').addEventListener('click', (ev) => { const x = ev.target.closest('.ifi'); if (x) { sel = x.dataset.n; mark(); } });
        d.querySelector('#if-l').addEventListener('dblclick', (ev) => { const x = ev.target.closest('.ifi'); if (x) { d.closest('.dlg-back').remove(); S.insertFunction(x.dataset.n); } });
        d._get = () => sel;
        draw();
      },
      buttons: [{ label: 'OK', primary: true, onClick: (d) => { const n = d._get(); if (n) setTimeout(() => S.insertFunction(n), 0); } }, { label: 'Cancelar' }],
    });
  });

  // ---------- faixa de opções ----------
  const COLORS = ['FFFFFF', '000000', 'E7E6E6', '44546A', '4472C4', 'ED7D31', 'A5A5A5', 'FFC000', '5B9BD5', '70AD47',
    'F2F2F2', '7F7F7F', 'D0CECE', 'D6DCE4', 'D9E1F2', 'FCE4D6', 'EDEDED', 'FFF2CC', 'DDEBF7', 'E2EFDA',
    'C00000', 'FF0000', 'FFC7CE', 'FFEB9C', 'C6EFCE', '00B050', '0070C0', '002060', '7030A0', '9C0006'];
  function palette(cmd, anchor) {
    S.closeMenus();
    const m = document.createElement('div');
    m.className = 'menu pal';
    m.innerHTML = `<div class="mi" data-c="">${cmd === 'fillColor' ? 'Sem Preenchimento' : 'Automático'}</div><div class="sw">${COLORS.map((c) => `<span data-c="${c}" title="#${c}" style="background:#${c}"></span>`).join('')}</div>`;
    m.addEventListener('click', (ev) => { const t = ev.target.closest('[data-c]'); if (!t) return; S.closeMenus(); S.cmd(cmd, t.dataset.c || null); S.lastColor = S.lastColor || {}; S.lastColor[cmd] = t.dataset.c; S.renderRibbon(); });
    document.body.appendChild(m);
    const r = anchor.getBoundingClientRect();
    m.style.left = r.left + 'px'; m.style.top = r.bottom + 2 + 'px';
  }

  const B = (id, label, ic, opts = {}) => ({ id, label, ic, ...opts });
  const SEL_TABLE = () => S.tableAt && S.tableAt(S.sel.r, S.sel.c);
  function ribbonDef() {
    const tabs = [
      { id: 'arquivo', label: 'Arquivo' },
      {
        id: 'inicio', label: 'Página Inicial', groups: [
          { label: 'Desfazer', items: [B('undo', 'Desfazer', 'undo', { small: true, tip: 'Desfazer (Ctrl+Z)' }), B('redo', 'Refazer', 'redo', { small: true, tip: 'Refazer (Ctrl+Y)' })] },
          {
            label: 'Área de Transferência', items: [
              B('paste', 'Colar', 'paste', { big: true, tip: 'Colar (Ctrl+V)', menu: () => [
                { label: 'Colar', icon: 'paste', onClick: () => S.cmd('paste'), hint: 'Ctrl+V' },
                { label: 'Colar Valores', onClick: () => S.cmd('pasteValues') },
                { label: 'Colar Formatação', onClick: () => S.cmd('pasteFormats') },
                { label: 'Transpor', onClick: () => S.cmd('pasteTranspose') }, '-',
                { label: 'Colar Especial...', onClick: () => S.cmd('pasteSpecial'), hint: 'Ctrl+Alt+V' }] }),
              B('cut', 'Recortar', 'cut', { small: true, tip: 'Recortar (Ctrl+X)' }), B('copy', 'Copiar', 'copy', { small: true, tip: 'Copiar (Ctrl+C)' })],
          },
          {
            label: 'Fonte', items: [
              { html: `<select class="rsel" data-cmd="fontSize" title="Tamanho da Fonte">${[8, 9, 10, 11, 12, 14, 16, 18, 20, 24].map((n) => `<option ${((S.style(S.sel.r, S.sel.c) || {}).sz || 10) === n ? 'selected' : ''}>${n}</option>`).join('')}</select>` },
              B('bold', 'Negrito', 'bold', { small: true, tip: 'Negrito (Ctrl+N no Excel em português; aqui Ctrl+B)', on: () => (S.style(S.sel.r, S.sel.c) || {}).b }),
              B('italic', 'Itálico', 'italic', { small: true, tip: 'Itálico (Ctrl+I)', on: () => (S.style(S.sel.r, S.sel.c) || {}).i }),
              B('underline', 'Sublinhado', 'underline', { small: true, tip: 'Sublinhado (Ctrl+S no Excel em português; aqui Ctrl+U)', on: () => (S.style(S.sel.r, S.sel.c) || {}).u }),
              B('borders', 'Bordas', 'border', { small: true, tip: 'Bordas', menu: () => [
                { label: 'Todas as Bordas', onClick: () => S.cmd('borders', 'thin') },
                { label: 'Borda Superior Espessa', onClick: () => S.cmd('borders', 'thick') },
                { label: 'Sem Borda', onClick: () => S.cmd('borders', 'none') }] }),
              B('fillColor', 'Cor de Preenchimento', 'fill', { small: true, palette: true, tip: 'Cor de Preenchimento' }),
              B('fontColor', 'Cor da Fonte', 'fcolor', { small: true, palette: true, tip: 'Cor da Fonte' }),
            ],
          },
          {
            label: 'Alinhamento', items: [
              B('alignL', 'Alinhar à Esquerda', 'aleft', { small: true, run: () => S.cmd('align', 'left') }),
              B('alignC', 'Centralizar', 'acenter', { small: true, run: () => S.cmd('align', 'center') }),
              B('alignR', 'Alinhar à Direita', 'aright', { small: true, run: () => S.cmd('align', 'right') }),
              B('wrap', 'Quebrar Texto Automaticamente', 'wrap', { small: true, on: () => (S.style(S.sel.r, S.sel.c) || {}).wr }),
            ],
          },
          {
            label: 'Número', items: [
              { html: `<select class="rsel wide" data-cmd="numfmt" title="Formato de Número">${[['geral', 'Geral'], ['numero', 'Número'], ['moeda', 'Moeda'], ['data', 'Data Abreviada'], ['hora', 'Hora'], ['pct', 'Porcentagem'], ['texto', 'Texto']].map(([k, l]) => `<option value="${k}" ${curFmtKey() === k ? 'selected' : ''}>${l}</option>`).join('')}</select>` },
              B('cur', 'Formato de Moeda (R$)', 'cur', { small: true, run: () => S.cmd('numfmt', 'moeda') }),
              B('pct', 'Estilo de Porcentagem', 'pct', { small: true, run: () => S.cmd('numfmt', 'pct') }),
              B('thou', 'Separador de Milhares', 'thou', { small: true, run: () => S.cmd('numfmt', 'milhar') }),
              B('decup', 'Aumentar Casas Decimais', 'decup', { small: true, run: () => S.cmd('decimals', 1) }),
              B('decdn', 'Diminuir Casas Decimais', 'decdn', { small: true, run: () => S.cmd('decimals', -1) }),
            ],
          },
          {
            label: 'Estilos', items: [
              B('cfmenu', 'Formatação Condicional', 'cf', { big: true, menu: () => S.cfMenu() }),
              B('table', 'Formatar como Tabela', 'table', { big: true }),
            ],
          },
          {
            label: 'Edição', items: [
              B('autosum', 'AutoSoma', 'sum', { big: true, tip: 'AutoSoma (Alt+=)', menu: () => [
                { label: 'Soma', onClick: () => S.cmd('autosum', 'SOMA') }, { label: 'Média', onClick: () => S.cmd('autosum', 'MÉDIA') },
                { label: 'Contar Números', onClick: () => S.cmd('autosum', 'CONT.NÚM') }, { label: 'Máx', onClick: () => S.cmd('autosum', 'MÁXIMO') },
                { label: 'Mín', onClick: () => S.cmd('autosum', 'MÍNIMO') }, '-', { label: 'Mais Funções...', onClick: () => S.cmd('insertFn') }], splitRun: () => S.cmd('autosum', 'SOMA') }),
              B('fillm', 'Preencher', 'filld', { small: true, menu: () => [{ label: 'Para Baixo', hint: 'Ctrl+D', onClick: () => S.cmd('fillDown') }, { label: 'Para a Direita', hint: 'Ctrl+R', onClick: () => S.cmd('fillRight') }] }),
              B('clearm', 'Limpar', 'eraser', { small: true, menu: () => [{ label: 'Limpar Tudo', onClick: () => S.cmd('clearAll') }, { label: 'Limpar Formatos', onClick: () => S.cmd('clearFormats') }, { label: 'Limpar Conteúdo', onClick: () => S.cmd('clearContents') }] }),
              B('sortm', 'Classificar e Filtrar', 'sort', { small: true, menu: () => [
                { label: 'Classificar de A a Z', icon: 'sortaz', onClick: () => S.cmd('sortAZ') }, { label: 'Classificar de Z a A', icon: 'sortza', onClick: () => S.cmd('sortZA') },
                { label: 'Classificação Personalizada...', onClick: () => S.cmd('sortDialog') }, '-',
                { label: 'Filtro', icon: 'filter', hint: 'Ctrl+Shift+L', onClick: () => S.cmd('filter') }, { label: 'Limpar', icon: 'clearf', onClick: () => S.cmd('clearFilter'), disabled: !S.meta().filter }] }),
            ],
          },
        ],
      },
      {
        id: 'inserir', label: 'Inserir', groups: [
          { label: 'Tabelas', items: [B('pivot', 'Tabela Dinâmica', 'pivot', { big: true }), B('table', 'Tabela', 'table', { big: true, tip: 'Tabela (Ctrl+L). No navegador, Ctrl+T abre uma nova aba.' })] },
          {
            label: 'Gráficos', items: [
              B('chartCol', 'Colunas', 'col', { big: true, menu: () => [{ header: 'Coluna 2D' }, { label: 'Coluna Agrupada', icon: 'col', onClick: () => S.cmd('chart', 'col') }, { label: 'Coluna Empilhada', onClick: () => S.cmd('chart', 'colStack') }] }),
              B('chartLine', 'Linhas', 'line', { big: true, menu: () => [{ header: 'Linha 2D' }, { label: 'Linha', icon: 'line', onClick: () => S.cmd('chart', 'line') }, { label: 'Linha com Marcadores', onClick: () => S.cmd('chart', 'lineMk') }] }),
              B('chartPie', 'Pizza', 'pie', { big: true, run: () => S.cmd('chart', 'pie') }),
              B('chartBar', 'Barras', 'bar', { big: true, run: () => S.cmd('chart', 'bar') }),
              B('chartCombo', 'Combinação', 'combo', { big: true, menu: () => [{ header: 'Gráfico de Combinação' }, { label: 'Coluna Agrupada - Linha', onClick: () => S.cmd('chart', 'combo') }, { label: 'Coluna Agrupada - Linha no Eixo Secundário', onClick: () => S.cmd('chart', 'combo2') }] }),
            ],
          },
          { label: 'Minigráficos', items: [B('sparkLine', 'Linha', 'spark', { big: true, run: () => S.cmd('sparkline', 'line') }), B('sparkCol', 'Coluna', 'sparkcol', { big: true, run: () => S.cmd('sparkline', 'col') })] },
        ],
      },
      {
        id: 'formulas', label: 'Fórmulas', groups: [
          {
            label: 'Biblioteca de Funções', items: [
              B('insertFn', 'Inserir Função', 'fx', { big: true }),
              B('autosum2', 'AutoSoma', 'sum', { big: true, run: () => S.cmd('autosum', 'SOMA') }),
              ...['Lógica', 'Texto', 'Data e Hora', 'Pesquisa e Referência', 'Matemática e Trigonometria', 'Estatística'].map((cat) => B('cat' + cat, cat, null, {
                small: true, menu: () => S.FUNCS.filter((f) => f.cat === cat).map((f) => ({ label: f.n, title: f.d, onClick: () => S.insertFunction(f.n) })),
              })),
            ],
          },
          { label: 'Auditoria de Fórmulas', items: [B('showFormulas', 'Mostrar Fórmulas', 'showf', { big: true, tip: 'Mostrar Fórmulas (Ctrl+`)', on: () => S.showFormulas })] },
        ],
      },
      {
        id: 'dados', label: 'Dados', groups: [
          {
            label: 'Classificar e Filtrar', items: [
              B('sortAZ', 'Classificar de A a Z', 'sortaz', { small: true }), B('sortZA', 'Classificar de Z a A', 'sortza', { small: true }),
              B('sortDialog', 'Classificar', 'sort', { big: true }),
              B('filter', 'Filtro', 'filter', { big: true, tip: 'Filtro (Ctrl+Shift+L)', on: () => !!S.meta().filter }),
              B('clearFilter', 'Limpar', 'clearf', { small: true }),
              B('reapply', 'Reaplicar', 'refresh', { small: true }),
            ],
          },
          {
            label: 'Ferramentas de Dados', items: [
              B('textToCols', 'Texto para Colunas', 'text2col', { big: true }),
              B('flashFill', 'Preenchimento Relâmpago', 'flash', { big: true, tip: 'Preenchimento Relâmpago (Ctrl+E)' }),
              B('removeDup', 'Remover Duplicadas', 'dup', { big: true }),
              B('dataValidation', 'Validação de Dados', 'dv', { big: true }),
            ],
          },
        ],
      },
      {
        id: 'exibir', label: 'Exibir', groups: [
          { label: 'Mostrar', items: [B('gridlines', 'Linhas de Grade', 'grid', { big: true, on: () => S.meta().grid }), B('showFormulas', 'Mostrar Fórmulas', 'showf', { big: true, on: () => S.showFormulas })] },
          { label: 'Zoom', items: [B('zoomOut', 'Reduzir', 'zoomout', { big: true, run: () => S.cmd('zoom', -0.1) }), B('zoomIn', 'Ampliar', 'zoomin', { big: true, run: () => S.cmd('zoom', 0.1) })] },
          { label: 'Janela', items: [B('freeze', 'Congelar Painéis', 'freeze', { big: true, menu: () => [{ label: 'Congelar Painéis (acima da célula ativa)', onClick: () => S.cmd('freezeHere') }, { label: 'Congelar Linha Superior', onClick: () => S.cmd('freezeTop') }, { label: 'Descongelar Painéis', onClick: () => S.cmd('unfreeze') }] })] },
        ],
      },
    ];
    // guias contextuais
    const t = SEL_TABLE();
    if (t) tabs.push({
      id: 'tabela', label: 'Design da Tabela', ctx: true, groups: [
        { label: 'Propriedades', items: [{ html: `<div class="tname">Nome da Tabela:<br><b>${esc(t.name)}</b></div>` }] },
        {
          label: 'Opções de Estilo de Tabela', items: [
            { html: `<label class="rchk"><input type="checkbox" data-topt="header" ${t.header !== false ? 'checked' : ''}> Linha de Cabeçalho</label><label class="rchk"><input type="checkbox" data-topt="totals" ${t.totals ? 'checked' : ''}> Linha de Totais</label><label class="rchk"><input type="checkbox" data-topt="banded" ${t.banded !== false ? 'checked' : ''}> Linhas em Tiras</label><label class="rchk"><input type="checkbox" data-topt="filterBtn" ${t.filterBtn !== false ? 'checked' : ''}> Botão de Filtro</label>` },
          ],
        },
        { label: 'Ferramentas', items: [B('tableToRange', 'Converter em Intervalo', 'grid', { big: true })] },
      ],
    });
    if (S.selectedChart) tabs.push({
      id: 'grafico', label: 'Gráfico', ctx: true, groups: [
        { label: 'Layouts de Gráfico', items: [B('chartElements', 'Elementos do Gráfico', 'chartel', { big: true, run: () => S.chartElementsMenu(document.querySelector('[data-id=chartElements]')) })] },
        { label: 'Tipo', items: [B('chartType', 'Alterar Tipo de Gráfico', 'col', { big: true, menu: () => S.chartTypeMenu() })] },
        { label: 'Excluir', items: [B('chartDelete', 'Excluir Gráfico', 'trash', { big: true, run: () => S.deleteChart(S.selectedChart) })] },
      ],
    });
    if (S.meta().pivot) tabs.push({
      id: 'pivot', label: 'Tabela Dinâmica', ctx: true, groups: [
        { label: 'Dados', items: [B('pivotRefresh', 'Atualizar', 'refresh', { big: true, tip: 'Atualizar (Alt+F5)' })] },
        { label: 'Mostrar', items: [B('pivotPane', 'Lista de Campos', 'pivot', { big: true })] },
      ],
    });
    return tabs;
  }
  function curFmtKey() {
    const nf = (S.style(S.sel.r, S.sel.c) || {}).nf;
    if (!nf) return 'geral';
    if (/R\$/.test(nf)) return 'moeda';
    if (/%/.test(nf)) return 'pct';
    if (/^h/.test(nf)) return 'hora';
    if (/[dy]/.test(nf)) return 'data';
    if (nf === '@') return 'texto';
    return 'numero';
  }

  S.activeTab = 'inicio';
  S.renderRibbon = () => {
    const tabs = ribbonDef();
    if (!tabs.find((t) => t.id === S.activeTab)) S.activeTab = S._prevTab && tabs.find((t) => t.id === S._prevTab) ? S._prevTab : 'inicio';
    const tabsEl = $('rtabs');
    tabsEl.innerHTML = tabs.map((t) => `<button class="rtab${t.id === S.activeTab ? ' on' : ''}${t.ctx ? ' ctx' : ''}${t.id === 'arquivo' ? ' file' : ''}" data-tab="${t.id}">${esc(t.label)}</button>`).join('');
    const tab = tabs.find((t) => t.id === S.activeTab);
    const body = $('rbody');
    let html = '';
    for (const g of tab.groups || []) {
      html += '<div class="rgrp"><div class="ritems">';
      let smalls = [];
      const flush = () => { if (smalls.length) { html += `<div class="rcol${smalls.length > 3 ? ' wrap' : ''}">${smalls.join('')}</div>`; smalls = []; } };
      for (const it of g.items) {
        if (it.html) { flush(); html += `<div class="rhtml">${it.html}</div>`; continue; }
        const on = it.on && it.on();
        const lab = esc(it.label);
        const pal = it.palette ? `<span class="swb" style="background:#${(S.lastColor && S.lastColor[it.id]) || (it.id === 'fillColor' ? 'FFFF00' : 'C00000')}"></span>` : '';
        const dd = it.menu || it.palette ? '<span class="dd">▾</span>' : '';
        if (it.big) {
          flush();
          html += `<button class="rb big${on ? ' on' : ''}" data-id="${it.id}" ${it.menu || it.palette ? 'data-menu="1"' : ''} title="${esc(it.tip || it.label)}">${it.ic ? icon(it.ic, 26) : ''}<span>${lab}${dd}</span></button>`;
        } else {
          smalls.push(`<button class="rb sm${on ? ' on' : ''}${it.ic ? '' : ' txt'}" data-id="${it.id}" ${it.menu || it.palette ? 'data-menu="1"' : ''} title="${esc(it.tip || it.label)}">${it.ic ? icon(it.ic, 18) : ''}${pal}${!it.ic ? `<span>${lab}</span>` : ''}${dd}</button>`);
        }
      }
      flush();
      html += `</div><div class="rglab">${esc(g.label)}</div></div>`;
    }
    body.innerHTML = html;
    body.hidden = S.activeTab === 'arquivo';
    S._ribbon = tabs;
  };
  function findItem(id) {
    for (const t of S._ribbon) for (const g of t.groups || []) for (const it of g.items) if (it.id === id) return it;
    return null;
  }
  /* recolher a faixa de opções, como no Excel (Ctrl+F1): sobra mais tela para a planilha */
  const recolher = (sim) => {
    const b = $('recolhe');
    $('app').classList.toggle('compacta', sim);
    b.textContent = sim ? '▾' : '▴';
    b.title = sim ? 'Mostrar a faixa de opções (Ctrl+F1)' : 'Recolher a faixa de opções (Ctrl+F1)';
    b.setAttribute('aria-label', b.title); b.setAttribute('aria-expanded', !sim);
  };
  S.initRibbon = () => {
    recolher(false);
    const alternar = () => recolher(!$('app').classList.contains('compacta'));
    $('recolhe').addEventListener('mousedown', (ev) => ev.preventDefault()); // não tira o foco da célula
    $('recolhe').onclick = alternar;
    document.addEventListener('keydown', (ev) => { if (ev.key === 'F1' && ev.ctrlKey) { ev.preventDefault(); ev.stopPropagation(); alternar(); } }, true);
    $('rtabs').addEventListener('click', (ev) => {
      const b = ev.target.closest('.rtab');
      if (!b) return;
      if (b.dataset.tab === 'arquivo') { S.fileMenu(b); return; }
      recolher(false);
      S.activeTab = b.dataset.tab; if (!['tabela', 'grafico', 'pivot'].includes(b.dataset.tab)) S._prevTab = b.dataset.tab;
      S.renderRibbon();
    });
    $('rbody').addEventListener('mousedown', (ev) => { if (ev.target.closest('.rb')) ev.preventDefault(); });
    $('rbody').addEventListener('click', (ev) => {
      const b = ev.target.closest('.rb');
      if (!b) return;
      const it = findItem(b.dataset.id);
      if (!it) return;
      if (it.palette) {
        if (ev.target.closest('.dd')) palette(it.id, b); else { const c = (S.lastColor && S.lastColor[it.id]) || (it.id === 'fillColor' ? 'FFFF00' : 'C00000'); S.cmd(it.id, c); }
        return;
      }
      if (it.menu && !(it.splitRun && !ev.target.closest('.dd'))) { S.menu(b, it.menu()); return; }
      if (it.splitRun) { it.splitRun(); return; }
      if (it.run) it.run(); else S.cmd(it.id);
    });
    $('rbody').addEventListener('change', (ev) => {
      const s = ev.target.closest('[data-cmd]');
      if (s) { S.cmd(s.dataset.cmd, s.value); return; }
      const t = ev.target.closest('[data-topt]');
      if (t) S.cmd('tableOpt', t.dataset.topt, t.checked);
    });
    S.on('selection', () => { clearTimeout(S._rr); S._rr = setTimeout(() => { const ctx = !!SEL_TABLE(); if (ctx !== S._lastCtx || S.activeTab === 'inicio' || S.activeTab === 'tabela') { S._lastCtx = ctx; S.renderRibbon(); } }, 60); });
  };

  S.recomecarAula = () => {
    const outra = S.aula === '1' ? '2' : '1';
    S.dialog({
      title: `Recomeçar a Aula ${S.aula}?`,
      body: `<div class="alert">Tudo o que você fez na <b>Aula ${S.aula}</b> será apagado deste navegador: respostas, progresso e nome.<br><br><b>Não dá para desfazer.</b> A Aula ${outra} não muda.</div>`,
      buttons: [{ label: 'Apagar e recomeçar', primary: true, onClick: () => { S.resetAll(); S.toast(`A Aula ${S.aula} voltou ao início.`); } }, { label: 'Cancelar', focus: true }], // foco em Cancelar: um Enter sem querer não apaga nada
    });
  };
  S.fileMenu = (anchor) => {
    S.menu(anchor, [
      { label: 'Recomeçar esta aula do zero', icon: 'reset', onClick: S.recomecarAula },
      '-',
      { label: S.aula === '1' ? 'Ir para a Aula 2' : 'Ir para a Aula 1', onClick: () => { location.href = `?aula=${S.aula === '1' ? '2' : '1'}`; } },
      { label: 'Voltar para o site do curso', icon: 'home', onClick: () => { location.href = '../'; } },
      '-',
      { label: 'Sobre o simulador', onClick: () => S.alert('Simulador de Planilhas · WBarreto\n\nImita o Excel para a Web, com funções em português e separador ; (ponto e vírgula).\nSeu trabalho fica salvo neste navegador, neste computador. Em outro computador ou em janela anônima, você começa do zero.\n\nProjeto independente, sem vínculo com a Microsoft. Excel é marca da Microsoft.\n\nSoftware livre sob a licença GPLv3, sem garantia. Motor de fórmulas: HyperFormula 3.5.0 (GPLv3). Gráficos: Chart.js (MIT).\nLicenças e código-fonte: github.com/professor-wagner-barreto/excel', 'Sobre') },
    ]);
  };

  // ---------- abas das planilhas ----------
  S.renderTabs = () => {
    const el = $('tabs');
    el.innerHTML = S.book.sheets.map((m, i) => (m.state !== 'visible' ? '' : `<button class="stab${i === S.cur ? ' on' : ''}" data-i="${i}">${esc(m.name)}</button>`)).join('');
    const on = el.querySelector('.on');
    if (on && !S._tabScrolled) { on.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  };
  S.switchSheet = (i) => {
    if (S.edit && S.edit.point) { // apontando em outra aba
      S.cur = i; S.renderAll(); return;
    }
    if (S.edit && !S.commitEdit()) return;
    S.meta().sel = JSON.parse(JSON.stringify(S.sel));
    S.cur = i;
    S.nrows0 = 0;
    const m = S.meta();
    S.sel = m.sel || { r: m.frz.r || 0, c: 0, rng: { r1: m.frz.r || 0, c1: 0, r2: m.frz.r || 0, c2: 0 } };
    S.selectedChart = null;
    S.renderAll();
    $('scroller').scrollTop = 0; $('scroller').scrollLeft = 0;
    S.scrollTo(S.sel.r, S.sel.c);
    S.updateBar();
    S.renderRibbon();
    S.save();
    S.emit('sheet');
  };
  S.initTabs = () => {
    $('tabs').addEventListener('mousedown', (ev) => { const b = ev.target.closest('.stab'); if (b) { ev.preventDefault(); S.switchSheet(+b.dataset.i); } });
    $('tabs').addEventListener('contextmenu', (ev) => {
      const b = ev.target.closest('.stab'); if (!b) return;
      ev.preventDefault();
      const i = +b.dataset.i, m = S.book.sheets[i];
      S.menu({ x: ev.clientX, y: ev.clientY - 90 }, [
        { label: 'Renomear', disabled: !m.userSheet, onClick: () => renameSheet(i), title: m.userSheet ? '' : 'As abas da aula não podem ser renomeadas: a correção depende dos nomes.' },
        { label: 'Excluir', disabled: !m.userSheet, onClick: () => deleteSheet(i) },
      ]);
    });
    $('tab-prev').onclick = () => { $('tabs').scrollBy({ left: -200, behavior: 'smooth' }); };
    $('tab-next').onclick = () => { $('tabs').scrollBy({ left: 200, behavior: 'smooth' }); };
    $('tab-add').onclick = () => S.addSheet();
  };
  S.addSheet = (before) => {
    let n = 1;
    while (S.book.sheets.some((m) => m.name === 'Planilha' + n)) n++;
    const name = 'Planilha' + n;
    const idx = before !== undefined ? before : S.book.sheets.findIndex((m) => m.state !== 'visible' && m.name === 'Chave');
    const pos = idx >= 0 ? idx : S.book.sheets.length;
    S.mutate(() => {
      const content = {};
      for (const m of S.book.sheets) content[m.name] = S.hf.getSheetSerialized(S.hf.getSheetId(m.name));
      const meta = { name, state: 'visible', grid: true, frz: { r: 0, c: 0 }, colW: {}, rowH: {}, st: {}, dv: [], cf: [], hidden: [], filter: null, tables: [], charts: [], sparks: [], pivot: null, userSheet: true };
      S.book.sheets.splice(pos, 0, meta);
      content[name] = [[]];
      S.buildHF(content);
      S.cur = pos;
      S.sel = { r: 0, c: 0, rng: { r1: 0, c1: 0, r2: 0, c2: 0 } };
    }, { batch: false });
    return pos;
  };
  function renameSheet(i) {
    const m = S.book.sheets[i];
    S.dialog({
      title: 'Renomear Planilha', width: 340, body: `<label>Nome:<input id="rn" value="${esc(m.name)}" maxlength="31"></label>`,
      buttons: [{ label: 'OK', primary: true, onClick: (d) => {
        const v = d.querySelector('#rn').value.trim();
        if (!v || /[\\/?*[\]:]/.test(v) || S.book.sheets.some((x, k) => k !== i && x.name.toLowerCase() === v.toLowerCase())) { S.toast('Nome inválido ou já usado.'); return false; }
        S.mutate(() => { S.hf.renameSheet(S.hf.getSheetId(m.name), v); m.name = v; }, { batch: false });
      } }, { label: 'Cancelar' }],
    });
  }
  function deleteSheet(i) {
    S.confirm(`Excluir a planilha "${S.book.sheets[i].name}"?`, 'Excluir', () => {
      S.mutate(() => {
        S.hf.removeSheet(S.hf.getSheetId(S.book.sheets[i].name));
        S.book.sheets.splice(i, 1);
        const content = {};
        for (const m of S.book.sheets) content[m.name] = S.hf.getSheetSerialized(S.hf.getSheetId(m.name));
        S.buildHF(content);
        S.cur = Math.max(0, Math.min(i, S.book.sheets.length - 1));
        while (S.book.sheets[S.cur].state !== 'visible') S.cur--;
      }, { batch: false });
    }, 'Excluir');
  }

  // ---------- menu do botão direito ----------
  S.contextMenu = (x, y) => {
    const items = [
      { label: 'Recortar', icon: 'cut', hint: 'Ctrl+X', onClick: () => S.cmd('cut') },
      { label: 'Copiar', icon: 'copy', hint: 'Ctrl+C', onClick: () => S.cmd('copy') },
      { label: 'Colar', icon: 'paste', hint: 'Ctrl+V', onClick: () => S.cmd('paste'), disabled: !S.clip },
      { label: 'Colar Valores', onClick: () => S.cmd('pasteValues'), disabled: !S.clip },
      { label: 'Colar Especial...', onClick: () => S.cmd('pasteSpecial'), disabled: !S.clip, hint: 'Ctrl+Alt+V' },
      '-',
      { label: 'Limpar Conteúdo', icon: 'eraser', onClick: () => S.cmd('clearContents') },
      {
        label: 'Classificar', icon: 'sort', sub: [
          { label: 'Classificar de A a Z', icon: 'sortaz', onClick: () => S.cmd('sortAZ') },
          { label: 'Classificar de Z a A', icon: 'sortza', onClick: () => S.cmd('sortZA') },
          { label: 'Classificação Personalizada...', onClick: () => S.cmd('sortDialog') },
        ],
      },
      { label: 'Filtrar', icon: 'filter', sub: [{ label: 'Filtrar pelo Valor da Célula Selecionada', onClick: () => S.cmd('filterByCell') }, { label: 'Limpar Filtro', onClick: () => S.cmd('clearFilter') }] },
    ];
    if (S.meta().pivot && S.inPivot && S.inPivot(S.sel.r, S.sel.c)) {
      items.push('-', { label: 'Classificar valores do Maior para o Menor', onClick: () => S.cmd('pivotSortValues', 'desc') }, { label: 'Classificar valores do Menor para o Maior', onClick: () => S.cmd('pivotSortValues', 'asc') }, { label: 'Atualizar', icon: 'refresh', onClick: () => S.cmd('pivotRefresh') });
    }
    if (S.dvAt && S.dvAt(S.sel.r, S.sel.c)) items.push('-', { label: 'Escolher na Lista Suspensa...', hint: 'Alt+↓', onClick: () => S.openDVList() });
    S.menu({ x, y }, items);
  };
})();
