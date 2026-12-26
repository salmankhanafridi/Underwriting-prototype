// ============================================================================
// EXTERNAL CARRIERS · carriers outside Veridex, used when no Veridex carrier
// offers a requested coverage in the insured's state.
// Records are kept in this browser's storage; a real system needs a database.
// ============================================================================
import React, { useEffect, useState } from 'react';
import { Eye, Pencil, Plus, Trash2, X } from 'lucide-react';
import { CARRIERS, GuardrailSummary, LobRow, RULE_TYPES, TABLE, hasGuardrail, type Lob } from './CarrierDirectory';
import { AgencyThread, REPLY_DELAY_MS, demoPremium, emailTime, type AgencyEmail } from './agencyEmail';
import { AM_BEST_SCALE, MINIMUM_RATING, RatingBadge, belowMinimum, ratingRank, strength, veridexRating } from './amBest';
import { PRODUCTS as PLACEMENT_PRODUCTS } from './ProductSelection';
import { PRODUCTS as MARKET_PRODUCTS } from './workspaceData';

export type ExternalCarrierAccess = { view: boolean; add: boolean; edit: boolean; delete: boolean };

export type ExternalCarrier = {
  id: string;
  name: string;
  naic: string;
  rating: string;
  /** Underwriting rules and guardrails, shaped like the Veridex carriers'. */
  lobs: Lob[];
  basis: 'Admitted' | 'Non-admitted (E&S)';
  status: 'Active' | 'Inactive';
  states: string[];
  coverages: string[];
  contact: string;
  email: string;
  phone: string;
  notes: string;
  createdBy: string;
  updatedAt: string;
};

/** A requested coverage placed with an external carrier, stored on the case. */
export type ExternalPlacementLink = { coverage: string; carrierId: string; by: string; at: string; premium?: number | null };

// Listed first everywhere: commercial auto and trucking
const AUTO_COVERAGES: Record<string, string> = {
  AUTO_LIABILITY: 'Auto liability',
  PHYSICAL_DAMAGE: 'Physical damage',
  UNINSURED_MOTORIST: 'Uninsured motorist',
  MOTOR_TRUCK_CARGO: 'Motor truck cargo',
  NON_TRUCKING_LIABILITY: 'Non-trucking liability (bobtail)',
  TRAILER_INTERCHANGE: 'Trailer interchange',
  HIRED_NON_OWNED_AUTO: 'Hired and non-owned auto',
  REEFER_BREAKDOWN: 'Reefer breakdown',
  CONTINGENT_CARGO: 'Contingent cargo',
  TOWING_STORAGE: 'Towing and storage',
  OCCUPATIONAL_ACCIDENT: 'Occupational accident (owner-operators)',
  MEDICAL_PAYMENTS: 'Medical payments / PIP',
  RENTAL_REIMBURSEMENT: 'Rental reimbursement / downtime',
  POLLUTION: 'Pollution liability (cargo spill)',
  UMBRELLA: 'Umbrella / excess liability'
};
const OTHER_COVERAGES: Record<string, string> = {
  GENERAL_LIABILITY: 'General liability',
  BUILDING: 'Building',
  BUSINESS_INTERRUPTION: 'Business interruption',
  COMMERCIAL_PROPERTY: 'Commercial property',
  WORKERS_COMP: "Workers' compensation",
  CYBER_LIABILITY: 'Cyber liability',
  EMPLOYMENT_PRACTICES: 'Employment practices liability',
  PROFESSIONAL_LIABILITY: 'Professional liability',
  FLOOD: 'Flood',
  EARTHQUAKE: 'Earthquake'
};
export const COVERAGES: Record<string, string> = { ...AUTO_COVERAGES, ...OTHER_COVERAGES };
const COVERAGE_GROUPS = [
  { name: 'Commercial auto and trucking', items: AUTO_COVERAGES },
  { name: 'Other lines', items: OTHER_COVERAGES }
];
export const coverageName = (code: string) => COVERAGES[code] || code.replace(/_/g, ' ').toLowerCase();

// Which coverages each Veridex line of business and market code stands for
const LOB_COVERAGES: Record<string, string[]> = {
  CGL: ['GENERAL_LIABILITY'],
  PROPC: ['BUILDING', 'BUSINESS_INTERRUPTION', 'COMMERCIAL_PROPERTY'],
  CPKGE: ['GENERAL_LIABILITY', 'BUILDING', 'BUSINESS_INTERRUPTION', 'COMMERCIAL_PROPERTY'],
  AUTOB: ['AUTO_LIABILITY', 'PHYSICAL_DAMAGE', 'UNINSURED_MOTORIST'],
  TRUCK: ['AUTO_LIABILITY', 'PHYSICAL_DAMAGE'],
  WC: ['WORKERS_COMP'],
  CYB: ['CYBER_LIABILITY']
};
const LOB_NAMES: Record<string, string> = {
  AUTOB: 'Commercial Auto', TRUCK: 'Trucking', CGL: 'Commercial General Liability', PROPC: 'Commercial Property',
  CPKGE: 'Commercial Package', WC: "Workers' Compensation", CYB: 'Cyber Liability'
};
const money = (n: number | null | undefined) => (n || n === 0 ? `$${n.toLocaleString('en-US')}` : '—');
const MARKET_CODES: Record<string, string> = { AL: 'AUTO_LIABILITY', APD: 'PHYSICAL_DAMAGE', MTC: 'MOTOR_TRUCK_CARGO' };
const EXAMPLE_INSURER = 'Example Insurance Company (NAIC 12345)';

