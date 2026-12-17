/* ──────────────────────────────────────────────
   Expense Tracker – main.js
   localStorage-backed CRUD, filtering, totals,
   CSV export, and Chart.js visualisations.
   ────────────────────────────────────────────── */

// ── Done / Reset button ──────────────────────
document.getElementById("doneResetBtn").addEventListener("click", async () => {
  const cloud = window.BudgetCloud;
  const signedIn = cloud && cloud.user;
  const msg = signedIn
    ? "This will erase ALL your budget data on this device AND in your online backup. This cannot be undone. Continue?"
    : "This will erase ALL expenses, income, savings, account entries, categories, and income settings. Continue?";
  if (!confirm(msg)) return;
  try {
    if (cloud) await cloud.resetAll();
    else localStorage.clear();
  } catch (err) {
    return alert("Could not erase your online data: " + err.message);
  }
  location.reload();
});

// ── DOM refs ──────────────────────────────────
const addForm       = document.getElementById("addForm");
const addDesc       = document.getElementById("addDesc");
const addAmount     = document.getElementById("addAmount");
const addDate       = document.getElementById("addDate");
const addCategory   = document.getElementById("addCategory");

const filterForm    = document.getElementById("filterForm");
const filterStart   = document.getElementById("filterStart");
const filterEnd     = document.getElementById("filterEnd");
const filterCat     = document.getElementById("filterCategory");
const filterReset   = document.getElementById("filterReset");

const filterTotal   = document.getElementById("filterTotal");
const globalTotal   = document.getElementById("globalTotal");
const expenseBody   = document.getElementById("expenseBody");
const exportCSV     = document.getElementById("exportCSV");

// Income calculator refs
const incomeForm     = document.getElementById("incomeForm");
const hourlyRate     = document.getElementById("hourlyRate");
const hoursPerDay    = document.getElementById("periodHours"); // hours each pay period
const payPeriod      = document.getElementById("payPeriod");
const actualPayInput = document.getElementById("actualPay");
const paySummary     = document.getElementById("paySummarySection");
const payDaily       = document.getElementById("payDaily");
const payPeriodLbl   = document.getElementById("payPeriodLabel");
const payTotalEl     = document.getElementById("payTotal");
const payDeduction   = document.getElementById("payDeduction");
const payTakeHome    = document.getElementById("payTakeHome");
const actualPaySec   = document.getElementById("actualPaySection");
const payActualEl    = document.getElementById("payActual");
const payDiffEl      = document.getElementById("payDiff");
const expectedHrsEl  = document.getElementById("expectedHours");
const actualHrsEl    = document.getElementById("actualHours");
const hoursLabelEl   = document.getElementById("hoursLabel");
const hoursDiffEl    = document.getElementById("hoursDiff");
const payExpenses    = document.getElementById("payExpenses");
const payBalance     = document.getElementById("payBalance");
const savingsProj    = document.getElementById("savingsProjection");
const savingsBody    = document.getElementById("savingsBody");

// Category manager refs
const newCatInput   = document.getElementById("newCategoryInput");
const addCatBtn     = document.getElementById("addCategoryBtn");
const categoryList  = document.getElementById("categoryList");

// Savings refs
const addSavingsForm   = document.getElementById("addSavingsForm");
const savingsDescInput = document.getElementById("savingsDesc");
const savingsAmtInput  = document.getElementById("savingsAmount");
const savingsDateInput = document.getElementById("savingsDate");
const savingsTableBody = document.getElementById("savingsTableBody");
const savingsTotalEl   = document.getElementById("savingsTotal");

// Account refs (MyCash, M-PAiSA, Other Banks)
const addMycashForm     = document.getElementById("addMycashForm");
const mycashDescInput   = document.getElementById("mycashDesc");
const mycashAmtInput    = document.getElementById("mycashAmount");
const mycashDateInput   = document.getElementById("mycashDate");
const mycashBody        = document.getElementById("mycashBody");
const mycashTotalEl     = document.getElementById("mycashTotal");

const addMpaisaForm     = document.getElementById("addMpaisaForm");
const mpaisaDescInput   = document.getElementById("mpaisaDesc");
const mpaisaAmtInput    = document.getElementById("mpaisaAmount");
const mpaisaDateInput   = document.getElementById("mpaisaDate");
const mpaisaBody        = document.getElementById("mpaisaBody");
const mpaisaTotalEl     = document.getElementById("mpaisaTotal");

const addOtherBankForm  = document.getElementById("addOtherBankForm");
const otherBankDescInput= document.getElementById("otherBankDesc");
const otherBankAmtInput = document.getElementById("otherBankAmount");
const otherBankDateInput= document.getElementById("otherBankDate");
const otherBankBodyEl   = document.getElementById("otherBankBody");
const otherBankTotalEl  = document.getElementById("otherBankTotal");

// Income entries + monthly summary
const addIncomeForm  = document.getElementById("addIncomeForm");
const incomeDesc     = document.getElementById("incomeDesc");
const incomeAmount   = document.getElementById("incomeAmount");
const incomeDate     = document.getElementById("incomeDate");
const incomeSource   = document.getElementById("incomeSource");
const incomeBody     = document.getElementById("incomeBody");
const incomeTotalEl  = document.getElementById("incomeTotal");
const summaryMonth   = document.getElementById("summaryMonth");

// ── Data helpers ──────────────────────────────
const STORAGE_KEY = "expenses";

function load() {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
}

function save(expenses) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(expenses));
}

function genId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// ── Savings data helpers ──────────────────────
const SAVINGS_KEY = "savings";

function loadSavings() {
  return JSON.parse(localStorage.getItem(SAVINGS_KEY) || "[]");
}

function saveSavings(entries) {
  localStorage.setItem(SAVINGS_KEY, JSON.stringify(entries));
}

// ── Account data helpers (MyCash, M-PAiSA, Other Banks) ──
const MYCASH_KEY = "mycash";
const MPAISA_KEY = "mpaisa";
const OTHERBANK_KEY = "otherbank";

function loadAccount(key) {
  return JSON.parse(localStorage.getItem(key) || "[]");
}
function saveAccount(key, entries) {
  localStorage.setItem(key, JSON.stringify(entries));
}

// ── Categories ────────────────────────────────
const CAT_KEY = "categories";
const DEFAULT_CATS = ["Food", "Transport", "Rent", "Utilities", "Shopping", "Spending", "Soli"];

function loadCategories() {
  const stored = localStorage.getItem(CAT_KEY);
  return stored ? JSON.parse(stored) : DEFAULT_CATS;
}

function saveCategories(cats) {
  localStorage.setItem(CAT_KEY, JSON.stringify(cats));
}

// Income sources (kept separate from spending categories)
const INCOME_CAT_KEY = "incomeCategories";
const DEFAULT_INCOME_CATS = ["Wages / Salary", "Business", "Remittance", "Farming / Fishing", "Family support", "Other"];

function loadIncomeCategories() {
  const stored = localStorage.getItem(INCOME_CAT_KEY);
  return stored ? JSON.parse(stored) : DEFAULT_INCOME_CATS.slice();
}
function saveIncomeCategories(cats) {
  localStorage.setItem(INCOME_CAT_KEY, JSON.stringify(cats));
}

// Monthly budget per spending category: { "Food": 300, ... }
const BUDGETS_KEY = "categoryBudgets";
function loadBudgets() {
  return JSON.parse(localStorage.getItem(BUDGETS_KEY) || "{}");
}
function saveBudgets(map) {
  localStorage.setItem(BUDGETS_KEY, JSON.stringify(map));
}

// ── Income entries ────────────────────────────
const INCOME_ENTRIES_KEY = "income";
function loadIncomeEntries() {
  return JSON.parse(localStorage.getItem(INCOME_ENTRIES_KEY) || "[]");
}
function saveIncomeEntries(entries) {
  localStorage.setItem(INCOME_ENTRIES_KEY, JSON.stringify(entries));
}

/** Populate both <select> dropdowns and the category list UI */
function renderCategories() {
  const cats = loadCategories();

  // Populate filter dropdown (keep "All" first)
  const prevFilter = filterCat.value;
  filterCat.innerHTML = '<option value="">All</option>';
  cats.forEach((c) => {
    filterCat.insertAdjacentHTML("beforeend", `<option>${escHtml(c)}</option>`);
  });
  filterCat.value = prevFilter;

  // Populate add-expense dropdown
  const prevAdd = addCategory.value;
  addCategory.innerHTML = "";
  cats.forEach((c) => {
    addCategory.insertAdjacentHTML("beforeend", `<option>${escHtml(c)}</option>`);
  });
  if (cats.includes(prevAdd)) addCategory.value = prevAdd;

  // Populate income source dropdown
  const incomeCats = loadIncomeCategories();
  const prevSource = incomeSource.value;
  incomeSource.innerHTML = incomeCats.map((c) => `<option>${escHtml(c)}</option>`).join("");
  if (incomeCats.includes(prevSource)) incomeSource.value = prevSource;

  // Render editable list for the kind picked in the Manage Categories box
  const kindEl = document.getElementById("categoryKind");
  const showIncome = kindEl && kindEl.value === "income";
  const budgets = loadBudgets();
  categoryList.innerHTML = (showIncome ? incomeCats : cats)
    .map(
      (c) => `
    <li class="flex items-center justify-between gap-2 rounded-xl bg-slate-800 border border-slate-700 px-3 py-2">
      <span class="flex-1 truncate">${escHtml(c)}</span>
      ${showIncome ? "" : `
      <label class="flex items-center gap-1 text-xs text-slate-400">
        <span class="hidden sm:inline">Budget</span>
        <input type="number" min="0" step="1" inputmode="decimal" placeholder="—"
          data-cat="${escHtml(c)}" value="${budgets[c] ?? ""}"
          class="cat-budget field !w-24 !py-1 !px-2 text-right money" />
      </label>`}
      <button data-cat="${escHtml(c)}" aria-label="Remove ${escHtml(c)}"
        class="remove-cat iconbtn !w-8 !h-8 !bg-transparent !border-transparent hover:!bg-rose-500/10 text-slate-400 hover:text-rose-400">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>
      </button>
    </li>`
    )
    .join("");
}

