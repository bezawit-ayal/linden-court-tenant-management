# Linden Court Tenant Management

Linden Court is a fictional business centre. This React and Vite demo shows how property staff can maintain a public tenant directory and manage incoming leasing and feedback requests in one place. All tenants, floors and units are sample data.

## Run locally

Use Node.js 22.13 or newer. SQLite is built into Node, so no separate database installation is required.

1. Run `npm ci` to install dependencies.
2. Run `npm run dev` and open the local URL printed by Vite.
3. Run `npm run build` for a production build and `npm run preview` to preview it.

## Demo workflow

- **Management** lets staff search, add, edit and delete tenant listings.
- **Directory** shows the same tenant records and supports text, category and floor filters.
- **Leasing** and **Feedback** save sample submissions. Open **Management → Submissions** to review them, update their status or delete them.
- **Reset demo data** restores the sample directory and clears Linden Court submissions.

Use fictional details in the forms. The Node API stores records in SQLite at `data/linden-court.sqlite`. It creates and seeds the database on first start. The dev server and production preview share the same database. Browser-only data from earlier versions is not imported. The demo binds to loopback by default, has no user accounts, and sends no messages.

Tenant management also stores private contact details, lease status, lease end dates, and internal notes. Existing databases gain these fields automatically. The public directory only reads listing fields.

## Project structure

- `src/` contains the React interface, API client and sample tenant data.
- `server/` contains the JSON API, SQLite schema and persistence tests.
- `data/` contains the local database and is ignored by Git.

Run `npm test` to verify tenant CRUD, submission status changes, validation, reset and persistence across reopen. To use a different database file, set the `LINDEN_DB_PATH` environment variable before starting the server.

## Reference photography

The interface uses illustrative photos from Unsplash. These depict other locations and require an internet connection.

- [Shopping atrium by Declan Sun](https://unsplash.com/photos/modern-interior-of-a-shopping-mall-with-curved-balconies-rVukrw0rass)
- [Café interior by Đào Việt Hoàng](https://unsplash.com/photos/cozy-cafe-interior-with-warm-lighting-and-seating-areas-ETB3upjJttc)

### Tenant photos

- [Food & drink photo](https://unsplash.com/photos/a-counter-in-a-bakery-filled-with-lots-of-pastries-bMKifXw1ih4)
- [Fitness photo](https://unsplash.com/photos/modern-pilates-studio-with-reformer-machines-and-elegant-design-GQuXJnv4t60)
- [Retail photo](https://unsplash.com/photos/an-open-notebook-and-pens-on-a-desk-hBdaqrr5Z3k)
- [Workspace photo](https://unsplash.com/photos/modern-office-with-desks-and-chairs-oUpLJxufIiM)
- [Professional services photo](https://unsplash.com/photos/calculator-and-notebook-on-beige-surface--tb6j_YMNmg)
- [Health photo](https://unsplash.com/photos/a-physical-therapist-measures-a-patients-leg-5mowRsGE6ec)



## Deploy to Render

Create a Node **Web Service** from the GitHub repository and main branch. Leave Root Directory blank if this project is the repository root.

- Build Command: `npm ci && npm run build`
- Start Command: `npm start`
- Health Check Path: `/healthz`
- Environment variable `LINDEN_DEMO_PASSWORD`: a password of at least 12 characters. Sign in with username `linden`.
- Node version: use Node 22.13 or newer. Set `NODE_VERSION` in Render if needed.

The deployed site opens to the public tenant directory. Visitors can view listings and submit demo forms without signing in. Staff sign in as `linden` to manage tenants and view or update submissions. For durable SQLite data, attach a persistent disk at `/var/data` on a paid web service and set `LINDEN_DB_PATH=/var/data/linden-court.sqlite`. A Free web service can run the sample demo with temporary SQLite storage. Changes can be lost on restart, redeploy, or spin-down.
