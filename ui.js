/* ──────────────────────────────────────────────
   Budget App – ui.js
   Navigation between sections, theme switch,
   floating add button and small touches.
   Loads after main.js.
   ────────────────────────────────────────────── */
(function () {
  const VIEWS = ["home", "spend", "income", "save", "more"];
  const panels = Object.fromEntries(
    VIEWS.map((v) => [v, document.querySelector(`[data-view-panel="${v}"]`)])
  );
  const navButtons = document.querySelectorAll("[data-view]");
  const tabsEl = document.querySelector("[data-tabs]");
  const indicator = tabsEl && tabsEl.querySelector(".tab-indicator");
  const fab = document.getElementById("fab");
  let current = null;
  const TITLES = { home: "Budget", spend: "Spending", income: "Income", save: "Savings & wallets", more: "Settings" };

  function moveIndicator() {
    if (!indicator) return;
    const active = tabsEl.querySelector('.tab[aria-selected="true"]');
    if (!active) return;
    indicator.style.width = active.offsetWidth + "px";
    indicator.style.transform = `translateX(${active.offsetLeft}px)`;
  }

  /** Show one section. `focusId` (optional) is a field to focus once it is visible. */
  function show(view, { focusId, push = true } = {}) {
    if (!panels[view]) view = "home";
    const changed = view !== current;
    current = view;

    VIEWS.forEach((v) => {
      const p = panels[v];
      if (!p) return;
      const on = v === view;
      p.hidden = !on;
      if (on && changed && !Motion.reduced()) {
        p.classList.remove("is-entering");
        void p.offsetWidth;
        p.classList.add("is-entering");
        setTimeout(() => p.classList.remove("is-entering"), 700);
      }
    });
    navButtons.forEach((b) => b.setAttribute("aria-selected", String(b.dataset.view === view)));
    moveIndicator();
    // Mobile: slide the nav highlight and show the section name in the top bar.
    const bar = document.querySelector(".bottomnav [role=tablist]");
    if (bar) bar.style.setProperty("--i", VIEWS.indexOf(view));
    const title = document.getElementById("pageTitle");
    if (title) title.textContent = TITLES[view];

    // The + button adds an expense; hide it where the expense form is already on screen.
    if (fab) fab.classList.toggle("is-hidden", view === "spend" || view === "more");

    if (changed) window.scrollTo({ top: 0, behavior: Motion.reduced() ? "auto" : "smooth" });
    if (push && changed) history.replaceState(null, "", "#" + view);

    if (focusId) {
      const el = document.getElementById(focusId);
      if (el) setTimeout(() => {
        el.focus({ preventScroll: true });
        el.scrollIntoView({ block: "center", behavior: Motion.reduced() ? "auto" : "smooth" });
      }, Motion.reduced() ? 0 : 180);
    }
  }

  navButtons.forEach((b) => b.addEventListener("click", () => show(b.dataset.view)));

  // Quick actions, the + button and "Edit" links jump to a section and focus a field.
  document.addEventListener("click", (e) => {
    const go = e.target.closest("[data-goto]");
    if (go) { e.preventDefault(); show(go.dataset.goto, { focusId: go.dataset.focus }); return; }
    if (e.target.closest("[data-soon]")) {
      Motion.toast("Sending money to banks and wallets is coming in a later version.");
    }
  });

  // Arrow keys move between desktop tabs.
  if (tabsEl) {
    tabsEl.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      const i = VIEWS.indexOf(current);
      const next = VIEWS[(i + (e.key === "ArrowRight" ? 1 : VIEWS.length - 1)) % VIEWS.length];
      show(next);
      tabsEl.querySelector(`[data-view="${next}"]`).focus();
    });
  }
  window.addEventListener("resize", moveIndicator);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(moveIndicator);

  // ── Theme ──
  const toggle = document.getElementById("themeToggle");
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  function applyTheme(t) {
    document.documentElement.setAttribute("data-theme", t);
    localStorage.setItem("theme", t);
    if (metaTheme) metaTheme.setAttribute("content", t === "night" ? "#080d1c" : "#F7F3EA");
    if (toggle) toggle.setAttribute("aria-label", t === "night" ? "Switch to light theme" : "Switch to dark theme");
  }
  applyTheme(document.documentElement.getAttribute("data-theme") === "night" ? "night" : "ocean");
  if (toggle) {
    toggle.addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-theme") === "night" ? "ocean" : "night";
      applyTheme(next);
      Motion.replay(toggle, "bump");
      if (typeof render === "function") render(); // redraw charts in the new colours
    });
  }

  // ── Greeting in the local time of day ──
  const greet = document.getElementById("greeting");
  if (greet) {
    const h = new Date().getHours();
    greet.textContent = h < 12 ? "Bula, good morning!" : h < 18 ? "Bula, good afternoon!" : "Bula, good evening!";
    greet.insertAdjacentText("afterend", " ·");
  }

  // Start on the section in the address bar (so refresh keeps your place).
  const start = (location.hash || "").slice(1);
  show(VIEWS.includes(start) ? start : "home", { push: false });
})();
