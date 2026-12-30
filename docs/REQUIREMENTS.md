# Requirements

## Problem
- User: owner or family member in a small shop with frequent credit sales.
- Current workaround: handwritten books, mental totals, photos of pages sent on WhatsApp.
- Assumed impact: time lost, calculation errors, unclear dues, conflicting records.
- Observations: none collected yet. All of the above are assumptions to test through shop visits.

## Functional requirements (v1)

### F01 Set up a business
As an owner, I want to register my business so that my records stay private.
- Given a new user, when they verify sign-in and enter a business name, then an empty ledger is created.
- Failure: a missing name or failed verification creates nothing.

### F02 Manage customers and suppliers
As an owner, I want to add people I deal with so that entries go to the right ledger.
- Given a business, when I add a name (phone optional), then a ledger exists for that person.
- Failure: a similar existing name prompts "same person?" before creating another.

### F03 Enter a transaction
As an owner, I want to describe a transaction by text or voice so that I avoid forms.
- Given customer Ramesh, when I say "Ramesh took goods worth ₹1,200, paid ₹400 cash", then a draft shows sale ₹1,200, cash ₹400, credit ₹800.
- Types: cash sale, credit or part-credit sale, customer payment, supplier purchase, supplier payment, expense.
- Failure: a missing amount, unknown person or unclear type triggers a question. Nothing is posted.

### F04 Confirm and post
As an owner, I want to check the draft so that wrong entries never reach my books.
- Given a valid draft, when I confirm, then it posts once and balances update.
- Failure: cancel posts nothing. A repeated tap or network retry does not post twice.

### F05 View ledgers and history
As an owner, I want each person's history so that I can explain their balance.
- Given Ramesh owes ₹800, when he pays ₹500, then his balance is ₹300 and both entries are listed.
- Failure: a payment above the amount due asks whether the excess is an advance.

### F06 Correct a mistake
As an owner, I want to reverse an entry so that fixes stay traceable.
- Given a posted entry, when I reverse it, then a linked opposite entry restores the balance.
- Failure: an already reversed entry cannot be reversed again.

### F07 Daily summary
As an owner, I want today's totals so that I know where the business stands.
- Given today's entries, then show sales, cash collected, UPI collected, credit sales, expenses, supplier payments and outstanding dues.
- Failure: with no entries, show an empty state. If loading fails, do not show zeros.

## Quality and access
Targets are proposals to check in a pilot.
- N01 Balance accuracy: 100% match against hand-calculated test cases.
- N02 Extraction: at least 90% of 100 labelled test utterances give the correct type, person and amount before correction.
- N03 Speed: draft shown within 5 seconds for 95% of text entries and 8 seconds for voice, on a mid-range Android phone on 4G.
- N04 Effort: a typical entry, including confirmation, takes under 15 seconds.
- N05 Recovery: daily backups, with a restore tested before the pilot.
- Access: in v1 only the owner can read or change a business's records. Test that a second account is denied through both the app and the API.
- Privacy: collect the minimum, get consent for audio, define how long it is kept, and review obligations under India's DPDP Act, 2023.

## Scope
- Required for v1: F01 to F07.
- Deferred: multi-user access, invoice OCR, broad regional language support, duplicate detection beyond retries, conversational queries, inventory, reconciliation, analytics, GST, lending.
- Reason: first prove that entry is accurate and easier than a notebook.