// ── Formatting (Fijian dollars) ───────────────
const fmtNumber = new Intl.NumberFormat("en-FJ", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmt = (n) => {
  const v = Number(n) || 0;
  return (v < 0 ? "-" : "") + "FJ$" + fmtNumber.format(Math.abs(v));
};

// ── Filtering ─────────────────────────────────
function getFiltered() {
  const all   = load();
  const start = filterStart.value;
  const end   = filterEnd.value;
  const cat   = filterCat.value;

  return all.filter((e) => {
    if (start && e.date < start) return false;
    if (end   && e.date > end)   return false;
    if (cat   && e.category !== cat) return false;
    return true;
  });
}

// ── Render table ──────────────────────────────
function render() {
  const all      = load().filter((e) => e.category !== "Savings");
  const filtered = getFiltered().filter((e) => e.category !== "Savings");

  // Totals
  const gSum = all.reduce((s, e) => Finance.currency(s).add(e.amount).value, 0);
  const fSum = filtered.reduce((s, e) => Finance.currency(s).add(e.amount).value, 0);
  Motion.money(globalTotal, gSum, fmt);
  Motion.money(filterTotal, fSum, fmt);

  // Table rows
  if (filtered.length === 0) {
    expenseBody.innerHTML = emptyRow(5, all.length
      ? "No expenses match your current filter."
      : "No expenses yet. Add your first one above.");
  } else {
    expenseBody.innerHTML = filtered
      .sort((a, b) => (b.date > a.date ? 1 : -1))
      .map(
        (e) => `
      <tr class="border-t border-slate-800" data-row-id="${e.id}">
        <td class="px-4 py-2.5 whitespace-nowrap text-slate-400 hidden sm:table-cell">${fmtDate(e.date)}</td>
        <td class="px-4 py-2.5"><div class="rowmain">${catAvatar(e.category)}<div>${escHtml(e.description)}
          <span class="sm:hidden block text-xs text-slate-400">${escHtml(e.category)} · ${fmtDate(e.date)}</span></div></div></td>
        <td class="px-4 py-2.5 hidden sm:table-cell"><span class="chip">${escHtml(e.category)}</span></td>
        <td class="px-4 py-2.5 text-right money font-semibold whitespace-nowrap">${fmt(e.amount)}</td>
        <td class="px-2 py-2.5 text-right">${delBtn("del-btn", "data-id", e.id)}</td>
      </tr>`
      )
      .join("");
    Motion.revealNew(expenseBody);
  }

  renderCharts(filtered);
  renderPeriod();
  renderIncome();
  renderMonthSummary();
  renderSavings();
  renderAllAccounts();
  refreshPaySummary();
}

/** Short local date, e.g. "Tue 17 Dec". */
function fmtDate(iso) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString("en-FJ", { weekday: "short", day: "numeric", month: "short" });
}

/** Empty-state table row. */
function emptyRow(cols, text) {
  return `<tr><td colspan="${cols}" class="px-4 py-8 text-center text-sm text-slate-400">${escHtml(text)}</td></tr>`;
}

/** Round icon delete button for list rows. */
function delBtn(cls, attr, id) {
  return `<button ${attr}="${id}" aria-label="Delete"
    class="${cls} iconbtn !w-8 !h-8 !bg-transparent !border-transparent hover:!bg-rose-500/10 text-slate-400 hover:text-rose-400">
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>
  </button>`;
}

/**
 * Delete an entry with a slide-out, then offer Undo.
 * loadFn/saveFn read and write the list the entry lives in.
 */
function deleteWithUndo(btn, id, loadFn, saveFn, label) {
  const row = btn.closest("tr");
  Motion.leave(row, () => {
    const list = loadFn();
    const idx = list.findIndex((x) => x.id === id);
    if (idx < 0) return render();
    const [removed] = list.splice(idx, 1);
    saveFn(list);
    render();
    Motion.toast(`${label} deleted`, {
      action: "Undo",
      onAction: () => {
        const again = loadFn();
        again.push(removed);
        saveFn(again);
        Motion.markNew(removed.id);
        render();
      },
    });
  });
}

/** After a successful add: highlight the new row, tick the button, show a toast. */
function afterAdd(form, entry, label, loadFn, saveFn) {
  Motion.markNew(entry.id);
  Motion.success(form);
  Motion.toast(`${label} added · ${fmt(entry.amount)}`, {
    action: "Undo",
    onAction: () => {
      saveFn(loadFn().filter((x) => x.id !== entry.id));
      render();
    },
  });
}

function escHtml(s) {
  const d = document.createElement("div");
  d.textContent = s;
  return d.innerHTML;
}

// ── Add expense ───────────────────────────────
addForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const desc   = addDesc.value.trim();
  const amount = parseFloat(addAmount.value);
  const date   = addDate.value;
  const cat    = addCategory.value;

  if (!desc || !(amount > 0) || !date)
    return Motion.invalid(addForm, [!(amount > 0) && addAmount, !desc && addDesc, !date && addDate]);

  const entry = { id: genId(), description: desc, amount, date, category: cat };
  const expenses = load();
  expenses.push(entry);
  save(expenses);

  addForm.reset();
  addCategory.value = cat; // keep the category picked, people often add several in a row
  // Default date to today after reset
  addDate.value = todayStr();
  afterAdd(addForm, entry, "Expense", load, save);
  render();
});

// ── Delete expense (delegated) ────────────────
expenseBody.addEventListener("click", (e) => {
  const btn = e.target.closest(".del-btn");
  if (!btn) return;
  deleteWithUndo(btn, btn.dataset.id, load, save, "Expense");
});

// ── Income CRUD ───────────────────────────────
function renderIncome() {
  const all = loadIncomeEntries();
  Motion.money(incomeTotalEl, all.reduce((s, e) => Finance.currency(s).add(e.amount).value, 0), fmt);
  if (all.length === 0) {
    incomeBody.innerHTML = emptyRow(5, "No income yet. Add your pay, business takings or remittances.");
    return;
  }
  incomeBody.innerHTML = all
    .slice()
    .sort((a, b) => (b.date > a.date ? 1 : -1))
    .map(
      (e) => `
    <tr class="border-t border-slate-800" data-row-id="${e.id}">
      <td class="px-4 py-2.5 whitespace-nowrap text-slate-400 hidden sm:table-cell">${fmtDate(e.date)}</td>
      <td class="px-4 py-2.5"><div class="rowmain">${catAvatar(e.category)}<div>${escHtml(e.description)}
        <span class="sm:hidden block text-xs text-slate-400">${escHtml(e.category || "")} · ${fmtDate(e.date)}</span></div></div></td>
      <td class="px-4 py-2.5 hidden sm:table-cell"><span class="chip">${escHtml(e.category || "")}</span></td>
      <td class="px-4 py-2.5 text-right money font-semibold text-emerald-400 whitespace-nowrap">+${fmt(e.amount)}</td>
      <td class="px-2 py-2.5 text-right">${delBtn("del-income-btn", "data-iid", e.id)}</td>
    </tr>`
    )
    .join("");
  Motion.revealNew(incomeBody);
}

addIncomeForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const desc   = incomeDesc.value.trim() || incomeSource.value;
  const amount = parseFloat(incomeAmount.value);
  const date   = incomeDate.value;
  if (!(amount > 0) || !date)
    return Motion.invalid(addIncomeForm, [!(amount > 0) && incomeAmount, !date && incomeDate]);
  const entry = { id: genId(), description: desc, amount: Math.round(amount * 100) / 100, date, category: incomeSource.value };
  const entries = loadIncomeEntries();
  entries.push(entry);
  saveIncomeEntries(entries);
  afterAdd(addIncomeForm, entry, "Income", loadIncomeEntries, saveIncomeEntries);
  const keepSource = incomeSource.value;
  addIncomeForm.reset();
  incomeSource.value = keepSource;
  incomeDate.value = todayStr();
  render();
});

incomeBody.addEventListener("click", (e) => {
  const btn = e.target.closest(".del-income-btn");
  if (!btn) return;
  deleteWithUndo(btn, btn.dataset.iid, loadIncomeEntries, saveIncomeEntries, "Income");
});

// ── This pay period (Home hero + step-by-step working) ──
/** Whole days from one YYYY-MM-DD to another. */
function isoDayDiff(a, b) {
  const t = (s) => { const [y, m, d] = s.split("-").map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((t(b) - t(a)) / 86400000);
}

function shortDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-FJ", { day: "numeric", month: "short" });
}

function renderPeriod() {
  const settings = loadIncome();
  const fnLeft = document.getElementById("fnLeft");
  const steps = document.getElementById("fnSteps");
  const prompt = document.getElementById("paydayPrompt");
  if (!settings) {
    document.getElementById("fnTitle").textContent = "Set up your pay to start";
    fnLeft.textContent = "FJ$—";
    document.getElementById("fnPerDay").textContent = "Tap Edit pay and enter your fortnightly pay.";
    document.getElementById("fnDates").textContent = "";
    document.getElementById("fnMeter").style.width = "0%";
    setRing(0);
    document.getElementById("fnPayday").textContent = "";
    document.getElementById("fnFoldSub").textContent = "";
    steps.innerHTML = `<li class="text-slate-400">Your fortnight's working shows here once your pay is set.</li>`;
    document.getElementById("fnFnpf").textContent = "";
    document.getElementById("fnPeriodChip").textContent = "";
    prompt.hidden = true;
    return;
  }
  const r = Finance.periodSummary({
    settings,
    family: loadFamily(),
    incomeEntries: loadIncomeEntries(),
    expenses: load().filter((e) => e.category !== "Savings"),
    savings: loadSavings(),
  });
  const word = settings.period === "weekly" ? "week" : "fortnight";
  const p = r.period;

  document.getElementById("fnTitle").textContent = `Left to spend this ${word}`;
  Motion.money(fnLeft, r.left, fmt);
  fnLeft.classList.toggle("text-rose-200", r.left < 0);
  document.getElementById("fnPerDay").textContent = r.left < 0
    ? `${fmt(-r.left)} over for this ${word}`
    : `${fmt(r.perDay)} a day for ${p.daysLeft} ${p.daysLeft === 1 ? "day" : "days"}` + (r.household.people > 1 ? ` · ${fmt(r.perPerson)} per person` : "");
  document.getElementById("fnDates").textContent =
    `${shortDate(p.start)} – ${shortDate(p.end)} · next payday ${shortDate(p.next)}` + (r.leftPct != null ? ` · ${Math.max(0, r.leftPct)}% left` : "");
  const meterPct = r.totalIn > 0 ? Math.max(0, Math.min(100, (r.left / r.totalIn) * 100)) : 0;
  requestAnimationFrame(() => (document.getElementById("fnMeter").style.width = meterPct.toFixed(1) + "%"));
  setRing(meterPct);
  const toPay = isoDayDiff(todayStr(), p.next);
  document.getElementById("fnPayday").innerHTML = `<span class="pulse"></span>` +
    (toPay <= 0 ? "Payday today" : toPay === 1 ? "Payday tomorrow" : `Payday in ${toPay} days`);
  document.getElementById("fnFoldSub").textContent = `${fmt(r.totalIn)} in, ${fmt(r.left)} left`;
  document.getElementById("fnPeriodChip").textContent = `${shortDate(p.start)} – ${shortDate(p.end)}`;

  // Step-by-step working with a running total
  let run = Finance.currency(0);
  steps.innerHTML = r.steps.map((st) => {
    run = run.add(st.amount);
    const neg = ["spent", "family", "saved"].includes(st.key);
    const pc = st.key === "family" || !st.amount ? null : Finance.pct(Math.abs(st.amount), r.totalIn);
    return `<li><span>${neg ? "−" : "+"} ${escHtml(st.label)}${neg && pc != null ? ` <span class="text-slate-500 text-xs">${pc}%</span>` : ""}</span>
      <span class="money font-semibold ${neg ? "text-rose-400" : "text-emerald-400"}">${neg && st.amount ? "-" : ""}${fmt(Math.abs(st.amount))}<span class="run">${fmt(run.value)}</span></span></li>`;
  }).join("") + `<li class="total"><span>= Left to spend</span><span class="money ${r.left < 0 ? "text-rose-400" : ""}">${fmt(r.left)}</span></li>`;

  const e = r.expected;
  document.getElementById("fnFnpf").textContent = r.payFrom === "recorded"
    ? `Using the pay you recorded this ${word}. Expected take-home is ${fmt(e.net)} (gross ${fmt(e.gross)} − FNPF 8% ${fmt(e.fnpf)}).`
    : `Take-home is after FNPF: gross ${fmt(e.gross)} − 8% (${fmt(e.fnpf)}) = ${fmt(e.net)}. Record your pay when it arrives to use the real amount.`;

  // Payday prompt: this period's pay not recorded yet
  prompt.hidden = r.payFrom === "recorded";
  document.getElementById("paydayText").textContent = `Record ${fmt(e.net)} take-home for ${shortDate(p.start)}.`;
  document.getElementById("paydayBtn").onclick = () => {
    const entry = { id: genId(), description: `Pay · ${shortDate(p.start)}`, amount: e.net, date: p.start, category: "Wages / Salary" };
    const list = loadIncomeEntries();
    list.push(entry);
    saveIncomeEntries(list);
    afterAdd(document.getElementById("paydayPrompt"), entry, "Pay", loadIncomeEntries, saveIncomeEntries);
    render();
  };
}

