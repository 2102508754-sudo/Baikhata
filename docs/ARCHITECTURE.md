# Architecture and data

All endpoints and tables below are proposed.

## User journey
Shopkeeper records a transaction → speaks or types it → reviews the draft → confirms → sees the new balance → checks the daily summary at night.

## Request path
1. Client: text box and mic. States: recording, processing, needs clarification, ready to confirm, saved, failed (input is kept).
2. API:
   - `POST /drafts` turns text or audio into a draft. Posts nothing.
   - `POST /drafts/{id}/confirm` posts it, with an idempotency key.
   - `POST /transactions/{id}/reverse` creates a reversal.
   - `GET /parties/{id}/ledger` and `GET /summary?date=` read data.
   - The server takes identity from the session and checks business ownership on every call.
3. AI: speech-to-text, then an LLM returns structured fields (type, person, total, paid, method, date). The server validates the schema and amounts and matches the person against existing records.
4. Storage: confirmation writes the transaction and its ledger lines in one database transaction.
5. Response: return the posted entry and new balance. Retrying with the same key returns the same result. If AI is unavailable, offer a manual form.

## Data model
| Entity | Primary key | Foreign keys | Constraints |
|---|---|---|---|
| User | id | none | unique phone |
| Business | id | owner_id → User | name required |
| Membership | (business_id, user_id) | Business, User | role required |
| Party | id | business_id | name; type customer or supplier |
| Draft | id | business_id, created_by | raw input, parsed fields, status |
| Transaction | id | business_id, party_id (optional), created_by, reverses_id | type, amounts, date; unique (business_id, idempotency_key); unique reverses_id |
| LedgerLine | id | transaction_id | account, debit or credit, amount in paise above zero |

- A business has many parties and transactions. A transaction has two or more ledger lines whose debits equal credits.
- Balances are derived from ledger lines. A cache, if added, must update in the same database transaction.
- Membership and created_by exist from the start so shared access can be added without rebuilding.
- Simultaneous updates: append entries rather than overwriting a stored balance.

## Worked example
| Event | Lines | Ramesh owes |
|---|---|---|
| Sale ₹1,200, ₹400 paid in cash | Debit cash 400, debit receivable 800, credit sales 1,200 | ₹800 |
| Ramesh pays ₹500 cash | Debit cash 500, credit receivable 500 | ₹300 |
