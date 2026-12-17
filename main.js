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
const hoursPerDay    = document.getElementById("hoursPerDay");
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
  const gSum = all.reduce((s, e) => s + e.amount, 0);
  const fSum = filtered.reduce((s, e) => s + e.amount, 0);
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
        <td class="px-4 py-2.5">${escHtml(e.description)}
          <span class="sm:hidden block text-xs text-slate-400">${escHtml(e.category)} · ${fmtDate(e.date)}</span></td>
        <td class="px-4 py-2.5 hidden sm:table-cell"><span class="chip">${escHtml(e.category)}</span></td>
        <td class="px-4 py-2.5 text-right money font-semibold whitespace-nowrap">${fmt(e.amount)}</td>
        <td class="px-2 py-2.5 text-right">${delBtn("del-btn", "data-id", e.id)}</td>
      </tr>`
      )
      .join("");
    Motion.revealNew(expenseBody);
  }

  renderCharts(filtered);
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
  Motion.money(incomeTotalEl, all.reduce((s, e) => s + e.amount, 0), fmt);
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
      <td class="px-4 py-2.5">${escHtml(e.description)}
        <span class="sm:hidden block text-xs text-slate-400">${escHtml(e.category || "")} · ${fmtDate(e.date)}</span></td>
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

// ── Monthly summary + category budgets ────────
function renderMonthSummary() {
  const month = summaryMonth.value || thisMonthStr();
  const inMonth = (e) => e.date && e.date.slice(0, 7) === month;

  const income   = loadIncomeEntries().filter(inMonth).reduce((s, e) => s + e.amount, 0);
  const expenses = load().filter((e) => e.category !== "Savings" && inMonth(e));
  const spent    = expenses.reduce((s, e) => s + e.amount, 0);
  const saved    = loadSavings().filter(inMonth).reduce((s, e) => s + e.amount, 0);
  const left     = income - spent - saved;

  Motion.money(document.getElementById("sumIncome"), income, fmt);
  Motion.money(document.getElementById("sumExpenses"), spent, fmt);
  Motion.money(document.getElementById("sumSavings"), saved, fmt);
  const leftEl = document.getElementById("sumLeft");
  Motion.money(leftEl, left, fmt);
  leftEl.classList.toggle("text-rose-200", left < 0);

  // Hero meter: share of this month's money still free to spend.
  const meter = document.getElementById("leftMeter");
  const note  = document.getElementById("leftNote");
  if (meter && note) {
    const pctLeft = income > 0 ? Math.max(0, Math.min(100, (left / income) * 100)) : 0;
    requestAnimationFrame(() => (meter.style.width = pctLeft.toFixed(1) + "%"));
    note.textContent = income <= 0
      ? "Add your pay under Income to see what's left."
      : left < 0
        ? `You've gone ${fmt(-left)} over what came in this month.`
        : `${Math.round(pctLeft)}% of ${fmt(income)} still free to spend.`;
  }

  // Budgets
  const budgets = loadBudgets();
  const byCat = {};
  expenses.forEach((e) => (byCat[e.category] = (byCat[e.category] || 0) + e.amount));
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
      <div>
        <div class="flex justify-between gap-2 text-sm mb-1.5">
          <span class="font-medium">${escHtml(c)}</span>
          <span class="money text-xs ${over ? "text-rose-400 font-semibold" : "text-slate-400"}">${fmt(used)} of ${fmt(limit)} · ${note}</span>
        </div>
        <div class="bar-track ${over ? "bar-over" : ""}" role="progressbar" aria-label="${escHtml(c)} budget used"
          aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}">
          <div class="bar-fill ${bar}" data-key="${escHtml(month + "|" + c)}" data-pct="${pct}"></div>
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
  const total = all.reduce((s, e) => s + e.amount, 0);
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
  const total = all.reduce((s, e) => s + e.amount, 0);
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

