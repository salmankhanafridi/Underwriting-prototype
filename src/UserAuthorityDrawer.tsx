// ============================================================================
// USER AUTHORITY DRAWER · create / edit an underwriter user
// A user holds a list of authority rules. Each rule is set at one scope:
//   LOB       across a whole line of business
//   COB       one class of business within a LOB
//   Coverage  one coverage within a class of business
// and carries approval limits (coverage limit, TIV, premium, debit/credit
// ceilings) and the dates it is effective. Products, LOBs, classes and
// coverages come from Product Studio (productStudioCatalog.ts).
// ============================================================================
import React, { useState } from 'react';
import { ChevronDown, Pencil, Plus, Trash2, X } from 'lucide-react';
import { PRODUCT_CATALOG, CATALOG_LOB_CODES, STATE_NAMES, type PsClass, type PsCoverage } from './productStudioCatalog';

export { PRODUCT_CATALOG, CATALOG_LOB_CODES };

export type Scope = 'LOB' | 'COB' | 'Coverage';

export type AuthorityRule = {
  id: string;
  scope: Scope;
  /** '' = any carrier / any product. Choosing a product fixes its carrier. */
  carrier: string;
  productId: string;
  /** States the authority applies in; empty = all states the product is available in */
  jurisdictions: string[];
  lobCode: string;
  /** '' unless the scope is COB or Coverage */
  classCode: string;
  /** '' unless the scope is Coverage */
  coverageCode: string;
  currency: string;
  /** null when the selected coverage has no limit in Product Studio (paid on stated value) */
  maxCoverageLimit: number | null;
  maxTiv: number;
  maxPremium: number;
  /** debit ceiling, percent */
  maxIncreasePct: number;
  /** credit ceiling, percent */
  maxCreditPct: number;
  effectiveFrom: string;
  /** '' = open ended */
  effectiveTo: string;
  /** Policy transactions this authority covers */
  transactions: Transaction[];
  /** May bind eligible business within these limits without further approval */
  canBind: boolean;
  
};

export const TRANSACTIONS = ['New business', 'Renewal', 'Endorsement', 'Cancellation', 'Reinstatement'] as const;
export type Transaction = (typeof TRANSACTIONS)[number];

const CURRENCIES = ['USD', 'CAD', 'EUR', 'GBP'];
const SCOPES: { scope: Scope; hint: string }[] = [
  { scope: 'LOB', hint: 'This authority applies across the selected line of business.' },
  { scope: 'COB', hint: 'This authority applies to one class of business within the selected LOB.' },
  { scope: 'Coverage', hint: 'This authority applies to one coverage within a class of business.' }
];

// ---- catalog lookups (a blank product means "any product") ------------------

type Sel = Pick<AuthorityRule, 'carrier' | 'productId'>;
/** A product narrows to itself; otherwise a carrier narrows to its products; otherwise everything. */
const productsFor = (sel: Sel) => PRODUCT_CATALOG.filter((p) => (sel.productId ? p.id === sel.productId : sel.carrier ? p.carrier === sel.carrier : true));
const uniqueBy = <T,>(items: T[], key: (item: T) => string) => [...new Map(items.map((item) => [key(item), item])).values()];

export const carrierOptions = () => [...new Set(PRODUCT_CATALOG.map((p) => p.carrier))];
export const lobOptions = (sel: Sel) =>
  uniqueBy(productsFor(sel).flatMap((p) => p.lobs), (l) => l.code).map((l) => ({ code: l.code, name: l.name }));
export const classOptions = (sel: Sel, lobCode: string): PsClass[] =>
  uniqueBy(productsFor(sel).flatMap((p) => p.lobs.filter((l) => l.code === lobCode).flatMap((l) => l.classes)), (k) => k.code);
export const coverageOptions = (sel: Sel, lobCode: string, classCode: string): PsCoverage[] =>
  uniqueBy(classOptions(sel, lobCode).filter((k) => k.code === classCode).flatMap((k) => k.coverages), (c) => c.code);
/** Rules saved before jurisdictions became a list carry one state in `jurisdiction`. */
export const statesOf = (rule: AuthorityRule): string[] => rule.jurisdictions ?? ((rule as any).jurisdiction ? [(rule as any).jurisdiction] : []);
const stateOptions = (sel: Sel) => [...new Set(productsFor(sel).flatMap((p) => p.states))].sort((x, y) => (STATE_NAMES[x] || x).localeCompare(STATE_NAMES[y] || y));

