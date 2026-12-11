import { useEffect, useLayoutEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'wouter';
import {
  AlertCircle,
  ArrowLeft,
  BarChart3,
  CalendarDays,
  CircleHelp,
  ClipboardCheck,
  Coins,
  FileText,
  Gauge,
  LayoutGrid,
  Loader2,
  RotateCcw,
  Send,
  Sparkles,
  Target,
} from 'lucide-react';
import { context, promptsFor, scenarioDate } from '@/lib/data';
import { BrandMark } from '@/components/brand';
import { InitialsAvatar } from '@/components/avatar-initials';
import { GENUI_REGISTRY, isBuiltComponent } from '@/components/genui/registry';
import type { DerivedAlert, GenUIComponentType, RoleId } from '@/lib/genui-hydrator';
import type { ComponentScenario, ComponentScenarioDraft } from '@/lib/component-scenario';
import { cn } from '@/lib/utils';

type AssembleMode = 'fast' | 'deep_dive';

interface AssembledComponent {
  type: string;
  title?: string;
  scope?: 'all' | 'assigned';
  recordIds?: string[];
  props?: Record<string, unknown>;
}

interface AssembleResponse {
  connected: boolean;
  mode: AssembleMode;
  summary: string;
  filesScanned: string[];
  components: AssembledComponent[];
  timings: {
    retrieveMs: number;
    layoutMs: number;
    hydrateMs: number;
    totalMs: number;
  };
}

let liveScenarioSeq = 0;

function formatSeconds(ms: number): string {
  return `${(ms / 1000).toFixed(1)}s`;
}

function Header({ acting }: { acting?: string }) {
  return (
    <header className="sticky top-0 z-30 border-b bg-card/90 backdrop-blur">
      <div className="mx-auto max-w-6xl px-5 h-16 flex items-center justify-between gap-3">
        <div className="flex items-center gap-4 min-w-0">
          <BrandMark compact />
          {acting && (
            <span data-testid="text-acting-as" className="hidden sm:block truncate text-sm text-muted-foreground border-l pl-4">
              Acting as <span className="font-semibold text-foreground">{acting}</span>
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden md:inline-flex items-center gap-1.5 rounded-full bg-secondary text-secondary-foreground text-xs font-semibold px-3 py-1">
            <CalendarDays className="h-3.5 w-3.5" />
            {scenarioDate}
          </span>
          <Link
            href="/"
            data-testid="button-back-workshop"
            className="inline-flex items-center gap-1.5 rounded-lg border bg-card px-3 py-1.5 text-sm font-semibold hover:bg-secondary transition"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to overview
          </Link>
        </div>
      </div>
    </header>
  );
}

export default function Simulation() {
  const { person_id } = useParams<{ person_id: string }>();
  const p = context.profiles.find((x) => x.person_id === person_id);
  const roleId = (p?.person_id ?? 'vp_sponsor') as RoleId;

  const [q, setQ] = useState('');
  const [askedQuestion, setAskedQuestion] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AssembleResponse | null>(null);
  const [scenario, setScenario] = useState<ComponentScenario | null>(null);
  const [focusedComponent, setFocusedComponent] = useState<GenUIComponentType | null>(null);

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [person_id]);

  // Reset workspace when switching employee roles
  useEffect(() => {
    setQ('');
    setAskedQuestion(null);
    setError(null);
    setResult(null);
    setScenario(null);
    setFocusedComponent(null);
  }, [person_id]);

  useEffect(() => {
    if (!loading) return;
    const start = performance.now();
    const id = window.setInterval(() => {
      setElapsedMs(Math.round(performance.now() - start));
    }, 100);
    return () => window.clearInterval(id);
  }, [loading]);

  const promptIcon = (question: string) => {
    const text = question.toLowerCase();
    if (text.includes('budget') || text.includes('spend') || text.includes('fund')) return Coins;
    if (text.includes('goal') || text.includes('track') || text.includes('target')) return Target;
    if (text.includes('decision') || text.includes('approve') || text.includes('pending')) return ClipboardCheck;
    if (text.includes('status') || text.includes('attention') || text.includes('progress')) return BarChart3;
    return CircleHelp;
  };

  if (!p) {
    return (
      <div className="min-h-[100dvh] bg-background">
        <Header />
        <div className="mx-auto max-w-md px-5 py-24 text-center">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-rose-50 border border-rose-200 grid place-items-center text-rose-600 font-bold">?</div>
          <h1 className="mt-4 text-xl font-bold">No workspace for “{person_id}”</h1>
          <p className="mt-2 text-sm text-muted-foreground">This workspace is unavailable.</p>
          <Link href="/" data-testid="link-invalid-back" className="mt-6 inline-flex items-center gap-2 rounded-lg bg-primary text-primary-foreground px-4 py-2 text-sm font-semibold">
            <ArrowLeft className="h-4 w-4" />
            Back to overview
          </Link>
        </div>
      </div>
    );
  }

  const runAssembly = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || loading) return;

    setQ(trimmed);
    setAskedQuestion(trimmed);
    setLoading(true);
    setElapsedMs(0);
    setError(null);
    setScenario(null);
    setFocusedComponent(null);

    try {
      const res = await fetch('/api/workspace/assemble', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          person_id: p.person_id,
          question: trimmed,
        }),
      });
      const data = (await res.json()) as Partial<AssembleResponse> & { error?: string; message?: string };

      if (!res.ok) {
        setResult(null);
        setError(data.error || data.message || `Request failed (${res.status}).`);
        return;
      }

      if (data.connected === false) {
        setResult(null);
        setError(data.message || 'No AI agent is connected yet.');
        return;
      }

      setResult(data as AssembleResponse);
    } catch (err) {
      setResult(null);
      setError(err instanceof Error ? err.message : 'Unable to reach the workspace agent.');
    } finally {
      setLoading(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void runAssembly(q);
  };

  const navigateToComponent = (target: GenUIComponentType, draft: ComponentScenarioDraft) => {
    const nextScenario: ComponentScenario = { ...draft, id: `live-scenario-${++liveScenarioSeq}` };
    setScenario(nextScenario);
    setFocusedComponent(target);
    // Ensure target component is mounted (or updated with fresh sourceIds) on the live canvas
    setResult((prev) => {
      if (!prev) return prev;
      const existingIndex = prev.components.findIndex((c) => c.type === target);
      if (existingIndex !== -1) {
        if (!draft.sourceIds?.length) return prev;
        const nextComponents = [...prev.components];
        nextComponents[existingIndex] = {
          ...nextComponents[existingIndex],
          recordIds: draft.sourceIds,
        };
        return { ...prev, components: nextComponents };
      }
      const entry = GENUI_REGISTRY[target];
      return {
        ...prev,
        components: [...prev.components, { type: target, title: entry?.name ?? target, scope: p.scope as 'all' | 'assigned', recordIds: draft.sourceIds ?? [], props: {} }],
      };
    });
    window.setTimeout(() => {
      document.querySelector(`[data-testid="live-component-${target}"]`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }, 60);
  };

  const openAttentionContext = (route: string, entityId: string, alert: DerivedAlert) => {
    if (!isBuiltComponent(route)) return;
    const draft: ComponentScenarioDraft =
      route === 'SchedulePlanner'
        ? { kind: 'schedule', title: `${entityId} resolution plan`, roleId, workItemId: entityId, sourceIds: [entityId] }
        : route === 'WorkflowTracker'
          ? { kind: 'work-item', title: `${entityId} work item`, roleId, workItemId: entityId, sourceIds: [entityId] }
          : route === 'OutcomeForecaster'
            ? { kind: 'forecast', title: 'Registration growth scenario', roleId, categoryId: 'cat_marketing' }
            : route === 'AllocationExplorer'
              ? { kind: 'investment', title: 'Funding review', roleId, categoryId: alert.categoryId }
              : {
                  kind: 'investment',
                  title: alert.title,
                  roleId,
                  categoryId: alert.categoryId,
                  sourceIds: [entityId],
                  requestLines:
                    alert.amount && alert.categoryId
                      ? [{ requestId: entityId, categoryId: alert.categoryId, amount: alert.amount }]
                      : [],
                };
    navigateToComponent(route, draft);
  };

  const wideTypes = new Set([
    'PackageConfigurator',
    'SchedulePlanner',
    'DocumentWorkspace',
    'ActionComposer',
    'PeopleFinder',
  ]);

  return (
    <div className="min-h-[100dvh] bg-background">
      <Header acting={`${p.display_name} · ${p.title}`} />
      <main className="mx-auto max-w-6xl px-5 py-8 space-y-6">
        <section className="rounded-2xl border bg-card p-5 shadow-[0_1px_2px_hsl(240_30%_20%/0.04)] grid md:grid-cols-[auto_1fr_1fr] gap-5 items-start">
          <div className="flex items-center gap-3">
            <InitialsAvatar id={p.person_id} name={p.display_name} size="lg" />
            <div>
              <div className="font-bold">{p.display_name}</div>
              <div className="text-xs text-muted-foreground">{p.title}</div>
            </div>
          </div>
          <div className="rounded-lg bg-amber-50 border border-amber-200/70 p-3 text-sm">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-800">
              <CalendarDays aria-hidden="true" className="h-3.5 w-3.5" />
              Today
            </div>
            {p.today}
          </div>
          <div className="rounded-lg bg-muted p-3 text-sm">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <Target aria-hidden="true" className="h-3.5 w-3.5" />
              Goal
            </div>
            {p.goal}
          </div>
        </section>

        <section aria-labelledby="working-on-heading">
          <h1 id="working-on-heading" className="mb-3 text-center text-xl font-bold tracking-tight">
            What are you working on?
          </h1>

          <form
            onSubmit={submit}
            className="flex gap-2 rounded-2xl border bg-card p-2 shadow-sm focus-within:ring-2 focus-within:ring-ring/40"
          >
            <input
              data-testid="input-question"
              aria-labelledby="working-on-heading"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Ask anything about your work…"
              className="min-w-0 flex-1 bg-transparent px-3 text-sm outline-none"
            />
            <button
              data-testid="button-submit-question"
              type="submit"
              disabled={!q.trim() || loading}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-primary text-primary-foreground px-4 py-2.5 text-sm font-semibold disabled:opacity-40 transition"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              {loading ? 'Assembling…' : 'Ask'}
            </button>
          </form>
        </section>

        <section>
          <h2 className="mb-3 text-xs font-semibold text-primary">Key Questions</h2>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {promptsFor(p).map((s, i) => {
              const Icon = promptIcon(s);
              return (
                <button
                  key={s}
                  type="button"
                  disabled={loading}
                  data-testid={`button-suggestion-${i}`}
                  onClick={() => void runAssembly(s)}
                  className="flex min-w-0 items-start gap-2.5 rounded-xl border bg-card px-3.5 py-3 text-sm text-left leading-snug hover:border-primary/40 hover:bg-secondary transition disabled:opacity-50"
                >
                  <Icon aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span>{s}</span>
                </button>
              );
            })}
          </div>
        </section>

        <section
          data-testid="canvas-workspace"
          className={cn(
            'rounded-2xl transition',
            !result && !loading
              ? 'border-2 border-dashed border-primary/20 bg-card/60 min-h-[340px] p-8 grid place-items-center'
              : 'space-y-4',
          )}
        >
          {loading ? (
            <div className="rounded-2xl border bg-card p-6 space-y-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  <span className="text-sm font-semibold">
                    Narrowing authorized data & assembling your workspace…
                  </span>
                </div>
                <span className="rounded-full bg-secondary px-2.5 py-1 font-mono text-xs font-semibold text-primary tabular-nums">
                  {formatSeconds(elapsedMs)}
                </span>
              </div>
              {askedQuestion && <p className="text-xs text-muted-foreground">Question: “{askedQuestion}”</p>}
              <div className="grid gap-4 md:grid-cols-2">
                <div className="h-44 animate-pulse rounded-2xl bg-muted/70" />
                <div className="h-44 animate-pulse rounded-2xl bg-muted/70" />
              </div>
            </div>
          ) : error ? (
            <div className="max-w-xl w-full space-y-4">
              {askedQuestion && (
                <div className="ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-primary text-primary-foreground px-4 py-3 text-sm">
                  {askedQuestion}
                </div>
              )}
              <div role="alert" className="flex gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-sm text-amber-950">
                <AlertCircle className="h-5 w-5 shrink-0 text-amber-700 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-bold">Workspace couldn’t assemble right now</div>
                  <p className="text-xs leading-relaxed text-amber-900">{error}</p>
                </div>
              </div>
            </div>
          ) : result ? (
            <>
              <div
                data-testid="workspace-telemetry"
                className="rounded-2xl border bg-card p-4 shadow-[0_1px_2px_hsl(240_30%_20%/0.04)] space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <div className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
                      <Sparkles className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                        Assembled for {p.display_name}
                      </div>
                      <p className="mt-0.5 text-sm font-medium leading-relaxed text-foreground">
                        {result.summary || `Showing ${result.components.length} tailored tools for your question.`}
                      </p>
                    </div>
                  </div>

                  <div
                    data-testid="timing-strip"
                    className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border bg-secondary/50 px-3 py-1.5 text-[11px] font-semibold text-foreground tabular-nums"
                  >
                    <Gauge className="h-3.5 w-3.5 text-primary" />
                    {result.mode === 'fast' ? (
                      <>
                        <span>Narrowed {result.timings.retrieveMs}ms</span>
                        <span className="text-muted-foreground">·</span>
                        <span>AI Layout {formatSeconds(result.timings.layoutMs)}</span>
                        <span className="text-muted-foreground">·</span>
                        <span>Hydrated {result.timings.hydrateMs}ms</span>
                        <span className="text-muted-foreground">·</span>
                        <span className="text-primary">Total {formatSeconds(result.timings.totalMs)}</span>
                      </>
                    ) : (
                      <>
                        <span>Deep-Dive</span>
                        <span className="text-muted-foreground">·</span>
                        <span className="text-primary">Assembled in {formatSeconds(result.timings.totalMs)}</span>
                      </>
                    )}
                  </div>
                </div>

                {result.filesScanned.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 border-t pt-2.5">
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mr-1">
                      <FileText className="h-3 w-3" />
                      Sources
                    </span>
                    {result.filesScanned.map((file) => (
                      <code
                        key={file}
                        className="rounded-full border bg-background px-2 py-0.5 font-mono text-[10px] text-muted-foreground"
                      >
                        {file.replace(/^data\//, '')}
                      </code>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        setResult(null);
                        setAskedQuestion(null);
                        setScenario(null);
                        setFocusedComponent(null);
                      }}
                      className="ml-auto inline-flex items-center gap-1 rounded-lg border bg-background px-2.5 py-1 text-[11px] font-semibold text-muted-foreground hover:text-foreground hover:bg-secondary transition"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Clear
                    </button>
                  </div>
                )}
              </div>

              {(() => {
                const visibleComponents = result.components.filter((comp) => isBuiltComponent(comp.type));
                const spanFull = new Array<boolean>(visibleComponents.length).fill(false);
                let colPos = 0;
                for (let i = 0; i < visibleComponents.length; i++) {
                  const comp = visibleComponents[i];
                  if (wideTypes.has(comp.type) || visibleComponents.length === 1) {
                    if (colPos === 1 && i > 0) spanFull[i - 1] = true;
                    spanFull[i] = true;
                    colPos = 0;
                  } else if (colPos === 0) {
                    colPos = 1;
                  } else {
                    colPos = 0;
                  }
                }
                if (colPos === 1 && visibleComponents.length > 0) {
                  spanFull[visibleComponents.length - 1] = true;
                }

                return (
                  <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 items-start">
                    {visibleComponents.map((comp, index) => {
                      const entry = GENUI_REGISTRY[comp.type as GenUIComponentType];
                      const Component = entry.component;
                      const isWide = spanFull[index];
                      const isFocused = focusedComponent === comp.type;
                      const initialFileIds =
                        comp.type === 'DocumentWorkspace'
                          ? (isFocused && scenario?.sourceIds?.length ? scenario.sourceIds : comp.recordIds)
                          : undefined;

                      return (
                        <div
                          key={`${comp.type}-${index}`}
                          data-testid={`live-component-${comp.type}`}
                          className={cn(
                            'min-w-0',
                            isWide && 'xl:col-span-2',
                            isFocused && 'ring-2 ring-primary/30 rounded-2xl',
                          )}
                        >
                          <Component
                            roleId={roleId}
                            title={comp.title || entry.name}
                            recordIds={comp.recordIds}
                            initialFileIds={initialFileIds}
                            scenario={isFocused ? scenario ?? undefined : undefined}
                            onNavigate={navigateToComponent}
                            onOpenLinkedItem={openAttentionContext}
                            {...(comp.props ?? {})}
                          />
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </>
          ) : (
            <div className="text-center max-w-sm">
              <div className="mx-auto h-12 w-12 rounded-2xl bg-secondary grid place-items-center text-primary">
                <LayoutGrid className="h-6 w-6" />
              </div>
              <h2 className="mt-4 font-bold">How can I help you today?</h2>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Choose a suggested question or ask your own to assemble a live workspace.
              </p>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
