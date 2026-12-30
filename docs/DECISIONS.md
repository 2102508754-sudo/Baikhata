# Decision log

Keep previous entries when a decision changes. Owners are not yet assigned.

## D01: AI drafts, code calculates
- Date: 2026-12-30. Owner: TBD. Status: proposed
- Context: a wrong balance destroys trust.
- Alternatives: let the LLM maintain balances; manual forms only.
- Choice and reason: the LLM extracts fields and deterministic code posts and calculates, so results are testable.
- Consequences: reliable arithmetic, but extraction can still be wrong.
- Revisit when: never for calculation; revisit the extraction method if N02 fails.

## D02: Confirm every entry in v1
- Date: 2026-12-30. Owner: TBD. Status: proposed
- Context: the concept wants effortless recording but also requires verification.
- Alternatives: auto-post all; auto-post only high-confidence entries.
- Choice and reason: confirm all, until real error rates are known.
- Consequences: one extra tap per entry.
- Revisit when: pilot data shows which entry types are consistently correct.

## D03: Shared access after v1
- Date: 2026-12-30. Owner: TBD. Status: proposed
- Context: family sharing is a possible differentiator, but the concept places it in Phase 2.
- Alternatives: include two or more users in v1.
- Choice and reason: keep Phase 2 and make the data model ready now.
- Consequences: smaller v1, but it cannot test the family-sharing claim.
- Revisit when: interviews show owners will not try it without sharing.

## D04: Online only in v1
- Date: 2026-12-30. Owner: TBD. Status: proposed
- Context: AI processing needs a connection.
- Alternatives: offline manual entry with later sync.
- Choice and reason: online only, to avoid sync conflicts.
- Consequences: unusable during outages.
- Revisit when: pilot shops report connectivity problems.

## D05: In-memory ledger posting semantics
- Date: 2026-12-30. Owner: TBD. Status: implemented for Milestone 1
- Context: the ledger core needs deterministic retry, correction and balance behavior before storage is added.
- Alternatives: silently accept any retry payload; update or remove an incorrect posted transaction; store calculated balances as source data.
- Choice and reason: a matching business-scoped idempotency key returns the original transaction and rejects a different payload; corrections append an opposite reversal once; party balances are derived from ledger lines. An explicitly marked customer advance may create a negative receivable balance.
- Consequences: retries and corrections remain traceable and calculations are reproducible. The in-memory store does not persist across restarts and does not coordinate multiple processes.
- Revisit when: Milestone 2 adds durable storage and concurrency controls.
