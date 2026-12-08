# Atlas CMMS rebuild: project memory

Last updated: 2026-12-07. Keep this file current; it is how a new session (local or cloud) picks the work back up.

## What this is

Stephen's customized copy of **Atlas CMMS**, an open-source maintenance management system (work orders, assets, preventive maintenance, parts, meters, requests). Upstream is [Grashjs/cmms](https://github.com/Grashjs/cmms), dual-licensed AGPLv3 / commercial (see `LICENSE` and `COMMERCIAL_LICENSE.MD`).

Goal: a maintenance app so easy to use that "everyone wants to use it". The focus so far is the **mobile app** (React Native / Expo, `mobile/`), reworking its UI and workflows for field technicians. Started as a planned ten-week project in August 2026.

- Fork: https://github.com/stephen20020/cmms (public, because GitHub forks of public repos are public. AGPL also expects source to be published for anything run as a network service.)
- Local checkout: `~/ATLAS-CMMS` on Stephen's Mac.
- History: the work was done in Cursor on 2026-08-09 and 2026-08-10. That transcript lives at `~/.cursor/projects/Users-stephenwheeler-ATLAS-CMMS/agent-transcripts/`.

## Repo layout

| Folder | What it is |
|---|---|
| `mobile/` | React Native / Expo app. Most of our changes live here. iOS project in `mobile/ios` (`AtlasCMMS.xcworkspace`, bundle id `com.cmms.atlas`). |
| `api/` | Spring Boot (Java) backend. |
| `frontend/` | React web app. |
| `home/` | Next.js marketing site (upstream). |
| `docker/` | **Ours.** Self-hosted Docker stack for local dev (Postgres, API, frontend, MinIO, nginx). |
| `docs/` | **Ours.** This file and the upstream sync guide. |

Old leftovers on the Mac, safe to ignore: `~/atlas-restructure-backup-20260810-091221` (a backup from when the app briefly sat at the repo root before moving back into `mobile/`), `~/ATLAS CMMS` (empty except a stray Xcode workspace), `~/Documents/ChatGPT/Atlas` (empty git repo).

## Branches

| Branch | Purpose |
|---|---|
| `main` | Mirror of upstream `main`. Never commit custom work here. |
| `feat/mobile-ux-overhaul` | All custom work so far: 23 commits on top of upstream as of 2026-08-09. |

## What has been done (all on `feat/mobile-ux-overhaul`)

Foundation
- Self-hosted Docker stack under `docker/`, with fixes so the phone or simulator can reach the local backend.
- `typecheck` script; a `GoogleService-Info.plist` template so a fresh clone builds.
- Design tokens and typed theme colors; dark mode (system or manual).
- Deep links fixed to point at routes that exist.

Work orders and PM
- Work order list rebuilt on FlatList with working filters.
- Work order detail grouped into sections; **Start work** button sets status to In Progress in one tap.
- Create work order: sectioned form (Basics, Assignment, Checklist, More). You can add several tasks at once, and saving opens the new work order.
- Preventive maintenance list, detail, create and edit screens, plus "coming up" view.
- API fix: a PM schedule can be paused, and PATCH no longer wipes fields that were left out.

Field use
- Home screen "My Day" feed replaces the counter grid.
- Search across work orders, assets, locations and parts.
- Offline queue for the riskiest field actions (status, tasks, timer, comments, photos), with a connectivity banner. Hardened with a mutex and a single-flush guard.
- Typed errors; notifications pull-to-refresh actually reloads.

Consistency and accessibility
- Shared `EntityListCard` / `PaginatedEntityList` used on every list screen.
- Screen reader labels on search bars and filter chips.
- Asset downtime tab; asset status updates send only `{ status }`.
- Sectioned create forms for requests, assets, locations, parts, meters, PMs and user invites; create menu rows have descriptions. (Committed 2026-12-07; it was left uncommitted in August.)

## Known gaps and next steps

1. **Catch up with upstream.** Upstream is 449 commits ahead (v1.9.0, December 2026). A trial merge gives 11 conflicts, all in `mobile/`: `App.tsx`, `SingleTask.tsx`, `form/index.tsx`, `AuthContext.tsx`, `i18n/translations/en.ts`, `SettingsScreen.tsx`, `SelectChecklistsModal.tsx`, `SelectTasksModal.tsx`, `WODetailsScreen.tsx`, `slices/file.ts`, `utils/api.ts`.
2. **Offline sync smoke test has never been run by hand.** Script: change a work order's status offline and check the UI updates; reconnect and check it reaches the backend; repeat for a task checkbox and a comment; kill the app mid-queue, relaunch online, check the queue drains.
3. Require-cycle warning `workOrder <-> offlineQueue <-> slices`. Small refactor.
4. Not yet exercised: asset downtime CRUD, paginated list edge cases, Android NFC, LDAP through nginx.
5. Review ideas not yet built: Request create should land on a request detail with Pending status, and its custom fields use the WORK_ORDER entity type (likely bug); a quick-create mode for assets (name, location, photo); offline create for simple entities.
6. The `home/` app has a page at `home/app/[locale]/free-cmms`, which is upstream's own, not ours.

## Licensing note (read before deploying)

A local-only, **uncommitted** edit to `api/src/main/java/com/grash/service/LicenseService.java` makes `hasEntitlement()` always return true, which unlocks the paid commercial features without a license key. It was added in the August session for "internal deployment". It is deliberately **not** committed or pushed. Don't commit it; it stays a decision for Stephen (buy a commercial license, or run without those features).

## How to run it locally

Prerequisites: Docker Desktop, Node, Xcode with CocoaPods.

1. Backend stack: `cd docker && cp .env.example .env` (fill in values; the real `.env` is git-ignored), build the API image from source with `docker build -t atlas-cmms-backend:local ../api`, then `docker compose up -d`.
   - Web app and API through nginx: http://localhost:3001 (API at `/api`).
   - MinIO: http://localhost:9000.
   - Local test login: see Stephen's notes. Credentials are not stored in the repo.
2. Mobile: `cd mobile`, put `API_URL=http://localhost:3001/api` in `mobile/.env`, run `npm install`, `npx pod-install`, then `npx expo run:ios` (or open `mobile/ios/AtlasCMMS.xcworkspace` in Xcode). Metro runs on :8081.
3. Check types with `cd mobile && npm run typecheck`.

## Decisions made

- Keep the full monorepo and keep the app in `mobile/` (chosen over a root-level or mobile-only repo, so Metro doesn't watch the backend and `api/` stays editable).
- Self-host with Docker rather than using atlas-cmms.com.
- Custom work goes on branches; `main` tracks upstream. See `docs/UPSTREAM_SYNC.md`.