/** Colours for charts, read from the active theme's CSS variables. */
function chartTheme() {
  const css = getComputedStyle(document.documentElement);
  const c = (name, a = 1) => {
    const v = css.getPropertyValue("--" + name).trim().split(/\s+/).join(",");
    return a < 1 ? `rgba(${v},${a})` : `rgb(${v})`;
  };
  return {
    palette: ["emerald-500", "rose-500", "amber-500", "sky-400", "violet-500", "cyan-500", "rose-300", "emerald-300"].map((n) => c(n)),
    line: c("emerald-500"),
    lineFill: c("emerald-500", 0.15),
    accent: c("amber-500"),
    accentFill: c("amber-500", 0.35),
    tick: c("slate-400"),
    grid: c("slate-700", 0.6),
    legend: c("slate-300"),
    card: c("slate-900"),
  };
}
/** Shared Chart.js options: theme colours and motion that respects reduced-motion. */
function chartBase(t) {
  return {
    maintainAspectRatio: false,
    animation: Motion.reduced() ? false : { duration: 800, easing: "easeOutQuart" },
    plugins: { legend: { labels: { color: t.legend, boxWidth: 12, padding: 12, usePointStyle: true } } },
  };
}

function renderCharts(data) {
  // ── Category pie chart ──
  const catMap = {};
  data.forEach((e) => {
    catMap[e.category] = (catMap[e.category] || 0) + e.amount;
  });
  const catLabels = Object.keys(catMap);
  const catValues = Object.values(catMap);

  const t = chartTheme();
  if (catChart) catChart.destroy();
  catChart = new Chart(document.getElementById("catChart"), {
    type: "doughnut",
    data: {
      labels: catLabels,
      datasets: [{
        data: catValues,
        backgroundColor: catLabels.map((_, i) => t.palette[i % t.palette.length]),
        borderColor: t.card,
        borderWidth: 3,
        hoverOffset: 8,
      }],
    },
    options: {
      ...chartBase(t),
      cutout: "62%",
      animation: Motion.reduced() ? false : { animateRotate: true, animateScale: true, duration: 900, easing: "easeOutQuart" },
    },
  });

  // ── Spending-over-time line chart ──
  const dayMap = {};
  data.forEach((e) => {
    dayMap[e.date] = (dayMap[e.date] || 0) + e.amount;
  });
  const dayLabels = Object.keys(dayMap).sort();
  const dayValues = dayLabels.map((d) => dayMap[d]);

  if (dayChart) dayChart.destroy();
  dayChart = new Chart(document.getElementById("dayChart"), {
    type: "line",
    data: {
      labels: dayLabels.map(fmtDate),
      datasets: [{
        label: "Spent",
        data: dayValues,
        borderColor: t.line,
        backgroundColor: t.lineFill,
        fill: true,
        tension: 0.35,
        pointRadius: 3,
        pointHoverRadius: 6,
        pointBackgroundColor: t.line,
      }],
    },
    options: {
      ...chartBase(t),
      plugins: { legend: { display: false } },
      scales: {
        x: { ticks: { color: t.tick }, grid: { display: false } },
        y: {
          beginAtZero: true,
          ticks: { color: t.tick, callback: (v) => "FJ$" + v },
          grid: { color: t.grid },
        },
      },
    },
  });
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

function saveIncome(rate, hours, period) {
  localStorage.setItem(INCOME_KEY, JSON.stringify({ rate, hours, period }));
}

function loadIncome() {
  const stored = localStorage.getItem(INCOME_KEY);
  return stored ? JSON.parse(stored) : null;
}

incomeForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const rate  = parseFloat(hourlyRate.value);
  const hours = parseFloat(hoursPerDay.value);
  const period = payPeriod.value;
  const actual = actualPayInput.value ? parseFloat(actualPayInput.value) : null;

  if (!rate || !hours)
    return Motion.invalid(incomeForm, [!rate && hourlyRate, !hours && hoursPerDay]);

  saveIncome(rate, hours, period);
  // Save actual pay for the current month only
  const curKey = thisMonthStr();
  setActualPay(curKey, actual);
  refreshPaySummary();
  Motion.success(incomeForm);
  if (paySummary.classList.contains("hidden")) {
    Motion.toast("Pay saved. Add an expense or savings to see your summary.");
  } else {
    Motion.replay(paySummary, "enter");
  }
});

