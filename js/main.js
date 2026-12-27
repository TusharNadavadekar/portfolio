(() => {
  "use strict";
  const REDUCE = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* Count numbers up when their chapter opens */
  function count(el) {
    const end = +el.dataset.count, dec = +(el.dataset.dec || 0), suf = el.dataset.suffix || "", t0 = performance.now();
    (function tick(now) {
      const k = Math.max(0, Math.min(1, (now - t0) / 1300));
      el.textContent = (end * (1 - (1 - k) ** 3)).toFixed(dec) + suf;
      if (k < 1) requestAnimationFrame(tick);
    })(t0);
  }
  if (!REDUCE) document.addEventListener("arrive", (e) => $$("[data-count]", e.target).forEach(count));

  /* 32s vs 8s, played at 8x */
  const race = $("#race"), raceBtn = $("button", race);
  raceBtn.addEventListener("click", () => {
    raceBtn.disabled = true;
    const lanes = $$(".lane", race).map((l) => ({ i: $("i", l), o: $("output", l), s: +$("i", l).dataset.secs }));
    const t0 = performance.now();
    (function tick(now) {
      const t = Math.max(0, (now - t0) / 1000 * 8);
      for (const l of lanes) {
        const now = Math.min(t, l.s);
        l.i.style.transform = `scaleX(${now / 32})`;
        l.o.textContent = Math.floor(now) + "s";
      }
      if (t < 32) requestAnimationFrame(tick);
      else { raceBtn.disabled = false; raceBtn.textContent = "Run it again"; }
    })(t0);
  });

  /* 10 frauds in 600 transactions = 1.67% */
  const fraud = $("#fraud"), dots = $(".dots", fraud), fBtn = $("button", fraud), fNote = $("small", fraud);
  const bad = new Set([17, 83, 142, 196, 251, 318, 377, 429, 505, 566]);
  for (let i = 0; i < 600; i++) dots.append(document.createElement("i"));
  const cells = [...dots.children], found = new Set();
  let near = [];
  dots.addEventListener("pointermove", (e) => {
    const r = dots.getBoundingClientRect(), s = r.width / 30;
    const cx = Math.floor((e.clientX - r.left) / s), cy = Math.floor((e.clientY - r.top) / s);
    near.forEach((c) => c.classList.remove("near")); near = [];
    for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) {
      if (x < 0 || y < 0 || x > 29 || y > 19) continue;
      const n = y * 30 + x;
      if (bad.has(n)) { cells[n].classList.add("hit"); found.add(n); }
      else { cells[n].classList.add("near"); near.push(cells[n]); }
    }
    if (found.size) tell();
  });
  dots.addEventListener("pointerleave", () => { near.forEach((c) => c.classList.remove("near")); near = []; });
  function tell() {
    const all = found.size === bad.size;
    fNote.textContent = `${found.size} of 10 found.`;
    fBtn.textContent = all ? "Hide them again" : "Show the fraud";
    fBtn.setAttribute("aria-pressed", all);
  }
  fBtn.addEventListener("click", () => {
    const show = found.size < bad.size;
    found.clear();
    bad.forEach((n) => { cells[n].classList.toggle("hit", show); if (show) found.add(n); });
    tell();
  });

  /* 12 missing readings in 100 */
  const solar = $("#solar"), panel = $(".panel", solar), sBtn = $("button", solar);
  const gaps = [6, 13, 22, 29, 37, 45, 51, 58, 64, 73, 86, 95];
  for (let i = 0; i < 100; i++) {
    const c = document.createElement("i"), x = (i % 20) / 19;
    c.style.setProperty("--v", (.25 + .6 * Math.sin(x * Math.PI) + .1 * Math.sin(i * 7)).toFixed(2));
    const g = gaps.indexOf(i);
    if (g >= 0) { c.className = "gap"; c.style.setProperty("--d", g * 60 + "ms"); }
    panel.append(c);
  }
  sBtn.addEventListener("click", () => {
    const full = panel.classList.toggle("full");
    sBtn.textContent = full ? "Take them out" : "Fill the gaps";
    sBtn.setAttribute("aria-pressed", full);
  });

  /* Certificates: small window in the chapter, full size on click */
  const viewer = $("#viewer"), big = $("img", viewer);
  $$(".cert").forEach((b) => b.addEventListener("click", () => {
    big.src = b.dataset.full; big.alt = $("img", b).alt;
    $("strong", viewer).textContent = b.dataset.title;
    viewer.showModal();
  }));
  $("button", viewer).addEventListener("click", () => viewer.close());
  viewer.addEventListener("click", (e) => { if (e.target === viewer) viewer.close(); });
  viewer.addEventListener("close", () => big.removeAttribute("src"));
  for (const t of ["wheel", "touchmove"]) viewer.addEventListener(t, (e) => { if (!e.touches || e.touches.length < 2) e.preventDefault(); }, { passive: false }); // keep the journey still behind it

  /* Contact */
  const copy = $("#copy");
  copy.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText("tusharnadavadekar0105@gmail.com"); copy.textContent = "Copied"; }
    catch { copy.textContent = "Couldn't copy"; }
    setTimeout(() => { copy.textContent = "Copy"; }, 1800);
  });
  const clock = $("#clock"), fmt = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: false });
  const tick = () => { clock.textContent = fmt.format(new Date()) + " IST"; };
  tick(); setInterval(tick, 15000);
})();