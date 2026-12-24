/* Simulador · interpretação do que o aluno digita, nas regras do Excel em português do Brasil.
   Só funções puras (sem tela): o que é número, data, hora, moeda, texto ou fórmula, e os
   ajustes que o Excel faz numa fórmula antes de aceitá-la. */
(function (global) {
  'use strict';
  const E = global.SimEngine;
  const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const semAcento = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  // ======================= números, moeda e porcentagem =======================
  const RE_NUM = /^(\d{1,3}(?:\.\d{3})+|\d*)(?:,(\d*))?(?:e([+-]?\d{1,3}))?$/i;
  function parseNumber(t) {
    let s = t, neg = false, moeda = false, pct = false;
    const par = /^\((.+)\)$/.exec(s); // (5) = -5
    if (par) { neg = true; s = par[1].trim(); if (/^[+-]/.test(s)) return null; }
    const sinal = () => { const m = /^([+-])\s*/.exec(s); if (m) { if (m[1] === '-') neg = !neg; s = s.slice(m[0].length); } return !!m; };
    const teveSinal = sinal();
    const cur = /^R\$\s*/i.exec(s);
    if (cur) { moeda = true; s = s.slice(cur[0].length); if (!teveSinal) sinal(); }
    const pc = /\s*%$/.exec(s);
    if (pc && !moeda) { pct = true; s = s.slice(0, pc.index); }
    const m = RE_NUM.exec(s);
    if (!m || !(m[1] || m[2])) return null;
    const milhar = m[1].includes('.');
    let int = m[1].replace(/\./g, '').replace(/^0+(?=\d)/, '') || '0';
    if (int.length > 15) int = int.slice(0, 15) + '0'.repeat(int.length - 15); // o Excel guarda 15 dígitos
    let v = Number(int + '.' + (m[2] || '0') + (m[3] ? 'e' + m[3] : ''));
    if (!isFinite(v)) return null;
    if (pct) v = Number((v / 100).toPrecision(15));
    if (neg && v !== 0) v = -v;
    const dec = !!m[2];
    let nf = null;
    if (pct) nf = dec ? '0.00%' : '0%';
    else if (moeda) nf = dec ? 'R$ #,##0.00' : 'R$ #,##0';
    else if (m[3]) nf = '0.00E+00';
    else if (milhar) nf = dec ? '#,##0.00' : '#,##0';
    return { kind: 'number', value: v, nf };
  }
  function parseFraction(t) { // 0 1/2 · 3 1/4
    const m = /^([+-]?)(\d+) (\d{1,3})\/(\d{1,3})$/.exec(t);
    if (!m || +m[4] === 0) return null;
    const v = +m[2] + m[3] / m[4];
    return { kind: 'number', value: m[1] === '-' ? -v : v, nf: m[4].length > 1 ? '# ??/??' : '# ?/?' };
  }

  // ======================= datas e horas =======================
  const anoCheio = (a) => (a.length <= 2 ? (+a < 30 ? 2000 + +a : 1900 + +a) : +a);
  function serial(y, m, d) {
    if (y < 1900 || y > 9999 || m < 1 || m > 12 || d < 1) return null;
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
    return Math.round(dt.getTime() / 86400000) + 25569;
  }
  function mesPorNome(s) {
    const k = semAcento(s.toLowerCase().replace(/\.$/, ''));
    let i = MESES.indexOf(k);
    if (i < 0) i = MESES_LONGOS.map(semAcento).indexOf(k);
    return i + 1;
  }
  function parseDate(t, hoje) {
    let m = /^(\d{1,2})([/-])(\d{1,2})\2(\d{4}|\d{2})$/.exec(t); // 12/03/2026
    if (m) { const v = serial(anoCheio(m[4]), +m[3], +m[1]); return v === null ? null : { v, nf: 'dd/mm/yyyy' }; }
    m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t); // 2026-03-12
    if (m) { const v = serial(+m[1], +m[2], +m[3]); return v === null ? null : { v, nf: 'dd/mm/yyyy' }; }
    m = /^(\d{1,2})[/-](\d{1,2})$/.exec(t); // 12/3 = dia e mês do ano atual
    if (m) {
      let v = serial(hoje.getFullYear(), +m[2], +m[1]);
      if (v !== null) return { v, nf: 'd/mmm' };
      if (+m[2] > 12 && m[2].length === 2) { v = serial(anoCheio(m[2]), +m[1], 1); if (v !== null) return { v, nf: 'mmm/yy' }; }
      return null;
    }
    m = /^(\d{1,2})[/-](\d{4})$/.exec(t); // 3/2026
    if (m) { const v = serial(+m[2], +m[1], 1); return v === null ? null : { v, nf: 'mmm/yy' }; }
    m = /^(\d{1,2})(?:[/\- ]| de )([a-zç]{3,9})\.?(?:(?:[/\- ]| de )(\d{4}|\d{2}))?$/i.exec(t); // 12/mar · 12 de março de 2026
    if (m) {
      const mes = mesPorNome(m[2]);
      const v = mes ? serial(m[3] ? anoCheio(m[3]) : hoje.getFullYear(), mes, +m[1]) : null;
      return v === null ? null : { v, nf: m[3] ? 'd/mmm/yy' : 'd/mmm' };
    }
    m = /^([a-zç]{3,9})[/\- ](\d{4}|\d{2})$/i.exec(t); // mar/26
    if (m) { const mes = mesPorNome(m[1]); const v = mes ? serial(anoCheio(m[2]), mes, 1) : null; return v === null ? null : { v, nf: 'mmm/yy' }; }
    return null;
  }
  function parseTime(t) {
    const m = /^(\d{1,4}):(\d{1,2})(?::(\d{1,2}))?(?:\s*([ap])m)?$/i.exec(t);
    if (!m) return null;
    let h = +m[1];
    const mi = +m[2], s = +(m[3] || 0);
    if (mi > 59 || s > 59) return null;
    if (m[4]) { if (h > 12 || h < 1) return null; h = (h % 12) + (/p/i.test(m[4]) ? 12 : 0); }
    return { v: (h * 3600 + mi * 60 + s) / 86400, nf: h > 23 ? '[h]:mm:ss' : m[3] !== undefined ? 'hh:mm:ss' : 'hh:mm' };
  }
  function parseDateTime(t, hoje) {
    const d = parseDate(t, hoje) || parseTime(t);
    if (d) return { kind: 'number', value: d.v, nf: d.nf };
    const m = /^(\S+)\s+(\d{1,2}:.+)$/.exec(t);
    if (!m) return null;
    const a = parseDate(m[1], hoje), b = parseTime(m[2]);
    return a && b && b.v < 1 ? { kind: 'number', value: a.v + b.v, nf: 'dd/mm/yyyy hh:mm' } : null;
  }

  /* Classifica a entrada: { kind: 'empty'|'text'|'number'|'boolean'|'formula', value, nf }.
     Em 'formula', value já começa com "=" ("+A1" vira "=+A1", "@SOMA(" vira "=SOMA("). */
  function parseEntry(text, hoje = new Date()) {
    if (text === '' || text === null || text === undefined) return { kind: 'empty', value: null };
    if (text[0] === "'") return { kind: 'text', value: text.slice(1), quoted: true };
    const t = text.replace(/\u00a0/g, ' ').trim();
    if (t === '') return { kind: 'text', value: text };
    if (/^(VERDADEIRO|FALSO)$/i.test(t)) return { kind: 'boolean', value: /^V/i.test(t) };
    const n = parseNumber(t) || parseFraction(t) || parseDateTime(t, hoje);
    if (n) return n;
    if (/^[=+\-\u2212@]+$/.test(t)) return { kind: 'text', value: text }; // só sinais, como "-" ou "---"
    if (t[0] === '=') return { kind: 'formula', value: t };
    if (/^[+\-\u2212]/.test(t)) return { kind: 'formula', value: '=' + t };
    if (/^@[A-Za-zÀ-ú][A-Za-zÀ-ú0-9.]*\(/.test(t)) return { kind: 'formula', value: '=' + t.slice(1) };
    return { kind: 'text', value: text };
  }
  /* texto como o motor deve guardar: o apóstrofo impede que ele converta o texto em número ou data */
  const protectText = (s) => (/^\s*[=+\-'@\d.,(]|^\s*R\$|^\s*(TRUE|FALSE|VERDADEIRO|FALSO)\s*$/i.test(s) ? "'" + s : s);

  // ======================= fórmulas =======================
  /* divide em trechos: textos entre aspas e abas entre apóstrofos ficam intactos */
  function split(f) {
    const out = [];
    let i = 0, code = '';
    while (i < f.length) {
      const q = f[i];
      if (q === '"' || q === "'") {
        let j = i + 1, closed = false;
        while (j < f.length) {
          if (f[j] === q) { if (f[j + 1] === q) { j += 2; continue; } closed = true; break; }
          j++;
        }
        if (code) out.push({ code: true, s: code }); code = '';
        out.push({ code: false, q, closed, s: f.slice(i, closed ? j + 1 : f.length) });
        i = closed ? j + 1 : f.length;
      } else { code += q; i++; }
    }
    if (code) out.push({ code: true, s: code });
    return out;
  }
  const mapCode = (f, fn) => split(f).map((p) => (p.code ? fn(p.s) : p.s)).join('');
  const REF = '\\$?[A-Za-z]{1,3}\\$?\\d+';

  /* ajustes silenciosos do Excel: aspas curvas, aspas e parênteses que faltaram no fim */
  function tidy(f) {
    let s = f.replace(/[\u201c\u201d]/g, '"').replace(/\u00a0/g, ' ').trimEnd();
    const parts = split(s);
    const last = parts[parts.length - 1];
    if (last && !last.code && last.q === '"' && !last.closed) {
      // =SE(A1>5;"sim";"não)  →  os parênteses do fim pertencem à fórmula
      const m = /\)+$/.exec(last.s);
      s = m && last.s.length > m[0].length + 1 && abertos(s.slice(0, s.length - last.s.length)) >= m[0].length
        ? s.slice(0, -m[0].length) + '"' + m[0] : s + '"';
    }
    s = mapCode(s, (c) => c.replace(/\u2212/g, '-'));
    const n = abertos(s);
    return n > 0 ? s + ')'.repeat(n) : s;
  }
  function abertos(f) {
    let n = 0;
    for (const p of split(f)) if (p.code) for (const ch of p.s) n += ch === '(' ? 1 : ch === ')' ? -1 : 0;
    return n;
  }

  /* da forma do Excel para a forma que o motor entende */
  function toEngine(f) {
    let s = split(f).map((p) => {
      if (!p.code) return p.q === '"' ? p.s.replace(/(?!^)""(?!$)/g, '"&CARACT(34)&"') : p.s;
      return p.s
        .replace(/(^|[^A-Za-z0-9_.À-ú,$])(\d*,?\d+)E([+-]?\d{1,3})(?![A-Za-z0-9_.À-ú(])/gi, (m, a, n, e) => {
          const v = Number(n.replace(',', '.') + 'e' + e);
          return isFinite(v) && !/e/.test(String(v)) ? a + String(v).replace('.', ',') : m;
        })
        .replace(/(^|[^A-Za-z0-9_.À-ú,])(,\d)/g, '$10$2')
        .replace(/(^|[^A-Za-z0-9_.À-ú])(VERDADEIRO|FALSO)(?![A-Za-z0-9_.À-ú]|\s*\()/gi, (m, a, b) => a + b.toUpperCase() + '()')
        .replace(/(^|[=(;+\-*/^&<>\s])@(?=[A-Za-z$À-ú])/g, '$1');
    }).join('');
    // intervalo sozinho (=A1:A5) se espalha pelas células vizinhas
    if (new RegExp(`^=\\s*(?:(?:'[^']+'|[A-Za-zÀ-ú0-9_.]+)!)?${REF}\\s*:\\s*${REF}$`).test(s)) s = '=+' + s.slice(1).trim();
    return s;
  }
  /* o inverso, para mostrar na barra de fórmulas */
  function fromEngine(f) {
    if (typeof f !== 'string') return f;
    let s = f.replace(/"&CARACT\(34\)&"/g, '""');
    s = mapCode(s, (c) => c.replace(/\b(VERDADEIRO|FALSO)\(\)/g, '$1'));
    return s.replace(new RegExp(`^=\\+((?:(?:'[^']+'|[A-Za-zÀ-ú0-9_.]+)!)?${REF}:${REF})$`), '=$1');
  }

  /* correções que o Excel oferece ("Quer aceitar esta correção?"); null se não houver o que propor */
  function suggest(f) {
    let s = mapCode(f, (c) => c
      .replace(/÷/g, '/').replace(/×/g, '*')
      .replace(new RegExp(`(^|[^A-Za-z0-9_.$À-ú])(${REF}|\\d+(?:,\\d+)?)\\s*[xX]\\s*(?=(?:${REF}|\\d+(?:,\\d+)?|\\()(?![A-Za-z0-9_.À-ú]))`, 'g'), '$1$2*')
      .replace(/\)\s*[xX]\s*(?=[$A-Za-z0-9(])/g, ')*')
      .replace(/([+\-*/^&;])\s*([*/^&])/g, '$2')
      .replace(/=>/g, '>=').replace(/=</g, '<=').replace(/><|!=/g, '<>'));
    s = s.replace(/^=\s*=+/, '=');
    s = s.replace(/[+\-*/^&;<>=\s]+$/, (m, off) => (off === 0 ? m : ''));
    s = tidy(s);
    let extra = -abertos(s);
    while (extra-- > 0 && s.endsWith(')')) s = s.slice(0, -1);
    return s !== f && s.length > 1 ? s : null;
  }

  const nomesPt = () => new Set(Object.values(E.FN_PT));
  /* nomes que não são função, referência, aba nem VERDADEIRO/FALSO */
  function unknownNames(f) {
    const pt = nomesPt(), out = [];
    const parts = split(f);
    parts.forEach((p, i) => {
      if (!p.code) return;
      const re = /[A-Za-zÀ-ú_$][A-Za-zÀ-ú0-9_.$]*/g;
      let m;
      while ((m = re.exec(p.s))) {
        const id = m[0], rest = p.s.slice(m.index + id.length);
        if (/\d/.test(p.s[m.index - 1] || '') && /^e\d/i.test(id)) continue;
        if (rest[0] === '!') continue;
        if (/^\s*\(/.test(rest)) { if (!pt.has(id.toUpperCase()) && !E.FN_EN_ALL.has(id.toUpperCase())) out.push({ id, fn: true }); continue; }
        if (/^\$?[A-Za-z]{1,3}\$?\d+$/.test(id) || /^(VERDADEIRO|FALSO)$/i.test(id)) continue;
        if (/^\$?[A-Za-z]{1,3}$/.test(id) && (rest[0] === ':' || p.s[m.index - 1] === ':')) continue; // A:A
        out.push({ id, fn: false });
      }
      void i;
    });
    return out;
  }
  /* dica para o erro #NOME? */
  function nameHint(f) {
    const u = unknownNames(f)[0];
    if (!u) return null;
    if (!u.fn) return `#NOME?: o Excel não reconhece "${u.id}". Se for um texto, coloque entre aspas: "${u.id}".`;
    const alvo = semAcento(u.id.toUpperCase());
    const certo = [...nomesPt()].find((n) => semAcento(n) === alvo);
    return certo ? `#NOME?: escreva a função com acento: ${certo}. Dica: aceite a sugestão da lista com a tecla Tab.`
      : `#NOME?: não existe a função ${u.id.toUpperCase()}. Confira o nome na lista que aparece ao digitar.`;
  }

  /* referências citadas na fórmula, na ordem: [{ sheet, a, b, start, end }] */
  function refs(f) {
    const out = [];
    const re = new RegExp(`(?:('(?:[^']|'')+'|[A-Za-zÀ-ú_][A-Za-zÀ-ú0-9_.]*)!)?(${REF})(?:\\s*:\\s*(${REF}))?(?![A-Za-z0-9_(À-ú])`, 'g');
    const mask = split(f).map((p) => (p.code || p.q === "'" ? p.s : '"' + ' '.repeat(Math.max(0, p.s.length - 2)) + (p.s.length > 1 ? '"' : ''))).join('');
    let m;
    while ((m = re.exec(mask))) {
      if (/[A-Za-z0-9_.À-ú$]/.test(mask[m.index - 1] || '')) continue;
      out.push({ sheet: m[1] ? m[1].replace(/^'|'$/g, '').replace(/''/g, "'") : null, a: m[2], b: m[3] || null, start: m.index, end: m.index + m[0].length });
    }
    return out;
  }

  // ======================= formato que o resultado herda =======================
  function category(nf) {
    if (!nf || nf === 'General') return '';
    if (nf === '@') return 'text';
    if (/R\$/.test(nf)) return 'currency';
    if (/%/.test(nf)) return 'percent';
    if (/[dy]|mmm/i.test(nf)) return 'date';
    if (/h/i.test(nf)) return 'time';
    return 'number';
  }
  const HERDAM = new Set(['SOMA', 'MÉDIA', 'MÁXIMO', 'MÍNIMO', 'MED', 'MAIOR', 'MENOR', 'SUBTOTAL']);
  /* nfOf(ref) devolve o formato da primeira célula da referência */
  function inferFormat(f, nfOf) {
    const code = split(f).map((p) => (p.code ? p.s : p.q === '"' ? '""' : 'ABA')).join('').toUpperCase();
    if (/^=\s*AGORA\(\)/.test(code)) return 'dd/mm/yyyy hh:mm';
    if (/^=\s*(HOJE\(\)|(DATA|DATAM|FIMMÊS|DIATRABALHO)\([^()]*(\([^()]*\)[^()]*)*\))\s*([+-]\s*\d+)?$/.test(code)) return 'dd/mm/yyyy';
    if (/^=\s*TEMPO\([^()]*\)$/.test(code)) return 'hh:mm';
    if (/^=\s*-?(PGTO|VP|VF|IPGTO|PPGTO)\(/.test(code)) return 'R$ #,##0.00';
    if (/["&<>]/.test(code) || code.lastIndexOf('=') > 0) return null;
    const fns = [...code.matchAll(/([A-ZÀ-Ú][A-ZÀ-Ú0-9.]*)\s*\(/g)].map((m) => m[1]);
    if (fns.some((n) => !HERDAM.has(n))) return null;
    const nfs = refs(f).map(nfOf);
    if (!nfs.length) return null;
    const cats = nfs.map(category);
    const contas = /[*/^]/.test(code);
    const n = (c) => cats.filter((x) => x === c).length;
    if (n('date')) {
      if (contas || (fns.length && !fns.every((x) => /^(MÁXIMO|MÍNIMO|MAIOR|MENOR)$/.test(x)))) return null;
      return n('date') === 1 || /^=\s*(MÁXIMO|MÍNIMO)\(/.test(code) ? nfs[cats.indexOf('date')] : null; // data - data = dias
    }
    if (n('currency')) return /\//.test(code) && n('currency') > 1 ? null : nfs[cats.indexOf('currency')];
    if (contas) return null;
    return cats[0] && cats[0] !== 'text' && cats.every((c) => c === cats[0]) ? nfs[0] : null;
  }

  Object.assign(E, { parseEntry, protectText, tidy, toEngine, fromEngine, suggest, unknownNames, nameHint, refs, category, inferFormat, abertos,
    normalizeInput: (f) => (typeof f === 'string' && f[0] === '=' ? toEngine(f) : f) });
})(typeof window !== 'undefined' ? window : globalThis);
