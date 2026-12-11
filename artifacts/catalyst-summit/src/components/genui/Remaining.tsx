import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Bug,
  CalendarDays,
  Check,
  CheckCircle2,
  Circle,
  Clipboard,
  ClipboardCheck,
  Clock3,
  FileCode2,
  FileImage,
  FileSpreadsheet,
  FileText,
  Image,
  Loader2,
  Megaphone,
  MessageSquareText,
  Minus,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
  Wrench,
} from 'lucide-react';
import requestsData from '@data/budget_and_ledger.json';
import performanceData from '@data/performance_and_forecasts.json';
import workData from '@data/work_items_and_milestones.json';
import governance from '@data/governance_rules.json';
import packagesData from '@data/packages_and_inventory.json';
import assetsData from '@data/assets_and_docs.json';
import teamData from '@data/team_and_approvers.json';
import scheduleNotes from '@data/documents/schedule_feed_notes.md?raw';
import brandNotes from '@data/documents/brand_kit_notes.md?raw';
import speakerRequirements from '@data/documents/speaker_requirements.md?raw';
import budgetGuide from '@data/documents/budget_guide.md?raw';
import decisionTemplate from '@data/documents/decision_record_template.md?raw';
import tradeoffMemo from '@data/documents/tradeoff_memo.md?raw';
import sponsorGuide from '@data/documents/sponsor_benefits_guide.md?raw';
import travelPolicy from '@data/documents/speaker_travel_policy.md?raw';
import qaReport from '@data/documents/app_qa_report.md?raw';
import campaignReport from '@data/documents/marketing_campaign_report.md?raw';
import type { RoleId } from '@/lib/genui-hydrator';
import { hydrateAllocationData } from '@/lib/genui-hydrator';
import type { ComponentNavigate, ComponentScenario } from '@/lib/component-scenario';
import { daysBetween, fmtDate, money } from '@/lib/data';

type Props = {
  roleId?: RoleId;
  title?: string;
  loading?: boolean;
  error?: string | null;
  scenario?: ComponentScenario;
  onNavigate?: ComponentNavigate;
};
export type ScenarioBuilderProps = Props;
export type OutcomeForecasterProps = Props;
export type PackageConfiguratorProps = Props & { packageId?: string };
export type SchedulePlannerProps = Props & { workItemId?: string };
export type GovernancePathwayProps = Props;
export type WorkflowTrackerProps = Props;
export type ResourceExplorerProps = Props;
export type DocumentWorkspaceProps = Props & { initialFileIds?: string[]; galleryDefaultFileIds?: string[] };
export type ActionComposerProps = Props & { galleryExample?: boolean };
const defaultRole: RoleId = 'vp_sponsor';
const people = teamData as Array<{ id: string; name: string; role: string; email?: string; handle?: string; channel?: string; category_ids: string[]; scope: string }>;
const categoryNames: Record<string, string> = {
  cat_av: 'AV & Stage Production', cat_marketing: 'Marketing, Paid Ads & Swag',
  cat_app: 'Website & Companion App', cat_speakers: 'Speaker Travel & Hospitality',
};
const inputClass = 'rounded-lg border bg-background px-2.5 py-1.5 text-xs outline-none focus:ring-2 focus:ring-ring/30';
const buttonClass = 'rounded-lg border bg-background px-3 py-1.5 text-xs font-semibold hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40';
const primaryButtonClass = 'inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground shadow-sm transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-40';
function Frame({ title, subtitle, children, loading, error }: Props & { children: ReactNode; subtitle?: string }) {
  if (loading) return <div className="animate-pulse rounded-2xl border bg-card p-5 space-y-3" aria-label={`Loading ${title ?? 'component'}`}><div className="h-4 w-40 rounded bg-muted"/><div className="h-24 rounded-xl bg-muted"/><div className="h-12 rounded-xl bg-muted"/></div>;
  if (error) return <div role="alert" className="flex gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800"><AlertCircle className="h-4 w-4 shrink-0"/><div><b>Unable to load {title ?? 'component'}</b><p className="mt-1">{error}</p></div></div>;
  return <section className="flex flex-col gap-4 rounded-2xl border bg-card p-4 shadow-[0_1px_3px_hsl(240_30%_20%/0.05)]">{(title || subtitle) && <header>{title && <h3 className="text-sm font-bold tracking-tight">{title}</h3>}{subtitle && <p className="mt-0.5 text-[11px] text-muted-foreground">{subtitle}</p>}</header>}{children}</section>;
}
function Metric({ label, value, detail, tone = '' }: { label: string; value: string; detail?: string; tone?: string }) {
  return <div className="rounded-xl border bg-background/70 p-3"><div className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</div><div className={`mt-1 text-lg font-extrabold tabular-nums ${tone}`}>{value}</div>{detail && <div className="text-[10px] text-muted-foreground">{detail}</div>}</div>;
}
function SwitchControl({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return <button type="button" role="switch" aria-label={label} aria-checked={checked} onClick={() => onChange(!checked)} className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 ${checked ? 'bg-primary' : 'bg-muted-foreground/30'}`}><span className={`h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${checked ? 'translate-x-6' : 'translate-x-1'}`} /></button>;
}
const signedMoney = (value: number) => `${value < 0 ? '−' : '+'}${money(Math.abs(value))}`;
function allowedRequests(roleId: RoleId) {
  const allowed = new Set(people.find(p => p.id === roleId)?.category_ids ?? []);
  return (requestsData.pending_requests as Array<any>).filter(r => roleId === 'vp_sponsor' || allowed.has(r.category_id));
}
export function ScenarioBuilder({ roleId = defaultRole, title = 'Scenario Builder', loading, error, scenario, onNavigate }: Props) {
  const requests = useMemo(() => {
    const authorized = allowedRequests(roleId);
    return scenario?.kind === 'investment' && scenario.categoryId
      ? authorized.filter(request => request.category_id === scenario.categoryId)
      : authorized;
  }, [roleId, scenario?.id]);
  const initial = ['req_livestream', 'req_paid_ads', 'req_qa_rush'];
  const [selected, setSelected] = useState<string[]>(initial.filter(id => requests.some(r => r.id === id)));
  const [alternative, setAlternative] = useState<string[]>([]);
  const [amountsA, setAmountsA] = useState<Record<string, number>>({});
  const [amountsB, setAmountsB] = useState<Record<string, number>>({});
  useEffect(() => {
    const incoming = scenario?.kind === 'investment'
      ? (scenario.requestLines ?? []).filter(line => requests.some(request => request.id === line.requestId))
      : [];
    setSelected(incoming.length ? incoming.map(line => line.requestId) : initial.filter(id => requests.some(r => r.id === id)));
    setAlternative([]);
    setAmountsA(Object.fromEntries(incoming.map(line => [line.requestId, line.amount])));
    setAmountsB({});
    setCarry('A');
    setCompare(false);
  }, [roleId, requests, scenario?.id]);
  const [compare, setCompare] = useState(false);
  const [carry, setCarry] = useState<'A' | 'B'>('A');
  const ledger = requestsData;
  const amountFor = (id: string, amounts: Record<string, number>) => amounts[id] ?? requests.find(r => r.id === id)?.cost ?? 0;
  const categoryIds = [...new Set(requests.map((r) => r.category_id))];
  const headroom = roleId === 'vp_sponsor'
    ? ledger.summary.spendable_headroom
    : categoryIds.reduce((sum, id) => sum + (ledger.categories.find((c) => c.id === id)?.remaining ?? 0), 0);
  const summarize = (ids: string[], amounts: Record<string, number>) => {
    const total = ids.reduce((sum, id) => sum + amountFor(id, amounts), 0);
    const categories = categoryIds.map(id => {
      const amount = ids.filter(requestId => requests.find(request => request.id === requestId)?.category_id === id)
        .reduce((sum, requestId) => sum + amountFor(requestId, amounts), 0);
      const remaining = ledger.categories.find(category => category.id === id)?.remaining ?? 0;
      return { id, amount, remaining, deficit: Math.max(0, amount - remaining) };
    }).filter(row => row.amount > 0);
    const selectedCategories = new Set(ids.map(id => requests.find(request => request.id === id)?.category_id).filter(Boolean));
    const transferPool = roleId === 'vp_sponsor'
      ? ledger.categories.reduce((sum, category) => sum + (category.id === 'cat_reserve'
        ? Math.max(0, category.remaining - ledger.summary.mandatory_safety_reserve)
        : selectedCategories.has(category.id) ? 0 : category.remaining), 0)
      : 0;
    return { total, variance: headroom - total, categories, transferPool };
  };
  const summaryA = summarize(selected, amountsA);
  const summaryB = summarize(alternative, amountsB);
  const carriedIds = carry === 'A' ? selected : alternative;
  const carriedAmounts = carry === 'A' ? amountsA : amountsB;
  const carriedSummary = carry === 'A' ? summaryA : summaryB;
  const carriedLines = carriedIds.map(requestId => {
    const request = requests.find(item => item.id === requestId);
    return request ? { requestId, categoryId: request.category_id, amount: amountFor(requestId, carriedAmounts) } : null;
  }).filter((line): line is NonNullable<typeof line> => Boolean(line));
  const selectedCategoryIds = [...new Set(carriedLines.map(line => line.categoryId))];
  const categoryId = selectedCategoryIds.length === 1 ? selectedCategoryIds[0] : scenario?.categoryId;
  const routeScenario = () => onNavigate?.('GovernancePathway', {
    kind: 'investment',
    title: carry === 'A' ? 'Scenario A investment review' : 'Scenario B investment review',
    roleId,
    requestLines: carriedLines,
    categoryId,
    sourceIds: carriedLines.map(line => line.requestId),
  });
  return <Frame title={title} subtitle="Explore funding options before making a decision." loading={loading} error={error}>
    {requests.length === 0 ? <div className="rounded-xl border border-dashed p-5 text-center text-xs text-muted-foreground">No pending requests.</div> : <>
      <div className="grid gap-2 sm:grid-cols-3">
        <Metric label={roleId === 'vp_sponsor' ? 'Spendable project budget' : 'Authorized category funds'} value={money(headroom)} tone="text-emerald-700" />
        <Metric label={`Scenario ${carry} total`} value={money(carriedSummary.total)} detail={`${carriedIds.length} requests`} />
        <div className={`rounded-xl border p-3 ${carriedSummary.variance < 0 ? 'border-rose-200 bg-rose-50/70' : 'border-emerald-200 bg-emerald-50/70'}`}>
          <div className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Signed variance</div>
          <div data-testid="scenario-variance" className={`mt-1 text-2xl font-extrabold tabular-nums ${carriedSummary.variance < 0 ? 'text-rose-700' : 'text-emerald-700'}`}>{signedMoney(carriedSummary.variance)}</div>
          <div className="text-[10px] text-muted-foreground">{carriedSummary.variance < 0 ? 'Shortfall against spendable budget' : 'Remaining after selected requests'}</div>
        </div>
      </div>
      <div className="space-y-2">
        <div className="text-xs font-bold">Pending investment requests</div>
        {requests.map((r) => (
          <label key={r.id} className={`grid grid-cols-[20px_minmax(0,1fr)_110px] items-center gap-2 rounded-xl border p-2.5 text-xs transition-colors ${selected.includes(r.id) ? 'border-primary/30 bg-secondary/35' : 'bg-background/60'}`}>
            <input aria-label={`Include ${r.label}`} type="checkbox" checked={selected.includes(r.id)} onChange={e => setSelected(prev => e.target.checked ? [...prev, r.id] : prev.filter(x => x !== r.id))} className="accent-primary" />
            <span className="min-w-0"><b className="block truncate">{r.label}</b><span className="text-[10px] text-muted-foreground">{categoryNames[r.category_id] ?? r.category_id} · {r.tier}</span></span>
            <input aria-label={`${r.label} scenario A amount`} type="number" min="0" step="100" value={amountFor(r.id, amountsA)} onChange={e => setAmountsA(v => ({ ...v, [r.id]: Math.max(0, Number(e.target.value)) }))} className={`${inputClass} w-full text-right font-semibold tabular-nums`} />
          </label>
        ))}
      </div>
      <div className="rounded-xl border bg-background/60 p-3">
        <div className="flex items-center gap-2 text-xs font-bold"><ShieldCheck className="h-4 w-4 text-primary" />Category funding check</div>
        <div className="mt-2 space-y-2">
          {carriedSummary.categories.map((row) => (
            <div key={row.id} className="space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold">{categoryNames[row.id] ?? row.id}</span>
                <span className={row.deficit ? 'font-bold text-amber-800' : 'font-semibold text-emerald-700'}>{row.deficit ? `${money(row.deficit)} transfer needed` : `${money(row.remaining - row.amount)} remains in category`}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-muted">
                <div className={`h-full rounded-full ${row.deficit ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{ width: `${Math.min(100, row.remaining > 0 ? (row.amount / row.remaining) * 100 : row.amount ? 100 : 0)}%` }} />
              </div>
            </div>
          ))}
        </div>
        {roleId === 'vp_sponsor' && <p className="mt-3 rounded-lg border bg-card p-2.5 text-[11px] leading-relaxed"><b>{money(carriedSummary.transferPool)}</b> is available outside selected categories and above the {money(ledger.summary.mandatory_safety_reserve)} protected reserve floor. Transfers need a separate governance review and do not increase the project cap.</p>}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" className={buttonClass} onClick={() => setCompare(v => !v)}>{compare ? 'Hide comparison' : 'Compare scenarios'}</button>
        <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground"><ShieldCheck className="h-3 w-3" />No approvals or spending</span>
      </div>
      {compare && <div className="grid gap-3 lg:grid-cols-2">
        <div className={`rounded-xl border p-3 ${carry === 'A' ? 'border-primary/40 bg-secondary/25' : 'bg-card'}`}>
          <div className="flex items-center justify-between gap-2"><div className="text-xs font-bold">Scenario A · Current selection</div><button type="button" onClick={() => setCarry('A')} aria-pressed={carry === 'A'} className={buttonClass}>Carry Scenario A</button></div>
          <div className="mt-2 grid grid-cols-2 gap-2"><Metric label="Selected total" value={money(summaryA.total)} detail={`${selected.length} requests`} /><Metric label="Variance" value={signedMoney(summaryA.variance)} tone={summaryA.variance < 0 ? 'text-rose-700' : 'text-emerald-700'} /></div>
        </div>
        <div className={`rounded-xl border p-3 ${carry === 'B' ? 'border-primary/40 bg-secondary/25' : 'border-violet-200 bg-violet-50/50'}`}>
          <div className="flex items-center justify-between gap-2"><div className="text-xs font-bold">Scenario B · Alternative selection</div><button type="button" onClick={() => setCarry('B')} aria-pressed={carry === 'B'} className={buttonClass}>Carry Scenario B</button></div>
          <div className="mt-2 space-y-1.5">
            {requests.map((r) => <label key={r.id} className="grid grid-cols-[16px_minmax(0,1fr)_100px] items-center gap-2 text-xs"><input type="checkbox" aria-label={`Include ${r.label} in scenario B`} checked={alternative.includes(r.id)} onChange={e => setAlternative(prev => e.target.checked ? [...prev, r.id] : prev.filter(id => id !== r.id))} className="accent-primary" /><span className="min-w-0 truncate">{r.label}</span><input type="number" aria-label={`${r.label} scenario B amount`} min="0" step="100" value={amountFor(r.id, amountsB)} onChange={e => setAmountsB(v => ({ ...v, [r.id]: Math.max(0, Number(e.target.value)) }))} className={`${inputClass} w-full text-right font-semibold tabular-nums`} /></label>)}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2"><Metric label="Selected total" value={money(summaryB.total)} detail={`${alternative.length} requests`} /><Metric label="Variance" value={signedMoney(summaryB.variance)} tone={summaryB.variance < 0 ? 'text-rose-700' : 'text-emerald-700'} /></div>
        </div>
      </div>}
      {onNavigate && <button type="button" onClick={routeScenario} disabled={!carriedLines.length} className={`${primaryButtonClass} w-full sm:w-auto`}>Review &amp; Route Scenario {carry}<ArrowRight className="h-4 w-4" /></button>}
    </>}
  </Frame>;
}