/** Hero ring gauge: share of this period's money still left (0–100). */
function setRing(pct) {
  const ring = document.getElementById("fnRing");
  const label = document.getElementById("fnRingPct");
  if (!ring) return;
  const v = Math.max(0, Math.min(100, pct));
  requestAnimationFrame(() => ring.setAttribute("stroke-dashoffset", String(100 - v)));
  ring.classList.toggle("is-good", v >= 40);
  label.textContent = Math.round(v) + "%";
}

/** A coloured emoji avatar for a category, so lists scan at a glance. */
const CAT_ICONS = {
  food: "🍲", groceries: "🛒", transport: "🚌", bus: "🚌", fuel: "⛽", rent: "🏠", housing: "🏠",
  utilities: "💡", power: "💡", water: "🚰", phone: "📱", internet: "📶", data: "📶",
  soli: "⛪", church: "⛪", family: "👨‍👩‍👧", school: "🎒", education: "🎒", health: "🩺",
  medical: "🩺", kava: "🥥", yaqona: "🥥", clothing: "👕", entertainment: "🎉", savings: "🐷",
  wages: "💼", salary: "💼", remittance: "✈️", business: "🏪", market: "🥭", gift: "🎁", other: "🧾",
};
function catAvatar(cat) {
  const k = String(cat || "").toLowerCase();
  const key = Object.keys(CAT_ICONS).find((w) => k.includes(w));
  let hue = 0;
  for (const ch of k) hue = (hue * 31 + ch.charCodeAt(0)) % 360;
  return `<span class="avatar" style="--h:${hue}" aria-hidden="true">${key ? CAT_ICONS[key] : escHtml((cat || "?").charAt(0).toUpperCase())}</span>`;
}

// ── Monthly summary + category budgets ────────
function renderMonthSummary() {
  const month = summaryMonth.value || thisMonthStr();
  const inMonth = (e) => e.date && e.date.slice(0, 7) === month;

  const ownIncome = Finance.sum(loadIncomeEntries().filter(inMonth));
  const expenses = load().filter((e) => e.category !== "Savings" && inMonth(e));
  const spent    = expenses.reduce((s, e) => Finance.currency(s).add(e.amount).value, 0);
  const saved    = loadSavings().filter(inMonth).reduce((s, e) => Finance.currency(s).add(e.amount).value, 0);
  // Household view: a working partner's pay (from Family) counts as money in;
  // family set-asides come out of your own income.
  const homeFam  = Finance.household(loadFamily());
  const income   = Finance.currency(ownIncome).add(homeFam.partnerMonthly).value;
  const aside    = Finance.familyAllocations(homeFam, ownIncome).total;
  const left     = Finance.currency(income).subtract(spent).subtract(saved).subtract(aside).value;

  Motion.money(document.getElementById("sumIncome"), income, fmt);
  Motion.money(document.getElementById("sumExpenses"), spent, fmt);
  Motion.money(document.getElementById("sumSavings"), saved, fmt);
  const pctText = (v) => { const p = Finance.pct(v, income); return p == null ? "" : `${p}% of money in`; };
  document.getElementById("sumIncomePct").textContent = homeFam.partnerMonthly > 0
    ? `incl. partner ${fmt(homeFam.partnerMonthly)}` : "this month";
  document.getElementById("sumExpensesPct").textContent = pctText(spent);
  document.getElementById("sumSavingsPct").textContent  = pctText(saved);
  const leftEl = document.getElementById("sumLeft");
  Motion.money(leftEl, left, fmt);
  leftEl.classList.toggle("text-rose-400", left < 0);

  // Money-flow bar: how this month's money split between spent, saved and left.
  const flow = document.getElementById("flowBar");
  if (flow) {
    const used = Finance.currency(saved).add(aside).value;
    const whole = Math.max(income, spent + used, 0.01);
    const w = { spent: spent / whole, saved: used / whole, left: Math.max(0, left) / whole };
    flow.querySelectorAll(".flow-seg").forEach((s) => {
      const pct = (w[s.dataset.k] * 100).toFixed(1) + "%";
      requestAnimationFrame(() => requestAnimationFrame(() => (s.style.width = pct)));
    });
    flow.setAttribute("aria-label", `Spent ${fmt(spent)}, saved ${fmt(used)}, left ${fmt(Math.max(0, left))}`);
  }

  const note = document.getElementById("leftNote");
  if (note) {
    const p = Finance.pct(left, income);
    note.textContent = p == null ? "" : (aside > 0 ? `${p}% · after ${fmt(aside)} for family` : `${p}% of money in`);
  }

  // Budgets
  const budgets = loadBudgets();
  const byCat = {};
  expenses.forEach((e) => (byCat[e.category] = Finance.currency(byCat[e.category] || 0).add(e.amount).value));
  const rows = loadCategories()
    .filter((c) => budgets[c] > 0)
    .map((c) => {
      const used = byCat[c] || 0;
      const limit = budgets[c];
      const pct = Math.min(100, Math.round((used / limit) * 100));
      const over = used > limit;
      const bar = over ? "bg-rose-500" : pct >= 80 ? "bg-amber-500" : "bg-emerald-500";
      const note = over ? `${fmt(used - limit)} over` : `${fmt(limit - used)} left`;
      return `
      <div class="flex items-center gap-3">
        ${catAvatar(c)}
        <div class="flex-1 min-w-0">
        <div class="flex justify-between gap-2 text-sm mb-1.5">
          <span class="font-semibold">${escHtml(c)}</span>
          <span class="money text-sm font-semibold ${over ? "text-rose-400" : ""}">${note}</span>
        </div>
        <div class="bar-track ${over ? "bar-over" : ""}" role="progressbar" aria-label="${escHtml(c)} budget used"
          aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}">
          <div class="bar-fill ${bar}" data-key="${escHtml(month + "|" + c)}" data-pct="${pct}"></div>
        </div>
        <div class="money text-xs text-slate-400 mt-1">${fmt(used)} of ${fmt(limit)} · ${Math.round((used / limit) * 100)}%</div>
        </div>
      </div>`;
    });
  const budgetEl = document.getElementById("budgetProgress");
  budgetEl.innerHTML = rows.length
    ? rows.join("")
    : `<p class="text-sm text-slate-400">Set a monthly budget for a category in Settings to see how much is left.</p>`;
  Motion.bars(budgetEl);
}

summaryMonth.addEventListener("change", renderMonthSummary);

// ── Savings CRUD ──────────────────────────────
function renderSavings() {
  const all = loadSavings();
  const total = all.reduce((s, e) => Finance.currency(s).add(e.amount).value, 0);
  Motion.money(savingsTotalEl, total, fmt);

  if (all.length === 0) {
    savingsTableBody.innerHTML = emptyRow(4, "No savings yet. Start building your fund!");
  } else {
    savingsTableBody.innerHTML = all
      .sort((a, b) => (b.date > a.date ? 1 : -1))
      .map(
        (e) => `
      <tr class="border-t border-slate-800" data-row-id="${e.id}">
        <td class="px-4 py-2.5 whitespace-nowrap text-slate-400">${fmtDate(e.date)}</td>
        <td class="px-4 py-2.5">${escHtml(e.description)}</td>
        <td class="px-4 py-2.5 text-right money font-semibold text-emerald-400 whitespace-nowrap">${fmt(e.amount)}</td>
        <td class="px-2 py-2.5 text-right">${delBtn("del-savings-btn", "data-sid", e.id)}</td>
      </tr>`
      )
      .join("");
    Motion.revealNew(savingsTableBody);
  }

  renderSavingsChart();
}

addSavingsForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const desc   = savingsDescInput.value.trim();
  const amount = parseFloat(savingsAmtInput.value);
  const date   = savingsDateInput.value;
  if (!desc || !(amount > 0) || !date)
    return Motion.invalid(addSavingsForm, [!(amount > 0) && savingsAmtInput, !desc && savingsDescInput, !date && savingsDateInput]);
  const entry = { id: genId(), description: desc, amount, date };
  const entries = loadSavings();
  entries.push(entry);
  saveSavings(entries);
  afterAdd(addSavingsForm, entry, "Savings", loadSavings, saveSavings);
  addSavingsForm.reset();
  savingsDateInput.value = todayStr();
  render();
});

savingsTableBody.addEventListener("click", (e) => {
  const btn = e.target.closest(".del-savings-btn");
  if (!btn) return;
  deleteWithUndo(btn, btn.dataset.sid, loadSavings, saveSavings, "Savings entry");
});

// ── Account CRUD (MyCash, M-PAiSA, Other Banks) ──
function renderAccountTable(key, bodyEl, totalEl, colorClass) {
  const all = loadAccount(key);
  const total = all.reduce((s, e) => Finance.currency(s).add(e.amount).value, 0);
  Motion.money(totalEl, total, fmt);

  if (all.length === 0) {
    bodyEl.innerHTML = `<tr><td colspan="4" class="px-3 py-5 text-center text-slate-400 text-xs">No entries yet</td></tr>`;
  } else {
    bodyEl.innerHTML = all
      .sort((a, b) => (b.date > a.date ? 1 : -1))
      .map(
        (e) => `
      <tr class="border-t border-slate-800" data-row-id="${e.id}">
        <td class="px-3 py-2 text-xs whitespace-nowrap text-slate-400">${fmtDate(e.date)}</td>
        <td class="px-3 py-2 text-xs">${escHtml(e.description)}</td>
        <td class="px-3 py-2 text-right money font-semibold ${colorClass} text-xs whitespace-nowrap">${fmt(e.amount)}</td>
        <td class="px-1 py-1 text-right">${delBtn("del-acct-btn", "data-aid", e.id)}</td>
      </tr>`
      )
      .join("");
    Motion.revealNew(bodyEl);
  }
}

function renderAllAccounts() {
  renderAccountTable(MYCASH_KEY, mycashBody, mycashTotalEl, "text-violet-400");
  renderAccountTable(MPAISA_KEY, mpaisaBody, mpaisaTotalEl, "text-amber-400");
  renderAccountTable(OTHERBANK_KEY, otherBankBodyEl, otherBankTotalEl, "text-cyan-400");
}

