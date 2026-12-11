import { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Bug,
  CheckCircle2,
  ChevronRight,
  Clock,
  DollarSign,
  Megaphone,
  ShieldAlert,
  Smartphone,
  Users,
} from 'lucide-react';
import {
  deriveAttentionAlerts,
  type AlertSeverity,
  type DerivedAlert,
  type RoleId,
} from '@/lib/genui-hydrator';
import { daysToEvent, moneyK, perf, scenarioDate } from '@/lib/data';
import { cn } from '@/lib/utils';

export interface StatusAttentionProps {
  roleId?: RoleId;
  title?: string;
  loading?: boolean;
  error?: string | null;
  compact?: boolean;
  onOpenLinkedItem?: (route: string, entityId: string, alert: DerivedAlert) => void;
}

type ScopeFilter = 'all' | 'approvals' | 'fyi';
type SeverityFilter = 'all' | AlertSeverity;

function ruleIcon(ruleId: string) {
  switch (ruleId) {
    case 'blocker':
      return { Icon: Bug, cls: 'bg-rose-50 text-rose-600 border-rose-200/70' };
    case 'vendor':
      return { Icon: Clock, cls: 'bg-amber-50 text-amber-700 border-amber-200/70' };
    case 'metric':
      return { Icon: Megaphone, cls: 'bg-indigo-50 text-indigo-600 border-indigo-200/70' };
    case 'asset':
      return { Icon: Users, cls: 'bg-violet-50 text-violet-600 border-violet-200/70' };
    case 'funding':
      return { Icon: DollarSign, cls: 'bg-amber-50 text-amber-700 border-amber-200/70' };
    case 'approval':
      return { Icon: ShieldAlert, cls: 'bg-indigo-50 text-indigo-600 border-indigo-200/70' };
    default:
      return { Icon: AlertTriangle, cls: 'bg-amber-50 text-amber-700 border-amber-200/70' };
  }
}

