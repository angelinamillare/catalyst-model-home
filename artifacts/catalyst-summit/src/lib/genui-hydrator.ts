import context from '@data/workshop_context.json';
import budget from '@data/budget_and_ledger.json';
import perf from '@data/performance_and_forecasts.json';
import work from '@data/work_items_and_milestones.json';
import attentionRules from '@data/attention_rules.json';
import team from '@data/team_and_approvers.json';
import { daysBetween, fmtDate, money } from './data';

export type RoleId = 'vp_sponsor' | 'samira' | 'andre' | 'tessa' | 'chloe';

export type GenUIComponentType =
  | 'StatusAttention'
  | 'PerformanceMonitor'
  | 'AllocationExplorer'
  | 'ScenarioBuilder'
  | 'OutcomeForecaster'
  | 'PackageConfigurator'
  | 'SchedulePlanner'
  | 'GovernancePathway'
  | 'WorkflowTracker'
  | 'ResourceExplorer'
  | 'DocumentWorkspace'
  | 'PeopleFinder'
  | 'ActionComposer';

export interface ComponentEnvelope<P = Record<string, unknown>> {
  type: GenUIComponentType;
  title?: string;
  scope?: 'all' | 'assigned';
  recordIds?: string[];
  scenarioId?: string;
  props?: P;
}

export interface PersonRecord {
  id: string;
  name: string;
  role: string;
  handle?: string;
  email?: string;
  channel?: string;
  authority: string;
  owns: string;
  category_ids: string[];
  scope: 'all' | 'assigned';
}

export type AlertSeverity = 'critical' | 'warning';

export interface DerivedAlert {
  id: string;
  entityId: string;
  ruleId: string;
  title: string;
  detail: string;
  severity: AlertSeverity;
  route: string;
  dueDate?: string;
  ownerId?: string;
  ownerName?: string;
  categoryId?: string;
  isMyApproval: boolean;
  isDependencyFyi: boolean;
  amount?: number;
  policyNote?: string;
}

export interface BudgetCategoryRecord {
  id: string;
  name: string;
  owner_id: string;
  owner_name: string;
  budgeted: number;
  spent: number;
  committed: number;
  remaining: number;
  status: string;
  note: string;
  pendingRequests: Array<{
    id: string;
    label: string;
    cost: number;
    tier: string;
    upside: string;
    policy_note: string;
    decision_deadline: string;
    approval_status: string;
    required_approvers: string[];
  }>;
}

export interface AuthorizedBudgetData {
  roleId: RoleId;
  scope: 'all' | 'assigned';
  canViewTotalProject: boolean;
  canSwitchCategories: boolean;
  summary: typeof budget.summary | null;
  categories: BudgetCategoryRecord[];
}

export const SCENARIO_AS_OF = context.event.as_of; // 2027-04-22

const teamMap = new Map<string, PersonRecord>(
  (team as PersonRecord[]).map((t) => [t.id, t]),
);

export function getPerson(id: string): PersonRecord | undefined {
  return teamMap.get(id);
}

export function getPersonName(id: string): string {
  return teamMap.get(id)?.name ?? id;
}

export function isExecutiveScope(roleId: RoleId): boolean {
  const person = teamMap.get(roleId);
  return person?.scope === 'all';
}

export function getAuthorizedCategoryIds(roleId: RoleId): string[] {
  if (isExecutiveScope(roleId)) {
    return budget.categories.map((c) => c.id);
  }
  return teamMap.get(roleId)?.category_ids ?? [];
}

/**
 * Hydrates Budget & Allocation data strictly enforcing role-based authorization.
 * Departmental roles only receive their assigned category records and never the full ledger.
 */
export function hydrateAllocationData(roleId: RoleId): AuthorizedBudgetData {
  const exec = isExecutiveScope(roleId);
  const allowedIds = new Set(getAuthorizedCategoryIds(roleId));

  const categories: BudgetCategoryRecord[] = budget.categories
    .filter((c) => exec || allowedIds.has(c.id))
    .map((c) => ({
      ...c,
      owner_name: getPersonName(c.owner_id),
      pendingRequests: budget.pending_requests
        .filter((r) => r.category_id === c.id)
        .map((r) => ({
          id: r.id,
          label: r.label,
          cost: r.cost,
          tier: r.tier,
          upside: r.upside,
          policy_note: r.policy_note,
          decision_deadline: r.decision_deadline,
          approval_status: r.approval_status,
          required_approvers: r.required_approvers,
        })),
    }));

  return {
    roleId,
    scope: exec ? 'all' : 'assigned',
    canViewTotalProject: exec,
    canSwitchCategories: exec || categories.length > 1,
    summary: exec ? budget.summary : null,
    categories,
  };
}

