# Homebase

Homebase is a local-first household management platform for keeping track of
the things a household owns and the care they need. The first release brings
asset records, warranty dates, recurring maintenance, repairs, and their costs
into one practical overview.

## What it solves

Household information is often scattered across receipts, manuals, calendars,
and memory. Homebase gives that information a shared structure: an asset has a
lifecycle, maintenance follows a schedule, and repairs remain part of its
history.

## Features

- Dashboard totals and category distribution calculated from saved records.
- Asset creation, editing, search, condition, operational status (in use, needs repair, or in storage), independent archive/restore, and detail history.
- Warranty periods and an at-a-glance expiry view.
- Due, overdue, and completed maintenance with recurring schedule advancement.
- Repair records, maintenance costs, and chronological asset activity.
- Fictional seed records so the app is useful on first launch.
- Responsive interface and browser Local Storage persistence.

## Technology

- Angular 22 standalone components, Router, signals, and reactive forms.
- TypeScript with strict compiler and Angular template checks.
- Vitest through Angular's unit-test builder.
- Browser-native Local Storage; no server or external service is required.

## Architecture

The code is organized by feature under `src/app/features`. Domain models and
date, validation, recurrence, and reporting rules live in `src/app/core`, away
from presentation components. `HomebaseStore` owns application state and
delegates persistence to `LocalStorageRepository`; a versioned database
envelope makes future storage adapters possible without coupling UI features
to browser storage.

Recurring maintenance is represented as one task plus a completion history.
Each completion advances its scheduled due date from a stable schedule anchor;
it does not create an unbounded set of copied tasks. Repair records and
completed maintenance are separate activity entries, making asset costs and
history auditable.

## Run locally

Requirements: Node.js 22.18+ and npm. No network service, Docker, credentials,
or external APIs are needed at runtime.

```bash
npm install
npm start
```

Open the local URL printed by Angular CLI (normally `http://localhost:4200`).
If that port is occupied by another local app, use `npm start -- --port 4202`.
Your records are saved in this browser profile. Clearing browser site data
removes the local database; a data export/import workflow is a planned
follow-up.

## Tests and production build

```bash
npm test -- --watch=false
npm run typecheck
npm run build
```

## Current capabilities and boundaries

This version is a single-household, single-browser application. It has no
accounts, synchronization, cloud backup, document attachments, import/export,
multiple-property profiles, or server-side access. Use made-up records for
testing and demonstration.

## Future development

Potential next milestones include multiple properties and household members,
responsibility assignment, portable backup/import, richer recurrence rules,
maintenance budgets, receipt/document handling, and replacement planning.
These are roadmap items rather than implemented features.

## License

MIT. See [LICENSE](./LICENSE).
