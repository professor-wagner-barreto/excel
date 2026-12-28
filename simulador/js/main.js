/* Simulador · inicialização */
(function () {
  'use strict';
  const S = window.S;
  const $ = (id) => document.getElementById(id);
  async function boot() {
    const q = new URLSearchParams(location.search);
    const aula = q.get('aula') === '2' ? '2' : '1';
    $('lnk' + aula).classList.add('on');
    try {
      await S.load(aula);
    } catch (e) {
      console.error(e);
      $('loading').textContent = 'Não foi possível carregar a planilha. Atualize a página.';
      return;
    }
    $('docname').textContent = S.book.title;
    S.initInput();
    S.initZoom();
    S.initRibbon();
    S.initTabs();
    S.initPivotPane();
    S.initProgresso();
    const m = S.meta();
    S.sel = m.sel || { r: 0, c: 0, rng: { r1: 0, c1: 0, r2: 0, c2: 0 } };
    S.renderAll();
    S.renderRibbon();
    S.updateBar();
    S.showPivotPane(!!m.pivot);
    S.on('saved', () => { const s = $('savestate'); s.classList.remove('fail'); s.innerHTML = '●&nbsp;Salvo neste navegador'; });
    S.on('savefail', () => { const s = $('savestate'); s.classList.add('fail'); s.textContent = 'Não foi possível salvar (navegador sem espaço ou em modo privado)'; });
    $('loading').classList.add('gone');
    S.focusKb();
    // aviso único para telas pequenas
    if (innerWidth < 760 && !sessionStorage.getItem('sim-mobile')) {
      sessionStorage.setItem('sim-mobile', '1');
      S.alert('O simulador funciona melhor num computador, com mouse e teclado. No celular dá para olhar e fazer exercícios simples.', 'Dica');
    }
    window.addEventListener('beforeunload', () => S.save());
    document.addEventListener('visibilitychange', () => { if (document.hidden) S.save(); });
  }
  boot();
})();
