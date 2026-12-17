/* ──────────────────────────────────────────────
   Budget App – motion.js
   Small, dependency-free animation helpers used by
   main.js and ui.js. Every helper still applies its
   end state when the person has asked their device
   for reduced motion; only the movement is skipped.
   ────────────────────────────────────────────── */
(function () {
  const mq = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  const reduced = () => !!(mq && mq.matches);

  const CHECK_SVG =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const WARN_SVG =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M12 7v6M12 17h.01"/></svg>';

  /** Restart a one-shot CSS animation class on an element. */
  function replay(el, cls) {
    if (!el) return;
    el.classList.remove(cls);
    void el.offsetWidth; // force reflow so the animation runs again
    el.classList.add(cls);
    el.addEventListener("animationend", () => el.classList.remove(cls), { once: true });
  }

  /**
   * Show a money value, counting up/down from the value shown before.
   * The first paint (page load) counts up from zero.
   */
  const running = new WeakMap();
  function money(el, value, format) {
    if (!el) return;
    const to = Number(value) || 0;
    const had = el.dataset.value !== undefined;
    const from = had ? Number(el.dataset.value) : 0;
    el.dataset.value = String(to);
    if (running.has(el)) cancelAnimationFrame(running.get(el));

    if (reduced() || from === to || document.hidden) {
      el.textContent = format(to);
      return;
    }
    if (had) replay(el, "bump");
    const dur = Math.min(900, 420 + Math.abs(to - from) / 8);
    const t0 = performance.now();
    const ease = (t) => 1 - Math.pow(1 - t, 3);
    const step = (now) => {
      const t = Math.min(1, (now - t0) / dur);
      el.textContent = format(from + (to - from) * ease(t));
      if (t < 1) running.set(el, requestAnimationFrame(step));
      else { el.textContent = format(to); running.delete(el); }
    };
    running.set(el, requestAnimationFrame(step));
  }

  /** Toast with an optional action (e.g. Undo). */
  function toast(message, opts = {}) {
    const host = document.getElementById("toasts");
    if (!host) return;
    const el = document.createElement("div");
    el.className = "toast";
    el.innerHTML = `
      <span class="toast-icon ${opts.kind === "warn" ? "is-warn" : ""}">${opts.kind === "warn" ? WARN_SVG : CHECK_SVG}</span>
      <span class="toast-msg"></span>`;
    el.querySelector(".toast-msg").textContent = message;
    if (opts.action && opts.onAction) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "toast-action";
      b.textContent = opts.action;
      b.addEventListener("click", () => { opts.onAction(); dismiss(); });
      el.appendChild(b);
    }
    // One toast at a time: a new one replaces the old, so quick repeated adds don't stack up.
    while (host.children.length) host.firstElementChild.remove();
    host.appendChild(el);

    let gone = false;
    function dismiss() {
      if (gone) return;
      gone = true;
      if (reduced()) return el.remove();
      el.classList.add("is-leaving");
      el.addEventListener("animationend", () => el.remove(), { once: true });
      setTimeout(() => el.remove(), 400);
    }
    setTimeout(dismiss, opts.duration || (opts.action ? 5000 : 2600));
    return dismiss;
  }

  /** Brief check-mark on a form's submit button after a successful save. */
  function success(form) {
    const btn = form && form.querySelector('button[type="submit"]');
    if (!btn) return;
    btn.classList.add("is-done");
    clearTimeout(btn._doneTimer);
    btn._doneTimer = setTimeout(() => btn.classList.remove("is-done"), 1100);
  }

  /** Mark empty required fields, shake the form, focus the first problem. */
  function invalid(form, fields) {
    const bad = fields.filter(Boolean);
    bad.forEach((f) => {
      f.classList.add("is-invalid");
      f.setAttribute("aria-invalid", "true");
      f.addEventListener("input", () => { f.classList.remove("is-invalid"); f.removeAttribute("aria-invalid"); }, { once: true });
    });
    replay(form, "shake");
    if (bad[0]) bad[0].focus();
    toast("Please fill in the highlighted fields.", { kind: "warn" });
  }

  /** The id of the entry just added; its row gets an entrance highlight on next render. */
  let freshId = null;
  function markNew(id) { freshId = id; }
  function revealNew(container) {
    if (!freshId || !container) return;
    const row = container.querySelector(`[data-row-id="${CSS.escape(freshId)}"]`);
    if (row) {
      row.classList.add("row-new");
      freshId = null;
    }
  }

  /** Slide a row out, then run `done` (which saves and re-renders). */
  function leave(row, done) {
    if (!row || reduced()) return done();
    row.classList.add("row-leaving");
    let called = false;
    const finish = () => { if (!called) { called = true; done(); } };
    row.addEventListener("animationend", finish, { once: true });
    setTimeout(finish, 320);
  }

  /** Grow progress bars from their previous width (remembered by key) to the new one. */
  const lastWidths = {};
  function bars(container) {
    if (!container) return;
    const fills = container.querySelectorAll(".bar-fill[data-pct]");
    fills.forEach((f) => {
      const key = f.dataset.key || "";
      f.style.width = (lastWidths[key] ?? 0) + "%";
    });
    // Two frames: let the browser paint the start width before transitioning.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      fills.forEach((f) => {
        const pct = Number(f.dataset.pct) || 0;
        f.style.width = pct + "%";
        lastWidths[f.dataset.key || ""] = pct;
      });
    }));
  }

  /** Tap ripple on buttons. */
  document.addEventListener("pointerdown", (e) => {
    if (reduced()) return;
    const btn = e.target.closest(".btn, .quick");
    if (!btn || btn.disabled) return;
    const r = btn.getBoundingClientRect();
    const size = Math.max(r.width, r.height);
    const s = document.createElement("span");
    s.className = "ripple";
    s.style.width = s.style.height = size + "px";
    s.style.left = e.clientX - r.left - size / 2 + "px";
    s.style.top = e.clientY - r.top - size / 2 + "px";
    btn.appendChild(s);
    s.addEventListener("animationend", () => s.remove(), { once: true });
  });

  window.Motion = { reduced, replay, money, toast, success, invalid, markNew, revealNew, leave, bars };
})();