export function OutcomeForecaster({ roleId = defaultRole, title = 'Outcome Forecaster', loading, error, scenario, onNavigate }: Props) {
  const [spend, setSpend] = useState(6000); const [cpa, setCpa] = useState(performanceData.assumptions.cpa); const [other, setOther] = useState(performanceData.assumptions.other_registrations);
  useEffect(() => {
    if (scenario?.kind === 'forecast') {
      setSpend(scenario.spend ?? 6000);
      setCpa(scenario.costPerOutcome ?? performanceData.assumptions.cpa);
      setOther(scenario.otherOutcomes ?? performanceData.assumptions.other_registrations);
    }
  }, [scenario?.id]);
  const baseline = performanceData.metrics.registrations.current, target = performanceData.metrics.registrations.target;
  const incremental = cpa > 0 ? Math.floor(spend / cpa) : 0; const growth = incremental + other; const projected = baseline + growth; const gap = Math.max(0, target - projected); const over = Math.max(0, projected - target);
  const progress = Math.min(100, Math.round((projected / target) * 100));
  const authorizedBudget = useMemo(() => hydrateAllocationData(roleId), [roleId]);
  const marketingRemaining = authorizedBudget.categories.find(c => c.id === 'cat_marketing')?.remaining;
  if (roleId !== 'vp_sponsor' && roleId !== 'samira') return <Frame title={title} loading={loading} error={error}><div className="rounded-xl border border-dashed p-5 text-center text-xs text-muted-foreground">Forecast details are not available for this role.</div></Frame>;
  const availableMarketing = marketingRemaining ?? 0;
  const transfer = Math.max(0, spend - availableMarketing);
  const growthPct = baseline > 0 ? Math.round((growth / baseline) * 100) : 0;
  return <Frame title={title} subtitle="Model the impact of additional marketing." loading={loading} error={error}>
    <div className="grid gap-2 sm:grid-cols-3">
      <label className="text-[11px] font-medium text-muted-foreground">Incremental ad spend<input aria-label="Incremental ad spend" type="number" min="0" value={spend} onChange={e => setSpend(Math.max(0, Number(e.target.value)))} className={`${inputClass} mt-1 w-full text-foreground`} /></label>
      <label className="text-[11px] font-medium text-muted-foreground">Cost per registration<input aria-label="Cost per registration" type="number" min="1" value={cpa} onChange={e => setCpa(Math.max(1, Number(e.target.value)))} className={`${inputClass} mt-1 w-full text-foreground`} /></label>
      <label className="text-[11px] font-medium text-muted-foreground">Other expected registrations<input aria-label="Other expected registrations" type="number" min="0" value={other} onChange={e => setOther(Math.max(0, Number(e.target.value)))} className={`${inputClass} mt-1 w-full text-foreground`} /></label>
    </div>
    <div className="grid gap-3 lg:grid-cols-[1.25fr_1fr]">
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
        <div className="text-xs font-semibold text-emerald-900">Projected registrations</div>
        <div data-testid="outcome-projected" className="mt-1 text-4xl font-extrabold tracking-tight tabular-nums text-emerald-800">{projected.toLocaleString()}</div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-emerald-800"><span>+{growth} incremental</span><span>+{growthPct}% growth</span></div>
        <div className="mt-4 flex items-center justify-between gap-2 text-xs"><span className="font-semibold">Progress to {target.toLocaleString()} target</span><span className="font-bold tabular-nums">{progress}%</span></div>
        <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-white/80"><div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${progress}%` }} /></div>
        <div className="mt-2 text-xs text-muted-foreground">Current baseline: {baseline.toLocaleString()}</div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Metric label="Target" value={target.toLocaleString()} detail="Registrations" />
        <Metric label={over ? 'Above target' : 'Remaining gap'} value={over ? `+${over}` : gap.toLocaleString()} tone={over ? 'text-emerald-700' : 'text-rose-700'} />
      </div>
    </div>
    <div className={`flex items-start gap-3 rounded-xl border p-3 text-xs ${transfer ? 'border-amber-200 bg-amber-50/70' : 'border-emerald-200 bg-emerald-50/70'}`}>
      <ShieldAlert className={`mt-0.5 h-4 w-4 shrink-0 ${transfer ? 'text-amber-700' : 'text-emerald-700'}`} />
      <div><div className="font-bold">{transfer ? `Funding transfer required: ${money(transfer)}` : 'Within the current marketing budget'}</div><p className="mt-0.5 leading-relaxed text-muted-foreground">{money(spend)} in added spend against {money(availableMarketing)} remaining in Marketing. This is a forecast, not a commitment.</p></div>
    </div>
    {onNavigate && <button type="button" onClick={() => onNavigate('GovernancePathway', {
      kind: 'forecast',
      title: 'Marketing growth investment',
      roleId,
      categoryId: 'cat_marketing',
      spend,
      costPerOutcome: cpa,
      otherOutcomes: other,
      projectedOutcomes: projected,
      outcomeGap: gap,
      fundingTransfers: transfer ? [{ fromCategoryId: 'cat_reserve', toCategoryId: 'cat_marketing', amount: transfer }] : [],
    })} className={`${primaryButtonClass} w-full sm:w-auto`}>Review funding <ArrowRight className="h-4 w-4" /></button>}
  </Frame>;
}

