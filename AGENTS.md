# Instructions for coding assistants
 
Your task is to start implementing this project, one milestone at a time. Begin with Milestone 1 only.
 
## Read first
README.md, AI_CONTEXT.md, docs/PROGRESS.md, docs/REQUIREMENTS.md, docs/ARCHITECTURE.md, docs/BEST_PRACTICES.md and docs/DECISIONS.md. Inspect existing files. If instructions conflict, explain the conflict and ask.
 
## How to work
1. Restate the milestone, list the files you will create and the dependencies you need, then wait for approval.
2. Before each piece of code, explain the concept and walk through how it will execute with an example. Then write it.
3. Work in small steps. Write the test with the rule it checks.
4. Run the checks and show the real results. Never claim an untested thing works.
5. Stop at the end of the milestone. Report changed files, results and what is untested.
 
Stack: TypeScript on Node.js, PostgreSQL later, React Native later. Ask before adding anything else.
 
## Money rules (do not break)
- Money is integer paise, never floating point.
- AI never calculates or writes balances.
- Nothing posts without user confirmation.
- Posted transactions are never edited or deleted. Correct them with a reversal.
- Every transaction's debits equal its credits.
- Every operation is scoped to one business.
- If the person, amount or type is ambiguous, ask.
 
## Milestone 1: ledger core (start here)
A plain TypeScript module in `ledger/`. No database, API, UI or AI. Keep data in memory.
 
Build:
- Types for business, party, transaction and ledger line.
- Accounts: cash, UPI, receivable, payable, sales, purchases, expenses.
- Posting for cash sale, credit or part-credit sale, customer payment, supplier purchase, supplier payment and expense.
- Idempotency key, so a retry does not post twice.
- Reversal, allowed once per transaction.
- Customer and supplier balances, and a daily summary using the Asia/Kolkata date.
 
Done when tests show:
- ₹1,200 sale with ₹400 cash leaves ₹800 due.
- A ₹500 payment leaves ₹300 due. Reversing it restores ₹800.
- A repeated idempotency key posts once.
- A second reversal is rejected.
- Zero, negative and fractional-paise amounts are rejected.
- Paying more than is due is rejected unless marked as an advance.
- One business cannot read or change another's records.
- Debits equal credits for every transaction type.
 
## Later milestones (do not start without approval)
2. PostgreSQL storage and API, with sign-in and access checks.
3. Mobile app with manual entry, confirmation, ledgers and summary.
4. Text to draft with an LLM, tested on a labelled utterance set.
5. Voice input. Needs the v1 language decision first.
 
## Safety
- No secrets or real customer data in code, tests, logs or commits.
- Preserve unrelated work. No force-push or destructive operations.
 
## After each milestone
Add an entry to docs/PROGRESS.md, record new decisions in docs/DECISIONS.md, and add the verified commands below.
 
Project-specific checks:
- `npm test` — compiles the TypeScript ledger and runs its Node.js test suite.
 
