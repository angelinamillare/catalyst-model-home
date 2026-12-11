import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronRight,
  Clipboard,
  Hash,
  Mail,
  MessageSquare,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react';
import teamData from '@data/team_and_approvers.json';
import governanceData from '@data/governance_rules.json';
import { InitialsAvatar } from '@/components/avatar-initials';
import type { RoleId } from '@/lib/genui-hydrator';
import type { ComponentNavigate, ComponentScenario } from '@/lib/component-scenario';
import { cn } from '@/lib/utils';

export interface PeopleFinderProps {
  roleId?: RoleId;
  title?: string;
  loading?: boolean;
  error?: string | null;
  recordIds?: string[];
  initialQuery?: string;
  initialDepartment?: string;
  initialAuthority?: string;
  scenario?: ComponentScenario;
  onNavigate?: ComponentNavigate;
}

interface RawPerson {
  id: string;
  name: string;
  role: string;
  handle?: string;
  email?: string;
  channel?: string;
  authority: string;
  owns: string;
  best_way_to_reach?: string;
  metadata_origin?: string;
  category_ids: string[];
  scope: 'all' | 'assigned';
}

const DEPARTMENT_LABELS: Record<string, string> = {
  cat_venue: 'Venue & Operations',
  cat_av: 'AV & Production',
  cat_marketing: 'Marketing & Growth',
  cat_app: 'Website & App',
  cat_speakers: 'Speakers & Content',
  cat_sponsors: 'Partnerships & Sponsors',
  cat_reserve: 'Finance & Reserve',
  executive: 'Executive & Finance',
};

type AuthorityBucket = 'all' | 'tier1' | 'tier2' | 'tier3' | 'waiver' | 'domain';

const AUTHORITY_OPTIONS: Array<{ value: AuthorityBucket; label: string }> = [
  { value: 'all', label: 'All approval authorities' },
  { value: 'tier1', label: 'Tier 1 (<$2,500)' },
  { value: 'tier2', label: 'Tier 2 ($2.5k–$10k co-approvers)' },
  { value: 'tier3', label: 'Tier 3 (>$10k & exceptions)' },
  { value: 'waiver', label: 'Reserve-floor waiver (CFO)' },
  { value: 'domain', label: 'Domain & sponsor approvals' },
];

const people = teamData as RawPerson[];
const peopleById = new Map(people.map((p) => [p.id, p]));

function personDepartments(person: RawPerson): string[] {
  if (person.category_ids.length > 0) return person.category_ids;
  return ['executive'];
}

function personPrimaryDeptLabel(person: RawPerson): string {
  const depts = personDepartments(person);
  if (person.id === 'rachel') return 'Event Operations & AV';
  if (person.id === 'brian') return 'Finance & Budget';
  if (person.id === 'vp_sponsor') return 'Executive Sponsor';
  if (person.id === 'cfo') return 'Executive Finance';
  return DEPARTMENT_LABELS[depts[0]] ?? depts[0];
}

function personAuthorityBuckets(person: RawPerson): AuthorityBucket[] {
  const buckets: AuthorityBucket[] = [];
  const t2 = governanceData.tiers.find((t) => t.id === 2)?.approvers;
  const t3 = governanceData.tiers.find((t) => t.id === 3)?.approvers;
  const tier2Approvers = Array.isArray(t2) ? t2 : [];
  const tier3Approvers = Array.isArray(t3) ? t3 : [];

  if (person.id === 'rachel' || person.category_ids.length > 0) buckets.push('tier1');
  if (tier2Approvers.includes(person.id)) buckets.push('tier2');
  if (tier3Approvers.includes(person.id)) buckets.push('tier3');
  if (governanceData.floor_waiver === person.id) buckets.push('waiver');
  if (['tessa', 'andre', 'chloe', 'samira', 'rachel'].includes(person.id)) buckets.push('domain');
  return buckets;
}

