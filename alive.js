/* Cursor reactions: one eased loop that sleeps when nothing moves */
(() => {
  const ok = matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
  if (!ok.matches) return;
  const all = (s) => [...document.querySelectorAll(s)];
  const items = new Map();
  const state = (el) => items.get(el) || items.set(el, { x: 0, y: 0, tx: 0, ty: 0 }).get(el);
  let frame = 0;

  const canvas = document.createElement("canvas");
  canvas.className = "spark-layer";
  canvas.setAttribute("aria-hidden", "true");
  document.body.append(canvas);
  const ctx = canvas.getContext("2d");
  const size = () => { canvas.width = innerWidth; canvas.height = innerHeight; };
  size();
  addEventListener("resize", size);
  let sparks = [], last = 0;

  const wake = () => { frame ||= requestAnimationFrame(tick); };
  function tick() {
    let moving = false;
    items.forEach((s, el) => {
      s.x += (s.tx - s.x) * 0.12;
      s.y += (s.ty - s.y) * 0.12;
      const settled = Math.abs(s.tx - s.x) + Math.abs(s.ty - s.y) < 0.01;
      if (!settled) moving = true;
      s.apply(s.x, s.y);
      if (settled && !s.tx && !s.ty) { s.clear(); items.delete(el); }
    });
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    sparks = sparks.filter((p) => (p.life -= 0.022) > 0);
    sparks.forEach((p) => {
      p.x += p.vx; p.y += p.vy; p.vy += 0.02;
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, 4 * p.life, 4 * p.life);
    });
    frame = moving || sparks.length ? requestAnimationFrame(tick) : 0;
  }

  const burst = (x, y, count, speed) => {
    const css = getComputedStyle(document.documentElement);
    const colors = [css.getPropertyValue("--accent"), css.getPropertyValue("--accent-2")];
    for (let i = 0; i < count && sparks.length < 90; i++) {
      const a = Math.random() * Math.PI * 2;
      sparks.push({ x, y, vx: Math.cos(a) * speed * Math.random(), vy: Math.sin(a) * speed * Math.random(), life: 1, color: colors[i % 2] });
    }
    wake();
  };

  /* x and y run from -1 to 1 across the element */
  const follow = (selector, apply, clear) => all(selector).forEach((el) => {
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      const s = state(el);
      s.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
      s.ty = ((e.clientY - r.top) / r.height) * 2 - 1;
      s.apply = (x, y) => apply(el, x, y);
      s.clear = () => clear(el);
      el.style.setProperty("--px", `${e.clientX - r.left}px`);
      el.style.setProperty("--py", `${e.clientY - r.top}px`);
      wake();
    });
    el.addEventListener("pointerleave", () => {
      const s = items.get(el);
      if (s) { s.tx = s.ty = 0; wake(); }
    });
  });

  const cards = ".bento-card, .vault-card, .ex-card, .shot-frame, .builder";
  all(cards).forEach((el) => {
    const shine = document.createElement("span");
    shine.className = "cursor-shine";
    shine.setAttribute("aria-hidden", "true");
    el.append(shine);
  });
  follow(cards, (el, x, y) => {
    const deg = el.offsetWidth > 600 ? 1.2 : 3.5;
    el.style.transform = `perspective(1000px) rotateX(${-y * deg}deg) rotateY(${x * deg}deg)`;
  }, (el) => { el.style.transform = ""; });

  follow(".hero-cta, .btn, .round-btn, .to-top, .plugin-pill, .palette-trigger",
    (el, x, y) => { el.style.translate = `${x * 6}px ${y * 5}px`; },
    (el) => { el.style.translate = ""; });

  follow(".hero-docs", (el, x, y) => {
    const logo = el.querySelector(".hero-docs-logo-wrap");
    logo.style.translate = `${x * 18}px ${y * 12}px`;
    logo.style.rotate = `${x * 4}deg`;
  }, (el) => { el.querySelector(".hero-docs-logo-wrap").removeAttribute("style"); });

  addEventListener("pointermove", (e) => {
    const now = performance.now();
    if (now - last > 45) { last = now; burst(e.clientX, e.clientY, 1, 0.8); }
  }, { passive: true });
  addEventListener("pointerdown", (e) => burst(e.clientX, e.clientY, 18, 4), { passive: true });
})();
