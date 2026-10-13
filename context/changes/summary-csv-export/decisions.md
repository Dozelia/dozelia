# Decisions — summary-csv-export (S-42)

Auto-answered questions during the unattended run.

- plan — Complexity assessment / question budget → ⭐ Recommended: MEDIUM, 6 questions — new download route plus page link, no schema change; roadmap already settles the file shape.
- plan — One file with a row per event, or one file per kind? → One file, one row per event, with a kind column — roadmap Recommended answer (doctor pastes it into one sheet).
- plan — Separator and encoding for Polish-locale spreadsheets? → Semicolon separator, UTF-8 with byte-order mark, CRLF line ends, RFC 4180 quoting — Polish Excel uses `;` as list separator (comma is the decimal mark) and needs the BOM to read UTF-8 diacritics.
- plan — Number format for weight? → Fixed one decimal with a comma ("82,5"), built without Intl — stable and deterministic as the roadmap Risk requires, and a dot value such as "31.5" would be turned into a date (31 May) by Polish Excel; the weight CHECK allows 30.0–31.9.
- plan — Date format? → ISO calendar date YYYY-MM-DD as stored; file name date from todayInWarsaw — stable machine format, recognised as a date by spreadsheets; lessons: use todayInWarsaw.
- plan — Row limit: reuse the /summary caps (52/90/90) or export everything? → Export every row, paged in 1000-row pages until an empty page — a capped file "looks complete" but is not, which the roadmap Risk forbids; looping to an empty page survives a lower server max_rows.
- plan — Row order? → Chronological ascending by date; same date ordered dose, weight, nausea; same-date doses by created_at — readable top-to-bottom in a sheet; no interpretation implied.
- plan — Columns and language? → Polish header `rodzaj;data;lek;waga_kg`, kind values `dawka`/`waga`/`nudności`, drug as DRUG_LABELS — the app is Polish-only and the reader is a Polish doctor; no derived figures (nausea-per-dose counts left out).
- plan — Behaviour on a failed lookup? → No file; log code and message; redirect to /summary?error=export_failed which shows a Polish error alert — roadmap Risk + lessons "log the error of every lookup".
- plan — Route and protection? → GET /api/summary/export (prerender false); anonymous → redirect /auth/signin, Supabase unconfigured → /summary?error=service_unavailable; reads via the user's SSR client so owner-only RLS applies — follows existing API route pattern.
- plan — Phase breakdown → ⭐ Recommended: Approve phases (2 phases) — pure builder first, route+link+smoke second.

FOLLOW-UP: Polish strings (CSV header/kind values, "Pobierz CSV", export_failed message) need a native-speaker read.
FOLLOW-UP: PRD has no FR for CSV export (Open Roadmap Question 16); M-11 description is the source of record until the PRD is updated.

## plan-review (autonomous)

- plan-review — F1 (WARNING) smoke export assertions placed after the weight step cannot see doses/nausea (smoke deletes doses and clears nausea earlier) → Fix in plan: two signed-in export steps (A after "summary lists doses…", B after "summary lists the weight entry") — verified against scripts/smoke.mjs order; only option that makes every assertion satisfiable.
- plan-review — F2 (OBSERVATION) a thrown error in a page fetch would 500 instead of the no-file redirect → Fix in plan: route wraps reads in try/catch, treated as failed lookup — safer, keeps all-or-nothing.
- plan-review — Overall verdict SOUND after fixes; grounding paths/symbols OK, Progress↔Phase consistent (1.1–1.4, 2.1–2.11 unchanged), no contract-surfaces file in repo, no schema change.
