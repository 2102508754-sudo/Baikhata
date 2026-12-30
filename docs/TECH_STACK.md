# Technology choices

Status: proposed, not yet approved or tested.

| Layer | Requirement | Options | Proposed choice | Trade-off |
|---|---|---|---|---|
| Frontend | Voice and quick entry on phones | React Native, React web app | React Native, Android first | Native build and release overhead |
| Backend | Validation and accounting rules | Node.js, Python | Node.js with TypeScript | Python has more ML tooling |
| Database | Consistent, related money records | PostgreSQL, document store | PostgreSQL | Needs schema migrations |
| Language | Text to structured draft | Hosted LLM, rule parser | Hosted LLM with structured output | Cost, latency, data leaves our servers |
| Speech | Hindi, English, mixed speech | Hosted speech-to-text, self-hosted | Hosted, chosen by testing | Cost per minute and accent errors |
| Sign-in | Simple for shopkeepers | Phone OTP, email and password | Phone OTP | SMS cost |
| Documents | Invoice extraction | OCR, vision-language model, defer | Defer | No invoice upload in v1 |
| Hosting | Reliability and backups | Managed cloud, own server | Managed cloud | Recurring cost |

## Evidence
No experiments run yet. Before choosing speech and LLM providers:
1. Collect at least 100 utterances with consent, including mixed Hindi-English, noisy shop audio and local names.
2. Label the correct type, person and amounts.
3. Compare accuracy, latency and cost per entry, then record the result here.

Reconsider if N02 or N03 fail, cost per shop exceeds what owners will pay, or pilot shops need offline use (see D04).
