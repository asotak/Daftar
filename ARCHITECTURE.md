## Daftar modularization

This branch is the first safe migration step toward a modular web/PWA/Android app.

## Search engine

- `js/search-engine.js` is standalone, dependency-free and usable in browsers or Node.
- It normalizes Persian/Arabic letter variants, Persian/Arabic digits, diacritics and spacing.
- `matches(text, query)` supports multi-term AND matching.
- `createIndex(records, options)` builds a reusable weighted index and returns ranked results.
- Run its regression checks with `node tests/search-engine.test.js`.

## Migration principles

- Keep the existing application behavior and local data key intact during migration.
- Move one responsibility at a time; do not rewrite the entire 250 KB application in one risky change.
- Keep the web/PWA entry point compatible while preparing a Capacitor Android wrapper.
- Search must remain independent from UI, storage and calculation modules so it can index cases, clients, documents, notes and deadlines later.

## Persian date utilities

- `js/date-utils.js` owns the existing Jalali/Gregorian conversion and date parsing helpers (`SDate`).
- The module is loaded before the main application script and keeps the same browser global API, so existing callers continue to use `window.SDate` unchanged.
- It also exports through CommonJS for isolated Node regression tests.

## Legacy case storage adapter

- `js/case-store.js` isolates access to the existing `localStorage` record.
- The storage key remains `daftar-parvandeh-v1`; the persisted JSON shape is unchanged.
- `keysResult()` distinguishes successful empty enumeration from a storage-access failure; the legacy `keys()` API remains available for compatibility.
- The adapter also owns raw recovery snapshot reads/writes, key enumeration and removal.
- It does not migrate, rename, normalize, or delete case fields. Existing normalization and business logic remain in the legacy application for now.
- Restore verification and rollback continue to run in the application, using the adapter for storage access.
- Run its isolated regression checks with `node tests/case-store.test.js`.


## Case repository

- `js/case-repository.js` owns the in-memory case collection primitives: `findById`, `create`, `updateById` and `removeById`.
- Creating preserves the existing newest-first insertion order. Removing returns a filtered array, matching the prior delete behavior without mutating the old array.
- The main case form's scalar fields, intake fields, fee, status and state now route through `updateById`. Existing validation, change logging, rendering and persistence remain in the application.
- The repository does not write storage, normalize records, generate IDs, or define the case schema. Those remain explicit application responsibilities.
- Run its isolated regression checks with `node tests/case-repository.test.js`.


## Party repository

`js/party-repository.js` isolates the in-memory collection operations used for additional case parties:

- `add(collection, record)` appends a record to an existing array and returns it; invalid inputs return `null`.
- `removeById(collection, id)` returns a filtered array without mutating the original collection.

The application continues to own party validation and workflow concerns, including name checks, national-ID validation, cross-case conflict warnings, ID generation, persistence, rendering, and notifications. The module does not change the stored party schema or localStorage format.


## Session repository

`js/session-repository.js` isolates in-memory session operations: adding and finding sessions, toggling completion, updating the result text, removing a session, and mapping a session to a deadline seed or timeline event. The application remains responsible for date validation, ID generation, persistence, rendering, navigation, and user notifications. The existing session record shape and stored data format are preserved.


## Document repository

`js/document-repository.js` isolates in-memory document-list operations: adding a document entry, finding it by ID, updating its status, and removing it. The application remains responsible for required-field validation, ID generation, persistence, rendering, and notifications. The current feature stores document metadata only (not file contents); this module preserves that behavior and the existing record shape.


## Note repository

`js/note-repository.js` isolates in-memory note operations: adding, finding, and removing note records. Note text, type, date, validation, persistence, rendering, and notifications remain application responsibilities; the existing note record shape is unchanged.

## Deadline repository

`js/deadline-repository.js` isolates in-memory deadline operations: adding and finding deadlines, toggling completion, updating the note attached to a deadline, and removing a deadline. Legal rule selection and date calculation, validation, persistence, rendering, and notifications remain in the application. Existing deadline records and date semantics are preserved.


## Financial repository

`js/financial-repository.js` isolates in-memory payment and expense operations and computes collected totals and expense totals by payer. Amount validation, currency presentation, persistence, and UI feedback remain in the application. Existing record fields and monetary units are unchanged. The summary includes signed numeric amounts (including refunds or reversals) to preserve the original application's arithmetic; invalid numeric values contribute zero.

