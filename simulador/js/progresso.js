/* Simulador · aviso de exercício correto e atalho da aba Progresso para cada exercício */
(function () {
  'use strict';
  const S = window.S;
  const $ = (id) => document.getElementById(id);
  const ABA = 'Progresso';
  const COL_STATUS = 4; // coluna E
  const indice = () => S.book.sheets.findIndex((m) => m.name === ABA);

  /* número do exercício na linha r da aba Progresso ("1.2", "D.3") ou null */
  const numero = (r, i) => {
    const n = String(S.val(r, 0, i) ?? '').trim();
    return /^(\d+|D)\.\d+$/.test(n) ? n : null;
  };
  const situacao = (v) => (typeof v !== 'string' ? '' : v.startsWith('✅') ? 'ok' : v.startsWith('✋') ? 'feito' : '');

  // ---------- aviso quando o exercício fica correto ----------
  let antes = {};
  const ler = () => {
    const res = {}, i = indice();
    if (i < 0) return res;
    for (let r = 0; r < S.usedSize(i).rows; r++) { const n = numero(r, i); if (n) res[n] = situacao(S.val(r, COL_STATUS, i)); }
    return res;
  };
  const lista = (a) => (a.length > 1 ? a.slice(0, -1).join(', ') + ' e ' + a[a.length - 1] : a[0]);
  let timer = null;
  const avisar = (msg) => {
    const e = $('acerto');
    e.textContent = msg; e.classList.add('show');
    clearTimeout(timer); timer = setTimeout(() => e.classList.remove('show'), 3800);
  };
  const conferir = () => {
    const agora = ler();
    const novos = (s) => Object.keys(agora).filter((n) => agora[n] === s && antes[n] !== undefined && antes[n] !== s);
    const ok = novos('ok'), feito = novos('feito');
    antes = agora;
    const msgs = [];
    if (ok.length) msgs.push(ok.length > 1 ? `✅ Exercícios ${lista(ok)} corretos!` : `✅ Exercício ${ok[0]} correto!`);
    if (feito.length) msgs.push(`✋ Exercício ${lista(feito)} feito! Mostre ao professor.`);
    if (msgs.length) avisar(msgs.join(' '));
  };

  // ---------- da linha do Progresso para o exercício ----------
  S.linhaProgresso = (r) => S.meta().name === ABA && numero(r, S.cur) !== null;

  /* o status aponta para a aba e a coluna do exercício; o título é o "EXERCÍCIO n" logo acima dele */
  const destino = (r) => {
    const i = indice(), n = numero(r, i);
    const m = /^='?(.+?)'?!\$?([A-Z]+)\$?(\d+)$/.exec(S.hf.getCellFormula(S.at(r, COL_STATUS, i)) || '');
    if (!m) return null;
    const aba = S.book.sheets.findIndex((x) => x.name === m[1].replace(/''/g, "'"));
    if (aba < 0) return null;
    const p = S.parseRef(m[2] + m[3]);
    for (let k = p.r; k >= 0; k--) if (String(S.val(k, p.c, aba) ?? '').includes(`EXERCÍCIO ${n} `)) return { aba, r: k, c: p.c };
    return { aba, r: p.r, c: p.c };
  };
  S.irParaExercicio = (r) => {
    const d = destino(r);
    if (!d) return;
    S.switchSheet(d.aba);
    if (S.cur !== d.aba) return;
    S.select(d.r, d.c, false, { noScroll: true });
    // título do exercício no alto da tela, logo abaixo das linhas congeladas
    const m = S.meta(), sc = $('scroller');
    let y = 0;
    for (let k = m.frz.r; k < d.r; k++) if (!m.hidden.includes(k)) y += S.rowH(k, m);
    sc.scrollTop = y * S.zoom; sc.scrollLeft = 0;
    S.updateBar();
    S.focusKb();
  };

  S.initProgresso = () => {
    antes = ler();
    S.on('changed', conferir);
    $('scroller').addEventListener('click', (ev) => {
      if (S.edit || ev.shiftKey || ev.ctrlKey || ev.metaKey) return;
      const td = ev.target.closest('#grid tr.ir td');
      if (td && td.cellIndex <= COL_STATUS + 1) S.irParaExercicio(+td.parentNode.dataset.r);
    });
  };
})();
