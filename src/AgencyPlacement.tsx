// ============================================================================
// ALTERNATIVE AGENCY PLACEMENT · screens of the case workspace used when no
// Product Studio product offers the requested coverages. The agency is picked
// from the External Carriers list in Carriers & guardrails. Nothing here talks
// to another system: each step records what the underwriter did or was told.
// ============================================================================
import React, { useEffect, useState } from 'react';
import { CheckCircle2, Lock, X } from 'lucide-react';
import { EmailCard, ReplyCountdown, REPLY_DELAY_MS, demoPremium, emailTime, type AgencyEmail } from './agencyEmail';
import { RatingBadge, ratingRank } from './amBest';
import { GuardrailSummary } from './CarrierDirectory';
import { checkCoverage, studioCode } from './coverageCheck';
import { coverageName, meetsAll, missingCoverages, type ExternalCarrier, type ExternalCarrierAccess } from './externalCarriers';
import { QuoteDocument, type QuoteDocData } from './ExtractedQuote';
import { extractQuote } from './quoteExtract';
import { MAX_ROUNDS, revisedPremiums } from './premiumRevision';
import { PRODUCTS } from './workspaceData';
import { Card, Pill, Th, btn, primary } from './workspaceUi';

type RejectReason = 'premium' | 'terms' | 'proceed';
const REASONS: Record<RejectReason, string> = { premium: 'Premium is too high', terms: 'Coverage or terms are not acceptable', proceed: 'Insured is not proceeding' };

export type AgencyState = {
  carrierId?: string;
  /** Email that is waiting for the agency's simulated reply. */
  awaiting?: string;
  replyDueAt?: number;
  reply?: { at: string };
  contacted?: { at: string; note: string };
  shared?: { at: string; items: string[] };
  confirmation?: { at: string; results: Record<string, boolean>; note: string };
  agreement?: { at: string; commissionPct: number; reference: string };
  quote?: {
    at: string; number: string; validUntil: string; file: string; exclusions: string; subjectivities: string;
    charges: { label: string; amount: number }[]; totalDue: number; subjectivityList: string[];
    lines: { code: string; included: boolean; limit: string; deductible: string; premium: number }[];
  };
  review?: { at: string; note: string };
  presented?: { at: string };
  acceptance?: { at: string };
  bound?: { at: string; binder: string };
  bindOrder?: { at: string };
  rejection?: { at: string; reason: RejectReason; target?: number; comments: string };
  /** Premium revision rounds asked of the carrier. */
  round?: number;
  /** Every quotation recorded, oldest first, with what happened to it. */
  versions?: { number: string; premium: number; totalDue: number; at: string; status: string }[];
  closed?: { at: string; reason: string };
  policy?: { at: string; number: string };
  accounting?: { at: string };
  servicing?: { at: string };
};

const requestedOf = (caseItem: any): string[] => (caseItem.requestedCoverages || []).map((c: any) => c.coverageCode);
export const coverageResult = (caseItem: any) => checkCoverage(requestedOf(caseItem), caseItem.insured?.proposedState || '', PRODUCTS);
/** No Product Studio product offers everything requested: place through an agency. */
export const isAgencyCase = (caseItem: any) => coverageResult(caseItem).status === 'no-match';

const usd = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;
const clock = () => new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const money = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const field = 'mt-1 w-full rounded border border-[#DCD4CC] bg-white px-2 py-1.5 font-normal';
const premiumOf = (a: AgencyState) => a.quote?.lines.filter((l) => l.included).reduce((s, l) => s + l.premium, 0) ?? 0;
const Done = ({ children }: { children: React.ReactNode }) => <div className="flex items-start gap-2 text-stone-700"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" /><span>{children}</span></div>;
const Locked = ({ text }: { text: string }) => <div className="flex items-center gap-2 rounded-lg border border-[#EAE4DE] bg-[#FAF8F6] p-3 text-stone-600"><Lock className="h-4 w-4" />{text}</div>;