/** Coverages a rule covers, given its scope */
function coveredBy(rule: AuthorityRule): PsCoverage[] {
  const classes = classOptions(rule, rule.lobCode);
  if (rule.scope === 'LOB') return classes.flatMap((k) => k.coverages);
  const inClass = classes.filter((k) => k.code === rule.classCode).flatMap((k) => k.coverages);
  return rule.scope === 'COB' ? inClass : inClass.filter((c) => c.code === rule.coverageCode);
}

/** Highest coverage limit Product Studio allows within the rule's scope; null when none of them has a limit */
export function limitCeiling(rule: AuthorityRule): number | null {
  const limits = coveredBy(rule).flatMap((c) => (c.limit ? [c.limit.max] : []));
  return limits.length ? Math.max(...limits) : null;
}

// ---- rule defaults ------------------------------------------------------------

const today = () => new Date().toISOString().slice(0, 10);
const LEVEL_DEFAULTS: Record<number, { limit: number; tiv: number; premium: number; pct: number }> = {
  1: { limit: 500_000, tiv: 5_000_000, premium: 100_000, pct: 7 },
  2: { limit: 1_000_000, tiv: 20_000_000, premium: 250_000, pct: 12 },
  3: { limit: 2_000_000, tiv: 100_000_000, premium: 1_000_000, pct: 25 }
};
let ruleSeq = 0;
const ruleId = () => `AUTH-${Date.now().toString(36)}-${(ruleSeq++).toString(36)}`;

/** Keep the selections consistent: the class must belong to the LOB, the coverage to the class, and the limit within what Product Studio allows. */
function reshape(rule: AuthorityRule, level: number): AuthorityRule {
  const next = { ...rule };
  const chosen = PRODUCT_CATALOG.find((p) => p.id === next.productId);
  if (chosen) next.carrier = chosen.carrier;
  else next.productId = '';
  if (next.carrier && !carrierOptions().includes(next.carrier)) next.carrier = '';
  if (!lobOptions(next).some((l) => l.code === next.lobCode)) next.lobCode = lobOptions(next)[0]?.code || '';
  next.jurisdictions = statesOf(next).filter((code) => stateOptions(next).includes(code));
  const classes = classOptions(next, next.lobCode);
  if (next.scope === 'LOB') { next.classCode = ''; next.coverageCode = ''; }
  else {
    if (!classes.some((k) => k.code === next.classCode)) next.classCode = classes[0]?.code || '';
    if (next.scope === 'COB') next.coverageCode = '';
    else {
      const covs = coverageOptions(next, next.lobCode, next.classCode);
      if (!covs.some((c) => c.code === next.coverageCode)) next.coverageCode = covs[0]?.code || '';
    }
  }
  const ceiling = limitCeiling(next);
  const d = LEVEL_DEFAULTS[level] ?? LEVEL_DEFAULTS[1];
  next.maxCoverageLimit = ceiling === null ? null : Math.min(next.maxCoverageLimit ?? d.limit, ceiling);
  return next;
}

export function newRule(level: number, patch: Partial<AuthorityRule> = {}): AuthorityRule {
  const d = LEVEL_DEFAULTS[level] ?? LEVEL_DEFAULTS[1];
  return reshape({
    id: ruleId(), scope: 'LOB', carrier: '', productId: '', jurisdictions: [], lobCode: '', classCode: '', coverageCode: '',
    currency: 'USD', maxCoverageLimit: d.limit, maxTiv: d.tiv, maxPremium: d.premium, maxIncreasePct: d.pct, maxCreditPct: d.pct,
    effectiveFrom: today(), effectiveTo: '',
    transactions: ['New business', 'Renewal', 'Endorsement'], canBind: level > 1, ...patch
  }, level);
}

type Base = { guardrailPct: number; premiumLimit: number; maxTiv: number };

/** Existing users only carry flat LOB codes: give each one a LOB-wide rule built from their current figures. */
export function seedRules(lobs: string[], level: number, base?: Base): AuthorityRule[] {
  return lobs.filter((code) => CATALOG_LOB_CODES.includes(code)).map((code) =>
    newRule(level, base
      ? { lobCode: code, maxPremium: base.premiumLimit, maxTiv: base.maxTiv, maxIncreasePct: base.guardrailPct, maxCreditPct: base.guardrailPct }
      : { lobCode: code }));
}

/** User-level figures used elsewhere in the workbench: the widest authority across the rules. */
export function userTotals(rules: AuthorityRule[]): Base {
  return {
    guardrailPct: Math.max(0, ...rules.map((r) => Math.max(r.maxIncreasePct, r.maxCreditPct))),
    premiumLimit: Math.max(0, ...rules.map((r) => r.maxPremium)),
    maxTiv: Math.max(0, ...rules.map((r) => r.maxTiv))
  };
}

