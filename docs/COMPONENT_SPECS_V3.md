# Component specifications V3

Approved visual reference: `preview/approved_reference.png`; numbered crops are reference only. Use the corrected values in data, not text embedded in images. All components are domain-neutral, receive authorized hydrated records, and support empty/loading/error states.

## 01. Status & Attention (`StatusAttention`)
- Visual: `preview/01.png`. Preserve card hierarchy, indigo accents, compact typography and meaningful status colors.
- Inputs: work items, metrics, requests, rules.
- User controls: filter severity, scope, open linked item.
- Behavior: derive alerts, deduplicate, distinguish my approvals from FYI.
- Reuse: Executive risks; app blockers; speaker assets.
- Acceptance: changing inputs updates dependent values without another model call; read-only surfaces do not imply edit rights; missing data is explicit.

## 02. Performance Monitor (`PerformanceMonitor`)
- Visual: `preview/02.png`. Preserve card hierarchy, indigo accents, compact typography and meaningful status colors.
- Inputs: metric IDs, observations, targets.
- User controls: metric and date filters.
- Behavior: current/target, gap, pace; no invented history.
- Reuse: registrations; sponsorship; readiness.
- Acceptance: changing inputs updates dependent values without another model call; read-only surfaces do not imply edit rights; missing data is explicit.

## 03. Allocation Explorer (`AllocationExplorer`)
- Visual: `preview/03.png`. Preserve card hierarchy, indigo accents, compact typography and meaningful status colors.
- Inputs: category IDs, ledger.
- User controls: authorized category selector, drilldown.
- Behavior: budget minus spent minus committed; reserve floor.
- Reuse: executive budget; marketing; speaker travel.
- Acceptance: changing inputs updates dependent values without another model call; read-only surfaces do not imply edit rights; missing data is explicit.

## 04. Scenario Builder (`ScenarioBuilder`)
- Visual: `preview/04.png`. Preserve card hierarchy, indigo accents, compact typography and meaningful status colors.
- Inputs: request IDs, category balances.
- User controls: select requests, edit proposed amounts, compare scenarios.
- Behavior: sum, category deficits, transfers, project headroom.
- Reuse: AV investments; marketing proposals; staffing.
- Acceptance: changing inputs updates dependent values without another model call; read-only surfaces do not imply edit rights; missing data is explicit.

## 05. Outcome Forecaster (`OutcomeForecaster`)
- Visual: `preview/05.png`. Preserve card hierarchy, indigo accents, compact typography and meaningful status colors.
- Inputs: metric ID, baseline, CPA, assumptions, category.
- User controls: incremental spend, CPA, other registrations.
- Behavior: floor(spend/CPA)+baseline+other; gap; transfer.
- Reuse: registrations; sponsor leads; attendance.
- Acceptance: changing inputs updates dependent values without another model call; read-only surfaces do not imply edit rights; missing data is explicit.

## 06. Package Configurator (`PackageConfigurator`)
- Visual: `preview/06.png`. Preserve card hierarchy, indigo accents, compact typography and meaningful status colors.
- Inputs: package ID, options, inventory, policies.
- User controls: quantity steppers, toggles, substitutions.
- Behavior: included vs extra quantities, cost, inventory, approvals.
- Reuse: sponsor offer; travel; service bundle.
- Acceptance: changing inputs updates dependent values without another model call; read-only surfaces do not imply edit rights; missing data is explicit.

## 07. Schedule Planner (`SchedulePlanner`)
- Visual: `preview/07.png`. Preserve card hierarchy, indigo accents, compact typography and meaningful status colors.
- Inputs: work item ID, options, milestone, category.
- User controls: date picker, cost, duration, testing inputs; select alternative.
- Behavior: completion=start+resolution+testing calendar days; days saved; deadline buffer.
- Reuse: bug fix; creative production; speaker onboarding.
- Acceptance: changing inputs updates dependent values without another model call; read-only surfaces do not imply edit rights; missing data is explicit.

