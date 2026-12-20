// 快速選股（朱家泓三買點＋回測驗證三邏輯：漲停續強／跳空缺口／負乖離反彈）：每天收盤後由 GitHub Actions 執行，產生 data/screener.json。
// 只給 iPhone App 的「看盤 → 快速選股」讀取；網頁版不顯示入口。
// 歷史結構用既有 data/px 收盤價；訊號日與前一日的開高低量向證交所／櫃買中心抓。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = path.join(ROOT, 'data');
const UA = {'User-Agent': 'Mozilla/5.0 (stock-app data bot; +https://github.com/knah5260/stock-app)', 'Accept': 'application/json'};
const readJ = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8')); } catch (e) { return d; } };
const num = s => { const v = parseFloat(String(s ?? '').replace(/,/g, '')); return isFinite(v) ? v : null; };
const avg = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : null;
const ma = (a, n, back = 0) => a.length >= n + back ? avg(a.slice(a.length - back - n, a.length - back || undefined)) : null;
const r2 = v => v === null || v === undefined || !isFinite(v) ? null : Math.round(v * 100) / 100;
const pct = v => r2(v * 100);

function weeklyCloses(dates, closes) {
  const out = []; let key = '';
  dates.forEach((d, i) => {
    const t = new Date(d + 'T00:00:00Z'), day = (t.getUTCDay() + 6) % 7;
    t.setUTCDate(t.getUTCDate() - day);
    const k = t.toISOString().slice(0, 10);
    if (k !== key) { out.push(closes[i]); key = k; } else out[out.length - 1] = closes[i];
  });
  return out;
}