export function PackageConfigurator({ roleId = defaultRole, title = 'Package Configurator', loading, error, scenario, onNavigate, packageId }: PackageConfiguratorProps) {
  const targetPackageId = scenario?.kind === 'package' ? scenario.packageId : packageId;
  const pkg = packagesData.packages.find(item => item.id === (targetPackageId ?? packagesData.packages[0]?.id));
  const extra = pkg?.options.find(o => o.id === 'vip_extra');
  const pushOption = pkg?.options.find(o => o.id === 'featured_push_swap');
  const stageOption = pkg?.options.find(o => o.id === 'stage_mention');
  const [passes, setPasses] = useState(0); const [push, setPush] = useState(false); const [stage, setStage] = useState(false);
  useEffect(() => {
    if (scenario?.kind === 'package') {
      setPasses(scenario.extraVipPasses ?? 0);
      setPush(scenario.featuredPushSwap ?? false);
      setStage(scenario.stageMention ?? false);
    } else {
      setPasses(0);
      setPush(false);
      setStage(false);
    }
  }, [roleId, scenario?.id]);
  const maxSelfApproval = extra?.self_approval_max ?? 4;
  const approval = passes > maxSelfApproval || stage;
  const approverIds: string[] = stage || passes > maxSelfApproval
    ? stageOption?.approvers ?? governance.sponsor.stage_or_extra_over_max_approvers
    : [];
  const approverNames = approverIds.map((id: string) => people.find(person => person.id === id)?.name ?? id).join(' + ');
  const hasChanges = passes > 0 || push || stage;
  const approvalLabel = approval ? `Approval required · ${approverNames}` : !hasChanges ? 'Base package unchanged' : roleId === 'chloe' ? 'Within Chloe’s self-approval authority' : 'Chloe’s review required';
  if (roleId !== 'vp_sponsor' && roleId !== 'chloe') return <Frame title={title} loading={loading} error={error}><div className="rounded-xl border border-dashed p-5 text-center text-xs text-muted-foreground">Sponsor package details are not available for this role.</div></Frame>;
  if (!pkg || !extra || !pushOption || !stageOption) return <Frame title={title} loading={loading} error={error}><div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">Package configuration is unavailable in the source data.</div></Frame>;
  return <Frame title={title} subtitle="Customize the Gold package and see entitlement impact." loading={loading} error={error}>
    <div className="grid items-start gap-3 lg:grid-cols-3">
      <section className="rounded-xl border bg-secondary/30 p-4">
        <div className="flex items-center justify-between gap-2"><h4 className="text-xs font-bold">Gold package · included</h4><span className="rounded-full bg-white px-2 py-1 text-[10px] font-bold text-primary">Base</span></div>
        <div className="mt-3 text-2xl font-extrabold tabular-nums">{money(pkg.price)}</div>
        <ul className="mt-3 space-y-2 text-xs text-foreground/85">
          <li className="flex gap-2"><CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />{pkg.included.vip_passes} VIP passes</li>
          <li className="flex gap-2"><CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />{pkg.included.booth} exhibit space</li>
          <li className="flex gap-2"><CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />App splash logo</li>
          <li className="flex gap-2"><CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />{pkg.included.push_notifications} sponsored push notification</li>
        </ul>
      </section>
      <section className="space-y-3 rounded-xl border p-4">
        <h4 className="text-xs font-bold">Customize package</h4>
        <div className="flex items-center justify-between gap-3 rounded-lg bg-background/70 p-3">
          <div><div className="text-xs font-semibold">Additional VIP passes</div><div className="mt-0.5 text-[10px] text-muted-foreground">Up to {extra.available} available · cost not assigned</div></div>
          <div className="flex items-center gap-2">
            <button type="button" className={buttonClass} aria-label="Remove one VIP pass" disabled={passes === 0} onClick={() => setPasses(v => Math.max(0, v - 1))}><Minus className="h-3.5 w-3.5" /></button>
            <output className="min-w-6 text-center text-sm font-bold tabular-nums">{passes}</output>
            <button type="button" className={buttonClass} aria-label="Add one VIP pass" disabled={passes >= extra.available} onClick={() => setPasses(v => Math.min(extra.available, v + 1))}><Plus className="h-3.5 w-3.5" /></button>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 rounded-lg bg-background/70 p-3">
          <div><div className="text-xs font-semibold">Featured push swap</div><div className="mt-0.5 text-[10px] text-muted-foreground">Substitutes the included notification · {pushOption.available} slots available</div></div>
          <SwitchControl label="Featured push swap" checked={push} onChange={setPush} />
        </div>
        <div className="flex items-center justify-between gap-3 rounded-lg bg-background/70 p-3">
          <div><div className="text-xs font-semibold">Main-stage mention</div><div className="mt-0.5 text-[10px] text-muted-foreground">{stageOption.available} slot · requires review</div></div>
          <SwitchControl label="Main-stage mention" checked={stage} onChange={setStage} />
        </div>
      </section>
      <section className="rounded-xl border border-primary/15 bg-primary/[0.035] p-4">
        <h4 className="text-xs font-bold">Package summary</h4>
        <div className="mt-3 space-y-2 text-xs">
          <div className="flex justify-between gap-2"><span className="text-muted-foreground">Base package</span><b className="tabular-nums">{money(pkg.price)}</b></div>
          <div className="flex justify-between gap-2"><span className="text-muted-foreground">VIP passes</span><b className="tabular-nums">{pkg.included.vip_passes + passes} total</b></div>
          <div className="flex justify-between gap-2"><span className="text-muted-foreground">Extra pass inventory</span><b className="tabular-nums">{passes} of {extra.available} used</b></div>
          <div className="flex justify-between gap-2"><span className="text-muted-foreground">Push notifications</span><b className="tabular-nums">{pkg.included.push_notifications} total{push ? ' · featured substituted' : ' · included'}</b></div>
          <div className="flex justify-between gap-2"><span className="text-muted-foreground">Push inventory</span><b className="tabular-nums">{push ? '1 of' : '0 of'} {pushOption.available} used</b></div>
          <div className="flex justify-between gap-2"><span className="text-muted-foreground">Stage mention</span><b>{stage ? 'Included' : 'Not selected'}</b></div>
          <div className="flex justify-between gap-2"><span className="text-muted-foreground">Stage inventory</span><b className="tabular-nums">{stage ? '1 of' : '0 of'} {stageOption.available} used</b></div>
          <div className="border-t pt-2 flex justify-between gap-2 font-bold"><span>Additional benefit cost</span><span className="text-muted-foreground">Not assigned</span></div>
        </div>
        <div className={`mt-3 rounded-lg border p-2.5 text-[11px] ${approval ? 'border-amber-200 bg-amber-50/80 text-amber-900' : 'border-emerald-200 bg-emerald-50 text-emerald-800'}`}>
          <div className="font-bold">{approvalLabel}</div>
          <div className="mt-1 leading-relaxed">{approval ? `${approverNames} must review stage mentions or more than ${maxSelfApproval} extra passes.` : !hasChanges ? 'No additional benefits selected, so no additional approval is required.' : roleId === 'chloe' ? `Up to ${maxSelfApproval} extra passes may be self-approved.` : 'Sponsor changes require Chloe’s review before approval.'}</div>
        </div>
        <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">Package price remains {money(pkg.price)}. The data assigns no additional monetary value to these benefits.</p>
      </section>
    </div>
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={() => onNavigate?.('GovernancePathway', {
        kind: 'package',
        title: 'Gold sponsor package review',
        roleId,
        packageId: pkg.id,
        extraVipPasses: passes,
        featuredPushSwap: push,
        stageMention: stage,
        sourceIds: [pkg.id],
      })} className={primaryButtonClass}>Review for approval <ArrowRight className="h-4 w-4" /></button>
      <button type="button" onClick={() => { setPasses(0); setPush(false); setStage(false); }} className={buttonClass}>Reset package</button>
    </div>
  </Frame>;
}

