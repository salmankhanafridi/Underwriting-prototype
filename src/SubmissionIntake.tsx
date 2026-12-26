import React, { useState } from 'react';
import { AlertTriangle, ArrowUpDown, CheckCircle2, ChevronDown, ChevronRight, Clock, EllipsisVertical, FileText, Paperclip, Send, X } from 'lucide-react';
import { RED_RIVER_BROKER_PORTFOLIO, RED_RIVER_BROKER_REPLY, RED_RIVER_CLEARANCE, RED_RIVER_EXTRACTED } from './redRiver';
import type { Cell, Field, TableSection, Verify } from './redRiver';
import { LOSS_TERMS_FROM_BROKER } from './workspaceData';
import { GULF_COAST_BROKER_PORTFOLIO, GULF_COAST_CLEARANCE, GULF_COAST_EXTRACTED, GULF_COAST_ID } from './gulfCoast';

// Intake state kept on the case.
export type IntakeV2State = {
  verified?: Record<string, { value: string; by: string; at: string }>;
  asked?: Record<string, string>; // flag key -> time asked
  tasks?: Record<string, string>; // flag key -> task id
  replyAt?: string;
  acceptedAt?: string;
  ackAt?: string;
};

type Flag = Verify & { where: string; source: string; kind?: 'extraction' | 'basic' | 'clearance' };

export type Underwriter = { id: string; name: string; designation: string; premiumLimit: number; lobs: string[]; openCases: number };

/** Extracted submission and clearance result for a case. */
const intakeOf = (caseItem: any) =>
  caseItem.id === GULF_COAST_ID
    ? { data: GULF_COAST_EXTRACTED, clearance: GULF_COAST_CLEARANCE }
    : { data: RED_RIVER_EXTRACTED, clearance: RED_RIVER_CLEARANCE };
export const submissionDocuments = (caseItem: any) => intakeOf(caseItem).data.documents;
type Data = typeof RED_RIVER_EXTRACTED;
const usd = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;

/** Below this, an extracted value is flagged for the underwriter. */
const CONFIDENCE_THRESHOLD = 0.85;
const confidenceOf = (label: string, source: string): number | null => {
  if (/^Email/i.test(source)) return null;
  const hash = [...label].reduce((n, ch) => n + ch.charCodeAt(0), 0);
  return 0.95 + (hash % 5) / 100;
};

const keyOf = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const findDuplicate = (caseItem: any, allCases: any[]) =>
  allCases.find((c) => c.id !== caseItem.id && (keyOf(c.insuredName) === keyOf(caseItem.insuredName) || (c.insured?.fein && c.insured.fein === caseItem.insured.fein)));

/** Everything the underwriter must fix before the submission can move on. */
function intakeFlags(caseItem: any, allCases: any[] = []): Flag[] {
  const flags: Flag[] = [];
  const { data, clearance } = intakeOf(caseItem);
  [...data.submission, ...data.broker, ...data.insured, ...data.lineDetails.flatMap((l) => l.fields)].forEach((f) => {
    if (f.verify) flags.push({ ...f.verify, where: f.label, source: f.source });
  });
  [...data.locations, ...data.schedules, ...data.losses].forEach((t) =>
    t.rows.forEach((row) =>
      row.forEach((c) => {
        if (typeof c !== 'string') flags.push({ ...c.verify, where: `${row[1] as string}, ${t.columns[row.indexOf(c)].toLowerCase()}`, source: t.source });
      })
    )
  );
  const has = (label: string) => [...data.submission, ...data.insured].some((f) => f.label === label && f.value);
  if (!has('Named insured')) flags.push({ key: 'named-insured', reason: 'Not found in the submission', read: '', where: 'Named insured', source: '', kind: 'basic' });
  if (!has('Effective date')) flags.push({ key: 'effective-date', reason: 'Not found in the submission', read: '', where: 'Effective date', source: '', kind: 'basic' });
  if (!hasApplication(data)) flags.push({ key: 'application', reason: 'No signed application received', read: '', where: 'Application', source: '', kind: 'basic' });
  if (!data.coverage.some((l) => l.rows.some((r) => r.limit))) flags.push({ key: 'coverage', reason: 'No coverage or limit requested', read: '', where: 'Coverage requested', source: '', kind: 'basic' });
  const duplicate = findDuplicate(caseItem, allCases);
  if (duplicate) flags.push({ key: 'duplicate', reason: `Same insured as ${duplicate.id} (${duplicate.broker.producerName})`, read: '', where: 'Duplicate submission', source: '', kind: 'clearance' });
  if (clearance.otherBroker) flags.push({ key: 'other-broker', reason: `${clearance.otherBroker.producer}, ${clearance.otherBroker.agency} submitted this insured on ${clearance.otherBroker.receivedAt}`, read: '', where: 'Another broker', source: '', kind: 'clearance' });
  return flags;
}

type SubTab = 'general' | 'broker' | 'insured' | 'locations' | 'losses';
export type SubmissionView = 'overview' | SubTab | 'email';
const SUBTABS: { key: SubTab; label: string }[] = [
  { key: 'broker', label: 'Broker' },
  { key: 'insured', label: 'Insured' },
  { key: 'general', label: 'General info' },
  { key: 'locations', label: 'Locations' },
  { key: 'losses', label: 'Loss history' }
];
const fieldKeys = (list: Field[]) => list.flatMap((f) => (f.verify ? [f.verify.key] : []));
const tableKeys = (list: TableSection[]) => list.flatMap((t) => t.rows.flatMap((r) => r.flatMap((c) => (typeof c === 'string' ? [] : [c.verify.key]))));
const sectionKeys = (data: Data): Record<SubTab, string[]> => ({
  general: [...fieldKeys(data.submission), ...fieldKeys(data.lineDetails.flatMap((l) => l.fields)), ...tableKeys(data.schedules)],
  broker: fieldKeys(data.broker),
  insured: fieldKeys(data.insured),
  locations: tableKeys(data.locations),
  losses: tableKeys(data.losses)
});
/** Sub-sections listed under Submission in the case navigation, with open items to fix. */
export const submissionViews = (caseItem: any): { key: SubmissionView; label: string; count: number }[] => {
  const verified = caseItem.intakeV2?.verified || {};
  const keys = sectionKeys(intakeOf(caseItem).data);
  return [
    { key: 'overview' as SubmissionView, label: 'Summary', count: 0 },
    ...SUBTABS.map((t) => ({ key: t.key as SubmissionView, label: t.label, count: keys[t.key].filter((k) => !verified[k]).length })),
    { key: 'email' as SubmissionView, label: caseItem.source === 'Broker Portal' ? 'Portal submission' : 'Original email', count: 0 }
  ];
};
const sectionOf = (key: string, data: Data) => { const keys = sectionKeys(data); return (Object.keys(keys) as SubTab[]).find((k) => keys[k].includes(key)) || 'general'; };

const hasApplication = (data: Data) => data.documents.some((d) => /ACORD 125|application/i.test(d.kind));

export const submissionIntakeBlockers = (caseItem: any, allCases: any[] = []): string[] => {
  const verified = caseItem.intakeV2?.verified || {};
  const open = intakeFlags(caseItem, allCases).filter((f) => !verified[f.key]);
  return open.length ? [`${open.length} item${open.length > 1 ? 's' : ''} to fix`] : [];
};

