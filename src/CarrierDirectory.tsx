import { RatingBadge, ratingRank, veridexRating } from './amBest';
import React, { useState } from 'react';

export type Rule = {
  id: string;
  name: string;
  /** lte = value must be at or below the limit, gte = at or above it */
  op: 'lte' | 'gte';
  limit: number;
  unit: 'usd' | 'pct' | 'yrs' | 'pts' | 'mod';
  /** Tolerance the carrier offers, in % of the limit. null = no guardrail (hard limit). */
  guardrail: number | null;
};

export type Lob = { code: string; name: string; rules: Rule[] };
type Carrier = { id: string; name: string; states: string[]; lobs: Lob[] };

const tiv = (limit: number, guardrail: number | null): Rule => ({ id: 'R1', name: 'Total insured value', op: 'lte', limit, unit: 'usd', guardrail });
const lossRatio = (limit: number, guardrail: number | null): Rule => ({ id: 'R3', name: '5-year incurred loss ratio', op: 'lte', limit, unit: 'pct', guardrail });
const years = (limit: number, guardrail: number | null): Rule => ({ id: 'R5', name: 'Years in business', op: 'gte', limit, unit: 'yrs', guardrail });
const mvr = (limit: number, guardrail: number | null): Rule => ({ id: 'R6', name: 'Highest driver MVR points', op: 'lte', limit, unit: 'pts', guardrail });
const revenue = (limit: number, guardrail: number | null): Rule => ({ id: 'R7', name: 'Annual revenue', op: 'lte', limit, unit: 'usd', guardrail });
const expMod = (limit: number, guardrail: number | null): Rule => ({ id: 'R8', name: 'Experience mod', op: 'lte', limit, unit: 'mod', guardrail });

export const RULE_TYPES: Rule[] = [tiv, lossRatio, years, mvr, revenue, expMod].map((rule) => rule(0, null));

// One table design for Veridex and external carriers
export const TABLE = {
  wrap: 'overflow-x-auto rounded-xl border border-stone-200',
  table: 'w-full border-collapse text-left text-xs',
  head: 'bg-stone-50 text-[10px] font-bold uppercase tracking-wider text-stone-500',
  th: 'px-3 py-2.5',
  row: 'align-top hover:bg-[#FDF8F5]',
  td: 'px-3 py-2.5',
  chip: 'rounded border border-[#E8CFC3] bg-[#FDF4F0] px-1.5 py-0.5 text-[11px] text-[#9A3412]'
};

// SAMPLE DATA: replace with your real carrier, rule and guardrail configuration.
export const CARRIERS: Carrier[] = [
  {
    id: 'northstar',
    name: 'Northstar Mutual',
    states: ['TX', 'CA', 'NY', 'FL', 'IL', 'OH', 'WA', 'CO'],
    lobs: [
      { code: 'CGL', name: 'Commercial General Liability', rules: [tiv(5_000_000, 10), lossRatio(45, 10), years(3, null)] },
      { code: 'PROPC', name: 'Commercial Property', rules: [tiv(5_000_000, 12), lossRatio(45, 7), years(3, null)] },
      { code: 'AUTOB', name: 'Commercial Auto', rules: [lossRatio(45, 7), years(3, null), mvr(6, null)] },
      { code: 'CPKGE', name: 'Commercial Package', rules: [tiv(5_000_000, null), lossRatio(45, null), years(3, null)] },
      { code: 'TRUCK', name: 'Trucking', rules: [lossRatio(45, 10), years(3, null), mvr(6, null)] },
    ],
  },
  {
    id: 'copperline',
    name: 'Copperline Casualty',
    states: ['TX', 'OK', 'AZ', 'NM', 'CO'],
    lobs: [
      { code: 'CGL', name: 'Commercial General Liability', rules: [tiv(8_000_000, 15), lossRatio(50, 10), years(2, null)] },
      { code: 'AUTOB', name: 'Commercial Auto', rules: [lossRatio(40, null), years(5, null), mvr(4, null)] },
      { code: 'WC', name: "Workers' Compensation", rules: [expMod(1.2, 5), lossRatio(55, 10), years(3, null)] },
    ],
  },
  {
    id: 'tidewell',
    name: 'Tidewell Insurance Group',
    states: ['FL', 'GA', 'SC', 'NC', 'VA'],
    lobs: [
      { code: 'PROPC', name: 'Commercial Property', rules: [tiv(3_000_000, null), lossRatio(35, null), years(5, null)] },
      { code: 'CPKGE', name: 'Commercial Package', rules: [tiv(6_000_000, 8), lossRatio(45, 8), years(3, null)] },
      { code: 'CYB', name: 'Cyber Liability', rules: [revenue(25_000_000, null), years(2, null)] },
      { code: 'TRUCK', name: 'Trucking', rules: [lossRatio(40, null), years(5, null), mvr(4, null)] },
    ],
  },
  {
    id: 'alderfinch',
    name: 'Alder & Finch Specialty',
    states: ['CA', 'NY', 'IL', 'WA', 'MA', 'NJ'],
    lobs: [
      { code: 'CGL', name: 'Commercial General Liability', rules: [tiv(12_000_000, 20), lossRatio(60, 15), years(1, null)] },
      { code: 'CYB', name: 'Cyber Liability', rules: [revenue(50_000_000, 10), years(2, null)] },
      { code: 'WC', name: "Workers' Compensation", rules: [expMod(1.1, null), lossRatio(50, null), years(3, null)] },
    ],
  },
];