const datePlus = (day:string,n:number) => { const [y,m,d]=day.slice(0,10).split('-').map(Number); const date=new Date(y,m-1,d+n); return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`; };
const optionLabels: Record<string,string> = { internal: 'Internal team', contractor: 'External contractor', standard: 'Existing staffing', extra_staff: 'Additional staff' };
export function SchedulePlanner({ roleId = defaultRole, title = 'Schedule Planner', loading, error, scenario, onNavigate, workItemId: initialWorkItemId }: SchedulePlannerProps) {
  const [selectedWorkItemId, setSelectedWorkItemId] = useState(initialWorkItemId ?? scenario?.workItemId ?? 'APP-104');
  const item = workData.work_items.find(workItem => workItem.id === selectedWorkItemId);
  const options = item?.options ?? [];
  const baseline = options.find(option => option.id === 'internal') ?? options[0];
  const [selectedOptionId, setSelectedOptionId] = useState('');
  const selectedOption = options.find(option => option.id === selectedOptionId) ?? baseline;
  const [start, setStart] = useState(baseline?.start ?? '');
  const [cost, setCost] = useState(selectedOption?.cost ?? 0);
  const [resolutionDays, setResolutionDays] = useState(selectedOption?.resolution_days ?? 0);
  const [testingDays, setTestingDays] = useState(selectedOption?.testing_days ?? 0);
  const eligibleItems = useMemo(
    () => authorizedWork(roleId).filter(workItem => Array.isArray(workItem.options) && workItem.options.length > 0),
    [roleId],
  );
  useEffect(() => {
    const requestedItemId = scenario?.workItemId ?? initialWorkItemId;
    if (requestedItemId && eligibleItems.some(workItem => workItem.id === requestedItemId)) setSelectedWorkItemId(requestedItemId);
    else if (!eligibleItems.some(workItem => workItem.id === selectedWorkItemId)) setSelectedWorkItemId(eligibleItems[0]?.id ?? '');
  }, [scenario?.id, roleId, initialWorkItemId, eligibleItems]);
  useEffect(() => {
    if (!item) return;
    const itemOptions = item.options ?? [];
    const defaultOption = itemOptions.find(option => option.id === 'contractor') ?? itemOptions[itemOptions.length - 1];
    const incoming = scenario?.kind === 'schedule' && scenario.workItemId === item.id;
    setSelectedOptionId(incoming ? scenario.resolutionOptionId ?? defaultOption?.id ?? '' : defaultOption?.id ?? '');
    setStart(incoming ? scenario.startDate ?? defaultOption?.start ?? '' : defaultOption?.start ?? baseline?.start ?? '');
    setCost(incoming ? scenario.incrementalCost ?? defaultOption?.cost ?? 0 : defaultOption?.cost ?? 0);
    setResolutionDays(incoming ? scenario.resolutionDays ?? defaultOption?.resolution_days ?? 0 : defaultOption?.resolution_days ?? 0);
    setTestingDays(incoming ? scenario.testingDays ?? defaultOption?.testing_days ?? 0 : defaultOption?.testing_days ?? 0);
  }, [item?.id, scenario?.id]);
  if (!eligibleItems.length || !item || !baseline) return <Frame title={title} loading={loading} error={error}><div className="rounded-xl border border-dashed p-5 text-center text-xs text-muted-foreground">No schedule options are available for this role.</div></Frame>;
  const blockedIds = 'blocks' in item && Array.isArray(item.blocks) ? item.blocks : [];
  const blockedMilestone = workData.milestones.find(milestone => blockedIds.includes(milestone.id));
  const baselineDuration = baseline.resolution_days + baseline.testing_days;
  const baselineCompletion = datePlus(start, baselineDuration);
  const selectedDuration = selectedOption?.id === baseline.id ? baselineDuration : resolutionDays + testingDays;
  const selectedCost = selectedOption?.id === baseline.id ? baseline.cost : cost;
  const selectedCompletion = datePlus(start, selectedDuration);
  const daysSaved = daysBetween(selectedCompletion, baselineCompletion);
  const deadlineBuffer = daysBetween(selectedCompletion, item.due_date);
  const category = requestsData.categories.find(record => record.id === item.category_id);
  const departmentFunds = category?.remaining ?? 0;
  const remainingFunds = departmentFunds - selectedCost;
  const deadlineOffset = Math.max(0, daysBetween(start, item.due_date));
  const timelineDays = Math.max(deadlineOffset, ...options.map(option => option.id === selectedOption?.id ? selectedDuration : option.resolution_days + option.testing_days), 1);
  const deadlinePct = Math.min(100, (deadlineOffset / timelineDays) * 100);
  const ticks = [...new Set([0, 2, 4, 6, timelineDays])].filter(day => day <= timelineDays);
  const timelineRows = options.map((option,index) => ({
    id: option.id,
    label: optionLabels[option.id] ?? option.id.replace(/_/g,' '),
    resolution: option.id === selectedOption?.id && option.id !== baseline.id ? resolutionDays : option.resolution_days,
    testing: option.id === selectedOption?.id && option.id !== baseline.id ? testingDays : option.testing_days,
    color: index === 0 ? 'bg-indigo-500' : index === 1 ? 'bg-violet-600' : 'bg-sky-600',
  }));
  const restoreDefaults = () => {
    const defaultOption = options.find(option => option.id === 'contractor') ?? options[options.length - 1];
    setSelectedOptionId(defaultOption?.id ?? baseline.id);
    setStart(defaultOption?.start ?? baseline.start);
    setCost(defaultOption?.cost ?? 0);
    setResolutionDays(defaultOption?.resolution_days ?? 0);
    setTestingDays(defaultOption?.testing_days ?? 0);
  };
  return <Frame title={title} subtitle={`${item.id} · ${item.title} · deadline ${fmtDate(item.due_date, { month: 'short', day: 'numeric' })}`} loading={loading} error={error}>
    <label className="block text-[11px] font-semibold">Work item<select aria-label="Select work item" value={selectedWorkItemId} onChange={event => setSelectedWorkItemId(event.target.value)} className={`${inputClass} mt-1 w-full text-foreground`}>{eligibleItems.map(workItem => <option key={workItem.id} value={workItem.id}>{workItem.id} · {workItem.title}</option>)}</select></label>
    {blockedMilestone && <div className="flex flex-wrap items-center gap-2 rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-2.5 text-xs"><Bug className="h-4 w-4 text-rose-700"/><span className="font-bold text-rose-800">Release blocker</span><span className="text-rose-800">{blockedMilestone.title}</span><span className="ml-auto rounded-full bg-white px-2.5 py-1 text-[10px] font-semibold text-rose-800">Due {fmtDate(item.due_date,{month:'short',day:'numeric'})}</span></div>}
    <div className="grid items-start gap-3 sm:grid-cols-2">
      {options.map(option => {
        const isSelected = option.id === selectedOption?.id;
        const duration = option.id === selectedOption?.id && option.id !== baseline.id ? selectedDuration : option.resolution_days + option.testing_days;
        const completion = datePlus(start, duration);
        const optionCost = option.id === selectedOption?.id && option.id !== baseline.id ? cost : option.cost;
        return <button key={option.id} type="button" onClick={() => { setSelectedOptionId(option.id); setCost(option.cost); setResolutionDays(option.resolution_days); setTestingDays(option.testing_days); }} aria-pressed={isSelected} className={`rounded-xl border p-4 text-left transition ${isSelected ? 'border-primary bg-secondary/35 ring-1 ring-primary/25' : 'bg-background/60 hover:border-primary/30'}`}>
          <div className="flex items-start justify-between gap-2"><div className="text-xs font-bold">{optionLabels[option.id] ?? option.id.replace(/_/g,' ')}</div>{isSelected && <CheckCircle2 className="h-4 w-4 text-primary"/>}</div>
          <div className="mt-3 text-2xl font-extrabold tabular-nums">{duration} days</div>
          <div className="mt-1 text-[11px] text-muted-foreground">{option.resolution_days}d resolution · {option.testing_days}d testing</div>
          <div className="mt-2 flex flex-wrap justify-between gap-2 text-xs"><span>Completion · {fmtDate(completion,{month:'short',day:'numeric'})}</span><span className="font-semibold">{optionCost ? money(optionCost) : 'No added cost'}</span></div>
          {'requires' in option && typeof option.requires === 'string' && <div className="mt-2 text-[10px] text-amber-800">{option.requires}</div>}
        </button>;
      })}
    </div>
    <div className="grid items-start gap-3 xl:grid-cols-[1.2fr_0.8fr]">
      <section className="rounded-xl border bg-background/60 p-4">
        <div className="text-xs font-bold">Selected option assumptions</div>
        <label className="mt-3 block text-[10px] font-semibold text-muted-foreground">Work start date<input aria-label="Work start date" type="date" value={start} onChange={event => setStart(event.target.value || baseline.start)} className={`${inputClass} mt-1 w-full text-foreground`}/></label>
        <label className="mt-2 block text-[10px] font-semibold text-muted-foreground">Incremental cost<input aria-label="Incremental cost" type="number" min="0" step="100" value={selectedOption?.id === baseline.id ? baseline.cost : cost} disabled={selectedOption?.id === baseline.id} onChange={event => setCost(Math.max(0,Number(event.target.value)))} className={`${inputClass} mt-1 w-full text-foreground disabled:opacity-60`}/></label>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <label className="text-[10px] font-semibold text-muted-foreground">Resolution days<input aria-label="Resolution duration" type="number" min="0" value={selectedOption?.id === baseline.id ? baseline.resolution_days : resolutionDays} disabled={selectedOption?.id === baseline.id} onChange={event => setResolutionDays(Math.max(0,Number(event.target.value)))} className={`${inputClass} mt-1 w-full text-foreground disabled:opacity-60`}/></label>
          <label className="text-[10px] font-semibold text-muted-foreground">Testing days<input aria-label="Final testing duration" type="number" min="0" value={selectedOption?.id === baseline.id ? baseline.testing_days : testingDays} disabled={selectedOption?.id === baseline.id} onChange={event => setTestingDays(Math.max(0,Number(event.target.value)))} className={`${inputClass} mt-1 w-full text-foreground disabled:opacity-60`}/></label>
        </div>
        <button type="button" onClick={restoreDefaults} className={`${buttonClass} mt-3 inline-flex items-center gap-1.5`}><RotateCcw className="h-3.5 w-3.5"/>Reset assumptions</button>
      </section>
      <section className={`rounded-xl border p-4 ${deadlineBuffer < 0 || remainingFunds < 0 ? 'border-rose-200 bg-rose-50/75' : 'border-emerald-200 bg-emerald-50/70'}`}>
        <div className="flex items-center gap-2 text-xs font-bold"><CalendarDays className="h-4 w-4"/>Selected option</div>
        <div className="mt-3 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Predicted completion</div>
        <div data-testid="schedule-completion" className="mt-0.5 text-2xl font-extrabold tabular-nums">{fmtDate(selectedCompletion,{month:'short',day:'numeric'})}</div>
        <div className={`mt-2 text-xs font-bold ${daysSaved >= 0 ? 'text-emerald-700' : 'text-amber-800'}`}>{daysSaved === 0 ? 'Baseline option' : `${Math.abs(daysSaved)} days ${daysSaved > 0 ? 'saved' : 'added'} vs baseline`}</div>
        <div className={`mt-2 rounded-lg bg-white/80 p-2 text-xs font-semibold ${deadlineBuffer < 0 ? 'text-rose-700' : 'text-emerald-800'}`}>{deadlineBuffer < 0 ? `${Math.abs(deadlineBuffer)} days past deadline` : `${deadlineBuffer} days before deadline`}</div>
        <div className="mt-3 border-t border-current/10 pt-2 text-xs"><div className="text-muted-foreground">{category?.name ?? 'Department'} funds</div><div className="mt-0.5 font-bold">{remainingFunds < 0 ? `${money(Math.abs(remainingFunds))} funding shortfall` : `${money(remainingFunds)} remaining`}</div><div className="text-[10px] text-muted-foreground">{money(departmentFunds)} current balance · {money(selectedCost)} selected cost</div></div>
      </section>
    </div>
    <div className="rounded-xl border bg-background/70 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h4 className="text-xs font-bold">Completion comparison</h4><p className="mt-0.5 text-[10px] text-muted-foreground">Calendar-day estimate from the selected start date</p></div><span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-1 text-[10px] font-bold text-rose-700"><span className="h-2 w-0.5 bg-rose-600"/>Deadline · {fmtDate(item.due_date,{month:'short',day:'numeric'})}</span></div>
      <div className="mt-4 space-y-4">
        {timelineRows.map(row => {
          const duration = row.resolution + row.testing;
          const width = Math.min(100,(duration / timelineDays) * 100);
          const testWidth = duration > 0 ? (row.testing / duration) * width : 0;
          return <div key={row.id} className="grid gap-2 sm:grid-cols-[145px_1fr] sm:items-center">
            <div className="text-xs font-semibold">{row.label}<span className="ml-1 text-[10px] text-muted-foreground">({duration}d)</span></div>
            <div className="relative h-7 rounded-lg bg-muted/70">
              <div className="absolute inset-y-0 left-0 flex overflow-hidden rounded-lg" style={{width:`${width}%`}}>
                <div className={`${row.color} h-full`} style={{width:`${duration ? (row.resolution / duration) * 100 : 0}%`}}/>
                {row.testing > 0 && <div className="h-full bg-amber-400" style={{width:`${(testWidth / width) * 100}%`}}/>}
              </div>
              <div className="absolute -top-1 bottom-[-4px] z-10 border-l-2 border-dashed border-rose-600" style={{left:`${deadlinePct}%`}}/>
            </div>
          </div>;
        })}
      </div>
      <div className="relative ml-0 mt-2 h-6 sm:ml-[153px]">{ticks.map(day=><div key={day} className="absolute -translate-x-1/2 text-[9px] text-muted-foreground" style={{left:`${(day / timelineDays) * 100}%`}}>{fmtDate(datePlus(start,day),{month:'short',day:'numeric'})}</div>)}</div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-muted-foreground"><span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-indigo-500"/>Baseline</span><span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-violet-600"/>Alternative</span><span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-amber-400"/>Testing</span><span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-3 border-t-2 border-dashed border-rose-600"/>Deadline</span></div>
    </div>
    {onNavigate && <button type="button" onClick={() => onNavigate('GovernancePathway', {
      kind: 'schedule',
      title: `${item.id} resolution plan`,
      roleId,
      workItemId: item.id,
      resolutionOptionId: selectedOption?.id,
      startDate: start,
      resolutionDays: selectedOption?.id === baseline.id ? baseline.resolution_days : resolutionDays,
      testingDays: selectedOption?.id === baseline.id ? baseline.testing_days : testingDays,
      incrementalCost: selectedCost,
      predictedCompletion: selectedCompletion,
      daysSavedOrAdded: daysSaved,
      deadlineBuffer,
      remainingDepartmentFunds: remainingFunds,
      categoryId: item.category_id,
      sourceIds: [item.id],
    })} className={`${primaryButtonClass} w-full sm:w-auto`}>Review resolution plan <ArrowRight className="h-4 w-4"/></button>}
  </Frame>;
}

export function GovernancePathway({ roleId = defaultRole, title = 'Governance Pathway', loading, error, scenario, onNavigate }: Props) {
  const requests = useMemo(() => allowedRequests(roleId), [roleId]);
  const [proposal, setProposal] = useState(() => roleId === 'vp_sponsor' ? 'req_qa_rush' : requests[0]?.id ?? '');
  useEffect(() => { setProposal(roleId === 'vp_sponsor' && requests.some(r => r.id === 'req_qa_rush') ? 'req_qa_rush' : requests[0]?.id ?? ''); }, [roleId, requests]);
  const req = requests.find(r => r.id === proposal);
  const scenarioIncoming = Boolean(scenario && scenario.roleId === roleId);
  const scenarioLines = scenario?.requestLines ?? [];
  const scenarioTotal = scenario?.kind === 'investment'
    ? scenarioLines.reduce((sum,line) => sum + line.amount,0)
    : scenario?.kind === 'forecast' ? scenario.spend ?? 0
      : scenario?.kind === 'schedule' ? scenario.incrementalCost ?? 0
        : 0;
  const scenarioCategoryIds = [...new Set([
    ...(scenario?.categoryId ? [scenario.categoryId] : []),
    ...scenarioLines.map(line => line.categoryId),
  ])];
  const categoryDeficits = scenarioCategoryIds.map(categoryId => {
    const category = requestsData.categories.find(record => record.id === categoryId);
    const proposed = scenario?.kind === 'investment'
      ? scenarioLines.filter(line => line.categoryId === categoryId).reduce((sum,line) => sum + line.amount,0)
      : scenario?.kind === 'forecast' || scenario?.kind === 'schedule' ? scenarioTotal : 0;
    return { category, proposed, deficit: Math.max(0,proposed-(category?.remaining ?? 0)) };
  }).filter(row => row.proposed > 0);
  const transferTotal = scenario?.fundingTransfers?.reduce((sum,transfer) => sum + transfer.amount,0) ?? 0;
  const sourceRequests = scenarioLines.map(line => requestsData.pending_requests.find(request => request.id === line.requestId)).filter((value): value is NonNullable<typeof value> => Boolean(value));
  const workScenarioItem = scenario?.workItemId ? workData.work_items.find(item => item.id === scenario.workItemId) : undefined;
  const hasPolicyException = sourceRequests.some(request => request.tier.toLowerCase().includes('exception')) ||
    Boolean(scenario?.kind === 'schedule' && (scenario.deadlineBuffer ?? 0) < 0);
  const hasCategoryGap = categoryDeficits.some(row => row.deficit > 0);
  const executiveBudget = hydrateAllocationData(roleId);
  const accessibleHeadroom = executiveBudget.summary?.spendable_headroom ??
    executiveBudget.categories.reduce((sum,category) => sum + category.remaining,0);
  const exceedsSpendableBudget = scenarioIncoming && scenarioTotal > accessibleHeadroom;
  const sponsorPolicy = scenarioIncoming ? scenario?.kind === 'package' : proposal === 'sponsor' || !req;
  const scenarioTier = hasPolicyException || exceedsSpendableBudget || scenarioTotal > 10000 ? 3
    : scenarioTotal >= 2500 || transferTotal > 0 || hasCategoryGap ? 2 : 1;
  const tier = sponsorPolicy ? 0 : scenarioIncoming ? scenarioTier : Number(req?.tier.match(/\d/)?.[0] ?? (req?.cost < 2500 ? 1 : req?.cost <= 10000 ? 2 : 3));
  const tierRule = governance.tiers.find((item: { id: number }) => item.id === tier);
  const packageHasChanges = Boolean(scenario?.extraVipPasses || scenario?.featuredPushSwap || scenario?.stageMention);
  const packageRequiresCoApproval = Boolean(scenario?.stageMention || (scenario?.extraVipPasses ?? 0) > governance.sponsor.extra_vip_self_max);
  const packageNeedsChloeReview = packageHasChanges && !packageRequiresCoApproval && roleId !== 'chloe';
  const packageApproverIds: string[] = packageRequiresCoApproval
    ? governance.sponsor.stage_or_extra_over_max_approvers
    : packageNeedsChloeReview ? ['chloe'] : [];
  const scenarioApproverIds = scenarioIncoming
    ? hasPolicyException && sourceRequests.length
      ? sourceRequests.flatMap(request => request.required_approvers)
      : tier === 3 ? governance.tiers.find((item: { id: number }) => item.id === 3)?.approvers as string[] ?? []
        : tier === 2 ? governance.tiers.find((item: { id: number }) => item.id === 2)?.approvers as string[] ?? []
          : [categoryDeficits[0]?.category?.owner_id ?? 'rachel']
    : req?.required_approvers ?? [];
  const approverIds = sponsorPolicy ? packageApproverIds : scenarioIncoming ? [...new Set(scenarioApproverIds)] : scenarioApproverIds;
  const approvers = approverIds.map((id: string) => people.find(person => person.id === id)?.name ?? id);
  const docs = tierRule?.documentation ?? [];
  if (!scenarioIncoming && !req && roleId !== 'chloe') return <Frame title={title} loading={loading} error={error}><div className="rounded-xl border border-dashed p-5 text-center text-xs text-muted-foreground">No proposal details available.</div></Frame>;
  const tierRows = [
    { id: 1, label: 'Tier 1 · Under $2,500', detail: 'Within-category request' },
    { id: 2, label: 'Tier 2 · $2,500–$10,000', detail: 'Decision record and Finance review' },
    { id: 3, label: 'Tier 3 · Exceptions or over $10,000', detail: 'Executive, Director and Finance review' },
  ];
  return <Frame title={title} subtitle="Approval requirements are determined by the selected request." loading={loading} error={error}>
    {scenarioIncoming ? (
      <div className="rounded-xl border border-primary/20 bg-secondary/30 p-3">
        <div className="text-[10px] font-semibold uppercase tracking-wide text-primary">Scenario being reviewed</div>
        <div className="mt-1 text-sm font-bold">{scenario?.title}</div>
        <div className="mt-1 text-xs text-muted-foreground">
          {scenario?.kind === 'package' ? `${scenario.extraVipPasses ?? 0} extra passes · ${scenario.featuredPushSwap ? 'featured notification substituted' : 'included notification retained'} · ${scenario.stageMention ? 'stage mention requested' : 'no stage mention'}` :
            scenario?.kind === 'schedule' ? `${scenario.workItemId} · ${scenario.predictedCompletion ? fmtDate(scenario.predictedCompletion,{month:'short',day:'numeric'}) : 'completion not estimated'} · ${money(scenario.incrementalCost ?? 0)} incremental cost` :
              scenario?.kind === 'forecast' ? `${money(scenario.spend ?? 0)} proposed · ${scenario.projectedOutcomes?.toLocaleString() ?? '—'} projected registrations · ${money(transferTotal)} proposed transfer` :
                `${scenarioLines.length} requests · ${money(scenarioTotal)} total · ${money(transferTotal)} proposed transfers`}
        </div>
      </div>
    ) : <label className="block text-[11px] font-semibold text-muted-foreground">Investment request<select aria-label="Select proposal" value={proposal || 'sponsor'} onChange={e => setProposal(e.target.value)} className={`${inputClass} mt-1 w-full text-foreground`}>{requests.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}{roleId === 'chloe' && <option value="sponsor">Gold sponsor concession</option>}</select></label>}
    {sponsorPolicy ? (
      <div className="grid gap-3 lg:grid-cols-[1fr_1.2fr]">
        <div className="rounded-xl border border-violet-200 bg-violet-50/60 p-4"><div className="flex items-center gap-2 text-sm font-bold"><ShieldCheck className="h-4 w-4 text-violet-700" />Independent sponsorship policy</div><p className="mt-2 text-xs leading-relaxed text-muted-foreground">Chloe may self-approve up to {governance.sponsor.extra_vip_self_max} extra VIP passes. A stage mention or more passes requires co-approval.</p><div className="mt-3 text-xs"><b>{!packageHasChanges ? 'Approval status:' : packageRequiresCoApproval ? 'Required co-approvers:' : packageNeedsChloeReview ? 'Review owner:' : 'Self-approval:'}</b><div className="mt-1 flex flex-wrap gap-1.5">{approvers.map((name: string) => <span key={name} className="rounded-full bg-white px-2.5 py-1 font-semibold text-violet-800">{name}</span>)}{!packageHasChanges&&<span className="rounded-full bg-white px-2.5 py-1 font-semibold text-emerald-800">No additional approval</span>}{packageHasChanges&&!approvers.length&&<span className="rounded-full bg-white px-2.5 py-1 font-semibold text-violet-800">Chloe Bennett</span>}</div></div></div>
        <div className="rounded-xl border bg-card p-4"><div className="text-xs font-bold">Approval status</div><div className={`mt-2 flex items-center gap-2 rounded-lg p-3 text-xs ${packageHasChanges?'bg-amber-50 text-amber-900':'bg-emerald-50 text-emerald-800'}`}><Clock3 className="h-4 w-4 shrink-0" /><span>{!packageHasChanges?'The base package is unchanged; no additional approval is required.':'Requirements reflect the selected sponsor benefits. No approval is recorded.'}</span></div><div className="mt-3 text-xs text-muted-foreground">{scenario?.featuredPushSwap ? 'The featured push replaces the included notification.' : 'The included notification remains unchanged.'}</div></div>
      </div>
    ) : (
      <>
        <div className="grid gap-3 xl:grid-cols-[1fr_300px]">
          <div className="space-y-2">
            {tierRows.map(row => {
              const active = row.id === tier;
              return <div key={row.id} className={`flex items-start gap-3 rounded-xl border p-3 ${active ? 'border-primary/40 bg-secondary/35 ring-1 ring-primary/20' : 'bg-background/50'}`}>
                <div className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full border ${active ? 'border-primary bg-primary text-primary-foreground' : 'border-muted-foreground/30 text-muted-foreground'}`}>{active ? <Clock3 className="h-3.5 w-3.5" /> : <Circle className="h-3.5 w-3.5" />}</div>
                <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center justify-between gap-2"><div className="text-xs font-bold">{row.label}</div><span className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${active ? 'bg-amber-100 text-amber-900' : 'bg-muted text-muted-foreground'}`}>{active ? 'Applicable · pending' : 'Not applicable'}</span></div><div className="mt-0.5 text-[10px] text-muted-foreground">{row.detail}</div>{active && <div className="mt-2 flex flex-wrap gap-1.5">{approvers.map((name: string) => <span key={name} className="rounded-full border bg-card px-2 py-1 text-[10px] font-semibold">{name}</span>)}</div>}</div>
              </div>;
            })}
          </div>
          <aside className="rounded-xl border bg-background/60 p-4">
            <div className="text-xs font-bold">Required documentation</div>
            <div className="mt-2 space-y-2">{docs.map((doc: string) => <div key={doc} className="flex items-center gap-2 text-xs"><ClipboardCheck className="h-4 w-4 shrink-0 text-primary" /><span>{doc}</span><span className="ml-auto text-[9px] font-semibold text-muted-foreground">To prepare</span></div>)}</div>
            {(scenarioIncoming ? sourceRequests.map(request => request.policy_note).filter(Boolean).join(' ') : req?.policy_note) && <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50/70 p-2.5 text-[11px] leading-relaxed text-amber-950">{scenarioIncoming ? sourceRequests.map(request => request.policy_note).filter(Boolean).join(' ') : req?.policy_note}</p>}
            {scenarioIncoming && <div className="mt-3 rounded-lg border bg-card p-2.5 text-[11px] leading-relaxed">
              <div className="font-semibold">Scenario budget impact</div>
              <div className="mt-1">{money(scenarioTotal)} proposed against {money(accessibleHeadroom)} available in this role’s scope.</div>
              {categoryDeficits.map(row => <div key={row.category?.id} className={row.deficit ? 'text-amber-800' : 'text-emerald-700'}>{row.category?.name}: {row.deficit ? `${money(row.deficit)} category gap` : `${money(row.category?.remaining ?? 0)} current funds`}</div>)}
              {scenario?.kind === 'schedule' && <div className={(scenario.deadlineBuffer ?? 0) < 0 ? 'text-rose-700' : 'text-emerald-700'}>{(scenario.deadlineBuffer ?? 0) < 0 ? `${Math.abs(scenario.deadlineBuffer ?? 0)} days past deadline` : `${scenario.deadlineBuffer ?? 0} days before deadline`} · {money(scenario.remainingDepartmentFunds ?? 0)} remaining after selected cost</div>}
              {exceedsSpendableBudget && <div className="font-semibold text-rose-700">The scenario exceeds available scoped funds.</div>}
            </div>}
          </aside>
        </div>
        <div className="flex items-start gap-2 rounded-xl border bg-secondary/30 p-3 text-[11px] leading-relaxed"><ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><span>Tier 3 applies to exceptions, deadline slips, reserve-floor impact or amounts over $10,000. A CFO written waiver is required below the {money(governance.reserve_floor)} protected floor. Other tiers are shown for context, not as sequential approvals.</span></div>
      </>
    )}
    {onNavigate && (
      <button type="button" onClick={() => {
        const { id: _scenarioId, ...draft } = scenarioIncoming && scenario
          ? scenario
          : {
              kind: 'investment' as const,
              title: req?.label ?? 'Gold sponsor concession',
              roleId,
              requestLines: req ? [{ requestId: req.id, categoryId: req.category_id, amount: req.cost }] : [],
              categoryId: req?.category_id,
              sourceIds: req ? [req.id] : [],
            };
        onNavigate('ActionComposer', { ...draft, recipients: approverIds });
      }} className={primaryButtonClass}>Prepare request <ArrowRight className="h-4 w-4"/></button>
    )}
  </Frame>;
}