/** Recalculate and render the pay summary + savings projection using saved income & current expenses */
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
  const now   = new Date();
  const daily = rate * hours;
  const days  = period === "fortnightly" ? 10 : 5;
  const expectedGross = daily * days;
  const expectedDeduction = expectedGross * 0.08;
  const expectedTakeHome  = expectedGross - expectedDeduction;

  // Check for a per-month actual pay override for the current month
  const curMonthKey = thisMonthStr();
  const actualPay = getActualPay(curMonthKey);

  // Use actual pay for balance/savings if provided, otherwise expected
  const effectivePay = (actualPay != null && actualPay > 0) ? actualPay : expectedTakeHome;

  const monthlyIncome = period === "fortnightly"
    ? effectivePay * (52 / 12 / 2)
    : effectivePay * (52 / 12);

  const totalExpenses = allExpenses.reduce((s, e) => s + e.amount, 0);
  const totalSaved    = allSavings.reduce((s, e) => s + e.amount, 0);

  const curMonthPx = thisMonthStr();
  const curMonthExpenses = allExpenses
    .filter((e) => e.date.startsWith(curMonthPx))
    .reduce((s, e) => s + e.amount, 0);

  const balance = effectivePay - totalExpenses - totalSaved;

  // ── Populate Pay Summary ──
  payDaily.textContent     = fmt(daily);
  payPeriodLbl.textContent = period === "fortnightly" ? "Gross Pay (Fortnightly)" : "Gross Pay (Weekly)";
  payTotalEl.textContent   = fmt(expectedGross);
  payDeduction.textContent = fmt(expectedDeduction);
  payTakeHome.textContent  = fmt(expectedTakeHome);

  // ── Actual pay comparison ──
  if (actualPay != null && actualPay > 0) {
    const diff = actualPay - expectedTakeHome;
    const expectedHrs = hours * days;
    // Actual pay already has 8% deducted, so divide by raw rate to get actual hours
    const actualHrs = actualPay / rate;
    // Expected take-home hours (what expectedTakeHome buys at raw rate)
    const expectedTHHrs = expectedTakeHome / rate;
    const hrsDiff = actualHrs - expectedTHHrs;

    payActualEl.textContent = fmt(actualPay);

    payDiffEl.textContent = (diff >= 0 ? "+" : "") + fmt(diff);
    payDiffEl.className = diff >= 0
      ? "font-semibold text-emerald-400 text-base"
      : "font-semibold text-rose-400 text-base";

    expectedHrsEl.textContent = expectedTHHrs.toFixed(1) + " hrs";
    actualHrsEl.textContent   = actualHrs.toFixed(1) + " hrs";

    if (Math.abs(hrsDiff) < 0.05) {
      hoursLabelEl.textContent = "Status";
      hoursDiffEl.textContent  = "On Target ✓";
      hoursDiffEl.className    = "font-semibold text-emerald-400 text-base";
    } else if (hrsDiff > 0) {
      hoursLabelEl.textContent = "Overtime";
      hoursDiffEl.textContent  = "+" + hrsDiff.toFixed(1) + " hrs";
      hoursDiffEl.className    = "font-semibold text-emerald-400 text-base";
    } else {
      hoursLabelEl.textContent = "Missing Hours";
      hoursDiffEl.textContent  = hrsDiff.toFixed(1) + " hrs";
      hoursDiffEl.className    = "font-semibold text-rose-400 text-base";
    }

    actualPaySec.classList.remove("hidden");
  } else {
    actualPaySec.classList.add("hidden");
  }

  payExpenses.textContent  = fmt(totalExpenses);
  // Show savings in pay summary
  const paySavingsEl = document.getElementById("paySavings");
  if (paySavingsEl) paySavingsEl.textContent = fmt(totalSaved);
  payBalance.textContent   = fmt(balance);
  payBalance.className     = balance >= 0
    ? "font-semibold text-emerald-400 text-base"
    : "font-semibold text-rose-400 text-base";

  paySummary.classList.remove("hidden");
  renderSavingsProjection(curMonthExpenses, allExpenses);
}