/**
 * Derives deduplicated, role-scoped alerts deterministically from the fixed scenario date (2027-04-22)
 * using data/attention_rules.json, work_items_and_milestones.json, budget_and_ledger.json, and performance_and_forecasts.json.
 */
export function deriveAttentionAlerts(roleId: RoleId): DerivedAlert[] {
  const exec = isExecutiveScope(roleId);
  const allowedCats = new Set(getAuthorizedCategoryIds(roleId));
  const alerts: DerivedAlert[] = [];
  const seen = new Set<string>();

  const pushUnique = (alert: DerivedAlert) => {
    const key = `${alert.entityId}:${alert.ruleId}`;
    if (seen.has(key)) return;
    seen.add(key);
    alerts.push(alert);
  };

  // 1. Work item rules: blocker, deadline (<= 7 calendar days), asset (missing required asset)
  for (const item of work.work_items) {
    const isOwner = item.owner_id === roleId;
    const isCatAllowed = allowedCats.has(item.category_id);
    const visibleTo = 'visible_to' in item && Array.isArray(item.visible_to) ? item.visible_to : [];
    const isDependencyFyi = !exec && !isOwner && !isCatAllowed && visibleTo.includes(roleId);

    if (!exec && !isOwner && !isCatAllowed && !isDependencyFyi) {
      continue;
    }

    const daysUntilDue = daysBetween(SCENARIO_AS_OF, item.due_date);
    const dueLabel = fmtDate(item.due_date, { month: 'short', day: 'numeric' });
    const blocks = 'blocks' in item && Array.isArray(item.blocks) ? item.blocks : [];

    // Rule: blocker (open critical work item blocks milestone)
    if (item.status === 'open' && item.priority === 'critical' && blocks.length > 0) {
      pushUnique({
        id: `${item.id}-blocker`,
        entityId: item.id,
        ruleId: 'blocker',
        title: item.title,
        detail: `Release blocker · Due ${dueLabel}`,
        severity: 'critical',
        route: 'SchedulePlanner',
        dueDate: item.due_date,
        ownerId: item.owner_id,
        ownerName: getPersonName(item.owner_id),
        categoryId: item.category_id,
        isMyApproval: false,
        isDependencyFyi,
      });
    }

    // Rule: asset (missing required asset)
    if ('quantity_missing' in item && typeof item.quantity_missing === 'number' && item.quantity_missing > 0) {
      pushUnique({
        id: `${item.id}-asset`,
        entityId: item.id,
        ruleId: 'asset',
        title: item.title,
        detail: isDependencyFyi
          ? `Dependency · Due ${dueLabel} · Impacts app schedule feed`
          : `Due ${dueLabel} · ${item.quantity_missing} assets pending`,
        severity: 'warning',
        route: 'WorkflowTracker',
        dueDate: item.due_date,
        ownerId: item.owner_id,
        ownerName: getPersonName(item.owner_id),
        categoryId: item.category_id,
        isMyApproval: false,
        isDependencyFyi,
      });
    }

    // Rule: deadline (incomplete item due within 7 calendar days)
    if (
      item.status !== 'done' &&
      daysUntilDue >= 0 &&
      daysUntilDue <= 7 &&
      item.id !== 'AV-101' // AV-101 is handled with vendor hold rule below
    ) {
      pushUnique({
        id: `${item.id}-deadline`,
        entityId: item.id,
        ruleId: 'deadline',
        title: item.title,
        detail: `Due ${dueLabel} (${daysUntilDue} ${daysUntilDue === 1 ? 'day' : 'days'} left)`,
        severity: 'warning',
        route: 'WorkflowTracker',
        dueDate: item.due_date,
        ownerId: item.owner_id,
        ownerName: getPersonName(item.owner_id),
        categoryId: item.category_id,
        isMyApproval: false,
        isDependencyFyi,
      });
    }
  }

  // 2. Pending request rules: vendor hold (<= 48 hours), approval (outstanding approver), funding (exceeds category remaining)
  for (const req of budget.pending_requests) {
    const isApprover =
      req.required_approvers.includes(roleId) &&
      !(req.approval_history as string[]).includes(roleId);
    const isRequester = req.requested_by === roleId;
    const isCatAllowed = allowedCats.has(req.category_id);

    if (!exec && !isApprover && !isRequester && !isCatAllowed) {
      continue;
    }

    const daysToDeadline = daysBetween(SCENARIO_AS_OF, req.decision_deadline);
    const deadlineLabel = fmtDate(req.decision_deadline, { month: 'short', day: 'numeric' });
    const category = budget.categories.find((c) => c.id === req.category_id);

    // Rule: vendor hold expires within 48 hours
    if (daysToDeadline >= 0 && daysToDeadline <= 2) {
      pushUnique({
        id: `${req.id}-vendor`,
        entityId: req.id,
        ruleId: 'vendor',
        title: req.label,
        detail: `${money(req.cost)} decision · Hold expires ${deadlineLabel} (tomorrow)`,
        severity: 'critical',
        route: 'ScenarioBuilder',
        dueDate: req.decision_deadline,
        ownerId: req.requested_by,
        ownerName: getPersonName(req.requested_by),
        categoryId: req.category_id,
        isMyApproval: isApprover,
        isDependencyFyi: false,
        amount: req.cost,
        policyNote: req.policy_note,
      });
    } else if (isApprover) {
      // Rule: approval (submitted request with outstanding approver)
      pushUnique({
        id: `${req.id}-approval`,
        entityId: req.id,
        ruleId: 'approval',
        title: req.label,
        detail: `${money(req.cost)} · ${req.tier} · Decision by ${deadlineLabel}`,
        severity: 'warning',
        route: 'GovernancePathway',
        dueDate: req.decision_deadline,
        ownerId: req.requested_by,
        ownerName: getPersonName(req.requested_by),
        categoryId: req.category_id,
        isMyApproval: true,
        isDependencyFyi: false,
        amount: req.cost,
        policyNote: req.policy_note,
      });
    } else if (category && req.cost > category.remaining) {
      // Rule: funding (proposal exceeds category funds)
      const deficit = req.cost - category.remaining;
      pushUnique({
        id: `${req.id}-funding`,
        entityId: req.id,
        ruleId: 'funding',
        title: `${req.label} exceeds category headroom`,
        detail: `${money(req.cost)} proposal vs ${money(category.remaining)} left (${money(deficit)} transfer needed)`,
        severity: 'warning',
        route: 'AllocationExplorer',
        dueDate: req.decision_deadline,
        ownerId: req.requested_by,
        ownerName: getPersonName(req.requested_by),
        categoryId: req.category_id,
        isMyApproval: false,
        isDependencyFyi: false,
        amount: req.cost,
        policyNote: req.policy_note,
      });
    }
  }

  // 3. Metric pace rule: projected registrations below target (visible to executive & marketing)
  if (exec || roleId === 'samira') {
    const weeksLeft = daysBetween(SCENARIO_AS_OF, context.event.start) / 7;
    const projected = Math.round(
      perf.metrics.registrations.current + perf.assumptions.weekly_registrations * weeksLeft,
    );
    const shortfall = perf.metrics.registrations.target - projected;
    if (shortfall > 0) {
      const gap = perf.metrics.registrations.target - perf.metrics.registrations.current;
      pushUnique({
        id: 'kpi_reg-metric',
        entityId: 'kpi_reg',
        ruleId: 'metric',
        title: 'Registration pace behind target',
        detail: `${gap} below target · Projects ${projected.toLocaleString()} (${shortfall} short at +${perf.assumptions.weekly_registrations}/wk)`,
        severity: 'warning',
        route: 'OutcomeForecaster',
        ownerId: 'samira',
        ownerName: getPersonName('samira'),
        categoryId: 'cat_marketing',
        isMyApproval: false,
        isDependencyFyi: false,
      });
    }
  }

  // Sort: critical first, then my approvals, then earliest due date
  return alerts.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'critical' ? -1 : 1;
    if (a.isMyApproval !== b.isMyApproval) return a.isMyApproval ? -1 : 1;
    if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
    return a.dueDate ? -1 : 1;
  });
}

export function getAttentionRulesMeta() {
  return attentionRules;
}

export function getPerformanceData() {
  const weeksRemaining = daysBetween(SCENARIO_AS_OF, context.event.start) / 7;
  const reg = perf.metrics.registrations;
  const projectedRegistrations = Math.round(
    reg.current + perf.assumptions.weekly_registrations * weeksRemaining,
  );
  const projectedGap = Math.max(0, reg.target - projectedRegistrations);
  const currentGap = Math.max(0, reg.target - reg.current);

  return {
    asOf: perf.as_of,
    weeksRemaining,
    metrics: perf.metrics,
    registrationHistory: perf.registration_history,
    assumptions: perf.assumptions,
    readiness: perf.readiness,
    projectedRegistrations,
    projectedGap,
    currentGap,
  };
}
