# Protocol — beta demo

**Your protocol. Perfected.** A full-stack supplement-tracking & biohacking web app
built for the Australian beta. Track your stack's supply in real time, get alerted
before you run out, and reorder at the cheapest verified retailer price in one tap.

This is a **real, working website** — multiple pages, user accounts, a JSON API and
persistent data — not a static mock-up. It has **zero npm dependencies**: it runs on
nothing but Node's built-in modules.

---

## Run it

You need [Node.js](https://nodejs.org) **18 or newer**. Then:

```bash
node server.js
```

Open **http://localhost:3000**.

That's it — no `npm install`, no build step, no database to set up. The data store
(`data/db.json`) and a session-signing secret are created automatically on first boot
from the seed data in `src/seed.js`.

Optional:

```bash
PORT=8080 node server.js     # run on a different port
node server.js --reset       # wipe data/db.json and re-seed from scratch
```

## Try it instantly

On the sign-in page click **“Try the live demo”**, or log in with:

- **Email:** `demo@protocol.health`
- **Password:** `protocol`

The demo account comes pre-loaded with a realistic protocol (one supplement is
already critically low) so you can see the alert states, reorder flow and price
comparison immediately. Use **“Reset demo”** on the dashboard to restore it.

---

## What's in here

```
server.js              Zero-dependency HTTP server (static files + clean URLs + auth guard)
src/
  seed.js              Catalogue, retailers, expert protocols, coaches, demo account
  store.js             JSON document store with atomic writes + password hashing (scrypt)
  auth.js              Stateless HMAC-signed session cookies (JWT-style)
  api.js               REST API: auth, catalogue, protocol, reorder, orders, contact
public/
  index.html           Landing page (marketing + interactive no-login demo)
  app.html             Dashboard — the real, server-persisted tracker (login required)
  supplements.html     Searchable supplement repository
  library.html         Expert protocol library
  coaches.html         Coaches directory
  pricing.html         Pricing + plan switching
  about.html           About / mission
  contact.html         Contact form (persists messages)
  login.html           Sign in (+ one-click demo)
  signup.html          Create account (+ plan selection)
  404.html             Not-found page
  css/styles.css       The whole design system
  js/                  common.js (shared runtime) + one script per page
```

## The app, briefly

- **Live tracker** — each supplement shows days-of-supply remaining as a colour-coded
  progress bar (healthy / low / critical), a predicted run-out **date** ("Runs out
  ~28 Jun"), a ticking countdown to the next dose, and a restock button. Supply is
  computed server-side from pack size, dose, and schedule.
- **Serving frequency** — every item can be set to *Daily*, *Training days* (~4/wk)
  or *3× per week*; the supply maths, run-out dates and monthly costs all adjust.
- **Smart restock engine** — quotes the **delivered** price (item + shipping) across
  all six partner retailers, sorted cheapest-first. If another tracked item is also
  running low, it suggests bundling: *"Store B is cheaper if you add one more item
  for free shipping — save $12.25."* One tap restocks both.
- **Approve vs auto-restock** — by default you approve every reorder. Flip the
  dashboard toggle and Protocol reorders automatically (at the best delivered price)
  whenever anything drops below the alert threshold.
- **Supplement repository** — searchable, filterable catalogue sourced from partner
  stores, with cheapest-per-serve pricing. Tap to add; it persists to your account.
- **The Library** — 8 goal-based **templates** (Strength Athlete, Student Sleep
  Stack, Budget Lifter, Vegan Essentials, Tested Athlete…) filterable by goal, plus
  6 expert stacks. Templates carry coach attribution and a min–max monthly cost
  range across stores, and apply their serving schedules when added.
- **Accounts & plans** — register/login with scrypt-hashed passwords and signed-cookie
  sessions; Free / Pro / Coach plans.
- **Partners page** (`/partners`) — the retailer pitch: high-intent restock traffic,
  the flywheel model, and how catalogue integration works.

## API (quick reference)

| Method | Endpoint | Purpose |
|--------|----------|---------|
| `GET`  | `/api/bootstrap` | Session + reference data (retailers, categories, goals, frequencies, coaches) |
| `GET`  | `/api/supplements?q=&category=` | Catalogue with cheapest + per-serve price |
| `GET`  | `/api/library` | Templates + expert stacks with cost ranges |
| `GET`  | `/api/coaches` | Coaches |
| `POST` | `/api/auth/signup` · `/login` · `/demo` · `/logout` | Auth |
| `GET`  | `/api/protocol` | Tracked stack with run-out dates (auth; triggers auto-restock) |
| `POST` | `/api/protocol/add` · `/add-stack` | Add supplement / template (auth) |
| `GET`  | `/api/protocol/:id/quote` | Delivered prices + bundle suggestion (auth) |
| `POST` | `/api/protocol/:id/reorder` | Place reorder, optionally bundled (auth) |
| `POST` | `/api/protocol/:id/frequency` | Change serving schedule (auth) |
| `POST` | `/api/settings` | Approve-before-buying vs auto-restock (auth) |
| `DELETE` | `/api/protocol/:id` | Remove from protocol (auth) |
| `GET`  | `/api/orders` | Reorder history, auto orders flagged (auth) |
| `POST` | `/api/contact` | Store a contact message |

---

*Protocol may earn commissions from retailer links at no extra cost to you.
© 2025 Protocol Health Pty Ltd — beta, launching in Australia 2025.*
