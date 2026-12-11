import { useEffect, useState } from 'react';
import { ArrowRight, ArrowUp, BarChart3, Grid2X2, Layers3, RotateCcw, SlidersHorizontal, X, Zap } from 'lucide-react';
import { catalog, type Spec } from '@/lib/components-catalog';
import { context } from '@/lib/data';
import { GENUI_REGISTRY, isBuiltComponent } from '@/components/genui/registry';
import type { GenUIComponentType, RoleId } from '@/lib/genui-hydrator';
import type { ComponentScenario, ComponentScenarioDraft } from '@/lib/component-scenario';
import type { DerivedAlert } from '@/lib/genui-hydrator';
import { cn } from '@/lib/utils';

const ROLE_ORDER: RoleId[] = ['vp_sponsor', 'andre', 'samira', 'chloe', 'tessa'];
const GALLERY_DOCUMENTS: Record<RoleId, string[]> = {
  vp_sponsor: ['file_travel_policy'],
  andre: ['file_qa_report'],
  samira: ['file_campaign_report'],
  chloe: ['file_sponsor_sheet'],
  tessa: ['file_travel_policy'],
};
let scenarioSequence = 0;
type LibraryTab = 'all' | 'understand' | 'decide' | 'execute';

const GROUP_STYLES: Record<string, { accent: string; rule: string; icon: typeof BarChart3 }> = {
  understand: {
    accent: 'text-violet-700',
    rule: 'bg-violet-500',
    icon: BarChart3,
  },
  decide: {
    accent: 'text-sky-700',
    rule: 'bg-sky-600',
    icon: Layers3,
  },
  execute: {
    accent: 'text-teal-700',
    rule: 'bg-teal-600',
    icon: Zap,
  },
};