function authorizedWork(roleId: RoleId) {
  const allowed = new Set(people.find(p=>p.id===roleId)?.category_ids ?? []);
  return workData.work_items.filter(item => roleId==='vp_sponsor' || item.owner_id===roleId || allowed.has(item.category_id) || (roleId==='andre' && item.id==='SPK-101'));
}
function workItemIcon(type: string) {
  if (type === 'bug') return { Icon: Bug, className: 'border-rose-200 bg-rose-50 text-rose-700' };
  if (type === 'decision') return { Icon: Megaphone, className: 'border-violet-200 bg-violet-50 text-violet-700' };
  if (type === 'deliverable') return { Icon: Users, className: 'border-amber-200 bg-amber-50 text-amber-800' };
  return { Icon: ClipboardCheck, className: 'border-indigo-200 bg-indigo-50 text-indigo-700' };
}
export function WorkflowTracker({ roleId=defaultRole, title='Workflow Tracker', loading, error, onNavigate }: Props) {
  const items=useMemo(()=>authorizedWork(roleId),[roleId]); const [search,setSearch]=useState(''); const [status,setStatus]=useState('all'); const [priority,setPriority]=useState('all'); const [selected,setSelected]=useState<string|null>(null);
  useEffect(()=>{setSelected(null);setSearch('');setStatus('all');setPriority('all')},[roleId]);
  const filtered=items.filter(i=>(!search||`${i.id} ${i.title}`.toLowerCase().includes(search.toLowerCase()))&&(status==='all'||i.status===status)&&(priority==='all'||i.priority===priority));
  const active=items.find(i=>i.id===selected);
  const activeOptions=active&&'options' in active&&Array.isArray(active.options)?active.options:[];
  const milestones=(workData.milestones as Array<{id:string;title:string;date:string;depends_on:string[]}>);
  const dependencyLabels=(id:string) => milestones.filter(m=>m.depends_on.includes(id)).map(m=>`${m.title} (${m.date})`);
  const counts = { critical: filtered.filter(i => i.priority === 'critical').length, high: filtered.filter(i => i.priority === 'high').length, open: filtered.filter(i => i.status === 'open').length };
  return <Frame title={title} subtitle={`${items.length} work items`} loading={loading} error={error}>
    <div className="grid grid-cols-3 gap-2">
      <Metric label="Open" value={String(counts.open)} detail="Active work" tone="text-primary" />
      <Metric label="Critical" value={String(counts.critical)} detail="Highest priority" tone="text-rose-700" />
      <Metric label="High priority" value={String(counts.high)} detail="Needs follow-up" tone="text-amber-800" />
    </div>
    <div className="grid gap-2 sm:grid-cols-[1fr_150px_150px]"><label className="relative"><Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground"/><input aria-label="Search work items" placeholder="Search work…" value={search} onChange={e=>setSearch(e.target.value)} className={`${inputClass} w-full pl-8`}/></label><select aria-label="Filter by status" value={status} onChange={e=>setStatus(e.target.value)} className={inputClass}><option value="all">All statuses</option>{['open','waiting','pending','done'].map(s=><option key={s}>{s}</option>)}</select><select aria-label="Filter by priority" value={priority} onChange={e=>setPriority(e.target.value)} className={inputClass}><option value="all">All priorities</option>{['critical','high','medium','low'].map(s=><option key={s}>{s}</option>)}</select></div>
    {filtered.length===0?<div className="rounded-xl border border-dashed p-5 text-center text-xs text-muted-foreground">No work items match these filters.</div>:<div className="divide-y rounded-xl border">{filtered.map(i=>{const {Icon,className:iconClass}=workItemIcon(i.type);const isSelected=selected===i.id;const priorityClass=i.priority==='critical'?'border-rose-200 bg-rose-50 text-rose-700':i.priority==='high'?'border-amber-200 bg-amber-50 text-amber-800':i.priority==='medium'?'border-indigo-200 bg-indigo-50 text-indigo-700':'border-muted bg-muted text-muted-foreground';return <button type="button" key={i.id} onClick={()=>setSelected(v=>v===i.id?null:i.id)} aria-expanded={isSelected} className={`flex w-full items-center gap-3 p-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${isSelected?'bg-secondary/45':'hover:bg-secondary/25'}`}><span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border ${iconClass}`}><Icon className="h-4 w-4"/></span><span className="min-w-0 flex-1"><span className="flex flex-wrap items-center gap-x-2 gap-y-0.5"><code className="text-[10px] font-semibold text-primary">{i.id}</code><b className="truncate text-xs">{i.title}</b></span><span className="mt-1 block text-[10px] text-muted-foreground">{i.status} · Due {fmtDate(i.due_date,{month:'short',day:'numeric'})} · {people.find(p=>p.id===i.owner_id)?.name??i.owner_id}</span></span><span className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-bold capitalize ${priorityClass}`}>{i.priority}</span><ArrowRight className={`h-4 w-4 shrink-0 transition-transform ${isSelected?'translate-x-0.5 text-primary':'text-muted-foreground'}`}/></button>})}</div>}
     {active&&<div className="rounded-xl border border-primary/20 bg-secondary/30 p-4 text-xs"><div className="flex flex-wrap items-center justify-between gap-2"><div className="font-bold">{active.id} · {active.title}</div><span className="rounded-full bg-amber-100 px-2 py-1 text-[10px] font-bold capitalize text-amber-900">{active.status}</span></div><div className="mt-2 grid gap-2 sm:grid-cols-3"><div><span className="text-[10px] uppercase tracking-wide text-muted-foreground">Owner</span><div className="mt-0.5 font-semibold">{people.find(p=>p.id===active.owner_id)?.name??active.owner_id}</div></div><div><span className="text-[10px] uppercase tracking-wide text-muted-foreground">Due date</span><div className="mt-0.5 font-semibold">{fmtDate(active.due_date)}</div></div><div><span className="text-[10px] uppercase tracking-wide text-muted-foreground">Downstream milestones</span><div className="mt-0.5 font-semibold">{dependencyLabels(active.id).join(', ')||'None listed'}</div></div></div>{'blocks' in active&&Array.isArray(active.blocks)&&active.blocks.length>0&&<div className="mt-2 rounded-lg border border-rose-200 bg-rose-50 p-2 text-[11px] text-rose-800"><b>Blocks:</b> {active.blocks.join(', ')}</div>}{onNavigate&&activeOptions.length>0&&<button type="button" onClick={()=>onNavigate('SchedulePlanner',{kind:'work-item',title:`${active.id} resolution options`,roleId,workItemId:active.id,sourceIds:[active.id]})} className={`${primaryButtonClass} mt-3`}>Explore resolution options <ArrowRight className="h-4 w-4"/></button>}</div>}
  </Frame>;
}

