# `sneha_mobile/` (Flutter): frozen

Status: **frozen as of 2026-10-22** by owner decision. Active development is on the React/Vite web app, which is also packaged for Android through Capacitor in `android/`.

## Current state (as audited)
- A single-file Flutter app: `sneha_mobile/lib/main.dart` (919 lines), plus a standard Android shell (`sneha_mobile/android/`, Kotlin `MainActivity`).
- It is not connected to the web app's data, to any backend, or to authentication. Its concepts duplicate parts of the web app.
- Tests: only the generated `sneha_mobile/test/` scaffold.

## Rules while frozen
- Do not delete, rewrite, refactor or add features.
- Modify files only for a critical security issue, or for an explicitly approved shared-contract migration.

## Conditions to resume
1. The backend API contract (`/api/*`, see `docs/ARCHITECTURE.md`) is stable and versioned.
2. The authentication flow (Supabase Auth, email + password) and care-team roles are finalised.
3. The sync protocol (`/api/sync/push`, `/api/sync/pull`) is documented and tested.
4. The owner explicitly approves resuming, and decides whether Flutter replaces or complements the Capacitor build.
