(() => {
  "use strict";

  const root = document.documentElement;
  const body = document.body;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");

  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  const INSTALL_CMD =
    "git clone https://github.com/deadduck-09/Noctara-Dots.git && cd Noctara-Dots && ./install.sh";

  /* ── Toast (shared with the hero copy button) ─────────────── */

  const toast = $("#toast");
  const toastTitle = toast ? $("strong", toast) : null;
  const toastText = toast ? $("div > span", toast) : null;
  const defaultToastTitle = toastTitle ? toastTitle.textContent : "";
  const defaultToastText = toastText ? toastText.textContent : "";
  let toastTimer = 0;

  function showToast(title, message, duration = 3600) {
    if (!toast || !toastTitle || !toastText) return;
    window.clearTimeout(toastTimer);
    toastTitle.textContent = title;
    toastText.textContent = message;
    toast.classList.add("is-visible");
    toastTimer = window.setTimeout(() => {
      toast.classList.remove("is-visible");
      window.setTimeout(() => {
        if (!toast.classList.contains("is-visible")) {
          toastTitle.textContent = defaultToastTitle;
          toastText.textContent = defaultToastText;
        }
      }, 420);
    }, duration);
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (error) {
      /* Fall through to the older clipboard path. */
    }

    try {
      const helper = document.createElement("textarea");
      helper.value = text;
      helper.setAttribute("readonly", "");
      helper.style.position = "fixed";
      helper.style.top = "-1000px";
      helper.style.opacity = "0";
      body.appendChild(helper);
      helper.select();
      const copied = document.execCommand("copy");
      body.removeChild(helper);
      return copied;
    } catch (error) {
      return false;
    }
  }

  /* ── Scroll progress, sticky bar, nav highlight, back-to-top ─ */

  const topbar = $("#topbar");
  const progressBar = $("#scrollProgress");
  const toTop = $("#toTop");
  const navLinks = $$(".top-nav a[data-nav]");
  const navSections = ["features", "build", "vault"]
    .map((id) => document.getElementById(id))
    .filter(Boolean);

  let scrollTick = false;

  function updateScrollUI() {
    scrollTick = false;
    const y = window.scrollY || window.pageYOffset || 0;
    const max = Math.max(1, root.scrollHeight - window.innerHeight);
    const progress = clamp(y / max, 0, 1);

    if (progressBar) progressBar.style.transform = `scaleX(${progress.toFixed(4)})`;
    if (topbar) topbar.classList.toggle("is-stuck", y > 24);
    if (toTop) toTop.classList.toggle("is-visible", y > window.innerHeight * 0.8);

    let activeId = "";
    for (const section of navSections) {
      const rect = section.getBoundingClientRect();
      if (rect.top <= 150 && rect.bottom > 150) {
        activeId = section.id;
        break;
      }
    }
    navLinks.forEach((link) => {
      const active = link.dataset.nav === activeId;
      link.classList.toggle("is-active", active);
      if (active) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    });
  }

  function queueScrollUpdate() {
    if (scrollTick) return;
    scrollTick = true;
    window.requestAnimationFrame(updateScrollUI);
  }

  window.addEventListener("scroll", queueScrollUpdate, { passive: true });
  window.addEventListener("resize", queueScrollUpdate, { passive: true });

  if (toTop) {
    toTop.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: reduceMotion.matches ? "auto" : "smooth" });
    });
  }

  /* ── Reveal on scroll ─────────────────────────────────────── */

  // Stagger the cards inside grids without touching their hover transitions.
  $$(".bento, .gallery, .vault-grid").forEach((grid) => {
    $$(":scope > .reveal", grid).forEach((child, index) => {
      child.dataset.delay = String(index * 70);
    });
  });

  const revealEls = $$(".reveal");
  const revealTimers = new WeakMap();

  function revealNow(el) {
    const delay = Number(el.dataset.delay || 0);
    revealTimers.set(
      el,
      window.setTimeout(() => el.classList.add("is-visible"), delay)
    );
  }

  if ("IntersectionObserver" in window && revealEls.length) {
    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          revealNow(entry.target);
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
    );
    revealEls.forEach((el) => revealObserver.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add("is-visible"));
  }

  /* ── Animated stats ───────────────────────────────────────── */

  const statStrip = $(".stat-strip");

  function runCounters() {
    $$(".stat-value[data-target]", statStrip).forEach((el) => {
      const target = Number(el.dataset.target || 0);
      const pad = Number(el.dataset.pad || 0);
      const format = (value) => String(Math.round(value)).padStart(pad, "0");

      if (reduceMotion.matches) {
        el.textContent = format(target);
        return;
      }

      const duration = 1300;
      const start = performance.now();
      el.textContent = format(0);

      function step(now) {
        const t = clamp((now - start) / duration, 0, 1);
        const eased = 1 - Math.pow(1 - t, 3);
        el.textContent = format(target * eased);
        if (t < 1) window.requestAnimationFrame(step);
        else el.textContent = format(target);
      }

      window.requestAnimationFrame(step);
    });
  }

  if (statStrip) {
    if ("IntersectionObserver" in window && !reduceMotion.matches) {
      let counted = false;
      const statObserver = new IntersectionObserver(
        (entries, observer) => {
          if (!entries[0].isIntersecting || counted) return;
          counted = true;
          runCounters();
          observer.disconnect();
        },
        { threshold: 0.35 }
      );
      statObserver.observe(statStrip);
    } else {
      $$(".stat-value[data-target]", statStrip).forEach((el) => {
        el.textContent = String(el.dataset.target || 0).padStart(Number(el.dataset.pad || 0), "0");
      });
    }
  }

  /* ── Theme lab: full-site palettes, locked or following scenes ─ */

  const THEMES = {
    Nebula: {
      accent: "#c9a6ff",
      accent2: "#ffbae8",
      bg: "#06040d",
      bgTop: "#120b27",
      bgDeep: "#05030b",
      bgSoft: "#0d081b",
      ink: "#f7f3ff",
      muted: "#a99cc5",
      faint: "#7e7199",
      tint: "#e0d2ff",
      panelA: "rgba(21, 14, 45, 0.76)",
      panelB: "rgba(8, 5, 18, 0.66)",
      panelHiA: "rgba(39, 28, 70, 0.9)",
      panelHiB: "rgba(10, 7, 22, 0.94)",
      field: "rgba(8, 5, 18, 0.55)",
      field2: "rgba(7, 5, 16, 0.5)",
      surface: "#08060f",
      surfaceDeep: "#05030c",
      topbar: "rgba(7, 5, 16, 0.74)",
      navBg: "rgba(11, 7, 23, 0.42)",
      footerBg: "rgba(5, 3, 11, 0.78)",
      toastBg: "rgba(17, 11, 34, 0.92)",
      glass: "rgba(14, 9, 29, 0.58)",
      onAccent: "#180d2c",
      aurora1: "#5a2bff",
      aurora2: "#c14dff",
      aurora3: "#3564ff",
      wallpaper: "assets/wallpapers/vagabond-2.jpg",
      wallpaperName: "vagabond-2.jpg",
      wallpaperPath: "Pictures/Wallpapers/vagabond-2.jpg",
      wallpaperAlt: "purple Vagabond wallpaper",
      themeColor: "#06040d",
    },
    Glacier: {
      accent: "#8fd0ff",
      accent2: "#9eb7ff",
      bg: "#040a12",
      bgTop: "#0a1a2a",
      bgDeep: "#03070d",
      bgSoft: "#081420",
      ink: "#f2f8ff",
      muted: "#9db4c9",
      faint: "#74899e",
      tint: "#cfe6ff",
      panelA: "rgba(12, 32, 52, 0.76)",
      panelB: "rgba(5, 14, 24, 0.66)",
      panelHiA: "rgba(24, 54, 84, 0.9)",
      panelHiB: "rgba(7, 18, 30, 0.94)",
      field: "rgba(5, 14, 24, 0.55)",
      field2: "rgba(4, 11, 19, 0.5)",
      surface: "#050b12",
      surfaceDeep: "#03070c",
      topbar: "rgba(4, 11, 19, 0.74)",
      navBg: "rgba(8, 20, 34, 0.42)",
      footerBg: "rgba(3, 7, 12, 0.78)",
      toastBg: "rgba(10, 24, 40, 0.92)",
      glass: "rgba(9, 22, 36, 0.58)",
      onAccent: "#0b1b2b",
      aurora1: "#2b6cff",
      aurora2: "#52c8ff",
      aurora3: "#6e8dff",
      wallpaper: "assets/wallpapers/yaho.png",
      wallpaperName: "yaho.png",
      wallpaperPath: "Pictures/Wallpapers/yaho.png",
      wallpaperAlt: "bright blue sky wallpaper",
      themeColor: "#040a12",
    },
    Ember: {
      accent: "#ffd27a",
      accent2: "#ff9d5c",
      bg: "#100a04",
      bgTop: "#2a1a0a",
      bgDeep: "#0b0602",
      bgSoft: "#1c1208",
      ink: "#fff8ec",
      muted: "#cdb594",
      faint: "#9c8362",
      tint: "#ffe3b8",
      panelA: "rgba(52, 34, 12, 0.76)",
      panelB: "rgba(20, 12, 4, 0.66)",
      panelHiA: "rgba(80, 53, 20, 0.9)",
      panelHiB: "rgba(26, 15, 5, 0.94)",
      field: "rgba(20, 12, 4, 0.55)",
      field2: "rgba(16, 9, 3, 0.5)",
      surface: "#120b04",
      surfaceDeep: "#0b0602",
      topbar: "rgba(16, 9, 3, 0.74)",
      navBg: "rgba(28, 16, 6, 0.42)",
      footerBg: "rgba(10, 6, 2, 0.78)",
      toastBg: "rgba(38, 22, 8, 0.92)",
      glass: "rgba(26, 15, 5, 0.58)",
      onAccent: "#2d1a05",
      aurora1: "#ff9d2f",
      aurora2: "#ff7a2f",
      aurora3: "#ffd24a",
      wallpaper: "assets/wallpapers/frieren-6.webp",
      wallpaperName: "frieren-6.webp",
      wallpaperPath: "Pictures/Wallpapers/frieren-6.webp",
      wallpaperAlt: "warm amber Frieren wallpaper",
      themeColor: "#100a04",
    },
    Matcha: {
      accent: "#b8f08a",
      accent2: "#6fe0c2",
      bg: "#04100a",
      bgTop: "#0b2318",
      bgDeep: "#030b07",
      bgSoft: "#081a11",
      ink: "#f1fbee",
      muted: "#a5c2a8",
      faint: "#78957c",
      tint: "#d6f3c9",
      panelA: "rgba(16, 42, 27, 0.76)",
      panelB: "rgba(6, 18, 12, 0.66)",
      panelHiA: "rgba(29, 68, 44, 0.9)",
      panelHiB: "rgba(8, 24, 16, 0.94)",
      field: "rgba(6, 18, 12, 0.55)",
      field2: "rgba(5, 14, 9, 0.5)",
      surface: "#06110b",
      surfaceDeep: "#030a06",
      topbar: "rgba(5, 14, 9, 0.74)",
      navBg: "rgba(9, 26, 17, 0.42)",
      footerBg: "rgba(3, 9, 5, 0.78)",
      toastBg: "rgba(12, 32, 21, 0.92)",
      glass: "rgba(11, 29, 19, 0.58)",
      onAccent: "#0c2413",
      aurora1: "#2fd67a",
      aurora2: "#9be05a",
      aurora3: "#2bb8a0",
      wallpaper: "assets/wallpapers/ghibli-a-shor-walk.webp",
      wallpaperName: "ghibli-a-shor-walk.webp",
      wallpaperPath: "Pictures/Wallpapers/ghibli-a-shor-walk.webp",
      wallpaperAlt: "green meadow wallpaper",
      themeColor: "#04100a",
    },
    Bubblegum: {
      accent: "#ff9fe0",
      accent2: "#c9a6ff",
      bg: "#100610",
      bgTop: "#2a0f26",
      bgDeep: "#0b040b",
      bgSoft: "#1c0a1a",
      ink: "#fff2fb",
      muted: "#cfa6c4",
      faint: "#9d7895",
      tint: "#ffd0ed",
      panelA: "rgba(52, 20, 46, 0.76)",
      panelB: "rgba(20, 7, 18, 0.66)",
      panelHiA: "rgba(80, 32, 70, 0.9)",
      panelHiB: "rgba(26, 9, 23, 0.94)",
      field: "rgba(20, 7, 18, 0.55)",
      field2: "rgba(16, 5, 14, 0.5)",
      surface: "#120612",
      surfaceDeep: "#0b040b",
      topbar: "rgba(16, 5, 14, 0.74)",
      navBg: "rgba(28, 10, 25, 0.42)",
      footerBg: "rgba(10, 4, 10, 0.78)",
      toastBg: "rgba(38, 14, 33, 0.92)",
      glass: "rgba(26, 9, 23, 0.58)",
      onAccent: "#2e1027",
      aurora1: "#ff4fb8",
      aurora2: "#b46bff",
      aurora3: "#ff7fd0",
      wallpaper: "assets/wallpapers/cloud-pink.webp",
      wallpaperName: "cloud-pink.webp",
      wallpaperPath: "Pictures/Wallpapers/cloud-pink.webp",
      wallpaperAlt: "pink cloud wallpaper",
      themeColor: "#100610",
    },
  };

  const THEME_VARS = {
    accent: "--accent",
    accent2: "--accent-2",
    bg: "--bg",
    bgTop: "--bg-top",
    bgDeep: "--bg-deep",
    bgSoft: "--bg-soft",
    ink: "--ink",
    muted: "--muted",
    faint: "--faint",
    tint: "--tint",
    panelA: "--panel-a",
    panelB: "--panel-b",
    panelHiA: "--panel-hi-a",
    panelHiB: "--panel-hi-b",
    field: "--field",
    field2: "--field-2",
    surface: "--surface",
    surfaceDeep: "--surface-deep",
    topbar: "--topbar",
    navBg: "--nav-bg",
    footerBg: "--footer-bg",
    toastBg: "--toast-bg",
    glass: "--glass",
    onAccent: "--on-accent",
    aurora1: "--aurora-1",
    aurora2: "--aurora-2",
    aurora3: "--aurora-3",
  };

  const themeChips = $$(".theme-chip");
  const themeStatus = $("#themeStatus");
  const themeReset = $("#themeReset");
  const mtPrimaryHex = $("#mtPrimaryHex");
  const mtSecondaryHex = $("#mtSecondaryHex");
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  let themeLocked = false;
  let lastScene = { accent: "#c9a6ff", accent2: "#ffbae8", theme: "Nebula" };
  let currentThemeName = "Nebula";

  function syncHex(accent, accent2) {
    if (mtPrimaryHex) mtPrimaryHex.textContent = accent;
    if (mtSecondaryHex) mtSecondaryHex.textContent = accent2;
  }

  function clearChipSelection() {
    themeChips.forEach((chip) => {
      chip.classList.remove("is-active");
      chip.setAttribute("aria-pressed", "false");
    });
  }

  function applyThemeTokens(name, dispatch = true) {
    const resolved = THEMES[name] ? name : "Nebula";
    const theme = THEMES[resolved];
    currentThemeName = resolved;

    Object.keys(THEME_VARS).forEach((key) => {
      root.style.setProperty(THEME_VARS[key], theme[key]);
    });
    root.style.setProperty("--theme-wallpaper", `url("${theme.wallpaper}")`);
    root.dataset.theme = resolved.toLowerCase();
    swapShots(resolved);

    if (themeMeta) themeMeta.setAttribute("content", theme.themeColor);
    syncHex(theme.accent, theme.accent2);

    $$(".live-wall").forEach((img) => {
      if (img.getAttribute("src") !== theme.wallpaper) img.setAttribute("src", theme.wallpaper);
      img.setAttribute("alt", `Noctara desktop over a ${theme.wallpaperAlt}`);
    });
    $$(".live-wall-name").forEach((el) => {
      el.textContent = theme.wallpaperName;
    });
    $$(".live-wall-path").forEach((el) => {
      el.textContent = theme.wallpaperPath;
    });

    if (dispatch) {
      window.dispatchEvent(
        new CustomEvent("noctara:themechange", {
          detail: { name: resolved, ...theme },
        })
      );
    }
    return resolved;
  }

  /* Every screenshot follows the active theme: assets/themes/<theme>/ */
  function swapShots(name) {
    $$('img[src*="assets/themes/"]').forEach((img) => {
      img.src = img.getAttribute("src").replace(/themes\/[^/]+\//, `themes/${name.toLowerCase()}/`);
    });
  }

  let chosenTheme = "Nebula";

  function applyTheme(accent, accent2, name) {
    const resolved = THEMES[name] ? name : currentThemeName;
    themeLocked = true;
    chosenTheme = resolved;
    applyThemeTokens(resolved);
    themeChips.forEach((chip) => {
      const active = chip.dataset.name === resolved;
      chip.classList.toggle("is-active", active);
      chip.setAttribute("aria-pressed", String(active));
    });
    window.dispatchEvent(new CustomEvent("noctara:theme-lock", { detail: { locked: true } }));

    if (themeStatus) {
      themeStatus.textContent = `Palette locked · ${resolved} is painting the page`;
      themeStatus.classList.add("is-locked");
    }
    if (themeReset) themeReset.hidden = false;
  }

  function releaseTheme() {
    themeLocked = false;
    window.dispatchEvent(new CustomEvent("noctara:theme-lock", { detail: { locked: false } }));
    chosenTheme = "Nebula";
    applyThemeTokens(chosenTheme);
    themeChips.forEach((chip) => {
      const active = chip.dataset.name === chosenTheme;
      chip.classList.toggle("is-active", active);
      chip.setAttribute("aria-pressed", String(active));
    });

    if (themeStatus) {
      themeStatus.textContent = "Pick a palette to repaint the page";
      themeStatus.classList.remove("is-locked");
    }
    if (themeReset) themeReset.hidden = true;
  }

  /* Load the new images first, then wipe from the button to the new mood */
  function withWipe(button, name, change) {
    if (!document.startViewTransition || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      change();
      return;
    }
    const box = button.getBoundingClientRect();
    root.style.setProperty("--wipe-x", `${box.left + box.width / 2}px`);
    root.style.setProperty("--wipe-y", `${box.top + box.height / 2}px`);
    const files = $$('img[src*="assets/themes/"]').map((img) =>
      img.getAttribute("src").replace(/themes\/[^/]+\//, `themes/${name.toLowerCase()}/`));
    files.push(THEMES[name].wallpaper);
    const loaded = Promise.all(files.map((src) => {
      const img = new Image();
      img.src = src;
      return img.decode().catch(() => {});
    }));
    const limit = new Promise((done) => window.setTimeout(done, 1500));
    Promise.race([loaded, limit]).then(() => document.startViewTransition(change));
  }

  themeChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      withWipe(chip, chip.dataset.name, () => applyTheme(chip.dataset.accent, chip.dataset.accent2, chip.dataset.name));
    });
  });

  if (themeReset) {
    themeReset.addEventListener("click", () => withWipe(themeReset, "Nebula", releaseTheme));
  }

  window.addEventListener("noctara:scenechange", (event) => {
    const detail = event.detail || {};
    lastScene = {
      accent: detail.accent || "#c9a6ff",
      accent2: detail.accent2 || "#ffbae8",
      theme: THEMES[detail.theme] ? detail.theme : "Nebula",
    };
  });

  function populateLiveCava(scope = document) {
    $$(".live-cava", scope).forEach((cava) => {
      if (cava.children.length) return;
      const fragment = document.createDocumentFragment();
      const bars = window.innerWidth < 700 ? 52 : 76;
      for (let i = 0; i < bars; i += 1) {
        const bar = document.createElement("span");
        const wave = Math.abs(Math.sin(i * 0.43 + 0.6) * Math.cos(i * 0.19 + 0.2));
        const height = 22 + Math.round(70 * Math.pow(wave, 0.8));
        bar.style.setProperty("--h", String(Math.max(14, Math.min(100, height))));
        bar.style.setProperty("--d", `${(-(i % 17) * 0.13).toFixed(2)}s`);
        fragment.appendChild(bar);
      }
      cava.appendChild(fragment);
    });
  }

  applyThemeTokens("Nebula");
  populateLiveCava();

  /* ── Compositor tabs ──────────────────────────────────────── */

  const compTabs = $$(".comp-tab");
  const compPanels = $$(".comp-panel");

  function activateComp(name, moveFocus = false) {
    compTabs.forEach((tab) => {
      const active = tab.dataset.comp === name;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
      if (active && moveFocus) tab.focus();
    });
    compPanels.forEach((panel) => {
      const active = panel.dataset.comp === name;
      panel.classList.toggle("is-active", active);
      panel.hidden = !active;
    });
  }

  compTabs.forEach((tab, index) => {
    tab.addEventListener("click", () => activateComp(tab.dataset.comp));
    tab.addEventListener("keydown", (event) => {
      const keys = ["ArrowRight", "ArrowLeft", "Home", "End"];
      if (!keys.includes(event.key)) return;
      event.preventDefault();
      const last = compTabs.length - 1;
      let next = index;
      if (event.key === "ArrowRight") next = index === last ? 0 : index + 1;
      else if (event.key === "ArrowLeft") next = index === 0 ? last : index - 1;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = last;
      activateComp(compTabs[next].dataset.comp, true);
    });
  });

  /* ── Install command builder ──────────────────────────────── */

  const shellGroup = $("#shellGroup");
  const modeGroup = $("#modeGroup");
  const shellButtons = $$(".seg-btn", shellGroup);
  const modeButtons = $$(".seg-btn", modeGroup);
  const builderCommandText = $("#builderCommandText");
  const builderNote = $("#builderNote");
  const builderCopy = $("#builderCopy");
  const builderState = { shell: "2", mode: "auto" };
  let builderPlain = INSTALL_CMD;
  let noteSwapTimer = 0;
  let builderResetTimer = 0;

  const builderNotes = {
    auto: "Auto mode installs everything, backs up existing configs and deploys only the compositors you actually have installed.",
    menu: "Menu mode hands you the wheel — 1 Auto, 2 Interactive, 3 Restore Backup, 4 Dry Run, 5 Exit. The shell is chosen inside the menu, so NOCTARA_SHELL is ignored.",
  };

  function renderBuilder(animate = true) {
    const { shell, mode } = builderState;
    const shellPrefix = mode === "auto" && shell !== "2" ? `<span class="tok-env">NOCTARA_SHELL=${shell}</span> ` : "";
    const flag = mode === "menu" ? ` <span class="tok-flag">--menu</span>` : "";

    const html =
      `git clone <span class="tok-url">https://github.com/deadduck-09/Noctara-Dots.git</span>` +
      ` &amp;&amp; cd Noctara-Dots &amp;&amp; ${shellPrefix}./install.sh${flag}`;

    builderPlain =
      "git clone https://github.com/deadduck-09/Noctara-Dots.git && cd Noctara-Dots && " +
      (mode === "auto" && shell !== "2" ? `NOCTARA_SHELL=${shell} ` : "") +
      "./install.sh" +
      (mode === "menu" ? " --menu" : "");

    if (builderCommandText) {
      builderCommandText.innerHTML = html;
      if (animate && !reduceMotion.matches) {
        builderCommandText.style.animation = "none";
        // Restart the little flash so the rewrite is easy to notice.
        void builderCommandText.offsetWidth;
        builderCommandText.style.animation = "";
      }
    }

    if (builderNote) {
      const nextNote = builderNotes[mode];
      window.clearTimeout(noteSwapTimer);
      if (animate && !reduceMotion.matches) {
        builderNote.classList.add("is-swapping");
        noteSwapTimer = window.setTimeout(() => {
          builderNote.textContent = nextNote;
          builderNote.classList.remove("is-swapping");
        }, 180);
      } else {
        builderNote.classList.remove("is-swapping");
        builderNote.textContent = nextNote;
      }
    }

    const shellDisabled = mode === "menu";
    if (shellGroup) shellGroup.classList.toggle("is-disabled", shellDisabled);
    shellButtons.forEach((button) => {
      button.disabled = shellDisabled;
    });
  }

  shellButtons.forEach((button) => {
    button.addEventListener("click", () => {
      if (builderState.mode !== "auto") return;
      builderState.shell = button.dataset.shell;
      shellButtons.forEach((item) => {
        const active = item === button;
        item.classList.toggle("is-active", active);
        item.setAttribute("aria-pressed", String(active));
      });
      renderBuilder();
    });
  });

  modeButtons.forEach((button) => {
    button.addEventListener("click", () => {
      builderState.mode = button.dataset.mode;
      modeButtons.forEach((item) => {
        const active = item === button;
        item.classList.toggle("is-active", active);
        item.setAttribute("aria-pressed", String(active));
      });
      renderBuilder();
    });
  });

  if (builderCopy) {
    const copyLabel = $("span", builderCopy);
    builderCopy.addEventListener("click", async () => {
      const copied = await copyText(builderPlain);
      window.clearTimeout(builderResetTimer);
      if (!copied) {
        showToast("Copy failed", "Select the command above and copy it manually.");
        return;
      }
      builderCopy.classList.add("is-copied");
      if (copyLabel) copyLabel.textContent = "Copied";
      showToast("Builder command copied", "Paste it in a terminal — Arch only, backups included.");
      builderResetTimer = window.setTimeout(() => {
        builderCopy.classList.remove("is-copied");
        if (copyLabel) copyLabel.textContent = "Copy";
      }, 2200);
    });
  }

  /* ── Finale copy button ───────────────────────────────────── */

  const finalCopy = $("#finalCopy");
  const finalCopyLabel = $("#finalCopyLabel");
  let finalResetTimer = 0;

  if (finalCopy) {
    finalCopy.addEventListener("click", async () => {
      const copied = await copyText(INSTALL_CMD);
      window.clearTimeout(finalResetTimer);
      if (!copied) {
        if (finalCopyLabel) finalCopyLabel.textContent = "Copy failed — grab it from GitHub";
        finalResetTimer = window.setTimeout(() => {
          if (finalCopyLabel) finalCopyLabel.textContent = "Copy install command";
        }, 3200);
        return;
      }
      finalCopy.classList.add("is-copied");
      if (finalCopyLabel) finalCopyLabel.textContent = "Copied — go paste it";
      showToast("Copied to clipboard", "Paste it in a terminal — Arch only, backups included.");
      finalResetTimer = window.setTimeout(() => {
        finalCopy.classList.remove("is-copied");
        if (finalCopyLabel) finalCopyLabel.textContent = "Copy install command";
      }, 3600);
    });
  }

  /* ── Cursor spotlight on cards ────────────────────────────── */

  if (finePointer.matches) {
    $$("[data-spot]").forEach((card) => {
      card.addEventListener(
        "pointermove",
        (event) => {
          if (event.pointerType === "touch") return;
          const rect = card.getBoundingClientRect();
          const x = clamp(((event.clientX - rect.left) / rect.width) * 100, 0, 100);
          const y = clamp(((event.clientY - rect.top) / rect.height) * 100, 0, 100);
          card.style.setProperty("--px", `${x.toFixed(1)}%`);
          card.style.setProperty("--py", `${y.toFixed(1)}%`);
        },
        { passive: true }
      );
    });
  }

  /* ── 3D tilt on the extra shots ───────────────────────────── */

  if (finePointer.matches) {
    $$("[data-tilt]").forEach((shot) => {
      const frame = $(".shot-frame", shot);
      if (!frame) return;

      shot.addEventListener(
        "pointermove",
        (event) => {
          if (reduceMotion.matches || event.pointerType === "touch") return;
          const rect = shot.getBoundingClientRect();
          if (!rect.width || !rect.height) return;
          const nx = clamp((event.clientX - (rect.left + rect.width / 2)) / (rect.width / 2), -1, 1);
          const ny = clamp((event.clientY - (rect.top + rect.height / 2)) / (rect.height / 2), -1, 1);
          frame.style.setProperty("--ry", `${(nx * 5).toFixed(2)}deg`);
          frame.style.setProperty("--rx", `${(-ny * 4).toFixed(2)}deg`);
          frame.style.transitionDuration = "0.12s, 0.35s, 0.35s";
        },
        { passive: true }
      );

      const resetTilt = () => {
        frame.style.setProperty("--ry", "0deg");
        frame.style.setProperty("--rx", "0deg");
        frame.style.transitionDuration = "0.45s, 0.35s, 0.35s";
      };

      shot.addEventListener("pointerleave", resetTilt);
      shot.addEventListener("pointercancel", resetTilt);
    });
  }

  /* ── Secret Noctara mode: type "noctara" anywhere ─────────── */

  const egg = $("#noctaraEgg");
  const eggSky = $("#eggSky");
  const eggLine = $("#eggLine");
  const eggSub = $("#eggSub");
  const eggCtx = eggSky ? eggSky.getContext("2d") : null;

  const EGG_LINES = [
    "Your desktop called. It wants better life choices.",
    "Achievement unlocked: touched the sky.",
    "Ricing is a lifestyle. Sleep is a rumor.",
    "Warning: excessive purple detected. Proceed anyway.",
    "The compositor is dancing. Please do not unplug it.",
    "Noctara mode: ON. Productivity: still loading…",
    "Wayland? More like always-land.",
    "Somewhere, a tiling window manager just purred.",
    "Your wallpaper just applied for a promotion.",
    "That's not a moon. That's a whole personality.",
  ];

  const EGG_SUBS = [
    "noctara mode · 100% purple · 0% productivity",
    "secret ending 01/01 · the night sky approves",
    "✦ certified fresh · zero configs harmed ✦",
    "the stars have excellent taste, apparently",
  ];

  const EGG_THEME_NAMES = ["Nebula", "Glacier", "Ember", "Matcha", "Bubblegum"];

  function eggRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
  }

  const EGG_COLORS = ["#f7eeff", "#c9a6ff", "#ffbae8", "#9eb7ff", "#ffd27a", "#8fd0ff"].map(eggRgb);
  const EGG_TITLE = "✦ NOCTARA MODE ✦";
  const EGG_VISIBLE_MS = 6000;
  const EGG_ANIM_MS = 6600;
  const EGG_COOLDOWN_MS = 5200;
  const EGG_BURST_AT = 3.45;

  let eggActive = false;
  let eggStart = 0;
  let eggLastFrame = 0;
  let eggRaf = 0;
  let eggEndTimer = 0;
  let eggRestoreTimer = 0;
  let eggAccentTimer = 0;
  let eggPrevTitle = "";
  let eggW = 0;
  let eggH = 0;
  let eggDpr = 1;
  let eggTextFontSize = 0;
  let eggTextY = 0;
  let eggNextMeteor = 0;
  let eggTextParticles = [];
  let eggMeteors = [];
  let eggStars = [];
  let lastEggLine = -1;
  let lastEggSub = -1;

  function pickRunIndex(length, previous) {
    if (length <= 1) return 0;
    let index = Math.floor(Math.random() * length);
    if (index === previous) index = (index + 1 + Math.floor(Math.random() * (length - 1))) % length;
    return index;
  }

  function resizeEggCanvas() {
    if (!eggSky) return;
    eggDpr = Math.min(window.devicePixelRatio || 1, 2);
    eggW = window.innerWidth;
    eggH = window.innerHeight;
    eggSky.width = Math.round(eggW * eggDpr);
    eggSky.height = Math.round(eggH * eggDpr);
    if (eggCtx) eggCtx.setTransform(eggDpr, 0, 0, eggDpr, 0, 0);
  }

  function buildEggText() {
    eggTextParticles = [];
    if (!eggCtx || !eggW || !eggH) return;

    const family = 'Syne, "Avenir Next", "Segoe UI", sans-serif';
    const maxWidth = eggW * (eggW < 520 ? 0.86 : 0.78);
    let size = Math.min(eggW * 0.16, eggH * 0.2, 180);
    const measurer = document.createElement("canvas").getContext("2d");
    if (measurer) {
      measurer.font = `800 ${size}px ${family}`;
      const textWidth = measurer.measureText("NOCTARA").width;
      if (textWidth > maxWidth) size *= maxWidth / textWidth;
    }
    eggTextFontSize = Math.max(34, Math.round(size));
    const font = `800 ${eggTextFontSize}px ${family}`;

    const sample = document.createElement("canvas");
    sample.width = eggW;
    sample.height = Math.ceil(eggH * 0.72);
    const sctx = sample.getContext("2d", { willReadFrequently: true });
    if (!sctx) return;
    eggTextY = sample.height * 0.55;

    sctx.font = font;
    sctx.textAlign = "center";
    sctx.textBaseline = "middle";
    sctx.fillStyle = "#fff";
    sctx.fillText("NOCTARA", eggW / 2, eggTextY);

    const data = sctx.getImageData(0, 0, sample.width, sample.height).data;
    const step = eggW < 520 ? 2 : 3;
    const candidates = [];
    for (let y = 0; y < sample.height; y += step) {
      for (let x = 0; x < sample.width; x += step) {
        if (data[(y * sample.width + x) * 4 + 3] > 140) {
          candidates.push([x + (Math.random() - 0.5) * step, y + (Math.random() - 0.5) * step]);
        }
      }
    }

    // Shuffle so every letter gets an even share of the constellation.
    for (let i = candidates.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const swap = candidates[i];
      candidates[i] = candidates[j];
      candidates[j] = swap;
    }

    const max = Math.min(candidates.length, eggW < 520 ? 420 : Math.min(860, Math.round(eggW * 0.62)));
    const centerX = eggW / 2;
    for (let i = 0; i < max; i += 1) {
      const tx = candidates[i][0];
      const ty = candidates[i][1];
      const angle = Math.random() * Math.PI * 2;
      const radius = Math.max(eggW, eggH) * (0.45 + Math.random() * 0.45);
      const dx = tx - centerX;
      const dy = ty - eggTextY;
      const dist = Math.hypot(dx, dy) || 1;
      const power = 90 + Math.random() * 330;
      eggTextParticles.push({
        tx,
        ty,
        sx: centerX + Math.cos(angle) * radius,
        sy: eggTextY + Math.sin(angle) * radius,
        delay: Math.random() * 0.34,
        tw: Math.random() * Math.PI * 2,
        size: 1 + Math.random() * 1.6,
        color: EGG_COLORS[Math.floor(Math.random() * EGG_COLORS.length)],
        burstVx: (dx / dist) * power + (Math.random() - 0.5) * 80,
        burstVy: (dy / dist) * power * 0.8 - 70 - Math.random() * 120,
      });
    }
  }

  function spawnEggMeteor() {
    const angle = Math.PI * (0.6 + Math.random() * 0.2);
    const speed = (0.52 + Math.random() * 0.5) * 1000;
    eggMeteors.push({
      x: eggW * (0.36 + Math.random() * 0.86),
      y: -40 + Math.random() * eggH * 0.3,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0,
      max: 900 + Math.random() * 850,
      width: 1.2 + Math.random() * 1.6,
      tail: 95 + Math.random() * 150,
      color: EGG_COLORS[Math.floor(Math.random() * EGG_COLORS.length)],
      bright: Math.random() < 0.32,
    });
  }

  function resetEggScene() {
    resizeEggCanvas();
    eggMeteors = [];
    eggNextMeteor = 0;
    buildEggText();
    const count = Math.round(Math.min(130, Math.max(50, (eggW * eggH) / 16000)));
    eggStars = Array.from({ length: count }, () => ({
      x: Math.random() * eggW,
      y: Math.random() * eggH,
      r: 0.5 + Math.random() * 1.5,
      phase: Math.random() * Math.PI * 2,
      speed: 0.8 + Math.random() * 1.8,
      color: EGG_COLORS[Math.floor(Math.random() * EGG_COLORS.length)],
    }));
  }

  function drawEggSky(now, dt) {
    if (!eggCtx || !eggW || !eggH) return;
    const ctx = eggCtx;
    const elapsed = (now - eggStart) / 1000;
    const fade =
      clamp(elapsed / 0.45, 0, 1) *
      clamp((EGG_ANIM_MS / 1000 - elapsed) / 0.9, 0, 1);

    ctx.clearRect(0, 0, eggW, eggH);
    ctx.globalCompositeOperation = "lighter";

    for (const star of eggStars) {
      const twinkle = 0.5 + 0.5 * Math.sin(elapsed * star.speed + star.phase);
      const alpha = (0.18 + twinkle * 0.62) * fade;
      if (alpha <= 0.01) continue;
      ctx.fillStyle = `rgba(${star.color}, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }

    if (elapsed < 4.8) {
      eggNextMeteor -= dt;
      if (eggNextMeteor <= 0) {
        spawnEggMeteor();
        if (Math.random() < 0.35) spawnEggMeteor();
        eggNextMeteor = 52 + Math.random() * 72;
      }
    }

    const stepSec = dt / 1000;
    for (let i = eggMeteors.length - 1; i >= 0; i -= 1) {
      const meteor = eggMeteors[i];
      meteor.life += dt;
      if (meteor.life >= meteor.max) {
        eggMeteors.splice(i, 1);
        continue;
      }
      meteor.x += meteor.vx * stepSec;
      meteor.y += meteor.vy * stepSec;
      if (meteor.x < -220 || meteor.y > eggH + 220) {
        eggMeteors.splice(i, 1);
        continue;
      }

      const progress = meteor.life / meteor.max;
      const alpha = Math.sin(Math.PI * progress) * 0.85;
      const len = Math.hypot(meteor.vx, meteor.vy) || 1;
      const tailX = meteor.x - (meteor.vx / len) * meteor.tail;
      const tailY = meteor.y - (meteor.vy / len) * meteor.tail;
      const gradient = ctx.createLinearGradient(meteor.x, meteor.y, tailX, tailY);
      gradient.addColorStop(0, `rgba(${meteor.bright ? "255, 250, 255" : meteor.color}, ${alpha.toFixed(3)})`);
      gradient.addColorStop(0.35, `rgba(${meteor.color}, ${(alpha * 0.55).toFixed(3)})`);
      gradient.addColorStop(1, `rgba(${meteor.color}, 0)`);

      ctx.strokeStyle = gradient;
      ctx.lineWidth = meteor.width;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(meteor.x, meteor.y);
      ctx.lineTo(tailX, tailY);
      ctx.stroke();

      ctx.beginPath();
      ctx.fillStyle = `rgba(255, 252, 255, ${alpha.toFixed(3)})`;
      ctx.arc(meteor.x, meteor.y, 1.5 + meteor.width * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // A soft nebula halo behind the word while the stars assemble.
    const glowIn = clamp((elapsed - 0.2) / 0.95, 0, 1);
    const glowOut = 1 - clamp((elapsed - EGG_BURST_AT) / 0.6, 0, 1);
    const glow = glowIn * glowOut * fade;
    if (glow > 0.01) {
      ctx.save();
      ctx.font = `800 ${eggTextFontSize}px Syne, "Avenir Next", "Segoe UI", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(201, 166, 255, 0.8)";
      ctx.shadowBlur = 46;
      ctx.fillStyle = `rgba(201, 166, 255, ${(0.12 * glow).toFixed(3)})`;
      ctx.fillText("NOCTARA", eggW / 2, eggTextY);
      ctx.restore();
    }

    // Constellation letters: stars fly in, spell NOCTARA, then explode.
    for (const part of eggTextParticles) {
      let x = part.tx;
      let y = part.ty;
      let alpha;
      if (elapsed < EGG_BURST_AT) {
        const converge = clamp((elapsed - 0.12 - part.delay) / 1.05, 0, 1);
        const eased = 1 - Math.pow(1 - converge, 3);
        x = part.sx + (part.tx - part.sx) * eased;
        y = part.sy + (part.ty - part.sy) * eased;
        alpha = clamp(converge * 1.6, 0, 1) * (0.84 + 0.16 * Math.sin(elapsed * 3.4 + part.tw));
      } else {
        const burst = clamp((elapsed - EGG_BURST_AT) / 1.7, 0, 1);
        const eased = 1 - Math.pow(1 - burst, 2.2);
        x = part.tx + part.burstVx * eased + Math.sin(part.tw + burst * 5) * 14 * burst;
        y = part.ty + part.burstVy * eased + 150 * burst * burst;
        alpha = Math.pow(1 - burst, 1.4) * (0.84 + 0.16 * Math.sin(elapsed * 3.4 + part.tw));
      }
      alpha *= fade;
      if (alpha <= 0.01) continue;

      const radius = part.size * (0.82 + 0.25 * Math.sin(elapsed * 4.2 + part.tw));
      ctx.fillStyle = `rgba(${part.color}, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, Math.max(0.4, radius), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalCompositeOperation = "source-over";
  }

  function tickEgg(now) {
    if (!eggActive) return;
    const dt = Math.min(50, Math.max(0, now - eggLastFrame));
    eggLastFrame = now;
    drawEggSky(now, dt);
    if (now - eggStart < EGG_ANIM_MS) {
      eggRaf = window.requestAnimationFrame(tickEgg);
    } else {
      window.cancelAnimationFrame(eggRaf);
      eggRaf = 0;
    }
  }

  function startEggAccents() {
    window.clearTimeout(eggAccentTimer);
    if (reduceMotion.matches) return;
    let step = 0;
    const apply = () => {
      if (step >= EGG_THEME_NAMES.length) {
        applyThemeTokens(chosenTheme);
        return;
      }
      applyThemeTokens(EGG_THEME_NAMES[step]);
      step += 1;
      eggAccentTimer = window.setTimeout(apply, 920);
    };
    apply();
  }

  function stopEggAccents() {
    window.clearTimeout(eggAccentTimer);
    applyThemeTokens(chosenTheme);
  }

  function endEgg() {
    window.clearTimeout(eggEndTimer);
    if (egg) egg.classList.remove("is-on");
    root.classList.remove("is-noctara-mode");
    stopEggAccents();
    if (eggPrevTitle) document.title = eggPrevTitle;

    window.clearTimeout(eggRestoreTimer);
    eggRestoreTimer = window.setTimeout(() => {
      eggActive = false;
      window.cancelAnimationFrame(eggRaf);
      eggRaf = 0;
      if (eggCtx && eggSky) eggCtx.clearRect(0, 0, eggSky.width, eggSky.height);
    }, 700);
  }

  function launchNoctaraMode() {
    if (eggActive) return;
    eggActive = true;
    eggStart = performance.now();
    eggLastFrame = eggStart;
    eggPrevTitle = document.title;

    lastEggLine = pickRunIndex(EGG_LINES.length, lastEggLine);
    lastEggSub = pickRunIndex(EGG_SUBS.length, lastEggSub);
    if (eggLine) eggLine.textContent = EGG_LINES[lastEggLine];
    if (eggSub) eggSub.textContent = EGG_SUBS[lastEggSub];

    document.title = EGG_TITLE;
    root.classList.add("is-noctara-mode");
    if (egg) egg.classList.add("is-on");
    startEggAccents();

    if (eggCtx && eggSky && !reduceMotion.matches) {
      resetEggScene();
      for (let i = 0; i < 14; i += 1) spawnEggMeteor();
      window.cancelAnimationFrame(eggRaf);
      eggRaf = window.requestAnimationFrame(tickEgg);
    }

    // Keep the ambient starfield behind the page in on the show too.
    window.dispatchEvent(new CustomEvent("noctara:meteor-shower"));

    window.clearTimeout(eggEndTimer);
    eggEndTimer = window.setTimeout(endEgg, EGG_VISIBLE_MS);
  }

  /* Reaching the bottom plays the easter egg once per visit */
  const footer = document.querySelector(".site-footer");
  if (footer && "IntersectionObserver" in window) {
    const bottom = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      bottom.disconnect();
      launchNoctaraMode();
    }, { threshold: 0.6 });
    bottom.observe(footer);
  }

  let typed = "";
  let lastMeteor = -Infinity;

  window.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const target = event.target;
    if (target && target.closest && target.closest("input, textarea, select, [contenteditable='true']")) return;
    if (event.key.length !== 1) return;

    typed = (typed + event.key.toLowerCase()).slice(-24);
    if (!typed.endsWith("noctara")) return;

    const now = performance.now();
    if (now - lastMeteor < EGG_COOLDOWN_MS) return;
    lastMeteor = now;
    typed = "";

    launchNoctaraMode();
  });

  /* ── Boot ─────────────────────────────────────────────────── */

  renderBuilder(false);
  updateScrollUI();
})();

/* Exclusive demos + Linux facts (type "noctara") */
(() => {
  const wire = (attr, apply) => {
    const all = document.querySelectorAll(`[${attr}]`);
    all.forEach((b) => b.addEventListener("click", () => {
      all.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      apply(b.getAttribute(attr));
    }));
  };
  /* left, top, width, height (%) for windows 1–4 */
  const layouts = {
    "Scrolling": [[0,0,46,100],[46,0,46,100],[92,0,46,100],[138,0,46,100]],
    "Dwindle": [[0,0,50,100],[50,0,50,50],[50,50,25,50],[75,50,25,50]],
    "Master": [[0,0,60,100],[60,0,40,34],[60,34,40,33],[60,67,40,33]],
    "Center Tile": [[25,0,50,100],[0,0,25,100],[75,0,25,50],[75,50,25,50]],
    "Tabs": [[0,14,100,86],[25,0,25,14],[50,0,25,14],[75,0,25,14]],
    "Stacking": [[4,6,52,60],[22,18,52,60],[38,30,52,60],[46,40,52,58]],
  };
  const tile = (name) => document.querySelectorAll("#exTiles i").forEach((el, i) => {
    const [left, top, width, height] = layouts[name][i].map((v) => v + "%");
    Object.assign(el.style, { left, top, width, height });
  });
  tile("Scrolling");
  wire("data-lay", tile);
  /* pos, width %, and widgets at start / center / end, as in each preset */
  const presets = {
    "Default": ["left", 100, [5], [2], [2]],
    "Caelestia": ["left", 100, [2], [1], [4]],
    "End-4": ["top", 100, [2], [4], [2]],
    "Island": ["top", 24, [], [3], []],
    "Capsules": ["top capsules", 100, [3], [3], [5]],
    "Minimal": ["bottom", 100, [5], [], [2]],
    "No-Bar": ["none", 100, [], [], []],
    "Noctalia-Default": ["top", 100, [2], [1], [3]],
  };
  const paint = (name) => {
    const [pos, width, ...groups] = presets[name];
    const bar = document.querySelector("#exShell .ex-bar");
    bar.className = `ex-bar ${pos}`;
    bar.style.setProperty("--len", `${width}%`);
    bar.innerHTML = groups.map((g) => `<span>${"<i></i>".repeat(g[0] || 0)}</span>`).join("");
    document.getElementById("exName").textContent = name;
  };
  paint("Default");
  wire("data-pre", paint);

  /* Tab strips cycle on their own; hovering or focusing one pauses it */
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    document.querySelectorAll(".ex-tabs").forEach((strip) => {
      window.setInterval(() => {
        if (document.hidden || strip.closest(".ex-card").matches(":hover, :focus-within")) return;
        const tabs = [...strip.children];
        const next = tabs[(tabs.findIndex((t) => t.getAttribute("aria-pressed") === "true") + 1) % tabs.length];
        next.click();
        strip.scrollTo({ left: next.offsetLeft - strip.clientWidth / 2 + next.offsetWidth / 2, behavior: "smooth" });
      }, 4500);
    });
  }

  const facts = [
    "Linus Torvalds announced his hobby kernel on 25 August 1991.",
    "Torvalds first wanted to call it Freax.",
    "Since November 2017, every TOP500 supercomputer has run Linux.",
    "Android is built on the Linux kernel.",
    "NASA’s Ingenuity helicopter flew on Mars running Linux.",
    "Torvalds created Git in 2005 to manage kernel development.",
    "Tux the penguin became the Linux mascot in 1996.",
    "Linux 0.01 was only about 10,000 lines of code.",
  ];
  const jokes = [
    "I use Arch, btw. There, I got it out of the way.",
    "Why was the Linux user calm? Nothing could make them close Vim. Not even them.",
    "A SQL query walks into a bar, sees two tables and asks: may I join you?",
    "There’s no place like 127.0.0.1.",
    "My rice is finished. (This is the joke.)",
    "I’d tell you a UDP joke, but you might not get it.",
  ];
  const cards = facts.flatMap((f, i) => [["🐧 Linux fact", f], ...(jokes[i] ? [["😄 Linux joke", jokes[i]]] : [])]);
  const box = document.createElement("aside");
  box.className = "fact";
  box.hidden = true;
  box.setAttribute("aria-live", "polite");
  box.innerHTML = '<b></b><p></p><button type="button">Another</button> <button type="button">Close</button>';
  document.body.append(box);
  let timer = 0;
  const later = () => { window.clearTimeout(timer); timer = window.setTimeout(() => { box.hidden = true; }, 7000); };
  box.addEventListener("mouseenter", () => window.clearTimeout(timer));
  box.addEventListener("mouseleave", later);
  let n = Math.floor(Math.random() * cards.length), typed = "";
  const show = () => { const [title, text] = cards[n++ % cards.length]; box.querySelector("b").textContent = title; box.querySelector("p").textContent = text; box.hidden = false; later(); };
  const [more, close] = box.querySelectorAll("button");
  more.addEventListener("click", show);
  close.addEventListener("click", () => { box.hidden = true; });
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") box.hidden = true;
    if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.("input, textarea")) return;
    typed = (typed + e.key.toLowerCase()).slice(-7);
    if (typed === "noctara") { typed = ""; show(); }
  }, true);
})();

/* Showcase as a wallpaper-picker deck */
(() => {
  const scenes = [...document.querySelectorAll("#screen .scene")];
  const dots = () => document.querySelectorAll("#dots .dot");
  const place = (current) => {
    const total = scenes.length;
    scenes.forEach((scene, i) => {
      let offset = (i - current + total) % total;
      if (offset > total / 2) offset -= total;
      scene.dataset.pos = Math.max(-3, Math.min(3, offset));
    });
  };
  place(Math.max(0, scenes.findIndex((s) => s.classList.contains("is-active"))));
  window.addEventListener("noctara:scenechange", (e) => place(e.detail.index));
  /* Clicking a side card brings it to the front */
  scenes.forEach((scene, i) => scene.addEventListener("click", (e) => {
    if (scene.classList.contains("is-active")) return;
    e.stopPropagation();
    dots()[i]?.click();
  }));
})();