function authorityBadge(person: RawPerson): { label: string; tone: string } {
  if (person.id === 'cfo') {
    return { label: 'Reserve Waiver', tone: 'bg-rose-50 text-rose-700 border-rose-200' };
  }
  if (person.id === 'vp_sponsor') {
    return { label: 'Tier 3 Co-Approver', tone: 'bg-indigo-50 text-indigo-700 border-indigo-200' };
  }
  if (person.id === 'rachel') {
    return { label: 'Tier 1–3 Approver', tone: 'bg-violet-50 text-violet-700 border-violet-200' };
  }
  if (person.id === 'brian') {
    return { label: 'Tier 2–3 Finance', tone: 'bg-sky-50 text-sky-700 border-sky-200' };
  }
  return { label: 'Domain Lead', tone: 'bg-secondary text-secondary-foreground border-border' };
}

function coApproverNotes(person: RawPerson): string[] {
  const notes: string[] = [];
  const tier2 = governanceData.tiers.find((t) => t.id === 2);
  const tier3 = governanceData.tiers.find((t) => t.id === 3);
  const sponsorCo = governanceData.sponsor.stage_or_extra_over_max_approvers;

  if (Array.isArray(tier2?.approvers) && tier2.approvers.includes(person.id)) {
    const names = tier2.approvers.map((id) => peopleById.get(id)?.name ?? id).join(' + ');
    notes.push(`Tier 2 ($2.5k–$10k or transfers) requires co-approval: ${names}`);
  }
  if (Array.isArray(tier3?.approvers) && tier3.approvers.includes(person.id)) {
    const names = tier3.approvers.map((id) => peopleById.get(id)?.name ?? id).join(' + ');
    notes.push(`Tier 3 (>$10k, deadline slips, or intl. travel) requires co-approval: ${names}`);
  }
  if (sponsorCo.includes(person.id)) {
    const names = sponsorCo.map((id) => peopleById.get(id)?.name ?? id).join(' + ');
    notes.push(`Sponsor stage mention or >${governanceData.sponsor.extra_vip_self_max} extra VIP passes requires: ${names}`);
  }
  if (person.id === governanceData.floor_waiver) {
    notes.push(`Required only if spend breaches the $${governanceData.reserve_floor.toLocaleString()} protected reserve floor.`);
  }
  return notes;
}

const inputClass =
  'rounded-lg border bg-background px-2.5 py-1.5 text-xs outline-none focus:ring-2 focus:ring-ring/30';

