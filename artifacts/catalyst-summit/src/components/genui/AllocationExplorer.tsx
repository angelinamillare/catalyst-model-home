import { useEffect, useMemo, useState } from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { AlertCircle, ShieldCheck } from 'lucide-react';
import {
  hydrateAllocationData,
  type BudgetCategoryRecord,
  type RoleId,
} from '@/lib/genui-hydrator';
import { money } from '@/lib/data';
import { cn } from '@/lib/utils';
import type { ComponentNavigate, ComponentScenario } from '@/lib/component-scenario';

export interface AllocationExplorerProps {
  roleId?: RoleId;
  initialCategoryId?: string;
  title?: string;
  loading?: boolean;
  error?: string | null;
  scenario?: ComponentScenario;
  onNavigate?: ComponentNavigate;
}

const SLICE_COLORS = {
  spent: 'hsl(245 58% 51%)',
  committed: 'hsl(248 68% 76%)',
  available: 'hsl(160 62% 52%)',
};

const statusBadge: Record<string, { label: string; cls: string }> = {
  healthy: { label: 'Healthy', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200/80' },
  tight: { label: 'Tight', cls: 'bg-amber-50 text-amber-800 border-amber-200/80' },
  fully_allocated: { label: 'Fully Allocated', cls: 'bg-rose-50 text-rose-700 border-rose-200/80' },
  protected_floor: { label: 'Protected Floor', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200/80' },
};

export function AllocationExplorer({
  roleId = 'vp_sponsor',
  initialCategoryId,
  title = 'Budget & Allocation',
  loading = false,
  error = null,
  scenario,
  onNavigate,
}: AllocationExplorerProps) {
  const authData = useMemo(() => hydrateAllocationData(roleId), [roleId]);

  const defaultSelection = useMemo(() => {
    const requestedCategory = scenario?.categoryId ?? initialCategoryId;
    if (requestedCategory) {
      if (requestedCategory === 'all' && authData.canViewTotalProject) return 'all';
      if (authData.categories.some((c) => c.id === requestedCategory)) return requestedCategory;
    }
    return authData.canViewTotalProject
      ? 'all'
      : authData.categories[0]?.id ?? '';
  }, [authData, initialCategoryId, scenario?.id]);

  const [selectedId, setSelectedId] = useState<string>(defaultSelection);

  // Reset selection whenever role changes so unauthorized categories are never retained
  useEffect(() => {
    setSelectedId(defaultSelection);
  }, [defaultSelection]);

  if (loading) {
    return (
      <div className="rounded-2xl border bg-card p-5 space-y-4 animate-pulse" data-testid="allocation-explorer-loading">
        <div className="h-5 w-44 rounded bg-muted" />
        <div className="h-10 w-36 rounded bg-muted" />
        <div className="h-36 rounded-xl bg-muted" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-5 text-sm text-rose-900 flex items-start gap-3" data-testid="allocation-explorer-error">
        <AlertCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
        <div>
          <div className="font-semibold">Unable to load budget allocation</div>
          <p className="text-xs text-rose-700 mt-0.5">{error}</p>
        </div>
      </div>
    );
  }

  if (authData.categories.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed bg-card p-6 text-center text-xs text-muted-foreground" data-testid="allocation-explorer-empty">
        No budget categories available.
      </div>
    );
  }

  const isTotal = selectedId === 'all' && authData.canViewTotalProject && authData.summary !== null;
  const activeCategory: BudgetCategoryRecord | undefined = isTotal
    ? undefined
    : authData.categories.find((c) => c.id === selectedId) ?? authData.categories[0];

  const totalBudget = isTotal
    ? authData.summary!.total_approved
    : activeCategory!.budgeted;
  const spent = isTotal ? authData.summary!.already_spent : activeCategory!.spent;
  const committed = isTotal
    ? authData.summary!.committed_invoices
    : activeCategory!.committed;
  const available = Math.max(0, totalBudget - spent - committed);

  const spentPct = totalBudget > 0 ? Math.round((spent / totalBudget) * 100) : 0;
  const committedPct = totalBudget > 0 ? Math.round((committed / totalBudget) * 100) : 0;
  const availablePct = totalBudget > 0 ? Math.max(0, 100 - spentPct - committedPct) : 0;

  const pieData = [
    { name: 'Spent', value: spent, color: SLICE_COLORS.spent },
    { name: 'Committed', value: committed, color: SLICE_COLORS.committed },
    { name: 'Available', value: available, color: SLICE_COLORS.available },
  ].filter((d) => d.value > 0);

  const headingLabel = isTotal ? 'Total Project Budget' : activeCategory!.name;
  const badge = !isTotal ? statusBadge[activeCategory!.status] : undefined;

  return (
    <div
      data-testid="component-allocation-explorer"
      className="rounded-2xl border bg-card p-5 shadow-[0_1px_3px_hsl(240_30%_20%/0.05)] flex flex-col gap-4"
    >
      {/* Header + Authorized Category Selector */}
      <div className="flex items-start justify-between gap-3">
        <div>
          {title && <h3 className="text-base font-bold tracking-tight leading-snug">{title}</h3>}
        </div>

        {authData.canSwitchCategories ? (
          <select
            aria-label="Select budget category"
            data-testid="alloc-category-select"
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="max-w-[190px] truncate rounded-lg border bg-background px-2.5 py-1.5 text-xs font-semibold text-foreground outline-none focus:ring-2 focus:ring-ring/30"
          >
            {authData.canViewTotalProject && (
              <option value="all">Total Project</option>
            )}
            {authData.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        ) : null}
      </div>

      {/* Category Title + Primary Total */}
      <div className="flex items-baseline justify-between gap-2">
        <div>
          <div className="text-xs font-semibold text-muted-foreground">{headingLabel}</div>
          <div
            className="text-3xl font-extrabold tracking-tight tabular-nums mt-0.5"
            data-testid="alloc-total-amount"
          >
            {money(totalBudget)}
          </div>
        </div>
        {badge && (
          <span className={cn('rounded-full border px-2.5 py-0.5 text-[11px] font-semibold', badge.cls)}>
            {badge.label}
          </span>
        )}
      </div>

      {/* Donut + Legend Breakdown */}
      <div className="grid grid-cols-[124px_1fr] gap-4 items-center">
        <div className="relative h-[124px] w-[124px]">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={pieData}
                dataKey="value"
                nameKey="name"
                innerRadius={38}
                outerRadius={56}
                startAngle={90}
                endAngle={-270}
                stroke="none"
                isAnimationActive={false}
              >
                {pieData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                formatter={(val: number) => money(val)}
                contentStyle={{
                  borderRadius: '10px',
                  border: '1px solid hsl(240 16% 88%)',
                  fontSize: '12px',
                }}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-lg font-extrabold tracking-tight leading-none tabular-nums">
              {spentPct}%
            </span>
            <span className="text-[10px] font-medium text-muted-foreground mt-0.5">Spent</span>
          </div>
        </div>

        <div className="space-y-2 text-xs">
          {[
            { label: 'Spent', amount: spent, pct: spentPct, dot: SLICE_COLORS.spent },
            { label: 'Committed', amount: committed, pct: committedPct, dot: SLICE_COLORS.committed },
            { label: 'Available', amount: available, pct: availablePct, dot: SLICE_COLORS.available },
          ].map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-muted-foreground">
                <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: row.dot }} />
                {row.label}
              </span>
              <span className="font-bold tabular-nums">
                {money(row.amount)}{' '}
                <span className="font-medium text-muted-foreground ml-1">{row.pct}%</span>
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Reserve Floor Callout (Total Project or Contingency Reserve) */}
      {(isTotal || activeCategory?.id === 'cat_reserve') && authData.summary && (
        <div
          data-testid="alloc-reserve-floor"
          className="rounded-xl border border-indigo-200/70 bg-secondary/50 p-3 text-xs flex items-start gap-2.5"
        >
          <ShieldCheck className="h-4 w-4 text-primary shrink-0 mt-0.5" />
          <div className="leading-snug">
            <span className="font-bold text-foreground">
              {money(authData.summary.spendable_headroom)} spendable headroom
            </span>{' '}
            <span className="text-muted-foreground">
              ({money(authData.summary.remaining_total)} remaining minus mandatory{' '}
              {money(authData.summary.mandatory_safety_reserve)} onsite safety reserve; CFO waiver required to dip below floor).
            </span>
          </div>
        </div>
      )}

      {/* Drilldown Table */}
      {isTotal ? (
        <div className="space-y-1.5">
          <div className="text-xs font-bold tracking-tight">Department Breakdown</div>
          <div className="rounded-xl border overflow-hidden divide-y text-xs">
            {authData.categories.map((cat) => {
              const spentWidth = cat.budgeted > 0 ? Math.min(100, (cat.spent / cat.budgeted) * 100) : 0;
              const committedWidth = cat.budgeted > 0 ? Math.min(100 - spentWidth, (cat.committed / cat.budgeted) * 100) : 0;
              const availableWidth = cat.budgeted > 0 ? Math.min(100 - spentWidth - committedWidth, (cat.remaining / cat.budgeted) * 100) : 0;
              return (
                <button
                  key={cat.id}
                  type="button"
                  data-testid={`alloc-row-${cat.id}`}
                  onClick={() => setSelectedId(cat.id)}
                  className={cn('w-full px-3 py-2.5 text-left transition-colors hover:bg-secondary/45', selectedId === cat.id && 'bg-secondary/35')}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="truncate font-semibold">{cat.name}</div>
                      <div className="text-[10px] text-muted-foreground">Owner: {cat.owner_name}</div>
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      <div className="font-bold">{money(cat.remaining)} available</div>
                      <div className="text-[10px] text-muted-foreground">of {money(cat.budgeted)}</div>
                    </div>
                  </div>
                  <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-muted" aria-label={`${cat.name} budget usage`}>
                    <span className="h-full bg-primary" style={{ width: `${spentWidth}%` }} />
                    <span className="h-full bg-violet-300" style={{ width: `${committedWidth}%` }} />
                    <span className="h-full bg-emerald-400" style={{ width: `${availableWidth}%` }} />
                  </div>
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-primary" />Spent</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-violet-300" />Committed</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-emerald-400" />Available</span>
          </div>
        </div>
      ) : (
        <div className="space-y-2 text-xs">
          <div className="rounded-xl border bg-background/60 p-3">
            <div className="flex items-center justify-between text-[11px] text-muted-foreground mb-1">
              <span className="font-semibold uppercase tracking-wider">Budget notes</span>
              <span>Owner: {activeCategory!.owner_name}</span>
            </div>
            <p className="text-foreground/90 leading-snug">{activeCategory!.note}</p>
          </div>

          {activeCategory!.pendingRequests.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Pending Proposals ({activeCategory!.pendingRequests.length})
              </div>
              {activeCategory!.pendingRequests.map((req) => {
                const deficit = Math.max(0, req.cost - activeCategory!.remaining);
                return (
                  <div
                    key={req.id}
                    className="rounded-xl border bg-background/60 px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{req.label}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {req.tier} ·{' '}
                        {deficit > 0
                          ? `Needs ${money(deficit)} transfer`
                          : 'Fits within category'}
                      </div>
                    </div>
                    <span className="font-bold tabular-nums shrink-0">{money(req.cost)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
      {onNavigate && (
        <button
          type="button"
          onClick={() => onNavigate('ScenarioBuilder', {
            kind: 'investment',
            title: activeCategory ? `${activeCategory.name} funding options` : 'Project funding options',
            roleId,
            categoryId: activeCategory?.id,
            sourceIds: activeCategory?.pendingRequests.map(request => request.id) ?? [],
          })}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground shadow-sm transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:w-auto"
        >
          Explore funding options
          <span aria-hidden="true">→</span>
        </button>
      )}
    </div>
  );
}