export function analyzeAll({code, name, market, dates, closes, today, prevDay, flag}) {
  if (!today || !prevDay || closes.length < 130) return [];
  const c = today.c, prevClose = closes[closes.length - 2];
  if (!(c >= 10 && today.o > 0 && today.l > 0 && today.v > 0 && prevDay.v > 0 && prevClose > 0)) return [];
  if (Math.abs(c / closes[closes.length - 1] - 1) > 0.02) return []; // 資料日期對不上就不猜
  const body = c / today.o - 1, gain = c / prevClose - 1, volRatio = today.v / prevDay.v;
  const value = today.value || c * today.v;
  if (gain <= 0 || value < 30e6) return [];
  const zhuGate = body >= 0.02 && volRatio > 1.3; // 朱家泓三買點的共同門檻；回測三邏輯用各自定義
  if (flag && (flag.p || flag.w)) return []; // 處置／即將處置不選

  const m5 = ma(closes, 5), m10 = ma(closes, 10), m20 = ma(closes, 20), m60 = ma(closes, 60), m120 = ma(closes, 120);
  const m20Prev = ma(closes, 20, 5), m60Prev = ma(closes, 60, 10);
  const wk = weeklyCloses(dates, closes), wm20 = ma(wk, 20);
  const prior = closes.slice(0, -1);
  const neck20 = Math.max(...prior.slice(-20)), base20Low = Math.min(...prior.slice(-20));
  const neck40 = Math.max(...prior.slice(-40)), base40Low = Math.min(...prior.slice(-40));
  const low120 = Math.min(...closes.slice(-120)), high120 = Math.max(...prior.slice(-120));
  const align = c > m5 && m5 > m10 && m10 > m20 && m20 > m60;
  const trend = c > m20 && m20 > m60 && m20 > m20Prev;
  const stop = today.l * 0.995, risk = c / stop - 1;
  const zhuRiskOk = risk > 0 && risk <= 0.10;

  let kind = '', stage = '', target = null, reasons = [], baseScore = 0;

  // A 底部型態突破：近似辨識，不硬猜是哪一種型態；等頸線突破才選。
  const baseRange = neck40 / base40Low - 1;
  const lows = [];
  for (let i = Math.max(1, prior.length - 40); i < prior.length - 1; i++) {
    if (prior[i] <= prior[i - 1] && prior[i] <= prior[i + 1] && prior[i] <= base40Low * 1.06) lows.push(prior[i]);
  }
  const wasWeak = prior[prior.length - 1] < m60 * 1.03 || m60 <= m60Prev * 1.005;
  if (zhuGate && zhuRiskOk && wasWeak && c > neck40 && prevClose <= neck40 * 1.01 && c > m20 && baseRange >= 0.06 && baseRange <= 0.32 && lows.length >= 2 && c / neck40 - 1 <= 0.08) {
    kind = 'bottom'; stage = '底部突破'; baseScore = 62;
    target = neck40 + (neck40 - base40Low);
    reasons = ['突破40日底部頸線', '站上月線', '底部至少兩次低點支撐'];
  }

  // C 回後買上漲：多頭回檔不破前低，止跌後放量紅K站上月線。
  if (!kind && zhuGate && zhuRiskOk && trend) {
    const win = prior.slice(-18), peak = Math.max(...win), peakI = prior.length - 18 + win.indexOf(peak);
    const afterPeak = prior.slice(peakI + 1);
    if (afterPeak.length >= 2 && afterPeak.length <= 12) {
      const trough = Math.min(...afterPeak), troughI = peakI + 1 + afterPeak.indexOf(trough);
      const beforePeak = prior.slice(Math.max(0, peakI - 60), peakI + 1), priorLow = Math.min(...beforePeak);
      const depth = peak > priorLow ? (peak - trough) / (peak - priorLow) : null;
      const recentHigh = Math.max(...prior.slice(-5));
      if (depth >= 0.05 && depth <= 0.75 && trough > priorLow && c > m20 && c >= recentHigh * 0.995 && troughI >= prior.length - 8) {
        kind = 'pullback';
        stage = depth <= 0.382 ? '淺回檔' : depth <= 0.55 ? '中回檔' : '深回檔';
        baseScore = depth <= 0.382 ? 78 : depth <= 0.55 ? 70 : 62;
        target = Math.max(peak, high120);
        reasons = ['多頭回檔不破前低', '回檔約' + Math.round(depth * 100) + '%後轉強', '站上月線'];
      }
    }
  }

  // B 多頭盤整突破：月線向上、四線多排、週線站上週MA20。
  if (!kind && zhuGate && zhuRiskOk && trend && c > neck20 && prevClose <= neck20 * 1.01 && c / neck20 - 1 <= 0.08 && neck20 / base20Low - 1 <= 0.22) {
    const gain60 = c / closes[closes.length - 61] - 1, fromLow = c / low120;
    if (gain60 < 0.35 && fromLow < 1.6) { stage = '初升後盤整'; baseScore = 82; }
    else if (gain60 < 0.85 && fromLow < 2.2) { stage = '第二波後盤整'; baseScore = 74; }
    else { stage = '高檔突破・只宜短線'; baseScore = 52; }
    kind = 'breakout';
    target = Math.max(high120, neck20 + (neck20 - base20Low));
    reasons = ['突破20日盤整頸線', align ? '均線多頭排列' : '月線向上', wm20 && c > wm20 ? '週線站上週MA20' : '週線尚未完全轉多'];
  }
  const results = [];
  const mk = (kind, stage, baseScore, target, reasons, stopPrice) => {
    let score = baseScore + Math.min(6, Math.max(0, body) * 80) + Math.min(10, Math.max(0, volRatio - 1) * 4);
    if (align) score += 5;
    if (wm20 && c > wm20) score += 3;
    if (value >= 200e6) score += 3; else if (value >= 80e6) score += 1.5;
    if (flag && flag.n) score -= 8;
    score = Math.max(0, Math.min(100, Math.round(score)));
    const reward = target && target > c ? target / c - 1 : null;
    return {
      code, name, market, kind, stage, score,
      close: r2(c), gain: pct(gain), body: pct(body), volRatio: r2(volRatio),
      value: Math.round(value / 1e6), stop: r2(stopPrice), target: r2(target),
      risk: pct(c / stopPrice - 1), reward: reward === null ? null : pct(reward),
      ma20: r2(m20), ma60: r2(m60), flag: flag && flag.n ? '注意' : '', reasons,
    };
  };
  if (kind) results.push(mk(kind, stage, baseScore, target, reasons, stop));

  // 回測驗證三邏輯（2021–2026，99檔，扣成本；停損 -7%、持有5–10天，見 screen-logics-backtest）
  const stop7 = c * 0.93;
  if (gain >= 0.095) {
    results.push(mk('limitup', '漲停續強', 78, null,
      ['今日漲停', '回測持有5天平均+1.27%、勝率46.8%', '隔日跳空>5%不追'], stop7));
  }
  if (prevDay.h > 0 && today.l > prevDay.h * 1.01 && c > today.o) {
    results.push(mk('gap', '跳空缺口', 70, null,
      ['向上跳空' + r2((today.l / prevDay.h - 1) * 100) + '%未回補', '回測持有10天平均+1.20%、勝率44.6%'], stop7));
  }
  const bias20 = (c - m20) / m20;
  if (bias20 < -0.08 && c > prevClose) {
    // RSI14（Wilder）
    let up = 0, dn = 0;
    for (let i = closes.length - 60; i < closes.length; i++) {
      const ch = closes[i] - closes[i - 1];
      if (i === closes.length - 60) { up = Math.max(ch, 0); dn = Math.max(-ch, 0); }
      else { up = up * 13 / 14 + Math.max(ch, 0) / 14; dn = dn * 13 / 14 + Math.max(-ch, 0) / 14; }
    }
    const rsi = dn > 0 ? 100 - 100 / (1 + up / dn) : 100;
    const oversold = rsi < 35;
    results.push(mk('bias', oversold ? '超賣反彈' : '負乖離反彈', oversold ? 78 : 70, m20,
      ['負乖離' + r2(bias20 * 100) + '%後轉紅', 'RSI ' + Math.round(rsi), '回測持有10天平均+0.97%、勝率47.4%'], stop7));
  }
  return results;
}