/** Flat LOB codes (used for intake eligibility) derived from the rules. */
export const lobCodesOf = (rules: AuthorityRule[]): string[] => [...new Set(rules.map((r) => r.lobCode))];

export type AuthorityRow = {
  id: string; scope: Scope; productName: string; carrier: string; jurisdictions: string[];
  lobCode: string; lobName: string; className: string; coverageName: string;
};

/** One row per rule with its product, carrier, LOB, COB and coverage: for the users table. */
export function authorityRows(rules: AuthorityRule[]): AuthorityRow[] {
  return rules.map((r) => {
    const product = PRODUCT_CATALOG.find((p) => p.id === r.productId);
    return {
      id: r.id,
      scope: r.scope,
      productName: product?.name || 'All products',
      carrier: product?.carrier || r.carrier,
      jurisdictions: statesOf(r),
      lobCode: r.lobCode,
      lobName: lobOptions(r).find((l) => l.code === r.lobCode)?.name || r.lobCode,
      className: r.classCode ? classOptions(r, r.lobCode).find((k) => k.code === r.classCode)?.name || r.classCode : '',
      coverageName: r.coverageCode ? coverageOptions(r, r.lobCode, r.classCode).find((c) => c.code === r.coverageCode)?.name || r.coverageCode : ''
    };
  });
}

export type DrawerUser = { id: string; name: string; designation: string; level: number; specialtiesText: string; authorities: AuthorityRule[] };

type Props = {
  mode: 'create' | 'edit';
  initial: DrawerUser;
  /** create mode only: people from the global underwriter directory who have no user yet */
  directory?: { id: string; name: string }[];
  /** LOB codes the user already holds that Product Studio does not offer; they are kept on save */
  legacyLobs?: string[];
  onClose: () => void;
  onSave: (user: DrawerUser) => void;
};

const input = 'w-full px-3 py-2 rounded-lg border border-[#DCD4CC] bg-[#FAF8F6]';
const label = 'block font-semibold text-stone-700 mb-1';
const usd = (n: number, currency = 'USD') => `${currency === 'USD' ? '$' : `${currency} `}${n.toLocaleString('en-US')}`;
const stateName = (code: string) => STATE_NAMES[code] || code;
const statesText = (codes: string[]) => (codes.length ? codes.map(stateName).join(', ') : 'All states');
const dateText = (iso: string) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '');

const sameStates = (a: AuthorityRule, b: AuthorityRule) => { const x = statesOf(a), y = statesOf(b); return x.length === y.length && x.every((c) => y.includes(c)); };

function ruleProblem(rule: AuthorityRule, others: AuthorityRule[]): string {
  if (!rule.lobCode) return 'Choose a line of business.';
  if (rule.scope !== 'LOB' && !rule.classCode) return 'Choose a class of business.';
  if (rule.scope === 'Coverage' && !rule.coverageCode) return 'Choose a coverage.';
  const ceiling = limitCeiling(rule);
  if (ceiling !== null) {
    if (!(rule.maxCoverageLimit && rule.maxCoverageLimit > 0)) return 'Enter a maximum coverage limit above 0.';
    if (rule.maxCoverageLimit > ceiling) return `Maximum coverage limit cannot exceed ${usd(ceiling, 'USD')}, the highest limit Product Studio allows here.`;
  }
  if (!(rule.maxTiv > 0)) return 'Enter a maximum total insured value above 0.';
  if (!(rule.maxPremium > 0)) return 'Enter a maximum premium above 0.';
  for (const [name, v] of [['premium debit', rule.maxIncreasePct], ['premium credit', rule.maxCreditPct]] as const) {
    if (!(v >= 0 && v <= 100)) return `Maximum ${name} must be between 0 and 100 percent.`;
  }
  if (rule.transactions.length === 0) return 'Choose at least one transaction this authority covers.';
  if (!rule.effectiveFrom) return 'Enter the date this authority is effective from.';
  if (rule.effectiveTo && rule.effectiveTo < rule.effectiveFrom) return 'Effective to cannot be before effective from.';
  const same = (o: AuthorityRule) =>
    o.id !== rule.id && o.scope === rule.scope && o.carrier === rule.carrier && o.productId === rule.productId && sameStates(o, rule) &&
    o.lobCode === rule.lobCode && o.classCode === rule.classCode && o.coverageCode === rule.coverageCode;
  const overlaps = (o: AuthorityRule) => o.effectiveFrom <= (rule.effectiveTo || '9999-12-31') && rule.effectiveFrom <= (o.effectiveTo || '9999-12-31');
  if (others.some((o) => same(o) && overlaps(o))) return 'This user already has an authority for the same target in these dates. Change the dates or edit the existing one.';
  return '';
}

