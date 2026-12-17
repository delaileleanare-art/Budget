/* ──────────────────────────────────────────────
   Budget App – cloud.js
   Sign-in and cloud sync with Supabase.

   The app keeps working from the browser's
   localStorage (so it works offline and with no
   account). When a user signs in, this module:
     1. pulls their data from Supabase,
     2. merges it with what is on this device,
     3. watches every localStorage write the app
        makes and pushes the change to Supabase.
   ────────────────────────────────────────────── */
(function () {
  const cfg = window.BUDGET_CONFIG || {};
  const enabled = !!(cfg.SUPABASE_URL && cfg.SUPABASE_PUBLISHABLE_KEY && window.supabase);

  // localStorage keys holding transaction lists, and how they map to the DB.
  const TX_KEYS = {
    expenses:  { kind: "expense", account: null },
    income:    { kind: "income",  account: null },
    savings:   { kind: "savings", account: null },
    mycash:    { kind: "account", account: "mycash" },
    mpaisa:    { kind: "account", account: "mpaisa" },
    otherbank: { kind: "account", account: "other_bank" },
  };
  const CAT_KEYS = ["categories", "incomeCategories", "categoryBudgets"];
  const SETTINGS_KEYS = ["incomeSettings", "actualPayByMonth"];
  const APP_KEYS = [...Object.keys(TX_KEYS), ...CAT_KEYS, ...SETTINGS_KEYS];
  const SNAP_KEY = "__cloudSnapshot";

  const rawSet = Storage.prototype.setItem;
  const rawRemove = Storage.prototype.removeItem;
  const ls = window.localStorage;

  const readJSON = (key, fallback) => {
    try { const v = ls.getItem(key); return v == null ? fallback : JSON.parse(v); }
    catch { return fallback; }
  };
  const writeRaw = (key, value) => rawSet.call(ls, key, JSON.stringify(value));

  let client = null;
  let user = null;
  let snapshot = {};      // last state known to be in the cloud, per key
  let dirty = new Set();  // keys changed since last push
  let pushTimer = null;
  let pushing = false;
  const listeners = new Set();
  let status = enabled ? "signed-out" : "local";

  function setStatus(s, detail) {
    status = s;
    listeners.forEach((fn) => fn(s, detail));
  }

  // ── Hook localStorage writes ──────────────────
  Storage.prototype.setItem = function (key, value) {
    rawSet.call(this, key, value);
    if (this === ls && user && APP_KEYS.includes(key)) markDirty(key);
  };

  function markDirty(key) {
    dirty.add(key);
    clearTimeout(pushTimer);
    pushTimer = setTimeout(flush, 400);
    setStatus("saving");
  }

  // ── Mapping helpers ───────────────────────────
  function toRow(key, e) {
    const m = TX_KEYS[key];
    return {
      id: String(e.id),
      kind: m.kind,
      account: m.account,
      category: e.category ?? null,
      description: e.description ?? "",
      amount: Math.round(Number(e.amount) * 100) / 100,
      occurred_on: e.date,
      updated_at: new Date().toISOString(),
    };
  }

  function keyForRow(r) {
    for (const [k, m] of Object.entries(TX_KEYS)) {
      if (m.kind === r.kind && (m.account ?? null) === (r.account ?? null)) return k;
    }
    return null;
  }

  function fromRow(r) {
    const e = { id: r.id, description: r.description, amount: Number(r.amount), date: r.occurred_on };
    if (r.kind === "expense" || r.kind === "income") e.category = r.category ?? "";
    return e;
  }

  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  // ── Push local changes ────────────────────────
  async function flush() {
    if (!user || pushing) return;
    if (dirty.size === 0) { setStatus("synced"); return; }
    pushing = true;
    const keys = [...dirty];
    dirty = new Set();
    try {
      for (const key of keys) {
        if (TX_KEYS[key]) await pushTransactions(key);
      }
      if (keys.some((k) => CAT_KEYS.includes(k))) await pushCategories();
      if (keys.some((k) => SETTINGS_KEYS.includes(k))) await pushSettings();
      writeRaw(SNAP_KEY, snapshot);
      setStatus("synced");
    } catch (err) {
      console.warn("Cloud sync failed, will retry", err);
      keys.forEach((k) => dirty.add(k));
      setStatus("offline", err?.message);
      clearTimeout(pushTimer);
      pushTimer = setTimeout(flush, 15000);
    } finally {
      pushing = false;
      if (dirty.size && status !== "offline") flush();
    }
  }

  async function pushTransactions(key) {
    const now = readJSON(key, []);
    const before = snapshot[key] || [];
    const beforeById = new Map(before.map((e) => [String(e.id), e]));
    const nowIds = new Set(now.map((e) => String(e.id)));

    const upserts = now.filter((e) => !same(beforeById.get(String(e.id)), e)).map((e) => toRow(key, e));
    const deletes = before.filter((e) => !nowIds.has(String(e.id))).map((e) => String(e.id));

    if (upserts.length) {
      const { error } = await client.from("transactions").upsert(upserts, { onConflict: "user_id,id" });
      if (error) throw error;
    }
    if (deletes.length) {
      const { error } = await client.from("transactions").delete().in("id", deletes);
      if (error) throw error;
    }
    snapshot[key] = now;
  }

  function currentCategoryRows() {
    const budgets = readJSON("categoryBudgets", {});
    const exp = readJSON("categories", null);
    const inc = readJSON("incomeCategories", null);
    const rows = [];
    (exp || []).forEach((name, i) =>
      rows.push({ kind: "expense", name, position: i, monthly_budget: budgets[name] ?? null }));
    (inc || []).forEach((name, i) =>
      rows.push({ kind: "income", name, position: i, monthly_budget: null }));
    return rows;
  }

  async function pushCategories() {
    const rows = currentCategoryRows();
    // Categories are a short list, so replace the whole set.
    const { error: delErr } = await client.from("categories").delete().eq("user_id", user.id);
    if (delErr) throw delErr;
    if (rows.length) {
      const { error } = await client.from("categories").insert(rows);
      if (error) throw error;
    }
    CAT_KEYS.forEach((k) => (snapshot[k] = readJSON(k, null)));
  }

  async function pushSettings() {
    const { error } = await client.from("budget_settings").upsert({
      user_id: user.id,
      income_settings: readJSON("incomeSettings", null),
      actual_pay_by_month: readJSON("actualPayByMonth", {}),
      updated_at: new Date().toISOString(),
    });
    if (error) throw error;
    SETTINGS_KEYS.forEach((k) => (snapshot[k] = readJSON(k, null)));
  }

  // ── Pull + merge on sign-in ───────────────────
  async function pullAndMerge() {
    setStatus("syncing");
    const [tx, cats, settings] = await Promise.all([
      client.from("transactions").select("*").order("occurred_on", { ascending: true }),
      client.from("categories").select("*").order("position", { ascending: true }),
      client.from("budget_settings").select("*").maybeSingle(),
    ]);
    if (tx.error) throw tx.error;
    if (cats.error) throw cats.error;
    if (settings.error) throw settings.error;

    // Transactions: union of cloud and device, by id. Cloud wins on conflict.
    const cloudByKey = {};
    Object.keys(TX_KEYS).forEach((k) => (cloudByKey[k] = []));
    tx.data.forEach((r) => { const k = keyForRow(r); if (k) cloudByKey[k].push(fromRow(r)); });

    // Rows that were synced before (in the saved snapshot) but are gone from this
    // device were deleted here while offline, so they are not brought back.
    Object.keys(TX_KEYS).forEach((k) => {
      const cloud = cloudByKey[k];
      const local = readJSON(k, []);
      const localIds = new Set(local.map((e) => String(e.id)));
      const deletedHere = new Set(
        (snapshot[k] || []).map((e) => String(e.id)).filter((id) => !localIds.has(id))
      );
      const cloudIds = new Set(cloud.map((e) => String(e.id)));
      const localOnly = local.filter((e) => !cloudIds.has(String(e.id)));
      const kept = cloud.filter((e) => !deletedHere.has(String(e.id)));
      writeRaw(k, [...kept, ...localOnly]);
      snapshot[k] = cloud;               // the next push uploads localOnly and deletes deletedHere
      if (localOnly.length || kept.length !== cloud.length) dirty.add(k);
    });

    // Categories: cloud wins if it has any; otherwise upload this device's.
    if (cats.data.length) {
      const exp = cats.data.filter((c) => c.kind === "expense");
      const inc = cats.data.filter((c) => c.kind === "income");
      const budgets = {};
      exp.forEach((c) => { if (c.monthly_budget != null) budgets[c.name] = Number(c.monthly_budget); });
      if (exp.length) writeRaw("categories", exp.map((c) => c.name));
      if (inc.length) writeRaw("incomeCategories", inc.map((c) => c.name));
      writeRaw("categoryBudgets", budgets);
      CAT_KEYS.forEach((k) => (snapshot[k] = readJSON(k, null)));
    } else {
      CAT_KEYS.forEach((k) => dirty.add(k));
    }

    // Settings: cloud wins if present.
    if (settings.data) {
      if (settings.data.income_settings) writeRaw("incomeSettings", settings.data.income_settings);
      const localPay = readJSON("actualPayByMonth", {});
      writeRaw("actualPayByMonth", { ...localPay, ...(settings.data.actual_pay_by_month || {}) });
      SETTINGS_KEYS.forEach((k) => (snapshot[k] = readJSON(k, null)));
    } else {
      SETTINGS_KEYS.forEach((k) => dirty.add(k));
    }

    writeRaw(SNAP_KEY, snapshot);
    if (typeof window.refreshAll === "function") window.refreshAll();
    await flush();
    setStatus(dirty.size ? "saving" : "synced");
  }

  function clearAppData() {
    APP_KEYS.forEach((k) => rawRemove.call(ls, k));
    rawRemove.call(ls, SNAP_KEY);
  }

  // ── Public API ────────────────────────────────
  const BudgetCloud = {
    enabled,
    get user() { return user; },
    get status() { return status; },
    onStatus(fn) { listeners.add(fn); fn(status); return () => listeners.delete(fn); },

    async signUp(email, password) {
      const { data, error } = await client.auth.signUp({
        email, password,
        options: { emailRedirectTo: location.origin + location.pathname },
      });
      if (error) throw error;
      return { needsConfirmation: !data.session };
    },

    async signIn(email, password) {
      const { error } = await client.auth.signInWithPassword({ email, password });
      if (error) throw error;
    },

    async resetPassword(email) {
      const { error } = await client.auth.resetPasswordForEmail(email, {
        redirectTo: location.origin + location.pathname,
      });
      if (error) throw error;
    },

    async updatePassword(password) {
      const { error } = await client.auth.updateUser({ password });
      if (error) throw error;
    },

    /** Sign out and remove this user's data from the device (shared phones). */
    async signOut() {
      await flush();
      await client.auth.signOut();
      clearAppData();
      location.reload();
    },

    /** Delete everything for this user, on this device and in the cloud. */
    async resetAll() {
      if (user) {
        const uid = user.id;
        const results = await Promise.all([
          client.from("transactions").delete().eq("user_id", uid),
          client.from("categories").delete().eq("user_id", uid),
          client.from("budget_settings").delete().eq("user_id", uid),
        ]);
        const failed = results.find((r) => r.error);
        if (failed) throw failed.error;
        snapshot = {};
        dirty = new Set();
      }
      clearAppData();
    },

    flush,
  };
  window.BudgetCloud = BudgetCloud;

  // ── Start ─────────────────────────────────────
  if (!enabled) return;

  client = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  BudgetCloud.client = client;

  client.auth.onAuthStateChange((event, session) => {
    const prevId = user?.id;
    user = session?.user ?? null;
    if (event === "PASSWORD_RECOVERY") setStatus("password-recovery");
    if (!user) { setStatus("signed-out"); return; }
    if (user.id !== prevId) {
      // A different account than the one whose data is on this device: start clean.
      const lastUser = ls.getItem("__cloudUser");
      if (lastUser && lastUser !== user.id) clearAppData();
      rawSet.call(ls, "__cloudUser", user.id);
      snapshot = readJSON(SNAP_KEY, {});
      // Defer so we never call Supabase from inside the auth callback.
      setTimeout(() => pullAndMerge().catch((err) => {
        console.warn("Initial sync failed", err);
        setStatus("offline", err?.message);
      }), 0);
    }
  });

  window.addEventListener("online", () => { if (user) { Object.keys(TX_KEYS).forEach((k) => dirty.add(k)); flush(); } });
})();
