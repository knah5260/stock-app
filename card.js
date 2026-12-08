// ---------- 曬單卡：金屬質感績效卡（期間績效／單筆交易），翻滾出場、手指拖動轉角度、存成圖片分享 ----------
// zqCard.range()：總覽目前選的期間；zqCard.trade(x)：一筆賣出（appRealized 的資料）
(function () {
  const URL_TXT = 'knah5260.github.io/stock-app';
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const st = document.createElement('style');
  st.textContent = `
#zc{position:fixed;inset:0;z-index:300;display:none;background:radial-gradient(120% 70% at 50% 38%,rgba(32,33,40,.97),rgba(5,5,8,.98) 62%);color:#eee;touch-action:none;-webkit-user-select:none;user-select:none}
#zc.on{display:block;animation:zcin .25s ease-out}
@keyframes zcin{from{opacity:0}}
#zc .zc-top{position:absolute;top:calc(env(safe-area-inset-top) + 16px);left:0;right:0;text-align:center;font-size:15px;color:#cfd0d6}
#zc .zc-top small{display:block;font-size:12px;color:#7c7e88;margin-top:2px}
#zc .zc-st{position:absolute;inset:0;display:grid;place-items:center;perspective:1100px}
#zc .cc{--rx:0deg;--ry:0deg;--px:50%;--py:40%;--hp:50%;--ho:.12;width:min(300px,76vw);aspect-ratio:300/440;position:relative;transform-style:preserve-3d;transform:translate3d(0,var(--ty,0px),0) scale(var(--s,1)) rotateX(var(--rx)) rotateY(var(--ry));will-change:transform;cursor:grab}
#zc .fc{position:absolute;inset:0;backface-visibility:hidden;-webkit-backface-visibility:hidden;transform:translateZ(.5px)}
#zc .fc.bk{transform:rotateY(180deg) translateZ(.5px)}
#zc .fi{position:absolute;inset:0;border-radius:18px;overflow:hidden;
  -webkit-mask:radial-gradient(circle 13px at 50% 0,#0000 98%,#000) top/100% 51% no-repeat,radial-gradient(circle 13px at 50% 100%,#0000 98%,#000) bottom/100% 51% no-repeat;
  mask:radial-gradient(circle 13px at 50% 0,#0000 98%,#000) top/100% 51% no-repeat,radial-gradient(circle 13px at 50% 100%,#0000 98%,#000) bottom/100% 51% no-repeat}
#zc .mt{position:absolute;inset:0;background:repeating-linear-gradient(0deg,rgba(255,255,255,.10) 0 1px,rgba(0,0,0,.025) 1px 2px,transparent 2px 3px),
  linear-gradient(calc(115deg + var(--ry)*.6),#74777c 0%,#9b9ea2 20%,#7d8085 38%,#a6a9ad 55%,#72757a 74%,#909398 100%)}
#zc .ho{position:absolute;inset:0;mix-blend-mode:color-dodge;opacity:var(--ho);background:repeating-linear-gradient(115deg,#ff6ec4 0%,#ffd36e 7%,#6effa1 14%,#6ed8ff 21%,#b46eff 28%,#ff6ec4 35%);background-size:280% 280%;background-position:var(--hp) var(--hp);
  -webkit-mask:radial-gradient(circle at 50% 50%,#000 1.5px,#0000 2px) 0 0/7px 7px,linear-gradient(#0006,#0006);mask:radial-gradient(circle at 50% 50%,#000 1.5px,#0000 2px) 0 0/7px 7px,linear-gradient(#0006,#0006)}
#zc .sh{position:absolute;inset:0;mix-blend-mode:overlay;opacity:calc(var(--ho) * 1.2);background:linear-gradient(calc(120deg + var(--ry)),transparent 30%,rgba(255,255,255,.9) 48%,rgba(230,232,236,.5) 52%,transparent 68%);background-size:220% 220%;background-position:var(--hp) 50%}
#zc .rim{position:absolute;inset:9px;border-radius:12px;border:1.2px solid rgba(40,42,46,.55);box-shadow:inset 0 0 0 3px rgba(255,255,255,.35),inset 0 0 0 4.2px rgba(40,42,46,.3)}
#zc .gl{position:absolute;inset:0;mix-blend-mode:soft-light;background:radial-gradient(circle at var(--px) var(--py),rgba(255,255,255,.55),rgba(255,255,255,.12) 30%,rgba(0,0,0,.25) 80%)}
#zc .ed{position:absolute;inset:0;border-radius:18px;box-shadow:inset 0 0 0 1px rgba(255,255,255,.7),inset 0 0 0 2px rgba(0,0,0,.08)}
#zc .wm{position:absolute;inset:-45%;transform:rotate(-28deg);display:flex;flex-wrap:wrap;align-content:center;justify-content:center;gap:16px 26px;font:900 18px/1 -apple-system,"PingFang TC",sans-serif;letter-spacing:.08em;color:rgba(20,22,26,.09);text-shadow:0 1px 0 rgba(255,255,255,.18);pointer-events:none}
#zc .wm.u{font-size:13px;gap:14px 22px;color:rgba(20,22,26,.1)}
#zc .ct{position:absolute;inset:0;padding:30px 22px 26px;color:#14161a;display:flex;flex-direction:column;text-shadow:0 1px 0 rgba(255,255,255,.3);text-align:left}
#zc .br{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}
#zc .k{font-size:11px;color:#2c2f34;font-weight:700}
#zc .v{font:500 15px/1.3 ui-monospace,"SF Mono",Menlo,monospace}
#zc .br .v{font-size:13px}
#zc .big{font:900 clamp(40px,14vw,54px)/1 -apple-system,"PingFang TC",sans-serif;letter-spacing:-.02em;margin:4px 0 2px}
#zc .up{color:#d9505e}#zc .dn{color:#2f9a72}
#zc .row{display:flex;gap:16px}#zc .row>div{flex:1}
#zc .cut{border-top:1.5px dashed rgba(20,22,26,.25);margin:14px -22px 12px}
#zc .ft{margin-top:auto}
#zc .tg{font-size:11px;font-weight:700;padding:3px 9px;border-radius:99px;background:rgba(20,22,26,.1);color:#2c2f34;text-shadow:none}
#zc .who{display:flex;align-items:center;gap:8px;flex-direction:row-reverse;text-align:right;min-width:0}
#zc .who b{font-size:14px;max-width:110px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;display:block}
#zc .av{width:34px;height:34px;border-radius:50%;flex:none;display:grid;place-items:center;overflow:hidden;font:700 15px/1 -apple-system,"PingFang TC",sans-serif;color:#fff;background:linear-gradient(135deg,#5a6270,#2b3038);box-shadow:0 0 0 2px rgba(255,255,255,.8),0 1px 3px rgba(0,0,0,.35);text-shadow:none}
#zc .av img{width:100%;height:100%;object-fit:cover}
#zc .bkl{position:absolute;right:24px;bottom:28px;display:flex;align-items:center;gap:8px;color:#14161a;text-shadow:0 1px 0 rgba(255,255,255,.4);text-align:right}
#zc .bkl span{font:500 9.5px/1.3 ui-monospace,Menlo,monospace;color:#2f3238}
#zc .shd{position:absolute;left:8%;right:8%;bottom:-38px;height:28px;border-radius:50%;background:radial-gradient(closest-side,rgba(0,0,0,.6),transparent);transform:translateZ(-60px) rotateX(80deg);filter:blur(6px)}
#zc .bar{position:absolute;left:0;right:0;bottom:calc(env(safe-area-inset-bottom) + 24px);display:flex;justify-content:center;gap:12px}
#zc .bar button{height:48px;padding:0 24px;border-radius:99px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.1);color:#f2f2f5;font-size:15px;font-weight:700;-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}
#zc .bar button:active{transform:scale(.96)}
#zc .bar .pri{background:#f2f2f5;color:#111;border-color:transparent}`;
  document.head.appendChild(st);
  const LOGO = (s, w) => '<svg viewBox="0 0 40 40" width="' + s + '" height="' + s + '" aria-hidden="true"><path d="M20 35c0-11 1-20 9-28M20 35c0-9-2-16-10-22M20 35V9" fill="none" stroke="#14161a" stroke-width="' + w + '" stroke-linecap="round"/></svg>';
  const root = document.createElement('div'); root.id = 'zc'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', '曬單卡');
  const layers = '<div class="mt"></div><div class="ho"></div><div class="sh"></div><div class="rim"></div>';
  root.innerHTML = '<div class="zc-top">曬單卡<small>拖動卡片轉角度，用力甩可以翻面</small></div>' +
    '<div class="zc-st"><div class="cc" id="zc-c"><div class="shd"></div>' +
    '<div class="fc"><div class="fi">' + layers + '<div class="wm" id="zc-wf"></div><div class="ct" id="zc-f"></div><div class="gl"></div><div class="ed"></div></div></div>' +
    '<div class="fc bk"><div class="fi">' + layers + '<div class="wm u" id="zc-wb"></div><div class="bkl">' + LOGO(26, 3) + '<div><b style="font-size:14px;letter-spacing:.12em;display:block">韭菜紀錄</b><span>' + URL_TXT + '</span></div></div><div class="gl"></div><div class="ed"></div></div></div>' +
    '</div></div><div class="bar"><button id="zc-x">關閉</button><button class="pri" id="zc-s">存成圖片分享</button></div>';
  document.body.appendChild(root);
  const card = root.querySelector('#zc-c');

  // ---- 誰：名字、大頭貼（設定裡可以自訂，預設用 Google 帳號的）----
  const who = () => {
    const me = typeof ME !== 'undefined' ? ME : null;
    const name = (me && (me.nick || me.name || (me.email ? me.email.split('@')[0] : ''))) || (typeof DEMO !== 'undefined' && DEMO ? '示範帳戶' : '我');
    let pic = ''; try { pic = localStorage.getItem('zqAvatar') || ''; } catch (e) {}
    if (!pic && me && me.picture) pic = me.picture;
    return {name, pic};
  };
  const e = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const P = () => typeof PRIV !== 'undefined' && PRIV;
  const sg = v => v == null || isNaN(v) ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v * 100).toFixed(2) + '%';
  const sn = v => v == null || isNaN(v) ? '—' : P() ? '••••' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.round(Math.abs(v)).toLocaleString('en-US');
  const cl = v => v > 0 ? 'up' : v < 0 ? 'dn' : '';
  const num = v => P() ? '••••' : (+v).toLocaleString('en-US', {maximumFractionDigits: 2});
  const today = () => { const d = new Date(); return d.getFullYear() + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + String(d.getDate()).padStart(2, '0'); };
  let D = null;   // 目前卡片的內容
  function draw() {
    const w = who();
    const av = '<span class="av">' + (w.pic ? '<img src="' + e(w.pic) + '" alt="" referrerpolicy="no-referrer">' : e(w.name.slice(0, 1))) + '</span>';
    const head = (k, v) => '<div class="br"><div><div class="k">' + k + '</div><div class="v">' + e(v) + '</div></div><div class="who">' + av + '<div><b>' + e(w.name) + '</b></div></div></div>';
    const foot = '<div class="ft"><b style="font-size:13px">韭菜紀錄</b><div class="k" style="font-weight:400">' + today() + ' 產生</div></div>';
    let h;
    if (D.type === 'range') {
      h = head('期間', D.period) + '<div style="margin-top:26px" class="k">區間報酬率</div><div class="big ' + cl(D.r) + '">' + sg(D.r) + '</div>' +
        '<div class="v ' + cl(D.pl) + '" style="font-size:17px">' + sn(D.pl) + ' 元</div>' +
        (D.today != null ? '<div class="row" style="margin-top:16px"><div><div class="k">今日</div><div class="v ' + cl(D.today) + '">' + sg(D.today) + '</div></div></div>' : '') +
        (D.best ? '<div class="cut"></div><div class="k">表現最好</div><div class="row" style="align-items:baseline"><div style="font-size:17px;font-weight:700">' + e(D.best[0]) + '</div><div class="v ' + cl(D.best[1]) + '" style="flex:none">' + sg(D.best[1]) + '</div></div>' : '') + foot;
    } else {
      h = head('成交日', D.date) + '<div style="margin-top:22px;display:flex;align-items:center;gap:8px;flex-wrap:wrap"><span style="font-size:19px;font-weight:900">' + e(D.name) + '</span>' + (D.tag ? '<span class="tg">' + e(D.tag) + '</span>' : '') + '</div>' +
        '<div class="big ' + cl(D.r) + '" style="margin-top:6px">' + sg(D.r) + '</div><div class="v ' + cl(D.pl) + '" style="font-size:17px">' + sn(D.pl) + ' 元</div>' +
        '<div class="cut"></div><div class="row"><div><div class="k">成本均價</div><div class="v">' + num(D.buy) + '</div></div><div><div class="k">賣出</div><div class="v">' + num(D.sell) + '</div></div><div><div class="k">股數</div><div class="v">' + num(D.qty) + '</div></div></div>' + foot;
    }
    root.querySelector('#zc-f').innerHTML = h;
    root.querySelector('#zc-wf').innerHTML = Array(60).fill('<span>' + e(w.name) + '</span>').join('');
    root.querySelector('#zc-wb').innerHTML = Array(40).fill('<span>韭菜紀錄 ' + URL_TXT + '</span>').join('');
  }

  // ---- 動作：彈簧 ----
  const S = {rx: {x: 0, v: 0, t: 0}, ry: {x: 0, v: 0, t: 0}, ty: {x: 0, v: 0, t: 0}, s: {x: 1, v: 0, t: 1}};
  let drag = null, raf = 0, last = 0, entering = false;
  const spring = (p, k, c, dt) => { const a = -k * (p.x - p.t) - c * p.v; p.v += a * dt; p.x += p.v * dt; };
  function paint() {
    const rx = S.rx.x, ry = S.ry.x, cs = card.style;
    cs.setProperty('--rx', rx.toFixed(2) + 'deg'); cs.setProperty('--ry', ry.toFixed(2) + 'deg');
    cs.setProperty('--ty', S.ty.x.toFixed(1) + 'px'); cs.setProperty('--s', S.s.x.toFixed(3));
    let r = ((ry % 360) + 540) % 360 - 180; if (Math.abs(r) > 90) r = r > 0 ? r - 180 : r + 180;
    const tilt = Math.min(1, Math.hypot(r, rx) / 40);
    cs.setProperty('--px', (50 - r * 1.6).toFixed(1) + '%'); cs.setProperty('--py', (40 + rx * 1.6).toFixed(1) + '%');
    cs.setProperty('--hp', (50 + r * 1.4 - rx * .8).toFixed(1) + '%'); cs.setProperty('--ho', (.12 + tilt * .6).toFixed(3));
  }
  function tick(now) {
    raf = 0;
    const dt = Math.min(.032, (now - (last || now)) / 1000 || .016); last = now;
    if (!drag) { spring(S.ry, entering ? 38 : 120, entering ? 7.5 : 14, dt); spring(S.rx, 140, 15, dt); spring(S.ty, 90, 13, dt); spring(S.s, 110, 13, dt); }
    paint();
    const moving = drag || ['rx', 'ry', 'ty', 's'].some(n => Math.abs(S[n].x - S[n].t) > .02 || Math.abs(S[n].v) > .05);
    if (moving && root.classList.contains('on')) raf = requestAnimationFrame(tick); else { entering = false; last = 0; }
  }
  const go = () => { if (!raf) raf = requestAnimationFrame(tick); };
  function enter() {
    if (RM) { S.ry.x = S.ry.t = 0; S.rx.x = 0; S.ty.x = 0; S.s.x = 1; paint(); return; }
    entering = true;
    Object.assign(S.ry, {x: -470, v: 0, t: 0}); Object.assign(S.rx, {x: 18, v: 0, t: 0});
    Object.assign(S.ty, {x: 70, v: 0, t: 0}); Object.assign(S.s, {x: .72, v: 0, t: 1});
    last = 0; go();
  }
  card.addEventListener('pointerdown', ev => {
    card.setPointerCapture(ev.pointerId); entering = false;
    drag = {x: ev.clientX, y: ev.clientY, rx: S.rx.x, ry: S.ry.x, lx: ev.clientX, lt: performance.now(), vx: 0};
    S.s.t = 1.03; go();
  });
  card.addEventListener('pointermove', ev => {
    if (!drag) return;
    const now = performance.now();
    S.ry.x = drag.ry + (ev.clientX - drag.x) * .55;
    S.rx.x = Math.max(-40, Math.min(40, drag.rx - (ev.clientY - drag.y) * .4));
    const dtm = now - drag.lt; if (dtm > 0) { drag.vx = drag.vx * .6 + ((ev.clientX - drag.lx) / dtm) * .4; drag.lx = ev.clientX; drag.lt = now; }
    S.s.x += (1.03 - S.s.x) * .2; go();
  });
  const release = () => {
    if (!drag) return;
    const v = drag.vx * 1000 * .55; drag = null;
    S.ry.v = v; S.s.t = 1; S.rx.t = 0;
    S.ry.t = Math.round((S.ry.x + v * .18) / 180) * 180;   // 停在最近的正面或背面，甩得用力就翻面
    last = 0; go();
  };
  card.addEventListener('pointerup', release);
  card.addEventListener('pointercancel', release);

  function open(d) {
    D = d; draw();
    root.classList.add('on'); document.body.classList.add('zq-card-open');
    if (window.zqBar) zqBar();
    paint(); setTimeout(enter, 120);
  }
  function close() { root.classList.remove('on'); document.body.classList.remove('zq-card-open'); if (window.zqBar) zqBar(); }
  root.querySelector('#zc-x').onclick = close;

  // ---- 存成圖片：照卡片正面畫一張 1080×1440 的圖 ----
  function loadImg(src) {
    return new Promise(res => { if (!src) return res(null); const im = new Image(); if (!/^data:/.test(src)) im.crossOrigin = 'anonymous'; im.referrerPolicy = 'no-referrer'; im.onload = () => res(im); im.onerror = () => res(null); im.src = src; setTimeout(() => res(null), 4000); });
  }
  async function image() {
    const W = 1080, H = 1440, cw = 780, ch = cw * 440 / 300, x0 = (W - cw) / 2, y0 = (H - ch) / 2 - 20, k = cw / 300;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    const bg = g.createRadialGradient(W / 2, H * .38, 0, W / 2, H * .38, H * .8); bg.addColorStop(0, '#202128'); bg.addColorStop(.62, '#050508'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const F = '-apple-system,"PingFang TC","Noto Sans TC",sans-serif', M = 'ui-monospace,"SF Mono",Menlo,monospace';
    const shape = () => { g.beginPath(); g.roundRect(x0, y0, cw, ch, 18 * k); g.closePath(); };
    g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 60; g.shadowOffsetY = 30; shape(); g.fillStyle = '#888'; g.fill(); g.restore();
    g.save(); shape(); g.clip();
    g.globalCompositeOperation = 'source-over';
    const mg = g.createLinearGradient(x0, y0, x0 + cw, y0 + ch); [['#74777c', 0], ['#9b9ea2', .2], ['#7d8085', .38], ['#a6a9ad', .55], ['#72757a', .74], ['#909398', 1]].forEach(([col, o]) => mg.addColorStop(o, col));
    g.fillStyle = mg; g.fillRect(x0, y0, cw, ch);
    g.fillStyle = 'rgba(255,255,255,.08)'; for (let y = 0; y < ch; y += 3 * k / 1.5) g.fillRect(x0, y0 + y, cw, 1);
    const hl = g.createLinearGradient(x0, y0, x0 + cw, y0 + ch); hl.addColorStop(.3, 'rgba(255,255,255,0)'); hl.addColorStop(.48, 'rgba(255,255,255,.22)'); hl.addColorStop(.68, 'rgba(255,255,255,0)'); g.fillStyle = hl; g.fillRect(x0, y0, cw, ch);
    // 浮水印
    const w = who();
    g.save(); g.translate(x0 + cw / 2, y0 + ch / 2); g.rotate(-28 * Math.PI / 180); g.fillStyle = 'rgba(20,22,26,.055)'; g.font = '900 ' + (18 * k) + 'px ' + F;
    const tw = g.measureText(w.name).width + 26 * k; for (let yy = -ch; yy < ch; yy += 34 * k) for (let xx = -cw * 1.2 + ((yy / (34 * k)) % 2) * tw / 2; xx < cw * 1.2; xx += tw) g.fillText(w.name, xx, yy);
    g.restore();
    // 外框
    g.strokeStyle = 'rgba(40,42,46,.55)'; g.lineWidth = 1.2 * k; g.beginPath(); g.roundRect(x0 + 9 * k, y0 + 9 * k, cw - 18 * k, ch - 18 * k, 12 * k); g.stroke();
    g.restore();
    // 票券缺口
    g.save(); g.globalCompositeOperation = 'destination-out'; [y0, y0 + ch].forEach(yy => { g.beginPath(); g.arc(x0 + cw / 2, yy, 13 * k, 0, Math.PI * 2); g.fill(); }); g.restore();
    g.save(); g.globalCompositeOperation = 'destination-over'; g.fillStyle = bg; g.fillRect(0, 0, W, H); g.restore();
    // 文字
    const L = x0 + 22 * k, R = x0 + cw - 22 * k, T = y0 + 30 * k, up = '#d9505e', dn = '#2f9a72', ink = '#14161a', mute = '#2c2f34';
    const col = v => v > 0 ? up : v < 0 ? dn : ink;
    const txt = (s, x, y, font, color, align) => { g.font = font; g.fillStyle = color; g.textAlign = align || 'left'; g.textBaseline = 'alphabetic'; g.fillText(s, x, y); };
    const lbl = (s, x, y, align) => txt(s, x, y, '700 ' + 11 * k + 'px ' + F, mute, align);
    // 右上：大頭貼＋名字
    const r = 17 * k, cx = R - r, cy = T + r - 2 * k, im = await loadImg(w.pic);
    g.save(); g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.closePath(); g.fillStyle = '#2b3038'; g.fill(); g.clip();
    if (im) { try { g.drawImage(im, cx - r, cy - r, r * 2, r * 2); } catch (er) {} } else { txt(w.name.slice(0, 1), cx, cy + 5.5 * k, '700 ' + 15 * k + 'px ' + F, '#fff', 'center'); }
    g.restore(); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 2 * k; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
    txt(w.name.length > 8 ? w.name.slice(0, 8) + '…' : w.name, cx - r - 8 * k, cy + 5 * k, '700 ' + 14 * k + 'px ' + F, ink, 'right');
    let y = T + 10 * k;
    if (D.type === 'range') {
      lbl('期間', L, y); txt(D.period, L, y + 17 * k, '500 ' + 13 * k + 'px ' + M, ink);
      y = T + 70 * k; lbl('區間報酬率', L, y); txt(sg(D.r), L, y + 52 * k, '900 ' + 52 * k + 'px ' + F, col(D.r));
      txt(sn(D.pl) + ' 元', L, y + 78 * k, '500 ' + 17 * k + 'px ' + M, col(D.pl));
      if (D.today != null) { lbl('今日', L, y + 112 * k); txt(sg(D.today), L, y + 130 * k, '500 ' + 15 * k + 'px ' + M, col(D.today)); }
      if (D.best) { const yb = y + 160 * k; g.strokeStyle = 'rgba(20,22,26,.25)'; g.setLineDash([5 * k, 4 * k]); g.lineWidth = 1.5 * k; g.beginPath(); g.moveTo(x0, yb); g.lineTo(x0 + cw, yb); g.stroke(); g.setLineDash([]);
        lbl('表現最好', L, yb + 26 * k); txt(D.best[0], L, yb + 48 * k, '700 ' + 17 * k + 'px ' + F, ink); txt(sg(D.best[1]), R, yb + 48 * k, '500 ' + 15 * k + 'px ' + M, col(D.best[1]), 'right'); }
    } else {
      lbl('成交日', L, y); txt(D.date, L, y + 17 * k, '500 ' + 13 * k + 'px ' + M, ink);
      y = T + 80 * k; txt(D.name, L, y, '900 ' + 19 * k + 'px ' + F, ink);
      if (D.tag) { g.font = '900 ' + 19 * k + 'px ' + F; const nw = g.measureText(D.name).width; g.font = '700 ' + 11 * k + 'px ' + F; const tw2 = g.measureText(D.tag).width + 18 * k;
        g.fillStyle = 'rgba(20,22,26,.1)'; g.beginPath(); g.roundRect(L + nw + 8 * k, y - 15 * k, tw2, 20 * k, 10 * k); g.fill(); txt(D.tag, L + nw + 8 * k + tw2 / 2, y - 1 * k, '700 ' + 11 * k + 'px ' + F, mute, 'center'); }
      txt(sg(D.r), L, y + 58 * k, '900 ' + 52 * k + 'px ' + F, col(D.r)); txt(sn(D.pl) + ' 元', L, y + 84 * k, '500 ' + 17 * k + 'px ' + M, col(D.pl));
      const yb = y + 104 * k; g.strokeStyle = 'rgba(20,22,26,.25)'; g.setLineDash([5 * k, 4 * k]); g.lineWidth = 1.5 * k; g.beginPath(); g.moveTo(x0, yb); g.lineTo(x0 + cw, yb); g.stroke(); g.setLineDash([]);
      [['成本均價', num(D.buy)], ['賣出', num(D.sell)], ['股數', num(D.qty)]].forEach(([a, b], i) => { const xx = L + i * (cw - 44 * k) / 3; lbl(a, xx, yb + 26 * k); txt(b, xx, yb + 45 * k, '500 ' + 15 * k + 'px ' + M, ink); });
    }
    txt('韭菜紀錄', L, y0 + ch - 44 * k, '700 ' + 13 * k + 'px ' + F, ink); txt(today() + ' 產生', L, y0 + ch - 28 * k, '400 ' + 11 * k + 'px ' + F, mute);
    txt(URL_TXT, W / 2, H - 70, '500 26px ' + M, 'rgba(255,255,255,.45)', 'center');
    return new Promise(res => c.toBlob(b => res(b), 'image/png'));
  }
  root.querySelector('#zc-s').onclick = async () => {
    const btn = root.querySelector('#zc-s'); btn.disabled = true; btn.textContent = '產生中…';
    try {
      const b = await image(); if (!b) throw new Error('畫不出來');
      const file = new File([b], '韭菜紀錄曬單.png', {type: 'image/png'});
      if (typeof NATIVE !== 'undefined' && NATIVE && typeof nativeShare === 'function') await nativeShare(file);
      else if (navigator.canShare && navigator.canShare({files: [file]})) { try { await navigator.share({files: [file], title: '韭菜紀錄'}); } catch (er) { if (er.name !== 'AbortError') throw er; } }
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
    } catch (er) { if (typeof toast === 'function') toast('存圖失敗：' + (er.message || er)); }
    finally { btn.disabled = false; btn.textContent = '存成圖片分享'; }
  };

  // ---- 入口 ----
  window.zqCard = {
    async range() {
      const d = typeof ovData !== 'undefined' ? ovData : null; if (!d || d.empty) { if (typeof toast === 'function') toast('還沒有績效資料'); return; }
      const rr = (typeof ovRange !== 'undefined' && ovRange) || {};
      let best = null;
      try { const h = await call('appHoldings'); h.forEach(x => { if (x.cost > 0) { const r = x.pl / x.cost; if (!best || r > best[1]) best = [shortName(x.name) + ' ' + ((x.name.match(/（(.+)）$/) || [])[1] || ''), r]; } }); } catch (er) {}
      const label = (document.querySelector('#ov-rangebox button.on') || {}).textContent || '';
      const fm = s => s ? (+s.slice(5, 7)) + '/' + (+s.slice(8, 10)) : '';
      // 報酬率用「投入報酬」（區間損益 ÷ 期初市值＋淨投入），跟損益金額同一個方向
      const base = (d.mv || 0) - (d.rangePl || 0), r = base > 0 && d.mv > 0 ? d.rangePl / base : d.rangeR;
      open({type: 'range', period: fm(rr.from) + ' – ' + fm(rr.to) + (label ? ' · ' + label : ''), r, pl: d.rangePl, today: d.todayR, best});
    },
    async trade(x) {
      let r = null;
      try { const list = await call('appRealized', x.d, x.d); r = list.find(y => y.row === x.row && y.name === x.name) || list.find(y => y.name === x.name && +y.units === +x.units) || null; } catch (er) {}
      if (!r) { if (typeof toast === 'function') toast('這筆還算不出損益'); return; }
      const code = (r.name.match(/（(.+)）$/) || [])[1] || '';
      open({type: 'trade', date: r.d.replace(/-/g, '/'), name: shortName(r.name) + ' ' + code, tag: r.dt ? '當沖' : /融資/.test(r.item) ? '融資' : /融券/.test(r.item) ? '融券' : '',
        r: r.r, pl: r.pl, buy: r.units ? Math.round(r.cost / r.units * 100) / 100 : 0, sell: r.price, qty: r.units});
    },
    close,
    image: () => image(),
  };
})();