// ── Savings projection ────────────────────────
const MONTH_NAMES = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

function renderSavingsProjection(curMonthExpenses, allExpenses) {
  // allExpenses already has Savings filtered out from refreshPaySummary
  const now       = new Date();
  const curMonth  = now.getMonth();
  const curYear   = now.getFullYear();
  const income    = loadIncome();
  if (!income) return;

  const { rate, hours, period } = income;
  const dailyPay   = rate * hours;
  const periodDays = period === "fortnightly" ? 10 : 5;
  const expectedGross = dailyPay * periodDays;
  const expectedDed   = expectedGross * 0.08;
  const expectedNet   = expectedGross - expectedDed;
  const monthlyConvert = period === "fortnightly" ? (52 / 12 / 2) : (52 / 12);

  // Expected monthly values (default for months with no override)
  const expMonthlyGross = expectedGross * monthlyConvert;
  const expMonthlyDed   = expMonthlyGross * 0.08;
  const expMonthlyNet   = expMonthlyGross - expMonthlyDed;

  // Load per-month actual pay overrides
  const actualPayMap = loadActualPayMap();

  // Build a map of monthly expenses by category
  const monthCatMap = {};  // { "2026-02": { Food: 120, Transport: 50 } }
  const allCats = new Set();
  allExpenses.forEach((e) => {
    const key = e.date.slice(0, 7);
    if (!monthCatMap[key]) monthCatMap[key] = {};
    monthCatMap[key][e.category] = (monthCatMap[key][e.category] || 0) + e.amount;
    allCats.add(e.category);
  });
  const catList = [...allCats].sort();

  // Monthly total expense map
  const monthExpMap = {};
  allExpenses.forEach((e) => {
    const key = e.date.slice(0, 7);
    monthExpMap[key] = (monthExpMap[key] || 0) + e.amount;
  });

  // Average expense per category for future projection
  const recordedKeys = Object.keys(monthExpMap);
  const avgCatExp = {};
  catList.forEach((cat) => {
    let total = 0;
    recordedKeys.forEach((k) => {
      total += (monthCatMap[k] && monthCatMap[k][cat]) || 0;
    });
    avgCatExp[cat] = recordedKeys.length ? total / recordedKeys.length : 0;
  });
  const avgTotalExp = recordedKeys.length
    ? recordedKeys.reduce((s, k) => s + monthExpMap[k], 0) / recordedKeys.length
    : curMonthExpenses;

  // Build table header
  const savingsHead = document.getElementById("savingsHead");
  savingsHead.innerHTML = `
    <tr>
      <th class="text-left px-3 py-2 sticky left-0 bg-slate-800/90 z-10">Month</th>
      <th class="text-right px-3 py-2 text-violet-300">Net Pay</th>
      <th class="text-right px-3 py-2 text-emerald-300">Gross Pay</th>
      <th class="text-right px-3 py-2 text-rose-300">FNPF 8%</th>
      <th class="text-right px-3 py-2 text-emerald-300">Net Income</th>
      ${catList.map((c) => `<th class="text-right px-3 py-2 text-amber-300">${escHtml(c)}</th>`).join("")}
      <th class="text-right px-3 py-2 text-rose-300">Total Exp.</th>
      <th class="text-right px-3 py-2 text-sky-300">Saved</th>
      <th class="text-right px-3 py-2 text-sky-300">Cumulative</th>
    </tr>`;

  // Build rows
  const labels = [];
  const savedArr = [];
  const cumulArr = [];
  let cumulative = 0;
  let rowsHtml = "";

  for (let m = curMonth; m <= 11; m++) {
    const key = `${curYear}-${String(m + 1).padStart(2, "0")}`;
    const isCurrent = m === curMonth;
    const hasData   = monthExpMap[key] != null;

    // Compute this month's income (check for actual pay override)
    const mActual = actualPayMap[key];
    let monthlyGrossDisplay, monthlyDedDisplay, monthlyNetDisplay;
    if (mActual != null && mActual > 0) {
      // Actual pay is net (after 8%), convert to period then to monthly
      monthlyNetDisplay   = mActual * monthlyConvert;
      monthlyGrossDisplay = monthlyNetDisplay / 0.92;
      monthlyDedDisplay   = monthlyGrossDisplay * 0.08;
    } else {
      monthlyGrossDisplay = expMonthlyGross;
      monthlyDedDisplay   = expMonthlyDed;
      monthlyNetDisplay   = expMonthlyNet;
    }

    // Per-category expenses
    const catCells = catList.map((cat) => {
      let val;
      if (isCurrent || hasData) {
        val = (monthCatMap[key] && monthCatMap[key][cat]) || 0;
      } else {
        val = avgCatExp[cat];
      }
      return { cat, val };
    });

    const totalExp = isCurrent
      ? curMonthExpenses
      : (hasData ? monthExpMap[key] : avgTotalExp);
    const saved = monthlyNetDisplay - totalExp;
    cumulative += saved;

    labels.push(MONTH_NAMES[m]);
    savedArr.push(Math.round(saved * 100) / 100);
    cumulArr.push(Math.round(cumulative * 100) / 100);

    const isProjected = !isCurrent && !hasData;

    rowsHtml += `
    <tr class="border-t border-slate-700 ${isProjected ? 'text-slate-400 italic' : ''}">
      <td class="px-3 py-2 font-medium sticky left-0 bg-slate-900/90 z-10">
        ${MONTH_NAMES[m]} ${curYear}
        ${isProjected ? '<span class="text-xs text-slate-500 not-italic ml-1">(est.)</span>' : ''}
      </td>
      <td class="px-3 py-2 text-right">
        <input type="number" step="0.01" min="0" data-month="${key}"
          class="actual-pay-input w-20 text-right rounded bg-slate-800 border border-slate-600 px-1 py-0.5 text-xs text-violet-300"
          placeholder="—" value="${mActual != null ? mActual : ''}" />
      </td>
      <td class="px-3 py-2 text-right text-emerald-300">${fmt(monthlyGrossDisplay)}</td>
      <td class="px-3 py-2 text-right text-rose-300">-${fmt(monthlyDedDisplay)}</td>
      <td class="px-3 py-2 text-right font-semibold text-emerald-400">${fmt(monthlyNetDisplay)}</td>
      ${catCells.map((c) =>
        `<td class="px-3 py-2 text-right ${c.val > 0 ? 'text-amber-300' : 'text-slate-600'}">${c.val > 0 ? '-' + fmt(c.val) : '—'}</td>`
      ).join("")}
      <td class="px-3 py-2 text-right font-semibold text-rose-400">-${fmt(totalExp)}</td>
      <td class="px-3 py-2 text-right font-semibold ${saved >= 0 ? 'text-sky-400' : 'text-rose-400'}">${fmt(saved)}</td>
      <td class="px-3 py-2 text-right font-bold ${cumulative >= 0 ? 'text-sky-300' : 'text-rose-400'}">${fmt(cumulative)}</td>
    </tr>`;
  }

  savingsBody.innerHTML = rowsHtml;
  savingsProj.classList.remove("hidden");

  // Render Savings Growth chart from the actual savings table data
  renderSavingsChart();
}