export function StatusAttention({
  roleId = 'vp_sponsor',
  title = 'Catalyst Summit Status',
  loading = false,
  error = null,
  compact = false,
  onOpenLinkedItem,
}: StatusAttentionProps) {
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>('all');
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  const allAlerts = useMemo(() => deriveAttentionAlerts(roleId), [roleId]);
  const myApprovalCount = useMemo(
    () => allAlerts.filter((a) => a.isMyApproval).length,
    [allAlerts],
  );
  const criticalCount = useMemo(
    () => allAlerts.filter((a) => a.severity === 'critical').length,
    [allAlerts],
  );

  const filtered = useMemo(() => {
    return allAlerts.filter((a) => {
      if (scopeFilter === 'approvals' && !a.isMyApproval) return false;
      if (scopeFilter === 'fyi' && a.isMyApproval) return false;
      if (severityFilter !== 'all' && a.severity !== severityFilter) return false;
      return true;
    });
  }, [allAlerts, scopeFilter, severityFilter]);

  if (loading) {
    return (
      <div className="rounded-2xl border bg-card p-5 space-y-4 animate-pulse" data-testid="status-attention-loading">
        <div className="h-5 w-48 rounded bg-muted" />
        <div className="grid grid-cols-3 gap-2.5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 rounded-xl bg-muted" />
          ))}
        </div>
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-14 rounded-xl bg-muted" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-5 text-sm text-rose-900 flex items-start gap-3" data-testid="status-attention-error">
        <AlertCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
        <div>
          <div className="font-semibold">Unable to load status & attention</div>
          <p className="text-xs text-rose-700 mt-0.5">{error}</p>
        </div>
      </div>
    );
  }

  const visibleAlerts = showAll ? filtered : filtered.slice(0, compact ? 3 : 4);
  const m = perf.metrics;

  return (
    <div
      data-testid="component-status-attention"
      className="rounded-2xl border bg-card p-5 shadow-[0_1px_3px_hsl(240_30%_20%/0.05)] flex flex-col gap-4"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          {title && <h3 className="text-base font-bold tracking-tight leading-snug">{title}</h3>}
          <p className="text-xs text-muted-foreground mt-0.5">
            {scenarioDate} · {daysToEvent} days until Summit
          </p>
        </div>
        <span
          className={cn(
            'shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold border',
            criticalCount > 0
              ? 'bg-amber-50 text-amber-800 border-amber-200/80'
              : 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
          )}
        >
          {criticalCount > 0 ? 'Needs Attention' : 'On Track'}
        </span>
      </div>

      {/* Top 3 KPI mini-cards matching reference 01.png, hydrated from data/ */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-xl border bg-background/60 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground"><Users className="h-3.5 w-3.5 text-primary" />Registrations</div>
          <div className="mt-1 text-xl font-extrabold tracking-tight tabular-nums">
            {m.registrations.percent}%
          </div>
          <div className="text-[11px] text-muted-foreground tabular-nums">
            {m.registrations.current.toLocaleString()} / {m.registrations.target.toLocaleString()}
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-muted overflow-hidden">
            <div className="h-full rounded-full bg-amber-500" style={{ width: `${m.registrations.percent}%` }} />
          </div>
        </div>

        <div className="rounded-xl border bg-background/60 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground"><DollarSign className="h-3.5 w-3.5 text-emerald-600" />Sponsorship</div>
          <div className="mt-1 text-xl font-extrabold tracking-tight tabular-nums">
            {m.sponsorship_revenue.percent}%
          </div>
          <div className="text-[11px] text-muted-foreground tabular-nums">
            {moneyK(m.sponsorship_revenue.current)} / {moneyK(m.sponsorship_revenue.target)}
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-muted overflow-hidden">
            <div className="h-full rounded-full bg-emerald-500" style={{ width: `${m.sponsorship_revenue.percent}%` }} />
          </div>
        </div>

        <div className="rounded-xl border bg-background/60 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground"><Smartphone className="h-3.5 w-3.5 text-amber-600" />App Readiness</div>
          <div className="mt-1 text-xl font-extrabold tracking-tight tabular-nums">
            {m.app_readiness.percent}%
          </div>
          <div className="text-[11px] text-amber-700 font-medium truncate">Release at risk</div>
          <div className="mt-2 h-1.5 rounded-full bg-muted overflow-hidden">
            <div className="h-full rounded-full bg-amber-500" style={{ width: `${m.app_readiness.percent}%` }} />
          </div>
        </div>
      </div>

      {/* Filters & Section Heading */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div className="text-xs font-bold tracking-tight">
          Priority Attention ({filtered.length})
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex rounded-lg border bg-background p-0.5 text-[11px]">
            {(
              [
                ['all', 'All'],
                ['approvals', `Approvals (${myApprovalCount})`],
                ['fyi', 'FYI'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                data-testid={`status-scope-${val}`}
                onClick={() => setScopeFilter(val)}
                className={cn(
                  'px-2 py-0.5 rounded-md font-semibold transition-colors',
                  scopeFilter === val
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-lg border bg-background p-0.5 text-[11px]">
            {(
              [
                ['all', 'Any'],
                ['critical', 'Critical'],
                ['warning', 'Warning'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                data-testid={`status-severity-${val}`}
                onClick={() => setSeverityFilter(val)}
                className={cn(
                  'px-2 py-0.5 rounded-md font-semibold transition-colors',
                  severityFilter === val
                    ? 'bg-secondary text-secondary-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Alert List */}
      {visibleAlerts.length === 0 ? (
        <div
          data-testid="status-attention-empty"
          className="rounded-xl border border-dashed bg-background/50 p-5 text-center text-xs text-muted-foreground"
        >
          <CheckCircle2 className="h-5 w-5 text-emerald-500 mx-auto mb-1.5" />
          No items match the current filter for this role.
        </div>
      ) : (
        <div className="space-y-2">
          {visibleAlerts.map((alert) => {
            const { Icon, cls } = ruleIcon(alert.ruleId);
            const isOpen = expandedId === alert.id;
            return (
              <div
                key={alert.id}
                data-testid={`alert-item-${alert.entityId}`}
                className="rounded-xl border bg-background/50 transition hover:border-primary/30 hover:bg-card"
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(isOpen ? null : alert.id)}
                  className="w-full flex items-center gap-3 p-2.5 text-left"
                >
                  <div className={cn('h-8 w-8 rounded-lg border grid place-items-center shrink-0', cls)}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-bold leading-snug break-words">{alert.title}</span>
                      {alert.isMyApproval && (
                        <span className="rounded-full bg-primary/10 text-primary px-1.5 py-0.5 text-[10px] font-semibold">
                          My Approval
                        </span>
                      )}
                      {alert.isDependencyFyi && (
                        <span className="rounded-full bg-muted text-muted-foreground px-1.5 py-0.5 text-[10px] font-semibold">
                          Dependency FYI
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                      {alert.detail}
                    </div>
                  </div>
                  <span
                    className={cn(
                      'shrink-0 rounded-md px-2 py-0.5 text-[10px] font-bold',
                      alert.severity === 'critical'
                        ? 'bg-rose-50 text-rose-700 border border-rose-200/80'
                        : 'bg-amber-50 text-amber-800 border border-amber-200/80',
                    )}
                  >
                    {alert.severity === 'critical' ? 'High' : 'Medium'}
                  </span>
                  <ChevronRight
                    className={cn(
                      'h-4 w-4 text-muted-foreground shrink-0 transition-transform',
                      isOpen && 'rotate-90',
                    )}
                  />
                </button>

                {isOpen && (
                  <div className="px-3 pb-3 pt-1 border-t bg-card/80 rounded-b-xl text-xs space-y-1.5">
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
                      {alert.ownerName && (
                        <span>
                          <span className="font-semibold text-foreground">Owner:</span> {alert.ownerName}
                        </span>
                      )}
                      <span>
                        <span className="font-semibold text-foreground">Suggested next step:</span>{' '}
                        {alert.route.replace(/([a-z])([A-Z])/g, '$1 $2')}
                      </span>
                    </div>
                    {alert.policyNote && (
                      <p className="text-[11px] text-muted-foreground leading-snug">{alert.policyNote}</p>
                    )}
                    {onOpenLinkedItem && (
                      <button
                        type="button"
                        onClick={() => onOpenLinkedItem(alert.route, alert.entityId, alert)}
                        className="mt-1 inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-[11px] font-semibold text-primary-foreground transition hover:bg-primary/90"
                      >
                        View details <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Footer toggle */}
      {filtered.length > (compact ? 3 : 4) && (
        <button
          type="button"
          data-testid="status-toggle-all"
          onClick={() => setShowAll(!showAll)}
          className="text-center text-xs font-semibold text-primary hover:underline pt-1"
        >
          {showAll ? 'Show fewer items' : `View all ${filtered.length} items ->`}
        </button>
      )}
    </div>
  );
}
