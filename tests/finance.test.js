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
  assert.equal(rows.length, 2); // Nov, Dec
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
  assert.equal(dec.netPay, 1036.53); // 478.40 × 26/12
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