export function PeopleFinder({
  title = 'People Finder',
  loading = false,
  error = null,
  recordIds,
  initialQuery = '',
  initialDepartment = 'all',
  initialAuthority = 'all',
  scenario,
}: PeopleFinderProps) {
  const effectiveIds = useMemo(() => {
    const ids = recordIds?.length ? recordIds : scenario?.recipients;
    if (!ids || ids.length === 0) return null;
    const valid = ids.filter((id) => peopleById.has(id));
    return valid.length > 0 ? valid : null;
  }, [recordIds, scenario?.recipients]);

  const [query, setQuery] = useState(initialQuery);
  const [department, setDepartment] = useState(initialDepartment);
  const [authority, setAuthority] = useState<AuthorityBucket>(
    (AUTHORITY_OPTIONS.some((o) => o.value === initialAuthority) ? initialAuthority : 'all') as AuthorityBucket,
  );
  const [showAllDirectory, setShowAllDirectory] = useState(!effectiveIds);
  const [expandedId, setExpandedId] = useState<string | null>(effectiveIds?.[0] ?? null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    setShowAllDirectory(!effectiveIds);
    setExpandedId(effectiveIds?.[0] ?? null);
  }, [effectiveIds]);

  const basePeople = useMemo(() => {
    if (!effectiveIds || showAllDirectory) return people;
    const idSet = new Set(effectiveIds);
    return people.filter((p) => idSet.has(p.id));
  }, [effectiveIds, showAllDirectory]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return basePeople.filter((person) => {
      if (q) {
        const haystack = [
          person.name,
          person.role,
          person.owns,
          person.authority,
          person.channel ?? '',
          person.handle ?? '',
          personPrimaryDeptLabel(person),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      if (department !== 'all' && !personDepartments(person).includes(department)) {
        return false;
      }
      if (authority !== 'all' && !personAuthorityBuckets(person).includes(authority)) {
        return false;
      }
      return true;
    });
  }, [basePeople, query, department, authority]);

  const copyValue = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1600);
    } catch {
      setCopiedKey(null);
    }
  };

  if (loading) {
    return (
      <div className="animate-pulse rounded-2xl border bg-card p-5 space-y-3" aria-label="Loading People Finder">
        <div className="h-4 w-36 rounded bg-muted" />
        <div className="h-9 rounded-lg bg-muted" />
        <div className="h-28 rounded-xl bg-muted" />
      </div>
    );
  }

  if (error) {
    return (
      <div role="alert" className="flex gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
        <AlertCircle className="h-4 w-4 shrink-0" />
        <div>
          <b>Unable to load {title || 'People Finder'}</b>
          <p className="mt-1">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <section
      data-testid="component-people-finder"
      className="flex flex-col gap-3.5 rounded-2xl border bg-card p-4 shadow-[0_1px_3px_hsl(240_30%_20%/0.05)]"
    >
      {title && (
        <header className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold tracking-tight">{title}</h3>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Find team members, domain ownership, and required approval authority.
            </p>
          </div>
          {effectiveIds && (
            <button
              type="button"
              onClick={() => setShowAllDirectory((v) => !v)}
              className="shrink-0 rounded-full border bg-secondary/70 px-2.5 py-1 text-[10px] font-semibold text-primary hover:bg-secondary transition"
            >
              {showAllDirectory ? `Show matched (${effectiveIds.length})` : `Show all (${people.length})`}
            </button>
          )}
        </header>
      )}

      <div className="space-y-2">
        <label className="relative block">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
          <input
            aria-label="Search by name, role, or expertise"
            data-testid="input-people-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, role, or expertise…"
            className={cn(inputClass, 'w-full pl-8')}
          />
        </label>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <select
            aria-label="Filter by department"
            data-testid="select-people-department"
            value={department}
            onChange={(e) => setDepartment(e.target.value)}
            className={cn(inputClass, 'w-full')}
          >
            <option value="all">All departments</option>
            {Object.entries(DEPARTMENT_LABELS).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by approval authority"
            data-testid="select-people-authority"
            value={authority}
            onChange={(e) => setAuthority(e.target.value as AuthorityBucket)}
            className={cn(inputClass, 'w-full')}
          >
            {AUTHORITY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed p-5 text-center text-xs text-muted-foreground">
          No directory records match your search or filters.
        </div>
      ) : (
        <div className="divide-y rounded-xl border overflow-hidden bg-background/40">
          {filtered.map((person) => {
            const isOpen = expandedId === person.id;
            const badge = authorityBadge(person);
            const coNotes = coApproverNotes(person);
            const isPlaceholder = person.id === 'cfo';
            const missingContact = !person.email && !person.handle && !person.channel;

            return (
              <div key={person.id} className="bg-card">
                <button
                  type="button"
                  data-testid={`person-row-${person.id}`}
                  aria-expanded={isOpen}
                  onClick={() => setExpandedId((prev) => (prev === person.id ? null : person.id))}
                  className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition hover:bg-secondary/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                >
                  <InitialsAvatar id={person.id} name={person.name} size="sm" shape="circle" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-bold text-foreground">{person.name}</span>
                      {isPlaceholder && (
                        <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-[9px] font-semibold text-muted-foreground">
                          Role placeholder
                        </span>
                      )}
                    </div>
                    <div className="truncate text-[11px] text-muted-foreground">{person.role}</div>
                  </div>
                  <div className="hidden sm:flex flex-col items-end gap-0.5 shrink-0">
                    <span className={cn('rounded-full border px-2 py-0.5 text-[10px] font-semibold', badge.tone)}>
                      {badge.label}
                    </span>
                    <span className="text-[10px] text-muted-foreground">{personPrimaryDeptLabel(person)}</span>
                  </div>
                  <ChevronRight
                    className={cn(
                      'h-4 w-4 shrink-0 text-muted-foreground transition-transform',
                      isOpen && 'rotate-90 text-primary',
                    )}
                    aria-hidden="true"
                  />
                </button>

                {isOpen && (
                  <div
                    data-testid={`person-details-${person.id}`}
                    className="border-t bg-secondary/20 px-3.5 py-3 space-y-2.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center gap-1.5 sm:hidden">
                      <span className={cn('rounded-full border px-2 py-0.5 text-[10px] font-semibold', badge.tone)}>
                        {badge.label}
                      </span>
                      <span className="text-[10px] text-muted-foreground">{personPrimaryDeptLabel(person)}</span>
                    </div>

                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Owns & responsibilities
                      </div>
                      <p className="mt-0.5 leading-relaxed text-foreground/90">{person.owns}</p>
                    </div>

                    <div className="rounded-lg border bg-card p-2.5 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-primary">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Approval authority
                      </div>
                      <p className="text-foreground/90">{person.authority}</p>
                      {coNotes.length > 0 && (
                        <ul className="mt-1 space-y-1 border-t pt-1.5 text-[11px] text-muted-foreground">
                          {coNotes.map((note) => (
                            <li key={note} className="flex items-start gap-1.5">
                              <Users className="mt-0.5 h-3 w-3 shrink-0 text-primary/70" />
                              <span>{note}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Contact details
                      </div>
                      {missingContact ? (
                        <p className="mt-1 rounded-lg border border-dashed bg-background/70 px-2.5 py-2 text-[11px] text-muted-foreground">
                          Direct email and Slack handle are not supplied in the directory for this role.
                          {isPlaceholder ? ' Escalate via Finance Partner (Brian Kim) or Event Director (Rachel Morales).' : ''}
                        </p>
                      ) : (
                        <div className="mt-1.5 space-y-1.5">
                          <div className="flex flex-wrap gap-1.5">
                            {person.email && (
                              <button
                                type="button"
                                onClick={() => copyValue(`${person.id}-email`, person.email!)}
                                className="inline-flex items-center gap-1.5 rounded-lg border bg-card px-2.5 py-1.5 text-[11px] font-medium hover:bg-secondary transition"
                              >
                                <Mail className="h-3 w-3 text-primary" />
                                <span className="truncate max-w-[210px]">{person.email}</span>
                                {copiedKey === `${person.id}-email` ? (
                                  <Check className="h-3 w-3 text-emerald-600" />
                                ) : (
                                  <Clipboard className="h-3 w-3 text-muted-foreground" />
                                )}
                              </button>
                            )}
                            {person.handle && (
                              <button
                                type="button"
                                onClick={() => copyValue(`${person.id}-handle`, person.handle!)}
                                className="inline-flex items-center gap-1.5 rounded-lg border bg-card px-2.5 py-1.5 text-[11px] font-medium hover:bg-secondary transition"
                              >
                                <MessageSquare className="h-3 w-3 text-primary" />
                                <span>{person.handle}</span>
                                {copiedKey === `${person.id}-handle` ? (
                                  <Check className="h-3 w-3 text-emerald-600" />
                                ) : (
                                  <Clipboard className="h-3 w-3 text-muted-foreground" />
                                )}
                              </button>
                            )}
                            {person.channel && (
                              <button
                                type="button"
                                onClick={() => copyValue(`${person.id}-channel`, person.channel!)}
                                className="inline-flex items-center gap-1.5 rounded-lg border bg-card px-2.5 py-1.5 text-[11px] font-medium hover:bg-secondary transition"
                              >
                                <Hash className="h-3 w-3 text-primary" />
                                <span>{person.channel.replace(/^#/, '')}</span>
                                {copiedKey === `${person.id}-channel` ? (
                                  <Check className="h-3 w-3 text-emerald-600" />
                                ) : (
                                  <Clipboard className="h-3 w-3 text-muted-foreground" />
                                )}
                              </button>
                            )}
                          </div>
                          {person.best_way_to_reach && (
                            <p className="text-[11px] text-muted-foreground">
                              <span className="font-semibold text-foreground/80">Best way to reach:</span>{' '}
                              {person.best_way_to_reach}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="flex items-center justify-between text-[10px] text-muted-foreground">
        <span>
          Showing {filtered.length} of {basePeople.length} directory {basePeople.length === 1 ? 'record' : 'records'}
        </span>
        <span>Source: team_and_approvers.json · governance_rules.json</span>
      </div>
    </section>
  );
}
