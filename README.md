# SpendSmart · Student Expense Tracker

SpendSmart is a browser-based React app for managing student expenses, budgets, and savings goals.

## Run locally

Install Node.js 22 or newer. From a terminal:

```sh
git clone https://github.com/opkarun/Student-Expense-Tracker.git
cd Student-Expense-Tracker
npm install && npm start
```

Open the address that Vite prints, usually http://localhost:5173. Use **Continue as guest** to try it without an account. On first launch, set a monthly budget and optionally load sample transactions.

`npm test` checks routing, CSV export, and storage compatibility. `npm run build` creates a deployable `dist/` folder. Use `npm run preview` to preview that build. No API key or backend is required.

## App structure

`index.html` is the only HTML file. It mounts one React app in `react/main.js`. All screens are React components, with routes such as `/#expenses`, `/#analytics`, and `/#goals`. Use these routes instead of the old separate `.html` page URLs.

## Where the React requirements are implemented

- **`useState`**: Transaction forms, filters, setup steps, and goal edits.
- **`useEffect`**: Route changes and cross-tab persistence updates in `react/main.js`, plus image preloading in `react/components.js`.
- **`useContext`**: `TrackerContext` shares the current session and profile with the header and dashboard.
- **Images from an array**: Branding images are listed in `react/images.js` and rendered with `.map()` in `Brand`.
- **Promises**: Image loading, local spending tips, and CSV downloads.
- **Local storage**: The React app’s `react/data/auth.js` and `react/data/store.js` keep the same account, profile, transaction, and goal keys. To read previous data, run the new build on the same origin (protocol, host and port) in the same browser profile. A different port or domain has different storage.

The React screens cover login and guest mode, onboarding and profile editing, the dashboard, transaction editing and deletion with undo, filters and CSV, analytics, category budgets, and savings goals with contribution history. Spending tips are calculated locally by default. If you previously configured an optional Gemini key, a separate button can send aggregated category totals and budget to Gemini. It does not send individual transactions or names. Local demo sign-in is not production authentication: don't use a real password or put sensitive financial data into a shared browser.
