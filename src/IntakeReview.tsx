import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, FileText, Globe, Mail, Search, ShieldCheck, Target, XCircle } from 'lucide-react';
import { ACORD_REFERENCES } from './AcordReferencePreview';
import { assessIntake, confidenceLevel, REVIEW_THRESHOLD } from './intakeData';
import type { IntakeDocument, IntakeReviewState } from './intakeData';

type Props = {
  caseItem: any;
  allCases: any[];
  ownerName: string;
  today: string;
  onUpdateReview: (updater: (review: IntakeReviewState) => IntakeReviewState) => void;
  onConfirmField: (key: string, value: string) => void;
  onRecordCoverages: (coverages: { coverageCode: string; limit?: string; source?: string; confidence?: number }[]) => void;
  onAccept: () => void;
  onDecline: (status: string, reason: string) => void;
  onRequestInfo: (message: string, itemCount: number) => void;
  onPreviewDocument: (doc: IntakeDocument) => void;
  onPreviewAcord: (reference: (typeof ACORD_REFERENCES)[number]) => void;
  showToast: (message: string, type?: string) => void;
};

type Tab = 'data' | 'documents' | 'clearance' | 'appetite';

const COVERAGE_OPTIONS: Record<string, string[]> = {
  CGL: ['GENERAL_LIABILITY'],
  PROPC: ['BUILDING', 'BUSINESS_INTERRUPTION'],
  CPKGE: ['GENERAL_LIABILITY', 'BUILDING', 'BUSINESS_INTERRUPTION'],
  AUTOB: ['AUTO_LIABILITY', 'PHYSICAL_DAMAGE', 'UNINSURED_MOTORIST', 'MOTOR_TRUCK_CARGO']
};

const usd = (value: number) => `$${value.toLocaleString('en-US')}`;
const coverageName = (code: string) => code.replace(/_/g, ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase());
const daysBetween = (fromIso: string, toIso?: string) =>
  toIso ? Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / 86_400_000) : null;

const tone = {
  green: 'bg-emerald-50 border-emerald-200 text-emerald-800',
  amber: 'bg-amber-50 border-amber-200 text-amber-900',
  red: 'bg-red-50 border-red-200 text-red-800',
  stone: 'bg-[#F3EFEA] border-[#EAE4DE] text-stone-700'
};

