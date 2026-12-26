// ============================================================================
// MY DASHBOARD OVERVIEW · header, KPIs, critical attention, pipeline, alerts,
// premium distribution and workload. Presentation only: every number comes from
// the items MyDashboard already builds, and every button runs an existing action.
// ============================================================================
import React, { useEffect, useRef, useState } from 'react';
import { Bell, MessageSquare, Search, Zap } from 'lucide-react';
import type { Item } from './dashboardModel';

export type Tone = 'red' | 'orange' | 'yellow' | 'blue' | 'green' | 'purple' | 'stone';

export type CaseInsight = {
  item: Item;
  name: string;
  premium: number;
  line: string;
  broker: string;
  stage: string; // case stage
  pipeline: string; // pipeline bucket
  due: string; // days to quote due as text
  daysToDue: number;
  status: string;
  issues: number;
  risk: number;
  riskWhy: string;
  badges: { text: string; tone: Tone }[];
  severity: number;
  blocked: boolean;
  aboveAuthority: boolean;
  outsideAppetite: boolean;
  compliance: boolean;
  referral: boolean;
};

export const PIPELINE = ['New Submission', 'Review', 'Risk Analysis', 'Referral', 'Quote', 'Bind Ready'];

const TONE: Record<Tone, { badge: string; bar: string; text: string }> = {
  red: { badge: 'bg-red-50 text-red-800 border-red-200', bar: 'border-l-red-600', text: 'text-red-700' },
  orange: { badge: 'bg-orange-50 text-orange-800 border-orange-200', bar: 'border-l-orange-500', text: 'text-orange-700' },
  yellow: { badge: 'bg-yellow-50 text-yellow-900 border-yellow-300', bar: 'border-l-yellow-500', text: 'text-yellow-800' },
  blue: { badge: 'bg-blue-50 text-blue-800 border-blue-200', bar: 'border-l-blue-500', text: 'text-blue-700' },
  green: { badge: 'bg-emerald-50 text-emerald-800 border-emerald-200', bar: 'border-l-emerald-500', text: 'text-emerald-700' },
  purple: { badge: 'bg-purple-50 text-purple-800 border-purple-200', bar: 'border-l-purple-500', text: 'text-purple-700' },
  stone: { badge: 'bg-stone-50 text-stone-700 border-stone-200', bar: 'border-l-stone-300', text: 'text-stone-700' }
};

export const toneBar = (t: Tone) => TONE[t].bar;
export const Badge = ({ tone, children }: { tone: Tone; children: React.ReactNode }) => (
  <span className={`inline-block px-1.5 py-0.5 rounded border text-[11px] font-semibold whitespace-nowrap ${TONE[tone].badge}`}>{children}</span>
);

export const fullMoney = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;
export const shortMoney = (n: number) => (n >= 1_000_000 ? `$${(n / 1_000_000).toFixed(1)}M` : n >= 1000 ? `$${Math.round(n / 1000)}K` : `$${n}`);

const card = 'rounded-xl border border-[#EAE4DE] bg-white';
const focus = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#9A3412] focus-visible:ring-offset-1';
const act = `px-2.5 py-1.5 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white font-semibold whitespace-nowrap ${focus}`;

// ---------------------------------------------------------------------------
// Header
// ---------------------------------------------------------------------------
export type Hit = { id: string; group: string; title: string; detail: string; action?: Item['action'] };

function Menu({ label, icon, count, open, onToggle, children }: { label: string; icon: React.ReactNode; count?: number; open: boolean; onToggle: () => void; children: React.ReactNode }) {
  return (
    <div className="relative">
      <button type="button" onClick={onToggle} aria-expanded={open} aria-label={count ? `${label}, ${count}` : label} title={label} className={`relative p-2 rounded-lg border border-[#DCD4CC] bg-white text-stone-700 hover:border-[#9A3412] ${focus}`}>
        {icon}
        {Boolean(count) && <span className="absolute -top-1.5 -right-1.5 min-w-[16px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold leading-4">{count}</span>}
      </button>
      {open && <div className={`absolute right-0 z-30 mt-1 w-80 max-h-96 overflow-y-auto ${card} shadow-xl p-1`}>{children}</div>}
    </div>
  );
}

const MenuRow = ({ title, detail, onClick }: { title: string; detail: string; onClick?: () => void }) => (
  <button type="button" onClick={onClick} disabled={!onClick} className={`w-full text-left px-2.5 py-2 rounded-lg hover:bg-[#FAF8F6] ${focus}`}>
    <span className="block font-semibold text-[#1E1B18]">{title}</span>
    <span className="block text-stone-500">{detail}</span>
  </button>
);

