import { useState, type ComponentType } from 'react';
import { Link } from 'wouter';
import {
  ArrowRight,
  CalendarDays,
  ChevronDown,
  Coins,
  Flag,
  Handshake,
  MapPin,
  Mic,
  Smartphone,
  Target,
  Users,
} from 'lucide-react';
import {
  context,
  budget,
  perf,
  scenarioDate,
  eventRange,
  daysToEvent,
  venueShort,
  money,
  moneyK,
  fmtDate,
  promptsFor,
  type Profile,
} from '@/lib/data';
import { InitialsAvatar } from '@/components/avatar-initials';
import { cn } from '@/lib/utils';

const m = perf.metrics;

function Banner() {
  return (
    <div
      className="relative overflow-hidden rounded-2xl border bg-[hsl(245_45%_18%)] text-white min-h-[280px] lg:min-h-full flex flex-col justify-end shadow-[0_2px_8px_hsl(240_30%_20%/0.08)]"
      data-testid="banner-summit"
    >
      <img
        src={`${import.meta.env.BASE_URL}images/summit-hero.png`}
        alt="Catalyst Summit 2027 keynote stage"
        className="absolute inset-0 h-full w-full object-cover object-center"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-black/75" />
      <div className="relative px-6 py-4 bg-gradient-to-t from-black/75 via-black/45 to-transparent">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm font-medium text-white">
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="h-4 w-4 text-white/85" />
            {eventRange}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-4 w-4 text-white/85" />
            {venueShort}
          </span>
        </div>
      </div>
    </div>
  );
}

type Tile = {
  id: string;
  label: string;
  value: string;
  sub: string;
  pct?: number;
  tone: 'indigo' | 'emerald' | 'amber' | 'rose';
  Icon: ComponentType<{ className?: string }>;
};

const barTone = {
  indigo: 'bg-primary',
  emerald: 'bg-emerald-500',
  amber: 'bg-amber-500',
  rose: 'bg-rose-500',
};

