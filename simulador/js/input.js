/* Simulador · mouse, teclado, edição de células, apontar referências, área de transferência e alça de preenchimento. */
(function () {
  'use strict';
  const S = window.S, E = window.SimEngine;
  const $ = (id) => document.getElementById(id);

  function cellFromEvent(ev) {
    const td = ev.target.closest && ev.target.closest('#grid td');
    if (!td) return null;
    return { r: +td.parentNode.dataset.r, c: td.cellIndex - 1 };
  }
  function cellFromPoint(x, y) {
    const el = document.elementFromPoint(x, y);
    if (!el) return null;
    const td = el.closest && el.closest('#grid td');
    if (td) return { r: +td.parentNode.dataset.r, c: td.cellIndex - 1 };
    const th = el.closest && el.closest('#grid th');
    if (th && th.dataset.hc) return { r: null, c: +th.dataset.hc };
    if (th && th.dataset.hr) return { r: +th.dataset.hr, c: null };
    return null;
  }
  S.cellFromPoint = cellFromPoint;

  // ======================= edição =======================
  const ed = () => $('editor');
  const fbar = () => $('fbar');
  S.isEditing = () => !!S.edit;

  S.startEdit = (mode, text) => {
    if (S.edit) return;
    const { r, c } = S.sel;
    const m = S.meta();
    if (S.cellLocked && S.cellLocked(r, c)) return;
    const initial = text !== undefined ? text : S.barText(r, c);
    S.edit = { r, c, mode, orig: S.barText(r, c), point: null, sheet: S.cur };
    const el = ed();
    const st = S.style(r, c) || {};
    const rc = S.cellRect(r, c);
    el.value = initial;
    el.style.display = 'block';
    el.style.left = rc.x + 'px'; el.style.top = rc.y + 'px';
    el.style.minWidth = rc.w + 'px'; el.style.width = rc.w + 'px'; el.style.minHeight = rc.h + 'px'; el.style.height = rc.h + 'px';
    el.style.fontWeight = st.b ? '700' : '400';
    el.style.fontStyle = st.i ? 'italic' : 'normal';
    el.style.fontSize = st.sz ? (st.sz * 4 / 3).toFixed(1) + 'px' : '13.3px';
    el.style.background = st.bg ? '#' + st.bg : '#fff';
    el.style.color = st.fc ? '#' + st.fc : '#000';
    el.style.whiteSpace = st.wr ? 'pre-wrap' : 'pre';
    el.dataset.wrap = st.wr ? '1' : '';
    el.dataset.cellw = rc.w;
    fbar().value = initial;
    $('fx-cancel').hidden = false; $('fx-ok').hidden = false;
    $('fillh').style.display = 'none';
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
    autoGrow();
    paintRefs();
    S.emit('editstart');
    S.setMode(mode === 'edit' ? 'Editar' : 'Inserir');
  };
  function autoGrow() {
    const el = ed();
    if (!el || !S.edit) return;
    const cw = +el.dataset.cellw;
    if (el.dataset.wrap) { el.style.height = 'auto'; el.style.height = Math.max(el.scrollHeight, parseFloat(el.style.minHeight)) + 'px'; return; }
    const meas = $('measure');
    meas.style.font = getComputedStyle(el).font;
    const lines = el.value.split('\n');
    let w = 0;
    for (const ln of lines) { meas.textContent = ln || ' '; w = Math.max(w, meas.offsetWidth); }
    el.style.width = Math.max(cw, Math.min(w + 18, 900)) + 'px';
    el.style.height = Math.max(parseFloat(el.style.minHeight), lines.length * 18 + 4) + 'px';
  }
  S.endEditUI = () => {
    const el = ed();
    paintPoint(null);
    el.style.display = 'none';
    el.value = '';
    $('fx-cancel').hidden = true; $('fx-ok').hidden = true;
    hideAC();
    S.edit = null;
    paintRefs();
    S.setMode('Pronto');
    S.updateBar();
    focusKb();
  };
  S.cancelEdit = () => { if (!S.edit) return; S.endEditUI(); S.paintSel(); };
  /* confirma; dr/dc = para onde mover depois. Retorna false se houve erro. */
  S.commitEdit = (dr = 0, dc = 0, opts = {}) => {
    if (!S.edit) return true;
    const { r, c } = S.edit;
    let text = ed().value;
    if (S.edit.sheet !== S.cur) { S.cur = S.edit.sheet; }
    if (text === S.edit.orig && (!opts.fillSel || S.isCheck(r, c))) { S.endEditUI(); S.moveAfter(dr, dc); return true; }
    if (S.edit.auto && text.toLowerCase() === S.edit.auto.toLowerCase()) text = S.edit.auto; // aceita a sugestão da coluna
    const entry = (S.style(r, c) || {}).nf === '@' ? { kind: 'text' } : E.parseEntry(text);
    if (entry.kind === 'formula') {
      text = E.tidy(entry.value);
      const f = E.toEngine(text);
      const invalid = !S.hf.validateFormula(f);
      if (invalid || E.unknownNames(text).length) {
        const fix = E.suggest(text);
        if (fix && S.hf.validateFormula(E.toEngine(fix)) && !E.unknownNames(fix).length) {
          S.confirm('Há um erro na fórmula que você digitou. Quer aceitar a correção abaixo?\n\n' + fix, 'Fórmula', () => {
            setTimeout(() => { if (!S.edit) return; ed().value = fbar().value = fix; S.commitEdit(dr, dc, opts); }, 0);
          }, 'Sim', 'Não');
          return false;
        }
      }
      if (invalid) { S.alert(S.formulaProblem(text), 'Fórmula'); return false; }
    } else {
      const dvErr = S.checkDV ? S.checkDV(r, c, text) : null; // validação de dados (lista)
      if (dvErr) { S.alert(dvErr, 'Validação de dados'); return false; }
    }
    const isF = entry.kind === 'formula';
    const target = opts.fillSel ? S.sel.rng : null;
    S.endEditUI();
    S.mutate(() => {
      if (target) {
        for (let rr = target.r1; rr <= target.r2; rr++) for (let cc = target.c1; cc <= target.c2; cc++) {
          if (rr === r && cc === c) S.applyInput(rr, cc, text);
        }
        // Ctrl+Enter: mesma entrada em todas as células (fórmulas se ajustam)
        S.applyInput(r, c, text);
        if (isF) {
          S.hf.copy({ start: S.at(r, c), end: S.at(r, c) });
          for (let rr = target.r1; rr <= target.r2; rr++) for (let cc = target.c1; cc <= target.c2; cc++) if (rr !== r || cc !== c) S.hf.paste(S.at(rr, cc));
        } else {
          for (let rr = target.r1; rr <= target.r2; rr++) for (let cc = target.c1; cc <= target.c2; cc++) if (rr !== r || cc !== c) S.applyInput(rr, cc, text);
        }
      } else {
        const err = S.applyInput(r, c, text);
        if (err) throw new Error(err);
        if (isF && S.afterCellInput) S.afterCellInput(r, c, text);
      }
    });
    if (isF) explainResult(r, c, text);
    else if (entry.kind === 'text' && /^\s*[+-]?\d+\.\d+\s*$/.test(text)) S.toast(`${text.trim()} ficou como texto. Para casas decimais, use vírgula: ${text.trim().replace('.', ',')}`, 6000);
    if (!target) S.moveAfter(dr, dc);
    else S.paintSel();
    return true;
  };
  /* avisos que ajudam quando a fórmula é aceita mas dá erro */
  function explainResult(r, c, text) {
    const v = S.val(r, c);
    if (!v || typeof v !== 'object') return;
    if (v.type === 'CYCLE') {
      S.alert('Esta fórmula faz referência à própria célula ' + S.addr(r, c) + ', direta ou indiretamente (referência circular), e não pode ser calculada.\n\nTire ' + S.addr(r, c) + ' da fórmula ou escreva a fórmula em outra célula.', 'Referência circular');
    } else if (v.type === 'NAME') { const h = E.nameHint(text); if (h) S.toast(h, 7000); }
  }
  S.moveAfter = (dr, dc) => {
    if (!dr && !dc) { S.paintSel(); S.updateBar(); return; }
    const g = S.sel.rng;
    const multi = g.r1 !== g.r2 || g.c1 !== g.c2;
    if (multi) { // dentro da seleção, como no Excel
      let { r, c } = S.sel;
      if (dr) { r += dr; if (r > g.r2) { r = g.r1; c = c + 1 > g.c2 ? g.c1 : c + 1; } if (r < g.r1) { r = g.r2; c = c - 1 < g.c1 ? g.c2 : c - 1; } }
      if (dc) { c += dc; if (c > g.c2) { c = g.c1; r = r + 1 > g.r2 ? g.r1 : r + 1; } if (c < g.c1) { c = g.c2; r = r - 1 < g.r1 ? g.r2 : r - 1; } }
      S.sel.r = r; S.sel.c = c; S.paintSel(); S.updateBar(); return;
    }
    // Tab, Tab, Enter: volta para a coluna em que a sequência de Tab começou
    const tab = S._tab && S._tab.r === S.sel.r && S._tab.c === S.sel.c && S._tab.sheet === S.cur ? S._tab : null;
    let r = S.sel.r + dr, c = S.sel.c + dc;
    if (dr) r = S.visibleRow(r, dr > 0 ? 1 : -1);
    if (dr > 0 && tab) c = tab.c0;
    const c0 = tab ? tab.c0 : S.sel.c;
    S.select(Math.max(0, r), Math.max(0, c));
    S._tab = dc > 0 ? { sheet: S.cur, r: S.sel.r, c: S.sel.c, c0 } : null;
    S.updateBar();
  };

  // ---------- apontar referências durante a edição de fórmula ----------
  // "+", "-" e "@" também começam uma fórmula, como no Excel
  const isFormulaText = (t) => /^\s*[=+\-@]/.test(t) && !(S.edit && (S.style(S.edit.r, S.edit.c) || {}).nf === '@');
  function canPoint() {
    if (!S.edit) return false;
    const el = ed();
    const t = el.value;
    if (!isFormulaText(t)) return false;
    const pos = el.selectionStart;
    if (S.edit.point && pos === S.edit.point.end) return true;
    const before = t.slice(0, pos).replace(/\s+$/, '');
    if ((before.replace(/""/g, '').match(/"/g) || []).length % 2) return false; // dentro de um texto
    return /[=(;+\-*/^&<>:]$/.test(before);
  }
  S.canPoint = canPoint;
  function insertPoint(g, sheetIdx) {
    const el = ed();
    const t = el.value;
    let ref = S.rngText(g);
    if (sheetIdx !== undefined && sheetIdx !== S.edit.sheet) {
      const n = S.book.sheets[sheetIdx].name;
      ref = (/^[A-Za-z_][A-Za-z0-9_]*$/.test(n) ? n : `'${n.replace(/'/g, "''")}'`) + '!' + ref;
    }
    let start = el.selectionStart, end = el.selectionEnd;
    if (S.edit.point && S.edit.point.end === start) start = S.edit.point.start;
    el.value = t.slice(0, start) + ref + t.slice(end);
    S.edit.point = { start, end: start + ref.length, g, anchor: S.edit.point && S.edit.point.anchor || { r: g.r1, c: g.c1 } };
    el.setSelectionRange(start + ref.length, start + ref.length);
    fbar().value = el.value;
    autoGrow();
    S.setMode('Apontar');
    paintPoint(g);
    paintRefs();
  }
  function paintPoint(g) {
    const pb = $('pointbox');
    const rc = g && S.rngRect(g);
    if (!rc) { pb.style.display = 'none'; return; }
    Object.assign(pb.style, { display: 'block', left: rc.x - 1 + 'px', top: rc.y - 1 + 'px', width: rc.w + 1 + 'px', height: rc.h + 1 + 'px' });
  }
  S.paintPoint = paintPoint;
  // cada referência da fórmula em edição ganha um contorno colorido na grade
  const REF_CORES = ['#1f6fd1', '#c0392b', '#7b3fb5', '#15803d', '#b8580b', '#0e7490', '#be185d'];
  function paintRefs() {
    let box = $('refboxes');
    if (!box) { box = document.createElement('div'); box.id = 'refboxes'; $('pointbox').before(box); }
    box.textContent = '';
    if (!S.edit || !isFormulaText(ed().value)) return;
    const cores = new Map();
    for (const f of E.refs(ed().value)) {
      const key = ((f.sheet || '') + '!' + f.a + ':' + (f.b || f.a)).replace(/\$/g, '').toUpperCase();
      if (!cores.has(key)) cores.set(key, REF_CORES[cores.size % REF_CORES.length]);
      const nome = f.sheet || S.book.sheets[S.edit.sheet].name;
      if (nome.toLowerCase() !== S.meta().name.toLowerCase()) continue;
      const g = S.parseRange(f.a + (f.b ? ':' + f.b : ''));
      const rc = g && S.rngRect(g);
      if (!rc) continue;
      const d = document.createElement('div');
      Object.assign(d.style, { left: rc.x - 1 + 'px', top: rc.y - 1 + 'px', width: rc.w + 1 + 'px', height: rc.h + 1 + 'px', borderColor: cores.get(key), background: cores.get(key) + '14' });
      box.appendChild(d);
    }
  }
  S.on('render', () => { if (S.edit) paintRefs(); });

  // ---------- autocompletar funções e dica de sintaxe ----------
  let ac = { items: [], idx: 0, token: '', start: 0 };
  const campo = () => (document.activeElement === fbar() ? fbar() : ed());
  function hideAC() { $('ac').style.display = 'none'; ac.items = []; $('fhint').style.display = 'none'; }
  function updateAC() {
    const el = ed();
    const t = el.value, pos = el.selectionStart;
    if (!isFormulaText(t)) { hideAC(); return; }
    const before = t.slice(0, pos);
    const quotes = (before.match(/"/g) || []).length;
    const m = /(^|[=(;+\-*/^&<>:\s@])([A-Za-zÀ-úÇç][A-Za-zÀ-úÇç0-9.]*)$/.exec(before);
    const box = $('ac');
    if (m && quotes % 2 === 0 && !/^[A-Za-z]{1,3}\d+$/.test(m[2])) {
      const tok = m[2].toUpperCase();
      const strip = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const items = S.FUNCS.filter((f) => strip(f.n).startsWith(strip(tok))).slice(0, 10);
      if (items.length) {
        ac = { items, idx: 0, token: m[2], start: pos - m[2].length };
        box.innerHTML = items.map((f, k) => `<div class="aci${k === 0 ? ' on' : ''}" data-k="${k}"><b>${f.n}</b><span>${S.esc(f.d)}</span></div>`).join('');
        const r = campo().getBoundingClientRect();
        Object.assign(box.style, { display: 'block', left: r.left + 'px', top: r.bottom + 2 + 'px' });
        $('fhint').style.display = 'none';
        return;
      }
    }
    box.style.display = 'none'; ac.items = [];
    // dica de argumentos
    let depth = 0, k = pos - 1, argn = 0, inq = false;
    for (; k >= 0; k--) {
      const ch = t[k];
      if (ch === '"') inq = !inq;
      if (inq) continue;
      if (ch === ')') depth++;
      else if (ch === '(') { if (depth === 0) break; depth--; }
      else if (ch === ';' && depth === 0) argn++;
    }
    const hint = $('fhint');
    if (k > 0) {
      const nm = /([A-Za-zÀ-úÇç][A-Za-zÀ-úÇç0-9.]*)$/.exec(t.slice(0, k));
      const f = nm && S.FUNCS.find((x) => x.n === nm[1].toUpperCase());
      if (f && f.a) {
        const args = f.a.split(';').map((a, i) => (i === Math.min(argn, f.a.split(';').length - 1) ? `<b>${S.esc(a.trim())}</b>` : S.esc(a.trim())));
        hint.innerHTML = `${f.n}(${args.join('; ')})`;
        const r = campo().getBoundingClientRect();
        Object.assign(hint.style, { display: 'block', left: r.left + 'px', top: r.bottom + 2 + 'px' });
        return;
      }
    }
    hint.style.display = 'none';
  }
  function acceptAC(k = ac.idx) {
    const f = ac.items[k];
    if (!f) return;
    const el = ed();
    const t = el.value;
    const end = el.selectionStart;
    el.value = t.slice(0, ac.start) + f.n + '(' + t.slice(end);
    const p = ac.start + f.n.length + 1;
    el.setSelectionRange(p, p);
    fbar().value = el.value;
    fbar().setSelectionRange(p, p);
    hideAC(); updateAC(); autoGrow();
  }
  S.insertFunction = (name) => {
    if (!S.edit) S.startEdit('enter', '=');
    const el = ed();
    const t = el.value;
    const pos = el.selectionStart;
    const ins = (t === '' ? '=' : '') + name + '(';
    el.value = t.slice(0, pos) + ins + t.slice(pos);
    el.setSelectionRange(pos + ins.length, pos + ins.length);
    fbar().value = el.value;
    el.focus(); updateAC(); autoGrow();
  };

  // F4: alterna $ na referência sob o cursor
  function toggleAbs(el) {
    const t = el.value, pos = el.selectionStart;
    const re = /(\$?)([A-Za-z]{1,3})(\$?)(\d+)/g;
    let m;
    while ((m = re.exec(t))) {
      const s = m.index, e = s + m[0].length;
      if (pos >= s && pos <= e) {
        const prev = t[s - 1] || '';
        if (/[A-Za-z0-9_.]/.test(prev)) continue;
        const state = (m[1] ? 2 : 0) + (m[3] ? 1 : 0); // 3=$A$1 → 1=A$1 → 2=$A1 → 0=A1 → 3
        const next = { 0: 3, 3: 1, 1: 2, 2: 0 }[state];
        const rep = (next & 2 ? '$' : '') + m[2] + (next & 1 ? '$' : '') + m[4];
        el.value = t.slice(0, s) + rep + t.slice(e);
        el.setSelectionRange(s + rep.length, s + rep.length);
        fbar().value = el.value;
        return;
      }
    }
  }

  function acKey(ev) { // setas e Tab na lista de funções; true se a tecla foi usada
    const key = ev.key;
    if (ac.items.length && $('ac').style.display === 'block') {
      if (key === 'ArrowDown' || key === 'ArrowUp') {
        ev.preventDefault();
        ac.idx = (ac.idx + (key === 'ArrowDown' ? 1 : -1) + ac.items.length) % ac.items.length;
        [...$('ac').children].forEach((d, k) => d.classList.toggle('on', k === ac.idx));
        return true;
      }
      if (key === 'Tab') { ev.preventDefault(); acceptAC(); return true; }
    }
    return false;
  }
  function editorKey(ev) {
    const el = ev.target;
    const key = ev.key;
    if (acKey(ev)) return;
    if (key === 'Enter' && ev.altKey) { // quebra de linha na célula
      ev.preventDefault();
      const p = el.selectionStart; el.value = el.value.slice(0, p) + '\n' + el.value.slice(el.selectionEnd);
      el.setSelectionRange(p + 1, p + 1); syncFromEditor(); return;
    }
    if (key === 'Enter') {
      ev.preventDefault();
      if (ev.ctrlKey) { S.commitEdit(0, 0, { fillSel: true }); return; }
      S.commitEdit(ev.shiftKey ? -1 : 1, 0); return;
    }
    if (key === 'Tab') { ev.preventDefault(); S.commitEdit(0, ev.shiftKey ? -1 : 1); return; }
    if (key === 'Escape') { ev.preventDefault(); S.cancelEdit(); return; }
    if (key === 'F4') { ev.preventDefault(); toggleAbs(el); return; }
    if (key === 'F2') { ev.preventDefault(); S.edit.mode = S.edit.mode === 'edit' ? 'enter' : 'edit'; S.setMode(S.edit.mode === 'edit' ? 'Editar' : 'Inserir'); return; }
    const arrows = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    if (arrows[key] && S.edit.mode === 'enter' && el === ed()) {
      ev.preventDefault();
      const [dr, dc] = arrows[key];
      if (canPoint()) { // seta aponta uma referência
        const p = S.edit.point;
        let base = p ? (ev.shiftKey ? { r: p.g.r2, c: p.g.c2 } : { r: p.g.r1, c: p.g.c1 }) : { r: S.edit.r, c: S.edit.c };
        const nr = Math.max(0, base.r + dr), nc = Math.max(0, base.c + dc);
        const g = ev.shiftKey && p ? S.norm({ r1: p.anchor.r, c1: p.anchor.c, r2: nr, c2: nc }) : { r1: nr, c1: nc, r2: nr, c2: nc };
        if (!ev.shiftKey && S.edit.point) S.edit.point.anchor = { r: nr, c: nc };
        insertPoint(g);
        return;
      }
      S.commitEdit(dr, dc);
      return;
    }
  }
  /* completa com um texto que já existe na mesma coluna (o Excel faz isso ao digitar) */
  function suggestFromColumn(ev) {
    S.edit.auto = null;
    const el = ed(), t = el.value;
    if (S.edit.mode !== 'enter' || !ev || !/^insert(Text|CompositionText)$/.test(ev.inputType || '') || el.selectionStart !== t.length) return;
    if (!t.trim() || E.parseEntry(t).kind !== 'text' || t[0] === "'" || /^[=+\-@\d]/.test(t)) return;
    const { r, c } = S.edit, achados = new Map();
    for (const d of [-1, 1]) for (let k = r + d; k >= 0 && k < S.nrows; k += d) {
      const v = S.val(k, c);
      if (S.isBlankVal(v)) break;
      if (typeof v === 'string' && !S.isFormula(k, c) && !v.includes('\n')) achados.set(v.toLowerCase(), v);
    }
    const ops = [...achados.values()].filter((v) => v.length > t.length && v.toLowerCase().startsWith(t.toLowerCase()));
    if (ops.length !== 1) return;
    S.edit.auto = ops[0];
    el.value = t + ops[0].slice(t.length);
    el.setSelectionRange(t.length, el.value.length);
  }
  function syncFromEditor(ev) {
    if (S.edit) suggestFromColumn(ev);
    fbar().value = ed().value;
    if (S.edit && S.edit.point && ed().selectionStart !== S.edit.point.end) { S.edit.point = null; paintPoint(null); S.setMode(S.edit.mode === 'edit' ? 'Editar' : 'Inserir'); }
    autoGrow(); updateAC(); paintRefs();
  }

  // ======================= teclado na grade =======================
  function focusKb() {
    const kb = $('kb');
    if (document.activeElement !== kb && !document.querySelector('.dlg-back.open')) { kb.value = ' '; kb.focus({ preventScroll: true }); kb.select(); }
  }
  S.focusKb = focusKb;

  function gridKey(ev) {
    const key = ev.key;
    const ctrl = ev.ctrlKey || ev.metaKey;
    const { r, c } = S.sel;
    const g = S.sel.rng;
    const k = key.length === 1 ? key.toLowerCase() : key;
    if (S.selectedChart && (key === 'Delete' || key === 'Backspace')) { ev.preventDefault(); S.deleteChart(S.selectedChart); return; }
    if (ctrl && !ev.altKey) {
      const act = {
        z: () => S.doUndo(false), y: () => S.doUndo(true),
        b: () => S.toggleFmt('b'), i: () => S.toggleFmt('i'), u: () => S.toggleFmt('u'),
        d: () => S.fillDown(), r: () => S.fillRight(), e: () => S.flashFill(),
        t: () => S.cmd('table'), l: ev.shiftKey ? () => S.cmd('filter') : () => S.cmd('table'),
        a: () => S.selectRange({ r1: 0, c1: 0, r2: S.nrows - 1, c2: S.ncols - 1 }, { r, c }),
        g: () => { $('namebox').focus(); $('namebox').select(); },
        '`': () => S.cmd('showFormulas'), "'": () => S.cmd('showFormulas'),
        ':': () => { const d = new Date(); S.startEdit('enter', E.formatNumber((d.getHours() * 60 + d.getMinutes()) / 1440, 'hh:mm')); },
        ';': () => { S.startEdit('enter', E.formatNumber(Math.floor(Date.now() / 86400000 + 25569 - new Date().getTimezoneOffset() / 1440), 'dd/mm/yyyy')); },
        home: () => S.select(0, 0, ev.shiftKey), end: () => { const u = S.usedSize(); S.select(u.rows - 1, u.cols - 1, ev.shiftKey); },
        f: () => S.toast('Use Ctrl+F do navegador para localizar texto na página.'),
      }[k];
      if (k === 'v' && ev.altKey) { ev.preventDefault(); S.cmd('pasteSpecial'); return; }
      if (key === ' ') { ev.preventDefault(); S.selectRange({ r1: 0, c1: g.c1, r2: S.nrows - 1, c2: g.c2 }, { r, c }); S.updateBar(); return; }
      const fmt = ev.shiftKey && { Digit1: 'numero', Digit2: 'hora', Digit3: 'data', Digit4: 'moeda', Digit5: 'pct' }[ev.code];
      if (fmt) { ev.preventDefault(); S.cmd('numfmt', fmt); return; }
      const arrowsJ = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
      if (arrowsJ[key]) {
        ev.preventDefault();
        const from = ev.shiftKey ? { r: g.r1 === r ? g.r2 : g.r1, c: g.c1 === c ? g.c2 : g.c1 } : { r, c };
        const to = S.jump(from.r, from.c, ...arrowsJ[key]);
        S.select(to.r, to.c, ev.shiftKey);
        S.updateBar();
        return;
      }
      if (act) { ev.preventDefault(); act(); S.updateBar(); return; }
      if (k === 'c' || k === 'x' || k === 'v') { S._cutPending = k === 'x'; return; } // eventos copy/cut/paste
      if (k === 'Enter') return;
      return;
    }
    if (ctrl && ev.altKey && k === 'v') { ev.preventDefault(); S.cmd('pasteSpecial'); return; }
    if (ev.altKey && key === '=') { ev.preventDefault(); S.cmd('autosum'); return; }
    if (ev.altKey && key === 'ArrowDown') { ev.preventDefault(); S.openDVList && S.openDVList(); return; }
    if (ev.altKey && key === 'F5') { ev.preventDefault(); S.cmd('pivotRefresh'); return; }
    const arrows = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    if (arrows[key]) {
      ev.preventDefault();
      const [dr, dc] = arrows[key];
      if (ev.shiftKey) {
        // estende a ponta oposta à célula ativa
        let er = g.r1 === r ? g.r2 : g.r1, ec = g.c1 === c ? g.c2 : g.c1;
        er = Math.max(0, S.visibleRow(er + dr, dr >= 0 ? 1 : -1)); ec = Math.max(0, ec + dc);
        S.sel.rng = S.norm({ r1: r, c1: c, r2: er, c2: ec });
        S.paintSel(); S.scrollTo(er, ec);
      } else {
        S.select(Math.max(0, S.visibleRow(r + dr, dr >= 0 ? 1 : -1)), Math.max(0, c + dc));
      }
      S.updateBar();
      return;
    }
    if (key === ' ' && ev.shiftKey) { ev.preventDefault(); S.selectRange({ r1: g.r1, c1: 0, r2: g.r2, c2: S.ncols - 1 }, { r, c }); S.updateBar(); return; }
    if (key === 'Enter') { ev.preventDefault(); S.moveAfter(ev.shiftKey ? -1 : 1, 0); return; }
    if (key === 'Tab') { ev.preventDefault(); S.moveAfter(0, ev.shiftKey ? -1 : 1); return; }
    if (key === 'F2') { ev.preventDefault(); S.startEdit('edit'); return; }
    if (key === 'F4') { ev.preventDefault(); return; }
    if (key === 'Delete' || key === 'Backspace') {
      ev.preventDefault();
      if (key === 'Backspace') { S.startEdit('enter', ''); return; }
      S.clearContents(); return;
    }
    if (key === 'Escape') { if (S.clip) { S.clip = null; S.paintSel(); } return; }
    if (key === 'PageDown' || key === 'PageUp') {
      ev.preventDefault();
      const n = Math.floor($('scroller').clientHeight / 21);
      S.select(Math.max(0, r + (key === 'PageDown' ? n : -n)), c, ev.shiftKey); S.updateBar(); return;
    }
    if (key === 'Home') { ev.preventDefault(); S.select(r, 0, ev.shiftKey); S.updateBar(); return; }
  }

  S.clearContents = () => {
    const g = S.sel.rng;
    if (S.cellLocked && S.cellLocked(g.r1, g.c1) && g.r1 === g.r2 && g.c1 === g.c2) return;
    S.mutate(() => {
      const m = S.meta();
      S.clearRange(g);
      m.sparks = m.sparks.filter((sp) => !(sp.loc.r1 >= g.r1 && sp.loc.r2 <= g.r2 && sp.loc.c1 >= g.c1 && sp.loc.c2 <= g.c2));
    });
    S.updateBar();
  };

  // ======================= área de transferência =======================
  function tsvOf(g, i = S.cur) {
    const lines = [];
    for (let r = g.r1; r <= g.r2; r++) {
      const row = [];
      for (let c = g.c1; c <= g.c2; c++) row.push(S.display(r, c, S.book.sheets[i], i).replace(/[\t\n]/g, ' '));
      lines.push(row.join('\t'));
    }
    return lines.join('\n');
  }
  const normTsv = (t) => String(t || '').replace(/\r/g, '').replace(/\n+$/, '').trim();
  const guideWarning = () => S.toast('As explicações e os enunciados não podem ser copiados. Digite a fórmula na célula amarela.');
  /* devolve o texto copiado, ou null se a seleção inclui explicação ou enunciado */
  S.copySel = (cut) => {
    if (S.hasGuide(S.sel.rng)) { guideWarning(); return null; }
    S.clip = { sheet: S.cur, rng: Object.assign({}, S.sel.rng), cut: !!cut, tsv: tsvOf(S.sel.rng) };
    S.paintSel();
    return S.clip.tsv;
  };
  function tiles(src, dst) {
    const h = src.r2 - src.r1 + 1, w = src.c2 - src.c1 + 1;
    const dh = dst.r2 - dst.r1 + 1, dw = dst.c2 - dst.c1 + 1;
    const ny = dh % h === 0 ? dh / h : 1, nx = dw % w === 0 ? dw / w : 1;
    const out = [];
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) out.push({ r: dst.r1 + y * h, c: dst.c1 + x * w });
    return out;
  }
  /* mode: all | values | formats ; transpose: bool */
  S.pasteInternal = (mode = 'all', transpose = false) => {
    const clip = S.clip;
    if (!clip) return;
    const src = clip.rng;
    const srcMeta = S.book.sheets[clip.sheet];
    const dstMeta = S.meta();
    const dst = S.sel.rng;
    const h = src.r2 - src.r1 + 1, w = src.c2 - src.c1 + 1;
    S.mutate(() => {
      const srcSid = S.sid(clip.sheet);
      const at = (r, c) => ({ sheet: srcSid, row: r, col: c });
      if (clip.cut && !transpose && mode === 'all') {
        const styles = [];
        for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) styles.push(srcMeta.st[(src.r1 + r) + ',' + (src.c1 + c)]);
        S.hf.moveCells({ start: at(src.r1, src.c1), end: at(src.r2, src.c2) }, S.at(dst.r1, dst.c1));
        for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) delete srcMeta.st[(src.r1 + r) + ',' + (src.c1 + c)];
        let k = 0;
        for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) { const s = styles[k++]; const key = (dst.r1 + r) + ',' + (dst.c1 + c); if (s) dstMeta.st[key] = s; else delete dstMeta.st[key]; }
        S.clip = null;
        S.selectRange({ r1: dst.r1, c1: dst.c1, r2: dst.r1 + h - 1, c2: dst.c1 + w - 1 });
        return;
      }
      const targets = transpose ? [{ r: dst.r1, c: dst.c1 }] : tiles(src, dst);
      const vals = S.hf.getRangeValues({ start: at(src.r1, src.c1), end: at(src.r2, src.c2) });
      for (const t of targets) {
        for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
          const tr = transpose ? t.r + c : t.r + r, tc = transpose ? t.c + r : t.c + c;
          const sr = src.r1 + r, sc = src.c1 + c;
          if (mode !== 'formats') {
            if (mode === 'all' && S.hf.doesCellHaveFormula(at(sr, sc))) {
              S.hf.copy({ start: at(sr, sc), end: at(sr, sc) });
              S.hf.paste(S.at(tr, tc));
            } else {
              let v = vals[r][c];
              if (mode === 'all') { v = S.hf.getCellSerialized(at(sr, sc)); if (v === undefined) v = vals[r][c]; }
              if (v && typeof v === 'object') v = v.value;
              if (typeof v === 'symbol') v = null;
              if (typeof v === 'string' && mode === 'values' && /^[=+\-'\d]/.test(v)) v = "'" + v;
              S.setCell(tr, tc, v);
            }
          }
          if (mode !== 'values') {
            const s = srcMeta.st[sr + ',' + sc];
            const key = tr + ',' + tc;
            if (s) dstMeta.st[key] = Object.assign({}, s); else delete dstMeta.st[key];
          } else {
            const s = srcMeta.st[sr + ',' + sc];
            if (s && s.nf && !(dstMeta.st[tr + ',' + tc] || {}).nf) S.setStyle(tr, tc, { nf: s.nf });
          }
        }
      }
      const last = targets[targets.length - 1];
      const hh = transpose ? w : h, ww = transpose ? h : w;
      S.selectRange({ r1: dst.r1, c1: dst.c1, r2: last.r + hh - 1, c2: last.c + ww - 1 });
    }, { errorMsg: 'Não é possível colar aqui: parte do destino é o resultado de uma fórmula que se espalha (como TRANSPOR).' });
    S.updateBar();
  };
  S.pasteText = (text) => {
    const rows = text.replace(/\r/g, '').replace(/\n$/, '').split('\n').map((l) => l.split('\t'));
    const { r1, c1 } = S.sel.rng;
    S.mutate(() => {
      rows.forEach((row, i) => row.forEach((v, j) => {
        if (S.applyInput(r1 + i, c1 + j, v, { paste: true })) S.setCell(r1 + i, c1 + j, E.protectText(v));
      }));
      S.selectRange({ r1, c1, r2: r1 + rows.length - 1, c2: c1 + Math.max(...rows.map((x) => x.length)) - 1 });
    });
    S.updateBar();
  };
  S.pasteAny = async (mode, transpose) => {
    if (S.clip) return S.pasteInternal(mode, transpose);
    try { const t = await navigator.clipboard.readText(); if (t) S.pasteText(t); } catch (e) { S.toast('Use Ctrl+V para colar o que veio de fora do simulador.'); }
  };

  // ======================= preencher =======================
  const LISTS = [
    ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'],
    ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'],
    ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'],
    ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'],
  ];
  function caseLike(model, s) {
    if (model === model.toUpperCase()) return s.toUpperCase();
    if (model[0] === model[0].toUpperCase()) return s[0].toUpperCase() + s.slice(1);
    return s;
  }
  /* gera os valores de uma linha/coluna de preenchimento */
  function seriesValues(src, n, backwards, nfs) {
    const out = [];
    const len = src.length;
    const allNum = src.every((v) => typeof v === 'number');
    if (allNum && len >= 2) {
      // tendência linear (mínimos quadrados, como o Excel)
      const xs = src.map((_, i) => i), mx = (len - 1) / 2, my = src.reduce((a, b) => a + b, 0) / len;
      let num = 0, den = 0;
      xs.forEach((x, i) => { num += (x - mx) * (src[i] - my); den += (x - mx) ** 2; });
      const b = num / den, a = my - b * mx;
      for (let k = 1; k <= n; k++) out.push(+(backwards ? a + b * (-k) : a + b * (len - 1 + k)).toFixed(10));
      return out;
    }
    if (allNum && len === 1 && nfs[0] === 'mmm/yy') { // mês a mês
      const d = E.serialToDate(src[0]);
      for (let k = 1; k <= n; k++) out.push(Math.round(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + (backwards ? -k : k), 1) / 86400000) + 25569);
      return out;
    }
    if (allNum && len === 1 && E.category(nfs[0]) === 'time') { // hora a hora
      for (let k = 1; k <= n; k++) out.push((((src[0] + (backwards ? -k : k) / 24) % 1) + 1) % 1);
      return out;
    }
    if (allNum && len === 1 && nfs[0] && /[dy]/i.test(nfs[0]) && !/0/.test(nfs[0])) {
      for (let k = 1; k <= n; k++) out.push(src[0] + (backwards ? -k : k));
      return out;
    }
    if (src.every((v) => typeof v === 'string')) {
      for (const L of LISTS) {
        const idx = src.map((v) => L.indexOf(v.toLowerCase()));
        if (idx.every((x) => x >= 0)) {
          const step = len >= 2 ? (idx[len - 1] - idx[0]) / (len - 1) : 1;
          for (let k = 1; k <= n; k++) {
            const j = ((backwards ? idx[0] - step * k : idx[len - 1] + step * k) % L.length + L.length) % L.length;
            out.push(caseLike(src[0], L[j]));
          }
          return out;
        }
      }
      const mt = src.map((v) => /^(.*?)(\d+)$/.exec(v));
      if (mt.every((x) => x && x[1] === mt[0][1])) {
        const nums = mt.map((x) => +x[2]);
        const step = len >= 2 ? (nums[len - 1] - nums[0]) / (len - 1) : 1;
        for (let k = 1; k <= n; k++) out.push(mt[0][1] + Math.max(0, backwards ? nums[0] - step * k : nums[len - 1] + step * k));
        return out;
      }
    }
    for (let k = 0; k < n; k++) {
      const i = backwards ? (len - 1 - (k % len)) : k % len;
      out.push(src[i]);
    }
    return out;
  }

  /* preenche dst a partir de src (alça de preenchimento). dir: down|up|right|left */
  S.fill = (src, dst, dir, copyOnly) => {
    const m = S.meta();
    S.mutate(() => {
      const vertical = dir === 'down' || dir === 'up';
      const backwards = dir === 'up' || dir === 'left';
      const h = src.r2 - src.r1 + 1, w = src.c2 - src.c1 + 1;
      const lines = vertical ? w : h;
      const n = vertical ? (dst.r2 - dst.r1 + 1) - h : (dst.c2 - dst.c1 + 1) - w;
      const len = vertical ? h : w;
      let anyFormula = false;
      for (let r = src.r1; r <= src.r2; r++) for (let c = src.c1; c <= src.c2; c++) if (S.isFormula(r, c)) anyFormula = true;
      for (let L = 0; L < lines; L++) {
        const cellAt = (k) => (vertical ? { r: src.r1 + k, c: src.c1 + L } : { r: src.r1 + L, c: src.c1 + k });
        const srcVals = [], nfs = [];
        for (let k = 0; k < len; k++) { const p = cellAt(k); srcVals.push(S.raw(p.r, p.c)); nfs.push((S.style(p.r, p.c) || {}).nf); }
        const series = !anyFormula && !copyOnly ? seriesValues(srcVals.map((v) => (v === undefined ? null : v)), n, backwards, nfs) : null;
        for (let k = 1; k <= n; k++) {
          const sk = backwards ? (len - 1 - ((k - 1) % len)) : (k - 1) % len;
          const sp = cellAt(sk);
          let tr, tc;
          if (vertical) { tr = backwards ? src.r1 - k : src.r2 + k; tc = src.c1 + L; } else { tr = src.r1 + L; tc = backwards ? src.c1 - k : src.c2 + k; }
          if (tr < 0 || tc < 0) continue;
          if (series) S.setCell(tr, tc, series[k - 1]);
          else {
            S.hf.copy({ start: S.at(sp.r, sp.c), end: S.at(sp.r, sp.c) });
            S.hf.paste(S.at(tr, tc));
          }
          const st = m.st[sp.r + ',' + sp.c];
          if (st) m.st[tr + ',' + tc] = Object.assign({}, st); else delete m.st[tr + ',' + tc];
        }
      }
      S.selectRange(dst, { r: S.sel.r, c: S.sel.c });
    }, { errorMsg: 'Não foi possível preencher: o destino tem parte de uma fórmula que se espalha.' });
    S.updateBar();
  };
  S.fillDown = () => {
    let g = S.sel.rng;
    if (g.r1 === g.r2) { if (g.r1 === 0) return; S.fill({ r1: g.r1 - 1, c1: g.c1, r2: g.r1 - 1, c2: g.c2 }, { r1: g.r1 - 1, c1: g.c1, r2: g.r2, c2: g.c2 }, 'down', true); S.selectRange(g, { r: S.sel.r, c: S.sel.c }); return; }
    S.fill({ r1: g.r1, c1: g.c1, r2: g.r1, c2: g.c2 }, g, 'down', true);
  };
  S.fillRight = () => {
    let g = S.sel.rng;
    if (g.c1 === g.c2) { if (g.c1 === 0) return; S.fill({ r1: g.r1, c1: g.c1 - 1, r2: g.r2, c2: g.c1 - 1 }, { r1: g.r1, c1: g.c1 - 1, r2: g.r2, c2: g.c2 }, 'right', true); S.selectRange(g, { r: S.sel.r, c: S.sel.c }); return; }
    S.fill({ r1: g.r1, c1: g.c1, r2: g.r2, c2: g.c1 }, g, 'right', true);
  };

  // ======================= mouse =======================
  let drag = null;
  function onDown(ev) {
    if (ev.button === 2) {
      const p = cellFromEvent(ev);
      if (p && !S.inRng(S.sel.rng, p.r, p.c)) { if (S.edit) S.commitEdit(); S.select(p.r, p.c, false, { noScroll: true }); S.updateBar(); }
      return;
    }
    if (ev.button !== 0) return;
    if (ev.target.closest('.fbtn')) return;
    if (ev.target.id === 'fillh') { ev.preventDefault(); drag = { kind: 'fill', src: Object.assign({}, S.sel.rng) }; return; }
    if (ev.target.classList.contains('rsz')) { ev.preventDefault(); drag = { kind: 'resize', c: +ev.target.dataset.rsz, x: ev.clientX, w: S.colW(+ev.target.dataset.rsz) }; return; }
    const th = ev.target.closest('#grid th');
    if (th) {
      ev.preventDefault();
      if (S.edit && !S.commitEdit()) return;
      if (th.dataset.corner) { S.selectRange({ r1: 0, c1: 0, r2: S.nrows - 1, c2: S.ncols - 1 }, { r: 0, c: 0 }); S.updateBar(); return; }
      if (th.dataset.hc !== undefined) {
        const c = +th.dataset.hc;
        const r2 = Math.max(S.nrows - 1, 0);
        if (ev.shiftKey) S.selectRange({ r1: 0, c1: S.sel.c, r2, c2: c }, { r: 0, c: S.sel.c });
        else S.selectRange({ r1: 0, c1: c, r2, c2: c }, { r: S.meta().frz.r || 0, c });
        drag = { kind: 'cols', c0: ev.shiftKey ? S.sel.c : c };
      } else if (th.dataset.hr !== undefined) {
        const r = +th.dataset.hr;
        const c2 = S.ncols - 1;
        if (ev.shiftKey) S.selectRange({ r1: S.sel.r, c1: 0, r2: r, c2 }, { r: S.sel.r, c: 0 });
        else S.selectRange({ r1: r, c1: 0, r2: r, c2 }, { r, c: 0 });
        drag = { kind: 'rows', r0: ev.shiftKey ? S.sel.r : r };
      }
      S.updateBar();
      return;
    }
    const p = cellFromEvent(ev);
    if (!p) return;
    if (S.selectedChart) S.selectChart(null);
    if (S.edit) {
      if (canPoint() || (S.edit.point && ed().selectionStart === S.edit.point.end)) {
        ev.preventDefault();
        const g = { r1: p.r, c1: p.c, r2: p.r, c2: p.c };
        if (S.edit.point) S.edit.point.anchor = { r: p.r, c: p.c };
        insertPoint(g, S.cur);
        if (S.edit.point) S.edit.point.anchor = { r: p.r, c: p.c };
        drag = { kind: 'point', r0: p.r, c0: p.c };
        ed().focus();
        return;
      }
      if (p.r === S.edit.r && p.c === S.edit.c) return;
      if (!S.commitEdit()) { ev.preventDefault(); return; }
    }
    ev.preventDefault();
    S.select(p.r, p.c, ev.shiftKey, { noScroll: true });
    drag = { kind: 'sel' };
    S.updateBar();
    focusKb();
  }
  function onMove(ev) {
    if (!drag) return;
    const p = cellFromPoint(ev.clientX, ev.clientY);
    if (drag.kind === 'resize') {
      const w = Math.max(16, drag.w + (ev.clientX - drag.x) / S.zoom);
      const col = document.getElementById('grid').querySelectorAll('col')[drag.c + 1];
      if (col) col.style.width = w + 'px';
      drag.nw = w;
      return;
    }
    autoScroll(ev);
    if (!p) return;
    if (drag.kind === 'sel' && p.r !== null && p.c !== null) {
      const g = S.sel.rng;
      const end = { r: p.r, c: p.c };
      if (g.r2 !== end.r || g.c2 !== end.c || true) { S.sel.rng = S.norm({ r1: S.sel.r, c1: S.sel.c, r2: end.r, c2: end.c }); S.paintSel(); S.updateStatus(); }
    } else if (drag.kind === 'cols' && p.c !== null) {
      S.selectRange({ r1: 0, c1: drag.c0, r2: S.nrows - 1, c2: p.c }, { r: S.sel.r, c: drag.c0 });
    } else if (drag.kind === 'rows' && p.r !== null) {
      S.selectRange({ r1: drag.r0, c1: 0, r2: p.r, c2: S.ncols - 1 }, { r: drag.r0, c: 0 });
    } else if (drag.kind === 'point' && p.r !== null && p.c !== null && S.edit) {
      insertPoint(S.norm({ r1: drag.r0, c1: drag.c0, r2: p.r, c2: p.c }), S.cur);
    } else if (drag.kind === 'fill' && p.r !== null && p.c !== null) {
      const s = drag.src;
      let dst = Object.assign({}, s), dir = null;
      const down = p.r - s.r2, up = s.r1 - p.r, right = p.c - s.c2, left = s.c1 - p.c;
      const best = Math.max(down, up, right, left);
      if (best > 0) {
        if (best === down) { dst.r2 = p.r; dir = 'down'; } else if (best === up) { dst.r1 = p.r; dir = 'up'; } else if (best === right) { dst.c2 = p.c; dir = 'right'; } else { dst.c1 = p.c; dir = 'left'; }
      }
      drag.dst = dst; drag.dir = dir;
      const fb = $('fillbox');
      const rc = S.rngRect(dst);
      if (rc && dir) Object.assign(fb.style, { display: 'block', left: rc.x - 1 + 'px', top: rc.y - 1 + 'px', width: rc.w + 1 + 'px', height: rc.h + 1 + 'px' });
      else fb.style.display = 'none';
    }
  }
  let asTimer = null;
  function autoScroll(ev) {
    const sc = $('scroller');
    const r = sc.getBoundingClientRect();
    let dx = 0, dy = 0;
    if (ev.clientY > r.bottom - 16) dy = 20; else if (ev.clientY < r.top + 30 && sc.scrollTop > 0) dy = -20;
    if (ev.clientX > r.right - 16) dx = 30; else if (ev.clientX < r.left + 50 && sc.scrollLeft > 0) dx = -30;
    clearInterval(asTimer);
    if (dx || dy) asTimer = setInterval(() => { sc.scrollTop += dy; sc.scrollLeft += dx; }, 50);
  }
  function onUp() {
    clearInterval(asTimer);
    if (!drag) return;
    const d = drag; drag = null;
    if (d.kind === 'fill') {
      $('fillbox').style.display = 'none';
      if (d.dir) S.fill(d.src, d.dst, d.dir, false);
    } else if (d.kind === 'resize' && d.nw) {
      S.mutate(() => { S.meta().colW[d.c] = Math.round(d.nw); }, { batch: false });
    } else if (d.kind === 'point') {
      ed().focus();
    }
    if (!S.edit) focusKb();
  }
  function onDbl(ev) {
    if (ev.target.id === 'fillh') { // clique duplo na alça: preenche até o fim dos dados vizinhos
      const g = S.sel.rng;
      let last = g.r2;
      const probe = (c) => { let r = g.r2 + 1; while (!S.isBlankVal(S.val(r, c))) r++; return r - 1; };
      if (g.c1 > 0) last = Math.max(last, probe(g.c1 - 1));
      if (last === g.r2) last = Math.max(last, probe(g.c2 + 1));
      if (last > g.r2) S.fill(g, { r1: g.r1, c1: g.c1, r2: last, c2: g.c2 }, 'down', false);
      return;
    }
    if (ev.target.classList.contains('rsz')) { // ajuste automático da largura
      const c = +ev.target.dataset.rsz;
      let w = 30;
      const meas = $('measure');
      for (let r = 0; r < S.nrows; r++) { const t = S.display(r, c); if (t) { meas.textContent = t; w = Math.max(w, meas.offsetWidth + 12); } }
      S.mutate(() => { S.meta().colW[c] = Math.min(w, 500); }, { batch: false });
      return;
    }
    const p = cellFromEvent(ev);
    if (!p || S.edit) return;
    S.select(p.r, p.c, false, { noScroll: true });
    S.startEdit('edit');
  }

  // ======================= ligação dos eventos =======================
  S.initInput = () => {
    const sc = $('scroller');
    sc.addEventListener('mousedown', onDown);
    sc.addEventListener('dblclick', onDbl);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    sc.addEventListener('contextmenu', (ev) => {
      if (!ev.target.closest('#grid td')) return;
      ev.preventDefault();
      S.contextMenu(ev.clientX, ev.clientY);
    });
    const kb = $('kb');
    kb.addEventListener('keydown', (ev) => { if (ev.isComposing) return; gridKey(ev); });
    kb.addEventListener('input', () => {
      const v = kb.value.replace(/^ /, '');
      if (v && !S.edit) {
        kb.value = ' ';
        if (S.selectedChart) return;
        S.startEdit('enter', v);
        if (S.edit) syncFromEditor({ inputType: 'insertText' });
      }
    });
    const copyEvent = (cut) => (ev) => {
      ev.preventDefault();
      const t = S.copySel(cut);
      if (t !== null) ev.clipboardData.setData('text/plain', t);
    };
    kb.addEventListener('copy', copyEvent(false));
    kb.addEventListener('cut', copyEvent(true));
    // com a célula aberta para edição, o navegador copiaria (ou arrastaria) o trecho selecionado
    const blockGuide = (ev) => {
      if (!S.edit || !S.isGuide(S.edit.r, S.edit.c, S.edit.sheet)) return;
      ev.preventDefault();
      guideWarning();
    };
    for (const box of [ed(), fbar()]) for (const t of ['copy', 'cut', 'dragstart']) box.addEventListener(t, blockGuide);
    kb.addEventListener('paste', (ev) => {
      ev.preventDefault();
      const t = ev.clipboardData.getData('text/plain');
      if (S.clip && normTsv(t) === normTsv(S.clip.tsv)) S.pasteInternal('all', false);
      else if (S.clip && !t) S.pasteInternal('all', false);
      else if (t) { S.clip = null; S.pasteText(t); }
    });
    const el = ed();
    el.addEventListener('keydown', editorKey);
    el.addEventListener('input', syncFromEditor);
    el.addEventListener('click', () => { if (S.edit && S.edit.mode === 'enter') { S.edit.mode = 'edit'; S.setMode('Editar'); } syncFromEditor(); });
    el.addEventListener('keyup', (ev) => { if (/^Arrow|Home|End/.test(ev.key)) updateAC(); });
    $('ac').addEventListener('mousedown', (ev) => { const d = ev.target.closest('.aci'); if (d) { ev.preventDefault(); acceptAC(+d.dataset.k); ed().focus(); } });
    // barra de fórmulas
    const fb = fbar();
    fb.addEventListener('focus', () => {
      if (S.edit) return;
      S.startEdit('edit'); // leva o foco para a célula; devolve para a barra
      const e = S.edit;
      // se a edição já terminou (computador lento), devolver o foco abriria outra edição
      setTimeout(() => { if (e && S.edit === e) fb.focus(); }, 0);
    });
    const fbSync = () => { if (!S.edit) return; S.edit.auto = null; ed().value = fb.value; ed().setSelectionRange(fb.selectionStart, fb.selectionEnd); if (S.edit.point && fb.selectionStart !== S.edit.point.end) { S.edit.point = null; paintPoint(null); } autoGrow(); updateAC(); paintRefs(); };
    fb.addEventListener('input', fbSync);
    fb.addEventListener('click', fbSync);
    fb.addEventListener('keyup', (ev) => { if (/^Arrow(Left|Right)|Home|End/.test(ev.key)) fbSync(); });
    fb.addEventListener('keydown', (ev) => {
      if (acKey(ev)) return;
      if (ev.key === 'Enter') { ev.preventDefault(); ed().value = fb.value; S.commitEdit(ev.shiftKey ? -1 : 1, 0); }
      else if (ev.key === 'Escape') { ev.preventDefault(); S.cancelEdit(); }
      else if (ev.key === 'Tab') { ev.preventDefault(); ed().value = fb.value; S.commitEdit(0, 1); }
      else if (ev.key === 'F4') { ev.preventDefault(); toggleAbs(fb); ed().value = fb.value; }
    });
    $('fx-ok').addEventListener('mousedown', (ev) => { ev.preventDefault(); ed().value = fbar().value; S.commitEdit(0, 0); });
    $('fx-cancel').addEventListener('mousedown', (ev) => { ev.preventDefault(); S.cancelEdit(); });
    // caixa de nome
    const nb = $('namebox');
    nb.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        const g = S.parseRange(nb.value);
        if (!g) { S.toast('Referência inválida. Exemplo: D8 ou C5:G13'); return; }
        if (g.sheet) { const i = S.book.sheets.findIndex((m) => m.name.toLowerCase() === g.sheet.toLowerCase() && m.state === 'visible'); if (i >= 0) S.switchSheet(i); }
        S.select(g.r1, g.c1);
        if (g.r2 !== g.r1 || g.c2 !== g.c1) S.selectRange(g);
        S.updateBar();
        focusKb();
      } else if (ev.key === 'Escape') { S.updateBar(); focusKb(); }
    });
    nb.addEventListener('focus', () => nb.select());
    document.addEventListener('mousedown', (ev) => {
      if (!ev.target.closest('#ac')) $('ac').style.display = 'none';
    });
    sc.addEventListener('scroll', () => { if (S.edit) { /* editor rola junto */ } });
    window.addEventListener('focus', () => { if (!S.edit) focusKb(); });
  };

  S.updateBar = () => {
    const { r, c } = S.sel;
    const g = S.sel.rng;
    const nb = $('namebox');
    if (document.activeElement !== nb) nb.value = S.addr(r, c);
    if (!S.edit) {
      const t = S.barText(r, c);
      fbar().value = t;
      fbar().title = '';
    }
    S.updateStatus();
    S.emit('cellchange');
    return g;
  };
  S.updateStatus = () => {
    const g = S.sel.rng;
    const el = $('stats');
    if (g.r1 === g.r2 && g.c1 === g.c2) { el.textContent = ''; return; }
    let n = 0, cnt = 0, sum = 0;
    const r2 = Math.min(g.r2, S.nrows), c2 = Math.min(g.c2, S.ncols);
    const hidden = new Set(S.meta().hidden);
    for (let r = g.r1; r <= r2; r++) {
      if (hidden.has(r)) continue;
      for (let c = g.c1; c <= c2; c++) {
        const v = S.val(r, c);
        if (!S.isBlankVal(v)) cnt++;
        if (typeof v === 'number') { n++; sum += v; }
      }
    }
    const f = (x) => E.formatNumber(x, Math.abs(x) >= 1000 ? '#,##0.##########' : 'General').replace(/,$/, '');
    const fmt = (x) => (+x.toFixed(10)).toLocaleString('pt-BR', { maximumFractionDigits: 10 });
    el.innerHTML = n ? `Média: <b>${fmt(sum / n)}</b> &nbsp; Contagem: <b>${cnt}</b> &nbsp; Soma: <b>${fmt(sum)}</b>` : (cnt ? `Contagem: <b>${cnt}</b>` : '');
    void f;
  };
  S.setMode = (t) => { $('mode').textContent = t; };
})();
