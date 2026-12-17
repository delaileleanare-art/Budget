/* ──────────────────────────────────────────────
   Budget App – challenge.js
   100-day saving challenge: day 1 save FJ$1, day 2 FJ$2 … day 100 FJ$100
   (FJ$5,050 in all). Each day saved is a normal Savings entry with the id
   "chal-<start>-<day>", so it syncs and shows in the Savings list. The only
   setting kept is the start date, in incomeSettings.challenge.
   ────────────────────────────────────────────── */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Challenge = factory();
})(typeof self !== "undefined" ? self : this, function () {
  const DAYS = 100;
  const amountFor = (day) => day; // FJ$ for that day
  const TARGET = (DAYS * (DAYS + 1)) / 2; // 5050

  function dayDiff(a, b) {
    const p = (s) => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d); };
    return Math.round((p(b) - p(a)) / 86400000);
  }

  const entryId = (start, day) => `chal-${start}-${day}`;

  /** Day numbers already saved for this challenge, read from savings entries. */
  function doneDays(start, savings) {
    const prefix = `chal-${start}-`;
    const set = new Set();
    (savings || []).forEach((e) => {
      if (e && typeof e.id === "string" && e.id.startsWith(prefix)) {
        const n = Number(e.id.slice(prefix.length));
        if (n >= 1 && n <= DAYS) set.add(n);
      }
    });
    return set;
  }

  /**
   * Where the challenge stands on `today` (YYYY-MM-DD).
   * today: day number today (1…100, or >100 once the 100 days have passed).
   * next: the day to save now (today's if not saved, else the earliest missed), or null.
   */
  function status(start, savings, today) {
    const done = doneDays(start, savings);
    const dayToday = dayDiff(start, today) + 1;
    const open = Math.min(Math.max(dayToday, 0), DAYS); // days that can be saved so far
    let saved = 0;
    done.forEach((d) => { saved += amountFor(d); });
    const missed = [];
    for (let d = 1; d <= open; d++) if (!done.has(d)) missed.push(d);
    let next = null;
    if (dayToday >= 1 && dayToday <= DAYS && !done.has(dayToday)) next = dayToday;
    else if (missed.length) next = missed[0];
    let streak = 0; // days in a row saved, ending today (or yesterday if today isn't saved yet)
    for (let d = done.has(Math.min(dayToday, DAYS)) ? Math.min(dayToday, DAYS) : Math.min(dayToday, DAYS) - 1; d >= 1 && done.has(d); d--) streak++;
    return {
      days: DAYS, target: TARGET, dayToday, open, done, saved,
      left: TARGET - saved, count: done.size, missed, next, streak,
      pct: Math.round((saved / TARGET) * 1000) / 10,
      finished: done.size === DAYS,
    };
  }

  return { DAYS, TARGET, amountFor, entryId, doneDays, status, dayDiff };
});
