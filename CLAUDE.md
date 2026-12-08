# Atlas CMMS (Stephen's fork)

Read `docs/PROJECT_MEMORY.md` first: status, what's done, what's next, how to run it. Upstream sync workflow: `docs/UPSTREAM_SYNC.md`.

## Working rules
- Stephen is not a professional developer. Explain in plain English, and keep replies short.
- Custom work goes on branches off `feat/mobile-ux-overhaul`. `main` mirrors `upstream/main` and only fast-forwards.
- Remotes: `origin` = stephen20020/cmms (push), `upstream` = Grashjs/cmms (fetch only).
- Never commit `.env` files, keys, `GoogleService-Info.plist` or local test credentials.
- Never commit the local `LicenseService.java` entitlement bypass (see the licensing note in PROJECT_MEMORY).
- Most work is in `mobile/` (Expo / React Native). Before committing mobile changes, run `cd mobile && npm run typecheck`.
- Update `docs/PROJECT_MEMORY.md` when something ships or a decision is made.
