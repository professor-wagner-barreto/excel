/* Simulador de planilhas · núcleo: modelo, grade, seleção, edição, área de transferência, alça, desfazer. */
(function () {
  'use strict';
  const E = window.SimEngine, HF = E.HF;
  const S = window.S = {
    hf: null, book: null, cur: 0, sel: { r: 0, c: 0, rng: { r1: 0, c1: 0, r2: 0, c2: 0 } },
    edit: null, clip: null, undo: [], redo: [], showFormulas: false, zoom: 1,
    nrows: 80, ncols: 20, tds: [], listeners: {}, aula: '1',
  };

  // ---------- utilidades de endereço ----------
  const colName = S.colName = (c) => { let s = ''; c++; while (c > 0) { const m = (c - 1) % 26; s = String.fromCharCode(65 + m) + s; c = Math.floor((c - 1) / 26); } return s; };
  const colIndex = S.colIndex = (s) => { let c = 0; for (const ch of s.toUpperCase()) c = c * 26 + ch.charCodeAt(0) - 64; return c - 1; };
  S.addr = (r, c, abs) => abs ? `$${colName(c)}$${r + 1}` : colName(c) + (r + 1);
  S.rngText = (g, abs) => (g.r1 === g.r2 && g.c1 === g.c2) ? S.addr(g.r1, g.c1, abs) : S.addr(g.r1, g.c1, abs) + ':' + S.addr(g.r2, g.c2, abs);
  S.parseRef = (t) => { const m = /^\$?([A-Za-z]{1,3})\$?(\d+)$/.exec(t.trim()); return m ? { r: +m[2] - 1, c: colIndex(m[1]) } : null; };
  S.parseRange = (t) => {
    if (!t) return null;
    t = t.trim().replace(/^=/, '');
    let sheet = null;
    const bang = t.lastIndexOf('!');
    if (bang >= 0) { sheet = t.slice(0, bang).replace(/^'|'$/g, '').replace(/''/g, "'"); t = t.slice(bang + 1); }
    const [a, b] = t.split(':');
    const p = S.parseRef(a), q = b ? S.parseRef(b) : p;
    if (!p || !q) return null;
    const g = norm({ r1: p.r, c1: p.c, r2: q.r, c2: q.c });
    if (sheet) g.sheet = sheet;
    return g;
  };
  const norm = S.norm = (g) => ({ r1: Math.min(g.r1, g.r2), c1: Math.min(g.c1, g.c2), r2: Math.max(g.r1, g.r2), c2: Math.max(g.c1, g.c2) });
  S.inRng = (g, r, c) => g && r >= g.r1 && r <= g.r2 && c >= g.c1 && c <= g.c2;
  S.esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  S.on = (ev, fn) => { (S.listeners[ev] = S.listeners[ev] || []).push(fn); };
  S.emit = (ev, ...a) => (S.listeners[ev] || []).forEach((fn) => fn(...a));

  // ---------- planilha atual ----------
  S.meta = () => S.book.sheets[S.cur];
  S.sid = (i = S.cur) => S.hf.getSheetId(S.book.sheets[i].name);
  S.at = (r, c, i) => ({ sheet: S.sid(i), row: r, col: c });
  S.val = (r, c, i) => S.hf.getCellValue(S.at(r, c, i));
  S.num = (v) => (typeof v === 'number' ? v : null);
  S.isFormula = (r, c, i) => S.hf.doesCellHaveFormula(S.at(r, c, i));
  S.raw = (r, c, i) => S.hf.getCellSerialized(S.at(r, c, i));
  S.style = (r, c, m = S.meta()) => m.st[r + ',' + c] || null;
  S.setStyle = (r, c, patch, m = S.meta()) => {
    const k = r + ',' + c;
    const o = Object.assign({}, m.st[k] || {}, patch);
    for (const key of Object.keys(o)) if (o[key] === undefined || o[key] === null || o[key] === false) delete o[key];
    if (Object.keys(o).length) m.st[k] = o; else delete m.st[k];
  };
  S.isEmpty = (r, c, i) => { const v = S.raw(r, c, i); return v === null || v === undefined || v === ''; };
  S.isBlankVal = (v) => v === null || v === undefined || v === '' || typeof v === 'symbol';

  // valor como o usuário vê
  S.display = (r, c, m = S.meta(), i = S.cur) => {
    if (S.showFormulas && S.isFormula(r, c, i) && !S.isCheck(r, c, i)) return E.fromEngine(S.hf.getCellFormula(S.at(r, c, i)));
    const v = S.val(r, c, i);
    return S.fmtValue(v, (S.style(r, c, m) || {}).nf);
  };
  S.fmtValue = (v, nf) => {
    if (v === null || v === undefined || typeof v === 'symbol') return '';
    if (typeof v === 'number') return E.formatNumber(v, nf);
    if (typeof v === 'boolean') return v ? 'VERDADEIRO' : 'FALSO';
    if (typeof v === 'object' && v.value) return v.value;
    return String(v);
  };
  // texto do conteúdo para a barra de fórmulas
  S.barText = (r, c) => {
    if (S.isCheck(r, c)) return S.display(r, c); // mostra o resultado, nunca a fórmula
    if (S.isFormula(r, c)) return E.fromEngine(S.hf.getCellFormula(S.at(r, c)));
    const raw = S.raw(r, c);
    if (raw === null || raw === undefined) return '';
    const nf = (S.style(r, c) || {}).nf || '';
    if (typeof raw === 'number') {
      const cat = E.category(nf);
      if (cat === 'date' && raw >= 0) return E.formatNumber(raw, Number.isInteger(raw) ? 'dd/mm/yyyy' : 'dd/mm/yyyy hh:mm:ss');
      if (cat === 'time' && raw >= 0) return E.formatNumber(raw, raw >= 1 ? '[h]:mm:ss' : 'hh:mm:ss');
      if (cat === 'percent') return E.fullNumber(raw * 100) + '%';
      return E.fullNumber(raw);
    }
    if (typeof raw === 'boolean') return raw ? 'VERDADEIRO' : 'FALSO';
    const t = String(raw);
    if (t[0] !== "'") return t;
    // o apóstrofo aparece só quando, sem ele, o texto viraria número, data ou fórmula
    const semAp = t.slice(1);
    return nf !== '@' && E.parseEntry(semAp).kind !== 'text' || semAp[0] === "'" ? t : semAp;
  };

  // ---------- carregar aula ----------
  function needsQuote(v) {
    return /^[=+\-'@\d.,]|^R\$|^\s*(TRUE|FALSE|VERDADEIRO|FALSO)\s*$|^\d{1,2}\/\d{1,2}/i.test(v);
  }
  function sheetFromJSON(s, styles) {
    const m = {
      name: s.name, state: s.state || 'visible', grid: s.grid !== false,
      frz: { r: 0, c: 0 }, colW: {}, rowH: {}, st: {}, dv: [], cf: [], hidden: [],
      filter: null, tables: [], charts: [], sparks: [], pivot: null, merges: [],
    };
    if (s.freeze) { const p = S.parseRef(s.freeze); if (p) m.frz = { r: p.r, c: p.c }; }
    for (const [k, w] of Object.entries(s.cols || {})) {
      const parts = k.split(':');
      m.colW[colIndex(parts[0])] = Math.round(w * 7 + 5);
    }
    for (const [k, h] of Object.entries(s.rows || {})) m.rowH[+k - 1] = Math.round(h * 4 / 3);
    const content = [];
    for (const [a, cell] of Object.entries(s.cells)) {
      const p = S.parseRef(a);
      let v = null;
      if ('f' in cell) v = E.translateEn(cell.f);
      else if ('v' in cell) { v = cell.v; if (typeof v === 'string' && needsQuote(v)) v = "'" + v; }
      (content[p.r] = content[p.r] || [])[p.c] = v;
      if ('s' in cell) m.st[p.r + ',' + p.c] = Object.assign({}, styles[cell.s]);
    }
    for (let i = 0; i < content.length; i++) content[i] = content[i] || [];
    for (const d of s.dv || []) {
      for (const part of d.sqref.split(' ')) {
        const g = S.parseRange(part);
        if (g) m.dv.push({ rng: g, list: d.list || null, src: d.src || null });
      }
    }
    for (const cf of s.cf || []) {
      const mm = /^LEFT\(([A-Z]+\d+),1\)="(.)"$/.exec(cf.f);
      const g = S.parseRange(cf.sqref);
      if (mm && g) m.cf.push({ type: 'status', rng: g, ch: mm[2], bg: cf.bg });
    }
    for (const r of s.hiddenRows || []) m.hidden.push(r - 1);
    for (const a of s.merges || []) { const g = S.parseRange(a); if (g) m.merges.push(g); }
    return { meta: m, content };
  }

  S.buildHF = (contentByName) => {
    if (S.hf) { try { S.hf.destroy(); } catch (e) { /* ignore */ } }
    const order = S.book.sheets.map((m) => m.name);
    S.sidMeta = order.map((n) => S.book.sheets.find((m) => m.name === n));
    E.setRowHidden((sid, row) => { const m = S.sidMeta[sid]; return !!(m && m.hidden.includes(row)); });
    const obj = {};
    for (const n of order) obj[n] = contentByName[n] || [[]];
    S.hf = HF.buildFromSheets(obj, E.CONFIG);
    S.sidMeta = order.map((n) => S.book.sheets[S.book.sheets.findIndex((m) => m.name === n)]);
    // ids podem não seguir a ordem: refaz o mapa pelos ids reais
    const map = [];
    for (const m of S.book.sheets) map[S.hf.getSheetId(m.name)] = m;
    S.sidMeta = map;
  };

  // ---------- textos do material que não podem ser copiados ----------
  /* Explicações e enunciados (colunas A e B) mostram fórmulas prontas: o aluno deve digitá-las.
     A proteção segue o texto, não o endereço, para continuar valendo se linhas forem inseridas ou movidas.
     Ficam de fora as células amarelas (resposta) e os textos que também existem nos dados. */
  const ANSWER_BG = 'FFF2CC';
  function guideTexts(data) {
    const guide = new Set(), other = new Set();
    for (const s of data.sheets) {
      for (const [a, cell] of Object.entries(s.cells)) {
        if (typeof cell.v !== 'string') continue;
        const answer = (data.styles[cell.s] || {}).bg === ANSWER_BG;
        (/^[AB]\d/.test(a) && !answer ? guide : other).add(cell.v);
      }
    }
    other.forEach((t) => guide.delete(t));
    return guide;
  }
  // o material põe um espaço invisível depois do "=" das fórmulas de exemplo e das dicas
  const MARK = '\u200b';
  S.isGuide = (r, c, i) => {
    const v = S.val(r, c, i);
    if (typeof v === 'string' && (S.guide.has(v) || v.includes(MARK))) return true;
    return S.isCheck(r, c, i);
  };
  // correção automática: a fórmula traz a dica com a resposta, que só deve aparecer depois de um erro
  S.isCheck = (r, c, i) => {
    if (!S.isFormula(r, c, i)) return false;
    const f = S.hf.getCellFormula(S.at(r, c, i));
    return f.includes(MARK) || f.includes('⏳ Pendente');
  };
  S.hasGuide = (g, i) => {
    const d = S.hf.getSheetDimensions(S.sid(i));
    const r2 = Math.min(g.r2, d.height - 1), c2 = Math.min(g.c2, d.width - 1);
    for (let r = g.r1; r <= r2; r++) for (let c = g.c1; c <= c2; c++) if (S.isGuide(r, c, i)) return true;
    return false;
  };

  S.load = async (aula) => {
    S.aula = aula;
    const resp = await fetch(`dados/aula${aula}.json`, { cache: 'no-cache' });
    const data = await resp.json();
    S.data = data;
    S.guide = guideTexts(data);
    // muda quando qualquer célula do material muda: um trabalho salvo sobre dados antigos não serve para a correção nova
    S.ver = data.title + '|' + [...JSON.stringify(data.sheets.map((s) => s.cells))].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) | 0, 7);
    const saved = S.readSaved();
    if (saved && saved.ver === S.ver) {
      S.restore(saved.snap);
      S.cur = Math.min(saved.cur || 0, S.book.sheets.length - 1);
    } else {
      S.fresh();
    }
    document.title = data.title + ' · Simulador de Planilhas';
  };
  S.fresh = () => {
    const contents = {};
    S.book = { title: S.data.title, sheets: [] };
    for (const s of S.data.sheets) {
      const { meta, content } = sheetFromJSON(s, S.data.styles);
      S.book.sheets.push(meta);
      contents[meta.name] = content;
    }
    S.buildHF(contents);
    S.cur = 0;
    S.undo = []; S.redo = [];
  };

  // ---------- desfazer / salvar ----------
  S.snapshot = () => {
    const content = {};
    for (const m of S.book.sheets) content[m.name] = S.hf.getSheetSerialized(S.hf.getSheetId(m.name));
    return JSON.stringify({ sheets: S.book.sheets, content, title: S.book.title });
  };
  S.restore = (snap) => {
    const o = typeof snap === 'string' ? JSON.parse(snap) : snap;
    S.book = { title: o.title, sheets: o.sheets };
    S.buildHF(o.content);
  };
  S.pushUndo = () => {
    S.undo.push({ snap: S.snapshot(), cur: S.cur, sel: JSON.stringify(S.sel) });
    if (S.undo.length > 60) S.undo.shift();
    S.redo = [];
  };
  S.doUndo = (redo) => {
    const from = redo ? S.redo : S.undo, to = redo ? S.undo : S.redo;
    const st = from.pop();
    if (!st) return;
    to.push({ snap: S.snapshot(), cur: S.cur, sel: JSON.stringify(S.sel) });
    S.restore(st.snap);
    S.cur = Math.min(st.cur, S.book.sheets.length - 1);
    S.sel = JSON.parse(st.sel);
    S.changed(true);
  };
  /* executa uma alteração com desfazer, salvamento e redesenho */
  S.mutate = (fn, opts = {}) => {
    S.pushUndo();
    let res;
    try {
      if (opts.batch === true) S.hf.batch(() => { res = fn(); }); else res = fn();
    } catch (err) {
      console.error(err);
      const st = S.undo.pop();
      S.restore(st.snap);
      S.toast(opts.errorMsg || 'Não foi possível concluir esta ação.');
      S.changed(true);
      return undefined;
    }
    if (S._recalc) { S._recalc = false; S.hf.rebuildAndRecalculate(); }
    S.changed(opts.full !== false);
    return res;
  };
  // filtro mudou as linhas ocultas: o SUBTOTAL precisa recalcular
  S.needRecalc = () => { S._recalc = true; };
  let saveTimer = null;
  S.changed = (full) => {
    S.renderAll();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(S.save, 400);
    S.emit('changed');
  };
  S.storeKey = () => `simulador-planilhas-aula${S.aula}`;
  S.save = () => {
    try {
      localStorage.setItem(S.storeKey(), JSON.stringify({ ver: S.ver, cur: S.cur, snap: S.snapshot(), at: Date.now() }));
      S.emit('saved');
    } catch (e) { S.emit('savefail'); }
  };
  S.readSaved = () => { try { return JSON.parse(localStorage.getItem(S.storeKey()) || 'null'); } catch (e) { return null; } };
  S.resetAll = () => {
    if (S.edit) S.cancelEdit();
    localStorage.removeItem(S.storeKey());
    S.fresh();
    S.sel = { r: 0, c: 0, rng: { r1: 0, c1: 0, r2: 0, c2: 0 } };
    S.nrows0 = 0; S.selectedChart = null; S.clip = null;
    S.changed(true);
    const sc = document.getElementById('scroller');
    sc.scrollTop = 0; sc.scrollLeft = 0;
    S.updateBar(); S.renderRibbon();
    S.save();
    S.emit('sheet'); // fecha o painel da tabela dinâmica
  };

  // ---------- definir conteúdo ----------
  S.setCell = (r, c, v, i = S.cur) => { S.hf.setCellContents(S.at(r, c, i), [[v === '' ? null : v]]); };
  S.setRange = (r, c, arr, i = S.cur) => { S.hf.setCellContents(S.at(r, c, i), arr); };
  S.clearRange = (g, i = S.cur) => {
    const arr = [];
    for (let r = g.r1; r <= g.r2; r++) { const row = []; for (let c = g.c1; c <= g.c2; c++) row.push(null); arr.push(row); }
    S.hf.setCellContents(S.at(g.r1, g.c1, i), arr);
  };
  /* aplica o que foi digitado: retorna mensagem de erro ou null */
  S.applyInput = (r, c, text, opts = {}) => {
    const nf = (S.style(r, c) || {}).nf;
    if (nf === '@' && text !== '') { S.setCell(r, c, E.protectText(text[0] === "'" ? text.slice(1) : text)); return null; }
    const e = E.parseEntry(text);
    if (e.kind === 'formula') {
      const f = E.toEngine(E.tidy(e.value));
      const invalid = !S.hf.validateFormula(f);
      // texto colado que só parece fórmula (telefone, "- item") continua texto
      if (opts.paste && text.trim()[0] !== '=' && (invalid || E.unknownNames(f).length)) { S.setCell(r, c, E.protectText(text)); return null; }
      if (invalid) return S.formulaProblem(e.value);
      S.setCell(r, c, f);
      if (!nf || nf === 'General') {
        const inf = E.inferFormat(f, (ref) => {
          const i = ref.sheet ? S.book.sheets.findIndex((m) => m.name.toLowerCase() === ref.sheet.toLowerCase()) : S.cur;
          const p = S.parseRef(ref.a);
          return i >= 0 ? (S.style(p.r, p.c, S.book.sheets[i]) || {}).nf : null;
        });
        if (inf) S.setStyle(r, c, { nf: inf });
      }
    } else if (e.kind === 'number') {
      const novo = E.category(e.nf), atual = E.category(nf);
      // célula já em porcentagem: digitar 10 vale 10%
      const v = atual === 'percent' && !e.nf && Math.abs(e.value) >= 1 ? Number((e.value / 100).toPrecision(15)) : e.value;
      S.setCell(r, c, v);
      const troca = novo !== atual && (novo === 'date' || novo === 'time' || novo === 'percent');
      if (e.nf && (!nf || nf === 'General' || troca)) S.setStyle(r, c, { nf: e.nf });
    } else if (e.kind === 'text') S.setCell(r, c, E.protectText(e.value));
    else S.setCell(r, c, e.value);
    if (typeof S.val(r, c) === 'number') S.widenFor(r, c);
    return null;
  };
  /* coluna com largura padrão cresce para o número caber, como no Excel */
  S.widenFor = (r, c) => {
    const m = S.meta(), nf = (S.style(r, c) || {}).nf;
    if (m.colW[c]) return;
    const v = S.val(r, c);
    const t = nf && nf !== 'General' ? E.formatNumber(v, nf) : Number.isInteger(v) ? E.formatNumber(v) : '';
    const w = Math.ceil(t.length * 7.4) + 10;
    if (w > S.colW(c, m)) m.colW[c] = w;
  };
  S.formulaProblem = (f) => {
    let dica = 'Confira os parênteses, as aspas e os nomes das funções.';
    const semTexto = f.replace(/"[^"]*"/g, '""');
    if (/\d\.\d/.test(semTexto)) dica = 'Para casas decimais use vírgula, não ponto: 2,5 em vez de 2.5.';
    else if (/,/.test(semTexto.replace(/\d,\d/g, ''))) dica = 'Aqui os argumentos são separados por ponto e vírgula ( ; ), não por vírgula.';
    else if ((semTexto.match(/\(/g) || []).length !== (semTexto.match(/\)/g) || []).length) dica = 'Algum parêntese ficou sem par: confira se cada ( tem o seu ).';
    else if ((f.match(/"/g) || []).length % 2) dica = 'Faltou fechar as aspas de um texto.';
    return 'Há um problema com esta fórmula.\n\n' + dica + '\n\nNão está tentando digitar uma fórmula? Comece o texto com um apóstrofo: \'=texto';
  };

  // ---------- desenho da grade ----------
  const PT = 4 / 3;
  S.colW = (c, m = S.meta()) => m.colW[c] || 72;
  S.rowH = (r, m = S.meta()) => m.rowH[r] || 20;
  S.usedSize = (i = S.cur) => {
    const d = S.hf.getSheetDimensions(S.sid(i));
    return { rows: d.height, cols: d.width };
  };
  function cssColor(h) { return '#' + h; }
  function cellStyleCSS(st, cfx) {
    let css = '';
    const s = st || {};
    const bg = (cfx && cfx.bg) || s.bg;
    if (bg) css += `background-color:${cssColor(bg)};`;
    const fc = (cfx && cfx.fc) || s.fc;
    if (fc) css += `color:${cssColor(fc)};`;
    if (s.b || (cfx && cfx.b)) css += 'font-weight:700;';
    if (s.i) css += 'font-style:italic;';
    if (s.u) css += 'text-decoration:underline;';
    if (s.sz) css += `font-size:${(s.sz * PT).toFixed(1)}px;`;
    if (s.ff) css += `font-family:${s.ff === 'Consolas' ? 'Consolas,monospace' : s.ff};`;
    if (s.bd) {
      const w = s.bd === 'm' ? 2 : 1;
      const col = s.bc ? cssColor(s.bc) : '#000';
      css += `box-shadow: inset 0 0 0 ${w}px ${col};`;
    }
    return css;
  }

  S.cfEval = (m, i) => {
    // pré-calcula min/max para escalas e barras
    const cache = [];
    for (const rule of m.cf) {
      if (rule.type === 'scale' || rule.type === 'bar') {
        let mn = Infinity, mx = -Infinity;
        for (let r = rule.rng.r1; r <= rule.rng.r2; r++) for (let c = rule.rng.c1; c <= rule.rng.c2; c++) {
          const v = S.val(r, c, i); if (typeof v === 'number') { mn = Math.min(mn, v); mx = Math.max(mx, v); }
        }
        cache.push({ mn, mx });
      } else cache.push(null);
    }
    return cache;
  };
  function mix(a, b, t) {
    const pa = [0, 2, 4].map((k) => parseInt(a.substr(k, 2), 16)), pb = [0, 2, 4].map((k) => parseInt(b.substr(k, 2), 16));
    return pa.map((x, k) => Math.round(x + (pb[k] - x) * t).toString(16).padStart(2, '0')).join('').toUpperCase();
  }
  S.cfFor = (m, r, c, v, cache) => {
    let out = null;
    for (let k = m.cf.length - 1; k >= 0; k--) { // regra mais nova tem prioridade
      const rule = m.cf[k];
      if (!S.inRng(rule.rng, r, c)) continue;
      let hit = null;
      if (rule.type === 'status') {
        if (typeof v === 'string' && v[0] === rule.ch) hit = { bg: rule.bg };
      } else if (rule.type === 'cell') {
        const n = typeof v === 'number' ? v : null;
        const a = rule.v1, b = rule.v2;
        let ok = false;
        if (rule.op === 'gt') ok = n !== null && n > a;
        else if (rule.op === 'lt') ok = n !== null && n < a;
        else if (rule.op === 'between') ok = n !== null && n >= Math.min(a, b) && n <= Math.max(a, b);
        else if (rule.op === 'eq') ok = (n !== null && n === a) || (typeof v === 'string' && v.toLowerCase() === String(rule.t1 || '').toLowerCase());
        else if (rule.op === 'contains') ok = typeof v === 'string' && v.toLowerCase().includes(String(rule.t1 || '').toLowerCase());
        if (ok) hit = Object.assign({}, rule.fmt);
      } else if (rule.type === 'scale' && typeof v === 'number') {
        const { mn, mx } = cache[k];
        const t = mx > mn ? (v - mn) / (mx - mn) : 0.5;
        const cs = rule.colors;
        let bg;
        if (cs.length === 3) bg = t < 0.5 ? mix(cs[0], cs[1], t * 2) : mix(cs[1], cs[2], (t - 0.5) * 2);
        else bg = mix(cs[0], cs[1], t);
        hit = { bg };
      } else if (rule.type === 'bar' && typeof v === 'number') {
        const { mn, mx } = cache[k];
        const lo = Math.min(0, mn);
        const t = mx > lo ? (v - lo) / (mx - lo) : 0;
        hit = { bar: { pct: Math.max(0, Math.min(1, t)) * 100, color: rule.color } };
      }
      if (hit) {
        out = out || {};
        for (const key of Object.keys(hit)) if (out[key] === undefined) out[key] = hit[key];
      }
    }
    return out;
  };

  S.renderAll = () => { S.renderTabs && S.renderTabs(); S.renderGrid(); S.emit('render'); };

  S.renderGrid = () => {
    const m = S.meta();
    const used = S.usedSize();
    let maxR = used.rows, maxC = used.cols;
    for (const k of Object.keys(m.st)) { const [r, c] = k.split(',').map(Number); if (r + 1 > maxR) maxR = r + 1; if (c + 1 > maxC) maxC = c + 1; }
    for (const ch of m.charts) { const end = (ch.row || 0) + 18; if (end > maxR) maxR = end; }
    S.nrows = Math.max(S.nrows0 || 0, maxR + 40, 80, S.sel.rng.r2 + 20);
    S.ncols = Math.max(maxC + 8, 20, S.sel.rng.c2 + 4);
    const hidden = new Set(m.hidden);
    const filterRng = m.filter ? m.filter.rng : null;
    const tables = m.tables;
    const cfCache = S.cfEval(m, S.cur);
    const sparks = m.sparks;
    const frzR = m.frz.r;
    const mgStart = {};
    for (const g of m.merges || []) mgStart[g.r1 + ',' + g.c1] = g;

    // valores (uma leitura por célula)
    const vals = [];
    const nR = S.nrows, nC = S.ncols;
    const sid = S.sid();
    let sheetVals;
    try { sheetVals = S.hf.getSheetValues(sid); } catch (e) { sheetVals = []; }

    let html = '<colgroup><col style="width:46px">';
    for (let c = 0; c < nC; c++) html += `<col style="width:${S.colW(c, m)}px">`;
    html += '</colgroup><thead><tr><th class="corner" data-corner="1"></th>';
    for (let c = 0; c < nC; c++) html += `<th class="ch" data-hc="${c}">${colName(c)}<span class="rsz" data-rsz="${c}"></span></th>`;
    html += '</tr></thead><tbody>';

    let top = 24; // altura do cabeçalho de colunas
    for (let r = 0; r < nR; r++) {
      const h = S.rowH(r, m);
      const isH = hidden.has(r);
      const frozen = r < frzR;
      const trStyle = isH ? 'display:none' : `height:${h}px`;
      const stickyTop = frozen ? `position:sticky;top:${top}px;z-index:5;` : '';
      const inFilter = filterRng && r > filterRng.r1 && r <= filterRng.r2 && m.hidden.length;
      const ir = S.linhaProgresso(r) ? ' class="ir" title="Clique para ir ao exercício"' : '';
      html += `<tr data-r="${r}" style="${trStyle}"${frozen ? ' class="frz"' : ir}><th class="rh${inFilter ? ' flt' : ''}" data-hr="${r}" style="${frozen ? `position:sticky;top:${top}px;z-index:7;` : ''}">${r + 1}</th>`;
      if (frozen && !isH) top += h;
      const rowVals = sheetVals[r] || [];
      for (let c = 0; c < nC; c++) {
        let v = rowVals[c];
        if (v === undefined) v = null;
        const st = m.st[r + ',' + c];
        const cf = m.cf.length ? S.cfFor(m, r, c, v, cfCache) : null;
        let tstyle = null;
        for (const t of tables) {
          if (S.inRng(t.rng, r, c)) {
            if (t.header !== false && r === t.rng.r1) tstyle = { bg: '4472C4', fc: 'FFFFFF', b: 1 };
            else if (t.totals && r === t.rng.r2) tstyle = { bg: 'D9E1F2', b: 1, topLine: 1 };
            else if (t.banded !== false && (r - t.rng.r1) % 2 === 1) tstyle = { bg: 'D9E1F2' };
            else tstyle = { bg: 'FFFFFF' };
          }
        }
        let text;
        if (S.showFormulas && v !== null && S.hf.doesCellHaveFormula({ sheet: sid, row: r, col: c })) text = E.fromEngine(S.hf.getCellFormula({ sheet: sid, row: r, col: c }));
        else text = S.fmtValue(v, st && st.nf);
        let css = '';
        if (tstyle) {
          const base = Object.assign({}, tstyle);
          const s2 = Object.assign({}, st || {});
          if (s2.bg) { base.bg = s2.bg; }
          if (s2.fc) base.fc = s2.fc;
          css = cellStyleCSS(Object.assign({}, s2, { bg: base.bg, fc: base.fc, b: s2.b || base.b }), cf);
          if (tstyle.topLine) css += 'border-top:2px solid #4472C4;';
        } else css = cellStyleCSS(st, cf);
        if (!m.grid && !(st && st.bg) && !(cf && cf.bg)) css += 'border-color:transparent;';
        // alinhamento
        let ha = st && st.ha;
        const isNum = typeof v === 'number' && !S.showFormulas;
        if (!ha) ha = isNum ? 'right' : (typeof v === 'boolean' || (v && typeof v === 'object')) ? 'center' : 'left';
        const va = (st && st.va) || 'bottom';
        const wrap = st && st.wr;
        let cls = 'c';
        if (wrap) cls += ' wr';
        if (frozen) cls += ' frzc';
        let inner = S.esc(text);
        if (isNum && !wrap && text.length * 7 > S.colW(c, m) && !(st && st.nf && /[dy]/.test(st.nf))) {
          // número não cabe: o formato Geral arredonda; os outros mostram ### como no Excel
          const geral = !(st && st.nf) || st.nf === 'General';
          const cabe = geral ? E.generalFit(v, Math.floor(S.colW(c, m) / 7)) : null;
          if (cabe !== null) inner = cabe;
          else inner = '#'.repeat(Math.max(1, Math.floor(S.colW(c, m) / 8)));
        }
        let extra = '';
        if (cf && cf.bar) extra += `<span class="dbar" style="width:${cf.bar.pct.toFixed(1)}%;background:linear-gradient(90deg,#${cf.bar.color},#${cf.bar.color}22)"></span>`;
        for (const sp of sparks) {
          const idx = sp.loc.r1 === sp.loc.r2 ? c - sp.loc.c1 : r - sp.loc.r1;
          if (S.inRng(sp.loc, r, c)) extra += S.sparkSVG(sp, idx, S.colW(c, m), S.rowH(r, m));
        }
        if (filterRng && r === filterRng.r1 && c >= filterRng.c1 && c <= filterRng.c2 && !(tables.some((t) => S.inRng(t.rng, r, c) && t.filterBtn === false))) {
          const active = m.filter.crit && m.filter.crit[c - filterRng.c1];
          extra += `<button class="fbtn${active ? ' on' : ''}" data-fbtn="${c}" title="${active ? 'Filtro aplicado' : 'Filtrar'}" tabindex="-1">${active ? '⏷' : '▾'}</button>`;
        }
        // transbordamento de texto para as células vazias à direita
        let spill = '';
        if (!wrap && typeof v === 'string' && v !== '' && ha === 'left' && !S.showFormulas) {
          let w = S.colW(c, m), k = c + 1;
          const need = text.length * ((st && st.sz ? st.sz * PT : 13.3) * 0.56);
          while (w < need && k < nC && (rowVals[k] === null || rowVals[k] === undefined) && !m.st[r + ',' + k]?.bg && !(filterRng && r === filterRng.r1 && S.inRng(filterRng, r, k))) { w += S.colW(k, m); k++; }
          if (k > c + 1) { spill = ` style="width:${w - 6}px"`; cls += ' spill'; }
        } else if (!wrap && typeof v === 'string' && v !== '' && ha === 'right' && !S.showFormulas) {
          // texto alinhado à direita transborda para a esquerda
          let w = S.colW(c, m), k = c - 1;
          const need = text.length * ((st && st.sz ? st.sz * PT : 13.3) * 0.56);
          while (w < need && k >= 0 && (rowVals[k] === null || rowVals[k] === undefined) && !m.st[r + ',' + k]?.bg) { w += S.colW(k, m); k--; }
          if (k < c - 1) { spill = ` style="width:${w - 6}px;margin-left:${-(w - S.colW(c, m))}px"`; cls += ' spill'; }
        }
        if (frozen) css += stickyTop.replace('z-index:5', cls.includes('spill') ? 'z-index:6' : 'z-index:5');
        const mg = mgStart[r + ',' + c];
        if (mg) {
          let w = 0, hh = 0;
          for (let k = mg.c1; k <= mg.c2; k++) w += S.colW(k, m);
          for (let k = mg.r1; k <= mg.r2; k++) if (!hidden.has(k)) hh += S.rowH(k, m);
          const jc = va === 'center' ? 'center' : va === 'top' ? 'flex-start' : 'flex-end';
          html += `<td class="${cls} mg" style="${css}text-align:${ha}"><div class="mgb" style="${/background/.test(css) ? '' : 'background:#fff;'}${css}width:${w}px;height:${hh}px;justify-content:${jc}">${extra}<div class="cv">${inner}</div></div></td>`;
          continue;
        }
        html += `<td class="${cls}" style="${css}text-align:${ha};vertical-align:${va === 'center' ? 'middle' : va}">${extra}<div class="cv"${spill}>${inner}</div></td>`;
      }
      html += '</tr>';
    }
    html += '</tbody>';
    const grid = document.getElementById('grid');
    grid.innerHTML = html;
    let tw = 46;
    for (let c = 0; c < nC; c++) tw += S.colW(c, m);
    grid.style.width = tw + 'px';
    document.getElementById('gridwrap').style.zoom = S.zoom;
    // referências às células
    S.tds = [];
    const rows = grid.tBodies[0].rows;
    for (let r = 0; r < rows.length; r++) {
      const cells = rows[r].cells;
      const arr = [];
      for (let c = 1; c < cells.length; c++) arr.push(cells[c]);
      S.tds.push(arr);
    }
    S.renderCharts && S.renderCharts();
    S.paintSel();
  };

  // ---------- células mescladas ----------
  // O td de cada célula continua existindo (S.tds[r][c] não muda); a primeira célula desenha o bloco inteiro.
  S.mergeAt = (r, c, m = S.meta()) => (m.merges || []).find((g) => S.inRng(g, r, c)) || null;

  // ---------- seleção ----------
  S.cellRect = (r, c) => {
    const td = S.tds[r] && S.tds[r][c];
    if (!td) return null;
    const mg = S.mergeAt(r, c);
    if (mg && mg.r1 === r && mg.c1 === c) {
      const m = S.meta(), hid = new Set(m.hidden);
      let w = 0, h = 0;
      for (let k = mg.c1; k <= mg.c2; k++) w += S.colW(k, m);
      for (let k = mg.r1; k <= mg.r2; k++) if (!hid.has(k)) h += S.rowH(k, m);
      return { x: td.offsetLeft, y: td.offsetTop, w, h };
    }
    return { x: td.offsetLeft, y: td.offsetTop, w: td.offsetWidth, h: td.offsetHeight };
  };
  S.rngRect = (g) => {
    const a = S.cellRect(g.r1, g.c1), b = S.cellRect(g.r2, g.c2);
    if (!a || !b) return null;
    // linhas ocultas têm offset 0: procura a última visível
    return { x: a.x, y: a.y, w: b.x + b.w - a.x, h: Math.max(b.y + b.h - a.y, a.h) };
  };
  let prevSel = [];
  S.paintSel = () => {
    for (const el of prevSel) el.classList.remove('insel', 'hsel');
    prevSel = [];
    const g = S.sel.rng;
    const multi = g.r1 !== g.r2 || g.c1 !== g.c2;
    const head = document.getElementById('grid').tHead;
    for (let c = g.c1; c <= Math.min(g.c2, S.ncols - 1); c++) { const th = head.rows[0].cells[c + 1]; if (th) { th.classList.add('hsel'); prevSel.push(th); } }
    for (let r = g.r1; r <= Math.min(g.r2, S.nrows - 1); r++) {
      const row = S.tds[r]; if (!row) continue;
      const th = row[0] && row[0].parentNode.cells[0];
      if (th) { th.classList.add('hsel'); prevSel.push(th); }
      if (multi) for (let c = g.c1; c <= Math.min(g.c2, S.ncols - 1); c++) {
        if (r === S.sel.r && c === S.sel.c) continue;
        const td = row[c]; if (td) { td.classList.add('insel'); prevSel.push(td); }
      }
    }
    const box = document.getElementById('selbox');
    const rc = S.rngRect(g);
    if (rc) {
      Object.assign(box.style, { display: 'block', left: rc.x - 1 + 'px', top: rc.y - 1 + 'px', width: rc.w + 1 + 'px', height: rc.h + 1 + 'px' });
      const fh = document.getElementById('fillh');
      Object.assign(fh.style, { display: S.edit ? 'none' : 'block', left: rc.x + rc.w - 4 + 'px', top: rc.y + rc.h - 4 + 'px' });
    }
    const cb = document.getElementById('copybox');
    if (S.clip && S.clip.sheet === S.cur) {
      const r2 = S.rngRect(S.clip.rng);
      if (r2) Object.assign(cb.style, { display: 'block', left: r2.x - 1 + 'px', top: r2.y - 1 + 'px', width: r2.w + 1 + 'px', height: r2.h + 1 + 'px' });
    } else cb.style.display = 'none';
    S.emit('selection');
  };
  S.select = (r, c, extend, opts = {}) => {
    r = Math.max(0, Math.min(r, 1048575)); c = Math.max(0, Math.min(c, 16383));
    if (extend) {
      S.sel.rng = norm({ r1: S.sel.r, c1: S.sel.c, r2: r, c2: c });
    } else {
      const mg = S.mergeAt(r, c);
      if (mg && (r !== mg.r1 || c !== mg.c1)) {
        // seta ou Enter a partir do bloco: sai dele, como no Excel; nos outros casos seleciona o bloco
        const dentro = !opts.noScroll && S.sel.r === mg.r1 && S.sel.c === mg.c1;
        if (dentro && r > mg.r1) r = mg.r2 + 1;
        else if (dentro) c = mg.c2 + 1;
        else { r = mg.r1; c = mg.c1; }
      }
      S.sel.r = r; S.sel.c = c; S.sel.rng = { r1: r, c1: c, r2: r, c2: c };
    }
    if (r >= S.nrows - 5 || c >= S.ncols - 2) { S.nrows0 = Math.max(S.nrows, r + 40); S.renderGrid(); }
    S.paintSel();
    if (!opts.noScroll) S.scrollTo(extend ? r : S.sel.r, extend ? c : S.sel.c);
  };
  S.selectRange = (g, active) => {
    S.sel.rng = norm(g);
    S.sel.r = active ? active.r : S.sel.rng.r1; S.sel.c = active ? active.c : S.sel.rng.c1;
    S.paintSel();
  };
  S.scrollTo = (r, c) => {
    const sc = document.getElementById('scroller');
    const rc = S.cellRect(r, c);
    if (!rc) return;
    const z = S.zoom;
    const m = S.meta();
    let frzH = 24;
    for (let k = 0; k < m.frz.r; k++) frzH += S.rowH(k, m);
    const x = rc.x * z, y = rc.y * z, w = rc.w * z, h = rc.h * z;
    if (y < sc.scrollTop + frzH * z && r >= m.frz.r) sc.scrollTop = y - frzH * z;
    else if (y + h > sc.scrollTop + sc.clientHeight) sc.scrollTop = y + h - sc.clientHeight + 4;
    if (x < sc.scrollLeft + 46 * z) sc.scrollLeft = x - 46 * z;
    else if (x + w > sc.scrollLeft + sc.clientWidth) sc.scrollLeft = Math.min(x, x + w - sc.clientWidth + 4);
  };
  S.visibleRow = (r, dir) => { const h = new Set(S.meta().hidden); while (h.has(r) && r > 0) r += dir; return Math.max(0, r); };

  // Ctrl+seta: vai até a borda dos dados
  S.jump = (r, c, dr, dc) => {
    const empty = (rr, cc) => S.isBlankVal(S.val(rr, cc));
    const lim = (rr, cc) => rr < 0 || cc < 0 || rr > 1048575 || cc > 16383;
    let nr = r + dr, nc = c + dc;
    if (lim(nr, nc)) return { r, c };
    const used = S.usedSize();
    const maxR = Math.max(used.rows, 1), maxC = Math.max(used.cols, 1);
    if (!empty(r, c) && !empty(nr, nc)) {
      while (!lim(nr + dr, nc + dc) && !empty(nr + dr, nc + dc)) { nr += dr; nc += dc; }
      return { r: nr, c: nc };
    }
    while (!lim(nr, nc) && empty(nr, nc) && nr <= maxR && nc <= maxC) { nr += dr; nc += dc; }
    if (lim(nr, nc) || nr > maxR || nc > maxC) return { r: dr > 0 ? Math.max(r, maxR - 1) : dr < 0 ? 0 : r, c: dc > 0 ? Math.max(c, maxC - 1) : dc < 0 ? 0 : c };
    return { r: nr, c: nc };
  };
  // região atual (como Ctrl+* / a tabela em volta da célula)
  S.currentRegion = (r, c) => {
    let g = { r1: r, c1: c, r2: r, c2: c };
    const filled = (rr, cc) => rr >= 0 && cc >= 0 && !S.isBlankVal(S.val(rr, cc));
    let grown = true;
    while (grown) {
      grown = false;
      for (let cc = g.c1 - 1; cc <= g.c2 + 1; cc++) { if (filled(g.r1 - 1, cc)) { g.r1--; grown = true; break; } }
      for (let cc = g.c1 - 1; cc <= g.c2 + 1; cc++) { if (filled(g.r2 + 1, cc)) { g.r2++; grown = true; break; } }
      for (let rr = g.r1 - 1; rr <= g.r2 + 1; rr++) { if (filled(rr, g.c1 - 1)) { g.c1--; grown = true; break; } }
      for (let rr = g.r1 - 1; rr <= g.r2 + 1; rr++) { if (filled(rr, g.c2 + 1)) { g.c2++; grown = true; break; } }
      // não invadir colunas A/B de teoria quando a tabela começa em C
      if (g.r2 - g.r1 > 400 || g.c2 - g.c1 > 60) break;
    }
    return g;
  };
  // região de dados: ignora as colunas A e B (teoria/exercício) das aulas
  S.dataRegion = (r, c) => {
    const filled = (rr, cc) => rr >= 0 && cc >= 0 && !S.isBlankVal(S.val(rr, cc));
    if (!filled(r, c)) return { r1: r, c1: c, r2: r, c2: c };
    const minC = c >= 2 ? 2 : 0;
    let g = { r1: r, c1: c, r2: r, c2: c };
    let grown = true;
    while (grown) {
      grown = false;
      const rowHas = (rr) => { for (let cc = g.c1; cc <= g.c2; cc++) if (filled(rr, cc)) return true; return false; };
      const colHas = (cc) => { for (let rr = g.r1; rr <= g.r2; rr++) if (filled(rr, cc)) return true; return false; };
      if (rowHas(g.r1 - 1)) { g.r1--; grown = true; }
      if (rowHas(g.r2 + 1)) { g.r2++; grown = true; }
      if (g.c1 - 1 >= minC && colHas(g.c1 - 1)) { g.c1--; grown = true; }
      if (colHas(g.c2 + 1)) { g.c2++; grown = true; }
      if (g.r2 - g.r1 > 500) break;
    }
    return g;
  };

  // ---------- aviso rápido ----------
  S.toast = (msg, ms = 3800) => {
    const t = document.getElementById('toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(S._tt); S._tt = setTimeout(() => t.classList.remove('show'), ms);
  };
})();