## Calculation repository

`js/calculation-repository.js` isolates adding, finding (by ID or tool), and removing saved calculation results. Calculation algorithms, legal assumptions, result generation, notes synchronization, persistence, and presentation remain outside the repository. Existing result records and IDs are preserved.

## Legal calculation engine

- `js/legal-calculations.js` contains pure calculation logic for index-based debt/cheque adjustment, including partial payments entered as `index=amount` lines.
- The module accepts normalized numeric principal and index values, parses Persian/Arabic digits in partial-payment lines, validates monotonic index order and payment bounds, and returns calculation rows without touching the DOM or case storage.
- The general calculator UI remains responsible for input collection, notices, display, and saving results to the existing case model.
- Regression coverage: `node tests/legal-calculations.test.js`.
- This extraction preserves the existing formula and assumptions; it does not establish legal entitlement under Civil Code Article 522 or cheque case law.

## Labor calculation engine

- \`js/labor-calculations.js\` contains pure calculation logic for the worker claims worksheet: proportional annual bonus, wage arrears, unused leave, approved overtime/other claims, advances already paid, and the remaining balance.
- The module returns structured rows and legal-context notes without reading the DOM, formatting currency, or modifying case storage.
- The existing worksheet UI continues to collect inputs, format the output, and save results through the current calculation/note repositories.
- Regression coverage: \`node tests/labor-calculations.test.js\`.
- The extraction preserves the worksheet's current assumptions and does not independently verify legal entitlement or current-year wage rates.

## Service award calculation engine

- \`js/service-award-calculations.js\` extracts the existing service-award/end-of-employment calculation from the labor worksheet.
- The module calculates completed service years, remaining days, optional proportional partial-year treatment, the existing Article 32 multiplier, and the current Article 24 one-year eligibility gate.
- Calendar arithmetic is injected through \`addMonths\`; the UI continues to parse Persian dates with the existing date utility, so calendar behavior remains centralized and unchanged.
- The module returns structured rows and notes. The UI remains responsible for formatting and rendering.
- Regression coverage: \`node tests/service-award-calculations.test.js\`.
- This is a behavior-preserving extraction, not a legal review of eligibility, wage basis, or partial-year doctrine.

## Overtime and leave calculation engines

- The labor calculation module now also exposes \`calculateOvertime\` for overtime, night work, night overtime, Friday work, and shift premiums.
- \`calculateLeaveRedemption\` calculates accrued leave, carried leave subject to the existing nine-day-per-year cap, used days, remaining days, and redemption amount.
- The existing worksheet remains responsible for collecting inputs, Persian number formatting, and rendering results.
- Regression tests cover normal and shift-work overtime, leave accrual, hazardous-work leave, and carry-over caps.
- Existing coefficients and explanatory legal notes were retained; this extraction does not independently validate their legal interpretation.

## Social insurance calculation engines

- \`js/social-insurance-calculations.js\` contains independent calculation functions for unemployment benefits, retirement pensions, disability benefits, and survivors' shares.
- The existing UI remains responsible for reading form values and formatting currency; the module returns structured rows, notes, and numeric summaries.
- Regression tests cover the principal branches, caps, dependent additions, eligibility estimates, and missing inputs.
- These calculations preserve the previous worksheet formulas and notes; they are estimates and do not replace eligibility decisions by the Social Security Organization.


## Sickness benefit calculation engine

- `js/social-insurance-calculations.js` also exposes `calculateSickness` for wage-replacement benefits during illness or work incapacity.
- It preserves the current UI assumptions for dependent rates, hospitalization, the three-day waiting period for ordinary non-hospitalized illness, minimum-wage floor, and employer-paid wage exclusion.
- The UI continues to collect form inputs and format/display the structured result; regression coverage includes the waiting period, rate branches, employer exclusion, and missing inputs.


## Case item repository

- `js/case-item-repository.js` provides shared in-memory `add`, `findById`, and `removeById` primitives for case sub-record collections.
- The application uses it for claims, charges, timeline events, change-log entries, and deadline-calculation records; domain validation, charge synchronization, ID generation, persistence, and UI behavior remain in the application.
- The repository does not rename fields or alter the legacy JSON schema. Regression coverage: `node tests/case-item-repository.test.js`.


## Backup manager

- `js/backup-manager.js` centralizes backup payload validation and bounded pre-destructive recovery snapshots while delegating bytes and persistence to the existing `CaseStore` adapter.
- It preserves the legacy JSON payload and `daftar-recovery-` localStorage namespace; the application remains responsible for user confirmation, file download/upload, and transactional restore verification.
- Recovery snapshots are capped at five by default. Regression coverage: `node tests/backup-manager.test.js`.


## Async storage foundation (opt-in only)

- `js/storage-driver.js` defines the Promise-based string key/value contract (`get`, `set`, `remove`, `keys`) and an in-memory reference driver for tests.
- `js/indexeddb-driver.js` implements that contract with a versioned IndexedDB object store. It is intentionally not connected to the live application; the current synchronous `CaseStore` and legacy localStorage key remain authoritative.
- `js/storage-migration.js` provides an explicit, backup-gated copy from the legacy adapter into an empty async destination. It verifies every value and the final key set, never deletes or rewrites source data, and attempts to remove partial destination writes after failure.
- Migration must not be enabled as part of normal startup until application call sites are converted to async operations and device/browser restore tests are complete.
- Run isolated checks with `node tests/storage-driver.test.js`, `node tests/indexeddb-driver.test.js`, and `node tests/storage-migration.test.js`.
- The IndexedDB regression test uses a deterministic API test double under Node; it does not replace real-browser, quota, private-mode, multi-tab, or Android WebView testing.

## Google Drive encrypted backup transport boundary

- `js/drive-backup-adapter.js` is a provider boundary only: it accepts an injected Drive transport and never performs OAuth, HTTP requests, token storage, or background work itself.
- The adapter accepts a Google Drive folder ID or a standard `https://drive.google.com/drive/folders/{id}` / `/open?id={id}` reference. A URL is only a locator; it does not grant access. The currently authorized Google account must independently have permission to the folder.
- Before upload, the adapter validates the Daftar encrypted-backup envelope, reads folder metadata, and requires `capabilities.canAddChildren === true`. It uploads only the encrypted envelope as a file under the selected folder. It never creates or changes folder permissions.
- Download requires an explicitly supplied Drive file ID and the Daftar encrypted-backup MIME type; the returned envelope must still pass the envelope shape checks. The caller must then decrypt and validate it with `backup-crypto.js` and route it through the existing guarded restore flow.
- The Drive transport must be implemented with the narrow `drive.file` scope and Google Picker for user-selected files/folders where supported. Do not request broad `drive` access. Support shared-drive items with the appropriate Drive API `supportsAllDrives` options when implementing the transport.
- Google Identity Services' authorization-code model requires a backend endpoint to exchange codes and securely store refresh tokens. This app deliberately has no backend. A browser-only implementation therefore needs a user-present token flow, short-lived in-memory access tokens, and an explicit reconnect/reauthorize action when the token expires; do not persist tokens or claim unattended backup. Reassess the Android Capacitor authorization flow separately before shipping.
- No OAuth client ID, API key, account connection, cloud UI, upload, download, or sync is configured by this adapter. Credentials and consent configuration must be supplied by the owner before live integration. Regression coverage: `node tests/drive-backup-adapter.test.js`.

