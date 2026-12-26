import React, { useState } from 'react';
import { AlertCircle, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ArrowUpRight, CheckSquare, ChevronRight, Clock, ExternalLink, Eye, FileSearch, Mail, Pencil, Plus, RefreshCw, Send, Settings2, ShieldCheck, Trash2, X } from 'lucide-react';
import { CASE_ASSIGNMENTS, ENDORSEMENTS, MONTH_TO_DATE, OPEN_REQUESTS, QUOTES_OUT, RENEWAL_BOOK, SEEDED_REFERRALS, VIEWERS } from './dashboardData';
import { OPS, SOURCE_INFO, STAGES, apply, defaultConfig, describeCondition, loadConfig, newWidget, presetsFor, saveConfig, test } from './dashboardModel';
import type { Condition, DashboardConfig, FieldDef, Item, Preset, Ranked, Source, Widget } from './dashboardModel';
import { isActive } from './taskModel';
import type { Task } from './taskModel';
import { submissionIntakeBlockers } from './SubmissionIntake';
import { isAgencyCase } from './AgencyPlacement';
import CalendarView from './CalendarView';
import type { CalEvent } from './CalendarView';
import { Alerts, Badge, PIPELINE, CriticalPanel, KpiStrip, Pipeline, PremiumDistribution, TopBar, Workload, shortMoney, toneBar } from './DashboardOverview';
import type { CaseInsight, Critical, Hit, Tone } from './DashboardOverview';

type Props = {
  cases: any[];
  tasks: Task[];
  underwriters: any[];
  now: string;
  updateCase: (caseId: string, updater: (c: any) => any) => void;
  openCase: (caseId: string, section?: string) => void;
  openTasks: () => void;
  newSubmission?: () => void;
  showToast: (message: string, type?: string) => void;
  renewalRequests: Record<string, string>;
  onRenewalRequested: (id: string, at: string) => void;
  defaultViewerId?: string;
  onTaskStatus?: (taskId: string, status: string) => void;
};
type Nudge = { id: string; title: string; reason: string; detail: string; tone: Tone; rank: number; action?: { label: string; run: () => void } };
type Draft = { caseId?: string; to: string; toEmail: string; subject: string; text: string; onSent?: () => void; trackId?: string; remind?: boolean; days?: number };

const dayMs = 86_400_000;
const toDate = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00Z`);
const diff = (a: string, b: string) => Math.round((toDate(b).getTime() - toDate(a).getTime()) / dayMs);
const wd = (iso: string) => toDate(iso).toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' });
const md = (iso: string) => toDate(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const clock = () => new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const first = (n: string) => n.split(' ')[0];
const addDays = (iso: string, n: number) => new Date(toDate(iso).getTime() + n * dayMs).toISOString().slice(0, 10);
const SNOOZE_KEY = (viewerId: string) => `veridex.snooze.${viewerId}`;
const loadSnooze = (viewerId: string): Record<string, string> => { try { return JSON.parse(window.localStorage.getItem(SNOOZE_KEY(viewerId)) || '{}'); } catch { return {}; } };
const CHASED_KEY = (viewerId: string) => `veridex.chased.${viewerId}`;
const loadChased = (viewerId: string): Record<string, { on: string; remind: number }> => { try { return JSON.parse(window.localStorage.getItem(CHASED_KEY(viewerId)) || '{}'); } catch { return {}; } };
const saveChased = (viewerId: string, v: Record<string, { on: string; remind: number }>) => { try { window.localStorage.setItem(CHASED_KEY(viewerId), JSON.stringify(v)); } catch { /* storage unavailable */ } };
const saveSnooze = (viewerId: string, v: Record<string, string>) => { try { window.localStorage.setItem(SNOOZE_KEY(viewerId), JSON.stringify(v)); } catch { /* storage unavailable */ } };
const whenCls = (t: Tone | null) => (t === 'red' ? 'font-bold text-red-700' : t === 'orange' ? 'font-semibold text-orange-700' : 'text-stone-500');
const money = (n: number) => (n >= 1000 ? `$${Math.round(n / 1000)}k` : `$${n}`);
const uniq = (xs: (string | undefined)[]) => [...new Set(xs.filter(Boolean) as string[])].sort();

const btn = 'px-2.5 py-1.5 rounded-lg border border-[#DCD4CC] bg-white font-semibold text-stone-700 hover:border-[#9A3412] whitespace-nowrap disabled:opacity-40';
const primary = 'px-2.5 py-1.5 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white font-semibold whitespace-nowrap disabled:opacity-40';
const icon = 'p-1 rounded text-stone-400 hover:text-[#9A3412] hover:bg-[#F3EFEA] disabled:opacity-30';
const input = 'rounded border border-[#DCD4CC] bg-white px-2 py-1';
// Table row actions: one soft button per row, with extra actions as small icon buttons beside it.
const rowBtn = 'h-8 inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#9A3412]';
const soft = `${rowBtn} border border-[#EBD5CA] bg-[#FDF4F0] text-[#9A3412] hover:bg-[#9A3412] hover:border-[#9A3412] hover:text-white`;
const iconBtn = `${rowBtn} !px-0 w-8 border border-[#E6E0D8] bg-white text-stone-500 hover:border-[#9A3412] hover:text-[#9A3412]`;
const ACTION_ICON: Record<string, typeof Send> = { View: Eye, Open: ArrowUpRight, 'Open case': ArrowUpRight, Review: FileSearch, Resolve: AlertCircle, Bind: ShieldCheck, Revise: Pencil, 'Send follow-up': Send, 'Send email': Mail, 'Refer': ShieldCheck, 'Request renewal': RefreshCw, 'Update broker': Mail, 'Open task': CheckSquare };
const actionLabel = (label: string) => { const Icon = ACTION_ICON[label] || ArrowUpRight; return <><Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />{label}</>; };

// ---------------------------------------------------------------------------
// Module-level pieces (stable identity so inputs keep focus)
// ---------------------------------------------------------------------------
function Spark({ values, tone }: { values: number[]; tone: string }) {
  const w = 56;
  const h = 18;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const pts = values.map((v, i) => `${((i / Math.max(1, values.length - 1)) * w).toFixed(1)},${(h - 2 - ((v - min) / (max - min || 1)) * (h - 4)).toFixed(1)}`).join(' ');
  return <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true"><polyline points={pts} fill="none" stroke={tone} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function Modal({ title, children, onClose, wide }: { title: string; children: React.ReactNode; onClose: () => void; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/35 p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()} className={`w-full ${wide ? 'max-w-3xl' : 'max-w-lg'} mt-10 rounded-xl bg-white border border-[#EAE4DE] shadow-2xl text-xs`}>
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#EAE4DE]">
          <h3 className="text-sm font-bold text-[#1E1B18]">{title}</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1 text-stone-400 hover:text-stone-700"><X className="w-4 h-4" /></button>
        </div>
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
}

function ConditionRow({ cond, defs, onChange, onRemove }: { cond: Condition; defs: FieldDef[]; onChange: (c: Condition) => void; onRemove: () => void }) {
  const def = defs.find((d) => d.key === cond.field) || defs[0];
  const set = (patch: Partial<Condition>) => onChange({ ...cond, ...patch });
  const changeField = (key: string) => {
    const d = defs.find((x) => x.key === key)!;
    set({ field: key, op: OPS[d.type][0], values: d.options?.length ? [d.options[0]] : d.type === 'bool' ? ['Yes'] : d.type === 'date' ? [] : [''] });
  };
  let value: React.ReactNode = null;
  if (def.type === 'person' || def.type === 'list') {
    value = cond.op === 'is any of'
      ? <span className="flex flex-wrap gap-x-3 gap-y-1 basis-full pl-1">{(def.options || []).map((o) => <label key={o} className="flex items-center gap-1"><input type="checkbox" className="accent-[#9A3412]" checked={cond.values.includes(o)} onChange={(e) => set({ values: e.target.checked ? [...cond.values, o] : cond.values.filter((x) => x !== o) })} />{o}</label>)}</span>
      : <select aria-label="Value" value={cond.values[0] || ''} onChange={(e) => set({ values: [e.target.value] })} className={input}>{(def.options || []).map((o) => <option key={o}>{o}</option>)}</select>;
  } else if (def.type === 'amount' || def.type === 'number') {
    value = cond.op === 'between'
      ? <span className="flex items-center gap-1"><input aria-label="From" type="number" value={cond.values[0] || ''} onChange={(e) => set({ values: [e.target.value, cond.values[1] || ''] })} className={`${input} w-24`} />and<input aria-label="To" type="number" value={cond.values[1] || ''} onChange={(e) => set({ values: [cond.values[0] || '', e.target.value] })} className={`${input} w-24`} /></span>
      : <input aria-label="Value" type="number" value={cond.values[0] || ''} onChange={(e) => set({ values: [e.target.value] })} className={`${input} w-28`} />;
  } else if (def.type === 'date') {
    if (cond.op === 'within next') value = <span className="flex items-center gap-1"><input aria-label="Days" type="number" min={0} value={cond.values[0] || ''} onChange={(e) => set({ values: [e.target.value] })} className={`${input} w-16`} />days</span>;
    if (cond.op === 'before' || cond.op === 'after') value = <input aria-label="Date" type="date" value={cond.values[0] || ''} onChange={(e) => set({ values: [e.target.value] })} className={input} />;
  } else if (def.type === 'bool') {
    value = <select aria-label="Value" value={cond.values[0] || 'Yes'} onChange={(e) => set({ values: [e.target.value] })} className={input}><option>Yes</option><option>No</option></select>;
  } else {
    value = <input aria-label="Value" value={cond.values[0] || ''} onChange={(e) => set({ values: [e.target.value] })} className={`${input} w-40`} />;
  }
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <select aria-label="Field" value={def.key} onChange={(e) => changeField(e.target.value)} className={input}>{defs.map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}</select>
      <select aria-label="Operator" value={cond.op} onChange={(e) => set({ op: e.target.value as Condition['op'], values: e.target.value === 'within next' ? ['7'] : e.target.value === 'is any of' ? cond.values.slice(0, 1) : cond.values })} className={input}>{OPS[def.type].map((o) => <option key={o}>{o}</option>)}</select>
      {value}
      <button type="button" className={icon} aria-label="Remove condition" onClick={onRemove}><X className="w-3.5 h-3.5" /></button>
    </div>
  );
}

const blankCondition = (defs: FieldDef[]): Condition => {
  const d = defs.find((x) => x.type === 'list' || x.type === 'person') || defs[0];
  return { field: d.key, op: OPS[d.type][0], values: d.options?.length ? [d.options[0]] : [''] };
};

