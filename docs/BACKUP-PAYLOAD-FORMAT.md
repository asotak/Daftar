# Backup payload format

The application currently stores case records in the legacy localStorage database and binary attachments in the dedicated IndexedDB database `daftar-attachments`.

## Version 2 payload

`js/backup-payload.js` defines an explicit payload envelope inside the existing encrypted/plain JSON backup:

- `backupFormat`: `daftar-backup-payload`
- `backupVersion`: `2`
- `attachments`: records tied to an existing case ID, with original name, MIME type, byte size, creation time, and base64-encoded bytes.

The codec enforces a 20 MiB per-file limit, a 32 MiB total attachment limit, 5,000 attachment records, with a 32 MiB aggregate store ceiling, supported MIME types, unique IDs, case ownership, and exact decoded byte lengths. The 32 MiB aggregate attachment limit leaves room under the existing 50 MiB encrypted-plaintext ceiling for case data and JSON/base64 overhead.

Legacy payloads without attachment metadata remain valid and decode to an empty attachment list. Decoding is non-destructive: it returns a separate database object and Blob records. Applying decoded records to IndexedDB and replacing the live case database must be handled by the restore coordinator only after explicit user confirmation, with a verified recovery snapshot and rollback strategy.

This codec is an isolated foundation. Until the UI export/import and Google Drive flows call it and round-trip restore tests pass, backups must not be described as containing attachments.
