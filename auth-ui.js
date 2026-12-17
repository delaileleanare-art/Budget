/* ──────────────────────────────────────────────
   Budget App – auth-ui.js
   Sign-in dialog, account button and sync status.
   ────────────────────────────────────────────── */
(function () {
  const cloud = window.BudgetCloud;
  if (!cloud || !cloud.enabled) return; // local-only mode: no sign-in UI

  const $ = (id) => document.getElementById(id);
  const accountBtn = $("accountBtn");
  const syncStatus = $("syncStatus");
  const modal = $("authModal");
  const form = $("authForm");
  const title = $("authTitle");
  const intro = $("authIntro");
  const email = $("authEmail");
  const password = $("authPassword");
  const passwordWrap = $("authPasswordWrap");
  const submit = $("authSubmit");
  const message = $("authMessage");
  const toggle = $("authToggle");
  const forgot = $("authForgot");

  // mode: signin | signup | forgot | newpassword
  let mode = "signin";

  accountBtn.classList.remove("hidden");
  syncStatus.classList.remove("hidden");

  function setMode(m) {
    mode = m;
    showMessage("");
    const copy = {
      signin:      ["Sign in", "Sign in to back up your budget and use it on any phone or computer.", "Sign in"],
      signup:      ["Create account", "Your budget on this device will be saved to your new account.", "Create account"],
      forgot:      ["Reset password", "We'll email you a link to set a new password.", "Send reset link"],
      newpassword: ["Set a new password", "Choose a new password for your account.", "Save password"],
    }[m];
    title.textContent = copy[0];
    intro.textContent = copy[1];
    submit.textContent = copy[2];
    passwordWrap.classList.toggle("hidden", m === "forgot");
    email.closest("label").classList.toggle("hidden", m === "newpassword");
    password.required = m !== "forgot";
    password.autocomplete = m === "signin" ? "current-password" : "new-password";
    toggle.textContent = m === "signin" ? "New here? Create an account" : "Have an account? Sign in";
    toggle.classList.toggle("hidden", m === "newpassword");
    forgot.classList.toggle("hidden", m !== "signin");
  }

  function showMessage(text, kind = "info") {
    message.textContent = text;
    message.classList.toggle("hidden", !text);
    message.className = text
      ? "text-sm " + (kind === "error" ? "text-rose-400" : "text-emerald-400")
      : "hidden text-sm";
  }

  function open(m = "signin") { setMode(m); modal.classList.remove("hidden"); (m === "newpassword" ? password : email).focus(); }
  function close() { modal.classList.add("hidden"); form.reset(); }

  accountBtn.addEventListener("click", async () => {
    if (!cloud.user) return open("signin");
    if (confirm(`Signed in as ${cloud.user.email}.\n\nSign out? Your data stays safe online and is removed from this device.`)) {
      accountBtn.disabled = true;
      await cloud.signOut();
    }
  });

  $("authClose").addEventListener("click", close);
  modal.addEventListener("click", (e) => { if (e.target === modal) close(); });
  toggle.addEventListener("click", (e) => { e.preventDefault(); setMode(mode === "signin" ? "signup" : "signin"); });
  forgot.addEventListener("click", (e) => { e.preventDefault(); setMode("forgot"); });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    submit.disabled = true;
    showMessage("");
    try {
      if (mode === "signin") {
        await cloud.signIn(email.value.trim(), password.value);
        close();
      } else if (mode === "signup") {
        const { needsConfirmation } = await cloud.signUp(email.value.trim(), password.value);
        if (needsConfirmation) showMessage("Check your email and tap the link to finish creating your account.");
        else close();
      } else if (mode === "forgot") {
        await cloud.resetPassword(email.value.trim());
        showMessage("If that email has an account, a reset link is on its way.");
      } else if (mode === "newpassword") {
        await cloud.updatePassword(password.value);
        showMessage("Password updated.");
        setTimeout(close, 1200);
      }
    } catch (err) {
      showMessage(err.message || "Something went wrong. Please try again.", "error");
    } finally {
      submit.disabled = false;
    }
  });

  const STATUS_TEXT = {
    "signed-out": "Not backed up",
    syncing: "Syncing…",
    saving: "Saving…",
    synced: "Backed up ✓",
    offline: "Offline · will retry",
  };

  cloud.onStatus((s) => {
    if (s === "password-recovery") open("newpassword");
    syncStatus.textContent = STATUS_TEXT[s] || "";
    syncStatus.className = "text-xs " + (s === "offline" ? "text-amber-400" : s === "synced" ? "text-emerald-400" : "text-slate-400");
    accountBtn.textContent = cloud.user ? "Account" : "Sign in";
  });
})();
