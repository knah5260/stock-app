// 每天由 GitHub Actions 執行：抓證交所、櫃買中心的公開資料，存成 data/ 底下的 JSON 給 App 讀。
// 不需要任何金鑰。抓過的日子會記住，下次只補沒抓到的。
//   data/px/YYYY-MM.json  每月所有上市櫃股票、ETF 的每日收盤價 {d:[日期], c:{代號:[收盤或 null]}}
//   data/bench.json       加權指數、加權報酬指數、0050 含息指數（每個交易日）
//   data/symbols.json     代號表（上市、上櫃、興櫃）與最新收盤價
//   data/ca.json          除權息、分割、反分割、減資事件
//   data/state.json       抓取進度（哪些日子抓過、哪些是休市）
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const DATA = path.join(ROOT, 'data');
const START = process.env.START || '2018-01-01';            // 最早補到哪天
const BUDGET = (+process.env.BUDGET_MIN || 40) * 60e3;       // 這次最多跑多久
const T0 = Date.now();
const timeLeft = () => BUDGET - (Date.now() - T0);
const UA = {'User-Agent': 'Mozilla/5.0 (stock-app data bot; +https://github.com/knah5260/stock-app)', 'Accept': 'application/json'};

const sleep = ms => new Promise(r => setTimeout(r, ms));
const readJ = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8')); } catch (e) { return d; } };
const writeJ = (f, o) => { const p = path.join(DATA, f); fs.mkdirSync(path.dirname(p), {recursive: true}); fs.writeFileSync(p, JSON.stringify(o)); };
const num = s => { if (typeof s === 'number') return s; const v = parseFloat(String(s ?? '').replace(/,/g, '')); return isNaN(v) ? null : v; };
const roc = s => { // 115/11/24、115年11月24日、1151124 → 2026-11-24
  s = String(s).trim();
  let m = s.match(/^(\d{2,3})\D(\d{1,2})\D(\d{1,2})/) || s.match(/^(\d{3})(\d{2})(\d{2})$/);
  return m ? (+m[1] + 1911) + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0') : '';
};
const twNow = () => new Date(Date.now() + 8 * 3600e3);       // 台北時間
const TODAY = twNow().toISOString().slice(0, 10);
const HOUR = twNow().getUTCHours();
const addDays = (k, n) => { const d = new Date(k + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const ratio = (a, b) => { if (!(a > 0 && b > 0)) return null; const r = a / b, n = Math.round(r); return Math.abs(r - n) < 0.03 * n ? n : Math.round(r * 10000) / 10000; };

// ---- 連線：各網站分開限速（證交所太快會被暫時封鎖）----
const gap = {twse: 2600, tpex: 1500, other: 300}, last = {};
let twseBlocked = false;
async function getJ(url) {
  const host = /twse\.com\.tw/.test(url) && !/openapi/.test(url) ? 'twse' : /tpex\.org\.tw/.test(url) && !/openapi/.test(url) ? 'tpex' : 'other';
  if (host === 'twse' && twseBlocked) return null;
  for (let i = 0; i < 3; i++) {
    const w = (last[host] || 0) + gap[host] - Date.now();
    if (w > 0) await sleep(w);
    last[host] = Date.now();
    try {
      const r = await fetch(url, {headers: UA, signal: AbortSignal.timeout(30000)});
      const t = await r.text();
      if (r.ok && /^\s*[\[{]/.test(t)) return JSON.parse(t);
      if (host === 'twse' && /<html/i.test(t)) { console.log('證交所回傳網頁（可能限流），等一下再試'); await sleep(20000 * (i + 1)); continue; }
      console.log('HTTP', r.status, url);
    } catch (e) { console.log('失敗', url, String(e.message || e)); }
    await sleep(4000 * (i + 1));
  }
  if (host === 'twse') { twseBlocked = true; console.log('證交所連續失敗，這次先停止抓證交所'); }
  return null;
}

// ---- 每日收盤 ----
const state = readJ('state.json', {tw: {}, tp: {}});
const months = {};
const month = ym => months[ym] || (months[ym] = Object.assign({d: [], c: {}, dirty: false}, readJ('px/' + ym + '.json', {})));
const bench = readJ('bench.json', {d: [], tx: [], tr: []});
const benchMap = {}; bench.d.forEach((d, i) => benchMap[d] = [bench.tx[i], bench.tr[i]]);
const names = {};   // 代號 → [名稱, 市場]，取最新一天

function putDay(date, prices) {   // prices: {code: close|null}
  const M = month(date.slice(0, 7));
  let i = M.d.indexOf(date);
  if (i < 0) {
    M.d.push(date); M.d.sort(); i = M.d.indexOf(date);
    Object.keys(M.c).forEach(k => M.c[k].splice(i, 0, null));
  }
  Object.keys(prices).forEach(code => {
    if (!M.c[code]) M.c[code] = M.d.map(() => null);
    M.c[code][i] = prices[code];
  });
  M.dirty = true;
}

async function twseDay(date) {
  const j = await getJ('https://www.twse.com.tw/rwd/zh/afterTrading/MI_INDEX?date=' + date.replace(/-/g, '') + '&type=ALLBUT0999&response=json');
  if (!j) return 'error';
  if (j.stat !== 'OK' || !j.tables) return 'none';
  const all = j.tables.flatMap(t => t.data || []);
  const tx = all.find(r => r[0] === '發行量加權股價指數'), tr = all.find(r => r[0] === '發行量加權股價報酬指數');
  const tb = j.tables.find(t => (t.fields || []).indexOf('證券代號') >= 0 && (t.fields || []).indexOf('收盤價') >= 0);
  if (!tb || !tb.data || !tb.data.length) return 'none';
  const f = tb.fields, ci = f.indexOf('證券代號'), ni = f.indexOf('證券名稱'), pi = f.indexOf('收盤價');
  const px = {};
  tb.data.forEach(r => { const c = String(r[ci]).trim(); if (!c) return; px[c] = num(r[pi]); if (!names[c] || names[c][2] < date) names[c] = [String(r[ni]).trim(), '上市', date]; });
  putDay(date, px);
  if (tx) benchMap[date] = [num(tx[1]), tr ? num(tr[1]) : null];
  return 'ok';
}
async function tpexDay(date) {
  const j = await getJ('https://www.tpex.org.tw/www/zh-tw/afterTrading/otc?date=' + date.replace(/-/g, '/') + '&type=EW&response=json');
  if (!j) return 'error';
  const tb = (j.tables || [])[0];
  if (!tb || !tb.data || !tb.data.length) return 'none';
  const f = tb.fields.map(x => String(x).trim()), ci = f.indexOf('代號'), ni = f.indexOf('名稱'), pi = f.indexOf('收盤');
  const px = {};
  tb.data.forEach(r => { const c = String(r[ci]).trim(); if (!c) return; px[c] = num(r[pi]); if (!names[c] || names[c][2] < date) names[c] = [String(r[ni]).trim(), '上櫃', date]; });
  putDay(date, px);
  return 'ok';
}

// 要抓的日子：平日、還沒抓過；新的先抓。最近 4 天就算判定休市，下次也會再確認一次。
function pending(key) {
  const out = [];
  for (let d = TODAY; d >= START; d = addDays(d, -1)) {
    const wd = new Date(d + 'T00:00:00Z').getUTCDay();
    if (wd === 0 || wd === 6) continue;
    if (d === TODAY && HOUR < 14) continue;            // 今天收盤資料還沒出來
    const v = state[key][d];
    if (v === 1) continue;
    if (v === 0 && d < addDays(TODAY, -4)) continue;
    out.push(d);
  }
  return out;
}
async function runDays(key, fn) {
  let n = 0;
  for (const d of pending(key)) {
    if (timeLeft() < 3 * 60e3) break;
    const r = await fn(d);
    if (r === 'error') { if (key === 'tw' && twseBlocked) break; continue; }
    state[key][d] = r === 'ok' ? 1 : 0;
    n++;
    if (n % 50 === 0) console.log(key, '已處理', n, '天，目前到', d);
  }
  console.log(key, '這次處理', n, '天，剩', pending(key).length, '天');
}

// ---- 除權息、分割、減資 ----
async function corpActions() {
  // 完整進度存在 state-ca.json；給 App 讀的 ca.json 只放最近 4 年、精簡格式
  let ca = readJ('state-ca.json', null);
  if (!ca) { const old = readJ('ca.json', {}); ca = old.years ? old : {ev: [], years: {}, detail: {}}; }
  const y0 = +START.slice(0, 4), y1 = +TODAY.slice(0, 4);
  const ev = ca.ev.filter(e => e.src === 'tw49' || e.src === 'tp49');
  const keepYear = (src, y) => { for (let i = ev.length - 1; i >= 0; i--) if (ev[i].src === src && ev[i].date.slice(0, 4) === String(y)) ev.splice(i, 1); };
  for (let y = y1; y >= y0; y--) {
    if (timeLeft() < 2 * 60e3) break;
    const fresh = y >= y1 - (+TODAY.slice(5, 7) <= 1 ? 1 : 0);   // 今年（一月時連去年）每次都更新
    if (!fresh && ca.years['tw' + y] && ca.years['tp' + y]) continue;
    const end = y === y1 ? TODAY : y + '-12-31';
    const tw = await getJ('https://www.twse.com.tw/rwd/zh/exRight/TWT49U?startDate=' + y + '0101&endDate=' + end.replace(/-/g, '') + '&response=json');
    if (tw) {
      keepYear('tw49', y);
      (tw.data || []).forEach(r => ev.push({src: 'tw49', mkt: 'twse', date: roc(r[0]), code: String(r[1]).trim(), kind: 'div', tag: String(r[6]).trim(), val: num(r[5])}));
      ca.years['tw' + y] = 1;
    }
    const tp = await getJ('https://www.tpex.org.tw/www/zh-tw/bulletin/exDailyQ?startDate=' + y + '/01/01&endDate=' + end.replace(/-/g, '/') + '&response=json');
    const tb = tp && tp.tables && tp.tables[0];
    if (tb) {
      keepYear('tp49', y);
      const fi = k => tb.fields.indexOf(k);
      (tb.data || []).forEach(r => ev.push({src: 'tp49', mkt: 'tpex', date: roc(r[0]), code: String(r[1]).trim(), kind: 'div', tag: String(r[fi('權/息')]).trim(),
        cash: num(r[fi('現金股利')]), perK: num(r[fi('每仟股無償配股')])}));
      ca.years['tp' + y] = 1;
    }
  }
  // 上市的「權」「權息」要查明細才知道配多少
  for (const e of ev) {
    if (e.mkt !== 'twse' || e.tag === '息') continue;
    const k = e.code + '|' + e.date;
    if (!ca.detail[k] && timeLeft() > 2 * 60e3) {
      const j = await getJ('https://www.twse.com.tw/rwd/zh/exRight/TWT49UDetail?STK_NO=' + e.code + '&T1=' + e.date.replace(/-/g, '') + '&response=json');
      const r = j && j.data && j.data[0];
      if (r) ca.detail[k] = {cash: num(String(r[2]).replace(/[^\d.]/g, '')) || 0, perK: num(String(r[4]).replace(/[^\d.]/g, '')) || 0};
      else if (j) ca.detail[k] = {cash: 0, perK: 0, none: 1};
    }
    if (ca.detail[k]) { e.cash = ca.detail[k].cash; e.perK = ca.detail[k].perK; }
  }
  // 分割、反分割、變更面額、減資（整段期間，每次重抓）
  const s = START.replace(/-/g, ''), e = TODAY.replace(/-/g, '');
  const a = await getJ('https://www.twse.com.tw/rwd/zh/split/TWTCAU?startDate=' + s + '&endDate=' + e + '&response=json');
  const b = await getJ('https://www.twse.com.tw/rwd/zh/change/TWTB8U?startDate=' + s + '&endDate=' + e + '&response=json');
  const r1 = await getJ('https://www.twse.com.tw/rwd/zh/reducation/TWTAUU?startDate=' + s + '&endDate=' + e + '&response=json');
  const r2 = await getJ('https://www.tpex.org.tw/www/zh-tw/bulletin/revivt?startDate=' + START.replace(/-/g, '/') + '&endDate=' + TODAY.replace(/-/g, '/') + '&response=json');
  const old = ca.ev.filter(x => x.src === 'sp');
  const sp = [];
  if (a && b && r1 && r2) {
    (a.data || []).forEach(r => {
      const rev = /反分割/.test(r[3]);
      sp.push({src: 'sp', date: roc(r[0]), code: String(r[1]).trim(), kind: rev ? 'rsplit' : 'split', ratio: rev ? ratio(num(r[5]), num(r[4])) : ratio(num(r[4]), num(r[5]))});
    });
    (b.data || []).forEach(r => {
      const close = num(r[3]), ref = num(r[4]);
      sp.push(close > ref ? {src: 'sp', date: roc(r[0]), code: String(r[1]).trim(), kind: 'split', ratio: ratio(close, ref)}
        : {src: 'sp', date: roc(r[0]), code: String(r[1]).trim(), kind: 'rsplit', ratio: ratio(ref, close)});
    });
    const red = (rows, mkt) => (rows || []).forEach(r => {
      const close = num(r[3]), ref = num(r[4]), why = String(r[9] || '').trim();
      sp.push({src: 'sp', date: roc(r[0]), code: String(r[1]).trim(), kind: 'reduce', why: why, mkt: mkt, ratio: /退還/.test(why) ? null : ratio(ref, close)});
    });
    red(r1.data, 'twse');
    red(r2.tables && r2.tables[0] && r2.tables[0].data, 'tpex');
  }
  ca.ev = ev.concat(sp.length ? sp : old).filter(x => x.date).sort((x, y) => x.date < y.date ? -1 : x.date > y.date ? 1 : 0);
  ca.at = new Date().toISOString();
  writeJ('state-ca.json', ca);
  const F = ['date', 'code', 'kind', 'mkt', 'tag', 'val', 'cash', 'perK', 'ratio', 'why'];
  const from = (+TODAY.slice(0, 4) - 4) + TODAY.slice(4);
  writeJ('ca.json', {at: ca.at, f: F, ev: ca.ev.filter(x => x.date >= from).map(x => F.map(k => x[k] === undefined ? null : x[k]))});
  return ca;
}

// ---- 代號表 ----
async function symbols() {
  const old = readJ('symbols.json', {list: []});
  const map = {};
  old.list.forEach(x => map[x[0]] = x.slice());
  // 名稱、市場：以最新抓到的那天為準；收盤價：各代號最近一次有成交的價格
  const yms = fs.readdirSync(path.join(DATA, 'px')).filter(f => /^\d{4}-\d{2}\.json$/.test(f)).sort().slice(-2).map(f => f.slice(0, 7));
  const lastPx = {};
  yms.forEach(ym => { const M = month(ym); Object.keys(M.c).forEach(k => M.c[k].forEach(v => { if (v !== null) lastPx[k] = v; })); });
  // 補上名稱：最近一天的資料如果這次沒抓，從官方 OpenAPI 補
  if (!Object.keys(names).length) {
    const tw = await getJ('https://openapi.twse.com.tw/v1/exchangeReport/STOCK_DAY_ALL');
    (tw || []).forEach(o => { const c = String(o.Code).trim(); if (c) names[c] = [String(o.Name).trim(), '上市', '']; });
    const tp = await getJ('https://www.tpex.org.tw/openapi/v1/tpex_mainboard_quotes');
    (tp || []).forEach(o => { const c = String(o.SecuritiesCompanyCode).trim(); if (c && !names[c]) names[c] = [String(o.CompanyName).trim(), '上櫃', '']; });
  }
  Object.keys(names).forEach(c => { map[c] = [c, names[c][0], names[c][1], lastPx[c] ?? (map[c] ? map[c][3] : null)]; });
  Object.keys(map).forEach(c => { if (lastPx[c] !== undefined) map[c][3] = lastPx[c]; });
  const esb = await getJ('https://www.tpex.org.tw/openapi/v1/tpex_esb_latest_statistics');
  (esb || []).forEach(o => {
    const c = String(o.SecuritiesCompanyCode).trim();
    if (!c || (map[c] && map[c][2] !== '興櫃')) return;
    const p = [o.LatestPrice, o.Average, o.PreviousAveragePrice].map(parseFloat).find(x => x > 0);
    map[c] = [c, String(o.CompanyName).trim(), '興櫃', p || null];
  });
  const list = Object.keys(map).sort().map(k => map[k]);
  if (list.length > 500) writeJ('symbols.json', {at: Date.now(), list: list});
  else console.log('代號表太少，保留舊的');
}

// ---- 含息基準 ----
function writeBench(ca) {
  const ds = Object.keys(benchMap).sort();
  // 0050 含息：收盤價＋除息再投入，遇分割調整
  const div = {}, split = {};
  ca.ev.filter(e => e.code === '0050').forEach(e => {
    if (e.kind === 'div') { const c = e.tag === '息' ? e.val : e.cash; if (c > 0) div[e.date] = c; }
    if (e.kind === 'split' && e.ratio) split[e.date] = e.ratio;
    if (e.kind === 'rsplit' && e.ratio) split[e.date] = 1 / e.ratio;
  });
  const p50 = {};
  Object.keys(months).concat(fs.readdirSync(path.join(DATA, 'px')).filter(f => /\.json$/.test(f)).map(f => f.slice(0, 7)))
    .filter((x, i, a) => a.indexOf(x) === i).forEach(ym => { const M = month(ym); const l = M.c['0050']; if (l) M.d.forEach((d, i) => { if (l[i] !== null) p50[d] = l[i]; }); });
  let e = null, prev = null;
  const e50 = ds.map(d => {
    const px = p50[d];
    if (px) {
      if (e === null) e = 100;
      else if (prev) e = e * (px + (div[d] || 0)) * (split[d] || 1) / prev;
      prev = px;
    }
    return e === null ? null : Math.round(e * 10000) / 10000;
  });
  writeJ('bench.json', {d: ds, tx: ds.map(d => benchMap[d][0]), tr: ds.map(d => benchMap[d][1]), e50: e50});
}

// ---- 每檔股票的長期含息年化報酬（App「資產目標」用）----
// 除息、除權照參考價還原（現金股利再投入），分割、反分割、減資照比例調整；最多取近 10 年
function writeCagr(ca) {
  const files = fs.readdirSync(path.join(DATA, 'px')).filter(f => /^\d{4}-\d{2}\.json$/.test(f)).sort();
  const ser = {};   // 代號 → [[日期, 收盤], ...]
  files.forEach(f => {
    const M = readJ('px/' + f, null); if (!M) return;
    Object.keys(M.c).forEach(c => { const l = M.c[c]; M.d.forEach((d, i) => { if (l[i] !== null && l[i] > 0) (ser[c] = ser[c] || []).push([d, l[i]]); }); });
  });
  const ev = {};
  (ca.ev || []).forEach(e => { if (e.code && e.date) (ev[e.code + '|' + e.date] = ev[e.code + '|' + e.date] || []).push(e); });
  const from10 = addDays(TODAY, -3653), out = {};
  Object.keys(ser).forEach(c => {
    const a = ser[c].filter(x => x[0] >= from10).sort((x, y) => x[0] < y[0] ? -1 : 1);
    if (a.length < 20) return;
    let I = 1;
    for (let i = 1; i < a.length; i++) {
      const prev = a[i - 1][1], px = a[i][1];
      let f = 1;
      (ev[c + '|' + a[i][0]] || []).forEach(e => {
        if (e.kind === 'div') {
          const det = ca.detail && ca.detail[c + '|' + e.date];
          let ref = null;
          if (e.mkt === 'tpex') ref = (prev - (e.cash || 0)) / (1 + (e.perK || 0) / 1000);
          else if (det && !det.none) ref = (prev - (det.cash || 0)) / (1 + (det.perK || 0) / 1000);
          else if (e.val > 0) ref = prev - e.val;
          if (ref > 0 && ref < prev) f *= prev / ref;
        } else if (e.kind === 'split' && e.ratio) f *= e.ratio;
        else if (e.kind === 'rsplit' && e.ratio) f /= e.ratio;
        else if (e.kind === 'reduce' && e.ratio) f /= e.ratio;
      });
      const g = px / prev * f;
      if (g > 0.45 && g < 2.2) I *= g;   // 超出合理範圍多半是漏掉的除權或資料錯誤，跳過這天
    }
    const days = (Date.parse(a[a.length - 1][0]) - Date.parse(a[0][0])) / 864e5;
    // 近三年平均殖利率：現金股利照之後的分割還原成「現在一股」，除以現在股價；上市不滿三年就用上市以來的年數
    const all = ser[c], lastPx = all[all.length - 1][1], lastD = all[all.length - 1][0], from3 = addDays(lastD, -1096), from1 = addDays(lastD, -365);
    const sp = [];
    Object.keys(ev).forEach(k => { if (k.startsWith(c + '|')) ev[k].forEach(e => { if ((e.kind === 'split' || e.kind === 'rsplit') && e.ratio) sp.push([e.date, e.kind === 'split' ? e.ratio : 1 / e.ratio]); }); });
    // 每一年：那一年領到的現金股利 ÷ 那一年的平均股價（都還原成現在一股），再取近三年平均
    const adj = (d, v) => { sp.forEach(x => { if (x[0] > d) v /= x[1]; }); return v; };
    const divs = [];
    Object.keys(ev).forEach(k => {
      if (!k.startsWith(c + '|')) return;
      ev[k].forEach(e => {
        if (e.kind !== 'div' || e.date < from3) return;
        const det = ca.detail && ca.detail[c + '|' + e.date];
        const v = e.mkt === 'tpex' ? (e.cash || 0) : det && !det.none ? (det.cash || 0) : e.cash !== undefined && e.cash !== null ? e.cash : (e.tag === '息' ? e.val || 0 : 0);
        if (v > 0) divs.push([e.date, adj(e.date, v)]);
      });
    });
    const n1 = divs.filter(x => x[0] > from1).length;
    const ys = [];
    for (let y = 0; y < 3; y++) {
      const hi = addDays(lastD, -365 * y), lo = addDays(lastD, -365 * (y + 1));
      const px = all.filter(x => x[0] > lo && x[0] <= hi).map(x => adj(x[0], x[1]));
      if (px.length < 60) break;   // 這一年資料太少（剛上市）就不算
      const avg = px.reduce((s2, v) => s2 + v, 0) / px.length;
      const cs = divs.filter(x => x[0] > lo && x[0] <= hi).reduce((s2, x) => s2 + x[1], 0);
      ys.push(avg > 0 ? cs / avg : 0);
    }
    let yld = ys.length ? ys.reduce((s2, v) => s2 + v, 0) / ys.length : 0;
    if (!ys.length && divs.length && lastPx > 0) { const yrs = Math.max(0.25, (Date.parse(lastD) - Date.parse(all[0][0])) / 864e5 / 365.25); yld = divs.reduce((s2, x) => s2 + x[1], 0) / yrs / lastPx; }   // 上市不滿一年：先用目前股價估
    yld = Math.round(yld * 10000) / 10000;
    const okC = days >= 180 && I > 0;
    if (!okC && !(yld > 0)) return;
    out[c] = [okC ? Math.round((Math.pow(I, 365.25 / days) - 1) * 10000) / 10000 : null, Math.round(days / 365.25 * 10) / 10, yld, n1];
  });
  writeJ('cagr.json', {at: TODAY, c: out});
  console.log('長期年化報酬', Object.keys(out).length, '檔；0050', out['0050']);
}

// ---- 主程式 ----
fs.mkdirSync(path.join(DATA, 'px'), {recursive: true});
console.log('開始', TODAY, '台北', HOUR, '點；最早補到', START);
await Promise.all([runDays('tw', twseDay), runDays('tp', tpexDay)]);
Object.keys(months).forEach(ym => {
  const M = months[ym];
  if (!M.dirty) return;
  // 整欄都是 null 的代號不存
  const c = {}; Object.keys(M.c).sort().forEach(k => { if (M.c[k].some(v => v !== null)) c[k] = M.c[k]; });
  writeJ('px/' + ym + '.json', {d: M.d, c: c});
});
// ---- 籌碼（三大法人、融資融券、外資持股比例）：每天一個檔，再整理成近 20 個交易日、依代號末碼分 10 個檔給 App 讀 ----
const lots = v => { const n = num(v); return n === null ? null : Math.round(n / 1000); };
const pct = v => { const n = num(String(v ?? '').replace('%', '')); return n === null ? null : n; };
async function chipDay(date) {
  const ymd = date.replace(/-/g, ''), sl = date.replace(/-/g, '/');
  // code → [外資買, 外資賣, 外資自營商買, 賣, 投信買, 賣, 自營商自行買, 賣, 自營商避險買, 賣, 外資持股%]（張）
  const c = {};
  const row = k => c[k] || (c[k] = [null, null, null, null, null, null, null, null, null, null, null]);
  const put = (r, ix) => { const k = String(r[0]).trim(); if (!/^[0-9A-Z]{4,7}$/.test(k)) return; const x = row(k); ix.forEach((j, n) => x[n] = lots(r[j])); };
  const t86 = await getJ('https://www.twse.com.tw/rwd/zh/fund/T86?date=' + ymd + '&selectType=ALLBUT0999&response=json');
  if (!t86 || t86.stat !== 'OK') return null;   // 沒開盤或還沒公布
  t86.data.forEach(r => put(r, [2, 3, 5, 6, 8, 9, 12, 13, 15, 16]));
  const ti = await getJ('https://www.tpex.org.tw/www/zh-tw/insti/dailyTrade?type=Daily&sect=EW&date=' + encodeURIComponent(sl) + '&response=json');
  const tt = ti && ti.tables && ti.tables[0];
  if (!tt || !tt.data || !tt.data.length) return null;
  tt.data.forEach(r => put(r, [2, 3, 5, 6, 11, 12, 14, 15, 17, 18]));
  const qf = await getJ('https://www.twse.com.tw/rwd/zh/fund/MI_QFIIS?date=' + ymd + '&selectType=ALLBUT0999&response=json');
  if (qf && qf.data) qf.data.forEach(r => { const k = String(r[0]).trim(); if (c[k]) c[k][10] = pct(r[7]); });
  const tq = await getJ('https://www.tpex.org.tw/www/zh-tw/insti/qfii?date=' + encodeURIComponent(sl) + '&response=json');
  const tqt = tq && tq.tables && tq.tables[0];
  if (tqt && tqt.data) tqt.data.forEach(r => { const k = String(r[1]).trim(); if (c[k]) c[k][10] = pct(r[7]); });
  return {v: 2, c: c};
}
async function chips() {
  const N = 20;
  const days = Object.keys(benchMap).filter(d => d <= TODAY).sort();   // 有加權指數的日子＝交易日
  const want = days.slice(-N);
  const have = (fs.existsSync(path.join(DATA, 'chip/day')) ? fs.readdirSync(path.join(DATA, 'chip/day')).map(f => f.replace('.json', '')) : [])
    .filter(d => readJ('chip/day/' + d + '.json', {}).v === 2);   // 舊格式（沒有買進賣出）重抓
  let changed = false;
  for (const d of want.slice().reverse()) {
    if (have.indexOf(d) >= 0 || timeLeft() < 5 * 60e3) continue;
    const c = await chipDay(d);
    if (!c) { console.log('籌碼', d, '還沒有資料'); continue; }
    writeJ('chip/day/' + d + '.json', c); have.push(d); changed = true;
    console.log('籌碼', d, Object.keys(c.c).length, '檔');
  }
  // 只留最近 25 天的日檔（舊格式的也刪掉）
  (fs.existsSync(path.join(DATA, 'chip/day')) ? fs.readdirSync(path.join(DATA, 'chip/day')) : []).forEach(f => { const d = f.replace('.json', ''); if (have.indexOf(d) < 0) { try { fs.unlinkSync(path.join(DATA, 'chip/day/' + f)); changed = true; } catch (e) {} } });
  have.sort().slice(0, Math.max(0, have.length - 25)).forEach(d => { try { fs.unlinkSync(path.join(DATA, 'chip/day/' + d + '.json')); changed = true; } catch (e) {} });
  if (!changed && fs.existsSync(path.join(DATA, 'chip/0.json'))) return;
  const ds = have.filter(d => want.indexOf(d) >= 0).sort(), dayData = ds.map(d => readJ('chip/day/' + d + '.json', {c: {}}).c);
  const shards = {}; for (let i = 0; i < 10; i++) shards[i] = {v: 2, d: ds, c: {}};
  const codes = new Set(); dayData.forEach(o => Object.keys(o).forEach(k => codes.add(k)));
  codes.forEach(k => { if (!/^[0-9A-Z]{4,7}$/.test(k)) return; const i = /\d$/.test(k) ? +k.slice(-1) : (k.charCodeAt(k.length - 1) % 10); shards[i].c[k] = dayData.map(o => o[k] || null); });
  for (let i = 0; i < 10; i++) writeJ('chip/' + i + '.json', shards[i]);
  console.log('籌碼整理完成：', ds.length, '天，', codes.size, '檔');
}


// ---- 注意股、處置股、即將處置（上市＋上櫃）→ data/flags.json ----
// {d: 資料日期, f: {代號: {n: [注意原因, 累計次數], w: 即將處置的情形, p: {s, e, m, x, all}}}}
//   p：處置起訖（s、e）、第幾次處置（x）、約每幾分鐘撮合一次（m）、所有人都要先收款券（all）
async function flags() {
  const strip = v => String(v ?? '').replace(/<[^>]*>/g, ' ').replace(/\([^)]*\.html[^)]*\)/g, '').replace(/\s+/g, ' ').trim();
  // 只留股票、ETF、TDR；權證、可轉債不要
  const code = v => { const c = (strip(v).match(/^[0-9A-Z]{4,7}/) || [''])[0]; return /^(\d{4}|00\d{2,4}[A-Z]?|91\d{4})$/.test(c) ? c : ''; };
  const out = {d: '', f: {}}, F = c => out.f[c] || (out.f[c] = {});
  const from = addDays(TODAY, -30);
  const tb = j => j && (j.tables ? j.tables[0] : j) || null;   // 櫃買是 tables[0]、證交所直接放在最外層
  const col = (t, re) => (t.fields || []).findIndex(f => re.test(f));
  // 注意
  const nt = [tb(await getJ('https://www.twse.com.tw/rwd/zh/announcement/notice?response=json')), tb(await getJ('https://www.tpex.org.tw/www/zh-tw/bulletin/attention?response=json'))];
  nt.forEach(t => { if (!t || !t.data) return; const ic = col(t, /代號/), ir = col(t, /注意交易資訊/), ik = col(t, /累計/), id = col(t, /日期/);
    t.data.forEach(r => { const c = code(r[ic]); if (!c) return; F(c).n = [strip(r[ir]).slice(0, 120), +strip(r[ik]) || 1]; const d = roc(strip(r[id])); if (d > out.d) out.d = d; }); });
  // 即將處置（注意累計次數可能達處置標準）
  const wt = [tb(await getJ('https://www.twse.com.tw/rwd/zh/announcement/notetrans?response=json')), tb(await getJ('https://www.tpex.org.tw/www/zh-tw/bulletin/warning?response=json'))];
  wt.forEach(t => { if (!t || !t.data) return; const ic = col(t, /代號/), ir = col(t, /情形/);
    t.data.forEach(r => { const c = code(r[ic]); if (c) F(c).w = strip(r[ir]).slice(0, 80); }); });
  // 處置（只留還沒結束的）
  const pt = [tb(await getJ('https://www.twse.com.tw/rwd/zh/announcement/punish?startDate=' + from.replace(/-/g, '') + '&endDate=' + TODAY.replace(/-/g, '') + '&response=json')),
    tb(await getJ('https://www.tpex.org.tw/www/zh-tw/bulletin/disposal?startDate=' + from.replace(/-/g, '/') + '&endDate=' + TODAY.replace(/-/g, '/') + '&response=json'))];
  pt.forEach(t => { if (!t || !t.data) return; const ic = col(t, /代號/), ip = col(t, /起[迄訖]/), ix = col(t, /處置措施/), it = col(t, /處置內容/);
    t.data.forEach(r => {
      const c = code(r[ic]); if (!c) return;
      const pr = strip(r[ip]).split(/[~～]/), s = roc(pr[0]), e = roc(pr[1] || '');
      if (!e || e < TODAY) return;
      // 全形數字轉半形；「約每二分鐘」這種中文數字也認得
      const txt = strip(r[it]).replace(/[０-９]/g, d => String.fromCharCode(d.charCodeAt(0) - 0xFEE0));
      const mm = (txt.match(/約每\s*([0-9一二三四五六七八九十]+)\s*分鐘撮合/) || [])[1];
      const m = !mm ? null : /^\d+$/.test(mm) ? +mm : ({一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10, 十五: 15, 二十: 20, 二十五: 25, 三十: 30, 四十五: 45, 六十: 60})[mm] || null;
      const prev = F(c).p; if (prev && prev.e >= e) return;
      F(c).p = {s, e, x: strip(r[ix]).slice(0, 10), m, all: /所有投資人/.test(txt)};
    }); });
  if (!Object.keys(out.f).length && !nt.some(Boolean)) { console.log('注意／處置資料抓不到，先不更新'); return; }
  if (!out.d) out.d = TODAY;
  writeJ('flags.json', out);
  console.log('注意／處置：', Object.keys(out.f).length, '檔');
}

const ca = await corpActions();
await symbols();
writeBench(ca);
try { writeCagr(ca); } catch (e) { console.log('年化報酬計算失敗', e.message); }
try { await chips(); } catch (e) { console.log('籌碼抓取失敗', e.message); }
try { await flags(); } catch (e) { console.log('注意／處置抓取失敗', e.message); }
const twLeft = pending('tw').length, tpLeft = pending('tp').length;
writeJ('state.json', state);
writeJ('meta.json', {updated: new Date().toISOString(), start: START, lastDay: Object.keys(benchMap).sort().pop() || '', backfillLeft: twLeft + tpLeft});
console.log('完成；還沒補的日子：上市', twLeft, '、上櫃', tpLeft);
// 快速選股（朱家泓三買點，iPhone App 用）：失敗不影響其他資料更新
try { const {runScreener} = await import('./screener.mjs'); await runScreener(); } catch (e) { console.log('快速選股失敗', e.message); }
