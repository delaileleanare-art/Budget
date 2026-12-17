/* ──────────────────────────────────────────────
   Budget App – transfers.js
   Foundation for moving money to family members'
   accounts (M-PAiSA, MyCash, banks).

   NOTHING HERE MOVES MONEY. Today the only provider is
   "practice": it records a planned transfer and lets the
   person mark it done after they send it themselves.
   A licensed provider (bank or wallet API) can be added
   later by implementing the same interface and calling
   Transfers.registerProvider(...).
   ────────────────────────────────────────────── */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Transfers = factory();
})(typeof self !== "undefined" ? self : this, function () {
  const STORE_KEY = "familyTransfers";

  /** Account types a family member can be paid into. */
  const ACCOUNT_TYPES = {
    mpaisa: "M-PAiSA",
    mycash: "MyCash",
    bank: "Bank account",
    cash: "Cash in hand",
  };

  /**
   * Transfer lifecycle.
   *   planned   → created from a payday plan, nothing sent
   *   pending   → handed to a provider, waiting for its answer (real providers only)
   *   done      → completed (practice: the person marked it as sent themselves)
   *   failed    → provider said no
   *   cancelled → the person cancelled it
   */
  const STATUS = { planned: "Planned", pending: "Sending", done: "Done", failed: "Failed", cancelled: "Cancelled" };
  const NEXT = { planned: ["done", "cancelled"], pending: ["done", "failed"], failed: ["planned", "cancelled"], done: [], cancelled: [] };

  /**
   * Provider interface. A real provider must implement all of these.
   *   id, name, movesMoney (boolean)
   *   supports(account) → boolean
   *   send(transfer)    → Promise<{ status: "pending"|"done"|"failed", reference?, message? }>
   */
  const practiceProvider = {
    id: "practice",
    name: "Practice mode",
    movesMoney: false,
    supports: () => true,
    async send() {
      return { status: "done", message: "Recorded only. No money was moved; send it yourself and keep this as your record." };
    },
  };

  const providers = { practice: practiceProvider };
  let activeProvider = "practice";

  function registerProvider(p) {
    for (const k of ["id", "name", "supports", "send"]) if (!(k in p)) throw new Error(`Provider is missing "${k}"`);
    providers[p.id] = p;
  }
  function useProvider(id) {
    if (!providers[id]) throw new Error(`Unknown provider "${id}"`);
    activeProvider = id;
  }
  const provider = () => providers[activeProvider];

  // ── Storage (browser) ──
  const store = {
    load() {
      try { return JSON.parse(localStorage.getItem(STORE_KEY)) || []; } catch { return []; }
    },
    save(list) { localStorage.setItem(STORE_KEY, JSON.stringify(list)); },
  };

  const genId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  /** Account label for display, e.g. "M-PAiSA ···4821". */
  function accountLabel(acc) {
    if (!acc || !acc.type) return "No account set";
    const base = ACCOUNT_TYPES[acc.type] || acc.type;
    const name = acc.type === "bank" && acc.bank ? `${acc.bank} ` : "";
    return acc.last4 ? `${name}${base} ···${acc.last4}` : `${name}${base}`;
  }

  /**
   * Turn a payday's family allocations into planned transfers.
   * allocations: [{ memberId, who, pct, amount, account }]
   */
  function planPayday({ date, payAmount, allocations }) {
    const batch = genId();
    const created = allocations
      .filter((a) => a.amount > 0)
      .map((a) => ({
        id: genId(),
        batch,
        date,
        memberId: a.memberId,
        who: a.who,
        pct: a.pct,
        amount: a.amount,
        payAmount,
        account: a.account || null,
        status: "planned",
        provider: activeProvider,
        history: [{ at: new Date().toISOString(), status: "planned" }],
      }));
    store.save([...store.load(), ...created]);
    return created;
  }

  function setStatus(id, status, note) {
    const list = store.load();
    const t = list.find((x) => x.id === id);
    if (!t) throw new Error("Transfer not found");
    if (!NEXT[t.status].includes(status)) throw new Error(`Can't go from ${t.status} to ${status}`);
    t.status = status;
    t.history.push({ at: new Date().toISOString(), status, note });
    store.save(list);
    return t;
  }

  /** Send a planned transfer through the active provider. Practice mode records it as done. */
  async function send(id) {
    const list = store.load();
    const t = list.find((x) => x.id === id);
    if (!t || t.status !== "planned") throw new Error("Only planned transfers can be sent");
    const p = provider();
    if (!p.supports(t.account)) throw new Error(`${p.name} can't pay into ${accountLabel(t.account)}`);
    const res = await p.send(t);
    t.status = res.status;
    t.provider = p.id;
    if (res.reference) t.reference = res.reference;
    t.history.push({ at: new Date().toISOString(), status: res.status, note: res.message });
    store.save(list);
    return { transfer: t, message: res.message };
  }

  function remove(id) { store.save(store.load().filter((x) => x.id !== id)); }

  return {
    ACCOUNT_TYPES, STATUS, NEXT,
    registerProvider, useProvider, provider,
    list: () => store.load(),
    planPayday, setStatus, send, remove, accountLabel,
  };
});