/** Veridex carriers that offer this coverage in this state. */
export function veridexCarriersFor(coverage: string, state: string): string[] {
  const code = coverage === 'CARGO' ? 'MOTOR_TRUCK_CARGO' : coverage;
  const names = new Set<string>();
  CARRIERS.forEach((c) => { if (c.states.includes(state) && c.lobs.some((l) => LOB_COVERAGES[l.code]?.includes(code))) names.add(c.name); });
  PLACEMENT_PRODUCTS.forEach((p) => {
    const states = CARRIERS.find((c) => c.name === p.carrier)?.states ?? (p.carrier === EXAMPLE_INSURER ? ['TX'] : []);
    if (states.includes(state) && p.coverageCodes.includes(code)) names.add(p.carrier);
  });
  MARKET_PRODUCTS.forEach((p) => { if (p.states.includes(state) && p.coverages.some((c) => MARKET_CODES[c.code] === code)) names.add(p.carrier); });
  // The catalogs spell some carriers two ways; show each once
  return [...new Map([...names].map((name) => [key(name), name])).values()];
}

/** Existing Veridex carriers that can each provide every one of these coverages in this state. */
export function veridexCarriersForAll(coverages: string[], state: string): string[] {
  const [first, ...rest] = coverages.map((code) => veridexCarriersFor(code, state));
  return (first || []).filter((name) => rest.every((names) => names.some((other) => key(other) === key(name))));
}

// Made-up demo records; they can be edited or deleted like any other
const DEMO_CARRIERS: ExternalCarrier[] = [
  { id: 'EXT-DEMO-4', lobs: [{ code: 'TRUCK', name: 'Trucking', rules: [{ id: 'R3', name: '5-year incurred loss ratio', op: 'lte', limit: 55, unit: 'pct', guardrail: 10 }, { id: 'R5', name: 'Years in business', op: 'gte', limit: 2, unit: 'yrs', guardrail: null }, { id: 'R6', name: 'Highest driver MVR points', op: 'lte', limit: 6, unit: 'pts', guardrail: null }] }, { code: 'AUTOB', name: 'Commercial Auto', rules: [{ id: 'R3', name: '5-year incurred loss ratio', op: 'lte', limit: 50, unit: 'pct', guardrail: 5 }, { id: 'R5', name: 'Years in business', op: 'gte', limit: 2, unit: 'yrs', guardrail: null }] }], name: 'Ironhorse Trucking Specialty', naic: '99904', rating: 'A-', basis: 'Non-admitted (E&S)', status: 'Active', states: ['TX', 'OK', 'LA', 'CA', 'IL', 'OH'], coverages: ['NON_TRUCKING_LIABILITY', 'TRAILER_INTERCHANGE', 'TOWING_STORAGE', 'RENTAL_REIMBURSEMENT'], contact: 'Dana Whitfield', email: 'submissions@ironhorse.example.com', phone: '(555) 010-2140', notes: 'Sample carrier. Needs a vehicle schedule and lease agreements.', createdBy: 'Sample data', updatedAt: '2026-12-08T09:00:00' },
  { id: 'EXT-DEMO-5', lobs: [{ code: 'TRUCK', name: 'Trucking', rules: [{ id: 'R3', name: '5-year incurred loss ratio', op: 'lte', limit: 45, unit: 'pct', guardrail: 8 }, { id: 'R5', name: 'Years in business', op: 'gte', limit: 3, unit: 'yrs', guardrail: null }, { id: 'R6', name: 'Highest driver MVR points', op: 'lte', limit: 5, unit: 'pts', guardrail: null }] }], name: 'ColdChain Cargo Underwriters', naic: '99905', rating: 'A', basis: 'Non-admitted (E&S)', status: 'Active', states: ['TX', 'CA', 'FL', 'WA', 'CO', 'IL'], coverages: ['REEFER_BREAKDOWN', 'CONTINGENT_CARGO', 'POLLUTION'], contact: 'Chris Okafor', email: 'quotes@coldchain.example.com', phone: '(555) 010-3385', notes: 'Sample carrier. Asks for reefer maintenance records and commodity list.', createdBy: 'Sample data', updatedAt: '2026-12-08T09:00:00' },
  { id: 'EXT-DEMO-6', lobs: [{ code: 'AUTOB', name: 'Commercial Auto', rules: [{ id: 'R3', name: '5-year incurred loss ratio', op: 'lte', limit: 45, unit: 'pct', guardrail: null }, { id: 'R5', name: 'Years in business', op: 'gte', limit: 3, unit: 'yrs', guardrail: null }, { id: 'R6', name: 'Highest driver MVR points', op: 'lte', limit: 5, unit: 'pts', guardrail: null }] }], name: 'Highway Guard Insurance', naic: '99906', rating: 'A-', basis: 'Admitted', status: 'Active', states: ['TX', 'CA', 'IL', 'OH', 'CO', 'WA', 'FL'], coverages: ['OCCUPATIONAL_ACCIDENT', 'HIRED_NON_OWNED_AUTO', 'MEDICAL_PAYMENTS', 'UMBRELLA'], contact: 'Priya Nair', email: 'newbusiness@highwayguard.example.com', phone: '(555) 010-4472', notes: 'Sample carrier. Needs a driver list with MVRs.', createdBy: 'Sample data', updatedAt: '2026-12-08T09:00:00' }
];

const STORE_KEY = 'veridex.externalCarriers.v3';
const OLD_STORE_KEYS = ['veridex.externalCarriers.v2', 'veridex.externalCarriers.v1'];

// Records saved before rules existed
const complete = (c: ExternalCarrier): ExternalCarrier => {
  const demo = DEMO_CARRIERS.find((d) => d.id === c.id);
  return { ...c, lobs: c.lobs ?? demo?.lobs ?? [] };
};

export function useExternalCarriers() {
  const [carriers, setCarriers] = useState<ExternalCarrier[]>(() => {
    try {
      const read = (key: string) => JSON.parse(window.localStorage.getItem(key) || 'null');
      const saved = read(STORE_KEY);
      if (Array.isArray(saved)) return saved.map(complete);
      // First visit: demo records, plus carriers the user had added themselves
      const old = OLD_STORE_KEYS.map(read).find(Array.isArray) || [];
      return [...DEMO_CARRIERS, ...old.filter((c: ExternalCarrier) => !c.id.startsWith('EXT-DEMO-')).map(complete)];
    } catch {
      return DEMO_CARRIERS;
    }
  });
  useEffect(() => {
    try { window.localStorage.setItem(STORE_KEY, JSON.stringify(carriers)); } catch { /* storage unavailable */ }
  }, [carriers]);
  return [carriers, setCarriers] as const;
}