let savingsChart = null;

function renderSavingsChart() {
  const entries = loadSavings();
  if (!entries.length) {
    if (savingsChart) { savingsChart.destroy(); savingsChart = null; }
    return;
  }

  // Group savings by month
  const monthMap = {};
  entries.forEach((e) => {
    const key = e.date.slice(0, 7); // "2026-02"
    monthMap[key] = (monthMap[key] || 0) + e.amount;
  });

  const sortedKeys = Object.keys(monthMap).sort();
  const labels = sortedKeys.map((k) => {
    const [y, m] = k.split("-");
    return MONTH_NAMES[parseInt(m, 10) - 1] + " " + y;
  });
  const monthlyArr = sortedKeys.map((k) => Math.round(monthMap[k] * 100) / 100);

  // Cumulative
  const cumulArr = [];
  let cumul = 0;
  monthlyArr.forEach((v) => { cumul += v; cumulArr.push(Math.round(cumul * 100) / 100); });

  const t = chartTheme();
  if (savingsChart) savingsChart.destroy();
  savingsChart = new Chart(document.getElementById("savingsChart"), {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          label: "Monthly Saved",
          data: monthlyArr,
          backgroundColor: t.accentFill,
          borderColor: t.accent,
          borderWidth: 1,
          borderRadius: 6,
          order: 2,
        },
        {
          label: "Cumulative Savings",
          data: cumulArr,
          type: "line",
          borderColor: t.line,
          backgroundColor: t.lineFill,
          fill: true,
          tension: 0.35,
          pointRadius: 3,
          pointBackgroundColor: t.line,
          order: 1,
        },
      ],
    },
    options: {
      ...chartBase(t),
      scales: {
        x: { ticks: { color: t.tick }, grid: { display: false } },
        y: {
          beginAtZero: true,
          ticks: { color: t.tick, callback: (v) => "FJ$" + v },
          grid: { color: t.grid },
        },
      },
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
const _savedIncome = loadIncome();
if (_savedIncome) {
  hourlyRate.value  = _savedIncome.rate;
  hoursPerDay.value = _savedIncome.hours;
  payPeriod.value   = _savedIncome.period;
  // Migrate old single actualPay to per-month if present
  if (_savedIncome.actualPay) {
    const curKey = thisMonthStr();
    if (!getActualPay(curKey)) setActualPay(curKey, _savedIncome.actualPay);
    const migrated = { ..._savedIncome };
    delete migrated.actualPay;
    localStorage.setItem(INCOME_KEY, JSON.stringify(migrated));
  }
}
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
    const gTotal = allExp.reduce((s, e) => s + e.amount, 0);
    const allSav = loadSavings();
    const sTotal = allSav.reduce((s, e) => s + e.amount, 0);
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
      const total = loadAccount(key).reduce((s, e) => s + e.amount, 0);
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
      const { rate, hours, period } = income;
      const daily = rate * hours;
      const days  = period === "fortnightly" ? 10 : 5;
      const gross = daily * days;
      const ded   = gross * 0.08;
      const net   = gross - ded;
      const curKey = thisMonthStr();
      const actual = getActualPay(curKey);
      const effective = (actual != null && actual > 0) ? actual : net;
      const balance   = effective - gTotal - sTotal;

      const payRows = [
        ["Daily Pay",          $(daily)],
        ["Gross Pay (" + (period === "fortnightly" ? "Fortnightly" : "Weekly") + ")", $(gross)],
        ["FNPF 8%",            "-" + $(ded)],
        ["Net Pay (Expected)", $(net)],
      ];
      if (actual != null && actual > 0) {
        payRows.push(["Net Pay Received", $(actual)]);
        payRows.push(["Difference", (actual - net >= 0 ? "+" : "") + $(actual - net)]);
      }
      payRows.push(["Total Expenses", "-" + $(gTotal)]);
      payRows.push(["Total Savings", "-" + $(sTotal)]);
      payRows.push(["Balance Remaining", $(balance)]);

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
            if (label.includes("FNPF") || label.includes("Expenses") || label === "Total Savings")
              data.cell.styles.textColor = red;
            else if (label.includes("Net Pay") || label === "Daily Pay")
              data.cell.styles.textColor = green;
            else if (label === "Balance Remaining")
              data.cell.styles.textColor = balance >= 0 ? green : red;
          }
        },
      });
      y = pdf.lastAutoTable.finalY + 6;

      // ══════════════════════════════════════════
      // 3. MONTHLY BREAKDOWN
      // ══════════════════════════════════════════
      sectionTitle("Monthly Breakdown (till Dec)");

      const now = new Date();
      const curMonth = now.getMonth();
      const curYear  = now.getFullYear();
      const dailyPay = rate * hours;
      const periodDays = period === "fortnightly" ? 10 : 5;
      const eGross = dailyPay * periodDays;
      const monthlyConvert = period === "fortnightly" ? (52 / 12 / 2) : (52 / 12);
      const expMG = eGross * monthlyConvert;
      const expMD = expMG * 0.08;
      const expMN = expMG - expMD;
      const actualPayMap = loadActualPayMap();

      // Build expense data
      const monthCatMap = {}; const allCats = new Set();
      allExp.forEach((e) => { const k = e.date.slice(0, 7); if (!monthCatMap[k]) monthCatMap[k] = {}; monthCatMap[k][e.category] = (monthCatMap[k][e.category] || 0) + e.amount; allCats.add(e.category); });
      const catList = [...allCats].sort();
      const monthExpMap = {};
      allExp.forEach((e) => { const k = e.date.slice(0, 7); monthExpMap[k] = (monthExpMap[k] || 0) + e.amount; });
      const recKeys = Object.keys(monthExpMap);
      const avgCE = {};
      catList.forEach((cat) => { let t = 0; recKeys.forEach((k) => { t += (monthCatMap[k] && monthCatMap[k][cat]) || 0; }); avgCE[cat] = recKeys.length ? t / recKeys.length : 0; });
      const avgTE = recKeys.length ? recKeys.reduce((s, k) => s + monthExpMap[k], 0) / recKeys.length : gTotal;
      const cmExp = allExp.filter((e) => e.date.startsWith(curKey)).reduce((s, e) => s + e.amount, 0);

      // Switch to landscape for the wide breakdown table
      pdf.addPage("a4", "landscape");
      const lPageW = pdf.internal.pageSize.getWidth();
      y = 14;
      pdf.setFillColor(mid[0], mid[1], mid[2]);
      pdf.roundedRect(mx, y, lPageW - mx * 2, 8, 2, 2, "F");
      pdf.setFontSize(11); pdf.setFont("helvetica", "bold"); rr(brand);
      pdf.text("Monthly Breakdown (till Dec)", mx + 3, y + 5.5);
      y += 12;

      const breakHead = ["Month", "Net Pay", "Gross Pay", "FNPF 8%", "Net Income", ...catList, "Total Exp.", "Saved", "Cumulative"];
      const breakRows = [];
      let cumul = 0;
      for (let m = curMonth; m <= 11; m++) {
        const mKey = `${curYear}-${String(m + 1).padStart(2, "0")}`;
        const isCur = m === curMonth; const hasD = monthExpMap[mKey] != null;
        const mAct = actualPayMap[mKey];
        let mG, mD, mN;
        if (mAct != null && mAct > 0) { mN = mAct * monthlyConvert; mG = mN / 0.92; mD = mG * 0.08; }
        else { mG = expMG; mD = expMD; mN = expMN; }
        const tExp = isCur ? cmExp : (hasD ? monthExpMap[mKey] : avgTE);
        const saved = mN - tExp; cumul += saved;
        const catVals = catList.map((cat) => {
          const v = (isCur || hasD) ? ((monthCatMap[mKey] && monthCatMap[mKey][cat]) || 0) : avgCE[cat];
          return v > 0 ? "-" + $(v) : "—";
        });
        const isPrj = !isCur && !hasD;
        breakRows.push([
          MONTH_NAMES[m] + " " + curYear + (isPrj ? " (est.)" : ""),
          mAct != null ? $(mAct) : "—",
          $(mG), "-" + $(mD), $(mN),
          ...catVals,
          "-" + $(tExp), $(saved), $(cumul),
        ]);
      }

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
          if (hdr === "Gross Pay" || hdr === "Net Income") data.cell.styles.textColor = green;
          else if (hdr === "FNPF 8%" || hdr === "Total Exp.") data.cell.styles.textColor = red;
          else if (hdr === "Net Pay") data.cell.styles.textColor = violet;
          else if (hdr === "Saved" || hdr === "Cumulative") {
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
  const inc = loadIncome();
  if (inc) {
    hourlyRate.value  = inc.rate;
    hoursPerDay.value = inc.hours;
    payPeriod.value   = inc.period;
  }
  const curActual = getActualPay(thisMonthStr());
  actualPayInput.value = curActual || "";
  render();
};