export function TopBar({ search, notifications, messages, quickActions, profile }: {
  search: (q: string) => Hit[];
  notifications: Hit[];
  messages: Hit[];
  quickActions: { label: string; run: () => void }[];
  profile: React.ReactNode;
}) {
  const [q, setQ] = useState('');
  const [menu, setMenu] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) { setMenu(null); setQ(''); }
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close); };
  }, []);
  const hits = q.trim() ? search(q.trim().toLowerCase()) : [];
  const go = (h: Hit) => h.action && (() => { setMenu(null); setQ(''); h.action!.run(); });
  const toggle = (m: string) => setMenu((x) => (x === m ? null : m));
  return (
    <div ref={ref} className={`${card} flex flex-wrap items-center gap-3 px-4 py-2.5`}>
      <div className="flex items-center gap-2.5">
        <span aria-hidden="true" className="w-8 h-8 rounded-lg bg-[#9A3412] text-white font-bold flex items-center justify-center">V1</span>
        <span>
          <span className="block text-sm font-bold text-[#1E1B18] leading-tight">VeridexOne</span>
          <span className="block text-[11px] text-stone-500">Underwriting Workbench</span>
        </span>
      </div>

      <div className="relative flex-1 min-w-[220px] max-w-xl mx-auto">
        <Search className="w-4 h-4 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
        <input type="search" aria-label="Search cases, tasks, follow-ups and renewals" placeholder="Search insured, case ID, broker, task, policy" value={q} onChange={(e) => { setQ(e.target.value); setMenu(null); }} className={`w-full rounded-lg border border-[#DCD4CC] bg-[#FAF8F6] pl-8 pr-3 py-2 ${focus}`} />
        {q.trim() && (
          <div className={`absolute left-0 right-0 z-30 mt-1 max-h-96 overflow-y-auto ${card} shadow-xl p-1`}>
            {hits.length === 0 && <p className="px-2.5 py-2 text-stone-500">No match for “{q}”.</p>}
            {hits.slice(0, 20).map((h) => (
              <div key={h.id} className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg hover:bg-[#FAF8F6]">
                <span className="min-w-0"><span className="block font-semibold text-[#1E1B18]">{h.title}</span><span className="block text-stone-500">{h.group} · {h.detail}</span></span>
                {h.action && <button type="button" className={act} onClick={go(h)}>{h.action.label}</button>}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2">
        <Menu label="Notifications" icon={<Bell className="w-4 h-4" />} count={notifications.length} open={menu === 'n'} onToggle={() => toggle('n')}>
          {notifications.length === 0 ? <p className="px-2.5 py-2 text-stone-500">Nothing needs attention.</p> : notifications.map((h) => <MenuRow key={h.id} title={h.title} detail={h.detail} onClick={go(h)} />)}
        </Menu>
        <Menu label="Messages" icon={<MessageSquare className="w-4 h-4" />} count={messages.length} open={menu === 'm'} onToggle={() => toggle('m')}>
          {messages.length === 0 ? <p className="px-2.5 py-2 text-stone-500">No messages on your cases.</p> : messages.map((h) => <MenuRow key={h.id} title={h.title} detail={h.detail} onClick={go(h)} />)}
        </Menu>
        <Menu label="Quick actions" icon={<Zap className="w-4 h-4" />} open={menu === 'q'} onToggle={() => toggle('q')}>
          {quickActions.map((a) => <button key={a.label} type="button" onClick={() => { setMenu(null); a.run(); }} className={`w-full text-left px-2.5 py-2 rounded-lg font-semibold text-stone-700 hover:bg-[#FAF8F6] ${focus}`}>{a.label}</button>)}
        </Menu>
        {profile}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// KPI cards
// ---------------------------------------------------------------------------
export type Kpi = { label: string; value: string; note: string; tone: Tone; onClick: () => void };

export function KpiStrip({ kpis }: { kpis: Kpi[] }) {
  return (
    <div className="lg:sticky lg:top-12 z-10 -mx-6 px-6 py-2 bg-[#F9F7F4]/95 backdrop-blur">
      <ul className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2">
        {kpis.map((k) => (
          <li key={k.label}>
            <button type="button" onClick={k.onClick} className={`w-full h-full text-left ${card} border-l-4 ${TONE[k.tone].bar} px-3 py-2.5 transition hover:shadow-md hover:-translate-y-0.5 ${focus}`}>
              <span className="block text-[11px] font-semibold uppercase tracking-wide text-stone-500">{k.label}</span>
              <span className="block text-2xl font-bold tabular-nums text-[#1E1B18] leading-tight">{k.value}</span>
              <span className={`block text-[11px] font-semibold ${TONE[k.tone].text}`}>{k.note}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Critical attention
// ---------------------------------------------------------------------------
export type Critical = { id: string; name: string; premium: number; status: string; issues: number; due: string; badges: { text: string; tone: Tone }[]; actionLabel: string; run: () => void };

export function CriticalPanel({ items, onViewAll }: { items: Critical[]; onViewAll: () => void }) {
  const shown = items.slice(0, 3);
  return (
    <section aria-labelledby="critical-title" className="rounded-xl border border-red-200 bg-red-50/40 p-3">
      <div className="flex items-center justify-between gap-2 mb-2">
        <h2 id="critical-title" className="text-sm font-bold text-red-900">Critical Attention Required <span className="font-normal text-red-700">{items.length}</span></h2>
        {items.length > shown.length && <button type="button" onClick={onViewAll} className={`font-semibold text-[#9A3412] hover:underline ${focus}`}>View all {items.length}</button>}
      </div>
      {shown.length === 0 && <p className="text-stone-600">Nothing critical right now.</p>}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
        {shown.map((c, n) => (
          <article key={c.id} className={`${card} border-l-4 ${TONE[c.badges[0]?.tone || 'red'].bar} p-3 flex flex-col gap-1.5`}>
            {n === 0 && <span className="text-[11px] font-bold uppercase tracking-wide text-[#9A3412]">Work on this next</span>}
            <h3 className="font-bold text-[#1E1B18] text-[13px] leading-snug">{c.name}</h3>
            <div className="flex flex-wrap gap-1">{c.badges.map((b) => <Badge key={b.text} tone={b.tone}>{b.text}</Badge>)}</div>
            <dl className="grid grid-cols-2 gap-x-3 text-stone-600">
              <div><dt className="inline">Premium: </dt><dd className="inline font-semibold text-[#1E1B18]">{c.premium ? fullMoney(c.premium) : '—'}</dd></div>
              <div><dt className="inline">Due: </dt><dd className="inline font-semibold text-[#1E1B18]">{c.due}</dd></div>
              <div className="col-span-2"><dt className="inline">Status: </dt><dd className="inline">{c.status}</dd></div>
              <div><dt className="inline">Issues: </dt><dd className="inline">{c.issues}</dd></div>
            </dl>
            <div className="mt-auto pt-1"><button type="button" className={act} onClick={c.run}>{c.actionLabel}</button></div>
          </article>
        ))}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Pipeline, alerts, premium distribution, workload
// ---------------------------------------------------------------------------
const STAGE_COLOUR: Record<string, string> = { 'New Submission': 'bg-sky-400', Review: 'bg-blue-500', 'Risk Analysis': 'bg-indigo-500', Referral: 'bg-orange-500', Quote: 'bg-violet-500', 'Bind Ready': 'bg-emerald-500' };

export function Pipeline({ insights, onSelect }: { insights: CaseInsight[]; onSelect: (stage: string, ids: string[]) => void }) {
  const rows = PIPELINE.map((s) => {
    const list = insights.filter((i) => i.pipeline === s);
    return { s, list, premium: list.reduce((a, i) => a + i.premium, 0) };
  });
  const total = rows.reduce((a, r) => a + r.list.length, 0);
  return (
    <section aria-labelledby="pipeline-title" className={`${card} p-3.5 flex flex-col gap-3 shadow-2xs`}>
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="pipeline-title" className="text-sm font-bold text-[#1E1B18]">Underwriting Pipeline</h2>
        <span className="text-stone-500"><b className="text-[#1E1B18] tabular-nums">{total}</b> cases · <b className="text-[#1E1B18] tabular-nums">{shortMoney(rows.reduce((a, r) => a + r.premium, 0))}</b> premium</span>
      </div>
      <div className="flex h-2 gap-0.5 rounded-full overflow-hidden bg-[#F3EFEA]" aria-hidden="true">
        {rows.filter((r) => r.list.length).map((r) => <span key={r.s} className={STAGE_COLOUR[r.s]} style={{ flexGrow: r.list.length }} />)}
      </div>
      <ol className="grid grid-cols-3 sm:grid-cols-6 gap-2 flex-1">
        {rows.map(({ s, list, premium }, n) => {
          const empty = list.length === 0;
          return (
            <li key={s} className="relative">
              <button type="button" onClick={() => onSelect(s, list.map((i) => i.item.id))} className={`group w-full h-full text-left rounded-xl border px-2.5 py-2 transition ${empty ? 'border-dashed border-[#E6E0D8] bg-[#FAF8F6]' : 'border-[#EAE4DE] bg-white hover:-translate-y-0.5 hover:shadow-md hover:border-[#C9BDB2]'} ${focus}`}>
                <span className="flex items-center gap-1.5"><span aria-hidden="true" className={`w-2 h-2 rounded-full shrink-0 ${empty ? 'bg-stone-300' : STAGE_COLOUR[s]}`} /><span className="text-[11px] font-semibold text-stone-600 leading-tight">{s}</span></span>
                <span className={`block mt-1.5 text-2xl font-bold tabular-nums leading-none ${empty ? 'text-stone-300' : 'text-[#1E1B18]'}`}>{list.length}</span>
                <span className={`block mt-1 text-[11px] tabular-nums ${empty ? 'text-stone-400' : 'text-stone-500'}`}>{empty ? 'No cases' : shortMoney(premium)}</span>
              </button>
              {n < rows.length - 1 && <span aria-hidden="true" className="hidden sm:flex absolute -right-[11px] top-1/2 -translate-y-1/2 z-[1] w-3.5 h-3.5 items-center justify-center rounded-full bg-white border border-[#EAE4DE] text-[10px] leading-none text-stone-400">›</span>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function Alerts({ rows }: { rows: { label: string; tone: Tone; count: number; onClick: () => void }[] }) {
  return (
    <section aria-labelledby="alerts-title" className={`${card} p-3`}>
      <h2 id="alerts-title" className="text-sm font-bold text-[#1E1B18] mb-2">Authority &amp; Appetite Alerts</h2>
      <ul className="grid grid-cols-2 gap-1.5">
        {rows.map((r) => (
          <li key={r.label}>
            <button type="button" onClick={r.onClick} className={`w-full flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left hover:shadow-sm ${TONE[r.tone].badge} ${focus}`}>
              <span className="font-semibold">{r.label}</span><span className="text-lg font-bold tabular-nums">{r.count}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

const BUCKETS: [string, number, number][] = [['<$25K', 0, 25_000], ['$25K–$100K', 25_000, 100_000], ['$100K–$250K', 100_000, 250_000], ['$250K+', 250_000, Infinity]];

export function PremiumDistribution({ insights, onSelect }: { insights: CaseInsight[]; onSelect: (bucket: string, ids: string[]) => void }) {
  const priced = insights.filter((i) => i.premium > 0);
  const rows = BUCKETS.map(([label, lo, hi]) => {
    const list = priced.filter((i) => i.premium >= lo && i.premium < hi);
    return { label, list, total: list.reduce((a, i) => a + i.premium, 0) };
  });
  const max = Math.max(1, ...rows.map((r) => r.total));
  return (
    <section aria-labelledby="premium-title" className={`${card} p-3`}>
      <h2 id="premium-title" className="text-sm font-bold text-[#1E1B18] mb-2">Premium Distribution</h2>
      <table className="w-full">
        <thead><tr className="text-[11px] text-stone-500 text-left"><th className="font-semibold pb-1">Bucket</th><th className="font-semibold pb-1 w-1/2"><span className="sr-only">Share</span></th><th className="font-semibold pb-1 text-right">Count</th><th className="font-semibold pb-1 text-right">Premium</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <td className="py-1"><button type="button" onClick={() => onSelect(`Premium ${r.label}`, r.list.map((i) => i.item.id))} className={`font-semibold text-[#1E1B18] hover:text-[#9A3412] hover:underline ${focus}`}>{r.label}</button></td>
              <td className="py-1 px-2"><div className="h-2 rounded bg-[#F3EFEA]" aria-hidden="true"><div className="h-full rounded bg-blue-500" style={{ width: `${(r.total / max) * 100}%` }} /></div></td>
              <td className="py-1 text-right tabular-nums">{r.list.length}</td>
              <td className="py-1 text-right tabular-nums font-semibold">{shortMoney(r.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export function Workload({ rows }: { rows: [string, number][] }) {
  return (
    <section aria-labelledby="workload-title" className={`${card} p-3`}>
      <h2 id="workload-title" className="text-sm font-bold text-[#1E1B18] mb-2">Workload Summary</h2>
      <dl className="grid grid-cols-3 gap-1.5">
        {rows.map(([label, n]) => (
          <div key={label} className="rounded-lg bg-[#FAF8F6] px-2 py-1.5">
            <dt className="text-[11px] text-stone-500 leading-tight">{label}</dt>
            <dd className="text-lg font-bold tabular-nums text-[#1E1B18]">{n}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
