# DTHub Admin – Academic Mapping & Notes Management (v2)

A working replica of the DTHub admin portal, keeping its original layout and theme: the app launcher, header
(search, All apps, notifications, account), breadcrumbs and the same eight apps. The mapping problem is fixed,
and the portal is live: app cards show real counts and mini charts, pins can be changed, the bell shows new
activity, **Analytics** has KPIs and charts, and the **Notification center** lists every upload, mapping
change and new subscriber. Live sessions, Watermark settings and Employee access open placeholders.

## Open the dashboard

**Live review link:** `https://YOUR-USERNAME.github.io/dthub-dashboard/` (GitHub Pages serves `index.html`).
It runs entirely in the browser with sample data. Each reviewer's changes stay in their own browser.
Use *avatar menu → Reset demo data* to start over.

## Quick start – two ways to run it locally

**Option A: no install (for presenting).** Open `index.html` (same file as `dist/DTHub-Dashboard.html` after a build) in Chrome or Edge. That's it.
Everything runs in the browser, including the SQLite database and the PDF storage. Your data is kept in that
browser between visits. Use *avatar menu → Reset demo data* to start again.

**Option B: real server (for the backend team).**

```bash
npm install
npm run build
npm start            # open http://localhost:4000
npm test             # runs the acceptance scenarios
```

Both start with **sample data** so the Analytics charts have something to show: 4 mappings, 31 notes
(real generated PDFs) and 16 made-up subscribers. QRP → Surgical and QRP → Pediatrics are deliberately left
unmapped so you can create them live and show that QRP → Medical stays intact. To start with the master
data and the two recorded mappings only, run `SEED=basic npm start` (delete `data/` first).

Both options use the same rules (`shared/service.js`) and the same database schema (`shared/schema.js`).
Option B stores data in `data/dthub.sqlite` and PDFs in `data/uploads/`.

## The fix in one paragraph

The old portal stored **one editable mapping per Course + Programme**. Ticking Surgical subjects for QRP
therefore overwrote the Medical ticks. Now every **Course → Programme → Stream → Subscription plan** combination
is its own row in `mappings`, with its own ID (`MAP-0001`, `MAP-0002`, …). Saving, locking, unlocking or deleting
works on one `mapping_id` only. `UNIQUE(programme_id, stream_id, plan_id)` blocks duplicates, and any number of
different combinations can coexist. Subjects and notes hang off the mapping through many-to-many join tables.

```
courses ─< programmes ─< mappings >─ plans >─ streams
                            │                    │
                   mapping_subjects >─ subjects ─< subject_streams
                            │
     notes ─< note_links ───┘   (note_id, mapping_id, subject_id) – one PDF, many plans
subscribers ─< subscriptions >─ mappings          (subscriber sees notes of LOCKED mappings they hold)
```

Integrity rules are enforced in the database and in `shared/service.js`:

- A plan belongs to one course and one stream, and the mapping's stream and course must match it.
- A note link's `(mapping_id, subject_id)` must exist in `mapping_subjects` (composite FK), so a note can't be attached to a plan that lacks its subject.
- A note is stored once. Sharing it with another plan adds a `note_links` row (PK `note_id, mapping_id`), never a copy.
- You can't remove a subject from a mapping while notes are linked to it for that plan.
- You can't delete a mapping that still has subscribers. Deleting a mapping removes only its own links.
- Notes can be uploaded only to locked (approved) mappings. Unlocking a mapping hides its notes from subscribers until it's locked again.

## Run it

Requires Node.js 22.5 or newer (uses the built-in `node:sqlite`, so there are no native dependencies).

```bash
npm install          # build tools only: esbuild, preact, sql.js
npm run build        # → public/ (app) and dist/dthub-demo.html (single-file demo)
npm start            # http://localhost:4000   (PORT, DATA_DIR env vars)
npm test             # the 9 mandatory scenarios + extras, against the real HTTP API
```

Data lives in `data/dthub.sqlite` and PDFs in `data/uploads/`. On first start the database is seeded with the
courses, programmes, plans and subjects shown in the screen recording, plus the CPR and QRP Medical mappings.
The Pediatrics stream, plan and subjects are sample data; edit them in **Manage records**.

## Layout

| Path | What |
|---|---|
| `shared/schema.js` | SQLite schema (tables, keys, constraints) |
| `shared/service.js` | All business rules – used by the server **and** the browser demo |
| `shared/seed.js` | Seed data |
| `server/` | `node:http` REST API + static hosting, disk file storage |
| `web/` | Preact front end (`pages/overview.jsx` = Analytics, `notifications.jsx`, `mapping.jsx`, `uploads.jsx`, `subscribers.jsx`, `portal.jsx`), SVG charts in `charts.jsx` |
| `shared/sample.js` | Sample notes, PDFs and subscribers for demos |
| `tests/scenarios.test.mjs` | Section 10 test scenarios |

## REST API (summary)

```
GET  /api/bootstrap                          masters for dropdowns
GET  /api/overview?from&to                   KPIs, uploads per day, coverage, matrix, gaps (Analytics)
GET  /api/activity?limit                     activity feed (bell + Notification center)
POST|PATCH|DELETE /api/{courses|programmes|streams|plans|subjects}[/:id]
GET  /api/mappings?course_id&programme_id&stream_id&plan_id&status&q
GET  /api/mappings/find?programme_id&stream_id&plan_id
POST /api/mappings                           {programme_id, stream_id, plan_id, subject_ids[], lock}
PUT  /api/mappings/:id/subjects              {subject_ids[]}       (draft only; touches this mapping only)
POST /api/mappings/:id/lock | /unlock
DELETE /api/mappings/:id
GET  /api/notes?mapping_id&subject_id&…      POST /api/notes?meta={json}  (body = raw PDF)
PATCH /api/notes/:id   PUT /api/notes/:id/file   PUT /api/notes/:id/links {mapping_ids[]}
DELETE /api/notes/:id/links/:mappingId       DELETE /api/notes/:id
GET  /api/share-targets?subject_id
GET|POST|PATCH|DELETE /api/subscribers[/:id]   POST /api/subscribers/:id/token
GET  /api/portal/:token                      GET /api/portal/:token/notes/:id/file
```

## Integrating with the existing DTHub

- **Auth:** the admin API has no login of its own. Put `/api/*` (except `/api/portal/*`) behind the existing DTHub OTP session/middleware. Portal routes are protected by the subscriber's random token.
- **Database:** the schema is plain SQL and ports directly to MySQL or Postgres (`AUTOINCREMENT` → `AUTO_INCREMENT`/`SERIAL`).
- **Migrating old data:** for each existing programme mapping, insert one `mappings` row per ticked plan, using that plan's `stream_id`. Copy the ticked subjects into `mapping_subjects` for each new row, then point existing notes at the matching row through `note_links`. Review any programme where both Medical and Surgical plans were ticked together, because the old system couldn't keep their subject lists apart.
- **Files:** `server/db.js → diskFiles()` is the storage adapter. Swap it for S3 or other object storage by implementing `put/get/del`.
- **Subscribers:** if subscriptions already come from your payments system, fill in `subscriptions (subscriber_id, mapping_id)` from it instead of adding subscribers by hand.

## Not included

Login, Live sessions, Watermark settings and Employee access appear on the launcher but open a placeholder. They weren't part of this brief.
