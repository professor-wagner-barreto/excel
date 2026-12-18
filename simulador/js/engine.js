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

  /* Ajusta o que o aluno digitou: VERDADEIRO/FALSO sem parênteses viram função. */
  function normalizeInput(f) {
    if (typeof f !== 'string' || f[0] !== '=') return f;
    let out = '', i = 0;
    while (i < f.length) {
      const ch = f[i];
      if (ch === '"' || ch === "'") {
        let j = f.indexOf(ch, i + 1); if (j < 0) j = f.length - 1;
        out += f.slice(i, j + 1); i = j + 1; continue;
      }
      const m = /^(VERDADEIRO|FALSO)\b(?!\s*\()/i.exec(f.slice(i));
      if (m && !/[A-Za-z0-9_.À-ú]/.test(f[i - 1] || '')) { out += m[1].toUpperCase() + '()'; i += m[1].length; continue; }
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
  function fixed(v, dec, group) {
    const neg = v < 0;
    let s = Math.abs(v).toFixed(dec);
    let [ip, fp] = s.split('.');
    if (group) ip = groupInt(ip);
    return (neg ? '-' : '') + ip + (fp ? ',' + fp : '');
  }
  function general(v) {
    if (!isFinite(v)) return String(v);
    if (Number.isInteger(v) && Math.abs(v) < 1e11) return String(v);
    let s = String(parseFloat(v.toPrecision(10)));
    if (/e/.test(s)) s = v.toExponential(4).replace('e+', 'E+').replace('e-', 'E-');
    return s.replace('.', ',');
  }
  function decimalsOf(fmt) {
    const m = /0\.(0+)/.exec(fmt); return m ? m[1].length : 0;
  }
  function formatNumber(v, nf) {
    if (!nf || nf === 'General' || nf === '@') return general(v);
    const f = nf.split(';')[0];
    if (/[dmy]/i.test(f) && !/0/.test(f)) { // data / hora
      const d = serialToDate(v);
      return f.replace(/yyyy/i, d.getUTCFullYear()).replace(/yy/i, pad(d.getUTCFullYear() % 100))
        .replace(/dd/i, pad(d.getUTCDate())).replace(/hh/i, pad(d.getUTCHours()))
        .replace(/mm/i, (m, off, str) => (/h/i.test(str.slice(0, off)) ? pad(d.getUTCMinutes()) : pad(d.getUTCMonth() + 1)))
        .replace(/ss/i, pad(d.getUTCSeconds()));
    }
    if (/^h+:mm/i.test(f)) {
      const d = serialToDate(v); return pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes());
    }
    const dec = decimalsOf(f);
    const group = /#,##/.test(f);
    if (/%/.test(f)) return fixed(v * 100, dec, group) + '%';
    let s = fixed(v, dec, group);
    if (/R\$/.test(f)) s = v < 0 ? '-R$ ' + s.slice(1) : 'R$ ' + s;
    return s;
  }

  global.SimEngine = { HF, CONFIG, ptBR, FN_PT, FN_EN, translateEn, normalizeInput, formatNumber, serialToDate,
    setRowHidden(fn) { rowHidden = fn; } };
})(typeof window !== 'undefined' ? window : globalThis);
