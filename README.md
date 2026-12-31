# Velora — Personal Finance & Transactions

Dibuat oleh [Lalu Arif Trasna Ashari](https://github.com/LALUARIFTA) · [Portofolio](https://porto.laluarif.site/)

A reusable, frontend-only personal finance dashboard. Velora runs with sample data and requires no account, backend, or API key.

**[Open the live demo ↗](https://laluarifta.github.io/velora_personal_finance_transactions/)**

![Velora dashboard preview: the transaction ledger, filter controls, and the Whole Foods Market detail panel](docs/images/preview.png)

## What’s included

- A transaction ledger with search, filters, sorting, pagination, a detail panel, and bulk actions.
- Forms for adding, editing, and splitting sample transactions, plus CSV and JSON exports.
- Overview, accounts, cash flow, budgets, recurring payments, investments, transfers, and reports.
- A rule-based **Ask Velora** panel that answers supported questions about the sample ledger.

Changes are saved in this browser’s `localStorage`. The demo neither connects to banks nor sends payments. Use **Settings → Reset All Data to Default** to restore the sample workspace. Do not enter real financial information.

## Run locally

Use Node.js 24 LTS and npm.

```sh
npm ci
npm run dev
```

Open the URL Vite prints. Use `npm run build` to generate the static site in `dist/`, or `npm run preview` to preview that build locally.

## Project layout

```text
.github/workflows/   GitHub Pages deployment
docs/images/         README preview
public/              Static third-party notices
src/
├── assets/          Demo avatars and brand mark
├── data/            Sample workspace and transaction categories
├── styles/          Dashboard styles and Tailwind entry point
├── ui/              Dashboard icon registry
└── main.js          Dashboard views, state, and interactions
index.html           Page shell and app entry point
```

The frontend uses vanilla JavaScript, Vite, Tailwind CSS, Chart.js, and Lucide. Edit `src/data/demo-state.js` to replace the sample workspace, or `tailwind.config.js` and `src/styles/main.css` to update the visual theme.

## Publish your own copy

1. Select **Use this template** on GitHub to create your repository.
2. In the new repository, go to **Settings → Pages** and select **GitHub Actions** as the source.
3. Under **Actions**, run **Deploy Velora to GitHub Pages**, or push a change to `main`. The deployment job reports the new site URL.
4. Replace the demo link in this README with your own Pages URL.
