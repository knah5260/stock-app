// 自我檢查：自動跑過 App 每一個分頁、功能頁、面板、分段、捲動、返回，畫面左上角標出現在在測哪一步；
// 每一步停好之後比對每顆原生按鈕畫的位置和網頁上的位置，差超過 3 點就在畫面上用紅字列出來（錄影後逐格檢查）
(async function () {
  document.documentElement.classList.add('tour');
  const cap = document.createElement('div');
  cap.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;background:#c00;color:#fff;font:600 11px/16px -apple-system,sans-serif;padding:0 6px;pointer-events:none';
  document.body.appendChild(cap);
  const rep = document.createElement('div');
  rep.style.cssText = 'position:fixed;left:0;right:0;top:56px;z-index:99999;background:rgba(200,0,0,.85);color:#fff;font:600 12px/15px -apple-system,sans-serif;padding:2px 6px;pointer-events:none;white-space:pre-wrap;display:none';
  document.body.appendChild(rep);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  let step = '', n = 0;
  const say = t => { step = (++n < 10 ? '0' : '') + n + ' ' + t; cap.textContent = step; console.log('SELFTEST', step); check(); };
  async function check() {
    await wait(900);
    if (!window.zqSegCheck) return;
    const nat = await zqSegCheck(), exp = zqSegExpect(), bad = [];
    if (!nat) { rep.style.display = 'block'; rep.textContent = step + '：App 沒回應'; return; }
    for (const id in nat) {
      const v = nat[id]; if (v[4] < .5 || v[5]) continue;
      const e = exp[id];
      if (!e) { bad.push(id + ' 網頁已經沒有，原生還在 ' + v.slice(0, 4).join(',')); continue; }
      const dx = Math.round(v[0] - e[0]), dy = Math.round(v[1] - e[1]), dw = Math.round(v[2] - e[2]);
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3 || Math.abs(dw) > 4) bad.push(id + '「' + e[4] + '」差 x' + dx + ' y' + dy + ' w' + dw + (v[6] ? ' 有跟捲動' : ' 沒跟捲動') + ' ' + v[7]);
    }
    rep.style.display = bad.length ? 'block' : 'none';
    rep.textContent = bad.length ? step + '\n' + bad.slice(0, 6).join('\n') : '';
    if (bad.length) console.log('SELFTEST-BAD', step, bad.join(' | '));
  }
  const vis = e => e && e.offsetParent !== null;
  const q = (sel, root) => [...(root || document).querySelectorAll(sel)].find(vis);
  const click = async (sel, ms, root) => { const e = typeof sel === 'string' ? q(sel, root) : sel; if (e) e.click(); else say('（沒有 ' + sel + '）'); await wait(ms || 1100); return !!e; };
  const top = () => pageCur ? $('#pg-' + pageCur) : $('#v-' + current);
  const back = async (swipe) => { if (swipe && await zqSwipeSim(330, true)) { await wait(1200); return; } const b = q('.page.on .phead .back, .page.on [data-back], .page.on [data-r="back"]'); if (b) b.click(); else closePage(); await wait(1200); };
  // 這一頁上每一組分段都點一輪（每組最多 4 個），最後點回原本選的
  async function segs(root, label) {
    const boxes = [...root.querySelectorAll('.seg, .inst-tabs, .kinds')].filter(b => vis(b) && b.scrollWidth <= b.clientWidth + 1).slice(0, 3);
    for (const box of boxes) {
      const bs = [...box.children].filter(b => b.tagName === 'BUTTON');
      if (bs.length < 2) continue;
      const orig = bs.find(b => b.classList.contains('on')) || bs[0];
      for (const b of bs.slice(0, 4)) { if (b === orig) continue; say(label + ' 分段「' + b.textContent.trim().slice(0, 6) + '」'); b.click(); await wait(950); }
      orig.click(); await wait(800);
    }
  }
  async function scroll(root, label) {
    const sc = root.scrollHeight > root.clientHeight + 40 ? root : document.scrollingElement;
    if (sc.scrollHeight <= sc.clientHeight + 40) return;
    say(label + ' 往下捲'); sc.scrollTo({top: Math.min(sc.scrollHeight, sc.clientHeight * .9), behavior: 'smooth'}); await wait(1300);
    say(label + ' 捲回頂端'); sc.scrollTo({top: 0, behavior: 'smooth'}); await wait(1200);
  }
  async function info(root, label) {
    const h = q('.hi', root); if (!h) return;
    say(label + ' 說明 開'); h.click(); await wait(1200);
    say(label + ' 說明 關'); closePop(); await wait(1000);
  }
  async function tab(v, label) { say('分頁 ' + label); zqNativeTab(v); await wait(1500); }
  try {
    await wait(3500);
    // ---------- 總覽 ----------
    say('總覽'); await wait(800);
    await segs($('#v-overview'), '總覽');
    await scroll($('#v-overview'), '總覽');
    await info($('#v-overview'), '總覽');
    say('側邊欄 滑出'); await zqSwipeSim(300, true); await wait(1300);
    say('側邊欄 開（點頭像）'); await click('#ov-avatar', 1200);
    say('側邊欄 點遮罩關'); await click('#dr-bg', 1100);
    // ---------- 持股 ----------
    await tab('holdings', '持股');
    await segs($('#v-holdings'), '持股');
    await scroll($('#v-holdings'), '持股');
    say('持股 點一檔 推入'); if (await click('#ho-body [data-sk]', 2000)) { say('持股個股 返回'); await back(false); }
    // ---------- 看盤 ----------
    await tab('watch', '看盤');
    say('看盤 清單分頁'); { const ch = [...document.querySelectorAll('#v-watch .wq-lists button, #v-watch .chips button')].filter(vis); if (ch[1]) { ch[1].click(); await wait(900); ch[0].click(); await wait(900); } }
    await scroll($('#v-watch'), '看盤');
    say('個股 推入'); await click('#wq-list [id^=wqr-]', 2200);
    await segs($('#pg-quote'), '個股');
    say('個股 星號'); await click('#qt-star', 700); await click('#qt-star', 900);
    if (vis($('#qt-chipbtn'))) { say('籌碼頁 推入'); await click('#qt-chipbtn', 2000); await segs($('#pg-chip'), '籌碼'); await scroll($('#pg-chip'), '籌碼'); say('籌碼頁 返回鍵'); await back(false); say('籌碼頁 再進'); await click('#qt-chipbtn', 1800); say('籌碼頁 滑動返回'); await back(true); }
    await scroll($('#pg-quote'), '個股');
    const r = q('#qt-body [data-rec]'); if (r) { r.scrollIntoView({block: 'center'}); await wait(900); }
    say('記一筆面板 開'); await click('#qt-body [data-rec="buy"]', 1500);
    say('面板 賣出'); await click('#sheet-panel [data-side="sell"]', 1000);
    say('面板 融券'); await click('#sheet-panel [data-cr="ss"]', 1000);
    say('面板 數字'); await click('#sheet-panel [data-kp="5"]', 250); await click('#sheet-panel [data-kp="0"]', 700);
    say('面板 成交價'); await click('#sheet-panel [data-r="price"]', 1200);
    say('面板 確定返回'); await click('#sheet-panel [data-r="pxok"]', 1200);
    say('面板 下一步 確認'); await click('#sheet-panel [data-r="next"]', 1500);
    say('面板 返回修改'); await click('#rq-back', 1300);
    say('面板 往下撥 彈回'); await zqSheetDragSim(80, false); await wait(900);
    say('面板 往下撥 關掉'); await zqSheetDragSim(260, true); await wait(1300);
    say('個股 返回鍵'); await back(false);
    say('編輯看盤 推入'); await click('#wq-edit', 1500);
    await segs($('#pg-watchedit'), '編輯看盤');
    say('編輯看盤 滑動返回'); await back(true);
    // ---------- 日曆 ----------
    await tab('calendar', '日曆');
    say('日曆 期間'); { const ch = [...document.querySelectorAll('#v-calendar .chips button')].filter(vis); for (const b of ch.slice(1, 3)) { b.click(); await wait(1000); } if (ch[0]) { ch[0].click(); await wait(900); } }
    say('日曆 點一天 面板'); if (await click('#ca-grid [data-d]', 1300)) { say('日曆 面板 關'); closeSheet(); await wait(1000); }
    await scroll($('#v-calendar'), '日曆');
    // ---------- 交易 ----------
    await tab('trade', '交易');
    await scroll($('#v-trade'), '記一筆');
    for (const kk of ['buy', 'cashdiv', 'split', 'cap', 'call']) {
      say('新增交易 推入'); await click('[data-q="new"]', 1200);
      say('種類 ' + kk); await click('#pg-rec [data-kk="' + kk + '"]', 1200);
      say('選股票'); await click('#rq-hits [data-nm]', 1500);
      say('數字'); await click('#pg-rec [data-kp="2"]', 300); await click('#pg-rec [data-kp="0"]', 600);
      if (kk === 'buy') { say('分段 融資'); await click('#rq-cr [data-cr="mt"]', 1000); say('成交價'); await click('#pg-rec [data-r="price"]', 1200); say('成交價 返回'); await click('#pg-rec [data-r="pxok"]', 1200); }
      say('下一步'); await click('#pg-rec [data-r="next"]', 1300);
      if ($('#sheet').classList.contains('show')) { say('確認面板 關'); closeSheet(); await wait(1000); }
      if (kk === 'cashdiv' || kk === 'cap') { say('上一步（滑動）'); await zqSwipeSim(330, true); await wait(1200); }
      say('一路返回到首頁'); for (let i = 0; i < 4 && pageCur === 'rec'; i++) await back(i % 2 === 0);
      await wait(400);
    }
    say('點紀錄 修改'); await click('#qr-list [data-ri]', 1400);
    await segs($('#v-trade'), '修改');
    say('刪除確認面板 開'); await click('#tr-delete', 1300);
    say('面板 取消'); await click('#sh-no', 1200);
    say('取消修改 滑動'); await zqSwipeSim(330, true); await wait(1300);
    say('完整交易紀錄'); await click('[data-q="records"]', 1500);
    await segs($('#v-records'), '交易紀錄');
    await scroll($('#v-records'), '交易紀錄');
    say('交易紀錄 滑動返回'); await zqSwipeSim(330, true); await wait(1300);
    say('批次 推入'); await click('#qr-pick [data-q="batch"]', 1500);
    await segs($('#pg-batch'), '批次');
    say('批次 返回'); await back(false);
    // ---------- 側邊欄裡的每一頁 ----------
    await tab('overview', '總覽');
    let k = 0;
    for (const pg of ['corp', 'dca', 'dtcalc', 'goal', 'year', 'import', 'theme', 'settings', 'appset']) {
      say('側邊欄 開（點頭像）'); await click('#ov-avatar', 1000);
      say(pg + ' 推入'); await click('#drawer .di[data-pg="' + pg + '"]', 1700);
      const root = $('#pg-' + pg);
      if (root && pg !== 'theme') await segs(root, pg);
      if (root) await scroll(root, pg);
      if (root) await info(root, pg);
      say(pg + (k % 2 ? ' 返回鍵' : ' 滑動返回')); await back(k % 2 === 0); k++;
    }
    say('結束');
  } catch (e) { say('錯誤 ' + e.message); }
})();