function Pill({ color, children }: { color: keyof typeof tone; children: React.ReactNode }) {
  return <span className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-bold whitespace-nowrap ${tone[color]}`}>{children}</span>;
}

export default function IntakeReview(props: Props) {
  const { caseItem, allCases, ownerName, today } = props;
  const a = assessIntake(caseItem, allCases, today);
  const readOnly = a.accepted || caseItem.decision === 'Bind';
  const review = a.review;

  const [tab, setTab] = useState<Tab>('data');
  const [reviewOnly, setReviewOnly] = useState(false);
  const [editing, setEditing] = useState<{ key: string; value: string } | null>(null);
  const [requestOpen, setRequestOpen] = useState(false);
  const [requestText, setRequestText] = useState('');
  const [borNote, setBorNote] = useState('');
  const [newCoverage, setNewCoverage] = useState({ code: COVERAGE_OPTIONS[caseItem.lineCode]?.[0] || '', limit: '' });

  const stamp = () => `${ownerName} · ${new Date().toLocaleString('en-US', { month: 'short', day: '2-digit', hour: 'numeric', minute: '2-digit' })}`;
  const isRenewal = caseItem.caseCategory === 'Renewals';
  const effectiveIn = daysBetween(today, caseItem.insured.effectiveDate);
  const confirmedCount = Object.keys(review.confirmed || {}).length;

  // ---- Overall status ----
  const status = readOnly
    ? { label: 'Accepted', color: 'green' as const, detail: `Accepted ${a.acceptedAt || ''} and sent on to market placement.` }
    : a.appetiteResult === 'Out'
    ? { label: 'Outside appetite', color: 'red' as const, detail: 'One or more appetite guidelines rule this submission out. Decline or refer it.' }
    : review.status === 'Awaiting broker'
    ? { label: 'Awaiting broker', color: 'amber' as const, detail: `Information requested ${review.requestedAt}. You can keep reviewing while you wait.` }
    : a.blockers.length
    ? { label: 'Action needed', color: 'amber' as const, detail: 'Resolve the items below before accepting this submission.' }
    : { label: 'Ready to accept', color: 'green' as const, detail: 'Data, documents, clearance and appetite all check out.' };

  // ---- Request-for-information draft ----
  const requestItems = [
    ...(a.coverageMissing ? ['Requested coverages and limits (ACORD coverage section)'] : []),
    ...a.missingDocs.map((doc) => `${doc.kind}: ${doc.purpose.toLowerCase()}`),
    // Fields with nothing extracted come from the missing documents requested above.
    ...a.fieldsToReview.filter((f) => f.confidence > 0).map((f) => `Confirm ${f.label.toLowerCase()} (we read "${f.value}")`),
    ...(a.clearanceConflicts ? ['Broker of record letter signed by the insured'] : [])
  ];
  const openRequest = () => {
    setRequestText(
      `Hello ${caseItem.broker.producerName},\n\nThank you for the ${caseItem.lineName.toLowerCase()} submission for ${caseItem.insuredName}. To continue, please provide:\n\n${requestItems.map((item) => `- ${item}`).join('\n')}\n\nQuote due: ${caseItem.dueLabel}.\n\nRegards,\n${ownerName}`
    );
    setRequestOpen(true);
  };

  const markReceived = (kind: string) => {
    const pending = a.profile.pendingDocuments?.[kind];
    const doc: IntakeDocument = {
      kind,
      file: pending?.file || `${caseItem.insuredName.replace(/\W+/g, '')}_${kind.replace(/\W+/g, '')}.pdf`,
      size: pending?.size || '120 KB',
      receivedAt: 'Just now'
    };
    const extracted = Object.fromEntries(
      Object.entries(pending?.fields || {}).map(([key, value]) => [key, { value, by: `extraction from ${doc.file}`, at: 'Just now' }])
    );
    props.onUpdateReview((prev) => ({
      ...prev,
      receivedDocs: [...(prev.receivedDocs || []), doc],
      confirmed: { ...(prev.confirmed || {}), ...extracted }
    }));
    if (pending?.coverages?.length) {
      props.onRecordCoverages(pending.coverages.map((c) => ({ ...c, source: `${kind} PDF`, confidence: 0.96 })));
      props.showToast(`${kind} received. Extracted ${pending.coverages.map((c) => `${coverageName(c.coverageCode)} ${c.limit}`).join(', ')}.`);
    } else {
      props.showToast(`${kind} marked as received.`);
    }
  };

  // ---- Readiness cards ----
  const cards: { tab: Tab; icon: any; label: string; value: string; color: keyof typeof tone }[] = [
    { tab: 'data', icon: Search, label: 'Extracted data', value: a.fieldsToReview.length ? `${a.fieldsToReview.length} to confirm` : 'All confirmed', color: a.fieldsToReview.length ? 'amber' : 'green' },
    { tab: 'documents', icon: FileText, label: 'Required documents', value: `${a.required.length - a.missingDocs.length} of ${a.required.length} received`, color: a.missingDocs.length ? 'amber' : 'green' },
    { tab: 'clearance', icon: ShieldCheck, label: 'Clearance', value: a.clearanceConflicts ? `${a.clearanceConflicts} conflict${a.clearanceConflicts > 1 ? 's' : ''}` : review.borResolution ? 'Resolved' : 'Clear', color: a.clearanceConflicts ? 'red' : 'green' },
    { tab: 'appetite', icon: Target, label: 'Appetite', value: a.appetiteResult === 'In' ? 'In appetite' : a.appetiteResult === 'Borderline' ? 'Borderline' : 'Out of appetite', color: a.appetiteResult === 'In' ? 'green' : a.appetiteResult === 'Borderline' ? 'amber' : 'red' }
  ];

  const sections = ['Insured', 'Policy request', 'Operations', 'Broker', 'Loss history'] as const;
  const visibleFields = reviewOnly ? a.fields.filter((f) => f.confidence < REVIEW_THRESHOLD && !review.confirmed?.[f.key]) : a.fields;

  return (
    <div className="space-y-3 text-xs">
      {/* ================= SUMMARY ================= */}
      <section aria-labelledby="intake-summary-title" className="rounded-xl border border-[#EAE4DE] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h3 id="intake-summary-title" className="text-sm font-bold text-[#1E1B18]">Submission intake</h3>
              <Pill color={status.color}>{status.label}</Pill>
            </div>
            <p className="mt-1 text-stone-500">{status.detail}</p>
          </div>
          <div className="flex items-center gap-1.5 text-stone-500">
            {caseItem.source === 'Email' ? <Mail className="w-3.5 h-3.5" /> : <Globe className="w-3.5 h-3.5" />}
            <span>{a.profile.channel}</span>
          </div>
        </div>

        <dl className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="rounded-lg bg-[#FAF8F6] border border-[#EAE4DE] p-3">
            <dt className="text-[11px] text-stone-500">Received</dt>
            <dd className="mt-0.5 font-semibold text-[#1E1B18]">{caseItem.receivedAt || 'Just now'}</dd>
            <dd className="text-[11px] text-stone-500">Extracted {a.profile.extractedAt}</dd>
          </div>
          <div className="rounded-lg bg-[#FAF8F6] border border-[#EAE4DE] p-3">
            <dt className="text-[11px] text-stone-500">Quote due</dt>
            <dd className="mt-0.5 font-semibold text-[#1E1B18]">{caseItem.dueLabel}</dd>
            <dd className="text-[11px] text-stone-500">Assigned to {ownerName}</dd>
          </div>
          <div className="rounded-lg bg-[#FAF8F6] border border-[#EAE4DE] p-3">
            <dt className="text-[11px] text-stone-500">Effective date</dt>
            <dd className="mt-0.5 font-semibold text-[#1E1B18]">{caseItem.insured.effectiveDate || 'Not provided'}</dd>
            <dd className={`text-[11px] ${effectiveIn !== null && effectiveIn < 15 ? 'text-amber-700 font-semibold' : 'text-stone-500'}`}>
              {effectiveIn === null ? '—' : effectiveIn >= 0 ? `In ${effectiveIn} days` : `${-effectiveIn} days ago`}
            </dd>
          </div>
          <div className="rounded-lg bg-[#FAF8F6] border border-[#EAE4DE] p-3">
            <dt className="text-[11px] text-stone-500">{isRenewal ? 'Renewal · expiring term' : 'Transaction'}</dt>
            {isRenewal && a.profile.priorTerm ? (
              <>
                <dd className="mt-0.5 font-semibold text-[#1E1B18]">{usd(a.profile.priorTerm.premium)} expiring</dd>
                <dd className="text-[11px] text-stone-500">{a.profile.priorTerm.policyNumber}</dd>
              </>
            ) : (
              <>
                <dd className="mt-0.5 font-semibold text-[#1E1B18]">{isRenewal ? 'Renewal' : 'New business'}</dd>
                <dd className="text-[11px] text-stone-500">{caseItem.lineName}</dd>
              </>
            )}
          </div>
        </dl>

        {/* Readiness */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {cards.map((card) => (
            <button
              key={card.tab}
              type="button"
              onClick={() => setTab(card.tab)}
              className={`text-left rounded-lg border p-3 transition hover:border-[#9A3412] ${tab === card.tab ? 'border-[#9A3412] bg-[#FDF8F5]' : 'border-[#EAE4DE] bg-white'}`}
            >
              <div className="flex items-center gap-1.5 text-[11px] text-stone-500">
                <card.icon className="w-3.5 h-3.5" /> {card.label}
              </div>
              <div className="mt-1.5"><Pill color={card.color}>{card.value}</Pill></div>
            </button>
          ))}
        </div>

        {/* Decision */}
        {!readOnly && (
          <div className="border-t border-[#EAE4DE] pt-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={a.blockers.length > 0}
                onClick={props.onAccept}
                className="px-4 py-2 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white font-semibold disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Accept submission
              </button>
              <button
                type="button"
                onClick={openRequest}
                disabled={requestItems.length === 0}
                className="px-4 py-2 rounded-lg border border-[#DCD4CC] bg-white font-semibold text-stone-700 hover:border-[#9A3412] disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Request info from broker{requestItems.length ? ` (${requestItems.length})` : ''}
              </button>
              <button
                type="button"
                onClick={() =>
                  props.onDecline(
                    a.appetiteResult === 'Out' ? 'Not in Appetite' : 'Incomplete Broker Submission',
                    a.appetiteResult === 'Out'
                      ? a.appetite.filter((c) => c.result === 'Out').map((c) => `${c.name}: ${c.value}`).join('; ')
                      : 'Submission incomplete at intake'
                  )
                }
                className="px-4 py-2 rounded-lg border border-red-200 bg-white font-semibold text-red-700 hover:bg-red-50"
              >
                Decline
              </button>
            </div>
            {a.blockers.length > 0 && (
              <ul className="flex flex-wrap gap-x-4 gap-y-1 text-stone-600">
                {a.blockers.map((b) => (
                  <li key={b} className="flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5 text-amber-700" />{b}</li>
                ))}
              </ul>
            )}
            {a.appetiteResult === 'Borderline' && a.blockers.length === 0 && (
              <p className="text-amber-800">Borderline appetite: accepting is allowed, but note the reason in the referral.</p>
            )}

            {requestOpen && (
              <form
                className="rounded-lg border border-[#EAE4DE] bg-[#FAF8F6] p-3 space-y-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!requestText.trim()) return;
                  props.onRequestInfo(requestText.trim(), requestItems.length);
                  props.onUpdateReview((prev) => ({ ...prev, status: 'Awaiting broker', requestedAt: stamp() }));
                  setRequestOpen(false);
                }}
              >
                <label htmlFor="intake-request" className="block font-semibold text-[#1E1B18]">
                  Message to {caseItem.broker.producerName} · {requestItems.length} item{requestItems.length === 1 ? '' : 's'}
                </label>
                <textarea
                  id="intake-request"
                  value={requestText}
                  onChange={(e) => setRequestText(e.target.value)}
                  rows={8}
                  className="w-full rounded-lg border border-[#DCD4CC] bg-white p-2.5 font-mono text-[11px] leading-relaxed"
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-stone-500">Posted to the case's broker thread and logged as a follow-up task.</span>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setRequestOpen(false)} className="px-3 py-1.5 rounded-lg border border-[#DCD4CC] bg-white font-semibold text-stone-700">Cancel</button>
                    <button type="submit" className="px-3 py-1.5 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white font-semibold">Send request</button>
                  </div>
                </div>
              </form>
            )}
          </div>
        )}
      </section>

      {/* ================= TABS ================= */}
      <section className="rounded-xl border border-[#EAE4DE] bg-white">
        <div role="tablist" aria-label="Intake details" className="flex flex-wrap gap-x-5 border-b border-[#EAE4DE] px-5 pt-3">
          {cards.map((card) => (
            <button
              key={card.tab}
              role="tab"
              type="button"
              aria-selected={tab === card.tab}
              onClick={() => setTab(card.tab)}
              className={`pb-2.5 font-medium relative ${tab === card.tab ? 'text-[#9A3412] font-semibold' : 'text-stone-500 hover:text-stone-800'}`}
            >
              {card.label}
              {tab === card.tab && <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#9A3412]" />}
            </button>
          ))}
        </div>

        <div className="p-5" role="tabpanel">
          {/* ---------- EXTRACTED DATA ---------- */}
          {tab === 'data' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-stone-500">
                  {a.fields.length} fields read from the submission · fields under {Math.round(REVIEW_THRESHOLD * 100)}% confidence need your confirmation
                  {confirmedCount ? ` · ${confirmedCount} confirmed` : ''}
                </p>
                <label className="flex items-center gap-1.5 text-stone-600 cursor-pointer">
                  <input type="checkbox" checked={reviewOnly} onChange={(e) => setReviewOnly(e.target.checked)} className="accent-[#9A3412]" />
                  Only fields to confirm
                </label>
              </div>

              {sections.map((section) => {
                const rows = visibleFields.filter((f) => f.section === section);
                if (!rows.length) return null;
                return (
                  <div key={section}>
                    <h4 className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1.5">{section}</h4>
                    <div className="overflow-x-auto rounded-lg border border-[#EAE4DE]">
                      <table className="w-full min-w-[640px] text-left border-collapse">
                        <thead>
                          <tr className="bg-[#F6F3EF] text-[10px] font-bold uppercase text-stone-500">
                            <th className="py-2 px-3 w-[22%]">Field</th>
                            <th className="py-2 px-3">Value</th>
                            <th className="py-2 px-3 w-[22%]">Source</th>
                            <th className="py-2 px-3 w-[12%]">Confidence</th>
                            <th className="py-2 px-3 w-[14%] text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F0EBE6]">
                          {rows.map((f) => {
                            const confirmed = review.confirmed?.[f.key];
                            const level = confidenceLevel(f.confidence);
                            const needsReview = f.confidence < REVIEW_THRESHOLD && !confirmed;
                            const isEditing = editing?.key === f.key;
                            return (
                              <tr key={f.key} className={needsReview ? 'bg-amber-50/40' : ''}>
                                <td className="py-2 px-3 font-semibold text-[#1E1B18]">{f.label}</td>
                                <td className="py-2 px-3">
                                  {isEditing ? (
                                    <input
                                      autoFocus
                                      aria-label={`Correct ${f.label}`}
                                      value={editing.value}
                                      onChange={(e) => setEditing({ key: f.key, value: e.target.value })}
                                      className="w-full rounded border border-[#DCD4CC] px-2 py-1"
                                    />
                                  ) : (
                                    <span className={f.confidence === 0 && !confirmed ? 'text-stone-400 italic' : 'text-stone-800'}>
                                      {confirmed?.value ?? f.value}
                                    </span>
                                  )}
                                  {confirmed && <div className="text-[10px] text-emerald-700 mt-0.5">Confirmed by {confirmed.by}</div>}
                                </td>
                                <td className="py-2 px-3 text-stone-500">{f.source}</td>
                                <td className="py-2 px-3">
                                  {f.confidence === 0 ? (
                                    <Pill color="red">Missing</Pill>
                                  ) : (
                                    <Pill color={level === 'High' ? 'green' : level === 'Medium' ? 'amber' : 'red'}>
                                      {level} · {Math.round(f.confidence * 100)}%
                                    </Pill>
                                  )}
                                </td>
                                <td className="py-2 px-3 text-right whitespace-nowrap">
                                  {readOnly || f.key === 'coverage-missing' ? null : isEditing ? (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          if (!editing.value.trim()) return;
                                          props.onConfirmField(f.key, editing.value.trim());
                                          setEditing(null);
                                        }}
                                        className="font-semibold text-[#9A3412] hover:underline mr-2"
                                      >
                                        Save
                                      </button>
                                      <button type="button" onClick={() => setEditing(null)} className="text-stone-500 hover:underline">Cancel</button>
                                    </>
                                  ) : (
                                    <>
                                      {needsReview && f.confidence > 0 && (
                                        <button type="button" onClick={() => props.onConfirmField(f.key, f.value)} className="font-semibold text-[#9A3412] hover:underline mr-2">
                                          Confirm
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => setEditing({ key: f.key, value: confirmed?.value ?? (f.confidence === 0 ? '' : f.value) })}
                                        className="text-stone-600 hover:text-[#9A3412] hover:underline"
                                      >
                                        {f.confidence === 0 && !confirmed ? 'Enter' : 'Edit'}
                                      </button>
                                    </>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                    {section === 'Policy request' && a.coverageMissing && !readOnly && !reviewOnly && (
                      <form
                        className="mt-2 flex flex-wrap items-end gap-2 rounded-lg border border-dashed border-[#DCD4CC] p-3"
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!newCoverage.code) return;
                          props.onRecordCoverages([{ coverageCode: newCoverage.code, limit: newCoverage.limit.trim() || undefined }]);
                          props.showToast(`${coverageName(newCoverage.code)} recorded from the broker's reply.`);
                          setNewCoverage((prev) => ({ ...prev, limit: '' }));
                        }}
                      >
                        <label className="flex flex-col gap-1">
                          <span className="text-[11px] font-medium text-stone-500">Coverage (from broker reply)</span>
                          <select value={newCoverage.code} onChange={(e) => setNewCoverage((prev) => ({ ...prev, code: e.target.value }))} className="rounded-lg border border-[#DCD4CC] bg-white px-2.5 py-1.5">
                            {(COVERAGE_OPTIONS[caseItem.lineCode] || []).map((code) => <option key={code} value={code}>{coverageName(code)}</option>)}
                          </select>
                        </label>
                        <label className="flex flex-col gap-1">
                          <span className="text-[11px] font-medium text-stone-500">Limit</span>
                          <input value={newCoverage.limit} onChange={(e) => setNewCoverage((prev) => ({ ...prev, limit: e.target.value }))} placeholder="$1,000,000" className="rounded-lg border border-[#DCD4CC] bg-white px-2.5 py-1.5 w-32" />
                        </label>
                        <button type="submit" className="px-3 py-1.5 rounded-lg border border-[#DCD4CC] bg-white font-semibold text-stone-700 hover:border-[#9A3412]">Record coverage</button>
                      </form>
                    )}
                  </div>
                );
              })}
              {reviewOnly && visibleFields.length === 0 && (
                <p className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800">Every extracted field is confirmed or above the confidence threshold.</p>
              )}

              {/* Schedules for auto submissions */}
              {!reviewOnly && caseItem.acordDetails?.vehicles?.length > 0 && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  <div>
                    <h4 className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1.5">Vehicle schedule · ACORD 129</h4>
                    <div className="overflow-x-auto rounded-lg border border-[#EAE4DE]">
                      <table className="w-full text-left border-collapse">
                        <thead><tr className="bg-[#F6F3EF] text-[10px] font-bold uppercase text-stone-500"><th className="py-2 px-3">#</th><th className="py-2 px-3">Vehicle</th><th className="py-2 px-3">VIN</th><th className="py-2 px-3 text-right">Stated</th></tr></thead>
                        <tbody className="divide-y divide-[#F0EBE6]">
                          {caseItem.acordDetails.vehicles.map((v: any) => (
                            <tr key={v.vehicleNumber}><td className="py-2 px-3">{v.vehicleNumber}</td><td className="py-2 px-3">{v.year} {v.make} {v.model}</td><td className="py-2 px-3 font-mono text-[10px] text-stone-600">{v.vin}</td><td className="py-2 px-3 text-right">{usd(v.statedAmount)}</td></tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                  <div>
                    <h4 className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1.5">Driver schedule · ACORD 163</h4>
                    <div className="overflow-x-auto rounded-lg border border-[#EAE4DE]">
                      <table className="w-full text-left border-collapse">
                        <thead><tr className="bg-[#F6F3EF] text-[10px] font-bold uppercase text-stone-500"><th className="py-2 px-3">#</th><th className="py-2 px-3">Driver</th><th className="py-2 px-3">Licence</th><th className="py-2 px-3 text-right">Experience</th></tr></thead>
                        <tbody className="divide-y divide-[#F0EBE6]">
                          {(caseItem.acordDetails.drivers || []).map((d: any) => (
                            <tr key={d.driverNumber}><td className="py-2 px-3">{d.driverNumber}</td><td className="py-2 px-3">{d.firstName} {d.lastName}</td><td className="py-2 px-3">{d.licenseState}</td><td className="py-2 px-3 text-right">{d.yearsOfExperience} yrs</td></tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ---------- DOCUMENTS ---------- */}
          {tab === 'documents' && (
            <div className="space-y-4">
              <div>
                <h4 className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1.5">Required for {caseItem.lineName}</h4>
                <div className="overflow-x-auto rounded-lg border border-[#EAE4DE]">
                  <table className="w-full min-w-[600px] text-left border-collapse">
                    <thead><tr className="bg-[#F6F3EF] text-[10px] font-bold uppercase text-stone-500"><th className="py-2 px-3">Document</th><th className="py-2 px-3">Status</th><th className="py-2 px-3">File</th><th className="py-2 px-3">Received</th><th className="py-2 px-3 text-right">Action</th></tr></thead>
                    <tbody className="divide-y divide-[#F0EBE6]">
                      {a.required.map((doc) => (
                        <tr key={doc.kind}>
                          <td className="py-2 px-3"><div className="font-semibold text-[#1E1B18]">{doc.kind}</div><div className="text-[11px] text-stone-500">{doc.purpose}</div></td>
                          <td className="py-2 px-3">{doc.received ? <Pill color="green">Received</Pill> : <Pill color="red">Missing</Pill>}</td>
                          <td className="py-2 px-3 text-stone-600">{doc.received ? `${doc.received.file} · ${doc.received.size}${doc.received.pages ? ` · ${doc.received.pages} pp` : ''}` : '—'}</td>
                          <td className="py-2 px-3 text-stone-600 whitespace-nowrap">{doc.received?.receivedAt || '—'}</td>
                          <td className="py-2 px-3 text-right whitespace-nowrap">
                            {doc.received ? (
                              <button type="button" onClick={() => props.onPreviewDocument(doc.received)} className="font-semibold text-[#9A3412] hover:underline">Preview</button>
                            ) : !readOnly ? (
                              <button type="button" onClick={() => markReceived(doc.kind)} className="font-semibold text-stone-700 hover:text-[#9A3412] hover:underline">Mark received</button>
                            ) : null}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {!readOnly && a.missingDocs.length > 0 && (
                  <p className="mt-1.5 text-[11px] text-stone-500">Use "Mark received" when the broker uploads the document; its data is then extracted into the case.</p>
                )}
              </div>

              {a.otherDocs.length > 0 && (
                <div>
                  <h4 className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1.5">Other documents received</h4>
                  <ul className="divide-y divide-[#F0EBE6] rounded-lg border border-[#EAE4DE]">
                    {a.otherDocs.map((doc) => (
                      <li key={doc.file} className="flex items-center justify-between gap-2 px-3 py-2">
                        <span><span className="font-semibold text-[#1E1B18]">{doc.kind}</span> <span className="text-stone-500">· {doc.file} · {doc.receivedAt}</span></span>
                        <button type="button" onClick={() => props.onPreviewDocument(doc)} className="font-semibold text-[#9A3412] hover:underline">Preview</button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div>
                <h4 className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1.5">ACORD form references</h4>
                <div className="flex flex-wrap gap-2">
                  {ACORD_REFERENCES.map((ref) => (
                    <button key={ref.id} type="button" onClick={() => props.onPreviewAcord(ref)} className="px-2.5 py-1 rounded-lg border border-[#DCD4CC] bg-white font-semibold text-stone-700 hover:border-[#9A3412]">
                      {ref.title}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ---------- CLEARANCE ---------- */}
          {tab === 'clearance' && (
            <div className="space-y-4">
              <ul className="space-y-2.5">
                <li className="flex items-start gap-2">
                  {a.duplicates.length ? <XCircle className="w-4 h-4 mt-0.5 text-red-700 shrink-0" /> : <CheckCircle2 className="w-4 h-4 mt-0.5 text-emerald-700 shrink-0" />}
                  <div>
                    <div className="font-semibold text-[#1E1B18]">{a.duplicates.length ? 'Duplicate in the queue' : 'No duplicate in the queue'}</div>
                    <div className="text-stone-500">{a.duplicates.length ? `Same insured or submission ID as ${a.duplicates.map((d) => d.id).join(', ')}.` : 'Checked insured name and submission ID against open cases.'}</div>
                  </div>
                </li>
                <li className="flex items-start gap-2">
                  {a.borConflicts.length ? <XCircle className="w-4 h-4 mt-0.5 text-red-700 shrink-0" /> : <CheckCircle2 className="w-4 h-4 mt-0.5 text-emerald-700 shrink-0" />}
                  <div>
                    <div className="font-semibold text-[#1E1B18]">{a.borConflicts.length ? 'Broker of record conflict' : 'No broker of record conflict'}</div>
                    <div className="text-stone-500">
                      {a.borConflicts.length
                        ? `${a.borConflicts[0].producer} (${a.borConflicts[0].agency}) submitted this insured ${a.borConflicts[0].daysAgo} days ago and it is still open.`
                        : 'No other broker has an open submission for this insured in the last 90 days.'}
                    </div>
                  </div>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 mt-0.5 text-emerald-700 shrink-0" />
                  <div>
                    <div className="font-semibold text-[#1E1B18]">{a.profile.accountHistory?.length ? 'Existing account' : 'New account'}</div>
                    <div className="text-stone-500">
                      {a.profile.accountHistory?.length ? `${a.profile.accountHistory.length} policies on file with ${caseItem.broker.producerName} as producer.` : 'No policies on file for this insured.'}
                    </div>
                  </div>
                </li>
              </ul>

              {a.borConflicts.length > 0 && (
                review.borResolution ? (
                  <p className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800">
                    Resolved by {review.borResolution.by}: {review.borResolution.note}
                  </p>
                ) : !readOnly ? (
                  <form
                    className="rounded-lg border border-red-200 bg-red-50/50 p-3 space-y-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!borNote.trim()) return;
                      props.onUpdateReview((prev) => ({ ...prev, borResolution: { note: borNote.trim(), by: ownerName, at: stamp() } }));
                      props.showToast('Clearance conflict resolved.');
                    }}
                  >
                    <label htmlFor="bor-note" className="block font-semibold text-[#1E1B18]">Resolve the conflict</label>
                    <p className="text-stone-600">Only one broker can represent the insured. Record what you decided, for example a signed broker of record letter received from {caseItem.broker.agency}.</p>
                    <textarea id="bor-note" rows={2} value={borNote} onChange={(e) => setBorNote(e.target.value)} placeholder="e.g. BOR letter dated Dec 8 received; Marsh notified" className="w-full rounded-lg border border-[#DCD4CC] bg-white p-2" />
                    <button type="submit" disabled={!borNote.trim()} className="px-3 py-1.5 rounded-lg bg-[#9A3412] text-white font-semibold disabled:opacity-40">Record resolution</button>
                  </form>
                ) : null
              )}

              {a.related.length > 0 && (
                <div>
                  <h4 className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1.5">Other submissions for this insured</h4>
                  <div className="overflow-x-auto rounded-lg border border-[#EAE4DE]">
                    <table className="w-full min-w-[560px] text-left border-collapse">
                      <thead><tr className="bg-[#F6F3EF] text-[10px] font-bold uppercase text-stone-500"><th className="py-2 px-3">Submission</th><th className="py-2 px-3">Broker</th><th className="py-2 px-3">Received</th><th className="py-2 px-3">Line</th><th className="py-2 px-3">Status</th></tr></thead>
                      <tbody className="divide-y divide-[#F0EBE6]">
                        {a.related.map((r) => (
                          <tr key={r.submissionId}><td className="py-2 px-3 font-semibold">{r.submissionId}</td><td className="py-2 px-3">{r.producer} · {r.agency}</td><td className="py-2 px-3">{r.receivedAt}</td><td className="py-2 px-3">{r.line}</td><td className="py-2 px-3">{r.status}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {a.profile.accountHistory?.length ? (
                <div>
                  <h4 className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1.5">Policy history</h4>
                  <div className="overflow-x-auto rounded-lg border border-[#EAE4DE]">
                    <table className="w-full min-w-[560px] text-left border-collapse">
                      <thead><tr className="bg-[#F6F3EF] text-[10px] font-bold uppercase text-stone-500"><th className="py-2 px-3">Policy</th><th className="py-2 px-3">Term</th><th className="py-2 px-3">Line</th><th className="py-2 px-3 text-right">Premium</th><th className="py-2 px-3">Status</th></tr></thead>
                      <tbody className="divide-y divide-[#F0EBE6]">
                        {a.profile.accountHistory.map((p) => (
                          <tr key={p.policyNumber}><td className="py-2 px-3 font-semibold">{p.policyNumber}</td><td className="py-2 px-3">{p.term}</td><td className="py-2 px-3">{p.line}</td><td className="py-2 px-3 text-right">{usd(p.premium)}</td><td className="py-2 px-3">{p.status}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}

              {a.profile.priorTerm && (
                <div>
                  <h4 className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1.5">Expiring terms</h4>
                  <dl className="grid grid-cols-2 md:grid-cols-4 gap-3 rounded-lg border border-[#EAE4DE] p-3">
                    <div><dt className="text-stone-500">Premium</dt><dd className="font-semibold text-[#1E1B18]">{usd(a.profile.priorTerm.premium)}</dd></div>
                    <div><dt className="text-stone-500">Limit</dt><dd className="font-semibold text-[#1E1B18]">{a.profile.priorTerm.limit}</dd></div>
                    <div><dt className="text-stone-500">Deductible</dt><dd className="font-semibold text-[#1E1B18]">{a.profile.priorTerm.deductible}</dd></div>
                    <div><dt className="text-stone-500">Losses</dt><dd className="font-semibold text-[#1E1B18]">{a.profile.priorTerm.claims}</dd></div>
                  </dl>
                </div>
              )}
            </div>
          )}

          {/* ---------- APPETITE ---------- */}
          {tab === 'appetite' && (
            <div className="space-y-3">
              <p className="text-stone-500">
                General underwriting appetite only. Product and carrier fit are checked separately in market placement.
              </p>
              <div className="overflow-x-auto rounded-lg border border-[#EAE4DE]">
                <table className="w-full min-w-[600px] text-left border-collapse">
                  <thead><tr className="bg-[#F6F3EF] text-[10px] font-bold uppercase text-stone-500"><th className="py-2 px-3">Check</th><th className="py-2 px-3">Submitted</th><th className="py-2 px-3">Guideline</th><th className="py-2 px-3 text-right">Result</th></tr></thead>
                  <tbody className="divide-y divide-[#F0EBE6]">
                    {a.appetite.map((check) => (
                      <tr key={check.name}>
                        <td className="py-2 px-3 font-semibold text-[#1E1B18]">{check.name}</td>
                        <td className="py-2 px-3">{check.value}</td>
                        <td className="py-2 px-3 text-stone-500">{check.guideline}</td>
                        <td className="py-2 px-3 text-right">
                          <Pill color={check.result === 'In' ? 'green' : check.result === 'Borderline' ? 'amber' : 'red'}>{check.result === 'In' ? 'In appetite' : check.result}</Pill>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