function WidgetSettings({ widget, defs, preview, presets, onPreset, onRemove, onReset, onChange, onClose }: { widget: Widget; defs: FieldDef[]; preview: (w: Widget) => { shown: number; matched: number[] }; presets: Preset[]; onPreset: (p: Preset) => void; onRemove?: () => void; onReset: () => void; onChange: (w: Widget) => void; onClose: () => void }) {
  type Tab = 'filter' | 'first' | 'display' | 'extra';
  const [tab, setTab] = useState<Tab>(widget.source === 'calendar' ? 'extra' : 'first');
  const w = widget;
  const set = (patch: Partial<Widget>) => onChange({ ...w, ...patch });
  const primaryKey = SOURCE_INFO[w.source].primary;
  const sortable = defs.filter((d) => d.type !== 'text' || d.key === primaryKey);
  const groupable = defs.filter((d) => d.type === 'list' || d.type === 'person');
  const stats = preview(w);
  const tabs: [Tab, string][] = w.source === 'calendar'
    ? [['extra', 'Dates']]
    : [['first', 'Priority'], ['filter', 'Show only'], ['display', 'Columns'], ...(w.source === 'board' ? [['extra', 'Colours and limits'] as [Tab, string]] : [])];
  const moveRule = (n: number, d: number) => { const rs = [...w.rules]; [rs[n + d], rs[n]] = [rs[n], rs[n + d]]; set({ rules: rs }); };
  return (
    <Modal title={`${w.title} · priority`} onClose={onClose} wide>
      <label className="block mb-3"><span className="text-stone-500">Tab name</span><input value={w.title} onChange={(e) => set({ title: e.target.value })} className={`${input} mt-1 w-full`} /></label>
      <div role="tablist" className="flex gap-4 border-b border-[#EAE4DE] mb-3">
        {tabs.map(([key, label]) => <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)} className={`pb-2 -mb-px border-b-2 font-semibold ${tab === key ? 'border-[#9A3412] text-[#9A3412]' : 'border-transparent text-stone-500'}`}>{label}</button>)}
      </div>

      {tab === 'filter' && (
        <div className="space-y-2">
          <p className="text-stone-600">Show only items where all of these are true.</p>
          {w.filter.map((c, n) => <ConditionRow key={n} cond={c} defs={defs} onChange={(nc) => set({ filter: w.filter.map((x, i) => (i === n ? nc : x)) })} onRemove={() => set({ filter: w.filter.filter((_, i) => i !== n) })} />)}
          <button type="button" className={btn} onClick={() => set({ filter: [...w.filter, blankCondition(defs)] })}><Plus className="inline w-3.5 h-3.5 mr-1 -mt-0.5" />Condition</button>
        </div>
      )}

      {tab === 'first' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-stone-500">Start from</span>
            {presets.map((p) => <button key={p.label} type="button" className={btn} onClick={() => onPreset(p)}>{p.label}</button>)}
          </div>
          <label className="flex items-center gap-2"><input type="checkbox" className="accent-[#9A3412]" checked={w.pinUrgent} onChange={(e) => set({ pinUrgent: e.target.checked })} />Always keep overdue and due today above my tiers</label>
          <ol className="space-y-2">
            {w.rules.map((r, n) => (
              <li key={r.id} className="rounded-lg border border-[#EAE4DE] p-2.5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#1E1B18]">{n === 0 ? 'Do first' : n === 1 ? 'Do next' : `Then · rule ${n + 1}`}</span>
                  <span className="flex items-center gap-1">
                    <span className="text-[11px] text-stone-500 mr-1">{stats.matched[n] ?? 0} match</span>
                    <button type="button" className={icon} aria-label="Move rule up" disabled={n === 0} onClick={() => moveRule(n, -1)}><ArrowUp className="w-3.5 h-3.5" /></button>
                    <button type="button" className={icon} aria-label="Move rule down" disabled={n === w.rules.length - 1} onClick={() => moveRule(n, 1)}><ArrowDown className="w-3.5 h-3.5" /></button>
                    <button type="button" className={icon} aria-label="Delete rule" onClick={() => set({ rules: w.rules.filter((x) => x.id !== r.id) })}><Trash2 className="w-3.5 h-3.5" /></button>
                  </span>
                </div>
                {r.conditions.map((c, ci) => (
                  <React.Fragment key={ci}>
                    {ci > 0 && <div className="text-[11px] font-semibold text-stone-400">and</div>}
                    <ConditionRow cond={c} defs={defs} onChange={(nc) => set({ rules: w.rules.map((x) => (x.id === r.id ? { ...x, conditions: x.conditions.map((y, j) => (j === ci ? nc : y)) } : x)) })} onRemove={() => set({ rules: w.rules.map((x) => (x.id === r.id ? { ...x, conditions: x.conditions.filter((_, j) => j !== ci) } : x)).filter((x) => x.conditions.length > 0) })} />
                  </React.Fragment>
                ))}
                <button type="button" className="text-[#9A3412] font-semibold hover:underline" onClick={() => set({ rules: w.rules.map((x) => (x.id === r.id ? { ...x, conditions: [...x.conditions, blankCondition(defs)] } : x)) })}>+ and</button>
              </li>
            ))}
          </ol>
          <button type="button" className={btn} onClick={() => set({ rules: [...w.rules, { id: `r-${Date.now()}`, conditions: [blankCondition(defs)] }] })}><Plus className="inline w-3.5 h-3.5 mr-1 -mt-0.5" />Rule</button>
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#F0EBE6]">
            <span className="text-stone-500">Then sort by</span>
            <select aria-label="Sort by" value={w.sortBy} onChange={(e) => set({ sortBy: e.target.value })} className={input}>{sortable.map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}</select>
            <select aria-label="Direction" value={w.sortDir} onChange={(e) => set({ sortDir: e.target.value as Widget['sortDir'] })} className={input}><option value="asc">Lowest or earliest first</option><option value="desc">Highest or latest first</option></select>
          </div>
        </div>
      )}

      {tab === 'display' && (
        <div className="space-y-3">
          <div><span className="text-stone-500">{w.source === 'board' ? 'Card shows' : 'Columns'}</span>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
              {defs.filter((d) => d.key !== primaryKey).map((d) => <label key={d.key} className="flex items-center gap-1.5"><input type="checkbox" className="accent-[#9A3412]" checked={w.columns.includes(d.key)} onChange={(e) => set({ columns: e.target.checked ? [...w.columns, d.key] : w.columns.filter((x) => x !== d.key) })} />{d.label}</label>)}
            </div>
          </div>
          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2"><span className="text-stone-500">{w.source === 'board' ? 'Swimlanes by' : 'Group by'}</span><select value={w.groupBy} onChange={(e) => set({ groupBy: e.target.value })} className={input}><option value="">None</option>{groupable.map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}</select></label>
            {w.source !== 'board' && <label className="flex items-center gap-2"><span className="text-stone-500">Rows</span><input type="number" min={1} max={50} value={w.limit} onChange={(e) => set({ limit: Math.max(1, Number(e.target.value) || 1) })} className={`${input} w-16`} /></label>}
            <label className="flex items-center gap-2"><input type="checkbox" className="accent-[#9A3412]" checked={Boolean(w.span)} onChange={(e) => set({ span: e.target.checked })} />Full width</label>
          </div>
        </div>
      )}

      {tab === 'extra' && w.source === 'calendar' && (
        <div className="space-y-3">
          <label className="flex items-center gap-2"><span className="text-stone-500">Days ahead (Agenda view)</span><input type="number" min={1} max={30} value={w.days || 7} onChange={(e) => set({ days: Math.max(1, Number(e.target.value) || 7) })} className={`${input} w-16`} /></label>
          <div><span className="text-stone-500">Dates to show</span><div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">{['Quote due', 'Effective', 'Task due', 'Policy expires'].map((t) => <label key={t} className="flex items-center gap-1.5"><input type="checkbox" className="accent-[#9A3412]" checked={(w.dateTypes || []).includes(t)} onChange={(e) => set({ dateTypes: e.target.checked ? [...(w.dateTypes || []), t] : (w.dateTypes || []).filter((x) => x !== t) })} />{t}</label>)}</div></div>
        </div>
      )}

      {tab === 'extra' && w.source === 'board' && (
        <div className="space-y-4">
          <div className="space-y-2">
            <span className="text-stone-500">Colour a card when</span>
            {(w.colours || []).map((cr) => (
              <div key={cr.id} className="flex flex-wrap items-start gap-2 rounded-lg border border-[#EAE4DE] p-2">
                <select aria-label="Colour" value={cr.colour} onChange={(e) => set({ colours: (w.colours || []).map((x) => (x.id === cr.id ? { ...x, colour: e.target.value as typeof cr.colour } : x)) })} className={input}><option value="red">Red</option><option value="amber">Amber</option><option value="blue">Blue</option><option value="green">Green</option></select>
                <div className="flex-1 space-y-1">{cr.conditions.map((c, ci) => <ConditionRow key={ci} cond={c} defs={defs} onChange={(nc) => set({ colours: (w.colours || []).map((x) => (x.id === cr.id ? { ...x, conditions: x.conditions.map((y, j) => (j === ci ? nc : y)) } : x)) })} onRemove={() => set({ colours: (w.colours || []).filter((x) => x.id !== cr.id) })} />)}</div>
              </div>
            ))}
            <button type="button" className={btn} onClick={() => set({ colours: [...(w.colours || []), { id: `c-${Date.now()}`, colour: 'amber', conditions: [blankCondition(defs)] }] })}><Plus className="inline w-3.5 h-3.5 mr-1 -mt-0.5" />Colour rule</button>
          </div>
          <div><span className="text-stone-500">Most cases per stage (blank for no limit)</span>
            <div className="mt-1 grid grid-cols-2 gap-2">{STAGES.map((s) => <label key={s} className="flex items-center justify-between gap-2"><span>{s}</span><input type="number" min={0} value={w.capacity?.[s] ?? ''} onChange={(e) => { const cap = { ...(w.capacity || {}) }; if (e.target.value) cap[s] = Number(e.target.value); else delete cap[s]; set({ capacity: cap }); }} className={`${input} w-16`} /></label>)}</div>
          </div>
        </div>
      )}

      {w.source !== 'calendar' && <div className="mt-4 pt-3 border-t border-[#EAE4DE] text-stone-600">{stats.shown} item{stats.shown === 1 ? '' : 's'} shown · {stats.matched.reduce((a, b) => a + b, 0)} placed by your rules</div>}
      <div className="mt-3 flex items-center justify-between">
        {onRemove ? <button type="button" className={btn} onClick={onRemove}>Remove this tab</button> : <span />}
        <button type="button" className={btn} onClick={onReset}>Reset all tabs to default</button>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------
export default function MyDashboard(props: Props) {
  const { cases, tasks, underwriters, now, updateCase, showToast } = props;
  const today = now.slice(0, 10);
  const [viewerId, setViewerId] = useState(props.defaultViewerId || 'UW-01');
  const viewer = VIEWERS.find((v) => v.id === viewerId)!;
  const [configs, setConfigs] = useState<Record<string, DashboardConfig>>({});
  const config = configs[viewerId] || loadConfig(viewerId);
  const update = (fn: (c: DashboardConfig) => DashboardConfig) => {
    const next = fn(config);
    setConfigs((all) => ({ ...all, [viewerId]: next }));
    saveConfig(viewerId, next);
  };
  const [activeTab, setActiveTab] = useState<string | null>(null);
  const [settingsFor, setSettingsFor] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [expandedLists, setExpandedLists] = useState<string[]>([]);
  const [drill, setDrill] = useState<{ title: string; ids: string[] } | null>(null);
  const [viewed, setViewed] = useState<Record<string, string[]>>({});
  const [numbersOpen, setNumbersOpen] = useState(false);
  const [snoozeMenu, setSnoozeMenu] = useState<string | null>(null);
  const [showSnoozed, setShowSnoozed] = useState(false);
  const [deciding, setDeciding] = useState<string | null>(null);
  const [pipeFilter, setPipeFilter] = useState<string | null>(null);
  const [endorsementView, setEndorsementView] = useState<string | null>(null);
  const [chasedMap, setChasedMap] = useState<Record<string, Record<string, { on: string; remind: number }>>>({});
  const chased = chasedMap[viewerId] || loadChased(viewerId);
  const [snoozes, setSnoozes] = useState<Record<string, Record<string, string>>>({});
  const snoozed: Record<string, string> = snoozes[viewerId] || loadSnooze(viewerId);
  const isSnoozed = (id: string) => (snoozed[id] || '') > today;
  const setSnoozed = (next: Record<string, string>) => { setSnoozes((s) => ({ ...s, [viewerId]: next })); saveSnooze(viewerId, next); };
  const viewedKey = `veridex.viewed.${viewerId}.${today}`;
  const viewedIds: string[] = viewed[viewedKey] || (() => { try { return JSON.parse(window.localStorage.getItem(viewedKey) || '[]'); } catch { return []; } })();
  const openCase = (caseId: string, section?: string) => {
    const next = [...new Set([...viewedIds, caseId])];
    setViewed((v) => ({ ...v, [viewedKey]: next }));
    try { window.localStorage.setItem(viewedKey, JSON.stringify(next)); } catch { /* storage unavailable */ }
    props.openCase(caseId, section);
  };

  const uw = underwriters.find((u) => u.id === viewerId);
  const nameOf = (id: string) => underwriters.find((u) => u.id === id)?.name || id;
  const people = underwriters.map((u) => u.name);
  const email = (to: string, toEmail: string, subject: string, body: string, caseId?: string, onSent?: () => void, trackId?: string) =>
    setDraft({ caseId, to, toEmail, subject, text: `Hi ${first(to)},\n\n${body}\n\nThanks,\n${viewer.name}`, onSent, trackId, remind: false, days: 3 });
  const subjectOf = (c: any) => `RE: ${c.messages?.[0]?.subject || c.insuredName} [${c.id}]`;
  const referralOf = (c: any) => c.uwReferral || (SEEDED_REFERRALS[c.id] ? { ...SEEDED_REFERRALS[c.id], status: 'Pending' } : null);

  // -------------------------------------------------------------------------
  // Field definitions per source (options come from the data)
  // -------------------------------------------------------------------------
  const myCases = cases.filter((c) => c.ownerId === viewerId && c.decision !== 'Bind');
  const myBook = RENEWAL_BOOK.filter((p) => p.ownerId === viewerId);
  const agencies = uniq([...cases.map((c) => c.broker?.agency), ...RENEWAL_BOOK.map((p) => p.broker.split(' · ')[1]), ...OPEN_REQUESTS.map((r) => r.agency)]);
  const lines = uniq([...cases.map((c) => c.lineName), ...RENEWAL_BOOK.map((p) => p.line)]);
  const DEFS: Record<Source, FieldDef[]> = {
    cases: [
      { key: 'insured', label: 'Insured', type: 'text' },
      { key: 'assignedBy', label: 'Assigned by', type: 'person', options: ['Assigned from queue', ...people] },
      { key: 'agency', label: 'Broker agency', type: 'list', options: agencies },
      { key: 'producer', label: 'Producer', type: 'person', options: uniq(cases.map((c) => c.broker?.producerName)) },
      { key: 'line', label: 'Line of business', type: 'list', options: lines },
      { key: 'businessType', label: 'Business type', type: 'list', options: ['New business', 'Renewal'] },
      { key: 'stage', label: 'Stage', type: 'list', options: STAGES },
      { key: 'premium', label: 'Expected premium', type: 'amount' },
      { key: 'quoteDue', label: 'Quote due', type: 'date' },
      { key: 'effective', label: 'Effective date', type: 'date' },
      { key: 'channel', label: 'Received via', type: 'list', options: ['Broker portal', 'Email'] },
      { key: 'state', label: 'State', type: 'list', options: uniq(cases.map((c) => c.insured?.proposedState)) },
      { key: 'blocked', label: 'Has blockers', type: 'bool' },
      { key: 'issues', label: 'Issues', type: 'number' },
      { key: 'risk', label: 'Risk score', type: 'number' },
      { key: 'next', label: 'Next step', type: 'text' }
    ],
    tasks: [
      { key: 'title', label: 'Task', type: 'text' },
      { key: 'case', label: 'Case', type: 'text' },
      { key: 'category', label: 'Category', type: 'list', options: uniq(tasks.map((t) => t.category)) },
      { key: 'priority', label: 'Priority', type: 'list', options: ['High', 'Medium', 'Low'] },
      { key: 'status', label: 'Status', type: 'list', options: uniq(tasks.map((t) => t.status)) },
      { key: 'due', label: 'Due date', type: 'date' },
      { key: 'createdBy', label: 'Created by', type: 'person', options: ['System', ...people] }
    ],
    quotes: [
      { key: 'insured', label: 'Insured', type: 'text' },
      { key: 'line', label: 'Line of business', type: 'list', options: lines },
      { key: 'agency', label: 'Broker agency', type: 'list', options: agencies },
      { key: 'premium', label: 'Quoted premium', type: 'amount' },
      { key: 'daysWaiting', label: 'Days out', type: 'number' },
      { key: 'expires', label: 'Quote expires', type: 'date' }
    ],
    endorsements: [
      { key: 'insured', label: 'Insured', type: 'text' },
      { key: 'policy', label: 'Policy', type: 'text' },
      { key: 'agency', label: 'Broker agency', type: 'list', options: agencies },
      { key: 'producer', label: 'Producer', type: 'person', options: uniq(ENDORSEMENTS.map((e) => e.producer)) },
      { key: 'line', label: 'Line of business', type: 'list', options: lines },
      { key: 'stage', label: 'Stage', type: 'list', options: STAGES },
      { key: 'premium', label: 'Premium change', type: 'amount' },
      { key: 'quoteDue', label: 'Reply by', type: 'date' },
      { key: 'effective', label: 'Effective date', type: 'date' },
      { key: 'issues', label: 'Issues', type: 'number' },
      { key: 'next', label: 'Change requested', type: 'text' }
    ],
    followups: [
      { key: 'insured', label: 'Insured', type: 'text' },
      { key: 'owes', label: 'Who owes it', type: 'person', options: [] },
      { key: 'agency', label: 'Organisation', type: 'list', options: [] },
      { key: 'what', label: 'What', type: 'text' },
      { key: 'daysWaiting', label: 'Days waiting', type: 'number' },
      { key: 'sentOn', label: 'Asked on', type: 'date' }
    ],
    approvals: [
      { key: 'insured', label: 'Insured', type: 'text' },
      { key: 'requestedBy', label: 'Requested by', type: 'person', options: [...people, 'Ridgeline Specialty Underwriters'] },
      { key: 'type', label: 'Type', type: 'list', options: ['Guardrail referral', 'Premium referral', 'Product rule referral'] },
      { key: 'premium', label: 'Expected premium', type: 'amount' },
      { key: 'reason', label: 'Reason', type: 'text' },
      { key: 'quoteDue', label: 'Quote due', type: 'date' }
    ],
    renewals: [
      { key: 'insured', label: 'Insured', type: 'text' },
      { key: 'agency', label: 'Broker agency', type: 'list', options: agencies },
      { key: 'line', label: 'Line of business', type: 'list', options: lines },
      { key: 'expires', label: 'Expires', type: 'date' },
      { key: 'premium', label: 'Expiring premium', type: 'amount' },
      { key: 'submission', label: 'Renewal submission', type: 'list', options: ['Not received', 'Requested', 'Received'] },
      { key: 'flagged', label: 'Has a flag', type: 'bool' },
      { key: 'flag', label: 'Flag', type: 'text' }
    ],
    calendar: [],
    board: []
  };
  DEFS.board = DEFS.cases;

  // -------------------------------------------------------------------------
  // Items per source
  // -------------------------------------------------------------------------
  const stageOf = (c: any) => {
    if (c.intakeDesign === 'v2') {
      const ws = c.ws || {};
      if (!c.intakeV2?.acceptedAt) return 'Receive';
      if (isAgencyCase(c)) {
        const a = ws.agency || {};
        return a.acceptance ? 'Bind' : a.quote ? 'Price & quote' : 'Choose product';
      }
      if (!ws.marketsConfirmed) return 'Choose product';
      if (ws.bindRequest) return 'Bind';
      if (ws.quotes && Object.keys(ws.quotes).length) return 'Price & quote';
      if (ws.alerts && Object.keys(ws.alerts).length) return 'Review risk';
      return 'Complete application';
    }
    return ({ 1: 'Receive', 2: 'Complete application', 3: 'Review risk', 4: 'Price & quote', 5: 'Price & quote', 6: 'Bind' } as Record<number, string>)[c.stepperIndex] || 'Receive';
  };

  const followups: Item[] = [];
  const insights: CaseInsight[] = [];
  const snooze = (id: string, days: number) => { setSnoozed({ ...snoozed, [id]: addDays(today, days) }); setSnoozeMenu(null); showToast(days === 1 ? 'Snoozed. It comes back tomorrow.' : `Snoozed. It comes back on ${md(addDays(today, days))}.`); };
  const wake = (id: string) => { const next = { ...snoozed }; delete next[id]; setSnoozed(next); };
  const caseItems: Item[] = myCases.map((c) => {
    const qd = c.quoteDueDate ? diff(today, c.quoteDueDate) : 99;
    const blockers: string[] = [];
    let next = 'Continue';
    let section: string | undefined;
    let intakeIssues = 0;
    const ws = c.ws || {};
    const r = referralOf(c);
    const waiting = (who: string, agency: string, what: string, since: string, follow?: (tid: string) => void) =>
      followups.push({ id: `fu-${c.id}-${what}`, caseId: c.id, urgent: false, values: { insured: c.insuredName, owes: who, agency, what, daysWaiting: Math.max(0, diff(since, today)), sentOn: since }, action: follow ? { label: 'Send follow-up', run: () => follow(`fu-${c.id}-${what}`) } : { label: 'Open', run: () => openCase(c.id) } });
    const brokerFollow = (text: string) => (tid: string) => email(c.broker.producerName, c.broker.email, subjectOf(c), text, c.id, undefined, tid);
    if (c.intakeDesign === 'v2') {
      const intake = c.intakeV2 || {};
      if (!intake.acceptedAt) {
        if (intake.replyAt) { next = 'Broker replied'; }
        else if (Object.keys(intake.asked || {}).length) { next = 'Waiting on broker'; blockers.push('Waiting on broker'); waiting(c.broker.producerName, c.broker.agency, 'Clear copy of a driver licence', today, brokerFollow('Following up on the clear copy of Darnell Brooks’s CDL.')); }
        else { const b = submissionIntakeBlockers(c, cases); intakeIssues = b.length; next = b.length ? `New submission · ${b.join(', ')}` : 'New submission'; }
        section = 'submission';
      } else if (isAgencyCase(c)) {
        const a = ws.agency || {};
        next = a.closed ? 'Quote not taken up' : a.rejection ? 'Quote rejected: follow up' : !a.carrierId ? 'Choose an external carrier' : !a.agreement ? 'Coordinate with the agency' : !a.quote ? 'Waiting on agency quote' : !a.acceptance ? 'Review and present the agency quote' : !a.servicing ? 'Bind and issue the policy' : 'In servicing';
        section = !a.carrierId ? 'carrier' : !a.agreement ? 'agency' : !a.quote ? 'agencyquote' : !a.acceptance ? 'acceptance' : 'agencybind';
      } else if (ws.bindRequest && !ws.boundAt) { next = 'Bind request received'; section = 'bind'; }
      else if (ws.brokerAsk) { next = `Broker asked: ${ws.brokerAsk}`; section = 'terms'; }
      else if (!ws.marketsConfirmed) { next = 'Choose markets'; section = 'markets'; }
      else {
        const alerts = Object.values(ws.alerts || {}) as any[];
        if (alerts.some((a) => a.status === 'With carrier')) { next = 'Waiting on Granite Bay'; blockers.push('With carrier'); waiting('Daniel Okafor', 'Granite Bay Insurance Company', 'Decision on the MVR referral', today); }
        else if (alerts.some((a) => a.status === 'With supervisor')) { next = 'Waiting on approval'; blockers.push('With senior'); }
        else if (ws.lossRequested && !ws.lossReceived) { next = 'Waiting on loss runs'; blockers.push('Waiting on broker'); waiting(c.broker.producerName, c.broker.agency, 'Loss runs Jan 2021 – Jan 2023', today, brokerFollow('Following up on the Brazos Valley Mutual loss runs for Jan 2021 – Jan 2023.')); }
        else if (ws.quotesSentVersion) { next = 'Quotes sent'; blockers.push('Waiting on broker'); waiting(c.broker.producerName, c.broker.agency, 'Response to quotes', today, brokerFollow('Checking in on the Red River Freight Lines quotes.')); }
        else next = 'Complete and quote';
      }
    } else {
      const conflicts = (c.triage || []).filter((t) => t.status === 'Mismatch');
      if (c.eligibility?.overallStatus === 'BLOCKED') { next = 'Compliance hold'; blockers.push('Compliance hold'); waiting('Compliance team', 'Ridgeline Specialty Underwriters', 'Sanctions match review', '2026-12-04'); }
      else if (r && r.fromId === viewerId && r.status === 'Pending') { next = `Waiting on ${nameOf(r.toId)}`; blockers.push('Awaiting approval'); waiting(nameOf(r.toId), 'Ridgeline Specialty Underwriters', r.type, r.at.slice(0, 10)); }
      else if (c.stepperIndex === 1 && !c.intakeReview?.acceptedAt) { next = 'New submission'; }
      else if (c.eligibility?.overallStatus === 'WARNING') { next = 'Producer licence expired'; blockers.push('Licence expired'); }
      else if (conflicts.length && c.stepperIndex <= 2) { next = `${conflicts.length} data conflicts to resolve`; blockers.push('Data conflicts'); }
      else if (uw && c.insured?.tiv > uw.guardrailLimits?.maxTiv && c.stepperIndex >= 3 && !r) { next = 'TIV above your guardrail'; blockers.push('Needs approval'); }
      else if (uw && c.rating?.totalPremium > uw.premiumLimit && c.stepperIndex >= 4 && !r) { next = 'Premium above your authority'; blockers.push('Needs approval'); }
      else if (r && r.fromId === viewerId) next = `${r.type} ${r.status.toLowerCase()}`;
      else next = 'Complete and quote';
    }
    const assigned = CASE_ASSIGNMENTS[c.id];
    const isTarget = c.targetPremium && !c.rating?.ratingEngineHit;
    const premiumValue = isTarget ? c.targetPremium : c.rating?.totalPremium || c.premiumDisplay || 0;
    const premium = Number(String(premiumValue).replace(/[^0-9.]/g, '')) || 0;
    const stage = stageOf(c);
    const lossRatio = Number(c.insured?.lossRatio) || 0;
    const conflictCount = (c.triage || []).filter((t) => t.status === 'Mismatch').length;
    const issues = intakeIssues + blockers.length + Math.max(0, conflictCount - (blockers.includes('Data conflicts') ? 1 : 0));
    const compliance = c.eligibility?.overallStatus === 'BLOCKED' || c.eligibility?.overallStatus === 'WARNING';
    const approved = r?.status === 'Approved';
    const aboveAuthority = Boolean(uw && !approved && (c.insured?.tiv > uw.guardrailLimits?.maxTiv || premium > uw.premiumLimit));
    const outsideAppetite = Boolean(uw && (lossRatio > uw.guardrailLimits?.maxLossRatio || (c.insured?.yearsInBusiness ?? 99) < (uw.guardrailLimits?.maxYearsInBusinessMin ?? 0)));
    const referral = r?.status === 'Pending' || blockers.some((b) => ['Awaiting approval', 'With senior', 'With carrier'].includes(b));
    // Indicative only: a simple, visible sum of signals already on the case. Not a rating input.
    const factors: [string, number][] = ([['Base', 20], [`Loss ratio ${lossRatio}%`, Math.round(Math.min(lossRatio, 60) * 0.6)], [`${issues} open issue(s)`, Math.min(issues * 8, 24)], ['Compliance hold', compliance ? 20 : 0], ['Above authority', aboveAuthority ? 10 : 0]] as [string, number][]).filter((f) => f[1] > 0);
    const risk = Math.min(100, factors.reduce((a, f) => a + f[1], 0));
    const open = blockers.length === 0;
    const badges: { text: string; tone: Tone }[] = [];
    if (qd < 0) badges.push({ text: 'Overdue', tone: 'red' });
    else if (qd === 0) badges.push({ text: 'Due today', tone: 'red' });
    if (ws.bindRequest && !ws.boundAt) badges.push({ text: 'Urgent', tone: 'red' });
    if (compliance) badges.push({ text: 'Compliance Hold', tone: 'yellow' });
    if (aboveAuthority) badges.push({ text: 'Authority Exceeded', tone: 'orange' });
    if (referral) badges.push({ text: 'Referral', tone: 'orange' });
    else if (aboveAuthority) badges.push({ text: 'Referral Required', tone: 'orange' });
    if (open && stage === 'Price & quote') badges.push({ text: 'Quote Ready', tone: 'blue' });
    if (open && stage === 'Bind') badges.push({ text: 'Bind Ready', tone: 'green' });
    const pipeline = referral ? 'Referral' : stage === 'Receive' ? 'New Submission' : stage === 'Review risk' ? 'Risk Analysis' : stage === 'Price & quote' ? 'Quote' : stage === 'Bind' ? 'Bind Ready' : 'Review';
    const stageName = stage === 'Receive' ? 'Submission' : stage === 'Price & quote' ? 'Quote' : stage === 'Bind' ? 'Bind' : 'Review';
    badges.push({ text: c.caseCategory === 'Renewals' ? `Renewal · ${stageName}` : stageName, tone: 'blue' });
    const severity = qd < 0 ? 100 : ws.bindRequest && !ws.boundAt ? 95 : qd === 0 ? 90 : aboveAuthority && !referral ? 80 : compliance ? 75 : conflictCount ? 40 : 0;
    const item: Item = {
      id: c.id,
      caseId: c.id,
      urgent: qd <= 0 || Boolean(ws.bindRequest && !ws.boundAt),
      action: { label: 'View', run: () => openCase(c.id, section) },
      values: {
        insured: c.insuredName,
        assignedBy: assigned ? nameOf(assigned.byId) : 'Assigned from queue',
        agency: c.broker.agency,
        producer: c.broker.producerName,
        line: c.lineName,
        businessType: c.caseCategory === 'Renewals' ? 'Renewal' : 'New business',
        stage,
        premium: premiumValue,
        quoteDue: c.quoteDueDate,
        effective: c.insured?.effectiveDate,
        channel: c.source === 'Email' ? 'Email' : 'Broker portal',
        state: c.insured?.proposedState,
        blocked: blockers.length > 0,
        issues,
        risk,
        next
      }
    };
    insights.push({ item, name: c.insuredName, premium, line: c.lineName, broker: c.broker.agency, stage, pipeline, due: !c.quoteDueDate ? '—' : qd < 0 ? `${-qd}d overdue` : qd === 0 ? 'Today' : md(c.quoteDueDate), daysToDue: qd, status: next, issues, risk, riskWhy: factors.map(([t, n]) => `${t} +${n}`).join(', '), badges, severity, blocked: blockers.length > 0, aboveAuthority, outsideAppetite, compliance, referral });
    return item;
  });

  OPEN_REQUESTS.filter((r) => r.ownerId === viewerId).forEach((r) => {
    const c = cases.find((x) => x.id === r.caseId);
    followups.push({ id: r.id, caseId: r.caseId, urgent: false, values: { insured: c?.insuredName || r.caseId, owes: r.owes, agency: r.agency, what: r.what, daysWaiting: diff(r.sentOn, today), sentOn: r.sentOn }, action: { label: 'Send follow-up', run: () => email(r.owes, r.email, c ? subjectOf(c) : r.what, `Following up on my request of ${md(r.sentOn)}: ${r.what.charAt(0).toLowerCase()}${r.what.slice(1)}.`, r.caseId, undefined, r.id) }, secondary: [{ label: 'Open', run: () => openCase(r.caseId) }] });
  });
  myBook.filter((p) => props.renewalRequests[p.id]).forEach((p) => {
    const broker = p.broker.split(' · ')[0];
    followups.push({ id: `fu-${p.id}`, urgent: false, values: { insured: p.insured, owes: broker, agency: p.broker.split(' · ')[1], what: 'Renewal submission', daysWaiting: 0, sentOn: today }, action: { label: 'Send follow-up', run: () => email(broker, p.brokerEmail, `Renewal · ${p.insured} · ${p.policyNumber}`, `Following up on the renewal submission for ${p.insured}.`, undefined, undefined, `fu-${p.id}`) } });
  });

  const taskItems: Item[] = tasks.filter((t) => t.assigneeId === viewerId && isActive(t) && t.category !== 'Referral & Approval').map((t) => ({
    id: t.id,
    caseId: t.caseId,
    urgent: Boolean(t.dueDate) && t.dueDate.slice(0, 10) <= today,
    action: { label: 'View', run: props.openTasks },
    values: { title: t.title, case: cases.find((c) => c.id === t.caseId)?.insuredName || t.caseId, category: t.category, priority: t.priority, status: t.status, due: t.dueDate, createdBy: t.createdById === 'system' ? 'System' : nameOf(t.createdById) }
  }));

  const renewalItems: Item[] = myBook.map((p) => {
    const status = props.renewalRequests[p.id] ? 'Requested' : p.renewalSubmission;
    const broker = p.broker.split(' · ')[0];
    const subject = `Renewal · ${p.insured} · ${p.policyNumber}`;
    const action = status === 'Not received'
      ? { label: 'Request renewal', run: () => email(broker, p.brokerEmail, subject, `${p.insured}'s ${p.line.toLowerCase()} policy ${p.policyNumber} expires ${md(p.expires)}. Please send the renewal submission with an updated application and loss runs valued within 90 days${p.flags.length ? `, and an update on: ${p.flags.join('; ').toLowerCase()}` : ''}.`, undefined, () => props.onRenewalRequested(p.id, clock())) }
      : status === 'Received'
      ? { label: 'Update broker', run: () => email(broker, p.brokerEmail, subject, `We have the renewal submission for ${p.insured} and will issue terms ahead of the ${md(p.expires)} expiry.`) }
      : { label: 'Send follow-up', run: () => email(broker, p.brokerEmail, subject, `Following up on the renewal submission for ${p.insured}.`, undefined, undefined, p.id) };
    return { id: p.id, urgent: diff(today, p.expires) <= 15, action, values: { insured: p.insured, agency: p.broker.split(' · ')[1], line: p.line, expires: p.expires, premium: p.premium, submission: status, flagged: p.flags.length > 0, flag: p.flags[0] || '' } };
  });

  const quoteOut = myCases.filter((c) => !c.decision && (c.ws?.quotesSentVersion ? Object.keys(c.ws.quotesSentVersion).length > 0 : c.stepperIndex === 5));
  const sentIso = (c: any) => (c.ws?.quotesSentVersion ? today : String(c.ratingQuote?.generatedAt || c.quoteDueDate || today).slice(0, 10));
  const quoteItems: Item[] = [
    ...quoteOut.map((c: any): Item => {
      const exp = String(c.ratingQuote?.validUntil || '').slice(0, 10) || addDays(sentIso(c), 30);
      const id = `qo-${c.id}`;
      return { id, caseId: c.id, urgent: diff(today, exp) <= 3, action: { label: 'Send follow-up', run: () => email(c.broker.producerName, c.broker.email, subjectOf(c), `Checking in on the quote for ${c.insuredName}. It is valid until ${md(exp)}. Let me know if you need anything changed or would like to bind.`, c.id, undefined, id) }, values: { insured: c.insuredName, line: c.lineName, agency: c.broker.agency, premium: Number(String(c.rating?.totalPremium || c.premiumDisplay || 0).replace(/[^0-9.]/g, '')) || 0, daysWaiting: Math.max(0, diff(sentIso(c), today)), expires: exp } };
    }),
    ...QUOTES_OUT.filter((q) => q.ownerId === viewerId).map((q): Item => ({ id: q.id, urgent: diff(today, q.validUntil) <= 3, action: { label: 'Send follow-up', run: () => email(q.producer, q.email, `Quote · ${q.insured}`, `Checking in on our quote for ${q.insured}, sent ${md(q.sentOn)} and valid until ${md(q.validUntil)}. Let me know if you would like any changes or are ready to bind.`, undefined, undefined, q.id) }, values: { insured: q.insured, line: q.line, agency: q.agency, premium: q.premium, daysWaiting: diff(q.sentOn, today), expires: q.validUntil } }))
  ];
  const endorsementItems: Item[] = ENDORSEMENTS.filter((e) => e.ownerId === viewerId).map((e): Item => {
    const body = e.status === 'Information requested' ? `Following up on the information I need to price the change on ${e.policyNumber}: ${e.change.toLowerCase()}.` : e.status === 'Quoted' ? `Following up on the endorsement quote for ${e.policyNumber}: ${e.change.toLowerCase()}. It needs to be accepted before ${md(e.effective)}.` : `Thanks for the endorsement request on ${e.policyNumber}: ${e.change.toLowerCase()}. I am reviewing it and will come back with terms before the ${md(e.effective)} effective date.`;
    return {
      id: e.id,
      urgent: diff(today, e.respondBy) <= 0,
      action: { label: 'View', run: () => setEndorsementView(e.id) },
      secondary: [{ label: 'Send email', run: () => email(e.producer, e.email, `Endorsement · ${e.insured} · ${e.policyNumber}`, body, undefined, undefined, e.id) }],
      values: { insured: e.insured, policy: e.policyNumber, agency: e.agency, producer: e.producer, line: e.line, businessType: 'Endorsement', stage: e.status === 'New' ? 'Receive' : e.status === 'Quoted' ? 'Price & quote' : 'Complete application', premium: e.premiumChange, quoteDue: e.respondBy, effective: e.effective, issues: e.status === 'Information requested' ? 1 : 0, next: e.status === 'New' ? `Review the request: ${e.change}` : e.status === 'Quoted' ? `Quote sent · ${e.change}` : `Waiting on the broker · ${e.change}` }
    };
  });
  const approvalItems: Item[] = [];
  const linkedTasks = new Set<string>(cases.flatMap((c) => Object.values(c.ws?.alerts || {}).map((a: any) => a.taskId).filter(Boolean)));
  const decisions: Record<string, { approve: () => void; decline: () => void; withCondition?: () => void; sendBack?: () => void }> = {};
  cases.forEach((c) => {
    if (viewer.role === 'Senior') {
      const r = referralOf(c);
      if (r && r.toId === viewerId && r.status === 'Pending') {
        const id = `${c.id}-ref`;
        approvalItems.push({ id, caseId: c.id, urgent: false, action: { label: 'Open case', run: () => openCase(c.id) }, values: { insured: c.insuredName, requestedBy: nameOf(r.fromId), type: r.type, premium: c.rating?.totalPremium || 0, reason: `${r.reason}${r.note ? ` · “${r.note}”` : ''}`, quoteDue: c.quoteDueDate } });
        const decide = (status: string) => { updateCase(c.id, (x) => ({ ...x, uwReferral: { ...r, status, decidedAt: now, decisionNote: notes[id] || '' }, referralTrail: [...(x.referralTrail || []), { id: `REF-${Date.now()}`, type: r.type, fromId: r.fromId, toId: viewerId, reason: r.reason, timestamp: `Today · ${clock()}` }] })); showToast(`${r.type} ${status.toLowerCase()} · ${c.insuredName}`); };
        decisions[id] = { approve: () => decide('Approved'), decline: () => decide('Declined') };
      }
      Object.entries(c.ws?.alerts || {}).forEach(([aid, a]: [string, any]) => {
        const owner = underwriters.find((u) => u.id === c.ownerId);
        if (a.status !== 'With supervisor' || (a.toId ? a.toId !== viewerId : owner?.seniorId !== viewerId)) return;
        const id = `${c.id}-${aid}`;
        approvalItems.push({ id, caseId: c.id, urgent: false, action: { label: 'Open case', run: () => openCase(c.id, 'underwriting') }, values: { insured: c.insuredName, requestedBy: owner.name, type: a.text?.includes('Premium') ? 'Premium referral' : 'Authority referral', premium: c.targetPremium || 0, reason: `${a.text || 'Above authority'}${a.detail ? ' · ' + a.detail : ''}${a.note ? ` · “${a.note}”` : ''}`, quoteDue: c.quoteDueDate } });
        const decide = (ok: boolean, mode: 'plain' | 'cond' | 'back' = 'plain') => {
          const note = (notes[id] || '').trim();
          updateCase(c.id, (x) => {
            const w = x.ws || {};
            const cond = mode === 'cond' && note ? [{ id: `c-ref-${aid}`, type: 'Pre-bind', text: note, status: 'Open', from: viewer.name }] : [];
            return { ...x, ws: { ...w, conditions: [...(w.conditions || []).filter((q) => !cond.some((n) => n.id === q.id)), ...cond], alerts: { ...(w.alerts || {}), [aid]: { ...a, status: ok ? 'Approved' : 'Open', by: viewer.name, at: clock(), note: note || (ok ? 'Approved' : 'Declined'), decided: ok ? 'approved' : mode === 'back' ? 'returned' : 'declined' } }, activity: [...(w.activity || []), { at: clock(), who: viewer.name, text: `${ok ? (cond.length ? 'Approved with a condition' : 'Approved') : mode === 'back' ? 'Sent back' : 'Declined'}: ${a.text || aid}` }] } };
          });
          if (a.taskId) props.onTaskStatus?.(a.taskId, 'Completed');
          showToast(ok ? (mode === 'cond' ? 'Approved with a condition.' : 'Approved.') : mode === 'back' ? 'Sent back to the underwriter.' : 'Declined.');
        };
        decisions[id] = { approve: () => decide(true), decline: () => decide(false), withCondition: () => decide(true, 'cond'), sendBack: () => decide(false, 'back') };
      });
    }
    if (viewer.role === 'Carrier') {
      Object.entries(c.ws?.alerts || {}).forEach(([aid, a]: [string, any]) => {
        if (a.status !== 'With carrier') return;
        const id = `${c.id}-${aid}`;
        const reyes = aid === 'gb-mvr';
        const exception = aid.startsWith('appetite-');
        const label = reyes ? 'Product rule referral' : exception ? 'Appetite exception' : 'Filing referral';
        approvalItems.push({ id, caseId: c.id, urgent: false, action: { label: 'Open case', run: () => openCase(c.id, 'underwriting') }, values: { insured: c.insuredName, requestedBy: 'Ridgeline Specialty Underwriters', type: label, premium: c.targetPremium || 0, reason: `${a.text || 'Referral'}${a.detail ? ' · ' + a.detail : ''}${a.note ? ` · “${a.note}”` : ''}`, quoteDue: c.quoteDueDate } });
        const decide = (ok: boolean, mode: 'plain' | 'cond' | 'back' = 'plain') => {
          const noteText = (notes[id] || '').trim();
          updateCase(c.id, (x) => {
            const w = x.ws || {};
            const extra = mode === 'cond' && noteText ? [{ id: `c-ref-${aid}`, type: 'Pre-bind', text: noteText, status: 'Open', from: viewer.name }] : [];
            const add = !ok ? [] : reyes
              ? [{ id: 'c-reyes', type: 'Pre-bind', text: "Insured's signed acknowledgement that Tomas Reyes is limited to intrastate runs", status: 'Open', from: viewer.name }, { id: 'c-reyes-mvr', type: 'Post-bind', text: 'MVR re-check for Tomas Reyes at 6 months', status: 'Open', from: viewer.name }]
              : exception ? [] : [{ id: 'c-states', type: 'Post-bind', text: 'Mileage by state at 6 months, to confirm operations stay within the filed states', status: 'Open', from: viewer.name }];
            const conditions = [...(w.conditions || []).filter((q) => ![...add, ...extra].some((n) => n.id === q.id)), ...add, ...extra];
            const defaultNote = !ok ? 'Declined.' : reyes ? 'Approved. Tomas Reyes limited to intrastate runs; MVR re-check at 6 months.' : exception ? 'Approved as an exception for this account.' : 'Approved for the operating states with a mileage check at 6 months.';
            return { ...x, ws: { ...w, conditions, alerts: { ...w.alerts, [aid]: { ...a, status: ok ? 'Carrier approved' : 'Open', by: viewer.name, at: clock(), note: noteText || defaultNote, decided: ok ? 'approved' : mode === 'back' ? 'returned' : 'declined' } }, activity: [...(w.activity || []), { at: clock(), who: `${viewer.name} (Granite Bay)`, text: `${ok ? (extra.length ? 'Approved with a condition' : 'Approved') : mode === 'back' ? 'Sent back' : 'Declined'} referral: ${a.text || aid}` }] } };
          });
          if (a.taskId) props.onTaskStatus?.(a.taskId, 'Completed');
          showToast(ok ? (mode === 'cond' ? 'Approved with a condition.' : 'Approved.') : mode === 'back' ? 'Sent back to the underwriter.' : 'Declined.');
        };
        decisions[id] = { approve: () => decide(true), decline: () => decide(false), withCondition: () => decide(true, 'cond'), sendBack: () => decide(false, 'back') };
      });
    }
  });

  // Tasks of the "Referral & Approval" kind that are not already shown as a referral above belong here too.
  tasks.filter((t) => t.assigneeId === viewerId && isActive(t) && t.category === 'Referral & Approval' && !linkedTasks.has(t.id)).forEach((t) => {
    const c = cases.find((x) => x.id === t.caseId);
    approvalItems.push({ id: t.id, caseId: t.caseId, urgent: Boolean(t.dueDate) && t.dueDate.slice(0, 10) <= today, action: { label: 'View', run: props.openTasks }, values: { insured: c?.insuredName || t.caseId, requestedBy: t.createdById === 'system' ? 'System' : nameOf(t.createdById), type: 'Approval task', premium: Number(String(c?.rating?.totalPremium || c?.targetPremium || 0).replace(/[^0-9.]/g, '')) || 0, reason: t.title, quoteDue: t.dueDate } });
  });
  DEFS.followups = DEFS.followups.map((d) => (d.key === 'owes' ? { ...d, options: uniq(followups.map((f) => String(f.values.owes))) } : d.key === 'agency' ? { ...d, options: uniq(followups.map((f) => String(f.values.agency))) } : d));
  const ITEMS: Record<Source, Item[]> = { cases: caseItems, board: caseItems, quotes: quoteItems, endorsements: endorsementItems, tasks: taskItems, followups, approvals: approvalItems, renewals: renewalItems, calendar: [] };

  // -------------------------------------------------------------------------
  // Rendering helpers
  // -------------------------------------------------------------------------
  const fmt = (source: Source, key: string, v: Item['values'][string]) => {
    const def = DEFS[source].find((d) => d.key === key);
    if (v === undefined || v === '') return '—';
    if (!def) return String(v);
    if (def.type === 'amount') { const n = Number(v); return n < 0 ? `-${money(-n)}` : money(n); }
    if (def.type === 'bool') return v ? 'Yes' : 'No';
    if (def.type === 'date') { const d = diff(today, String(v)); return d < 0 ? `${-d}d overdue` : d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : `${wd(String(v))} ${md(String(v))}`; }
    if (key === 'daysWaiting') return `${v} day${v === 1 ? '' : 's'}`;
    return String(v);
  };
  const listBody = (w: Widget) => {
    const pipeIds = new Set(insights.filter((i) => i.pipeline === pipeFilter).map((i) => i.item.id));
    const pilotIds = new Set(w.source === 'cases' ? cases.filter((c) => c.intakeDesign === 'v2').map((c) => c.id) : []);
    const matched = apply(ITEMS[w.source], w, DEFS[w.source], today).filter((r) => !(w.source === 'cases' && pipeFilter) || pipeIds.has(r.item.id));
    const everything = [...matched.filter((r) => pilotIds.has(r.item.id)), ...matched.filter((r) => !pilotIds.has(r.item.id))];
    const asleep = everything.filter((r) => isSnoozed(r.item.id));
    const ranked = showSnoozed ? everything : everything.filter((r) => !isSnoozed(r.item.id));
    const snoozedBar = asleep.length > 0 && <button type="button" onClick={() => setShowSnoozed(!showSnoozed)} className="w-full py-2 text-stone-500 hover:text-[#9A3412]"><Clock className="inline w-3.5 h-3.5 mr-1 -mt-0.5" aria-hidden="true" />{showSnoozed ? 'Hide snoozed' : `${asleep.length} snoozed`}</button>;
    if (!ranked.length) return <div className="-mx-4 -my-3"><p className="py-4 text-center text-stone-500">{asleep.length ? 'Everything here is snoozed.' : w.source === 'approvals' ? 'Nothing waiting on you.' : 'Nothing to show.'}</p>{snoozedBar}</div>;
    const all = expandedLists.includes(w.id);
    const shown = all ? ranked : ranked.slice(0, w.limit);
    const primaryKey = SOURCE_INFO[w.source].primary;
    const groupOf = (i: Item) => String(i.values[w.groupBy] ?? '—');
    const tiered = !w.groupBy && w.rules.length > 0;
    const tierKey = (r: Ranked) => (pilotIds.has(r.item.id) ? 'f' : r.pinned ? 'p' : r.rule === Infinity ? 'z' : String(r.rule));
    const keyOf = (r: Ranked) => (tiered ? tierKey(r) : w.groupBy ? groupOf(r.item) : '');
    const groups = tiered ? [...new Set(shown.map(tierKey))] : w.groupBy ? uniq(shown.map((r) => groupOf(r.item))) : [''];
    const tierHead = (k: string): [string, string] => (k === 'f' ? ['Working on now', ''] : k === 'p' ? ['Overdue and due today', ''] : k === 'z' ? ['Everything else', ''] : [Number(k) === 0 ? 'Do first' : Number(k) === 1 ? 'Do next' : 'Then', w.rules[Number(k)].conditions.map((c) => describeCondition(c, DEFS[w.source])).join(' and ')]);
    const narrow = false;

    // Fields shown under the name; everything else the person selected gets its own column.
    const SUB: Partial<Record<Source, string[]>> = {
      cases: ['line', 'agency'],
      tasks: narrow ? ['case', 'status', 'createdBy', 'category'] : ['case'],
      followups: narrow ? ['owes', 'agency', 'what', 'sentOn'] : ['what'],
      renewals: narrow ? ['line', 'agency', 'premium', 'submission', 'flag'] : ['line', 'agency', 'flag'],
      approvals: ['reason'],
      quotes: ['line', 'agency'],
      endorsements: ['line', 'agency']
    };
    const under = w.columns.filter((k) => SUB[w.source]?.includes(k) || (k === 'next' && w.columns.includes('stage')) || k === primaryKey);
    const ORDER = ['stage', 'owes', 'requestedBy', 'type', 'priority', 'premium', 'quoteDue', 'due', 'expires', 'daysWaiting', 'issues', 'risk', 'submission', 'status'];
    const rank = (k: string) => { const n = ORDER.indexOf(k); return n < 0 ? ORDER.length : n; };
    const cols = w.columns.filter((k) => !under.includes(k)).sort((x, y) => rank(x) - rank(y));
    const HEAD: Record<string, string> = { premium: 'Premium', quoteDue: 'Due', due: 'Due', daysWaiting: 'Waiting', issues: 'Issues', risk: 'Risk', owes: 'Owed by', submission: 'Status', agency: 'Broker', next: 'Next step', reason: 'Why', approver: 'Approver', change: 'Change', premiumChange: 'Premium change', effective: 'Effective' };
    const FIRST: Partial<Record<Source, string>> = { cases: 'Insured', tasks: 'Task', followups: 'Insured', approvals: 'Insured', renewals: 'Insured', quotes: 'Insured', endorsements: 'Insured' };
    const headOf = (k: string) => HEAD[k] || DEFS[w.source].find((d) => d.key === k)?.label || k;
    const centred = ['issues', 'risk'];
    const right = ['premium', 'premiumChange'];
    const align = (k: string) => (centred.includes(k) ? 'text-center' : right.includes(k) ? 'text-right' : 'text-left');
    const SUBMISSION: Record<string, Tone> = { Received: 'green', Requested: 'blue', 'Not received': 'orange' };
    const PRIORITY: Record<string, Tone> = { High: 'red', Medium: 'orange', Low: 'stone' };

    const dueTone = (item: Item): Tone | null => {
      if (w.source === 'followups') { const d = Number(item.values.daysWaiting); return d >= 5 ? 'red' : d >= 2 ? 'orange' : null; }
      const when = w.source === 'renewals' || w.source === 'quotes' ? item.values.expires : w.source === 'tasks' ? item.values.due : w.source === 'endorsements' ? item.values.quoteDue : undefined;
      if (!when) return null;
      const d = diff(today, String(when));
      if (w.source === 'renewals') return d <= 30 ? 'red' : d <= 60 ? 'orange' : 'purple';
      if (w.source === 'quotes') return d <= 3 ? 'red' : d <= 7 ? 'orange' : null;
      if (w.source === 'endorsements') return d <= 2 ? 'red' : d <= 7 ? 'orange' : null;
      return d <= 0 ? 'red' : null;
    };

    const cell = (item: Item, k: string) => {
      const v = item.values[k];
      const x = w.source === 'cases' ? insights.find((i) => i.item.id === item.id) : undefined;
      if (k === 'stage') return <><span className="font-semibold text-stone-800">{fmt(w.source, k, v)}</span>{under.includes('next') && <span className="block text-stone-500 leading-tight">{String(item.values.next)}</span>}</>;
      if (k === 'risk' && x) return <span title={`Indicative risk score: ${x.riskWhy}`} className={`inline-block min-w-[30px] rounded-md px-1.5 py-0.5 font-bold tabular-nums ${x.risk >= 60 ? 'bg-red-50 text-red-700' : x.risk >= 40 ? 'bg-orange-50 text-orange-700' : 'bg-emerald-50 text-emerald-700'}`}>{x.risk}</span>;
      if (k === 'issues') return Number(v) ? <span className="inline-block min-w-[22px] rounded-full bg-red-50 text-red-700 font-bold tabular-nums px-1.5">{String(v)}</span> : <span className="text-stone-400">0</span>;
      if (k === 'priority') return <Badge tone={PRIORITY[String(v)] || 'stone'}>{String(v)}</Badge>;
      if (k === 'submission') return <Badge tone={SUBMISSION[String(v)] || 'stone'}>{String(v)}</Badge>;
      if (k === 'premium') return <span className="font-semibold tabular-nums text-[#1E1B18]">{fmt(w.source, k, v)}</span>;
      if (k === 'daysWaiting') { const t = dueTone(item); return t ? <Badge tone={t}>{fmt(w.source, k, v)}</Badge> : <span className="whitespace-nowrap">{fmt(w.source, k, v)}</span>; }
      if (k === 'quoteDue' || k === 'due' || k === 'expires') {
        const text = fmt(w.source, k, v);
        const late = text.includes('overdue') || text === 'Today';
        const days = k === 'expires' && v ? diff(today, String(v)) : null;
        return <><span className={`whitespace-nowrap ${late ? 'font-bold text-red-700' : 'text-stone-800'}`}>{text}</span>{days !== null && <span className="block mt-0.5"><Badge tone={dueTone(item) || 'stone'}>{days < 0 ? 'Expired' : `${days} days`}</Badge></span>}</>;
      }
      return <span>{fmt(w.source, k, v)}</span>;
    };

    const rows = (list: typeof shown) => list.map((r) => {
      const item = r.item;
      const x = w.source === 'cases' ? insights.find((i) => i.item.id === item.id) : undefined;
      const flags = x ? x.badges.filter((bd) => bd.tone !== 'blue' || bd.text === 'Quote Ready') : [];
      const raw = x ? flags[0]?.tone : dueTone(item);
      const tone: Tone = raw || (tiered && (r.pinned || r.rule === 0) ? 'orange' : tiered && r.rule === 1 ? 'yellow' : x ? 'blue' : 'stone');
      const name = String(item.values[primaryKey] ?? '');
      return (
        <React.Fragment key={item.id}>
          <tr className="border-b border-[#F0EBE6] hover:bg-[#FDF8F5] transition-colors align-top">
            <td className={`border-l-4 ${toneBar(tone)} py-2.5 pl-2.5 pr-2`}>
              {item.caseId && (w.source === 'cases' || w.source === 'followups' || w.source === 'approvals' || w.source === 'quotes')
                ? <button type="button" onClick={() => openCase(item.caseId!)} className="block text-left font-bold text-[#1E1B18] leading-snug hover:text-[#9A3412] hover:underline">{name}</button>
                : <span className="block font-bold text-[#1E1B18] leading-snug">{name}</span>}
              {isSnoozed(item.id) && <span className="block text-[11px] text-stone-400">Snoozed until {md(snoozed[item.id])}</span>}
              {under.length > 0 && under.some((k) => k !== 'next') && <span className="block text-stone-500 leading-snug">{under.filter((k) => k !== 'next' && k !== primaryKey).map((k) => fmt(w.source, k, item.values[k])).filter((t) => t !== '—').join(' · ')}</span>}
              {flags.length > 0 && <span className="mt-1 flex flex-wrap items-center gap-1">
                {flags.map((bd) => <Badge key={bd.text} tone={bd.tone}>{bd.text}</Badge>)}
              </span>}
            </td>
            {cols.map((k) => <td key={k} className={`px-2 py-2.5 ${align(k)}`}>{cell(item, k)}</td>)}
            <td className="py-2 pl-2 pr-3 align-middle">
              <div className="flex items-center justify-end gap-1.5">
                {decisions[item.id] ? <button type="button" aria-expanded={deciding === item.id} className={`${soft} w-[128px]`} onClick={() => setDeciding(deciding === item.id ? null : item.id)}>Decide</button> : item.action && <button type="button" className={`${soft} w-[128px]`} onClick={item.action.run}>{actionLabel(item.action.label)}</button>}
                <button type="button" className={iconBtn} aria-label={isSnoozed(item.id) ? `Bring back ${name}` : `Remind me later about ${name}`} title={isSnoozed(item.id) ? 'Bring it back now' : 'Remind me later'} onClick={() => (isSnoozed(item.id) ? wake(item.id) : setSnoozeMenu(snoozeMenu === item.id ? null : item.id))}><Clock className="w-3.5 h-3.5" aria-hidden="true" /></button>
              </div>
            </td>
          </tr>
          {snoozeMenu === item.id && <tr className="border-b border-[#F0EBE6] bg-[#FDF8F5]"><td colSpan={cols.length + 2} className={`border-l-4 ${toneBar(tone)} px-2.5 py-2`}>{snoozeOptions(item.id)}</td></tr>}
          {decisions[item.id] && deciding === item.id && <tr className="border-b border-[#F0EBE6]"><td colSpan={cols.length + 2} className={`border-l-4 ${toneBar(tone)} px-2.5 pb-2.5`}>
            <div className="space-y-2">
              <input aria-label="Note" value={notes[item.id] || ''} onChange={(e) => setNotes((n) => ({ ...n, [item.id]: e.target.value }))} placeholder="Note. Required to send back or to approve with it as a condition" className={`${input} w-full`} />
              <div className="flex flex-wrap items-center justify-end gap-1.5">
                {item.action && <button type="button" className={`${rowBtn} border border-[#E6E0D8] bg-white text-stone-700 hover:border-[#9A3412]`} onClick={item.action.run}>Open case</button>}
                <button type="button" className={`${rowBtn} border border-[#E6E0D8] bg-white text-stone-700 hover:border-red-400 hover:text-red-700`} onClick={() => { decisions[item.id].decline(); setDeciding(null); }}>Decline</button>
                {decisions[item.id].sendBack && <button type="button" disabled={!(notes[item.id] || '').trim()} title="Return to the underwriter with your note" className={`${rowBtn} border border-[#E6E0D8] bg-white text-stone-700 hover:border-[#9A3412] disabled:opacity-40`} onClick={() => { decisions[item.id].sendBack!(); setDeciding(null); }}>Send back</button>}
                {decisions[item.id].withCondition && <button type="button" disabled={!(notes[item.id] || '').trim()} title="Approve, and add your note as a pre-bind condition" className={`${rowBtn} border border-[#9A3412] bg-white text-[#9A3412] disabled:opacity-40`} onClick={() => { decisions[item.id].withCondition!(); setDeciding(null); }}>Approve if</button>}
                <button type="button" className={`${rowBtn} bg-[#9A3412] hover:bg-[#7C2D12] text-white`} onClick={() => { decisions[item.id].approve(); setDeciding(null); }}>Approve</button>
              </div>
            </div>
          </td></tr>}
        </React.Fragment>
      );
    });

    return (
      <div className="-mx-4 -my-3">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-[#F6F3EF] border-b border-[#EAE4DE] text-[10px] font-bold uppercase tracking-wider text-stone-500">
                <th scope="col" className="py-2 pl-3.5 pr-2 text-left">{FIRST[w.source]}</th>
                {cols.map((k) => <th key={k} scope="col" className={`px-2 py-2 whitespace-nowrap ${align(k)}`}>{headOf(k)}</th>)}
                <th scope="col" className="py-2 pl-2 pr-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => (
                <React.Fragment key={g || 'all'}>
                  {g && <tr className="bg-[#FAF8F6]"><th scope="colgroup" colSpan={cols.length + 2} className="px-3.5 py-1.5 text-left text-[11px] font-semibold text-stone-600">{tiered ? <>{tierHead(g)[0]}{tierHead(g)[1] && <span className="ml-2 font-normal text-stone-500">{tierHead(g)[1]}</span>}</> : g}</th></tr>}
                  {rows(shown.filter((r) => !g || keyOf(r) === g))}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
        {snoozedBar}
        {ranked.length > w.limit && <button type="button" onClick={() => setExpandedLists((l) => (all ? l.filter((id) => id !== w.id) : [...l, w.id]))} className="w-full py-2 font-semibold text-[#9A3412] hover:bg-[#FDF8F5]">{all ? 'Show less' : `Show ${ranked.length - w.limit} more`}</button>}
      </div>
    );
  };

  const sendDraft = () => {
    if (!draft) return;
    if (draft.caseId) updateCase(draft.caseId, (x) => ({ ...x, messages: [...(x.messages || []), { id: `MSG-${Date.now()}`, sender: 'Underwriter', author: viewer.name, timestamp: `Today · ${clock()}`, subject: draft.subject, text: draft.text, attachment: null }] }));
    draft.onSent?.();
    if (draft.trackId) { const next = { ...chased, [draft.trackId]: { on: today, remind: draft.remind ? draft.days || 3 : 0 } }; setChasedMap((m) => ({ ...m, [viewerId]: next })); saveChased(viewerId, next); }
    showToast(draft.trackId && draft.remind ? `Email sent to ${draft.to}. I will remind you in ${draft.days || 3} day${(draft.days || 3) > 1 ? 's' : ''} if there is no reply.` : `Email sent to ${draft.to}.`);
    setDraft(null);
  };

  // -------------------------------------------------------------------------
  // Tabs, nudges and snooze
  // -------------------------------------------------------------------------
  const tabs = config.widgets.filter((w) => w.source !== 'calendar' && w.source !== 'board');
  const active = tabs.find((w) => w.id === activeTab) || tabs[0];
  const tabStat = (w: Widget) => {
    const r = apply(ITEMS[w.source], w, DEFS[w.source], today).filter((x) => !isSnoozed(x.item.id));
    return { n: r.length, first: w.rules.length || w.pinUrgent ? r.filter((x) => x.pinned || x.rule === 0).length : 0 };
  };
  const receivedIso = (c: any) => { const m = /(\w{3}) (\d{1,2}), (\d{4})/.exec(c.receivedAt || ''); return m ? new Date(`${m[1]} ${m[2]}, ${m[3]} 00:00:00 UTC`).toISOString().slice(0, 10) : today; };
  const approvalsTab = tabs.find((w) => w.source === 'approvals');
  const nudges: Nudge[] = (() => {
    const list: Nudge[] = [
      ...followups.filter((f) => Number(f.values.daysWaiting) >= 5).map((f): Nudge => ({ id: f.id, title: String(f.values.insured), reason: `Waiting ${f.values.daysWaiting} days on ${f.values.owes}`, detail: String(f.values.what), tone: 'red', rank: 60 + Number(f.values.daysWaiting), action: f.action })),
      ...insights.filter((i) => i.daysToDue < 0).map((i): Nudge => ({ id: i.item.id, title: i.name, reason: `Quote was due ${-i.daysToDue} day${i.daysToDue === -1 ? '' : 's'} ago`, detail: i.status, tone: 'red', rank: 90, action: i.item.action })),
      ...insights.filter((i) => i.stage === 'Receive').flatMap((i): Nudge[] => {
        const c = cases.find((x) => x.id === i.item.id);
        const age = c ? diff(receivedIso(c), today) : 0;
        return age >= 1 ? [{ id: i.item.id, title: i.name, reason: `Received ${age} day${age === 1 ? '' : 's'} ago, not yet acknowledged`, detail: `${i.line} · ${i.broker}`, tone: age >= 2 ? 'red' : 'orange', rank: 70 + age, action: i.item.action }] : [];
      }),
      ...quoteItems.flatMap((q): Nudge[] => {
        const left = diff(today, String(q.values.expires));
        const out = Number(q.values.daysWaiting);
        const detail = `${q.values.agency} · ${q.values.line}`;
        if (left <= 3) return [{ id: q.id, title: String(q.values.insured), reason: left < 0 ? 'Quote has expired' : `Quote expires in ${left} day${left === 1 ? '' : 's'}`, detail, tone: 'red', rank: 85, action: q.action }];
        return out >= 5 ? [{ id: q.id, title: String(q.values.insured), reason: `Quote out ${out} days with no reply`, detail, tone: 'orange', rank: 55 + out, action: q.action }] : [];
      }),
      ...approvalItems.filter((a) => a.values.quoteDue && diff(today, String(a.values.quoteDue)) <= 2).map((a): Nudge => ({ id: a.id, title: String(a.values.insured), reason: `${a.values.requestedBy} is waiting on your decision`, detail: String(a.values.type), tone: 'orange', rank: 80, action: { label: 'Review', run: () => approvalsTab && setActiveTab(approvalsTab.id) } })),
      ...taskItems.filter((t) => String(t.values.due || '9999').slice(0, 10) < today).map((t): Nudge => ({ id: t.id, title: String(t.values.title), reason: `Task overdue by ${-diff(today, String(t.values.due).slice(0, 10))} day${diff(today, String(t.values.due).slice(0, 10)) === -1 ? '' : 's'}`, detail: String(t.values.case), tone: 'red', rank: 75, action: t.action }))
    ];
    const seen = new Set<string>();
    return list
      .filter((n) => !isSnoozed(n.id))
      .filter((n) => { const c = chased[n.id]; return !c || (c.remind > 0 && diff(c.on, today) >= c.remind); })
      .map((n) => { const c = chased[n.id]; return c ? { ...n, reason: `No reply ${diff(c.on, today)} day${diff(c.on, today) === 1 ? '' : 's'} after your follow-up on ${md(c.on)}`, rank: n.rank + 5 } : n; })
      .sort((a, b) => b.rank - a.rank).filter((n) => !seen.has(n.id) && seen.add(n.id)).slice(0, 4);
  })();
  const snoozeOptions = (id: string) => (
    <span className="flex flex-wrap items-center gap-1.5">
      <span className="text-stone-500">Remind me</span>
      {([['Tomorrow', 1], ['In 3 days', 3], ['Next week', 7]] as [string, number][]).map(([l, n]) => <button key={l} type="button" className={`${rowBtn} border border-[#E6E0D8] bg-white text-stone-700 hover:border-[#9A3412]`} onClick={() => snooze(id, n)}>{l}</button>)}
      <button type="button" className={`${rowBtn} text-stone-500 hover:text-stone-800`} onClick={() => setSnoozeMenu(null)}>Cancel</button>
    </span>
  );
  const seniorName = uw?.seniorId ? nameOf(uw.seniorId) : '';
  // -------------------------------------------------------------------------
  // Side column data
  // -------------------------------------------------------------------------
  const allItems = [...caseItems, ...taskItems, ...followups, ...approvalItems, ...renewalItems];
  const dayLabel = (iso: string) => { const d = diff(today, iso); return d === 0 ? 'Today' : d === 1 ? 'Tomorrow' : `${wd(iso)} ${md(iso)}`; };
  const planner = (() => {
    type Ev = { id: string; date: string; title: string; what: string; run?: () => void };
    const nudged = new Set(nudges.map((n) => n.id));
    const nameFor = (id: string) => { const i = allItems.find((x) => x.id === id); return i ? String(i.values.insured ?? i.values.title ?? id) : id; };
    const evs: Ev[] = [
      ...taskItems.filter((t) => t.values.due && !nudged.has(t.id)).map((t): Ev => ({ id: `t-${t.id}`, date: String(t.values.due).slice(0, 10), title: String(t.values.title), what: `Task · ${t.values.case}`, run: t.action?.run })),
      ...caseItems.filter((i) => i.values.quoteDue && !nudged.has(i.id)).map((i): Ev => ({ id: `q-${i.id}`, date: String(i.values.quoteDue), title: String(i.values.insured), what: 'Quote due', run: i.action?.run })),
      ...caseItems.filter((i) => i.values.effective && !nudged.has(i.id)).map((i): Ev => ({ id: `e-${i.id}`, date: String(i.values.effective), title: String(i.values.insured), what: 'Policy effective', run: i.action?.run })),
      ...renewalItems.map((i): Ev => ({ id: `x-${i.id}`, date: String(i.values.expires), title: String(i.values.insured), what: 'Policy expires', run: i.action?.run })),
      ...approvalItems.filter((a) => a.values.quoteDue).map((a): Ev => ({ id: `a-${a.id}`, date: String(a.values.quoteDue).slice(0, 10), title: String(a.values.insured), what: `Decision needed · ${a.values.type}`, run: () => approvalsTab && setActiveTab(approvalsTab.id) })),
      ...Object.entries(snoozed).filter(([id, until]) => until > today && allItems.some((i) => i.id === id)).map(([id, until]): Ev => ({ id: `s-${id}`, date: until, title: nameFor(id), what: 'Back from snooze', run: allItems.find((i) => i.id === id)?.action?.run })),
      ...Object.entries(chased).filter(([id, c]) => c.remind > 0 && allItems.some((i) => i.id === id)).map(([id, c]): Ev => ({ id: `c-${id}`, date: addDays(c.on, c.remind), title: nameFor(id), what: 'Check for a reply', run: allItems.find((i) => i.id === id)?.action?.run }))
    ].filter((e) => e.date >= today && e.date <= addDays(today, 7));
    // Your own reminders always make the list; the rest fill it up to eight rows.
    const mine = evs.filter((e) => e.id.startsWith('s-') || e.id.startsWith('c-'));
    const shown = [...mine, ...evs.filter((e) => !mine.includes(e)).slice(0, Math.max(0, 8 - mine.length))].sort((x, y) => x.date.localeCompare(y.date));
    const days = [...new Set(shown.map((e) => e.date))];
    return days.map((d) => ({ date: d, items: shown.filter((e) => e.date === d) }));
  })();
  const replies = myCases.flatMap((c: any) => {
    const fresh = ((c.ws?.inbox || []) as any[]).filter((e) => (e.lines || []).some((l: any) => l.status === 'New'));
    if (fresh.length) return [{ id: `in-${c.id}`, title: c.insuredName, text: `${c.broker.producerName} replied · ${fresh.reduce((a, e) => a + e.lines.filter((l: any) => l.status === 'New').length, 0)} to review`, run: () => openCase(c.id, 'requirements') }];
    if (c.intakeV2?.replyAt && !c.intakeV2?.acceptedAt) return [{ id: `rp-${c.id}`, title: c.insuredName, text: `${c.broker.producerName} replied to your request`, run: () => openCase(c.id, 'submission') }];
    const m = ((c.messages || []) as any[]).filter((x) => x.sender !== 'Underwriter').slice(-1)[0];
    return m ? [{ id: `ms-${c.id}`, title: c.insuredName, text: `${m.author || m.sender}: ${m.subject || String(m.text || '').slice(0, 60)}`, run: () => openCase(c.id) }] : [];
  }).slice(0, 4);
  const headsUp = insights.filter((i) => i.aboveAuthority && !i.referral).slice(0, 3).map((i) => {
    const c = cases.find((x) => x.id === i.item.id);
    const reason = uw && i.premium > uw.premiumLimit ? `Premium ${shortMoney(i.premium)} is over your ${shortMoney(uw.premiumLimit)}` : `TIV ${shortMoney(Number(c?.insured?.tiv) || 0)} is over your ${shortMoney(uw?.guardrailLimits?.maxTiv || 0)}`;
    return { id: i.item.id, title: i.name, text: reason, run: () => openCase(i.item.id, 'underwriting') };
  });
  const sentForApproval = myCases.flatMap((c: any) => {
    const r = referralOf(c);
    const legacy = r && r.fromId === viewerId && r.status === 'Pending' ? [{ id: `rf-${c.id}`, title: c.insuredName, text: `${r.type} · with ${nameOf(r.toId)}${diff(r.at.slice(0, 10), today) > 0 ? ` · ${diff(r.at.slice(0, 10), today)}d` : ''}`, run: () => openCase(c.id) }] : [];
    const alertsOut = Object.entries(c.ws?.alerts || {}).filter(([, a]: [string, any]) => a.status === 'With supervisor' || a.status === 'With carrier').map(([aid, a]: [string, any]) => ({ id: `al-${c.id}-${aid}`, title: c.insuredName, text: `${a.text || 'Referral'} · with ${a.status === 'With carrier' ? a.to || 'Granite Bay' : a.to || nameOf(uw?.seniorId || '')}`, run: () => openCase(c.id, 'underwriting') }));
    return [...legacy, ...alertsOut];
  }).slice(0, 3);
  const decidedMine = myCases.flatMap((c: any) => {
    const r = referralOf(c);
    const legacy = r && r.fromId === viewerId && (r.status === 'Approved' || r.status === 'Declined') ? [{ id: `dr-${c.id}`, title: c.insuredName, text: `${r.status} by ${nameOf(r.toId)}${r.decisionNote ? ` · ${r.decisionNote}` : ''}`, run: () => openCase(c.id) }] : [];
    const fromAlerts = Object.entries(c.ws?.alerts || {}).filter(([, a]: [string, any]) => a.decided).map(([aid, a]: [string, any]) => ({ id: `da-${c.id}-${aid}`, title: c.insuredName, text: `${a.decided === 'approved' ? 'Approved' : a.decided === 'returned' ? 'Sent back' : 'Declined'} by ${a.by || 'approver'}${a.note ? ` · ${a.note}` : ''}`, run: () => openCase(c.id, 'underwriting') }));
    return [...legacy, ...fromAlerts];
  }).slice(0, 3);
  const funnel = PIPELINE.map((s) => {
    const list = insights.filter((i) => i.pipeline === s);
    const oldest = list.reduce((a, i) => { const c = cases.find((x) => x.id === i.item.id); return Math.max(a, c ? diff(receivedIso(c), today) : 0); }, 0);
    return { s, n: list.length, premium: list.reduce((a, i) => a + i.premium, 0), oldest };
  });
  const casesTab = tabs.find((w) => w.source === 'cases');
  const month = MONTH_TO_DATE[viewerId];
  const liveBound = cases.filter((c) => c.ownerId === viewerId && c.decision === 'Bind');
  const boundN = (month?.bound || 0) + liveBound.length;
  const boundPremium = (month?.boundPremium || 0) + liveBound.reduce((a, c) => a + (Number(String(c.rating?.totalPremium || 0).replace(/[^0-9.]/g, '')) || 0), 0);
  const card = 'rounded-xl border border-[#EAE4DE] bg-white shadow-2xs';
  const cardTitle = 'text-[11px] font-bold uppercase tracking-wider text-stone-500';
  const sideRow = 'w-full flex items-start justify-between gap-2 rounded px-1 py-1 text-left hover:bg-[#FDF8F5]';
  const hour = Number(now.slice(11, 13));
  const settingsWidget = config.widgets.find((x) => x.id === settingsFor);
  const showOverview = viewer.role !== 'Carrier';
  const openDrill = (title: string, ids: string[]) => setDrill({ title, ids });
  const idsWhere = (f: (i: CaseInsight) => boolean) => insights.filter(f).map((i) => i.item.id);
  const critical: Critical[] = [
    ...approvalItems.map((a) => ({ id: a.id, severity: 85, name: String(a.values.insured), premium: Number(a.values.premium) || 0, status: String(a.values.type), issues: 1, due: a.values.quoteDue ? fmt('approvals', 'quoteDue', a.values.quoteDue) : '—', badges: [{ text: 'Referral Required', tone: 'orange' as Tone }], actionLabel: 'Review referral', run: a.action!.run })),
    ...insights.filter((i) => i.severity > 0).map((i) => ({ id: i.item.id, severity: i.severity, name: i.name, premium: i.premium, status: i.status, issues: i.issues, due: i.due, badges: i.badges.slice(0, 3), actionLabel: i.compliance ? 'Review' : i.aboveAuthority && !i.referral ? 'Review referral' : i.item.action!.label, run: i.item.action!.run }))
  ].sort((a, b) => b.severity - a.severity || b.premium - a.premium);
  const drillRows = drill ? drill.ids.map((id) => allItems.find((i) => i.id === id)).filter(Boolean) as Item[] : [];

  const allowed: Source[] = viewer.role === 'Carrier' ? ['approvals'] : viewer.role === 'Senior' ? ['cases', 'quotes', 'tasks', 'followups', 'endorsements', 'approvals', 'renewals', 'calendar', 'board'] : ['cases', 'approvals', 'quotes', 'tasks', 'followups', 'endorsements', 'renewals', 'calendar', 'board'];

  return (
    <main className="p-6 max-w-[1440px] w-full mx-auto text-xs">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1E1B18]">{hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'}, {first(viewer.name)}</h1>
          <p className="mt-0.5 text-sm text-stone-600">
            {viewer.role === 'Carrier' ? `${approvalItems.length} referral${approvalItems.length === 1 ? '' : 's'} waiting on you` : nudges.length ? `${nudges.length} thing${nudges.length === 1 ? '' : 's'} need${nudges.length === 1 ? 's' : ''} a nudge today` : 'Nothing is slipping today'}
            {viewer.role !== 'Carrier' && approvalItems.length > 0 && ` · ${approvalItems.length} approval${approvalItems.length > 1 ? 's' : ''} waiting on you`}
          </p>
        </div>
        <label className="flex items-center gap-2 text-stone-500">
          <span>Viewing as</span>
          <select value={viewerId} onChange={(e) => { setViewerId(e.target.value); setActiveTab(null); setPipeFilter(null); setSnoozeMenu(null); setSettingsFor(null); setDrill(null); }} className="px-2 py-1.5 rounded-lg border border-[#DCD4CC] bg-white text-stone-700">
            {VIEWERS.map((v) => <option key={v.id} value={v.id}>{v.name} · {v.role === 'Carrier' ? 'Granite Bay' : v.title}</option>)}
          </select>
        </label>
      </div>

      <div className={`mt-4 grid grid-cols-1 gap-4 items-start ${showOverview ? 'xl:grid-cols-[minmax(0,1fr)_300px]' : ''}`}>
        <div className="space-y-4 min-w-0">
          {nudges.length > 0 && (
            <section aria-label="Needs a nudge">
              <h2 className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-stone-500">Needs a nudge<span className="font-normal text-stone-400">{nudges.length}</span></h2>
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {nudges.map((n) => (
                  <li key={n.id} className={`rounded-xl border border-[#EAE4DE] border-l-4 ${toneBar(n.tone)} bg-white p-3 flex flex-col gap-2 shadow-2xs`}>
                    <div className="min-w-0">
                      <div className="font-bold text-[#1E1B18] truncate">{n.title}</div>
                      <div className={whenCls(n.tone)}>{n.reason}</div>
                      <div className="text-stone-500 truncate">{n.detail}</div>
                    </div>
                    {snoozeMenu === n.id ? snoozeOptions(n.id) : (
                      <div className="flex items-center gap-1.5">
                        {n.action && <button type="button" className={`${soft} min-w-[120px]`} onClick={n.action.run}>{actionLabel(n.action.label)}</button>}
                        <button type="button" className={`${rowBtn} text-stone-500 hover:text-[#9A3412]`} onClick={() => setSnoozeMenu(n.id)}><Clock className="w-3.5 h-3.5" aria-hidden="true" />Remind me later</button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {!active ? (
            <div className="rounded-xl border border-dashed border-[#DCD4CC] p-8 text-center text-stone-500">No tabs. <button type="button" className="font-semibold text-[#9A3412] hover:underline" onClick={() => setAdding(true)}>Add one</button></div>
          ) : (
            <section className={`${card} overflow-hidden`}>
              <div className="flex items-center border-b border-[#EAE4DE]">
                <div role="tablist" className="flex flex-1 items-center gap-1 px-3 overflow-x-auto">
                  {tabs.map((w) => {
                    const st = tabStat(w);
                    const on = w.id === active.id;
                    return (
                      <button key={w.id} type="button" role="tab" aria-selected={on} onClick={() => { setActiveTab(w.id); setSnoozeMenu(null); setDeciding(null); }} className={`flex items-center gap-1.5 px-2.5 py-2.5 -mb-px border-b-2 font-semibold whitespace-nowrap ${on ? 'border-[#9A3412] text-[#9A3412]' : 'border-transparent text-stone-500 hover:text-stone-800'}`}>
                        {w.title}<span className={`tabular-nums ${on ? 'text-[#9A3412]' : 'text-stone-400'} font-normal`}>{st.n}</span>
                        {st.first > 0 && <span title={`${st.first} in your first tier`} className="rounded-full bg-orange-100 text-orange-800 px-1.5 text-[10px] font-bold tabular-nums">{st.first}</span>}
                      </button>
                    );
                  })}
                </div>
                <span className="flex items-center gap-0.5 pr-3">
                  {viewer.role !== 'Carrier' && <button type="button" className={icon} aria-label="Add a tab" title="Add a tab" onClick={() => setAdding(true)}><Plus className="w-4 h-4" /></button>}
                  <button type="button" className={icon} aria-label={`${active.title} priority and columns`} title="Priority and columns" onClick={() => setSettingsFor(active.id)}><Settings2 className="w-4 h-4" /></button>
                </span>
              </div>
              {pipeFilter && active.source === 'cases' && <div className="flex items-center justify-between px-4 py-1.5 bg-[#FAF8F6] border-b border-[#EAE4DE]"><span className="text-stone-600">Showing <b className="text-[#1E1B18]">{pipeFilter}</b> only</span><button type="button" className="font-semibold text-[#9A3412] hover:underline" onClick={() => setPipeFilter(null)}>Show all</button></div>}
              <div className="px-4 py-3">{listBody(active)}</div>
            </section>
          )}
        </div>

        {showOverview && (
          <aside className="space-y-4">
            <section className={`${card} p-4`}>
              <h2 className={cardTitle}>This week</h2>
              {planner.length === 0 ? <p className="mt-2 text-stone-500">Nothing dated in the next 7 days.</p> : planner.map((d) => (
                <div key={d.date} className="mt-2.5 first:mt-2">
                  <div className={`text-[11px] font-semibold ${d.date === today ? 'text-red-700' : 'text-stone-500'}`}>{dayLabel(d.date)}</div>
                  <ul className="mt-0.5">
                    {d.items.map((e) => <li key={e.id}><button type="button" onClick={e.run} className={sideRow}><span className="min-w-0"><span className="block truncate font-semibold text-[#1E1B18]">{e.title}</span><span className="block truncate text-stone-500">{e.what}</span></span></button></li>)}
                  </ul>
                </div>
              ))}
            </section>

            <section className={`${card} p-4`}>
              <h2 className={cardTitle}>Broker replies</h2>
              {replies.length === 0 ? <p className="mt-2 text-stone-500">No replies waiting.</p> : (
                <ul className="mt-1.5">
                  {replies.map((r) => <li key={r.id}><button type="button" onClick={r.run} className={sideRow}><span className="min-w-0"><span className="block truncate font-semibold text-[#1E1B18]">{r.title}</span><span className="block truncate text-stone-500">{r.text}</span></span><span className="shrink-0 font-semibold text-[#9A3412]">Review</span></button></li>)}
                </ul>
              )}
            </section>

            {uw && (
              <section className={`${card} p-4`}>
                <h2 className={cardTitle}>My authority</h2>
                <dl className="mt-2 space-y-1">
                  {([['Premium', `up to ${shortMoney(uw.premiumLimit)}`], ['TIV', `up to ${shortMoney(uw.guardrailLimits?.maxTiv || 0)}`], ['Price discretion', `± ${uw.userGuardrailPct ?? 0}%`]] as [string, string][]).map(([k, v]) => <div key={k} className="flex items-baseline justify-between"><dt className="text-stone-600">{k}</dt><dd className="tabular-nums font-semibold text-[#1E1B18]">{v}</dd></div>)}
                </dl>
                {([['Heads-up', headsUp, 'Refer'], ['Waiting on approval', sentForApproval, ''], ['Recent decisions', decidedMine, '']] as [string, { id: string; title: string; text: string; run: () => void }[], string][]).filter(([, rows]) => rows.length > 0).map(([label, rows, cta]) => (
                  <div key={label} className="mt-3 pt-2.5 border-t border-[#F0EBE6]">
                    <div className="text-[11px] font-semibold text-stone-500">{label}</div>
                    <ul className="mt-0.5">
                      {rows.map((r) => <li key={r.id}><button type="button" onClick={r.run} className={sideRow}><span className="min-w-0"><span className="block truncate font-semibold text-[#1E1B18]">{r.title}</span><span className="block text-stone-500 leading-snug">{r.text}</span></span>{cta && <span className="shrink-0 font-semibold text-[#9A3412]">{cta}</span>}</button></li>)}
                    </ul>
                  </div>
                ))}
              </section>
            )}

            <section className={`${card} p-4`}>
              <h2 className={cardTitle}>My pipeline</h2>
              <ul className="mt-1.5">
                {funnel.map((f) => (
                  <li key={f.s}>
                    <button type="button" disabled={!f.n || !casesTab} onClick={() => { setPipeFilter(pipeFilter === f.s ? null : f.s); if (casesTab) setActiveTab(casesTab.id); }} aria-pressed={pipeFilter === f.s} className={`${sideRow} items-center disabled:hover:bg-transparent ${pipeFilter === f.s ? 'bg-[#FDF4F0]' : ''}`}>
                      <span className={f.n ? 'text-stone-800' : 'text-stone-400'}>{f.s}</span>
                      <span className="flex items-baseline gap-2.5 tabular-nums">
                        {f.n > 0 && <span className="text-stone-500">{shortMoney(f.premium)}</span>}
                        {f.n > 0 && f.oldest >= 1 && <span className={f.oldest >= 4 ? 'font-semibold text-orange-700' : 'text-stone-500'} title="Oldest in this stage">{f.oldest}d</span>}
                        <span className={`w-4 text-right ${f.n ? 'font-bold text-[#1E1B18]' : 'text-stone-300'}`}>{f.n}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>

            {month && (
              <section className={card}>
                <button type="button" aria-expanded={numbersOpen} onClick={() => setNumbersOpen(!numbersOpen)} className="w-full flex items-center gap-1.5 p-4 text-left"><ChevronRight className={`w-4 h-4 text-stone-400 transition-transform ${numbersOpen ? 'rotate-90' : ''}`} /><span className={cardTitle}>My numbers</span><span className="text-stone-400 normal-case font-normal">this month</span></button>
                {numbersOpen && (
                  <div className="grid grid-cols-2 gap-2.5 px-4 pb-4">
                    {([
                      ['Quotes issued', String(month.quotes), `Last 4 weeks`, month.weekly.quotes, null],
                      ['Quote to bind', `${Math.round((boundN / Math.max(1, month.quotes)) * 100)}%`, `${boundN} bound of ${month.quotes}`, month.weekly.bound, null],
                      ['First response', `${month.responseHours.toFixed(1)}h`, `Target ${month.target.responseHours}h`, month.weekly.response, month.responseHours <= month.target.responseHours],
                      ['Bound premium', shortMoney(boundPremium), `Target ${shortMoney(month.target.boundPremium)}`, month.weekly.premium, boundPremium >= month.target.boundPremium * 0.7]
                    ] as [string, string, string, number[], boolean | null][]).map(([label, value, note, trend, ok]) => (
                      <div key={label} className="rounded-lg border border-[#EAE4DE] p-2.5">
                        <div className="text-stone-500">{label}</div>
                        <div className="mt-0.5 flex items-end justify-between gap-1"><span className="text-lg font-bold tabular-nums text-[#1E1B18]">{value}</span><Spark values={trend} tone={ok === false ? '#C2410C' : '#78716C'} /></div>
                        <div className={`mt-0.5 text-[11px] ${ok === false ? 'text-orange-700' : 'text-stone-500'}`}>{note}</div>
                      </div>
                    ))}
                    {seniorName && <p className="col-span-2 text-[11px] text-stone-500">Targets are set by {seniorName}.</p>}
                  </div>
                )}
              </section>
            )}
          </aside>
        )}
      </div>

      {drill && (
        <Modal title={`${drill.title} · ${drillRows.length}`} onClose={() => setDrill(null)} wide>
          {drillRows.length === 0 ? <p className="text-stone-500">Nothing here.</p> : (
            <ul className="divide-y divide-[#F0EBE6]">
              {drillRows.map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="min-w-0">
                    <span className="block font-semibold text-[#1E1B18]">{String(i.values.insured ?? i.values.title ?? '')}</span>
                    <span className="block text-stone-500">{String(i.values.next ?? i.values.case ?? i.values.type ?? i.values.submission ?? i.values.what ?? '')}{i.values.premium ? ` · ${money(Number(String(i.values.premium).replace(/[^0-9.]/g, '')))}` : ''}</span>
                  </span>
                  {i.action && <button type="button" className={primary} onClick={() => { setDrill(null); i.action!.run(); }}>{i.action.label}</button>}
                </li>
              ))}
            </ul>
          )}
        </Modal>
      )}

      {endorsementView && (() => {
        const e = ENDORSEMENTS.find((x) => x.id === endorsementView);
        const it = endorsementItems.find((x) => x.id === endorsementView);
        if (!e || !it) return null;
        return (
          <Modal title={`Endorsement · ${e.insured}`} onClose={() => setEndorsementView(null)}>
            <dl className="grid grid-cols-[120px_1fr] gap-y-1.5">
              {([['Policy', e.policyNumber], ['Line', e.line], ['Broker', `${e.producer} · ${e.agency}`], ['Change', e.change], ['Effective', md(e.effective)], ['Reply by', md(e.respondBy)], ['Premium change', fmt('endorsements', 'premium', e.premiumChange)], ['Status', e.status]] as [string, string][]).map(([k, v]) => <React.Fragment key={k}><dt className="text-stone-500">{k}</dt><dd className="font-semibold text-[#1E1B18]">{v}</dd></React.Fragment>)}
            </dl>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className={btn} onClick={() => setEndorsementView(null)}>Close</button>
              <button type="button" className={primary} onClick={() => { setEndorsementView(null); it.secondary?.[0]?.run(); }}><Send className="inline w-3.5 h-3.5 mr-1 -mt-0.5" />Send email</button>
            </div>
          </Modal>
        );
      })()}

      {adding && (
        <Modal title="Add a tab" onClose={() => setAdding(false)}>
          <ul className="divide-y divide-[#F0EBE6]">
            {allowed.filter((s) => s !== 'calendar' && s !== 'board').map((s) => (
              <li key={s} className="flex items-center justify-between gap-3 py-2.5">
                <span className="min-w-0"><span className="font-semibold text-[#1E1B18]">{SOURCE_INFO[s].title}</span><span className="block text-stone-500">{SOURCE_INFO[s].description}</span></span>
                <button type="button" className={btn} onClick={() => { const id = `w-${Date.now()}`; update((c) => ({ ...c, widgets: [...c.widgets, { ...newWidget(s, id), col: 0 }] })); setActiveTab(id); setAdding(false); setSettingsFor(id); }}>Add</button>
              </li>
            ))}
          </ul>
        </Modal>
      )}

      {settingsWidget && (
        <WidgetSettings
          key={settingsWidget.id}
          widget={settingsWidget}
          defs={DEFS[settingsWidget.source]}
          preview={(w) => {
            const ranked = apply(ITEMS[w.source], w, DEFS[w.source], today);
            return { shown: ranked.length, matched: w.rules.map((_, n) => ranked.filter((r) => r.rule === n).length) };
          }}
          presets={presetsFor(settingsWidget.source, seniorName)}
          onPreset={(p) => update((c) => ({ ...c, widgets: c.widgets.map((x) => (x.id === settingsWidget.id ? { ...x, ...p.patch } : x)) }))}
          onRemove={tabs.length > 1 && settingsWidget.source !== 'calendar' ? () => { update((c) => ({ ...c, widgets: c.widgets.filter((x) => x.id !== settingsWidget.id) })); setSettingsFor(null); setActiveTab(null); } : undefined}
          onReset={() => { update(() => defaultConfig(viewerId)); setSettingsFor(null); setActiveTab(null); }}
          onChange={(nw) => update((c) => ({ ...c, widgets: c.widgets.map((x) => (x.id === nw.id ? nw : x)) }))}
          onClose={() => setSettingsFor(null)}
        />
      )}

      {draft && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4" onClick={() => setDraft(null)}>
          <div role="dialog" aria-modal="true" aria-labelledby="dash-email" onClick={(e) => e.stopPropagation()} className="w-full max-w-xl rounded-xl bg-white border border-[#EAE4DE] shadow-2xl p-4 space-y-2">
            <div className="flex items-center justify-between">
              <h3 id="dash-email" className="text-sm font-bold text-[#1E1B18]">Email {draft.to}</h3>
              <button type="button" onClick={() => setDraft(null)} aria-label="Close" className="p-1 text-stone-400 hover:text-stone-700"><X className="w-4 h-4" /></button>
            </div>
            <div className="text-[11px] text-stone-500">To {draft.toEmail} · {draft.subject}</div>
            <textarea aria-label="Email body" value={draft.text} onChange={(e) => setDraft({ ...draft, text: e.target.value })} rows={14} className="w-full rounded-lg border border-[#DCD4CC] p-2 leading-relaxed" />
            <label className="flex flex-wrap items-center gap-2 text-stone-700">
              {draft.trackId && <>
                <input type="checkbox" className="accent-[#9A3412]" checked={Boolean(draft.remind)} onChange={(e) => setDraft({ ...draft, remind: e.target.checked })} />Remind me if there is no reply in
                <select aria-label="Days" value={draft.days || 3} disabled={!draft.remind} onChange={(e) => setDraft({ ...draft, days: Number(e.target.value) })} className={`${input} disabled:opacity-50`}>{[1, 2, 3, 5, 7].map((n) => <option key={n} value={n}>{n} day{n > 1 ? 's' : ''}</option>)}</select>
              </>}
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" className={btn} onClick={() => setDraft(null)}>Cancel</button>
              <button type="button" className={primary} onClick={sendDraft}><Send className="inline w-3.5 h-3.5 mr-1 -mt-0.5" />Send</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