## Future cloud backup boundary (design only)

- Cloud storage is not a live application database and is not enabled by this branch. The local device remains authoritative and the app must remain usable offline.
- A future Google Drive integration should begin as explicit, one-way backup and restore, not bidirectional synchronization. The user must initiate and approve account connection, upload, and restore.
- Serialize a complete, validated application backup and encrypt it on-device before any network upload. Never upload case data, recovery snapshots, encryption keys, or credentials in plaintext.
- Keep provider-specific OAuth and Drive API code behind a separate backup transport adapter; do not make CaseStore, repositories, or calculation modules depend on Google APIs.
- For a user-chosen visible folder, use the narrow `drive.file` scope with Google Picker; `appDataFolder` is a separate hidden app-private location and is not the user's selected folder.
- Verify downloaded ciphertext, authenticated decryption, backup schema, and payload integrity before offering restore. Take and verify a local recovery snapshot before destructive restore.
- If two-way sync is ever requested, design it as a separate project with explicit conflict handling, versioning, tombstones, and recovery. Do not silently overwrite a newer device backup.
- The cloud feature remains backup/restore only; no two-way sync is implemented or authorized.

## Client-side encrypted backup export and restore

- `js/backup-crypto.js` implements a versioned encrypted-backup envelope using PBKDF2-HMAC-SHA-256 (310,000 iterations by default) to derive an AES-256-GCM key. Each encryption uses a fresh 16-byte salt and 12-byte nonce; authenticated additional data binds the format, version, KDF parameters, and cipher identifier.
- The live app loads the crypto module and provides separate encrypted export and encrypted restore controls in the backup settings. Export requires a confirmed passphrase; restore decrypts the selected/pasted file and then routes the recovered JSON through the existing explicit replacement confirmation, local recovery snapshot, write verification, and rollback flow.
- Encryption accepts only a structurally valid Daftar backup payload, requires a passphrase of at least 12 Unicode code points, and limits plaintext to 50 MiB. Decryption validates envelope parameters and authenticated ciphertext before parsing and validating the recovered backup.
- Passphrases and derived keys are not persisted. Wrong passphrases and ciphertext tampering fail closed with a generic decryption error. This feature performs no network requests and is not connected to Google Drive; encrypted files must be transferred by the user.
- The service-worker cache was advanced so the PWA fetches the new UI and crypto script together. Regression coverage: `node tests/backup-crypto.test.js` and `node tests/backup-ui-integration.test.js`.
- Node WebCrypto and static UI integration tests do not replace real-browser, Android WebView, device file-picker, download, or large-backup testing.


