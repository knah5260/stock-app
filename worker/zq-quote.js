// 韭菜紀錄 盤中報價中轉站（Cloudflare Worker）
// App 送 /q?c=2330,0050,... 進來，這裡去 Yahoo 股市拿即時成交價（幾秒內更新），整理成精簡的 JSON 回傳。
// Yahoo 拿不到時，改用證交所「基本市況報導」（約每分鐘才更新一次）。
// 同一組股票 2.5 秒內只會問證交所一次；只接受韭菜紀錄網站（和本機測試）來的請求。

const SITES = ['https://knah5260.github.io'];
const LOCAL = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const MIS = 'https://mis.twse.com.tw/stock/';
const TTL = 2500;   // App 每 5 秒問一次，快取要比 5 秒短，才不會每隔一次拿到舊的

const memo = new Map();   // 股票組合 → {at, body}
let cookie = '';

async function getCookie() {
  const r = await fetch(MIS + 'index.jsp', {headers: {'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'zh-TW'}});
  const sc = r.headers.get('set-cookie') || '';
  cookie = sc.split(/,(?=\s*\w+=)/).map(s => s.split(';')[0].trim()).filter(Boolean).join('; ');
}

async function ask(channels) {
  const u = MIS + 'api/getStockInfo.jsp?json=1&delay=0&ex_ch=' + encodeURIComponent(channels) + '&_=' + Date.now();
  const r = await fetch(u, {headers: {'User-Agent': 'Mozilla/5.0', 'Referer': MIS + 'index.jsp', 'Accept': 'application/json', ...(cookie ? {Cookie: cookie} : {})}});
  if (!r.ok) throw new Error('mis ' + r.status);
  return r.json();
}

const num = s => { const v = parseFloat(s); return isFinite(v) && v > 0 ? v : null; };
const first = s => num(String(s || '').split('_')[0]);

const YH = 'https://tw.stock.yahoo.com/_td-stock/api/resource/StockServices.stockList;symbols=';
const twParts = iso => {   // UTC 時間 → 台灣的 YYYYMMDD、HH:MM:SS
  const t = new Date(new Date(iso).getTime() + 8 * 3600e3).toISOString();
  return [t.slice(0, 10).replace(/-/g, ''), t.slice(11, 19)];
};
async function yahoo(codes) {
  const out = {d: '', t: '', q: {}, src: 'yahoo'};
  // 上市用 .TW、上櫃用 .TWO；不知道是哪一種，兩種都問，Yahoo 只會回有的那個
  for (let i = 0; i < codes.length; i += 20) {
    const part = codes.slice(i, i + 20);
    const r = await fetch(YH + encodeURIComponent(part.flatMap(c => [c + '.TW', c + '.TWO']).join(',')) + '?lang=zh-Hant-TW&region=TW&_=' + Date.now(),
      {headers: {'User-Agent': 'Mozilla/5.0', 'Accept': 'application/json', 'Referer': 'https://tw.stock.yahoo.com/'}});
    if (!r.ok) throw new Error('yahoo ' + r.status);
    const j = await r.json();
    (Array.isArray(j) ? j : j.data || []).forEach(x => {
      const c = String(x.systexId || String(x.symbol || '').split('.')[0]).toUpperCase();
      const p = x.price && num(x.price.raw);
      if (!c || !p) return;
      const [d, t] = x.regularMarketTime ? twParts(x.regularMarketTime) : ['', ''];
      const rw = k => x[k] && num(x[k].raw);
      out.q[c] = {p: p, y: rw('regularMarketPreviousClose'), n: x.symbolName || '', t: t, o: rw('regularMarketOpen'), h: rw('regularMarketDayHigh'), l: rw('regularMarketDayLow')};
      if (d > out.d) out.d = d;
      if (d === out.d && t > out.t) out.t = t;
    });
  }
  if (!Object.keys(out.q).length) throw new Error('yahoo empty');
  return out;
}

async function quotes(codes) {
  let out;
  try { out = await yahoo(codes); } catch (e) { return mis(codes); }
  // Yahoo 沒回的（例如剛上市、興櫃）再問證交所補上
  const miss = codes.filter(c => !out.q[c]);
  if (miss.length) { try { const m = await mis(miss); Object.assign(out.q, m.q); } catch (e) {} }
  return out;
}

async function mis(codes) {
  const out = {d: '', t: '', q: {}, src: 'mis'};
  for (let i = 0; i < codes.length; i += 25) {
    const part = codes.slice(i, i + 25);
    const ch = part.flatMap(c => ['tse_' + c + '.tw', 'otc_' + c + '.tw']).join('|');
    let j;
    try { j = await ask(ch); } catch (e) { j = null; }
    if (!j || j.rtcode !== '0000') { await getCookie(); j = await ask(ch); }
    (j.msgArray || []).forEach(m => {
      const c = String(m.c || '').toUpperCase();
      if (!c) return;
      // 成交價；z 常常是「-」，這時用 trade 裡最近一筆成交價，再不行用最佳買價、最佳賣價
      const p = num(m.z) || (m.trade && num(m.trade.z)) || num(m.pz) || first(m.b) || first(m.a);
      out.q[c] = {p: p, y: num(m.y), n: m.n || '', t: m.t || ''};
      if ((m.d || '') > out.d) out.d = m.d || '';
      if ((m.t || '') > out.t) out.t = m.t || '';
    });
  }
  return out;
}

// ---------- 看盤用 ----------
// /s?s=2330.TW,6488.TWO,^TWII   自選股清單：現價、昨收、高低量，加上當天每 5 分鐘的走勢（小圖用）
// /k?s=2330.TW&i=1m|5m|1d|1wk|1mo   線圖：開高低收量
// /d?c=2330&m=tse|otc   個股即時：最佳五檔、開高低、漲跌停（證交所基本市況）
const YQ = 'https://query1.finance.yahoo.com/';
const UA = {'User-Agent': 'Mozilla/5.0', 'Accept': 'application/json'};
const SYM = /^(\^[A-Z0-9]{2,8}|[0-9A-Z]{4,7}\.(TW|TWO))$/;
const rd = v => v === null || v === undefined ? null : Math.round(v * 100) / 100;
const cGet = (k, ttl) => { const h = memo.get(k); return h && Date.now() - h.at < ttl ? h.body : null; };
const cSet = (k, body) => { memo.set(k, {at: Date.now(), body: body}); if (memo.size > 300) memo.delete(memo.keys().next().value); };

async function spark(syms) {
  const out = {q: {}};
  // 櫃買指數 Yahoo 沒有，改問證交所基本市況（只有現價、昨收、高低，沒有走勢）
  if (syms.indexOf('^TWOII') >= 0) {
    syms = syms.filter(x => x !== '^TWOII');
    try {
      let j; try { j = await ask('otc_o00.tw'); } catch (e) { j = null; }
      if (!j || j.rtcode !== '0000') { await getCookie(); j = await ask('otc_o00.tw'); }
      const m = (j.msgArray || [])[0];
      if (m) out.q['^TWOII'] = {p: rd(num(m.z) || num(m.pz)), y: rd(num(m.y)), h: rd(num(m.h)), l: rd(num(m.l)), v: 0, at: 0, ts: [], c: []};
    } catch (e) {}
  }
  for (let i = 0; i < syms.length; i += 20) {
    const part = syms.slice(i, i + 20);
    const r = await fetch(YQ + 'v7/finance/spark?symbols=' + encodeURIComponent(part.join(',')) + '&range=1d&interval=5m', {headers: UA});
    if (!r.ok) throw new Error('spark ' + r.status);
    const j = await r.json();
    ((j.spark || {}).result || []).forEach(x => {
      const s = x.response && x.response[0]; if (!s) return;
      const m = s.meta || {}, c = (s.indicators && s.indicators.quote && s.indicators.quote[0] && s.indicators.quote[0].close) || [];
      out.q[x.symbol] = {p: rd(m.regularMarketPrice), y: rd(m.chartPreviousClose ?? m.previousClose), h: rd(m.regularMarketDayHigh), l: rd(m.regularMarketDayLow),
        v: m.regularMarketVolume || 0, at: m.regularMarketTime || 0, ts: s.timestamp || [], c: c.map(rd)};
    });
  }
  return out;
}
async function chart(sym, iv) {
  const R = {'1m': '1d', '5m': '5d', '1d': '2y', '1wk': '10y', '1mo': 'max'}[iv];
  const r = await fetch(YQ + 'v8/finance/chart/' + encodeURIComponent(sym) + '?interval=' + iv + '&range=' + R, {headers: UA});
  if (!r.ok) throw new Error('chart ' + r.status);
  const j = await r.json();
  const x = j.chart && j.chart.result && j.chart.result[0];
  if (!x) throw new Error('no data');
  const q = x.indicators.quote[0] || {}, m = x.meta || {};
  const out = {s: sym, i: iv, y: rd(m.chartPreviousClose ?? m.previousClose), p: rd(m.regularMarketPrice), at: m.regularMarketTime || 0, t: [], o: [], h: [], l: [], c: [], v: []};
  (x.timestamp || []).forEach((ts, i) => {
    if (q.close[i] === null || q.close[i] === undefined || q.open[i] === null || q.open[i] === undefined) return;
    out.t.push(ts); out.o.push(rd(q.open[i])); out.h.push(rd(q.high[i])); out.l.push(rd(q.low[i])); out.c.push(rd(q.close[i])); out.v.push(q.volume[i] || 0);
  });
  return out;
}
// 個股即時：先問證交所（有五檔）；證交所掛掉時改用 Yahoo 的即時價（沒有五檔）
async function detail(code, mk) {
  try { return await detailMis(code, mk); } catch (e) {
    const y = await yahoo([code]), q = y.q[code];
    if (!q || !q.p) throw e;
    const t = y.t || '', d = y.d || '';
    return {c: code, n: q.n, ex: mk || '', d: d, t: t, p: q.p, y: q.y, o: q.o || null, h: q.h || null, l: q.l || null, v: 0, u: null, w: null, a: [], b: [], src: 'yahoo'};
  }
}
async function detailMis(code, mk) {
  const ch = (mk ? [mk] : ['tse', 'otc']).map(x => x + '_' + code + '.tw').join('|');
  let j;
  try { j = await ask(ch); } catch (e) { j = null; }
  if (!j || j.rtcode !== '0000') { await getCookie(); j = await ask(ch); }
  const m = (j.msgArray || []).find(x => x.c);
  if (!m) throw new Error('not found');
  const lv = (p, q) => { const a = String(p || '').split('_'), b = String(q || '').split('_'); return a.map((x, i) => [num(x), +b[i] || 0]).filter(x => x[0]); };
  return {c: m.c, n: m.n, ex: m.ex, d: m.d, t: m.t, p: num(m.z) || (m.trade && num(m.trade.z)) || num(m.pz), y: num(m.y), o: num(m.o), h: num(m.h), l: num(m.l),
    v: +m.v || 0, u: num(m.u), w: num(m.w), a: lv(m.a, m.f), b: lv(m.b, m.g)};
}

// ---- 台指期近一（Yahoo 股市；期交所網站擋雲端主機）：一個交易日＝前一天 15:00 夜盤＋當天 8:45 日盤 ----
const YTW = 'https://tw.stock.yahoo.com/_td-stock/api/resource/';
const YH_H = {'User-Agent': 'Mozilla/5.0', 'Accept': 'application/json', 'Referer': 'https://tw.stock.yahoo.com/'};
const twHMS = ts => new Date(ts * 1000 + 8 * 3600e3).toISOString().slice(11, 19).replace(/:/g, '');
async function futRaw() {
  const k = 'fraw', hit = cGet(k, 15000); if (hit) return JSON.parse(hit);
  const u = YTW + 'FinanceChartService.ApacLibraCharts;symbols=' + encodeURIComponent('["WTX&"]') + ';type=tick?lang=zh-Hant-TW&region=TW&_=' + Date.now();
  const r = await fetch(u, {headers: YH_H}); if (!r.ok) throw new Error('yahoo fut ' + r.status);
  const j = await r.json(), c = j[0] && j[0].chart; if (!c) throw new Error('no futures data');
  const q = c.indicators.quote[0], y = rd(c.meta.previousClose ?? c.meta.chartPreviousClose);
  const ses = {N: {t: [], o: [], h: [], l: [], c: [], v: []}, D: {t: [], o: [], h: [], l: [], c: [], v: []}};
  (c.timestamp || []).forEach((ts, i) => {
    if (q.close[i] === null || q.close[i] === undefined) return;
    const hms = twHMS(ts), m = +hms.slice(0, 2) * 60 + +hms.slice(2, 4), S = m >= 900 || m <= 300 ? ses.N : m >= 525 && m <= 825 ? ses.D : null; if (!S) return;
    S.t.push(hms); S.o.push(rd(q.open[i] ?? q.close[i])); S.h.push(rd(q.high[i] ?? q.close[i])); S.l.push(rd(q.low[i] ?? q.close[i])); S.c.push(rd(q.close[i])); S.v.push(q.volume[i] || 0);
  });
  const out = {n: c.meta.name || '台指期近一', y: y, p: rd(c.meta.regularMarketPrice), at: c.meta.regularMarketTime || 0, ses: ses};
  cSet(k, JSON.stringify(out));
  return out;
}
const sesQ = (R, key) => { const S = R.ses[key]; if (!S.c.length) return null; return {id: 'TXF-' + key, n: R.n + (key === 'N' ? '・夜盤' : '・日盤'), p: S.c[S.c.length - 1], y: R.y, o: S.o[0], h: Math.max(...S.h), l: Math.min(...S.l), v: S.v.reduce((a, b) => a + b, 0), t: S.t[S.t.length - 1]}; };
async function futQuote() {
  const [R, sp] = await Promise.all([futRaw(), fetch(YTW + 'StockServices.stockList;symbols=' + encodeURIComponent('^TWII') + '?lang=zh-Hant-TW&region=TW&_=' + Date.now(), {headers: YH_H}).then(r => r.json()).catch(() => null)]);
  const x = sp && (Array.isArray(sp) ? sp : sp.data || [])[0];
  const D = sesQ(R, 'D'), N = sesQ(R, 'N');
  return {spot: x ? {p: num(x.price && x.price.raw), y: num(x.regularMarketPreviousClose && x.regularMarketPreviousClose.raw)} : null, day: D, night: N};
}
async function futChart(id) {
  const R = await futRaw(), key = id.slice(-1), S = R.ses[key];
  return Object.assign({id: id, n: R.n, s: key === 'N' ? {Start: '1500', End: '0500'} : {Start: '0845', End: '1345'}, y: R.y}, S);
}

async function market(url, head) {
  const P = url.pathname;
  try {
    if (P === '/s') {
      const syms = [...new Set((url.searchParams.get('s') || '').toUpperCase().split(',').map(x => x.trim()).filter(x => SYM.test(x)))].sort().slice(0, 60);
      if (!syms.length) return new Response('{"error":"no symbols"}', {status: 400, headers: head});
      const k = 's|' + syms.join(','), hit = cGet(k, 20000);
      if (hit) return new Response(hit, {headers: head});
      const body = JSON.stringify(await spark(syms)); cSet(k, body);
      return new Response(body, {headers: head});
    }
    if (P === '/k') {
      const sym = (url.searchParams.get('s') || '').toUpperCase(), iv = url.searchParams.get('i') || '1d';
      if (!SYM.test(sym) || !/^(1m|5m|1d|1wk|1mo)$/.test(iv)) return new Response('{"error":"bad params"}', {status: 400, headers: head});
      const k = 'k|' + sym + '|' + iv, hit = cGet(k, {'1m': 15000, '5m': 60000}[iv] || 300000);
      if (hit) return new Response(hit, {headers: head});
      const body = JSON.stringify(await chart(sym, iv)); cSet(k, body);
      return new Response(body, {headers: head});
    }
    if (P === '/fq') {
      const hit = cGet('fq', 2500); if (hit) return new Response(hit, {headers: head});
      const body = JSON.stringify(await futQuote()); cSet('fq', body);
      return new Response(body, {headers: head});
    }
    if (P === '/fk') {
      const id = (url.searchParams.get('id') || '').toUpperCase();
      if (!/^TXF-[DN]$/.test(id)) return new Response('{"error":"bad params"}', {status: 400, headers: head});
      const body = JSON.stringify(await futChart(id));
      return new Response(body, {headers: head});
    }
    if (P === '/d') {
      const code = (url.searchParams.get('c') || '').toUpperCase(), mk = url.searchParams.get('m') || '';
      if (!/^[0-9A-Z]{4,7}$/.test(code) || (mk && !/^(tse|otc)$/.test(mk))) return new Response('{"error":"bad params"}', {status: 400, headers: head});
      const k = 'd|' + code + '|' + mk, hit = cGet(k, TTL);
      if (hit) return new Response(hit, {headers: head});
      const body = JSON.stringify(await detail(code, mk)); cSet(k, body);
      return new Response(body, {headers: head});
    }
  } catch (e) {
    return new Response(JSON.stringify({error: String(e && e.message || e)}), {status: 502, headers: head});
  }
  return null;
}

// ---------- Apple Watch／捷徑用：/w?h=代號-股數-成本_代號-股數-成本… → 純文字摘要 ----------
// 持股是 App 產生網址時放進去的，這裡不存任何東西，只抓即時價格算市值和損益
const fmt = n => (n < 0 ? '-' : '') + Math.abs(Math.round(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const sg = n => (n > 0 ? '+' : '') + fmt(n);
const pc = r => (r > 0 ? '+' : '') + (r * 100).toFixed(2) + '%';
async function watch(url) {
  const head = {'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*'};
  const hold = (url.searchParams.get('h') || '').split('_').map(x => x.split('-')).filter(x => /^[0-9A-Z]{4,7}$/i.test(x[0]) && +x[1] > 0)
    .map(x => ({c: x[0].toUpperCase(), u: +x[1], cost: +x[2] || 0})).slice(0, 60);
  if (!hold.length) return new Response('網址裡沒有持股資料，請在韭菜紀錄 App 重新產生捷徑網址', {status: 400, headers: head});
  let q;
  try { q = await quotes([...new Set(hold.map(h => h.c))]); } catch (e) { return new Response('暫時抓不到報價，請稍後再試', {status: 502, headers: head}); }
  let mv = 0, cost = 0, day = 0, prev = 0, pl = 0;
  const lines = [];
  hold.forEach(h => {
    const x = q.q[h.c]; if (!x || !x.p) return;
    const v = x.p * h.u, fee = Math.max(20, Math.floor(v * 0.001425));
    const tax = /^00\d+B$/.test(h.c) ? 0 : Math.floor(v * (h.c[0] === '0' ? 0.001 : 0.003));
    mv += v; cost += h.cost; pl += v - fee - tax - h.cost;
    if (x.y) { day += (x.p - x.y) * h.u; prev += x.y * h.u; }
    lines.push({c: h.c, n: x.n || h.c, p: x.p, y: x.y || null, r: x.y ? x.p / x.y - 1 : 0, v: v, u: h.u, d: x.y ? (x.p - x.y) * h.u : 0, pl: v - fee - tax - h.cost, cost: h.cost});
  });
  const today = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10).replace(/-/g, '');
  const when = q.d === today ? (q.t >= '13:30:00' ? '今日收盤' : '盤中 ' + q.t.slice(0, 5)) : (q.d ? q.d.slice(4, 6) + '/' + q.d.slice(6) + ' 收盤' : '');
  lines.sort((a, b) => b.v - a.v);
  // 原生 App（小工具、手錶）用 JSON
  if (url.searchParams.get('f') === 'json') return new Response(JSON.stringify({mv: Math.round(mv), cost: Math.round(cost), day: Math.round(day), dayR: prev ? day / prev : 0,
    pl: Math.round(pl), plR: cost ? pl / cost : 0, d: q.d, t: q.t, when: when, live: q.d === today && q.t < '13:30:00',
    items: lines.map(l => ({c: l.c, n: l.n, p: l.p, r: l.r, u: l.u, v: Math.round(l.v), d: Math.round(l.d), pl: Math.round(l.pl)}))}),
    {headers: Object.assign({}, head, {'Content-Type': 'application/json; charset=utf-8'})});
  const txt = ['持股市值 ' + fmt(mv),
    '今日 ' + sg(day) + (prev ? '（' + pc(day / prev) + '）' : ''),
    '未實現 ' + sg(pl) + (cost ? '（' + pc(pl / cost) + '）' : ''),
    when, ''].concat(lines.map(l => l.n + ' ' + l.p + ' ' + pc(l.r))).join('\n');
  return new Response(txt, {headers: head});
}

export default {
  async fetch(req) {
    const origin = req.headers.get('Origin') || '';
    const ok = SITES.includes(origin) || LOCAL.test(origin);
    const cors = {'Access-Control-Allow-Origin': ok ? origin : SITES[0], 'Access-Control-Allow-Methods': 'GET, OPTIONS', 'Vary': 'Origin'};
    if (req.method === 'OPTIONS') return new Response(null, {status: 204, headers: cors});
    const url = new URL(req.url);
    if (url.pathname === '/w') return watch(url);
    if (/^\/(s|k|d|fq|fk)$/.test(url.pathname)) {
      if (!ok) return new Response('forbidden', {status: 403, headers: cors});
      return market(url, {...cors, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store'});
    }
    if (url.pathname !== '/q') return new Response('韭菜紀錄 盤中報價', {headers: {...cors, 'Content-Type': 'text/plain; charset=utf-8'}});
    if (!ok) return new Response('forbidden', {status: 403, headers: cors});

    const codes = [...new Set((url.searchParams.get('c') || '').toUpperCase().split(',').map(s => s.trim()).filter(s => /^[0-9A-Z]{4,7}$/.test(s)))].sort().slice(0, 100);
    const head = {...cors, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store'};
    if (!codes.length) return new Response('{"error":"no codes"}', {status: 400, headers: head});

    const k = codes.join(',');
    const hit = memo.get(k);
    if (hit && Date.now() - hit.at < TTL) return new Response(hit.body, {headers: head});
    try {
      const body = JSON.stringify(await quotes(codes));
      memo.set(k, {at: Date.now(), body: body});
      if (memo.size > 200) memo.delete(memo.keys().next().value);
      return new Response(body, {headers: head});
    } catch (e) {
      return new Response(JSON.stringify({error: String(e && e.message || e)}), {status: 502, headers: head});
    }
  }
};