async function getJ(url) {
  const r = await fetch(url, {headers: UA, signal: AbortSignal.timeout(30000)});
  const t = await r.text();
  if (!r.ok || !/^\s*[\[{]/.test(t)) throw new Error('HTTP ' + r.status + ' ' + url);
  return JSON.parse(t);
}
function tableRows(j, codeField) {
  const tables = j.tables || [j];
  return tables.find(t => (t.fields || []).some(f => String(f).includes(codeField)) && t.data && t.data.length) || null;
}
function parseTable(tb, market) {
  if (!tb) return {};
  const f = tb.fields.map(x => String(x).trim());
  const ix = re => f.findIndex(x => re.test(x));
  const ci = ix(/代號/), oi = ix(/開盤/), hi = ix(/最高/), li = ix(/最低/), pi = ix(/收盤/);
  const vi = ix(/成交股數|成交量/), ai = ix(/成交金額/);
  const out = {};
  tb.data.forEach(r => {
    const code = String(r[ci] ?? '').trim();
    if (!/^\d{4}$/.test(code)) return;
    let v = num(r[vi]);
    if (market === '上櫃' && v !== null && v < 100000) v *= 1000; // 櫃買部分表以張為單位；用成交金額再校正
    const value = num(r[ai]), close = num(r[pi]);
    if (value && close && v && Math.abs(value / (close * v) - 1) > 0.5) v = value / close;
    out[code] = {o: num(r[oi]), h: num(r[hi]), l: num(r[li]), c: close, v, value};
  });
  return out;
}
async function ohlcvDay(date) {
  const [tw, tp] = await Promise.all([
    getJ('https://www.twse.com.tw/rwd/zh/afterTrading/MI_INDEX?date=' + date.replace(/-/g, '') + '&type=ALLBUT0999&response=json').catch(() => null),
    getJ('https://www.tpex.org.tw/www/zh-tw/afterTrading/otc?date=' + date.replace(/-/g, '/') + '&type=EW&response=json').catch(() => null),
  ]);
  return Object.assign({}, parseTable(tableRows(tp, '代號'), '上櫃'), parseTable(tableRows(tw, '證券代號'), '上市'));
}

export async function runScreener() {
  const files = fs.readdirSync(path.join(DATA, 'px')).filter(f => /^\d{4}-\d{2}\.json$/.test(f)).sort().slice(-14);
  const dates = [], series = {};
  files.forEach(f => {
    const M = readJ('px/' + f, {d: [], c: {}});
    M.d.forEach((d, i) => {
      dates.push(d);
      Object.keys(M.c).forEach(code => { (series[code] = series[code] || []).push(M.c[code][i]); });
      Object.keys(series).forEach(code => { if (series[code].length < dates.length) series[code].push(null); });
    });
  });
  const last = dates[dates.length - 1], prev = dates[dates.length - 2];
  if (!last || !prev) throw new Error('收盤價資料不足');
  const [todayMap, prevMap] = await Promise.all([ohlcvDay(last), ohlcvDay(prev)]);
  if (Object.keys(todayMap).length < 500 || Object.keys(prevMap).length < 500) throw new Error('開高低量資料不足：' + Object.keys(todayMap).length + '/' + Object.keys(prevMap).length);
  const symbols = readJ('symbols.json', {list: []}).list;
  const flags = readJ('flags.json', {f: {}}).f || {};
  const items = [];
  symbols.forEach(([code, name, market]) => {
    if (!/^[1-9]\d{3}$/.test(code) || (market !== '上市' && market !== '上櫃')) return;
    const raw = series[code] || [], ds = [], cs = [];
    raw.forEach((v, i) => { if (v !== null && v > 0) { ds.push(dates[i]); cs.push(v); } });
    if (ds[ds.length - 1] !== last) return;
    analyzeAll({code, name, market, dates: ds.slice(-280), closes: cs.slice(-280), today: todayMap[code], prevDay: prevMap[code], flag: flags[code]}).forEach(x => items.push(x));
  });
  items.sort((a, b) => b.score - a.score || b.value - a.value);
  const out = {
    date: last, generatedAt: new Date().toISOString(), universe: symbols.length,
    counts: Object.assign({all: new Set(items.map(x => x.code)).size}, Object.fromEntries(['breakout','pullback','bottom','limitup','gap','bias'].map(k => [k, items.filter(x => x.kind === k).length]))),
    items: items.slice(0, 150),
    note: '朱家泓三買點（紅K實體>2%、量>昨日1.3倍）＋回測驗證三邏輯（漲停續強／跳空缺口／負乖離反彈，停損-7%、持有5–10天）；底部型態為近似辨識，進場前請看K線確認。',
  };
  fs.writeFileSync(path.join(DATA, 'screener.json'), JSON.stringify(out));
  console.log('快速選股', last, out.counts);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runScreener().catch(e => { console.error('快速選股失敗', e.message); process.exit(1); });
}
