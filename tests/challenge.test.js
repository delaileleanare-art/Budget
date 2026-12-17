const test = require("node:test");
const assert = require("node:assert");
const C = require("../challenge.js");

const s = (start, days) => days.map((d) => ({ id: C.entryId(start, d), amount: d }));

test("target is 1 + 2 + … + 100 = 5050", () => {
  assert.strictEqual(C.TARGET, 5050);
  assert.strictEqual(C.amountFor(37), 37);
});

test("day 1 on the start date, nothing saved yet", () => {
  const st = C.status("2026-12-17", [], "2026-12-17");
  assert.strictEqual(st.dayToday, 1);
  assert.strictEqual(st.next, 1);
  assert.strictEqual(st.saved, 0);
  assert.strictEqual(st.left, 5050);
});

test("saved days add up, missed days are offered after today's", () => {
  const st = C.status("2026-12-17", s("2026-12-17", [1, 2, 4]), "2026-12-21");
  assert.strictEqual(st.dayToday, 5);
  assert.strictEqual(st.saved, 7);
  assert.deepStrictEqual(st.missed, [3, 5]);
  assert.strictEqual(st.next, 5);
  const after = C.status("2026-12-17", s("2026-12-17", [1, 2, 4, 5]), "2026-12-21");
  assert.strictEqual(after.next, 3);
  assert.strictEqual(after.streak, 2);
});

test("entries from another challenge or other savings are ignored", () => {
  const savings = [...s("2026-01-01", [1, 2]), { id: "x1", amount: 50 }, ...s("2026-12-17", [1])];
  assert.strictEqual(C.status("2026-12-17", savings, "2026-12-17").saved, 1);
});

test("all 100 days saved = FJ$5,050 and finished", () => {
  const all = Array.from({ length: 100 }, (_, i) => i + 1);
  const st = C.status("2026-12-17", s("2026-12-17", all), "2027-04-01");
  assert.strictEqual(st.saved, 5050);
  assert.strictEqual(st.finished, true);
  assert.strictEqual(st.next, null);
  assert.strictEqual(st.pct, 100);
});
