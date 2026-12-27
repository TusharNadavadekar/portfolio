/* Scrolling is travelling. The page is one timeline split into legs; each leg
   has a vehicle that crosses the screen, a title beat and a detail beat. Between
   legs, the next landscape wipes in behind the departing vehicle. */
(() => {
  "use strict";
  const REDUCE = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const TAU = Math.PI * 2;
  const TONES = {
    ink: { F: "#f5f3ea", B: "#000000" }, bone: { F: "#16170f", B: "#f5f3ea" }, mist: { F: "#0f1721", B: "#cbd6e2" }, sky: { F: "#0b1826", B: "#b7d4ec" }
  };
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const span = (v, a, b) => clamp((v - a) / (b - a || 1));
  const smooth = (t) => t * t * (3 - 2 * t);
  const rnd = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

  const cv = document.getElementById("world"), ctx = cv.getContext("2d");
  const brand = document.querySelector(".brand"), topNav = document.querySelector(".bar nav");
  const index = document.getElementById("index"), links = [...index.querySelectorAll("a")];
  const legs = [...document.querySelectorAll(".leg")].map((el) => ({
    el, id: el.id, tone: el.dataset.tone, kind: el.dataset.vehicle, v: VEHICLES[el.dataset.vehicle],
    pin: el.querySelector(".pin"), title: el.querySelector(".title"), view: el.querySelector(".view"), detail: el.querySelector(".detail")
  }));
  const last = legs.length - 1;

  /* ---------- Layout ---------- */
  let range = null, W = 0, H = 0, CH = 0, U = 1, G = 0, wide = false, T = 0;
  function layout() {
    const here = legs.findIndex((l) => pos < l.e), keep = here >= 0 && legs[here].e ? { l: legs[here], q: (pos - legs[here].s) / (legs[here].e - legs[here].s) } : null;
    W = document.documentElement.clientWidth; H = legs[0].pin.offsetHeight; CH = cv.clientHeight;
    const d = Math.min(devicePixelRatio || 1, 2);
    cv.width = W * d; cv.height = CH * d; ctx.setTransform(d, 0, 0, d, 0, 0);
    wide = W >= 1100;
    U = Math.min(H * .34 / 190, W / 560);
    G = H - (wide ? H * .075 : 92);
    T = H * .55;
    let y = 0;
    legs.forEach((l, i) => {
      l.over = l.detail ? Math.max(0, l.detail.offsetHeight - l.view.clientHeight) : 0;
      l.s = y;
      l.d0 = y + H * .5; l.d1 = l.d0 + H * .3;           // title -> detail
      l.cut = .5;
      if (l.kind === "airliner") { l.d0 = y + H * .4; l.d1 = y + H * 1.4; l.cut = .3; } // title clears before the window grows
      const hold = l.kind === "airliner" ? l.d1 + H * .95 + l.over : l.detail ? l.d1 + H * .4 + l.over : y + H * .7;
      l.hold = l.detail ? l.d1 + H * .2 : y;              // detail starts panning
      l.out = hold;                                      // content leaves
      l.e = i === last ? hold + H * .1 : hold + T;
      l.el.style.height = (l.e - l.s + (i === last ? H : 0)) + "px";
      y = l.e;
    });
    range = null;
    if (keep && ready) { pos = target = lerp(keep.l.s, keep.l.e, keep.q); scrollTo(0, target); }
  }

  /* ---------- Construction lines in the sky ---------- */
  const seg = (a, b, c, d, n = 60) => Array.from({ length: n + 1 }, (_, i) => [a + (c - a) * i / n, b + (d - b) * i / n]);
  const arc = (x, y, r, n = 110) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n * TAU - Math.PI / 2; return [x + Math.cos(t) * r, y + Math.sin(t) * r]; });
  const cross = [seg(-4, 0, 4, 0), seg(0, -4, 0, 4)];
  const MOTIFS = [
    [...cross, arc(0, 0, .95), arc(0, 0, 1.55), seg(-3.2, -1.85, 3.2, 1.85), seg(-3.2, 1.85, 3.2, -1.85), arc(-1.55, 0, .6), arc(1.55, 0, .6)],
    [...cross, ...Array.from({ length: 6 }, (_, i) => arc(Math.cos(i * TAU / 6) * .56, Math.sin(i * TAU / 6) * .56, .56)), arc(0, 0, 1.12)],
    [seg(-4, 0, 4, 0), ...[-1, 0, 1].flatMap((i) => [arc(i * .82, 0, .82), seg(i * .82, -4, i * .82, 4)])],
    [...cross, ...[.3, .6, .95, 1.35, 1.8].map((r) => arc(0, 0, r)), seg(-3, -3, 3, 3), seg(-3, 3, 3, -3)]
  ];
  const ptr = { x: 0, y: 0, tx: 0, ty: 0, f: 0, tf: 0 };
  function sky(n, p, F) {
    const u = Math.min(W, H) / 2, e = 1 - (1 - p) ** 2, R = 180;
    ctx.strokeStyle = F; ctx.lineWidth = 1; ctx.globalAlpha = .13;
    for (const path of MOTIFS[n % MOTIFS.length]) {
      const m = Math.floor((path.length - 1) * e);
      if (m < 1) continue;
      ctx.beginPath();
      for (let i = 0; i <= m; i++) {
        let x = W / 2 + path[i][0] * u, y = H * .42 + path[i][1] * u;
        const dx = x - ptr.x, dy = y - ptr.y, d = Math.hypot(dx, dy);
        if (ptr.f > .01 && d < R && d > .1) { const k = (1 - d / R) ** 2 * 70 * ptr.f / d; x += dx * k; y += dy * k; }
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- Landscapes. cam = camera distance in px ---------- */
  const mix = (a, b, t) => { const h = (s, i) => parseInt(s.slice(i, i + 2), 16); return "rgb(" + [1, 3, 5].map((i) => Math.round(lerp(h(a, i), h(b, i), t))).join() + ")"; };
  // One day, chapter by chapter: [top of sky, middle, horizon]
  const SKY = {
    walk: ["#232b52", "#7d5478", "#ffac68"],      // sunrise
    scooter: ["#f5f3ea", "#fcebd0", "#ffd595"],   // early morning
    bike: ["#cbd6e2", "#d9e5ee", "#f8ecd4"],      // morning
    car: ["#b7d4ec", "#cbe0ef", "#eaf2f2"],       // late morning
    suv: ["#9cc7ea", "#bbd9ee", "#e4f0f3"],       // noon
    bus: ["#b9d2e6", "#d0e0ea", "#f1ecdd"],       // early afternoon
    train: ["#bdd3e6", "#dbe3e8", "#fbe2c6"],     // late afternoon
    boat: ["#f5ecd9", "#fbdfb4", "#ffc47c"],      // golden hour
    ship: ["#f6e2c8", "#fcc592", "#f7935f"],      // sun getting low
    prop: ["#f4d8c6", "#f5ab87", "#ea7058"],      // sunset
    airliner: ["#aeb0d8", "#dcb9cf", "#f9c9ab"],  // afterglow
    jet: ["#11173a", "#3a3168", "#c4668a"],       // nightfall
    rocket: ["#000000", "#050a18", "#0d1424"]     // night
  };
  const GLOW = Object.fromEntries(Object.entries(SKY).map(([k, v]) => [k, v[2]]));
  // where the sun stands at the start of each chapter; it glides to the next value
  const SUN = [.8, .66, .5, .36, .24, .2, .3, .5, .66, .73, .86];
  const sunAt = (i, q) => { const a = i >= SUN.length - 1 ? 1.2 : lerp(SUN[i], SUN[i + 1], q); return [W * (wide ? .87 : .8), H * a, span(a, .7, .3)]; };
  function sun(i, q) {
    if (i > 9) return;
    const [x, y, up] = sunAt(i, q);
    orb(x, y, U * lerp(32, 21, up), mix("#ffe2ac", "#fffdf2", up), up > .5 ? "#fff6cf" : i === 0 || i > 7 ? "#ff9a58" : "#ffd48c");
  }
  const rgba = (hex, a) => `rgba(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join()},${a})`;
  function glow(kind) {
    const g = ctx.createLinearGradient(0, 0, 0, G), [a, b, c] = SKY[kind]; g.addColorStop(.15, a); g.addColorStop(.68, b); g.addColorStop(1, c);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, CH);
  }
  function haze(kind, a = .75, h = 110) {
    const g = ctx.createLinearGradient(0, G - h * U, 0, G); g.addColorStop(0, rgba(GLOW[kind], 0)); g.addColorStop(1, rgba(GLOW[kind], a));
    ctx.fillStyle = g; ctx.fillRect(0, G - h * U, W, h * U + 2);
  }
  function orb(x, y, rad, col, halo) {
    const g = ctx.createRadialGradient(x, y, rad * .8, x, y, rad * 4); g.addColorStop(0, rgba(halo, .5)); g.addColorStop(1, rgba(halo, 0));
    ctx.fillStyle = g; ctx.fillRect(x - rad * 4, y - rad * 4, rad * 8, rad * 8);
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU); ctx.fill();
  }
  const cloudArt = [0, 1, 2].map((v) => {
    const c = document.createElement("canvas"); c.width = 640; c.height = 220; const x = c.getContext("2d");
    for (let i = 0; i < 26; i++) {
      const t = rnd(i + v * 50), px = 90 + t * 460, r = (34 + 52 * rnd(i + 9 + v * 50)) * (1 - Math.abs(t - .5) * .9), py = 150 - r * (.35 + .5 * rnd(i + 21 + v * 50));
      const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, "rgba(255,255,255,.55)"); g.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = g; x.fillRect(0, 0, 640, 220);
    }
    return c;
  });
  function clouds(cam, f, count, y0, y1, scale, a, seed = 0) {
    ctx.globalAlpha = a;
    for (let i = 0; i < count; i++) {
      const w = 640 * U * scale * (.5 + .6 * rnd(i + seed)), sp = W + w, x = (((rnd(i + seed + 30) + i / count) * sp - cam * f * (.8 + .4 * rnd(i))) % sp + sp) % sp - w;
      ctx.drawImage(cloudArt[i % 3], x, lerp(y0, y1, rnd(i + seed + 60)) * H, w, w * .344);
    }
    ctx.globalAlpha = 1;
  }
  function birds(cam, f, n, y, col) {
    ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.lineCap = "round"; ctx.beginPath();
    for (let i = 0; i < n; i++) { const sp = W + 200, x = ((W * .7 + i * 26 * U - cam * f) % sp + sp) % sp - 100, Y = H * y + (i % 2 ? 9 : 0) * U + i * 4 * U, w = 6 * U, l = 3 * U * (1 + .5 * Math.sin(cam / 40 + i)); ctx.moveTo(x - w, Y - l); ctx.quadraticCurveTo(x - w * .3, Y - l, x, Y); ctx.quadraticCurveTo(x + w * .3, Y - l, x + w, Y - l); }
    ctx.stroke();
  }
  function ridge(cam, f, h, amp, seed, col, base = G) {
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, base);
    for (let x = 0; x <= W + 8; x += 8) {
      const w = (x + cam * f) / (U * 100) + seed;
      ctx.lineTo(x, base - U * (h + amp * (Math.sin(w * .9) * .55 + Math.sin(w * 2.1 + 1) * .28 + Math.sin(w * 4.7) * .12)));
    }
    ctx.lineTo(W + 8, base); ctx.fill();
  }
  function peaks(cam, f, h, gap, seed, col) {
    const s = gap * U, o = cam * f; ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-s, G);
    for (let n = Math.floor(o / s) - 1; n * s - o < W + s; n++) { ctx.lineTo(n * s - o, G - U * h * .3 * rnd(n + seed)); ctx.lineTo((n + .35 + .3 * rnd(n + seed + 9)) * s - o, G - U * h * (.55 + .45 * rnd(n * 3 + seed))); }
    ctx.lineTo(W + s * 2, G); ctx.fill();
  }
  function tiles(cam, f, gap, fn) { const s = gap * U, o = cam * f; for (let n = Math.floor(o / s) - 1; n * s - o < W + s; n++) fn(n * s - o, n); }
  function city(cam, f, h, seed, col, lit, warm) {
    tiles(cam, f, 46, (x, n) => {
      const w = U * (30 + 15 * rnd(n + seed)), t = U * h * (.35 + .65 * rnd(n * 7 + seed));
      ctx.fillStyle = col; ctx.fillRect(x, G - t, w, t);
      if (rnd(n + 3) > .7) ctx.fillRect(x + w * .45, G - t - U * 14, U * 2, U * 14);
      if (lit) { ctx.fillStyle = lit; for (let r = 0; r < t / U / 14 - 1; r++) for (let q = 0; q < 3; q++) if (rnd(n * 31 + r * 5 + q) > .45) { ctx.fillStyle = warm && rnd(n * 13 + r * 3 + q) > .62 ? warm : lit; ctx.fillRect(x + U * (5 + q * 8), G - t + U * (7 + r * 14), U * 3.5, U * 5); } }
    });
  }
  function trees(cam, f, gap, col, seed = 0) {
    tiles(cam, f, gap, (x, n) => {
      const h = U * (30 + 34 * rnd(n + seed)), X = x + gap * U * .6 * rnd(n * 5 + seed);
      ctx.fillStyle = col; ctx.fillRect(X - U, G - h * .5, U * 2, h * .5);
      ctx.beginPath();
      for (const [dx, dy, q] of [[0, .82, .2], [-.15, .64, .19], [.16, .62, .2], [0, .52, .19]]) { ctx.moveTo(X + (dx + q) * h, G - dy * h); ctx.arc(X + dx * h, G - dy * h, q * h, 0, TAU); }
      ctx.fill();
    });
  }
  function pines(cam, f, gap, col, seed = 0, at = () => G) {
    ctx.fillStyle = col;
    tiles(cam, f, gap, (x, n) => {
      if (rnd(n * 3 + seed) < .25) return;
      const h = U * (34 + 40 * rnd(n + seed)), X = x + gap * U * .7 * rnd(n * 5 + seed), g = at(X) + 2;
      ctx.fillRect(X - U * 1.2, g - h * .2, U * 2.4, h * .2); ctx.beginPath();
      for (let i = 0; i < 3; i++) { const b = g - h * (.14 + i * .24), w = h * (.24 - i * .055); ctx.moveTo(X - w, b); ctx.lineTo(X, b - h * .42); ctx.lineTo(X + w, b); }
      ctx.fill();
    });
  }
  function snowPeaks(cam, f, h, gap, seed, col, cap) {
    tiles(cam, f, gap, (x, n) => {
      const t = U * h * (.6 + .4 * rnd(n + seed)), w = gap * U * .85, X = x + gap * U * .3 * rnd(n * 3 + seed);
      const at = (dx, k) => [X + dx * w * k, G - t * (1 - k)];
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(X - w, G); ctx.lineTo(X, G - t); ctx.lineTo(X + w, G); ctx.fill();
      ctx.fillStyle = cap; ctx.beginPath(); ctx.moveTo(...at(-1, .28)); ctx.lineTo(X, G - t); ctx.lineTo(...at(1, .28));
      ctx.lineTo(...at(.45, .2)); ctx.lineTo(...at(.2, .34)); ctx.lineTo(...at(-.15, .2)); ctx.lineTo(...at(-.5, .33)); ctx.fill();
    });
  }
  function palm(x, y, h, lean, col) {
    ctx.strokeStyle = ctx.fillStyle = col; ctx.lineWidth = U * 2.6; ctx.lineCap = "round";
    const tx = x + lean * h, ty = y - h; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + lean * h * .2, y - h * .6, tx, ty); ctx.stroke();
    for (const a of [-2.9, -2.3, -1.2, -.5, .1, 2.9]) { const L = h * .5, ex = tx + Math.cos(a) * L, ey = ty + Math.sin(a) * L * .55 + h * .12; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo(tx + Math.cos(a) * L * .6, ty + Math.sin(a) * L * .6 - h * .12, ex, ey); ctx.quadraticCurveTo(tx + Math.cos(a) * L * .5, ty + Math.sin(a) * L * .4 + h * .02, tx, ty); ctx.fill(); }
  }
  function island(cam, f, gap, col, seed) {
    tiles(cam, f, gap, (x, n) => {
      const w = U * (90 + 60 * rnd(n + seed)); ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, G, w, U * 16, 0, Math.PI, TAU); ctx.fill();
      palm(x - w * .25, G - U * 12, U * 52, -.2, col); palm(x + w * .1, G - U * 14, U * 66, .22, col); palm(x + w * .35, G - U * 10, U * 42, .3, col);
    });
  }

  /* The hike: up over a rise, then down to meet the road at the end of the leg */
  function trail(wx) {
    const s = clamp(wx / (W + legs[0].e * 1.15));
    return U * (Math.sin(Math.PI * s) ** .8 * 66 + (Math.sin(wx / (U * 52)) * 5 + Math.sin(wx / (U * 21) + 1) * 2) * (1 - span(s, .75, 1)));
  }
  function hike(cam, F, B, m) {
    const top = (x) => G - trail(x + cam);
    pines(cam, 1, 88, m(.36), 8, top);
    // camp left behind at the trailhead, signpost on the way up
    const tx = W * .07 - cam, ty = top(tx);
    ctx.fillStyle = m(.62); ctx.beginPath(); ctx.moveTo(tx - 44 * U, ty + 6 * U); ctx.lineTo(tx - 6 * U, ty - 44 * U); ctx.lineTo(tx + 38 * U, ty + 6 * U); ctx.fill();
    ctx.fillStyle = B; ctx.beginPath(); ctx.moveTo(tx - 16 * U, ty + 6 * U); ctx.lineTo(tx - 6 * U, ty - 40 * U); ctx.lineTo(tx + 8 * U, ty + 6 * U); ctx.fill();
    const px = W * .62 - cam, py = top(px);
    ctx.fillStyle = F; ctx.fillRect(px, py - 62 * U, 3.5 * U, 66 * U);
    for (const [y, d] of [[-60, 1], [-42, -1]]) { ctx.beginPath(); const x = px + 2 * U; ctx.moveTo(x - 14 * U * d, py + y * U); ctx.lineTo(x + 26 * U * d, py + y * U); ctx.lineTo(x + 34 * U * d, py + (y + 6) * U); ctx.lineTo(x + 26 * U * d, py + (y + 12) * U); ctx.lineTo(x - 14 * U * d, py + (y + 12) * U); ctx.fill(); }
    ctx.beginPath(); ctx.moveTo(-4, CH + 4); for (let x = -4; x <= W + 6; x += 6) ctx.lineTo(x, top(x)); ctx.lineTo(W + 6, CH + 4); ctx.closePath();
    ctx.fillStyle = m(.09); ctx.fill(); ctx.strokeStyle = F; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = m(.4);
    tiles(cam, 1, 34, (x, n) => { const X = x + 20 * U * rnd(n), r = U * (1.5 + 2.5 * rnd(n + 60)); ctx.beginPath(); ctx.ellipse(X, top(X) + U * (8 + 26 * rnd(n + 30)), r * 1.7, r, 0, 0, TAU); ctx.fill(); });
  }

  function houses(cam, f, col, lit) {
    tiles(cam, f, 190, (x, n) => {
      const w = U * (56 + 30 * rnd(n)), h = U * (30 + 14 * rnd(n + 4));
      ctx.fillStyle = col; ctx.fillRect(x, G - h, w, h);
      ctx.beginPath(); ctx.moveTo(x - U * 6, G - h); ctx.lineTo(x + w / 2, G - h - U * 24); ctx.lineTo(x + w + U * 6, G - h); ctx.fill();
      ctx.fillStyle = lit; ctx.fillRect(x + w * .2, G - h * .7, U * 9, U * 10); ctx.fillRect(x + w * .6, G - h * .65, U * 10, h * .65);
    });
  }
  function ground(F, B) { ctx.fillStyle = B; ctx.fillRect(0, G, W, CH - G); ctx.fillStyle = F; ctx.fillRect(0, G, W, 1.5); }
  function road(cam, F, B) {
    ground(F, B);
    ctx.fillStyle = F; ctx.globalAlpha = .1; ctx.fillRect(0, G, W, CH - G); ctx.globalAlpha = .55; const y = G + Math.min(18 * U, (H - G) * .4);
    tiles(cam, 1, 70, (x) => ctx.fillRect(x, y, 34 * U, 2)); ctx.globalAlpha = 1;
  }
  function sea(cam, F, B) {
    const wl = G - 6 * U; ctx.fillStyle = B; ctx.fillRect(0, wl + 4 * U, W, CH);
    ctx.strokeStyle = F; ctx.lineWidth = 1.4;
    for (let r = 0; r < 7; r++) {
      ctx.globalAlpha = .75 - r * .1; ctx.beginPath();
      for (let x = 0; x <= W + 6; x += 6) { const w = (x + cam * (.8 + r * .16)) / (U * (26 + r * 9)); const y = wl + r * r * 1.6 * U + r * 5 * U + Math.sin(w) * U * (2.4 + r * .5) + Math.sin(w * .37 + r) * U * 1.6; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  function streaks(cam, F, speed, count) {
    ctx.fillStyle = F;
    for (let i = 0; i < count; i++) {
      const f = speed * (.4 + rnd(i) * .9), w = U * (60 + 170 * rnd(i + 40)), sp = W + w * 2;
      const x = (((rnd(i + 80) * sp - cam * f) % sp) + sp) % sp - w;
      ctx.globalAlpha = .1 + .22 * rnd(i + 7); ctx.fillRect(x, H * .6 + (CH - H * .6) * rnd(i + 120), w, 1.5);
    }
    ctx.globalAlpha = 1;
  }
  function stars(F, dx, dy, a) {
    ctx.fillStyle = F;
    for (let i = 0; i < 150; i++) {
      const f = .3 + rnd(i + 9), x = ((rnd(i) * W - dx * f) % W + W) % W, y = ((rnd(i + 300) * CH + dy * f) % CH + CH) % CH;
      ctx.globalAlpha = a * (.25 + .6 * rnd(i + 600)); const s = rnd(i + 900) > .85 ? 2.2 : 1.3; ctx.fillRect(x, y, s, s);
    }
    ctx.globalAlpha = 1;
  }

  function label(x, y, name, height, col, len = 26) {
    ctx.font = '600 13px "Inter Tight", sans-serif'; ctx.textBaseline = "middle"; ctx.textAlign = "left";
    const w1 = ctx.measureText(name + "  ").width, full = w1 + ctx.measureText(height).width;
    const d = x + len + 16 + full > W - 12 ? -1 : 1, ty = y - len * .5, tx = d > 0 ? x + len + 16 : x - len - 16 - full; // flip when it would run off
    ctx.strokeStyle = ctx.fillStyle = col; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + d * len, ty); ctx.lineTo(x + d * (len + 10), ty); ctx.stroke();
    ctx.fillText(name, tx, ty - 1); ctx.save(); ctx.globalAlpha *= .7; ctx.fillText(height, tx + w1, ty - 1); ctx.restore();
  }

  /* Mount Fuji: a long concave cone, flat crater, snow running down the gullies */
  function fuji(x, h) {
    const top = h * .085, base = h * 1.75, y0 = G - h, N = 40;
    const half = (t) => top + base * (.22 * t + .78 * t ** 1.9);
    const at = (t, d, n) => [x + d * half(t) + (t > .02 ? (rnd(n) - .5) * h * .008 : 0), y0 + t * h];
    const g = ctx.createLinearGradient(0, y0, 0, G); g.addColorStop(0, "#6f8dba"); g.addColorStop(.5, "#7f9cc2"); g.addColorStop(1, "#c3cbd2");
    ctx.beginPath(); ctx.moveTo(x - top, y0 + h * .008); ctx.lineTo(x - top * .45, y0 - h * .006); ctx.lineTo(x - top * .1, y0 + h * .012); ctx.lineTo(x + top * .5, y0 + h * .002); ctx.lineTo(x + top, y0 + h * .012);
    for (let i = 1; i <= N; i++) ctx.lineTo(...at(i / N, 1, i));
    for (let i = N; i >= 1; i--) ctx.lineTo(...at(i / N, -1, i + 50));
    ctx.closePath(); ctx.fillStyle = g; ctx.fill();
    ctx.save(); ctx.clip();
    const cap = (from, to, col, seed, deep) => {               // snow with long fingers between ridges
      ctx.beginPath(); ctx.moveTo(x + from * top * 1.2, y0 - 4);
      const M = 26, edge = [];
      for (let i = 0; i <= M; i++) { const d = lerp(from, to, i / M), t = (i % 2 ? .2 + .07 * rnd(i + seed) : deep + .16 * rnd(i + seed)) * (1 - .12 * Math.abs(d)); edge.push([x + d * half(t) * 1.02, y0 + t * h]); }
      edge.forEach((q) => ctx.lineTo(...q)); ctx.lineTo(x + to * top * 1.2, y0 - 4); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
    };
    const sg = ctx.createLinearGradient(0, y0, 0, y0 + h * .45); sg.addColorStop(0, "#ffffff"); sg.addColorStop(1, "#f4e8e2");
    cap(-1, 1, sg, 3, .3);
    cap(-1, -.18, "rgba(92,98,150,.42)", 3, .3);               // shaded western face
    ctx.fillStyle = "rgba(60,62,108,.22)";
    for (let i = 0; i < 9; i++) { const d = -.8 + i * .2, a = .05 + .05 * rnd(i), b = .55 + .3 * rnd(i + 5); ctx.beginPath(); ctx.moveTo(x + d * half(a), y0 + a * h); ctx.lineTo(x + (d + .07) * half(b), y0 + b * h); ctx.lineTo(x + (d - .03) * half(b), y0 + b * h); ctx.fill(); }
    ctx.restore();
  }
  function pagoda(x, y, h, col) {
    ctx.fillStyle = col; ctx.fillRect(x - h * .007, y - h, h * .014, h * .3);
    for (let i = 0; i < 4; i++) ctx.fillRect(x - h * .022, y - h * (.95 - i * .035), h * .044, h * .012);
    for (let i = 0; i < 5; i++) {
      const b = y - h * (.02 + i * .145), w = h * (.17 - i * .017), e = w * 1.55;
      ctx.fillRect(x - w * .8, b - h * .09, w * 1.6, h * .092);
      ctx.beginPath(); ctx.moveTo(x - e, b - h * .098); ctx.quadraticCurveTo(x - w * .8, b - h * .09, x - w * .62, b - h * .15); ctx.lineTo(x + w * .62, b - h * .15); ctx.quadraticCurveTo(x + w * .8, b - h * .09, x + e, b - h * .098); ctx.lineTo(x + e * .96, b - h * .078); ctx.lineTo(x - e * .96, b - h * .078); ctx.fill();
    }
  }

  /* The Amazon from a low plane: canopy in perspective, parted by a winding river */
  function amazon(q) {
    const y0 = H * (wide ? .79 : .75), D = CH - y0, ROWS = 20, cam = (q - .5) * 1500 * U;
    ridge(cam + 4000, .06, 20, 12, 8, "#bccba6", y0 + 4 * U); ridge(cam + 9000, .1, 9, 8, 3, "#a6bb92", y0 + 4 * U);
    const w = ctx.createLinearGradient(0, y0, 0, CH); w.addColorStop(0, "#ffe0b0"); w.addColorStop(.4, "#f9c391"); w.addColorStop(1, "#c98f80");
    ctx.fillStyle = w; ctx.fillRect(0, y0, W, D);
    for (let r = 0; r < ROWS; r++) {
      const d = r / (ROWS - 1), f = .16 + 1.05 * d ** 1.25, y = y0 + D * d ** 1.35, size = 34 * U * f, gap = 40 * U;
      const river = Math.sin(d * 6.2 + .4) * 430 * U * (1 - d * .45), bank = (215 - 70 * d) * U;
      const x0 = cam + (-W / 2) / f, x1 = cam + (W / 2) / f, dark = [], lit = [];
      for (let n = Math.floor(x0 / gap) - 1; n * gap < x1 + gap; n++) {
        const wx = (n + .7 * rnd(n * 3 + r * 71)) * gap, off = Math.abs(((wx - river + 9e3 * U) % (1500 * U)) - 0), dist = Math.min(off, 1500 * U - off);
        if (dist < bank) continue;
        const x = W / 2 + (wx - cam) * f, z = size * (.75 + .6 * rnd(n + r * 17)) * (dist < bank * 1.35 ? .7 : 1), yy = y + size * .5 * rnd(n * 7 + r);
        dark.push([x, yy, z]); lit.push([x - z * .22, yy - z * .3, z * .58]);
      }
      const blob = (a, col) => { ctx.fillStyle = col; ctx.beginPath(); for (const [x, yy, z] of a) for (const [dx, dy, k] of [[0, 0, .8], [-.6, .2, .55], [.62, .18, .58]]) { ctx.moveTo(x + (dx + k) * z, yy + dy * z); ctx.arc(x + dx * z, yy + dy * z, k * z, 0, TAU); } ctx.fill(); };
      blob(dark, mix("#93ad80", "#16301f", d ** .7)); blob(lit, mix("#adc292", "#2f5a35", d ** .7));
      if (r === 5 || r === 10) {                                // mist lifting off the trees
        const g = ctx.createLinearGradient(0, y - 30 * U, 0, y + 26 * U); g.addColorStop(0, "rgba(240,240,214,0)"); g.addColorStop(.6, "rgba(240,240,214,.38)"); g.addColorStop(1, "rgba(240,240,214,0)");
        ctx.fillStyle = g; ctx.fillRect(0, y - 30 * U, W, 56 * U);
      }
    }
  }
  function macaws(cam) {
    [[0, 0, "#c8321f"], [44, 16, "#c8321f"], [84, -8, "#1f62a8"]].forEach(([dx, dy, col], i) => {
      const sp = W + 300, x = (((W * .82 + dx * U - cam * .1) % sp) + sp) % sp - 150, y = H * .7 + dy * U, f = Math.sin(cam / 26 + i * 1.3), z = U * .8;
      ctx.save(); ctx.translate(x, y); ctx.scale(-z, z); ctx.fillStyle = col;
      ctx.beginPath(); ctx.ellipse(0, 0, 9, 3.2, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.moveTo(-7, -2); ctx.lineTo(-30, 3); ctx.lineTo(-7, 3); ctx.fill();
      ctx.fillStyle = "#e9b22e"; ctx.beginPath(); ctx.moveTo(5, -1); ctx.quadraticCurveTo(-2, -20 * f, -14, -22 * f); ctx.quadraticCurveTo(-8, -8 * f, -6, 0); ctx.fill();
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(6, -1); ctx.quadraticCurveTo(3, -17 * f, -8, -19 * f); ctx.quadraticCurveTo(-5, -7 * f, -3, 0); ctx.fill();
      ctx.beginPath(); ctx.arc(10, -1.5, 3.4, 0, TAU); ctx.fill(); ctx.fillStyle = "#22221e"; ctx.beginPath(); ctx.moveTo(12, -3); ctx.quadraticCurveTo(17, -2, 14, 2.5); ctx.fill(); ctx.restore();
    });
  }

  /* ---------- The Himalaya: painted once per screen size, then moved as two layers ---------- */
  function jag(a, b, rough, seed) {                            // broken rock line between two points
    let p = [a, b], amp = rough;
    for (let k = 0; k < 6; k++) { const q = [p[0]]; for (let i = 1; i < p.length; i++) { const [x1, y1] = p[i - 1], [x2, y2] = p[i], d = Math.hypot(x2 - x1, y2 - y1), o = (rnd(seed + k * 57 + i * 3.3) - .5) * amp * d; q.push([(x1 + x2) / 2 + (y1 - y2) / d * o, (y1 + y2) / 2 + (x2 - x1) / d * o], p[i]); } p = q; amp *= .86; }
    return p;
  }
  function peak(c, sx, sy, base, wl, wr, lean, seed, col) {
    const L = jag([sx - wl, base], [sx, sy], .34, seed), R = jag([sx, sy], [sx + wr, base], .34, seed + 9), M = jag([sx, sy], [sx + lean, base], .5, seed + 21);
    const poly = (pts, f) => { c.fillStyle = f; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.closePath(); c.fill(); };
    const h = base - sy;
    const fall = (a, b) => { const g = c.createLinearGradient(0, sy, 0, base); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
    poly([...L, ...M.slice(1)], fall(col.shade, col.shade2));
    poly([...R, ...M.slice().reverse()], fall(col.lit, col.lit2));
    // spurs: buttresses throwing shade on the bright face and catching light on the dark one
    for (let i = 0; i < 9; i++) {
      const t = .06 + i * .088, m = M[Math.floor(t * (M.length - 1))], len = h * (.2 + .22 * rnd(seed + i)), d = .3 + .5 * rnd(seed + i + 40);
      const e = [m[0] + len * d, m[1] + len], f = [m[0] + len * d * .3, m[1] + len * .92];
      poly([...jag(m, e, .5, seed + i * 7), ...jag(e, f, .4, seed + i).slice(1)], col.spur);
      const e2 = [m[0] - len * d * 1.1, m[1] + len * .9], f2 = [m[0] - len * d * .62, m[1] + len];
      if (i % 2) poly([...jag(m, e2, .5, seed + i * 11), ...jag(e2, f2, .4, seed + i + 3).slice(1)], col.gleam);
    }
    for (let i = 0; i < 12; i++) {                             // bare rock where snow will not hold
      const k = Math.floor((.12 + .7 * rnd(seed + i * 5)) * (R.length - 1)), a = R[k], m = M[Math.min(M.length - 1, k)], t = .2 + .6 * rnd(seed + i + 70), x = lerp(m[0], a[0], t), y = lerp(m[1], a[1], t), z = h * (.03 + .06 * rnd(seed + i + 80));
      poly(jag([x, y], [x + z * .5, y + z], .7, seed + i).concat([[x + z * .12, y + z * .8]]), col.rock);
    }
  }
  function paintRange() {
    const d = Math.min(devicePixelRatio || 1, 2), w = W * 1.5, make = () => { const c = document.createElement("canvas"); c.width = w * d; c.height = CH * d; const x = c.getContext("2d"); x.scale(d, d); x.translate(W * .25, 0); return [c, x]; };
    const sx = W * (wide ? .67 : .6), sy = H * (wide ? .4 : .52), base = H * .97, h = base - sy, u = h * 1.02;
    const [far, f] = make(), [near, n] = make();
    const pale = { shade: "#a7a6cc", shade2: "#d3c5d8", lit: "#f3cfc9", lit2: "#e2cdd8", spur: "rgba(150,172,204,.4)", gleam: "rgba(240,245,250,.4)", rock: "rgba(140,160,190,.3)" };
    for (let i = 0, x = -W * .25; x < W * 1.3; i++, x += u * .34) peak(f, x + u * .1 * rnd(i), base - h * (.42 + .3 * rnd(i + 3)), base, u * .5, u * .48, u * .1 * (rnd(i + 8) - .4), 100 + i * 13, pale);
    const col = { shade: "#595f92", shade2: "#ada9cb", lit: "#ffe9de", lit2: "#e6cbd2", spur: "rgba(104,130,172,.5)", gleam: "rgba(224,234,245,.5)", rock: "rgba(62,74,100,.6)" };
    const high = { ...col, shade: "#434a78", lit: "#ffc9a6", spur: "rgba(74,92,128,.55)" };
    // Everest's dark pyramid stands behind the Nuptse - Lhotse wall
    peak(n, sx, sy, base, u * .72, u * .8, u * .1, 7, high);
    peak(n, sx + u * .56, sy + h * .13, base, u * .5, u * .62, u * .08, 31, col);
    peak(n, sx - u * .62, sy + h * .2, base, u * .55, u * .5, u * .12, 55, col);
    peak(n, sx + u * 1.2, sy + h * .3, base, u * .5, u * .5, u * .05, 83, col);
    peak(n, sx - u * 1.2, sy + h * .32, base, u * .5, u * .55, u * .1, 61, col);
    peak(n, sx + u * .22, sy + h * .36, base, u * .42, u * .5, u * .06, 92, col);
    peak(n, sx - u * .3, sy + h * .44, base, u * .4, u * .42, u * .09, 47, col);
    peak(n, sx - u * 1.75, sy + h * .4, base, u * .5, u * .5, u * .1, 73, col);
    // wind plume off the summit
    for (let i = 0; i < 16; i++) { const t = i / 15, px = sx + t * u * .34, py = sy + 2 - Math.sin(t * 2) * h * .03, rr = h * (.012 + .035 * t), g = n.createRadialGradient(px, py, 0, px, py, rr); g.addColorStop(0, `rgba(255,255,255,${.6 * (1 - t)})`); g.addColorStop(1, "rgba(255,255,255,0)"); n.fillStyle = g; n.fillRect(px - rr, py - rr, rr * 2, rr * 2); }
    // sea of cloud in the valleys
    const g = n.createLinearGradient(0, H * .72, 0, H * .95); g.addColorStop(0, "rgba(240,226,234,0)"); g.addColorStop(1, "rgba(240,226,234,1)");
    n.fillStyle = g; n.fillRect(-W * .25, H * .72, w, CH);
    for (let i = 0; i < 34; i++) { const cw = Math.max(W, 700) * (.3 + .35 * rnd(i + 2)); n.globalAlpha = .55 + .4 * rnd(i); n.drawImage(cloudArt[i % 3], -W * .3 + rnd(i + 14) * W * 1.5 - cw * .2, H * (.76 + .2 * rnd(i + 33)), cw, cw * .3); }
    n.globalAlpha = 1;
    range = { far, near, w, sx, sy };
  }

  /* Start in the window seat, move out through the glass, then watch the plane cross the range */
  function himalaya(l, t, y, m) {
    if (!range) paintRange();
    const p = REDUCE ? +(y > (l.d0 + l.d1) / 2) : span(y, l.s + H * .5, l.d1), e = smooth(p), cy0 = H * (wide ? .8 : .74), cx0 = W / 2;
    const g = ctx.createLinearGradient(0, 0, 0, H * .8); g.addColorStop(0, SKY.airliner[0]); g.addColorStop(.5, SKY.airliner[1]); g.addColorStop(.85, SKY.airliner[2]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, CH);
    // the view is framed on Everest at first, then settles to fill the screen
    const k = lerp(wide ? .62 : .7, 1, e), fx = lerp(cx0, range.sx, e), fy = lerp(cy0 - H * .06, range.sy, e), drift = span(y, l.s - T, l.e) - .5;
    const lay = (img, par) => ctx.drawImage(img, fx + (-W * .25 - range.sx) * k - drift * par * W, fy - range.sy * k, range.w * k, CH * k);
    lay(range.far, .03); lay(range.near, .07);
    if (e > .55) { ctx.globalAlpha = span(e, .8, 1); if (ctx.globalAlpha > 0) label(range.sx - drift * .07 * W + 5, range.sy - 6, "Everest", "8,849 m", t.F); ctx.globalAlpha = 1; }

    const q = REDUCE ? .5 : span(y, l.d1 - H * .3, l.e);
    if (p > .6) {
      const z = U * (wide ? .8 : .85), half = l.v.len * z / 2 + 20, x = lerp(-half, W + half, q), b = sprite(l, t, y / U);
      ctx.save(); ctx.translate(x, lerp(H * .87, H * .77, smooth(q))); ctx.rotate(-.05); ctx.scale(z, z); stamp(b); ctx.restore();
      clouds(y * 1.15, 1.2, 3, .84, .96, 1.6, .8, 90);
    }
    if (p < 1) cabin(p, cx0, cy0);
  }
  function cabin(p, cx0, cy0) {
    const S = Math.min(H * .31 / 170, W * .44 / 120), Z = Math.max(W / (60 * S), CH / (84 * S)), e = p * p * (1.6 - .6 * p), z = S * Math.exp(Math.log(Z) * e);
    const cx = cx0, cy = lerp(cy0, H / 2, e);
    const box = (c, x, y, w, h, q) => c.roundRect(x - w / 2, y - h / 2, w, h, q);
    ctx.save(); ctx.translate(cx, cy); ctx.scale(z, z);
    const X0 = -cx / z - 2, Y0 = -cy / z - 2, WW = W / z + 4, HH = CH / z + 4, wins = [-2, -1, 0, 1, 2].map((i) => i * 206).filter((x) => x + 70 > X0 && x - 70 < X0 + WW);
    // wall lining with openings cut out
    const wall = ctx.createLinearGradient(0, -300, 0, 130); wall.addColorStop(0, "#cbd6e2"); wall.addColorStop(.6, "#dfe5ea"); wall.addColorStop(1, "#b9c4cf");
    ctx.fillStyle = wall; ctx.beginPath(); ctx.rect(X0, Y0, WW, HH); for (const x of wins) box(ctx, x, 0, 92, 138, 42); ctx.fill("evenodd");
    for (const x of wins) {
      ctx.strokeStyle = "rgba(60,76,96,.16)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + 103, Y0); ctx.lineTo(x + 103, Y0 + HH); ctx.stroke();
      // daylight spilling on the lining, then bezel, reveal and seal
      const halo = ctx.createRadialGradient(x, 0, 60, x, 0, 150); halo.addColorStop(0, "rgba(255,250,240,.75)"); halo.addColorStop(1, "rgba(255,250,240,0)");
      const ring = (w1, h1, r1, w2, h2, r2, f) => { ctx.fillStyle = f; ctx.beginPath(); box(ctx, x, 0, w1, h1, r1); box(ctx, x, 0, w2, h2, r2); ctx.fill("evenodd"); };
      ring(300, 300, 40, 92, 138, 42, halo);
      const bz = ctx.createLinearGradient(x - 60, -85, x + 60, 85); bz.addColorStop(0, "#ffffff"); bz.addColorStop(1, "#c3cdd7");
      ring(126, 174, 60, 92, 138, 42, bz);
      const rv = ctx.createLinearGradient(0, -78, 0, 78); rv.addColorStop(0, "#8696a8"); rv.addColorStop(.5, "#c9d2db"); rv.addColorStop(1, "#f6f8fa");
      ring(108, 155, 50, 92, 138, 42, rv);
      ctx.strokeStyle = "rgba(40,54,72,.55)"; ctx.lineWidth = 1.6; ctx.beginPath(); box(ctx, x, 0, 92, 138, 42); ctx.stroke();
      ctx.strokeStyle = "rgba(70,86,106,.25)"; ctx.lineWidth = .8; ctx.beginPath(); box(ctx, x, 0, 126, 174, 60); ctx.stroke();
      // blind: just the lip in our window, half drawn next door
      ctx.save(); ctx.beginPath(); box(ctx, x, 0, 92, 138, 42); ctx.clip();
      const drop = x === 0 ? 13 : Math.abs(x) < 300 ? (x < 0 ? 58 : 34) : 80; ctx.fillStyle = "#e9edf0"; ctx.fillRect(x - 46, -69, 92, drop); ctx.fillStyle = "#b4bfca"; ctx.fillRect(x - 46, -69 + drop, 92, 2); ctx.fillStyle = "#8997a6"; ctx.fillRect(x - 11, -72 + drop, 22, 2);
      const gl = ctx.createLinearGradient(x - 46, -60, x + 46, 60); gl.addColorStop(.3, "rgba(255,255,255,0)"); gl.addColorStop(.42, "rgba(255,255,255,.2)"); gl.addColorStop(.5, "rgba(255,255,255,0)"); ctx.fillStyle = gl; ctx.fillRect(x - 46, -69, 92, 138);
      ctx.restore();
    }
    ctx.restore();
    // seat backs in the foreground slide away faster than the wall
    const z2 = z * Math.exp(e * .9);
    ctx.save(); ctx.translate(cx, cy); ctx.scale(z2, z2);
    for (const x of [-309, -103, 103, 309]) {
      const sg = ctx.createLinearGradient(x - 42, 0, x + 42, 0); sg.addColorStop(0, "#1b2940"); sg.addColorStop(.5, "#2c3d59"); sg.addColorStop(1, "#141f32");
      ctx.fillStyle = sg; ctx.beginPath(); ctx.moveTo(x - 38, 400); ctx.bezierCurveTo(x - 46, 150, x - 40, 48, x - 28, 40); ctx.quadraticCurveTo(x, 30, x + 28, 40); ctx.bezierCurveTo(x + 40, 48, x + 46, 150, x + 38, 400); ctx.fill();
      ctx.fillStyle = "#e8ecef"; ctx.beginPath(); ctx.moveTo(x - 27, 41); ctx.quadraticCurveTo(x, 31, x + 27, 41); ctx.lineTo(x + 31, 68); ctx.quadraticCurveTo(x, 73, x - 31, 68); ctx.fill();
    }
    ctx.restore();
  }

  const SCENES = {
    walk(c, m, t, q) { stars(m(1), c * .01, 0, .5 * (1 - q)); clouds(c, .05, 4, .56, .7, .8, .3, 7); snowPeaks(c, .05, 185, 270, 3, "#4a3f6b", "#f6b79a"); haze("walk", .6, 120); peaks(c, .14, 110, 170, 40, "#3d3660"); haze("walk", .35, 50); pines(c, .4, 46, "#332f55", 17); birds(c, .08, 5, .66, m(.75)); },
    scooter(c, m) { clouds(c, .06, 4, .5, .66, .8, .8); ridge(c, .1, 60, 34, 7, m(.12)); haze("scooter"); trees(c, .3, 90, m(.2), 20); haze("scooter", .45, 50); houses(c, .55, m(.34), "#ffe2a8"); birds(c, .12, 5, .64, m(.6)); },
    bike(c, m) { clouds(c, .05, 4, .5, .64, .7, .6, 7); peaks(c, .07, 170, 230, 12, m(.12)); haze("bike", .8, 130); peaks(c, .16, 100, 170, 40, m(.2)); haze("bike", .6, 70); trees(c, .6, 200, m(.38), 5); },
    car(c, m) { clouds(c, .04, 4, .46, .62, .8, .85, 40); city(c, .12, 170, 5, m(.14)); haze("car", .8, 150); city(c, .3, 105, 60, m(.27), m(.08)); haze("car", .45, 50); trees(c, .6, 230, "#5f8a72", 12); },
    suv(c, m) { clouds(c, .04, 3, .48, .6, .8, .9, 15); snowPeaks(c, .05, 165, 300, 71, "#86a9c6", "#f7fbfd"); haze("suv", .7, 140); peaks(c, .14, 105, 200, 90, "#7ba08f"); haze("suv", .5, 70); ridge(c, .4, 16, 14, 3, "#6d9473"); pines(c, .7, 120, "#3d6a55", 77); birds(c, .1, 4, .65, m(.6)); },
    bus(c, m) { clouds(c, .05, 4, .48, .62, .8, .75, 3); city(c, .1, 185, 15, m(.13)); haze("bus", .8, 150); city(c, .28, 130, 33, m(.25), m(.08)); haze("bus", .5, 60); trees(c, .6, 170, "#6f8f70", 50); },
    train(c, m, t, q) {
      clouds(c, .03, 4, .5, .64, .8, .8, 22);
      const h = 218 * U, fx = W * (wide ? .8 : .66) - q * W * .16;
      fuji(fx, h); label(fx + h * .1, G - h * .97, "Mount Fuji", "3,776 m", m(.85), 22);
      haze("train", .85, 95); ridge(c, .1, 26, 20, 5, "#8fa793"); haze("train", .5, 45);
      tiles(c, .28, 900, (x, n) => { ctx.fillStyle = "#7c9880"; ctx.beginPath(); ctx.ellipse(x, G, 130 * U, 26 * U, 0, Math.PI, TAU); ctx.fill(); pagoda(x, G - 22 * U, 150 * U, "#c04a35"); });
      trees(c, .4, 62, "#eaa3b6", 31);
      ctx.strokeStyle = m(.5); ctx.lineWidth = 1.5; const s = 260 * U, top = G - 156 * U;
      tiles(c, 1, 260, (x) => { ctx.beginPath(); ctx.moveTo(x, G); ctx.lineTo(x, top - 14 * U); ctx.moveTo(x, top - 8 * U); ctx.lineTo(x + 26 * U, top - 8 * U); ctx.moveTo(x, top - 12 * U); ctx.quadraticCurveTo(x + s / 2, top + 10 * U, x + s, top - 12 * U); ctx.stroke(); });
      ctx.beginPath(); ctx.moveTo(0, top + 5 * U); ctx.lineTo(W, top + 5 * U); ctx.stroke();
      streaks(c, "#ffffff", 2.2, 12);
    },
    boat(c, m) { clouds(c, .04, 4, .5, .66, .9, .7, 12); peaks(c, .04, 90, 300, 21, m(.13)); haze("boat", .8, 90); island(c, .3, 620, m(.4), 4); birds(c, .08, 6, .65, m(.55)); },
    ship(c, m) { clouds(c, .03, 4, .52, .68, .9, .55, 44); ridge(c, .05, 16, 12, 31, "#c98a70"); haze("ship", .7, 50); island(c, .25, 760, "#8a5a56", 9); birds(c, .08, 5, .6, m(.6)); },
    prop(c, m, t, q) {
      clouds(c, .08, 4, .5, .64, .8, .45, 5);
      amazon(q);
      const g = ctx.createLinearGradient(0, H * .7, 0, CH); g.addColorStop(0, "rgba(240,120,80,.34)"); g.addColorStop(1, "rgba(70,24,60,.3)"); // last light on the canopy
      ctx.fillStyle = g; ctx.fillRect(0, H * (wide ? .775 : .735), W, CH); macaws(c); label(W * (wide ? .62 : .5) - q * W * .1, H * (wide ? .775 : .735), "Amazon rainforest", "", m(.8), 18);
    },
    jet(c, m, t, q) { stars(m(1), c * .02, 0, .35 + .5 * q); clouds(c, .3, 5, .62, .86, 1.1, .2, 33); streaks(c, m(1), 2.6, 20); }
  };
  const FRONT = { jet: [1.6, 4, .84, .96, 1.7, .22] };
  const ROAD = { scooter: 1, bike: 1, car: 1, suv: 1, bus: 1 };

  /* Vehicles are drawn off screen first so light can fall across the whole shape */
  const TALL = { walk: 108, scooter: 132, bike: 138, car: 76, suv: 126, bus: 134, train: 112, boat: 178, ship: 174, prop: 62, airliner: 112, jet: 72, rocket: 250 };
  const PAINT = { train: { F: "#fbf8f0", B: "#24354f" }, ship: { F: "#fdf9f1", B: "#2b3a58" } };
  const art = document.createElement("canvas"), ax = art.getContext("2d");
  function sprite(l, t, dist, throttle) {
    const q = Math.min(devicePixelRatio || 1, 2) * U, hw = l.v.len / 2 + 70, up = 285, dn = 115;
    const w = Math.ceil(hw * 2 * q), h = Math.ceil((up + dn) * q);
    if (art.width !== w || art.height !== h) { art.width = w; art.height = h; }
    ax.setTransform(1, 0, 0, 1, 0, 0); ax.globalCompositeOperation = "source-over"; ax.globalAlpha = 1; ax.clearRect(0, 0, w, h);
    ax.setTransform(q, 0, 0, q, hw * q, up * q);
    l.v.draw(VEHICLES.kit(ax, (PAINT[l.kind] || t).F, (PAINT[l.kind] || t).B), dist, throttle);
    ax.globalCompositeOperation = "source-atop"; ax.globalAlpha = 1;
    const T = TALL[l.kind], side = l.kind === "rocket", g = side ? ax.createLinearGradient(-26, 0, 30, 0) : ax.createLinearGradient(0, -T, 0, 8);
    if (t === TONES.ink || PAINT[l.kind]) { g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(.35, "rgba(24,34,66,.06)"); g.addColorStop(1, "rgba(24,34,66,.5)"); }
    else { g.addColorStop(0, rgba(GLOW[l.kind], .5)); g.addColorStop(.45, rgba(GLOW[l.kind], .14)); g.addColorStop(1, rgba(GLOW[l.kind], 0)); }
    ax.fillStyle = g; side ? ax.fillRect(-60, -285, 120, 271) : ax.fillRect(-hw, -up, hw * 2, up + dn);
    return { x: -hw, y: -up, w: hw * 2, h: up + dn };
  }
  const stamp = (b) => ctx.drawImage(art, b.x, b.y, b.w, b.h);

  /* ---------- One leg: landscape + vehicle ---------- */
  function scene(i, y) {
    const l = legs[i], t = TONES[l.tone], from = i ? l.s - T : l.s, q = REDUCE ? .5 : span(y, from, l.e);
    const cam = REDUCE ? l.s : y * 1.15, m = (a) => mix(l.kind === "walk" || l.kind === "jet" ? SKY[l.kind][0] : t.B, t.F, a);
    ctx.fillStyle = t.B; ctx.fillRect(0, 0, W, CH);
    if (l.kind === "airliner") return himalaya(l, t, y, m);
    glow(l.kind);
    if (l.kind !== "rocket") sky(i, i || REDUCE ? span(y, from, l.s + H * .3) : span(performance.now(), born, born + 1800), t.F);
    if (l.kind === "rocket") return rocket(l, t, REDUCE ? l.e : y, m);

    sun(i, q);
    SCENES[l.kind](cam, m, t, q);
    const half = l.v.len * U / 2 + 10;
    const x = lerp(i ? -half : W * (wide ? .2 : .24), W + half, q), dist = (x + cam) / U;
    if (l.kind === "walk") hike(cam, t.F, t.B, m);
    if (ROAD[l.kind]) road(cam, t.F, t.B);
    if (l.kind === "train") { ground(t.F, t.B); ctx.fillStyle = t.F; ctx.globalAlpha = .6; tiles(cam, 1, 22, (a) => ctx.fillRect(a, G + 5 * U, 12 * U, 3 * U)); ctx.globalAlpha = 1; }
    let yv = G, rot = 0, slope = 0;
    if (l.kind === "walk") { yv = G - trail(x + cam); slope = (trail(x + cam - 20 * U) - trail(x + cam + 20 * U)) / (40 * U); }
    if (l.kind === "boat" || l.kind === "ship") { const w = dist / (l.kind === "boat" ? 70 : 170); yv = G - 8 * U + Math.sin(w) * U * 2.5; rot = Math.cos(w) * (l.kind === "boat" ? .045 : .012); }
    if (l.kind === "prop") { const c = smooth(span(q, .12, .7)); yv = lerp(H * (wide ? .76 : .73), H * (wide ? .7 : .67), c) + Math.sin(dist / 120) * 3 * U; rot = -.12 * Math.sin(c * Math.PI) - .03; }
    if (l.kind === "jet") {
      yv = lerp(G - 40 * U, G - H * .17, q * q); rot = -.09;
      const g = ctx.createLinearGradient(x - 900 * U, 0, x - 130 * U, 0); g.addColorStop(0, "transparent"); g.addColorStop(1, t.F);
      ctx.save(); ctx.translate(x, yv); ctx.rotate(rot); ctx.translate(-x, -yv); ctx.globalAlpha = .3; ctx.fillStyle = g; ctx.fillRect(x - 900 * U, yv - 8 * U, 740 * U, 1.5); ctx.fillRect(x - 900 * U, yv - 3 * U, 740 * U, 1.5); ctx.restore();
    }
    if (ROAD[l.kind] || l.kind === "train") {
      yv += Math.sin(dist / 23) * .5 * U;                         // road feel
      ctx.save(); ctx.translate(x, G + 3 * U); ctx.scale(1, .045);  // contact shadow
      const r0 = l.v.len * .56 * U, g = ctx.createRadialGradient(0, 0, r0 * .2, 0, 0, r0); g.addColorStop(0, "rgba(0,0,0,.5)"); g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r0, 0, TAU); ctx.fill(); ctx.restore();
    }
    const b = sprite(l, t, dist);
    ctx.save(); ctx.translate(x, yv); ctx.rotate(rot); ctx.scale(U, U); if (slope) ctx.transform(1, slope, 0, 1, 0, 0); stamp(b); ctx.restore();
    if (l.kind === "boat" || l.kind === "ship") {
      sea(cam, t.F, mix(t.B, GLOW[l.kind], .55));
      const wl = G - 2 * U;                                       // reflection, broken up by the swell
      ctx.save(); ctx.beginPath(); ctx.rect(0, wl, W, CH - wl); ctx.clip(); ctx.globalAlpha = .2;
      ctx.translate(x + Math.sin(dist / 18) * 2 * U, wl + 14 * U); ctx.rotate(-rot); ctx.scale(U, -U * .55); stamp(b); ctx.restore();
      const ox = sunAt(i, q)[0]; ctx.fillStyle = "#fff1d6";
      for (let i = 0; i < 9; i++) { const w = U * (34 - i * 1.5) * (.5 + .5 * Math.abs(Math.sin(i * 1.7 + cam / 60))); ctx.globalAlpha = .5 - i * .04; ctx.fillRect(ox - w / 2 + Math.sin(i * 2 + cam / 45) * 4 * U, wl + (4 + i * 6) * U, w, 1.6); }
      ctx.globalAlpha = 1;
    }
    if (FRONT[l.kind]) clouds(cam, ...FRONT[l.kind], 90);
  }

  /* Launch on the title beat, then coast above the Earth beside the contact card */
  function rocket(l, t, y, m) {
    const lift = span(y, l.s - T * .1, l.d1), up = lift ** 2.2, orbit = smooth(span(y, l.d0 + H * .12, l.e));
    const climb = up * H * 2.2;
    stars(t.F, orbit * W * .25, climb * .25, .35 + .65 * lift);
    // Earth's edge comes up as the ground falls away
    const R = Math.max(W, 700) * 1.15, ey = CH + R - lerp(-20, H * .15, smooth(span(lift, .55, 1)));
    const air = ctx.createRadialGradient(W / 2, ey, R * .93, W / 2, ey, R * 1.07);
    air.addColorStop(0, "rgba(96,140,214,0)"); air.addColorStop(.5, "rgba(120,164,232,.5)"); air.addColorStop(.52, "rgba(120,164,232,.28)"); air.addColorStop(1, "rgba(96,140,214,0)");
    ctx.fillStyle = "#0a1120"; ctx.beginPath(); ctx.arc(W / 2, ey, R, 0, TAU); ctx.fill();
    ctx.fillStyle = air; ctx.beginPath(); ctx.arc(W / 2, ey, R * 1.07, 0, TAU); ctx.fill();
    ctx.strokeStyle = "rgba(214,230,255,.8)"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(W / 2, ey, R, 0, TAU); ctx.stroke();
    const gy = G + climb, plume = span(lift, .02, .2) * (1 - span(lift, .45, .75));
    if (plume > 0) { const px = W * (wide ? .84 : .8), g = ctx.createRadialGradient(px, gy, 0, px, gy, 260 * U); g.addColorStop(0, `rgba(255,150,80,${.55 * plume})`); g.addColorStop(1, "rgba(255,120,60,0)"); ctx.fillStyle = g; ctx.fillRect(px - 260 * U, gy - 260 * U, 520 * U, 520 * U); }
    if (gy < CH + 320 * U) {
      const x0 = W * (wide ? .84 : .8);
      ctx.save(); ctx.translate(0, gy - G); ridge(0, 0, 14, 10, 3, m(.16)); 
      ctx.fillStyle = t.B; ctx.fillRect(0, G, W, CH); ctx.fillStyle = t.F; ctx.fillRect(0, G, W, 1.5);
      ctx.strokeStyle = m(.6); ctx.lineWidth = 1.5; ctx.beginPath();
      const a = x0 - 92 * U, b = x0 - 62 * U; ctx.moveTo(a, G); ctx.lineTo(a, G - 250 * U); ctx.lineTo(b, G - 250 * U); ctx.lineTo(b, G);
      for (let i = 0; i < 10; i++) { const v = G - i * 25 * U; ctx.moveTo(a, v); ctx.lineTo(b, v - 25 * U); ctx.moveTo(b, v); ctx.lineTo(a, v - 25 * U); }
      ctx.moveTo(b, G - 190 * U); ctx.lineTo(x0 - 25 * U, G - 190 * U); ctx.stroke(); ctx.restore();
      ctx.save(); ctx.translate(x0, G - up * H * 1.5); ctx.scale(U, U); stamp(sprite(l, t, y, span(lift, .02, .2))); ctx.restore();
    }
    if (orbit > 0) {
      const x = lerp(-160 * U, W * .56, orbit), yy = H * .81 - Math.sin(orbit * Math.PI / 2) * H * .03;
      ctx.save(); ctx.translate(x, yy); ctx.rotate(lerp(1.15, 1.45, orbit)); ctx.scale(U * .8, U * .8); ctx.translate(0, 130); stamp(sprite(l, t, y, 1 - orbit * .5)); ctx.restore();
    }
  }

  /* ---------- Frame ---------- */
  let pos = 0, target = 0, raf = 0, ready = false, active = -1;
  const born = performance.now();
  const wake = () => { if (!raf) raf = requestAnimationFrame(frame); };

  function content(i, y) {
    const l = legs[i];
    const a = i ? span(y, l.s - T * .25, l.s) : 1, gone = i === last ? 0 : span(y, l.out, l.out + T * .35);
    const swap = l.detail ? span(y, l.d0, l.d1) : 0;
    const tp = l.detail ? a * (1 - span(swap, 0, l.cut)) : a * (1 - gone), dp = span(swap, 1 - l.cut, 1) * (1 - gone);
    const on = tp > .001 || dp > .001;
    l.pin.style.visibility = on ? "visible" : "hidden";
    if (!on) {
      l.arrived = false; l.title.style.visibility = "hidden";
      if (l.view) l.view.style.visibility = "hidden";
      return;
    }
    l.title.style.opacity = tp; l.title.style.visibility = tp > .001 ? "visible" : "hidden";
    l.title.style.transform = REDUCE ? "" : `translateY(${(1 - a) * 40 - (l.detail ? span(swap, 0, l.cut) : gone) * 40}px)`;
    if (l.detail) {
      l.view.style.opacity = dp; l.view.style.visibility = dp > .001 ? "visible" : "hidden";
      l.detail.style.transform = `translateY(${(REDUCE ? 0 : (1 - span(swap, 1 - l.cut, 1)) * 36) - span(y, l.hold, l.hold + l.over) * l.over}px)`;
      if (dp > .1 && !l.arrived) { l.arrived = true; l.el.dispatchEvent(new CustomEvent("arrive", { bubbles: true })); }
    }
  }

  let then = 0;
  function frame(now) {
    raf = 0;
    const dt = Math.min(100, now - then || 16); then = now;         // same feel at 30, 60 or 120 fps
    pos = REDUCE ? target : pos + (target - pos) * (1 - Math.exp(-dt / 95));
    if (Math.abs(target - pos) < .4) pos = target;
    ptr.x += (ptr.tx - ptr.x) * .16; ptr.y += (ptr.ty - ptr.y) * .16; ptr.f += (ptr.tf - ptr.f) * .08;

    let i = legs.findIndex((l) => pos < l.e); if (i < 0) i = last;
    const w = i < last ? span(pos, legs[i].e - T, legs[i].e) : 0, slant = Math.min(W * .07, 90), edge = REDUCE ? (w > .5 ? W * 2 : 0) : lerp(-slant, W + slant, w);
    const cut = () => { ctx.beginPath(); ctx.moveTo(edge + slant, 0); ctx.lineTo(edge - slant, CH); };
    if (w <= 0) scene(i, pos);
    else {
      ctx.save(); cut(); ctx.lineTo(W * 3, CH); ctx.lineTo(W * 3, 0); ctx.clip(); scene(i, pos); ctx.restore();
      ctx.save(); cut(); ctx.lineTo(-W * 3, CH); ctx.lineTo(-W * 3, 0); ctx.clip(); scene(i + 1, pos); ctx.restore();
    }
    legs.forEach((_, n) => content(n, pos));

    const tone = (x) => legs[w > 0 && edge + slant > x ? i + 1 : i].tone;
    brand.dataset.tone = tone(100); topNav.dataset.tone = tone(W - 130); index.dataset.tone = tone(wide ? 120 : W / 2);
    const cur = w > .5 ? i + 1 : i;
    index.style.setProperty("--go", (pos / legs[last].e).toFixed(4));
    if (cur !== active) {
      active = cur;
      links.forEach((a, n) => { a.classList.toggle("on", n === cur); n === cur ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"); });
      if (!wide) index.scrollTo({ left: links[cur].offsetLeft - 16, behavior: REDUCE ? "auto" : "smooth" });
    }
    if (pos !== target || Math.abs(ptr.tf - ptr.f) > .01 || Math.abs(ptr.tx - ptr.x) + Math.abs(ptr.ty - ptr.y) > .4 || performance.now() - born < 1900) wake();
  }

  /* ---------- Events ---------- */
  const go = (id, how) => { const l = legs.find((x) => x.id === id); if (l) scrollTo({ top: Math.ceil(l.s) + 1, behavior: how }); return !!l; };
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[href^='#']");
    if (!a || !go(a.hash.slice(1), REDUCE ? "auto" : "smooth")) return;
    e.preventDefault(); history.replaceState(null, "", a.hash);
  });
  addEventListener("scroll", () => { target = Math.max(0, scrollY); wake(); }, { passive: true });
  let lw = 0, lh = 0;
  addEventListener("resize", () => {
    const w = innerWidth, h = innerHeight;
    if (w === lw && Math.abs(h - lh) < 120 && matchMedia("(pointer: coarse)").matches) return; // mobile URL bar
    lw = w; lh = h; layout(); wake();
  });
  if (!REDUCE && matchMedia("(hover: hover)").matches) {
    addEventListener("pointermove", (e) => { if (ptr.f < .02) { ptr.x = e.clientX; ptr.y = e.clientY; } ptr.tx = e.clientX; ptr.ty = e.clientY; ptr.tf = 1; wake(); }, { passive: true });
    document.documentElement.addEventListener("pointerleave", () => { ptr.tf = 0; wake(); });
  }
  lw = innerWidth; lh = innerHeight;
  layout(); ready = true;
  pos = target = scrollY; wake();
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { layout(); if (location.hash) go(location.hash.slice(1), "auto"); wake(); });
})();