// Add handlers
function setupAccountForm(formEl, descEl, amtEl, dateEl, key) {
  formEl.addEventListener("submit", (e) => {
    e.preventDefault();
    const desc   = descEl.value.trim();
    const amount = parseFloat(amtEl.value);
    const date   = dateEl.value;
    if (!desc || !(amount > 0) || !date)
      return Motion.invalid(formEl, [!(amount > 0) && amtEl, !date && dateEl, !desc && descEl]);
    const entry = { id: genId(), description: desc, amount, date };
    const entries = loadAccount(key);
    entries.push(entry);
    saveAccount(key, entries);
    afterAdd(formEl, entry, "Entry", () => loadAccount(key), (list) => saveAccount(key, list));
    formEl.reset();
    dateEl.value = todayStr();
    render();
  });
}

setupAccountForm(addMycashForm, mycashDescInput, mycashAmtInput, mycashDateInput, MYCASH_KEY);
setupAccountForm(addMpaisaForm, mpaisaDescInput, mpaisaAmtInput, mpaisaDateInput, MPAISA_KEY);
setupAccountForm(addOtherBankForm, otherBankDescInput, otherBankAmtInput, otherBankDateInput, OTHERBANK_KEY);

// Delete handlers
function setupAccountDelete(bodyEl, key) {
  bodyEl.addEventListener("click", (e) => {
    const btn = e.target.closest(".del-acct-btn");
    if (!btn) return;
    deleteWithUndo(btn, btn.dataset.aid, () => loadAccount(key), (list) => saveAccount(key, list), "Entry");
  });
}

setupAccountDelete(mycashBody, MYCASH_KEY);
setupAccountDelete(mpaisaBody, MPAISA_KEY);
setupAccountDelete(otherBankBodyEl, OTHERBANK_KEY);

// ── Filter apply / reset ──────────────────────
filterForm.addEventListener("submit", (e) => {
  e.preventDefault();
  render();
});

filterReset.addEventListener("click", (e) => {
  e.preventDefault();
  filterStart.value = "";
  filterEnd.value   = "";
  filterCat.value   = "";
  render();
});

// ── CSV export ────────────────────────────────
exportCSV.addEventListener("click", (e) => {
  e.preventDefault();
  const rows = getFiltered();
  if (!rows.length) return Motion.toast("Nothing to export yet.", { kind: "warn" });

  const header = "Date,Description,Category,Amount\n";
  const csv = header + rows
    .map((r) => `${r.date},"${r.description}",${r.category},${r.amount.toFixed(2)}`)
    .join("\n");

  const blob = new Blob([csv], { type: "text/csv" });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  a.href     = url;
  a.download = "expenses.csv";
  a.click();
  URL.revokeObjectURL(url);
});

// ── Charts ────────────────────────────────────
let catChart = null;
let dayChart = null;

// Category colours: a fixed order checked for colour-blind separation in both themes
// (dataviz validator: light on white, dark on the night card). A category keeps its
// colour by its place in your category list, so filtering never repaints it.
const CAT_COLOURS = {
  ocean: ["#0E9F8E", "#F47230", "#257DE0", "#E9A21F", "#EE7FAC", "#008A17", "#6A4CE2", "#EC4647"],
  night: ["#14A895", "#E76624", "#338CED", "#D28E05", "#E24D8B", "#0AAC23", "#9887EF", "#EB6263"],
};

/** Colours for charts, read from the active theme's CSS variables. */
function chartTheme() {
  const css = getComputedStyle(document.documentElement);
  const c = (name, a = 1) => {
    const v = css.getPropertyValue("--" + name).trim().split(/\s+/).join(",");
    return a < 1 ? `rgba(${v},${a})` : `rgb(${v})`;
  };
  const dark = document.documentElement.dataset.theme === "night";
  return {
    cats: CAT_COLOURS[dark ? "night" : "ocean"],
    other: c("slate-500"),
    line: c("emerald-500"),
    lineFill: c("emerald-500", dark ? 0.22 : 0.16),
    bar: c("emerald-500"),
    barSoft: c("emerald-500", 0.45),
    tick: c("slate-400"),
    grid: c("slate-700", dark ? 0.5 : 0.7),
    ink: c("slate-100"),
    ink2: c("slate-400"),
    card: c("card"),
  };
}

/** "FJ$1.2k" style axis ticks so the y-axis stays narrow. */
function shortMoney(v) {
  const a = Math.abs(v);
  if (a >= 1000) return "$" + (v / 1000).toFixed(a >= 10000 ? 0 : 1).replace(/\.0$/, "") + "k";
  return "$" + Math.round(v);
}

/** Shared Chart.js options: quiet axes, one tooltip style, motion that respects reduced-motion. */
function chartBase(t) {
  return {
    maintainAspectRatio: false,
    animation: Motion.reduced() ? false : { duration: 700, easing: "easeOutQuart" },
    interaction: { mode: "index", intersect: false },
    layout: { padding: { top: 6, right: 4 } },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: t.card, titleColor: t.ink, bodyColor: t.ink, borderColor: t.grid, borderWidth: 1,
        padding: 10, cornerRadius: 10, displayColors: false, caretSize: 5,
        titleFont: { family: "Inter", weight: "600", size: 12 }, bodyFont: { family: "Inter", size: 12 },
      },
    },
  };
}
function chartScales(t, xOpts = {}) {
  return {
    x: { grid: { display: false }, border: { color: t.grid },
      ticks: { color: t.tick, maxRotation: 0, autoSkip: true, autoSkipPadding: 14, font: { family: "Inter", size: 11 } }, ...xOpts },
    y: { beginAtZero: true, border: { display: false }, grid: { color: t.grid, drawTicks: false },
      ticks: { color: t.tick, padding: 8, maxTicksLimit: 5, font: { family: "Inter", size: 11 }, callback: shortMoney } },
  };
}

/** Dashed average line across a bar chart, labelled at the right. */
const avgLinePlugin = {
  id: "avgLine",
  afterDatasetsDraw(chart, _args, opts) {
    if (!opts || !(opts.value > 0)) return;
    const { ctx, chartArea: a, scales: { y } } = chart;
    const py = y.getPixelForValue(opts.value);
    if (py < a.top || py > a.bottom) return;
    ctx.save();
    ctx.strokeStyle = opts.color; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(a.left, py); ctx.lineTo(a.right, py); ctx.stroke();
    ctx.setLineDash([]); ctx.fillStyle = opts.color; ctx.font = "600 11px Inter, sans-serif";
    ctx.textAlign = "right"; ctx.fillText("avg", a.right, py - 5);
    ctx.restore();
  },
};

/** Big total in the middle of the donut. */
const donutCentrePlugin = {
  id: "donutCentre",
  afterDraw(chart, _args, opts) {
    if (!opts || opts.text == null) return;
    const { ctx, chartArea: a } = chart;
    const x = (a.left + a.right) / 2, y = (a.top + a.bottom) / 2;
    ctx.save(); ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillStyle = opts.color; ctx.font = "800 18px 'Bricolage Grotesque', Inter, sans-serif";
    ctx.fillText(opts.text, x, y - 6);
    ctx.fillStyle = opts.sub; ctx.font = "500 11px Inter, sans-serif";
    ctx.fillText(opts.label, x, y + 12);
    ctx.restore();
  },
};

function emptyChart(canvas, msg) {
  const box = canvas.parentElement;
  let el = box.querySelector(".viz-empty");
  if (!el) { el = document.createElement("div"); el.className = "viz-empty"; box.appendChild(el); }
  el.textContent = msg;
  el.hidden = !msg;
  canvas.style.display = msg ? "none" : "";
}

