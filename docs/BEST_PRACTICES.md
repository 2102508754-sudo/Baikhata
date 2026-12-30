# Engineering practices

- Naming and modules: separate `ai/` (parsing), `ledger/` (accounting rules), `api/` and `app/`. Name money fields with units, such as `amountPaise`. `ledger/` never imports `ai/`.
- Treat LLM output and uploaded content as untrusted input. Validate it against a strict schema.
- Validate input and permissions on the server. Keep credentials outside Git.
- Define loading, empty, error and retry states. Never show a failed load as a zero balance.
- Do not log audio, phone numbers or transaction text by default.
- For each requirement, test success, invalid input and denied access where relevant.
- Ledger tests: debits equal credits, retries do not double post, reversals restore balances.
- Keep a fixed utterance test set and rerun it whenever a prompt or model changes.
- Review staged changes and explain any AI-generated code before committing.

## Verification
No lint, test or build commands are configured. Until then, check document links, scope and consistency.
