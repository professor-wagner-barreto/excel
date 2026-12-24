/* Simulador · recursos de dados: classificar, filtrar, validação, texto para colunas, preenchimento relâmpago,
   tabelas, formatação condicional, remover duplicadas. */
(function () {
  'use strict';
  const S = window.S, E = window.SimEngine;
  const esc = S.esc;

  // ======================= CLASSIFICAR =======================
  function cmpVals(a, b) {
    const rank = (v) => (typeof v === 'number' ? 0 : typeof v === 'string' && v !== '' ? 1 : typeof v === 'boolean' ? 2 : (v && typeof v === 'object') ? 3 : 4);
    const ra = rank(a), rb = rank(b);
    if (ra !== rb) return ra - rb;
    if (ra === 0) return a - b;
    if (ra === 1) return a.localeCompare(b, 'pt-BR', { sensitivity: 'base', numeric: true });
    if (ra === 2) return (a ? 1 : 0) - (b ? 1 : 0);
    return 0;
  }
  function hasHeaderGuess(g) {
    // cabeçalho: 1ª linha só texto e 2ª linha com algum número/tipo diferente, ou estilo em negrito
    const st = S.style(g.r1, g.c1) || {};
    if (st.b) return true;
    let allText = true;
    for (let c = g.c1; c <= g.c2; c++) { const v = S.val(g.r1, c); if (typeof v !== 'string') allText = false; }
    if (!allText) return false;
    for (let c = g.c1; c <= g.c2; c++) { const v = S.val(g.r1 + 1, c); if (typeof v === 'number') return true; }
    return false;
  }
  /* ordena as linhas do intervalo g; levels = [{col, desc}] */
  S.sortRange = (g, levels, header) => {
    const m = S.meta();
    const top = header ? g.r1 + 1 : g.r1;
    if (top > g.r2) return;
    const rows = [];
    for (let r = top; r <= g.r2; r++) {
      const vals = {}, raw = [], st = [];
      for (const L of levels) vals[L.col] = S.val(r, L.col);
      for (let c = g.c1; c <= g.c2; c++) {
        raw.push(S.isFormula(r, c) ? S.hf.getCellFormula(S.at(r, c)) : S.raw(r, c));
        st.push(m.st[r + ',' + c]);
      }
      rows.push({ r, vals, raw, st });
    }
    rows.sort((a, b) => {
      for (const L of levels) {
        const va = a.vals[L.col], vb = b.vals[L.col];
        const ea = S.isBlankVal(va), eb = S.isBlankVal(vb);
        if (ea || eb) { if (ea && eb) continue; return ea ? 1 : -1; } // vazios sempre no fim
        let d = cmpVals(va, vb);
        if (L.desc) d = -d;
        if (d) return d;
      }
      return a.r - b.r;
    });
    S.mutate(() => {
      const arr = rows.map((x) => x.raw.map((v) => (v === undefined ? null : v)));
      S.setRange(top, g.c1, arr);
      rows.forEach((x, i) => x.st.forEach((s, j) => { const k = (top + i) + ',' + (g.c1 + j); if (s) m.st[k] = s; else delete m.st[k]; }));
      if (m.filter && S.inRng(m.filter.rng, g.r1, g.c1)) S.applyFilter(true);
    });
  };
  // seleção de uma coluna só dentro de dados: Excel pergunta se deve expandir
  function sortTarget(cb) {
    const g = S.sel.rng;
    const single = g.r1 === g.r2 && g.c1 === g.c2;
    const t = S.tableAt(S.sel.r, S.sel.c);
    if (t) return cb(t.rng, t.header !== false);
    const fr = S.meta().filter && S.meta().filter.rng;
    if (fr && S.inRng(fr, S.sel.r, S.sel.c) && single) return cb(fr, true);
    if (single) { const reg = S.dataRegion(S.sel.r, S.sel.c); return cb(reg, hasHeaderGuess(reg)); }
    if (g.c1 === g.c2 && g.r2 > g.r1) {
      const reg = S.dataRegion(S.sel.r, S.sel.c);
      if (reg.c1 < g.c1 || reg.c2 > g.c2) {
        S.dialog({
          title: 'Aviso de Classificação', width: 440,
          body: `<p>O Excel encontrou dados ao lado da sua seleção. Como você não selecionou esses dados, eles não serão classificados.</p>
            <label><input type="radio" name="sx" value="exp" checked> Expandir a seleção</label>
            <label><input type="radio" name="sx" value="cur"> Continuar com a seleção atual</label>`,
          buttons: [{ label: 'Classificar...', primary: true, onClick: (d) => {
            const exp = d.querySelector('input[name=sx]:checked').value === 'exp';
            const rg = exp ? { r1: Math.min(reg.r1, g.r1), c1: reg.c1, r2: Math.max(reg.r2, g.r2), c2: reg.c2 } : g;
            setTimeout(() => cb(rg, hasHeaderGuess(rg)), 0);
          } }, { label: 'Cancelar' }],
        });
        return undefined;
      }
    }
    return cb(g, hasHeaderGuess(g));
  }
  S.registerCmd('sortAZ', () => sortTarget((g, h) => S.sortRange(g, [{ col: Math.max(g.c1, Math.min(S.sel.c, g.c2)), desc: false }], h)));
  S.registerCmd('sortZA', () => sortTarget((g, h) => S.sortRange(g, [{ col: Math.max(g.c1, Math.min(S.sel.c, g.c2)), desc: true }], h)));
  S.registerCmd('sortDialog', () => sortTarget((g, header) => {
    S.selectRange(g, { r: S.sel.r, c: S.sel.c });
    const colOpts = (hdr) => {
      let o = '';
      for (let c = g.c1; c <= g.c2; c++) {
        const name = hdr ? S.display(g.r1, c) || `Coluna ${S.colName(c)}` : `Coluna ${S.colName(c)}`;
        o += `<option value="${c}">${esc(name)}</option>`;
      }
      return o;
    };
    const orderOpts = (c, hdr) => {
      const v = S.val(hdr ? g.r1 + 1 : g.r1, c);
      const nf = (S.style(hdr ? g.r1 + 1 : g.r1, c) || {}).nf || '';
      if (typeof v === 'number' && /[dy]/.test(nf)) return '<option value="0">Do Mais Antigo para o Mais Novo</option><option value="1">Do Mais Novo para o Mais Antigo</option>';
      if (typeof v === 'number') return '<option value="0">Do Menor para o Maior</option><option value="1">Do Maior para o Menor</option>';
      return '<option value="0">A a Z</option><option value="1">Z a A</option>';
    };
    S.dialog({
      title: 'Classificar', width: 620,
      body: `<div class="sortbar"><button class="btn" id="s-add">+ Adicionar Nível</button><button class="btn" id="s-del">Excluir Nível</button>
          <label class="chk" style="margin-left:auto"><input type="checkbox" id="s-h" ${header ? 'checked' : ''}> Meus dados contêm cabeçalhos</label></div>
        <table class="sortt"><thead><tr><th></th><th>Coluna</th><th>Classificar em</th><th>Ordem</th></tr></thead><tbody id="s-lv"></tbody></table>`,
      onOpen: (d) => {
        const tb = d.querySelector('#s-lv');
        const add = () => {
          const hdr = d.querySelector('#s-h').checked;
          const n = tb.rows.length;
          const tr = document.createElement('tr');
          tr.innerHTML = `<td>${n === 0 ? 'Classificar por' : 'E depois por'}</td><td><select class="s-col">${colOpts(hdr)}</select></td><td><select disabled><option>Valores da Célula</option></select></td><td><select class="s-ord"></select></td>`;
          tb.appendChild(tr);
          const sc = tr.querySelector('.s-col');
          if (n === 0) sc.value = String(Math.max(g.c1, Math.min(S.sel.c, g.c2)));
          const upd = () => { tr.querySelector('.s-ord').innerHTML = orderOpts(+sc.value, d.querySelector('#s-h').checked); };
          sc.addEventListener('change', upd); upd();
          tb.querySelectorAll('tr').forEach((x) => x.classList.remove('on')); tr.classList.add('on');
          tr.addEventListener('click', () => { tb.querySelectorAll('tr').forEach((x) => x.classList.remove('on')); tr.classList.add('on'); });
        };
        d.querySelector('#s-add').onclick = add;
        d.querySelector('#s-del').onclick = () => { const on = tb.querySelector('tr.on') || tb.rows[tb.rows.length - 1]; if (on && tb.rows.length > 1) on.remove(); else if (on) on.remove(); [...tb.rows].forEach((r, i) => { r.cells[0].textContent = i === 0 ? 'Classificar por' : 'E depois por'; }); };
        d.querySelector('#s-h').onchange = () => {
          const hdr = d.querySelector('#s-h').checked;
          tb.querySelectorAll('.s-col').forEach((s) => { const v = s.value; s.innerHTML = colOpts(hdr); s.value = v; });
          S.selectRange(hdr ? { r1: g.r1 + 1, c1: g.c1, r2: g.r2, c2: g.c2 } : g);
        };
        add();
        if (header) S.selectRange({ r1: g.r1 + 1, c1: g.c1, r2: g.r2, c2: g.c2 });
      },
      buttons: [{ label: 'OK', primary: true, onClick: (d) => {
        const levels = [...d.querySelectorAll('#s-lv tr')].map((tr) => ({ col: +tr.querySelector('.s-col').value, desc: tr.querySelector('.s-ord').value === '1' }));
        if (!levels.length) return;
        const hdr = d.querySelector('#s-h').checked;
        setTimeout(() => { S.sortRange(g, levels, hdr); S.selectRange(g); }, 0);
      } }, { label: 'Cancelar', onClick: () => S.selectRange(g) }],
    });
  }));

  // ======================= FILTRO =======================
  S.applyFilter = (silent) => {
    const m = S.meta();
    const f = m.filter;
    const hidden = new Set();
    if (f) {
      for (let r = f.rng.r1 + 1; r <= f.rng.r2; r++) {
        for (const [k, crit] of Object.entries(f.crit || {})) {
          const c = f.rng.c1 + +k;
          const v = S.val(r, c);
          const disp = S.display(r, c) || '(Vazias)';
          let ok = true;
          if (crit.vals) ok = crit.vals.includes(disp);
          if (crit.conds) {
            const res = crit.conds.map((cd) => testCond(v, disp, cd));
            ok = ok && (crit.join === 'ou' ? res.some(Boolean) : res.every(Boolean));
          }
          if (!ok) { hidden.add(r); break; }
        }
      }
    }
    m.hidden = [...hidden];
    S.needRecalc();
    if (!silent) S.renderAll();
  };
  function parseNum(s) { const t = String(s).trim().replace(/\./g, '').replace(',', '.'); return t !== '' && !isNaN(+t) ? +t : null; }
  function testCond(v, disp, cd) {
    const n = typeof v === 'number' ? v : null;
    const x = parseNum(cd.v);
    const s = String(disp).toLowerCase(), t = String(cd.v || '').toLowerCase();
    switch (cd.op) {
      case 'eq': return x !== null && n !== null ? n === x : s === t;
      case 'ne': return x !== null && n !== null ? n !== x : s !== t;
      case 'gt': return n !== null && x !== null && n > x;
      case 'ge': return n !== null && x !== null && n >= x;
      case 'lt': return n !== null && x !== null && n < x;
      case 'le': return n !== null && x !== null && n <= x;
      case 'begins': return s.startsWith(t);
      case 'ends': return s.endsWith(t);
      case 'contains': return s.includes(t);
      case 'ncontains': return !s.includes(t);
      default: return true;
    }
  }
  S.registerCmd('filter', () => {
    const m = S.meta();
    if (m.filter) {
      S.mutate(() => { m.filter = null; m.hidden = []; S.needRecalc(); });
      S.renderRibbon();
      return;
    }
    const g = S.sel.rng;
    let rng = (g.r1 === g.r2) ? S.dataRegion(S.sel.r, S.sel.c) : g;
    if (rng.r1 === rng.r2 && rng.c1 === rng.c2 && S.isBlankVal(S.val(rng.r1, rng.c1))) { S.alert('Selecione uma célula dentro dos dados (por exemplo, o cabeçalho da tabela) antes de usar o Filtro.', 'Filtro'); return; }
    S.mutate(() => { m.filter = { rng, crit: {} }; });
    S.renderRibbon();
  });
  S.registerCmd('clearFilter', () => { const m = S.meta(); if (!m.filter) return; S.mutate(() => { m.filter.crit = {}; S.applyFilter(true); }); });
  S.registerCmd('reapply', () => { const m = S.meta(); if (!m.filter) return; S.mutate(() => S.applyFilter(true)); });
  S.registerCmd('filterByCell', () => {
    const m = S.meta();
    if (!m.filter) { const rng = S.dataRegion(S.sel.r, S.sel.c); m.filter = { rng, crit: {} }; }
    const f = m.filter;
    if (!S.inRng(f.rng, S.sel.r, S.sel.c)) { S.toast('A célula está fora da área filtrada.'); return; }
    S.mutate(() => { f.crit[S.sel.c - f.rng.c1] = { vals: [S.display(S.sel.r, S.sel.c) || '(Vazias)'] }; S.applyFilter(true); });
  });

  // menu da seta do filtro
  S.filterMenu = (c, btn) => {
    const m = S.meta();
    const f = m.filter;
    const k = c - f.rng.c1;
    const cur = f.crit[k] || {};
    const items = new Map();
    let numeric = 0, dates = 0, total = 0;
    for (let r = f.rng.r1 + 1; r <= f.rng.r2; r++) {
      // lista mostra valores das linhas visíveis pelos OUTROS filtros
      let visOthers = true;
      for (const [kk, cr] of Object.entries(f.crit)) {
        if (+kk === k) continue;
        const cc = f.rng.c1 + +kk; const v = S.val(r, cc); const disp = S.display(r, cc) || '(Vazias)';
        let ok = true; if (cr.vals) ok = cr.vals.includes(disp); if (cr.conds) { const res = cr.conds.map((cd) => testCond(v, disp, cd)); ok = ok && (cr.join === 'ou' ? res.some(Boolean) : res.every(Boolean)); }
        if (!ok) { visOthers = false; break; }
      }
      if (!visOthers) continue;
      const v = S.val(r, c);
      const d = S.display(r, c) || '(Vazias)';
      if (!items.has(d)) items.set(d, v);
      if (typeof v === 'number') { numeric++; if (/[dy]/.test((S.style(r, c) || {}).nf || '')) dates++; }
      total++;
    }
    const sorted = [...items.entries()].sort((a, b) => (a[0] === '(Vazias)' ? 1 : b[0] === '(Vazias)' ? -1 : cmpVals(a[1], b[1])));
    const kind = dates > total / 2 ? 'Data' : numeric > total / 2 ? 'Número' : 'Texto';
    S.closeMenus();
    const el = document.createElement('div');
    el.className = 'menu fmenu';
    const head = S.display(f.rng.r1, c) || S.colName(c);
    el.innerHTML = `
      <div class="mi" data-a="az"><span class="mic">${S.icon('sortaz', 16)}</span><span class="mil">${kind === 'Número' ? 'Classificar do Menor para o Maior' : kind === 'Data' ? 'Classificar do Mais Antigo para o Mais Novo' : 'Classificar de A a Z'}</span></div>
      <div class="mi" data-a="za"><span class="mic">${S.icon('sortza', 16)}</span><span class="mil">${kind === 'Número' ? 'Classificar do Maior para o Menor' : kind === 'Data' ? 'Classificar do Mais Novo para o Mais Antigo' : 'Classificar de Z a A'}</span></div>
      <div class="msep"></div>
      <div class="mi${f.crit[k] ? '' : ' dis'}" data-a="clear"><span class="mic">${S.icon('clearf', 16)}</span><span class="mil">Limpar Filtro de "${esc(head)}"</span></div>
      <div class="mi hassub" data-a="cond"><span class="mic"></span><span class="mil">Filtros de ${kind}</span><span class="mia">›</span></div>
      <div class="msep"></div>
      <input class="fsearch" placeholder="Pesquisar">
      <div class="flist"><label><input type="checkbox" data-all="1"> (Selecionar Tudo)</label>${sorted.map(([d]) => `<label><input type="checkbox" value="${esc(d)}" ${!cur.vals || cur.vals.includes(d) ? 'checked' : ''}> ${esc(d)}</label>`).join('')}</div>
      <div class="fbtns"><button class="btn pri" data-a="ok">OK</button><button class="btn" data-a="cancel">Cancelar</button></div>`;
    document.body.appendChild(el);
    const r = btn.getBoundingClientRect();
    el.style.left = Math.min(r.left, innerWidth - 300) + 'px';
    const eh = el.offsetHeight;
    el.style.top = (r.bottom + 2 + eh > innerHeight - 4 ? Math.max(4, innerHeight - eh - 4) : r.bottom + 2) + 'px';
    const boxes = () => [...el.querySelectorAll('.flist input[value]')];
    const all = el.querySelector('[data-all]');
    const syncAll = () => { const b = boxes(); const n = b.filter((x) => x.checked).length; all.checked = n === b.length; all.indeterminate = n > 0 && n < b.length; };
    syncAll();
    all.addEventListener('change', () => boxes().forEach((x) => { if (x.parentNode.style.display !== 'none') x.checked = all.checked; }));
    el.querySelector('.flist').addEventListener('change', (ev) => { if (!ev.target.dataset.all) syncAll(); });
    el.querySelector('.fsearch').addEventListener('input', (ev) => { const q = ev.target.value.toLowerCase(); boxes().forEach((x) => { x.parentNode.style.display = x.value.toLowerCase().includes(q) ? '' : 'none'; }); });
    el.addEventListener('click', (ev) => {
      const a = ev.target.closest('[data-a]'); if (!a) return;
      const act = a.dataset.a;
      if (act === 'cancel') { S.closeMenus(); return; }
      if (act === 'az' || act === 'za') { S.closeMenus(); S.sortRange(f.rng, [{ col: c, desc: act === 'za' }], true); return; }
      if (act === 'clear') { S.closeMenus(); S.mutate(() => { delete f.crit[k]; S.applyFilter(true); }); return; }
      if (act === 'ok') {
        const b = boxes();
        const chosen = b.filter((x) => x.checked).map((x) => x.value);
        S.closeMenus();
        if (!chosen.length) { S.toast('Marque pelo menos um item.'); return; }
        S.mutate(() => {
          if (chosen.length === b.length && !cur.conds) delete f.crit[k];
          else f.crit[k] = { vals: chosen.length === b.length ? null : chosen, conds: cur.conds, join: cur.join };
          S.applyFilter(true);
        });
        return;
      }
    });
    const condItem = el.querySelector('[data-a=cond]');
    condItem.addEventListener('mouseenter', () => {
      document.querySelectorAll('.menu').forEach((x) => { if (x !== el) x.remove(); });
      const rr = condItem.getBoundingClientRect();
      const ops = kind === 'Texto'
        ? [['eq', 'É Igual a...'], ['ne', 'É Diferente de...'], '-', ['begins', 'Começa com...'], ['ends', 'Termina com...'], '-', ['contains', 'Contém...'], ['ncontains', 'Não Contém...']]
        : kind === 'Data'
          ? [['eq', 'É Igual a...'], ['lt', 'Antes de...'], ['gt', 'Depois de...']]
          : [['eq', 'É Igual a...'], ['ne', 'É Diferente de...'], '-', ['gt', 'É Maior do que...'], ['ge', 'É Maior ou Igual a...'], ['lt', 'É Menor do que...'], ['le', 'É Menor ou Igual a...']];
      const sm = S.menu({ x: rr.right - 2, y: rr.top, altX: rr.left }, ops.map((o) => (o === '-' ? '-' : { label: o[1], onClick: () => customFilter(c, o[0], kind) })), { sub: true });
      sm.dataset.level = 1;
    });
    setTimeout(() => el.querySelector('.fsearch').focus(), 0);
  };
  const OPNAMES = [['eq', 'é igual a'], ['ne', 'é diferente de'], ['gt', 'é maior do que'], ['ge', 'é maior ou igual a'], ['lt', 'é menor do que'], ['le', 'é menor ou igual a'], ['begins', 'começa com'], ['ends', 'termina com'], ['contains', 'contém'], ['ncontains', 'não contém']];
  function customFilter(c, op, kind) {
    const m = S.meta(); const f = m.filter; const k = c - f.rng.c1;
    const head = S.display(f.rng.r1, c) || S.colName(c);
    const sel = (id, v) => `<select id="${id}"><option value=""></option>${OPNAMES.map(([o, l]) => `<option value="${o}" ${o === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
    S.dialog({
      title: 'Personalizar AutoFiltro', width: 480,
      body: `<p>Mostrar linhas onde:<br><b>${esc(head)}</b></p>
        <div class="cfrow">${sel('cf-o1', op)}<input id="cf-v1" placeholder="${kind === 'Data' ? 'dd/mm/aaaa' : ''}"></div>
        <div class="cfjoin"><label><input type="radio" name="cfj" value="e" checked> E</label><label><input type="radio" name="cfj" value="ou"> Ou</label></div>
        <div class="cfrow">${sel('cf-o2', '')}<input id="cf-v2"></div>
        <p class="muted">Dica: números sem ponto de milhar, por exemplo 100000.</p>`,
      onOpen: (d) => setTimeout(() => d.querySelector('#cf-v1').focus(), 0),
      buttons: [{ label: 'OK', primary: true, onClick: (d) => {
        const conds = [];
        const conv = (v) => { if (kind === 'Data') { const mm = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(v.trim()); if (mm) { const y = +mm[3] < 100 ? 2000 + +mm[3] : +mm[3]; return String(Math.round(Date.UTC(y, +mm[2] - 1, +mm[1]) / 86400000 + 25569)); } } return v; };
        const o1 = d.querySelector('#cf-o1').value, v1 = d.querySelector('#cf-v1').value;
        const o2 = d.querySelector('#cf-o2').value, v2 = d.querySelector('#cf-v2').value;
        if (o1 && v1 !== '') conds.push({ op: o1, v: conv(v1) });
        if (o2 && v2 !== '') conds.push({ op: o2, v: conv(v2) });
        if (!conds.length) return false;
        const join = d.querySelector('input[name=cfj]:checked').value;
        setTimeout(() => S.mutate(() => { f.crit[k] = { vals: null, conds, join }; S.applyFilter(true); }), 0);
      } }, { label: 'Cancelar' }],
    });
  }
  document.addEventListener('mousedown', (ev) => {
    const b = ev.target.closest('.fbtn');
    if (!b) return;
    ev.preventDefault(); ev.stopPropagation();
    if (S.edit && !S.commitEdit()) return;
    S.filterMenu(+b.dataset.fbtn, b);
  }, true);

  // ======================= VALIDAÇÃO DE DADOS =======================
  S.dvAt = (r, c, m = S.meta()) => { for (let k = m.dv.length - 1; k >= 0; k--) if (S.inRng(m.dv[k].rng, r, c)) return m.dv[k]; return null; };
  S.dvItems = (dv) => {
    if (dv.list) return dv.list;
    const g = S.parseRange(dv.src);
    if (!g) return [];
    const i = g.sheet ? S.book.sheets.findIndex((x) => x.name === g.sheet) : S.cur;
    const out = [];
    for (let r = g.r1; r <= g.r2; r++) for (let c = g.c1; c <= g.c2; c++) { const v = S.display(r, c, S.book.sheets[i], i); if (v !== '') out.push(v); }
    return out;
  };
  S.checkDV = (r, c, text) => {
    const dv = S.dvAt(r, c);
    if (!dv || text === '' || text[0] === '=') return null;
    const items = S.dvItems(dv);
    if (items.some((x) => x.toLowerCase() === text.trim().toLowerCase())) return null;
    return 'Este valor não corresponde às restrições de validação de dados definidas para esta célula.\n\nEscolha um item da lista: clique na seta ao lado da célula (ou Alt+↓).';
  };
  S.openDVList = () => {
    const dv = S.dvAt(S.sel.r, S.sel.c);
    if (!dv) return;
    const items = S.dvItems(dv);
    const td = S.tds[S.sel.r] && S.tds[S.sel.r][S.sel.c];
    if (!td) return;
    const r = td.getBoundingClientRect();
    const m = S.menu({ x: r.left, y: r.bottom }, items.map((it) => ({ label: it, onClick: () => { S.mutate(() => S.applyInput(S.sel.r, S.sel.c, it)); S.updateBar(); } })));
    m.classList.add('dvlist');
    m.style.minWidth = r.width + 'px';
  };
  function paintDVButton() {
    const b = document.getElementById('dvbtn');
    const dv = S.dvAt(S.sel.r, S.sel.c);
    const rc = dv && S.cellRect(S.sel.r, S.sel.c);
    if (!rc || S.edit) { b.style.display = 'none'; return; }
    Object.assign(b.style, { display: 'block', left: rc.x + rc.w + 1 + 'px', top: rc.y + rc.h - 19 + 'px' });
  }
  S.on('selection', paintDVButton);
  S.on('editstart', () => { document.getElementById('dvbtn').style.display = 'none'; });
  document.addEventListener('mousedown', (ev) => { if (ev.target.id === 'dvbtn') { ev.preventDefault(); ev.stopPropagation(); S.openDVList(); } }, true);
  S.registerCmd('dataValidation', () => {
    const g = S.sel.rng;
    const cur = S.dvAt(S.sel.r, S.sel.c);
    const fonte = cur ? (cur.list ? cur.list.join(';') : '=' + cur.src) : '';
    S.dialog({
      title: 'Validação de Dados', width: 460,
      body: `<div class="dvtabs"><span class="on">Configurações</span></div>
        <fieldset><legend>Critério de validação</legend>
        <label>Permitir:<select id="dv-t"><option value="any">Qualquer valor</option><option value="list" ${cur ? 'selected' : ''}>Lista</option></select></label>
        <div id="dv-l"><label class="chk"><input type="checkbox" checked disabled> Ignorar em branco</label><label class="chk"><input type="checkbox" checked disabled> Menu suspenso na célula</label>
        <label>Fonte:<input id="dv-src" value="${esc(fonte)}" placeholder="Papelaria;Informática;Limpeza  ou  =$F$20:$F$24"></label></div></fieldset>
        <p class="muted">Itens digitados: separe com ponto e vírgula ( ; ). Lista de um intervalo: comece com = (ex.: =$F$20:$F$24).</p>`,
      onOpen: (d) => {
        const t = d.querySelector('#dv-t');
        const upd = () => { d.querySelector('#dv-l').style.display = t.value === 'list' ? '' : 'none'; };
        t.addEventListener('change', upd); upd();
      },
      buttons: [
        { label: 'Limpar Tudo', left: true, onClick: () => { setTimeout(() => S.mutate(() => { const m = S.meta(); m.dv = m.dv.filter((x) => !(x.rng.r1 >= g.r1 && x.rng.r2 <= g.r2 && x.rng.c1 >= g.c1 && x.rng.c2 <= g.c2)); m.dv.forEach((x) => { /* mantém */ }); }, { batch: false }), 0); } },
        { label: 'OK', primary: true, onClick: (d) => {
          const t = d.querySelector('#dv-t').value;
          const src = d.querySelector('#dv-src').value.trim();
          if (t === 'list' && !src) { S.alert('Digite a Fonte da lista.', 'Validação de Dados'); return false; }
          let item = null;
          if (t === 'list') {
            if (src[0] === '=') {
              const rg = S.parseRange(src);
              if (!rg) { S.alert('A Fonte não é um intervalo válido. Exemplo: =$F$20:$F$24', 'Validação de Dados'); return false; }
              item = { rng: Object.assign({}, g), src: src.slice(1) };
            } else item = { rng: Object.assign({}, g), list: src.split(';').map((x) => x.trim()).filter(Boolean) };
          }
          setTimeout(() => S.mutate(() => {
            const m = S.meta();
            m.dv = m.dv.filter((x) => !(x.rng.r1 >= g.r1 && x.rng.r2 <= g.r2 && x.rng.c1 >= g.c1 && x.rng.c2 <= g.c2));
            if (item) m.dv.push(item);
          }, { batch: false }), 0);
        } }, { label: 'Cancelar' }],
    });
  });

  // ======================= TEXTO PARA COLUNAS =======================
  S.registerCmd('textToCols', () => {
    const g = S.sel.rng;
    if (g.c1 !== g.c2) { S.alert('O Texto para Colunas só converte uma coluna por vez.\n\nSelecione apenas uma coluna (por exemplo, C15:C22).', 'Texto para Colunas'); return; }
    const lines = [];
    for (let r = g.r1; r <= Math.min(g.r2, g.r1 + 500); r++) lines.push(S.display(r, g.c1));
    let step = 1;
    const state = { delims: { tab: true, semi: false, comma: false, space: false, other: false }, otherCh: '', dest: S.addr(g.r1, g.c1, true) };
    const split = (t) => {
      const chars = [];
      if (state.delims.tab) chars.push('\t'); if (state.delims.semi) chars.push(';'); if (state.delims.comma) chars.push(','); if (state.delims.space) chars.push(' ');
      if (state.delims.other && state.otherCh) chars.push(state.otherCh);
      if (!chars.length) return [t];
      const re = new RegExp('[' + chars.map((c) => c.replace(/[\]\\^-]/g, '\\$&')).join('') + ']');
      return t.split(re);
    };
    const render = (d) => {
      const b = d.querySelector('.dlg-b');
      const prev = `<div class="tcprev"><table>${lines.slice(0, 8).map((l) => `<tr>${split(l).map((p) => `<td>${esc(p)}</td>`).join('')}</tr>`).join('')}</table></div>`;
      if (step === 1) b.innerHTML = `<p><b>Etapa 1 de 3</b> · Escolha o tipo de arquivo que melhor descreve seus dados:</p>
        <label><input type="radio" name="tt" checked> <b>Delimitado</b> · caracteres como vírgulas ou tabulações separam cada campo.</label>
        <label class="dis"><input type="radio" name="tt" disabled> Largura fixa (não disponível no simulador)</label>
        <p>Visualização dos dados selecionados:</p><div class="tcprev"><pre>${lines.slice(0, 8).map(esc).join('\n')}</pre></div>`;
      else if (step === 2) {
        b.innerHTML = `<p><b>Etapa 2 de 3</b> · Defina os delimitadores dos seus dados.</p>
          <fieldset><legend>Delimitadores</legend>
          ${[['tab', 'Tabulação'], ['semi', 'Ponto e vírgula'], ['comma', 'Vírgula'], ['space', 'Espaço']].map(([k, l]) => `<label class="chk"><input type="checkbox" data-d="${k}" ${state.delims[k] ? 'checked' : ''}> ${l}</label>`).join('')}
          <label class="chk"><input type="checkbox" data-d="other" ${state.delims.other ? 'checked' : ''}> Outros: <input id="tc-o" maxlength="1" style="width:34px" value="${esc(state.otherCh)}"></label></fieldset>
          <p>Visualização dos dados:</p>${prev}`;
        b.querySelectorAll('[data-d]').forEach((x) => x.addEventListener('change', () => { state.delims[x.dataset.d] = x.checked; render(d); }));
        b.querySelector('#tc-o').addEventListener('input', (ev) => { state.otherCh = ev.target.value; state.delims.other = !!ev.target.value; render(d); setTimeout(() => { const o = d.querySelector('#tc-o'); o.focus(); o.setSelectionRange(9, 9); }, 0); });
      } else {
        b.innerHTML = `<p><b>Etapa 3 de 3</b> · Formato dos dados da coluna: Geral.</p>
          <label>Destino: <input id="tc-dest" value="${esc(state.dest)}"></label>
          <p class="muted">O Destino é a célula onde a primeira parte vai ficar. Se deixar a própria coluna, o texto original é substituído.</p>${prev}`;
        b.querySelector('#tc-dest').addEventListener('input', (ev) => { state.dest = ev.target.value; });
      }
      const f = d.querySelector('.dlg-f');
      f.querySelector('[data-b=back]').disabled = step === 1;
      f.querySelector('[data-b=next]').disabled = step === 3;
    };
    const { dlg } = S.dialog({
      title: 'Assistente para Converter Texto em Colunas', width: 600, body: '',
      buttons: [
        { label: 'Cancelar', left: true },
        { label: '< Voltar', onClick: (d) => { step = Math.max(1, step - 1); render(d); return false; } },
        { label: 'Avançar >', onClick: (d) => { step = Math.min(3, step + 1); render(d); return false; } },
        { label: 'Concluir', primary: true, onClick: () => {
          const dest = S.parseRef(state.dest.replace(/^=/, '').replace(/^.*!/, ''));
          if (!dest) { S.alert('Destino inválido. Exemplo: $D$15', 'Texto para Colunas'); return false; }
          const parts = lines.map(split);
          const width = Math.max(...parts.map((p) => p.length));
          let occupied = false;
          for (let i = 0; i < parts.length; i++) for (let j = 0; j < width; j++) {
            const rr = dest.r + i, cc = dest.c + j;
            if (cc === g.c1 && rr >= g.r1 && rr <= g.r2) continue;
            if (!S.isEmpty(rr, cc)) occupied = true;
          }
          const run = () => S.mutate(() => {
            parts.forEach((p, i) => p.forEach((v, j) => { S.applyInput(dest.r + i, dest.c + j, v === '' ? '' : (/^[=+\-]/.test(v) ? "'" + v : v)); }));
            S.selectRange({ r1: dest.r, c1: dest.c, r2: dest.r + parts.length - 1, c2: dest.c + width - 1 });
          });
          if (occupied) setTimeout(() => S.confirm('Já existem dados aqui. Deseja substituí-los?', 'Texto para Colunas', run), 0);
          else setTimeout(run, 0);
        } },
      ],
    });
    dlg.querySelectorAll('.dlg-f .btn').forEach((b) => { if (b.textContent === '< Voltar') b.dataset.b = 'back'; if (b.textContent === 'Avançar >') b.dataset.b = 'next'; });
    render(dlg);
  });

  // ======================= PREENCHIMENTO RELÂMPAGO =======================
  function tokens(s) {
    const out = [];
    const re = /[A-Za-zÀ-ÿ0-9]+/g;
    let m;
    while ((m = re.exec(s))) out.push(m[0]);
    return out;
  }
  const CASES = [(x) => x, (x) => x.toUpperCase(), (x) => x.toLowerCase(), (x) => x.charAt(0).toUpperCase() + x.slice(1).toLowerCase()];
  function programsFor(src, ex) {
    const progs = [];
    const tk = tokens(src);
    for (let i = 0; i < tk.length; i++) for (let k = 0; k < CASES.length; k++) {
      if (CASES[k](tk[i]) === ex) progs.push({ parts: [{ t: i, k }] });
      // token contado do fim
      if (CASES[k](tk[i]) === ex) progs.push({ parts: [{ t: i - tk.length, k }] });
    }
    // dois tokens com separador
    for (let i = 0; i < tk.length; i++) for (let j = 0; j < tk.length; j++) if (i !== j) for (const sep of [' ', '.', ', ', '-', '_', '']) for (let k = 0; k < CASES.length; k++) {
      if (CASES[k](tk[i]) + sep + CASES[k](tk[j]) === ex) progs.push({ parts: [{ t: i, k }, { sep }, { t: j, k }] });
    }
    // texto antes/depois de um caractere
    for (const ch of ['@', ',', ' ', '.', '-']) {
      const p = src.indexOf(ch);
      if (p > 0) { if (src.slice(0, p).trim() === ex) progs.push({ before: ch }); if (src.slice(p + 1).trim() === ex) progs.push({ after: ch }); }
    }
    return progs;
  }
  function runProg(pr, src) {
    if (pr.before) { const p = src.indexOf(pr.before); return p > 0 ? src.slice(0, p).trim() : null; }
    if (pr.after) { const p = src.indexOf(pr.after); return p > 0 ? src.slice(p + 1).trim() : null; }
    const tk = tokens(src);
    let out = '';
    for (const part of pr.parts) {
      if (part.sep !== undefined) { out += part.sep; continue; }
      const i = part.t < 0 ? tk.length + part.t : part.t;
      if (i < 0 || i >= tk.length) return null;
      out += CASES[part.k](tk[i]);
    }
    return out;
  }
  S.flashFill = () => {
    const c = S.sel.c;
    let r = S.sel.r;
    // linhas da coluna atual: exemplos acima, preenche abaixo
    let top = r;
    while (top > 0 && !S.isBlankVal(S.val(top - 1, c)) && typeof S.val(top - 1, c) === 'string') top--;
    // cabeçalho: primeira linha de texto da coluna
    const examples = [];
    // fonte: coluna à esquerda com dados
    let srcC = c - 1;
    while (srcC >= 0 && S.isBlankVal(S.val(r, srcC)) && S.isBlankVal(S.val(Math.max(top, r - 1), srcC))) srcC--;
    if (srcC < 0) { S.alert('O Preenchimento Relâmpago precisa de dados na coluna ao lado.', 'Preenchimento Relâmpago'); return; }
    // encontra o bloco de dados da coluna fonte
    let r1 = r; while (r1 > 0 && !S.isBlankVal(S.val(r1 - 1, srcC))) r1--;
    let r2 = r; while (!S.isBlankVal(S.val(r2 + 1, srcC))) r2++;
    // pula o cabeçalho (primeira linha cuja célula alvo é texto igual ao título)
    const hdrRow = r1;
    for (let rr = hdrRow + 1; rr <= r2; rr++) {
      const ex = S.val(rr, c);
      if (typeof ex === 'string' && ex !== '') examples.push({ src: String(S.display(rr, srcC)), ex, r: rr });
    }
    if (!examples.length) { S.alert('Digite pelo menos um exemplo na coluna (por exemplo, Bruna em D5) e depois use o Preenchimento Relâmpago na célula de baixo.', 'Preenchimento Relâmpago'); return; }
    // procura o 1º programa que explica todos os exemplos, considerando as colunas à esquerda
    let found = null, foundC = srcC;
    for (let sc = srcC; sc >= Math.max(0, srcC - 3) && !found; sc--) {
      const exs = examples.map((e) => ({ src: String(S.display(e.r, sc)), ex: e.ex }));
      const cands = programsFor(exs[0].src, exs[0].ex);
      found = cands.find((pr) => exs.every((e) => runProg(pr, e.src) === e.ex)) || null;
      if (found) foundC = sc;
    }
    if (!found) { S.alert('O Preenchimento Relâmpago não reconheceu um padrão.\n\nDigite mais um exemplo e tente de novo.', 'Preenchimento Relâmpago'); return; }
    let n = 0;
    S.mutate(() => {
      for (let rr = hdrRow + 1; rr <= r2; rr++) {
        if (!S.isEmpty(rr, c)) continue;
        const out = runProg(found, String(S.display(rr, foundC)));
        if (out !== null) { S.setCell(rr, c, out); n++; }
      }
    });
    S.toast(n ? `Preenchimento Relâmpago: ${n} células preenchidas.` : 'Nada para preencher.');
  };
  S.registerCmd('flashFill', () => S.flashFill());

  // ======================= REMOVER DUPLICADAS =======================
  S.registerCmd('removeDup', () => {
    const g = S.sel.rng.r1 === S.sel.rng.r2 ? S.dataRegion(S.sel.r, S.sel.c) : S.sel.rng;
    const hdr = hasHeaderGuess(g);
    S.selectRange(g);
    S.confirm(`Remover as linhas repetidas de ${S.rngText(g)}${hdr ? ' (a primeira linha é cabeçalho)' : ''}?\nTodas as colunas são comparadas.`, 'Remover Duplicadas', () => {
      const seen = new Set(), keep = [];
      for (let r = hdr ? g.r1 + 1 : g.r1; r <= g.r2; r++) {
        const key = []; const raw = [];
        for (let c = g.c1; c <= g.c2; c++) { key.push(S.display(r, c).toLowerCase()); raw.push(S.isFormula(r, c) ? S.hf.getCellFormula(S.at(r, c)) : S.raw(r, c)); }
        const k = key.join('\u0001');
        if (!seen.has(k)) { seen.add(k); keep.push(raw); }
      }
      const total = g.r2 - (hdr ? g.r1 + 1 : g.r1) + 1;
      S.mutate(() => {
        const start = hdr ? g.r1 + 1 : g.r1;
        const arr = [];
        for (let i = 0; i < total; i++) arr.push(keep[i] ? keep[i].map((v) => (v === undefined ? null : v)) : new Array(g.c2 - g.c1 + 1).fill(null));
        S.setRange(start, g.c1, arr);
      });
      S.alert(`${total - keep.length} valores duplicados encontrados e removidos; ${keep.length} valores exclusivos permanecem.`, 'Remover Duplicadas');
    }, 'OK');
  });

  // ======================= TABELAS =======================
  S.tableAt = (r, c, m = S.meta()) => (m.tables || []).find((t) => S.inRng(t.rng, r, c)) || null;
  S.registerCmd('table', () => {
    const m = S.meta();
    if (S.tableAt(S.sel.r, S.sel.c)) { S.toast('Esta célula já está numa tabela. Veja a guia Design da Tabela.'); S.activeTab = 'tabela'; S.renderRibbon(); return; }
    const g = S.sel.rng.r1 === S.sel.rng.r2 && S.sel.rng.c1 === S.sel.rng.c2 ? S.dataRegion(S.sel.r, S.sel.c) : S.sel.rng;
    S.selectRange(g);
    S.dialog({
      title: 'Criar Tabela', width: 380,
      body: `<label>Onde estão os dados da tabela?<input id="tb-r" value="${esc(S.rngText(g, true))}"></label><label class="chk"><input type="checkbox" id="tb-h" ${hasHeaderGuess(g) || true ? 'checked' : ''}> Minha tabela tem cabeçalhos</label>`,
      buttons: [{ label: 'OK', primary: true, onClick: (d) => {
        const rg = S.parseRange(d.querySelector('#tb-r').value);
        if (!rg) { S.alert('Intervalo inválido.', 'Criar Tabela'); return false; }
        const header = d.querySelector('#tb-h').checked;
        if (m.tables.some((t) => !(t.rng.r2 < rg.r1 || t.rng.r1 > rg.r2 || t.rng.c2 < rg.c1 || t.rng.c1 > rg.c2))) { S.alert('Uma tabela não pode sobrepor outra.', 'Criar Tabela'); return false; }
        setTimeout(() => S.mutate(() => {
          let n = 1; while (S.book.sheets.some((x) => x.tables.some((t) => t.name === 'Tabela' + n))) n++;
          if (!header) { // cria cabeçalho Coluna1, Coluna2...
            S.hf.addRows(S.sid(), [rg.r1, 0]);
            for (let c = rg.c1; c <= rg.c2; c++) S.setCell(rg.r1, c, 'Coluna' + (c - rg.c1 + 1));
            rg.r2++;
          }
          // tira o preenchimento cinza dos dados para mostrar o estilo da tabela (mantém as células de resposta amarelas)
          for (let r = rg.r1; r <= rg.r2; r++) for (let c = rg.c1; c <= rg.c2; c++) {
            const st = m.st[r + ',' + c];
            if (st && st.bg && ['F2F2F2', 'D9D9D9'].includes(st.bg)) S.setStyle(r, c, { bg: null, bd: null, bc: null, b: r === rg.r1 ? 1 : st.b });
          }
          m.tables.push({ rng: rg, name: 'Tabela' + n, header: true, totals: false, banded: true, filterBtn: true });
          if (!m.filter) m.filter = { rng: Object.assign({}, rg), crit: {}, table: 'Tabela' + n };
          S.selectRange({ r1: S.sel.r, c1: S.sel.c, r2: S.sel.r, c2: S.sel.c });
        }), 0);
        setTimeout(() => { S.activeTab = 'tabela'; S.renderRibbon(); }, 50);
      } }, { label: 'Cancelar' }],
    });
  });
  S.registerCmd('tableOpt', (opt, on) => {
    const t = S.tableAt(S.sel.r, S.sel.c);
    if (!t) return;
    const m = S.meta();
    S.mutate(() => {
      if (opt === 'totals') {
        if (on && !t.totals) {
          const rr = t.rng.r2 + 1;
          for (let c = t.rng.c1; c <= t.rng.c2; c++) if (!S.isEmpty(rr, c)) throw new Error('ocupado');
          t.rng.r2 = rr; t.totals = true;
          S.setCell(rr, t.rng.c1, 'Total');
          // soma na última coluna numérica
          for (let c = t.rng.c2; c >= t.rng.c1; c--) {
            if (typeof S.val(rr - 1, c) === 'number') { S.setCell(rr, c, `=SUBTOTAL(109;${S.addr(t.rng.r1 + 1, c)}:${S.addr(rr - 1, c)})`); const nf = (S.style(rr - 1, c) || {}).nf; if (nf) S.setStyle(rr, c, { nf }); break; }
          }
        } else if (!on && t.totals) {
          S.clearRange({ r1: t.rng.r2, c1: t.rng.c1, r2: t.rng.r2, c2: t.rng.c2 });
          t.rng.r2--; t.totals = false;
        }
        if (m.filter && m.filter.table === t.name) m.filter.rng = { r1: t.rng.r1, c1: t.rng.c1, r2: t.totals ? t.rng.r2 - 1 : t.rng.r2, c2: t.rng.c2 };
      } else if (opt === 'filterBtn') {
        t.filterBtn = on;
        if (!on && m.filter && m.filter.table === t.name) { m.filter = null; m.hidden = []; S.needRecalc(); }
        if (on && !m.filter) m.filter = { rng: Object.assign({}, t.rng), crit: {}, table: t.name };
      } else t[opt] = on;
    }, { errorMsg: 'Não há espaço logo abaixo da tabela para a Linha de Totais.' });
    S.renderRibbon();
  });
  S.registerCmd('tableToRange', () => {
    const t = S.tableAt(S.sel.r, S.sel.c);
    if (!t) return;
    S.confirm('Deseja converter a tabela em um intervalo normal?', 'Converter em Intervalo', () => S.mutate(() => {
      const m = S.meta();
      // mantém as cores atuais como formatação comum
      for (let r = t.rng.r1; r <= t.rng.r2; r++) for (let c = t.rng.c1; c <= t.rng.c2; c++) {
        const st = m.st[r + ',' + c] || {};
        if (!st.bg) {
          if (r === t.rng.r1) S.setStyle(r, c, { bg: '4472C4', fc: 'FFFFFF', b: 1 });
          else if (t.banded !== false && (r - t.rng.r1) % 2 === 1) S.setStyle(r, c, { bg: 'D9E1F2' });
        }
      }
      m.tables = m.tables.filter((x) => x !== t);
      if (m.filter && m.filter.table === t.name) { m.filter = null; m.hidden = []; S.needRecalc(); }
    }), 'Sim', 'Não');
  });
  // coluna calculada: fórmula digitada na 1ª linha de dados se espalha pela coluna
  S.afterCellInput = (r, c, text) => {
    const t = S.tableAt(r, c);
    if (!t || !text || text[0] !== '=' || r === t.rng.r1) return;
    const last = t.totals ? t.rng.r2 - 1 : t.rng.r2;
    for (let rr = t.rng.r1 + 1; rr <= last; rr++) if (rr !== r && !S.isEmpty(rr, c)) return;
    for (let rr = t.rng.r1 + 1; rr <= last; rr++) {
      if (rr === r) continue;
      S.hf.copy({ start: S.at(r, c), end: S.at(r, c) });
      S.hf.paste(S.at(rr, c));
    }
    setTimeout(() => S.toast('Coluna calculada: a fórmula foi preenchida em toda a coluna da tabela.'), 50);
  };

  // ======================= FORMATAÇÃO CONDICIONAL =======================
  const PRESETS = [
    ['Preenchimento Vermelho Claro e Texto Vermelho Escuro', { bg: 'FFC7CE', fc: '9C0006' }],
    ['Preenchimento Amarelo e Texto Amarelo Escuro', { bg: 'FFEB9C', fc: '9C5700' }],
    ['Preenchimento Verde e Texto Verde Escuro', { bg: 'C6EFCE', fc: '006100' }],
    ['Preenchimento Vermelho Claro', { bg: 'FFC7CE' }],
    ['Texto Vermelho', { fc: 'C00000' }],
  ];
  function cfDialog(op, title, label) {
    const g = Object.assign({}, S.sel.rng);
    const two = op === 'between';
    const text = op === 'contains';
    S.dialog({
      title, width: 520,
      body: `<p>${esc(label)}</p><div class="cfrow"><input id="cf1" ${text ? '' : 'inputmode="decimal"'}>${two ? ' e <input id="cf2" inputmode="decimal">' : ''} com <select id="cfp">${PRESETS.map((p, i) => `<option value="${i}">${esc(p[0])}</option>`).join('')}</select></div>
        <p class="muted">Aplica-se a ${esc(S.rngText(g, true))}. Números sem ponto de milhar (ex.: 100000).</p>`,
      buttons: [{ label: 'OK', primary: true, onClick: (d) => {
        const a = d.querySelector('#cf1').value.trim();
        if (a === '') return false;
        const num = (s) => { const t = s.replace(/\s/g, '').replace(/\.(?=\d{3}\b)/g, '').replace(',', '.'); return +t; };
        const rule = { type: 'cell', op, rng: g, fmt: PRESETS[+d.querySelector('#cfp').value][1] };
        if (text || (op === 'eq' && isNaN(num(a)))) rule.t1 = a; else rule.v1 = num(a);
        if (two) rule.v2 = num(d.querySelector('#cf2').value);
        if (!text && rule.v1 !== undefined && isNaN(rule.v1)) { S.alert('Digite um número.', title); return false; }
        setTimeout(() => S.mutate(() => { S.meta().cf.push(rule); }, { batch: false }), 0);
      } }, { label: 'Cancelar' }],
    });
  }
  const SCALES = [
    ['Verde - Amarelo - Vermelho', ['63BE7B', 'FFEB84', 'F8696B']], ['Vermelho - Amarelo - Verde', ['F8696B', 'FFEB84', '63BE7B']],
    ['Verde - Branco - Vermelho', ['63BE7B', 'FCFCFF', 'F8696B']], ['Vermelho - Branco - Verde', ['F8696B', 'FCFCFF', '63BE7B']],
    ['Azul - Branco - Vermelho', ['5A8AC6', 'FCFCFF', 'F8696B']], ['Branco - Verde', ['FCFCFF', '63BE7B']], ['Verde - Branco', ['63BE7B', 'FCFCFF']], ['Branco - Vermelho', ['FCFCFF', 'F8696B']],
  ];
  S.cfMenu = () => {
    const add = (rule) => S.mutate(() => { rule.rng = Object.assign({}, S.sel.rng); S.meta().cf.push(rule); }, { batch: false });
    return [
      { label: 'Realçar Regras das Células', sub: [
        { label: 'É Maior do que...', onClick: () => cfDialog('gt', 'É Maior do que', 'Formatar células que são MAIORES DO QUE:') },
        { label: 'É Menor do que...', onClick: () => cfDialog('lt', 'É Menor do que', 'Formatar células que são MENORES DO QUE:') },
        { label: 'Está Entre...', onClick: () => cfDialog('between', 'Está Entre', 'Formatar células que estão ENTRE:') },
        { label: 'É Igual a...', onClick: () => cfDialog('eq', 'É Igual a', 'Formatar células que são IGUAIS A:') },
        { label: 'Texto que Contém...', onClick: () => cfDialog('contains', 'Texto que Contém', 'Formatar células que contêm o texto:') },
      ] },
      { label: 'Barras de Dados', sub: [['Azul', '638EC6'], ['Verde', '63C384'], ['Vermelho', 'FF555A'], ['Laranja', 'FFB628']].map(([l, c]) => ({ label: 'Barra ' + l, onClick: () => add({ type: 'bar', color: c }) })) },
      { label: 'Escalas de Cor', sub: SCALES.map(([l, cs]) => ({ label: l, onClick: () => add({ type: 'scale', colors: cs }) })) },
      '-',
      { label: 'Limpar Regras', sub: [
        { label: 'Limpar Regras das Células Selecionadas', onClick: () => S.mutate(() => { const g = S.sel.rng; const m = S.meta(); m.cf = m.cf.filter((x) => x.type === 'status' || !(x.rng.r1 >= g.r1 && x.rng.r2 <= g.r2 && x.rng.c1 >= g.c1 && x.rng.c2 <= g.c2) && !S.inRng(g, x.rng.r1, x.rng.c1)); }, { batch: false }) },
        { label: 'Limpar Regras da Planilha Inteira', onClick: () => S.mutate(() => { const m = S.meta(); m.cf = m.cf.filter((x) => x.type === 'status'); }, { batch: false }) },
      ] },
      { label: 'Gerenciar Regras...', onClick: () => manageRules() },
    ];
  };
  function ruleName(x) {
    if (x.type === 'scale') return 'Escala de Cores';
    if (x.type === 'bar') return 'Barra de Dados';
    const ops = { gt: 'Valor da célula > ', lt: 'Valor da célula < ', between: 'Valor da célula entre ', eq: 'Valor da célula = ', contains: 'Texto que contém ' };
    return ops[x.op] + (x.t1 !== undefined ? '"' + x.t1 + '"' : x.v1) + (x.op === 'between' ? ' e ' + x.v2 : '');
  }
  function manageRules() {
    const m = S.meta();
    const rules = m.cf.map((x, i) => ({ x, i })).filter((o) => o.x.type !== 'status').reverse();
    S.dialog({
      title: 'Gerenciador de Regras de Formatação Condicional', width: 560,
      body: rules.length ? `<p class="muted">A regra de cima tem prioridade.</p><table class="sortt"><thead><tr><th>Regra</th><th>Aplica-se a</th><th></th></tr></thead><tbody>${rules.map((o) => `<tr><td>${esc(ruleName(o.x))}</td><td>${esc(S.rngText(o.x.rng, true))}</td><td><button class="btn" data-del="${o.i}">Excluir</button></td></tr>`).join('')}</tbody></table>` : '<p>Nenhuma regra nesta planilha.</p>',
      onOpen: (d) => d.addEventListener('click', (ev) => { const b = ev.target.closest('[data-del]'); if (b) { const i = +b.dataset.del; d.closest('.dlg-back').remove(); S.mutate(() => { m.cf.splice(i, 1); }, { batch: false }); setTimeout(manageRules, 0); } }),
      buttons: [{ label: 'Fechar', primary: true }],
    });
  }
})();
