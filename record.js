// ---------- 記一筆（iPhone App）----------
// 交易頁首頁：新增交易、最近記過、近 10 筆交易紀錄
// 新增交易：選種類（買進、賣出、股利、分割、減資、增資、現償、追繳）→ 選股票 → 輸入數字 → 確認 → 完成
// 看盤個股頁：「記一筆買進／賣出」從下方滑上來，股票已帶好，看著即時股價直接記
// 儲存、手續費試算、提醒都沿用原本「新增紀錄」表單的同一套，結果一模一樣
(function () {
  if (!((window.ZQ_NATIVE_TABBAR && typeof NATIVE !== 'undefined' && NATIVE) || window.ZQ_APPUI)) return;

  const css = document.createElement('style');
  css.textContent = `
#qr-pick{display:none}
#v-trade.qr > :not(#qr-pick){display:none!important}
#v-trade.qr > #qr-pick{display:flex!important;flex-direction:column;gap:14px}
#qr-recent:empty{display:none}
.qr-chips{display:flex;flex-wrap:wrap;gap:8px}
.qr-chips button{height:34px;padding:0 14px;border-radius:17px;border:1px solid var(--line);background:var(--card);color:var(--tx);font-size:14px}
.qr-new{height:54px;font-size:17px;display:flex;align-items:center;justify-content:center;gap:8px;flex-shrink:0}
.qr-it{display:flex;align-items:center;gap:12px;width:100%;text-align:left;color:inherit;padding:10px 12px}
.qr-it .nm{flex:1;display:flex;flex-direction:column;gap:2px;min-width:0}
.qr-it .nm b{font-weight:600;display:flex;align-items:center;gap:6px}
.qr-bd{font-size:11px;font-weight:700;padding:1px 7px;border-radius:999px;background:color-mix(in srgb,var(--tx) 12%,transparent);color:var(--mut)}
.qr-bd.buy{background:color-mix(in srgb,var(--up) 18%,transparent);color:var(--up)}
.qr-bd.sell{background:color-mix(in srgb,var(--dn) 18%,transparent);color:var(--dn)}
.qr-bd.oth{background:color-mix(in srgb,var(--acc) 18%,transparent);color:var(--acc)}
.rq{display:flex;flex-direction:column;gap:12px}
.rq.in{animation:rqin .3s cubic-bezier(.25,.9,.3,1)}
.rq.out{animation:rqout .3s cubic-bezier(.25,.9,.3,1)}
@keyframes rqin{from{transform:translateX(36px);opacity:0}to{transform:none;opacity:1}}
@keyframes rqout{from{transform:translateX(-36px);opacity:0}to{transform:none;opacity:1}}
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
.rq-sec{font-size:13px;font-weight:700;color:var(--mut);margin:6px 2px -4px}
.rq-big2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.rq-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
.rq-tile{display:flex;flex-direction:column;align-items:flex-start;justify-content:space-between;gap:10px;padding:14px;min-height:84px;border-radius:20px;border:1px solid var(--line);background:var(--card);color:var(--tx);text-align:left;font-size:16px;font-weight:600}
.rq-tile small{font-size:12px;font-weight:400;color:var(--mut);line-height:1.3}
.rq-tile i{width:34px;height:34px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-style:normal;background:color-mix(in srgb,var(--acc) 16%,transparent);color:var(--acc)}
.rq-big2 .rq-tile{min-height:112px;font-size:20px}
.rq-tile.buy i{background:color-mix(in srgb,var(--up) 18%,transparent);color:var(--up)}
.rq-tile.sell i{background:color-mix(in srgb,var(--dn) 18%,transparent);color:var(--dn)}
.rq-tile:active{transform:scale(.97)}
.rq-stk{display:flex;align-items:center;gap:8px;padding:10px 14px;border-radius:16px;background:var(--card)}
#pg-rec{gap:12px;overflow-x:hidden}
#pg-rec .rq{flex:1;min-height:100%}
.qt-rec{gap:10px}.qt-rec button{flex:1}
.rq-sheet .rq-kp button{height:46px;font-size:23px}
.rq-sheet .rq-num{font-size:44px}
`;
  document.head.appendChild(css);

  // ---------- 種類 ----------
  const KINDS = {
    buy: {k: 'buy', t: '買進', s: '現股、融資、融券'},
    sell: {k: 'sell', t: '賣出', s: '現股、融資、融券'},
    cashdiv: {k: 'div', sub: 'cash', t: '現金股利', s: '持有股數 × 每股股利', f: [['units', '持有股數', 0, '股'], ['price', '每股現金股利', 1, '元']], dl: '發放日', own: 1},
    stockdiv: {k: 'div', sub: 'stock', t: '股票股利', s: '配發的股數', f: [['units', '配發股數', 0, '股']], dl: '發放日', own: 1},
    split: {k: 'split', sub: 'split', t: '分割', s: '1 股變成幾股', f: [['units', '1 股變成幾股', 1, '股']], dl: '生效日', own: 1},
    rsplit: {k: 'split', sub: 'rsplit', t: '減資', s: '幾股合成 1 股', f: [['units', '幾股合成 1 股', 1, '股']], dl: '生效日', own: 1},
    cap: {k: 'split', sub: 'cap', t: '增資', s: '認購股數、認購價', f: [['units', '認購股數', 0, '股'], ['price', '認購價', 1, '元']], dl: '繳款日'},
    repay: {k: 'split', sub: 'repay', t: '現償', s: '融資現金償還', f: [['units', '償還股數', 0, '股']], dl: '日期', own: 1},
    call: {k: 'split', sub: 'call', t: '追繳', s: '保證金補繳', f: [['price', '補繳金額', 1, '元']], dl: '日期', own: 1}
  };
  const ICON = {
    buy: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>',
    sell: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12l7 7 7-7"/></svg>',
    cashdiv: '$', stockdiv: '＋', split: '÷', rsplit: '×', cap: '↑', repay: '↩', call: '!'
  };

  // ---------- 狀態 ----------
  const R = {kk: 'buy', side: 'buy', cr: 'cash', name: '', code: '', short: '', qty: '', price: '', pxAuto: true, px: 0, y: 0, hi: 0, lo: 0,
    dt: false, date: '', step: 'kind', hist: [], mode: 'page', held: 0, live: 0, preset: '', q: '', drawn: ''};
  const SVG_BACK = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>';
  const SVG_DEL = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M21 5H9l-6 7 6 7h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1z"/><path d="M17 9l-6 6M11 9l6 6"/></svg>';
  const SVG_GO = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true" style="color:var(--mut)"><polyline points="9 18 15 12 9 6"/></svg>';
  const n2 = v => { const x = +v; return x ? (Math.round(x * 100) / 100).toString() : '—'; };
  const group = s => { if (!s) return ''; const [a, b] = String(s).split('.'); return (+a).toLocaleString('en-US') + (b !== undefined ? '.' + b : ''); };
  const codeOf = nm => (String(nm).match(/（(.+)）$/) || [])[1] || '';
  const K = () => KINDS[R.kk];
  const trade = () => R.kk === 'buy' || R.kk === 'sell';

  // 只改有變的地方，不整塊重畫（整塊重畫會讓按鈕、分段的玻璃跟著重建 → 閃一下）
  function morph(a, b) {
    if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName) { a.replaceWith(b); return; }
    if (a.nodeType === 3) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
    if (a.nodeType !== 1) return;
    const keep = [...a.classList].filter(c => /^(g|zq-)/.test(c));
    for (const at of [...b.attributes]) {
      let v = at.value;
      if (at.name === 'class' && keep.length) v = (v + ' ' + keep.join(' ')).trim();
      if (at.name === 'style' && a.matches('.seg')) continue;
      if (a.getAttribute(at.name) !== v) a.setAttribute(at.name, v);
    }
    for (const at of [...a.attributes]) if (!b.hasAttribute(at.name) && !(at.name === 'class' && keep.length) && !(at.name === 'style' && a.matches('.seg'))) a.removeAttribute(at.name);
    if (a.tagName === 'INPUT') { if (a.type === 'checkbox') a.checked = b.hasAttribute('checked'); else if (a !== document.activeElement && a.value !== (b.getAttribute('value') || '')) a.value = b.getAttribute('value') || ''; }
    const ak = [...a.childNodes].filter(n => !(n.nodeType === 1 && n.classList.contains('gthumb'))), bk = [...b.childNodes];
    bk.forEach((n, i) => { if (ak[i]) morph(ak[i], n); else a.insertBefore(n, a.querySelector(':scope > .gthumb')); });
    ak.slice(bk.length).forEach(n => n.remove());
  }

  // ---------- 交易頁首頁 ----------
  const view = $('#v-trade');
  const pick = document.createElement('div');
  pick.id = 'qr-pick';
  pick.innerHTML =
    '<div class="row"><h1>記一筆</h1><button class="link" data-q="batch">批次</button></div>' +
    '<button class="primary qr-new" data-q="new">新增交易</button>' +
    '<div id="qr-recent"></div>' +
    '<div class="row"><span class="lbl" style="font-weight:700">近 10 筆交易紀錄</span><button class="link" data-q="records" style="height:32px">完整交易紀錄 ›</button></div>' +
    '<div id="qr-list" class="col" data-noroll style="gap:8px"><div class="skel"></div></div>' +
    '<span class="note" style="text-align:center">點一筆可以修改或刪除</span>';
  view.insertBefore(pick, view.firstChild);

  let fromPick = false, doneAt = 0;
  const _show = show;
  show = function (v) {
    if (v === 'records' && Date.now() - doneAt < 80) { v = 'trade'; arguments[0] = 'trade'; }   // 從記一筆點進去修改、刪除完：回記一筆
    if (v === 'trade') { const q = !editing; view.classList.toggle('qr', q); if (q) loadPick(); }
    return _show.apply(this, arguments);
  };
  // 修改存好（或刪掉）之後表單清空：交易頁回到記一筆首頁
  const _reset = resetForm;
  resetForm = function () {
    const wasEdit = !!editing, r = _reset.apply(this, arguments);
    if (wasEdit) { if (fromPick) doneAt = Date.now(); fromPick = false; if (current === 'trade') { view.classList.add('qr'); loadPick(); } }
    return r;
  };
  // 從這裡點進去修改的，取消／刪除後回到記一筆，不跳去交易紀錄
  const _edit = editRecord;
  editRecord = function (x) { fromPick = current === 'trade'; return _edit.apply(this, arguments); };
  $('#tr-cancel').onclick = () => { const p = fromPick; resetForm(); show(p ? 'trade' : 'records'); };
  pick.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.q === 'batch') openBatch();
    else if (b.dataset.q === 'new') openNew('');
    else if (b.dataset.q === 'records') show('records');
    else if (b.dataset.nm) openNew(b.dataset.nm);
    else if (b.dataset.ri !== undefined) { const x = recs[+b.dataset.ri]; if (x) editRecord(x); }
  });

  let recs = [], recent = [];
  async function loadPick() {
    try {
      const to = TODAY, d = new Date(Date.now() - 365 * 864e5 + 8 * 3600e3), from = d.toISOString().slice(0, 10);
      const all = await call('appRecords', from, to);
      recs = all.slice().sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : (b.row || 0) - (a.row || 0)));
    } catch (e) { recs = []; }
    const seen = {}; recent = [];
    recs.forEach(x => { if (!seen[x.name] && recent.length < 4 && /買進|賣出/.test(x.item)) { seen[x.name] = 1; recent.push(x.name); } });
    const recHtml = recent.length ? '<div class="col" style="gap:8px"><span class="lbl" style="font-weight:700">最近記過</span><div class="qr-chips">' +
      recent.map(n => '<button data-nm="' + esc(n) + '">' + esc(shortName(n)) + ' ' + esc(codeOf(n)) + '</button>').join('') + '</div></div>' : '';
    const qr = $('#qr-recent'); if (qr.dataset.h !== recHtml) { qr.innerHTML = recHtml; qr.dataset.h = recHtml; }
    const listHtml = recs.length ? recs.slice(0, 10).map((x, i) => {
      const cls = /買進/.test(x.item) ? 'buy' : /賣出/.test(x.item) ? 'sell' : 'oth';
      const sub = md(x.d) + (x.units && x.item !== '保證金追繳' ? ' · ' + fmt(x.units) + ' 股' : '') + (x.price ? ' @ ' + n2(x.price) : '');
      return '<button class="item qr-it" data-ri="' + i + '" aria-label="修改 ' + esc(shortName(x.name)) + ' ' + esc(x.item) + '">' +
        '<span class="nm"><b>' + esc(shortName(x.name)) + '<span class="qr-bd ' + cls + '">' + esc(x.item.replace(/^(融資|融券)(買進|賣出)/, '$1 $2')) + '</span></b>' +
        '<span class="lbl">' + sub + '</span></span>' +
        '<b style="font-variant-numeric:tabular-nums">' + fmt(Math.abs(x.net || x.amt || 0)) + '</b></button>';
    }).join('') : '<div class="empty">這一年還沒有交易紀錄</div>';
    // 內容沒變就不要重畫（重畫會讓數字和原生按鈕再跑一次）
    const ql = $('#qr-list'); if (ql.dataset.h !== listHtml) { ql.innerHTML = listHtml; ql.dataset.h = listHtml; }
  }

  // ---------- 新增交易頁 ----------
  const page = document.createElement('section');
  page.className = 'page'; page.id = 'pg-rec'; page.setAttribute('aria-label', '新增交易');
  const pages = $$('.page'); pages[pages.length - 1].after(page);

  async function openNew(preset) {
    Object.assign(R, {mode: 'page', step: 'kind', hist: [], preset: preset || '', q: '', drawn: ''});
    render();          // 先畫好再推進來（原生按鈕才知道最後停在哪）
    openPage('rec');
    try { await loadMeta(); } catch (e) {}
    if (!(typeof SYM !== 'undefined' && SYM) && typeof loadSymbols === 'function') loadSymbols().catch(() => {});
  }
  function go(step) { R.hist.push(R.step); R.step = step; render(1); }
  function back(quiet) {
    if (R.mode === 'sheet' && R.step === 'price') { R.step = 'qty'; render(-1); return true; }
    if (!R.hist.length) return false;
    R.step = R.hist.pop(); render(quiet ? 0 : -1); return true;
  }
  // 給「由左往右滑返回」用：能不能退一步、上一步長怎樣
  window.zqRec = {
    canBack: () => R.mode === 'page' && R.hist.length > 0,
    back: quiet => back(quiet) || (closePage(), true),
    prevHtml: () => { if (!R.hist.length) return ''; const s = R.step; R.step = R.hist[R.hist.length - 1]; const h = build(); R.step = s; return h; }
  };
  async function pickStock(name) {
    name = await normName(name);
    if (!/（.+）$/.test(name)) { toast('找不到這檔股票'); return; }
    Object.assign(R, {name, code: codeOf(name), short: shortName(name), qty: '', price: '', pxAuto: true, px: 0, y: 0, hi: 0, lo: 0, dt: false, date: TODAY, cr: 'cash', held: 0});
    try { await loadMeta(); } catch (e) {}
    const s = meta && meta.stocks.find(x => x.name === name); R.held = s ? s.held : 0;
    if (R.kk === 'cashdiv' && R.held) R.qty = String(R.held);
    go(trade() ? 'qty' : 'f0');
    if (trade() || R.kk === 'cap') refreshPx();
  }
  function chooseKind(kk) {
    R.kk = kk; if (trade()) R.side = kk;
    if (R.preset) pickStock(R.preset); else { R.q = ''; go('stock'); setTimeout(() => { const i = $('#rq-q'); if (i && !matchMedia('(pointer:coarse)').matches) i.focus(); }, 320); }
  }

  async function refreshPx() {
    let d = null;
    const qn = window.zqQuoteNow && window.zqQuoteNow();
    if (qn && qn.code === R.code && qn.det) d = qn.det;
    else if (window.zqQuoteFetch) d = await window.zqQuoteFetch(R.code);
    const r2 = v => Math.round((+v || 0) * 100) / 100;
    if (d && d.p) {
      R.px = r2(d.p); R.y = r2(d.y); R.hi = r2(d.h); R.lo = r2(d.l);
      if (R.pxAuto && trade()) R.price = String(R.px);
      render();
    }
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
  const head = (title, sub, act) => '<div class="phead"><button class="back" data-r="back" aria-label="返回">' + SVG_BACK + '</button><div class="col" style="flex:1;align-items:center;gap:0;min-width:0"><b style="font-size:17px">' + title + '</b>' +
    (sub ? '<span class="lbl" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%">' + sub + '</span>' : '') + '</div>' + (act || '<span style="width:44px"></span>') + '</div>';
  const tile = kk => '<button class="rq-tile ' + kk + '" data-kk="' + kk + '"><i aria-hidden="true">' + ICON[kk] + '</i><span class="col" style="gap:2px">' + KINDS[kk].t + '<small>' + KINDS[kk].s + '</small></span></button>';
  function stockList() {
    const q = (R.q || '').trim().toUpperCase(), held = (meta && meta.stocks || []).filter(s => s.held > 0);
    const row = (nm, sub) => '<button class="item qr-it" data-nm="' + esc(nm) + '"><span class="nm"><b>' + esc(shortName(nm)) + '</b><span class="lbl">' + esc(codeOf(nm)) + (sub ? ' · ' + sub : '') + '</span></span>' + SVG_GO + '</button>';
    if (q) {
      const own = held.filter(s => s.code.indexOf(q) === 0 || s.name.toUpperCase().indexOf(q) >= 0).map(s => [s.name, s.held]);
      const sy = (typeof SYM !== 'undefined' && SYM && SYM.list) ? SYM.list.filter(x => x[0].indexOf(q) === 0 || String(x[1]).toUpperCase().indexOf(q) >= 0).slice(0, 10).map(x => [x[1] + '（' + x[0] + '）', 0]) : [];
      const seen = {}, list = []; own.concat(sy).forEach(x => { if (!seen[x[0]] && list.length < 8) { seen[x[0]] = 1; list.push(x); } });
      return list.length ? list.map(x => row(x[0], x[1] ? '持有 ' + fmt(x[1]) + ' 股' : '')).join('') : '<div class="empty">找不到，按鍵盤的「搜尋」直接用代號</div>';
    }
    let h = '';
    const own = K().own || R.kk === 'sell';
    if (own && held.length) h += '<span class="rq-sec">我的持股</span>' + held.map(s => row(s.name, '持有 ' + fmt(s.held) + ' 股')).join('');
    if (recent.length) h += '<span class="rq-sec">最近記過</span><div class="qr-chips">' + recent.map(n => '<button data-nm="' + esc(n) + '">' + esc(shortName(n)) + ' ' + esc(codeOf(n)) + '</button>').join('') + '</div>';
    if (!own && held.length) h += '<span class="rq-sec">我的持股</span>' + held.map(s => row(s.name, '持有 ' + fmt(s.held) + ' 股')).join('');
    return h || '<div class="empty">輸入代號或名稱搜尋</div>';
  }
  function build() {
    const sheet = R.mode === 'sheet', buy = R.side === 'buy', k = K();
    let h = '';
    if (R.step === 'kind') {
      h += head('新增交易', R.preset ? esc(shortName(R.preset)) + ' ' + esc(codeOf(R.preset)) : '');
      h += '<div class="rq-big2">' + tile('buy') + tile('sell') + '</div>';
      h += '<span class="rq-sec">股利</span><div class="rq-big2">' + tile('cashdiv') + tile('stockdiv') + '</div>';
      h += '<span class="rq-sec">其他</span><div class="rq-grid">' + ['split', 'rsplit', 'cap', 'repay', 'call'].map(tile).join('') + '</div>';
      return h;
    }
    if (R.step === 'stock') {
      h += head(k.t, '選擇股票');
      h += '<label class="search" style="display:flex;align-items:center;gap:8px;height:46px;padding:0 14px"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>' +
        '<input id="rq-q" type="search" placeholder="輸入代號或名稱" autocomplete="off" enterkeyhint="search" value="' + esc(R.q) + '" style="flex:1;background:transparent;border:0;outline:0;color:var(--tx);font-size:16px;height:100%"></label>';
      h += '<div class="col" id="rq-hits" style="gap:8px">' + stockList() + '</div>';
      return h;
    }
    if (R.step === 'qty') {
      h += sheet
        ? '<div class="row"><b style="font-size:17px">' + esc(R.short) + ' <span class="lbl">' + esc(R.code) + '</span></b><span class="lbl">' + (R.px ? '現價 ' + n2(R.px) : '') + '</span></div>' +
          '<div class="seg" id="rq-side" style="grid-template-columns:repeat(2,minmax(0,1fr))"><button data-side="buy"' + (buy ? ' class="on"' : '') + '>買進</button><button data-side="sell"' + (buy ? '' : ' class="on"') + '>賣出</button></div>'
        : head((buy ? '買進' : '賣出'), esc(R.short) + ' ' + esc(R.code) + (R.px ? ' · 現價 ' + n2(R.px) : ''));
      h += '<div class="seg" id="rq-cr" style="grid-template-columns:repeat(3,minmax(0,1fr))">' + [['cash', '現股'], ['mt', '融資'], ['ss', '融券']].map(x => '<button data-cr="' + x[0] + '"' + (R.cr === x[0] ? ' class="on"' : '') + '>' + x[1] + '</button>').join('') + '</div>';
      h += '<div class="rq-big"><span class="rq-num' + (R.qty ? '' : ' ph') + '">' + (R.qty ? group(R.qty) : '0') + '</span><span class="rq-caret"></span><span class="rq-unit">股</span></div>';
      const f = feeEst();
      h += '<div class="rq-mid"><button class="rq-chip" data-r="price">' + (R.pxAuto && R.px ? '市價' : '成交價') + ' <b>' + (R.price ? group(R.price) : '—') + '</b>' + (sheet && R.pxAuto ? '<span class="lbl">· 跟著跳</span>' : '') + ' ›</button>' +
        '<span class="lbl">' + (buy ? (f ? '約 ' + fmt(f.amt) + ' 元 · 手續費 ' + fmt(f.fee) : '輸入股數') : '可賣 ' + fmt(R.held) + ' 股' + (R.held ? ' · <button class="link" data-r="all" style="display:inline;height:auto;font-size:12px">全部</button>' : '')) +
        (R.date !== TODAY ? ' · ' + md(R.date) : '') + '</span></div>';
      h += '<label class="rq-row"><span class="col"><span>當沖</span><span class="lbl">當日買賣沖銷，證交稅減半</span></span><span class="sw"><input type="checkbox" id="rq-dt" role="switch"' + (R.dt ? ' checked' : '') + '><span></span></span></label>';
      h += '<button class="primary" data-r="next">下一步</button>' + keypad(false);
      return h;
    }
    if (R.step === 'price') {
      h += head('成交價', esc(R.short) + ' · ' + (buy ? '買進' : '賣出') + ' ' + (R.qty ? group(R.qty) + ' 股' : ''));
      h += '<div class="rq-big"><span class="rq-num' + (R.price ? '' : ' ph') + '">' + (R.price ? group(R.price) : '0') + '</span><span class="rq-caret"></span><span class="rq-unit">元</span></div>';
      const ch = [['現價', R.px], ['昨收', R.y], ['最高', R.hi], ['最低', R.lo]].filter(x => x[1]);
      h += '<div class="rq-qpx">' + ch.map(x => '<button class="rq-chip' + (+R.price === x[1] ? ' on' : '') + '" data-px="' + x[1] + '">' + x[0] + ' <b>' + n2(x[1]) + '</b></button>').join('') + '</div>';
      h += '<label class="rq-row"><span>成交日期</span><input type="date" id="rq-date" value="' + R.date + '" max="' + TODAY + '"></label>';
      h += '<button class="primary" data-r="pxok">確定</button>' + keypad(true);
      return h;
    }
    // 股利、分割、增資……：一格一格輸入
    const i = +R.step.slice(1), fd = k.f[i], last = i === k.f.length - 1, v = R[fd[0] === 'units' ? 'qty' : 'price'];
    h += head(k.t, esc(R.short) + ' ' + esc(R.code) + (R.held ? ' · 持有 ' + fmt(R.held) + ' 股' : ''));
    h += '<div class="rq-mid" style="padding-top:8px"><span class="lbl" style="font-size:15px">' + fd[1] + '</span></div>';
    h += '<div class="rq-big" style="padding-top:2px"><span class="rq-num' + (v ? '' : ' ph') + '">' + (v ? group(v) : '0') + '</span><span class="rq-caret"></span><span class="rq-unit">' + fd[3] + '</span></div>';
    if (fd[0] === 'units' && R.held && k.own && R.kk !== 'split' && R.kk !== 'rsplit' && R.kk !== 'stockdiv') h += '<div class="rq-qpx"><button class="rq-chip" data-r="all">全部持股 <b>' + fmt(R.held) + '</b></button></div>';
    if (R.kk === 'cap' && fd[0] === 'price' && R.px) h += '<div class="rq-qpx"><button class="rq-chip" data-px="' + R.px + '">現價 <b>' + n2(R.px) + '</b></button></div>';
    if (last) h += '<label class="rq-row"><span>' + k.dl + '</span><input type="date" id="rq-date" value="' + R.date + '" max="' + TODAY + '"></label>';
    h += '<button class="primary" data-r="next">下一步</button>' + keypad(!!fd[2]);
    return h;
  }
  const sheetHtml = () => '<div class="rq rq-sheet" data-noroll data-step="' + R.step + '">' + build() + '</div>';
  function render(dir) {
    const el = root(); if (!el) return;
    const cur = el.querySelector(':scope > .rq:not(.zq-leaving)');
    const tmp = document.createElement('div');
    tmp.innerHTML = '<div class="rq' + (R.mode === 'sheet' ? ' rq-sheet' : '') + '" data-noroll data-step="' + R.step + '">' + build() + '</div>';
    const nu = tmp.firstChild;
    if (cur && cur.dataset.step === R.step && !dir) { nu.style.cssText = cur.style.cssText; nu.className = cur.className; morph(cur, nu); return; }   // 正在滑進來的這一步：保留它的位置設定
    // 換一步：跟 iOS 推頁一樣——下一步整頁從右邊滑進來、這一步往左退；返回反過來。原生按鈕用同一條曲線一起動
    if (dir && cur && window.zqFX && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const W = el.clientWidth || innerWidth, VH = innerHeight, D = dir > 0 ? 460 : 400, E = 'cubic-bezier(.32,.72,0,1)';
      const pad = parseFloat(getComputedStyle(el).paddingLeft) || 0, bg = R.mode === 'sheet' ? '#15181D' : 'var(--bg)';
      const er = el.getBoundingClientRect(), cr = cur.getBoundingClientRect();
      el.querySelectorAll(':scope > .zq-leaving').forEach(x => x.remove());
      // 舊的這一步：固定在原位，連左右留白一起蓋（新舊兩步各自是一整頁，不會從邊邊互相露出來）
      cur.classList.add('zq-leaving');
      cur.style.cssText += ';position:absolute;margin:0;left:' + (cr.left - er.left - pad) + 'px;top:' + (cr.top - er.top + el.scrollTop) + 'px;width:' + (cr.width + 2 * pad) + 'px;min-height:' + cr.height + 'px;padding:0 ' + pad + 'px;background:' + bg + ';z-index:' + (dir > 0 ? 0 : 2);
      if (R.mode === 'page') el.scrollTop = 0;
      nu.style.cssText = 'position:relative;align-self:stretch;width:calc(100% + ' + 2 * pad + 'px);margin:0 ' + (-pad) + 'px;padding:0 ' + pad + 'px;background:' + bg + ';min-height:' + Math.max(cr.height, 1) + 'px;z-index:' + (dir > 0 ? 2 : 0);
      el.appendChild(nu);
      const G = R.mode === 'sheet' ? 's' : 'p';
      // 原生按鈕：新的這一步那層跟著滑進來；舊的那些跟著舊的這一步滑走，並且被新的一步蓋住
      if (dir > 0) zqFX.now({anims: [{g: G, t0: [W, 0], t1: [0, 0], d: D / 1000}], out: {g: G, t: [-.3 * W, 0], c0: [0, 0, W, VH], c1: [0, 0, 0, VH], d: D / 1000, ref: G, above: 0}});
      else zqFX.now({anims: [{g: G, t0: [-.3 * W, 0], t1: [0, 0], c0: [0, 0, 0, VH], c1: [0, 0, W, VH], d: D / 1000}], out: {g: G, t: [W, 0], d: D / 1000, ref: G, above: 1}});
      nu.animate([{transform: 'translateX(' + (dir > 0 ? W : -.3 * W) + 'px)'}, {transform: 'none'}], {duration: D, easing: E});
      const a = cur.animate([{transform: 'none', filter: 'brightness(1)'}, {transform: 'translateX(' + (dir > 0 ? -.3 * W : W) + 'px)', filter: dir > 0 ? 'brightness(.75)' : 'brightness(1)'}], {duration: D, easing: E, fill: 'forwards'});
      // 面板裡：高度維持（不會在換步時突然變矮）
      a.onfinish = () => { cur.remove(); nu.style.cssText = R.mode === 'sheet' ? 'min-height:' + Math.max(cr.height, nu.offsetHeight) + 'px' : ''; };
      return;
    }
    if (window.zqSegPause) zqSegPause(320);
    if (dir) nu.classList.add(dir > 0 ? 'in' : 'out');
    el.innerHTML = ''; el.appendChild(nu);
    if (R.mode === 'page') el.scrollTop = 0;
    setTimeout(() => nu.classList.remove('in', 'out'), 340);
  }
  function setVal(f, k) {
    let v = R[f];
    const dec = R.step === 'price' || (R.step[0] === 'f' && K().f[+R.step.slice(1)][2]);
    if (k === 'del') v = v.slice(0, -1);
    else if (!dec) { if (k === '0' && !v) return; v = (v + k).slice(0, 9); }
    else { if (k === '.' && (v.indexOf('.') >= 0)) return; if (/\.\d\d\d\d$/.test(v) || (f === 'price' && trade() && /\.\d\d$/.test(v))) return; v = (v === '' && k === '.') ? '0.' : v + k; if (v.length > 10) return; }
    R[f] = v; if (f === 'price') R.pxAuto = false;
    render();
  }
  function onClick(e) {
    const b = e.target.closest('button'); if (!b || !b.closest('.rq')) return;
    const d = b.dataset;
    if (d.kk) { chooseKind(d.kk); return; }
    if (d.nm) { pickStock(d.nm); return; }
    if (d.kp) {
      const f = R.step === 'qty' ? 'qty' : R.step === 'price' ? 'price' : (K().f[+R.step.slice(1)][0] === 'units' ? 'qty' : 'price');
      setVal(f, d.kp); return;
    }
    if (d.side) { R.side = d.side; R.kk = d.side; render(); return; }
    if (d.cr) { R.cr = d.cr; render(); return; }
    if (d.px) { R.price = String(+d.px); R.pxAuto = (+d.px === R.px); render(); return; }
    if (d.r === 'back') { if (!back()) closePage(); return; }
    if (d.r === 'price') { if (R.mode === 'sheet') { R.step = 'price'; render(1); } else go('price'); return; }
    if (d.r === 'pxok') { if (R.mode === 'sheet') { R.step = 'qty'; render(-1); } else back(); return; }
    if (d.r === 'all') { R.qty = String(R.held); render(); return; }
    if (d.r === 'next') {
      if (trade()) { confirmRec(); return; }
      const i = +R.step.slice(1), fd = K().f[i];
      if (!(+R[fd[0] === 'units' ? 'qty' : 'price'] > 0)) { toast('請輸入' + fd[1]); return; }
      if (i < K().f.length - 1) go('f' + (i + 1)); else confirmRec();
    }
  }
  page.addEventListener('click', onClick);
  document.addEventListener('click', e => { if (R.mode === 'sheet' && e.target.closest('#sheet-panel .rq')) onClick(e); });
  document.addEventListener('change', e => {
    if (e.target.id === 'rq-dt') R.dt = e.target.checked;
    if (e.target.id === 'rq-date') { R.date = e.target.value || TODAY; render(); }
  });
  let qT = 0;
  page.addEventListener('input', e => {
    if (e.target.id !== 'rq-q') return;
    R.q = e.target.value; clearTimeout(qT);
    qT = setTimeout(() => { const el = $('#rq-hits'); if (el) el.innerHTML = stockList(); if (R.q && !(typeof SYM !== 'undefined' && SYM) && typeof loadSymbols === 'function') loadSymbols().then(() => { const x = $('#rq-hits'); if (x) x.innerHTML = stockList(); }).catch(() => {}); }, 120);
  });
  page.addEventListener('keydown', async e => {
    if (e.target.id !== 'rq-q' || e.key !== 'Enter') return;
    e.preventDefault(); e.target.blur();
    pickStock(e.target.value);
  });

  // ---------- 確認 → 儲存 → 完成（用原本表單的同一套算法和儲存） ----------
  function fillForm() {
    resetForm();
    const k = K();
    if (trade()) { const cb = $('#tr-crseg button[data-k="' + R.cr + '"]'); if (cb) cb.click(); setKind(R.side); }
    else { const sb = $((k.k === 'div' ? '#tr-divseg' : '#tr-spseg') + ' button[data-k="' + k.sub + '"]'); if (sb) sb.click(); setKind(k.k); }
    $('#tr-date').value = R.date || TODAY; $('#tr-name').value = R.name; $('#tr-units').value = R.qty; $('#tr-price').value = R.price; $('#tr-dt').checked = trade() && !!R.dt;
    estimate();
  }
  function confirmRec() {
    if (trade()) {
      if (!(+R.qty > 0)) { toast('請輸入股數'); return; }
      if (!(+R.price > 0)) { if (R.mode === 'sheet') { R.step = 'price'; render(1); } else go('price'); toast('請輸入成交價'); return; }
    }
    fillForm();
    const item = formRecord().item, k = K();
    stopLive();
    const rows = trade() ? [['股數', group(R.qty) + ' 股'], ['成交價', group(R.price)], ['日期', R.date]]
      : k.f.map(fd => [fd[1], group(R[fd[0] === 'units' ? 'qty' : 'price']) + ' ' + fd[3]]).concat([[k.dl, R.date]]);
    const acct = (typeof multi === 'function' && multi()) ? '<label class="rq-row"><span>帳戶</span><select id="rq-acct" style="background:transparent;border:0;color:var(--tx);font-size:15px">' + $('#tr-acct').innerHTML + '</select></label>' : '';
    openSheet('<h2>確認這筆紀錄</h2><span class="sub">' + esc(R.short) + ' ' + esc(R.code) + ' · ' + esc(item) + (trade() && R.dt ? '（當沖）' : '') + '</span>' +
      '<div class="card est col" style="gap:8px">' + rows.map(x => '<div><span style="color:#D5D8DD">' + x[0] + '</span><span>' + x[1] + '</span></div>').join('') + '</div>' +
      '<div class="card est col" style="gap:8px">' + $('#tr-est').innerHTML + '</div>' + acct +
      '<label class="col" style="gap:6px"><span class="lbl">' + (trade() ? (R.side === 'buy' ? '買進' : '賣出') + '理由' : '備註') + '（選填）</span><textarea id="rq-note" maxlength="500" rows="2" style="border-radius:12px;padding:10px 12px;font-size:15px" placeholder="' + (trade() ? '為什麼買、為什麼賣？' : '') + '"></textarea></label>' +
      '<button class="primary" id="rq-ok">確認記錄</button><button class="link" id="rq-back" style="justify-content:center">返回修改</button>');
    if (acct) { $('#rq-acct').value = $('#tr-acct').value; $('#rq-acct').onchange = e => { $('#tr-acct').value = e.target.value; $('#tr-acct').dispatchEvent(new Event('change')); }; }
    $('#rq-back').onclick = () => { if (R.mode === 'sheet') { openSheet(sheetHtml()); startLive(); } else closeSheet(); };
    $('#rq-ok').onclick = saveRec;
  }
  async function saveRec() {
    const b = $('#rq-ok');
    $('#tr-note').value = ($('#rq-note').value || '').trim().slice(0, 500);
    const rec = formRecord();
    if (!rec.name || !/（.+）$/.test(rec.name) || !(rec.units > 0)) { toast('資料不完整'); return; }
    const note = rec.note;
    const w = recWarnings(rec);
    if (w && w.length) { if (!(await confirmWarn(w))) { confirmRec(); $('#rq-note').value = note; return; } }
    if (b) { b.disabled = true; b.textContent = '儲存中…'; }
    const before = R.held, cash = trade() && R.cr === 'cash';
    try {
      const acct = rec.acct; delete rec.acct;
      const r = await callIn(acct, 'appAddRecord', rec);
      meta = null; loadMeta().catch(() => {});
      Object.keys(loaded).forEach(k => loaded[k] = false);
      resetForm();
      const after = cash ? before + (R.side === 'buy' ? 1 : -1) * (+R.qty) : null;
      const amt = trade() ? [['成交金額', fmt(r.amt)], ['手續費', fmt(r.fee)], ['交易稅', fmt(r.tax)], ['淨金額', sgn(r.net)]] : [['金額', sgn(r.net || 0)]];
      openSheet('<div class="ok-check" aria-hidden="true">✓</div><h2 style="text-align:center">已記錄</h2>' +
        '<span class="lbl" style="text-align:center">' + esc(R.short) + ' ' + esc(r.item || rec.item) + (trade() ? ' ' + group(R.qty) + ' 股 @ ' + group(R.price) : '') + '</span>' +
        '<div class="card est col" style="gap:8px">' + amt.concat(after === null ? [] : [['持股', fmt(before) + ' → ' + fmt(Math.max(0, after)) + ' 股']])
          .map(x => '<div><span style="color:#D5D8DD">' + x[0] + '</span><span>' + x[1] + '</span></div>').join('') + '</div>' +
        '<div class="row" style="gap:10px"><button class="ghost" id="rq-again" style="flex:1">再記一筆</button><button class="primary" id="rq-done" style="flex:1">完成</button></div>');
      $('#rq-done').onclick = () => { closeSheet(); if (R.mode === 'page') { closePage(); loadPick(); } };
      $('#rq-again').onclick = () => {
        if (R.mode === 'sheet') { R.qty = ''; R.dt = false; R.step = 'qty'; R.held = Math.max(0, after === null ? before : after); openSheet(sheetHtml()); startLive(); }
        else { closeSheet(); Object.assign(R, {step: 'kind', hist: [], preset: '', q: ''}); render(-1); loadPick(); }
      };
      if (R.mode === 'page') loadPick();
    } catch (e) { toast('儲存失敗：' + errMsg(e), 4000); if (b) { b.disabled = false; b.textContent = '確認記錄'; } }
  }

  // ---------- 看盤個股頁：直接記一筆（從下方滑上來） ----------
  function startLive() { stopLive(); R.live = setInterval(() => { if (!$('#sheet').classList.contains('show') || !$('#sheet-panel .rq')) { stopLive(); return; } if (R.pxAuto) refreshPx(); }, 5000); }
  function stopLive() { clearInterval(R.live); R.live = 0; }
  window.zqRecOpen = async (side, code, nm) => {
    const slow = setTimeout(() => openSheet('<div class="skel" style="height:420px"></div>'), 250);   // 資料還沒好才先開空的
    const name = await normName(nm + '（' + code + '）');
    Object.assign(R, {mode: 'sheet', kk: side, side, hist: [], name, code: codeOf(name), short: shortName(name), qty: '', price: '', pxAuto: true, px: 0, y: 0, hi: 0, lo: 0, dt: false, date: TODAY, step: 'qty', cr: 'cash', held: 0});
    try { await loadMeta(); } catch (e) {}
    const s = meta && meta.stocks.find(x => x.name === name); R.held = s ? s.held : 0;
    clearTimeout(slow);
    openSheet(sheetHtml());
    refreshPx(); startLive();
  };
})();