## 08. Governance Pathway (`GovernancePathway`)
- Visual: `preview/08.png`. Preserve card hierarchy, indigo accents, compact typography and meaningful status colors.
- Inputs: proposal, rules, approver IDs, documentation.
- User controls: review evidence, explore compliant alternatives, prepare request.
- Behavior: highest applicable tier, independent sponsor rules, outstanding approvers.
- Reuse: spend; travel; sponsor concessions.
- Acceptance: changing inputs updates dependent values without another model call; read-only surfaces do not imply edit rights; missing data is explicit.

## 09. Workflow Tracker (`WorkflowTracker`)
- Visual: `preview/09.png`. Preserve card hierarchy, indigo accents, compact typography and meaningful status colors.
- Inputs: work item IDs, status, owner, due date.
- User controls: search, filter, select, open planner; status change only if authorized.
- Behavior: counts by priority/status; dependencies.
- Reuse: bugs; speaker deliverables; marketing tasks.
- Acceptance: changing inputs updates dependent values without another model call; read-only surfaces do not imply edit rights; missing data is explicit.

## 10. Resource Explorer (`ResourceExplorer`)
- Visual: `preview/10.png`. Preserve card hierarchy, indigo accents, compact typography and meaningful status colors.
- Inputs: file IDs, access tags, content paths.
- User controls: search, filter, select multiple, preview, chat.
- Behavior: exclude unauthorized, flag outdated, distinguish metadata-only.
- Reuse: brand kit; app feed; speaker policy.
- Acceptance: changing inputs updates dependent values without another model call; read-only surfaces do not imply edit rights; missing data is explicit.

## 11. Document Workspace (`DocumentWorkspace`)
- Visual: `preview/11.png`. Preserve card hierarchy, indigo accents, compact typography and meaningful status colors.
- Inputs: selected file IDs, authorized content, conversation.
- User controls: switch source, ask follow-up, navigate citation.
- Behavior: retrieve actual passages; cite file and section; no fabricated page numbers.
- Reuse: travel policy; QA report; sponsor guide.
- Acceptance: changing inputs updates dependent values without another model call; read-only surfaces do not imply edit rights; missing data is explicit.

## 12. People Finder (`PeopleFinder`)
- Visual: `preview/12.png`. Preserve card hierarchy, indigo accents, compact typography and meaningful status colors.
- Inputs: authorized contact IDs, optional search query, department/category filter and approval filter; hydrate ownership and authority from source files.
- User controls: search, department and approval-authority dropdowns, expandable employee rows, copy email/Slack.
- Behavior: preserve original compact directory layout; show contact details on selection, distinguish co-approvers and placeholder roles. Search/filter locally without model calls. Missing contacts are explicit. See facilitator handoff for full contract. Attendee builds from scratch; not registered initially.
- Reuse: finance; technical owners; speaker contacts.
- Acceptance: changing inputs updates dependent values without another model call; read-only surfaces do not imply edit rights; missing data is explicit.

## 13. Action Composer (`ActionComposer`)
- Visual: `preview/13.png`. Preserve card hierarchy, indigo accents, compact typography and meaningful status colors.
- Inputs: scenario snapshot, template, recipient IDs.
- User controls: edit recipient, subject, body, template; copy/save draft.
- Behavior: populate exact selected values and required fields; no real send.
- Reuse: decision record; sponsor counteroffer; speaker follow-up.
- Acceptance: changing inputs updates dependent values without another model call; read-only surfaces do not imply edit rights; missing data is explicit.

## Shared contract
Envelope: `{type, title, scope, recordIds, scenarioId, props}`. Hydrator validates IDs and role before returning data. Local scenario state is separate from source records. Use stable IDs for cross-component navigation. All actions are demo-local unless explicitly wired and authorized. Preserve tribal knowledge as sourced context and QuickUnblock as a compact composition mode.
