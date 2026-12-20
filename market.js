// 韭菜紀錄：看盤（自選股、個股即時、走勢圖與 K 線、五檔、到價提醒）
// 報價都經過 Cloudflare 中轉站（zq-quote）：/q 現價、/s 清單小圖、/k 線圖、/d 五檔
(function () {
  'use strict';
  // 看盤只在 iPhone App 裡開放；網頁版拿掉分頁，持股點股票照舊開原本的走勢圖
  if (!NATIVE) { const b = document.querySelector('#tabbar button[data-v="watch"]'); if (b) b.remove(); return; }
  document.getElementById('tabbar').classList.add('t5');
  const QB = LIVE_URL.replace(/\/q$/, '');
  const p2 = n => String(n).padStart(2, '0');
  const twNow = () => new Date(Date.now() + (480 + new Date().getTimezoneOffset()) * 60000);
  const twDay = () => { const t = twNow(); return t.getFullYear() + '-' + p2(t.getMonth() + 1) + '-' + p2(t.getDate()); };
  // 盤中 9:00–13:30；收盤後到 14:30 還會再更新幾次
  function phase() {
    const t = twNow(), wd = t.getDay(), m = t.getHours() * 60 + t.getMinutes();
    if (wd < 1 || wd > 5 || m < 525) return '';
    return m <= 810 ? 'open' : m <= 870 ? 'after' : '';
  }
  const f2 = v => v === null || v === undefined || !isFinite(v) ? '—' : v >= 1000 ? (+v).toLocaleString('en-US', {maximumFractionDigits: 1}) : v >= 100 ? (+v).toFixed(1).replace(/\.0$/, '') : (+v).toFixed(2);
  const lots = v => { v = Math.round(v); return v >= 1e8 ? (v / 1e8).toFixed(1) + ' 億' : v >= 1e4 ? (v / 1e4).toFixed(1) + ' 萬' : v.toLocaleString('en-US'); };
  const cl = d => d > 0 ? 'up' : d < 0 ? 'dn' : 'zero';
  const sgnP = (p, y) => !y ? '' : ((p - y) >= 0 ? '+' : '') + f2(p - y) + '（' + ((p / y - 1) * 100 >= 0 ? '+' : '') + ((p / y - 1) * 100).toFixed(2) + '%）';

  // ---------- 代號 → 名稱、市場 ----------
  let SIX = null;
  async function syms() {
    if (SIX) return SIX;
    const S = await loadSymbols().catch(() => null);
    const l = (S && S.list) || (window.DEMO_SYMS || []);
    if (!l.length) return {};
    SIX = {}; l.forEach(x => SIX[String(x[0]).toUpperCase()] = x);
    return SIX;
  }
  const info = c => (SIX && SIX[c]) || [c, c, '上市', null];
  // ---------- 注意股／處置股／即將處置（每天收盤後由 data/flags.json 提供）----------
  let FLAGS = null, flagsAt = 0;
  async function loadFlags() {
    if (FLAGS && Date.now() - flagsAt < 30 * 60000) return FLAGS;
    try { const r = await fetch('data/flags.json?v=' + twDay() + '-' + Math.floor(Date.now() / 1800000), {cache: 'no-cache'}); if (r.ok) { FLAGS = await r.json(); flagsAt = Date.now(); } } catch (e) {}
    return FLAGS;
  }
  // 回傳最嚴重的一種：處置 > 即將處置 > 注意；注意／即將處置只看最近 5 天內公布的
  function flagOf(c) {
    const f = FLAGS && FLAGS.f && FLAGS.f[c]; if (!f) return null;
    const today = twDay(), fresh = FLAGS.d && (Date.parse(today) - Date.parse(FLAGS.d)) / 864e5 <= 5;
    if (f.p && f.p.e >= today) return {k: 'p', t: '處置', f: f};
    if (fresh && f.w) return {k: 'w', t: '即將處置', f: f};
    if (fresh && f.n) return {k: 'n', t: '注意', f: f};
    return null;
  }
  const flagTag = c => { const g = flagOf(c); return g ? '<span class="zq-flag zf-' + g.k + '" data-flag="' + esc(c) + '">' + g.t + '</span>' : ''; };
  function flagInfo(c) {
    const g = flagOf(c); if (!g) return;
    const f = g.f, md = s => s ? s.slice(5).replace('-', '/') : '';
    let h = '<h2>' + esc(info(c)[1]) + (info(c)[1] !== c ? ' <span class="lbl" style="font-weight:400">' + esc(c) + '</span>' : '') + ' <span class="zq-flag zf-' + g.k + '">' + g.t + '</span></h2>';
    const li = [];
    if (f.p && f.p.e >= twDay()) {
      li.push('<b>處置期間</b>：' + md(f.p.s) + ' – ' + md(f.p.e) + (f.p.x ? '（' + esc(f.p.x) + '）' : ''));
      li.push('<b>撮合方式</b>：' + (f.p.m ? '約每 ' + f.p.m + ' 分鐘撮合一次' : '人工管制撮合') + (f.p.all ? '，所有投資人都要全額預收款券' : '，單筆或累計達一定量要預收款券'));
    }
    if (f.w) li.push('<b>即將處置</b>：再被列一次注意股就會被處置。<br><span class="lbl">' + esc(f.w) + '</span>');
    if (f.n) li.push('<b>注意原因</b>：' + esc(f.n[0] || ''));
    h += '<div class="col" style="gap:10px;font-size:15px;line-height:1.55">' + li.map(x => '<div>' + x + '</div>').join('') + '</div>' +
      '<span class="note">資料來源：證交所、櫃買中心公告（' + esc(md(FLAGS.d)) + ' 收盤後），僅供參考。</span>';
    openSheet(h);
  }
  window.zqFlagInfo = flagInfo;
  const ysym = c => c.charAt(0) === '^' ? c : c + (info(c)[2] === '上市' ? '.TW' : '.TWO');
  const mkt = c => info(c)[2] === '上市' ? 'tse' : 'otc';
  const IDX = [['^TWII', '加權指數'], ['^TWOII', '櫃買指數']];
  // ---------- 台指期近月（日盤 8:45–13:45、夜盤 15:00–隔天 5:00）----------
  const FUT = 'TXF';
  const noStock = c => c.charAt(0) === '^' || c === FUT;
  let FQ = null, FQAt = 0, FSP = null, FSPAt = 0;   // 期貨報價、走勢小圖
  function fsess() {   // 現在在交易的盤：'day'／'night'／''
    const t = twNow(), wd = t.getDay(), m = t.getHours() * 60 + t.getMinutes();
    if (wd >= 1 && wd <= 5 && m >= 525 && m <= 825) return 'day';
    if ((wd >= 1 && wd <= 5 && m >= 900) || (wd >= 2 && wd <= 6 && m <= 300)) return 'night';
    return '';
  }
  // 要顯示哪一盤：交易中就顯示那一盤；收盤後 13:45–15:00 顯示日盤，其他時間顯示夜盤
  function fshow() { const s2 = fsess(); if (s2) return s2; const t = twNow(), m = t.getHours() * 60 + t.getMinutes(), wd = t.getDay(); return wd >= 1 && wd <= 5 && m > 825 && m < 900 ? 'day' : 'night'; }
  const fq = w => FQ && (w === 'night' ? (FQ.night && FQ.night.p ? FQ.night : FQ.day) : FQ.day);
  async function loadFQ(force) {
    if (!force && FQ && Date.now() - FQAt < 4000) return FQ;
    FQ = await qget('/fq'); FQAt = Date.now(); return FQ;
  }
  async function loadFSP() {   // 走勢小圖：一分鐘線每 5 分鐘取一點
    if (FSP && Date.now() - FSPAt < 60000) return FSP;
    const q = fq(fshow()); if (!q || !q.id) return FSP;
    const k = await qget('/fk?id=' + q.id); FSPAt = Date.now();
    FSP = {c: k.c.filter((_, i) => i % 5 === 0).concat(k.c.length ? [k.c[k.c.length - 1]] : []), y: k.y};
    return FSP;
  }

  // ---------- 資料（示範模式用模擬資料） ----------
  async function qget(path) {
    if (DEMO) { if (window.__qdelay) await new Promise(r => setTimeout(r, window.__qdelay)); return mock(path); }
    const r = await fetch(QB + path, {cache: 'no-store'});
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.error) throw new Error(j.error || ('連線失敗 ' + r.status));
    return j;
  }

  // ---------- 自選股清單與到價提醒 ----------
  let WL = null;
  const tkDef = () => ({move: true, hide: []});
  // 自選清單不限組數；WL.watch 指向目前這一組的股票陣列。只抓目前這一組（加持股、跑馬燈）的報價，其他組不抓
  const curKey = 'zqWList';
  function useList(i) { WL.cur = Math.max(0, Math.min(WL.lists.length - 1, i | 0)); WL.watch = WL.lists[WL.cur].c; try { localStorage.setItem(curKey, WL.cur); } catch (e) {} }
  async function wlLoad() {
    WL = await call('appWatch'); WL.alerts = WL.alerts || {}; WL.ticker = WL.ticker || tkDef();
    WL.lists = (WL.lists && WL.lists.length ? WL.lists : [{n: '自選 1', c: WL.watch || []}]).map(l => ({n: l.n, c: (l.c || []).slice()}));
    let i = 0; try { i = +localStorage.getItem(curKey) || 0; } catch (e) {}
    useList(i); return WL;
  }
  async function wlSave() {
    const r = await call('appSaveWatch', {lists: WL.lists, alerts: WL.alerts, ticker: WL.ticker});
    if (r.lists) { WL.lists = r.lists.map(l => ({n: l.n, c: l.c.slice()})); useList(WL.cur); }
    WL.alerts = r.alerts; WL.ticker = r.ticker || WL.ticker;
  }
  const allListed = () => [...new Set([].concat(...WL.lists.map(l => l.c)))];

  // ======================================================================
  // 看盤分頁
  // ======================================================================
  let rollHold = 0, rollT = 0;
  let spark = {}, quote = {}, wqTimer = 0, sparkAt = 0;
  async function loadWatch() {
    loaded.watch = true;
    const box = $('#wq-list');
    if (!WL) box.innerHTML = '<div class="skel"></div><div class="skel"></div>';
    try { await Promise.all([wlLoad(), syms(), loadFlags()]); } catch (e) { box.innerHTML = '<div class="empty">讀取失敗：' + esc(errMsg(e)) + '</div>'; return; }
    renderWatch();
    pollWatch(true);
  }
  function codesAll() { return [...new Set(WL.watch.concat(WL.held))]; }
  // 跑馬燈要抓的（勾選的才抓，最多 40 檔）
  const tkCodes = () => tkAll().filter(x => !noStock(x[2]) && WL.ticker.hide.indexOf(x[2]) < 0).slice(0, 40).map(x => x[2]);
  function renderWatch() {
    const ph = phase();
    $('#wq-sub').textContent = ph === 'open' ? '盤中・每 5 秒更新' : ph === 'after' ? '已收盤・資料整理中' : '已收盤';
    renderTicker();
    const row = (c, sec) => {
      const s = spark[ysym(c)] || {}, p = (quote[c] && quote[c].p) || s.p, y = (quote[c] && quote[c].y) || s.y, al = WL.alerts[c];
      const d = p && y ? p - y : 0, r = p && y ? d / y : 0;
      return '<div class="wq-row" id="wqr-' + sec + '-' + esc(c) + '" data-c="' + esc(c) + '">' +
        '<span class="col wq-nm"><b>' + esc(info(c)[1]) + flagTag(c) + (al ? ' <span class="wq-bell" title="到價提醒">🔔</span>' : '') + '</b><span class="lbl">' + esc(c) + '</span></span>' +
        mini(Object.assign({}, s, {p: p, y: y}), 76, 30) +
        '<span class="col wq-px"><b class="' + cl(d) + '">' + f2(p) + '</b><span class="wq-chg ' + cl(d) + '">' + (y ? (r >= 0 ? '+' : '') + (r * 100).toFixed(2) + '%' : '—') + '</span></span></div>';
    };
    const w = WL.watch, h = WL.held.filter(c => w.indexOf(c) < 0);
    renderMkt();
    $('#wq-lists').innerHTML = WL.lists.map((l, i) => '<button data-li="' + i + '"' + (i === WL.cur ? ' class="on"' : '') + '>' + esc(l.n) + '<span>' + l.c.length + '</span></button>').join('');
    $('#wq-list').innerHTML =
      '<div class="card col wq-card"><div class="row" data-noroll><span class="lbl">' + esc(WL.lists[WL.cur].n) + '</span><span class="lbl">' + w.length + ' 檔</span></div>' + (w.length ? w.map(c => row(c, 'w')).join('') : '<span class="note" style="padding:8px 0 12px">這個清單還沒有股票，按右上角「編輯」加入</span>') + '</div>' +
      (h.length ? '<div class="card col wq-card"><div class="row" data-noroll><span class="lbl">我的持股</span><span class="lbl">' + h.length + ' 檔</span></div>' + h.map(c => row(c, 'h')).join('') + '</div>' : '') +
      '<span class="note" style="text-align:center">報價來源：證交所、Yahoo 股市，可能有幾秒到幾分鐘的延遲，僅供參考。</span>';
  }
  // ---------- 編輯看盤（獨立畫面）：加入／排序／移除自選股、跑馬燈設定 ----------
  function renderEdit() {
    const w = WL.watch, T = WL.ticker;
    $('#we-lists').innerHTML = '<div class="tk-chips">' + WL.lists.map((l, i) => '<button data-wl="' + i + '"' + (i === WL.cur ? ' class="on"' : '') + '>' + esc(l.n) + '（' + l.c.length + '）</button>').join('') + '<button data-wl="new">＋ 新增清單</button></div>' +
      '<div class="row" style="gap:8px"><input class="inp" id="we-name" maxlength="20" value="' + esc(WL.lists[WL.cur].n) + '" aria-label="清單名稱" style="flex:1">' +
      '<button class="small" id="we-ren">改名</button>' + (WL.lists.length > 1 ? '<button class="small" id="we-dl" style="color:var(--up)">刪除清單</button>' : '') + '</div>' +
      (WL.lists.length > 1 ? '<div class="row"><span class="lbl">清單順序</span><span class="wq-ed"><button id="we-lup" aria-label="往前移"' + (WL.cur ? '' : ' disabled') + '>←</button><button id="we-ldn" aria-label="往後移"' + (WL.cur < WL.lists.length - 1 ? '' : ' disabled') + '>→</button></span></div>' : '');
    $('#we-list').innerHTML = w.length ? w.map((c, i) => '<div class="we-row" data-c="' + esc(c) + '"><span class="col wq-nm"><b>' + esc(info(c)[1]) + '</b><span class="lbl">' + esc(c) + '</span></span>' +
      '<span class="wq-ed"><button data-mv="-1" aria-label="上移"' + (i ? '' : ' disabled') + '>↑</button><button data-mv="1" aria-label="下移"' + (i < w.length - 1 ? '' : ' disabled') + '>↓</button><button class="wq-del" data-del aria-label="移除">✕</button></span></div>').join('')
      : '<span class="note" style="padding:6px 0">這個清單還沒有股票，用上面的搜尋加入</span>';
    $('#we-mkt').innerHTML = '<div class="row"><span class="col" style="gap:2px"><b>加權指數＋台指期</b><span class="note">看盤頁上方的兩格大盤資訊</span></span>' +
      '<span class="seg mini" style="grid-template-columns:repeat(2,minmax(0,1fr))"><button data-mk="1"' + (T.mkt !== false ? ' class="on"' : '') + '>顯示</button><button data-mk="0"' + (T.mkt === false ? ' class="on"' : '') + '>關閉</button></span></div>';
    $('#we-tk').innerHTML = '<div class="row"><span class="col" style="gap:2px"><b>顯示方式</b><span class="note">' + (T.move ? '自動往左捲動，可以用手指拖' : '固定不動，可以左右滑') + '</span></span>' +
      '<span class="seg mini" style="grid-template-columns:repeat(2,minmax(0,1fr))"><button data-mv2="1"' + (T.move ? ' class="on"' : '') + '>捲動</button><button data-mv2="0"' + (T.move ? '' : ' class="on"') + '>固定</button></span></div>' +
      '<span class="note">點一下切換要不要出現在跑馬燈</span><div class="tk-chips">' + tkAll().map(x => '<button data-tk="' + esc(x[2]) + '"' + (T.hide.indexOf(x[2]) < 0 ? ' class="on"' : '') + '>' + esc(x[1]) + '</button>').join('') + '</div>';
  }
  async function loadEdit() {
    $('#we-list').innerHTML = '<div class="skel" style="height:60px"></div>';
    try { if (!WL) await wlLoad(); await syms(); } catch (e) { $('#we-list').innerHTML = '<div class="empty">讀取失敗：' + esc(errMsg(e)) + '</div>'; return; }
    renderEdit();
  }
  // 刪除有股票的清單要按第二次確認（不用瀏覽器跳窗）
  let delArm = 0;
  function confirmDel(l) { if (Date.now() - delArm < 4000) { delArm = 0; return true; } delArm = Date.now(); toast('清單「' + l.n + '」裡有 ' + l.c.length + ' 檔，再按一次「刪除清單」確定刪除'); return false; }
  async function saveEdit() { renderEdit(); if (current === 'watch') renderWatch(); try { await wlSave(); } catch (x) { toast(errMsg(x)); } }
  // ---------- 大盤：加權指數＋台指期（日盤／夜盤）----------
  function renderMkt() {
    const box = $('#wq-mkt'); if (!box) return;
    box.style.display = WL.ticker.mkt === false ? 'none' : '';
    if (WL.ticker.mkt === false) return;
    const ix = spark['^TWII'] || {}, w = fshow(), f = fq(w) || {}, sp = FQ && FQ.spot && FQ.spot.p ? FQ.spot.p : ix.p;
    const tile = (code, title, sub, p, y, extra, sparkQ) => { const d = p && y ? p - y : 0; return '<button class="card wq-mk" data-q="' + code + '"><span class="row"><span class="lbl">' + title + '</span><span class="lbl">' + sub + '</span></span>' +
      '<b class="' + cl(d) + '">' + f2(p) + '</b><span class="wq-mkc ' + cl(d) + '">' + (p && y ? (d >= 0 ? '+' : '−') + f2(Math.abs(d)) + '（' + (d >= 0 ? '+' : '') + (d / y * 100).toFixed(2) + '%）' : '—') + '</span>' +
      (extra ? '<span class="lbl">' + extra + '</span>' : '') + mini(Object.assign({}, sparkQ || {}, {p: p, y: y}), 150, 34) + '</button>'; };
    const basis = f.p && sp ? f.p - sp : null;
    box.innerHTML = tile('^TWII', '加權指數', phase() === 'open' ? '盤中' : '收盤', ix.p, ix.y, '', ix) +
      tile(FUT, w === 'night' ? '台指期夜盤' : '台指期日盤', fsess() ? '交易中' : '已收盤', f.p, f.y, basis === null ? '' : (basis >= 0 ? '正價差 ' : '逆價差 ') + f2(Math.abs(basis)), FSP);
  }
  // ---------- 跑馬燈：指數＋自選＋持股，慢慢往左捲，可以用手指拖、點了打開個股 ----------
  const RM = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let tkPos = 0, tkPer = 0, tkRaf = 0, tkLast = 0, tkDrag = null, tkSig = '';
  function renderTicker() {
    const box = $('#wq-tk'); if (!box) return;
    const tr = box.firstElementChild;
    const T = WL.ticker || tkDef(), its = tkAll().filter(x => T.hide.indexOf(x[2]) < 0);
    box.style.display = its.length ? '' : 'none';
    const fixed = RM || !T.move;
    box.classList.toggle('fixed', fixed);
    const one = its.map(([s, n, c]) => {
      const fx = c === FUT ? fq(fshow()) : null;
      const q = c === FUT ? Object.assign({}, FSP || {}) : (spark[s] || {}), qq = c === FUT ? (fx || {}) : (quote[c] || {}), p = qq.p || q.p, y = qq.y || q.y, d = p && y ? p - y : 0;
      return '<button class="tk-i"' + (c === '^TWOII' ? '' : ' data-q="' + esc(c) + '"') + '><span class="col tk-t"><b>' + esc(n) + '</b><span class="tk-p">' + f2(p) + '</span><span class="tk-c ' + cl(d) + '">' + (p && y ? (d >= 0 ? '+' : '−') + f2(Math.abs(d)) : '—') + '</span></span>' + mini(Object.assign({}, q, {p: p, y: y}), 88, 44) + '</button>';
    }).join('');
    // 一組的寬度不夠填滿畫面時多複製幾組，才不會捲到一半出現空白
    const sig = its.map(x => x[0]).join(',');
    if (sig !== tkSig || !tkPer) { tr.innerHTML = one; tkPer = tr.scrollWidth || 1; tkSig = sig; }
    const n = Math.max(2, Math.ceil(box.clientWidth * 2 / tkPer) + 1);
    tr.innerHTML = one.repeat(fixed ? 1 : n);
    if (fixed) { tr.style.transform = ''; return; }
    place(); if (!tkRaf) tkRaf = requestAnimationFrame(step);
  }
  const tkAll = () => IDX.map(x => [x[0], x[1].replace('指數', ''), x[0]]).concat([[FUT, fshow() === 'night' ? '台指夜' : '台指期', FUT]]).concat([...new Set(allListed().concat(WL.held))].map(c => [ysym(c), info(c)[1], c]));
  function place() { const tr = $('#wq-tk > div'); if (!tr || !tkPer) return; while (tkPos <= -tkPer) tkPos += tkPer; while (tkPos > 0) tkPos -= tkPer; tr.style.transform = 'translate3d(' + tkPos.toFixed(1) + 'px,0,0)'; }
  function step(t) {
    tkRaf = 0;
    if (current !== 'watch' || document.hidden || !WL || !WL.ticker.move) { tkLast = 0; return; }
    tkRaf = requestAnimationFrame(step);
    const dt = tkLast ? Math.min(64, t - tkLast) : 0; tkLast = t;
    if (!tkDrag) { tkPos -= dt * 0.028; place(); }
  }
  function bindTicker() {
    const box = $('#wq-tk'); if (!box) return;
    box.addEventListener('click', e => { if (box.dataset.drag) return; const b = e.target.closest('[data-q]'); if (b) openQuote(b.dataset.q); });
    if (RM) return;
    box.addEventListener('pointerdown', e => { if (box.classList.contains('fixed')) return; tkDrag = {x: e.clientX, p: tkPos, moved: false}; });
    box.addEventListener('pointermove', e => { if (!tkDrag) return; const dx = e.clientX - tkDrag.x; if (Math.abs(dx) > 6) tkDrag.moved = true; if (tkDrag.moved) { tkPos = tkDrag.p + dx; place(); } });
    const up = () => { if (tkDrag && tkDrag.moved) box.dataset.drag = 1; tkDrag = null; tkLast = 0; setTimeout(() => delete box.dataset.drag, 50); };
    box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up); box.addEventListener('pointerleave', up);
  }
  // 小走勢圖：當天每 5 分鐘的價格，以昨收為基準線（線下方漸層）
  function mini(q, W, H) {
    const c = (q.c || []).filter(v => v !== null);
    if (q.p && c.length && c[c.length - 1] !== q.p) c.push(q.p);
    if (c.length < 2 || !q.y) return '<svg class="wq-sp" width="' + W + '" height="' + H + '"></svg>';
    const lo = Math.min(q.y, ...c), hi = Math.max(q.y, ...c), rg = hi - lo || 1, n = Math.max(c.length - 1, 54);
    const X = i => (i / n * (W - 2) + 1).toFixed(1), Y = v => (H - 2 - (v - lo) / rg * (H - 4)).toFixed(1);
    const upc = c[c.length - 1] >= q.y, col = upc ? 'var(--up)' : 'var(--dn)', ln = c.map((v, i) => (i ? 'L' : 'M') + X(i) + ' ' + Y(v)).join('');
    return '<svg class="wq-sp" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '"><path d="' + ln + 'L' + X(c.length - 1) + ' ' + H + 'L' + X(0) + ' ' + H + 'Z" fill="url(#zqg' + (upc ? 'U' : 'D') + ')"/>' +
      '<line x1="0" x2="' + W + '" y1="' + Y(q.y) + '" y2="' + Y(q.y) + '" stroke="' + col + '" stroke-opacity=".7" stroke-dasharray="2 2.5" stroke-width="1"/>' +
      '<path d="' + ln + '" fill="none" stroke="' + col + '" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  }
  async function pollWatch(first) {
    clearTimeout(wqTimer);
    if (current !== 'watch' || document.hidden || !WL) return;
    const ph = phase(), cs = codesAll(), sc = [...new Set(cs.concat(tkCodes()))], fs = fsess();
    try {
      // 台指期：大盤卡開著或跑馬燈有放台指期才抓
      const needF = WL.ticker.mkt !== false || WL.ticker.hide.indexOf(FUT) < 0;
      if (needF && (first || fs || !FQ)) { try { await loadFQ(first); await loadFSP(); } catch (e) {} }
      if (first || ph === 'open' || fs || Date.now() - sparkAt > 60000) {
        if (first || Date.now() - sparkAt > 25000) {
          const j = await qget('/s?s=' + encodeURIComponent(sc.map(ysym).concat(IDX.map(x => x[0])).join(',')));
          spark = Object.assign(spark, j.q || {}); sparkAt = Date.now();
        }
        if (sc.length && (first || ph === 'open')) {
          const j = await qget('/q?c=' + encodeURIComponent(sc.join(',')));
          Object.keys(j.q || {}).forEach(c => quote[c] = j.q[c]);
          checkAlerts(j.q || {});
        }
        // 切換清單後數字正在從 0 滾上來：這段時間不要重畫（重畫會把滾到一半的數字直接換成結果，看起來就是「跳」）
        if (current === 'watch') { const wait = rollHold - Date.now(); if (wait > 0) { clearTimeout(rollT); rollT = setTimeout(() => { if (current === 'watch') renderWatch(); }, wait); } else renderWatch(); }
      }
    } catch (e) {
      $('#wq-sub').textContent = '報價暫時抓不到，稍後會再試';
    }
    wqTimer = setTimeout(pollWatch, ph === 'open' || fs ? 5000 : 60000);
  }
  function bindWatch() {
    $('#wq-edit').onclick = () => openPage('watchedit');
    $('#wq-list').addEventListener('click', e => { const fg = e.target.closest('[data-flag]'); if (fg) { e.stopPropagation(); flagInfo(fg.dataset.flag); return; } const r = e.target.closest('.wq-row'); if (r) openQuote(r.dataset.c); });
    $('#wq-mkt').addEventListener('click', e => { const b = e.target.closest('[data-q]'); if (b) openQuote(b.dataset.q); });
    $('#wq-lists').addEventListener('click', e => { const b = e.target.closest('[data-li]'); if (!b || +b.dataset.li === WL.cur) return; useList(+b.dataset.li); renderWatch(); if (window.zqRollIn) { rollHold = Date.now() + 1500; zqRollIn($('#wq-list')); } pollWatch(true); });
    const inp = $('#we-add'); attachPicker(inp);
    // 一次輸入多個代號（空格或逗號隔開）：列出每一個，勾選後一次加入
    const multi = () => {
      const box = $('#we-multi'), toks = [...new Set(inp.value.toUpperCase().split(/[\s,，、]+/).filter(Boolean))];
      if (toks.length < 2) { box.innerHTML = ''; box.style.display = 'none'; return; }
      const hits = toks.map(t => { const x = SIX && SIX[t] ? SIX[t] : (symSearch(t)[0] || null); return [t, x]; });
      box.style.display = '';
      box.innerHTML = hits.map(([t, x]) => x ? '<label class="we-mrow"><input type="checkbox" data-mc="' + esc(x[0]) + '"' + (WL.watch.indexOf(x[0]) >= 0 ? ' disabled' : ' checked') + '><b>' + esc(x[1]) + '</b><span class="lbl">' + esc(x[0]) + (WL.watch.indexOf(x[0]) >= 0 ? '・已在清單' : '') + '</span></label>'
        : '<div class="we-mrow"><span class="lbl">「' + esc(t) + '」找不到</span></div>').join('') +
        '<button class="primary" id="we-madd">加入勾選的股票</button>';
      $('#we-madd').onclick = async () => {
        const cs = [...box.querySelectorAll('input[data-mc]:checked')].map(x => x.dataset.mc).filter(c => WL.watch.indexOf(c) < 0);
        if (!cs.length) { toast('沒有要加入的股票'); return; }
        WL.watch.push(...cs); inp.value = ''; multi(); await saveEdit(); toast('已加入 ' + cs.length + ' 檔到「' + WL.lists[WL.cur].n + '」'); sparkAt = 0;
      };
    };
    inp.addEventListener('input', multi);
    inp.addEventListener('change', async () => {
      const c = (inp.value.match(/（(.+)）$/) || [])[1]; if (!c) return;
      inp.value = ''; inp.blur();
      if (WL.watch.indexOf(c) >= 0) { toast('已經在這個清單裡'); return; }
      WL.watch.unshift(c); await saveEdit(); toast('已加入「' + info(c)[1] + '」'); sparkAt = 0;
    });
    $('#we-list').addEventListener('click', async e => {
      const r = e.target.closest('.we-row'); if (!r) return;
      const c = r.dataset.c, i = WL.watch.indexOf(c);
      if (e.target.closest('[data-del]')) { WL.watch.splice(i, 1); return saveEdit(); }
      const mv = e.target.closest('[data-mv]'); if (!mv) return;
      const j = i + +mv.dataset.mv; if (j < 0 || j >= WL.watch.length) return;
      WL.watch.splice(j, 0, WL.watch.splice(i, 1)[0]); saveEdit();
    });
    $('#we-lists').addEventListener('click', e => {
      const b = e.target.closest('[data-wl]');
      if (b) {
        if (b.dataset.wl === 'new') { WL.lists.push({n: '自選 ' + (WL.lists.length + 1), c: []}); useList(WL.lists.length - 1); saveEdit(); toast('已新增清單，可以在下面改名'); }
        else { useList(+b.dataset.wl); renderEdit(); if (current === 'watch') { renderWatch(); pollWatch(true); } }
        return;
      }
      const mvb = e.target.closest('#we-lup, #we-ldn');
      if (mvb) { const i = WL.cur, j = i + (mvb.id === 'we-lup' ? -1 : 1); if (j < 0 || j >= WL.lists.length) return; WL.lists.splice(j, 0, WL.lists.splice(i, 1)[0]); useList(j); saveEdit(); return; }
      if (e.target.closest('#we-ren')) { const n = $('#we-name').value.trim(); if (!n) return; WL.lists[WL.cur].n = n.slice(0, 20); saveEdit(); toast('已改名'); return; }
      if (e.target.closest('#we-dl')) {
        const l = WL.lists[WL.cur];
        if (l.c.length && !confirmDel(l)) return;
        WL.lists.splice(WL.cur, 1); useList(Math.min(WL.cur, WL.lists.length - 1)); saveEdit(); toast('已刪除清單「' + l.n + '」');
      }
    });
    $('#we-mkt').addEventListener('click', e => { const b = e.target.closest('[data-mk]'); if (!b) return; WL.ticker.mkt = b.dataset.mk === '1'; saveEdit(); });
    $('#we-tk').addEventListener('click', e => {
      const tb = e.target.closest('[data-tk]'), mb = e.target.closest('[data-mv2]'); if (!tb && !mb) return;
      const T = WL.ticker;
      if (mb) T.move = mb.dataset.mv2 === '1';
      else { const k = tb.dataset.tk, i = T.hide.indexOf(k); if (i >= 0) T.hide.splice(i, 1); else T.hide.push(k); }
      tkPos = 0; saveEdit();
    });
    bindTicker();
    document.addEventListener('visibilitychange', () => { if (!document.hidden && current === 'watch') pollWatch(true); if (!document.hidden && pageCur === 'quote') pollQuote(true); });
  }

  // ======================================================================
  // 到價提醒：看盤或 App 背景更新拿到新價格時檢查；同一檔同一個方向一天只提醒一次
  // ======================================================================
  let fired = (() => { try { return JSON.parse(localStorage.getItem('zqAlertFired') || '{}'); } catch (e) { return {}; } })();
  function checkAlerts(q) {
    if (!WL || !WL.alerts) return;
    const day = twDay();
    Object.keys(WL.alerts).forEach(c => {
      const a = WL.alerts[c], x = q[c]; if (!x || !x.p) return;
      [['hi', x.p >= a.hi, '漲到'], ['lo', x.p <= a.lo, '跌到']].forEach(([k, hit, w]) => {
        if (!a[k] || !hit) return;
        const key = c + '|' + k; if (fired[key] === day) return;
        fired[key] = day; try { localStorage.setItem('zqAlertFired', JSON.stringify(fired)); } catch (e) {}
        const msg = info(c)[1] + '（' + c + '）' + w + ' ' + f2(x.p) + '（提醒價 ' + f2(a[k]) + '）';
        toast('🔔 ' + msg, 6000);
        try { navigator.vibrate && navigator.vibrate([120, 80, 120]); } catch (e) {}
        if (typeof NATIVE !== 'undefined' && NATIVE) nativePost({type: 'notify', title: '到價提醒', body: msg});
      });
    });
  }
  // 讓 App 原本的盤中更新（持股）也順便檢查提醒
  window.zqAlertCheck = q => { if (WL) checkAlerts(q); else wlLoad().then(() => checkAlerts(q)).catch(() => {}); };
  window.zqAlertCodes = () => WL ? Object.keys(WL.alerts) : [];
  setTimeout(() => { if (!WL && phase()) wlLoad().catch(() => {}); }, 4000);

  // ======================================================================
  // 個股看盤頁
  // ======================================================================
  const QS = {code: '', iv: (() => { try { return localStorage.getItem('zqKIv') || '1m'; } catch (e) { return '1m'; } })(), data: {}, det: null, n: 60, off: 0, pos: null};
  let qTimer = 0, kAt = 0;
  async function openQuote(code) {
    await syms();
    QS.code = String(code).toUpperCase(); QS.marg = 0; QS.det = null; QS.data = {}; QS.off = 0; QS.pos = null;
    openPage('quote');
  }
  window.openQuote = openQuote;
  // 給「記一筆」用：目前個股頁的即時報價，以及任一檔的報價
  window.zqQuoteNow = () => ({code: QS.code, det: QS.det});
  window.zqQuoteFetch = async c => { try { const j = await qget('/q?c=' + encodeURIComponent(c)); return (j.q || {})[c] || null; } catch (e) { return null; } };
  async function loadQuote() {
    const c = QS.code, isIdx = noStock(c);
    if (c === FUT) { const w = fshow(); QS.iv = w === 'night' ? 'fn' : 'fd'; }
    else if (QS.iv === 'fd' || QS.iv === 'fn') QS.iv = '1m';
    const nm = c === FUT ? '台指期近月' : isIdx ? (IDX.find(x => x[0] === c) || [c, c])[1] : info(c)[1];
    $('#qt-name').textContent = nm; $('#qt-code').textContent = c === FUT ? '期貨・期交所' : isIdx ? '指數' : c + '・' + info(c)[2];
    $('#qt-star').style.display = $('#qt-bell').style.display = isIdx ? 'none' : '';
    $('#qt-body').innerHTML = '<div class="skel" style="height:90px"></div><div class="skel" style="height:300px"></div>';
    if (!WL) await wlLoad().catch(() => {});
    renderQuoteShell();
    pollQuote(true);
    $('#qt-chipbtn').style.display = isIdx ? 'none' : '';
    { let b = $('#qt-flag'); if (!b) { b = document.createElement('span'); b.id = 'qt-flag'; $('#qt-chipbtn').before(b); b.onclick = () => flagInfo(QS.code); }
      b.innerHTML = ''; if (!isIdx) loadFlags().then(() => { if (QS.code === c) b.innerHTML = flagTag(c); }); }
    if (!isIdx) loadMine(c);
  }
  function renderQuoteShell() {
    const c = QS.code, isIdx = noStock(c);
    $('#qt-star').classList.toggle('on', !!(WL && WL.watch.indexOf(c) >= 0));
    $('#qt-bell').classList.toggle('on', !!(WL && WL.alerts[c]));
    $('#qt-body').innerHTML =
      '<div class="card col qt-hero"><div class="row" style="align-items:flex-end"><span class="qt-px" id="qt-px">—</span><span class="lbl" id="qt-time"></span></div><span id="qt-chg" class="qt-chg"></span>' +
      '<div class="qt-stats" id="qt-stats"></div></div>' +
      '<div class="card col" style="gap:10px;padding-left:10px;padding-right:10px">' +
      '<div class="seg qt-iv" id="qt-iv" style="grid-template-columns:repeat(' + (c === FUT ? 2 : 5) + ',minmax(0,1fr))">' + (c === FUT ? [['fd', '日盤'], ['fn', '夜盤']] : [['1m', '走勢'], ['5m', '5分'], ['1d', '日K'], ['1wk', '週K'], ['1mo', '月K']]).map(([k, l]) => '<button data-k="' + k + '"' + (k === QS.iv ? ' class="on"' : '') + '>' + l + '</button>').join('') + '</div>' +
      '<div class="qt-leg" id="qt-leg"></div><div class="qt-chart" id="qt-chart"><canvas></canvas><div class="qt-tip" id="qt-tip"></div></div>' +
      '<div class="row qt-zoom" id="qt-zoom"><span class="lbl" id="qt-hint"></span><span class="row" style="gap:6px"><button class="small" data-z="-1" aria-label="縮小">－</button><button class="small" data-z="1" aria-label="放大">＋</button></span></div></div>' +
      ((window.zqRecOpen && !isIdx) ? '<div class="row qt-rec"><button class="primary" data-rec="buy">記一筆買進</button><button class="ghost" data-rec="sell">記一筆賣出</button></div>' : '') +
      '<div id="qt-mine"></div><div id="qt-al"></div>' +
      '<span class="note" style="text-align:center;padding:4px 0 8px">報價來源：證交所、Yahoo 股市，可能有延遲，僅供參考，不構成投資建議。</span>';
    document.querySelectorAll('#qt-iv button').forEach(b => b.onclick = () => {
      QS.iv = b.dataset.k; QS.off = 0; if (QS.code !== FUT) try { localStorage.setItem('zqKIv', QS.iv); } catch (e) {}
      if (QS.code === FUT) { const q = (FQ && (QS.iv === 'fn' ? FQ.night : FQ.day)) || {}; QS.det = Object.assign({}, q, {t: q.t ? q.t.slice(0, 2) + ':' + q.t.slice(2, 4) + ':' + q.t.slice(4, 6) : ''}); renderDet(); }
      document.querySelectorAll('#qt-iv button').forEach(x => x.classList.toggle('on', x === b));
      loadK(true);
    });
    document.querySelectorAll('#qt-zoom [data-z]').forEach(b => b.onclick = () => { const L = [30, 45, 60, 90, 120, 180, 240]; let i = L.indexOf(QS.n); if (i < 0) i = 2; i = Math.max(0, Math.min(L.length - 1, i - +b.dataset.z)); QS.n = L[i]; drawK(); });
    document.querySelectorAll('#qt-body [data-rec]').forEach(b => b.onclick = () => window.zqRecOpen(b.dataset.rec, c, info(c)[1]));
    renderAlertCard();
    bindChart();
  }
  async function pollQuote(first) {
    clearTimeout(qTimer);
    if (pageCur !== 'quote' || document.hidden) return;
    const c = QS.code, isIdx = c.charAt(0) === '^', ph = c === FUT ? (fsess() ? 'open' : '') : phase();
    try {
      if (c === FUT) {
        await loadFQ(first);
        const q = (QS.iv === 'fn' ? FQ.night : FQ.day) || {};
        QS.det = Object.assign({}, q, {t: q.t ? q.t.slice(0, 2) + ':' + q.t.slice(2, 4) + ':' + q.t.slice(4, 6) : ''});
      } else if (isIdx) {
        const j = await qget('/s?s=' + encodeURIComponent(c));
        const q = (j.q || {})[c]; if (q) QS.det = {p: q.p, y: q.y, h: q.h, l: q.l, v: q.v, t: q.at ? new Date(q.at * 1000 + (480 + new Date().getTimezoneOffset()) * 60000).toTimeString().slice(0, 8) : ''};
      } else {
        QS.det = await qget('/d?c=' + c + '&m=' + mkt(c));
        if (QS.det && QS.det.p) checkAlerts({[c]: {p: QS.det.p}});
      }
      renderDet();
    } catch (e) { if (first) $('#qt-time').textContent = '即時報價暫時抓不到'; }
    if (first || (ph === 'open' && Date.now() - kAt > (QS.iv === '1m' ? 30000 : 120000))) loadK(first); else { liveBar(); drawK(); }
    qTimer = setTimeout(pollQuote, ph === 'open' ? 5000 : 60000);
  }
  function renderDet() {
    const d = QS.det; if (!d) return;
    const isIdx = noStock(QS.code), isFut = QS.code === FUT;
    $('#qt-px').textContent = f2(d.p); $('#qt-px').className = 'qt-px ' + cl((d.p || 0) - (d.y || 0));
    $('#qt-chg').textContent = sgnP(d.p, d.y); $('#qt-chg').className = 'qt-chg ' + cl((d.p || 0) - (d.y || 0));
    const ph = phase();
    $('#qt-time').textContent = (ph === 'open' ? '盤中 ' : '') + (d.t || '').slice(0, 5) + (ph === 'open' ? '' : ' 收盤');
    const kv = (l, v, c2) => '<span class="col"><span class="lbl">' + l + '</span><b' + (c2 ? ' class="' + c2 + '"' : '') + '>' + v + '</b></span>';
    if (isFut) {
      const sp = FQ && FQ.spot ? FQ.spot.p : null, b = d.p && sp ? d.p - sp : null, live = fsess() === (QS.iv === 'fn' ? 'night' : 'day');
      $('#qt-time').textContent = (QS.iv === 'fn' ? '夜盤 ' : '日盤 ') + (d.t || '').slice(0, 5) + (live ? '' : ' 收盤');
      $('#qt-stats').innerHTML = kv('開盤', f2(d.o), d.o && d.y ? cl(d.o - d.y) : '') + kv('最高', f2(d.h), d.h && d.y ? cl(d.h - d.y) : '') + kv('最低', f2(d.l), d.l && d.y ? cl(d.l - d.y) : '') + kv('參考價', f2(d.y)) +
        kv('成交量', (d.v || 0).toLocaleString('en-US') + ' 口') + kv('加權指數', f2(sp)) + kv(b === null || b >= 0 ? '正價差' : '逆價差', b === null ? '—' : f2(Math.abs(b)), b === null ? '' : cl(b)) + kv('合約', '近一');
      return;
    }
    $('#qt-stats').innerHTML = kv('開盤', f2(d.o), d.o && d.y ? cl(d.o - d.y) : '') + kv('最高', f2(d.h), d.h && d.y ? cl(d.h - d.y) : '') + kv('最低', f2(d.l), d.l && d.y ? cl(d.l - d.y) : '') + kv('昨收', f2(d.y)) +
      (isIdx ? '' : kv('成交量', lots(d.v) + ' 張') + kv('漲停', f2(d.u), 'up') + kv('跌停', f2(d.w), 'dn') + kv('振幅', d.h && d.l && d.y ? ((d.h - d.l) / d.y * 100).toFixed(2) + '%' : '—'));
  }
  async function loadK(first) {
    const c = QS.code, iv = QS.iv, my = c + '|' + iv;
    if (first && !QS.data[iv]) { const cv = $('#qt-chart canvas'); if (cv) cv.getContext('2d').clearRect(0, 0, cv.width, cv.height); $('#qt-hint').textContent = '讀取中…'; }
    try {
      let k;
      if (c === FUT) {
        if (!FQ) await loadFQ(true);
        const q = iv === 'fn' ? FQ.night : FQ.day; if (!q || !q.id) throw new Error(iv === 'fn' ? '這個交易日的夜盤還沒有資料' : '這個交易日的日盤還沒開始');
        const r = await qget('/fk?id=' + q.id);
        k = {t: r.t, o: r.o, h: r.h, l: r.l, c: r.c, v: r.v, y: r.y, sess: r.s || (iv === 'fn' ? {Start: '1500', End: '0500'} : {Start: '0845', End: '1345'})};
      } else k = await qget('/k?s=' + encodeURIComponent(ysym(c)) + '&i=' + iv);
      if (QS.code + '|' + QS.iv !== my) return;
      // 第一次出現或換週期：K 棒一根一根從左邊長出來（之後每幾秒的更新不重播）
      if (first && !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) QS.anim = {k: k, t0: performance.now(), dur: 800, raf: 0};
      QS.data[iv] = k; kAt = Date.now();
      liveBar(); drawK();
    } catch (e) { if (QS.code + '|' + QS.iv === my) $('#qt-hint').textContent = '線圖暫時抓不到：' + errMsg(e); }
  }
  // 最新一根跟著即時價更新
  function liveBar() {
    const k = QS.data[QS.iv], d = QS.det; if (!k || !d || !d.p || !k.c.length || phase() !== 'open') return;
    const i = k.c.length - 1;
    if (QS.iv === '1m') return;
    k.c[i] = d.p; k.h[i] = Math.max(k.h[i], d.p); k.l[i] = Math.min(k.l[i], d.p);
  }
  const ma = (a, n) => a.map((_, i) => i < n - 1 ? null : a.slice(i - n + 1, i + 1).reduce((s, v) => s + v, 0) / n);
  function cssv(n, el) { return getComputedStyle(el || document.documentElement).getPropertyValue(n).trim() || '#888'; }

  // ---------- 畫線圖（canvas）：走勢＝折線＋昨收線；其他＝K 棒＋均線；下方成交量 ----------
  function drawK(hover) {
    const box = $('#qt-chart'), k = QS.data[QS.iv]; if (!box || !k) return;
    const cv = $('canvas', box), dpr = window.devicePixelRatio || 1, W = box.clientWidth, H = box.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px';
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const UP = cssv('--up', box), DN = cssv('--dn', box), MUT = cssv('--mut', box), DIM = cssv('--dim', box), LINE = cssv('--line', box), ACC = THC.a;
    const R = 52, T = 8, PH = Math.round((H - 40) * 0.74), VT = T + PH + 14, VH = H - VT - 16;
    const intra = QS.iv === '1m' || !!k.sess, tw = s => new Date(s * 1000 + 8 * 3600e3);
    let s0, s1, X, bw;
    const hm = x => { x = String(x); return +x.slice(0, 2) * 60 + +x.slice(2, 4); };
    if (k.sess) {
      // 期貨：橫軸是這一盤的開盤到收盤（夜盤跨過午夜）
      const st = hm(k.sess.Start), tot = ((hm(k.sess.End) - st + 1440) % 1440) || 1440;
      const slot = t => (hm(t) - st + 1440) % 1440;
      s0 = 0; s1 = k.t.length - 1; bw = (W - R) / (tot + 1);
      X = i => (slot(k.t[i]) + 0.5) * bw;
      k._lab = [[0, k.sess.Start], [Math.round(tot / 2), null], [tot, k.sess.End]].map(([m2, t]) => { const mm = (st + m2) % 1440; return [m2, p2(Math.floor(mm / 60)) + ':' + p2(mm % 60)]; });
      QS.xIndex = x => { let best = 0, bd = 1e9; k.t.forEach((t, i) => { const dd = Math.abs(X(i) - x); if (dd < bd) { bd = dd; best = i; } }); return best; };
    } else if (intra) {
      // 走勢：橫軸固定 9:00–13:30
      const day0 = k.t.length ? Math.floor((k.t[0] + 8 * 3600) / 86400) * 86400 - 8 * 3600 + 9 * 3600 : 0;
      const slot = t => Math.round((t - day0) / 60);
      s0 = 0; s1 = k.t.length - 1; bw = (W - R) / 271;
      X = i => (slot(k.t[i]) + 0.5) * bw;
      QS.xIndex = x => { let best = 0, bd = 1e9; k.t.forEach((t, i) => { const dd = Math.abs(X(i) - x); if (dd < bd) { bd = dd; best = i; } }); return best; };
    } else {
      const n = Math.min(QS.n, k.c.length); QS.off = Math.max(0, Math.min(k.c.length - n, QS.off));
      s1 = k.c.length - 1 - QS.off; s0 = Math.max(0, s1 - n + 1);
      bw = (W - R) / n; X = i => (i - s0 + 0.5) * bw;
      QS.xIndex = x => Math.max(s0, Math.min(s1, s0 + Math.floor(x / bw)));
    }
    if (s1 < s0) { $('#qt-hint').textContent = '這段時間沒有資料'; return; }
    // 出場動畫：只畫到第 cut 根，價格刻度先用全部資料算好，畫面不會跳
    let cut = s1; const A = QS.anim;
    if (A && A.k === k) {
      const pr = Math.min(1, (performance.now() - A.t0) / A.dur), e2 = 1 - Math.pow(1 - pr, 2.2);
      cut = Math.min(s1, s0 + Math.max(0, Math.ceil((s1 - s0 + 1) * e2) - 1));
      if (pr < 1) { if (!A.raf) A.raf = requestAnimationFrame(() => { A.raf = 0; if (QS.anim === A) drawK(); }); hover = null; }
      else QS.anim = null;
    } else if (A) QS.anim = null;
    const M5 = intra ? [] : ma(k.c, 5), M20 = intra ? [] : ma(k.c, 20), M60 = intra ? [] : ma(k.c, 60);
    let lo = Infinity, hi = -Infinity;
    for (let i = s0; i <= s1; i++) { lo = Math.min(lo, intra ? k.c[i] : k.l[i]); hi = Math.max(hi, intra ? k.c[i] : k.h[i]); [M5, M20, M60].forEach(m => { if (m[i] !== null && m[i] !== undefined) { lo = Math.min(lo, m[i]); hi = Math.max(hi, m[i]); } }); }
    if (intra && k.y) { lo = Math.min(lo, k.y); hi = Math.max(hi, k.y); }
    const avg = QS.pos && QS.pos.avg; if (avg && !intra && avg > lo * 0.85 && avg < hi * 1.15) { lo = Math.min(lo, avg); hi = Math.max(hi, avg); }
    const pad = (hi - lo) * 0.06 || hi * 0.01; lo -= pad; hi += pad;
    const Y = v => T + (hi - v) / (hi - lo) * PH;
    let vmax = 1; for (let i = s0; i <= s1; i++) vmax = Math.max(vmax, k.v[i] || 0);
    // 格線、右側價格刻度
    g.font = '11px ' + getComputedStyle(document.body).fontFamily; g.textBaseline = 'middle';
    g.strokeStyle = LINE; g.lineWidth = 1; g.fillStyle = DIM;
    const yLast = Y(k.c[s1]); for (let j = 0; j <= 3; j++) { const v = lo + pad + (hi - lo - 2 * pad) * j / 3, y = Y(v); g.beginPath(); g.moveTo(0, y); g.lineTo(W - R, y); g.stroke(); if (Math.abs(y - yLast) > 16) g.fillText(f2(v), W - R + 6, y); }
    g.beginPath(); g.moveTo(0, VT - 6); g.lineTo(W - R, VT - 6); g.stroke();
    // 成交量
    for (let i = s0; i <= cut; i++) {
      const up = intra ? (i ? k.c[i] >= k.c[i - 1] : k.c[i] >= (k.y || k.c[i])) : k.c[i] >= k.o[i];
      g.fillStyle = up ? UP : DN; g.globalAlpha = 0.55;
      const h2 = (k.v[i] || 0) / vmax * VH; g.fillRect(X(i) - Math.max(0.5, bw * 0.35), VT + VH - h2, Math.max(1, bw * 0.7), h2);
    }
    g.globalAlpha = 1; g.fillStyle = DIM; g.fillText(k.sess ? vmax.toLocaleString('en-US') + '口' : lots(vmax / 1000).replace(' ', '') + '張', W - R + 6, VT + 4);
    if (intra) {
      if (k.y) { g.setLineDash([3, 4]); g.strokeStyle = MUT; g.beginPath(); g.moveTo(0, Y(k.y)); g.lineTo(W - R, Y(k.y)); g.stroke(); g.setLineDash([]); }
      const last = k.c[s1], col = k.y && last < k.y ? DN : UP;
      const grd = g.createLinearGradient(0, T, 0, T + PH); grd.addColorStop(0, col + '55'); grd.addColorStop(1, col + '00');
      g.beginPath(); for (let i = s0; i <= cut; i++) (i === s0 ? g.moveTo : g.lineTo).call(g, X(i), Y(k.c[i]));
      g.lineTo(X(cut), T + PH); g.lineTo(X(s0), T + PH); g.closePath(); g.fillStyle = grd; g.fill();
      g.beginPath(); for (let i = s0; i <= cut; i++) (i === s0 ? g.moveTo : g.lineTo).call(g, X(i), Y(k.c[i])); g.strokeStyle = col; g.lineWidth = 1.6; g.stroke();
      g.fillStyle = DIM; (k._lab ? k._lab.map(x => x[1]) : ['09:00', '11:00', '13:30']).forEach((t, j) => { const x = (k._lab ? k._lab[j][0] : [0, 120, 270][j]) * bw; g.textAlign = j === 0 ? 'left' : j === 2 ? 'right' : 'center'; g.fillText(t, Math.min(W - R, x), H - 7); });
      g.textAlign = 'left';
    } else {
      for (let i = s0; i <= cut; i++) {
        const up = k.c[i] >= k.o[i], x = X(i); g.strokeStyle = g.fillStyle = up ? UP : DN; g.lineWidth = 1;
        g.beginPath(); g.moveTo(x, Y(k.h[i])); g.lineTo(x, Y(k.l[i])); g.stroke();
        const y1 = Y(Math.max(k.o[i], k.c[i])), y2 = Y(Math.min(k.o[i], k.c[i])), w = Math.max(1, bw * 0.68);
        g.fillRect(x - w / 2, y1, w, Math.max(1, y2 - y1));
      }
      [[M5, '#F5C04A'], [M20, '#5B8DEF'], [M60, '#C77DFF']].forEach(([m, col]) => {
        g.beginPath(); let st = false; for (let i = s0; i <= cut; i++) { if (m[i] === null || m[i] === undefined) continue; (st ? g.lineTo : g.moveTo).call(g, X(i), Y(m[i])); st = true; }
        g.strokeStyle = col; g.lineWidth = 1.2; g.stroke();
      });
      if (avg && avg > lo && avg < hi) { g.setLineDash([4, 4]); g.strokeStyle = ACC; g.beginPath(); g.moveTo(0, Y(avg)); g.lineTo(W - R, Y(avg)); g.stroke(); g.setLineDash([]); g.fillStyle = ACC; g.fillText('成本 ' + f2(avg), 4, Y(avg) - 8); }
      // 我的買賣點（日K、週K、月K）
      const tr = QS.anim ? [] : (QS.pos && QS.pos.trades) || [];
      if (tr.length) {
        const keyOf = i => { const d = tw(k.t[i]); return d.toISOString().slice(0, 10); };
        const ends = []; for (let i = s0; i <= s1; i++) ends.push([i, keyOf(i)]);
        tr.forEach(t => {
          let bi = -1; for (let j = 0; j < ends.length; j++) { const nx = ends[j + 1]; if (ends[j][1] <= t.d && (!nx || nx[1] > t.d)) { bi = ends[j][0]; break; } }
          if (bi < 0 || (QS.iv === '1d' && keyOf(bi) !== t.d)) return;
          const b = t.side === 'b', x = X(bi), y = b ? Y(k.l[bi]) + 12 : Y(k.h[bi]) - 12;
          g.fillStyle = b ? UP : DN; g.beginPath(); g.arc(x, y, 7, 0, Math.PI * 2); g.fill();
          g.fillStyle = '#fff'; g.font = 'bold 9px ' + getComputedStyle(document.body).fontFamily; g.textAlign = 'center'; g.fillText(b ? '買' : '賣', x, y + 0.5);
          g.textAlign = 'left'; g.font = '11px ' + getComputedStyle(document.body).fontFamily;
        });
      }
      const lab = i => { const d = tw(k.t[i]); return QS.iv === '5m' ? p2(d.getUTCMonth() + 1) + '/' + p2(d.getUTCDate()) + ' ' + p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes()) : QS.iv === '1mo' ? d.getUTCFullYear() + '/' + p2(d.getUTCMonth() + 1) : d.getUTCFullYear() + '/' + p2(d.getUTCMonth() + 1) + '/' + p2(d.getUTCDate()); };
      g.fillStyle = DIM; g.textAlign = 'left'; g.fillText(lab(s0), 2, H - 7); g.textAlign = 'right'; g.fillText(lab(s1), W - R, H - 7); g.textAlign = 'left';
    }
    // 最新價標籤
    const lp = k.c[cut]; g.fillStyle = lp >= (intra ? (k.y || lp) : k.o[cut]) ? UP : DN; g.fillRect(W - R + 2, Y(lp) - 9, R - 4, 18); g.fillStyle = '#fff'; g.fillText(f2(lp), W - R + 6, Y(lp));
    // 十字線
    const leg = $('#qt-leg'), tip = $('#qt-tip');
    const iH = hover !== undefined && hover !== null ? hover : null;
    const fmtT = i => { if (k.sess) { const x = String(k.t[i]); return x.slice(0, 2) + ':' + x.slice(2, 4); } const d = tw(k.t[i]); return intra || QS.iv === '5m' ? p2(d.getUTCMonth() + 1) + '/' + p2(d.getUTCDate()) + ' ' + p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes()) : d.getUTCFullYear() + '/' + p2(d.getUTCMonth() + 1) + '/' + p2(d.getUTCDate()); };
    const show = iH !== null ? iH : s1;
    leg.innerHTML = intra ? '<span>' + fmtT(show) + '</span><span>價 <b>' + f2(k.c[show]) + '</b></span><span>量 ' + (k.sess ? (k.v[show] || 0).toLocaleString('en-US') + ' 口' : lots((k.v[show] || 0) / 1000) + ' 張') + '</span>'
      : '<span>' + fmtT(show) + '</span><span>開 ' + f2(k.o[show]) + '</span><span>高 ' + f2(k.h[show]) + '</span><span>低 ' + f2(k.l[show]) + '</span><span>收 <b class="' + cl(k.c[show] - k.o[show]) + '">' + f2(k.c[show]) + '</b></span>' +
        '<span style="color:#F5C04A">MA5 ' + f2(M5[show]) + '</span><span style="color:#5B8DEF">MA20 ' + f2(M20[show]) + '</span><span style="color:#C77DFF">MA60 ' + f2(M60[show]) + '</span>';
    if (iH !== null) {
      g.strokeStyle = MUT; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(X(iH), T); g.lineTo(X(iH), VT + VH); g.stroke();
      g.beginPath(); g.moveTo(0, Y(k.c[iH])); g.lineTo(W - R, Y(k.c[iH])); g.stroke(); g.setLineDash([]);
      const ts = ((QS.pos && QS.pos.trades) || []).filter(t => !intra && QS.iv === '1d' && t.d === tw(k.t[iH]).toISOString().slice(0, 10));
      tip.style.display = ts.length ? '' : 'none';
      if (ts.length) { tip.innerHTML = ts.map(t => '<span class="' + (t.side === 'b' ? 'up' : 'dn') + '">' + (t.side === 'b' ? '買' : '賣') + ' ' + fmt(t.units) + ' 股 @' + t.price + (t.dt ? ' 當沖' : '') + '</span>').join(''); tip.style.left = Math.min(W - 150, Math.max(0, X(iH) - 70)) + 'px'; }
    } else tip.style.display = 'none';
    $('#qt-hint').textContent = k.sess ? '一分鐘走勢・交易中每 30 秒更新' : intra ? (phase() === 'open' ? '盤中每 30 秒更新走勢' : '當日走勢') : '左右拖曳看更早的資料・長按看細節';
    $('#qt-zoom').querySelector('.row').style.visibility = intra ? 'hidden' : '';
  }
  // 觸控：拖曳＝平移（K 線）、長按或滑鼠移動＝十字線
  function bindChart() {
    const box = $('#qt-chart'); if (!box) return;
    let st = null, holdT = 0;
    const xAt = e => e.clientX - box.getBoundingClientRect().left;
    box.addEventListener('pointerdown', e => {
      st = {x: e.clientX, off: QS.off, mode: '', id: e.pointerId};
      clearTimeout(holdT);
      holdT = setTimeout(() => { if (st && !st.mode) { st.mode = 'cross'; drawK(QS.xIndex(xAt(e))); try { navigator.vibrate && navigator.vibrate(8); } catch (x) {} } }, 280);
      if (QS.iv === '1m' || QS.iv === 'fd' || QS.iv === 'fn') { st.mode = 'cross'; clearTimeout(holdT); drawK(QS.xIndex(xAt(e))); }
    });
    box.addEventListener('pointermove', e => {
      if (!st) { if (e.pointerType === 'mouse') drawK(QS.xIndex(xAt(e))); return; }
      const dx = e.clientX - st.x;
      if (!st.mode && Math.abs(dx) > 6) { st.mode = 'pan'; clearTimeout(holdT); }
      if (st.mode === 'pan') { const k = QS.data[QS.iv]; const bw = (box.clientWidth - 52) / Math.min(QS.n, k ? k.c.length : QS.n); QS.off = Math.max(0, st.off + Math.round(dx / bw)); drawK(); }
      else if (st.mode === 'cross') drawK(QS.xIndex(xAt(e)));
    });
    const end = () => { clearTimeout(holdT); if (st && st.mode === 'cross') setTimeout(() => drawK(), 1200); st = null; };
    box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
    box.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !st) drawK(); });
    box.style.touchAction = 'pan-y';
    new ResizeObserver(() => drawK()).observe(box);
  }
  // 我的部位與交易
  async function loadMine(c) {
    try {
      const [hs, ch] = await Promise.all([call('appHoldings').catch(() => []), call('appStockChart', c, twDay(), twDay(), false).catch(() => ({trades: []}))]);
      if (QS.code !== c) return;
      const mine = (hs || []).filter(h => String(h.code).toUpperCase() === c);
      const units = mine.reduce((s, h) => s + (h.units || 0), 0), cost = mine.reduce((s, h) => s + (h.cost !== undefined ? h.cost : (h.avg || 0) * (h.units || 0)), 0),
        mv = mine.reduce((s, h) => s + (h.mv !== undefined ? h.mv : (h.price || 0) * (h.units || 0)), 0), pl = mv - cost;
      QS.pos = {avg: units ? cost / units : null, trades: ch.trades || []};
      // 這檔的融資維持率＝融資股票市值 ÷ 融資金額（券商是整戶合併計算，這裡只看這一檔）
      const loan = mine.reduce((s, h) => s + (h.loan || 0), 0), mtU = mine.reduce((s, h) => s + (h.mt || 0), 0), px = (QS.det && QS.det.p) || (mine[0] && mine[0].price) || 0;
      QS.marg = loan > 0 && mtU > 0 && px ? px * mtU / loan : 0;
      if (CH.data && CH.code === c) renderChip();
      drawK();
      $('#qt-mine').innerHTML = units ? '<div class="card col" style="gap:10px"><div class="row"><span class="lbl">我的部位</span><span class="lbl">' + fmt(units) + ' 股</span></div>' +
        '<div class="qt-stats">' + [['平均成本', f2(cost / units)], ['市值', fmt(mv)], ['未實現損益', '<span class="' + cl(pl) + '">' + (pl > 0 ? '+' : pl < 0 ? '−' : '') + fmt(pl) + '</span>'], ['報酬率', '<span class="' + cl(pl) + '">' + (cost ? (pl / cost * 100).toFixed(2) + '%' : '—') + '</span>']].map(([l, v]) => '<span class="col"><span class="lbl">' + l + '</span><b>' + v + '</b></span>').join('') + '</div>' +
        '<span class="note">K 線上的「買」「賣」是你的交易，虛線是平均成本</span></div>'
        : (QS.pos.trades.length ? '<div class="card"><span class="lbl">你目前沒有持有，K 線上會標出你以前的 ' + QS.pos.trades.length + ' 筆買賣</span></div>' : '');
    } catch (e) {}
  }

  // ======================================================================
  // 籌碼卡：三大法人、融資融券、外資持股（證交所、櫃買中心盤後公開資料，每天晚上更新一次）
  // ======================================================================
  const CH = {k: (() => { try { return localStorage.getItem('zqChipK') || 't'; } catch (e) { return 't'; } })(), p: (() => { try { return +localStorage.getItem('zqChipP') || 1; } catch (e) { return 1; } })(), data: null, code: ''};
  // 每天一列：[外資買, 外資賣, 外資自營商買, 賣, 投信買, 賣, 自營商自行買, 賣, 自營商避險買, 賣, 外資持股%]（張）
  const WHO = [['外資', [0]], ['外資自營商', [2]], ['投信', [4]], ['自營商（自行）', [6]], ['自營商（避險）', [8]]];
  const GRP = {t: ['三大法人', [0, 2, 4, 6, 8]], f: ['外資', [0, 2]], i: ['投信', [4]], d: ['自營商', [6, 8]]};
  async function chipData(c) {
    if (DEMO) return mockChip(c);
    const sh = /\d$/.test(c) ? c.slice(-1) : String(c.charCodeAt(c.length - 1) % 10);
    const r = await fetch('data/chip/' + sh + '.json?v=' + twDay());
    if (!r.ok) throw new Error('籌碼資料讀取失敗');
    const j = await r.json(), rows = j.c[c];
    return rows && j.v === 2 ? {d: j.d, r: rows} : null;
  }
  async function loadChip(c) {
    const box = $('#qt-chip'); if (!box) return;
    box.innerHTML = '<div class="card col"><span class="lbl">三大法人</span><div class="skel" style="height:120px"></div></div>';
    try { CH.data = await chipData(c); CH.code = c; } catch (e) { CH.data = null; }
    if (QS.code !== c) return;
    renderChip();
  }
  const sgnN = v => v === null || v === undefined ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toLocaleString('en-US');
  function renderChip() {
    const box = $('#qt-chip'), D = CH.data; if (!box) return;
    if (!D) { box.innerHTML = '<div class="card col"><span class="lbl">三大法人</span><span class="note">這檔沒有三大法人資料（例如興櫃）。</span></div>'; return; }
    const n = D.d.length, P = Math.min(CH.p, n), rows = D.r.slice(-P);
    const bs = ix => ix.reduce((a, j) => { rows.forEach(x => { if (x) { a[0] += x[j] || 0; a[1] += x[j + 1] || 0; } }); return a; }, [0, 0]);
    const netDay = (x, ix) => x ? ix.reduce((a, j) => a + (x[j] || 0) - (x[j + 1] || 0), 0) : 0;
    // 連續買超／賣超天數
    const streak = ix => { let k = 0, sg = 0; for (let i = n - 1; i >= 0; i--) { const v = netDay(D.r[i], ix), s2 = Math.sign(v); if (!s2) break; if (!sg) sg = s2; if (s2 !== sg) break; k++; } return sg ? (sg > 0 ? '連 ' + k + ' 買' : '連 ' + k + ' 賣') : '—'; };
    const md = d => d ? d.slice(5).replace('-', '/') : '';
    const line = (name, ix, strong) => { const [b, sl] = bs(ix), net = b - sl; return '<div class="ch-r' + (strong ? ' ch-sum' : '') + '"><span>' + name + '</span><span>' + b.toLocaleString('en-US') + '</span><span>' + sl.toLocaleString('en-US') + '</span><b class="' + cl(net) + '">' + sgnN(net) + '</b></div>'; };
    const k = GRP[CH.k] || GRP.t, vals = D.r.map(x => netDay(x, k[1]));
    const W = 320, H = 96, mx = Math.max(1, ...vals.map(v => Math.abs(v))), bw = W / Math.max(n, 1), mid = H / 2;
    const bars = vals.map((v, i) => { if (!v) return ''; const h = Math.abs(v) / mx * (mid - 4); return '<rect x="' + (i * bw + bw * 0.15).toFixed(1) + '" y="' + (v > 0 ? mid - h : mid).toFixed(1) + '" width="' + (bw * 0.7).toFixed(1) + '" height="' + Math.max(1, h).toFixed(1) + '" rx="1.5" fill="' + (v > 0 ? 'var(--up)' : 'var(--dn)') + (i >= n - P ? '' : '" opacity=".35') + '"/>'; }).join('');
    const q = D.r.map(x => x ? x[10] : null), qL = q[n - 1], qd = m => qL != null && q[n - 1 - m] != null ? qL - q[n - 1 - m] : null;
    const kv = (l, v, c2) => '<span class="col"><span class="lbl">' + l + '</span><b' + (c2 ? ' class="' + c2 + '"' : '') + '>' + v + '</b></span>';
    box.innerHTML = '<div class="card col" style="gap:12px"><div class="row"><span class="lbl">三大法人 ' + hiB('chip') + '</span><span class="lbl">' + md(D.d[n - 1]) + ' 盤後・單位：張</span></div>' +
      '<div class="seg" id="ch-p" style="grid-template-columns:repeat(4,minmax(0,1fr))">' + [1, 5, 10, 20].map(p => '<button data-p="' + p + '"' + (p === CH.p ? ' class="on"' : '') + '>' + (p === 1 ? '近 1 日' : p + ' 日') + '</button>').join('') + '</div>' +
      '<div class="ch-t"><div class="ch-r ch-h"><span>' + (P === 1 ? md(D.d[n - 1]) : md(D.d[n - P]) + '–' + md(D.d[n - 1])) + '</span><span>買進</span><span>賣出</span><span>買賣超</span></div>' +
      WHO.map(w => line(w[0], w[1])).join('') + line('外資合計', [0, 2], true) + line('自營商合計', [6, 8], true) + line('三大法人', [0, 2, 4, 6, 8], true) + '</div>' +
      '<div class="qt-stats">' + [['外資', [0, 2]], ['投信', [4]], ['自營商', [6, 8]], ['三大', [0, 2, 4, 6, 8]]].map(([l, ix]) => { const t = streak(ix); return kv(l, t, /買/.test(t) ? 'up' : /賣/.test(t) ? 'dn' : ''); }).join('') +
      kv('外資持股', qL == null ? '—' : qL.toFixed(2) + '%') + kv('5 日變化', qd(4) == null ? '—' : (qd(4) >= 0 ? '+' : '') + qd(4).toFixed(2) + '%', qd(4) == null ? '' : cl(qd(4))) + kv('20 日變化', qd(n - 1) == null ? '—' : (qd(n - 1) >= 0 ? '+' : '') + qd(n - 1).toFixed(2) + '%', qd(n - 1) == null ? '' : cl(qd(n - 1))) + '</div>' +
      '<div class="seg qt-iv" id="ch-k" style="grid-template-columns:repeat(4,minmax(0,1fr))">' + Object.keys(GRP).map(x => '<button data-k="' + x + '"' + (x === CH.k ? ' class="on"' : '') + '>' + GRP[x][0].replace('三大法人', '三大') + '</button>').join('') + '</div>' +
      '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" height="' + H + '" preserveAspectRatio="none" style="display:block"><line x1="0" x2="' + W + '" y1="' + mid + '" y2="' + mid + '" stroke="var(--line)"/>' + bars + '</svg>' +
      '<div class="row"><span class="lbl">' + md(D.d[0]) + '</span><span class="lbl">' + k[0] + '每日買賣超・近 ' + n + ' 個交易日</span><span class="lbl">' + md(D.d[n - 1]) + '</span></div>' +
      '<span class="note">資料來源：證交所、櫃買中心盤後公開資料。連買／連賣算到最近一個交易日。</span></div>';
    document.querySelectorAll('#ch-k button').forEach(b => b.onclick = () => { CH.k = b.dataset.k; try { localStorage.setItem('zqChipK', CH.k); } catch (e) {} renderChip(); });
    document.querySelectorAll('#ch-p button').forEach(b => b.onclick = () => { CH.p = +b.dataset.p; try { localStorage.setItem('zqChipP', CH.p); } catch (e) {} renderChip(); });
  }
  function mockChip(c) {
    const r = rng(c + 'chip'), D = mockDaily(c), d = [], rows = [];
    let q = 30 + r() * 50;
    const v = () => Math.round(r() * 6000);
    for (let i = D.t.length - 20; i < D.t.length; i++) {
      d.push(new Date(D.t[i] * 1000).toISOString().slice(0, 10)); q += (r() - 0.5) * 0.3;
      rows.push([v(), v(), Math.round(r() * 20), Math.round(r() * 20), Math.round(r() * 900), Math.round(r() * 900), Math.round(r() * 400), Math.round(r() * 400), Math.round(r() * 700), Math.round(r() * 700), Math.round(q * 100) / 100]);
    }
    return {d: d, r: rows};
  }

  // 到價提醒設定
  function renderAlertCard() {
    const c = QS.code; if (noStock(c)) return;
    const a = (WL && WL.alerts[c]) || {};
    $('#qt-al').innerHTML = '<div class="card col" style="gap:10px"><div class="row"><span class="lbl">到價提醒 ' + hiB('qtalert') + '</span>' + (a.hi || a.lo ? '<button class="small" id="al-clr">清除</button>' : '') + '</div>' +
      '<div class="gc-grid3" style="grid-template-columns:repeat(2,minmax(0,1fr))"><label class="col gc-f"><span class="lbl">漲到（含）以上</span><input class="inp" id="al-hi" type="number" inputmode="decimal" step="any" placeholder="例如 ' + f2(QS.det && QS.det.p ? QS.det.p * 1.05 : 100) + '" value="' + (a.hi || '') + '"></label>' +
      '<label class="col gc-f"><span class="lbl">跌到（含）以下</span><input class="inp" id="al-lo" type="number" inputmode="decimal" step="any" placeholder="例如 ' + f2(QS.det && QS.det.p ? QS.det.p * 0.95 : 90) + '" value="' + (a.lo || '') + '"></label></div>' +
      '<button class="primary" id="al-save">儲存提醒</button><span class="note">App 開著時（任何畫面）盤中每 5 秒檢查一次，到價會跳出通知並震動；每個方向一天提醒一次。App 完全關掉時不會提醒。</span></div>';
    $('#al-save').onclick = async () => {
      const hi = +$('#al-hi').value || null, lo = +$('#al-lo').value || null;
      if (!hi && !lo) { toast('至少填一個價格'); return; }
      if (hi && lo && lo >= hi) { toast('跌到的價格要比漲到的低'); return; }
      WL.alerts[c] = {hi: hi, lo: lo}; delete fired[c + '|hi']; delete fired[c + '|lo'];
      try { await wlSave(); toast('已設定到價提醒'); $('#qt-bell').classList.add('on'); renderAlertCard(); } catch (e) { toast(errMsg(e)); }
      if (typeof NATIVE !== 'undefined' && NATIVE) nativePost({type: 'notifyAuth'});
    };
    const clr = $('#al-clr'); if (clr) clr.onclick = async () => { delete WL.alerts[c]; try { await wlSave(); toast('已清除提醒'); $('#qt-bell').classList.remove('on'); renderAlertCard(); } catch (e) { toast(errMsg(e)); } };
  }
  // 籌碼畫面：從個股頁名稱右邊的「籌碼」按鈕打開，返回時回到個股頁
  function openChip() {
    const c = QS.code; if (!c || noStock(c)) return;
    $('#ch-name').textContent = info(c)[1]; $('#ch-code').textContent = c + '・三大法人';
    openPage('chip');   // 跟其他頁一樣從右邊推進來
    clearTimeout(qTimer);
    if (CH.code !== c || !CH.data) loadChip(c); else renderChip();
  }
  function bindQuotePage() {
    $('#qt-chipbtn').onclick = openChip;
    $('#pg-chip [data-back]').onclick = () => { popPage('quote'); pollQuote(true); };
    $('#qt-star').onclick = async () => {
      if (!WL) await wlLoad();
      const c = QS.code, i = WL.watch.indexOf(c);
      if (i >= 0) WL.watch.splice(i, 1); else WL.watch.unshift(c);
      $('#qt-star').classList.toggle('on', i < 0);
      try { await wlSave(); toast(i < 0 ? '已加入「' + WL.lists[WL.cur].n + '」' : '已從「' + WL.lists[WL.cur].n + '」移除'); loaded.watch = false; } catch (e) { toast(errMsg(e)); }
    };
    $('#qt-bell').onclick = () => { const e = $('#qt-al'); if (e) e.scrollIntoView({behavior: 'smooth', block: 'center'}); };
  }

  // ======================================================================
  // 快速選股（只在 iPhone App；market.js 在網頁版一開始就 return）
  // 朱家泓三買點：底部型態突破／多頭盤整突破／回後買上漲。
  // 結果由 GitHub Actions 收盤後預先算好存 data/screener.json，App 只讀取與排序。
  // ======================================================================
  let SC = null, scAt = 0, scKind = 'all', scSort = 'score', scFrom = false;
  const SC_KIND = {breakout: '突破盤整', pullback: '回後買上漲', bottom: '底部突破', limitup: '漲停續強', gap: '跳空缺口', bias: '負乖離反彈'};
  function bindScreener() {
    const style = document.createElement('style');
    style.textContent = '#pg-screener{--up:#FF3B30;--dn:#30C158}' +
      '.sc-entry{width:100%;display:flex;align-items:center;gap:12px;text-align:left;border:0;color:var(--tx);padding:14px 16px}' +
      '.sc-entry .ic{width:40px;height:40px;border-radius:13px;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb,var(--up) 16%,transparent);color:var(--up);flex-shrink:0}' +
      '.sc-entry b{font-size:16px}.sc-entry .sub2{font-size:13px;color:var(--mut);line-height:1.45}.sc-entry .go{margin-left:auto;color:var(--mut);font-size:22px}' +
      '.sc-tabs{display:flex;gap:6px;overflow-x:auto;padding-bottom:2px;-webkit-overflow-scrolling:touch}.sc-tabs button{flex:0 0 auto;height:38px;padding:0 12px;border-radius:12px;border:1px solid var(--line);background:transparent;color:var(--mut);font-size:13px;padding:0 2px}.sc-tabs button.on{background:var(--tx);color:var(--bg);border-color:var(--tx);font-weight:700}' +
      '.sc-row{display:flex;gap:12px;padding:14px 0;border-top:1px solid var(--line);cursor:pointer}.sc-row:first-child{border-top:0}' +
      '.sc-score{width:44px;height:44px;border-radius:14px;flex-shrink:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:color-mix(in srgb,var(--up) 15%,transparent);color:var(--up)}.sc-score b{font-size:17px;line-height:1}.sc-score span{font-size:10px;margin-top:2px}' +
      '.sc-main{flex:1;min-width:0;display:flex;flex-direction:column;gap:5px}.sc-top{display:flex;align-items:baseline;gap:7px;min-width:0}.sc-top b{font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.sc-stage{font-size:12px;font-weight:700;color:var(--up);white-space:nowrap}' +
      '.sc-px{margin-left:auto;text-align:right;flex-shrink:0}.sc-px b{font-size:16px}.sc-px span{display:block;font-size:12px;font-weight:700}' +
      '.sc-meta{display:flex;flex-wrap:wrap;gap:5px}.sc-meta span{font-size:12px;color:var(--mut);background:color-mix(in srgb,var(--tx) 6%,transparent);border-radius:7px;padding:2px 7px;font-variant-numeric:tabular-nums}' +
      '.sc-why{font-size:13px;color:var(--mut);line-height:1.5}.sc-add{align-self:center;width:36px;height:36px;border-radius:12px;border:1px solid var(--line);background:transparent;color:var(--tx);font-size:20px;flex-shrink:0}.sc-add.on{color:#F5C04A;border-color:#F5C04A}';
    document.head.appendChild(style);

    const entry = document.createElement('button');
    entry.className = 'card sc-entry'; entry.id = 'wq-screener'; entry.setAttribute('aria-label', '快速選股');
    entry.innerHTML = '<span class="ic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg></span>' +
      '<span class="col" style="gap:2px;min-width:0"><b>快速選股</b><span class="sub2">朱家泓三買點＋漲停續強・跳空缺口・負乖離反彈</span></span><span class="go">›</span>';
    entry.onclick = () => openPage('screener');
    $('#wq-mkt').after(entry);

    const pg = document.createElement('section');
    pg.className = 'page'; pg.id = 'pg-screener'; pg.setAttribute('aria-label', '快速選股');
    pg.innerHTML = '<div class="phead"><button class="back" id="sc-back" aria-label="返回"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg></button>' +
      '<div class="col" style="flex:1;min-width:0;gap:0"><h1>快速選股</h1><span class="lbl" id="sc-date">六種選股邏輯</span></div>' +
      '<button class="small" id="sc-rules" data-nglass>規則</button></div>' +
      '<div class="sc-tabs" id="sc-tabs"></div>' +
      '<div class="seg" style="grid-template-columns:repeat(3,minmax(0,1fr))" id="sc-sort">' +
      '<button class="on" data-s="score">分數</button><button data-s="volRatio">量比</button><button data-s="value">成交值</button></div>' +
      '<div class="card col" id="sc-list" style="gap:0;padding-top:4px;padding-bottom:4px"><div class="skel"></div></div>' +
      '<span class="note" style="padding:0 4px">收盤後更新，成交值至少 3,000 萬，處置與即將處置不選。朱家泓三買點另需紅K實體大於 2%、量大於昨日 1.3 倍；漲停續強／跳空缺口／負乖離反彈經 2021–2026 回測驗證，停損 -7%、持有 5–10 天，隔日跳空大於 5% 不追。底部型態是程式近似辨識，點進個股看K線確認後再決定，不構成投資建議。</span>';
    $('#pg-quote').before(pg);
    $('#sc-back').onclick = () => closePage();
    $('#sc-rules').onclick = () => openSheet('<h2>六種選股邏輯</h2><div class="col" style="gap:10px;font-size:15px;line-height:1.6">' +
      '<div><b>突破盤整</b><br>多頭初升或第二波後盤整，收盤突破20日頸線；月線向上、均線多排、週線站上週MA20加分。高檔突破只宜短線。</div>' +
      '<div><b>回後買上漲</b><br>多頭回檔不破前低，止跌後放量紅K站上月線；回檔越淺分數越高。</div>' +
      '<div><b>底部突破</b><br>底部整理後突破40日頸線並站上月線；型態由程式近似辨識，不硬分頭肩底、N字底等名稱。</div>' +
      '<div><b>漲停續強</b><br>今日漲停，隔日開盤買（跳空大於 5% 不追）。回測 2021–2026 持有 5 天平均 +1.27%、勝率 46.8%，是 20 種常見邏輯裡最穩的。</div>' +
      '<div><b>跳空缺口</b><br>向上跳空 1% 以上且當天不回補。回測持有 10 天平均 +1.20%、勝率 44.6%。</div>' +
      '<div><b>負乖離反彈</b><br>跌破月線 8% 以上後轉紅，RSI 低於 35 標示超賣。回測持有 10 天平均 +0.97%、勝率 47.4%。</div>' +
      '<div><b>共同規則</b><br>朱家泓三買點需紅K實體大於 2%、量大於昨日 1.3 倍，停損守訊號K低點下方；回測三邏輯停損 -7%。分數只用來排序，不是勝率。</div></div>');
    $('#sc-tabs').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b) return; scKind = b.dataset.k; renderScreener(); });
    $('#sc-sort').addEventListener('click', e => {
      const b = e.target.closest('[data-s]'); if (!b) return; scSort = b.dataset.s;
      $$('#sc-sort button').forEach(x => x.classList.toggle('on', x === b)); renderScreener();
    });
    $('#sc-list').addEventListener('click', async e => {
      const row = e.target.closest('[data-c]'); if (!row) return;
      const c = row.dataset.c;
      if (e.target.closest('[data-add]')) {
        if (!WL) await wlLoad();
        if (WL.watch.indexOf(c) < 0) { WL.watch.unshift(c); await wlSave(); toast('已加入「' + WL.lists[WL.cur].n + '」'); loaded.watch = false; renderScreener(); }
        return;
      }
      scFrom = true; openQuote(c);
    });
    // 從選股結果進個股頁時，返回要回到選股清單，不要直接回看盤
    $('#pg-quote [data-back]').onclick = () => { if (scFrom) { scFrom = false; popPage('screener'); } else closePage(); };
  }
  async function loadScreener() {
    if (!SC || Date.now() - scAt > 30 * 60000) {
      $('#sc-list').innerHTML = '<div class="skel"></div>';
      try {
        if (DEMO) {
          SC = {date: twDay(), counts: {all: 6, breakout: 1, pullback: 1, bottom: 1, limitup: 1, gap: 1, bias: 1}, items: [
            {code: '2330', name: '台積電', market: '上市', kind: 'breakout', stage: '初升後盤整', score: 88, close: 2125, gain: 1.67, body: 2.4, volRatio: 1.8, value: 8500, stop: 2050, target: 2300, risk: 3.66, reward: 8.24, flag: '', reasons: ['突破20日盤整頸線', '均線多頭排列', '週線站上週MA20']},
            {code: '2317', name: '鴻海', market: '上市', kind: 'pullback', stage: '淺回檔', score: 82, close: 230, gain: 2.2, body: 2.8, volRatio: 1.6, value: 3200, stop: 222, target: 245, risk: 3.6, reward: 6.5, flag: '', reasons: ['多頭回檔不破前低', '回檔約30%後轉強', '站上月線']},
            {code: '2603', name: '長榮', market: '上市', kind: 'bottom', stage: '底部突破', score: 76, close: 180, gain: 3.1, body: 3.4, volRatio: 2.1, value: 1800, stop: 172, target: 205, risk: 4.65, reward: 13.9, flag: '', reasons: ['突破40日底部頸線', '站上月線', '底部至少兩次低點支撐']},
            {code: '2454', name: '聯發科', market: '上市', kind: 'limitup', stage: '漲停續強', score: 90, close: 1500, gain: 9.9, body: 9.5, volRatio: 2.4, value: 9000, stop: 1395, target: null, risk: 7.53, reward: null, flag: '', reasons: ['今日漲停', '回測持有5天平均+1.27%、勝率46.8%', '隔日跳空>5%不追']},
            {code: '2382', name: '廣達', market: '上市', kind: 'gap', stage: '跳空缺口', score: 80, close: 300, gain: 4.2, body: 2.1, volRatio: 1.9, value: 4500, stop: 279, target: null, risk: 7.53, reward: null, flag: '', reasons: ['向上跳空2.3%未回補', '回測持有10天平均+1.20%、勝率44.6%']},
            {code: '2308', name: '台達電', market: '上市', kind: 'bias', stage: '超賣反彈', score: 78, close: 380, gain: 1.6, body: 1.8, volRatio: 1.4, value: 2600, stop: 353.4, target: 420, risk: 7.53, reward: 10.5, flag: '', reasons: ['負乖離-9.5%後轉紅', 'RSI 31', '回測持有10天平均+0.97%、勝率47.4%']}]};
        } else {
          const r = await fetch('data/screener.json?v=' + twDay() + '-' + Math.floor(Date.now() / 1800000), {cache: 'no-cache'});
          if (!r.ok) throw new Error('選股資料還沒產生');
          SC = await r.json();
        }
        scAt = Date.now();
      } catch (e) {
        $('#sc-list').innerHTML = '<div class="empty">選股資料還沒產生，收盤後更新再看</div>';
        $('#sc-tabs').innerHTML = ''; return;
      }
    }
    if (!WL) wlLoad().then(renderScreener).catch(() => {});
    renderScreener();
  }
  function renderScreener() {
    if (!SC) return;
    const counts = SC.counts || {};
    $('#sc-date').textContent = (SC.date || '') + ' 收盤・共 ' + (counts.all || 0) + ' 檔符合';
    $('#sc-tabs').innerHTML = [['all', '全部'], ['breakout', '突破盤整'], ['pullback', '回後買上漲'], ['bottom', '底部突破'], ['limitup', '漲停續強'], ['gap', '跳空缺口'], ['bias', '負乖離反彈']]
      .map(([k, n]) => '<button data-k="' + k + '"' + (scKind === k ? ' class="on"' : '') + '>' + n + ' ' + (counts[k] || 0) + '</button>').join('');
    let items = (SC.items || []).filter(x => scKind === 'all' || x.kind === scKind);
    if (scKind === 'all') { const seen = {}; items = items.filter(x => seen[x.code] ? false : (seen[x.code] = 1)); }
    items = items.slice().sort((a, b) => (b[scSort] || 0) - (a[scSort] || 0) || b.score - a.score);
    if (!items.length) { $('#sc-list').innerHTML = '<div class="empty">這個買點今天沒有符合的股票</div>'; return; }
    $('#sc-list').innerHTML = items.map(x => {
      const inList = WL && WL.watch.indexOf(x.code) >= 0;
      return '<div class="sc-row" data-c="' + esc(x.code) + '">' +
        '<span class="sc-score"><b>' + x.score + '</b><span>分</span></span>' +
        '<span class="sc-main"><span class="sc-top"><b>' + esc(x.name) + '</b><span class="lbl">' + esc(x.code) + '</span>' +
        '<span class="sc-stage">' + esc(SC_KIND[x.kind] || x.kind) + '・' + esc(x.stage) + (x.flag ? '・' + esc(x.flag) : '') + '</span>' +
        '<span class="sc-px"><b>' + f2(x.close) + '</b><span class="' + cl(x.gain) + '">' + (x.gain >= 0 ? '+' : '') + x.gain + '%</span></span></span>' +
        '<span class="sc-meta"><span>實體 ' + x.body + '%</span><span>量比 ' + x.volRatio + ' 倍</span><span>成交值 ' + x.value + ' 百萬</span>' +
        '<span>停損 ' + f2(x.stop) + '（-' + x.risk + '%）</span>' + (x.target ? '<span>目標 ' + f2(x.target) + (x.reward !== null ? '（+' + x.reward + '%）' : '') + '</span>' : '') + '</span>' +
        '<span class="sc-why">' + esc((x.reasons || []).join('・')) + '</span></span>' +
        '<button class="sc-add' + (inList ? ' on' : '') + '" data-add aria-label="加入自選股">' + (inList ? '★' : '+') + '</button></div>';
    }).join('');
  }

  // ======================================================================
  // 示範資料（假的報價，示範模式和預覽用）
  // ======================================================================
  function rng(seed) { let s = 0; for (const ch of String(seed)) s = (s * 31 + ch.charCodeAt(0)) >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  const tick = p => p < 10 ? 0.01 : p < 50 ? 0.05 : p < 100 ? 0.1 : p < 500 ? 0.5 : p < 1000 ? 1 : 5;
  const rt = p => { const t = tick(p); return Math.round(p / t) * t; };
  const MOCK = {};
  function mockBase(c) { if (c === '^TWII') return 28500; if (c === '^TWOII') return 265; return (info(c)[3] || 100); }
  function mockDaily(c) {
    if (MOCK['d' + c]) return MOCK['d' + c];
    const r = rng(c + 'd'), t = [], o = [], h = [], l = [], cc = [], v = [];
    let p = mockBase(c) * 0.62;
    const d = new Date(); d.setUTCHours(1, 0, 0, 0); d.setUTCDate(d.getUTCDate() - 760);
    for (let i = 0; i < 760; i++) {
      d.setUTCDate(d.getUTCDate() + 1); const wd = d.getUTCDay(); if (wd === 0 || wd === 6) continue;
      const op = rt(p * (1 + (r() - 0.5) * 0.01)), ch = (r() - 0.48) * 0.045, cp = rt(op * (1 + ch));
      t.push(d.getTime() / 1000); o.push(op); cc.push(cp); h.push(rt(Math.max(op, cp) * (1 + r() * 0.012))); l.push(rt(Math.min(op, cp) * (1 - r() * 0.012))); v.push(Math.round((2000 + r() * 30000) * 1000));
      p = cp;
    }
    const k = mockBase(c) / p; [o, h, l, cc].forEach(a => a.forEach((x, i) => a[i] = rt(x * k)));
    return (MOCK['d' + c] = {t, o, h, l, c: cc, v});
  }
  function mockIntra(c) {
    if (MOCK['m' + c]) return MOCK['m' + c];
    const D = mockDaily(c), y = D.c[D.c.length - 2], r = rng(c + 'm' + twDay() + 'x'), t = [], o = [], h = [], l = [], cc = [], v = [];
    const now = twNow(), lim = phase() === 'open' ? (now.getHours() - 9) * 60 + now.getMinutes() : 270;
    const day0 = new Date(); day0.setUTCHours(1, 0, 0, 0);
    let p = y * (1 + (r() - 0.5) * 0.01);
    for (let m = 0; m <= Math.max(5, lim); m++) {
      const op = p; p = p * (1 + (r() - 0.495) * 0.004);
      t.push(day0.getTime() / 1000 + m * 60); o.push(rt(op)); cc.push(rt(p)); h.push(rt(Math.max(op, p))); l.push(rt(Math.min(op, p))); v.push(Math.round((m === 0 ? 800 : 20 + r() * 300) * 1000));
    }
    return (MOCK['m' + c] = {t, o, h, l, c: cc, v, y: y});
  }
  function agg(D, keyf) {
    const out = {t: [], o: [], h: [], l: [], c: [], v: []}; let cur = null;
    D.t.forEach((ts, i) => { const k = keyf(new Date(ts * 1000)); if (k !== cur) { cur = k; out.t.push(ts); out.o.push(D.o[i]); out.h.push(D.h[i]); out.l.push(D.l[i]); out.c.push(D.c[i]); out.v.push(D.v[i]); } else { const j = out.t.length - 1; out.h[j] = Math.max(out.h[j], D.h[i]); out.l[j] = Math.min(out.l[j], D.l[i]); out.c[j] = D.c[i]; out.v[j] += D.v[i]; } });
    return out;
  }
  function mock(path) {
    const u = new URL('http://x' + path), P = u.pathname;
    const codeOfSym = s => s.replace(/\.TWO?$/, '');
    if (P === '/q') { const q = {}; (u.searchParams.get('c') || '').split(',').filter(Boolean).forEach(c => { const m = mockIntra(c); q[c] = {p: m.c[m.c.length - 1], y: m.y, n: info(c)[1], t: '13:30:00'}; }); return {q: q}; }
    if (P === '/s') {
      const q = {}; (u.searchParams.get('s') || '').split(',').filter(Boolean).forEach(s => { const m = mockIntra(codeOfSym(s)); const c5 = m.c.filter((_, i) => i % 5 === 0);
        q[s] = {p: m.c[m.c.length - 1], y: m.y, h: Math.max(...m.h), l: Math.min(...m.l), v: m.v.reduce((a, b) => a + b, 0), at: m.t[m.t.length - 1], ts: [], c: c5}; });
      return {q: q};
    }
    if (P === '/k') {
      const c = codeOfSym(u.searchParams.get('s')), iv = u.searchParams.get('i');
      if (iv === '1m') return Object.assign({i: iv}, mockIntra(c));
      const D0 = mockDaily(c), M = mockIntra(c), D = {}; Object.keys(D0).forEach(k => D[k] = D0[k].slice());
      const n0 = D.c.length - 1; D.o[n0] = M.o[0]; D.c[n0] = M.c[M.c.length - 1]; D.h[n0] = Math.max(...M.h); D.l[n0] = Math.min(...M.l);
      if (iv === '5m') { const r = rng(c + '5'), out = {t: [], o: [], h: [], l: [], c: [], v: []}; const n = D.c.length; for (let d = n - 5; d < n; d++) { let p = D.o[d]; for (let j = 0; j < 54; j++) { const op = p; p = j === 53 ? D.c[d] : rt(p * (1 + (r() - 0.5) * 0.006)); out.t.push(D.t[d] + j * 300); out.o.push(op); out.c.push(p); out.h.push(rt(Math.max(op, p) * 1.001)); out.l.push(rt(Math.min(op, p) * 0.999)); out.v.push(Math.round(D.v[d] / 54)); } } return Object.assign({i: iv}, out); }
      if (iv === '1wk') return Object.assign({i: iv}, agg(D, d => { const x = new Date(d); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return x.toISOString().slice(0, 10); }));
      if (iv === '1mo') return Object.assign({i: iv}, agg(D, d => d.toISOString().slice(0, 7)));
      return Object.assign({i: iv}, D);
    }
    if (P === '/fq') {
      const m = mockIntra('^TWII'), sp = m.c[m.c.length - 1], mk = (id, n, k2) => ({id: id, n: n, p: Math.round(sp * k2), y: Math.round(m.y * k2), o: Math.round(m.o[0] * k2), h: Math.round(Math.max(...m.h) * k2), l: Math.round(Math.min(...m.l) * k2), v: 98000, d: '', t: '134500'});
      return {spot: {id: 'TXF-S', n: '臺指現貨', p: sp, y: m.y}, day: mk('TXF-D', '台指期近一・日盤', 0.994), night: mk('TXF-N', '台指期近一・夜盤', 0.991)};
    }
    if (P === '/fk') {
      const id = u.searchParams.get('id'), night = /-N$/.test(id), m = mockIntra('^TWII'), r = rng(id), n = night ? 841 : 301, st = night ? 900 : 525, out = {s: night ? {Start: '1500', End: '0500'} : {Start: '0845', End: '1345'}, y: Math.round(m.y * 0.993), t: [], o: [], h: [], l: [], c: [], v: []};
      let p = out.y;
      for (let i = 0; i < n; i++) { const mm = (st + i) % 1440, o = p; p = Math.round(p * (1 + (r() - 0.5) * 0.0016)); out.t.push(p2(Math.floor(mm / 60)) + p2(mm % 60) + '00'); out.o.push(o); out.c.push(p); out.h.push(Math.max(o, p) + 3); out.l.push(Math.min(o, p) - 3); out.v.push(Math.round(50 + r() * 400)); }
      return out;
    }
    if (P === '/d') {
      const c = u.searchParams.get('c'), m = mockIntra(c), p = m.c[m.c.length - 1], t = tick(p), r = rng(c + 'b');
      return {c: c, n: info(c)[1], p: p, y: m.y, o: m.o[0], h: Math.max(...m.h), l: Math.min(...m.l), v: Math.round(m.v.reduce((a, b) => a + b, 0) / 1000), u: rt(m.y * 1.1), w: rt(m.y * 0.9), t: '13:30:00',
        a: [1, 2, 3, 4, 5].map(i => [rt(p + t * i), Math.round(20 + r() * 400)]), b: [0, 1, 2, 3, 4].map(i => [rt(p - t * i), Math.round(20 + r() * 400)])};
    }
    return {};
  }

  // ---------- 掛上 ----------
  loaders.watch = loadWatch;
  pageLoaders.quote = loadQuote;
  pageLoaders.watchedit = loadEdit;
  pageLoaders.screener = loadScreener;
  bindWatch(); bindQuotePage(); bindScreener();
  // 持股、已實現點個股：打開看盤頁
  window.zqOpenStock = (code) => openQuote(code);
})();
