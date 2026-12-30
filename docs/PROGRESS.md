# Progress log

Add the newest entry first. Keep planned work separate from completed work.

## 2026-12-30: Milestone 1 ledger core
- Completed: added an in-memory TypeScript ledger with business and party scoping, integer-paise posting for sales, payments, supplier purchases and expenses, idempotency, reversals, balances and Asia/Kolkata daily summaries.
- Evidence: `ledger/ledger.ts`, `ledger/types.ts` and `ledger/ledger.test.ts`.
- Verification: `npm test` passed (TypeScript build and 10 tests).
- Still untested: persistence and concurrency across processes; real shopkeeper workflows and pilot assumptions.
- Next action: wait for direction before Milestone 2.
- Related decisions: D05.

## 2026-12-30: Draft project documents
- Completed: drafted the ten Markdown files from the startup concept.
- Evidence: these files. No commit yet.
- Still untested: the problem, competitor gaps, willingness to pay, speech and extraction accuracy.
- Blocker: v1 languages and shared access need a founder decision.
- Next action: founder (name TBD) arranges the first shopkeeper interviews.
- Related decisions: D01 to D04 (all proposed).
