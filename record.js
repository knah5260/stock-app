// ---------- 記一筆（iPhone App）----------
// 交易頁：選股（搜尋、最近記過、交易紀錄）→ 輸入股數 → 成交價（點了才進）→ 確認 → 完成
// 看盤個股頁：「記一筆買進／賣出」從下方滑上來，股票已帶好，看著即時股價直接記
// 儲存、手續費試算、提醒都沿用原本「新增紀錄」表單的同一套，結果一模一樣；股利、分割等仍用完整表單
(function () {
  if (!(window.ZQ_NATIVE_TABBAR && typeof NATIVE !== 'undefined' && NATIVE)) return;

  const css = document.createElement('style');
  css.textContent = `
#qr-pick{display:none}
#v-trade.qr > :not(#qr-pick){display:none!important}
#v-trade.qr > #qr-pick{display:flex!important;flex-direction:column;gap:14px}
#qr-hits:empty,#qr-recent:empty{display:none}
.qr-chips{display:flex;flex-wrap:wrap;gap:8px}
.qr-chips button{height:34px;padding:0 14px;border-radius:17px;border:1px solid var(--line);background:var(--card);color:var(--tx);font-size:14px}
.qr-it{display:flex;align-items:center;gap:12px;width:100%;text-align:left;color:inherit;padding:10px 12px}
.qr-it .nm{flex:1;display:flex;flex-direction:column;gap:2px;min-width:0}
.qr-it .nm b{font-weight:600;display:flex;align-items:center;gap:6px}
.qr-bd{font-size:11px;font-weight:700;padding:1px 7px;border-radius:999px}
.qr-bd.buy{background:color-mix(in srgb,var(--up) 18%,transparent);color:var(--up)}
.qr-bd.sell{background:color-mix(in srgb,var(--dn) 18%,transparent);color:var(--dn)}
.rq{display:flex;flex-direction:column;gap:12px}
.rq-big{display:flex;align-items:center;justify-content:center;gap:8px;padding:14px 0 2px}
.rq-num{font-size:52px;line-height:1.1;font-weight:600;letter-spacing:-.02em;font-variant-numeric:tabular-nums;color:var(--tx)}
.rq-num.ph{opacity:.35}
.rq-caret{width:2px;height:44px;background:var(--acc);animation:rqb 1s steps(1) infinite}
@keyframes rqb{50%{opacity:0}}
.rq-unit{font-size:17px;color:var(--mut);align-self:flex-end;padding-bottom:8px}
.rq-mid{display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center}
.rq-chip{height:36px;padding:0 14px;border-radius:18px;border:1px solid var(--line);background:var(--card);color:var(--tx);font-size:14px;display:flex;align-items:center;gap:6px}
.rq-chip b{color:var(--acc)}
.rq-chip.on{border-color:var(--acc)}
.rq-qpx{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}
.rq-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 16px;border-radius:16px;background:var(--card);min-height:52px;box-sizing:border-box}
.rq-row .col{gap:2px}
.rq-row input[type=date]{background:transparent;border:0;color:var(--tx);font-size:15px;font-family:inherit}
.rq-kp{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:2px;margin-top:auto}
.rq-kp button{height:52px;border:0;background:transparent;color:var(--tx);font-size:26px;border-radius:14px;font-variant-numeric:tabular-nums;display:flex;align-items:center;justify-content:center}
.rq-kp button:active{background:var(--card)}
#pg-rec{gap:12px}
#pg-rec .rq{flex:1;min-height:100%}
.qt-rec{gap:10px}.qt-rec button{flex:1}
.rq-sheet .rq-kp button{height:46px;font-size:23px}
.rq-sheet .rq-num{font-size:44px}
`;
  document.head.appendChild(css);

  // ---------- 狀態 ----------
  const R = {side: 'buy', cr: 'cash', name: '', code: '', short: '', qty: '', price: '', pxAuto: true, px: 0, y: 0, hi: 0, lo: 0,
    dt: false, date: '', step: 'qty', mode: 'page', held: 0, live: 0};
  const SVG_BACK = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>';
  const SVG_DEL = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M21 5H9l-6 7 6 7h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1z"/><path d="M17 9l-6 6M11 9l6 6"/></svg>';
  const n2 = v => { const x = +v; return x ? (Math.round(x * 100) / 100).toString() : '—'; };
  const group = s => { if (!s) return ''; const [a, b] = String(s).split('.'); return (+a).toLocaleString('en-US') + (b !== undefined ? '.' + b : ''); };
  const codeOf = nm => (String(nm).match(/（(.+)）$/) || [])[1] || '';

  // ---------- 交易頁：選股 ----------
  const view = $('#v-trade');
  const pick = document.createElement('div');
  pick.id = 'qr-pick';
  pick.innerHTML =
    '<div class="row"><h1>記一筆</h1><span class="row" style="gap:14px"><button class="link" data-q="batch">批次</button><button class="link" data-q="full">完整表單</button></span></div>' +
    '<div class="seg" id="qr-side" style="grid-template-columns:repeat(2,minmax(0,1fr))"><button data-k="buy" class="on">買進</button><button data-k="sell">賣出</button></div>' +
    '<label class="search" style="display:flex;align-items:center;gap:8px;height:46px;padding:0 14px"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>' +
    '<input id="qr-q" type="search" placeholder="輸入代號或名稱" autocomplete="off" enterkeyhint="search" style="flex:1;background:transparent;border:0;outline:0;color:var(--tx);font-size:16px;height:100%"></label>' +
    '<div id="qr-hits" class="col" style="gap:8px"></div>' +
    '<div id="qr-recent"></div>' +
    '<div class="row"><span class="lbl" style="font-weight:700">交易紀錄</span><button class="link" data-q="records" style="height:32px">全部 ›</button></div>' +
    '<div id="qr-list" class="col" style="gap:8px"><div class="skel"></div></div>' +
    '<span class="note" style="text-align:center">點一筆可以修改或刪除・股利、分割、增資等請用「完整表單」</span>';
  view.insertBefore(pick, view.firstChild);

  let full = false, lastV = '';
  const _show = show;
  show = function (v) {
    if (v === 'trade') {
      if (lastV !== 'trade' && !editing) full = false;
      const q = !editing && !full;
      view.classList.toggle('qr', q);
      if (q) loadPick();
    }
    lastV = v;
    return _show.apply(this, arguments);
  };
  pick.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.q === 'batch') openBatch();
    else if (b.dataset.q === 'full') { full = true; resetForm(); view.classList.remove('qr'); }
    else if (b.dataset.q === 'records') show('records');
    else if (b.dataset.k) { R.side = b.dataset.k; $$('#qr-side button').forEach(x => x.classList.toggle('on', x === b)); hits(); }
    else if (b.dataset.nm) startRec(b.dataset.nm, 'page');
    else if (b.dataset.ri !== undefined) { const x = recs[+b.dataset.ri]; if (x) editRecord(x); }
  });
  let qT = 0;
  $('#qr-q').addEventListener('input', () => { clearTimeout(qT); qT = setTimeout(hits, 120); });
  $('#qr-q').addEventListener('keydown', async e => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const v = await normName($('#qr-q').value);
    if (/（.+）$/.test(v)) startRec(v, 'page'); else toast('找不到這檔股票');
  });

  let recs = [];
  async function loadPick() {
    try { await loadMeta(); } catch (e) {}
    hits();
    try {
      const to = TODAY, d = new Date(Date.now() - 120 * 864e5 + 8 * 3600e3), from = d.toISOString().slice(0, 10);
      const all = await call('appRecords', from, to);
      recs = all.filter(x => /^(買進|賣出|融資買進|融資賣出|融券買進|融券賣出)$/.test(x.item)).sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : 0));
    } catch (e) { recs = []; }
    const seen = {}, rec = [];
    recs.forEach(x => { if (!seen[x.name] && rec.length < 4) { seen[x.name] = 1; rec.push(x.name); } });
    $('#qr-recent').innerHTML = rec.length ? '<div class="col" style="gap:8px"><span class="lbl" style="font-weight:700">最近記過</span><div class="qr-chips">' +
      rec.map(n => '<button data-nm="' + esc(n) + '">' + esc(shortName(n)) + ' ' + esc(codeOf(n)) + '</button>').join('') + '</div></div>' : '';
    $('#qr-list').innerHTML = recs.length ? recs.slice(0, 6).map((x, i) => {
      const buy = /買進/.test(x.item);
      return '<button class="item qr-it" data-ri="' + i + '" aria-label="修改 ' + esc(shortName(x.name)) + ' ' + esc(x.item) + '">' +
        '<span class="nm"><b>' + esc(shortName(x.name)) + '<span class="qr-bd ' + (buy ? 'buy' : 'sell') + '">' + esc(x.item.replace(/^(融資|融券)/, '$1 ')) + '</span></b>' +
        '<span class="lbl">' + md(x.d) + ' · ' + fmt(x.units) + ' 股 @ ' + n2(x.price) + '</span></span>' +
        '<b style="font-variant-numeric:tabular-nums">' + fmt(Math.abs(x.net || x.amt || 0)) + '</b></button>';
    }).join('') : '<div class="empty">最近 4 個月還沒有買賣紀錄</div>';
  }
  function hits() {
    const q = ($('#qr-q').value || '').trim().toUpperCase(), held = (meta && meta.stocks || []).filter(s => s.held > 0);
    let list = [];
    if (q) {
      const own = held.filter(s => s.code.indexOf(q) === 0 || s.name.toUpperCase().indexOf(q) >= 0).map(s => [s.name, s.held]);
      const sy = (typeof SYM !== 'undefined' && SYM && SYM.list) ? SYM.list.filter(x => x[0].indexOf(q) === 0 || String(x[1]).toUpperCase().indexOf(q) >= 0).slice(0, 8).map(x => [x[1] + '（' + x[0] + '）', 0]) : [];
      const seen = {}; own.concat(sy).forEach(x => { if (!seen[x[0]] && list.length < 6) { seen[x[0]] = 1; list.push(x); } });
      if (typeof loadSymbols === 'function' && (typeof SYM === 'undefined' || !SYM)) loadSymbols().then(hits).catch(() => {});
    } else if (R.side === 'sell') list = held.map(s => [s.name, s.held]);
    $('#qr-hits').innerHTML = list.length ? (q ? '' : '<span class="lbl" style="font-weight:700">我的持股</span>') + list.map(x =>
      '<button class="item qr-it" data-nm="' + esc(x[0]) + '"><span class="nm"><b>' + esc(shortName(x[0])) + '</b><span class="lbl">' + esc(codeOf(x[0])) + (x[1] ? ' · 持有 ' + fmt(x[1]) + ' 股' : '') + '</span></span>' +
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true" style="color:var(--mut)"><polyline points="9 18 15 12 9 6"/></svg></button>').join('') : '';
  }

  // ---------- 記一筆：股數／成交價 ----------
  const page = document.createElement('section');
  page.className = 'page'; page.id = 'pg-rec'; page.setAttribute('aria-label', '記一筆');
  const pages = $$('.page'); pages[pages.length - 1].after(page);

  async function startRec(name, mode, side) {
    name = await normName(name);
    if (!/（.+）$/.test(name)) { toast('請選擇股票'); return; }
    if (side) R.side = side;
    Object.assign(R, {name, code: codeOf(name), short: shortName(name), qty: '', price: '', pxAuto: true, px: 0, y: 0, hi: 0, lo: 0, dt: false, date: TODAY, step: 'qty', mode, cr: 'cash', held: 0});
    try { await loadMeta(); } catch (e) {}
    const s = meta && meta.stocks.find(x => x.name === name); R.held = s ? s.held : 0;
    if (mode === 'page') { openPage('rec'); }
    render();
    refreshPx();
  }
  async function refreshPx() {
    let d = null;
    const qn = window.zqQuoteNow && window.zqQuoteNow();
    if (qn && qn.code === R.code && qn.det) d = qn.det;
    else if (window.zqQuoteFetch) d = await window.zqQuoteFetch(R.code);
    const r2 = v => Math.round((+v || 0) * 100) / 100;
    if (d && d.p) { R.px = r2(d.p); R.y = r2(d.y); R.hi = r2(d.h); R.lo = r2(d.l); if (R.pxAuto) R.price = String(R.px); render(); }
  }
  function root() { return R.mode === 'page' ? page : $('#sheet-panel'); }
  function feeEst() {
    const u = +R.qty || 0, p = +R.price || 0, amt = Math.floor(u * p);
    if (!amt) return null;
    const disc = meta ? discAt(R.date || TODAY) / 10 : 0.6, minFee = meta ? (u >= 1000 ? meta.minFee : meta.minOdd) : 20;
    return {amt, fee: Math.max(minFee, Math.floor(amt * 1.425 / 1000 * disc))};
  }
  function keypad(dot) {
    return '<div class="rq-kp" role="group" aria-label="數字鍵盤">' + ['1', '2', '3', '4', '5', '6', '7', '8', '9', dot ? '.' : '000', '0'].map(k => '<button data-kp="' + k + '">' + k + '</button>').join('') +
      '<button data-kp="del" aria-label="刪除">' + SVG_DEL + '</button></div>';
  }
  function render() {
    const el = root(); if (!el) return;
    const sheet = R.mode === 'sheet', buy = R.side === 'buy';
    let h = '<div class="rq' + (sheet ? ' rq-sheet' : '') + '" data-noroll>';
    if (R.step === 'qty') {
      h += sheet
        ? '<div class="row"><b style="font-size:17px">' + esc(R.short) + ' <span class="lbl">' + esc(R.code) + '</span></b><span class="lbl">' + (R.px ? '現價 ' + n2(R.px) : '') + '</span></div>' +
          '<div class="seg" id="rq-side" style="grid-template-columns:repeat(2,minmax(0,1fr))"><button data-side="buy"' + (buy ? ' class="on"' : '') + '>買進</button><button data-side="sell"' + (buy ? '' : ' class="on"') + '>賣出</button></div>'
        : '<div class="phead"><button class="back" data-r="close" aria-label="返回">' + SVG_BACK + '</button><div class="col" style="flex:1;align-items:center;gap:0"><b style="font-size:17px">記一筆' + (buy ? '買進' : '賣出') + '</b>' +
          '<span class="lbl">' + esc(R.short) + ' ' + esc(R.code) + (R.px ? ' · 現價 ' + n2(R.px) : '') + '</span></div><span style="width:44px"></span></div>';
      h += '<div class="seg" id="rq-cr" style="grid-template-columns:repeat(3,minmax(0,1fr))">' + [['cash', '現股'], ['mt', '融資'], ['ss', '融券']].map(x => '<button data-cr="' + x[0] + '"' + (R.cr === x[0] ? ' class="on"' : '') + '>' + x[1] + '</button>').join('') + '</div>';
      h += '<div class="rq-big"><span class="rq-num' + (R.qty ? '' : ' ph') + '">' + (R.qty ? group(R.qty) : '0') + '</span><span class="rq-caret"></span><span class="rq-unit">股</span></div>';
      const f = feeEst();
      h += '<div class="rq-mid"><button class="rq-chip" data-r="price">' + (R.pxAuto && R.px ? '市價' : '成交價') + ' <b>' + (R.price ? group(R.price) : '—') + '</b>' + (sheet && R.pxAuto ? '<span class="lbl">· 跟著跳</span>' : '') + ' ›</button>' +
        '<span class="lbl">' + (buy ? (f ? '約 ' + fmt(f.amt) + ' 元 · 手續費 ' + fmt(f.fee) : '輸入股數') : '可賣 ' + fmt(R.held) + ' 股' + (R.held ? ' · <button class="link" data-r="all" style="display:inline;height:auto;font-size:12px">全部</button>' : '')) +
        (R.date !== TODAY ? ' · ' + md(R.date) : '') + '</span></div>';
      h += '<label class="rq-row"><span class="col"><span>當沖</span><span class="lbl">當日買賣沖銷，證交稅減半</span></span><span class="sw"><input type="checkbox" id="rq-dt" role="switch"' + (R.dt ? ' checked' : '') + '><span></span></span></label>';
      h += '<button class="primary" data-r="next">下一步</button>' + keypad(false);
    } else {
      h += '<div class="phead"><button class="back" data-r="qty" aria-label="返回">' + SVG_BACK + '</button><div class="col" style="flex:1;align-items:center;gap:0"><b style="font-size:17px">成交價</b>' +
        '<span class="lbl">' + esc(R.short) + ' · ' + (buy ? '買進' : '賣出') + ' ' + (R.qty ? group(R.qty) + ' 股' : '') + '</span></div><span style="width:44px"></span></div>';
      h += '<div class="rq-big"><span class="rq-num' + (R.price ? '' : ' ph') + '">' + (R.price ? group(R.price) : '0') + '</span><span class="rq-caret"></span><span class="rq-unit">元</span></div>';
      const ch = [['現價', R.px], ['昨收', R.y], ['最高', R.hi], ['最低', R.lo]].filter(x => x[1]);
      h += '<div class="rq-qpx">' + ch.map(x => '<button class="rq-chip' + (+R.price === x[1] ? ' on' : '') + '" data-px="' + x[1] + '">' + x[0] + ' <b>' + n2(x[1]) + '</b></button>').join('') + '</div>';
      h += '<label class="rq-row"><span>成交日期</span><input type="date" id="rq-date" value="' + R.date + '" max="' + TODAY + '"></label>';
      h += '<button class="primary" data-r="qty">確定</button>' + keypad(true);
    }
    el.innerHTML = h + '</div>';
  }
  function onClick(e) {
    const b = e.target.closest('button'); if (!b || !b.closest('.rq')) return;
    const d = b.dataset;
    if (d.kp) {
      const k = d.kp, f = R.step === 'qty' ? 'qty' : 'price';
      let v = R[f];
      if (k === 'del') v = v.slice(0, -1);
      else if (f === 'qty') { if (k === '0' && !v) return; v = (v + k).slice(0, 9); }
      else { if (k === '.' && (v.indexOf('.') >= 0)) return; if (/\.\d\d$/.test(v)) return; v = (v === '' && k === '.') ? '0.' : v + k; if (v.length > 9) return; }
      R[f] = v; if (f === 'price') R.pxAuto = false;
      render(); return;
    }
    if (d.side) { R.side = d.side; render(); return; }
    if (d.cr) { R.cr = d.cr; render(); return; }
    if (d.px) { R.price = String(+d.px); R.pxAuto = (+d.px === R.px); render(); return; }
    if (d.r === 'close') { closePage(); return; }
    if (d.r === 'price') { R.step = 'price'; render(); return; }
    if (d.r === 'qty') { R.step = 'qty'; render(); return; }
    if (d.r === 'all') { R.qty = String(R.held); render(); return; }
    if (d.r === 'next') confirmRec();
  }
  page.addEventListener('click', onClick);
  document.addEventListener('click', e => { if (R.mode === 'sheet' && e.target.closest('#sheet-panel .rq')) onClick(e); });
  document.addEventListener('change', e => {
    if (e.target.id === 'rq-dt') R.dt = e.target.checked;
    if (e.target.id === 'rq-date') { R.date = e.target.value || TODAY; render(); }
  });

  // ---------- 確認 → 儲存 → 完成（用原本表單的同一套算法和儲存） ----------
  function fillForm() {
    resetForm();
    const cb = $('#tr-crseg button[data-k="' + R.cr + '"]'); if (cb) cb.click();
    setKind(R.side);
    $('#tr-date').value = R.date || TODAY; $('#tr-name').value = R.name; $('#tr-units').value = R.qty; $('#tr-price').value = R.price; $('#tr-dt').checked = !!R.dt;
    estimate();
  }
  function confirmRec() {
    if (!(+R.qty > 0)) { toast('請輸入股數'); return; }
    if (!(+R.price > 0)) { R.step = 'price'; render(); toast('請輸入成交價'); return; }
    fillForm();
    const item = formRecord().item;
    stopLive();
    openSheet('<h2>確認這筆紀錄</h2><span class="sub">' + esc(R.short) + ' ' + esc(R.code) + ' · ' + esc(item) + (R.dt ? '（當沖）' : '') + '</span>' +
      '<div class="card est col" style="gap:8px"><div><span style="color:#D5D8DD">股數</span><span>' + group(R.qty) + ' 股</span></div><div><span style="color:#D5D8DD">成交價</span><span>' + group(R.price) + '</span></div>' +
      '<div><span style="color:#D5D8DD">日期</span><span>' + R.date + '</span></div></div>' +
      '<div class="card est col" style="gap:8px">' + $('#tr-est').innerHTML + '</div>' +
      '<label class="col" style="gap:6px"><span class="lbl">' + (R.side === 'buy' ? '買進' : '賣出') + '理由（選填）</span><textarea id="rq-note" maxlength="500" rows="2" style="border-radius:12px;padding:10px 12px;font-size:15px" placeholder="為什麼買、為什麼賣？"></textarea></label>' +
      '<button class="primary" id="rq-ok">確認記錄</button><button class="link" id="rq-back" style="justify-content:center">返回修改</button>');
    $('#rq-back').onclick = () => { if (R.mode === 'sheet') { openSheet(''); render(); startLive(); } else closeSheet(); };
    $('#rq-ok').onclick = saveRec;
  }
  async function saveRec() {
    const b = $('#rq-ok');
    $('#tr-note').value = ($('#rq-note').value || '').trim().slice(0, 500);
    const rec = formRecord();
    if (!rec.name || !/（.+）$/.test(rec.name) || !(rec.units > 0) || !(rec.price > 0)) { toast('資料不完整'); return; }
    const note = rec.note;
    const w = recWarnings(rec);
    if (w && w.length) { if (!(await confirmWarn(w))) { confirmRec(); $('#rq-note').value = note; return; } }
    if (b) { b.disabled = true; b.textContent = '儲存中…'; }
    const before = R.held, cash = R.cr === 'cash';
    try {
      const acct = rec.acct; delete rec.acct;
      const r = await callIn(acct, 'appAddRecord', rec);
      meta = null; loadMeta().catch(() => {});
      Object.keys(loaded).forEach(k => loaded[k] = false);
      resetForm();
      const after = cash ? before + (R.side === 'buy' ? 1 : -1) * (+R.qty) : null;
      openSheet('<div class="ok-check" aria-hidden="true">✓</div><h2 style="text-align:center">已記錄</h2>' +
        '<span class="lbl" style="text-align:center">' + esc(R.short) + ' ' + esc(r.item || rec.item) + ' ' + group(R.qty) + ' 股 @ ' + group(R.price) + '</span>' +
        '<div class="card est col" style="gap:8px">' + [['成交金額', fmt(r.amt)], ['手續費', fmt(r.fee)], ['交易稅', fmt(r.tax)], ['淨金額', sgn(r.net)]].concat(after === null ? [] : [['持股', fmt(before) + ' → ' + fmt(Math.max(0, after)) + ' 股']])
          .map(x => '<div><span style="color:#D5D8DD">' + x[0] + '</span><span>' + x[1] + '</span></div>').join('') + '</div>' +
        '<div class="row" style="gap:10px"><button class="ghost" id="rq-again" style="flex:1">再記一筆</button><button class="primary" id="rq-done" style="flex:1">完成</button></div>');
      $('#rq-done').onclick = () => { closeSheet(); if (R.mode === 'page') { closePage(); loadPick(); } };
      $('#rq-again').onclick = () => {
        if (R.mode === 'sheet') { R.qty = ''; R.dt = false; R.step = 'qty'; R.held = Math.max(0, after === null ? before : after); openSheet(''); render(); startLive(); }
        else { closeSheet(); closePage(); loadPick(); setTimeout(() => $('#qr-q').focus(), 300); }
      };
      if (R.mode === 'page') loadPick();
    } catch (e) { toast('儲存失敗：' + errMsg(e), 4000); if (b) { b.disabled = false; b.textContent = '確認記錄'; } }
  }

  // ---------- 看盤個股頁：直接記一筆（從下方滑上來） ----------
  function startLive() { stopLive(); R.live = setInterval(() => { if (!$('#sheet').classList.contains('show') || !$('#sheet-panel .rq')) { stopLive(); return; } if (R.pxAuto) refreshPx(); }, 5000); }
  function stopLive() { clearInterval(R.live); R.live = 0; }
  window.zqRecOpen = async (side, code, nm) => {
    openSheet('<div class="skel" style="height:420px"></div>');
    await startRec(nm + '（' + code + '）', 'sheet', side);
    startLive();
  };
})();
