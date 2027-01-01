(() => {
  "use strict";

  const root = document.documentElement;
  const body = document.body;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const lerp = (from, to, amount) => from + (to - from) * amount;

  /* ── Elements ─────────────────────────────────────────────── */

  const stage = document.getElementById("stage");
  const deck = document.getElementById("deck");
  const windowEl = document.getElementById("window");
  const screen = document.getElementById("screen");
  const scenes = Array.from(document.querySelectorAll(".scene"));
  const dotsEl = document.getElementById("dots");
  const sceneNum = document.getElementById("sceneNum");
  const sceneTotal = document.getElementById("sceneTotal");
  const sceneTitle = document.getElementById("sceneTitle");
  const sceneDesc = document.getElementById("sceneDesc");
  const windowTitle = document.getElementById("windowTitle");
  const sceneText = document.querySelector(".scene-text");
  const progressFill = document.getElementById("progressFill");
  const prevBtn = document.getElementById("prevBtn");
  const nextBtn = document.getElementById("nextBtn");
  const expandBtn = document.getElementById("expandBtn");
  const cursorAura = document.getElementById("cursorAura");
  const clockEl = document.getElementById("clock");
  const dateEl = document.getElementById("date");
  const lightbox = document.getElementById("lightbox");
  const lightboxLive = document.getElementById("lightboxLive");
  const lightboxImg = document.getElementById("lightboxImg");
  const lightboxNum = document.getElementById("lightboxNum");
  const lightboxTitle = document.getElementById("lightboxTitle");
  const lightboxDesc = document.getElementById("lightboxDesc");
  const lightboxClose = document.getElementById("lightboxClose");

  if (!stage || !deck || !screen || !scenes.length) return;

  const sceneData = scenes.map((el) => {
    const live = el.classList.contains("scene-live");
    const img = live ? null : el.querySelector("img");
    return {
      name: el.dataset.name || "scene",
      title: el.dataset.title || "Untitled",
      desc: el.dataset.desc || "",
      accent: el.dataset.accent || "#c9a6ff",
      accent2: el.dataset.accent2 || "#ffbae8",
      theme: el.dataset.theme || "Nebula",
      live,
      img,
    };
  });

  const total = sceneData.length;
  const padTwo = (number) => String(number).padStart(2, "0");
  sceneTotal.textContent = padTwo(total);

  /* ── Showcase carousel ────────────────────────────────────── */

  const AUTO_MS = 6500;
  let current = 0;
  let sceneStart = performance.now();
  let lastFrame = performance.now();
  let pausedByHover = false;
  let stageVisible = true;
  let themeLocked = false;
  let lightboxOpen = false;
  let previousFocus = null;
  let previousOverflow = "";
  const dots = [];

  sceneData.forEach((data, index) => {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = "dot";
    dot.setAttribute("aria-label", `Show scene ${index + 1}: ${data.title}`);
    dot.title = data.title;
    dot.addEventListener("click", () => goTo(index));
    dotsEl.appendChild(dot);
    dots.push(dot);
  });

  function syncLightbox(animate) {
    const data = sceneData[current];
    if (!data) return;
    const activeImage = data.img;
    let liveCloneShown = false;

    if (lightboxLive) {
      const source = data.live ? scenes[current].querySelector(".live-desktop") : null;
      lightboxLive.innerHTML = "";
      if (source) {
        lightboxLive.appendChild(source.cloneNode(true));
        liveCloneShown = true;
      }
      lightboxLive.hidden = !liveCloneShown;
    }
    lightboxImg.hidden = liveCloneShown;

    if (activeImage) {
      lightboxImg.src = activeImage.currentSrc || activeImage.src;
      lightboxImg.alt = activeImage.alt;
    }
    lightboxNum.textContent = `${padTwo(current + 1)} / ${padTwo(total)}`;
    lightboxTitle.textContent = data.title;
    lightboxDesc.textContent = data.desc;

    const animatedEl = liveCloneShown ? lightboxLive : lightboxImg;
    if (animate && lightboxOpen && !reduceMotion.matches && animatedEl && animatedEl.animate) {
      animatedEl.animate(
        [
          { opacity: 0.25, transform: "scale(0.985)" },
          { opacity: 1, transform: "scale(1)" },
        ],
        { duration: 380, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" }
      );
    }
  }

  function setScene(index, animate = true) {
    current = ((index % total) + total) % total;
    const data = sceneData[current];

    scenes.forEach((el, i) => el.classList.toggle("is-active", i === current));
    dots.forEach((dot, i) => {
      const active = i === current;
      dot.classList.toggle("is-active", active);
      if (active) dot.setAttribute("aria-current", "true");
      else dot.removeAttribute("aria-current");
    });

    sceneNum.textContent = padTwo(current + 1);
    sceneTitle.textContent = data.title;
    sceneDesc.textContent = data.desc;
    windowTitle.textContent = data.name;

    window.dispatchEvent(
      new CustomEvent("noctara:scenechange", {
        detail: { index: current, accent: data.accent, accent2: data.accent2, theme: data.theme, locked: themeLocked },
      })
    );

    syncLightbox(lightboxOpen);

    if (animate && !reduceMotion.matches && sceneText && sceneText.animate) {
      sceneText.animate(
        [
          { opacity: 0, transform: "translateY(9px)" },
          { opacity: 1, transform: "translateY(0)" },
        ],
        { duration: 420, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" }
      );
    }

    sceneStart = performance.now();
    progressFill.style.transform = "scaleX(0)";
  }

  function goTo(index) {
    setScene(index, true);
  }

  function next() {
    goTo(current + 1);
  }

  function prev() {
    goTo(current - 1);
  }

  setScene(0, false);

  prevBtn.addEventListener("click", prev);
  nextBtn.addEventListener("click", next);

  stage.addEventListener("mouseenter", () => {
    pausedByHover = true;
  });
  stage.addEventListener("mouseleave", () => {
    pausedByHover = false;
  });

  /* ── Lightbox / fullscreen preview ────────────────────────── */

  function openLightbox() {
    if (lightboxOpen) return;
    lightboxOpen = true;
    previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : screen;
    syncLightbox(false);
    lightbox.classList.add("is-open");
    lightbox.setAttribute("aria-hidden", "false");
    previousOverflow = body.style.overflow;
    body.style.overflow = "hidden";
    window.requestAnimationFrame(() => {
      lightboxClose.focus({ preventScroll: true });
    });
  }

  function closeLightbox() {
    if (!lightboxOpen) return;
    lightboxOpen = false;
    lightbox.classList.remove("is-open");
    lightbox.setAttribute("aria-hidden", "true");
    body.style.overflow = previousOverflow;
    if (previousFocus && typeof previousFocus.focus === "function") {
      previousFocus.focus({ preventScroll: true });
    }
  }

  let touchStart = null;
  let ignoreClick = false;

  screen.addEventListener("click", () => {
    if (ignoreClick) return;
    openLightbox();
  });

  expandBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    openLightbox();
  });

  lightboxClose.addEventListener("click", closeLightbox);
  lightbox.addEventListener("click", (event) => {
    if (event.target === lightbox) closeLightbox();
  });

  lightbox.addEventListener("keydown", (event) => {
    if (event.key === "Tab") {
      event.preventDefault();
      lightboxClose.focus();
    }
  });

  screen.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openLightbox();
    }
  });

  /* Swipe to browse on touch screens, tap to open. */
  screen.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "touch") {
      touchStart = { x: event.clientX, y: event.clientY };
    }
  });

  screen.addEventListener("pointerup", (event) => {
    if (event.pointerType !== "touch" || !touchStart) return;
    const dx = event.clientX - touchStart.x;
    const dy = event.clientY - touchStart.y;
    touchStart = null;

    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.35) {
      ignoreClick = true;
      window.setTimeout(() => {
        ignoreClick = false;
      }, 90);
      if (dx < 0) next();
      else prev();
    }
  });

  screen.addEventListener("pointercancel", () => {
    touchStart = null;
  });

  /* ── Keyboard navigation ──────────────────────────────────── */

  document.addEventListener("keydown", (event) => {
    if (event.defaultPrevented) return;

    if (event.key === "Escape" && lightboxOpen) {
      closeLightbox();
      return;
    }

    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const target = event.target;
    if (target && target.closest && target.closest("input, textarea, select, [contenteditable='true']")) return;

    // The showcase lives in its own section now — only flip scenes while it is
    // on screen (or while the fullscreen preview is open).
    if (event.key === "ArrowRight") {
      if (!lightboxOpen && !stageVisible) return;
      event.preventDefault();
      next();
    } else if (event.key === "ArrowLeft") {
      if (!lightboxOpen && !stageVisible) return;
      event.preventDefault();
      prev();
    }
  });

  /* ── Live clock card ──────────────────────────────────────── */

  let lastMinute = -1;

  function updateClock() {
    const now = new Date();
    const minute = now.getMinutes();
    if (minute === lastMinute) return;
    lastMinute = minute;

    const hours = String(now.getHours()).padStart(2, "0");
    const minutes = String(now.getMinutes()).padStart(2, "0");
    clockEl.textContent = `${hours}:${minutes}`;

    const parts = new Intl.DateTimeFormat([], {
      weekday: "long",
      day: "2-digit",
      month: "long",
    }).formatToParts(now);
    const value = (type) => (parts.find((part) => part.type === type) || {}).value || "";
    dateEl.textContent = `${value("weekday")} · ${value("day")} ${value("month")}`;
  }

  updateClock();
  window.setInterval(updateClock, 1000);

  /* ── Pointer, tilt, sheen, magnetic buttons ───────────────── */

  const pointer = {
    x: window.innerWidth / 2,
    y: window.innerHeight / 2,
    nx: 0.5,
    ny: 0.45,
    sx: 0.5,
    sy: 0.45,
    tx: 0.5,
    ty: 0.45,
    active: false,
  };

  const aura = {
    x: window.innerWidth / 2,
    y: window.innerHeight / 2,
    tx: window.innerWidth / 2,
    ty: window.innerHeight / 2,
  };

  const tilt = {
    rx: 0,
    ry: 0,
    trx: 0,
    try: 0,
    nx: 0,
    ny: 0,
    tnx: 0,
    tny: 0,
  };

  window.addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerType === "touch") return;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.tx = clamp(event.clientX / window.innerWidth, 0, 1);
      pointer.ty = clamp(event.clientY / window.innerHeight, 0, 1);
      aura.tx = event.clientX;
      aura.ty = event.clientY;
      body.classList.add("has-pointer");
    },
    { passive: true }
  );

  document.documentElement.addEventListener("mouseleave", () => {
    body.classList.remove("has-pointer");
  });
  window.addEventListener("blur", () => {
    body.classList.remove("has-pointer");
  });

  function updateTilt(event) {
    if (reduceMotion.matches || !finePointer.matches || event.pointerType === "touch") return;
    const rect = windowEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const nx = clamp((event.clientX - centerX) / (rect.width * 0.66), -1, 1);
    const ny = clamp((event.clientY - centerY) / (rect.height * 0.66), -1, 1);

    tilt.tnx = nx;
    tilt.tny = ny;
    tilt.trx = -ny * 5.2;
    tilt.try = nx * 7.4;

    const gx = clamp(((event.clientX - rect.left) / rect.width) * 100, 0, 100);
    const gy = clamp(((event.clientY - rect.top) / rect.height) * 100, 0, 100);
    deck.style.setProperty("--gx", `${gx.toFixed(1)}%`);
    deck.style.setProperty("--gy", `${gy.toFixed(1)}%`);
  }

  stage.addEventListener("pointerleave", () => {
    tilt.tnx = 0;
    tilt.tny = 0;
    tilt.trx = 0;
    tilt.try = 0;
    deck.style.setProperty("--gx", "50%");
    deck.style.setProperty("--gy", "32%");
  });

  document.querySelectorAll("[data-magnetic]").forEach((element) => {
    element.addEventListener(
      "pointermove",
      (event) => {
        if (reduceMotion.matches || !finePointer.matches || event.pointerType === "touch") return;
        const rect = element.getBoundingClientRect();
        const nx = clamp((event.clientX - (rect.left + rect.width / 2)) / (rect.width / 2), -1, 1);
        const ny = clamp((event.clientY - (rect.top + rect.height / 2)) / (rect.height / 2), -1, 1);
        element.style.setProperty("--tx", `${(nx * 6).toFixed(2)}px`);
        element.style.setProperty("--ty", `${(ny * 5).toFixed(2)}px`);
      },
      { passive: true }
    );

    const resetMagnet = () => {
      element.style.setProperty("--tx", "0px");
      element.style.setProperty("--ty", "0px");
    };

    element.addEventListener("pointerleave", resetMagnet);
    element.addEventListener("blur", resetMagnet);
  });

  /* ── Starfield, shooting stars and click sparkles ─────────── */

  const canvas = document.getElementById("stars");
  const ctx = canvas ? canvas.getContext("2d") : null;
  let canvasWidth = 0;
  let canvasHeight = 0;
  let pixelRatio = 1;
  let stars = [];
  let shootingStars = [];
  let sparkles = [];
  let nextShootingIn = 2600;
  let staticStarsDrawn = false;
  let clickBurst = 0;

  function colorToRgbTriplet(value) {
    const v = String(value || "").trim();
    if (!v) return null;
    if (v.startsWith("#")) {
      let hex = v.slice(1);
      if (hex.length === 3) hex = hex.split("").map((c) => c + c).join("");
      if (hex.length >= 6) {
        const n = parseInt(hex.slice(0, 6), 16);
        if (!Number.isNaN(n)) return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
      }
      return null;
    }
    const match = v.match(/rgba?\(([^)]+)\)/);
    if (match) {
      const parts = match[1].split(/[,\s/]+/).map(Number);
      if (parts.length >= 3 && parts.slice(0, 3).every((n) => Number.isFinite(n))) {
        return `${Math.round(parts[0])}, ${Math.round(parts[1])}, ${Math.round(parts[2])}`;
      }
    }
    return null;
  }

  let starHues = { accent: "201, 166, 255", accent2: "255, 186, 232", ink: "247, 243, 255" };

  function initStars() {
    const count = Math.min(280, Math.max(110, Math.floor((canvasWidth * canvasHeight) / 7600)));
    stars = Array.from({ length: count }, () => {
      const depth = Math.random();
      const huePick = Math.random();
      return {
        x: Math.random(),
        y: Math.random(),
        depth,
        size: 0.35 + depth * 1.2 + (Math.random() < 0.055 ? 0.85 : 0),
        alpha: 0.24 + depth * 0.65,
        phase: Math.random() * Math.PI * 2,
        speed: 0.45 + Math.random() * 1.35,
        driftX: (Math.random() - 0.5) * 0.000015,
        driftY: -(0.000004 + Math.random() * 0.000009),
        hueKind: huePick < 0.16 ? "accent2" : huePick < 0.34 ? "accent" : "ink",
      };
    });
  }

  function resizeCanvas() {
    if (!canvas || !ctx) return;
    pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    canvasWidth = window.innerWidth;
    canvasHeight = window.innerHeight;
    canvas.width = Math.round(canvasWidth * pixelRatio);
    canvas.height = Math.round(canvasHeight * pixelRatio);
    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    initStars();
    staticStarsDrawn = false;
  }

  function spawnShootingStar() {
    const angle = Math.PI * (0.7 + Math.random() * 0.16);
    const speed = 0.46 + Math.random() * 0.36;
    shootingStars.push({
      x: canvasWidth * (0.52 + Math.random() * 0.55),
      y: -28 + Math.random() * canvasHeight * 0.18,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0,
      max: 850 + Math.random() * 750,
    });
  }

  function burstSparkles(x, y) {
    if (reduceMotion.matches) return;
    const amount = 12 + Math.floor(Math.random() * 7);
    for (let i = 0; i < amount; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.045 + Math.random() * 0.22;
      sparkles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.026,
        life: 0,
        max: 430 + Math.random() * 520,
        size: 0.9 + Math.random() * 1.7,
        hueKind: Math.random() < 0.48 ? "accent2" : "accent",
      });
    }
  }

  function drawStars(now, dt) {
    if (!ctx) return;
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);

    const time = now / 1000;
    const parX = pointer.sx - 0.5;
    const parY = pointer.sy - 0.5;
    const still = reduceMotion.matches;

    for (const star of stars) {
      if (!still) {
        star.x += star.driftX * dt;
        star.y += star.driftY * dt;
        if (star.x < 0) star.x += 1;
        if (star.x > 1) star.x -= 1;
        if (star.y < 0) star.y += 1;
        if (star.y > 1) star.y -= 1;
      }

      const x = (((star.x + (parX * 26 * (0.3 + star.depth)) / canvasWidth) % 1) + 1) % 1 * canvasWidth;
      const y = (((star.y + (parY * 20 * (0.3 + star.depth)) / canvasHeight) % 1) + 1) % 1 * canvasHeight;
      const twinkle = still ? 0.8 : 0.62 + 0.38 * Math.sin(time * star.speed + star.phase);
      const alpha = star.alpha * twinkle;

      const starHue = starHues[star.hueKind] || starHues.ink;
      ctx.beginPath();
      ctx.fillStyle = `rgba(${starHue}, ${alpha.toFixed(3)})`;
      ctx.arc(x, y, star.size, 0, Math.PI * 2);
      ctx.fill();

      if (star.size > 1.35) {
        ctx.strokeStyle = `rgba(${starHue}, ${(alpha * 0.32).toFixed(3)})`;
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(x - star.size * 2.6, y);
        ctx.lineTo(x + star.size * 2.6, y);
        ctx.moveTo(x, y - star.size * 2.6);
        ctx.lineTo(x, y + star.size * 2.6);
        ctx.stroke();
      }
    }

    if (still) return;

    nextShootingIn -= dt;
    if (nextShootingIn <= 0) {
      spawnShootingStar();
      nextShootingIn = 4300 + Math.random() * 6500;
    }

    for (let i = shootingStars.length - 1; i >= 0; i -= 1) {
      const star = shootingStars[i];
      star.life += dt;
      if (star.life >= star.max) {
        shootingStars.splice(i, 1);
        continue;
      }

      star.x += star.vx * dt;
      star.y += star.vy * dt;
      if (star.x < -160 || star.y > canvasHeight + 160) {
        shootingStars.splice(i, 1);
        continue;
      }

      const progress = star.life / star.max;
      const alpha = Math.sin(Math.PI * progress) * 0.9;
      const tailX = star.x - star.vx * 105;
      const tailY = star.y - star.vy * 105;
      const gradient = ctx.createLinearGradient(star.x, star.y, tailX, tailY);
      gradient.addColorStop(0, `rgba(${starHues.ink}, ${alpha.toFixed(3)})`);
      gradient.addColorStop(0.3, `rgba(${starHues.accent2}, ${(alpha * 0.55).toFixed(3)})`);
      gradient.addColorStop(1, `rgba(${starHues.accent2}, 0)`);

      ctx.strokeStyle = gradient;
      ctx.lineWidth = 1.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(star.x, star.y);
      ctx.lineTo(tailX, tailY);
      ctx.stroke();

      ctx.beginPath();
      ctx.fillStyle = `rgba(${starHues.ink}, ${alpha.toFixed(3)})`;
      ctx.arc(star.x, star.y, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = sparkles.length - 1; i >= 0; i -= 1) {
      const spark = sparkles[i];
      spark.life += dt;
      if (spark.life >= spark.max) {
        sparkles.splice(i, 1);
        continue;
      }

      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.vy += 0.00035 * dt;
      spark.vx *= 0.9975;

      const progress = spark.life / spark.max;
      const alpha = (1 - progress) * (1 - progress) * 0.95;
      ctx.beginPath();
      ctx.fillStyle = `rgba(${starHues[spark.hueKind] || starHues.accent2}, ${alpha.toFixed(3)})`;
      ctx.arc(spark.x, spark.y, spark.size * (1 - progress * 0.45), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  window.addEventListener(
    "pointerdown",
    (event) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      if (event.target && event.target.closest && event.target.closest("a, button, [role='button'], input, textarea, select, .screen")) {
        return;
      }
      if (clickBurst > 0) return;
      clickBurst = 1;
      window.setTimeout(() => {
        clickBurst = 0;
      }, 70);
      burstSparkles(event.clientX, event.clientY);
    },
    { passive: true }
  );

  /* ── Main loop ────────────────────────────────────────────── */

  function updateProgress(now, dt) {
    if (reduceMotion.matches) {
      progressFill.style.transform = "scaleX(0)";
      return;
    }

    const paused = pausedByHover || lightboxOpen || document.hidden || !stageVisible;
    if (paused) sceneStart += dt;

    const progress = clamp((now - sceneStart) / AUTO_MS, 0, 1);
    progressFill.style.transform = `scaleX(${progress.toFixed(4)})`;

    if (progress >= 1 && !paused) {
      next();
    }
  }

  function tick(now) {
    const dt = Math.min(50, Math.max(0, now - lastFrame));
    lastFrame = now;

    const pointerEase = reduceMotion.matches ? 1 : 0.085;
    pointer.sx = lerp(pointer.sx, pointer.tx, pointerEase);
    pointer.sy = lerp(pointer.sy, pointer.ty, pointerEase);
    root.style.setProperty("--mx", pointer.sx.toFixed(4));
    root.style.setProperty("--my", pointer.sy.toFixed(4));

    if (!reduceMotion.matches) {
      aura.x = lerp(aura.x, aura.tx, 0.13);
      aura.y = lerp(aura.y, aura.ty, 0.13);
      cursorAura.style.transform = `translate3d(${aura.x.toFixed(1)}px, ${aura.y.toFixed(1)}px, 0)`;
    }

    const tiltEase = reduceMotion.matches ? 1 : 0.11;
    tilt.rx = lerp(tilt.rx, tilt.trx, tiltEase);
    tilt.ry = lerp(tilt.ry, tilt.try, tiltEase);
    tilt.nx = lerp(tilt.nx, tilt.tnx, tiltEase);
    tilt.ny = lerp(tilt.ny, tilt.tny, tiltEase);

    if (!reduceMotion.matches) {
      deck.style.transform = `rotateX(${tilt.rx.toFixed(3)}deg) rotateY(${tilt.ry.toFixed(3)}deg)`;
    }
    deck.style.setProperty("--nx", tilt.nx.toFixed(4));
    deck.style.setProperty("--ny", tilt.ny.toFixed(4));

    if (reduceMotion.matches) {
      if (!staticStarsDrawn) {
        drawStars(now, 0);
        staticStarsDrawn = true;
      }
    } else {
      drawStars(now, dt);
    }

    updateProgress(now, dt);
    window.requestAnimationFrame(tick);
  }

  /* ── Resize and motion preference changes ─────────────────── */

  let resizeQueued = false;

  function queueResize() {
    if (resizeQueued) return;
    resizeQueued = true;
    window.requestAnimationFrame(() => {
      resizeQueued = false;
      resizeCanvas();
    });
  }

  window.addEventListener("resize", queueResize, { passive: true });

  /* ── Cross-section hooks (theme lab, visibility, easter egg) ─ */

  window.addEventListener("noctara:theme-lock", (event) => {
    themeLocked = Boolean(event.detail && event.detail.locked);
  });

  window.addEventListener("noctara:themechange", (event) => {
    const detail = event.detail || {};
    const accent = colorToRgbTriplet(detail.accent);
    const accent2 = colorToRgbTriplet(detail.accent2);
    const ink = colorToRgbTriplet(detail.ink);
    if (accent) starHues.accent = accent;
    if (accent2) starHues.accent2 = accent2;
    if (ink) starHues.ink = ink;
    staticStarsDrawn = false;
  });

  window.addEventListener("noctara:showcase-desktop", () => {
    if (current !== 0) setScene(0, true);
    sceneStart = performance.now();
    progressFill.style.transform = "scaleX(0)";
  });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          stageVisible = entry.isIntersecting;
        });
      },
      { threshold: 0.06 }
    ).observe(stage);
  }

  window.addEventListener("noctara:meteor-shower", () => {
    if (reduceMotion.matches) return;
    for (let i = 0; i < 16; i += 1) {
      window.setTimeout(() => {
        spawnShootingStar();
        if (i % 3 === 0) spawnShootingStar();
      }, i * 110);
    }
  });

  function onMotionPreferenceChange() {
    sceneStart = performance.now();
    staticStarsDrawn = false;
    if (!reduceMotion.matches) {
      lastFrame = performance.now();
    }
  }

  if (typeof reduceMotion.addEventListener === "function") {
    reduceMotion.addEventListener("change", onMotionPreferenceChange);
  } else if (typeof reduceMotion.addListener === "function") {
    reduceMotion.addListener(onMotionPreferenceChange);
  }

  resizeCanvas();
  window.requestAnimationFrame(tick);
})();
