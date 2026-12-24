/* Motor do simulador: HyperFormula (GPLv3) com funções em português do Brasil,
   tradução das fórmulas gravadas no .xlsx (inglês) e formatação de números. */
(function (global) {
  'use strict';
  const MOD = global.HyperFormula;
  const HF = MOD.HyperFormula || MOD;
  const { FunctionPlugin, FunctionArgumentType } = MOD;

  // ---------- idioma pt-BR (base: pt-PT do HyperFormula, com os ajustes do Excel brasileiro) ----------
  const base = HF.languages.ptPT || HF.getLanguage('ptPT');
  const ptBR = JSON.parse(JSON.stringify(base));
  ptBR.errors = Object.assign({}, ptBR.errors, { SPILL: '#DESPEJAR!', CYCLE: '#CICLO!', ERROR: '#ERRO!', NAME: '#NOME?' });
  ptBR.langCode = 'ptBR';
  // nomes que mudam entre Portugal e Brasil
  Object.assign(ptBR.functions, {"ISERROR":"ÉERRO","IFNA":"SENÃODISP","IFS":"SES","XOR":"OUEXCLUSIVO","SWITCH":"PARÂMETRO","DATEDIF":"DATADIF","FILTER":"FILTRO","SORT":"CLASSIFICAR","UNIQUE":"ÚNICO","ISERR":"ÉERROS","FORMULATEXT":"FÓRMULATEXTO","HYPERLINK":"HIPERLINK"});
  for (const k of Object.keys(ptBR.functions)) if (!ptBR.functions[k]) delete ptBR.functions[k];

  // ---------- SUBTOTAL que ignora linhas ocultas pelo filtro (como no Excel) ----------
  let rowHidden = () => false; // definido pela interface: (sheetId, row) => boolean
  function num(x) {
    if (typeof x === 'number') return x;
    if (x && typeof x === 'object' && typeof x.val === 'number') return x.val;
    return null;
  }
  class SubtotalPlugin extends FunctionPlugin {
    subtotal(ast, state) {
      return this.runFunction(ast.args, state, this.metadata('SUBTOTAL'), (fn, ...ranges) => {
        const nums = [];
        let counta = 0;
        for (const r of ranges) {
          const rng = r.range;
          const data = r.data;
          for (let i = 0; i < data.length; i++) {
            if (rng && rowHidden(rng.start.sheet, rng.start.row + i)) continue;
            for (const v of data[i]) {
              const n = num(v);
              if (n !== null) nums.push(n);
              if (typeof v !== 'symbol' && v !== '' && v !== undefined && v !== null) counta++;
            }
          }
        }
        const sum = nums.reduce((a, b) => a + b, 0);
        switch (Math.trunc(fn) % 100) {
          case 1: return nums.length ? sum / nums.length : 0;
          case 2: return nums.length;
          case 3: return counta;
          case 4: return nums.length ? Math.max(...nums) : 0;
          case 5: return nums.length ? Math.min(...nums) : 0;
          case 9: return sum;
          default: return sum;
        }
      });
    }
  }
  SubtotalPlugin.implementedFunctions = {
    SUBTOTAL: {
      method: 'subtotal', isVolatile: true,
      parameters: [{ argumentType: FunctionArgumentType.NUMBER }, { argumentType: FunctionArgumentType.RANGE }],
      repeatLastArgs: 1,
    },
  };
  try { HF.unregisterFunction('SUBTOTAL'); } catch (e) { /* já removida */ }
  HF.registerLanguage('ptBR', ptBR);
  HF.registerFunctionPlugin(SubtotalPlugin, { ptBR: { SUBTOTAL: 'SUBTOTAL' }, enGB: { SUBTOTAL: 'SUBTOTAL' } });

  // ---------- funções do Excel que o motor não tem (ou faz diferente) ----------
  const vazio = (v) => v === null || v === undefined || v === '' || typeof v === 'symbol';
  const nums = (rng) => { const o = []; for (const row of rng.data) for (const v of row) { const n = num(v); if (n !== null) o.push(n); } return o; };
  const erro = (tipo, msg) => new MOD.CellError(MOD.ErrorType[tipo], msg);
  const comoTexto = (v) => { const n = num(v); return n !== null ? general(n) : typeof v === 'boolean' ? (v ? 'VERDADEIRO' : 'FALSO') : vazio(v) ? '' : String(v); };
  function criterio(c) { // ">5", "Papelaria", "Pa*"
    const n0 = num(c);
    if (n0 !== null) return (v) => num(v) === n0;
    const m = /^(<=|>=|<>|<|>|=)?([\s\S]*)$/.exec(String(c));
    const op = m[1] || '=', alvo = m[2];
    const n = /^-?\d+(,\d+)?$/.test(alvo.trim()) ? Number(alvo.replace(',', '.')) : null;
    if (n !== null) {
      const t = { '=': (a) => a === n, '<>': (a) => a !== n, '<': (a) => a !== null && a < n, '>': (a) => a !== null && a > n, '<=': (a) => a !== null && a <= n, '>=': (a) => a !== null && a >= n }[op];
      return (v) => t(num(v));
    }
    const re = new RegExp('^' + alvo.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/~([*?])|\*|\?/g, (x, e) => (e ? '\\' + e : x === '*' ? '[\\s\\S]*' : '[\\s\\S]')) + '$', 'i');
    if (op === '=') return (v) => re.test(vazio(v) ? '' : String(v));
    if (op === '<>') return (v) => !re.test(vazio(v) ? '' : String(v));
    return (v) => typeof v === 'string' && ({ '<': (d) => d < 0, '>': (d) => d > 0, '<=': (d) => d <= 0, '>=': (d) => d >= 0 }[op])(v.localeCompare(alvo, 'pt-BR', { sensitivity: 'base' }));
  }
  class ExtrasPlugin extends FunctionPlugin {
    texto(ast, state) {
      return this.runFunction(ast.args, state, this.metadata('TEXT'), (v, f) => {
        const n = num(v);
        return n === null ? comoTexto(v) : f === '' ? '' : formatNumber(n, formatPt(f));
      });
    }
    concat(ast, state) {
      return this.runFunction(ast.args, state, this.metadata('CONCAT'), (...rs) => rs.map((r) => r.data.map((row) => row.map(comoTexto).join('')).join('')).join(''));
    }
    modo(ast, state) {
      return this.runFunction(ast.args, state, this.metadata('MODE'), (...rs) => {
        const cont = new Map();
        let melhor = null, q = 1;
        const todos = rs.flatMap(nums);
        for (const n of todos) cont.set(n, (cont.get(n) || 0) + 1);
        for (const n of todos) if (cont.get(n) > q) { q = cont.get(n); melhor = n; }
        return melhor === null ? erro('NA') : melhor;
      });
    }
    ordem(ast, state) {
      return this.runFunction(ast.args, state, this.metadata('RANK'), (n, r, asc) => {
        const l = nums(r);
        return l.includes(n) ? 1 + l.filter((x) => (asc ? x < n : x > n)).length : erro('NA');
      });
    }
    mediases(ast, state) {
      return this.runFunction(ast.args, state, this.metadata('AVERAGEIFS'), (alvo, ...pares) => {
        const cs = [];
        for (let i = 0; i < pares.length; i += 2) {
          if (pares[i].height() !== alvo.height() || pares[i].width() !== alvo.width()) return erro('VALUE');
          cs.push([pares[i].data, criterio(pares[i + 1])]);
        }
        let s = 0, q = 0;
        alvo.data.forEach((row, i) => row.forEach((v, j) => { const n = num(v); if (n !== null && cs.every(([d, t]) => t(d[i][j]))) { s += n; q++; } }));
        return q ? s / q : erro('DIV_BY_ZERO');
      });
    }
    pedaco(ast, state, nome, fn) {
      return this.runFunction(ast.args, state, this.metadata(nome), (t, d, k) => {
        if (d === '' || k === 0) return erro('VALUE');
        const p = t.split(d);
        if (p.length <= Math.abs(k)) return erro('NA');
        return fn(p, k > 0 ? k : p.length + k).join(d);
      });
    }
    textoAntes(ast, state) { return this.pedaco(ast, state, 'TEXTBEFORE', (p, k) => p.slice(0, k)); }
    textoDepois(ast, state) { return this.pedaco(ast, state, 'TEXTAFTER', (p, k) => p.slice(k)); }
  }
  const T = FunctionArgumentType;
  const pedaco = [{ argumentType: T.STRING }, { argumentType: T.STRING }, { argumentType: T.INTEGER, defaultValue: 1 }];
  const ordem = { method: 'ordem', parameters: [{ argumentType: T.NUMBER }, { argumentType: T.RANGE }, { argumentType: T.NUMBER, defaultValue: 0 }] };
  const modo = { method: 'modo', parameters: [{ argumentType: T.RANGE }], repeatLastArgs: 1 };
  ExtrasPlugin.implementedFunctions = {
    TEXT: { method: 'texto', parameters: [{ argumentType: T.SCALAR }, { argumentType: T.STRING }] },
    CONCAT: { method: 'concat', parameters: [{ argumentType: T.RANGE }], repeatLastArgs: 1 },
    MODE: modo, 'MODE.SNGL': modo, RANK: ordem, 'RANK.EQ': ordem,
    AVERAGEIFS: { method: 'mediases', parameters: [{ argumentType: T.RANGE }, { argumentType: T.RANGE }, { argumentType: T.NOERROR }], repeatLastArgs: 2 },
    TEXTBEFORE: { method: 'textoAntes', parameters: pedaco }, TEXTAFTER: { method: 'textoDepois', parameters: pedaco },
  };
  const EXTRAS_PT = { TEXT: 'TEXTO', CONCAT: 'CONCAT', MODE: 'MODO', 'MODE.SNGL': 'MODO.ÚNICO', RANK: 'ORDEM', 'RANK.EQ': 'ORDEM.EQ', AVERAGEIFS: 'MÉDIASES', TEXTBEFORE: 'TEXTOANTES', TEXTAFTER: 'TEXTODEPOIS' };
  try { HF.unregisterFunction('TEXT'); } catch (e) { /* já removida */ }
  HF.registerFunctionPlugin(ExtrasPlugin, { ptBR: EXTRAS_PT, enGB: Object.fromEntries(Object.keys(EXTRAS_PT).map((k) => [k, k])) });
  Object.assign(ptBR.functions, EXTRAS_PT);

  const CONFIG = {
    licenseKey: 'gpl-v3',
    language: 'ptBR',
    functionArgSeparator: ';',
    decimalSeparator: ',',
    thousandSeparator: '',
    arrayColumnSeparator: ';',
    arrayRowSeparator: '|',
    dateFormats: ['DD/MM/YYYY', 'DD/MM/YY', 'DD/MM'],
    timeFormats: ['hh:mm', 'hh:mm:ss.sss'],
    currencySymbol: ['R$'],
    useArrayArithmetic: true,
    useWildcards: true,
    smartRounding: true,
    precisionRounding: 10,
    nullDate: { year: 1899, month: 12, day: 30 },
    caseSensitive: false,
    accentSensitive: true,
    useColumnIndex: false,
  };

  // nomes de funções: id interno (inglês) -> pt-BR e o inverso
  const FN_PT = ptBR.functions;
  const FN_EN = {};
  for (const k of Object.keys(FN_PT)) FN_EN[FN_PT[k]] = k;

  /* Traduz uma fórmula gravada no .xlsx (inglês, separador ",") para pt-BR (separador ";"). */
  function translateEn(f) {
    let out = '';
    let i = 0;
    const s = f.replace(/_xlfn\.|_xlws\./g, '');
    while (i < s.length) {
      const ch = s[i];
      if (ch === '"') { // texto literal
        let j = i + 1;
        while (j < s.length) {
          if (s[j] === '"') { if (s[j + 1] === '"') { j += 2; continue; } break; }
          j++;
        }
        // o HyperFormula não aceita "" dentro de texto: vira "..."&CARACT(34)&"..."
        out += s.slice(i, j + 1).replace(/(?!^)""(?!$)/g, '"&' + FN_PT.CHAR + '(34)&"'); i = j + 1; continue;
      }
      if (ch === "'") { // nome de aba entre aspas
        let j = i + 1;
        while (j < s.length) {
          if (s[j] === "'") { if (s[j + 1] === "'") { j += 2; continue; } break; }
          j++;
        }
        out += s.slice(i, j + 1); i = j + 1; continue;
      }
      if (ch === ',') { out += ';'; i++; continue; }
      if (/[0-9]/.test(ch) && !/[A-Za-z0-9_$.]/.test(s[i - 1] || '')) { // número
        const m = /^[0-9]+(\.[0-9]+)?([eE][+-]?[0-9]+)?/.exec(s.slice(i));
        out += m[0].replace('.', ','); i += m[0].length; continue;
      }
      if (/[A-Za-z_]/.test(ch)) { // identificador: função, referência ou booleano
        const m = /^[A-Za-z_][A-Za-z0-9_.]*/.exec(s.slice(i));
        const id = m[0];
        const after = s[i + id.length];
        if (after === '(' && FN_PT[id.toUpperCase()]) out += FN_PT[id.toUpperCase()];
        else if (after === '!') out += id;
        else if (/^(TRUE|FALSE)$/i.test(id)) out += FN_PT[id.toUpperCase()] + '()';
        else out += id;
        i += id.length; continue;
      }
      out += ch; i++;
    }
    return out;
  }

  // ---------- formatação de números (padrão brasileiro) ----------
  const pad = (n, w = 2) => String(n).padStart(w, '0');
  function serialToDate(n) {
    const ms = Math.round((n - 25569) * 86400000);
    return new Date(ms);
  }
  function groupInt(s) { return s.replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  const trimExp = (s) => { // 1.23450e+11 -> 1,2345E+11
    const [m, e] = s.split('e');
    return (m.includes('.') ? m.replace(/\.?0+$/, '') : m).replace('.', ',') + 'E' + e[0] + e.slice(1).padStart(2, '0');
  };
  function general(v, digits = 10) {
    if (!isFinite(v)) return String(v);
    if (v === 0) return '0';
    const a = Math.abs(v);
    if (a >= 1e11 || a < 1e-9) return trimExp(v.toExponential(5));
    if (Number.isInteger(v)) return String(v);
    const casas = Math.max(0, digits - Math.max(1, Math.floor(Math.log10(a)) + 1));
    return String(+v.toFixed(Math.min(casas, 20))).replace('.', ',');
  }
  /* formato Geral numa coluna estreita: o Excel arredonda as casas em vez de mostrar ### */
  function generalFit(v, chars) {
    let t = general(v);
    if (t.length <= chars) return t;
    const int = Math.trunc(Math.abs(v)).toString().length + (v < 0 ? 1 : 0);
    if (int <= chars && Math.abs(v) < 1e11) {
      const casas = Math.max(0, chars - int - 1);
      t = String(+v.toFixed(Math.min(casas, 10))).replace('.', ',');
      if (t.length <= chars && !/e/.test(t)) return t;
    }
    for (let d = 5; d >= 0; d--) { t = trimExp(v.toExponential(d)); if (t.length <= chars) return t; }
    return null;
  }
  /* valor com toda a precisão, para a barra de fórmulas (15 dígitos, como o Excel) */
  function fullNumber(v) {
    const n = Number(v.toPrecision(15)), a = Math.abs(n);
    if (a >= 1e21 || (a !== 0 && a < 1e-6)) return trimExp(n.toExponential(14));
    return String(n).replace('.', ',');
  }

  const DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  function formatDate(v, f) {
    const total = Math.round(v * 86400);
    const d = new Date((total - 25569 * 86400) * 1000);
    const ampm = /AM\/PM/i.test(f);
    let antesHora = false; // "mm" depois de hora (ou antes de segundos) são minutos
    return f.replace(/"([^"]*)"|\\(.)|\[(h+)\]|AM\/PM|d+|m+|y+|h+|s+/gi, (t, lit, esc, tot, off) => {
      if (lit !== undefined) return lit;
      if (esc !== undefined) return esc;
      if (tot) { antesHora = true; return pad(Math.floor(total / 3600), tot.length); }
      const k = t[0].toLowerCase(), n = t.length;
      if (k === 'a') return d.getUTCHours() < 12 ? 'AM' : 'PM';
      if (k === 'h') { antesHora = true; const h = d.getUTCHours(); return pad(ampm ? h % 12 || 12 : h, Math.min(n, 2)); }
      if (k === 's') { antesHora = false; return pad(d.getUTCSeconds(), Math.min(n, 2)); }
      if (k === 'm' && n <= 2 && (antesHora || /^[^a-z]*s/i.test(f.slice(off + n)))) { antesHora = false; return pad(d.getUTCMinutes(), n); }
      if (k === 'y') return n > 2 ? String(d.getUTCFullYear()) : pad(d.getUTCFullYear() % 100);
      if (k === 'm') { const i = d.getUTCMonth(); return n > 4 ? MESES[i][0] : n === 4 ? MESES[i] : n === 3 ? MESES[i].slice(0, 3) : pad(i + 1, n); }
      const w = DIAS[d.getUTCDay()];
      return n >= 4 ? w : n === 3 ? w.slice(0, 3) : pad(d.getUTCDate(), n);
    });
  }
  function formatFraction(v, max) {
    const a = Math.abs(v), int = Math.floor(a), fr = a - int;
    let best = [0, 1], err = fr;
    for (let q = 1; q <= max; q++) { const p = Math.round(fr * q), e = Math.abs(fr - p / q); if (e < err - 1e-12) { err = e; best = [p, q]; } }
    const [p, q] = best;
    const total = p === q ? int + 1 : int;
    return (v < 0 ? '-' : '') + (p === 0 || p === q ? String(total) : (int ? int + ' ' : '') + p + '/' + q);
  }
  function formatNumber(v, nf) {
    if (!nf || nf === 'General' || nf === '@') return general(v);
    const secs = nf.split(/;(?=(?:[^"]*"[^"]*")*[^"]*$)/);
    let f = secs[0];
    if (secs.length > 1 && v < 0) { f = secs[1]; v = -v; } else if (secs.length > 2 && v === 0) f = secs[2];
    const semTexto = f.replace(/"[^"]*"|\\./g, '');
    if (/[dmyhs]/i.test(semTexto) && !/[0#]/.test(semTexto)) return v < 0 ? '#'.repeat(8) : formatDate(v, f);
    if (/\?\/\?/.test(f)) return formatFraction(v, /\?\?\/\?\?/.test(f) ? 99 : 9);
    // número: prefixo + dígitos + sufixo
    const m = /[#0?][#0?,]*(?:\.[#0?]*)?(?:E[+-]0+)?/i.exec(f.replace(/"[^"]*"/g, (t) => '\u0001'.repeat(t.length)));
    const texto = (s) => s.replace(/"([^"]*)"/g, '$1').replace(/\\(.)/g, '$1').replace(/_./g, ' ');
    if (!m) return texto(f);
    const digitos = m[0];
    const [ip, fp = ''] = digitos.replace(/E.*/i, '').split('.');
    const max = fp.length, min = fp.replace(/#/g, '').length;
    const x = /%/.test(semTexto) ? Number((v * 100).toPrecision(15)) : v;
    let corpo;
    if (/E/i.test(digitos)) {
      const [a, e] = Math.abs(x).toExponential(max).split('e');
      corpo = a.replace('.', ',') + 'E' + e[0] + e.slice(1).padStart(2, '0');
    } else {
      const arred = Number(Math.abs(x).toPrecision(15)); // evita 1,005 -> 1,00
      let [a, b = ''] = (Math.round(Number(arred + 'e' + max)) / 10 ** max || 0).toFixed(max).split('.');
      a = a.padStart((ip.match(/0/g) || []).length, '0');
      if (!/0/.test(ip) && a === '0') a = '';
      while (b.length > min && b.endsWith('0')) b = b.slice(0, -1);
      corpo = (/,/.test(ip) ? groupInt(a) : a) + (b ? ',' + b : '');
    }
    const neg = x < 0 && /[1-9]/.test(corpo);
    return (neg ? '-' : '') + texto(f.slice(0, m.index)) + corpo + texto(f.slice(m.index + digitos.length));
  }
  /* códigos de formato em português (dd/mm/aaaa, #.##0,00), usados na função TEXTO */
  function formatPt(nf) {
    const en = nf.replace(/"[^"]*"|[.,]|a+(?!\/?m)/gi, (t) => (t[0] === '"' ? t : t === '.' ? ',' : t === ',' ? '.' : /^a+$/i.test(t) ? 'y'.repeat(t.length) : t));
    return /^geral$/i.test(nf.trim()) ? 'General' : en;
  }

  global.SimEngine = { HF, CONFIG, ptBR, FN_PT, FN_EN, translateEn, formatNumber, generalFit, fullNumber, serialToDate,
    FN_EN_ALL: new Set(HF.getRegisteredFunctionNames('enGB')),
    setRowHidden(fn) { rowHidden = fn; } };
})(typeof window !== 'undefined' ? window : globalThis);
