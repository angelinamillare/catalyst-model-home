# V3 integration blueprint
Scenario clock: April 22, 2027, Austin time. Use fixed clock for deadlines. Agent interprets intent and emits component envelope; server validates role and record IDs, hydrates from data; React renders registered component and deterministic local calculations. Revalidate proposals on server before any mutation. Never expose full ledger to restricted roles. Executive can select all or individual categories; departmental roles see assigned categories only; cross-department dependencies expose minimal authorized fields. Finance and Director have project-wide scope in this fixture. Document access must be checked independently of tags; use explicit role mapping and deny unknown. No real emails, approvals or purchases in demo. Keep scenario changes separate from source. Use structured governance rules with Tier 3 precedence, then Tier 2, then Tier 1. Sponsor concessions use independent rules, not dollar tiers unless actual spending occurs. Reserve transfers reduce source allocation and increase destination allocation, never increase project cap. $25k central reserve contains $15k protected; $10k transferable without waiver. Other category headroom totals $13k. If funding cannot be sourced, show unresolved gap. CFO waiver does not permit exceeding $320k cap. No invented approver signatures.

## Integration sequence
1. Load JSON, validate IDs, normalize legacy V2 component aliases. Register 12 starter components (exclude PeopleFinder until attendee integration); keep QuickUnblock compact mode and tribal context.
2. Implement authorization and hydration, then deterministic calculators and scenario state. Use actual file contents for document chat, cite sections, reject unsupported claims.
3. Implement UI using approved reference and component specs. PeopleFinder is the sole from-scratch attendee build; all other components are prebuilt. Do not ship its implementation, schema registration or active tool in the attendee starter.
4. Run acceptance checks below; do not claim latency until measured.

## Acceptance checks
- Marketing sees $25k budget, $16.5k spent, $5.5k committed, $3k available; cannot switch to unrelated department. Executive can switch.
- Project totals $320k / $229.5k / $52.5k / $38k; spendable $23k. Selected livestream + ads + QA = $27.5k, gap $4.5k before category funding analysis.
- $6k at $42 CPA gives 142 whole registrations; with 120 other registrations, total 1,242, 42 above target. With zero other registrations total 1,122, gap 78. Transfer $3k from contingency requires Tier 2.
- APP-104 internal Apr 29 + 7 days = May 6; contractor Apr 29 + 2 + 1 = May 2; 4 days saved, 4 days buffer, $500 app funds remaining. Moving start to May 4 yields May 7, one day late. Estimate uses elapsed calendar days; no shared-resource scheduling implied.
- Gold $25k, 8 included VIP passes; 4 extras = 12 total, no extra cash assumed; stage mention or >4 extras requires Rachel + Samira. Check inventory. Do not imply added value equals price.
- QA $3.5k requires Rachel + Brian, not sequential tiers. International flight requires Tier 3 even within budget. No approvals are completed in fixture.
- Executive sees project alerts; Andre sees app issues and minimal speaker dependency; Tessa sees speaker issues; approval queue only lists requests where user is outstanding approver. Derive alerts from fixed date, dedupe and route.
- File selection opens document chat; cite local content, mark external originals unavailable. Old schedule cannot be treated as current.
- Action composer copies exact scenario and required fields; no real send.
