/* ──────────────────────────────────────────────
   Budget App – challenge-ui.js
   The 100-day saving challenge card on the Save tab.
   Uses challenge.js for the maths and main.js helpers
   (loadSavings, saveSavings, readIncomeSettings, INCOME_KEY, fmt, todayStr, render).
   ────────────────────────────────────────────── */
(function () {
  const $ = (id) => document.getElementById(id);
  const card = $("challengeCard");
  if (!card || typeof Challenge === "undefined") return;

  const intro = $("chIntro"), body = $("chBody"), grid = $("chGrid");
  const startInput = $("chStart"), saveBtn = $("chSave"), note = $("chNote");
  const streakChip = $("chStreak"), bar = $("chBar");
  let justDone = null;
  // Challenge amounts are whole dollars, so drop the cents in the stats.
  const whole = (n) => "FJ$" + Math.round(n).toLocaleString("en-FJ");

  const getStart = () => (readIncomeSettings().challenge || {}).start || null;
  function setStart(start) {
    const prev = readIncomeSettings();
    const next = { ...prev };
    if (start) next.challenge = { start }; else delete next.challenge;
    localStorage.setItem(INCOME_KEY, JSON.stringify(next));
  }

  // Build the 100 day buttons once.
  for (let d = 1; d <= Challenge.DAYS; d++) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "ch-day";
    b.dataset.day = d;
    b.textContent = d;
    grid.appendChild(b);
  }

  function addDay(start, day) {
    const list = loadSavings();
    const id = Challenge.entryId(start, day);
    if (list.some((e) => e.id === id)) return;
    list.push({ id, description: `100-day challenge · day ${day}`, amount: Challenge.amountFor(day), date: todayStr() });
    saveSavings(list);
    justDone = day;
    Motion.markNew(id);
    render();
    Motion.toast(`Day ${day} saved · ${fmt(Challenge.amountFor(day))}`, {
      action: "Undo",
      onAction: () => { saveSavings(loadSavings().filter((e) => e.id !== id)); render(); },
    });
  }

  function removeDay(start, day) {
    const id = Challenge.entryId(start, day);
    const list = loadSavings();
    const removed = list.find((e) => e.id === id);
    if (!removed) return;
    saveSavings(list.filter((e) => e.id !== id));
    render();
    Motion.toast(`Day ${day} unticked`, {
      action: "Undo",
      onAction: () => { saveSavings([...loadSavings(), removed]); render(); },
    });
  }

  function paint() {
    const start = getStart();
    intro.hidden = !!start;
    body.hidden = !start;
    streakChip.hidden = true;
    if (!start) {
      if (!startInput.value) startInput.value = todayStr();
      return;
    }
    const st = Challenge.status(start, loadSavings(), todayStr());

    Motion.money($("chSaved"), st.saved, whole);
    Motion.money($("chLeft"), st.left, whole);
    $("chCount").textContent = `${st.count} / ${st.days}`;
    const fill = bar.querySelector(".bar-fill");
    fill.dataset.pct = st.pct;
    bar.setAttribute("aria-valuenow", st.pct);
    Motion.bars(bar);

    if (st.streak > 1) { streakChip.hidden = false; streakChip.textContent = `${st.streak} days in a row`; }

    const todayDay = Math.min(st.dayToday, st.days);
    grid.querySelectorAll(".ch-day").forEach((b) => {
      const d = Number(b.dataset.day);
      const done = st.done.has(d);
      b.classList.toggle("is-done", done);
      b.classList.toggle("is-today", d === st.dayToday);
      b.classList.toggle("is-missed", !done && d < todayDay);
      b.classList.toggle("just-done", d === justDone);
      b.disabled = d > st.open && !done;
      b.setAttribute("aria-pressed", done ? "true" : "false");
      b.setAttribute("aria-label", `Day ${d}, ${fmt(Challenge.amountFor(d))}${done ? ", saved" : ""}`);
    });
    justDone = null;

    if (st.finished) {
      saveBtn.hidden = true;
      note.textContent = `Challenge done! You saved ${fmt(st.target)}.`;
    } else if (st.dayToday < 1) {
      saveBtn.hidden = true;
      note.textContent = `Starts ${fmtDate(start)}. Day 1 is FJ$1.`;
    } else if (st.next) {
      saveBtn.hidden = false;
      const catchUp = st.next !== st.dayToday;
      saveBtn.dataset.day = st.next;
      saveBtn.textContent = `${catchUp ? "Catch up" : "Save"} day ${st.next} · ${fmt(Challenge.amountFor(st.next))}`;
      note.textContent = st.missed.length > (catchUp ? 0 : 1)
        ? `${st.missed.length - (catchUp ? 0 : 1)} missed day${st.missed.length - (catchUp ? 0 : 1) === 1 ? "" : "s"} to catch up.`
        : st.dayToday <= st.days ? `Today is day ${st.dayToday}.` : "";
    } else {
      saveBtn.hidden = true;
      note.textContent = `Today's done. Tomorrow is day ${st.dayToday + 1} · ${fmt(Challenge.amountFor(st.dayToday + 1))}.`;
    }

    const endIso = (() => {
      const [y, m, d] = start.split("-").map(Number);
      const e = new Date(y, m - 1, d + st.days - 1);
      return `${e.getFullYear()}-${String(e.getMonth() + 1).padStart(2, "0")}-${String(e.getDate()).padStart(2, "0")}`;
    })();
    $("chDates").textContent = `${fmtDate(start)} to ${fmtDate(endIso)}`;
  }

  $("chBegin").addEventListener("click", () => {
    const start = startInput.value || todayStr();
    setStart(start);
    paint();
    Motion.toast("Challenge started. Day 1 is FJ$1!");
  });

  saveBtn.addEventListener("click", () => {
    const start = getStart();
    if (start && saveBtn.dataset.day) addDay(start, Number(saveBtn.dataset.day));
  });

  grid.addEventListener("click", (e) => {
    const b = e.target.closest(".ch-day");
    const start = getStart();
    if (!b || b.disabled || !start) return;
    const d = Number(b.dataset.day);
    if (b.classList.contains("is-done")) removeDay(start, d);
    else addDay(start, d);
  });

  $("chReset").addEventListener("click", () => {
    const start = getStart();
    if (!start) return;
    setStart(null);
    paint();
    // Savings already recorded stay in the Savings list.
    Motion.toast("Challenge reset. Your saved money stays in Savings.", {
      action: "Undo",
      onAction: () => { setStart(start); paint(); },
    });
  });

  // Redraw whenever the app redraws (adds, deletes, cloud sync all call render).
  const prevRender = window.render;
  window.render = function () { prevRender.apply(this, arguments); paint(); };
  paint();
})();