function Snapshot() {
  const tiles: Tile[] = [
    {
      id: 'date',
      label: 'As of',
      value: fmtDate(context.event.as_of, { month: 'short', day: 'numeric' }),
      sub: `${daysToEvent} days until ${eventRange.replace(/, \d{4}$/, '')}`,
      tone: 'indigo',
      Icon: CalendarDays,
    },
    {
      id: 'reg',
      label: 'Registrations',
      value: `${m.registrations.current.toLocaleString()} / ${m.registrations.target.toLocaleString()}`,
      sub: `${m.registrations.percent}% · ${m.registrations.trend.replace('this week', '/wk')}`,
      pct: m.registrations.percent,
      tone: 'indigo',
      Icon: Users,
    },
    {
      id: 'spon',
      label: 'Sponsorship',
      value: `${moneyK(m.sponsorship_revenue.current)} / ${moneyK(m.sponsorship_revenue.target)}`,
      sub: m.sponsorship_revenue.trend,
      pct: m.sponsorship_revenue.percent,
      tone: 'emerald',
      Icon: Handshake,
    },
    {
      id: 'app',
      label: 'App readiness',
      value: `${m.app_readiness.percent}%`,
      sub: m.app_readiness.trend,
      pct: m.app_readiness.percent,
      tone: 'amber',
      Icon: Smartphone,
    },
    {
      id: 'spk',
      label: 'Speakers',
      value: `${m.speakers_onboarded.current} / ${m.speakers_onboarded.target}`,
      sub: m.speakers_onboarded.trend,
      pct: m.speakers_onboarded.percent,
      tone: 'amber',
      Icon: Mic,
    },
    {
      id: 'fund',
      label: 'Spendable funding',
      value: moneyK(budget.summary.spendable_headroom),
      sub: `${money(budget.summary.spendable_headroom)} spendable headroom`,
      tone: 'rose',
      Icon: Coins,
    },
  ];
  return (
    <section className="mt-9">
      <div className="mb-3.5">
        <h2 className="text-xl font-bold tracking-tight mt-0.5">
          Where Summit stands on {scenarioDate}
        </h2>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {tiles.map((t) => (
          <div
            key={t.id}
            data-testid={`stat-${t.id}`}
            className="rounded-xl border bg-card p-4 shadow-[0_1px_2px_hsl(240_30%_20%/0.04)] transition hover:-translate-y-0.5 hover:shadow-md"
          >
            <div className="flex items-start gap-2.5">
              <t.Icon className="h-4 w-4 text-primary/75 shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {t.label}
                </div>
                <div className="mt-1 text-[20px] font-bold tracking-tight tabular-nums leading-tight">
                  {t.value}
                </div>
                {t.pct !== undefined && (
                  <div className="mt-2 h-1.5 rounded-full bg-muted overflow-hidden">
                    <div
                      className={cn('h-full rounded-full', barTone[t.tone])}
                      style={{ width: `${t.pct}%` }}
                    />
                  </div>
                )}
                <div className="mt-2 text-xs text-muted-foreground leading-snug">
                  {t.sub}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function RoleCard({ p }: { p: Profile }) {
  const [open, setOpen] = useState(false);
  return (
    <article
      data-testid={`card-role-${p.person_id}`}
      className="group relative flex flex-col rounded-2xl border bg-card p-4.5 shadow-[0_1px_2px_hsl(240_30%_20%/0.04)] transition hover:shadow-lg hover:border-primary/30"
    >
      <Link
        href={`/simulation/${p.person_id}`}
        aria-label={`Open ${p.display_name}'s workspace`}
        data-testid={`link-role-${p.person_id}`}
        className="absolute inset-0 z-10 rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      />
      <div className="flex flex-col gap-3">
        <InitialsAvatar id={p.person_id} name={p.display_name} size="portrait" />
        <div className="min-w-0">
          <h3
            className="font-bold leading-snug text-base"
            data-testid={`text-name-${p.person_id}`}
          >
            {p.display_name}
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5 leading-snug">
            {p.title}
          </p>
        </div>
      </div>
      <dl className="mt-4 space-y-3 text-[13px] leading-snug flex-1">
        <div>
          <dt className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
            Responsibilities
          </dt>
          <dd className="mt-0.5 text-foreground/90">{p.responsibilities}</dd>
        </div>
        <div className="rounded-lg bg-amber-50/90 border border-amber-200/70 p-2.5">
          <dt className="text-[10.5px] font-semibold uppercase tracking-wider text-amber-800">
            Today
          </dt>
          <dd className="mt-1 flex items-start gap-2 text-amber-950">
            <Flag className="h-3.5 w-3.5 text-amber-700 shrink-0 mt-0.5" />
            <span>{p.today}</span>
          </dd>
        </div>
        <div>
          <dt className="text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
            Goal
          </dt>
          <dd className="mt-1 flex items-start gap-2 text-foreground/90">
            <Target className="h-3.5 w-3.5 text-primary shrink-0 mt-0.5" />
            <span>{p.goal}</span>
          </dd>
        </div>
      </dl>
      <button
        data-testid={`button-details-${p.person_id}`}
        onClick={() => setOpen(!open)}
        className="relative z-20 mt-4 flex items-center justify-between text-xs font-semibold text-primary hover:opacity-80"
      >
        {open ? 'Hide Key Questions' : 'Show Key Questions'}
        <ChevronDown
          className={cn('h-4 w-4 transition-transform', open && 'rotate-180')}
        />
      </button>
      {open && (
        <div className="mt-3 space-y-3 border-t pt-3 text-xs animate-in fade-in slide-in-from-top-1">
          <ul className="space-y-1.5">
            {promptsFor(p).map((q) => (
              <li
                key={q}
                className="pl-3 border-l-2 border-primary/30 text-muted-foreground"
              >
                {q}
              </li>
            ))}
          </ul>
        </div>
      )}
      <Link
        href={`/simulation/${p.person_id}`}
        data-testid={`button-enter-${p.person_id}`}
        className="relative z-20 mt-4 inline-flex items-center justify-center gap-2 rounded-lg bg-primary text-primary-foreground text-sm font-semibold py-2.5 transition hover:bg-primary/90"
      >
        Enter workspace
        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
      </Link>
    </article>
  );
}

const ROLE_ORDER = ['vp_sponsor', 'andre', 'samira', 'chloe', 'tessa'];

export default function Overview() {
  const bt = context.builder_team;
  const orderedProfiles = [...context.profiles].sort((a, b) => {
    const ai = ROLE_ORDER.indexOf(a.person_id);
    const bi = ROLE_ORDER.indexOf(b.person_id);
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
  });
  return (
    <div className="mx-auto max-w-7xl px-5 py-8">
      <section className="grid lg:grid-cols-[1.12fr_1fr] gap-5 items-stretch">
        <div className="flex flex-col gap-4">
          <div className="rounded-2xl border bg-card p-6 shadow-[0_1px_2px_hsl(240_30%_20%/0.04)]">
            <div className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
              About the company
            </div>
            <h1 className="mt-1.5 text-2xl md:text-[30px] font-extrabold tracking-tight leading-tight">
              {context.name}
            </h1>
            <p className="mt-2.5 text-sm text-muted-foreground leading-relaxed">
              {context.description}
            </p>
            <p className="mt-2.5 text-sm">
              <span className="font-semibold">Event purpose:</span>{' '}
              {context.event.purpose}.
            </p>
          </div>

          <div
            data-testid="card-builder-team"
            className="rounded-2xl border bg-card p-4.5 shadow-[0_1px_2px_hsl(240_30%_20%/0.04)] grid sm:grid-cols-[240px_1fr] xl:grid-cols-[360px_1fr] gap-4 items-center flex-1"
          >
            <div className="aspect-[2/1] overflow-hidden rounded-xl border bg-muted">
              <img
                src={`${import.meta.env.BASE_URL}images/ai-team.png`}
                alt="AI & Operational Innovation team"
                className="h-full w-full object-cover object-center"
              />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">
                Your team
              </div>
              <h2 className="mt-0.5 text-lg font-bold tracking-tight">
                {bt.name}
              </h2>
              <div className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-secondary text-secondary-foreground border border-primary/15 text-xs font-medium px-2.5 py-0.5">
                 <span><strong>Role:</strong> {bt.role}</span>
              </div>
              <p className="mt-2 text-xs text-muted-foreground leading-relaxed">
                {bt.description}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed">
                <span className="font-semibold text-foreground">Mission:</span>{' '}
                <span className="text-muted-foreground">{bt.mission}</span>
              </p>
            </div>
          </div>
        </div>

        <Banner />
      </section>

      <Snapshot />

      <section className="mt-10">
        <h2 className="text-xl font-bold tracking-tight">Meet the team</h2>
        <p className="mb-4 mt-1 text-sm text-muted-foreground">Step into a Summit team member’s day</p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
          {orderedProfiles.map((p) => (
            <RoleCard key={p.person_id} p={p} />
          ))}
        </div>
      </section>
    </div>
  );
}