const roleAssetIds: Record<RoleId,string[]> = {
  vp_sponsor:['*'],
  andre:['file_sched_v3','file_sched_old','file_qa_report'],
  samira:['file_brand_kit','file_campaign_report'],
  tessa:['file_speaker_kit','file_travel_policy'],
  chloe:['file_sponsor_sheet'],
};
function authorizedAssets(roleId:RoleId) {
  const ids=roleAssetIds[roleId]??[];
  return (assetsData as Array<any>).filter(asset=>roleId==='vp_sponsor'||ids.includes(asset.id));
}
function fileVisual(type: string) {
  if (/sheet|spreadsheet|xlsx|excel/i.test(type)) return { Icon: FileSpreadsheet, className: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
  if (/json|feed|code/i.test(type)) return { Icon: FileCode2, className: 'bg-sky-50 text-sky-700 border-sky-200' };
  if (/image|figma|photo/i.test(type)) return { Icon: Image, className: 'bg-violet-50 text-violet-700 border-violet-200' };
  if (/deck|slides|presentation/i.test(type)) return { Icon: FileImage, className: 'bg-amber-50 text-amber-800 border-amber-200' };
  if (/pdf|markdown|template|document/i.test(type)) return { Icon: FileText, className: 'bg-rose-50 text-rose-700 border-rose-200' };
  return { Icon: FileText, className: 'bg-indigo-50 text-indigo-700 border-indigo-200' };
}
export function ResourceExplorer({ roleId=defaultRole, title='Resource Explorer', loading, error, onNavigate }: Props) {
  const assets=useMemo(()=>authorizedAssets(roleId),[roleId]); const [query,setQuery]=useState(''); const [type,setType]=useState('all'); const [status,setStatus]=useState('all'); const [selected,setSelected]=useState<string[]>([]);
  const [showWorkspace,setShowWorkspace]=useState(false);
  useEffect(()=>{setSelected([]);setShowWorkspace(false)},[roleId]);
  const visible=assets.filter(a=>(!query||`${a.title} ${a.type} ${a.note??''} ${(a.tags??[]).join(' ')}`.toLowerCase().includes(query.toLowerCase()))&&(type==='all'||a.type===type)&&(status==='all'||a.status===status));
  const selectedWithContent=useMemo(()=>selected.filter(id=>assets.some(asset=>asset.id===id&&asset.content_path)),[selected,assets]);
  const openDocs=()=>selectedWithContent;
  const handleChatClick=()=>{
    const docs=openDocs();
    if(!docs.length)return;
    if(onNavigate){
      onNavigate('DocumentWorkspace',{kind:'resources',title:'Document Workspace',roleId,sourceIds:docs});
      return;
    }
    setShowWorkspace(v=>!v);
  };
  return <Frame title={title} subtitle={`${assets.length} resources`} loading={loading} error={error}>
    <div className="grid gap-2 sm:grid-cols-[1fr_150px_140px]"><label className="relative"><Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground"/><input aria-label="Search resources" placeholder="Search resources…" value={query} onChange={e=>setQuery(e.target.value)} className={`${inputClass} w-full pl-8`}/></label><select aria-label="Filter resource type" value={type} onChange={e=>setType(e.target.value)} className={inputClass}><option value="all">All types</option>{Array.from(new Set(assets.map(a=>a.type))).map(t=><option key={t}>{t}</option>)}</select><select aria-label="Filter resource status" value={status} onChange={e=>setStatus(e.target.value)} className={inputClass}><option value="all">All statuses</option>{['current','outdated','template'].map(s=><option key={s}>{s}</option>)}</select></div>
    {visible.length===0?<div className="rounded-xl border border-dashed p-5 text-center text-xs text-muted-foreground">No matching resources.</div>:<div className="max-h-80 divide-y overflow-auto rounded-xl border">{visible.map(a=>{const {Icon,className:iconClass}=fileVisual(a.type);const isSelected=selected.includes(a.id);return <label key={a.id} className={`flex cursor-pointer items-start gap-3 p-3 transition-colors ${isSelected?'bg-secondary/40':'hover:bg-secondary/25'}`}><input type="checkbox" aria-label={`Select ${a.title}`} checked={isSelected} onChange={e=>setSelected(v=>e.target.checked?[...v,a.id]:v.filter(id=>id!==a.id))} className="mt-1 accent-primary"/><span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg border ${iconClass}`}><Icon className="h-4 w-4"/></span><span className="min-w-0 flex-1"><b className="block text-xs leading-snug">{a.title}</b><span className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[10px] text-muted-foreground"><span>{a.type}</span><span>·</span><span>{a.owner??'Owner not specified'}</span><span className={`rounded-full px-2 py-0.5 font-bold capitalize ${a.status==='outdated'?'bg-rose-100 text-rose-800':a.status==='template'?'bg-violet-100 text-violet-800':'bg-emerald-100 text-emerald-800'}`}>{a.status}</span></span><span className="mt-1 block text-[10px] leading-relaxed text-muted-foreground">{a.note??'No description supplied.'}</span>{!a.content_path&&<span className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-amber-800"><AlertCircle className="h-3 w-3"/>Metadata only · no local preview</span>}</span><ArrowRight className={`mt-1 h-4 w-4 shrink-0 ${isSelected?'text-primary':'text-muted-foreground/50'}`}/></label>})}</div>}
     <div className="flex flex-wrap items-center justify-between gap-2"><div><span className="text-xs font-semibold">{selected.length} {selected.length===1?'file':'files'} selected</span>{selected.length>0&&selectedWithContent.length===0&&<span className="ml-2 text-[10px] text-amber-800">Selected items have no local content to open.</span>}</div><button type="button" disabled={!selectedWithContent.length} onClick={handleChatClick} className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground shadow-sm transition hover:bg-primary/90 disabled:opacity-40"><MessageSquareText className="h-4 w-4"/>{!onNavigate&&showWorkspace?'Close document workspace':'Chat with selected files'}<ArrowRight className="h-3.5 w-3.5"/></button></div>
    {!onNavigate&&showWorkspace&&selected.length>0&&<DocumentWorkspace roleId={roleId} initialFileIds={openDocs()}/>}
  </Frame>;
}

const DOC_STOP_WORDS = new Set(['what','this','that','with','from','about','file','document','docs','does','have','which','there','their','into','your','tell','show','here','just','more','some','very','were','been','will','would','could','should','when','where','says','content','excerpt']);

function localDocumentAnswer(prompt: string, content: string): { text: string; section: string } {
  const lines = content.split(/\n+/).map(s => s.trim()).filter(Boolean);
  const section = lines.find(s => s.startsWith('#'))?.replace(/^#+\s*/, '') || 'Excerpt';
  const paragraphs = lines.filter(s => !s.startsWith('#'));
  const summaryBody = paragraphs.join(' ');
  const low = prompt.toLowerCase();

  if (/\b(what is in|what's in|whats in|summary|summarize|overview|tell me about|explain|contents?|inside|say)\b/.test(low)) {
    return { text: summaryBody || 'No excerpt text supplied.', section };
  }

  const terms = low.split(/[^a-z0-9$]+/).filter(w => w.length > 2 && !DOC_STOP_WORDS.has(w));
  const match = paragraphs
    .map(text => ({ text, score: terms.filter(t => text.toLowerCase().includes(t)).length }))
    .filter(x => x.score > 0)
    .sort((a, b) => b.score - a.score)[0];

  if (match) {
    return { text: match.text, section };
  }
  return {
    text: summaryBody
      ? `That exact detail isn't in this excerpt. Here's what it covers: ${summaryBody}`
      : 'No matching excerpt was found in this document.',
    section,
  };
}

const localDocs:Record<string,string> = {
  'documents/schedule_feed_notes.md':scheduleNotes,'documents/brand_kit_notes.md':brandNotes,
  'documents/speaker_requirements.md':speakerRequirements,'documents/budget_guide.md':budgetGuide,
  'documents/decision_record_template.md':decisionTemplate,'documents/tradeoff_memo.md':tradeoffMemo,
  'documents/sponsor_benefits_guide.md':sponsorGuide,'documents/speaker_travel_policy.md':travelPolicy,
  'documents/app_qa_report.md':qaReport,'documents/marketing_campaign_report.md':campaignReport,
};
export function DocumentWorkspace({ roleId=defaultRole, title='Document Workspace', loading, error, initialFileIds, galleryDefaultFileIds }: DocumentWorkspaceProps) {
  const assets=useMemo(()=>authorizedAssets(roleId).filter(a=>a.content_path&&localDocs[a.content_path]),[roleId]);
  const defaultSource=()=> {
    const preferredIds=initialFileIds?.length?initialFileIds:galleryDefaultFileIds;
    return preferredIds?.length
    ? preferredIds.find(id=>assets.some(asset=>asset.id===id))??assets[0]?.id??''
    : assets[0]?.id??'';
  };
  const [source,setSource]=useState(defaultSource);
  const [question,setQuestion]=useState('');
  const [asking,setAsking]=useState(false);
  const [messages,setMessages]=useState<Array<{role:'user'|'assistant';text:string;section?:string;source?:string;mode?:'ai'|'local'}>>([]);
  const excerptRef=useRef<HTMLPreElement>(null);
  const preferredKey = (initialFileIds?.length ? initialFileIds : galleryDefaultFileIds)?.join(',') ?? '';
  useEffect(()=>{setSource(defaultSource());setMessages([]);setQuestion('')},[roleId,preferredKey,assets]);
  const asset=assets.find(a=>a.id===source); const content=asset?localDocs[asset.content_path]??'':'';
  const ask=async (event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();
    const prompt=question.trim();
    if(!prompt||!asset||asking)return;
    setQuestion('');
    setMessages(prev=>[...prev,{role:'user',text:prompt}]);
    setAsking(true);

    try {
      const res = await fetch('/api/workspace/doc-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          document_title: asset.title,
          document_content: content,
          question: prompt,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { connected?: boolean; answer?: string };
        if (data.connected && data.answer) {
          setMessages(prev=>[
            ...prev,
            {role:'assistant',text:data.answer!,source:asset.title,mode:'ai'},
          ]);
          return;
        }
      }
    } catch {
      // fall back to local excerpt search below
    } finally {
      setAsking(false);
    }

    const fallback = localDocumentAnswer(prompt, content);
    setMessages(prev=>[
      ...prev,
      {role:'assistant',text:fallback.text,section:fallback.section,source:asset.title,mode:'local'},
    ]);
  };
  return <Frame title={title} subtitle="Ask questions about available documents." loading={loading} error={error}>
    {assets.length===0?<div className="rounded-xl border border-dashed p-5 text-center text-xs text-muted-foreground">No documents available for your role.</div>:!source||!asset?<div className="rounded-xl border border-dashed p-5 text-center text-xs text-muted-foreground">The selected resources have metadata only; no document content is available to open.</div>:<>
      <div className="flex flex-wrap items-end gap-2"><label className="min-w-0 flex-1 text-[11px] font-semibold">Selected source<select aria-label="Choose document source" value={source} onChange={e=>{setSource(e.target.value);setMessages([])}} className={`${inputClass} mt-1 w-full`} >{assets.map(a=><option key={a.id} value={a.id}>{a.title}</option>)}</select></label><button type="button" onClick={()=>{excerptRef.current?.scrollIntoView({behavior:'smooth',block:'center'});excerptRef.current?.focus()}} aria-controls="document-excerpt" className={buttonClass}>View source</button></div>
      <div className="grid min-w-0 gap-3 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <section className="min-w-0 overflow-hidden rounded-xl border bg-background/70">
          <header className="flex items-start gap-3 border-b bg-secondary/25 p-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-primary/15 bg-card text-primary"><FileText className="h-4 w-4"/></span><div className="min-w-0"><h4 className="text-xs font-bold leading-snug">{asset?.title}</h4><p className="mt-1 text-[10px] text-muted-foreground">{asset?.content_kind ? 'Local workshop excerpt · not the full source file' : 'Available document content'}</p></div></header>
          <div className="max-h-[360px] overflow-auto p-4">
            <div className="mb-3 flex items-center gap-2 text-[10px] font-bold uppercase tracking-wide text-amber-800"><span className="h-2 w-2 rounded-full bg-amber-500"/>Available excerpt</div>
            <pre id="document-excerpt" ref={excerptRef} tabIndex={-1} data-testid="document-excerpt" className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-foreground/85 focus:outline-none">{content}</pre>
          </div>
        </section>
        <section className="flex min-h-[320px] min-w-0 flex-col overflow-hidden rounded-xl border bg-card">
          <header className="flex items-center justify-between gap-2 border-b bg-background/70 px-4 py-3"><div><h4 className="text-xs font-bold">Chat with documents</h4><p className="mt-0.5 text-[10px] text-muted-foreground">{messages.filter(message=>message.role==='user').length} questions</p></div><MessageSquareText className="h-4 w-4 text-primary"/></header>
          <div role="log" aria-label="Document conversation" className="flex-1 space-y-3 overflow-auto bg-secondary/15 p-4">
            {messages.length===0?<div className="grid min-h-48 place-items-center text-center"><p className="max-w-xs text-xs text-muted-foreground">Ask anything about the selected document excerpt.</p></div>:messages.map((message,index)=>message.role==='user'?<div key={`${index}-${message.role}`} className="ml-auto max-w-[88%] rounded-2xl rounded-br-sm bg-primary px-3.5 py-2.5 text-xs leading-relaxed text-primary-foreground">{message.text}</div>:<div key={`${index}-${message.role}`} className="flex max-w-[94%] items-start gap-2"><span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-violet-100 text-violet-700">{message.mode==='ai'?<Sparkles className="h-3.5 w-3.5"/>:<MessageSquareText className="h-3.5 w-3.5"/>}</span><div className="min-w-0 rounded-2xl rounded-tl-sm border bg-card p-3 text-xs leading-relaxed"><p>{message.text}</p><div className="mt-2 flex items-start gap-1.5 border-t pt-2 text-[10px] text-primary"><FileText className="mt-0.5 h-3 w-3 shrink-0"/><span>{message.mode==='ai'?'AI answer':'Excerpt match'} · Source: {message.source}{message.section?` · Section: ${message.section}`:''}</span></div></div></div>)}
            {asking&&<div className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="h-3.5 w-3.5 animate-spin text-primary"/><span>Reading document excerpt…</span></div>}
          </div>
          <form onSubmit={e=>{void ask(e);}} className="flex gap-2 border-t bg-card p-3"><input aria-label="Ask a follow-up question" value={question} onChange={e=>setQuestion(e.target.value)} disabled={asking} placeholder="Ask about this excerpt…" className={`${inputClass} min-w-0 flex-1`} /><button type="submit" disabled={!question.trim()||asking} aria-label="Ask question" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground transition hover:bg-primary/90 disabled:opacity-40">{asking?<Loader2 className="h-4 w-4 animate-spin"/>:<ArrowRight className="h-4 w-4"/>}</button></form>
        </section>
      </div>
    </>}
  </Frame>;
}

const actionTemplates = ['Tier-2 Decision Record','Tier-3 Trade-Off Memo','Sponsor counteroffer','Release recovery plan','Funding transfer request','Work item follow-up','Speaker follow-up'];

function galleryActionScenario(roleId: RoleId): ComponentScenario {
  if (roleId === 'chloe') {
    const pkg = packagesData.packages[0];
    return {
      id: `gallery-action-${roleId}`,
      kind: 'package',
      title: 'Gold sponsor package review',
      roleId,
      packageId: pkg.id,
      extraVipPasses: 2,
      featuredPushSwap: true,
      stageMention: false,
      sourceIds: [pkg.id],
      recipients: [],
    };
  }
  const requestId = roleId === 'samira' ? 'req_paid_ads' : roleId === 'tessa' ? 'req_intl_flight' : 'req_qa_rush';
  const request = requestsData.pending_requests.find(record => record.id === requestId);
  if (!request) return { id: `gallery-action-${roleId}`, kind: 'investment', title: 'Decision record example', roleId };
  return {
    id: `gallery-action-${roleId}`,
    kind: 'investment',
    title: request.label,
    roleId,
    categoryId: request.category_id,
    requestLines: [{ requestId: request.id, categoryId: request.category_id, amount: request.cost }],
    sourceIds: [request.id],
    recipients: request.required_approvers,
  };
}

function defaultActionTemplate(scenario?: ComponentScenario) {
  if (scenario?.kind === 'package') return 'Sponsor counteroffer';
  if (scenario?.kind === 'schedule') return (scenario.incrementalCost ?? 0) > 10000 || (scenario.deadlineBuffer ?? 0) < 0 ? 'Tier-3 Trade-Off Memo' : 'Tier-2 Decision Record';
  if (scenario?.kind === 'forecast') return (scenario.spend ?? 0) > 10000 ? 'Tier-3 Trade-Off Memo' : 'Funding transfer request';
  if (scenario?.kind === 'work-item') return 'Work item follow-up';
  if (scenario?.kind === 'investment') {
    const requests = (scenario.requestLines ?? []).map(line => requestsData.pending_requests.find(request => request.id === line.requestId)).filter(Boolean);
    const exception = requests.some(request => request?.tier.toLowerCase().includes('exception'));
    return exception || (scenario.requestLines ?? []).reduce((sum,line)=>sum+line.amount,0)>10000 ? 'Tier-3 Trade-Off Memo' : 'Tier-2 Decision Record';
  }
  return 'Tier-2 Decision Record';
}

function actionDraftFor(scenario: ComponentScenario | undefined, template: string) {
  if (!scenario) return { subject: '', body: '' };
  if (scenario.kind === 'investment') {
    const lines = (scenario.requestLines ?? []).map(line => {
      const request = requestsData.pending_requests.find(record => record.id === line.requestId);
      const category = requestsData.categories.find(record => record.id === line.categoryId);
      return `• ${request?.label ?? line.requestId}: ${money(line.amount)}${category ? ` · ${category.name}` : ''}${request?.tier ? ` · ${request.tier}` : ''}`;
    });
    const total = scenario.requestLines?.reduce((sum,line)=>sum+line.amount,0) ?? 0;
    const transfers = scenario.fundingTransfers?.map(transfer => `${money(transfer.amount)} from ${categoryNames[transfer.fromCategoryId] ?? transfer.fromCategoryId} to ${categoryNames[transfer.toCategoryId] ?? transfer.toCategoryId}`).join('\n') ?? '';
    const policy = (scenario.requestLines ?? []).map(line=>requestsData.pending_requests.find(record=>record.id===line.requestId)?.policy_note).filter(Boolean).join('\n');
    return { subject: `${template} · ${scenario.title}`, body: `${template === 'Tier-3 Trade-Off Memo' ? 'Options weighed and request context:' : 'Decision request:'}\n${lines.join('\n')}\n\nTotal proposed: ${money(total)}${transfers ? `\nProposed transfers:\n${transfers}` : ''}${policy ? `\n\nPolicy notes:\n${policy}` : ''}` };
  }
  if (scenario.kind === 'forecast') {
    const transferLines = scenario.fundingTransfers?.map(transfer => `${money(transfer.amount)} from ${categoryNames[transfer.fromCategoryId] ?? transfer.fromCategoryId} to ${categoryNames[transfer.toCategoryId] ?? transfer.toCategoryId}`).join('\n') ?? '';
    return { subject: `${template} · ${scenario.title}`, body: `Review incremental marketing investment of ${money(scenario.spend ?? 0)}.\nAcquisition cost: ${money(scenario.costPerOutcome ?? 0)} per registration.\nOther expected registrations: ${scenario.otherOutcomes ?? 0}.\nProjected registrations: ${scenario.projectedOutcomes?.toLocaleString() ?? 'Not calculated'}.\nRemaining target gap: ${scenario.outcomeGap?.toLocaleString() ?? 'Not calculated'}.${transferLines ? `\n\nProposed funding transfer:\n${transferLines}` : ''}` };
  }
  if (scenario.kind === 'package') {
    const pkg = packagesData.packages.find(record=>record.id===scenario.packageId);
    return { subject: `${template} · ${scenario.title}`, body: `Review the ${pkg?.id ?? 'selected'} sponsor package configuration.\nBase package value: ${pkg ? money(pkg.price) : 'Not available'}.\nVIP passes: ${(pkg?.included.vip_passes ?? 0)+(scenario.extraVipPasses ?? 0)} total (${scenario.extraVipPasses ?? 0} additional).\nFeatured push swap: ${scenario.featuredPushSwap ? 'Selected; replaces the included notification.' : 'Not selected.'}\nMain-stage mention: ${scenario.stageMention ? 'Requested; co-approval required.' : 'Not requested.'}\nAdditional benefit costs are not assigned in the source data.` };
  }
  if (scenario.kind === 'schedule') {
    const item = workData.work_items.find(record=>record.id===scenario.workItemId);
    const optionName = optionLabels[scenario.resolutionOptionId ?? ''] ?? scenario.resolutionOptionId ?? 'Selected option';
    const daysLine = scenario.daysSavedOrAdded === undefined ? '' : `${Math.abs(scenario.daysSavedOrAdded)} days ${scenario.daysSavedOrAdded >= 0 ? 'saved' : 'added'} versus baseline.\n`;
    const deadlineLine = scenario.deadlineBuffer === undefined ? '' : `${scenario.deadlineBuffer < 0 ? `${Math.abs(scenario.deadlineBuffer)} days past` : `${scenario.deadlineBuffer} days before`} the deadline.\n`;
    return { subject: `${template} · ${item?.id ?? scenario.workItemId ?? 'Work item'}`, body: `Review the ${optionName.toLowerCase()} resolution plan for ${item?.title ?? scenario.workItemId ?? 'the selected work item'}.\nStart date: ${scenario.startDate ? fmtDate(scenario.startDate) : 'Not selected'}.\nResolution: ${scenario.resolutionDays ?? 0} days; testing: ${scenario.testingDays ?? 0} days.\nIncremental cost: ${money(scenario.incrementalCost ?? 0)}.\nPredicted completion: ${scenario.predictedCompletion ? fmtDate(scenario.predictedCompletion) : 'Not calculated'}.\n${daysLine}${deadlineLine}Department funds remaining after selected cost: ${money(scenario.remainingDepartmentFunds ?? 0)}.` };
  }
  if (scenario.kind === 'work-item') {
    const item = workData.work_items.find(record=>record.id===scenario.workItemId);
    return { subject: `${template} · ${item?.id ?? scenario.workItemId ?? 'Work item'}`, body: `Follow up on ${item?.title ?? scenario.workItemId ?? 'the selected work item'}.\nStatus: ${item?.status ?? 'Not available'}.\nOwner: ${item ? people.find(person=>person.id===item.owner_id)?.name ?? item.owner_id : 'Not available'}.\nDue: ${item ? fmtDate(item.due_date) : 'Not available'}.` };
  }
  return { subject: `${template} · ${scenario.title}`, body: `Source records: ${(scenario.sourceIds ?? []).join(', ') || 'None selected'}.` };
}

export function ActionComposer({ roleId=defaultRole, title='Action Composer', loading, error, scenario, galleryExample=false }: ActionComposerProps) {
  const activeScenario=useMemo(()=>scenario??(galleryExample?galleryActionScenario(roleId):undefined),[roleId,galleryExample,scenario?.id]);
  const allowed=useMemo(()=>roleId==='vp_sponsor'?people.filter(person=>person.id!=='cfo'):people.filter(person=>({
    andre:['andre','rachel','brian'],samira:['samira','rachel','brian'],tessa:['tessa','rachel','brian'],chloe:['chloe','rachel','samira'],
  } as Record<string,string[]>)[roleId]?.includes(person.id)),[roleId]);
  const [template,setTemplate]=useState(()=>defaultActionTemplate(activeScenario));
  const [recipientIds,setRecipients]=useState<string[]>((activeScenario?.recipients ?? []).filter(id=>allowed.some(person=>person.id===id)));
  const [subject,setSubject]=useState(()=>actionDraftFor(activeScenario,defaultActionTemplate(activeScenario)).subject);
  const [body,setBody]=useState(()=>actionDraftFor(activeScenario,defaultActionTemplate(activeScenario)).body);
  const [saved,setSaved]=useState(false); const [copied,setCopied]=useState(false);
  useEffect(()=>{
    const nextTemplate=defaultActionTemplate(activeScenario);
    const nextDraft=actionDraftFor(activeScenario,nextTemplate);
    setTemplate(nextTemplate); setRecipients((activeScenario?.recipients ?? []).filter(id=>allowed.some(person=>person.id===id)));
    setSubject(nextDraft.subject); setBody(nextDraft.body); setSaved(false);
  },[roleId,activeScenario?.id,allowed]);
  const changeTemplate=(value:string)=>{const next=actionDraftFor(activeScenario,value);setTemplate(value);setSubject(next.subject);setBody(next.body);setSaved(false)};
  const fullDraft=`To: ${recipientIds.map(id=>people.find(person=>person.id===id)?.name??id).join(', ')}\nSubject: ${subject}\n\n${body}`;
  const copy=async()=>{try{await navigator.clipboard.writeText(fullDraft);setCopied(true);window.setTimeout(()=>setCopied(false),1800)}catch{setCopied(false)}};
  const requestLineTotal=activeScenario?.requestLines?.reduce((sum,line)=>sum+line.amount,0) ?? 0;
  const displayCost=activeScenario?.kind==='package'?'No additional price assigned':activeScenario?.kind==='investment'?money(requestLineTotal):activeScenario?.kind==='forecast'?money(activeScenario.spend ?? 0):activeScenario?.kind==='schedule'?money(activeScenario.incrementalCost ?? 0):'—';
  const displayTiming=activeScenario?.kind==='schedule'&&activeScenario.predictedCompletion?fmtDate(activeScenario.predictedCompletion,{month:'short',day:'numeric'}):activeScenario?.kind==='forecast'?`${activeScenario.projectedOutcomes?.toLocaleString() ?? '—'} projected registrations`:activeScenario?.kind==='investment'?'Governance review':activeScenario?.kind==='package'?'Inventory and approval review':'—';
  const displayImpact=activeScenario?.kind==='schedule'?`${money(activeScenario.remainingDepartmentFunds ?? 0)} remaining · ${activeScenario.deadlineBuffer ?? 0} day buffer`:activeScenario?.kind==='forecast'?`${money(activeScenario.fundingTransfers?.reduce((sum,transfer)=>sum+transfer.amount,0) ?? 0)} funding transfer`:activeScenario?.kind==='package'?'Benefits use source inventory; no extra value assigned':activeScenario?.kind==='investment'?`${money(activeScenario.fundingTransfers?.reduce((sum,transfer)=>sum+transfer.amount,0) ?? 0)} proposed transfers`:'No scenario loaded';
  return <Frame title={title} subtitle="Prepare a message or decision record." loading={loading} error={error}>
    <label className="block text-[11px] font-semibold">Template<select aria-label="Draft template" value={template} onChange={event=>changeTemplate(event.target.value)} className={`${inputClass} mt-1 w-full`}>{actionTemplates.map(value=><option key={value}>{value}</option>)}</select></label>
    <div className="grid items-start gap-3 xl:grid-cols-[minmax(0,1.65fr)_minmax(240px,0.75fr)]">
      <div className="space-y-3">
        <fieldset className="rounded-xl border bg-background/60 p-3"><legend className="px-1 text-[11px] font-bold">Recipients</legend><div className="flex flex-wrap gap-2">{allowed.map(person=><label key={person.id} className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[10px] font-medium transition ${recipientIds.includes(person.id)?'border-primary/25 bg-secondary text-secondary-foreground':'bg-card text-muted-foreground'}`}><input type="checkbox" checked={recipientIds.includes(person.id)} onChange={event=>setRecipients(value=>event.target.checked?[...value,person.id]:value.filter(id=>id!==person.id))} className="accent-primary"/>{person.name}</label>)}</div></fieldset>
        <label className="block text-[11px] font-semibold">Subject<input aria-label="Draft subject" value={subject} onChange={event=>{setSubject(event.target.value);setSaved(false)}} className={`${inputClass} mt-1 w-full`}/></label>
        <label className="block text-[11px] font-semibold">Draft body<textarea aria-label="Draft body" rows={9} value={body} onChange={event=>{setBody(event.target.value);setSaved(false)}} className={`${inputClass} mt-1 w-full resize-y leading-relaxed`}/></label>
      </div>
      <aside className="rounded-xl border bg-secondary/20 p-4">
        <div className="flex items-center gap-2 text-xs font-bold"><ClipboardCheck className="h-4 w-4 text-primary"/>Scenario summary</div>
        <div className="mt-3 space-y-3">
          <div className="flex items-start justify-between gap-3"><span className="text-xs text-muted-foreground">{activeScenario?.kind==='package'?'Package':activeScenario?.kind==='forecast'?'Investment':'Cost'}</span><b className="text-right text-xs tabular-nums">{displayCost}</b></div>
          <div className="flex items-start justify-between gap-3"><span className="text-xs text-muted-foreground">Timing</span><b className="text-right text-xs">{displayTiming}</b></div>
          <div className="border-t pt-3"><div className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Budget and policy impact</div><div className="mt-1 text-xs font-bold text-primary">{displayImpact}</div></div>
          {activeScenario&&<div className="rounded-lg border bg-card p-3"><div className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{galleryExample&&!scenario?'Example scenario':'Scenario passed through'}</div><div className="mt-1 text-xs font-semibold leading-relaxed">{activeScenario.title}</div><div className="mt-1 text-[10px] text-muted-foreground">Source records: {(activeScenario.sourceIds??[]).join(', ')||'No source IDs'}</div></div>}
        </div>
      </aside>
    </div>
    <div className="flex flex-wrap items-center gap-2 border-t pt-3"><button type="button" onClick={()=>{const draft={scenario:activeScenario,template,recipientIds,subject,body,savedAt:new Date().toISOString()};localStorage.setItem('catalyst-action-draft',JSON.stringify(draft));setSaved(true)}} className={`${buttonClass} inline-flex items-center gap-1.5`}><Check className="h-3.5 w-3.5"/>Save draft</button><button type="button" onClick={copy} className={`${buttonClass} inline-flex items-center gap-1.5`}><Clipboard className="h-3.5 w-3.5"/>{copied?'Copied':'Copy'}</button>{saved&&<span role="status" className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700"><Check className="h-3 w-3"/>Saved on this device</span>}<span className="ml-auto text-[10px] font-semibold text-muted-foreground">Draft only</span></div>
  </Frame>;
}
