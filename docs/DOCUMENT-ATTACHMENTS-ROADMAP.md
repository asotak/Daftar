# Daftar: document attachments and storage roadmap

## Verified baseline (2026-11-30)

Repository: `asotak/Daftar`, default branch: `main`.

### Current document feature

- The case screen has a document form for title, document type, status, and storage location.
- Adding a document creates only a metadata record in `case.docs`.
- The UI explicitly says that only the document list is stored, not the file itself.
- The current document repository operates on in-memory metadata arrays.
- There is no file input in the case-document section and no attachment preview/open/download workflow.

### Current persistence and backup

- Case data is still serialized through `js/case-store.js` to the legacy localStorage key `daftar-parvandeh-v1`.
- `js/indexeddb-driver.js` exists, but its header and application wiring confirm it is not connected to the live app. Its current key/value contract stringifies values and is not a binary attachment store.
- The Service Worker currently caches the IndexedDB driver and migration helpers, but caching a script does not mean the app uses it.
- Existing backup encryption serializes the current application database object. Since binary document contents are not part of that object, current backups cannot contain actual attachment files.
- Do not migrate or delete legacy localStorage data as part of the attachment work.

### Recent GitHub state

- Google Drive backup diagnostics PR #4 is merged into `main` (merge commit `d8953d49b639a2f951fc8e93e4604ae7aebda55f`).
- The current Service Worker cache version is `v57` on the active feature branch.

## Delivery plan and current implementation status

### Phase 1 — binary attachment storage foundation

**Implemented and merged in PR #5** (`1ce249f`): a dedicated IndexedDB Blob store and synthetic-file tests. The codec and backup validation foundation were added in PR #6 (`9162d40`).

- Add a dedicated IndexedDB database/object store for binary files; do not overload the legacy string-only key/value driver.
- Store Blob/File bytes with metadata: attachment ID, case ID, display name, MIME type, size, created timestamp, and optional document metadata.
- Provide safe asynchronous operations: add, get, list by case, delete, and close.
- Validate IDs, case IDs, supported file types, and a conservative per-file size limit.
- Never store file bytes as base64/data URLs in localStorage.
- Add isolated tests using synthetic files only.

### Phase 2 — connect the case document UI

**Complete in `main` (PR #7).** Multi-file upload, case association, attachment listing, image/PDF open, download, and explicit deletion are available while old metadata-only document records remain compatible.

- Add multi-file selection for images and common office/PDF formats.
- Associate every file with the currently open case.
- Show attachment name, type, size, upload date, and preview/open/download controls.
- Preserve existing metadata-only document records and old cases.
- Delete attachment bytes only after an explicit user action; handle metadata/file consistency safely.

### Phase 3 — full backup and restore

**Complete in `main` (PR #7).** The version 2 payload includes attachment bytes, validates ownership and limits, and is used by plain, encrypted, and Google Drive backup flows. Restore previews case/file counts, requires separate confirmation, snapshots case data, verifies both stores, and attempts rollback on failure. Legacy backups remain readable; restoring one intentionally replaces attachments with an empty set.

- Extend backup format with a versioned attachment manifest and binary payload representation.
- Include attachment bytes in encrypted backups, enforce total size limits, and validate every attachment on restore.
- Keep backward compatibility with existing backups that contain no attachments.
- Restore must be previewed and explicitly confirmed; never overwrite existing data silently.
- Test backup/restore round-trips with generated sample files only.

### Phase 4 — safe storage migration

- Keep the existing localStorage case database as the source of truth until a separately reviewed migration is ready.
- Create and verify a recovery backup before any migration.
- Copy, read back, compare, and only then switch reads/writes; retain rollback and never delete the original during initial rollout.

### Phase 5 — cloud and Android

- Google Drive consent flow and scope handling were updated in PR #8; automated tests pass. A device-level OAuth and real Drive upload/download test is still required before treating cloud backup as manually verified.
- Keep cloud backup manual and encrypted.
- Prepare the same web/PWA code for Capacitor Android, preserving offline operation.

## Safety and release rules

- Work on feature branches and open pull requests; do not push unreviewed changes directly to `main`.
- Do not use real client/case documents for development or tests.
- Attachment upload is now included in the deployed web/PWA release after PR #7's full CI suite passed. Do not use real client documents until manual end-to-end upload, backup, restore, and device checks are completed.
- No migration of the existing localStorage case database has been started.
- Never claim a backup is complete unless both case data and attachment bytes are included and verified.