/** Every day from a to b (YYYY-MM-DD), inclusive. */
function daysBetween(a, b) {
  const out = [];
  const [y, m, d] = a.split("-").map(Number);
  const cur = new Date(y, m - 1, d);
  for (let i = 0; i < 400; i++) {
    const iso = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, "0")}-${String(cur.getDate()).padStart(2, "0")}`;
    out.push(iso);
    if (iso >= b) break;
    cur.setDate(cur.getDate() + 1);
  }
  return out;
}

function renderCharts(data) {
  const t = chartTheme();
  const total = Finance.sum(data);

  // ── Where it went: donut + ranked list (the list is the legend and the table) ──
  const catMap = {};
  data.forEach((e) => (catMap[e.category] = Finance.currency(catMap[e.category] || 0).add(e.amount).value));
  const order = loadCategories();
  const colourOf = (cat) => { const i = order.indexOf(cat); return i >= 0 && i < t.cats.length ? t.cats[i] : null; };
  let rows = Object.entries(catMap).map(([cat, v]) => ({ cat, v, colour: colourOf(cat) }));
  // Categories past the 8 colours fold into "Other" (never a made-up colour).
  const other = rows.filter((r) => !r.colour);
  rows = rows.filter((r) => r.colour);
  if (other.length) rows.push({ cat: other.length === 1 ? other[0].cat : "Other", v: Finance.sum(other.map((r) => ({ amount: r.v }))), colour: t.other });
  rows.sort((a, b) => b.v - a.v);

  Motion.money(document.getElementById("catTotal"), total, fmt);
  document.getElementById("catSub").textContent = rows.length ? `${rows.length} ${rows.length === 1 ? "category" : "categories"}` : "Spending by category";
  const list = document.getElementById("catList");
  list.innerHTML = rows.map((r) => {
    const p = Math.round(Finance.pct(r.v, total) || 0);
    return `<li><span class="sw" style="background:${r.colour}"></span><span class="nm">${escHtml(r.cat)} <span class="pc">${p}%</span></span>
      <span class="amt money">${fmt(r.v)}</span>
      <span class="trk"><span data-w="${p}" style="background:${r.colour}"></span></span></li>`;
  }).join("");
  requestAnimationFrame(() => requestAnimationFrame(() =>
    list.querySelectorAll(".trk span").forEach((s) => (s.style.width = s.dataset.w + "%"))));

  const catCanvas = document.getElementById("catChart");
  if (catChart) { catChart.destroy(); catChart = null; }
  emptyChart(catCanvas, rows.length ? "" : "No spending in this view yet.");
  if (rows.length) {
    catChart = new Chart(catCanvas, {
      type: "doughnut",
      plugins: [donutCentrePlugin],
      data: { labels: rows.map((r) => r.cat), datasets: [{
        data: rows.map((r) => r.v), backgroundColor: rows.map((r) => r.colour),
        borderColor: t.card, borderWidth: 2, borderRadius: 4, hoverOffset: 4, spacing: 1,
      }] },
      options: {
        ...chartBase(t),
        cutout: "72%",
        interaction: { mode: "nearest", intersect: true },
        plugins: {
          ...chartBase(t).plugins,
          donutCentre: { text: (Finance.pct(rows[0].v, total) || 0) + "%", label: rows[0].cat.length > 12 ? rows[0].cat.slice(0, 11) + "…" : rows[0].cat, color: t.ink, sub: t.ink2 },
          tooltip: { ...chartBase(t).plugins.tooltip, callbacks: {
            label: (c) => `${c.label}: ${fmt(c.parsed)} · ${Finance.pct(c.parsed, total)}%`,
          } },
        },
        animation: Motion.reduced() ? false : { animateRotate: true, duration: 800, easing: "easeOutQuart" },
      },
    });
  }

  // ── Daily spending: one bar per day (days with nothing show as gaps), dashed average ──
  const dayMap = {};
  data.forEach((e) => (dayMap[e.date] = Finance.currency(dayMap[e.date] || 0).add(e.amount).value));
  const dates = Object.keys(dayMap).sort();
  const dayCanvas = document.getElementById("dayChart");
  if (dayChart) { dayChart.destroy(); dayChart = null; }
  emptyChart(dayCanvas, dates.length ? "" : "Add an expense to see your daily spending.");
  const last = dates.length ? (todayStr() > dates[dates.length - 1] && todayStr().slice(0, 7) === dates[dates.length - 1].slice(0, 7) ? todayStr() : dates[dates.length - 1]) : null;
  let days = dates.length ? daysBetween(dates[0], last) : [];
  if (days.length > 62) days = days.slice(-62);
  const vals = days.map((d) => dayMap[d] || 0);
  const avg = days.length ? Finance.currency(Finance.sum(vals.map((v) => ({ amount: v })))).divide(days.length).value : 0;
  Motion.money(document.getElementById("dayAvg"), avg, fmt);
  document.getElementById("daySub").textContent = days.length
    ? `${shortDate(days[0])} – ${shortDate(days[days.length - 1])} · ${days.length} ${days.length === 1 ? "day" : "days"}` : "";
  if (days.length) {
    const peak = Math.max(...vals);
    dayChart = new Chart(dayCanvas, {
      type: "bar",
      plugins: [avgLinePlugin],
      data: { labels: days.map(shortDate), datasets: [{
        label: "Spent", data: vals,
        backgroundColor: vals.map((v) => (v === peak && v > 0 ? t.bar : t.barSoft)),
        hoverBackgroundColor: t.bar,
        borderRadius: { topLeft: 4, topRight: 4 }, borderSkipped: "bottom",
        maxBarThickness: 22, categoryPercentage: 0.8, barPercentage: 0.9, minBarLength: 0,
      }] },
      options: {
        ...chartBase(t),
        scales: chartScales(t, { ticks: { color: t.tick, maxRotation: 0, autoSkip: true, maxTicksLimit: 6, font: { family: "Inter", size: 11 } } }),
        plugins: {
          ...chartBase(t).plugins,
          avgLine: { value: avg, color: t.ink2 },
          tooltip: { ...chartBase(t).plugins.tooltip, callbacks: {
            title: (items) => fmtDate(days[items[0].dataIndex]),
            label: (c) => (c.parsed.y > 0 ? `Spent ${fmt(c.parsed.y)}` : "Nothing spent"),
          } },
        },
      },
    });
  }
}

// ── Per-month actual pay storage ───────────────
const ACTUAL_PAY_KEY = "actualPayByMonth";

function loadActualPayMap() {
  const stored = localStorage.getItem(ACTUAL_PAY_KEY);
  return stored ? JSON.parse(stored) : {};
}

function saveActualPayMap(map) {
  localStorage.setItem(ACTUAL_PAY_KEY, JSON.stringify(map));
}

function setActualPay(monthKey, value) {
  const map = loadActualPayMap();
  if (value == null) {
    delete map[monthKey];
  } else {
    map[monthKey] = value;
  }
  saveActualPayMap(map);
}

function getActualPay(monthKey) {
  return loadActualPayMap()[monthKey] || null;
}

// ── Income calculator ─────────────────────────
const INCOME_KEY = "incomeSettings";

function readIncomeSettings() {
  try { return JSON.parse(localStorage.getItem(INCOME_KEY)) || {}; } catch { return {}; }
}

/** Save pay settings (see finance.js payPeriod for the shape), keeping the family profile. */
function saveIncome(pay) {
  const prev = readIncomeSettings();
  localStorage.setItem(INCOME_KEY, JSON.stringify({ ...prev, ...pay }));
}

/** Pay settings, or null if pay hasn't been set up yet. */
function loadIncome() {
  const s = readIncomeSettings();
  if (!Finance.isPaySet(s)) return null;
  return { ...s, mode: Finance.payMode(s), period: s.period || "fortnightly" };
}

// ── "Your pay" form (Income tab) ──
const netPayInput  = document.getElementById("netPay");
const lastPayday   = document.getElementById("lastPayday");
const payPreview   = document.getElementById("payPreview");
const payModeNow   = () => (incomeForm.querySelector('input[name="payMode"]:checked') || {}).value || "net";

/** Settings as typed in the form right now. */
function readPayForm() {
  const mode = payModeNow();
  return {
    mode,
    net: parseFloat(netPayInput.value) || 0,
    rate: parseFloat(hourlyRate.value) || 0,
    periodHours: parseFloat(hoursPerDay.value) || (payPeriod.value === "weekly" ? 40 : 80),
    hours: 0,
    days: 0,
    period: payPeriod.value,
    payday: lastPayday.value || "",
  };
}

/** Show the gross → FNPF → take-home lines for whatever is typed. */
function payPreviewHtml(settings) {
  if (!Finance.isPaySet(settings)) return `<span class="text-slate-400">Type your pay to see the working.</span>`;
  const p = Finance.payPeriod(settings);
  const word = settings.period === "weekly" ? "week" : "fortnight";
  const line = (l, v, cls = "") => `<div class="flex justify-between"><span class="text-slate-400">${l}</span><span class="money font-semibold ${cls}">${v}</span></div>`;
  const y = Finance.yearly(settings);
  const n = y.periods;
  return (settings.mode === "hourly"
      ? line(`${fmt(settings.rate)}/hr × ${p.hours} hrs`, fmt(p.gross) + ` a ${word}`)
      : line("Gross pay (before FNPF)", fmt(p.gross) + ` a ${word}`))
    + line("FNPF 8%", "-" + fmt(p.fnpf), "text-rose-400")
    + line(`Take-home each ${word}`, fmt(p.net), "text-emerald-400")
    + `<div class="border-t border-slate-700 mt-1 pt-1"></div>`
    + line(`× ${n} = a year (gross)`, fmt(y.year.gross))
    + line(`÷ 12 = a month (gross)`, fmt(y.month.gross))
    + line(`Take-home a month`, fmt(y.month.net), "text-emerald-400");
}

function syncPayForm() {
  const mode = payModeNow();
  incomeForm.querySelectorAll("[data-mode]").forEach((el) => (el.hidden = el.dataset.mode !== mode));
  const word = payPeriod.value === "weekly" ? "week" : "fortnight";
  incomeForm.querySelectorAll("[data-period-word]").forEach((el) => (el.textContent = word));
  hoursPerDay.placeholder = payPeriod.value === "weekly" ? "40" : "80";
  payPreview.innerHTML = payPreviewHtml(readPayForm());
}

function fillPayForm(s) {
  s = s || readIncomeSettings();
  const mode = Finance.payMode(s) || "net";
  incomeForm.querySelector(`input[name="payMode"][value="${mode}"]`).checked = true;
  netPayInput.value  = s.net || "";
  hourlyRate.value   = s.rate || "";
  hoursPerDay.value  = Finance.isPaySet(s) && Finance.payMode(s) === "hourly" ? Finance.periodHours(s) : "";
  payPeriod.value    = s.period || "fortnightly";
  lastPayday.value   = s.payday || "";
  syncPayForm();
}

incomeForm.addEventListener("input", syncPayForm);
incomeForm.addEventListener("change", syncPayForm);

// ── Family profile (kept inside incomeSettings so it syncs with the pay settings) ──
const DEFAULT_FAMILY = { status: "single", partnerWorking: false, partnerPay: null, partnerPeriod: "fortnightly", partnerPct: 0, kids: [] };
function loadFamily() {
  return { ...DEFAULT_FAMILY, ...(readIncomeSettings().family || {}) };
}
function saveFamily(family) {
  const prev = readIncomeSettings();
  localStorage.setItem(INCOME_KEY, JSON.stringify({ ...prev, family }));
}

incomeForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const pay = readPayForm();
  if (!Finance.isPaySet(pay)) {
    return Motion.invalid(incomeForm, pay.mode === "net"
      ? [netPayInput]
      : [!pay.rate && hourlyRate]);
  }
  if (!pay.payday) pay.payday = todayStr();
  saveIncome(pay);
  lastPayday.value = pay.payday;
  // Take-home actually received this period (hourly mode: used to check hours)
  const actual = actualPayInput.value ? parseFloat(actualPayInput.value) : null;
  setActualPay(thisMonthStr(), pay.mode === "hourly" ? actual : null);
  Motion.success(incomeForm);
  Motion.toast(`Pay saved: ${fmt(Finance.payPeriod(pay).net)} take-home each ${pay.period === "weekly" ? "week" : "fortnight"}`);
  render();
});

/** Recalculate and render the pay summary + monthly breakdown (maths lives in finance.js). */
function refreshPaySummary() {
  const income = loadIncome();
  const allExpenses = load().filter((e) => e.category !== "Savings");
  const allSavings  = loadSavings();

  // Only show when income is set AND there are expenses or savings
  if (!income || (allExpenses.length === 0 && allSavings.length === 0)) {
    paySummary.classList.add("hidden");
    savingsProj.classList.add("hidden");
    return;
  }

  const { rate, hours, period } = income;
  const pay = Finance.payPeriod(income);
  const curMonthKey = thisMonthStr();
  const actualPay = getActualPay(curMonthKey);

  // ── One pay period ──
  payDaily.textContent     = fmt(pay.daily) + (income.mode === "net" ? " gross" : "");
  payPeriodLbl.textContent = period === "fortnightly" ? "Gross pay (fortnightly)" : "Gross pay (weekly)";
  payTotalEl.textContent   = fmt(pay.gross);
  payDeduction.textContent = "-" + fmt(pay.fnpf) + " · 8%";
  payTakeHome.textContent  = fmt(pay.net);

  // ── Actual pay received vs expected ──
  if (income.mode === "hourly" && actualPay != null && actualPay > 0) {
    const chk = Finance.hoursCheck(income, actualPay);
    payActualEl.textContent = fmt(actualPay);
    payDiffEl.textContent = (chk.diff >= 0 ? "+" : "") + fmt(chk.diff);
    payDiffEl.className = "money font-semibold text-base " + (chk.diff >= 0 ? "text-emerald-400" : "text-rose-400");

    expectedHrsEl.textContent = chk.expectedHours.toFixed(1) + " hrs";
    actualHrsEl.textContent   = chk.actualHours.toFixed(1) + " hrs";
    if (Math.abs(chk.hoursDiff) < 0.05) {
      hoursLabelEl.textContent = "Status";
      hoursDiffEl.textContent  = "On target ✓";
      hoursDiffEl.className    = "font-semibold text-emerald-400 text-base";
    } else if (chk.hoursDiff > 0) {
      hoursLabelEl.textContent = "Extra hours";
      hoursDiffEl.textContent  = "+" + chk.hoursDiff.toFixed(1) + " hrs";
      hoursDiffEl.className    = "font-semibold text-emerald-400 text-base";
    } else {
      hoursLabelEl.textContent = "Missing hours";
      hoursDiffEl.textContent  = chk.hoursDiff.toFixed(1) + " hrs";
      hoursDiffEl.className    = "font-semibold text-rose-400 text-base";
    }
    actualPaySec.classList.remove("hidden");
  } else {
    actualPaySec.classList.add("hidden");
  }

  // ── This month: money in (recorded, or estimated from pay) minus spending and savings ──
  const breakdown = Finance.monthlyBreakdown({
    settings: income,
    family: loadFamily(),
    incomeEntries: loadIncomeEntries(),
    expenses: allExpenses,
    actualPayMap: loadActualPayMap(),
  });
  const cur = breakdown.rows[0];
  const savedThisMonth = Finance.sum(allSavings.filter((e) => (e.date || "").startsWith(curMonthKey)));
  const balance = Finance.currency(cur.leftOver).subtract(savedThisMonth).value;
  const home = breakdown.household;
  const pctOf = (v) => { const p = Finance.pct(v, cur.totalIncome); return p == null ? "" : ` · ${p}%`; };

  document.getElementById("payMonthIncome").textContent = fmt(Finance.sum([cur.netPay, cur.otherIncome]));
  document.getElementById("payMonthIncomeNote").textContent =
    cur.payFrom === "recorded" ? "recorded" : cur.payFrom === "typed" ? "from net pay typed" : "estimated";
  document.getElementById("payPartnerRow").classList.toggle("hidden", !home.partnerWorking);
  document.getElementById("payPartner").textContent = fmt(cur.partnerPay);
  document.getElementById("payHousehold").textContent = fmt(cur.totalIncome);
  document.getElementById("payHouseholdLabel").textContent = home.people > 1 ? `Household income (${home.people} people)` : "Total income";
  payExpenses.textContent = "-" + fmt(cur.totalExp) + pctOf(cur.totalExp);
  document.getElementById("paySavings").textContent = "-" + fmt(savedThisMonth) + pctOf(savedThisMonth);
  document.getElementById("payFamilyRows").innerHTML = cur.allocations.map((a) => `
    <div class="flex justify-between">
      <span class="text-slate-300">Set aside for ${escHtml(a.who)} <span class="text-slate-500">${a.pct}% of your income</span></span>
      <span class="money font-semibold text-violet-400">-${fmt(a.amount)}</span>
    </div>`).join("");
  payBalance.textContent  = fmt(balance) + pctOf(balance);
  payBalance.className    = "money font-semibold text-base " + (balance >= 0 ? "text-emerald-400" : "text-rose-400");
  const perRow = document.getElementById("payPerPersonRow");
  perRow.classList.toggle("hidden", home.people < 2);
  document.getElementById("payPerPersonLabel").textContent = `Left per person (÷ ${home.people})`;
  document.getElementById("payPerPerson").textContent = fmt(Finance.perPerson(balance, home.people));

  paySummary.classList.remove("hidden");
  renderSavingsProjection(breakdown);
}

// ── Monthly breakdown table ───────────────────
const MONTH_NAMES = Finance.MONTHS;

function renderSavingsProjection({ catList, rows, totals, yearly, household }) {
  const word = yearly.periods === 52 ? "week" : "fortnight";
  document.getElementById("yearLine").textContent =
    `Pay ${fmt(yearly.period.gross)} a ${word} × ${yearly.periods} = ${fmt(yearly.year.gross)} a year ÷ 12 = ${fmt(yearly.month.gross)} a month gross, ${fmt(yearly.month.net)} take-home after FNPF.`;
  const showPartner = household.partnerWorking;
  const showAside = household.shares.length > 0;
  const pctTag = (p) => (p == null ? "" : ` <span class="text-xs opacity-70">${p}%</span>`);
  const savingsHead = document.getElementById("savingsHead");
  savingsHead.innerHTML = `
    <tr>
      <th class="text-left px-3 py-2 sticky left-0 bg-slate-800 z-10">Month</th>
      <th class="text-right px-3 py-2" title="Type the net pay you got each pay period that month">Net pay / period</th>
      <th class="text-right px-3 py-2">Gross pay</th>
      <th class="text-right px-3 py-2">FNPF 8%</th>
      <th class="text-right px-3 py-2">Net pay</th>
      <th class="text-right px-3 py-2">Other income</th>
      ${showPartner ? '<th class="text-right px-3 py-2">Partner pay</th>' : ""}
      <th class="text-right px-3 py-2">Total in</th>
      ${catList.map((c) => `<th class="text-right px-3 py-2">${escHtml(c)}</th>`).join("")}
      <th class="text-right px-3 py-2">Total spent</th>
      ${showAside ? '<th class="text-right px-3 py-2">Family set aside</th>' : ""}
      <th class="text-right px-3 py-2">Left over</th>
      <th class="text-right px-3 py-2">Running total</th>
    </tr>`;

  savingsBody.innerHTML = rows.map((r) => `
    <tr class="border-t border-slate-700 ${r.estimated ? "text-slate-400" : ""}">
      <td class="px-3 py-2 font-medium sticky left-0 bg-slate-900 z-10 whitespace-nowrap">
        ${r.label}${r.estimated ? ' <span class="text-xs text-slate-500 ml-1">est.</span>' : ""}
      </td>
      <td class="px-3 py-2 text-right">
        <input type="number" step="0.01" min="0" data-month="${r.key}"
          class="actual-pay-input field !w-24 !py-1 !px-2 text-right money text-xs"
          placeholder="—" value="${r.payOverride != null ? r.payOverride : ""}"
          aria-label="Net pay per period, ${r.label}" ${r.payFrom === "recorded" ? 'title="Wages recorded under Income are used for this month"' : ""} />
      </td>
      <td class="px-3 py-2 text-right money">${fmt(r.gross)}</td>
      <td class="px-3 py-2 text-right money text-rose-400">-${fmt(r.fnpf)}</td>
      <td class="px-3 py-2 text-right money font-semibold text-emerald-400">${fmt(r.netPay)}${r.payFrom === "recorded" ? ' <span class="text-xs text-slate-500">rec.</span>' : ""}</td>
      <td class="px-3 py-2 text-right money">${r.otherIncome ? fmt(r.otherIncome) : "—"}</td>
      ${showPartner ? `<td class="px-3 py-2 text-right money">${fmt(r.partnerPay)}</td>` : ""}
      <td class="px-3 py-2 text-right money font-semibold">${fmt(r.totalIncome)}</td>
      ${catList.map((c) => `<td class="px-3 py-2 text-right money ${r.cats[c] > 0 ? "" : "text-slate-500"}">${r.cats[c] > 0 ? "-" + fmt(r.cats[c]) + pctTag(Finance.pct(r.cats[c], r.totalIncome)) : "—"}</td>`).join("")}
      <td class="px-3 py-2 text-right money font-semibold text-rose-400">-${fmt(r.totalExp)}${pctTag(r.spentPct)}</td>
      ${showAside ? `<td class="px-3 py-2 text-right money text-violet-400" title="${escHtml(r.allocations.map((a) => `${a.who} ${a.pct}%: ${fmt(a.amount)}`).join(", "))}">-${fmt(r.setAside)}</td>` : ""}
      <td class="px-3 py-2 text-right money font-semibold ${r.leftOver >= 0 ? "text-emerald-400" : "text-rose-400"}">${fmt(r.leftOver)}${pctTag(r.leftPct)}</td>
      <td class="px-3 py-2 text-right money font-bold ${r.cumulative >= 0 ? "text-emerald-400" : "text-rose-400"}">${fmt(r.cumulative)}</td>
    </tr>`).join("");
  // Totals row for the 12 months
  const T = totals;
  savingsBody.insertAdjacentHTML("beforeend", `
    <tr class="border-t-2 border-slate-600 font-bold bg-slate-800/60">
      <td class="px-3 py-2 sticky left-0 bg-slate-800 z-10 whitespace-nowrap">12 months</td>
      <td class="px-3 py-2"></td>
      <td class="px-3 py-2 text-right money">${fmt(T.gross)}</td>
      <td class="px-3 py-2 text-right money text-rose-400">-${fmt(T.fnpf)}</td>
      <td class="px-3 py-2 text-right money text-emerald-400">${fmt(T.netPay)}</td>
      <td class="px-3 py-2 text-right money">${T.otherIncome ? fmt(T.otherIncome) : "—"}</td>
      ${showPartner ? `<td class="px-3 py-2 text-right money">${fmt(T.partnerPay)}</td>` : ""}
      <td class="px-3 py-2 text-right money">${fmt(T.totalIncome)}</td>
      ${catList.map((c) => `<td class="px-3 py-2 text-right money">${T.cats[c] > 0 ? "-" + fmt(T.cats[c]) : "—"}</td>`).join("")}
      <td class="px-3 py-2 text-right money text-rose-400">-${fmt(T.totalExp)}${pctTag(T.spentPct)}</td>
      ${showAside ? `<td class="px-3 py-2 text-right money text-violet-400">-${fmt(T.setAside)}</td>` : ""}
      <td class="px-3 py-2 text-right money ${T.leftOver >= 0 ? "text-emerald-400" : "text-rose-400"}">${fmt(T.leftOver)}${pctTag(T.leftPct)}</td>
      <td class="px-3 py-2"></td>
    </tr>`);
  savingsProj.classList.remove("hidden");

  renderSavingsChart();
}

let savingsChart = null;

/** Savings growth: running total over time (by day for the first two months, then by month). */
function renderSavingsChart() {
  const entries = loadSavings().filter((e) => e.date).sort((a, b) => (a.date < b.date ? -1 : 1));
  const canvas = document.getElementById("savingsChart");
  if (savingsChart) { savingsChart.destroy(); savingsChart = null; }
  const total = Finance.sum(entries);
  Motion.money(document.getElementById("saveTotal"), total, fmt);
  if (!entries.length) {
    document.getElementById("saveSub").textContent = "";
    emptyChart(canvas, "Add savings to watch your total grow.");
    return;
  }
  emptyChart(canvas, "");
  const t = chartTheme();
  const first = entries[0].date, end = todayStr() > entries[entries.length - 1].date ? todayStr() : entries[entries.length - 1].date;
  const span = isoDayDiff(first, end);
  let labels, points, tips;
  if (span <= 62) {
    const days = daysBetween(first, end);
    const byDay = {};
    entries.forEach((e) => (byDay[e.date] = Finance.currency(byDay[e.date] || 0).add(e.amount).value));
    let run = Finance.currency(0);
    points = days.map((d) => (run = run.add(byDay[d] || 0)).value);
    labels = days.map(shortDate);
    tips = days.map(fmtDate);
  } else {
    const months = [];
    const [fy, fm] = first.split("-").map(Number);
    const [ey, em] = end.split("-").map(Number);
    for (let y = fy, m = fm; y < ey || (y === ey && m <= em); m === 12 ? (y++, m = 1) : m++) months.push(`${y}-${String(m).padStart(2, "0")}`);
    const byMonth = {};
    entries.forEach((e) => { const k = e.date.slice(0, 7); byMonth[k] = Finance.currency(byMonth[k] || 0).add(e.amount).value; });
    let run = Finance.currency(0);
    points = months.map((k) => (run = run.add(byMonth[k] || 0)).value);
    labels = months.map((k) => MONTH_NAMES[+k.slice(5) - 1].slice(0, 3) + " " + k.slice(2, 4));
    tips = months.map((k) => MONTH_NAMES[+k.slice(5) - 1] + " " + k.slice(0, 4));
  }
  const thisMonth = Finance.sum(entries.filter((e) => e.date.slice(0, 7) === todayStr().slice(0, 7)));
  document.getElementById("saveSub").textContent = `${fmt(thisMonth)} this month · since ${shortDate(first)}`;

  savingsChart = new Chart(canvas, {
    type: "line",
    data: { labels, datasets: [{
      label: "Saved so far", data: points,
      borderColor: t.line, borderWidth: 2, stepped: "before",
      fill: true,
      backgroundColor: (ctx) => {
        const a = ctx.chart.chartArea;
        if (!a) return t.lineFill;
        const g = ctx.chart.ctx.createLinearGradient(0, a.top, 0, a.bottom);
        g.addColorStop(0, t.lineFill); g.addColorStop(1, "rgba(0,0,0,0)");
        return g;
      },
      pointRadius: (ctx) => (ctx.dataIndex === points.length - 1 ? 4 : 0),
      pointBackgroundColor: t.line, pointBorderColor: t.card, pointBorderWidth: 2,
      pointHoverRadius: 5, pointHitRadius: 12,
    }] },
    options: {
      ...chartBase(t),
      scales: chartScales(t, { ticks: { color: t.tick, maxRotation: 0, autoSkip: true, maxTicksLimit: 5, font: { family: "Inter", size: 11 } } }),
      plugins: { ...chartBase(t).plugins, tooltip: { ...chartBase(t).plugins.tooltip, callbacks: {
        title: (items) => tips[items[0].dataIndex],
        label: (c) => `Saved so far ${fmt(c.parsed.y)}`,
      } } },
    },
  });
}

// ── Inline actual pay edits in breakdown table ──
document.getElementById("savingsTable").addEventListener("change", (e) => {
  const input = e.target.closest(".actual-pay-input");
  if (!input) return;
  const monthKey = input.dataset.month;
  const val = input.value ? parseFloat(input.value) : null;
  setActualPay(monthKey, val);
  refreshPaySummary();
});

// ── Category management ───────────────────────
const categoryKind = document.getElementById("categoryKind");
categoryKind.addEventListener("change", renderCategories);

addCatBtn.addEventListener("click", () => {
  const name = newCatInput.value.trim();
  if (!name) return Motion.replay(newCatInput, "shake"), newCatInput.focus();
  const isIncome = categoryKind.value === "income";
  const cats = isIncome ? loadIncomeCategories() : loadCategories();
  if (cats.some((c) => c.toLowerCase() === name.toLowerCase())) {
    Motion.replay(newCatInput, "shake");
    return Motion.toast(`"${name}" is already a category.`, { kind: "warn" });
  }
  cats.push(name);
  isIncome ? saveIncomeCategories(cats) : saveCategories(cats);
  newCatInput.value = "";
  renderCategories();
  const added = categoryList.lastElementChild;
  if (added) { added.classList.add("row-new"); added.scrollIntoView({ block: "nearest", behavior: Motion.reduced() ? "auto" : "smooth" }); }
  Motion.toast(`Added "${name}"`);
});

newCatInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") { e.preventDefault(); addCatBtn.click(); }
});

categoryList.addEventListener("click", (e) => {
  const btn = e.target.closest(".remove-cat");
  if (!btn) return;
  const catName = btn.dataset.cat;
  Motion.leave(btn.closest("li"), () => {
    if (categoryKind.value === "income") {
      saveIncomeCategories(loadIncomeCategories().filter((c) => c !== catName));
    } else {
      saveCategories(loadCategories().filter((c) => c !== catName));
      const budgets = loadBudgets();
      if (catName in budgets) { delete budgets[catName]; saveBudgets(budgets); }
    }
    renderCategories();
    render();
    Motion.toast(`Removed "${catName}"`);
  });
});

categoryList.addEventListener("change", (e) => {
  const input = e.target.closest(".cat-budget");
  if (!input) return;
  const budgets = loadBudgets();
  const v = parseFloat(input.value);
  if (v > 0) budgets[input.dataset.cat] = Math.round(v * 100) / 100;
  else delete budgets[input.dataset.cat];
  saveBudgets(budgets);
  renderMonthSummary();
  Motion.toast(v > 0 ? `${input.dataset.cat} budget set to ${fmt(v)} a month` : `${input.dataset.cat} budget removed`);
});

// ── Init ──────────────────────────────────────
/** Today's date in the user's own time zone (Fiji is UTC+12, so toISOString() gives yesterday's date every morning). */
function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function thisMonthStr() {
  return todayStr().slice(0, 7);
}

addDate.value = todayStr();
incomeDate.value = todayStr();
summaryMonth.value = thisMonthStr();
savingsDateInput.value = todayStr();
mycashDateInput.value  = todayStr();
mpaisaDateInput.value  = todayStr();
otherBankDateInput.value = todayStr();

// Migrate any existing expenses with category "Savings" to the savings store
(function migrateSavings() {
  const allExp = load();
  const savingsEntries = allExp.filter((e) => e.category === "Savings");
  if (savingsEntries.length > 0) {
    const existing = loadSavings();
    savingsEntries.forEach((e) => {
      existing.push({ id: e.id, description: e.description, amount: e.amount, date: e.date });
    });
    saveSavings(existing);
    save(allExp.filter((e) => e.category !== "Savings"));
  }
  // Also remove "Savings" from saved categories if present
  const cats = loadCategories();
  if (cats.includes("Savings")) {
    saveCategories(cats.filter((c) => c !== "Savings"));
  }
})();

// Store the default lists so they can be synced and edited like any other.
if (!localStorage.getItem(CAT_KEY)) saveCategories(DEFAULT_CATS.slice());
if (!localStorage.getItem(INCOME_CAT_KEY)) saveIncomeCategories(DEFAULT_INCOME_CATS.slice());

renderCategories();

// Restore saved income settings into form
// Older saves kept a single actualPay; move it to this month.
(function migrateActualPay() {
  const raw = readIncomeSettings();
  if (raw.actualPay) {
    if (!getActualPay(thisMonthStr())) setActualPay(thisMonthStr(), raw.actualPay);
    delete raw.actualPay;
    localStorage.setItem(INCOME_KEY, JSON.stringify(raw));
  }
})();
fillPayForm();
// Restore current month's actual pay into the form field
const _curActual = getActualPay(thisMonthStr());
if (_curActual) actualPayInput.value = _curActual;

// ── PDF export ────────────────────────────────
document.getElementById("exportPDF").addEventListener("click", () => {
  const btn = document.getElementById("exportPDF");
  const origText = btn.innerHTML;
  btn.innerHTML = '⏳ Generating…';
  btn.disabled = true;

  try {
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const mx = 14;  // margin x
    let y = 14;     // running y cursor

    // ── Colours ──
    const dark   = [15, 23, 42];    // slate-900
    const mid    = [30, 41, 59];    // slate-800
    const light  = [51, 65, 85];    // slate-700
    const white  = [241, 245, 249]; // slate-100
    const brand  = [56, 189, 248];  // sky-400
    const green  = [52, 211, 153];  // emerald-400
    const red    = [248, 113, 113]; // rose-400
    const amber  = [251, 191, 36];  // amber-400
    const violet = [167, 139, 250]; // violet-400

    // ── Helpers ──
    const $  = (n) => fmt(n);
    const rr = (c) => pdf.setTextColor(c[0], c[1], c[2]);
    const sectionTitle = (text) => {
      if (y > pageH - 25) { pdf.addPage(); y = 14; }
      pdf.setFillColor(mid[0], mid[1], mid[2]);
      pdf.roundedRect(mx, y, pageW - mx * 2, 8, 2, 2, "F");
      pdf.setFontSize(11); pdf.setFont("helvetica", "bold"); rr(brand);
      pdf.text(text, mx + 3, y + 5.5);
      y += 12;
    };

    // ── Header ──
    pdf.setFillColor(dark[0], dark[1], dark[2]);
    pdf.rect(0, 0, pageW, 28, "F");
    pdf.setFillColor(brand[0], brand[1], brand[2]);
    pdf.rect(0, 27, pageW, 1, "F");
    pdf.setFontSize(18); pdf.setFont("helvetica", "bold"); rr(white);
    pdf.text("Expense Report", mx, 13);
    pdf.setFontSize(9); pdf.setFont("helvetica", "normal"); rr([148, 163, 184]);
    pdf.text("Generated " + new Date().toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" }), mx, 20);
    const allExp = load().filter((e) => e.category !== "Savings");
    const gTotal = allExp.reduce((s, e) => Finance.currency(s).add(e.amount).value, 0);
    const allSav = loadSavings();
    const sTotal = allSav.reduce((s, e) => Finance.currency(s).add(e.amount).value, 0);
    pdf.setFontSize(11); rr(white); pdf.setFont("helvetica", "bold");
    pdf.text("Total Expenses: " + $(gTotal), pageW - mx, 13, { align: "right" });
    pdf.setFontSize(9); rr(green);
    pdf.text("Total Savings: " + $(sTotal), pageW - mx, 20, { align: "right" });
    y = 34;

    // ══════════════════════════════════════════
    // 1. EXPENSES TABLE
    // ══════════════════════════════════════════
    sectionTitle("Expenses");
    const expRows = allExp
      .sort((a, b) => (b.date > a.date ? 1 : -1))
      .map((e) => [e.date, e.description, e.category, $(e.amount)]);

    if (expRows.length) {
      pdf.autoTable({
        startY: y,
        margin: { left: mx, right: mx },
        head: [["Date", "Description", "Category", "Amount"]],
        body: expRows,
        theme: "plain",
        styles:     { fontSize: 8, cellPadding: 2.5, textColor: white, fillColor: dark },
        headStyles: { fillColor: mid, textColor: brand, fontStyle: "bold", fontSize: 8.5 },
        alternateRowStyles: { fillColor: [20, 30, 48] },
        columnStyles: { 3: { halign: "right" } },
        didDrawPage: (data) => { y = data.cursor.y + 6; },
      });
      y = pdf.lastAutoTable.finalY + 6;
    } else {
      pdf.setFontSize(8); rr([148, 163, 184]);
      pdf.text("No expenses recorded.", mx, y); y += 8;
    }

    // ══════════════════════════════════════════
    // 1b. SAVINGS TABLE
    // ══════════════════════════════════════════
    sectionTitle("Savings");
    const savRows = allSav
      .sort((a, b) => (b.date > a.date ? 1 : -1))
      .map((e) => [e.date, e.description, $(e.amount)]);

    if (savRows.length) {
      pdf.autoTable({
        startY: y,
        margin: { left: mx, right: mx },
        head: [["Date", "Description", "Amount"]],
        body: savRows,
        theme: "plain",
        styles:     { fontSize: 8, cellPadding: 2.5, textColor: white, fillColor: dark },
        headStyles: { fillColor: mid, textColor: green, fontStyle: "bold", fontSize: 8.5 },
        alternateRowStyles: { fillColor: [20, 30, 48] },
        columnStyles: { 2: { halign: "right", textColor: green } },
        didDrawPage: (data) => { y = data.cursor.y + 6; },
      });
      y = pdf.lastAutoTable.finalY + 6;
    } else {
      pdf.setFontSize(8); rr([148, 163, 184]);
      pdf.text("No savings recorded.", mx, y); y += 8;
    }

    // ══════════════════════════════════════════
    // 1c. ACCOUNT BALANCES (MyCash, M-PAiSA, Other Banks)
    // ══════════════════════════════════════════
    const acctSections = [
      { key: MYCASH_KEY,    label: "MyCash",      color: violet },
      { key: MPAISA_KEY,    label: "M-PAiSA",     color: amber },
      { key: OTHERBANK_KEY, label: "Other Banks",  color: [34, 211, 238] }, // cyan-400
    ];

    acctSections.forEach(({ key, label, color }) => {
      const rows = loadAccount(key)
        .sort((a, b) => (b.date > a.date ? 1 : -1))
        .map((e) => [e.date, e.description, $(e.amount)]);
      const total = loadAccount(key).reduce((s, e) => Finance.currency(s).add(e.amount).value, 0);
      if (rows.length) {
        sectionTitle(label + "  —  Balance: " + $(total));
        pdf.autoTable({
          startY: y,
          margin: { left: mx, right: mx },
          head: [["Date", "Description", "Amount"]],
          body: rows,
          theme: "plain",
          styles:     { fontSize: 8, cellPadding: 2.5, textColor: white, fillColor: dark },
          headStyles: { fillColor: mid, textColor: color, fontStyle: "bold", fontSize: 8.5 },
          alternateRowStyles: { fillColor: [20, 30, 48] },
          columnStyles: { 2: { halign: "right", textColor: color } },
          didDrawPage: (data) => { y = data.cursor.y + 6; },
        });
        y = pdf.lastAutoTable.finalY + 6;
      }
    });

    // ══════════════════════════════════════════
    // 2. PAY SUMMARY
    // ══════════════════════════════════════════
    const income = loadIncome();
    if (income && allExp.length) {
      sectionTitle("Pay Summary");
      const { period } = income;
      const pay = Finance.payPeriod(income);
      const curKey = thisMonthStr();
      const actual = getActualPay(curKey);
      const bd = Finance.monthlyBreakdown({
        settings: income, family: loadFamily(), incomeEntries: loadIncomeEntries(),
        expenses: allExp, actualPayMap: loadActualPayMap(),
      });
      const cm = bd.rows[0];
      const savedCm = Finance.sum(allSav.filter((e) => (e.date || "").startsWith(curKey)));
      const balance = Finance.currency(cm.leftOver).subtract(savedCm).value;
      const pc = (v) => { const p = Finance.pct(v, cm.totalIncome); return p == null ? "" : ` (${p}%)`; };

      const payRows = [
        ["Daily Pay",          $(pay.daily)],
        ["Gross Pay (" + (period === "fortnightly" ? "Fortnightly" : "Weekly") + ")", $(pay.gross)],
        ["FNPF 8%",            "-" + $(pay.fnpf)],
        ["Net Pay (Expected)", $(pay.net)],
      ];
      if (actual != null && actual > 0) {
        const diff = Finance.currency(actual).subtract(pay.net).value;
        payRows.push(["Net Pay Received", $(actual)]);
        payRows.push(["Difference", (diff >= 0 ? "+" : "") + $(diff)]);
      }
      payRows.push(["Income This Month", $(cm.totalIncome)]);
      payRows.push(["Spent This Month", "-" + $(cm.totalExp) + pc(cm.totalExp)]);
      cm.allocations.forEach((al) => payRows.push(["Set aside: " + al.who + " (" + al.pct + "%)", "-" + $(al.amount)]));
      payRows.push(["Saved This Month", "-" + $(savedCm) + pc(savedCm)]);
      payRows.push(["Left This Month", $(balance) + pc(balance)]);

      pdf.autoTable({
        startY: y,
        margin: { left: mx, right: mx },
        body: payRows,
        theme: "plain",
        styles:     { fontSize: 8.5, cellPadding: 2.5, textColor: white, fillColor: dark },
        alternateRowStyles: { fillColor: [20, 30, 48] },
        columnStyles: {
          0: { fontStyle: "bold", cellWidth: 60 },
          1: { halign: "right" },
        },
        didDrawCell: (data) => {
          if (data.column.index === 1 && data.section === "body") {
            const label = payRows[data.row.index][0];
            if (label.includes("FNPF") || label.startsWith("Spent") || label.startsWith("Saved") || label.startsWith("Set aside"))
              data.cell.styles.textColor = red;
            else if (label.includes("Net Pay") || label === "Daily Pay" || label.startsWith("Income"))
              data.cell.styles.textColor = green;
            else if (label === "Left This Month")
              data.cell.styles.textColor = balance >= 0 ? green : red;
          }
        },
      });
      y = pdf.lastAutoTable.finalY + 6;

      // ══════════════════════════════════════════
      // 3. MONTHLY BREAKDOWN
      // ══════════════════════════════════════════
      sectionTitle("Monthly Breakdown (next 12 months)");

      // Switch to landscape for the wide breakdown table
      pdf.addPage("a4", "landscape");
      const lPageW = pdf.internal.pageSize.getWidth();
      y = 14;
      pdf.setFillColor(mid[0], mid[1], mid[2]);
      pdf.roundedRect(mx, y, lPageW - mx * 2, 8, 2, 2, "F");
      pdf.setFontSize(11); pdf.setFont("helvetica", "bold"); rr(brand);
      pdf.text("Monthly Breakdown (next 12 months)", mx + 3, y + 5.5);
      y += 12;

      const catList = bd.catList;
      const fam = bd.household;
      const breakHead = ["Month", "Net Pay / Period", "Gross Pay", "FNPF 8%", "Net Pay", "Other Income",
        ...(fam.partnerWorking ? ["Partner Pay"] : []), "Total In", ...catList, "Total Exp.",
        ...(fam.shares.length ? ["Family Set Aside"] : []), "Left Over", "Cumulative"];
      const breakRows = bd.rows.map((r) => [
        r.label + (r.estimated ? " (est.)" : ""),
        r.payOverride != null ? $(r.payOverride) : "—",
        $(r.gross), "-" + $(r.fnpf), $(r.netPay), r.otherIncome ? $(r.otherIncome) : "—",
        ...(fam.partnerWorking ? [$(r.partnerPay)] : []),
        $(r.totalIncome),
        ...catList.map((c) => (r.cats[c] > 0 ? "-" + $(r.cats[c]) : "—")),
        "-" + $(r.totalExp) + (r.spentPct != null ? " (" + r.spentPct + "%)" : ""),
        ...(fam.shares.length ? ["-" + $(r.setAside)] : []),
        $(r.leftOver) + (r.leftPct != null ? " (" + r.leftPct + "%)" : ""),
        $(r.cumulative),
      ]);
      const T = bd.totals;
      breakRows.push([
        "12 months", "", $(T.gross), "-" + $(T.fnpf), $(T.netPay), T.otherIncome ? $(T.otherIncome) : "—",
        ...(fam.partnerWorking ? [$(T.partnerPay)] : []), $(T.totalIncome),
        ...catList.map((c) => (T.cats[c] > 0 ? "-" + $(T.cats[c]) : "—")),
        "-" + $(T.totalExp), ...(fam.shares.length ? ["-" + $(T.setAside)] : []), $(T.leftOver), "",
      ]);

      pdf.autoTable({
        startY: y,
        margin: { left: mx, right: mx },
        head: [breakHead],
        body: breakRows,
        theme: "plain",
        styles:     { fontSize: 7, cellPadding: 2, textColor: white, fillColor: dark, overflow: "linebreak" },
        headStyles: { fillColor: mid, textColor: brand, fontStyle: "bold", fontSize: 7.5 },
        alternateRowStyles: { fillColor: [20, 30, 48] },
        columnStyles: (() => {
          const cs = { 0: { fontStyle: "bold", cellWidth: 28 } };
          for (let i = 1; i < breakHead.length; i++) cs[i] = { halign: "right" };
          return cs;
        })(),
        didDrawCell: (data) => {
          if (data.section !== "body" || data.column.index === 0) return;
          const ci = data.column.index;
          const hdr = breakHead[ci];
          if (hdr === "Gross Pay" || hdr === "Net Pay" || hdr === "Total In") data.cell.styles.textColor = green;
          else if (hdr === "FNPF 8%" || hdr === "Total Exp.") data.cell.styles.textColor = red;
          else if (hdr === "Net Pay / Period" || hdr === "Family Set Aside") data.cell.styles.textColor = violet;
          else if (hdr === "Left Over" || hdr === "Cumulative") {
            const raw = parseFloat(data.cell.text[0].replace(/[^\d.-]/g, ""));
            data.cell.styles.textColor = raw >= 0 ? brand : red;
          }
          else if (catList.includes(hdr)) data.cell.styles.textColor = amber;
        },
      });
      y = pdf.lastAutoTable.finalY + 6;
    }

    // ══════════════════════════════════════════
    // 4. CHARTS (category + spending over time)
    // ══════════════════════════════════════════
    const chartIds = [
      { id: "catChart",     title: "By Category" },
      { id: "dayChart",     title: "Spending Over Time" },
      { id: "savingsChart", title: "Savings Growth" },
    ];

    // New portrait page for charts
    pdf.addPage("a4", "portrait");
    const cPageW = pdf.internal.pageSize.getWidth();
    const cPageH = pdf.internal.pageSize.getHeight();
    y = 14;
    pdf.setFillColor(mid[0], mid[1], mid[2]);
    pdf.roundedRect(mx, y, cPageW - mx * 2, 8, 2, 2, "F");
    pdf.setFontSize(11); pdf.setFont("helvetica", "bold"); rr(brand);
    pdf.text("Charts", mx + 3, y + 5.5);
    y += 14;

    for (const ch of chartIds) {
      const canvas = document.getElementById(ch.id);
      if (!canvas || !canvas.getContext) continue;
      const imgData = canvas.toDataURL("image/png", 1.0);
      const imgW = cPageW - mx * 2;
      const imgH = (canvas.height / canvas.width) * imgW;

      if (y + imgH + 12 > cPageH - 10) { pdf.addPage(); y = 14; }

      pdf.setFontSize(9); pdf.setFont("helvetica", "bold"); rr(white);
      pdf.text(ch.title, mx, y + 3);
      y += 6;
      // Dark background behind chart
      pdf.setFillColor(dark[0], dark[1], dark[2]);
      pdf.roundedRect(mx, y, imgW, imgH, 2, 2, "F");
      pdf.addImage(imgData, "PNG", mx, y, imgW, imgH);
      y += imgH + 10;
    }

    // ── Footer on each page ──
    const totalPages = pdf.internal.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
      pdf.setPage(p);
      const pw = pdf.internal.pageSize.getWidth();
      const ph = pdf.internal.pageSize.getHeight();
      pdf.setFontSize(7); pdf.setFont("helvetica", "normal"); rr([100, 116, 139]);
      pdf.text("Expense Tracker · Page " + p + " of " + totalPages, pw / 2, ph - 6, { align: "center" });
    }

    const dateStr = todayStr();
    pdf.save(`expense-report-${dateStr}.pdf`);
  } catch (err) {
    console.error("PDF generation failed:", err);
    alert("Failed to generate PDF. See console for details.");
  } finally {
    btn.innerHTML = origText;
    btn.disabled = false;
  }
});

render();

/** Re-read everything from storage and redraw (used after cloud sync pulls data). */
window.refreshAll = function () {
  renderCategories();
  fillPayForm();
  const curActual = getActualPay(thisMonthStr());
  actualPayInput.value = curActual || "";
  render();
};
