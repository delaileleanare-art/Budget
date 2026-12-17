// Run with: npm install && npm test
const test = require("node:test");
const assert = require("node:assert/strict");
const F = require("../finance.js");

test("sums are exact to the cent", () => {
  assert.equal(F.sum([0.1, 0.2]), 0.3);
  assert.equal(F.sum([{ amount: 19.99 }, { amount: 0.01 }, { amount: 45.5 }]), 65.5);
});

test("pay period: gross, FNPF 8% and net", () => {
  const p = F.payPeriod({ rate: 6.5, hours: 8, period: "fortnightly" });
  assert.equal(p.daily, 52);
  assert.equal(p.gross, 520);
  assert.equal(p.fnpf, 41.6);
  assert.equal(p.net, 478.4);
  // rate × total hours, rounded once (not daily rounded then × days)
  assert.equal(F.payPeriod({ rate: 6.33, hours: 7.5, period: "fortnightly" }).gross, 474.75);
});

test("hours check uses gross pay, so a full period is on target", () => {
  const s = { rate: 6.5, hours: 8, period: "fortnightly" };
  const ok = F.hoursCheck(s, 478.4);
  assert.equal(ok.expectedHours, 80);
  assert.equal(ok.actualHours, 80);
  assert.equal(ok.hoursDiff, 0);
  const short = F.hoursCheck(s, 478.4 - 6.5 * 0.92 * 4); // 4 hours missing
  assert.equal(short.hoursDiff, -4);
});

test("monthly breakdown uses recorded wages, partner pay and this month's spending only", () => {
  const today = new Date(2026, 10, 20); // 20 Nov 2026
  const { rows, household } = F.monthlyBreakdown({
    today,
    settings: { rate: 6.5, hours: 8, period: "fortnightly" },
    family: { status: "married", partnerWorking: true, partnerPay: 300, partnerPeriod: "fortnightly",
      partnerPct: 5, kids: [{ name: "Ana", pct: 10 }, { name: "", pct: 0 }] },
    incomeEntries: [
      { amount: 478.4, date: "2026-11-06", category: "Wages / Salary" },
      { amount: 478.4, date: "2026-11-20", category: "Wages / Salary" },
      { amount: 100, date: "2026-11-10", category: "Remittance" },
    ],
    expenses: [
      { amount: 200, date: "2026-10-03", category: "Food" },   // last month: basis for estimates
      { amount: 150.25, date: "2026-11-02", category: "Food" },
      { amount: 400, date: "2026-11-01", category: "Rent" },
    ],
  });
  assert.equal(household.people, 4);
  assert.equal(rows.length, 12); // Nov 2026 → Oct 2027
  const nov = rows[0];
  assert.equal(nov.payFrom, "recorded");
  assert.equal(nov.netPay, 956.8);
  assert.equal(nov.otherIncome, 100);
  assert.equal(nov.partnerPay, 650); // 300 × 26/12
  assert.equal(nov.totalIncome, 1706.8);
  assert.equal(nov.totalExp, 550.25);
  // set aside from your own income (956.80 + 100): Partner 5% = 52.84, Ana 10% = 105.68
  assert.deepEqual(nov.allocations, [{ id: "partner", who: "Partner", pct: 5, amount: 52.84 }, { id: "child-1", who: "Ana", pct: 10, amount: 105.68 }]);
  assert.equal(nov.setAside, 158.52);
  assert.equal(nov.leftOver, 998.03);
  const dec = rows[1];
  assert.equal(dec.payFrom, "estimate");
  assert.ok(Math.abs(dec.netPay - 1036.53) <= 0.01); // 478.40 × 26 ÷ 12, cents spread over the year
  assert.equal(dec.totalExp, 200);   // average of earlier months
  assert.equal(dec.cumulative, F.sum([nov.leftOver, dec.leftOver]));
});

test("family shares over 100% are scaled to fit", () => {
  const home = F.household({ status: "married", partnerPct: 80, kids: [{ pct: 40 }] });
  const a = F.familyAllocations(home, 1000);
  assert.equal(a.total, 1000);
  assert.equal(a.list[1].who, "Child 1");
});

test("percentages", () => {
  assert.equal(F.pct(25, 100), 25);
  assert.equal(F.pct(1, 30), 3.3);
  assert.equal(F.pct(5, 0), null);
});

test("take-home (net) mode works backwards to gross and FNPF", () => {
  const p = F.payPeriod({ mode: "net", net: 460, period: "fortnightly" });
  assert.equal(p.net, 460);
  assert.equal(p.gross, 500);
  assert.equal(p.fnpf, 40);
  assert.equal(F.isPaySet({ mode: "net", net: 0 }), false);
  assert.equal(F.isPaySet({ rate: 6.5, hours: 8 }), true); // older saves without mode
});

