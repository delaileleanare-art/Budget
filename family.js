/* ──────────────────────────────────────────────
   Budget App – family.js
   Family profile (single/married, partner, children),
   % of income set aside for each person, their accounts,
   and planned family transfers (practice mode only).
   Loads after main.js and uses its helpers
   (loadFamily, saveFamily, fmt, escHtml, render…).
   ────────────────────────────────────────────── */
(function () {
  const $ = (id) => document.getElementById(id);
  const card = $("familyCard");
  if (!card) return;

  const partnerBlock = $("partnerBlock");
  const partnerPayBlock = $("partnerPayBlock");
  const kidsList = $("famKids");
  const kidsCount = $("famKidsCount");
  const pctNote = $("famPctNote");
  const summary = $("familySummary");
  const transfersCard = $("transfersCard");
  const planForm = $("planForm");
  const planAmount = $("planAmount");
  const planDate = $("planDate");
  const planPreview = $("planPreview");
  const transferList = $("transferList");

  const newId = () => "kid-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const digits4 = (v) => String(v || "").replace(/\D/g, "").slice(-4);

  let fam = normalise(loadFamily());

  /** Older saves may have a children count but no kids list. */
  function normalise(f) {
    const kids = Array.isArray(f.kids) ? f.kids : [];
    if (!kids.length && f.children > 0) for (let i = 0; i < f.children; i++) kids.push({ id: newId(), name: "", pct: 0 });
    kids.forEach((k) => { if (!k.id) k.id = newId(); });
    return { ...f, kids };
  }

  /** "Your income" the %s apply to: this month's recorded income, else the calculator's monthly estimate. */
  function incomeBase() {
    const month = thisMonthStr();
    const recorded = Finance.sum(loadIncomeEntries().filter((e) => (e.date || "").startsWith(month)));
    if (recorded > 0) return { amount: recorded, note: "of this month's income so far" };
    const s = loadIncome();
    if (s) return { amount: Finance.currency(Finance.payPeriod(s).net).multiply(Finance.periodsPerMonth(s.period)).value, note: "a month, from your pay calculator" };
    return { amount: 0, note: "" };
  }

  function persist() {
    saveFamily(fam);
    render(); // redraws Home and the pay summary with the new household numbers
    paint();
  }

  // ── Draw the form from `fam` ──
  function fill() {
    card.querySelector(`input[name="famStatus"][value="${fam.status === "married" ? "married" : "single"}"]`).checked = true;
    card.querySelector(`input[name="famPartnerWorking"][value="${fam.partnerWorking ? "yes" : "no"}"]`).checked = true;
    $("famPartnerPay").value = fam.partnerPay ?? "";
    $("famPartnerPeriod").value = fam.partnerPeriod || "fortnightly";
    $("famPartnerPct").value = fam.partnerPct || "";
    $("famPartnerAcctType").value = (fam.partnerAccount && fam.partnerAccount.type) || "";
    $("famPartnerAcctLast4").value = (fam.partnerAccount && fam.partnerAccount.last4) || "";
    drawKids();
    paint();
  }

  function acctSelect(k) {
    const t = (k.account && k.account.type) || "";
    return `<select class="field acct-type !py-1.5 text-sm" data-k="acctType" aria-label="Account for ${escHtml(k.name || "child")}">
      <option value="">No account</option>
      ${Object.entries(Transfers.ACCOUNT_TYPES).map(([v, l]) => `<option value="${v}" ${v === t ? "selected" : ""}>${l}</option>`).join("")}
    </select>`;
  }

  function drawKids(newIndex = -1) {
    kidsCount.textContent = fam.kids.length;
    $("famKidsMinus").disabled = fam.kids.length === 0;
    kidsList.innerHTML = fam.kids.map((k, i) => `
      <li class="kid ${i === newIndex ? "row-new" : ""}" data-id="${escHtml(k.id)}">
        <div class="flex items-center gap-2">
          <input class="field !py-1.5 flex-1 text-sm" data-k="name" placeholder="Child ${i + 1}'s name" value="${escHtml(k.name || "")}" aria-label="Child ${i + 1} name" />
          <div class="pct-row">
            <input class="field !py-1.5 text-sm !w-20" data-k="pct" type="number" min="0" max="100" step="1" inputmode="numeric" placeholder="0" value="${k.pct || ""}" aria-label="Percent set aside for child ${i + 1}" />
            <span class="pct-sign">%</span>
          </div>
        </div>
        <div class="mt-2 flex items-center gap-2">
          ${acctSelect(k)}
          <input class="field !py-1.5 !w-24 text-sm money" data-k="last4" maxlength="4" inputmode="numeric" placeholder="Last 4" value="${escHtml((k.account && k.account.last4) || "")}" aria-label="Last 4 digits" />
          <span class="pct-amt money text-sm" data-amt></span>
        </div>
      </li>`).join("");
  }

  // ── Live numbers: amounts per person, % total, header chip, show/hide blocks ──
  function paint() {
    const married = fam.status === "married";
    partnerBlock.hidden = !married;
    partnerPayBlock.hidden = !(married && fam.partnerWorking);

    const home = Finance.household(fam);
    const base = incomeBase();
    const alloc = Finance.familyAllocations(home, base.amount);
    const amountFor = (id) => (alloc.list.find((a) => a.id === id) || {}).amount || 0;

    $("famPartnerAmt").textContent = married && fam.partnerPct > 0 && base.amount ? fmt(amountFor("partner")) : "";
    kidsList.querySelectorAll(".kid").forEach((li, i) => {
      const id = fam.kids[i].id;
      li.querySelector("[data-amt]").textContent = fam.kids[i].pct > 0 && base.amount ? fmt(amountFor(id)) : "";
    });

    const parts = [married ? "Couple" : "Just me"];
    if (home.children) parts.push(`${home.children} ${home.children === 1 ? "child" : "children"}`);
    summary.textContent = parts.join(" + ");

    if (!home.shares.length) {
      pctNote.textContent = "Type a % next to someone to set money aside for them from your income.";
      pctNote.className = "text-xs text-slate-400";
    } else if (home.sharePct > 100) {
      pctNote.textContent = `That adds up to ${home.sharePct}% of your income. It will be scaled down to 100%.`;
      pctNote.className = "text-xs text-rose-400 font-semibold";
    } else {
      pctNote.textContent = base.amount
        ? `${home.sharePct}% set aside: ${fmt(alloc.total)} ${base.note}.`
        : `${home.sharePct}% of your income set aside. Add income or fill in the pay calculator to see amounts.`;
      pctNote.className = "text-xs text-slate-400";
    }

    transfersCard.hidden = !home.shares.length;
    previewPlan();
  }

  // ── Events: status, partner, kids ──
  card.addEventListener("change", (e) => {
    const t = e.target;
    if (t.name === "famStatus") fam.status = t.value;
    else if (t.name === "famPartnerWorking") fam.partnerWorking = t.value === "yes";
    else if (t.id === "famPartnerPeriod") fam.partnerPeriod = t.value;
    else if (t.id === "famPartnerAcctType") fam.partnerAccount = { ...(fam.partnerAccount || {}), type: t.value };
    else if (t.closest(".kid") && t.dataset.k === "acctType") {
      const k = fam.kids.find((x) => x.id === t.closest(".kid").dataset.id);
      k.account = { ...(k.account || {}), type: t.value };
    } else return;
    persist();
    if (t.name === "famStatus") Motion.toast(t.value === "married" ? "Family set to married" : "Family set to single");
  });

  card.addEventListener("input", (e) => {
    const t = e.target;
    if (t.id === "famPartnerPay") fam.partnerPay = t.value === "" ? null : Math.max(0, parseFloat(t.value) || 0);
    else if (t.id === "famPartnerPct") fam.partnerPct = Math.min(100, Math.max(0, parseFloat(t.value) || 0));
    else if (t.id === "famPartnerAcctLast4") { t.value = digits4(t.value); fam.partnerAccount = { ...(fam.partnerAccount || {}), last4: t.value }; }
    else if (t.closest(".kid")) {
      const k = fam.kids.find((x) => x.id === t.closest(".kid").dataset.id);
      if (t.dataset.k === "name") k.name = t.value.slice(0, 40);
      else if (t.dataset.k === "pct") k.pct = Math.min(100, Math.max(0, parseFloat(t.value) || 0));
      else if (t.dataset.k === "last4") { t.value = digits4(t.value); k.account = { ...(k.account || {}), last4: t.value }; }
      else return;
    } else return;
    saveFamily(fam);
    paint();
    clearTimeout(card._t);
    card._t = setTimeout(render, 350); // redraw totals once typing pauses
  });

  $("famKidsPlus").addEventListener("click", () => {
    if (fam.kids.length >= 12) return;
    fam.kids.push({ id: newId(), name: "", pct: 0 });
    saveFamily(fam);
    drawKids(fam.kids.length - 1);
    persist();
    Motion.replay(kidsCount, "bump");
    const last = kidsList.lastElementChild;
    if (last) last.querySelector('[data-k="name"]').focus();
  });
  $("famKidsMinus").addEventListener("click", () => {
    if (!fam.kids.length) return;
    const li = kidsList.lastElementChild;
    Motion.leave(li, () => {
      const removed = fam.kids.pop();
      saveFamily(fam);
      drawKids();
      persist();
      Motion.replay(kidsCount, "bump");
      Motion.toast(`Removed ${removed.name || "a child"}`, {
        action: "Undo",
        onAction: () => { fam.kids.push(removed); saveFamily(fam); drawKids(fam.kids.length - 1); persist(); },
      });
    });
  });

  // ── Planned transfers ──
  function memberAccount(id) {
    if (id === "partner") return fam.partnerAccount || null;
    const k = fam.kids.find((x) => x.id === id);
    return (k && k.account) || null;
  }

  function planAllocations() {
    const pay = parseFloat(planAmount.value) || 0;
    const home = Finance.household(fam);
    const alloc = Finance.familyAllocations(home, pay);
    return { pay, list: alloc.list.map((a) => ({ ...a, memberId: a.id, account: memberAccount(a.id) })), total: alloc.total };
  }

  function previewPlan() {
    if (transfersCard.hidden) return;
    const { pay, list, total } = planAllocations();
    planPreview.textContent = pay > 0
      ? list.map((a) => `${a.who} ${fmt(a.amount)}`).join(" · ") + `  (total ${fmt(total)}, ${Finance.pct(total, pay)}% of this pay)`
      : "";
  }

  function defaultPlanAmount() {
    const wages = loadIncomeEntries().filter((e) => e.category === "Wages / Salary").sort((a, b) => (a.date < b.date ? 1 : -1));
    if (wages[0]) return wages[0].amount;
    const s = loadIncome();
    return s ? Finance.payPeriod(s).net : "";
  }

  planAmount.addEventListener("input", previewPlan);

  planForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const { pay, list } = planAllocations();
    if (!(pay > 0) || !planDate.value) return Motion.invalid(planForm, [!(pay > 0) && planAmount, !planDate.value && planDate]);
    const created = Transfers.planPayday({ date: planDate.value, payAmount: pay, allocations: list });
    Motion.success(planForm);
    Motion.toast(`${created.length} transfer${created.length === 1 ? "" : "s"} planned`);
    drawTransfers(created.map((t) => t.id));
  });

  function drawTransfers(freshIds = []) {
    const all = Transfers.list().slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    if (!all.length) {
      transferList.innerHTML = `<li class="text-sm text-slate-400 py-2">No transfers planned yet.</li>`;
      return;
    }
    transferList.innerHTML = all.slice(0, 30).map((t) => `
      <li class="kid flex flex-wrap items-center gap-x-3 gap-y-1 ${freshIds.includes(t.id) ? "row-new" : ""}" data-tid="${escHtml(t.id)}">
        <div class="flex-1 min-w-[10rem]">
          <div class="font-semibold text-sm">${escHtml(t.who)} <span class="text-slate-400 font-normal">· ${t.pct}%</span></div>
          <div class="text-xs text-slate-400">${fmtDate(t.date)} · ${escHtml(Transfers.accountLabel(t.account))}</div>
        </div>
        <span class="money font-bold">${fmt(t.amount)}</span>
        <span class="status status-${t.status}">${Transfers.STATUS[t.status]}</span>
        <span class="flex gap-1">
          ${t.status === "planned" ? `<button class="btn btn-soft btn-sm" data-act="send">Mark as sent</button>
            <button class="btn btn-ghost btn-sm" data-act="cancel">Cancel</button>` : ""}
          ${t.status === "cancelled" || t.status === "done" ? `<button class="btn btn-ghost btn-sm" data-act="remove" aria-label="Remove from list">Remove</button>` : ""}
        </span>
      </li>`).join("");
  }

  transferList.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    const li = b.closest("[data-tid]");
    const id = li.dataset.tid;
    try {
      if (b.dataset.act === "send") {
        const { message } = await Transfers.send(id); // practice provider: records it as done, moves nothing
        Motion.toast(message || "Marked as sent");
        drawTransfers([id]);
      } else if (b.dataset.act === "cancel") {
        Transfers.setStatus(id, "cancelled");
        drawTransfers();
      } else if (b.dataset.act === "remove") {
        Motion.leave(li, () => { Transfers.remove(id); drawTransfers(); });
      }
    } catch (err) {
      Motion.toast(err.message, { kind: "warn" });
    }
  });

  // ── Start ──
  planDate.value = thisMonthStr() === todayStr().slice(0, 7) ? todayStr() : "";
  fill();
  const d = defaultPlanAmount();
  if (d) planAmount.value = d;
  drawTransfers();
  previewPlan();

  // Re-read after a cloud sync replaces local data.
  const prevRefresh = window.refreshAll;
  window.refreshAll = function () {
    if (prevRefresh) prevRefresh();
    fam = normalise(loadFamily());
    fill();
    if (!planAmount.value) { const d = defaultPlanAmount(); if (d) planAmount.value = d; previewPlan(); }
  };
})();
