# Integration capability matrix — SNP 2.0

Status legend: **Implemented & tested** · **Partial** (works with stated limits) · **Deferred** (not built in this release).

| Integration | Status | How it works | Tested how | Limits / fallback | Founder must configure |
|---|---|---|---|---|---|
| One-line note / pasted text | Implemented & tested | Local rule-based extraction → review → atomic commit | Unit + acceptance tests; browser E2E (quick capture, inbox) | Complex sentences may not be classified; they stay in the source and the project's timeline report event | Nothing |
| Markdown / TXT files | Implemented & tested | Drag-drop or file picker; SNP handoff format recognised | Unit + E2E (linked folder file) | — | Nothing |
| DOCX | Implemented & tested | Built-in ZIP + `word/document.xml` reader (no new dependency) | Unit test with a real DOCX created by `/usr/bin/zip` | Text only; tables flattened; images ignored | Nothing |
| PDF | Partial | Best-effort extraction of simple text streams | Unit test of the fallback path | Scanned PDFs and Persian PDFs with custom font encodings are not readable; a warning tells the founder to paste a summary; no OCR | Nothing |
| Telegram | Partial (export/import) | Telegram Desktop "Export chat history" → JSON (or HTML); each message keeps its own date and author | Unit test + E2E import from a linked folder | No live connection to Telegram accounts or bots; nothing is ever sent to Telegram | Export from Telegram Desktop when needed |
| ChatGPT | Partial (handoff) | Copy the provided prompt into ChatGPT; paste the structured summary into SNP | E2E with an SNP-handoff Markdown file | No API connection; SNP never sends content to ChatGPT | Nothing |
| Local folders (technical documents) | Implemented & tested | User-selected, read-only roots; incremental scan (size+mtime, then SHA-256); "new / changed after import / imported" status; last sync time | Unit tests (traversal, symlink escape, home/root/data refused, incremental, removal) + HTTP E2E (originals' hash and mtime unchanged) | Sync is manual (button), no background watcher; max 5,000 files, depth 8, 20 MB per file | Add folder paths in Inbox → پوشه‌های محلی |
| External AI extraction (Claude/ChatGPT API) | Deferred | — | — | Off by default; confidential documents may never be sent; local extraction is used | Not available in this release |
| Email / calendar / accounting / banking | Deferred | — | — | Use Markdown/CSV/PDF exports | — |
| Report export | Implemented & tested | Markdown, CSV (UTF-8 BOM, formula-safe), PDF (macOS app: direct save; browser: print to PDF) | Browser E2E (external report redaction), unit tests | No automatic sending of any report | Nothing |
| macOS app | Implemented & tested (build) | Electron shell + standalone Next.js server; folder picker and PDF save via IPC | `npm run package:mac` incl. production smoke test; headless production server migration test | Ad-hoc signed: first launch needs "Open Anyway"; notarisation requires an Apple Developer ID | Optional: Apple Developer ID for notarisation |

No integration performs external messaging, financial commitments or approvals. Live synchronisation is not claimed for any external service.