const valueIn = (data: Data, label: string) => [...data.submission, ...data.insured, ...data.broker, ...data.lineDetails.flatMap((l) => l.fields)].find((f) => f.label === label)?.value || '';

/** Headline loss figures from whatever loss tables were extracted. */
const lossSnapshot = (t: TableSection) => {
  const col = (name: string) => t.columns.indexOf(name);
  const rows = t.rows.map((r) => r.map((c) => (typeof c === 'string' ? c : c.value)));
  const amount = (r: string[]) => Number((r[col('Incurred')] || '0').replace(/[^0-9.]/g, '')) || 0;
  const largest = rows.reduce<string[] | null>((m, r) => (!m || amount(r) > amount(m) ? r : m), null);
  return {
    claims: rows.length,
    open: rows.filter((r) => /open/i.test(r[col('Status')] || '')).length,
    incurred: rows.reduce((s, r) => s + amount(r), 0),
    largest: largest ? `${usd(amount(largest))} · ${largest[col('Description')]}, ${largest[col('Date of loss')]}` : '—'
  };
};

// ---------------------------------------------------------------------------
// Dates and business hours
// ---------------------------------------------------------------------------
const parseReceived = (s: string) => new Date(s.replace(' · ', ' '));
const addBusinessHours = (from: Date, hours: number) => {
  const d = new Date(from);
  let left = hours * 60;
  while (left > 0) {
    const day = d.getDay();
    const mins = d.getHours() * 60 + d.getMinutes();
    if (day === 0 || day === 6 || mins >= 17 * 60) { d.setDate(d.getDate() + 1); d.setHours(8, 0, 0, 0); continue; }
    if (mins < 8 * 60) { d.setHours(8, 0, 0, 0); continue; }
    const step = Math.min(left, 17 * 60 - mins);
    d.setMinutes(d.getMinutes() + step);
    left -= step;
  }
  return d;
};
const daysBetween = (fromIso: string, toIso: string) => Math.round((new Date(`${toIso}T00:00`).getTime() - new Date(`${fromIso}T00:00`).getTime()) / 86400000);
const timeLabel = (d: Date) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const shortDate = (iso: string) => new Date(`${iso}T00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

const DECLINE_REASONS: { status: string; label: string; email: string }[] = [
  { status: 'Not in Appetite', label: 'Class or operations outside appetite', email: 'the operations fall outside our current appetite' },
  { status: 'Not in Appetite', label: 'Territory or radius outside appetite', email: 'the territory falls outside our current appetite' },
  { status: 'Loss History Exceeds Threshold', label: 'Loss history', email: "the loss history doesn't fit our underwriting guidelines" },
  { status: 'Pricing / Terms Uncompetitive', label: 'Target premium not achievable', email: "we don't expect our markets to come close to the target premium" },
  { status: 'Incomplete Broker Submission', label: 'Submission incomplete', email: "we don't have enough information to underwrite it" },
  { status: 'Sanctions / Compliance Block', label: 'Compliance', email: "we're unable to offer terms on this account" }
];

export const REASSIGN_REASONS = ['Workload', 'Premium likely above my authority', 'Fleet or class expertise', 'Broker relationship', 'Conflict of interest', 'Other'];

type Props = {
  caseItem: any;
  allCases: any[];
  ownerId: string;
  ownerName: string;
  now: string;
  underwriters: Underwriter[];
  updateCase: (updater: (c: any) => any) => void;
  onAccept: () => void;
  onDecline: (d: { status: string; reason: string; remarks: string; emailText: string | null }) => void;
  onReassign: (toId: string, reason: string, note: string) => void;
  onOpenBroker: () => void;
  view: SubmissionView;
  onView: (v: SubmissionView) => void;
  onCreateTask: (title: string) => string;
  onPreviewDocument: (doc: { kind: string; file: string; size: string }) => void;
  showToast: (message: string, type?: string) => void;
};

const clock = () => new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const btn = 'px-3 py-1.5 rounded-lg border border-[#DCD4CC] bg-white font-semibold text-stone-700 hover:border-[#9A3412]';
const primary = 'px-3.5 py-1.5 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white font-semibold disabled:opacity-40 disabled:cursor-not-allowed';

export default function SubmissionIntake(props: Props) {
  const { caseItem, allCases, ownerName, updateCase, onPreviewDocument, showToast } = props;
  const { data, clearance } = intakeOf(caseItem);
  const CASE_REFERENCE = `[${caseItem.id}]`;
  const insuredShort = caseItem.insuredName.replace(/,?\s+(LLC|Inc\.?)$/i, '');
  const fieldValue = (label: string) => valueIn(data, label);
  const state: IntakeV2State = caseItem.intakeV2 || {};
  const verified = state.verified || {};
  const asked = state.asked || {};
  const tasks = state.tasks || {};
  const accepted = Boolean(state.acceptedAt);
  const firstName = caseItem.broker.producerName.split(' ')[0];
  const subject = `RE: ${caseItem.messages[0].subject} ${CASE_REFERENCE}`;
  const signOff = `Thanks,\n${ownerName}\nRidgeline Specialty Underwriters`;

  const flags = intakeFlags(caseItem, allCases);
  const duplicate = findDuplicate(caseItem, allCases);
  const open = flags.filter((f) => !verified[f.key]);
  const replied = Boolean(state.replyAt);
  const replyDoc = RED_RIVER_BROKER_REPLY.attachment;

  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [compose, setCompose] = useState<{ key: string; text: string } | null>(null);
  const [expanded, setExpanded] = useState<string | null>(caseItem.messages[0]?.id || null);
  const [viewer, setViewer] = useState<{ flag: Flag; doc: 'source' | 'reply' } | null>(null);
  // Schedule tables: expanded rows, sort order and the row action menu
  const [openRows, setOpenRows] = useState<Record<string, boolean>>({});
  const [sorts, setSorts] = useState<Record<string, { col: number; dir: 1 | -1 }>>({});
  const [rowMenu, setRowMenu] = useState<{ id: string; flags: Flag[]; x: number; y: number } | null>(null);
  const [decline, setDecline] = useState<{ reason: number; remarks: string; send: boolean; text: string } | null>(null);
  const [reassign, setReassign] = useState<{ to: string; reason: string; note: string } | null>(null);

  // ---------- Timing ----------
  const today = props.now.slice(0, 10);
  const nowDate = new Date(props.now);
  const received = parseReceived(caseItem.receivedAt);
  const ackBy = addBusinessHours(received, 4);
  const ackLate = !accepted && nowDate > ackBy;
  const quoteIn = daysBetween(today, caseItem.quoteDueDate);
  const effIn = daysBetween(today, caseItem.insured.effectiveDate);

  const setIntake = (patch: (s: IntakeV2State) => IntakeV2State) => updateCase((c) => ({ ...c, intakeV2: patch(c.intakeV2 || {}) }));

  const saveValue = (flag: Flag) => {
    const value = (inputs[flag.key] || '').trim();
    if (!value) return;
    updateCase((c) => ({
      ...c,
      acordDetails: flag.key === 'driver-6-licence'
        ? { ...c.acordDetails, drivers: c.acordDetails.drivers.map((d) => (d.driverNumber === 6 ? { ...d, licenseNumber: value } : d)) }
        : c.acordDetails,
      intakeV2: { ...(c.intakeV2 || {}), verified: { ...((c.intakeV2 || {}).verified || {}), [flag.key]: { value, by: ownerName, at: clock() } } }
    }));
    if (viewer?.flag.key === flag.key) setViewer(null);
  };

  const startEmail = (flag: Flag | null) => {
    if (!flag) {
      setCompose({ key: 'general', text: `Hi ${firstName},\n\nThanks for the ${insuredShort} submission.\n\n\n\n${signOff}` });
      return;
    }
    const where = flag.where.charAt(0).toUpperCase() + flag.where.slice(1);
    const ask = flag.kind === 'clearance' ? 'Can you confirm you hold a broker of record letter for this insured?' : flag.kind === 'basic' ? 'Could you send it over?' : 'Could you send a clear copy?';
    setCompose({ key: flag.key, text: `Hi ${firstName},\n\nThanks for the ${insuredShort} submission. ${where}: ${flag.reason.toLowerCase()}. ${ask}\n\n${signOff}` });
  };

  const ackText = () =>
    `Hi ${firstName},\n\nThanks for the ${insuredShort} submission. It's with me under reference ${caseItem.id} and we're working on it. We aim to have terms back to you by ${shortDate(caseItem.quoteDueDate)}.\n\nPlease keep ${CASE_REFERENCE} in the subject line when you reply.\n\n${signOff}`;

  const addMessage = (c: any, text: string) => ({ ...c, messages: [...c.messages, { id: `MSG-${Date.now()}`, sender: 'Underwriter', author: `${ownerName} (Ridgeline)`, timestamp: `Today · ${clock()}`, subject, to: caseItem.broker.email, text, attachment: null }] });

  const sendEmail = () => {
    if (!compose?.text.trim()) return;
    const key = compose.key;
    if (key === 'ack') {
      updateCase((c) => ({ ...addMessage(c, compose.text.trim()), intakeV2: { ...(c.intakeV2 || {}), ackAt: clock() } }));
      setCompose(null);
      showToast(`Acknowledgement sent to ${caseItem.broker.producerName}.`);
      props.onAccept();
      return;
    }
    const sentAt = clock();
    updateCase((c) => ({ ...addMessage(c, compose.text.trim()), stageLabel: 'Waiting on broker', intakeV2: { ...(c.intakeV2 || {}), asked: { ...((c.intakeV2 || {}).asked || {}), [key]: sentAt } } }));
    setCompose(null);
    showToast(`Email sent to ${caseItem.broker.producerName}.`);

    if (key === 'driver-6-licence') {
      window.setTimeout(() => {
        const replyAt = clock();
        const id = `MSG-${Date.now()}`;
        updateCase((c) => ({
          ...c,
          stageLabel: 'Broker replied',
          messages: [...c.messages, { id, sender: 'Broker', author: RED_RIVER_BROKER_REPLY.author, timestamp: `Today · ${replyAt}`, subject, text: RED_RIVER_BROKER_REPLY.text.replace('Hi Elena', `Hi ${ownerName.split(' ')[0]}`), attachment: replyDoc.file }],
          intakeV2: { ...(c.intakeV2 || {}), replyAt }
        }));
        setExpanded(id);
        showToast(`${caseItem.broker.producerName} replied ${CASE_REFERENCE}`);
      }, 6000);
    }
  };

  const createTask = (flag: Flag) => {
    const id = props.onCreateTask(`Verify ${flag.where} · ${flag.reason}`);
    setIntake((s) => ({ ...s, tasks: { ...(s.tasks || {}), [flag.key]: id } }));
  };

  const composeBox = (sendLabel = 'Send', extra?: React.ReactNode) =>
    compose && (
      <div className="space-y-2">
        <label className="flex items-center gap-2"><span className="w-8 text-stone-500">To</span><input aria-label="To" readOnly value={caseItem.broker.email} className="flex-1 rounded border border-[#DCD4CC] px-2 py-1" /></label>
        <div className="pl-10 text-[11px] text-stone-500">{subject}</div>
        <textarea aria-label="Email to broker" value={compose.text} onChange={(e) => setCompose({ ...compose, text: e.target.value })} rows={14} className="w-full rounded-lg border border-[#DCD4CC] p-2 leading-relaxed" />
        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => setCompose(null)} className="px-3 py-1 rounded border border-[#DCD4CC] bg-white font-semibold text-stone-700">Cancel</button>
          {extra}
          <button type="button" onClick={sendEmail} className="px-3 py-1 rounded bg-[#9A3412] text-white font-semibold hover:bg-[#7C2D12] inline-flex items-center gap-1.5"><Send className="w-3.5 h-3.5" />{sendLabel}</button>
        </div>
      </div>
    );

  // ---------- Flagged value with its actions ----------
  const flagged = (flag: Flag, inViewer = false) => {
    const done = verified[flag.key];
    if (done) {
      return (
        <span>
          <span className="font-semibold text-[#1E1B18]">{done.value}</span>
          <span className="ml-2 text-[11px] text-emerald-700">Fixed by {done.by}</span>
        </span>
      );
    }
    return (
      <div id={inViewer ? undefined : `flag-${flag.key}`} className="rounded-lg border border-amber-300 bg-amber-50 p-2.5 space-y-2">
        <div className="flex items-start gap-1.5 text-amber-900">
          <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          <span>
            <span className="font-semibold">{flag.reason}.</span>
            {flag.read && <> Read as <span className="font-mono">{flag.read}</span>{flag.confidence != null && <> · {Math.round(flag.confidence * 100)}% confidence</>}.</>}
          </span>
        </div>
        {(asked[flag.key] || tasks[flag.key]) && (
          <div className="text-[11px] text-stone-600">
            {asked[flag.key] && <>Emailed {firstName} at {asked[flag.key]}{replied && flag.key === 'driver-6-licence' ? ` · replied at ${state.replyAt} with ${replyDoc.file}` : ''}</>}
            {asked[flag.key] && tasks[flag.key] && ' · '}
            {tasks[flag.key] && <>Task {tasks[flag.key]} created</>}
          </div>
        )}
        {!accepted && (
          <div className="flex flex-wrap items-center gap-1.5">
            <form className="flex items-center gap-1.5" onSubmit={(e) => { e.preventDefault(); saveValue(flag); }}>
              <input
                aria-label={flag.kind === 'clearance' ? `Resolution for ${flag.where}` : `Correct value for ${flag.where}`}
                value={inputs[flag.key] || ''}
                onChange={(e) => setInputs((prev) => ({ ...prev, [flag.key]: e.target.value }))}
                placeholder={flag.kind === 'clearance' ? 'How was this resolved?' : flag.kind === 'basic' ? 'Value' : 'Correct value'}
                className={`rounded border border-[#DCD4CC] bg-white px-2 py-1 ${flag.kind === 'clearance' ? 'w-64' : 'w-36 font-mono'}`}
              />
              <button type="submit" className="px-2.5 py-1 rounded bg-[#9A3412] text-white font-semibold hover:bg-[#7C2D12]">Save</button>
            </form>
            {flag.source && !inViewer && (
              <button type="button" onClick={() => setViewer({ flag, doc: replied && flag.key === 'driver-6-licence' ? 'reply' : 'source' })} className="px-2.5 py-1 rounded border border-[#DCD4CC] bg-white font-semibold text-stone-700 hover:border-[#9A3412]">
                Compare with source
              </button>
            )}
            {!asked[flag.key] && (
              <button type="button" onClick={() => { startEmail(flag); setViewer(null); }} className="px-2.5 py-1 rounded border border-[#DCD4CC] bg-white font-semibold text-stone-700 hover:border-[#9A3412]">Email broker</button>
            )}
            {!tasks[flag.key] && (
              <button type="button" onClick={() => createTask(flag)} className="px-2.5 py-1 rounded border border-[#DCD4CC] bg-white font-semibold text-stone-700 hover:border-[#9A3412]">Create task</button>
            )}
          </div>
        )}
      </div>
    );
  };

  // ---------- Generic renderers ----------
  const fields = (title: string, list: Field[], source?: string, aside?: React.ReactNode) => (
    <section>
      <div className="flex items-center justify-between mb-1">
        <h4 className="text-[10px] font-bold uppercase tracking-wider text-stone-400">{title}</h4>
        {aside || (source && <span className="text-[11px] text-stone-400">{source}</span>)}
      </div>
      <dl className="divide-y divide-[#F0EBE6]">
        {list.map((f) => {
          const c = confidenceOf(f.label, f.source);
          return (
            <div key={f.label} className="grid grid-cols-[minmax(0,150px)_1fr] gap-x-4 py-2">
              <dt className="text-stone-500">{f.label}</dt>
              <dd title={f.verify ? undefined : `${f.source}${c === null ? ' · read from email text' : ` · ${Math.round(c * 100)}% confidence`}`}>
                {f.verify ? flagged({ ...f.verify, where: f.label, source: f.source }) : <span className="font-semibold text-[#1E1B18]">{f.value}</span>}
                {!f.verify && c !== null && c < CONFIDENCE_THRESHOLD && <span className="ml-2 text-[11px] text-amber-700">{Math.round(c * 100)}%</span>}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );

  const table = (t: TableSection) => {
    const cellText = (cell: Cell) => (typeof cell === 'string' ? cell : verified[cell.verify.key]?.value || cell.verify.read);
    const sort = sorts[t.key];
    const order = t.rows.map((_, i) => i);
    if (sort) order.sort((x, y) => cellText(t.rows[x][sort.col]).localeCompare(cellText(t.rows[y][sort.col]), undefined, { numeric: true }) * sort.dir);
    const border = 'border-r border-[#EAE4DE] last:border-r-0';
    return (
      <section key={t.key}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
          <h4 className="text-[10px] font-bold uppercase tracking-wider text-stone-400">{t.title}{t.summary ? ` · ${t.summary}` : ''}</h4>
          <span className="text-[11px] text-stone-400">{t.source}</span>
        </div>
        <div className="overflow-x-auto rounded-lg border border-[#EAE4DE]">
          <table className="w-full min-w-[620px] text-left border-collapse">
            <thead>
              <tr className="bg-[#F3F2F1] text-stone-800">
                <th className="w-12 border-b border-r border-[#EAE4DE]"><span className="sr-only">Expand</span></th>
                {t.columns.map((col, ci) => (
                  <th key={col} aria-sort={sort?.col === ci ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'} className={`border-b ${border} p-0`}>
                    <button type="button" onClick={() => setSorts((m) => ({ ...m, [t.key]: { col: ci, dir: m[t.key]?.col === ci && m[t.key].dir === 1 ? -1 : 1 } }))} className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left font-bold hover:bg-[#EAE8E5]">
                      {col}<ArrowUpDown className={`w-3.5 h-3.5 ${sort?.col === ci ? 'text-[#9A3412]' : 'text-stone-400'}`} />
                    </button>
                  </th>
                ))}
                <th className="w-12 border-b border-[#EAE4DE]"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {order.map((ri) => {
                const row = t.rows[ri];
                const id = `${t.key}-${ri}`;
                const open = row.flatMap((cell, ci) => (typeof cell !== 'string' && !verified[cell.verify.key] ? [{ cell, ci }] : []));
                const flags: Flag[] = open.map(({ cell, ci }) => ({ ...cell.verify, where: `${row[1] as string}, ${t.columns[ci].toLowerCase()}`, source: t.source }));
                const isOpen = openRows[id] ?? open.length > 0;
                const expandable = row.some((c) => typeof c !== 'string');
                return (
                  <React.Fragment key={ri}>
                    <tr className={`border-b border-[#EAE4DE] ${open.length ? 'bg-amber-50/60' : 'bg-white'}`}>
                      <td className="border-r border-[#EAE4DE] px-2 py-2 text-center">
                        {expandable && (
                          <button type="button" aria-expanded={isOpen} aria-label={isOpen ? 'Collapse row' : 'Expand row'} onClick={() => setOpenRows((m) => ({ ...m, [id]: !isOpen }))} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAE4DE] bg-white text-stone-700 hover:border-[#9A3412]">
                            {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                          </button>
                        )}
                      </td>
                      {row.map((cell: Cell, ci) => (
                        <td key={ci} title={typeof cell === 'string' ? t.source : undefined} className={`px-4 py-3 align-middle ${border} ${['VIN', 'Licence', 'Claim'].includes(t.columns[ci]) ? 'font-mono text-[11px]' : ''}`}>
                          {typeof cell === 'string'
                            ? cell
                            : verified[cell.verify.key]
                            ? <span className="font-semibold text-[#1E1B18]">{verified[cell.verify.key].value}</span>
                            : <span className="inline-flex items-center gap-1 font-semibold text-amber-800"><AlertTriangle className="w-3.5 h-3.5" />{cell.verify.read}</span>}
                        </td>
                      ))}
                      <td className="border-l border-[#EAE4DE] px-2 py-2 text-center">
                        {open.length > 0 && !accepted && (
                          <button type="button" aria-label="Row actions" aria-haspopup="menu" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setRowMenu(rowMenu?.id === id ? null : { id, flags, x: r.right, y: r.bottom + 4 }); }} className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#EAE4DE] bg-white text-stone-700 hover:border-[#9A3412]">
                            <EllipsisVertical className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                    {isOpen && expandable && (
                      <tr className="border-b border-[#EAE4DE] bg-[#F3F2F1]">
                        <td colSpan={t.columns.length + 2} className="px-6 py-3">
                          {open.length === 0 ? (
                            <div className="text-stone-600"><span className="font-semibold text-[#1E1B18]">{row[1] as string}</span> · all values checked</div>
                          ) : (
                            <div className="space-y-2">
                              <div className="text-stone-600"><span className="font-semibold text-[#1E1B18]">{row[1] as string}</span> · {open.length === 1 ? '1 value to check' : `${open.length} values to check`}</div>
                              {flags.map((f) => <div key={f.key}>{flagged(f)}</div>)}
                            </div>
                          )}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    );
  };

  const goTo = (key: string) => {
    const keys = sectionKeys(data);
    const home = (Object.keys(keys) as SubTab[]).find((k) => keys[k].includes(key));
    if (home) props.onView(home);
    window.setTimeout(() => document.getElementById(`flag-${key}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 120);
  };

  // ---------- Snapshot ----------
  const vehicles = caseItem.acordDetails.vehicles as any[];
  const tractors = vehicles.filter((v) => /tractor/i.test(v.vehicleType)).length;
  const trailers = vehicles.filter((v) => /trailer/i.test(v.vehicleType)).length;
  const drivers = caseItem.acordDetails.drivers.length;
  const since = fieldValue('In business since');
  const years = since ? new Date(props.now).getFullYear() - new Date(`1 ${since}`).getFullYear() : caseItem.insured.yearsInBusiness;
  const losses = data.losses.map(lossSnapshot).reduce((a, b) => ({ claims: a.claims + b.claims, open: a.open + b.open, incurred: a.incurred + b.incurred, largest: a.largest }), { claims: 0, open: 0, incurred: 0, largest: '' });
  const shortLimit = (v: string) => v.replace(/\$(\d+),000,000/, (_m, n) => `$${n}M`).replace(/\$(\d+),000(?!,)/, (_m, n) => `$${n}k`);
  const coverageText = data.coverage.flatMap((l) => l.rows.map((r) => (/stated value/i.test(r.limit) ? `${r.coverage.toLowerCase()} at stated value` : `${r.coverage.toLowerCase()} ${shortLimit(r.limit)}`))).join(', ');
  const classes = [...new Set((caseItem.acordDetails.drivers as any[]).map((d) => d.licenseClass))];
  const current = (fieldValue('Target premium').match(/\(([^)]+)\)/) || [])[1] || '';
  // Each line maps to extracted fields; nothing is inferred.
  const summaryRows = [
    { label: 'Operations', value: fieldValue('Business') },
    { label: 'Location', value: `${caseItem.insured.address.split(', ').slice(1).join(', ')} · ${data.locations.reduce((n, t) => n + t.rows.length, 0)} location` },
    { label: 'In business', value: `${years} years · since ${since}` },
    { label: 'Revenue', value: `${fieldValue('Annual revenue')} · ${fieldValue('Employees')} employees` },
    { label: 'Fleet', value: `${tractors} tractors, ${trailers} trailers · ${usd(caseItem.insured.tiv)} stated value` },
    { label: 'Drivers', value: `${drivers} · ${classes.length === 1 ? `all ${classes[0]}` : classes.join(', ')}` },
    { label: 'Territory', value: `${fieldValue('States')} · ${fieldValue('Annual mileage').replace(' estimated', '')} miles a year, estimated` },
    { label: 'Coverage', value: coverageText.charAt(0).toUpperCase() + coverageText.slice(1) },
    { label: 'Losses', value: `${losses.claims} claims · ${usd(losses.incurred)} incurred · ${losses.open ? `${losses.open} open` : 'all closed'}` },
    { label: 'Target premium', value: `${usd(caseItem.targetPremium)}${current ? ` · ${current} with ${caseItem.priorCarrier}` : ''}` }
  ];

  // ---------- Modals ----------
  const reasonDef = decline ? DECLINE_REASONS[decline.reason] : null;
  const declineEmail = (i: number) => `Hi ${firstName},\n\nThanks for sending ${insuredShort}. Unfortunately we won't be offering terms: ${DECLINE_REASONS[i].email}.\n\nThanks for thinking of us, and please keep sending us trucking accounts.\n\n${signOff}`;
  const autoUws = props.underwriters.filter((u) => u.id !== props.ownerId && u.lobs.includes(caseItem.lineCode));

  const sourceTable = viewer ? [...data.locations, ...data.schedules, ...data.losses].find((t) => t.rows.some((r) => r.some((c) => typeof c !== 'string' && c.verify.key === viewer.flag.key))) : undefined;
  const sourceDoc = viewer ? data.documents.find((d) => d.file === viewer.flag.source) : undefined;

  return (
    <div className="space-y-3 text-xs">
      {/* Accept bar: shown on every tab */}
      {(() => {
        const ready = accepted || open.length === 0;
        const first = open[0];
        const firstText = first ? (first.kind === 'basic' || first.kind === 'clearance' ? first.where : `${first.where.charAt(0).toUpperCase() + first.where.slice(1)}: ${first.reason.toLowerCase()}`) : '';
        const goOpen = first && first.kind !== 'basic' && first.kind !== 'clearance';
        return (
          <section role="status" className={`rounded-lg border px-4 py-3 ${ready ? 'border-emerald-600/60 bg-emerald-50' : 'border-amber-500/70 bg-[#FFFBEB]'}`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 flex-1 items-start gap-3">
                {ready ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" /> : <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />}
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#1E1B18]">{accepted ? 'Submission accepted' : open.length === 0 ? 'Ready to accept' : open.length === 1 ? '1 item to fix before accepting' : `${open.length} items to fix before accepting`}</div>
                  <div className={ready ? 'text-emerald-800' : 'text-amber-800'}>
                    {accepted ? state.acceptedAt : open.length === 0 ? 'Application, coverage and clearance are in order.' : goOpen ? (
                      <button type="button" onClick={() => goTo(first.key)} className="text-left hover:underline">{firstText}{asked[first.key] ? ` · emailed ${firstName}${replied && first.key === 'driver-6-licence' ? ', replied' : ''}` : ''}{open.length > 1 ? ` · +${open.length - 1} more` : ''}</button>
                    ) : <>{firstText}{open.length > 1 ? ` · +${open.length - 1} more` : ''}</>}
                  </div>
                </div>
              </div>
              {!accepted && (
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setReassign({ to: '', reason: '', note: '' })} className={btn}>Reassign</button>
                  <button type="button" onClick={() => setDecline({ reason: 0, remarks: '', send: true, text: declineEmail(0) })} className={`${btn} hover:border-red-300 hover:text-red-700`}>Decline</button>
                  <button type="button" onClick={() => startEmail(null)} className={btn}>Ask broker</button>
                  <button type="button" disabled={open.length > 0} onClick={() => setCompose({ key: 'ack', text: ackText() })} className={primary}>Accept submission</button>
                </div>
              )}
            </div>
            {first && (first.kind === 'basic' || first.kind === 'clearance') && <div className="mt-2 space-y-1">{open.filter((f) => f.kind === 'basic' || f.kind === 'clearance').map((f) => <div key={f.key}>{flagged(f)}</div>)}</div>}
          </section>
        );
      })()}

      {props.view === 'overview' && <>
      {/* Snapshot: what this risk is and how urgent it is */}
      <section className="rounded-xl border border-[#EAE4DE] bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h3 className="text-sm font-bold text-[#1E1B18]">Submission summary</h3>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-stone-600">
          <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-stone-400" />Received {caseItem.receivedAt.replace(', 2026', '')}</span>
          {accepted ? (
            <span className="text-emerald-700">Accepted {state.acceptedAt}{state.ackAt ? ` · acknowledged ${state.ackAt}` : ''}</span>
          ) : (
            <span className={ackLate ? 'font-semibold text-red-700' : 'text-stone-600'}>{ackLate ? 'Acknowledgement overdue since' : 'Acknowledge by'} {timeLabel(ackBy)}{ackBy.toDateString() === received.toDateString() ? '' : ` ${ackBy.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`}</span>
          )}
          <span className={quoteIn <= 3 ? 'font-semibold text-amber-800' : ''}>Quote due {shortDate(caseItem.quoteDueDate)} · {quoteIn} days</span>
          <span>Effective {shortDate(caseItem.insured.effectiveDate)} · {effIn} days</span>
        </div>
        </div>
        <dl className="grid grid-cols-1 lg:grid-cols-2 gap-x-8 border-t border-[#F0EBE6]">
          {summaryRows.map((r) => (
            <div key={r.label} className="grid grid-cols-[110px_1fr] gap-x-3 py-1.5 border-b border-[#F7F4F0]">
              <dt className="text-stone-500">{r.label}</dt>
              <dd className="font-semibold text-[#1E1B18]">{r.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      </>}


      {submissionViews(caseItem).filter((v) => v.key === props.view && v.key !== 'overview').map(({ key: view }) => {
        const tab = view === 'email' ? 'email' : 'details';
        const sub = view as SubTab;
        return (
      <section key={view} id={`sub-${view}`} className="scroll-mt-4 rounded-xl border border-[#EAE4DE] bg-white">
        <div className="flex items-center justify-between gap-3 border-b border-[#EAE4DE] px-5 py-3">
          <h3 className="text-sm font-bold text-[#1E1B18]">{submissionViews(caseItem).find((v) => v.key === view)?.label}{(() => { const n = submissionViews(caseItem).find((v) => v.key === view)?.count || 0; return n ? <span className="ml-2 text-[11px] font-semibold text-amber-700">{n} to fix</span> : null; })()}</h3>
          {view === 'broker' && <button type="button" onClick={props.onOpenBroker} className="text-[11px] font-semibold text-[#9A3412] hover:underline">Portfolio with us</button>}
        </div>
        <div className="p-5" role="tabpanel">
          {tab === 'details' && (
            <div className="space-y-8">
              {sub === 'general' && <div className="space-y-4">
                {fields('Request', data.submission)}
                {data.coverage.map((line) => (
                  <section key={line.line}>
                    <div className="flex items-center justify-between mb-1">
                      <h4 className="text-[10px] font-bold uppercase tracking-wider text-stone-400">Coverage requested · {line.line}</h4>
                      <span className="text-[11px] text-stone-400">{line.source}</span>
                    </div>
                    <div className="overflow-x-auto rounded-lg border border-[#EAE4DE]">
                      <table className="w-full text-left border-collapse">
                        <thead><tr className="bg-[#F6F3EF] text-[10px] font-bold uppercase text-stone-500"><th className="py-2 px-3">Coverage</th><th className="py-2 px-3">Limit</th><th className="py-2 px-3">Deductible</th></tr></thead>
                        <tbody className="divide-y divide-[#F0EBE6]">
                          {line.rows.map((r) => <tr key={r.coverage}><td className="py-2 px-3 font-semibold text-[#1E1B18]">{r.coverage}</td><td className="py-2 px-3">{r.limit}</td><td className="py-2 px-3">{r.deductible}</td></tr>)}
                        </tbody>
                      </table>
                    </div>
                  </section>
                ))}
              </div>}

              {sub === 'broker' && fields('Producer and agency', data.broker)}
              {sub === 'insured' && fields('Named insured and business', data.insured)}
              {sub === 'locations' && data.locations.map(table)}
              {sub === 'insured' && clearance.account.policies.length > 0 && (
                <section>
                  <h4 className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1">Existing account · policy history</h4>
                  <div className="overflow-x-auto rounded-lg border border-[#EAE4DE]">
                    <table className="w-full min-w-[560px] text-left border-collapse">
                      <thead><tr className="bg-[#F6F3EF] text-[10px] font-bold uppercase text-stone-500"><th className="py-2 px-3">Policy</th><th className="py-2 px-3">Term</th><th className="py-2 px-3">Line</th><th className="py-2 px-3 text-right">Premium</th><th className="py-2 px-3">Status</th></tr></thead>
                      <tbody className="divide-y divide-[#F0EBE6]">
                        {clearance.account.policies.map((p) => (
                          <tr key={p.policyNumber}><td className="py-2 px-3 font-mono text-[11px]">{p.policyNumber}</td><td className="py-2 px-3">{p.term}</td><td className="py-2 px-3">{p.line}</td><td className="py-2 px-3 text-right">${p.premium.toLocaleString('en-US')}</td><td className="py-2 px-3">{p.status}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
              {sub === 'general' && data.lineDetails.map((l) => (
                <div key={l.line} className="space-y-6">
                  {fields('Operations', l.fields, l.source)}
                  {data.schedules.map(table)}
                </div>
              ))}

              {sub === 'losses' && <div className="space-y-2">
                {data.losses.map((t) => {
                  const s = lossSnapshot(t);
                  return (
                    <div key={t.key} className="space-y-2">
                      <dl className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                        {[
                          { label: 'Claims', value: `${s.claims}`, sub: s.open ? `${s.open} open` : 'All closed' },
                          { label: 'Total incurred', value: usd(s.incurred), sub: t.summary?.split(' · ')[0] || '' },
                          { label: 'Largest claim', value: s.largest.split(' · ')[0], sub: s.largest.split(' · ').slice(1).join(' · ') },
                          { label: 'Period', value: t.title.split(' · ')[1] || t.title, sub: t.title.split(' · ')[0] }
                        ].map((f) => (
                          <div key={f.label} className="rounded-lg bg-[#FAF8F6] border border-[#F0EBE6] px-2.5 py-2">
                            <dt className="text-[10px] font-bold uppercase tracking-wider text-stone-400">{f.label}</dt>
                            <dd className="font-bold text-[#1E1B18]">{f.value}</dd>
                            <dd className="text-[11px] text-stone-500 truncate">{f.sub}</dd>
                          </div>
                        ))}
                      </dl>
                      {table(t)}
                    </div>
                  );
                })}
                {caseItem.ws?.lossReceived && (
                  <div className="rounded-lg border border-[#EAE4DE] overflow-x-auto">
                    <div className="bg-[#F6F3EF] px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-500">Received from the broker · prior carrier loss runs</div>
                    <table className="w-full min-w-[640px] text-left border-collapse">
                      <thead><tr className="text-[10px] font-bold uppercase text-stone-400"><th className="py-1.5 px-3">Carrier</th><th className="py-1.5 px-3">Term</th><th className="py-1.5 px-3 text-right">Premium</th><th className="py-1.5 px-3 text-right">Incurred</th><th className="py-1.5 px-3 text-right">Claims</th></tr></thead>
                      <tbody className="divide-y divide-[#F0EBE6]">{LOSS_TERMS_FROM_BROKER.map((t) => <tr key={t.term}><td className="py-1.5 px-3">{t.carrier}</td><td className="py-1.5 px-3">{t.term}</td><td className="py-1.5 px-3 text-right">{usd(t.premium)}</td><td className="py-1.5 px-3 text-right">{usd(t.paidOpen + t.paidClosed + t.reserve)}</td><td className="py-1.5 px-3 text-right">{t.openClaims + t.closedClaims}</td></tr>)}</tbody>
                    </table>
                  </div>
                )}
              </div>}
            </div>
          )}

          {tab === 'email' && (
            <ol className="space-y-3">
              {caseItem.messages.slice(0, 1).map((m: any, i: number) => {
                const isOpen = expanded === m.id;
                const attachments = i === 0 ? data.documents : [];
                return (
                  <li key={m.id} className="rounded-lg border border-[#EAE4DE]">
                    <button type="button" onClick={() => setExpanded(isOpen ? null : m.id)} aria-expanded={isOpen} className="w-full text-left px-4 py-3 bg-[#FAF8F6] rounded-t-lg">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#1E1B18]">{`${caseItem.broker.producerName} <${caseItem.broker.email}>`}</span>
                        <span className="flex items-center gap-1 text-[11px] text-stone-400 whitespace-nowrap">{m.timestamp}<ChevronDown className={`w-3 h-3 transition-transform ${isOpen ? 'rotate-180' : ''}`} /></span>
                      </div>
                      <div className="text-stone-500 truncate">{m.subject}</div>
                    </button>
                    {isOpen && <pre className="px-4 py-3 whitespace-pre-wrap font-sans text-stone-800 leading-relaxed">{m.text}</pre>}
                    {attachments.length > 0 && (
                      <ul className="border-t border-[#EAE4DE] divide-y divide-[#F0EBE6]">
                        {attachments.map((d) => (
                          <li key={d.file} className="flex items-center justify-between gap-3 px-4 py-2">
                            <span className="flex items-center gap-2 min-w-0">
                              <FileText className="w-4 h-4 text-stone-400 shrink-0" />
                              <span className="font-semibold text-[#1E1B18]">{d.kind}</span>
                              <span className="text-stone-500 truncate">{d.file} · {d.size}{d.pages ? ` · ${d.pages} pp` : ''}</span>
                            </span>
                            <button type="button" onClick={() => onPreviewDocument(d)} className="font-semibold text-[#9A3412] hover:underline">Preview</button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </section>
        );
      })}

      {/* Compare a flagged value with its source, side by side */}
      {viewer && (
        <Modal title={`Compare · ${viewer.flag.where.charAt(0).toUpperCase() + viewer.flag.where.slice(1)}`} onClose={() => setViewer(null)} wide>
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-4">
            <div className="space-y-2 min-w-0">
              <div className="flex gap-1.5">
                <button type="button" onClick={() => setViewer({ ...viewer, doc: 'source' })} className={`px-2.5 py-1 rounded-full border ${viewer.doc === 'source' ? 'border-[#9A3412] bg-[#FDF4F0] text-[#9A3412] font-semibold' : 'border-[#EAE4DE] text-stone-600'}`}>
                  <FileText className="inline w-3.5 h-3.5 mr-1 -mt-0.5" />{viewer.flag.source}
                </button>
                {replied && viewer.flag.key === 'driver-6-licence' && (
                  <button type="button" onClick={() => setViewer({ ...viewer, doc: 'reply' })} className={`px-2.5 py-1 rounded-full border ${viewer.doc === 'reply' ? 'border-[#9A3412] bg-[#FDF4F0] text-[#9A3412] font-semibold' : 'border-[#EAE4DE] text-stone-600'}`}>
                    <Paperclip className="inline w-3.5 h-3.5 mr-1 -mt-0.5" />{replyDoc.file} · broker reply {state.replyAt}
                  </button>
                )}
              </div>
              <div className="rounded-lg bg-stone-200 p-4 max-h-[60vh] overflow-auto">
                {viewer.doc === 'reply' ? (
                  <div className="mx-auto max-w-sm rounded-xl bg-gradient-to-br from-sky-50 to-stone-100 border border-stone-300 shadow p-4 font-mono text-[11px] text-stone-800 space-y-1.5">
                    <div className="flex justify-between font-sans font-bold text-[10px] tracking-wider text-sky-900"><span>TEXAS</span><span>COMMERCIAL DRIVER LICENSE · CLASS A</span></div>
                    <div className="grid grid-cols-[72px_1fr] gap-3 pt-1">
                      <div className="h-20 rounded bg-stone-300" />
                      <div className="space-y-0.5">
                        <div>DL <span className="rounded bg-yellow-200 px-1 font-bold">48210937</span></div>
                        <div>BROOKS</div>
                        <div>DARNELL J</div>
                        <div>DOB 10/14/1993</div>
                        <div>EXP 10/14/2029 · END N</div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="mx-auto max-w-2xl bg-white shadow p-5 font-serif text-[11px] text-stone-800 space-y-3">
                    <div className="flex justify-between border-b border-stone-300 pb-1.5">
                      <span className="font-bold uppercase tracking-wide">{sourceTable ? `${sourceTable.title} — ${caseItem.insuredName}` : sourceDoc?.kind}</span>
                      <span className="text-stone-500">Page 1{sourceDoc?.pages ? ` of ${sourceDoc.pages}` : ''}</span>
                    </div>
                    {sourceTable ? (
                      <table className="w-full text-left border-collapse [filter:contrast(0.85)]">
                        <thead><tr>{sourceTable.columns.map((c) => <th key={c} className="border border-stone-300 px-1.5 py-1 font-bold">{c}</th>)}</tr></thead>
                        <tbody>
                          {sourceTable.rows.map((row, ri) => (
                            <tr key={ri}>
                              {row.map((cell, ci) =>
                                typeof cell === 'string' ? (
                                  <td key={ci} className="border border-stone-300 px-1.5 py-1">{cell}</td>
                                ) : (
                                  <td key={ci} className="border-2 border-amber-500 bg-yellow-100 px-1.5 py-1"><span className="[filter:blur(0.9px)]">{cell.verify.read.replace(/\?/g, '▒')}</span></td>
                                )
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : (
                      <p className="text-stone-500">{viewer.flag.where}: {viewer.flag.read}</p>
                    )}
                  </div>
                )}
              </div>
            </div>
            <div className="space-y-3">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">Extracted</div>
                <div className="font-mono text-sm text-amber-800">{viewer.flag.read || '—'}</div>
              </div>
              {flagged(viewer.flag, true)}
            </div>
          </div>
        </Modal>
      )}

      {rowMenu && (
        <>
          <div className="fixed inset-0 z-[55]" onClick={() => setRowMenu(null)} />
          <div role="menu" style={{ top: rowMenu.y, left: Math.max(8, rowMenu.x - 200) }} className="fixed z-[56] w-[200px] rounded-lg border border-[#EAE4DE] bg-white py-1 shadow-xl text-xs">
            {rowMenu.flags.map((f) => (
              <div key={f.key}>
                {rowMenu.flags.length > 1 && <div className="px-3 pt-1.5 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-stone-400">{f.where.split(', ').slice(1).join(', ')}</div>}
                {f.source && <button type="button" role="menuitem" onClick={() => { setViewer({ flag: f, doc: replied && f.key === 'driver-6-licence' ? 'reply' : 'source' }); setRowMenu(null); }} className="block w-full px-3 py-1.5 text-left hover:bg-[#FAF8F6]">Compare with source</button>}
                {!asked[f.key] && <button type="button" role="menuitem" onClick={() => { startEmail(f); setViewer(null); setRowMenu(null); }} className="block w-full px-3 py-1.5 text-left hover:bg-[#FAF8F6]">Ask broker</button>}
                {!tasks[f.key] && <button type="button" role="menuitem" onClick={() => { createTask(f); setRowMenu(null); }} className="block w-full px-3 py-1.5 text-left hover:bg-[#FAF8F6]">Create task</button>}
              </div>
            ))}
          </div>
        </>
      )}
      {compose && (
        <Modal title={compose.key === 'ack' ? `Acknowledge to ${firstName}` : `Email ${firstName}`} onClose={() => setCompose(null)} email>
          {compose.key === 'ack' ? composeBox('Accept and send', (
            <button type="button" onClick={() => { setCompose(null); props.onAccept(); }} className="px-3 py-1 rounded border border-[#DCD4CC] bg-white font-semibold text-stone-700">Accept without email</button>
          )) : composeBox()}
        </Modal>
      )}
      {decline && reasonDef && (
        <Modal title="Decline submission" onClose={() => setDecline(null)}>
          <div className="space-y-3">
            <label className="block">
              <span className="block font-semibold text-stone-700 mb-1">Reason</span>
              <select value={decline.reason} onChange={(e) => { const i = Number(e.target.value); setDecline({ ...decline, reason: i, text: declineEmail(i) }); }} className="w-full rounded-lg border border-[#DCD4CC] bg-white px-2.5 py-1.5">
                {DECLINE_REASONS.map((r, i) => <option key={r.label} value={i}>{r.label}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="block font-semibold text-stone-700 mb-1">Internal remarks</span>
              <textarea value={decline.remarks} onChange={(e) => setDecline({ ...decline, remarks: e.target.value })} rows={2} className="w-full rounded-lg border border-[#DCD4CC] p-2" />
            </label>
            <label className="flex items-center gap-2 font-semibold text-stone-700">
              <input type="checkbox" checked={decline.send} onChange={(e) => setDecline({ ...decline, send: e.target.checked })} />
              Send declination to {caseItem.broker.producerName}
            </label>
            {decline.send && <textarea aria-label="Declination email" value={decline.text} onChange={(e) => setDecline({ ...decline, text: e.target.value })} rows={9} className="w-full rounded-lg border border-[#DCD4CC] p-2 leading-relaxed" />}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDecline(null)} className={btn}>Cancel</button>
              <button
                type="button"
                disabled={!decline.remarks.trim()}
                onClick={() => { props.onDecline({ status: reasonDef.status, reason: reasonDef.label, remarks: decline.remarks.trim(), emailText: decline.send ? decline.text.trim() : null }); setDecline(null); }}
                className="px-3.5 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white font-semibold disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {decline.send ? 'Decline and send' : 'Decline'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {reassign && (
        <Modal title="Reassign submission" onClose={() => setReassign(null)}>
          <div className="space-y-3">
            <fieldset className="space-y-1.5">
              <legend className="font-semibold text-stone-700 mb-1">To</legend>
              {autoUws.map((u) => (
                <label key={u.id} className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2 cursor-pointer ${reassign.to === u.id ? 'border-[#9A3412] bg-[#FDF4F0]' : 'border-[#EAE4DE]'}`}>
                  <span className="flex items-center gap-2">
                    <input type="radio" name="reassign-to" checked={reassign.to === u.id} onChange={() => setReassign({ ...reassign, to: u.id })} />
                    <span><span className="font-semibold text-[#1E1B18]">{u.name}</span> · {u.designation}</span>
                  </span>
                  <span className="text-[11px] text-stone-500">{u.openCases} open cases · authority {usd(u.premiumLimit)}</span>
                </label>
              ))}
            </fieldset>
            <label className="block">
              <span className="block font-semibold text-stone-700 mb-1">Reason</span>
              <select value={reassign.reason} onChange={(e) => setReassign({ ...reassign, reason: e.target.value })} className="w-full rounded-lg border border-[#DCD4CC] bg-white px-2.5 py-1.5">
                <option value="">Select…</option>
                {REASSIGN_REASONS.map((r) => <option key={r}>{r}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="block font-semibold text-stone-700 mb-1">Note for {autoUws.find((u) => u.id === reassign.to)?.name.split(' ')[0] || 'the underwriter'}{reassign.reason === 'Other' ? '' : ' (optional)'}</span>
              <textarea value={reassign.note} onChange={(e) => setReassign({ ...reassign, note: e.target.value })} rows={3} className="w-full rounded-lg border border-[#DCD4CC] p-2" />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReassign(null)} className={btn}>Cancel</button>
              <button
                type="button"
                disabled={!reassign.to || !reassign.reason || (reassign.reason === 'Other' && !reassign.note.trim())}
                onClick={() => { props.onReassign(reassign.to, reassign.reason, reassign.note.trim()); setReassign(null); }}
                className={primary}
              >
                Reassign
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Shared pieces
// ---------------------------------------------------------------------------
export function Modal({ title, onClose, wide, email, children }: { title: string; onClose: () => void; wide?: boolean; email?: boolean; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className={`w-full ${email ? 'max-w-xl' : wide ? 'max-w-5xl' : 'max-w-lg'} max-h-[90vh] overflow-y-auto rounded-xl bg-white shadow-2xl border border-[#EAE4DE] text-xs`}>
        <div className={`flex items-center justify-between ${email ? 'px-4 pt-4' : 'px-4 py-3 border-b border-[#EAE4DE] bg-[#FAF8F6]'}`}>
          <h3 className="text-sm font-bold text-[#1E1B18]">{title}</h3>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1 rounded text-stone-400 hover:text-stone-700"><X className="w-4 h-4" /></button>
        </div>
        <div className={email ? 'p-4 pt-2' : 'p-4'}>{children}</div>
      </div>
    </div>
  );
}

/** The broker's book with us; bound policy status comes from the PAS. */
export function BrokerPortfolioModal({ onClose, producer }: { onClose: () => void; producer?: string }) {
  const p = producer === GULF_COAST_BROKER_PORTFOLIO.producer ? GULF_COAST_BROKER_PORTFOLIO : RED_RIVER_BROKER_PORTFOLIO;
  const pct = (a: number, b: number) => `${Math.round((a / b) * 100)}%`;
  const boundPremium = p.bound.reduce((s, b) => s + b.premium, 0);
  const stats = [
    { label: 'Submissions', value: `${p.submissions}` },
    { label: 'Quoted', value: `${p.quoted} · ${pct(p.quoted, p.submissions)}` },
    { label: 'Bound', value: `${p.bound.length} · ${pct(p.bound.length, p.quoted)} of quoted` },
    { label: 'Bound premium', value: usd(boundPremium) }
  ];
  const tone = (s: string) => (s === 'Issued' ? 'text-emerald-700' : s.startsWith('Cancelled') ? 'text-red-700' : 'text-amber-700');
  return (
    <Modal title={`${p.producer} · ${p.agency}`} onClose={onClose} wide>
      <div className="space-y-4">
        <div>
          <h4 className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1">With us · {p.period}</h4>
          <dl className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {stats.map((s) => (
              <div key={s.label} className="rounded-lg bg-[#FAF8F6] border border-[#F0EBE6] px-2.5 py-2">
                <dt className="text-[10px] font-bold uppercase tracking-wider text-stone-400">{s.label}</dt>
                <dd className="text-sm font-bold text-[#1E1B18]">{s.value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <section>
          <div className="flex items-center justify-between mb-1">
            <h4 className="text-[10px] font-bold uppercase tracking-wider text-stone-400">Bound policies</h4>
            <span className="text-[11px] text-stone-400">Policy status from PAS · {p.pasSyncedAt}</span>
          </div>
          <table className="w-full text-left border-collapse">
            <thead><tr className="bg-[#F6F3EF] text-[10px] font-bold uppercase text-stone-500"><th className="py-2 px-3">Insured</th><th className="py-2 px-3">Line</th><th className="py-2 px-3">Effective</th><th className="py-2 px-3 text-right">Premium</th><th className="py-2 px-3">Policy</th><th className="py-2 px-3">PAS status</th></tr></thead>
            <tbody className="divide-y divide-[#F0EBE6]">
              {p.bound.map((b) => (
                <tr key={b.insured}>
                  <td className="py-2 px-3 font-semibold text-[#1E1B18]">{b.insured}</td>
                  <td className="py-2 px-3">{b.line}</td>
                  <td className="py-2 px-3">{b.effective}</td>
                  <td className="py-2 px-3 text-right">{usd(b.premium)}</td>
                  <td className="py-2 px-3 font-mono text-[11px]">{b.policyNo || '—'}</td>
                  <td className={`py-2 px-3 font-semibold ${tone(b.pas)}`}>{b.pas}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </Modal>
  );
}
