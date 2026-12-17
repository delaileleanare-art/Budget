# Budget · Fiji

A mobile-first budgeting app for Fijians: track income, spending, savings and
wallet balances (M-PAiSA, MyCash, banks) in Fijian dollars.

## Features

- **This month** summary: money in, spent, saved and left to spend
- **Income** entries by source (wages, business, remittance, farming/fishing, family support…)
- **Expenses** by category, with filters, CSV and PDF export and charts
- **Monthly budgets** per category, with progress bars that turn amber at 80% and red when over
- **Pay calculator** with FNPF 8% deduction
- **Savings** and wallet/bank balances
- **Sign-in and cloud backup** (optional) with Supabase, so a budget follows you across phones

## Pay first

On first open the app asks for your **fortnightly pay** (take-home, or hourly rate × hours × days with FNPF 8% taken off),
your last payday and who you budget for. Home then shows **this fortnight** step by step:
pay + other income + partner's pay − spent − family set-asides − saved = left to spend, and how much that is per day until payday.
Recording your pay ("Got paid?") swaps the expected amount for the real one. The monthly breakdown counts the actual paydays in each month (2 or 3).

## Family and transfers

- **Family** (Income tab): single or married; if married, whether your partner works and their pay; children.
  A working partner's pay counts in household income, and "left per person" splits what's left across the household.
- Set a **% of your income** for your partner and each child. It shows in FJ$, comes out of "left to spend",
  and appears in the pay summary, monthly breakdown and PDF.
- **Family transfers** turn a payday into planned transfers per person (with their M-PAiSA, MyCash or bank, last 4 digits only).
  Today this is practice mode: you send the money yourself and mark it as sent. A licensed bank or wallet provider can
  later plug into `Transfers.registerProvider()`. Planned transfers stay on the device for now (not synced).

## 100-day saving challenge

On the Save tab: day 1 save FJ$1, day 2 FJ$2 … day 100 FJ$100, FJ$5,050 in all. Tap "Save day N" or tap a day on the grid; missed days can be caught up, and tapping a saved day unticks it. Each day saved is a normal Savings entry (id `chal-<start>-<day>`), so it shows in the Savings list and syncs. Only the start date is stored, in `incomeSettings.challenge`.

## Look and motion

- Light ocean theme by default (sand, navy, lagoon green, coral, from the Figma screens); the
  sun/moon button switches to dark and remembers the choice.
- Tailwind colour names (`slate`, `emerald`, `rose`…) point at CSS variables in `style.css`, so
  changing a theme means editing those variables only.
- Animations respect the phone's "reduce motion" setting: values and states still update, without movement.

## Running it

It's a static site, so open `index.html` or serve the folder:

```sh
npx serve .
```

With no Supabase settings the app keeps everything on the device (browser storage).

## Turning on sign-in and cloud backup

1. Create a Supabase project.
2. Run `supabase/migrations/20261217000000_core_budget.sql` in the SQL editor
   (or `supabase db push`). It creates the tables and Row Level Security
   policies so each person can only see their own data.
3. In **Authentication → URL Configuration**, set the Site URL to where the app is hosted.
4. Put the project URL and publishable key in `config.js`.

When someone signs in for the first time, whatever is already on their phone is
uploaded to their account. Signing out removes their data from the device,
which matters on shared phones.

## Files

| File | What it does |
| --- | --- |
| `index.html` | Layout: Home, Spending, Income, Savings & wallets, Settings (Tailwind via CDN) |
| `style.css` | Theme tokens (light "ocean" default, dark "night"), components and animations |
| `main.js` | Budget logic, stored in `localStorage` |
| `finance.js` | Pay, FNPF, family %s and monthly breakdown maths, exact to the cent with [currency.js](https://currency.js.org) |
| `setup.js` | First-run setup: fortnightly pay, last payday, family |
| `challenge.js` / `challenge-ui.js` | 100-day saving challenge maths (tested) and its card |
| `family.js` | Family profile (single/married, partner, children), % set aside per person, planned transfers |
| `transfers.js` | Transfer foundation: accounts, statuses and a provider interface. Only a practice provider exists, **no money is moved** |
| `tests/` | Maths tests: `npm install && npm test` |
| `motion.js` | Animation helpers: count-up totals, progress fills, toasts with Undo, row enter/exit |
| `ui.js` | Section navigation (bottom bar on phones, tabs on desktop), theme switch, + button |
| `cloud.js` | Supabase sign-in and two-way sync of `localStorage` data |
| `auth-ui.js` | Sign-in dialog, account button, sync status |
| `config.js` | Supabase URL and publishable key |
| `supabase/migrations/` | Database schema |
