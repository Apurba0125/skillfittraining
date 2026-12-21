# SkillFit Training: e-learning platform UI

A React interface for an e-learning platform with student, teacher and administrator areas.

Live demo: https://apurba0125.github.io/skillfittraining/

**This is a front end only.** Data lives in the browser (localStorage). Logins do not check passwords, payments are simulated and no email is sent. Add a server before real people use it.

## Run it

Needs Node.js 22 or newer.

```
npm install
npm run dev
```

Open http://localhost:5173. On the log in page, choose Student, Teacher or Admin to try each area.

| Command | Does |
| --- | --- |
| `npm run dev` | Starts the app while you work on it |
| `npm run build` | Creates the files to host, in `dist` |
| `npm run preview` | Serves the build locally |
| `npm run manual` | Retakes the manual's screenshots and rebuilds `docs/User manual.pdf` (needs Edge or Chrome) |
| `npm run deploy` | Builds the app and publishes it to GitHub Pages |

## Where things are

| Path | Contents |
| --- | --- |
| `src/App.jsx` | Every page address and who may open it |
| `src/components/` | Reusable parts: buttons, fields, tabs, covers, cards, layout |
| `src/pages/` | Public, account, learning, student and staff pages |
| `src/data/` | Sample courses, tests, users and orders |
| `src/data/seed.js` | `BRAND`: platform name, contact details, platform share |
| `src/store.jsx` | All data and actions; replace these with API calls to add a server |
| `src/styles.css` | Colours, type and spacing, set at the top |
| `src/manual.md` | The user manual, shown at `/help` and exported to PDF |

`/ui-kit` shows the components in use.

## Before going live

- Add a server for accounts, passwords, courses, progress and orders. The role checks here only hide pages; the server must enforce them.
- Connect a payment gateway in `CheckoutPage`, and confirm payments on the server.
- Host lesson videos and connect a live video service.
- Replace the sample content and the terms page.
- Set the host to return `index.html` for unknown addresses, so that page links work on refresh.

To clear the demo data, delete this site's data in the browser.