/** Dropdown with checkboxes: pick any number of states; none picked means all states. */
function StatePicker({ options, value, onChange, labelledBy }: { options: string[]; value: string[]; onChange: (codes: string[]) => void; labelledBy: string }) {
  const [open, setOpen] = useState(false);
  const toggle = (code: string) => onChange(value.includes(code) ? value.filter((c) => c !== code) : [...value, code]);
  const summary = value.length === 0 ? 'All states' : value.length <= 2 ? value.map(stateName).join(', ') : `${value.length} states`;
  return (
    <div className="relative" onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }}>
      <button type="button" aria-haspopup="listbox" aria-expanded={open} aria-labelledby={labelledBy} onClick={() => setOpen((o) => !o)} className={`${input} flex items-center justify-between text-left`}>
        <span className="truncate">{summary}</span>
        <ChevronDown className="h-4 w-4 shrink-0 text-stone-500" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <ul role="listbox" aria-multiselectable="true" aria-labelledby={labelledBy} className="absolute z-20 mt-1 w-full rounded-lg border border-[#DCD4CC] bg-white py-1 shadow-xl">
            <li role="option" aria-selected={value.length === 0}>
              <label className="flex cursor-pointer items-center gap-2 px-3 py-1.5 hover:bg-[#FAF8F6]"><input type="checkbox" className="accent-[#9A3412]" checked={value.length === 0} onChange={() => onChange([])} />All states</label>
            </li>
            {options.map((code) => (
              <li key={code} role="option" aria-selected={value.includes(code)}>
                <label className="flex cursor-pointer items-center gap-2 px-3 py-1.5 hover:bg-[#FAF8F6]"><input type="checkbox" className="accent-[#9A3412]" checked={value.includes(code)} onChange={() => toggle(code)} />{stateName(code)}</label>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

export default function UserAuthorityDrawer({ mode, initial, directory = [], legacyLobs, onClose, onSave }: Props) {
  const [user, setUser] = useState<DrawerUser>(initial);
  const [form, setForm] = useState<AuthorityRule | null>(null);
  const [formIsNew, setFormIsNew] = useState(true);
  const [formError, setFormError] = useState('');
  const [error, setError] = useState('');
  const set = (patch: Partial<DrawerUser>) => setUser((u) => ({ ...u, ...patch }));
  const unlisted = (legacyLobs || []).filter((code) => !CATALOG_LOB_CODES.includes(code));

  const edit = (patch: Partial<AuthorityRule>) => { setFormError(''); setForm((f) => (f ? reshape({ ...f, ...patch }, user.level) : f)); };
  const openNew = () => { setFormIsNew(true); setFormError(''); setError(''); setForm(newRule(user.level)); };
  const openEdit = (rule: AuthorityRule) => { setFormIsNew(false); setFormError(''); setError(''); setForm(rule); };

  const saveRule = () => {
    if (!form) return;
    const problem = ruleProblem(form, user.authorities);
    if (problem) return setFormError(problem);
    setUser((u) => ({ ...u, authorities: formIsNew ? [...u.authorities, form] : u.authorities.map((r) => (r.id === form.id ? form : r)) }));
    setForm(null);
  };

  const save = () => {
    if (mode === 'create' && !user.id) return setError('Select an underwriter from the directory.');
    if (!user.name.trim()) return setError('Enter the underwriter’s name.');
    if (form) return setError('Save or cancel the authority you are editing first.');
    if (user.authorities.length === 0) return setError('Add at least one authority.');
    onSave(user);
  };

  const rows = authorityRows(user.authorities);
  const ceiling = form ? limitCeiling(form) : null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[1px]" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <aside role="dialog" aria-modal="true" aria-label={mode === 'create' ? 'Add underwriter user' : `Edit ${initial.name}`} className="flex h-full w-full max-w-4xl flex-col bg-white shadow-2xl border-l border-[#EAE4DE]">
        <header className="px-6 py-4 border-b border-[#EAE4DE] flex items-center justify-between bg-[#FAF8F6]">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#9A3412]">{mode === 'create' ? 'New Underwriter Onboarding' : 'User Authority Configuration'}</span>
            <h3 className="text-base font-bold text-[#1E1B18] mt-0.5">{mode === 'create' ? 'Add Underwriter User' : `Edit ${initial.name} (${initial.id})`}</h3>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700"><X className="w-4 h-4" /></button>
        </header>

        <div className="flex-1 overflow-y-auto p-6 space-y-6 text-xs">
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {mode === 'create' ? (
              <div>
                <label htmlFor="uad-directory" className={label}>Underwriter *</label>
                <select id="uad-directory" value={user.id} disabled={directory.length === 0} className={`${input} disabled:opacity-60`}
                  onChange={(e) => { const d = directory.find((x) => x.id === e.target.value); set({ id: e.target.value, name: d?.name || '' }); }}>
                  <option value="">{directory.length ? 'Select an underwriter' : 'No unassigned underwriters available'}</option>
                  {directory.map((d) => <option key={d.id} value={d.id}>{d.name} · {d.id}</option>)}
                </select>
              </div>
            ) : (
              <div>
                <label htmlFor="uad-name" className={label}>Underwriter</label>
                <input id="uad-name" type="text" value={user.name} onChange={(e) => set({ name: e.target.value })} className={input} />
              </div>
            )}
            <div>
              <label htmlFor="uad-level" className={label}>Underwriter level</label>
              <select id="uad-level" value={user.level} onChange={(e) => {
                const level = Number(e.target.value);
                set({ level, designation: level === 1 ? 'Associate Underwriter' : level === 2 ? 'Senior Underwriter' : 'VP, Chief Underwriting Officer' });
              }} className={input}>
                <option value={1}>Level 1 · Associate Underwriter</option>
                <option value={2}>Level 2 · Senior Underwriter</option>
                <option value={3}>Level 3 · VP / CUO</option>
              </select>
              <p className="mt-1 text-[10px] text-stone-500">Sets the starting limits for each new authority.</p>
            </div>
            <div>
              <label htmlFor="uad-designation" className={label}>Designation</label>
              <input id="uad-designation" type="text" value={user.designation} onChange={(e) => set({ designation: e.target.value })} className={input} />
            </div>
            <div>
              <label htmlFor="uad-specialties" className={label}>Specialties (comma-separated)</label>
              <input id="uad-specialties" type="text" value={user.specialtiesText} onChange={(e) => set({ specialtiesText: e.target.value })} className={input} />
            </div>
          </section>

          <section className="border-t border-[#EAE4DE] pt-5">
            <div className="flex items-end justify-between gap-3 mb-3">
              <div>
                <h4 className="text-sm font-bold text-[#1E1B18]">Authorities</h4>
                <p className="text-stone-500 mt-0.5">Set authority broadly for an LOB, or narrow it to a COB or a specific coverage.</p>
              </div>
              {!form && (
                <button type="button" onClick={openNew} className="inline-flex items-center gap-1.5 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] px-3 py-1.5 font-semibold text-white">
                  <Plus className="w-3.5 h-3.5" />Add authority
                </button>
              )}
            </div>

            {user.authorities.length === 0 && !form && (
              <div className="rounded-xl border border-dashed border-[#DCD4CC] px-4 py-8 text-center text-stone-500">No authority set yet. Add one to let this underwriter approve business.</div>
            )}

            {user.authorities.length > 0 && (
              <ul className="space-y-3" aria-label="Authorities">
                {user.authorities.map((r, i) => {
                  const row = rows[i];
                  const editing = form?.id === r.id && !formIsNew;
                  const metrics: [string, React.ReactNode][] = [
                    ['Max coverage limit', r.maxCoverageLimit === null ? <span className="text-stone-400">Stated value</span> : usd(r.maxCoverageLimit, r.currency)],
                    ['Max total insured value', usd(r.maxTiv, r.currency)],
                    ['Max premium', usd(r.maxPremium, r.currency)],
                    ['Premium debit / credit', <span key="pc">{r.maxIncreasePct}% <span className="text-stone-300">/</span> {r.maxCreditPct}%</span>]
                  ];
                  return (
                    <li key={r.id} className={`rounded-2xl border bg-white p-5 shadow-2xs ${editing ? 'border-[#9A3412] ring-2 ring-[#9A3412]/15' : 'border-[#EAE4DE]'}`}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-md bg-[#9A3412] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">{r.scope}</span>
                            <span className="text-[11px] text-stone-500">{row.carrier || 'All carriers'} · {row.productName}</span>
                          </div>
                          <h5 className="mt-2 text-base font-bold leading-snug text-[#1E1B18]">
                            {row.lobName}
                            {row.className && <span className="font-semibold text-stone-500"> › {row.className}</span>}
                            {row.coverageName && <span className="font-semibold text-stone-500"> › {row.coverageName}</span>}
                          </h5>
                        </div>
                        <div className="flex shrink-0 gap-1">
                          <button type="button" aria-label={`Edit authority for ${row.lobCode}`} disabled={!!form} onClick={() => openEdit(r)} className="rounded-lg border border-[#DCD4CC] p-2 text-stone-600 hover:border-[#9A3412] hover:text-[#9A3412] disabled:opacity-40"><Pencil className="w-3.5 h-3.5" /></button>
                          <button type="button" aria-label={`Remove authority for ${row.lobCode}`} disabled={!!form} onClick={() => set({ authorities: user.authorities.filter((x) => x.id !== r.id) })} className="rounded-lg border border-[#DCD4CC] p-2 text-stone-600 hover:border-red-300 hover:text-red-700 disabled:opacity-40"><Trash2 className="w-3.5 h-3.5" /></button>
                        </div>
                      </div>

                      <dl className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                        {metrics.map(([name, value]) => (
                          <div key={name} className="rounded-xl bg-[#FAF8F6] px-3.5 py-3">
                            <dt className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">{name}</dt>
                            <dd className="mt-1 text-lg font-bold tabular-nums text-[#1E1B18]">{value}</dd>
                          </div>
                        ))}
                      </dl>

                      <div className="mt-3 flex flex-wrap items-center gap-1.5">
                        {TRANSACTIONS.filter((x) => r.transactions.includes(x)).map((x) => (
                          <span key={x} className="rounded-full border border-[#E8CFC3] bg-[#FDF4F0] px-2.5 py-0.5 text-[11px] font-medium text-[#9A3412]">{x}</span>
                        ))}
                        <span className={`ml-auto rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${r.canBind ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-stone-100 text-stone-500 border border-stone-200'}`}>
                          {r.canBind ? 'Can bind within limits' : 'Cannot bind'}
                        </span>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] text-stone-500">
                        <span>Jurisdiction: <span className="font-semibold text-stone-700">{statesText(r.jurisdictions)}</span></span>
                        <span>Effective: <span className="font-semibold text-stone-700">{dateText(r.effectiveFrom)}</span> {r.effectiveTo ? <>to <span className="font-semibold text-stone-700">{dateText(r.effectiveTo)}</span></> : '· no end date'}</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            {unlisted.length > 0 && (
              <p className="mt-2 text-stone-500">
                Also assigned, but not yet offered in Product Studio: {unlisted.map((code) => <span key={code} className="mr-1 rounded bg-[#F3EFEA] px-1.5 py-0.5 font-bold text-stone-600">{code}</span>)}
                These stay on the user and can’t be configured here.
              </p>
            )}

            {form && (
              <div className="mt-4 rounded-xl border border-[#E8CFC3] bg-white shadow-2xs">
                <div className="flex items-center justify-between border-b border-[#EAE4DE] bg-[#FDF4F0] px-4 py-2.5">
                  <h5 className="text-sm font-bold text-[#1E1B18]">{formIsNew ? 'New authority' : 'Edit authority'}</h5>
                  <span className="text-stone-500">for {user.name || 'this underwriter'}</span>
                </div>
                <div className="space-y-5 p-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="ar-carrier" className={label}>Carrier <span className="font-normal text-stone-400">(optional)</span></label>
                      <select id="ar-carrier" value={form.carrier} onChange={(e) => edit({ carrier: e.target.value, productId: '' })} className={input}>
                        <option value="">All carriers</option>
                        {carrierOptions().map((name) => <option key={name} value={name}>{name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="ar-product" className={label}>Product <span className="font-normal text-stone-400">(optional)</span></label>
                      <select id="ar-product" value={form.productId} onChange={(e) => edit({ productId: e.target.value })} className={input}>
                        <option value="">{form.carrier ? 'All products of this carrier' : 'All products'}</option>
                        {PRODUCT_CATALOG.filter((p) => !form.carrier || p.carrier === form.carrier).map((p) => (
                          <option key={p.id} value={p.id}>{p.name}{p.sample ? ' (sample)' : ''}{form.carrier ? '' : ` · ${p.carrier}`}</option>
                        ))}
                      </select>
                      {form.carrier && <p className="mt-1 text-[10px] text-stone-500">{PRODUCT_CATALOG.filter((p) => p.carrier === form.carrier).length} product(s) under this carrier</p>}
                    </div>
                  </div>

                  <div className="border-t border-[#EAE4DE] pt-4">
                    <h6 className="text-sm font-bold text-[#1E1B18]">Authority level</h6>
                    <p className="mt-0.5 text-stone-500">Set authority broadly for an LOB, or narrow it to a COB or a specific coverage.</p>
                    <div role="group" aria-label="Authority level" className="mt-3 flex gap-2">
                      {SCOPES.map(({ scope }) => (
                        <button key={scope} type="button" aria-pressed={form.scope === scope} onClick={() => edit({ scope })}
                          className={`rounded-lg border px-4 py-2 font-semibold ${form.scope === scope ? 'border-[#9A3412] bg-[#FDF4F0] text-[#9A3412]' : 'border-[#DCD4CC] bg-white text-stone-700 hover:border-stone-400'}`}>
                          {scope}
                        </button>
                      ))}
                    </div>
                    <p className="mt-2 text-stone-500">{SCOPES.find((s) => s.scope === form.scope)!.hint}</p>
                    <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label htmlFor="ar-lob" className={label}>Line of business</label>
                        <select id="ar-lob" value={form.lobCode} onChange={(e) => edit({ lobCode: e.target.value })} className={input}>
                          {lobOptions(form).map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
                        </select>
                      </div>
                      {form.scope !== 'LOB' && (
                        <div>
                          <label htmlFor="ar-cob" className={label}>Class of business</label>
                          <select id="ar-cob" value={form.classCode} onChange={(e) => edit({ classCode: e.target.value })} className={input}>
                            {classOptions(form, form.lobCode).map((k) => <option key={k.code} value={k.code}>{k.name}{k.sample ? ' (sample)' : ''}</option>)}
                          </select>
                        </div>
                      )}
                      {form.scope === 'Coverage' && (
                        <div>
                          <label htmlFor="ar-cov" className={label}>Coverage</label>
                          <select id="ar-cov" value={form.coverageCode} onChange={(e) => edit({ coverageCode: e.target.value })} className={input}>
                            {coverageOptions(form, form.lobCode, form.classCode).map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
                          </select>
                        </div>
                      )}
                      <div>
                        <label id="ar-juris-label" className={label}>Jurisdictions <span className="font-normal text-stone-400">(optional)</span></label>
                        <StatePicker labelledBy="ar-juris-label" options={stateOptions(form)} value={statesOf(form)} onChange={(jurisdictions) => edit({ jurisdictions })} />
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-[#EAE4DE] pt-4">
                    <h6 className="text-sm font-bold text-[#1E1B18]">Approval limits</h6>
                    <p className="mt-0.5 text-stone-500">Set the maximum exposure and pricing changes this underwriter may approve.</p>
                    <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label htmlFor="ar-limit" className={label}>Maximum coverage limit</label>
                        <div className="flex gap-1.5">
                          <select aria-label="Currency" value={form.currency} onChange={(e) => edit({ currency: e.target.value })} className="px-2 py-2 rounded-lg border border-[#DCD4CC] bg-[#FAF8F6]">
                            {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
                          </select>
                          <input id="ar-limit" type="number" min={0} step={1000} disabled={ceiling === null} value={form.maxCoverageLimit ?? ''} placeholder={ceiling === null ? 'No limit' : ''}
                            onChange={(e) => edit({ maxCoverageLimit: Number(e.target.value) || 0 })} className={`${input} disabled:bg-stone-100`} />
                        </div>
                        <p className="mt-1 text-[10px] text-stone-500">
                          {ceiling === null ? 'The selected coverage has no limit in Product Studio (stated value).' : `For the selected coverage. Product Studio allows up to ${usd(ceiling)}.`}
                        </p>
                      </div>
                      <div>
                        <label htmlFor="ar-tiv" className={label}>Maximum total insured value</label>
                        <div className="flex gap-1.5">
                          <span className="inline-flex items-center rounded-lg border border-[#DCD4CC] bg-stone-50 px-2.5 text-stone-600">{form.currency}</span>
                          <input id="ar-tiv" type="number" min={0} step={100000} value={form.maxTiv} onChange={(e) => edit({ maxTiv: Number(e.target.value) || 0 })} className={input} />
                        </div>
                        <p className="mt-1 text-[10px] text-stone-500">Combined value of insured property or vehicles</p>
                      </div>
                      <div>
                        <label htmlFor="ar-prem" className={label}>Maximum premium</label>
                        <div className="flex gap-1.5">
                          <span className="inline-flex items-center rounded-lg border border-[#DCD4CC] bg-stone-50 px-2.5 text-stone-600">{form.currency}</span>
                          <input id="ar-prem" type="number" min={0} step={1000} value={form.maxPremium} onChange={(e) => edit({ maxPremium: Number(e.target.value) || 0 })} className={input} />
                        </div>
                      </div>
                      <div>
                        <label htmlFor="ar-inc" className={label}>Maximum premium debit</label>
                        <div className="flex gap-1.5">
                          <span className="inline-flex items-center rounded-lg border border-[#DCD4CC] bg-stone-50 px-2.5 text-stone-600">%</span>
                          <input id="ar-inc" type="number" min={0} max={100} value={form.maxIncreasePct} onChange={(e) => edit({ maxIncreasePct: Number(e.target.value) || 0 })} className={input} />
                        </div>
                        <p className="mt-1 text-[10px] text-stone-500">Debit ceiling, percent</p>
                      </div>
                      <div>
                        <label htmlFor="ar-cred" className={label}>Maximum premium credit</label>
                        <div className="flex gap-1.5">
                          <span className="inline-flex items-center rounded-lg border border-[#DCD4CC] bg-stone-50 px-2.5 text-stone-600">%</span>
                          <input id="ar-cred" type="number" min={0} max={100} value={form.maxCreditPct} onChange={(e) => edit({ maxCreditPct: Number(e.target.value) || 0 })} className={input} />
                        </div>
                        <p className="mt-1 text-[10px] text-stone-500">Credit ceiling, percent</p>
                      </div>
                      <div />
                      <div>
                        <label htmlFor="ar-from" className={label}>Effective from</label>
                        <input id="ar-from" type="date" value={form.effectiveFrom} onChange={(e) => edit({ effectiveFrom: e.target.value })} className={input} />
                      </div>
                      <div>
                        <label htmlFor="ar-to" className={label}>Effective to <span className="font-normal text-stone-400">(optional)</span></label>
                        <input id="ar-to" type="date" value={form.effectiveTo} min={form.effectiveFrom} onChange={(e) => edit({ effectiveTo: e.target.value })} className={input} />
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-[#EAE4DE] pt-4">
                    <h6 className="text-sm font-bold text-[#1E1B18]">Transactions and binding</h6>
                    <p className="mt-0.5 text-stone-500">Choose which policy transactions this authority covers.</p>
                    <fieldset className="mt-3 flex flex-wrap gap-x-6 gap-y-2.5">
                      <legend className="sr-only">Transactions covered</legend>
                      {TRANSACTIONS.map((x) => (
                        <label key={x} className="inline-flex cursor-pointer items-center gap-2 text-sm text-[#1E1B18]">
                          <input type="checkbox" className="h-4 w-4 accent-[#9A3412]" checked={form.transactions.includes(x)}
                            onChange={(e) => edit({ transactions: TRANSACTIONS.filter((t) => (t === x ? e.target.checked : form.transactions.includes(t))) })} />
                          {x}
                        </label>
                      ))}
                    </fieldset>
                    <label className="mt-4 flex cursor-pointer items-center justify-between gap-4 rounded-xl bg-[#FAF8F6] px-4 py-3">
                      <span>
                        <span className="block text-sm font-semibold text-[#1E1B18]">Can bind within these limits</span>
                        <span className="block text-stone-500">Allows this underwriter to bind eligible business without additional approval.</span>
                      </span>
                      <span className="inline-flex items-center gap-2 text-stone-600">
                        <input type="checkbox" className="h-4 w-4 accent-[#9A3412]" checked={form.canBind} onChange={(e) => edit({ canBind: e.target.checked })} />
                        Enabled
                      </span>
                    </label>
                  </div>
                </div>
                <div className="flex items-center gap-3 border-t border-[#EAE4DE] bg-[#FAF8F6] px-4 py-3">
                  <p role="alert" className="flex-1 font-medium text-red-700">{formError}</p>
                  <button type="button" onClick={() => { setForm(null); setFormError(''); }} className="px-4 py-1.5 rounded-lg border border-[#DCD4CC] bg-white font-semibold text-stone-700">Cancel</button>
                  <button type="button" onClick={saveRule} className="px-4 py-1.5 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] font-semibold text-white">{formIsNew ? 'Add authority' : 'Update authority'}</button>
                </div>
              </div>
            )}
          </section>
        </div>

        <footer className="px-6 py-3.5 border-t border-[#EAE4DE] bg-[#FAF8F6] flex items-center gap-3">
          <p role="alert" className="flex-1 text-xs font-medium text-red-700">{error}</p>
          <span className="text-xs text-stone-500">{user.authorities.length} authorit{user.authorities.length === 1 ? 'y' : 'ies'}</span>
          <button type="button" onClick={onClose} className="px-4 py-1.5 rounded-lg border border-[#DCD4CC] bg-white text-xs font-semibold text-stone-700">Cancel</button>
          <button type="button" onClick={save} className="px-4 py-1.5 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white text-xs font-semibold">{mode === 'create' ? 'Create User' : 'Save User Authority'}</button>
        </footer>
      </aside>
    </div>
  );
}
