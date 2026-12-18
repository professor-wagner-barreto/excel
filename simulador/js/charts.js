/* Simulador · gráficos (Chart.js), minigráficos e tabela dinâmica. */
(function () {
  'use strict';
  const S = window.S;
  const esc = S.esc;
  const $ = (id) => document.getElementById(id);
  const PALETTE = ['#4472C4', '#ED7D31', '#A5A5A5', '#FFC000', '#5B9BD5', '#70AD47', '#264478', '#9E480E'];

  // ======================= GRÁFICOS =======================
  function chartData(ch) {
    const g = ch.src;
    const i = S.book.sheets.findIndex((m) => m.name === (ch.srcSheet || S.meta().name));
    const sheetIdx = i >= 0 ? i : S.cur;
    const val = (r, c) => S.val(r, c, sheetIdx);
    const disp = (r, c) => S.display(r, c, S.book.sheets[sheetIdx], sheetIdx);
    let header = true;
    for (let c = g.c1; c <= g.c2; c++) { const v = val(g.r1, c); if (typeof v === 'number') header = false; }
    let catCol = false;
    const firstDataRow = header ? g.r1 + 1 : g.r1;
    if (g.c2 > g.c1) {
      catCol = true;
      for (let r = firstDataRow; r <= g.r2; r++) { const v = val(r, g.c1); if (typeof v === 'number' && !/[dy]/.test((S.style(r, g.c1, S.book.sheets[sheetIdx]) || {}).nf || '')) catCol = false; }
    }
    const labels = [];
    for (let r = firstDataRow; r <= g.r2; r++) labels.push(catCol ? disp(r, g.c1) : String(r - firstDataRow + 1));
    const series = [];
    for (let c = catCol ? g.c1 + 1 : g.c1; c <= g.c2; c++) {
      const data = [];
      for (let r = firstDataRow; r <= g.r2; r++) { const v = val(r, c); data.push(typeof v === 'number' ? v : null); }
      series.push({ name: header ? disp(g.r1, c) || `Série${series.length + 1}` : `Série${series.length + 1}`, data });
    }
    return { labels, series };
  }
  function linreg(data) {
    const pts = data.map((y, x) => [x, y]).filter((p) => p[1] !== null);
    const n = pts.length; if (n < 2) return data.map(() => null);
    const mx = pts.reduce((a, p) => a + p[0], 0) / n, my = pts.reduce((a, p) => a + p[1], 0) / n;
    let num = 0, den = 0; pts.forEach(([x, y]) => { num += (x - mx) * (y - my); den += (x - mx) ** 2; });
    const b = num / den, a = my - b * mx;
    return data.map((_, x) => a + b * x);
  }
  function brNum(v) { return typeof v === 'number' ? v.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) : v; }
  function buildConfig(ch) {
    const { labels, series } = chartData(ch);
    const t = ch.type;
    const isPie = t === 'pie';
    const datasets = [];
    series.forEach((s, k) => {
      const color = PALETTE[k % PALETTE.length];
      let type = t === 'line' || t === 'lineMk' ? 'line' : 'bar';
      let yAxisID = 'y';
      if ((t === 'combo' || t === 'combo2') && k > 0) { type = 'line'; if (t === 'combo2') yAxisID = 'y2'; }
      const ds = { label: s.name, data: s.data, type: isPie ? 'pie' : type, yAxisID: isPie ? undefined : yAxisID, order: type === 'line' ? 0 : 1 };
      if (isPie) { ds.backgroundColor = s.data.map((_, j) => PALETTE[j % PALETTE.length]); ds.borderColor = '#fff'; }
      else if (type === 'line') { ds.borderColor = color; ds.backgroundColor = color; ds.pointRadius = t === 'lineMk' || t === 'combo' || t === 'combo2' ? 3 : 0; ds.borderWidth = 2.25; ds.tension = 0; }
      else { ds.backgroundColor = color; ds.borderColor = color; }
      datasets.push(ds);
      if (ch.trend && !isPie && yAxisID === 'y') {
        datasets.push({ label: `Linear (${s.name})`, data: linreg(s.data), type: 'line', yAxisID: 'y', borderColor: color, borderDash: [5, 4], borderWidth: 1.5, pointRadius: 0, order: -1, isTrend: true });
      }
    });
    const title = ch.title !== undefined && ch.title !== null ? ch.title : (series.length === 1 ? series[0].name : 'Título do Gráfico');
    const scales = isPie ? {} : {
      x: { stacked: t === 'colStack', grid: { display: false }, ticks: { color: '#595959' } },
      y: { stacked: t === 'colStack', beginAtZero: true, ticks: { color: '#595959', callback: brNum }, grid: { color: '#D9D9D9' } },
    };
    if (t === 'bar') { scales.x.grid = { color: '#D9D9D9' }; scales.y.grid = { display: false }; scales.x.ticks.callback = brNum; scales.y.ticks.callback = undefined; }
    if (t === 'combo2') scales.y2 = { position: 'right', beginAtZero: true, grid: { display: false }, ticks: { color: '#595959', callback: brNum } };
    if (ch.axes === false && !isPie) { for (const k of Object.keys(scales)) scales[k].display = false; }
    return {
      type: isPie ? 'pie' : (t === 'line' || t === 'lineMk' ? 'line' : 'bar'),
      data: { labels, datasets },
      options: {
        animation: false, responsive: true, maintainAspectRatio: false, indexAxis: t === 'bar' ? 'y' : 'x',
        plugins: {
          title: { display: ch.showTitle !== false, text: title, color: '#595959', font: { size: 15, weight: 'normal', family: 'Calibri, Segoe UI, Arial' } },
          legend: { display: ch.legend !== false && (series.length > 1 || isPie || ch.trend), position: 'bottom', labels: { boxWidth: 10, color: '#595959', filter: (it, d) => true } },
          tooltip: { callbacks: { label: (ctx) => `${ctx.dataset.label}: ${brNum(ctx.parsed.y !== undefined && t !== 'bar' ? ctx.parsed.y : ctx.parsed.x !== undefined && t === 'bar' ? ctx.parsed.x : ctx.parsed)}` } },
        },
        scales,
      },
      plugins: [ch.labels ? labelPlugin : { id: 'none' }],
    };
  }
  const labelPlugin = {
    id: 'dlabels',
    afterDatasetsDraw(chart) {
      const ctx = chart.ctx; ctx.save(); ctx.font = '11px Calibri, Segoe UI, Arial'; ctx.fillStyle = '#404040'; ctx.textAlign = 'center';
      chart.data.datasets.forEach((ds, i) => {
        if (ds.isTrend) return;
        const meta = chart.getDatasetMeta(i);
        meta.data.forEach((el, j) => { const v = ds.data[j]; if (v === null || v === undefined) return; const p = el.tooltipPosition(); ctx.fillText(brNum(v), p.x, p.y - 6); });
      });
      ctx.restore();
    },
  };

  const instances = {};
  S.renderCharts = () => {
    const layer = $('charts');
    for (const id of Object.keys(instances)) { instances[id].destroy(); delete instances[id]; }
    layer.innerHTML = '';
    const m = S.meta();
    for (const ch of m.charts) {
      const d = document.createElement('div');
      d.className = 'chart' + (S.selectedChart === ch.id ? ' sel' : '');
      d.dataset.id = ch.id;
      Object.assign(d.style, { left: ch.x + 'px', top: ch.y + 'px', width: ch.w + 'px', height: ch.h + 'px' });
      d.innerHTML = `<canvas></canvas><span class="crs" title="Redimensionar"></span>${S.selectedChart === ch.id ? '<button class="cplus" title="Elementos do Gráfico">+</button>' : ''}`;
      layer.appendChild(d);
      try { instances[ch.id] = new window.Chart(d.querySelector('canvas'), buildConfig(ch)); } catch (e) { console.error(e); }
    }
  };
  S.selectChart = (id) => { S.selectedChart = id; S.renderCharts(); S.renderRibbon(); if (id) { S.activeTab = 'grafico'; S.renderRibbon(); } };
  S.deleteChart = (id) => { S.mutate(() => { const m = S.meta(); m.charts = m.charts.filter((c) => c.id !== id); }, { batch: false }); S.selectedChart = null; S.renderRibbon(); };
  function curChart() { return S.meta().charts.find((c) => c.id === S.selectedChart); }
  S.chartElementsMenu = (anchor) => {
    const ch = curChart(); if (!ch) return;
    const tog = (k, def) => ({ label: labelOf(k), checked: ch[k] === undefined ? def : ch[k], onClick: () => { S.mutate(() => { ch[k] = !(ch[k] === undefined ? def : ch[k]); }, { batch: false }); S.selectChart(ch.id); } });
    const labelOf = (k) => ({ axes: 'Eixos', showTitle: 'Título do Gráfico', labels: 'Rótulos de Dados', legend: 'Legenda', trend: 'Linha de Tendência' }[k]);
    const items = [tog('axes', true), tog('showTitle', true), tog('labels', false), tog('legend', true), tog('trend', false), '-', { label: 'Editar Título do Gráfico...', onClick: () => editTitle(ch) }];
    const m = S.menu(anchor, items);
    m.insertAdjacentHTML('afterbegin', '<div class="mhead">Elementos do Gráfico</div>');
  };
  function editTitle(ch) {
    S.dialog({ title: 'Título do Gráfico', width: 360, body: `<label>Título:<input id="ct" value="${esc(ch.title || '')}" placeholder="(automático)"></label>`, buttons: [{ label: 'OK', primary: true, onClick: (d) => { const v = d.querySelector('#ct').value; setTimeout(() => { S.mutate(() => { ch.title = v || null; ch.showTitle = true; }, { batch: false }); S.selectChart(ch.id); }, 0); } }, { label: 'Cancelar' }] });
  }
  S.chartTypeMenu = () => {
    const ch = curChart(); if (!ch) return [];
    const set = (t) => () => { S.mutate(() => { ch.type = t; }, { batch: false }); S.selectChart(ch.id); };
    return [{ label: 'Coluna Agrupada', onClick: set('col') }, { label: 'Coluna Empilhada', onClick: set('colStack') }, { label: 'Linha', onClick: set('line') }, { label: 'Linha com Marcadores', onClick: set('lineMk') }, { label: 'Pizza', onClick: set('pie') }, { label: 'Barra Agrupada', onClick: set('bar') }, { label: 'Coluna Agrupada - Linha', onClick: set('combo') }, { label: 'Coluna Agrupada - Linha no Eixo Secundário', onClick: set('combo2') }];
  };
  S.registerCmd('chart', (type) => {
    const g0 = S.sel.rng;
    const g = g0.r1 === g0.r2 && g0.c1 === g0.c2 ? S.dataRegion(S.sel.r, S.sel.c) : g0;
    let nums = 0;
    for (let r = g.r1; r <= g.r2; r++) for (let c = g.c1; c <= g.c2; c++) if (typeof S.val(r, c) === 'number') nums++;
    if (!nums) { S.alert('Selecione os dados do gráfico (com títulos e números) antes de inserir o gráfico. Exemplo: C5:D11.', 'Inserir Gráfico'); return; }
    if ((type === 'combo' || type === 'combo2') && g.c2 - g.c1 < 2) { S.alert('O gráfico de combinação precisa de pelo menos duas séries de números (exemplo: C14:E20).', 'Inserir Gráfico'); return; }
    const rc = S.rngRect({ r1: g.r1, c1: g.c2 + 1, r2: g.r1, c2: g.c2 + 1 }) || { x: 300, y: 60 };
    const id = 'g' + Date.now().toString(36);
    S.mutate(() => {
      S.meta().charts.push({ id, type, src: Object.assign({}, g), x: rc.x + 24, y: Math.max(rc.y, 30), w: 480, h: 288 });
    }, { batch: false });
    S.selectChart(id);
  });
  // mover / redimensionar
  let cdrag = null;
  document.addEventListener('mousedown', (ev) => {
    const el = ev.target.closest('.chart');
    if (!el) return;
    ev.preventDefault(); ev.stopPropagation();
    if (S.edit && !S.commitEdit()) return;
    const id = el.dataset.id;
    if (ev.target.classList.contains('cplus')) { S.chartElementsMenu(ev.target); return; }
    if (S.selectedChart !== id) S.selectChart(id);
    const ch = curChart();
    cdrag = { ch, x: ev.clientX, y: ev.clientY, ox: ch.x, oy: ch.y, ow: ch.w, oh: ch.h, resize: ev.target.classList.contains('crs'), moved: false };
    S.focusKb();
  }, true);
  window.addEventListener('mousemove', (ev) => {
    if (!cdrag) return;
    const dx = (ev.clientX - cdrag.x) / S.zoom, dy = (ev.clientY - cdrag.y) / S.zoom;
    if (Math.abs(dx) + Math.abs(dy) > 2) cdrag.moved = true;
    const el = document.querySelector(`.chart[data-id="${cdrag.ch.id}"]`);
    if (!el) return;
    if (cdrag.resize) { el.style.width = Math.max(200, cdrag.ow + dx) + 'px'; el.style.height = Math.max(140, cdrag.oh + dy) + 'px'; }
    else { el.style.left = Math.max(0, cdrag.ox + dx) + 'px'; el.style.top = Math.max(0, cdrag.oy + dy) + 'px'; }
  });
  window.addEventListener('mouseup', () => {
    if (!cdrag) return;
    const d = cdrag; cdrag = null;
    if (!d.moved) return;
    const el = document.querySelector(`.chart[data-id="${d.ch.id}"]`);
    S.mutate(() => { d.ch.x = parseFloat(el.style.left); d.ch.y = parseFloat(el.style.top); d.ch.w = parseFloat(el.style.width); d.ch.h = parseFloat(el.style.height); }, { batch: false });
  });

  // ======================= MINIGRÁFICOS =======================
  S.sparkSVG = (sp, idx, w, h) => {
    const g = sp.src;
    const vertLoc = sp.loc.c1 === sp.loc.c2; // locais numa coluna: cada linha da fonte vira um minigráfico
    const vals = [];
    const i = S.book.sheets.findIndex((m) => m.name === sp.srcSheet);
    const si = i >= 0 ? i : S.cur;
    if (vertLoc) { const r = g.r1 + idx; for (let c = g.c1; c <= g.c2; c++) vals.push(S.val(r, c, si)); }
    else { const c = g.c1 + idx; for (let r = g.r1; r <= g.r2; r++) vals.push(S.val(r, c, si)); }
    const nums = vals.map((v) => (typeof v === 'number' ? v : null));
    const ok = nums.filter((v) => v !== null);
    if (!ok.length) return '';
    const mn = Math.min(...ok), mx = Math.max(...ok);
    const pad = 3, W = w - 2 * pad, H = h - 2 * pad - 2;
    const y = (v) => pad + 1 + (mx === mn ? H / 2 : H - ((v - mn) / (mx - mn)) * H);
    let body = '';
    if (sp.type === 'col') {
      const bw = W / nums.length;
      const lo = Math.min(0, mn);
      nums.forEach((v, k) => { if (v === null) return; const hh = mx === lo ? H : ((v - lo) / (mx - lo)) * H; body += `<rect x="${(pad + k * bw + bw * 0.15).toFixed(1)}" y="${(pad + 1 + H - hh).toFixed(1)}" width="${(bw * 0.7).toFixed(1)}" height="${Math.max(1, hh).toFixed(1)}" fill="${v < 0 ? '#C00000' : '#4472C4'}"/>`; });
    } else {
      const step = nums.length > 1 ? W / (nums.length - 1) : 0;
      const pts = nums.map((v, k) => (v === null ? null : `${(pad + k * step).toFixed(1)},${y(v).toFixed(1)}`)).filter(Boolean).join(' ');
      body = `<polyline points="${pts}" fill="none" stroke="#4472C4" stroke-width="1.6" stroke-linejoin="round"/>`;
    }
    return `<svg class="spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
  };
  S.registerCmd('sparkline', (type) => {
    const g = S.sel.rng;
    S.dialog({
      title: 'Criar Minigráficos', width: 440,
      body: `<p>Escolha os dados que você deseja</p><label>Intervalo de Dados:<input id="sp-d" placeholder="E25:G32"></label>
        <p>Escolha onde você deseja que os minigráficos sejam colocados</p><label>Intervalo de Locais:<input id="sp-l" value="${esc(S.rngText(g, true))}"></label>`,
      buttons: [{ label: 'OK', primary: true, onClick: (d) => {
        const src = S.parseRange(d.querySelector('#sp-d').value), loc = S.parseRange(d.querySelector('#sp-l').value);
        if (!src || !loc) { S.alert('Intervalo inválido.', 'Criar Minigráficos'); return false; }
        const nLoc = Math.max(loc.r2 - loc.r1, loc.c2 - loc.c1) + 1;
        const vert = loc.c1 === loc.c2;
        const nSrc = vert ? src.r2 - src.r1 + 1 : src.c2 - src.c1 + 1;
        if (loc.r1 !== loc.r2 && loc.c1 !== loc.c2) { S.alert('O Intervalo de Locais deve ser uma única linha ou coluna.', 'Criar Minigráficos'); return false; }
        if (nLoc !== nSrc) { S.alert('O intervalo de dados não é válido: o número de linhas de dados deve ser igual ao número de células de local.', 'Criar Minigráficos'); return false; }
        setTimeout(() => S.mutate(() => { const m = S.meta(); m.sparks = m.sparks.filter((x) => !(x.loc.r1 === loc.r1 && x.loc.c1 === loc.c1)); m.sparks.push({ type, src, loc }); }, { batch: false }), 0);
      } }, { label: 'Cancelar' }],
    });
  });

  // ======================= TABELA DINÂMICA =======================
  const FN = { sum: ['Soma', (a) => a.reduce((x, y) => x + y, 0)], count: ['Contagem', (a, n) => n], avg: ['Média', (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0)], max: ['Máx', (a) => (a.length ? Math.max(...a) : 0)], min: ['Mín', (a) => (a.length ? Math.min(...a) : 0)] };
  function pvSource(pv) {
    const i = S.book.sheets.findIndex((m) => m.name === pv.srcSheet);
    const g = pv.src;
    const fields = [];
    for (let c = g.c1; c <= g.c2; c++) fields.push(S.display(g.r1, c, S.book.sheets[i], i) || 'Coluna' + (c - g.c1 + 1));
    const rows = [];
    for (let r = g.r1 + 1; r <= g.r2; r++) {
      const o = {};
      let any = false;
      fields.forEach((f, k) => { const c = g.c1 + k; o[f] = { v: S.val(r, c, i), d: S.display(r, c, S.book.sheets[i], i) }; if (!S.isBlankVal(o[f].v)) any = true; });
      if (any) rows.push(o);
    }
    const nf = {};
    fields.forEach((f, k) => { nf[f] = (S.style(g.r1 + 1, g.c1 + k, S.book.sheets[i]) || {}).nf; });
    return { fields, rows, nf, sheetIdx: i };
  }
  S.inPivot = (r, c, m = S.meta()) => m.pivot && m.pivot.out && S.inRng(m.pivot.out, r, c);
  S.cellLocked = (r, c) => {
    if (S.inPivot(r, c)) { S.toast('Não é possível alterar esta parte de uma Tabela Dinâmica. Use a Lista de Campos à direita.'); return true; }
    return false;
  };
  function pvRender(m) {
    const pv = m.pivot;
    const src = pvSource(pv);
    const a = pv.anchor;
    // limpa a saída anterior
    if (pv.out) { S.clearRange(pv.out); for (let r = pv.out.r1; r <= pv.out.r2; r++) for (let c = pv.out.c1; c <= pv.out.c2; c++) delete m.st[r + ',' + c]; }
    const out = [];
    const put = (r, c, v, st) => { (out[r] = out[r] || [])[c] = { v, st }; };
    // filtros
    let rows = src.rows;
    let fr = 0;
    for (const f of pv.filters) {
      put(fr, 0, f.f, { b: 1 }); put(fr, 1, f.sel === null || f.sel === undefined ? '(Tudo)' : f.sel, { bg: 'DDEBF7' });
      if (f.sel !== null && f.sel !== undefined) rows = rows.filter((x) => x[f.f].d === f.sel);
      fr++;
    }
    const top = pv.filters.length ? fr + 1 : 0;
    const vals = pv.vals;
    if (!pv.rows.length && !pv.cols.length && !vals.length) {
      put(top, 0, 'Tabela Dinâmica', { b: 1, bg: 'DDEBF7' });
      put(top + 1, 0, 'Escolha os campos na Lista de Campos à direita', { i: 1, fc: '595959' });
      return finish();
    }
    const keyOf = (row, fs) => fs.map((f) => row[f].d || '(vazio)').join(' › ');
    const agg = (list, vf) => {
      const nums = list.map((x) => x[vf.f].v).filter((v) => typeof v === 'number');
      const cnt = list.filter((x) => !S.isBlankVal(x[vf.f].v)).length;
      return FN[vf.fn][1](nums, cnt);
    };
    const sortItems = (items, valueOf) => {
      const s = pv.sort || { by: 'label', desc: false };
      return items.sort((x, y) => {
        let d;
        if (s.by === 'value' && valueOf) d = valueOf(x) - valueOf(y);
        else d = String(x).localeCompare(String(y), 'pt-BR', { numeric: true });
        return s.desc ? -d : d;
      });
    };
    const vname = (vf) => `${FN[vf.fn][0]} de ${vf.f}`;
    const vfmt = (vf) => (vf.fn === 'count' ? null : src.nf[vf.f]);
    const rowKeys = [...new Set(rows.map((x) => keyOf(x, pv.rows)))];
    const colKeys = pv.cols.length ? [...new Set(rows.map((x) => keyOf(x, pv.cols)))].sort((x, y) => x.localeCompare(y, 'pt-BR', { numeric: true })) : null;
    const vf0 = vals[0];
    const totalOfRow = (k) => (vf0 ? agg(rows.filter((x) => keyOf(x, pv.rows) === k), vf0) : 0);
    const rk = pv.rows.length ? sortItems(rowKeys, totalOfRow) : [];
    const H = { b: 1, bg: 'DDEBF7' };
    let r = top;
    if (colKeys && vals.length) {
      put(r, 0, vals.length === 1 ? vname(vf0) : 'Valores', H); put(r, 1, 'Rótulos de Coluna ▾', H);
      for (let k = 2; k <= colKeys.length; k++) put(r, k, '', H);
      r++;
      put(r, 0, pv.rows.length ? 'Rótulos de Linha ▾' : '', H);
      colKeys.forEach((ck, j) => put(r, 1 + j, ck, H));
      put(r, 1 + colKeys.length, 'Total Geral', H);
      r++;
      const lines = pv.rows.length ? rk : [null];
      for (const k of lines) {
        const sub = k === null ? rows : rows.filter((x) => keyOf(x, pv.rows) === k);
        put(r, 0, k === null ? vname(vf0) : k);
        colKeys.forEach((ck, j) => { const cell = sub.filter((x) => keyOf(x, pv.cols) === ck); put(r, 1 + j, cell.length ? agg(cell, vf0) : '', { nf: vfmt(vf0) }); });
        put(r, 1 + colKeys.length, agg(sub, vf0), { nf: vfmt(vf0) });
        r++;
      }
      put(r, 0, 'Total Geral', { b: 1, bg: 'DDEBF7', tl: 1 });
      colKeys.forEach((ck, j) => put(r, 1 + j, agg(rows.filter((x) => keyOf(x, pv.cols) === ck), vf0), { b: 1, bg: 'DDEBF7', nf: vfmt(vf0) }));
      put(r, 1 + colKeys.length, agg(rows, vf0), { b: 1, bg: 'DDEBF7', nf: vfmt(vf0) });
    } else {
      put(r, 0, pv.rows.length ? 'Rótulos de Linha ▾' : (colKeys ? '' : ''), H);
      if (!vals.length) { r++; rk.forEach((k) => { put(r++, 0, k); }); put(r, 0, 'Total Geral', { b: 1, bg: 'DDEBF7' }); return finish(); }
      vals.forEach((vf, j) => put(r, 1 + j, vname(vf), H));
      r++;
      if (pv.rows.length) {
        for (const k of rk) {
          const sub = rows.filter((x) => keyOf(x, pv.rows) === k);
          put(r, 0, k);
          vals.forEach((vf, j) => put(r, 1 + j, agg(sub, vf), { nf: vfmt(vf) }));
          r++;
        }
      }
      put(r, 0, 'Total Geral', { b: 1, bg: 'DDEBF7' });
      vals.forEach((vf, j) => put(r, 1 + j, agg(rows, vf), { b: 1, bg: 'DDEBF7', nf: vfmt(vf) }));
    }
    return finish();
    function finish() {
      let maxC = 0;
      out.forEach((row) => { if (row) maxC = Math.max(maxC, row.length - 1); });
      const arr = [];
      for (let i = 0; i < out.length; i++) {
        const row = [];
        for (let j = 0; j <= maxC; j++) { const x = out[i] && out[i][j]; let v = x ? x.v : null; if (typeof v === 'string' && /^[=+\-'\d]/.test(v)) v = "'" + v; row.push(v === '' ? null : v); }
        arr.push(row);
      }
      S.setRange(a.r, a.c, arr);
      out.forEach((row, i) => row && row.forEach((x, j) => { if (x && x.st) { const st = Object.assign({}, x.st); delete st.tl; if (st.nf === null || st.nf === undefined) delete st.nf; m.st[(a.r + i) + ',' + (a.c + j)] = st; } }));
      pv.out = { r1: a.r, c1: a.c, r2: a.r + Math.max(0, out.length - 1), c2: a.c + maxC };
      if (!m.colW[a.c] || m.colW[a.c] < 140) m.colW[a.c] = 150;
      for (let j = 1; j <= maxC; j++) if (!m.colW[a.c + j] || m.colW[a.c + j] < 110) m.colW[a.c + j] = 120;
    }
  }
  S.pivotRender = pvRender;
  S.registerCmd('pivot', () => {
    const g0 = S.sel.rng;
    const g = g0.r1 === g0.r2 && g0.c1 === g0.c2 ? S.dataRegion(S.sel.r, S.sel.c) : g0;
    const srcName = S.meta().name;
    S.selectRange(g);
    S.dialog({
      title: 'Criar Tabela Dinâmica', width: 460,
      body: `<p>Escolha os dados que você deseja analisar</p><label>Tabela/Intervalo:<input id="pv-s" value="${esc(S.rngText(g, true))}"></label>
        <p>Escolha onde deseja que o relatório da tabela dinâmica seja colocado</p>
        <label><input type="radio" name="pvd" value="new" checked> Nova Planilha</label>
        <label><input type="radio" name="pvd" value="here"> Planilha Existente</label>
        <label>Local:<input id="pv-l" placeholder="Ex.: Planilha1!A3" disabled></label>`,
      onOpen: (d) => d.querySelectorAll('input[name=pvd]').forEach((x) => x.addEventListener('change', () => { d.querySelector('#pv-l').disabled = x.value === 'new' && x.checked; })),
      buttons: [{ label: 'OK', primary: true, onClick: (d) => {
        const src = S.parseRange(d.querySelector('#pv-s').value);
        if (!src || src.r2 - src.r1 < 1) { S.alert('Referência da fonte de dados inválida. Selecione a tabela com o cabeçalho, por exemplo C5:G17.', 'Criar Tabela Dinâmica'); return false; }
        const here = d.querySelector('input[name=pvd]:checked').value === 'here';
        if (here) { S.alert('No simulador a tabela dinâmica é criada numa Nova Planilha, como pede o exercício.', 'Criar Tabela Dinâmica'); }
        setTimeout(() => {
          const pos = S.addSheet(S.cur);
          S.mutate(() => {
            const m = S.book.sheets[pos];
            m.pivot = { srcSheet: src.sheet || srcName, src: { r1: src.r1, c1: src.c1, r2: src.r2, c2: src.c2 }, anchor: { r: 2, c: 0 }, rows: [], cols: [], vals: [], filters: [], sort: { by: 'label', desc: false } };
            pvRender(m);
            S.sel = { r: 2, c: 0, rng: { r1: 2, c1: 0, r2: 2, c2: 0 } };
          });
          S.showPivotPane(true);
          S.activeTab = 'pivot'; S.renderRibbon(); S.updateBar();
        }, 0);
      } }, { label: 'Cancelar' }],
    });
  });
  S.registerCmd('pivotRefresh', () => { const m = S.meta(); if (!m.pivot) return; S.mutate(() => pvRender(m)); S.toast('Tabela dinâmica atualizada.'); });
  S.registerCmd('pivotPane', () => S.showPivotPane(true));
  S.registerCmd('pivotSortValues', (dir) => { const m = S.meta(); if (!m.pivot) return; S.mutate(() => { m.pivot.sort = { by: 'value', desc: dir === 'desc' }; pvRender(m); }); });

  // painel "Campos da Tabela Dinâmica"
  S.showPivotPane = (show) => {
    const pane = $('pane');
    const m = S.meta();
    if (!show || !m.pivot) { pane.hidden = true; return; }
    pane.hidden = false;
    const pv = m.pivot;
    const src = pvSource(pv);
    const used = new Set([...pv.rows, ...pv.cols, ...pv.vals.map((v) => v.f), ...pv.filters.map((f) => f.f)]);
    const area = (key, label, list) => `<div class="parea" data-area="${key}"><div class="palab">${label}</div>${list.map((x, i) => `<div class="chip" draggable="true" data-area="${key}" data-i="${i}">${esc(key === 'vals' ? `${FN[x.fn][0]} de ${x.f}` : key === 'filters' ? x.f : x)} <span>▾</span></div>`).join('')}</div>`;
    pane.innerHTML = `<div class="ptitle"><span>Campos da Tabela Dinâmica</span><button class="dlg-x" id="pclose">✕</button></div>
      <div class="psub">Escolha os campos para adicionar ao relatório:</div>
      <div class="pfields">${src.fields.map((f) => `<label draggable="true" data-field="${esc(f)}"><input type="checkbox" ${used.has(f) ? 'checked' : ''} data-f="${esc(f)}"> ${esc(f)}</label>`).join('')}</div>
      <div class="psub">Arraste os campos entre as áreas abaixo:</div>
      <div class="pgrid">${area('filters', '▼ Filtros', pv.filters)}${area('cols', '▥ Colunas', pv.cols)}${area('rows', '▤ Linhas', pv.rows)}${area('vals', 'Σ Valores', pv.vals)}</div>
      ${pv.filters.map((f, i) => `<label class="pfsel">${esc(f.f)}: <select data-filter="${i}"><option value="">(Tudo)</option>${[...new Set(src.rows.map((x) => x[f.f].d))].sort().map((v) => `<option ${f.sel === v ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>`).join('')}`;
    pane.querySelector('#pclose').onclick = () => { pane.hidden = true; };
  };
  function pvChange(fn) {
    const m = S.meta();
    if (!m.pivot) return;
    S.mutate(() => { fn(m.pivot); pvRender(m); });
    S.showPivotPane(true);
  }
  function removeField(pv, f) {
    pv.rows = pv.rows.filter((x) => x !== f); pv.cols = pv.cols.filter((x) => x !== f);
    pv.vals = pv.vals.filter((x) => x.f !== f); pv.filters = pv.filters.filter((x) => x.f !== f);
  }
  function moveTo(pv, f, area, fn) {
    if (area === 'vals') { pv.vals = pv.vals.filter((x) => x.f !== f); pv.vals.push({ f, fn: fn || 'sum' }); pv.rows = pv.rows.filter((x) => x !== f); pv.cols = pv.cols.filter((x) => x !== f); return; }
    removeField(pv, f);
    if (area === 'filters') pv.filters.push({ f, sel: null }); else pv[area].push(f);
  }
  S.initPivotPane = () => {
    const pane = $('pane');
    pane.addEventListener('change', (ev) => {
      const cb = ev.target.closest('[data-f]');
      if (cb) {
        const f = cb.dataset.f;
        const src = pvSource(S.meta().pivot);
        const numeric = src.rows.some((x) => typeof x[f].v === 'number') && !/[dy]/.test(src.nf[f] || '');
        pvChange((pv) => { if (cb.checked) moveTo(pv, f, numeric ? 'vals' : 'rows'); else removeField(pv, f); });
        return;
      }
      const fs = ev.target.closest('[data-filter]');
      if (fs) pvChange((pv) => { pv.filters[+fs.dataset.filter].sel = fs.value || null; });
    });
    pane.addEventListener('click', (ev) => {
      const chip = ev.target.closest('.chip');
      if (!chip) return;
      const pv = S.meta().pivot;
      const area = chip.dataset.area, i = +chip.dataset.i;
      const f = area === 'vals' ? pv.vals[i].f : area === 'filters' ? pv.filters[i].f : pv[area][i];
      const items = [
        { label: 'Mover para Filtro de Relatório', onClick: () => pvChange((p) => moveTo(p, f, 'filters')) },
        { label: 'Mover para Rótulos de Linha', onClick: () => pvChange((p) => moveTo(p, f, 'rows')) },
        { label: 'Mover para Rótulos de Coluna', onClick: () => pvChange((p) => moveTo(p, f, 'cols')) },
        { label: 'Mover para Valores', onClick: () => pvChange((p) => moveTo(p, f, 'vals')) }, '-',
        { label: 'Remover Campo', onClick: () => pvChange((p) => removeField(p, f)) },
      ];
      if (area === 'vals') items.push('-', { header: 'Resumir valores por' }, ...Object.entries(FN).map(([k, v]) => ({ label: v[0], checked: pv.vals[i].fn === k, onClick: () => pvChange((p) => { p.vals[i].fn = k; }) })));
      if (area === 'rows') items.push('-', { label: 'Classificar de A a Z', onClick: () => pvChange((p) => { p.sort = { by: 'label', desc: false }; }) }, { label: 'Classificar de Z a A', onClick: () => pvChange((p) => { p.sort = { by: 'label', desc: true }; }) }, { label: 'Classificar pelo Valor: do Maior para o Menor', onClick: () => pvChange((p) => { p.sort = { by: 'value', desc: true }; }) }, { label: 'Classificar pelo Valor: do Menor para o Maior', onClick: () => pvChange((p) => { p.sort = { by: 'value', desc: false }; }) });
      S.menu(chip, items);
    });
    // arrastar e soltar
    let dragF = null;
    pane.addEventListener('dragstart', (ev) => {
      const lab = ev.target.closest('[data-field]');
      const chip = ev.target.closest('.chip');
      const pv = S.meta().pivot;
      if (lab) dragF = lab.dataset.field;
      else if (chip) { const a = chip.dataset.area, i = +chip.dataset.i; dragF = a === 'vals' ? pv.vals[i].f : a === 'filters' ? pv.filters[i].f : pv[a][i]; }
      ev.dataTransfer.setData('text/plain', dragF || '');
    });
    pane.addEventListener('dragover', (ev) => { const a = ev.target.closest('.parea'); if (a) { ev.preventDefault(); a.classList.add('over'); } });
    pane.addEventListener('dragleave', (ev) => { const a = ev.target.closest('.parea'); if (a) a.classList.remove('over'); });
    pane.addEventListener('drop', (ev) => {
      const a = ev.target.closest('.parea'); if (!a || !dragF) return;
      ev.preventDefault();
      const f = dragF; dragF = null;
      pvChange((pv) => moveTo(pv, f, a.dataset.area));
    });
    S.on('sheet', () => { const m = S.meta(); S.showPivotPane(!!m.pivot); });
  };
})();