/** What Product Studio offers against what the broker asked for. Shown on every submission. */
export function CoverageCheckCard({ caseItem, onContinue }: { caseItem: any; onContinue?: () => void }) {
  const result = coverageResult(caseItem);
  const requested = requestedOf(caseItem);
  const match = result.status === 'match';
  const closest = result.rows.filter((r) => r.covered.length > 0);
  return (
    <Card title="Product Studio coverage check" aside={result.status === 'none' ? <Pill tone="stone">No coverage requested</Pill> : <Pill tone={match ? 'green' : 'amber'}>{match ? 'Match found' : 'No match'}</Pill>}>
      <p className={`mb-3 rounded-lg border p-2.5 ${match ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>
        {match
          ? `${result.matches.map((p) => p.name).join(', ')} ${result.matches.length > 1 ? 'offer' : 'offers'} every requested coverage in ${caseItem.insured.proposedState}. Normal underwriting continues.`
          : `No Product Studio product offers every requested coverage in ${caseItem.insured.proposedState}${result.unavailable.length ? `: ${result.unavailable.map(coverageName).join(', ')} not available` : ''}. Place this through an alternative agency.`}
      </p>
      <div className="overflow-x-auto rounded-lg border border-[#EAE4DE]">
        <table className="w-full border-collapse text-left">
          <thead><tr className="bg-[#F6F3EF] text-[10px] font-bold uppercase text-stone-500"><Th>Product Studio product</Th><Th>Coverages in the release</Th>{requested.map((code) => <th key={code} className="px-3 py-2">{coverageName(code)}</th>)}</tr></thead>
          <tbody className="divide-y divide-[#F0EBE6]">
            {result.rows.map(({ product, covered }) => (
              <tr key={product.id} className="align-top">
                <td className="px-3 py-2"><div className="font-semibold">{product.name}</div><div className="text-stone-500">{product.carrier}</div></td>
                <td className="px-3 py-2 text-stone-600">{product.coverages.map((c) => coverageName(studioCode(c.code))).join(', ')}</td>
                {requested.map((code) => <td key={code} className="px-3 py-2">{covered.includes(code) ? <span className="inline-flex items-center gap-1 text-emerald-800"><CheckCircle2 className="h-3.5 w-3.5" />Offered</span> : <span className="inline-flex items-center gap-1 text-amber-800"><X className="h-3.5 w-3.5" />Not offered</span>}</td>)}
              </tr>
            ))}
            {result.rows.length === 0 && <tr><td colSpan={2 + requested.length} className="px-3 py-3 text-stone-500">No product is filed in {caseItem.insured.proposedState}.</td></tr>}
          </tbody>
        </table>
      </div>
      {!match && closest.length === 0 && result.rows.length > 0 && <p className="mt-2 text-stone-500">None of the products offers any of the requested coverages.</p>}
      {!match && onContinue && <div className="mt-3 flex justify-end"><button type="button" className={primary} onClick={onContinue}>Choose an external carrier</button></div>}
    </Card>
  );
}

type Props = {
  section: 'carrier' | 'agency' | 'agencyquote' | 'acceptance' | 'agencybind';
  caseItem: any;
  ownerName: string;
  now: string;
  carriers: ExternalCarrier[];
  access: ExternalCarrierAccess;
  updateCase: (updater: (c: any) => any) => void;
  goTo: (section: string) => void;
  showToast: (message: string, type?: string) => void;
};

export default function AgencyPlacement({ section, caseItem, ownerName, now, carriers, access, updateCase, goTo, showToast }: Props) {
  const a: AgencyState = caseItem.ws?.agency || {};
  const requested = requestedOf(caseItem);
  const state: string = caseItem.insured.proposedState;
  const carrier = carriers.find((c) => c.id === a.carrierId);
  const today = now.slice(0, 10);
  const asked: Record<string, any> = Object.fromEntries((caseItem.requestedCoverages || []).map((c: any) => [c.coverageCode, c]));
  const offered = requested.filter((code) => a.confirmation?.results[code]);
  const premium = premiumOf(a);
  const commission = Math.round((premium * (a.agreement?.commissionPct ?? 0)) / 100);

  const stamp = () => `Dec ${today.slice(8, 10)}, ${clock()}`;

  /** Saves a step, writes it to Activity and keeps the queue status current. */
  const save = (patch: Partial<AgencyState>, text: string, more: (c: any) => any = () => ({}), stage?: string, doc?: { kind: string; file: string; size: string }) =>
    updateCase((c) => {
      const ws = c.ws || {};
      return {
        ...c,
        ...more(c),
        ...(stage ? { stageLabel: stage } : {}),
        ws: { ...ws, ...(doc ? { docs: [...(ws.docs || []), { ...doc, at: clock() }] } : {}), agency: { ...(ws.agency || {}), ...patch }, activity: [...(ws.activity || []), { at: clock(), who: ownerName, text }] }
      };
    });

  const message = (c: any, extra: { sender: string; author: string; to?: string; from?: string; subject: string; text: string; attachment?: string | null }) =>
    [...c.messages, { id: `MSG-${Date.now()}`, timestamp: `Today · ${clock()}`, attachment: null, ...extra }];

  const thread: AgencyEmail[] = (caseItem.messages || []).filter((m: any) => m.agencyId && m.agencyId === a.carrierId);

  const mail = (sender: 'Underwriter' | 'Agency', to: ExternalCarrier, subject: string, text: string, attachment: string | null = null): AgencyEmail => ({
    id: `MSG-${Date.now()}-${sender}`, agencyId: to.id, sender, timestamp: emailTime(), subject, text, attachment,
    author: sender === 'Agency' ? to.name : `${ownerName} (Ridgeline)`,
    ...(sender === 'Agency' ? { from: to.email || to.name } : { to: to.email || to.name })
  });

  /** Adds the agency's made-up answer, unless the underwriter has moved on to another carrier or email. */
  const replyLater = (requestId: string, agency: ExternalCarrier, answer: () => AgencyEmail, patch: Partial<AgencyState>, activity: string, docsFor: (email: AgencyEmail) => { kind: string; file: string; size: string; quote?: QuoteDocData }[] = () => [], casePatch: object = {}) => {
    window.setTimeout(() => {
      const email = answer();
      const docs = docsFor(email).map((d) => ({ ...d, at: clock() }));
      updateCase((c) => {
        const ws = c.ws || {};
        if (ws.agency?.carrierId !== agency.id || ws.agency?.awaiting !== requestId) return c;
        return {
          ...c,
          ...casePatch,
          messages: [...c.messages, email],
          ws: {
            ...ws,
            ...(docs.length ? { docs: [...(ws.docs || []).filter((d: any) => !docs.some((n) => n.file === d.file)), ...docs] } : {}),
            agency: { ...ws.agency, ...patch, awaiting: undefined },
            activity: [...(ws.activity || []), { at: clock(), who: agency.name, text: activity }]
          }
        };
      });
      showToast(`${agency.name} replied.`);
    }, REPLY_DELAY_MS);
  };

  const quoteDocOf = (agency: ExternalCarrier, email: AgencyEmail, commissionPct: number, reference: string): QuoteDocData => {
    const insured = caseItem.insured;
    const acord = caseItem.acordDetails || {};
    const trip = acord.form127 || {};
    const count = (type: string) => (acord.vehicles || []).filter((v: any) => v.vehicleType === type).length;
    return {
      ...extractQuote(email.text, requested, coverageName),
      carrier: { name: agency.name, naic: agency.naic || '', rating: agency.rating || '', basis: agency.basis, contact: agency.contact, email: agency.email, phone: agency.phone },
      wholesale: { name: 'Ridgeline Specialty', contact: ownerName, reference, commissionPct },
      producer: { agency: caseItem.broker.agency, name: caseItem.broker.producerName, license: caseItem.broker.licenseNo || '', email: caseItem.broker.email, phone: caseItem.broker.phone },
      insured: {
        name: caseItem.insuredName, address: insured.address, contact: insured.primaryContact || '', fein: insured.fein || '', dot: insured.usDOTNumber || '', mc: insured.mcNumber || '',
        business: insured.naics || '', years: insured.yearsInBusiness, operations: trip.operationsDescription || '', states: (trip.statesOfOperation || []).join(', '), commodities: (trip.commoditiesTransported || []).join(', '),
        fleet: [count('Tractor') && `${count('Tractor')} tractors`, count('Reefer trailer') && `${count('Reefer trailer')} reefer trailers`].filter(Boolean).join(', '),
        drivers: (acord.drivers || []).length
      },
      caseId: caseItem.id,
      source: { from: email.from || agency.name, subject: email.subject, received: stamp(), attachment: email.attachment || '' }
    };
  };

  /** The carrier's quotation email: the document is read back out of this text. */
  const quotationText = (agency: ExternalCarrier, number: string, validUntil: string, premiums: Record<string, number> = Object.fromEntries(requested.map((code) => [code, demoPremium(code)])), intro = '') => {
    const total = requested.reduce((sum, code) => sum + premiums[code], 0);
    const end = `${Number(caseItem.insured.effectiveDate.slice(0, 4)) + 1}${caseItem.insured.effectiveDate.slice(4)}`;
    const surplus = agency.basis.startsWith('Non-admitted');
    const cents = (n: number) => Math.round(n * 100) / 100;
    const fee = 250;
    const charges: [string, number][] = [['Carrier policy fee', fee]];
    if (surplus && state === 'TX') charges.push(['Texas surplus lines tax (4.85%)', cents((total + fee) * 0.0485)], ['Texas stamping fee (0.04%)', cents((total + fee) * 0.0004)]);
    const due = cents(total + charges.reduce((sum, [, n]) => sum + n, 0));
    const section = (heading: string, items: string[]) => `${heading}:\n${items.map((item) => `- ${item}`).join('\n')}`;
    return [
      `Hi ${ownerName.split(' ')[0]},`,
      `${intro}Please find our quotation ${number} attached.`,
      `Quote date: ${today}\nPolicy type: Motor truck cargo and cargo pollution liability\nCoverage basis: Occurrence\nPolicy period: ${caseItem.insured.effectiveDate} to ${end}`,
      requested.map((code) => `- ${coverageName(code)}: limit ${asked[code].limit}, deductible ${asked[code].deductible || 'none'}, requested premium ${asking(code)}, quoted premium ${usd(premiums[code])}`).join('\n'),
      `Total premium ${usd(total)}\n${section('Taxes and fees', charges.map(([label, n]) => `${label}: ${money(n)}`))}\nTotal amount due ${money(due)}\nMinimum earned premium: 25%`,
      `Quote valid until ${validUntil}.`,
      section('Forms and endorsements', ['Motor truck cargo coverage form', 'Refrigeration breakdown endorsement', 'Contingent cargo endorsement', 'Cargo spill pollution liability endorsement']),
      section('Terms', ['Premium is payable in full within 15 days of binding.', 'Either party may cancel as provided in the policy; the minimum earned premium applies.', 'Premium is based on the vehicle and driver schedules submitted and is subject to audit.', surplus ? 'Surplus lines taxes and fees are charged in addition to premium.' : 'Taxes and assessments are charged in addition to premium where they apply.']),
      section('Conditions', ['Refrigeration units must be serviced at least every 90 days, with records kept for 12 months.', 'Reefer temperature must be monitored and logged for every loaded trip.', 'Loaded trailers must not be left unattended without temperature monitoring and theft protection.', 'New drivers and vehicles must be reported within 30 days.']),
      section('Exclusions', ['Wear and tear, gradual deterioration or lack of maintenance of the refrigeration unit.', 'Running out of refrigeration fuel.', 'Unattended vehicle without temperature monitoring.', 'Pollution that is gradual, expected or intended, or known before the policy period.', 'War, nuclear hazard and governmental seizure.', 'Contraband, money, securities and live animals.']),
      section('Subjectivities before binding', ['Signed and dated application.', 'Reefer maintenance records for the last 12 months.', 'Current loss runs, valued within 90 days.', 'Updated driver list with motor vehicle records.']),
      section('To bind', ['Send a written request to bind before the quote expires.', 'Return this quotation signed by the insured.', surplus ? 'Complete the surplus lines and diligent search forms.' : 'Complete any state forms that apply.', 'Pay premium, taxes and fees under the payment terms.']),
      `Regards,\n${agency.contact || agency.name}`
    ].join('\n\n');
  };

  const askForQuote = (agency: ExternalCarrier, commissionPct: number, reference: string) => {
    const subject = `Quotation request – ${caseItem.insuredName} [${caseItem.id}]`;
    const request = mail('Underwriter', agency, subject, `Hi ${agency.contact.split(' ')[0] || 'team'},\n\nConfirming that we will place this as your broker at ${commissionPct}% commission, agreement ${reference}.\n\nPlease send your quotation with limits, deductibles and premium for every coverage. The insured has asked for:\n${requested.map((code) => `- ${coverageName(code)}: ${asking(code)}`).join('\n')}\n\nThanks,\n${ownerName}`);
    const number = `${agency.name.split(' ')[0].slice(0, 2).toUpperCase()}-Q-${caseItem.id.replace('UW-', '')}`;
    const until = new Date(`${today}T00:00:00Z`);
    until.setUTCDate(until.getUTCDate() + 30);
    const validUntil = until.toISOString().slice(0, 10);
    save(
      { agreement: { at: stamp(), commissionPct, reference }, awaiting: request.id, replyDueAt: Date.now() + REPLY_DELAY_MS },
      `Agreed to act as broker for ${agency.name} at ${commissionPct}% and asked for a quotation`,
      (c) => ({ messages: [...c.messages, request] }),
      'Waiting on agency quote'
    );
    replyLater(
      request.id,
      agency,
      () => mail('Agency', agency, `RE: ${subject}`, quotationText(agency, number, validUntil), `${number}.pdf`),
      {},
      `Quotation ${number} received by email`,
      (email) => [
        { kind: 'Agency quotation', file: `${number}.pdf`, size: '184 KB' },
        { kind: 'Extracted quote', file: `${number}_extracted.pdf`, size: '96 KB', quote: quoteDocOf(agency, email, commissionPct, reference) }
      ]
    );
  };

  /** What the insured asked to pay, per coverage. */
  const asking = (code: string) => (asked[code]?.requestedPremium ? usd(asked[code].requestedPremium) : 'not stated');
  const askingTotal = requested.reduce((sum, code) => sum + (asked[code]?.requestedPremium || 0), 0);
  const submissionEmail = thread.find((m) => m.sender === 'Underwriter' && m.subject.startsWith('Submission for review'));
  const coverageReply = thread.find((m) => m.sender === 'Agency' && m.subject.startsWith('RE: Submission for review'));
  const quoteMail = [...thread].reverse().find((m) => m.sender === 'Agency' && (m.subject.startsWith('RE: Quotation request') || m.subject.startsWith('RE: Premium revision request')));
  const latestDoc: QuoteDocData | undefined = quoteMail
    ? (caseItem.ws?.docs || []).find((d: any) => d.quote && d.file === `${extractQuote(quoteMail.text, requested, coverageName).number}_extracted.pdf`)?.quote
    : undefined;
  /** A revised quotation that has arrived but is not yet recorded on the file. */
  const revised = latestDoc && a.quote && latestDoc.number !== a.quote.number ? latestDoc : undefined;
  const trail: AgencyEmail[] = (caseItem.messages || []).filter((m: any) => m.trail);
  /** The version history with a new status on the latest quotation. */
  const mark = (status: string) => (a.versions || []).map((v, i, all) => (i === all.length - 1 ? { ...v, status } : v));

  const recordQuote = (doc: QuoteDocData) => {
    const lines = doc.lines.map((l) => ({ code: l.code, included: true, limit: l.limit, deductible: l.deductible, premium: l.premium }));
    const isRevision = Boolean(a.quote);
    save(
      {
        quote: { at: stamp(), number: doc.number, validUntil: doc.validUntil, file: doc.source.attachment, exclusions: doc.exclusions.join(' '), subjectivities: doc.subjectivities.join(' '), subjectivityList: doc.subjectivities, charges: doc.charges, totalDue: doc.totalDue, lines },
        versions: [...(a.versions || []), { number: doc.number, premium: doc.total, totalDue: doc.totalDue, at: stamp(), status: 'Recorded' }],
        review: undefined, presented: undefined, rejection: undefined, acceptance: undefined
      },
      `Recorded ${isRevision ? 'revised ' : ''}quote ${doc.number} from ${carrier!.name}: ${usd(doc.total)}`,
      () => ({
        premiumDisplay: doc.total,
        stepperIndex: 5,
        externalPlacements: lines.map((l) => ({ coverage: l.code, carrierId: carrier!.id, by: ownerName, at: new Date().toISOString(), premium: l.premium }))
      }),
      'Agency quote received'
    );
    showToast(isRevision ? 'Revised quotation saved.' : 'Quotation saved.');
  };

  const fromBroker = (subject: string, text: string, attachment: string | null = null) => ({
    id: `MSG-${Date.now()}-Broker`, sender: 'Broker' as const, agencyId: '', author: `${caseItem.broker.producerName} (${caseItem.broker.agency})`,
    from: caseItem.broker.email, timestamp: emailTime(), subject, text, attachment, trail: true
  });

  // Drafts
  const [note, setNote] = useState('');
  const [email, setEmail] = useState<string | null>(null);
  const [items, setItems] = useState<string[]>(['Application', 'Vehicle schedule', 'Driver schedule', 'Loss runs']);
  const [results, setResults] = useState<Record<string, boolean>>(() => (a.reply ? Object.fromEntries(requested.map((code) => [code, true])) : {}));
  const [terms, setTerms] = useState({ commissionPct: '12', reference: '', licensed: false });
  const [policyNo, setPolicyNo] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState<RejectReason>('premium');
  const [target, setTarget] = useState('');
  const [comments, setComments] = useState('');
  const [askText, setAskText] = useState<string | null>(null);
  const [met, setMet] = useState<string[]>([]);

  // Fill the forms from what arrived by email; the underwriter still checks and records it
  useEffect(() => {
    if (a.reply) setResults(Object.fromEntries(requested.map((code) => [code, true])));
  }, [a.reply?.at]);
  const banner = a.agreement && carrier && (
    <div className="rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-violet-900">
      We are acting as <b>Broker</b> for <b>{carrier.name}</b> on this submission · {a.agreement.commissionPct}% commission · agreement {a.agreement.reference}
    </div>
  );

  // ---------------------------------------------------------------- carrier
  if (section === 'carrier') {
    const suitable = carriers.filter((c) => meetsAll(c, requested, state)).sort((x, y) => ratingRank(x.rating) - ratingRank(y.rating));
    const others = carriers.filter((c) => !meetsAll(c, requested, state));
    const whyNot = (c: ExternalCarrier) => (c.status !== 'Active' ? 'inactive' : !c.states.includes(state) ? `not in ${state}` : `no ${missingCoverages(c, requested).map(coverageName).join(', ').toLowerCase()}`);
    const choose = (c: ExternalCarrier) => {
      save(
        { carrierId: c.id, contacted: undefined, shared: undefined, awaiting: undefined, replyDueAt: undefined, reply: undefined, confirmation: undefined, agreement: undefined, quote: undefined, review: undefined, presented: undefined, acceptance: undefined, rejection: undefined, round: undefined, versions: undefined, closed: undefined, bindOrder: undefined },
        `Selected external carrier ${c.name}`,
        () => ({ ...(a.closed ? { statusBadge: 'New submission' } : {}), externalPlacements: requested.map((coverage) => ({ coverage, carrierId: c.id, by: ownerName, at: new Date().toISOString() })) }),
        'Agency placement'
      );
      showToast(`${c.name} selected.`);
    };
    if (!access.view) return <Locked text="Your role does not have permission to view external carriers." />;
    return (
      <Card title="External carriers" aside={<span className="text-stone-500">Saved list from Carriers &amp; guardrails · {state}</span>}>
        {suitable.length === 0 ? (
          <p className="text-stone-600">No active saved carrier provides all of these coverages in {state}. Add one in Carriers &amp; guardrails.</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-[#EAE4DE]">
            <table className="w-full border-collapse text-left">
              <thead><tr className="bg-[#F6F3EF] text-[10px] font-bold uppercase text-stone-500"><Th>Carrier or agency</Th><Th>AM Best</Th><Th>Requested coverages</Th><Th>Basis</Th><Th>Guardrails</Th><Th right>{' '}</Th></tr></thead>
              <tbody className="divide-y divide-[#F0EBE6]">
                {suitable.map((c) => (
                  <tr key={c.id} className={`align-top ${c.id === a.carrierId ? 'bg-[#FDF4F0]' : ''}`}>
                    <td className="px-3 py-2"><div className="font-semibold text-[#1E1B18]">{c.name}</div><div className="text-stone-500">{c.contact}{c.email && ` · ${c.email}`}</div></td>
                    <td className="px-3 py-2"><RatingBadge rating={c.rating} /></td>
                    <td className="px-3 py-2"><div className="font-semibold text-emerald-800">All {requested.length}</div><div className="text-stone-500">{requested.map(coverageName).join(', ')}</div></td>
                    <td className="px-3 py-2">{c.basis}</td>
                    <td className="px-3 py-2"><GuardrailSummary lobs={c.lobs} /></td>
                    <td className="px-3 py-2 text-right">
                      {c.id === a.carrierId ? <Pill tone="green">Selected</Pill> : <button type="button" aria-label={`Select ${c.name}`} className={btn} disabled={Boolean(a.bound)} onClick={() => choose(c)}>Select</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {others.length > 0 && <p className="mt-2 text-stone-500">Not suitable, because the carrier must provide every requested coverage: {others.map((c) => `${c.name} (${whyNot(c)})`).join('; ')}.</p>}
      </Card>
    );
  }

  if (!a.carrierId) return <Locked text="Select an external carrier first." />;
  if (!carrier) return <Locked text="The selected carrier record can no longer be viewed." />;

  // ---------------------------------------------------------------- coordination
  if (section === 'agency') {
    const subject = `Submission for review – ${caseItem.insuredName} [${caseItem.id}]`;
    const draft = `Hi ${carrier.contact.split(' ')[0] || 'team'},\n\nWe have a submission we would like you to consider: ${caseItem.insuredName}, ${state}, effective ${caseItem.insured.effectiveDate}.\n\nCoverages needed, with the premium the insured has asked for:\n${requested.map((code) => `- ${coverageName(code)}: limit ${asked[code].limit}, requested premium ${asking(code)}`).join('\n')}\n\nTotal requested premium ${usd(askingTotal)}.\n\nCan you provide all of these coverages?\n\nThanks,\n${ownerName}`;
    const send = () => {
      const sent = mail('Underwriter', carrier, subject, email ?? draft, items.join(', '));
      save(
        { contacted: { at: stamp(), note: 'By email' }, shared: { at: stamp(), items }, awaiting: sent.id, replyDueAt: Date.now() + REPLY_DELAY_MS },
        `Emailed the submission to ${carrier.name}: ${items.join(', ')}`,
        (current) => ({ messages: [...current.messages, sent] }),
        'Waiting on agency'
      );
      replyLater(
        sent.id,
        carrier,
        () => mail('Agency', carrier, `RE: ${subject}`, `Hi ${ownerName.split(' ')[0]},\n\nThanks for sending this over. We can provide all the coverages you listed:\n\n${requested.map((code) => `- ${coverageName(code)}: requested premium ${asking(code)}, our indicative premium ${usd(demoPremium(code))}`).join('\n')}\n\nTotal requested ${usd(askingTotal)}, our indication ${usd(requested.reduce((sum, code) => sum + demoPremium(code), 0))}.\n\nIf you are happy to place it as our broker, confirm the commission and we will send a quotation.\n\nRegards,\n${carrier.contact || carrier.name}`),
        { reply: { at: stamp() } },
        'Replied by email: can provide the requested coverages'
      );
      showToast(`Email sent to ${carrier.name}.`);
    };
    const declined = Boolean(a.confirmation) && offered.length < requested.length;
    return (
      <div className="space-y-3">
        {banner}
        <Card title="1. Contact the agency" aside={<span className="text-stone-500">{carrier.name}</span>}>
          {a.contacted ? (
            <div className="space-y-3">
              {submissionEmail && <EmailCard email={submissionEmail} />}
              <Done>Sent {a.contacted.at} to {carrier.email || carrier.name}{a.shared && ` with ${a.shared.items.join(', ')}`}</Done>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="text-stone-500">To {carrier.email || carrier.name} · {subject}</div>
              <textarea aria-label="Email to agency" rows={14} className={`${field} leading-relaxed`} value={email ?? draft} onChange={(e) => setEmail(e.target.value)} />
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-semibold text-stone-600">Attach:</span>
                {['Application', 'Vehicle schedule', 'Driver schedule', 'Loss runs'].map((item) => (
                  <label key={item} className="flex items-center gap-1.5"><input type="checkbox" className="accent-[#9A3412]" checked={items.includes(item)} onChange={(e) => setItems(e.target.checked ? [...items, item] : items.filter((x) => x !== item))} />{item}</label>
                ))}
              </div>
              <div className="flex justify-end border-t border-[#F0EBE6] pt-3">
                <button type="button" className={primary} disabled={!items.length || !(email ?? draft).trim()} onClick={send}>Send</button>
              </div>
            </div>
          )}
        </Card>
        <Card title="2. Agency confirms coverage">
          {coverageReply && <div className="mb-3"><EmailCard email={coverageReply} /></div>}
          {a.awaiting && !coverageReply && !a.confirmation && <div className="mb-3"><ReplyCountdown from={carrier.name} dueAt={a.replyDueAt} /></div>}
          {a.confirmation ? (
            <div className="space-y-2">
              <Done>Recorded {a.confirmation.at}</Done>
              <ul className="space-y-1">{requested.map((code) => <li key={code} className="flex items-center gap-2"><Pill tone={a.confirmation!.results[code] ? 'green' : 'red'}>{a.confirmation!.results[code] ? 'Can provide' : 'Cannot provide'}</Pill>{coverageName(code)}</li>)}</ul>
              {declined && <p className="text-amber-800">This agency cannot provide every requested coverage, so it cannot take this submission.</p>}
              {declined && <button type="button" className={btn} onClick={() => goTo('carrier')}>Choose another carrier</button>}
            </div>
          ) : !a.shared ? <Locked text="Send the email to the agency first." /> : (
            <div className="space-y-2">
              {a.reply ? <p className="text-emerald-800">Filled from the agency's email. Check it, then record the reply.</p> : a.awaiting ? <p className="text-stone-500">The agency has not replied yet.</p> : null}
              {requested.map((code) => (
                <fieldset key={code} className="flex flex-wrap items-center gap-3">
                  <legend className="float-left w-56 font-semibold">{coverageName(code)}</legend>
                  {[['Can provide', true], ['Cannot provide', false]].map(([label, value]) => (
                    <label key={String(label)} className="flex items-center gap-1.5"><input type="radio" name={`confirm-${code}`} className="accent-[#9A3412]" checked={results[code] === value} onChange={() => setResults({ ...results, [code]: value as boolean })} />{label as string}</label>
                  ))}
                </fieldset>
              ))}
              <div className="flex justify-end">
                <button type="button" className={primary} disabled={requested.some((code) => results[code] === undefined)} onClick={() => save({ confirmation: { at: stamp(), results, note: '' } }, `${carrier.name} confirmed: ${requested.filter((c) => results[c]).map(coverageName).join(', ') || 'no coverage'}`)}>Record reply</button>
              </div>
            </div>
          )}
        </Card>
        <Card title="3. Agree to place as broker">
          {a.agreement ? <Done>Agreed {a.agreement.at} · {a.agreement.commissionPct}% commission · {a.agreement.reference}</Done> : !a.confirmation || declined ? <Locked text="The agency must confirm every requested coverage first." /> : (
            <div className="flex flex-wrap items-end gap-3">
              <label className="font-semibold text-stone-600">Commission %<input aria-label="Commission %" type="number" min="0" max="100" className={`${field} w-24`} value={terms.commissionPct} onChange={(e) => setTerms({ ...terms, commissionPct: e.target.value })} /></label>
              <label className="min-w-48 flex-1 font-semibold text-stone-600">Agreement reference<input aria-label="Agreement reference" className={field} value={terms.reference} onChange={(e) => setTerms({ ...terms, reference: e.target.value })} /></label>
              <label className="flex w-full items-center gap-1.5"><input type="checkbox" className="accent-[#9A3412]" checked={terms.licensed} onChange={(e) => setTerms({ ...terms, licensed: e.target.checked })} />Both parties agree, and we are licensed and appointed to act as broker</label>
              <button type="button" className={primary} disabled={!terms.reference.trim() || !terms.licensed || !(Number(terms.commissionPct) >= 0 && Number(terms.commissionPct) <= 100)} onClick={() => {
                askForQuote(carrier, Number(terms.commissionPct), terms.reference.trim());
              }}>Confirm agreement and request quote</button>
            </div>
          )}
        </Card>
      </div>
    );
  }

  // ---------------------------------------------------------------- quotation
  const lineTable = a.quote && (
    <div className="overflow-x-auto rounded-lg border border-[#EAE4DE]">
      <table className="w-full border-collapse text-left">
        <thead><tr className="bg-[#F6F3EF] text-[10px] font-bold uppercase text-stone-500"><Th>Coverage</Th><Th>Limit</Th><Th>Deductible</Th><Th right>Premium</Th></tr></thead>
        <tbody className="divide-y divide-[#F0EBE6]">
          {a.quote.lines.map((l) => <tr key={l.code}><td className="px-3 py-2 font-semibold">{coverageName(l.code)}</td><td className="px-3 py-2">{l.included ? l.limit : '—'}</td><td className="px-3 py-2">{l.included ? l.deductible || '—' : '—'}</td><td className="px-3 py-2 text-right">{l.included ? usd(l.premium) : 'Not quoted'}</td></tr>)}
          <tr className="bg-[#FAF8F6] font-bold"><td className="px-3 py-2" colSpan={3}>Total premium</td><td className="px-3 py-2 text-right">{usd(premium)}</td></tr>
          {a.quote.charges.map((c) => <tr key={c.label}><td className="px-3 py-2" colSpan={3}>{c.label}</td><td className="px-3 py-2 text-right">{money(c.amount)}</td></tr>)}
          <tr className="bg-[#FAF8F6] font-bold"><td className="px-3 py-2" colSpan={3}>Total amount due</td><td className="px-3 py-2 text-right">{money(a.quote.totalDue)}</td></tr>
        </tbody>
      </table>
    </div>
  );
  const quoteHead = a.quote && (
    <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-stone-600">
      <span className="font-semibold text-[#1E1B18]">{carrier.name}</span><RatingBadge rating={carrier.rating} />
      <span>Quote {a.quote.number}</span><span>Valid until {a.quote.validUntil}</span><span>Document: {a.quote.file}</span>
    </div>
  );
  const quoteNotes = a.quote && (a.quote.exclusions || a.quote.subjectivities) && (
    <dl className="mt-3 space-y-1">
      {a.quote.exclusions && <div><dt className="inline font-semibold">Exclusions: </dt><dd className="inline text-stone-600">{a.quote.exclusions}</dd></div>}
      {a.quote.subjectivities && <div><dt className="inline font-semibold">Subjectivities: </dt><dd className="inline text-stone-600">{a.quote.subjectivities}</dd></div>}
    </dl>
  );

  if (section === 'agencyquote') {
    if (!a.agreement) return <Locked text="Agree the placement with the agency first." />;
    const doc = latestDoc;
    if (!quoteMail || !doc) return <div className="space-y-3">{banner}<Card title="Quotation"><ReplyCountdown from={carrier.name} dueAt={a.replyDueAt} /></Card></div>;
    const complete = offered.every((code) => doc.lines.some((l) => l.code === code && l.premium > 0));
    const expired = doc.validUntil < today;
    const saved = a.quote?.number === doc.number;
    return (
      <div className="space-y-3">
        {banner}
        <Card title="Quote email from the carrier">
          <EmailCard email={quoteMail} />
        </Card>
        <Card title="Extracted quote document" aside={<span className="text-stone-500">Also in Documents</span>}>
          <QuoteDocument data={doc} />
          {!complete && <p role="alert" className="mt-2 font-semibold text-red-700">The email does not quote every requested coverage.</p>}
          {expired && <p role="alert" className="mt-2 font-semibold text-red-700">This quote has expired.</p>}
          <div className="mt-3 flex items-center justify-end gap-3">
            {saved ? <><Done>Saved {a.quote!.at}</Done><button type="button" className={primary} onClick={() => goTo('acceptance')}>Review and present</button></> : <button type="button" className={primary} disabled={!complete || expired} onClick={() => recordQuote(doc)}>{a.quote ? 'Save revised quotation' : 'Save quotation'}</button>}
          </div>
        </Card>
      </div>
    );
  }

  // ---------------------------------------------------------------- review, presentation, acceptance
  if (section === 'acceptance') {
    if (!a.quote) return <Locked text="Record the agency quotation first." />;
    const quoted = a.quote;
    const first = caseItem.broker.producerName.split(' ')[0];
    const isRevision = (a.versions?.length || 0) > 1;
    const toBroker = `Hi ${first},\n\nHere are the ${isRevision ? 'revised ' : ''}terms for ${caseItem.insuredName} from ${carrier.name} (quote ${quoted.number}):\n\n${quoted.lines.filter((l) => l.included).map((l) => `- ${coverageName(l.code)}: limit ${l.limit}, premium ${usd(l.premium)}`).join('\n')}\n\nTotal premium ${usd(premium)}, total amount due with taxes and fees ${money(quoted.totalDue)}, valid until ${quoted.validUntil}.${quoted.subjectivities ? `\nSubject to: ${quoted.subjectivities}` : ''}\n\nThanks,\n${ownerName}`;
    const brokerSubject = `Quote ${quoted.number} – ${caseItem.insuredName} [${caseItem.id}]`;

    /** What the broker sent back on the quotation now in front of the customer. */
    const customerReply = [...trail].reverse().find((m) => m.sender === 'Broker' && m.subject.startsWith(`RE: Quote ${quoted.number} – `));

    const present = () => {
      save(
        { presented: { at: stamp() }, versions: mark('With broker') },
        `Presented quote ${quoted.number} to ${caseItem.broker.producerName}`,
        (c) => ({ messages: message(c, { sender: 'Underwriter', author: `${ownerName} (Ridgeline)`, to: c.broker.email, subject: brokerSubject, text: email ?? toBroker, trail: true } as any) }),
        'Quote with broker'
      );
      setEmail(null);
      showToast(`Quote sent to ${caseItem.broker.producerName}.`);
    };

    const accept = () => {
      const file = `Signed_request_to_bind_${quoted.number}.pdf`;
      const reply = fromBroker(`RE: ${brokerSubject}`, `Hi ${ownerName.split(' ')[0]},\n\nGood news. ${caseItem.insuredName} accepts quote ${quoted.number} at ${usd(premium)} premium, ${money(quoted.totalDue)} total with taxes and fees.\n\nPlease bind coverage effective ${caseItem.insured.effectiveDate}. The signed request to bind is attached.\n\nThanks,\n${first}`, file);
      save(
        { acceptance: { at: stamp() }, versions: mark('Accepted') },
        `Customer accepted quote ${quoted.number}`,
        (c) => ({ messages: [...c.messages, reply] }),
        'Ready to bind',
        { kind: 'Signed request to bind', file, size: '96 KB' }
      );
      showToast('Customer acceptance recorded.');
    };

    const wanted = target || String(Math.round((premium * 0.9) / 100) * 100);
    const targetOk = reason !== 'premium' || (Number(wanted) > 0 && Number(wanted) < premium);
    const reject = () => {
      const why = reason === 'premium'
        ? `They cannot accept the premium of ${usd(premium)} (${money(quoted.totalDue)} with taxes and fees). Their budget is ${usd(Number(wanted))} premium. Can you ask the carrier to revise it?`
        : reason === 'terms' ? 'They do not accept the coverage terms offered.' : 'They have decided not to go ahead.';
      const reply = fromBroker(`RE: ${brokerSubject}`, `Hi ${ownerName.split(' ')[0]},\n\nI reviewed quote ${quoted.number} with ${caseItem.insuredName}. ${why}${comments.trim() ? `\n\n${comments.trim()}` : ''}\n\nThanks,\n${first}`);
      save(
        { rejection: { at: stamp(), reason, target: reason === 'premium' ? Number(wanted) : undefined, comments: comments.trim() }, versions: mark(`Rejected – ${REASONS[reason].toLowerCase()}`) },
        `Customer did not accept quote ${quoted.number}: ${REASONS[reason].toLowerCase()}`,
        (c) => ({ messages: [...c.messages, reply] }),
        'Quote not accepted'
      );
      setRejecting(false);
      showToast('Rejection recorded.');
    };

    const round = a.round || 0;
    const askDraft = `Hi ${carrier.contact.split(' ')[0] || 'team'},\n\nThe insured has not accepted quote ${quoted.number} because of the premium. Please review it.\n\nCurrent premium:\n${quoted.lines.map((l) => `- ${coverageName(l.code)}: ${usd(l.premium)}`).join('\n')}\nTotal ${usd(premium)}\n\nTarget premium ${usd(a.rejection?.target || 0)}.\n\nPoints in support:\n- ${caseItem.insured.yearsInBusiness} years in business\n- One closed claim ($7,400) in the loss runs\n- Reefer units serviced every 90 days\n\nCan you send a revised quotation with the same limits?\n\nThanks,\n${ownerName}`;
    const askRevision = () => {
      const next = round + 1;
      const goal = a.rejection!.target!;
      const subject = `Premium revision request – ${caseItem.insuredName} [${caseItem.id}]`;
      const request = { ...mail('Underwriter', carrier, subject, askText ?? askDraft), trail: true };
      const number = `${quoted.number.replace(/-R\d+$/, '')}-R${next}`;
      const premiums = revisedPremiums(quoted.lines, goal, next);
      const total = requested.reduce((sum, code) => sum + premiums[code], 0);
      const intro = `We have reviewed your request. ${total <= goal ? 'We can meet your target and' : `We cannot reach ${usd(goal)}, but we`} have revised the premium from ${usd(premium)} to ${usd(total)}. Limits, deductibles and conditions are unchanged.${next >= MAX_ROUNDS ? ' This is our best and final offer.' : ''}\n\n`;
      save(
        { round: next, awaiting: request.id, replyDueAt: Date.now() + REPLY_DELAY_MS },
        `Asked ${carrier.name} to revise the premium (round ${next}), target ${usd(goal)}`,
        (c) => ({ messages: [...c.messages, request] }),
        'Premium negotiation'
      );
      replyLater(
        request.id,
        carrier,
        () => ({ ...mail('Agency', carrier, `RE: ${subject}`, quotationText(carrier, number, quoted.validUntil, premiums, intro), `${number}.pdf`), trail: true }),
        {},
        `Revised quotation ${number} received: ${usd(total)}`,
        (reply) => [
          { kind: 'Agency quotation', file: `${number}.pdf`, size: '186 KB' },
          { kind: 'Extracted quote', file: `${number}_extracted.pdf`, size: '96 KB', quote: quoteDocOf(carrier, reply, a.agreement!.commissionPct, a.agreement!.reference) }
        ]
      );
      setAskText(null);
      showToast(`Revision request sent to ${carrier.name}.`);
    };

    const close = () => {
      const why = REASONS[a.rejection!.reason];
      const notice = { ...mail('Underwriter', carrier, `Not taken up – ${quoted.number} [${caseItem.id}]`, `Hi ${carrier.contact.split(' ')[0] || 'team'},\n\nThe insured will not be taking up quotation ${quoted.number}. Reason: ${why.toLowerCase()}. Please close your file.\n\nThank you for your help,\n${ownerName}`), trail: true };
      save(
        { closed: { at: stamp(), reason: why }, versions: mark('Not taken up') },
        `Closed as not taken up: ${why.toLowerCase()}`,
        (c) => ({ messages: [...c.messages, notice], statusBadge: 'Not taken up' }),
        'Not taken up'
      );
      showToast('Closed as not taken up.');
    };
    const closeButtons = (
      <div className="flex flex-wrap gap-2">
        <button type="button" className={btn} onClick={close}>Close as not taken up</button>
        <button type="button" className={btn} onClick={() => goTo('carrier')}>Choose another carrier</button>
      </div>
    );

    const negotiation = () => {
      if (a.rejection!.reason !== 'premium') return closeButtons;
      if (revised) return <p className="text-emerald-800">The revised quotation has arrived. Check it above and save it, then present it to the broker.</p>;
      if (a.awaiting) return <ReplyCountdown from={carrier.name} dueAt={a.replyDueAt} />;
      if (round >= MAX_ROUNDS) return <div className="space-y-2"><p className="text-amber-800">The carrier has given its best and final offer, so the premium cannot be negotiated further.</p>{closeButtons}</div>;
      return (
        <div className="space-y-2">
          <h5 className="font-bold text-[#1E1B18]">Premium negotiation · round {round + 1} of {MAX_ROUNDS}</h5>
          <textarea aria-label="Premium revision request" rows={12} className={`${field} leading-relaxed`} value={askText ?? askDraft} onChange={(e) => setAskText(e.target.value)} />
          <div className="flex flex-wrap justify-between gap-2">
            <button type="button" className={btn} onClick={close}>Close as not taken up</button>
            <button type="button" className={primary} disabled={!(askText ?? askDraft).trim()} onClick={askRevision}>Send revision request</button>
          </div>
        </div>
      );
    };

    const decision = () => {
      if (a.acceptance) return <div className="space-y-2"><Done>Accepted {a.acceptance.at}</Done><div className="flex justify-end"><button type="button" className={primary} onClick={() => goTo('agencybind')}>Continue to bind</button></div></div>;
      if (a.closed) return <div className="space-y-2"><Done>Closed as not taken up {a.closed.at} · {a.closed.reason}</Done><button type="button" className={btn} onClick={() => goTo('carrier')}>Choose another carrier</button></div>;
      if (a.rejection) return (
        <div className="space-y-3">
          <p className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-red-900"><b>Not accepted {a.rejection.at}:</b> {REASONS[a.rejection.reason]}{a.rejection.target ? ` · target ${usd(a.rejection.target)}` : ''}{a.rejection.comments && ` · ${a.rejection.comments}`}</p>
          {negotiation()}
        </div>
      );
      if (!a.presented) return <Locked text="Present the quote to the broker first." />;
      if (!rejecting) return (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={primary} disabled={quoted.validUntil < today} onClick={accept}>Customer accepted</button>
          <button type="button" className={btn} onClick={() => setRejecting(true)}>Customer not accepted</button>
        </div>
      );
      return (
        <div className="space-y-2 font-semibold text-stone-600">
          <label className="block">Reason<select aria-label="Rejection reason" className={field} value={reason} onChange={(e) => setReason(e.target.value as RejectReason)}>{(Object.keys(REASONS) as RejectReason[]).map((key) => <option key={key} value={key}>{REASONS[key]}</option>)}</select></label>
          {reason === 'premium' && <label className="block">Insured's target premium (USD)<input aria-label="Target premium" type="number" min="0" className={field} value={wanted} onChange={(e) => setTarget(e.target.value)} /></label>}
          {!targetOk && <p className="text-red-700">Enter a target lower than the quoted premium of {usd(premium)}.</p>}
          <label className="block">Broker's comments<textarea aria-label="Broker comments" rows={2} className={field} value={comments} onChange={(e) => setComments(e.target.value)} /></label>
          <div className="flex justify-end gap-2">
            <button type="button" className={btn} onClick={() => setRejecting(false)}>Cancel</button>
            <button type="button" className={primary} disabled={!targetOk} onClick={reject}>Record rejection</button>
          </div>
        </div>
      );
    };

    return (
      <div className="space-y-3">
        {banner}
        <Card title="Quote review" aside={<span className="text-stone-500">Target {usd(caseItem.targetPremium)}</span>}>
          {quoteHead}{lineTable}{quoteNotes}
          <div className="mt-3">
            {a.review ? <Done>Reviewed {a.review.at} · {a.review.note}</Done> : (
              <div className="flex flex-wrap items-end gap-2">
                <label className="min-w-60 flex-1 font-semibold text-stone-600">Review notes<input aria-label="Review notes" className={field} value={note} onChange={(e) => setNote(e.target.value)} /></label>
                <button type="button" className={primary} disabled={!note.trim()} onClick={() => { save({ review: { at: stamp(), note: note.trim() } }, `Reviewed quote ${quoted.number} from ${carrier.name}`); setNote(''); }}>Mark reviewed</button>
              </div>
            )}
          </div>
        </Card>
        {revised && !a.closed && (
          <Card title={`Revised quotation ${revised.number} received`} aside={<button type="button" className="font-semibold text-[#9A3412] hover:underline" onClick={() => goTo('agencyquote')}>View document</button>}>
            <table className="w-full border-collapse text-left">
              <thead><tr className="bg-[#F6F3EF] text-[10px] font-bold uppercase text-stone-500"><Th>Coverage</Th><Th right>Previous</Th><Th right>Revised</Th><Th right>Change</Th></tr></thead>
              <tbody className="divide-y divide-[#F0EBE6]">
                {revised.lines.map((l) => { const before = quoted.lines.find((x) => x.code === l.code)?.premium || 0; return <tr key={l.code}><td className="px-3 py-2 font-semibold">{coverageName(l.code)}</td><td className="px-3 py-2 text-right">{usd(before)}</td><td className="px-3 py-2 text-right">{usd(l.premium)}</td><td className="px-3 py-2 text-right text-emerald-800">−{usd(before - l.premium)}</td></tr>; })}
                <tr className="bg-[#FAF8F6] font-bold"><td className="px-3 py-2">Total premium</td><td className="px-3 py-2 text-right">{usd(premium)}</td><td className="px-3 py-2 text-right">{usd(revised.total)}</td><td className="px-3 py-2 text-right text-emerald-800">−{usd(premium - revised.total)}</td></tr>
                <tr className="font-bold"><td className="px-3 py-2">Total amount due</td><td className="px-3 py-2 text-right">{money(quoted.totalDue)}</td><td className="px-3 py-2 text-right">{money(revised.totalDue)}</td><td className="px-3 py-2 text-right text-emerald-800">−{money(quoted.totalDue - revised.totalDue)}</td></tr>
              </tbody>
            </table>
            <div className="mt-3 flex justify-end"><button type="button" className={primary} onClick={() => recordQuote(revised)}>Save revised quotation</button></div>
          </Card>
        )}
        <Card title="Broker presentation">
          {a.presented ? <Done>Presented to {caseItem.broker.producerName} {a.presented.at}</Done> : !a.review ? <Locked text="Review the quote first." /> : (
            <div className="space-y-2">
              <textarea aria-label="Email to broker" rows={11} className={`${field} leading-relaxed`} value={email ?? toBroker} onChange={(e) => setEmail(e.target.value)} />
              <div className="flex justify-end"><button type="button" className={primary} onClick={present}>Send to broker</button></div>
            </div>
          )}
        </Card>
        <Card title="Customer acceptance">
          {customerReply && <div className="mb-3"><EmailCard email={customerReply} /></div>}
          {decision()}
        </Card>
        {Boolean(a.versions?.length) && (
          <Card title="Premium history">
            <table className="w-full border-collapse text-left">
              <thead><tr className="bg-[#F6F3EF] text-[10px] font-bold uppercase text-stone-500"><Th>Quotation</Th><Th>Recorded</Th><Th right>Premium</Th><Th right>Total due</Th><Th>Outcome</Th></tr></thead>
              <tbody className="divide-y divide-[#F0EBE6]">
                {a.versions!.map((v) => <tr key={v.number}><td className="px-3 py-2 font-semibold">{v.number}</td><td className="px-3 py-2">{v.at}</td><td className="px-3 py-2 text-right">{usd(v.premium)}</td><td className="px-3 py-2 text-right">{money(v.totalDue)}</td><td className="px-3 py-2">{v.status}</td></tr>)}
              </tbody>
            </table>
          </Card>
        )}
      </div>
    );
  }

  // ---------------------------------------------------------------- bind, issue, account, service
  if (!a.acceptance) return <Locked text="The customer must accept the quote first." />;
  const binderMail = thread.find((m) => m.sender === 'Agency' && m.subject.startsWith('RE: Bind order'));
  const sendBindOrder = () => {
    const quoted = a.quote!;
    const subject = `Bind order – ${quoted.number} [${caseItem.id}]`;
    const order = { ...mail('Underwriter', carrier, subject, `Hi ${carrier.contact.split(' ')[0] || 'team'},\n\nPlease bind quotation ${quoted.number} for ${caseItem.insuredName}, effective ${caseItem.insured.effectiveDate}, premium ${usd(premium)}.\n\nSubjectivities attached:\n${quoted.subjectivityList.map((item) => `- ${item}`).join('\n')}\n\nThanks,\n${ownerName}`, `Signed_request_to_bind_${quoted.number}.pdf`), trail: true };
    const binder = `BN-${caseItem.id.replace('UW-', '')}`;
    save({ bindOrder: { at: stamp() }, awaiting: order.id, replyDueAt: Date.now() + REPLY_DELAY_MS }, `Sent bind order for ${quoted.number} to ${carrier.name}`, (c) => ({ messages: [...c.messages, order] }), 'Bind order sent');
    replyLater(
      order.id,
      carrier,
      () => ({ ...mail('Agency', carrier, `RE: ${subject}`, `Hi ${ownerName.split(' ')[0]},\n\nCoverage is bound effective ${caseItem.insured.effectiveDate} on quotation ${quoted.number}. Binder number ${binder} is attached. The policy will follow.\n\nRegards,\n${carrier.contact || carrier.name}`, `${binder}.pdf`), trail: true }),
      { bound: { at: stamp(), binder } },
      `Coverage bound, binder ${binder}`,
      () => [{ kind: 'Binder', file: `${binder}.pdf`, size: '120 KB' }],
      { decision: 'Bind', statusBadge: 'Bound', stepperIndex: 6, stageLabel: 'Bound · awaiting policy' }
    );
    showToast(`Bind order sent to ${carrier.name}.`);
  };
  return (
    <div className="space-y-3">
      {banner}
      <Card title="1. Bind">
        {binderMail && <div className="mb-3"><EmailCard email={binderMail} /></div>}
        {a.bound ? <Done>Bound with {carrier.name} {a.bound.at} · binder {a.bound.binder}</Done> : a.bindOrder ? <ReplyCountdown from={carrier.name} dueAt={a.replyDueAt} /> : (
          <div className="space-y-2">
            <p className="font-semibold text-stone-600">Subjectivities to collect before binding</p>
            {a.quote!.subjectivityList.map((item) => <label key={item} className="flex items-center gap-2"><input type="checkbox" className="accent-[#9A3412]" checked={met.includes(item)} onChange={(e) => setMet(e.target.checked ? [...met, item] : met.filter((x) => x !== item))} />{item}</label>)}
            <div className="flex justify-end"><button type="button" className={primary} disabled={a.quote!.validUntil < today || a.quote!.subjectivityList.some((item) => !met.includes(item))} onClick={sendBindOrder}>Send bind order</button></div>
          </div>
        )}
      </Card>
      <Card title="2. Policy issuance">
        {a.policy ? <Done>Policy {a.policy.number} issued by {carrier.name} · recorded {a.policy.at}</Done> : !a.bound ? <Locked text="Bind first." /> : (
          <div className="flex flex-wrap items-end gap-2">
            <label className="min-w-60 flex-1 font-semibold text-stone-600">Policy number from the agency<input aria-label="Policy number" className={field} value={policyNo} onChange={(e) => setPolicyNo(e.target.value)} /></label>
            <button type="button" className={primary} disabled={!policyNo.trim()} onClick={() => save({ policy: { at: stamp(), number: policyNo.trim() } }, `Policy ${policyNo.trim()} issued`, undefined, 'Policy issued')}>Record policy</button>
          </div>
        )}
      </Card>
      <Card title="3. Accounting">
        <dl className="mb-3 grid max-w-md grid-cols-2 gap-y-1">
          <dt className="text-stone-500">Premium billed to the insured</dt><dd className="text-right font-semibold">{usd(premium)}</dd>
          <dt className="text-stone-500">Taxes and fees</dt><dd className="text-right font-semibold">{money(a.quote!.totalDue - premium)}</dd>
          <dt className="text-stone-500">Total billed to the insured</dt><dd className="text-right font-semibold">{money(a.quote!.totalDue)}</dd>
          <dt className="text-stone-500">Our commission ({a.agreement!.commissionPct}%)</dt><dd className="text-right font-semibold">{usd(commission)}</dd>
          <dt className="text-stone-500">Net due to {carrier.name}</dt><dd className="text-right font-semibold">{money(a.quote!.totalDue - commission)}</dd>
        </dl>
        {a.accounting ? <Done>Sent to accounting {a.accounting.at}</Done> : !a.policy ? <Locked text="Record the policy first." /> : (
          <button type="button" className={primary} onClick={() => save({ accounting: { at: stamp() } }, `Sent invoice ${usd(premium)} and commission ${usd(commission)} to accounting`)}>Send to accounting</button>
        )}
      </Card>
      <Card title="4. Servicing">
        {a.servicing ? <Done>Handed to servicing {a.servicing.at}. Changes and renewals go to {carrier.name} through us as broker.</Done> : !a.accounting ? <Locked text="Send to accounting first." /> : (
          <button type="button" className={primary} onClick={() => { save({ servicing: { at: stamp() } }, 'Handed the policy to servicing', undefined, 'In servicing'); showToast('Placement complete.'); }}>Hand to servicing</button>
        )}
      </Card>
    </div>
  );
}
