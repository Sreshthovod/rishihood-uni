# Offline website and cloud sync (Prompt 10, website)

## Offline website
`vite-plugin-pwa` (Workbox) installs a service worker on the **website only**. It's not registered inside the Android app. Configuration: `vite.config.ts`; registration and the update notice: `src/services/pwa.ts`.

- **Works offline:** the app, styles, the self-hosted fonts (`public/fonts`, SIL OFL), the logo and the 60 recorded voice prompts. That's about 4 MB, stored on first visit.
- **Needs the network:** the theme videos (54 MB, never stored), the built-in internet pictures (kept after first view, 30 days), `/api` (never cached), speech recognition (Chrome uses Google's servers; tap answers work offline), and Gemini suggestions and report wording (the screens say so when offline).
- **Updates:** a new version is announced to caregivers ("A new version of SNEHA is ready — Reload now"). It's never applied in the middle of a patient session. `sw.js` is served with `Cache-Control: no-cache` (`vercel.json`).

**Verified (2026-10-23, REA, production build):** the app was loaded, then its server was **stopped**. A reload still opened the app, showed Today's Plan, started a patient session and saved a tapped answer. A request to `/api/me` then failed, confirming the server was down.

## Sync
Code is in `src/services/sync/`:
- `engine.ts`: one sync pass;
- `mappers.ts`: device ⇄ server formats;
- `SyncProvider.tsx`: when to sync;
- `types.ts`.

Storage: Dexie version 6 table `sync` plus `meta`. Server API: `/api/patients`, `/api/sync/push`, `/api/sync/pull`.

- **When:** sync is automatic for a signed-in caregiver. It runs at start-up, on sign-in, when the connection returns, every 2 minutes, and 5 s after records change. Only one sync runs at a time.
- **Saved first on the device:** sessions and answers are saved per answer. Nothing waits for the network, and a session resumes within 30 minutes after a restart.
- **Waiting to upload** is derived, not queued. A record is waiting when its fingerprint (SHA-256 of what would be sent) differs from the one the server last accepted, so nothing can be lost or queued twice.
- **What uploads:**
  - the patient profile (photos stay on the device);
  - activity sessions and answers;
  - caregiver notes (older ids get a stable cloud id; notes without a recorded time are counted, not sent);
  - Memory Bank entries without a photo.
- **Stays on this device:** photos, daily plans, reports, the question bank, and demo patients.
- **Retries are safe:** if the connection drops after the server saved a batch, the next pass resends it and the server answers "duplicate". No record is ever doubled.
- **Conflicts:**

  | Record | When the cloud copy differs |
  |---|---|
  | Session or answer | Flagged; this device's copy is never overwritten |
  | Memory or profile changed on two devices | The caregiver chooses "Use the cloud version" or "Keep this device's version" |
  | Profile changed only in the cloud | Applied, but only when no patient session is on screen |

- **Access:**

  | Situation | What happens |
  |---|---|
  | Caregiver removed from the care team | Sync stops with a message; records stay on the device |
  | Patient id registered to another account | Never overwritten |
  | Account has read-only access | Says so |

- **Clocks:** the server orders changes by its own sequence. Device times only date the records. If the device clock is more than 5 minutes off the server's `Date` header, the caregiver sees a warning.
- **Status:** the caregiver header pill ("Offline · n waiting", "All uploaded", "Sync needs attention") and the Caregiver Account card show:
  - records saved on the device;
  - records waiting to upload;
  - the last upload;
  - conflicts and refused records, with reasons;
  - what stays on the device;
  - "Sync now".

  The patient screen shows nothing about sync.

**Verified against the real Supabase project (2026-10-23):**
1. Device A recorded a session (3 answers), a note and a memory offline: 6 waiting.
2. Back online, the patient was registered and all 6 uploaded.
3. A second sync sent nothing new, and Supabase still held 3 answers.
4. Device B downloaded everything.
5. All test data was deleted.

## Data on the device
Browser storage is **not encrypted** and is readable by anyone using the same browser profile. To reduce the risk:
- SNEHA asks the browser to keep its storage (`navigator.storage.persist()`) after sign-in, so records aren't evicted;
- "Sign out and remove data from this device" (Caregiver Account) deletes this patient's records from the device. It warns first if anything is still waiting to upload, and the cloud copy is kept.

**Recommendations:** use a device lock and a personal browser profile, and sign out on shared computers.

## Tests
`src/services/sync/engine.test.ts` (15) runs the engine against the **real server handlers** (with the in-memory test database) through a fake network. It covers:
- offline start;
- a session completed offline, then uploaded;
- a restart with a session that closes later;
- a connection lost after the server saved (no doubles);
- one sync at a time;
- demo patients and signed-out devices;
- notes without a time;
- a raw-record conflict (never overwritten);
- memory and profile conflicts, and both choices;
- profile changes deferred during a patient session;
- a second device downloading;
- revoked access;
- another account's patient;
- clock drift.

**Mutation checks:** each of these breaks fails at least one test:
- changed records not re-uploaded;
- conflicts silently accepted;
- profile applied during a session;
- demo patients uploaded;
- removed access re-creating the patient;
- sending while offline.
