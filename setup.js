/* ──────────────────────────────────────────────
   Budget App – setup.js
   Pay-first setup: asks for fortnightly pay, last
   payday and family, then everything is worked out.
   Opens on first use and from "Edit pay" on Home.
   ────────────────────────────────────────────── */
(function () {
  const $ = (id) => document.getElementById(id);
  const modal = $("setup");
  if (!modal) return;
  const steps = [...modal.querySelectorAll(".setup-step")];
  const dots = [...modal.querySelectorAll(".setup-dot")];
  let step = 0;
  let kids = 0;
  let lastFocus = null;

  const mode = () => modal.querySelector('input[name="suMode"]:checked').value;
  const period = () => ($("suWeekly").checked ? "weekly" : "fortnightly");

  function readPay() {
    return {
      mode: mode(),
      net: parseFloat($("suNet").value) || 0,
      rate: parseFloat($("suRate").value) || 0,
      hours: parseFloat($("suHours").value) || 0,
      days: parseFloat($("suDays").value) || 0,
      period: period(),
    };
  }

  function sync() {
    const m = mode();
    modal.querySelectorAll("[data-su]").forEach((el) => (el.hidden = el.dataset.su !== m));
    const word = period() === "weekly" ? "week" : "fortnight";
    $("setupTitle").textContent = `Bula! What's your pay each ${word}?`;
    const daysLabel = $("suDays").closest("label").querySelector(".field-label");
    daysLabel.textContent = `Days / ${word}`;
    $("suPreview").innerHTML = payPreviewHtml(readPay()); // from main.js: gross → FNPF → take-home
  }

  function go(n) {
    step = n;
    steps.forEach((s, i) => (s.hidden = i !== n));
    dots.forEach((d, i) => d.classList.toggle("is-on", i <= n));
    const first = steps[n].querySelector("input:not([type=radio]):not([hidden]), button[type=submit]");
    const visible = [...steps[n].querySelectorAll("input")].find((i) => i.type !== "radio" && i.offsetParent !== null);
    setTimeout(() => (visible || first) && (visible || first).focus(), 60);
  }

  function open() {
    lastFocus = document.activeElement;
    // Pre-fill from saved settings so "Edit pay" starts where you left off.
    const s = readIncomeSettings();
    const m = Finance.payMode(s) || "net";
    modal.querySelector(`input[name="suMode"][value="${m}"]`).checked = true;
    $("suNet").value = s.net || "";
    $("suRate").value = s.rate || "";
    $("suHours").value = s.hours || "";
    $("suDays").value = s.days || (s.period === "weekly" ? 5 : 10);
    $("suWeekly").checked = s.period === "weekly";
    $("suPayday").value = s.payday || todayStr();
    $("suPayday").max = todayStr();
    const f = loadFamily();
    modal.querySelector(`input[name="suStatus"][value="${f.status === "married" ? "married" : "single"}"]`).checked = true;
    kids = (f.kids || []).length;
    $("suKids").textContent = kids;
    sync();
    modal.classList.remove("hidden");
    go(0);
  }

  function close() {
    modal.classList.add("hidden");
    try { sessionStorage.setItem("setupDismissed", "1"); } catch {}
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  modal.addEventListener("input", sync);
  modal.addEventListener("change", sync);
  $("setupClose").addEventListener("click", close);
  modal.addEventListener("click", (e) => { if (e.target === modal) close(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !modal.classList.contains("hidden")) close(); });
  modal.querySelectorAll("[data-back]").forEach((b) => b.addEventListener("click", () => go(step - 1)));

  $("suKidsPlus").addEventListener("click", () => { if (kids < 12) $("suKids").textContent = ++kids; Motion.replay($("suKids"), "bump"); });
  $("suKidsMinus").addEventListener("click", () => { if (kids > 0) $("suKids").textContent = --kids; Motion.replay($("suKids"), "bump"); });

  // Step 1: pay
  steps[0].addEventListener("submit", (e) => {
    e.preventDefault();
    const p = readPay();
    if (!Finance.isPaySet(p)) {
      return Motion.invalid(steps[0], p.mode === "net" ? [$("suNet")] : [!p.rate && $("suRate"), !p.hours && $("suHours")]);
    }
    go(1);
  });

  // Step 2: payday
  steps[1].addEventListener("submit", (e) => {
    e.preventDefault();
    if (!$("suPayday").value) return Motion.invalid(steps[1], [$("suPayday")]);
    go(2);
  });

  // Step 3: family → save everything
  steps[2].addEventListener("submit", (e) => {
    e.preventDefault();
    const pay = { ...readPay(), payday: $("suPayday").value };
    saveIncome(pay);

    const fam = loadFamily();
    fam.status = modal.querySelector('input[name="suStatus"]:checked').value;
    const list = (fam.kids || []).slice(0, kids);
    while (list.length < kids) list.push({ id: "kid-" + Date.now().toString(36) + list.length, name: "", pct: 0 });
    fam.kids = list;
    saveFamily(fam);

    modal.classList.add("hidden");
    if (typeof window.refreshAll === "function") window.refreshAll(); // refills forms + redraws
    else render();
    const word = pay.period === "weekly" ? "week" : "fortnight";
    Motion.toast(`All set: ${fmt(Finance.payPeriod(pay).net)} take-home each ${word}`);
    if (window.location.hash !== "#home") document.querySelector('[data-view="home"]').click();
  });

  $("editPayBtn").addEventListener("click", open);
  window.openSetup = open;

  // First visit: pay comes first.
  let dismissed = false;
  try { dismissed = sessionStorage.getItem("setupDismissed") === "1"; } catch {}
  if (!loadIncome() && !dismissed) setTimeout(open, Motion.reduced() ? 0 : 350);
})();