const format = (value: number, unit: Rule['unit']) => {
  const n = value.toLocaleString('en-US', { maximumFractionDigits: 2 });
  return { usd: `$${n}`, pct: `${n}%`, yrs: `${n} yrs`, pts: `${n} pts`, mod: n }[unit];
};

const limitText = (r: Rule) => `${r.op === 'lte' ? '≤' : '≥'} ${format(r.limit, r.unit)}`;

const stretchedText = (r: Rule) => {
  const change = (r.limit * (r.guardrail ?? 0)) / 100;
  return r.op === 'lte' ? `Up to ${format(r.limit + change, r.unit)}` : `Down to ${format(r.limit - change, r.unit)}`;
};

export const hasGuardrail = (lob: Lob) => lob.rules.some((r) => (r.guardrail ?? 0) > 0);

const guardrailLabel = (lob: Lob) => {
  const values = lob.rules.map((r) => r.guardrail ?? 0).filter((g) => g > 0);
  const min = Math.min(...values);
  const max = Math.max(...values);
  return min === max ? `Guardrail ±${max}%` : `Guardrail ±${min}% to ±${max}%`;
};

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-800';

/** Side nav entry, styled like the existing ones. */
export function CarrierNavButton({ active, onClick }: { active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`flex w-full items-center gap-2.5 rounded-lg border px-3 py-2 text-left text-[13px] font-medium ${focusRing} ${
        active ? 'border-stone-200 bg-white text-orange-800 shadow-sm' : 'border-transparent text-stone-600 hover:bg-white/60'
      }`}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 21h18M5 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M15 9h2a2 2 0 0 1 2 2v10M9 7h2M9 11h2M9 15h2" />
      </svg>
      <span className="flex-1">Carriers &amp; guardrails</span>
      <span className="rounded-full bg-stone-100 px-1.5 py-0.5 text-[11px] text-stone-600">{CARRIERS.length}</span>
    </button>
  );
}

/** How many of a carrier's lines offer a guardrail. */
export function GuardrailSummary({ lobs }: { lobs: Lob[] }) {
  if (!lobs.length) return <span className="text-stone-500">No rules recorded</span>;
  const offered = lobs.filter(hasGuardrail).length;
  return offered ? (
    <span className="inline-block rounded-md border border-orange-200 bg-orange-50 px-2 py-0.5 text-[11px] font-semibold text-orange-800">Offered on {offered} of {lobs.length} {lobs.length === 1 ? 'line' : 'lines'}</span>
  ) : (
    <span className="inline-block rounded-md border border-dashed border-stone-400 px-2 py-0.5 text-[11px] font-semibold text-stone-600">No guardrail offered</span>
  );
}

