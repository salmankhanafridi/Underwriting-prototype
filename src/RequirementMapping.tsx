import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { brokerQuestion, requirementExpectation, requirementResolution } from './requirements';
import type { Requirement, RequirementGroup, RequirementOverride, RequirementStatus } from './requirements';

type Props = {
  carrier: string;
  product: string;
  jurisdiction: string;
  requirements: Requirement[];
  canWaive: boolean;
  canFetchExternal: boolean;
  onChange: (id: string, value: RequirementOverride, action: string) => void;
  onCreateBrokerTask: (ids: string[], questions: string[]) => boolean;
};

const groups: RequirementGroup[] = ['Common', 'COB', 'Coverage', 'Risk Object'];
const statuses: RequirementStatus[] = ['Mapped & Validated', 'Missing', 'Incomplete', 'Conflicting', 'Low Confidence', 'Invalid', 'Awaiting External Data', 'Awaiting Broker', 'Not Applicable'];
const needsAttention = (item: Requirement) => item.status !== 'Mapped & Validated' && item.status !== 'Not Applicable';
const requestable = (item: Requirement) => needsAttention(item) && item.status !== 'Awaiting Broker' && item.status !== 'Awaiting External Data';
const button = 'rounded-lg border border-[#DCD4CC] bg-white px-3 py-2 text-xs font-semibold text-stone-700 hover:border-[#9A3412] disabled:cursor-not-allowed disabled:opacity-40';
const primary = 'rounded-lg bg-[#9A3412] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C2D12] disabled:cursor-not-allowed disabled:opacity-40';

function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const previous = document.activeElement;
    closeRef.current?.focus();
    return () => { if (previous instanceof HTMLElement) previous.focus(); };
  }, []);
  return (
    <div className="fixed inset-0 z-[60] flex justify-end bg-black/35">
      <section role="dialog" aria-modal="true" aria-label={title} className="flex h-full w-full max-w-xl flex-col border-l border-[#EAE4DE] bg-white shadow-2xl"
        onKeyDown={(event) => {
          if (event.key === 'Escape') onClose();
          if (event.key !== 'Tab') return;
          const elements = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href]'));
          if (!elements.length) return;
          const first = elements[0], last = elements[elements.length - 1];
          if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
          else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
        }}>
        <div className="flex items-center justify-between border-b border-[#EAE4DE] bg-[#FAF8F6] px-5 py-4">
          <h2 className="text-sm font-bold text-[#1E1B18]">{title}</h2>
          <button ref={closeRef} type="button" onClick={onClose} aria-label={`Close ${title}`} className="rounded-lg p-2 text-stone-500 hover:bg-stone-100"><X className="h-4 w-4" /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
      </section>
    </div>
  );
}