## Google account connection and private Drive backup foundation

- `js/google-drive-auth.js` isolates Google Identity Services token authorization. It requests OpenID email identity plus the narrowly scoped `drive.appdata` scope, verifies the returned account through Google's user-info endpoint, and binds the connection to the verified Google subject ID. A different account is rejected until the user explicitly disconnects the previous account.
- Only the connected account's subject ID and verified email are persisted locally. Access tokens are memory-only; after reload or expiry, the user must explicitly authorize again. No refresh token, client secret, or access token is stored. The browser token flow cannot provide unattended background uploads.
- `js/google-drive-client.js` accesses only the app-private `appDataFolder`, lists Daftar-tagged encrypted backups, creates timestamped encrypted backup files, and retrieves them after checking MIME type and app properties. It requires a token provider and the existing encrypted-envelope validator to be injected.
- The app-private folder is hidden from the normal Google Drive UI and accessible only to this application. This is intentionally narrower than a user-visible folder and avoids arbitrary folder links or broad Drive access. Users can manage the app's stored data through Google's account/app controls; uninstalling the app from Drive or deleting its app data can remove these backups.
- The backup settings now include connect/disconnect, encrypted upload, list and restore-from-Drive controls. They use the existing encrypted backup passphrase fields and send only a validated encrypted envelope. A restore downloads the encrypted file into the existing restore form; the user must enter the passphrase and separately confirm replacement. The OAuth web client ID remains an intentionally empty configuration value in `js/google-drive-config.js`; configure it in Google Cloud Console before live browser authorization can work. No live account connection or cloud transfer has yet been performed. Capacitor Android needs a separate system-browser OAuth implementation; do not embed this web token flow in an Android WebView.
- Regression coverage: `node tests/google-drive-auth.test.js` and `node tests/google-drive-client.test.js`.


### Activating Google Drive in the hosted web/PWA build

1. Create an OAuth 2.0 Client ID of type **Web application** in Google Cloud Console and enable the Google Drive API.
2. Configure the OAuth consent screen and add the Google account that will test the app as a test user while the app is in testing.
3. Add the exact hosted origin (scheme + host, no path) to Authorized JavaScript origins. Do not use a wildcard.
4. Put the resulting public Web Client ID in `js/google-drive-config.js`. It is not a client secret; never add a client secret to this static app.
5. Serve the app over HTTPS. On first connection the user chooses the account; subsequent authorization verifies the same Google subject ID. To switch accounts, disconnect first.
6. This is an interactive browser flow. It does not promise unattended/background backups. A native Capacitor Android build must use a separate native/system-browser OAuth flow and secure platform storage.

The Drive `appDataFolder` is intentionally hidden in the ordinary Drive file list. This means users will not see a normal folder to browse; the app can list and restore its own versions while authorized.