export function LobRow({ lob }: { lob: Lob }) {
  const offered = hasGuardrail(lob);
  return (
    <details className="group border-t border-stone-200">
      <summary className={`flex cursor-pointer list-none items-center gap-3 px-4 py-3 hover:bg-stone-50 [&::-webkit-details-marker]:hidden ${focusRing}`}>
        <span className="w-16 shrink-0">
          <span className="rounded bg-orange-800 px-2 py-0.5 text-[11px] font-semibold text-white">{lob.code}</span>
        </span>
        <span className="flex min-w-0 flex-1 flex-col items-start gap-2 lg:flex-row lg:items-center lg:justify-between">
          <span>
            <span className="block text-sm font-semibold text-stone-900">{lob.name}</span>
            <span className="block text-xs text-stone-500">{lob.rules.length} rules</span>
          </span>
          {offered ? (
            <span className="rounded-md border border-orange-200 bg-orange-50 px-2 py-1 text-xs font-semibold text-orange-800">{guardrailLabel(lob)}</span>
          ) : (
            <span className="rounded-md border border-dashed border-stone-400 px-2 py-1 text-xs font-semibold text-stone-600">No guardrail offered</span>
          )}
        </span>
        <svg className="shrink-0 text-stone-500 group-open:rotate-180" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </summary>
      <div className="px-4 pb-4">
        {!offered && (
          <p className="mb-3 text-xs text-stone-600">This carrier allows no tolerance on this line. Every rule below is a hard limit.</p>
        )}
        <div className="overflow-x-auto rounded-lg border border-stone-200">
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-100 text-stone-600">
              <tr>
                <th scope="col" className="px-2 py-2 font-semibold lg:px-3">Rule</th>
                <th scope="col" className="px-2 py-2 font-semibold lg:px-3">Limit</th>
                <th scope="col" className="px-2 py-2 font-semibold lg:px-3">Guardrail</th>
                <th scope="col" className="px-2 py-2 font-semibold lg:px-3">With guardrail</th>
              </tr>
            </thead>
            <tbody>
              {lob.rules.map((r) => (
                <tr key={r.id} className="border-t border-stone-200 text-stone-800">
                  <td className="px-2 py-2 lg:px-3">
                    <span className="mr-2 font-semibold text-stone-500">{r.id}</span>
                    {r.name}
                  </td>
                  <td className="whitespace-nowrap px-2 py-2 lg:px-3">{limitText(r)}</td>
                  <td className="whitespace-nowrap px-2 py-2 lg:px-3">
                    {r.guardrail ? <span className="font-semibold text-orange-800">±{r.guardrail}%</span> : <span className="text-stone-500">None</span>}
                  </td>
                  <td className="px-2 py-2 lg:px-3">{r.guardrail ? stretchedText(r) : <span className="text-stone-500">Hard limit</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </details>
  );
}

export default function CarrierDirectory() {
  const [search, setSearch] = useState('');
  const [lobCode, setLobCode] = useState('all');
  const [guardrail, setGuardrail] = useState('all');
  const [openId, setOpenId] = useState('');

  const lobCodes = [...new Set(CARRIERS.flatMap((c) => c.lobs.map((l) => l.code)))].sort();
  const visible = CARRIERS.filter((c) => c.name.toLowerCase().includes(search.trim().toLowerCase()))
    .map((c) => ({
      ...c,
      lobs: c.lobs.filter(
        (l) => (lobCode === 'all' || l.code === lobCode) && (guardrail === 'all' || hasGuardrail(l) === (guardrail === 'offered')),
      ),
    }))
    .filter((c) => c.lobs.length > 0)
    .sort((a, b) => ratingRank(veridexRating(a.name)) - ratingRank(veridexRating(b.name)));

  const field = `rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-800 ${focusRing}`;

  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
      <h1 className="text-xl font-bold text-stone-900">Carriers &amp; guardrails</h1>
      <p className="mt-1 text-sm text-stone-500">Compare each carrier's lines of business, underwriting rules and the guardrail offered on each rule. Carriers are listed strongest AM Best rating first (sample ratings).</p>

      <div className="my-5 flex flex-wrap gap-2">
        <input type="search" aria-label="Search carriers" placeholder="Search carriers" value={search} onChange={(e) => setSearch(e.target.value)} className={`min-w-40 flex-1 ${field}`} />
        <select aria-label="Line of business" value={lobCode} onChange={(e) => setLobCode(e.target.value)} className={field}>
          <option value="all">All LOBs</option>
          {lobCodes.map((code) => (
            <option key={code} value={code}>{code}</option>
          ))}
        </select>
        <select aria-label="Guardrail" value={guardrail} onChange={(e) => setGuardrail(e.target.value)} className={field}>
          <option value="all">Any guardrail status</option>
          <option value="offered">Guardrail offered</option>
          <option value="none">No guardrail offered</option>
        </select>
      </div>

      {visible.length === 0 ? (
        <p className="py-10 text-center text-sm text-stone-500">No carriers match these filters.</p>
      ) : (
        <div className={TABLE.wrap}>
          <table className={TABLE.table}>
            <thead className={TABLE.head}>
              <tr>{['Carrier', 'AM Best', 'Lines of business', 'States', 'Guardrails', 'Actions'].map((h) => <th key={h} scope="col" className={`${TABLE.th} ${h === 'Actions' ? 'text-right' : ''}`}>{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {visible.map((c) => {
                const open = openId === c.id;
                return (
                  <React.Fragment key={c.id}>
                    <tr className={TABLE.row}>
                      <td className={TABLE.td}><span className="block font-bold text-[#1E1B18]">{c.name}</span><span className="text-stone-500">{c.lobs.length} {c.lobs.length === 1 ? 'LOB' : 'LOBs'}</span></td>
                      <td className={TABLE.td}><RatingBadge rating={veridexRating(c.name)} /></td>
                      <td className={`max-w-[260px] ${TABLE.td}`}><span className="flex flex-wrap gap-1">{c.lobs.map((l) => <span key={l.code} title={l.name} className={TABLE.chip}>{l.code}</span>)}</span></td>
                      <td className={TABLE.td}>{c.states.join(', ')}</td>
                      <td className={TABLE.td}><GuardrailSummary lobs={c.lobs} /></td>
                      <td className={`whitespace-nowrap text-right ${TABLE.td}`}>
                        <button type="button" aria-expanded={open} aria-label={`${open ? 'Hide' : 'View'} guardrails for ${c.name}`} onClick={() => setOpenId(open ? '' : c.id)} className={`rounded-lg border border-[#DCD4CC] bg-white px-2.5 py-1 font-semibold text-stone-700 hover:border-[#9A3412] ${focusRing}`}>{open ? 'Hide rules' : 'View rules'}</button>
                      </td>
                    </tr>
                    {open && <tr><td colSpan={6} className="bg-white p-0">{c.lobs.map((l) => <LobRow key={l.code} lob={l} />)}</td></tr>}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
