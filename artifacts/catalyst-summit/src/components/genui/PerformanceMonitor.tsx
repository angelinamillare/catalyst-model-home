import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle, Info } from 'lucide-react';
import { getPerformanceData } from '@/lib/genui-hydrator';
import type { RoleId } from '@/lib/genui-hydrator';
import type { ComponentNavigate, ComponentScenario } from '@/lib/component-scenario';
import { fmtDate, moneyK } from '@/lib/data';
import { cn } from '@/lib/utils';

export interface PerformanceMonitorProps {
  roleId?: RoleId;
  title?: string;
  initialMetric?: MetricKey;
  loading?: boolean;
  error?: string | null;
  scenario?: ComponentScenario;
  onNavigate?: ComponentNavigate;
}

type MetricKey = 'all' | 'registrations' | 'sponsorship' | 'readiness' | 'speakers';
type WindowKey = 'all' | '3w' | '2w';
const roleMetrics: Record<RoleId, Exclude<MetricKey, 'all'>[]> = {
  vp_sponsor: ['registrations', 'sponsorship', 'readiness', 'speakers'],
  andre: ['readiness'],
  samira: ['registrations'],
  chloe: ['sponsorship'],
  tessa: ['speakers'],
};

export function PerformanceMonitor({
  roleId = 'vp_sponsor',
  title = 'Summit Performance',
  initialMetric = 'all',
  loading = false,
  error = null,
  onNavigate,
}: PerformanceMonitorProps) {
  const [selectedMetric, setSelectedMetric] = useState<MetricKey>(initialMetric);
  const [windowKey, setWindowKey] = useState<WindowKey>('all');
  const allowedMetrics = roleMetrics[roleId];
  useEffect(() => {
    if (selectedMetric !== 'all' && !allowedMetrics.includes(selectedMetric)) setSelectedMetric('all');
  }, [roleId, selectedMetric, allowedMetrics]);

  const data = useMemo(() => getPerformanceData(), []);

  const chartSeries = useMemo(() => {
    const raw = data.registrationHistory.map((pt, idx, arr) => ({
      date: pt.date,
      label: idx === arr.length - 1 ? 'Apr 22' : fmtDate(pt.date, { month: 'short', day: 'numeric' }),
      actual: pt.value,
      target: data.metrics.registrations.target,
    }));
    if (windowKey === '2w') return raw.slice(-2);
    if (windowKey === '3w') return raw.slice(-3);
    return raw;
  }, [data, windowKey]);

  if (loading) {
    return (
      <div className="rounded-2xl border bg-card p-5 space-y-4 animate-pulse" data-testid="performance-monitor-loading">
        <div className="h-5 w-44 rounded bg-muted" />
        <div className="grid grid-cols-3 gap-2.5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 rounded-xl bg-muted" />
          ))}
        </div>
        <div className="h-44 rounded-xl bg-muted" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-5 text-sm text-rose-900 flex items-start gap-3" data-testid="performance-monitor-error">
        <AlertCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
        <div>
          <div className="font-semibold">Unable to load performance metrics</div>
          <p className="text-xs text-rose-700 mt-0.5">{error}</p>
        </div>
      </div>
    );
  }

  const m = data.metrics;
  const kpiCards: Array<{
    key: MetricKey;
    label: string;
    value: string;
    sub: string;
    pct: number;
    barClass: string;
  }> = [
    {
      key: 'registrations',
      label: 'Registrations',
      value: m.registrations.current.toLocaleString(),
      sub: `${m.registrations.percent}% of ${m.registrations.target.toLocaleString()}`,
      pct: m.registrations.percent,
      barClass: 'bg-primary',
    },
    {
      key: 'sponsorship',
      label: 'Sponsorship',
      value: moneyK(m.sponsorship_revenue.current),
      sub: `${m.sponsorship_revenue.percent}% of ${moneyK(m.sponsorship_revenue.target)}`,
      pct: m.sponsorship_revenue.percent,
      barClass: 'bg-emerald-500',
    },
    {
      key: 'readiness',
      label: 'App Readiness',
      value: `${m.app_readiness.percent}%`,
      sub: `${data.readiness.checks_passed}/${data.readiness.checks_total} checks`,
      pct: m.app_readiness.percent,
      barClass: 'bg-amber-500',
    },
    {
      key: 'speakers',
      label: 'Speakers',
      value: `${m.speakers_onboarded.current} / ${m.speakers_onboarded.target}`,
      sub: `${m.speakers_onboarded.percent}% onboarded`,
      pct: m.speakers_onboarded.percent,
      barClass: 'bg-violet-500',
    },
  ];

  const visibleKpis =
    selectedMetric === 'all' ? kpiCards.filter((k) => allowedMetrics.includes(k.key as Exclude<MetricKey, 'all'>)) : kpiCards.filter((k) => k.key === selectedMetric && allowedMetrics.includes(k.key as Exclude<MetricKey, 'all'>));

  const showRegistrationTrend = allowedMetrics.includes('registrations') && (selectedMetric === 'all' || selectedMetric === 'registrations');

  return (
    <div
      data-testid="component-performance-monitor"
      className="rounded-2xl border bg-card p-5 shadow-[0_1px_3px_hsl(240_30%_20%/0.05)] flex flex-col gap-4"
    >
      {/* Header + metric selector */}
      <div className="flex items-start justify-between gap-3">
        <div>
          {title && <h3 className="text-base font-bold tracking-tight leading-snug">{title}</h3>}
          <p className="text-xs text-muted-foreground mt-0.5">
            vs. plan · Through {fmtDate(data.asOf, { month: 'short', day: 'numeric', year: 'numeric' })}
          </p>
        </div>
        {allowedMetrics.length > 1 && <select
          aria-label="Select metric"
          data-testid="perf-metric-select"
          value={selectedMetric}
          onChange={(e) => setSelectedMetric(e.target.value as MetricKey)}
          className="rounded-lg border bg-background px-2.5 py-1.5 text-xs font-semibold text-foreground outline-none focus:ring-2 focus:ring-ring/30"
        >
          <option value="all">All Metrics</option>
          {allowedMetrics.includes('registrations') && <option value="registrations">Registrations</option>}
          {allowedMetrics.includes('sponsorship') && <option value="sponsorship">Sponsorship</option>}
          {allowedMetrics.includes('readiness') && <option value="readiness">App Readiness</option>}
          {allowedMetrics.includes('speakers') && <option value="speakers">Speakers</option>}
        </select>}
      </div>

      {/* Top KPI Cards */}
      <div className={cn('grid gap-2.5', visibleKpis.length === 1 ? 'grid-cols-1' : 'grid-cols-3')}>
        {visibleKpis.map((k) => (
          <button
            key={k.key}
            type="button"
            onClick={() => setSelectedMetric(selectedMetric === k.key ? 'all' : k.key)}
            className={cn(
              'text-left rounded-xl border bg-background/60 p-3 transition hover:border-primary/40',
              selectedMetric === k.key && 'border-primary bg-secondary/40',
            )}
          >
            <div className="text-[11px] font-medium text-muted-foreground">{k.label}</div>
            <div className="mt-1 text-xl font-extrabold tracking-tight tabular-nums">{k.value}</div>
            <div className="text-[11px] text-muted-foreground truncate">{k.sub}</div>
            <div className="mt-2 h-1.5 rounded-full bg-muted overflow-hidden">
              <div className={cn('h-full rounded-full', k.barClass)} style={{ width: `${k.pct}%` }} />
            </div>
          </button>
        ))}
      </div>

      {/* Trend Chart or Point-in-Time Snapshot Notice */}
      {showRegistrationTrend ? (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-bold tracking-tight">Registration Trend</div>
            <div className="inline-flex rounded-lg border bg-background p-0.5 text-[11px]">
              {(
                [
                  ['all', 'Apr 1–22'],
                  ['3w', 'Last 3 wks'],
                  ['2w', 'Last 2 wks'],
                ] as const
              ).map(([w, label]) => (
                <button
                  key={w}
                  type="button"
                  data-testid={`perf-window-${w}`}
                  onClick={() => setWindowKey(w)}
                  className={cn(
                    'px-2 py-0.5 rounded-md font-semibold transition-colors',
                    windowKey === w
                      ? 'bg-secondary text-secondary-foreground'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="h-[168px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartSeries} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="regGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(245 58% 51%)" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="hsl(245 58% 51%)" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(240 16% 90%)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: 'hsl(240 10% 45%)' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={[600, 1250]}
                  ticks={[600, 800, 1000, 1200]}
                  tick={{ fontSize: 11, fill: 'hsl(240 10% 45%)' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid hsl(240 16% 88%)',
                    fontSize: '12px',
                  }}
                />
                <ReferenceLine
                  y={m.registrations.target}
                  stroke="hsl(245 35% 65%)"
                  strokeDasharray="4 4"
                />
                <Area
                  type="monotone"
                  dataKey="actual"
                  name="Actual registrations"
                  stroke="hsl(245 58% 51%)"
                  strokeWidth={2.5}
                  fill="url(#regGrad)"
                  dot={{ r: 4, fill: '#fff', stroke: 'hsl(245 58% 51%)', strokeWidth: 2 }}
                  activeDot={{ r: 5 }}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="flex items-center justify-center gap-5 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-primary" />
              Actual ({m.registrations.current.toLocaleString()})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 border-t-2 border-dashed border-primary/50" />
              Target ({m.registrations.target.toLocaleString()})
            </span>
          </div>

          {/* Deterministic Pace Footer */}
          <div className="grid gap-2.5 pt-1 sm:grid-cols-[1.2fr_1fr]">
            <div className="rounded-xl border border-primary/20 bg-secondary/30 p-4">
              <div className="text-xs font-semibold text-primary">Projected registrations</div>
              <div className="mt-1 text-3xl font-extrabold tracking-tight tabular-nums" data-testid="perf-projected">
                {data.projectedRegistrations.toLocaleString()}
              </div>
              <div className="mt-0.5 text-xs text-muted-foreground">At current pace · +{data.assumptions.weekly_registrations}/wk · {data.weeksRemaining} weeks remaining</div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-background"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, (data.projectedRegistrations / m.registrations.target) * 100)}%` }} /></div>
              <div className="mt-1 flex justify-between text-[10px] text-muted-foreground"><span>Current {m.registrations.current.toLocaleString()}</span><span>Target {m.registrations.target.toLocaleString()}</span></div>
            </div>
            <div className="rounded-xl border border-rose-200/70 bg-rose-50/70 p-4">
              <div className="text-xs font-semibold text-rose-800">Projected target gap</div>
              <div className="mt-1 text-3xl font-extrabold tracking-tight text-rose-700 tabular-nums" data-testid="perf-gap">
                {data.projectedGap}
              </div>
              <div className="mt-0.5 text-xs text-rose-800/90"><b>Current target gap:</b> {data.currentGap} registrations</div>
              <div className="mt-3 flex items-center gap-2 rounded-lg bg-white/75 p-2 text-[10px] text-rose-800"><Info className="h-3.5 w-3.5 shrink-0" />Projected registrations remain below the Summit target.</div>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border bg-background/60 p-4 text-xs space-y-2">
          <div className="flex items-center gap-2 font-semibold text-foreground">
            <Info className="h-4 w-4 text-primary shrink-0" />
            Current performance
          </div>
          {(selectedMetric === 'all' ? allowedMetrics : [selectedMetric]).includes('sponsorship') && (
            <p className="text-muted-foreground leading-relaxed">
              {moneyK(m.sponsorship_revenue.current)} booked against a {moneyK(m.sponsorship_revenue.target)} target (
              {m.sponsorship_revenue.trend}). Remaining revenue gap is $5,000.
            </p>
          )}
          {(selectedMetric === 'all' ? allowedMetrics : [selectedMetric]).includes('readiness') && (
            <p className="text-muted-foreground leading-relaxed">
              {data.readiness.checks_passed} of {data.readiness.checks_total} release readiness checks passed (
              {m.app_readiness.percent}%). {m.app_readiness.trend}.
            </p>
          )}
          {(selectedMetric === 'all' ? allowedMetrics : [selectedMetric]).includes('speakers') && (
            <p className="text-muted-foreground leading-relaxed">
              {m.speakers_onboarded.current} of {m.speakers_onboarded.target} speakers onboarded (
              {m.speakers_onboarded.percent}%). {m.speakers_onboarded.trend}.
            </p>
          )}
        </div>
      )}
      {onNavigate && allowedMetrics.includes('registrations') && (
        <button type="button" onClick={() => onNavigate('OutcomeForecaster', {
          kind: 'forecast',
          title: 'Registration growth scenario',
          roleId,
          categoryId: 'cat_marketing',
          spend: 6000,
          costPerOutcome: data.assumptions.cpa,
          otherOutcomes: data.assumptions.other_registrations,
        })} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground shadow-sm transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 sm:w-auto">
          Review growth forecast <span aria-hidden="true">→</span>
        </button>
      )}
    </div>
  );
}