test("current fortnight is counted from the last payday", () => {
  const s = { period: "fortnightly", payday: "2026-12-04" };
  const p = F.currentPeriod(s, new Date(2026, 11, 17)); // 17 Dec
  assert.equal(p.start, "2026-12-04");
  assert.equal(p.end, "2026-12-17");
  assert.equal(p.next, "2026-12-18");
  assert.equal(p.daysLeft, 1);
  const q = F.currentPeriod(s, new Date(2026, 11, 18));
  assert.equal(q.start, "2026-12-18");
  assert.equal(q.daysLeft, 14);
  // a payday entered in the future still lines up
  assert.equal(F.currentPeriod({ period: "fortnightly", payday: "2027-01-01" }, new Date(2026, 11, 17)).start, "2026-12-04");
});

test("paydays in a month are counted, not averaged", () => {
  const s = { period: "fortnightly", payday: "2026-01-02" };
  assert.equal(F.paydaysInMonth(s, 2026, 0), 3);  // 2, 16, 30 Jan
  assert.equal(F.paydaysInMonth(s, 2026, 1), 2);  // 13, 27 Feb
  assert.equal(F.paydaysInMonth({ period: "fortnightly" }, 2026, 1), 26 / 12);
});

test("fortnight summary: step by step to left per day", () => {
  const r = F.periodSummary({
    today: new Date(2026, 11, 10),
    settings: { mode: "net", net: 500, period: "fortnightly", payday: "2026-12-04" },
    family: { status: "married", partnerWorking: true, partnerPay: 200, partnerPeriod: "weekly", partnerPct: 0, kids: [{ id: "k1", name: "Ana", pct: 10 }] },
    incomeEntries: [{ amount: 50, date: "2026-12-06", category: "Remittance" }, { amount: 999, date: "2026-11-20", category: "Wages / Salary" }],
    expenses: [{ amount: 120.5, date: "2026-12-05" }, { amount: 80, date: "2026-12-03" }],
    savings: [{ amount: 30, date: "2026-12-08" }],
  });
  assert.equal(r.period.start, "2026-12-04");
  assert.equal(r.period.daysLeft, 8);       // 10th to 17th
  assert.equal(r.payFrom, "expected");
  assert.equal(r.pay, 500);
  assert.equal(r.otherIncome, 50);
  assert.equal(r.partnerPay, 400);          // weekly 200 → fortnight 400
  assert.equal(r.totalIn, 950);
  assert.equal(r.spent, 120.5);             // 3 Dec is last fortnight
  assert.equal(r.setAside, 55);             // 10% of (500 + 50)
  assert.equal(r.saved, 30);
  assert.equal(r.left, 744.5);
  assert.equal(r.perDay, 93.06);
  assert.equal(F.sum(r.steps.map((s) => s.amount)), r.left);
});

test("hourly: rate × 80 hours a fortnight, × 26 for the year, ÷ 12 a month", () => {
  const s = { mode: "hourly", rate: 7.5, period: "fortnightly" };
  const p = F.payPeriod(s);
  assert.equal(p.hours, 80);
  assert.equal(p.gross, 600);
  const y = F.yearly(s);
  assert.equal(y.year.gross, 15600);
  assert.equal(y.year.fnpf, 1248);
  assert.equal(y.year.net, 14352);
  assert.equal(y.month.gross, 1300);
  assert.equal(y.month.net, 1196);
  const { rows, totals } = F.monthlyBreakdown({ settings: s, today: new Date(2026, 11, 17) });
  assert.equal(rows[0].label, "Dec 2026");
  assert.equal(rows[0].gross, 1300);
  assert.equal(rows[0].netPay, 1196);
  assert.equal(rows[11].label, "Nov 2027");
  assert.equal(totals.gross, 15600);
  assert.equal(totals.netPay, 14352);
  // 12 months add back to the exact year, even when a month isn't a round number
  const t2 = F.monthlyBreakdown({ settings: { mode: "net", net: 478.4, period: "fortnightly" }, today: new Date(2026, 11, 17) }).totals;
  assert.equal(t2.netPay, 12438.4);
  // older saves with hours/day still work
  assert.equal(F.payPeriod({ rate: 7.5, hours: 8, period: "fortnightly" }).gross, 600);
  assert.equal(F.payPeriod({ mode: "hourly", rate: 7.5, periodHours: 76, period: "fortnightly" }).gross, 570);
});