export default function RequirementMapping({ carrier, product, jurisdiction, requirements, canWaive, canFetchExternal, onChange, onCreateBrokerTask }: Props) {
  const [group, setGroup] = useState('All');
  const [status, setStatus] = useState('Attention required');
  const [selected, setSelected] = useState<string[]>([]);
  const [inspectedId, setInspectedId] = useState<string | null>(null);
  const [builderIds, setBuilderIds] = useState<string[] | null>(null);
  const [questions, setQuestions] = useState<Record<string, string>>({});
  const [value, setValue] = useState('');
  const [responseSource, setResponseSource] = useState('Underwriter correction');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const report = requirements.find((item) => item.demoIntegration);
  useEffect(() => {
    if (!report || report.status !== 'Awaiting External Data' || !canFetchExternal) return;
    const timer = setTimeout(() => onChangeRef.current(report.id, {
      value: 'Demo report ready for manual review',
      source: 'Simulated integration',
      status: 'Low Confidence',
      note: 'Simulated report only; no external request or real report was generated.'
    }, 'Simulated report completed'), 1000);
    return () => clearTimeout(timer);
  }, [report?.id, report?.status, canFetchExternal]);

  const applicable = requirements.filter((item) => item.status !== 'Not Applicable');
  const mapped = applicable.filter((item) => item.status === 'Mapped & Validated').length;
  const attention = requirements.filter(needsAttention);
  const visible = requirements.filter((item) =>
    (group === 'All' || item.group === group)
    && (status === 'All' || (status === 'Attention required' ? needsAttention(item) : item.status === status))
  );
  const selectedItems = requirements.filter((item) => selected.includes(item.id) && requestable(item));
  const inspected = requirements.find((item) => item.id === inspectedId);
  const builderItems = requirements.filter((item) => builderIds?.includes(item.id) && requestable(item));
  const running = requirements.filter((item) => item.status === 'Awaiting External Data').length;

  const openInspector = (item: Requirement) => {
    setInspectedId(item.id);
    setValue(item.value);
    setResponseSource('Underwriter correction');
    setReason('');
    setError('');
  };
  const openBuilder = (items: Requirement[]) => {
    setInspectedId(null);
    setBuilderIds(items.map((item) => item.id));
    setQuestions(Object.fromEntries(items.map((item) => [item.id, brokerQuestion(item)])));
    setError('');
  };

  return (
    <section aria-labelledby="triage-heading" className="rounded-xl border border-[#EAE4DE] bg-white p-5 text-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#9A3412]">Market placement / Triage</p>
          <h2 id="triage-heading" className="mt-1 text-base font-bold text-[#1E1B18]">Underwriting triage</h2>
          <p className="mt-1 text-stone-500">{carrier} · {product || 'Product not selected'} · {jurisdiction || 'State not provided'}</p>
        </div>
        <span className="rounded-full bg-[#FDF4F0] px-2 py-1 text-[10px] font-semibold text-[#9A3412]">Prototype</span>
      </div>
      <p className="mt-3 rounded-lg bg-[#FAF8F6] p-3 text-stone-600">Sample rules and simulated reports only. Product Studio, document extraction, external APIs and broker messaging are not connected. Corrections and tasks are local to this session and do not change the original submission or rating data.</p>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[['Requirements', requirements.length], ['Validated', mapped], ['Need attention', attention.length], ['Processing', running]].map(([label, count]) => (
          <div key={label} className="rounded-lg border border-[#EAE4DE] bg-[#FAF8F6] p-3"><div className="text-stone-500">{label}</div><div className="mt-1 text-lg font-bold text-[#1E1B18]">{count}</div></div>
        ))}
      </div>
      <div role="status" className="mt-4 flex gap-2 rounded-lg border border-[#E8CFC3] bg-[#FDF4F0] p-3 text-stone-700">
        <AlertTriangle className="h-4 w-4 shrink-0 text-[#9A3412]" />
        <div><strong>System findings</strong><p className="mt-1">{running ? `${running} simulated report(s) processing. ` : 'Structured data mapped using sample rules. '}{attention.length} item(s) need attention. Only mandatory items due at the relevant decision block that decision.</p></div>
      </div>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <label className="font-semibold text-stone-700">Requirement group
          <select value={group} onChange={(event) => setGroup(event.target.value)} className="mt-1 w-full rounded-lg border border-[#DCD4CC] bg-white px-3 py-2 font-normal"><option>All</option>{groups.map((item) => <option key={item}>{item}</option>)}</select>
        </label>
        <label className="font-semibold text-stone-700">Status
          <select value={status} onChange={(event) => setStatus(event.target.value)} className="mt-1 w-full rounded-lg border border-[#DCD4CC] bg-white px-3 py-2 font-normal"><option>Attention required</option><option>All</option>{statuses.map((item) => <option key={item}>{item}</option>)}</select>
        </label>
      </div>
      <div className="mt-4 overflow-x-auto rounded-lg border border-[#EAE4DE]">
        <table className="w-full min-w-[1050px] text-left">
          <thead className="bg-[#F6F3EF] text-stone-600"><tr>
            <th scope="col" className="p-3"><span className="sr-only">Select</span></th><th scope="col" className="p-3">Requirement</th><th scope="col" className="p-3">Expected information</th><th scope="col" className="p-3">Available information</th><th scope="col" className="p-3">Source</th><th scope="col" className="p-3">Validation status</th><th scope="col" className="p-3">Recommended resolution</th><th scope="col" className="p-3">Action</th>
          </tr></thead>
          <tbody className="divide-y divide-[#F0EBE6]">
            {visible.map((item) => (
              <tr key={item.id} className="hover:bg-[#FDF8F5]">
                <td className="p-3 align-top"><input type="checkbox" aria-label={`Select ${item.name}`} checked={selected.includes(item.id)} disabled={!requestable(item)} onChange={(event) => setSelected((previous) => event.target.checked ? [...previous, item.id] : previous.filter((id) => id !== item.id))} className="accent-[#9A3412]" /></td>
                <td className="p-3 align-top"><button type="button" onClick={() => openInspector(item)} className="text-left font-bold text-[#1E1B18] hover:text-[#9A3412]">{item.name}</button><div className="mt-1 text-[11px] text-stone-500">{item.group} · {item.document ? 'Document' : 'Question'} · {item.stage}</div></td>
                <td className="p-3 align-top text-stone-600">{requirementExpectation(item)}</td>
                <td className="p-3 align-top text-stone-700">{item.value || 'Not provided'}</td>
                <td className="p-3 align-top text-stone-600">{item.mappedSource || 'No source found'}</td>
                <td className={`p-3 align-top font-semibold ${item.status === 'Mapped & Validated' ? 'text-emerald-700' : item.status === 'Not Applicable' ? 'text-stone-500' : 'text-amber-700'}`}>{item.waived ? 'Waived · Not Applicable' : item.status}</td>
                <td className="p-3 align-top text-stone-600">{requirementResolution(item)}</td>
                <td className="p-3 align-top"><button type="button" onClick={() => openInspector(item)} aria-label={`Review ${item.name}`} className="font-semibold text-[#9A3412] hover:underline">Review</button></td>
              </tr>
            ))}
            {visible.length === 0 && <tr><td colSpan={8} className="p-4 text-stone-500">No requirements match these filters.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <span className="text-stone-500">{selectedItems.length} requirement(s) selected</span>
        <button type="button" disabled={!selectedItems.length} onClick={() => openBuilder(selectedItems)} className={primary}>Build broker request</button>
      </div>

      {inspected && (
        <Dialog title="Requirement inspector" onClose={() => { setInspectedId(null); setError(''); }}>
          <div className="space-y-4 text-xs">
            <div><h3 className="text-base font-bold text-[#1E1B18]">{inspected.name}</h3><p className="mt-1 text-stone-500">{inspected.group} · {inspected.context}</p></div>
            <dl className="grid gap-3 rounded-lg bg-[#FAF8F6] p-4 sm:grid-cols-2">
              <div><dt className="text-stone-500">Product / carrier</dt><dd className="mt-1 font-semibold">{product || 'Not selected'} · {carrier}</dd></div>
              <div><dt className="text-stone-500">Required at / impact</dt><dd className="mt-1 font-semibold">{inspected.stage} · {inspected.stage === 'Post-Bind' ? 'Due after binding; does not block binding' : inspected.mandatory ? 'Blocks that decision if unresolved' : 'Optional; does not block'}</dd></div>
              <div><dt className="text-stone-500">Expected / validation</dt><dd className="mt-1">{requirementExpectation(inspected)}</dd></div>
              <div><dt className="text-stone-500">Received value</dt><dd className="mt-1">{inspected.value || 'Not provided'}</dd></div>
              <div><dt className="text-stone-500">Mapping confidence</dt><dd className="mt-1">{inspected.status === 'Low Confidence' || inspected.status === 'Conflicting' ? 'Review needed (demo)' : inspected.sources.length ? 'Structured mapping (demo)' : 'Not assessed'}</dd></div>
              <div><dt className="text-stone-500">Validation result</dt><dd className="mt-1">{inspected.status}{inspected.status === 'Invalid' && ` · Expected ${requirementExpectation(inspected).toLowerCase()}`}</dd></div>
            </dl>
            <div><h4 className="font-bold text-[#1E1B18]">Sources and alternatives</h4>
              {inspected.sources.length ? <ul className="mt-2 space-y-2">{inspected.sources.map((entry, index) => <li key={`${entry.label}-${index}`} className="rounded-lg border border-[#EAE4DE] p-2"><div className="text-stone-500">{entry.label}</div><div className="mt-1 break-words">{entry.value}</div><button type="button" onClick={() => { onChange(inspected.id, { value: entry.value, source: entry.label, status: undefined, note: undefined, waived: false }, `Selected source: ${entry.label}`); setValue(entry.value); }} className="mt-1 font-semibold text-[#9A3412] hover:underline">Use this source</button></li>)}</ul> : <p className="mt-1 text-stone-500">No structured source found. No document extraction is connected.</p>}
            </div>
            <div className="rounded-lg border border-[#E8CFC3] bg-[#FDF4F0] p-3"><strong>Recommended resolution:</strong> {requirementResolution(inspected)}{inspected.note && <p className="mt-1">{inspected.note}</p>}</div>
            <div className="space-y-2 border-t border-[#EAE4DE] pt-4">
              <h4 className="font-bold text-[#1E1B18]">Resolve mapping</h4>
              <label className="block font-semibold text-stone-700">Corrected value or response<input value={value} onChange={(event) => setValue(event.target.value)} className="mt-1 w-full rounded-lg border border-[#DCD4CC] px-3 py-2 font-normal" /></label>
              <label className="block font-semibold text-stone-700">Response source<select value={responseSource} onChange={(event) => setResponseSource(event.target.value)} className="mt-1 w-full rounded-lg border border-[#DCD4CC] bg-white px-3 py-2 font-normal"><option>Underwriter correction</option><option>Broker response</option><option>Document review</option><option>External response</option></select></label>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={primary} onClick={() => { if (!value.trim()) { setError('Enter a value before validating.'); return; } setError(''); onChange(inspected.id, { value: value.trim(), source: responseSource, status: undefined, note: undefined, waived: false }, responseSource === 'Broker response' ? 'Recorded broker response' : 'Recorded mapping'); }}>Record &amp; validate</button>
                {inspected.status === 'Low Confidence' && inspected.value && <button type="button" className={button} onClick={() => onChange(inspected.id, { value: inspected.value, source: inspected.mappedSource || 'Underwriter confirmation', status: undefined, note: 'Mapping confirmed by underwriter.' }, 'Confirmed mapping')}>Confirm mapping</button>}
                {inspected.status === 'Mapped & Validated' && <button type="button" className={button} onClick={() => onChange(inspected.id, { status: 'Low Confidence', note: 'Underwriter requested clarification.' }, 'Requested clarification')}>Flag for clarification</button>}
                {requestable(inspected) && <button type="button" className={button} onClick={() => openBuilder([inspected])}>{inspected.document ? 'Request document' : inspected.status === 'Conflicting' ? 'Request clarification' : 'Request information'}</button>}
                {inspected.demoIntegration && <button type="button" className={button} disabled={!canFetchExternal || inspected.status === 'Awaiting External Data'} onClick={() => onChange(inspected.id, { status: 'Awaiting External Data', note: 'Simulated request; no external API was called.' }, 'Started simulated report')}>{inspected.sources.length ? 'Retry simulated report' : 'Fetch simulated report'}</button>}
              </div>
              {inspected.demoIntegration && !canFetchExternal && <p className="text-amber-700">A named insured and valid two-letter state are required for the simulated report.</p>}
            </div>
            {!inspected.mandatory && inspected.status !== 'Not Applicable' && (
              <div className="border-t border-[#EAE4DE] pt-4"><label className="block font-semibold text-stone-700">Waiver reason<input value={reason} onChange={(event) => setReason(event.target.value)} className="mt-1 w-full rounded-lg border border-[#DCD4CC] px-3 py-2 font-normal" /></label><button type="button" disabled={!canWaive} className={`${button} mt-2`} onClick={() => { if (!reason.trim()) { setError('Enter a waiver reason.'); return; } setError(''); onChange(inspected.id, { status: 'Not Applicable', note: reason.trim(), waived: true }, 'Waived optional requirement'); }}>Waive optional requirement</button>{!canWaive && <p className="mt-1 text-stone-500">Demo waiver authority: admin or level 2+.</p>}</div>
            )}
            {inspected.status === 'Not Applicable' && <button type="button" className={button} onClick={() => onChange(inspected.id, { status: undefined, note: undefined, waived: false }, 'Reopened requirement')}>Reopen requirement</button>}
            {inspected.status === 'Awaiting Broker' && <p className="text-stone-500">The broker request remains open until a response is recorded or its local task is deleted.</p>}
            {error && <p role="alert" className="text-red-700">{error}</p>}
            <div className="border-t border-[#EAE4DE] pt-4"><h4 className="font-bold text-[#1E1B18]">Activity history</h4>
              {inspected.history?.length ? <ul className="mt-2 space-y-2">{[...inspected.history].reverse().map((entry, index) => <li key={`${entry.at}-${index}`} className="text-stone-600">{new Date(entry.at).toLocaleString()} · {entry.actor} · {entry.action}{entry.previousValue !== undefined && <> · Previous: {entry.previousValue || 'Not provided'}</>}{entry.value !== undefined && <> · New: {entry.value}</>}</li>)}</ul> : <p className="mt-1 text-stone-500">No underwriter activity recorded in this session.</p>}
            </div>
          </div>
        </Dialog>
      )}
      {builderIds && (
        <Dialog title="Broker request builder" onClose={() => { setBuilderIds(null); setError(''); }}>
          <div className="space-y-4 text-xs"><p className="text-stone-600">Review and edit each question. Creating the task does not send an email or broker message.</p>
            {builderItems.map((item) => <label key={item.id} className="block font-semibold text-stone-700">{item.name}<span className="ml-2 font-normal text-stone-500">{item.status}</span><textarea rows={3} value={questions[item.id] || ''} onChange={(event) => setQuestions((previous) => ({ ...previous, [item.id]: event.target.value }))} className="mt-1 w-full rounded-lg border border-[#DCD4CC] px-3 py-2 font-normal" /></label>)}
            {!builderItems.length && <p className="text-amber-700">No selected requirements are currently available to request.</p>}
            {error && <p role="alert" className="text-red-700">{error}</p>}
            <button type="button" disabled={!builderItems.length} className={primary} onClick={() => {
              const draft = builderItems.map((item) => (questions[item.id] || '').trim());
              if (draft.some((question) => !question)) { setError('Enter a question for each selected requirement.'); return; }
              if (onCreateBrokerTask(builderItems.map((item) => item.id), draft)) { setBuilderIds(null); setSelected([]); setError(''); }
            }}>Create local broker task</button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