function BuiltComponentCard({
  c,
  roleId,
  scenario,
  focused,
  onNavigate,
  onOpenLinkedItem,
}: {
  c: Spec;
  roleId: RoleId;
  scenario?: ComponentScenario;
  focused: boolean;
  onNavigate: (target: GenUIComponentType, scenario: ComponentScenarioDraft) => void;
  onOpenLinkedItem: (route: string, entityId: string, alert: DerivedAlert) => void;
}) {
  const entry = isBuiltComponent(c.id) ? GENUI_REGISTRY[c.id] : null;
  const Component = entry?.component;
  return (
    <article id={`component-${c.id}`} data-component-id={c.id} data-testid={`card-component-${c.num}`} className={cn('min-w-0 self-start scroll-mt-20 overflow-hidden rounded-2xl border bg-card shadow-[0_1px_3px_hsl(240_30%_20%/0.05)] transition-colors hover:border-primary/30', focused && 'border-primary/50 ring-2 ring-primary/15')}>
      <div className="border-b bg-background/60 px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-bold leading-tight">{c.name}</h3>
          {scenario && <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-secondary px-2 py-1 text-[10px] font-semibold text-primary"><ArrowRight className="h-3 w-3" />Context loaded</span>}
        </div>
      </div>
      <div className="min-w-0 bg-background/40 p-3 sm:p-4">
        {Component ? (
          <Component
            key={scenario?.id ?? 'default'}
            roleId={roleId}
            title=""
            scenario={scenario}
            onNavigate={onNavigate}
            onOpenLinkedItem={onOpenLinkedItem}
            galleryExample={c.id === 'ActionComposer'}
            galleryDefaultFileIds={c.id === 'DocumentWorkspace' ? GALLERY_DOCUMENTS[roleId] : undefined}
            initialFileIds={scenario?.kind === 'resources' ? scenario.sourceIds : undefined}
          />
        ) : (
          <div className="rounded-xl border border-dashed p-5 text-center text-xs text-muted-foreground">Not available yet.</div>
        )}
      </div>
    </article>
  );
}

export default function ComponentsLibrary() {
  const [roleId, setRoleId] = useState<RoleId>('vp_sponsor');
  const [scenario, setScenario] = useState<ComponentScenario | null>(null);
  const [focusedComponent, setFocusedComponent] = useState<GenUIComponentType | null>(null);
  const [activeTab, setActiveTab] = useState<LibraryTab>('all');
  const [showBackToTop, setShowBackToTop] = useState(false);
  const groupCounts = catalog.reduce<Record<string, number>>((counts, group) => {
    counts[group.key] = group.items.length;
    return counts;
  }, {});
  const totalCount = catalog.reduce((total, group) => total + group.items.length, 0);
  const tabs: { key: LibraryTab; label: string; count: number; icon: typeof Grid2X2 }[] = [
    { key: 'all', label: 'All', count: totalCount, icon: Grid2X2 },
    { key: 'understand', label: 'Understand', count: groupCounts.understand ?? 0, icon: BarChart3 },
    { key: 'decide', label: 'Explore & Decide', count: groupCounts.decide ?? 0, icon: Layers3 },
    { key: 'execute', label: 'Execute', count: groupCounts.execute ?? 0, icon: Zap },
  ];
  const orderedProfiles = [...context.profiles].sort(
    (a, b) => ROLE_ORDER.indexOf(a.person_id as RoleId) - ROLE_ORDER.indexOf(b.person_id as RoleId),
  );
  useEffect(() => {
    const updateScrollState = () => setShowBackToTop(window.scrollY > 360);
    updateScrollState();
    window.addEventListener('scroll', updateScrollState, { passive: true });
    return () => window.removeEventListener('scroll', updateScrollState);
  }, []);
  useEffect(() => {
    if (!focusedComponent) return;
    document.getElementById(`component-${focusedComponent}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [focusedComponent, scenario?.id]);
  const navigateToComponent = (target: GenUIComponentType, draft: ComponentScenarioDraft) => {
    setScenario({ ...draft, id: `scenario-${++scenarioSequence}` });
    setFocusedComponent(target);
    const targetGroup = catalog.find((group) => group.items.some((item) => item.id === target));
    if (targetGroup) setActiveTab(targetGroup.key as LibraryTab);
  };
  const openAttentionContext = (route: string, entityId: string, alert: DerivedAlert) => {
    if (!(route in GENUI_REGISTRY)) return;
    const target = route as GenUIComponentType;
    const draft: ComponentScenarioDraft = target === 'SchedulePlanner'
      ? { kind: 'schedule', title: `${entityId} resolution plan`, roleId, workItemId: entityId, sourceIds: [entityId] }
      : target === 'WorkflowTracker'
        ? { kind: 'work-item', title: `${entityId} work item`, roleId, workItemId: entityId, sourceIds: [entityId] }
        : target === 'OutcomeForecaster'
          ? { kind: 'forecast', title: 'Registration growth scenario', roleId, categoryId: 'cat_marketing' }
          : target === 'AllocationExplorer'
            ? { kind: 'investment', title: 'Funding review', roleId, categoryId: alert.categoryId }
            : { kind: 'investment', title: alert.title, roleId, categoryId: alert.categoryId, sourceIds: [entityId], requestLines: alert.amount && alert.categoryId ? [{ requestId: entityId, categoryId: alert.categoryId, amount: alert.amount }] : [] };
    navigateToComponent(target, draft);
  };
  const changeRole = (nextRole: RoleId) => {
    setRoleId(nextRole);
    setScenario(null);
    setFocusedComponent(null);
  };
  return (
    <main className="mx-auto max-w-[1480px] px-4 py-7 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Component library</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Explore the tools available across Catalyst.</p>
        </div>
        <div data-testid="role-preview-bar" className="flex w-full flex-col gap-2 rounded-xl border bg-card px-3 py-2.5 shadow-xs sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <SlidersHorizontal className="h-3.5 w-3.5 text-primary" />
            Preview as
          </span>
          <select
            aria-label="Preview as"
            data-testid="select-preview-role"
            value={roleId}
            onChange={(e) => changeRole(e.target.value as RoleId)}
            className="min-w-0 max-w-full rounded-lg border bg-background px-2.5 py-1.5 text-xs font-semibold outline-none focus:ring-2 focus:ring-ring/30 sm:w-auto"
          >
            {orderedProfiles.map((profile) => (
              <option key={profile.person_id} value={profile.person_id}>
                {profile.display_name} · {profile.title}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div role="group" aria-label="Filter component groups" className="mt-6 grid grid-cols-2 gap-2 rounded-2xl border bg-card/80 p-2 shadow-sm sm:grid-cols-4">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const selected = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              aria-pressed={selected}
              data-testid={`tab-library-${tab.key}`}
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                'flex min-h-11 items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:text-sm',
                selected
                  ? 'border-primary bg-primary text-primary-foreground shadow-sm'
                  : 'border-transparent bg-background/70 text-muted-foreground hover:border-border hover:bg-muted/70 hover:text-foreground',
              )}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
              <span className={cn('text-xs tabular-nums', selected ? 'text-primary-foreground' : 'text-muted-foreground')}>
                ({tab.count})
              </span>
            </button>
          );
        })}
      </div>
      {scenario && focusedComponent && (
        <div role="status" className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/20 bg-secondary/35 px-4 py-3">
          <div className="min-w-0">
            <div className="text-xs font-bold text-primary">Scenario context · {scenario.title}</div>
            <div className="mt-0.5 text-[11px] text-muted-foreground">Loaded into {GENUI_REGISTRY[focusedComponent].name}.</div>
          </div>
          <button type="button" onClick={() => { setScenario(null); setFocusedComponent(null); }} className="inline-flex items-center gap-1.5 rounded-lg border bg-card px-3 py-2 text-xs font-semibold hover:bg-background">
            <RotateCcw className="h-3.5 w-3.5" />Reset context <X className="h-3 w-3" />
          </button>
        </div>
      )}
      {catalog.filter((group) => activeTab === 'all' || group.key === activeTab).map((group) => {
        const gridColumns = group.key === 'understand'
          ? 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'
          : 'grid-cols-1 xl:grid-cols-2 2xl:grid-cols-3';
        const style = GROUP_STYLES[group.key];
        const GroupIcon = style.icon;
        return (
          <section
            key={group.key}
            className="mt-12 sm:mt-16"
          >
            <div className="mb-4">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <GroupIcon className={cn('h-6 w-6 shrink-0', style.accent)} aria-hidden="true" />
                <h2 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">{group.title}</h2>
                <span aria-hidden="true" className="hidden h-6 w-px bg-border sm:block" />
                <span className="text-sm text-muted-foreground">{group.blurb}</span>
              </div>
              <div aria-hidden="true" className={cn('mt-3 h-px w-full', style.rule)} />
            </div>
            <div className={cn('grid items-start gap-4', gridColumns)}>
              {group.items.map((component) => (
                  <div key={component.id} className={cn('min-w-0 self-start', ['PackageConfigurator', 'SchedulePlanner', 'DocumentWorkspace', 'ActionComposer'].includes(component.id) && 'xl:col-span-2')}>
                    <BuiltComponentCard
                      c={component}
                      roleId={roleId}
                      focused={focusedComponent === component.id}
                      scenario={focusedComponent === component.id ? scenario ?? undefined : undefined}
                      onNavigate={navigateToComponent}
                      onOpenLinkedItem={openAttentionContext}
                    />
                  </div>
              ))}
            </div>
          </section>
        );
      })}
      {showBackToTop && (
        <button
          type="button"
          aria-label="Back to top"
          title="Back to top"
          data-testid="button-back-to-top"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="fixed bottom-5 right-5 z-50 inline-flex h-11 w-11 items-center justify-center rounded-full border border-primary/20 bg-card text-primary shadow-lg transition-transform hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:bottom-7 sm:right-7"
        >
          <ArrowUp className="h-5 w-5" aria-hidden="true" />
        </button>
      )}
    </main>
  );
}
