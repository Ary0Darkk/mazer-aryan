# PulseOps Console — Customized Mazer Admin Dashboard

A data-driven SaaS revenue & operations console customized on top of [Mazer](https://github.com/zuramai/mazer) (Bootstrap 5 + Vite + Nunjucks + SCSS). Built for the **Front-End Skill Assessment**, demonstrating real-world template adaptation, SCSS theme engineering, ES6+ data binding, interactive CRUD workflows, and static deployment readiness.

---

## Key Customizations & Features

### 1. UI/UX & Theme Customization (SCSS + Bootstrap 5)
- **Custom Palette & Typography**: Re-themed Mazer's SCSS variables ([`_variables.scss`](src/assets/scss/_variables.scss) and [`_variables-dark.scss`](src/assets/scss/themes/dark/_variables-dark.scss)) to an architectural Slate, Electric Indigo (`#4f46e5`), and Signal Teal (`#0d9488`) palette with `Plus Jakarta Sans`, `JetBrains Mono` (tabular numerals), and bundled `Nunito` fallback.
- **Custom Component Layer**: Added [`_pulseops.scss`](src/assets/scss/pages/_pulseops.scss) for KPI cards, segmented timeframe controls, status pills, cohort retention heatmap cells, and frosted utility topbars.
- **Light & Dark Mode Parity**: Fixed dark-mode dropdown shadows and added a `MutationObserver` in page controllers so all **ApexCharts** instances automatically re-theme when toggling dark mode without a page reload.
- **Upgraded Master Layout**: Enhanced [`src/layouts/master.html`](src/layouts/master.html) and [`src/layouts/sidebar.html`](src/layouts/sidebar.html) with a custom SVG brand mark, `Ctrl+K` quick-search bar, live data-sync indicator pill, dynamic notification dropdown, and user profile menu.

### 2. Data-Driven Architecture (`data.json` + Mock REST API)
- **External Dataset**: [`src/assets/static/data/data.json`](src/assets/static/data/data.json) drives KPIs across four timeframes (`7d`, `30d`, `90d`, `12m`), regional revenue series, plan tier distribution, customer subscriptions, NPS feedback, team ops messages, acquisition funnel, channels, and cohort retention.
- **ES6+ `PulseDataService`** ([`dataService.js`](src/assets/static/js/services/dataService.js)):
  - Fetches `assets/static/data/data.json` asynchronously via `fetch()`.
  - Supports toggling between **Static JSON** mode and **Mock REST API** mode (simulated 320ms network round-trip).
  - Supports in-browser CRUD mutations (add new customer account, update status & CSM notes, delete account, post ops team updates, mark alerts read) persisted in `localStorage` with a one-click **Reset Demo Data** action.
  - Supports one-click **JSON** snapshot export and **CSV** account export.

### 3. Customized Pages
- **Overview Dashboard** ([`src/index.html`](src/index.html) + [`dashboard.js`](src/assets/static/js/pages/dashboard.js)):
  - Dynamic timeframe (`7D` / `30D` / `90D` / `12M`) and region filters that recalculate KPI cards, Revenue vs Target ApexChart, Plan Tier Mix donut chart, and account lists in real time.
  - Interactive regional sparkline cards (click any region to filter).
  - Clickable account rows opening a **Bootstrap 5 Offcanvas Detail Drawer** to inspect utilization and update account status/notes live.
  - **New Account** and **Post Ops Update** Bootstrap 5 modals with Toastify feedback.
- **Revenue & Cohort Analytics** ([`src/analytics.html`](src/analytics.html) + [`analytics.js`](src/assets/static/js/pages/analytics.js)):
  - Activation & conversion funnel progress bars, channel attribution horizontal bar chart, monthly cohort retention matrix (`M1`–`M6`), and 12-month revenue trajectory chart.
- **Customers & Orders Directory** ([`src/customers.html`](src/customers.html) + [`customers.js`](src/assets/static/js/pages/customers.js)):
  - Full searchable, filterable (Region / Plan / Status), sortable, paginated directory with inline status updates, account creation, deletion, and CSV export.

---

## Local Setup & Scripts

### Prerequisites
- Node.js 18+ (tested on Node v24.12.0 & npm 11.19.0)

### Installation & Development
```bash
# 1. Install dependencies (.npmrc is configured for clean npm resolution)
npm install
node node_modules/esbuild/install.js

# 2. Start Vite dev server
npm run dev
```
Open `http://localhost:5173` in your browser.

### Production Build & Preview
```bash
# Build static site into ./dist
npm run build

# Preview production build locally
npm run preview
```

---

## Deploying for a Live URL

This repository includes ready-to-use deployment configurations for static hosting (all assets and `data.json` use relative `./` paths via `base: './'` in `vite.config.js`):

1. **GitHub Pages (Automated Workflow Included)**:
   - Push to `main` on your forked repository.
   - In GitHub **Settings → Pages**, set **Source** to **GitHub Actions**.
   - The workflow [`.github/workflows/pages.yml`](.github/workflows/pages.yml) will build `dist/` and publish your live URL automatically.
2. **Vercel**:
   - Import the forked repository in Vercel; [`vercel.json`](vercel.json) configures the install command, `npm run build`, and `dist` output directory automatically.
3. **Netlify**:
   - Import the forked repository in Netlify; [`netlify.toml`](netlify.toml) sets `npm run build` and `dist` publish directory automatically.

---

## Modified & Added Files

| Path | Purpose |
| :--- | :--- |
| `src/assets/static/data/data.json` | Canonical external telemetry, customers, cohorts, and alerts JSON |
| `src/assets/static/js/services/dataService.js` | ES6+ data fetching, mock API mode, CRUD state persistence, CSV/JSON export |
| `src/assets/static/js/components/topbar.js` | Dynamic topbar profile, notifications, `Ctrl+K` search, and reset handler |
| `src/assets/scss/_variables.scss` | Customized light-mode brand palette, typography, and card tokens |
| `src/assets/scss/themes/dark/_variables-dark.scss` | Customized dark-mode surface, input, and dropdown tokens |
| `src/assets/scss/pages/_pulseops.scss` | Custom component styles for KPI cards, topbar, status pills, and cohorts |
| `src/layouts/master.html`, `src/layouts/sidebar.html` | Upgraded shell with top utility bar and PulseOps brand header |
| `src/index.html`, `src/assets/static/js/pages/dashboard.js` | Customized data-driven Executive Overview Dashboard |
| `src/analytics.html`, `src/assets/static/js/pages/analytics.js` | New Revenue & Cohort Analytics page |
| `src/customers.html`, `src/assets/static/js/pages/customers.js` | New searchable/filterable Customer Directory with CRUD & CSV export |
| `vercel.json`, `netlify.toml`, `.github/workflows/pages.yml` | Zero-config deployment definitions for obtaining a live URL |

---

## License
Built on [Mazer](https://github.com/zuramai/mazer) under the [MIT License](LICENSE).
