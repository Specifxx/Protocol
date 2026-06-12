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
  progress bar (healthy / low / critical), a live ticking countdown to the next dose,
  and a reorder button. Supply is computed server-side from pack size and dose.
- **Best-price reorder** — opens a comparison across all six partner retailers, sorted
  cheapest-first, and records the order. Reordering tops the supply back to 100%.
- **Supplement repository** — searchable, filterable catalogue sourced from partner
  stores. Tap to add to your protocol; it persists to your account.
- **Expert library** — one-tap "stacks" that add several supplements at once.
- **Accounts & plans** — register/login with scrypt-hashed passwords and signed-cookie
  sessions; Free / Pro / Coach plans.

## API (quick reference)

| Method | Endpoint | Purpose |
|--------|----------|---------|
| `GET`  | `/api/bootstrap` | Session + reference data (retailers, categories, coaches) |
| `GET`  | `/api/supplements?q=&category=` | Catalogue with cheapest price |
| `GET`  | `/api/library` | Expert protocols |
| `GET`  | `/api/coaches` | Coaches |
| `POST` | `/api/auth/signup` · `/login` · `/demo` · `/logout` | Auth |
| `GET`  | `/api/protocol` | Current user's tracked stack (auth) |
| `POST` | `/api/protocol/add` · `/add-stack` | Add supplement / stack (auth) |
| `POST` | `/api/protocol/:id/reorder` | Reorder + top up supply (auth) |
| `DELETE` | `/api/protocol/:id` | Remove from protocol (auth) |
| `GET`  | `/api/orders` | Reorder history (auth) |
| `POST` | `/api/contact` | Store a contact message |

---

*Protocol may earn commissions from retailer links at no extra cost to you.
© 2025 Protocol Health Pty Ltd — beta, launching in Australia 2025.*
