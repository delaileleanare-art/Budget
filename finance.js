/* ──────────────────────────────────────────────
   Budget App – finance.js
   Pay and monthly-breakdown maths, kept in one place
   and done in exact cents with currency.js, so totals
   never drift (0.1 + 0.2 is 0.30, not 0.30000000000000004).

   Used by main.js (screen + PDF) and by tests/finance.test.js.
   ────────────────────────────────────────────── */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("currency.js"));
  else root.Finance = factory(root.currency);
})(typeof self !== "undefined" ? self : this, function (currencyLib) {
  /* currency.js does the cent-exact arithmetic. If the CDN copy failed to load,
     fall back to a minimal integer-cents version so the app still works. */
  const currency = currencyLib || function fallback(v) {
    const cents = typeof v === "object" && v && "intValue" in v ? v.intValue : Math.round((Number(v) || 0) * 100);
    const make = (c) => ({
      intValue: c,
      value: c / 100,
      add: (x) => make(c + fallback(x).intValue),
      subtract: (x) => make(c - fallback(x).intValue),
      multiply: (n) => make(Math.round(c * n)),
      divide: (n) => make(Math.round(c / n)),
    });
    return make(cents);
  };

  const FNPF_RATE = 0.08;           // employee share of FNPF, taken from gross pay
  const WEEKS_PER_YEAR = 52;
  const WAGE_CATEGORY = "Wages / Salary";
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  const C = (v) => currency(v || 0);

  /** Exact sum of a list of numbers or of objects' `amount`. Returns a plain number (FJ$). */
  function sum(list, pick = (x) => (typeof x === "number" ? x : x.amount)) {
    return list.reduce((s, x) => s.add(pick(x) || 0), C(0)).value;
  }

  /** Pay periods in an average month: weekly 52/12 ≈ 4.33, fortnightly 26/12 ≈ 2.17. */
  function periodsPerMonth(period) {
    return period === "fortnightly" ? WEEKS_PER_YEAR / 2 / 12 : WEEKS_PER_YEAR / 12;
  }

  /** Days worked per pay period (5-day week) unless the person sets their own. */
  function daysPerPeriod(period, days) {
    return days > 0 ? days : period === "fortnightly" ? 10 : 5;
  }

  /** Calendar days in a pay period. */
  function periodLength(period) {
    return period === "weekly" ? 7 : 14;
  }

  /**
   * Pay settings:
   *   mode "net":    { net }                    take-home pay per period, after FNPF
   *   mode "hourly": { rate, hours, days }       gross hourly rate, hours a day, days worked per period
   *   both:          { period: "fortnightly"|"weekly", payday: "YYYY-MM-DD" (any past payday) }
   * Older saves have rate/hours but no mode: they are hourly.
   */
  function payMode(s) {
    return s && (s.mode || (s.rate > 0 ? "hourly" : "net"));
  }
  function isPaySet(s) {
    if (!s) return false;
    return payMode(s) === "net" ? Number(s.net) > 0 : Number(s.rate) > 0 && periodHours(s) > 0;
  }

  /** Pay periods in a year: 26 fortnights or 52 weeks. */
  function periodsPerYear(period) {
    return period === "weekly" ? 52 : 26;
  }

  /**
   * Hours paid per pay period. Default 80 a fortnight (8 hrs × 10 days) or 40 a week.
   * Older saves stored hours a day (and days); those still work.
   */
  function periodHours(s) {
    const period = s.period || "fortnightly";
    if (Number(s.periodHours) > 0) return Number(s.periodHours);
    if (Number(s.hours) > 0) return Number(s.hours) * daysPerPeriod(period, Number(s.days));
    return period === "weekly" ? 40 : 80;
  }

  /** A per-period amount as a monthly amount: × 26 (or 52) for the year, ÷ 12. */
  function perMonthFromPeriod(amount, period) {
    return C(amount).multiply(periodsPerYear(period)).divide(12).value;
  }

  /** Expected pay for one pay period. */
  function payPeriod(s) {
    const period = s.period || "fortnightly";
    const days = daysPerPeriod(period, Number(s.days));
    if (payMode(s) === "net") {
      const net = C(s.net);
      const gross = net.divide(1 - FNPF_RATE);
      return { mode: "net", days, daily: gross.divide(days).value, gross: gross.value, fnpf: gross.subtract(net).value, net: net.value };
    }
    const hrs = periodHours(s);
    const gross = C(s.rate).multiply(hrs); // rate × hours in the period, rounded once
    const fnpf = gross.multiply(FNPF_RATE);
    const net = gross.subtract(fnpf);
    return { mode: "hourly", days, hours: hrs, daily: gross.divide(days).value, gross: gross.value, fnpf: fnpf.value, net: net.value };
  }

  /** One pay period scaled to a year (× 26 fortnights or × 52 weeks) and to a month (year ÷ 12). */
  function yearly(s) {
    const p = payPeriod(s);
    const n = periodsPerYear(s.period || "fortnightly");
    const y = { gross: C(p.gross).multiply(n).value, fnpf: C(p.fnpf).multiply(n).value, net: C(p.net).multiply(n).value };
    const m = { gross: C(y.gross).divide(12).value, fnpf: C(y.fnpf).divide(12).value, net: C(y.net).divide(12).value };
    return { periods: n, period: p, year: y, month: m };
  }

  // ── Dates (local calendar days; never via toISOString, which is UTC) ──
  const DAY = 86400000;
  const parseDay = (iso) => { const [y, m, d] = String(iso).split("-").map(Number); return new Date(y, m - 1, d); };
  const isoDay = (dt) => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
  const addDays = (dt, n) => new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + n);
  const dayDiff = (a, b) => Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / DAY);

  /**
   * The pay period `today` falls in, counted from a known payday.
   * Returns ISO dates for start, end (inclusive) and the next payday, plus days left including today.
   */
  function currentPeriod(s, today = new Date()) {
    const len = periodLength(s.period);
    const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const anchor = s.payday ? parseDay(s.payday) : t;
    const k = Math.floor(dayDiff(anchor, t) / len);
    const start = addDays(anchor, k * len);
    const end = addDays(start, len - 1);
    return { start: isoDay(start), end: isoDay(end), next: isoDay(addDays(start, len)), length: len, daysLeft: dayDiff(t, end) + 1 };
  }

  /** Paydays that land in a calendar month (2 or 3 for fortnightly). Without a payday date, the average. */
  function paydaysInMonth(s, year, month) {
    if (!s.payday) return periodsPerMonth(s.period);
    const len = periodLength(s.period);
    const first = new Date(year, month, 1);
    const anchor = parseDay(s.payday);
    let k = Math.ceil(dayDiff(anchor, first) / len);
    let n = 0;
    for (let d = addDays(anchor, k * len); d.getMonth() === month && d.getFullYear() === year; d = addDays(d, len)) n++;
    return n;
  }

  /** Gross and FNPF that go with a take-home (net) amount. */
  function grossFromNet(net) {
    const gross = C(net).divide(1 - FNPF_RATE);
    return { gross: gross.value, fnpf: gross.subtract(net).value };
  }

  /**
   * Compare the net pay actually received for a period with what the calculator expects.
   * Hours are worked out from gross pay (net ÷ 0.92), since the hourly rate is a gross rate.
   */
  function hoursCheck({ rate, hours, period }, actualNet) {
    const expected = payPeriod({ rate, hours, period });
    const expectedHours = periodHours(arguments[0]);
    const actualGross = grossFromNet(actualNet).gross;
    const actualHours = rate > 0 ? actualGross / rate : 0;
    return {
      diff: C(actualNet).subtract(expected.net).value,
      expectedHours: Math.round(expectedHours * 10) / 10,
      actualHours: Math.round(actualHours * 10) / 10,
      hoursDiff: Math.round((actualHours - expectedHours) * 10) / 10,
    };
  }

  /** Whole-number percentage of `part` in `whole` (one decimal under 10%), or null when whole is 0. */
  function pct(part, whole) {
    if (!(whole > 0)) return null;
    const p = (part / whole) * 100;
    return Math.abs(p) < 10 ? Math.round(p * 10) / 10 : Math.round(p);
  }

  /**
   * Family profile → household facts.
   * family: {
   *   status: "single"|"married", partnerWorking, partnerPay (net per period), partnerPeriod,
   *   partnerPct (% of your income set aside for your partner),
   *   kids: [{ name, pct }]  (one entry per child, % of your income set aside for them)
   * }
   */
  function household(family = {}) {
    const married = family.status === "married";
    const partnerWorking = married && !!family.partnerWorking;
    const partnerPay = partnerWorking ? Math.max(0, Number(family.partnerPay) || 0) : 0;
    const partnerMonthly = perMonthFromPeriod(partnerPay, family.partnerPeriod || "fortnightly");
    const kids = Array.isArray(family.kids) ? family.kids : [];
    const children = kids.length;
    const adults = married ? 2 : 1;
    const clampPct = (v) => Math.min(100, Math.max(0, Number(v) || 0));
    const shares = [];
    if (married && clampPct(family.partnerPct) > 0) shares.push({ id: "partner", who: "Partner", pct: clampPct(family.partnerPct) });
    kids.forEach((k, i) => {
      if (clampPct(k.pct) > 0) shares.push({ id: k.id || `child-${i + 1}`, who: (k.name || "").trim() || `Child ${i + 1}`, pct: clampPct(k.pct) });
    });
    const sharePct = shares.reduce((t, x) => t + x.pct, 0);
    return { married, partnerWorking, partnerMonthly, children, adults, people: adults + children, shares, sharePct };
  }

  /**
   * Money set aside for family members: each person's % of `base` (your own income).
   * If the %s add up to more than 100, they are scaled down to fit.
   */
  function familyAllocations(home, base) {
    const scale = home.sharePct > 100 ? 100 / home.sharePct : 1;
    const list = home.shares.map((x) => ({ id: x.id, who: x.who, pct: x.pct, amount: C(base).multiply((x.pct * scale) / 100).value }));
    return { list, total: sum(list) };
  }

  /** Split an amount evenly between people, exact to the cent. */
  function perPerson(amount, people) {
    return people > 0 ? C(amount).divide(people).value : amount;
  }

  /**
   * Everything for the current pay period, step by step:
   *   pay (wages recorded this period, else expected take-home)
   * + other income recorded this period + partner's pay for the period
   * − spent this period − set aside for family − saved this period
   * = left to spend, and left per day for the days remaining.
   */
  function periodSummary({ settings, family = {}, incomeEntries = [], expenses = [], savings = [], today = new Date() }) {
    const p = currentPeriod(settings, today);
    const inP = (e) => e.date >= p.start && e.date <= p.end;
    const expected = payPeriod(settings);
    const inc = incomeEntries.filter(inP);
    const recordedWages = sum(inc.filter((e) => e.category === WAGE_CATEGORY));
    const otherIncome = sum(inc.filter((e) => e.category !== WAGE_CATEGORY));
    const pay = recordedWages > 0 ? recordedWages : expected.net;
    const payFrom = recordedWages > 0 ? "recorded" : "expected";

    const home = household(family);
    // Partner's pay converted to this person's pay period (weekly ↔ fortnightly).
    const partnerPay = home.partnerWorking
      ? C(Math.max(0, Number(family.partnerPay) || 0)).multiply(p.length / periodLength(family.partnerPeriod || "fortnightly")).value
      : 0;
    const base = C(pay).add(otherIncome).value;
    const alloc = familyAllocations(home, base);
    const totalIn = C(base).add(partnerPay).value;
    const spent = sum(expenses.filter(inP));
    const saved = sum(savings.filter(inP));
    const left = C(totalIn).subtract(spent).subtract(alloc.total).subtract(saved).value;
    const perDay = p.daysLeft > 0 ? C(left).divide(p.daysLeft).value : left;

    const steps = [
      { key: "pay", label: payFrom === "recorded" ? "Pay received" : "Take-home pay", amount: pay },
      ...(otherIncome ? [{ key: "other", label: "Other income", amount: otherIncome }] : []),
      ...(partnerPay ? [{ key: "partner", label: "Partner's pay", amount: partnerPay }] : []),
      { key: "spent", label: "Spent", amount: -spent },
      ...alloc.list.map((a) => ({ key: "family", label: `For ${a.who} (${a.pct}%)`, amount: -a.amount })),
      { key: "saved", label: "Saved", amount: -saved },
    ];
    return {
      period: p, expected, payFrom, pay, otherIncome, partnerPay, totalIn, spent, saved,
      setAside: alloc.total, allocations: alloc.list, left, perDay,
      perPerson: perPerson(left, home.people), household: home, steps,
      spentPct: pct(spent, totalIn), leftPct: pct(left, totalIn), savedPct: pct(saved, totalIn), asidePct: pct(alloc.total, totalIn),
    };
  }

  const monthKey = (y, m) => `${y}-${String(m + 1).padStart(2, "0")}`;

  /**
   * Month-by-month money in and out for the next 12 months, starting this month.
   *
   * Money in for a month:
   *   - wages recorded under Income ("Wages / Salary") if there are any that month;
   *   - otherwise the net pay typed for that month in the table, × 26 ÷ 12;
   *   - otherwise your pay per fortnight × 26 fortnights ÷ 12 months (estimate).
   *   Other income recorded that month (remittances, business…) is added on top,
   *   and so is a working partner's pay from the Family profile.
   * Set aside: each family member's % of your own income (net pay + other income).
   * Left over = total in − spent − set aside.
   * Money out: expenses recorded that month. Future months with nothing recorded use the
   *   average of earlier months (or this month, if there are no earlier months yet).
   */
  function monthlyBreakdown({ settings, family = {}, incomeEntries = [], expenses = [], actualPayMap = {}, today = new Date() }) {
    const home = household(family);
    const year = today.getFullYear();
    const curMonth = today.getMonth();
    const curKey = monthKey(year, curMonth);
    const yr = yearly(settings);
    const cents = (v) => Math.round(v * 100);
    const share = (total, i) => (Math.round((cents(total) * (i + 1)) / 12) - Math.round((cents(total) * i) / 12)) / 100;

    const byMonth = (list) => {
      const map = {};
      list.forEach((e) => { const k = (e.date || "").slice(0, 7); (map[k] = map[k] || []).push(e); });
      return map;
    };
    const expByMonth = byMonth(expenses);
    const incByMonth = byMonth(incomeEntries);
    const catList = [...new Set(expenses.map((e) => e.category))].sort();

    const catTotals = (list) => {
      const out = {};
      catList.forEach((c) => (out[c] = sum(list.filter((e) => e.category === c))));
      return out;
    };

    // Basis for estimating months with no expenses yet.
    const pastKeys = Object.keys(expByMonth).filter((k) => k < curKey);
    const basisKeys = pastKeys.length ? pastKeys : (expByMonth[curKey] ? [curKey] : []);
    const avgCats = {};
    catList.forEach((c) => {
      const total = sum(basisKeys.map((k) => sum(expByMonth[k].filter((e) => e.category === c))));
      avgCats[c] = basisKeys.length ? C(total).divide(basisKeys.length).value : 0;
    });
    const avgTotal = sum(catList.map((c) => avgCats[c]));

    const rows = [];
    let cumulative = C(0);
    for (let i = 0; i < 12; i++) {
      const dt = new Date(year, curMonth + i, 1);
      const m = dt.getMonth();
      const key = monthKey(dt.getFullYear(), m);
      const inc = incByMonth[key] || [];
      const recordedWages = sum(inc.filter((e) => e.category === WAGE_CATEGORY));
      const otherIncome = sum(inc.filter((e) => e.category !== WAGE_CATEGORY));
      const override = Number(actualPayMap[key]) > 0 ? Number(actualPayMap[key]) : null;

      let netPay, payFrom, gross, fnpf;
      if (recordedWages > 0) {
        netPay = recordedWages; payFrom = "recorded"; ({ gross, fnpf } = grossFromNet(netPay));
      } else if (override != null) {
        netPay = perMonthFromPeriod(override, settings.period); payFrom = "typed"; ({ gross, fnpf } = grossFromNet(netPay));
      } else {
        // pay per fortnight × 26 fortnights ÷ 12 months
        // Split the year so 12 months add back to exactly 26 fortnights (no lost cents).
        netPay = share(yr.year.net, i); gross = share(yr.year.gross, i); fnpf = share(yr.year.fnpf, i); payFrom = "estimate";
      }

      const hasExpenses = !!expByMonth[key];
      const expEstimated = !hasExpenses && key !== curKey;
      const cats = expEstimated ? { ...avgCats } : catTotals(expByMonth[key] || []);
      const totalExp = expEstimated ? avgTotal : sum(expByMonth[key] || []);

      const partnerPay = home.partnerMonthly;
      const totalIncome = C(netPay).add(otherIncome).add(partnerPay).value;
      const alloc = familyAllocations(home, C(netPay).add(otherIncome).value);
      const leftOver = C(totalIncome).subtract(totalExp).subtract(alloc.total).value;
      cumulative = cumulative.add(leftOver);

      rows.push({
        key,
        label: `${MONTHS[m]} ${dt.getFullYear()}`,
        month: MONTHS[m],
        isCurrent: key === curKey,
        estimated: payFrom === "estimate" || expEstimated,
        payOverride: override,
        payFrom,
        gross, fnpf, netPay, otherIncome, partnerPay, totalIncome,
        cats, totalExp, leftOver,
        setAside: alloc.total,
        allocations: alloc.list,
        spentPct: pct(totalExp, totalIncome),
        leftPct: pct(leftOver, totalIncome),
        cumulative: cumulative.value,
      });
    }
    const tot = (k) => sum(rows.map((r) => r[k]));
    const totals = {};
    ["gross", "fnpf", "netPay", "otherIncome", "partnerPay", "totalIncome", "totalExp", "setAside", "leftOver"].forEach((k) => (totals[k] = tot(k)));
    totals.cats = {};
    catList.forEach((c) => (totals.cats[c] = sum(rows.map((r) => r.cats[c] || 0))));
    totals.spentPct = pct(totals.totalExp, totals.totalIncome);
    totals.leftPct = pct(totals.leftOver, totals.totalIncome);
    return { catList, rows, totals, yearly: yr, household: home };
  }

  return { FNPF_RATE, MONTHS, sum, pct, periodsPerMonth, periodLength, payMode, isPaySet, currentPeriod, paydaysInMonth, periodsPerYear, periodHours, perMonthFromPeriod, yearly, periodSummary, isoDay, parseDay, addDays, payPeriod, grossFromNet, hoursCheck, household, familyAllocations, perPerson, monthlyBreakdown, currency };
});
