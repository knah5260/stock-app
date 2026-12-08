// ---------- 曬單卡：金屬質感績效卡（期間績效／單筆交易），翻滾出場、手指拖動轉角度、存成圖片分享 ----------
// zqCard.range()：總覽目前選的期間；zqCard.trade(x)：一筆賣出（appRealized 的資料）
(function () {
  const URL_TXT = 'knah5260.github.io/stock-app';
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const st = document.createElement('style');
  st.textContent = `
#zc{position:fixed;inset:0;z-index:300;}
body.zq-card-open .toast{z-index:400!important}
#zc{display:none;background:radial-gradient(120% 70% at 50% 38%,rgba(32,33,40,.97),rgba(5,5,8,.98) 62%);color:#eee;touch-action:none;-webkit-user-select:none;user-select:none}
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
#zc .up{color:#b3192d}#zc .dn{color:#0b6b45}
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
#zc .bar button{height:48px;padding:0 18px;border-radius:99px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.1);color:#f2f2f5;font-size:15px;font-weight:700;-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}
#zc .bar button:active{transform:scale(.96)}
#zc .bar .pri{background:#f2f2f5;color:#111;border-color:transparent}`;
  document.head.appendChild(st);
  const LOGO = (s, w) => '<svg viewBox="0 0 40 40" width="' + s + '" height="' + s + '" aria-hidden="true"><path d="M20 35c0-11 1-20 9-28M20 35c0-9-2-16-10-22M20 35V9" fill="none" stroke="#14161a" stroke-width="' + w + '" stroke-linecap="round"/></svg>';
  const root = document.createElement('div'); root.id = 'zc'; root.setAttribute('data-glass-skip', ''); root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', '曬單卡');
  const layers = '<div class="mt"></div><div class="ho"></div><div class="sh"></div><div class="rim"></div>';
  root.innerHTML = '<div class="zc-top">曬單卡<small>拖動卡片轉角度，用力甩可以翻面</small></div>' +
    '<div class="zc-st"><div class="cc" id="zc-c"><div class="shd"></div>' +
    '<div class="fc"><div class="fi">' + layers + '<div class="wm" id="zc-wf"></div><div class="ct" id="zc-f"></div><div class="gl"></div><div class="ed"></div></div></div>' +
    '<div class="fc bk"><div class="fi">' + layers + '<div class="wm u" id="zc-wb"></div><div class="bkl">' + LOGO(26, 3) + '<div><b style="font-size:14px;letter-spacing:.12em;display:block">韭菜紀錄</b><span>' + URL_TXT + '</span></div></div><div class="gl"></div><div class="ed"></div></div></div>' +
    '</div></div><div class="bar"><button id="zc-x">關閉</button><button id="zc-s">存圖片</button><button class="pri" id="zc-v">存成影片</button></div>';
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
    const cut = '<div class="cut"></div>';
    let h = head(D.k0, D.v0);
    h += D.name ? '<div style="margin-top:22px;display:flex;align-items:center;gap:8px;flex-wrap:wrap"><span style="font-size:19px;font-weight:900">' + e(D.name) + '</span>' + (D.tag ? '<span class="tg">' + e(D.tag) + '</span>' : '') + '</div><div style="height:6px"></div>'
      : '<div style="margin-top:26px" class="k">' + e(D.rl) + '</div>';
    // 大數字（總交易量）：不換行，太長就縮小；單位小字放在數字右下
    const bfs = D.big != null ? Math.min(46, Math.floor(240 / (String(D.big).length * .62 + (D.unit ? .9 : 0)))) : 0;
    h += D.big != null ? '<div class="big" style="font-size:' + bfs + 'px;margin-top:8px;color:#14161a;white-space:nowrap">' + e(D.big) + (D.unit ? '<span style="font-size:.38em;font-weight:700;margin-left:4px">' + e(D.unit) + '</span>' : '') + '</div><div class="v" style="font-size:17px">' + e(D.sub || '') + '</div>'
      : '<div class="big ' + cl(D.r) + '">' + sg(D.r) + '</div><div class="v ' + cl(D.pl) + '" style="font-size:17px">' + sn(D.pl) + ' 元</div>';
    if (D.cells) h += cut + '<div class="row">' + D.cells.map(([a, b, c2]) => '<div><div class="k">' + e(a) + '</div><div class="v" style="' + (c2 ? 'color:' + c2 : '') + '">' + e(b) + '</div></div>').join('') + '</div>';
    if (D.best) h += cut + '<div class="k">' + e(D.bestL || '表現最好') + '</div><div class="row" style="align-items:baseline"><div style="font-size:17px;font-weight:700">' + e(D.best[0]) + '</div><div class="v ' + cl(D.best[1]) + '" style="flex:none">' + sg(D.best[1]) + '</div></div>';
    h += foot;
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
    D = d; draw(); ready = null; root.querySelector('#zc-s').textContent = '存圖片'; root.querySelector('#zc-s').classList.remove('pri'); root.querySelector('#zc-v').textContent = '存成影片';
    root.classList.add('on'); document.body.classList.add('zq-card-open');
    if (window.zqBar) zqBar();
    paint(); setTimeout(enter, 120);
  }
  // 關掉以後請頁面上的液態玻璃重畫一次背景（不然會留著卡片的殘影）
  function close() { root.classList.remove('on'); document.body.classList.remove('zq-card-open'); if (window.zqBar) zqBar(); requestAnimationFrame(() => dispatchEvent(new Event('resize'))); }
  root.querySelector('#zc-x').onclick = close;

  // ---- 卡面：把正面／背面畫成一張透明底的圖（存圖、錄影片都用這個）----
  function loadImg(src) {
    return new Promise(res => { if (!src) return res(null); const im = new Image(); if (!/^data:/.test(src)) im.crossOrigin = 'anonymous'; im.referrerPolicy = 'no-referrer'; im.onload = () => res(im); im.onerror = () => res(null); im.src = src; setTimeout(() => res(null), 4000); });
  }
  const F = '-apple-system,"PingFang TC","Noto Sans TC",sans-serif', MO = 'ui-monospace,"SF Mono",Menlo,monospace';
  async function face(side) {
    const k = 3, cw = 300 * k, ch = 440 * k, c = document.createElement('canvas'); c.width = cw; c.height = ch;
    const g = c.getContext('2d'), w = who();
    g.save(); g.beginPath(); g.roundRect(0, 0, cw, ch, 18 * k); g.clip();
    const mg = g.createLinearGradient(0, 0, cw, ch); [['#74777c', 0], ['#9b9ea2', .2], ['#7d8085', .38], ['#a6a9ad', .55], ['#72757a', .74], ['#909398', 1]].forEach(([col, o]) => mg.addColorStop(o, col));
    g.fillStyle = mg; g.fillRect(0, 0, cw, ch);
    g.fillStyle = 'rgba(255,255,255,.08)'; for (let y = 0; y < ch; y += 2 * k) g.fillRect(0, y, cw, 1);
    // 浮水印：正面＝名字，背面＝韭菜紀錄＋網址
    const wm = side === 'front' ? w.name : '韭菜紀錄 ' + URL_TXT, fs = side === 'front' ? 18 : 13;
    g.save(); g.translate(cw / 2, ch / 2); g.rotate(-28 * Math.PI / 180); g.fillStyle = side === 'front' ? 'rgba(20,22,26,.07)' : 'rgba(20,22,26,.09)'; g.font = '900 ' + fs * k + 'px ' + F;
    const tw = g.measureText(wm).width + 24 * k; let n = 0;
    for (let yy = -ch; yy < ch; yy += (fs + 16) * k, n++) for (let xx = -cw * 1.3 + (n % 2) * tw / 2; xx < cw * 1.3; xx += tw) g.fillText(wm, xx, yy);
    g.restore();
    g.strokeStyle = 'rgba(40,42,46,.55)'; g.lineWidth = 1.2 * k; g.beginPath(); g.roundRect(9 * k, 9 * k, cw - 18 * k, ch - 18 * k, 12 * k); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 1.5 * k; g.beginPath(); g.roundRect(.75 * k, .75 * k, cw - 1.5 * k, ch - 1.5 * k, 18 * k); g.stroke();
    g.restore();
    const txt = (s, x, y, font, color, align) => { g.font = font; g.fillStyle = color; g.textAlign = align || 'left'; g.textBaseline = 'alphabetic'; g.fillText(s, x, y); };
    const ink = '#14161a', mute = '#2c2f34', up = '#b3192d', dn = '#0b6b45', col = v => v > 0 ? up : v < 0 ? dn : ink;
    if (side === 'back') {
      const bx = cw - 24 * k, by = ch - 28 * k;
      txt('韭菜紀錄', bx, by - 14 * k, '700 ' + 14 * k + 'px ' + F, ink, 'right');
      txt(URL_TXT, bx, by, '500 ' + 9.5 * k + 'px ' + MO, '#2f3238', 'right');
      g.font = '700 ' + 14 * k + 'px ' + F; const lw = Math.max(g.measureText('韭菜紀錄').width, (g.font = '500 ' + 9.5 * k + 'px ' + MO, g.measureText(URL_TXT).width));
      g.save(); g.translate(bx - lw - 34 * k, by - 22 * k); g.scale(26 * k / 40, 26 * k / 40); g.strokeStyle = ink; g.lineWidth = 3; g.lineCap = 'round';
      g.stroke(new Path2D('M20 35c0-11 1-20 9-28M20 35c0-9-2-16-10-22M20 35V9')); g.restore();
    } else {
      const L = 22 * k, R = cw - 22 * k, T = 30 * k, lbl = (s, x, y, a) => txt(s, x, y, '700 ' + 11 * k + 'px ' + F, mute, a);
      const r = 17 * k, cx = R - r, cy = T + r - 2 * k, im = await loadImg(w.pic);
      g.save(); g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fillStyle = '#2b3038'; g.fill(); g.clip();
      if (im) { try { g.drawImage(im, cx - r, cy - r, r * 2, r * 2); } catch (er) {} } else txt(w.name.slice(0, 1), cx, cy + 5.5 * k, '700 ' + 15 * k + 'px ' + F, '#fff', 'center');
      g.restore(); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 2 * k; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
      txt(w.name.length > 8 ? w.name.slice(0, 8) + '…' : w.name, cx - r - 8 * k, cy + 5 * k, '700 ' + 14 * k + 'px ' + F, ink, 'right');
      const dash = yb => { g.strokeStyle = 'rgba(20,22,26,.25)'; g.setLineDash([5 * k, 4 * k]); g.lineWidth = 1.5 * k; g.beginPath(); g.moveTo(0, yb); g.lineTo(cw, yb); g.stroke(); g.setLineDash([]); };
      // 三格：每格寬度固定，數字太長就縮小字，格子之間留空隙（不會黏成一串）
      const cells = (yb, list) => { const cwid = (cw - 44 * k) / list.length; list.forEach(([a, b, c2], i) => { const xx = L + i * cwid; lbl(a, xx, yb + 26 * k);
        let fz = 15; g.font = '500 ' + fz * k + 'px ' + MO; while (fz > 9 && g.measureText(b).width > cwid - 10 * k) { fz -= .5; g.font = '500 ' + fz * k + 'px ' + MO; }
        txt(b, xx, yb + 45 * k, '500 ' + fz * k + 'px ' + MO, c2 || ink); }); };
      lbl(D.k0, L, T + 10 * k); txt(D.v0, L, T + 27 * k, '500 ' + 13 * k + 'px ' + MO, ink);
      let y = T + 70 * k;
      if (D.name) { txt(D.name, L, y + 10 * k, '900 ' + 19 * k + 'px ' + F, ink);
        if (D.tag) { g.font = '900 ' + 19 * k + 'px ' + F; const nw = g.measureText(D.name).width; g.font = '700 ' + 11 * k + 'px ' + F; const t2 = g.measureText(D.tag).width + 18 * k;
          g.fillStyle = 'rgba(20,22,26,.1)'; g.beginPath(); g.roundRect(L + nw + 8 * k, y - 5 * k, t2, 20 * k, 10 * k); g.fill(); txt(D.tag, L + nw + 8 * k + t2 / 2, y + 9 * k, '700 ' + 11 * k + 'px ' + F, mute, 'center'); }
        y += 22 * k; }
      else lbl(D.rl, L, y);
      if (D.big != null) {
        let fsz = 46; g.font = '900 ' + fsz * k + 'px ' + F;
        const uw = () => D.unit ? (g.font = '700 ' + fsz * .38 * k + 'px ' + F, g.measureText(D.unit).width + 4 * k) : 0;
        const bw = () => (g.font = '900 ' + fsz * k + 'px ' + F, g.measureText(D.big).width);
        while (fsz > 20 && bw() + uw() > cw - 44 * k) fsz -= 1;
        const w1 = bw(); txt(D.big, L, y + 50 * k, '900 ' + fsz * k + 'px ' + F, ink);
        if (D.unit) txt(D.unit, L + w1 + 4 * k, y + 50 * k, '700 ' + fsz * .38 * k + 'px ' + F, ink);
        txt(D.sub || '', L, y + 78 * k, '500 ' + 17 * k + 'px ' + MO, ink);
      }
      else { txt(sg(D.r), L, y + 52 * k, '900 ' + 52 * k + 'px ' + F, col(D.r)); txt(sn(D.pl) + ' 元', L, y + 78 * k, '500 ' + 17 * k + 'px ' + MO, col(D.pl)); }
      if (D.cells) { dash(y + 98 * k); cells(y + 98 * k, D.cells); }
      if (D.best) { const yb = y + (D.cells ? 160 : 100) * k; dash(yb); lbl(D.bestL || '表現最好', L, yb + 26 * k); txt(D.best[0], L, yb + 48 * k, '700 ' + 17 * k + 'px ' + F, ink); txt(sg(D.best[1]), R, yb + 48 * k, '500 ' + 15 * k + 'px ' + MO, col(D.best[1]), 'right'); }
      txt('韭菜紀錄', L, ch - 44 * k, '700 ' + 13 * k + 'px ' + F, ink); txt(today() + ' 產生', L, ch - 28 * k, '400 ' + 11 * k + 'px ' + F, mute);
    }
    // 票券缺口
    g.globalCompositeOperation = 'destination-out'; [0, ch].forEach(yy => { g.beginPath(); g.arc(cw / 2, yy, 13 * k, 0, Math.PI * 2); g.fill(); });
    return c;
  }
  const bgFill = (g, W, H) => { const bg = g.createRadialGradient(W / 2, H * .38, 0, W / 2, H * .38, H * .8); bg.addColorStop(0, '#202128'); bg.addColorStop(.62, '#050508'); g.fillStyle = bg; g.fillRect(0, 0, W, H); };
  async function image() {
    const W = 1080, H = 1440, f = await face('front'), cw = 780, ch = cw * 440 / 300, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'); bgFill(g, W, H);
    g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 60; g.shadowOffsetY = 30; g.drawImage(f, (W - cw) / 2, (H - ch) / 2 - 20, cw, ch); g.restore();
    g.font = '500 26px ' + MO; g.fillStyle = 'rgba(255,255,255,.45)'; g.textAlign = 'center'; g.fillText(URL_TXT, W / 2, H - 70);
    return new Promise(res => c.toBlob(b => res(b), 'image/png'));
  }

  // ---- 錄影片：用 WebGL 把卡片畫成 3D（翻滾出場＋左右擺動、跟著角度的反光），邊畫邊錄 ----
  const VS = 'attribute vec2 p;uniform mat4 M;uniform vec2 sz;varying vec2 uv;void main(){uv=vec2(p.x+.5,.5-p.y);gl_Position=M*vec4(p*sz,0.,1.);}';
  const FS = 'precision mediump float;varying vec2 uv;uniform sampler2D tf,tb;uniform float hp,tilt,gx,gy;' +
    'vec3 hue(float h){return clamp(abs(mod(h*6.+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.);}' +
    'void main(){vec2 q=gl_FrontFacing?uv:vec2(1.-uv.x,uv.y);vec4 c=gl_FrontFacing?texture2D(tf,q):texture2D(tb,q);if(c.a<.02)discard;' +
    'float s=q.x*.5+q.y*.87;float band=exp(-pow((s-hp)*5.,2.));vec2 g=fract(q*vec2(300.,440.)/7.)-.5;float dots=smoothstep(.24,.16,length(g));' +
    'vec3 col=c.rgb+hue(s*2.5+hp)*dots*(.04+.18*tilt)+vec3(band*(.05+.22*tilt));float d=distance(q,vec2(gx,gy));col*=.8+.24*exp(-d*d*3.);' +
    'gl_FragColor=vec4(col,c.a);}';
  function mat(ry, rx, ty, s, asp) {
    const f = 1 / Math.tan(22 * Math.PI / 180), n = .1, fr = 20, dz = -3.2;
    const P = [f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (fr + n) / (n - fr), -1, 0, 0, 2 * fr * n / (n - fr), 0];
    const a = ry * Math.PI / 180, b = rx * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    // 先繞 Y 再繞 X，縮放、往下移
    const R = [ca * s, sb * sa * s, -cb * sa * s, 0, 0, cb * s, sb * s, 0, sa * s, -sb * ca * s, cb * ca * s, 0, 0, ty, dz, 1];
    const o = new Array(16).fill(0);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[j * 4 + i] += P[k * 4 + i] * R[j * 4 + k];
    return o;
  }
  async function video(onProg) {
    const W = 720, H = 960;
    const [ft, bt] = await Promise.all([face('front'), face('back')]);
    const gc = document.createElement('canvas'); gc.width = W; gc.height = H;
    const gl = gc.getContext('webgl', {premultipliedAlpha: false, preserveDrawingBuffer: true, antialias: true, alpha: true});
    if (!gl) throw new Error('這台裝置不能錄影片');
    const sh = (t, src) => { const x = gl.createShader(t); gl.shaderSource(x, src); gl.compileShader(x); return x; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-.5, -.5, .5, -.5, -.5, .5, .5, .5]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const tex = (cv, u) => { gl.activeTexture(gl.TEXTURE0 + u); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(p => gl.texParameteri(gl.TEXTURE_2D, p, gl.LINEAR));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); };
    tex(ft, 0); tex(bt, 1);
    const U = n => gl.getUniformLocation(pr, n);
    gl.uniform1i(U('tf'), 0); gl.uniform1i(U('tb'), 1); gl.uniform2f(U('sz'), 1.2, 1.2 * 440 / 300);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.viewport(0, 0, W, H);
    const out = document.createElement('canvas'); out.width = W; out.height = H; const og = out.getContext('2d');
    const stream = out.captureStream ? out.captureStream(30) : null;
    if (!stream || !window.MediaRecorder) throw new Error('這台裝置不能錄影片');
    const types = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
    const type = types.find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
    const rec = new MediaRecorder(stream, type ? {mimeType: type, videoBitsPerSecond: 8e6} : {videoBitsPerSecond: 8e6});
    const chunks = []; rec.ondataavailable = e2 => { if (e2.data && e2.data.size) chunks.push(e2.data); };
    const done = new Promise(res => { rec.onstop = res; });
    // 動作：彈簧翻滾出場，停穩後左右、上下輕輕擺
    const Q = {ry: {x: -470, v: 0, t: 0}, rx: {x: 18, v: 0, t: 0}, ty: {x: -.22, v: 0, t: 0}, s: {x: .72, v: 0, t: 1}};
    const TOTAL = 6.8, SWAY = 2.3;
    let t = 0, lastT = 0;
    const frame = () => {
      let ry = Q.ry.x, rx = Q.rx.x;
      if (t > SWAY) { const u = Math.min(1, (t - SWAY) / .8), e3 = u * u * (3 - 2 * u), tt = t - SWAY; ry += e3 * 24 * Math.sin(tt * 2 * Math.PI / 3.4); rx += e3 * 8 * Math.sin(tt * 2 * Math.PI / 2.7 + .6); }
      let rr = ((ry % 360) + 540) % 360 - 180; if (Math.abs(rr) > 90) rr = rr > 0 ? rr - 180 : rr + 180;
      const tilt = Math.min(1, Math.hypot(rr, rx) / 40);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniformMatrix4fv(U('M'), false, new Float32Array(mat(ry, rx, Q.ty.x, Q.s.x, W / H)));
      gl.uniform1f(U('hp'), .5 + rr / 120 - rx / 200); gl.uniform1f(U('tilt'), tilt); gl.uniform1f(U('gx'), .5 - rr / 70); gl.uniform1f(U('gy'), .4 + rx / 70);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      bgFill(og, W, H);
      og.save(); og.globalAlpha = .55; og.filter = 'blur(14px)'; og.fillStyle = '#000'; og.beginPath(); og.ellipse(W / 2, H * .9, W * .36 * Math.abs(Math.cos(ry * Math.PI / 180)) + 20, 14, 0, 0, Math.PI * 2); og.fill(); og.restore();
      og.drawImage(gc, 0, 0);
      og.font = '500 20px ' + MO; og.fillStyle = 'rgba(255,255,255,.45)'; og.textAlign = 'center'; og.fillText(URL_TXT, W / 2, H - 34);
    };
    const step = dt => { for (let i = 0; i < 4; i++) { const h = dt / 4; spring(Q.ry, 38, 7.5, h); spring(Q.rx, 140, 15, h); spring(Q.ty, 90, 13, h); spring(Q.s, 110, 13, h); } };
    frame(); rec.start(250);
    await new Promise(res => {
      const loop = now => {
        if (!lastT) lastT = now; const dt = Math.min(.05, (now - lastT) / 1000); lastT = now; t += dt;
        step(dt); frame(); if (onProg) onProg(t / TOTAL);
        if (t < TOTAL) requestAnimationFrame(loop); else res();
      };
      requestAnimationFrame(loop);
    });
    rec.stop(); await done;
    const mime = (chunks[0] && chunks[0].type) || type || 'video/mp4';
    return new Blob(chunks, {type: mime.split(';')[0]});
  }
  // 分享：App 用原生分享；網頁版用系統分享（要在點擊當下才能叫，錄完影片已經過了好幾秒，所以先回傳 'tap' 請使用者再點一次）
  async function shareFile(file, fresh) {
    if (typeof NATIVE !== 'undefined' && NATIVE && typeof nativeShare === 'function') { await nativeShare(file); return 'ok'; }
    if (navigator.canShare && navigator.canShare({files: [file]})) {
      if (!fresh) return 'tap';
      try { await navigator.share({files: [file], title: '韭菜紀錄'}); } catch (er) { if (er.name === 'AbortError') return 'ok'; if (er.name === 'NotAllowedError') return 'tap'; throw er; }
      return 'ok';
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    return 'ok';
  }
  let ready = null;   // 網頁版：做好了、等使用者點一下分享的檔案
  const busy = (btn, on, label) => { btn.disabled = on; root.querySelectorAll('.bar button').forEach(b => { if (b !== btn) b.disabled = on; }); if (label) btn.textContent = label; };
  // 做好檔案以後：App 直接分享；網頁版按鈕變成「分享影片／分享圖片」，再點一下才叫系統分享
  const deliver = async (btn, file, label, idle) => {
    const r = await shareFile(file, false);
    if (r !== 'tap') return busy(btn, false, idle);
    ready = {btn, file, idle}; busy(btn, false, label); btn.classList.add('pri');
  };
  const tapReady = async btn => {
    if (!ready || ready.btn !== btn) return false;
    const {file, idle} = ready; ready = null;
    try { const r = await shareFile(file, true); if (r === 'tap') { ready = {btn, file, idle}; return true; } } catch (er) { if (typeof toast === 'function') toast('分享失敗：' + (er.message || er)); }
    btn.textContent = idle; if (btn.id === 'zc-s') btn.classList.remove('pri');
    return true;
  };
  root.querySelector('#zc-s').onclick = async () => {
    const btn = root.querySelector('#zc-s'); if (await tapReady(btn)) return;
    busy(btn, true, '產生中…');
    try { const b = await image(); if (!b) throw new Error('畫不出來'); await deliver(btn, new File([b], '韭菜紀錄曬單.png', {type: 'image/png'}), '分享圖片', '存圖片'); }
    catch (er) { busy(btn, false, '存圖片'); if (typeof toast === 'function') toast('存圖失敗：' + (er.message || er)); }
  };
  root.querySelector('#zc-v').onclick = async () => {
    const btn = root.querySelector('#zc-v'); if (await tapReady(btn)) return;
    busy(btn, true, '錄製中 0%');
    try {
      const b = await video(p => { btn.textContent = '錄製中 ' + Math.min(99, Math.round(p * 100)) + '%'; });
      const ext = /webm/.test(b.type) ? 'webm' : 'mp4';
      await deliver(btn, new File([b], '韭菜紀錄曬單.' + ext, {type: b.type || 'video/mp4'}), '分享影片 ↗', '存成影片');
    } catch (er) { busy(btn, false, '存成影片'); if (typeof toast === 'function') toast('錄影片失敗：' + (er.message || er)); }
  };

  // ---- 入口（持股與績效）----
  const UPC = '#b3192d', DNC = '#0b6b45', colOf = v => v > 0 ? UPC : v < 0 ? DNC : '';
  const codeOf2 = n => (String(n).match(/（(.+)）$/) || [])[1] || '';
  const nm2 = n => shortName(n) + ' ' + codeOf2(n);
  const md2 = s => s ? (+s.slice(5, 7)) + '/' + (+s.slice(8, 10)) : '';
  const period = () => { const rr = (typeof hoRange !== 'undefined' && hoRange) || {}; const lb = (document.querySelector('#ho-rangebox button.on') || {}).textContent || ''; return md2(rr.from) + ' – ' + md2(rr.to) + (lb ? ' · ' + lb : ''); };
  const fmtN = v => P() ? '••••' : Math.round(v || 0).toLocaleString('en-US');
  const tagOf = x => x.dt ? '當沖' : /融資/.test(x.item || '') ? '融資' : /融券/.test(x.item || '') ? '融券' : '';
  window.zqCard = {
    // 目前分頁的總結：未實現＝庫存；已實現＝區間已實現；投資總績效＝區間總損益
    async holdings() {
      const tab = typeof hoTab !== 'undefined' ? hoTab : 'open';
      try {
        if (tab === 'open') {
          const h = await call('appHoldings'); if (!h.length) throw new Error('目前沒有持股');
          const pl = h.reduce((s, x) => s + (x.pl || 0), 0), cost = h.reduce((s, x) => s + (x.cost || 0), 0), mv = h.reduce((s, x) => s + (x.mv || 0), 0);
          let best = null; h.forEach(x => { if (x.cost > 0) { const r = x.pl / x.cost; if (!best || r > best[1]) best = [nm2(x.name), r]; } });
          open({k0: '日期', v0: today(), rl: '庫存報酬', r: cost > 0 ? pl / cost : null, pl, cells: [['持股市值', fmtN(mv)], ['檔數', h.length + ' 檔']], best});
        } else if (tab === 'closed') {
          const r = await call('appRealized', hoRange.from, hoRange.to); if (!r.length) throw new Error('這個區間沒有已實現損益');
          const s = r.reduce((a, x) => a + (x.pl || 0), 0), cost = r.reduce((a, x) => a + (x.cost || 0), 0), w = r.filter(x => x.pl > 0).length;
          let best = null; r.forEach(x => { if (x.r != null && (!best || x.r > best[1])) best = [nm2(x.name), x.r]; });
          open({k0: '期間', v0: period(), rl: '已實現報酬', r: cost > 0 ? s / cost : null, pl: s, cells: [['賣出', r.length + ' 筆'], ['勝率', Math.round(w / r.length * 100) + '%']], best, bestL: '最賺的一筆'});
        } else {
          const b = await call('appPerformance', hoRange.from, hoRange.to); if (!b.length) throw new Error('這個區間沒有持有紀錄');
          const sum = k => b.reduce((a, x) => a + (x[k] || 0), 0), tp = sum('pl'), inv = sum('inv');
          let best = null; b.forEach(x => { if (x.r != null && (!best || x.r > best[1])) best = [nm2(x.name), x.r]; });
          open({k0: '期間', v0: period(), rl: '區間總報酬', r: inv > 0 ? tp / inv : null, pl: tp, cells: [['已實現', sn(sum('real')), colOf(sum('real'))], ['未實現', sn(sum('unreal')), colOf(sum('unreal'))], ['股利', sn(sum('div')), colOf(sum('div'))]], best});
        }
      } catch (er) { if (typeof toast === 'function') toast(er.message || '還沒有資料'); }
    },
    // 一筆賣出（appRealized 的一筆）
    sell(x) {
      open({k0: '成交日', v0: x.d.replace(/-/g, '/'), name: nm2(x.name), tag: tagOf(x), r: x.r, pl: x.pl,
        cells: [['成本均價', x.units ? num(Math.round(x.cost / x.units * 100) / 100) : '—'], ['賣出', num(x.price)], ['股數', num(x.units)]]});
    },
    // 一個批次（投資總績效的一筆）
    batch(x) {
      open({k0: '持有期間', v0: md2(x.start) + ' – ' + (x.hold ? '持有中' : md2(x.end)), name: nm2(x.name), tag: x.hold ? '持有中' : '', r: x.r, pl: x.pl,
        cells: [['投入', fmtN(x.inv)], ['已實現', sn(x.real), colOf(x.real)], ['股利', sn(x.div), colOf(x.div)]]});
    },
    // 區間總交易量（投資總績效上面那張）
    volume(v) {
      open({k0: '期間', v0: period(), rl: '區間總交易量', big: fmtN(v.total), unit: '元', sub: v.n + ' 筆交易',
        cells: [['買進', fmtN(v.buy)], ['賣出', fmtN(v.sell)], ['手續費＋稅', fmtN(v.cost)]]});
    },
    // 交易紀錄裡的一筆賣出
    async trade(x) {
      let r = null;
      try { const list = await call('appRealized', x.d, x.d); r = list.find(y => y.row === x.row && y.name === x.name) || list.find(y => y.name === x.name && +y.units === +x.units) || null; } catch (er) {}
      if (!r) { if (typeof toast === 'function') toast('這筆還算不出損益'); return; }
      this.sell(r);
    },
    close,
    image: () => image(),
    video: () => video(),
  };
})();
