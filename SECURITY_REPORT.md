# Security pass — v2

## Implemented and verified

- D1 remains accessible only through the server-side `DB` binding; no database credential or API token is shipped to the browser.
- API methods are limited to `GET` and `HEAD`; unsupported methods return `405`.
- Database queries use bound parameters, including edition status and year.
- API year input is allowlisted to a four-digit `20xx` value and must match a published edition.
- API failures return generic messages without database details.
- CSS and JavaScript are external files, enabling a strict Content Security Policy without `unsafe-inline`.
- Static and API responses receive HTTPS/HSTS, anti-frame, `nosniff`, referrer, and permissions headers.
- No cross-origin API access is enabled.
- Source secret-pattern scan, JavaScript syntax checks, API security tests, calculator dataset tests, and SQLite seed validation pass.
- Annual seed generation no longer emits unsupported SQL transaction statements.

## Deliberately not added

Authentication, passwords, sessions, row-level security, user-record encryption, upload restrictions, login rate limits, and CAPTCHA were not added because the app has no accounts, user records, write endpoint, or file upload. Adding them would increase complexity without protecting an existing asset.

## Local follow-up

- Preserve the real `database_id` from your current `wrangler.jsonc` when applying this ZIP.
- Run `npm install`, then `npm run security:audit` on a network-enabled machine.
- A Git-history purge was not performed because this source snapshot contains no `.git` history and the source scan found no credential pattern. If a real credential was ever committed, rotate it first, then clean the repository history separately.