// "Acme Insurance Co." and "ACME insurance company" are the same carrier
const key = (name: string) => name.toLowerCase().replace(/\b(insurance|company|co|corporation|corp|group|inc|llc|ltd)\b/g, '').replace(/[^a-z0-9]/g, '');

const duplicateOf = (list: ExternalCarrier[], draft: ExternalCarrier) =>
  list.find((c) => c.id !== draft.id && (key(c.name) === key(draft.name) || (draft.naic && c.naic === draft.naic)));

const blank = (): ExternalCarrier => ({ id: '', name: '', naic: '', rating: 'NR', lobs: [], basis: 'Non-admitted (E&S)', status: 'Active', states: [], coverages: [], contact: '', email: '', phone: '', notes: '', createdBy: '', updatedAt: '' });

const btn = 'rounded-lg border border-[#DCD4CC] bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:border-[#9A3412] disabled:cursor-not-allowed disabled:opacity-40';
const primary = 'rounded-lg bg-[#9A3412] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#7C2D12] disabled:cursor-not-allowed disabled:opacity-40';
const iconBtn = 'rounded-lg p-1.5 text-stone-500 hover:bg-[#F3EFEA] hover:text-[#9A3412] disabled:cursor-not-allowed disabled:opacity-30';
const input = 'mt-1 w-full rounded-lg border border-[#DCD4CC] bg-white px-3 py-2 text-xs font-normal outline-none focus:border-[#9A3412] focus:ring-2 focus:ring-[#9A3412]/15';

