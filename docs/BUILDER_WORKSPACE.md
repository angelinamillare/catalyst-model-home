# Builder workspace — V4

## Experience
Outer workshop shell: Overview (About the Company, event snapshot, team cards), Component Library (13 approved designs and specs). Inner simulated application: role-specific chat and generated components. Keep workshop navigation outside the simulated app; show a persistent Back to workshop action and Acting as label.

## Overview
Read workshop_context.json for company and role narratives; hydrate event metrics, budget and milestones from authoritative fixtures, not duplicated constants. Display fixed scenario date April 22, 2027, 21 days until May 13–14. Show 980/1200 registrations, $245k/$250k sponsorship, 84% app readiness, 15/18 speakers, and $23k spendable project funding. Registration gap is 220; at 65/week for three weeks the baseline projects 1175, 25 short (assumption of constant pace).

## Team cards
Five playable roles. Each card shows name/title, responsibility, today's concern and goal. Expand details in place or via detail panel; primary action Enter workspace navigates to /simulation/:person_id. Supporting Rachel, Brian and CFO appear in directory, not as additional playable roles. Nova Betancourt is the VP of Customer Experience & Operations and Summit executive sponsor.

## Inner workspace
Header: Catalyst, role identity, scenario date, Back to workshop. Initial view: role-scoped Status & Attention, suggested questions from role_prompts.json, chat input. Agent selects registered components based on intent; role switch resets conversation and unsaved scenario state after confirmation. Use server-side role allowlist and authorized hydration; never send restricted data to the simulated client. Workshop overview is intentionally public fictional briefing, not a production authorization boundary. No actual approvals, emails or purchases.

## Component library
Show all 13 approved visual references and specs. Twelve components are functional starter components. PeopleFinder is design-only until built and registered by the attendee; its gallery entry may show the reference but must not invoke a missing component. Workshop challenge labels and instructions belong only in the independent external guide. Mark visual dates/names as historical mockup labels; authoritative fixtures override them. Do not hardcode role-specific layouts or routes for prompts.

## Acceptance
- All five cards open correct role and suggested questions.
- Executive sees all authorized departments; marketing sees only its budget in inner app.
- April 23 vendor hold is tomorrow; May 6 submission is 14 days away.
- APP-104 baseline Apr 29 + 7 days = May 6; contractor Apr 29 + 3 days = May 2; four days saved and four days buffer.
- Returning to outer workspace does not expose previous role's private scenario state.
- All 13 designs remain available independent of build selection.

## Builder identity and navigation
Show the AI & Operational Innovation team and Agentic Solutions Engineer mission from workshop_context.json. No build instructions or account setup inside Replit. External guide must be accessible independently of Replit login.
## Photography
Use local fictional portraits for all seven named employees and local summit imagery; no runtime generation. Assets pending. Nova: honey-brown complexion, Afro-Latina woman in her mid-40s, smart fashionable contemporary executive styling. Use initials and neutral event placeholder until assets supplied.
