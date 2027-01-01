/* Command palette and remembered mood */
(() => {
  const $ = (s) => document.querySelector(s);
  const chips = [...document.querySelectorAll(".theme-chip")];
  const KEY = "noctara-mood";
  const store = (v) => { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch {} };

  chips.forEach((c) => c.addEventListener("click", () => store(c.dataset.name)));
  $("#themeReset")?.addEventListener("click", () => store(null));
  try {
    const saved = localStorage.getItem(KEY);
    chips.find((c) => c.dataset.name === saved)?.click();
  } catch {}

  const go = (id) => () => $(id).scrollIntoView();
  const open = (url) => () => window.open(url, "_blank", "noopener");
  const repo = "https://github.com/deadduck-09/Noctara-Dots";
  const commands = [
    ["Go to showcase", go("#preview")],
    ["Go to features", go("#features")],
    ["Go to install builder", go("#build")],
    ["Go to docs", go("#vault")],
    ["Copy install command", () => $("#finalCopy").click()],
    ...chips.map((c) => [`Mood: ${c.dataset.name}`, () => c.click()]),
    ["Open GitHub", open(repo)],
    ["Open troubleshooting notes", open(`${repo}/blob/main/docs/Troubleshooting.md`)],
  ];

  const dialog = document.createElement("dialog");
  dialog.className = "palette";
  dialog.setAttribute("aria-label", "Command palette");
  dialog.innerHTML = '<input type="text" placeholder="Type a command" aria-label="Search commands"><div class="palette-list"></div>';
  document.body.append(dialog);
  const input = dialog.querySelector("input");
  const list = dialog.querySelector(".palette-list");
  let shown = [], active = 0;

  const mark = () => [...list.children].forEach((b, i) => {
    b.classList.toggle("is-active", i === active);
    if (i === active) b.scrollIntoView({ block: "nearest" });
  });
  const run = (cmd) => { dialog.close(); cmd?.[1](); };
  const render = () => {
    const q = input.value.trim().toLowerCase();
    shown = commands.filter(([name]) => name.toLowerCase().includes(q));
    active = 0;
    list.replaceChildren(...shown.map((cmd) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = cmd[0];
      b.addEventListener("click", () => run(cmd));
      return b;
    }));
    if (!shown.length) list.textContent = "No matching command";
    else mark();
  };
  const show = () => {
    if (dialog.open || $("#lightbox").getAttribute("aria-hidden") === "false") return;
    input.value = "";
    dialog.showModal();
    render();
    input.focus();
  };

  input.addEventListener("input", render);
  input.addEventListener("keydown", (e) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step && shown.length) { e.preventDefault(); active = (active + step + shown.length) % shown.length; mark(); }
    if (e.key === "Enter") { e.preventDefault(); run(shown[active]); }
  });
  dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); show(); }
  });

  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "palette-trigger";
  trigger.textContent = "Ctrl K";
  trigger.setAttribute("aria-label", "Open command palette");
  trigger.addEventListener("click", show);
  $(".top-right").prepend(trigger);
})();