function Dialog({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-black/45 p-4">
      <div role="dialog" aria-modal="true" aria-label={title} className={`mt-8 w-full ${wide ? 'max-w-2xl' : 'max-w-md'} rounded-2xl border border-[#EAE4DE] bg-white text-xs shadow-2xl`}>
        <div className="flex items-center justify-between border-b border-[#EAE4DE] bg-[#FAF8F6] px-5 py-3">
          <h2 className="text-base font-bold text-[#1E1B18]">{title}</h2>
          <button type="button" aria-label="Close" onClick={onClose} className={iconBtn}><X className="h-4 w-4" /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

function CarrierForm({ initial, carriers, onSave, onClose, onUseExisting }: {
  initial: ExternalCarrier;
  carriers: ExternalCarrier[];
  onSave: (carrier: ExternalCarrier) => void;
  onClose: () => void;
  onUseExisting?: (carrier: ExternalCarrier) => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [states, setStates] = useState(initial.states.join(', '));
  const [error, setError] = useState('');
  const [rules, setRules] = useState(() => initial.lobs.flatMap((l) => l.rules.map((r) => ({ lob: l.code, rule: r.id, limit: String(r.limit), guardrail: r.guardrail === null ? '' : String(r.guardrail) }))));
  const setRule = (index: number, patch: Partial<(typeof rules)[number]>) => { setRules((list) => list.map((r, i) => (i === index ? { ...r, ...patch } : r))); setError(''); };
  // A new row starts on a rule the line does not have yet
  const addRule = () => setRules((list) => {
    const lob = list.length ? list[list.length - 1].lob : 'TRUCK';
    const unused = RULE_TYPES.find((t) => !list.some((r) => r.lob === lob && r.rule === t.id));
    return [...list, { lob, rule: (unused ?? RULE_TYPES[0]).id, limit: '', guardrail: '' }];
  });
  const set = (patch: Partial<ExternalCarrier>) => { setDraft((d) => ({ ...d, ...patch })); setError(''); };
  const existing = draft.name.trim() ? duplicateOf(carriers, draft) : undefined;

  const save = () => {
    const list = [...new Set(states.toUpperCase().split(/[,\s]+/).filter(Boolean))];
    if (!draft.name.trim()) return setError('Carrier name is required.');
    if (CARRIERS.some((c) => key(c.name) === key(draft.name))) return setError('This is already a Veridex carrier.');
    if (existing) return setError(`${existing.name} is already saved. Use that record instead.`);
    if (draft.naic && !/^\d{5}$/.test(draft.naic)) return setError('NAIC code must be 5 digits.');
    if (!list.length || list.some((s) => !/^[A-Z]{2}$/.test(s))) return setError('Enter states as two-letter codes, for example TX, OK.');
    if (!draft.coverages.length) return setError('Select at least one coverage.');
    if (draft.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email)) return setError('Enter a valid email address.');
    if (rules.some((r) => !(Number(r.limit) > 0))) return setError('Every rule needs a limit above 0.');
    if (rules.some((r) => r.guardrail !== '' && !(Number(r.guardrail) >= 0 && Number(r.guardrail) <= 100))) return setError('Guardrail must be between 0 and 100 %, or empty for a hard limit.');
    if (new Set(rules.map((r) => `${r.lob}|${r.rule}`)).size !== rules.length) return setError('The same rule is listed twice for one line of business.');
    const lobs: Lob[] = [...new Set(rules.map((r) => r.lob))].map((code) => ({
      code,
      name: LOB_NAMES[code] || code,
      rules: rules.filter((r) => r.lob === code).map((r) => ({ ...RULE_TYPES.find((t) => t.id === r.rule)!, limit: Number(r.limit), guardrail: Number(r.guardrail) > 0 ? Number(r.guardrail) : null }))
    }));
    onSave({ ...draft, name: draft.name.trim(), states: list, lobs });
  };

  return (
    <Dialog title={draft.id ? 'Edit external carrier' : 'Add external carrier'} onClose={onClose} wide>
      <div className="grid grid-cols-1 gap-3 font-semibold text-stone-700 sm:grid-cols-2">
        <label className="sm:col-span-2">Carrier name *<input autoFocus className={input} value={draft.name} onChange={(e) => set({ name: e.target.value })} /></label>
        {existing && (
          <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 font-normal text-amber-900 sm:col-span-2">
            <span><b>{existing.name}</b> is already saved.</span>
            {onUseExisting && <button type="button" className={btn} onClick={() => onUseExisting(existing)}>Use this carrier</button>}
          </div>
        )}
        <label>NAIC code<input className={input} value={draft.naic} onChange={(e) => set({ naic: e.target.value.trim() })} /></label>
        <label>AM Best rating<select className={input} value={AM_BEST_SCALE.includes(draft.rating) ? draft.rating : 'NR'} onChange={(e) => set({ rating: e.target.value })}>{AM_BEST_SCALE.map((r) => <option key={r} value={r}>{r} · {strength(r)}</option>)}</select></label>
        <label>Basis<select className={input} value={draft.basis} onChange={(e) => set({ basis: e.target.value as ExternalCarrier['basis'] })}><option>Admitted</option><option>Non-admitted (E&amp;S)</option></select></label>
        <label>Status<select className={input} value={draft.status} onChange={(e) => set({ status: e.target.value as ExternalCarrier['status'] })}><option>Active</option><option>Inactive</option></select></label>
        <label className="sm:col-span-2">States (two-letter codes) *<input className={input} value={states} onChange={(e) => { setStates(e.target.value); setError(''); }} placeholder="TX, OK, LA" /></label>
        <fieldset className="sm:col-span-2">
          <legend>Coverages offered *</legend>
          {COVERAGE_GROUPS.map((group) => (
            <div key={group.name} className="mt-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-stone-500">{group.name}</div>
              <div className="mt-1 grid grid-cols-2 gap-1.5 font-normal sm:grid-cols-3">
                {Object.entries(group.items).map(([code, name]) => (
                  <label key={code} className="flex items-center gap-1.5">
                    <input type="checkbox" className="accent-[#9A3412]" checked={draft.coverages.includes(code)} onChange={(e) => set({ coverages: e.target.checked ? [...draft.coverages, code] : draft.coverages.filter((x) => x !== code) })} />
                    {name}
                  </label>
                ))}
              </div>
            </div>
          ))}
        </fieldset>
        <fieldset className="sm:col-span-2">
          <legend>Underwriting rules and guardrails</legend>
          <p className="mt-0.5 font-normal text-stone-500">Guardrail is the tolerance in % of the limit. Leave it empty for a hard limit.</p>
          <div className="mt-2 space-y-2 font-normal">
            {rules.map((r, i) => (
              <div key={i} className="grid grid-cols-2 gap-2 rounded-lg border border-[#EAE4DE] p-2 sm:grid-cols-[1.2fr_1.5fr_1fr_1fr_auto] sm:items-end">
                <label>Line<select aria-label={`Rule ${i + 1} line`} className={input} value={r.lob} onChange={(e) => setRule(i, { lob: e.target.value })}>{Object.entries(LOB_NAMES).map(([code, name]) => <option key={code} value={code}>{name}</option>)}</select></label>
                <label>Rule<select aria-label={`Rule ${i + 1} type`} className={input} value={r.rule} onChange={(e) => setRule(i, { rule: e.target.value })}>{RULE_TYPES.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.op === 'lte' ? 'max' : 'min'})</option>)}</select></label>
                <label>Limit<input aria-label={`Rule ${i + 1} limit`} type="number" min="0" step="any" className={input} value={r.limit} onChange={(e) => setRule(i, { limit: e.target.value })} /></label>
                <label>Guardrail ±%<input aria-label={`Rule ${i + 1} guardrail`} type="number" min="0" max="100" step="any" className={input} value={r.guardrail} onChange={(e) => setRule(i, { guardrail: e.target.value })} /></label>
                <button type="button" aria-label={`Remove rule ${i + 1}`} className={iconBtn} onClick={() => setRules((list) => list.filter((_, x) => x !== i))}><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
            <button type="button" className={`${btn} inline-flex items-center gap-1`} onClick={addRule}><Plus className="h-3.5 w-3.5" />Add rule</button>
          </div>
        </fieldset>
        <label>Contact person<input className={input} value={draft.contact} onChange={(e) => set({ contact: e.target.value })} /></label>
        <label>Email<input type="email" className={input} value={draft.email} onChange={(e) => set({ email: e.target.value.trim() })} /></label>
        <label>Phone<input className={input} value={draft.phone} onChange={(e) => set({ phone: e.target.value })} /></label>
        <label className="sm:col-span-2">Notes<textarea rows={2} className={input} value={draft.notes} onChange={(e) => set({ notes: e.target.value })} /></label>
      </div>
      {error && <p role="alert" className="mt-3 font-semibold text-red-700">{error}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" className={btn} onClick={onClose}>Cancel</button>
        <button type="button" className={primary} onClick={save}>{draft.id ? 'Save changes' : 'Add carrier'}</button>
      </div>
    </Dialog>
  );
}

const stamp = (carrier: ExternalCarrier, userName: string): ExternalCarrier => ({
  ...carrier,
  id: carrier.id || `EXT-${Date.now().toString(36).toUpperCase()}`,
  createdBy: carrier.createdBy || userName,
  updatedAt: new Date().toISOString()
});

const upsert = (list: ExternalCarrier[], carrier: ExternalCarrier) =>
  list.some((c) => c.id === carrier.id) ? list.map((c) => (c.id === carrier.id ? carrier : c)) : [...list, carrier];

const links = (c: any): ExternalPlacementLink[] => c.externalPlacements || [];

// ---------------------------------------------------------------------------
// Carriers & guardrails tab
// ---------------------------------------------------------------------------
export function ExternalCarrierManager({ carriers, setCarriers, cases, access, userName, showToast }: {
  carriers: ExternalCarrier[];
  setCarriers: React.Dispatch<React.SetStateAction<ExternalCarrier[]>>;
  cases: any[];
  access: ExternalCarrierAccess;
  userName: string;
  showToast: (message: string, type?: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [coverage, setCoverage] = useState('all');
  const [guardrail, setGuardrail] = useState('all');
  const [openId, setOpenId] = useState('');
  const [editing, setEditing] = useState<ExternalCarrier | null>(null);
  const [viewing, setViewing] = useState<ExternalCarrier | null>(null);
  const [deleting, setDeleting] = useState<ExternalCarrier | null>(null);
  const usedOn = (id: string) => cases.flatMap((c) => links(c).filter((l) => l.carrierId === id).map((l) => ({ caseId: c.id, insured: c.insuredName, coverage: l.coverage, premium: l.premium })));
  const q = search.trim().toLowerCase();
  const visible = carriers.filter((c) => (!q || `${c.name} ${c.naic}`.toLowerCase().includes(q)) && (coverage === 'all' || c.coverages.includes(coverage)) && (guardrail === 'all' || c.lobs.some(hasGuardrail) === (guardrail === 'offered')))
    .sort((a, b) => ratingRank(a.rating) - ratingRank(b.rating));

  return (
    <section aria-labelledby="external-carriers-title" className="mt-5 rounded-2xl border border-stone-200 bg-white p-6 text-xs shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="external-carriers-title" className="text-xl font-bold text-stone-900">External carriers</h2>
          <p className="mt-1 text-sm text-stone-500">Carriers outside Veridex, for coverage that no Veridex carrier offers in the insured's state.</p>
        </div>
        <button type="button" className={`${primary} inline-flex items-center gap-1.5`} disabled={!access.add} title={access.add ? undefined : 'Your role cannot add external carriers'} onClick={() => setEditing(blank())}>
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />Add external carrier
        </button>
      </div>

      {!access.view ? (
        <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">Your role does not have permission to view external carriers.</p>
      ) : (
        <>
          {!(access.add && access.edit && access.delete) && <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-amber-900">Your role can view{access.add ? ', add' : ''}{access.edit ? ', edit' : ''}{access.delete ? ', delete' : ''}. Other actions are turned off.</p>}
          <div className="my-4 flex flex-wrap gap-2">
            <input type="search" aria-label="Search external carriers" placeholder="Search name or NAIC" value={search} onChange={(e) => setSearch(e.target.value)} className="min-w-40 flex-1 rounded-lg border border-stone-300 px-3 py-2 text-sm" />
            <select aria-label="Coverage" value={coverage} onChange={(e) => setCoverage(e.target.value)} className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm">
              <option value="all">All coverages</option>
              {COVERAGE_GROUPS.map((group) => <optgroup key={group.name} label={group.name}>{Object.entries(group.items).map(([code, name]) => <option key={code} value={code}>{name}</option>)}</optgroup>)}
            </select>
            <select aria-label="External guardrail" value={guardrail} onChange={(e) => setGuardrail(e.target.value)} className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm">
              <option value="all">Any guardrail status</option>
              <option value="offered">Guardrail offered</option>
              <option value="none">No guardrail offered</option>
            </select>
          </div>
          {visible.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#DCD4CC] py-8 text-center text-sm text-stone-500">{carriers.length ? 'No external carriers match these filters.' : 'No external carriers saved yet.'}</p>
          ) : (
            <div className={TABLE.wrap}>
              <table className={TABLE.table}>
                <thead className={TABLE.head}>
                  <tr>{['Carrier', 'AM Best', 'Coverages', 'States', 'Guardrails', 'Status', 'Actions'].map((h) => <th key={h} scope="col" className={`${TABLE.th} ${h === 'Actions' ? 'text-right' : ''}`}>{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {visible.map((c) => {
                    const uses = usedOn(c.id);
                    const open = openId === c.id;
                    return (
                      <React.Fragment key={c.id}>
                        <tr className={TABLE.row}>
                          <td className={TABLE.td}><span className="block font-bold text-[#1E1B18]">{c.name}</span><span className="block text-stone-500">{c.naic ? `NAIC ${c.naic}` : 'No NAIC code'} · {c.basis}</span>{uses.length > 0 && <span className="block text-violet-800">Used on {uses.length} coverage{uses.length > 1 ? 's' : ''}</span>}</td>
                          <td className={TABLE.td}><RatingBadge rating={c.rating} /></td>
                          <td className={`max-w-[220px] ${TABLE.td}`}><span className="flex flex-wrap gap-1">{c.coverages.map((x) => <span key={x} className={TABLE.chip}>{coverageName(x)}</span>)}</span></td>
                          <td className={TABLE.td}>{c.states.join(', ')}</td>
                          <td className={TABLE.td}><GuardrailSummary lobs={c.lobs} /></td>
                          <td className={TABLE.td}><span className={`rounded px-1.5 py-0.5 font-semibold ${c.status === 'Active' ? 'bg-emerald-50 text-emerald-800' : 'bg-stone-100 text-stone-600'}`}>{c.status}</span></td>
                          <td className={`whitespace-nowrap text-right ${TABLE.td}`}>
                            <button type="button" aria-expanded={open} aria-label={`${open ? 'Hide' : 'View'} guardrails for ${c.name}`} className={btn} onClick={() => setOpenId(open ? '' : c.id)}>{open ? 'Hide rules' : 'View rules'}</button>
                            <span className="mt-1 flex justify-end">
                              <button type="button" className={iconBtn} aria-label={`View ${c.name}`} title="View" onClick={() => setViewing(c)}><Eye className="h-4 w-4" /></button>
                              <button type="button" className={iconBtn} aria-label={`Edit ${c.name}`} title={access.edit ? 'Edit' : 'Your role cannot edit'} disabled={!access.edit} onClick={() => setEditing(c)}><Pencil className="h-4 w-4" /></button>
                              <button type="button" className={iconBtn} aria-label={`Delete ${c.name}`} title={access.delete ? 'Delete' : 'Your role cannot delete'} disabled={!access.delete} onClick={() => setDeleting(c)}><Trash2 className="h-4 w-4" /></button>
                            </span>
                          </td>
                        </tr>
                        {open && <tr><td colSpan={7} className="bg-white p-0">{c.lobs.length ? c.lobs.map((l) => <LobRow key={l.code} lob={l} />) : <p className="px-4 py-3 text-stone-500">No rules recorded. {access.edit ? 'Use Edit to add rules and guardrails.' : ''}</p>}</td></tr>}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {editing && (
        <CarrierForm
          initial={editing}
          carriers={carriers}
          onClose={() => setEditing(null)}
          onSave={(carrier) => {
            if (editing.id ? !access.edit : !access.add) return;
            setCarriers((list) => upsert(list, stamp(carrier, userName)));
            showToast(`${carrier.name} ${editing.id ? 'updated' : 'added'}.`);
            setEditing(null);
          }}
        />
      )}

      {viewing && (
        <Dialog title={viewing.name} onClose={() => setViewing(null)}>
          <dl className="space-y-1.5">
            {[['NAIC code', viewing.naic], ['AM Best rating', `${viewing.rating || 'NR'} · ${strength(viewing.rating)}`], ['Basis', viewing.basis], ['Status', viewing.status], ['States', viewing.states.join(', ')], ['Coverages', viewing.coverages.map(coverageName).join(', ')], ['Contact', viewing.contact], ['Email', viewing.email], ['Phone', viewing.phone], ['Notes', viewing.notes], ['Added by', viewing.createdBy], ['Last updated', new Date(viewing.updatedAt).toLocaleString('en-US')]].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 border-b border-[#F0EBE6] py-1"><dt className="text-stone-500">{k}</dt><dd className="text-right font-semibold">{v || '—'}</dd></div>
            ))}
          </dl>
          <h3 className="mt-3 font-bold">Used on cases</h3>
          {usedOn(viewing.id).length === 0 ? <p className="mt-1 text-stone-500">Not used yet.</p> : <ul className="mt-1 list-disc pl-5">{usedOn(viewing.id).map((u) => <li key={`${u.caseId}-${u.coverage}`}>{u.caseId} · {u.insured} · {coverageName(u.coverage)}{u.premium || u.premium === 0 ? ` · quoted ${money(u.premium)}` : ''}</li>)}</ul>}
        </Dialog>
      )}

      {deleting && (
        <Dialog title="Delete external carrier" onClose={() => setDeleting(null)}>
          {usedOn(deleting.id).length ? (
            <p className="text-sm text-stone-700"><b>{deleting.name}</b> is used on {usedOn(deleting.id).map((u) => u.caseId).join(', ')}, so it cannot be deleted. Edit it and set the status to Inactive to stop new use.</p>
          ) : (
            <p className="text-sm text-stone-700">Delete <b>{deleting.name}</b>? This cannot be undone.</p>
          )}
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" className={btn} onClick={() => setDeleting(null)}>{usedOn(deleting.id).length ? 'Close' : 'Cancel'}</button>
            {!usedOn(deleting.id).length && <button type="button" className="rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800" onClick={() => { if (!access.delete) return; setCarriers((list) => list.filter((c) => c.id !== deleting.id)); showToast(`${deleting.name} deleted.`); setDeleting(null); }}>Delete carrier</button>}
          </div>
        </Dialog>
      )}
    </section>
  );
}

/** Nothing is shown as a premium until the carrier's quote has been recorded. */
function QuotedPremium({ coverage, premium, locked, onSave }: { coverage: string; premium?: number | null; locked: boolean; onSave: (value: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const received = typeof premium === 'number';
  if (draft === null) {
    return (
      <span className="flex items-center gap-2">
        {received ? <span className="font-semibold text-[#1E1B18]">Quoted premium {money(premium)}</span> : <span className="text-stone-500">Quote not received</span>}
        {!locked && <button type="button" className={btn} onClick={() => setDraft(received ? String(premium) : '')}>{received ? 'Edit quote' : 'Record quote'}</button>}
      </span>
    );
  }
  const valid = Number(draft) > 0;
  return (
    <span className="flex items-center gap-1.5 text-stone-600">
      Quoted premium $
      <input autoFocus type="number" min="0" aria-label={`Quoted premium for ${coverage}`} value={draft} onChange={(e) => setDraft(e.target.value)} className="w-28 rounded-lg border border-[#DCD4CC] bg-white px-2 py-1" />
      <button type="button" className={primary} disabled={!valid} onClick={() => { onSave(Number(draft)); setDraft(null); }}>Save</button>
      <button type="button" className={btn} onClick={() => setDraft(null)}>Cancel</button>
    </span>
  );
}

// ---------------------------------------------------------------------------
// Inside a case: requested coverages and external placement
// ---------------------------------------------------------------------------
const wanted = (code: string) => (code === 'CARGO' ? 'MOTOR_TRUCK_CARGO' : code);
/** An external carrier qualifies only when it offers every requested coverage in the state. */
export const missingCoverages = (carrier: ExternalCarrier, coverages: string[]) => coverages.filter((code) => !carrier.coverages.includes(wanted(code)));
export const meetsAll = (carrier: ExternalCarrier, coverages: string[], state: string) =>
  carrier.status === 'Active' && carrier.states.includes(state) && coverages.length > 0 && missingCoverages(carrier, coverages).length === 0;

export function ExternalCoveragePanel({ caseItem, requested, updateCase, carriers, setCarriers, access, userName, showToast }: {
  caseItem: any;
  requested: string[];
  updateCase: (updater: (c: any) => any) => void;
  carriers: ExternalCarrier[];
  setCarriers: React.Dispatch<React.SetStateAction<ExternalCarrier[]>>;
  access: ExternalCarrierAccess;
  userName: string;
  showToast: (message: string, type?: string) => void;
}) {
  const [adding, setAdding] = useState<ExternalCarrier | null>(null);
  const state: string = caseItem.insured?.proposedState || '';
  const extra: string[] = caseItem.additionalCoverages || [];
  const all = [...new Set([...requested, ...extra])];
  const bound = caseItem.decision === 'Bind';
  const rows = all.map((code) => ({ code, veridex: veridexCarriersFor(code, state), link: links(caseItem).find((l) => l.coverage === code) }));
  // External carriers are offered only when no single existing carrier meets the whole requirement
  const fullCarriers = veridexCarriersForAll(all, state);
  const needsExternal = all.length > 0 && fullCarriers.length === 0;

  const log = (c: any, text: string) => (c.ws ? { ...c, ws: { ...c.ws, activity: [...(c.ws.activity || []), { at: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }), who: userName, text }] } } : c);
  /** One carrier takes the whole requirement. */
  const place = (carrier: ExternalCarrier) => {
    const subject = `Quotation request – ${caseItem.insuredName} [${caseItem.id}]`;
    const first = userName.split(' ')[0];
    const request: AgencyEmail = {
      id: `MSG-${Date.now()}`, agencyId: carrier.id, sender: 'Underwriter', author: `${userName} (Ridgeline)`, to: carrier.email || carrier.name, timestamp: emailTime(), subject,
      text: `Hi ${carrier.contact.split(' ')[0] || 'team'},\n\nPlease confirm you can provide these coverages for ${caseItem.insuredName} in ${state}, and send your quotation:\n\n${all.map((code) => `- ${coverageName(code)}`).join('\n')}\n\nThanks,\n${userName}`
    };
    updateCase((c) => log({ ...c, agencyEmails: [...(c.agencyEmails || []), request], awaitingAgency: request.id, externalPlacements: all.map((coverage) => ({ coverage, carrierId: carrier.id, by: userName, at: new Date().toISOString(), premium: links(c).find((l) => l.coverage === coverage && l.carrierId === carrier.id)?.premium })) }, `Placed ${all.map(coverageName).join(', ')} with external carrier ${carrier.name} and emailed them`));
    showToast(`Email sent to ${carrier.name}.`);

    // Made-up reply, delivered only if this request is still the one waiting
    window.setTimeout(() => {
      const total = all.reduce((sum, code) => sum + demoPremium(code), 0);
      const reply: AgencyEmail = {
        id: `MSG-${Date.now()}`, agencyId: carrier.id, sender: 'Agency', author: carrier.name, from: carrier.email || carrier.name, timestamp: emailTime(), subject: `RE: ${subject}`, attachment: 'Quotation.pdf',
        text: `Hi ${first},\n\nWe can provide all the coverages you listed. Our quotation is attached:\n\n${all.map((code) => `- ${coverageName(code)}: ${money(demoPremium(code))}`).join('\n')}\n\nTotal premium ${money(total)}.\n\nRegards,\n${carrier.contact || carrier.name}`
      };
      updateCase((c) => (c.awaitingAgency !== request.id ? c : log({ ...c, agencyEmails: [...(c.agencyEmails || []), reply], awaitingAgency: undefined, externalPlacements: links(c).map((l) => (l.carrierId === carrier.id ? { ...l, premium: demoPremium(l.coverage) } : l)) }, `${carrier.name} replied with a quotation of ${money(total)}`)));
      showToast(`${carrier.name} replied.`);
    }, REPLY_DELAY_MS);
  };
  const savePremium = (coverage: string, premium: number) => {
    updateCase((c) => log({ ...c, externalPlacements: links(c).map((l) => (l.coverage === coverage ? { ...l, premium } : l)) }, `Recorded quote for ${coverageName(coverage)}: ${money(premium)}`));
    showToast(`Quote of ${money(premium)} recorded.`);
  };
  const unplace = () => updateCase((c) => log({ ...c, externalPlacements: [], awaitingAgency: undefined }, 'Removed the external carrier'));

  const placedLink = links(caseItem)[0];
  const placed = placedLink && carriers.find((c) => c.id === placedLink.carrierId);
  const placedFits = Boolean(placed && meetsAll(placed, all, state) && rows.every((r) => r.link));
  const options = carriers.filter((c) => meetsAll(c, all, state)).sort((a, b) => ratingRank(a.rating) - ratingRank(b.rating));
  const choosing = needsExternal && !placedFits;

  const addCoverage = !bound && (
        <label className="mt-3 flex flex-wrap items-center gap-2 text-stone-600">
          Insured asked for another coverage:
          <select value="" onChange={(e) => { const code = e.target.value; if (code) updateCase((c) => log({ ...c, additionalCoverages: [...(c.additionalCoverages || []), code] }, `Added requested coverage: ${coverageName(code)}`)); }} className="rounded-lg border border-[#DCD4CC] bg-white px-2 py-1.5">
            <option value="">Add coverage</option>
            {COVERAGE_GROUPS.map((group) => <optgroup key={group.name} label={group.name}>{Object.entries(group.items).filter(([code]) => !all.includes(code)).map(([code, name]) => <option key={code} value={code}>{name}</option>)}</optgroup>)}
          </select>
        </label>
  );

  // An existing carrier covers everything: no External Carriers option
  if (!needsExternal && !links(caseItem).length) {
    const added = extra.filter((code) => !requested.includes(code));
    if (bound) return null;
    return (
      <div aria-label="Requested coverage" className="flex flex-wrap items-center gap-2 text-xs">
        {addCoverage}
        {added.map((code) => (
          <span key={code} className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-[#EAE4DE] bg-white px-2 py-1 font-semibold text-stone-700">
            {coverageName(code)}
            <button type="button" aria-label={`Remove ${coverageName(code)}`} className="text-stone-400 hover:text-red-700" onClick={() => updateCase((c) => ({ ...c, additionalCoverages: (c.additionalCoverages || []).filter((x: string) => x !== code) }))}><X className="h-3 w-3" /></button>
          </span>
        ))}
        {all.length > 0 && <span className="mt-3 text-stone-500">{fullCarriers.join(', ')} can provide all requested coverages.</span>}
      </div>
    );
  }

  return (
    <section aria-label="Coverage availability and external carriers" className="rounded-xl border border-[#EAE4DE] bg-white p-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-[#1E1B18]">Coverage availability and external carriers</h3>
          <p className="text-stone-500">Insured's state: {state || 'not provided'}. {needsExternal ? 'No existing carrier can provide all the requested coverages, so choose one external carrier that provides all of them.' : `${fullCarriers.join(', ')} can now provide all requested coverages.`}</p>
        </div>
        {choosing && <span className="rounded-full bg-amber-50 px-2 py-1 font-semibold text-amber-800">No carrier selected</span>}
      </div>

      <ul className="mt-3 divide-y divide-[#F0EBE6] rounded-lg border border-[#EAE4DE]">
        {rows.map(({ code, veridex, link }) => (
          <li key={code} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
            <span className="min-w-[180px]">
              <span className="font-semibold text-[#1E1B18]">{coverageName(code)}</span>
              {extra.includes(code) && !requested.includes(code) && !bound && (
                <button type="button" className="ml-2 text-[11px] text-stone-400 underline hover:text-red-700" onClick={() => updateCase((c) => ({ ...c, additionalCoverages: (c.additionalCoverages || []).filter((x: string) => x !== code), externalPlacements: links(c).filter((l) => l.coverage !== code) }))}>Remove</button>
              )}
            </span>
            <span className="flex flex-wrap items-center justify-end gap-2">
              {veridex.length
                ? <span className="rounded bg-emerald-50 px-2 py-1 font-semibold text-emerald-800">Veridex: {veridex.map((name) => `${name} (${veridexRating(name)})`).join(', ')}</span>
                : <span className="font-semibold text-amber-800">No Veridex carrier in {state || 'this state'}</span>}
              {link && (
                <>
                  <span className="rounded bg-violet-50 px-2 py-1 font-semibold text-violet-800">External: {placed?.name || 'Carrier not found'}</span>
                  <QuotedPremium coverage={coverageName(code)} premium={link.premium} locked={bound || !access.view} onSave={(value) => savePremium(code, value)} />
                </>
              )}
            </span>
          </li>
        ))}
        {rows.length === 0 && <li className="px-3 py-2 text-stone-500">No requested coverage recorded.</li>}
      </ul>

      {placed && (
        <div className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 ${placedFits ? 'border-violet-200 bg-violet-50 text-violet-900' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>
          <span className="flex flex-wrap items-center gap-2">
            <b>{placed.name}</b><RatingBadge rating={placed.rating} />
            {placedFits
              ? <span>provides all requested coverages{placed.email && ` · ${placed.email}`}</span>
              : <span>does not provide every requested coverage{missingCoverages(placed, all).length > 0 && `: ${missingCoverages(placed, all).map(coverageName).join(', ')}`}. Choose a carrier that does.</span>}
          </span>
          {!bound && <button type="button" className={btn} disabled={!access.view} onClick={unplace}>Remove carrier</button>}
        </div>
      )}

      {placed && (caseItem.agencyEmails || []).some((m: AgencyEmail) => m.agencyId === placed.id) && (
        <div className="mt-3">
          <AgencyThread emails={(caseItem.agencyEmails || []).filter((m: AgencyEmail) => m.agencyId === placed.id)} waitingFor={caseItem.awaitingAgency ? placed.name : undefined} />
        </div>
      )}

      {choosing && (
        <div className="mt-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h4 className="font-bold text-[#1E1B18]">External carriers that provide every requested coverage</h4>
            <button type="button" className={btn} disabled={!access.add || bound} title={access.add ? undefined : 'Your role cannot add external carriers'} onClick={() => setAdding({ ...blank(), coverages: all.map(wanted), states: state ? [state] : [] })}>Add new carrier</button>
          </div>
          {!access.view ? (
            <p className="text-stone-500">Your role cannot view external carriers.</p>
          ) : options.length === 0 ? (
            <p className="rounded-lg border border-dashed border-[#DCD4CC] px-3 py-3 text-stone-500">No saved carrier provides all of these coverages in {state || 'this state'}.</p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-[#EAE4DE]">
              <table aria-label="Compare external carriers" className="w-full border-collapse text-left">
                <thead className="bg-stone-50 text-[10px] font-bold uppercase text-stone-500">
                  <tr>{['External carrier', 'AM Best', 'Basis', 'States', 'Guardrails', 'Notes', ''].map((h, i) => <th key={i} scope="col" className="px-2.5 py-1.5">{h}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-[#F0EBE6]">
                  {options.map((c) => (
                    <tr key={c.id} className="align-top">
                      <td className="px-2.5 py-2"><span className="block font-semibold text-[#1E1B18]">{c.name}</span><span className="text-stone-500">{c.email || c.contact}</span></td>
                      <td className="px-2.5 py-2"><RatingBadge rating={c.rating} />{belowMinimum(c.rating) && <span className="mt-1 block text-amber-800">Below {MINIMUM_RATING}</span>}</td>
                      <td className="px-2.5 py-2">{c.basis}</td>
                      <td className="px-2.5 py-2">{c.states.join(', ')}</td>
                      <td className="px-2.5 py-2"><GuardrailSummary lobs={c.lobs} /></td>
                      <td className="max-w-[220px] px-2.5 py-2 text-stone-500">{c.notes || '—'}</td>
                      <td className="px-2.5 py-2 text-right"><button type="button" aria-label={`Select ${c.name}`} className={`${btn} whitespace-nowrap`} disabled={bound} onClick={() => place(c)}>{belowMinimum(c.rating) ? 'Select anyway' : 'Select'}</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {addCoverage}

      {adding && (
        <CarrierForm
          initial={adding}
          carriers={carriers}
          onClose={() => setAdding(null)}
          onUseExisting={(existing) => {
            if (!meetsAll(existing, all, state)) {
              showToast(`${existing.name} does not provide all requested coverages in ${state}. Edit it in Carriers & guardrails first.`, 'error');
              return;
            }
            place(existing);
            setAdding(null);
          }}
          onSave={(carrier) => {
            if (!access.add) return;
            const saved = stamp(carrier, userName);
            setCarriers((list) => upsert(list, saved));
            if (meetsAll(saved, all, state)) place(saved);
            else showToast(`${saved.name} saved, but it does not provide all requested coverages in ${state}.`, 'error');
            setAdding(null);
          }}
        />
      )}
    </section>
  );
}
