import context from '@data/workshop_context.json';
import budget from '@data/budget_and_ledger.json';
import perf from '@data/performance_and_forecasts.json';
import work from '@data/work_items_and_milestones.json';
import rolePrompts from '@data/role_prompts.json';

export type Profile = (typeof context.profiles)[number];
export { context, budget, perf, work };

export function promptsFor(p: Profile): string[] {
  const rp = (rolePrompts as Record<string, string[]>)[p.role_key];
  return rp && rp.length ? rp : p.questions;
}

const parse = (d: string) => { const [y, m, dd] = d.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, dd); };
export const fmtDate = (d: string, opts: Intl.DateTimeFormatOptions = { month: 'long', day: 'numeric', year: 'numeric' }) => parse(d).toLocaleDateString('en-US', opts);
export const daysBetween = (a: string, b: string) => Math.round((parse(b).getTime() - parse(a).getTime()) / 86400000);
export const money = (n: number) => '$' + n.toLocaleString('en-US');
export const moneyK = (n: number) => '$' + Math.round(n / 1000) + 'k';
export const initials = (n: string) => n.split(' ').map((s) => s[0]).join('').slice(0, 2).toUpperCase();

export const scenarioDate = fmtDate(context.event.as_of);
export const eventRange = (() => {
  const s = parse(context.event.start), e = parse(context.event.end);
  return `${s.toLocaleDateString('en-US', { month: 'long' })} ${s.getDate()}–${e.getDate()}, ${e.getFullYear()}`;
})();
export const daysToEvent = daysBetween(context.event.as_of, context.event.start);
export const venueShort = context.event.venue.replace(/\s*\(.*\)\s*$/, '');

const tones = ['bg-indigo-100 text-indigo-700', 'bg-violet-100 text-violet-700', 'bg-sky-100 text-sky-700', 'bg-emerald-100 text-emerald-700', 'bg-amber-100 text-amber-800'];
export const toneFor = (id: string) => tones[Math.max(0, context.profiles.findIndex((p) => p.person_id === id)) % tones.length];
