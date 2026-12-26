import { RatingBadge, veridexRating } from './amBest';
import React, { useEffect, useState } from 'react';
import {
  AlertTriangle, BarChart3, Check, CheckCircle2, ChevronDown, Circle, ClipboardList, FileText, History, Lock, Mail, Search, Send, X
} from 'lucide-react';
import { QuoteDocument, type QuoteDocData } from './ExtractedQuote';
import QuotationDocument, { type QuotationData } from './QuotationDocument';
import SubmissionIntake, { BrokerPortfolioModal, Modal, submissionDocuments, submissionViews } from './SubmissionIntake';
import type { SubmissionView, Underwriter } from './SubmissionIntake';
import WebReview from './WebReview';
import { applyOverride, runWebReview, shouldDecline } from './webReviewModel';
import type { WebReviewResult } from './webReviewModel';
import AgencyPlacement, { CoverageCheckCard, isAgencyCase } from './AgencyPlacement';
import type { ExternalCarrier, ExternalCarrierAccess } from './externalCarriers';
import { Card, Pill, Th, btn, primary } from './workspaceUi';
import DotRadiusCard from './DotRadiusCard';
import { applicableRadius, missingVehicleDetails, radiusBand } from './policyRules';
import RiskScorecard from './RiskScorecard';
import { buildDummyDoc, dummyPdf } from './dummyDocs';
import { CASE_REFERENCE, RED_RIVER_CLEARANCE } from './redRiver';
import { TASK_CATEGORIES } from './taskModel';
import {
  BUSINESS_RESULT, CHECKS, FEE_CATALOG, FMCSA_RESULT, LOSS_TERMS, LOSS_TERMS_FROM_BROKER, MGU, MVR_RESULTS, PRODUCTS, QUESTIONS,
  dataReadiness, evaluateProduct, premiumSummary, rateMarket
} from './workspaceData';
import type { LossTerm, MarketTerms, Product, Rule } from './workspaceData';

// ---------------------------------------------------------------------------
// Workspace state kept on the case
// ---------------------------------------------------------------------------
type AlertState = { status: 'Open' | 'Approved' | 'With carrier' | 'With supervisor' | 'Carrier approved' | 'Declined'; note?: string; by?: string; at?: string; taskId?: string; to?: string; toId?: string; market?: string; text?: string; detail?: string; decided?: 'approved' | 'declined' | 'returned' };
type Condition = { id: string; type: 'Pre-bind' | 'Post-bind'; text: string; status: 'Open' | 'Received'; from: string };
type Decision = { action: 'Exclude' | 'Restrict'; reason: string; restriction?: string; at: string };
type BrokerItem = { id: string; label: string; key?: string; kind: 'Question' | 'Document'; status: 'Draft' | 'Asked' | 'Answered' | 'Waived'; askedAt?: string; rejectedNote?: string };
type ReplyLine = { id: string; itemId?: string; key?: string; purpose?: string; label: string; value?: string; doc?: string; note?: string; status: 'New' | 'Accepted' | 'Rejected' };
type InboxEntry = { id: string; at: string; text: string; lines: ReplyLine[] };
type Doc = { kind: string; file: string; size: string; pages?: number | null; internal?: boolean; at: string };
type WS = {
  webReview?: WebReviewResult;
  markets?: string[];
  marketsConfirmed?: boolean;
  checks?: Record<string, string>;
  answers?: Record<string, { value: string; source: string; reason?: string }>;
  lossRequested?: boolean;
  lossReceived?: boolean;
  alerts?: Record<string, AlertState>;
  evaluation?: string;
  conditions?: Condition[];
  terms?: Record<string, MarketTerms>;
  quotes?: Record<string, QuoteVersion[]>;
  quoteSends?: { market: string; version: number; at: string; to: string }[];
  quotesSentVersion?: Record<string, number>;
  brokerAsk?: string;
  bindRequest?: { market: string; version: number; at: string };
  billing?: string;
  policyNumber?: string;
  binderNumber?: string;
  invoiceNumber?: string;
  boundAt?: string;
  notes?: { id: string; text: string; by: string; at: string; section: string }[];
  docs?: Doc[];
  activity?: { at: string; who: string; text: string }[];
  crashExplained?: boolean;
  driverDecisions?: Record<number, Decision>;
  vehicleDecisions?: Record<number, Decision>;
  addedVehicles?: any[];
  brokerItems?: BrokerItem[];
  inbox?: InboxEntry[];
};

type QuoteVersion = {
  version: number;
  quoteNo: string;
  total: number;
  premium: number;
  at: string;
  validUntil: string;
  limits: Record<string, number>;
  deductibles: Record<string, number>;
  credits: Record<string, number>;
  commissionRate: number;
  feeTotal: number;
};

type Owner = { name: string; designation: string; premiumLimit: number; userGuardrailPct: number; seniorName: string; seniorId: string; lobs: string[]; guardrailLimits: Record<string, number> };

type Props = {
  caseItem: any;
  allCases: any[];
  owner: Owner;
  updateCase: (updater: (c: any) => any) => void;
  onClose: () => void;
  onDecline: (d: { status: string; reason: string; remarks: string; emailText: string | null; step?: string }) => void;
  onReassign: (toId: string, reason: string, note: string) => void;
  underwriters: Underwriter[];
  onCreateTask: (title: string, opts?: { due?: string; assigneeId?: string; category?: string; priority?: 'High' | 'Medium' | 'Low'; description?: string }) => string;
  tasks: any[];
  onTaskStatus: (taskId: string, status: string) => void;
  now: string;
  onPreviewDocument: (doc: { kind: string; file: string; size: string }) => void;
  showToast: (message: string, type?: string) => void;
  initialSection?: string;
  externalCoverage?: React.ReactNode;
  carriers: ExternalCarrier[];
  carrierAccess: ExternalCarrierAccess;
};

const SECTIONS = [
  { key: 'submission', label: 'Intake', stage: 1 },
  { key: 'webreview', label: 'Web review', stage: 1 },
  { key: 'markets', label: 'Markets', stage: 2 },
  { key: 'requirements', label: 'Requirements', stage: 3 },
  { key: 'underwriting', label: 'Underwriting', stage: 4 },
  { key: 'terms', label: 'Terms & forms', stage: 5 },
  { key: 'premium', label: 'Premium & quote', stage: 5 },
  { key: 'quotes', label: 'Quotes', stage: 5 },
  { key: 'bind', label: 'Bind & invoice', stage: 6 },
  { key: 'emails', label: 'Emails', stage: 0 },
  { key: 'work', label: 'Tasks & notes', stage: 0 },
  { key: 'documents', label: 'Documents', stage: 0 },
  { key: 'activity', label: 'Activity', stage: 0 }
] as const;
// Used when no Product Studio product offers the requested coverages
const AGENCY_SECTIONS = [
  { key: 'submission', label: 'Intake', stage: 1 },
  { key: 'webreview', label: 'Web review', stage: 1 },
  { key: 'coverage', label: 'Coverage check', stage: 2 },
  { key: 'carrier', label: 'External carrier', stage: 3 },
  { key: 'agency', label: 'Agency coordination', stage: 3 },
  { key: 'agencyquote', label: 'Agency quote', stage: 4 },
  { key: 'acceptance', label: 'Review & acceptance', stage: 5 },
  { key: 'agencybind', label: 'Bind & policy', stage: 6 },
  { key: 'emails', label: 'Emails', stage: 0 },
  { key: 'work', label: 'Tasks & notes', stage: 0 },
  { key: 'documents', label: 'Documents', stage: 0 },
  { key: 'activity', label: 'Activity', stage: 0 }
] as const;
type SectionKey = (typeof SECTIONS)[number]['key'] | (typeof AGENCY_SECTIONS)[number]['key'];
// Sections opened from the header; every other section is a step in the stepper
const RECORD_ICONS: Partial<Record<SectionKey, typeof Mail>> = { emails: Mail, work: ClipboardList, documents: FileText, activity: History };
const usd = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;
const clock = () => new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const RESOLVED: AlertState['status'][] = ['Approved', 'Carrier approved'];




export default function CaseWorkspace(props: Props) {
  const { caseItem, owner, updateCase, showToast } = props;
  const ws: WS = caseItem.ws || {};
  const intake = caseItem.intakeV2 || {};
  const firstName = caseItem.broker.producerName.split(' ')[0];
  const subject = `RE: ${caseItem.messages[0].subject} [${caseItem.id}]`;
  const agencyFlow = isAgencyCase(caseItem);
  const sections: readonly { key: SectionKey; label: string }[] = agencyFlow ? AGENCY_SECTIONS : SECTIONS;
  const firstSection: SectionKey = agencyFlow ? 'coverage' : 'markets';
  const effective = new Date(`${caseItem.insured.effectiveDate}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  const vehicles: any[] = [...caseItem.acordDetails.vehicles, ...(ws.addedVehicles || [])];
  const activeVehicles = (vehicles as any[]).filter((v) => ws.vehicleDecisions?.[v.vehicleNumber]?.action !== 'Exclude');
  const activeTiv = caseItem.insured.tiv + (ws.addedVehicles || []).reduce((n, v) => n + v.statedAmount, 0) - (vehicles as any[]).filter((v) => !activeVehicles.includes(v)).reduce((n, v) => n + v.statedAmount, 0);
  const excludedDrivers = new Set((caseItem.acordDetails.drivers as any[]).filter((d) => ws.driverDecisions?.[d.driverNumber]?.action === 'Exclude').map((d) => `${d.firstName} ${d.lastName}`));

  const [brokerOpen, setBrokerOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [reqFilter, setReqFilter] = useState('all');
  const [reqOnlyOpen, setReqOnlyOpen] = useState(false);
  const [reqDraft, setReqDraft] = useState<Record<string, { value: string; reason: string }>>({});
  const [resultId, setResultId] = useState<string | null>(null);
  const [compareOpen, setCompareOpen] = useState(false);
  const [browse, setBrowse] = useState({ query: '', line: 'Commercial auto', carrier: '', placement: '' });
  const [detailId, setDetailId] = useState<string | null>(null);
  const [showAllOthers, setShowAllOthers] = useState(false);
  const [subView, setSubView] = useState<SubmissionView>('overview');
  const jumpTo = (key: SubmissionView) => {
    setSection('submission');
    setSubView(key);
  };
  const initialRecord = RECORD_ICONS[props.initialSection as SectionKey] ? props.initialSection as SectionKey : null;
  // Emails, tasks & notes, documents and activity open in a side drawer, not as a step
  const [record, setRecord] = useState<SectionKey | null>(initialRecord);
  const [section, setSection] = useState<SectionKey>((({ risk: 'requirements', questions: 'requirements', losses: 'submission' } as Record<string, string>)[props.initialSection || ''] || (initialRecord ? undefined : props.initialSection as SectionKey)) || (intake.acceptedAt ? (ws.marketsConfirmed || ws.boundAt || ws.agency?.carrierId || (ws.webReview && !shouldDecline(ws.webReview)) ? firstSection : 'webreview') : 'submission'));
  const [email, setEmail] = useState<{ purpose: string; text: string; remind: boolean; remindOn: string; to: string; cc: string } | null>(null);
  type AddDraft = { kind: 'Note' | 'Follow-up' | 'Task'; title: string; note: string; due: string; time: string; priority: 'High' | 'Medium' | 'Low'; assigneeId: string; category: string };
  const [addDraft, setAddDraft] = useState<AddDraft | null>(null);
  const [rationale, setRationale] = useState<{ id: string; kind: 'approve' | 'decline' } | null>(null);
  const [approval, setApproval] = useState<{ items: UwAlert[]; to: string; note: string; manual?: { topic: string; step: string; productId: string } } | null>(null);
  const [runIds, setRunIds] = useState<string[] | null>(null);
  const [brokerTab, setBrokerTab] = useState<'send' | 'waiting' | 'replies' | null>(null);
  const [openEmail, setOpenEmail] = useState<string | null>(null);
  const [quoteDoc, setQuoteDoc] = useState<QuoteDocData | null>(null);
  const [quotation, setQuotation] = useState<QuotationData | null>(null);
  const today = props.now.slice(0, 10);
  const openAdd = (kind: AddDraft['kind'], preset: Partial<AddDraft> = {}) => { setAddDraft({ kind, title: '', note: '', due: plusDays(kind === 'Follow-up' ? 2 : 1), time: '17:00', priority: 'Medium', assigneeId: caseItem.ownerId, category: kind === 'Follow-up' ? 'Broker Follow-up' : 'Risk Assessment', ...preset }); };
  const setTaskDraft = (d: { title: string; kind: 'Task' | 'Follow-up'; due: string; priority: 'High' | 'Medium' | 'Low'; note: string }) => openAdd(d.kind, { title: d.title, due: d.due, priority: d.priority, note: d.note });
  const setNoteDraft = (_v: string) => openAdd('Note');
  const plusDays = (n: number) => { const d = new Date(`${today}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); while ([0, 6].includes(d.getUTCDay())) d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); };
  const sectionLabel = (key: string) => sections.find((x) => x.key === key)?.label || key;
  const caseTasks = props.tasks.filter((t) => t.caseId === caseItem.id);
  const [openSteps, setOpenSteps] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [addingCondition, setAddingCondition] = useState(false);
  const [termsTab, setTermsTab] = useState('');
  const [decideFor, setDecideFor] = useState<{ kind: 'driver' | 'vehicle'; id: number } | null>(null);
  const [decDraft, setDecDraft] = useState<{ action: 'Exclude' | 'Restrict'; reason: string; restriction: string }>({ action: 'Exclude', reason: '', restriction: '' });
  const [reqItemText, setReqItemText] = useState('');
  const [reqItemKind, setReqItemKind] = useState<'Question' | 'Document'>('Question');
  const [newCondition, setNewCondition] = useState({ type: 'Pre-bind' as Condition['type'], text: '' });
  const [evaluationDraft, setEvaluationDraft] = useState(ws.evaluation || '');

  const setWS = (fn: (w: WS) => WS) => updateCase((c) => ({ ...c, ws: fn(c.ws || {}) }));
  const log = (w: WS, text: string, who = owner.name): WS => ({ ...w, activity: [...(w.activity || []), { at: clock(), who, text }] });
  const addDoc = (w: WS, doc: Omit<Doc, 'at'>): WS => ({ ...w, docs: [...(w.docs || []), { ...doc, at: clock() }] });

  // -------------------------------------------------------------------------
  // Derived state
  // -------------------------------------------------------------------------
  const accepted = Boolean(intake.acceptedAt);
  const webReview = ws.webReview;
  const pastWebReview = Boolean(ws.marketsConfirmed || ws.boundAt || ws.agency?.carrierId);
  const ready = accepted && (pastWebReview || (Boolean(webReview) && !shouldDecline(webReview as WebReviewResult)));
  const [scanning, setScanning] = useState(false);
  const runScan = () => {
    setScanning(true);
    setTimeout(() => {
      updateCase((c) => {
        const fresh = runWebReview(c.id, c.insuredName, new Date().toISOString());
        const prev = c.ws?.webReview;
        const result = prev?.override && prev.estimatedClaims === fresh.estimatedClaims ? { ...fresh, override: prev.override } : fresh;
        return { ...c, ws: log({ ...(c.ws || {}), webReview: result }, `Web review: ${result.estimatedClaims} estimated claim${result.estimatedClaims === 1 ? '' : 's'}, ${result.risk.toLowerCase()} risk`, 'Web review agent') };
      });
      setScanning(false);
    }, 1500);
  };
  useEffect(() => {
    if (section === 'webreview' && accepted && !webReview && !scanning) runScan();
  }, [section, accepted, Boolean(webReview)]);
  const riskContext = {
    states: caseItem.acordDetails.form127.statesOfOperation as string[],
    yearsInBusiness: caseItem.insured.yearsInBusiness as number,
    powerUnits: activeVehicles.filter((v) => /tractor/i.test(v.vehicleType)).length,
    hazmat: false
  };

  // Products the system recommends, best fit first. A carrier named by the broker is pinned first.
  const named = (caseItem.requestedCarrier as string | undefined)?.toLowerCase();
  const isNamed = (p: Product) => Boolean(named) && p.carrier.toLowerCase().includes(named!);
  const recommendedProducts = PRODUCTS.filter((p) => p.coverages.length > 0 && !evaluateProduct(p, riskContext).some((r) => r.result === 'Fails'))
    .sort((x, y) => Number(isNamed(y)) - Number(isNamed(x)) || evaluateProduct(y, riskContext).filter((r) => r.result === 'Meets').length - evaluateProduct(x, riskContext).filter((r) => r.result === 'Meets').length);
  const defaultMarkets = (named && recommendedProducts.some(isNamed) ? recommendedProducts.filter(isNamed) : recommendedProducts).map((p) => p.id);
  const chosen = (ws.markets ?? defaultMarkets).map((id) => PRODUCTS.find((p) => p.id === id)!).filter(Boolean);
  const markets = ws.marketsConfirmed ? chosen : [];
  const checks = ws.checks || {};
  const needed = new Set(markets.flatMap((p) => p.questions));
  const lossTerms: LossTerm[] = [...LOSS_TERMS, ...(ws.lossReceived ? LOSS_TERMS_FROM_BROKER : [])];
  const completedYears = lossTerms.length - 1; // current term is in progress

  const answerOf = (key: string): { value: string; source: string; status: 'Answered' | 'Needs answer' | 'Conflict' | 'Awaiting check'; detail?: string } => {
    const q = QUESTIONS.find((x) => x.key === key)!;
    const a = ws.answers?.[key];
    if (key === 'accidents3y') {
      if (a) return { value: a.value, source: a.source, status: 'Answered', detail: a.reason };
      if (checks.fmcsa) return { value: 'No', source: 'ACORD 125 p.3', status: 'Conflict', detail: `FMCSA shows 1 tow-away crash on ${FMCSA_RESULT.crashes[0].date}` };
      return { value: 'No', source: 'ACORD 125 p.3', status: 'Awaiting check', detail: 'Verify with FMCSA' };
    }
    if (a) return { value: a.value, source: a.source, status: 'Answered', detail: a.reason };
    if (key === 'maxMvrPoints') {
      if (!checks.mvr) return { value: '', source: 'LexisNexis MVR', status: 'Awaiting check' };
      const live = MVR_RESULTS.filter((m) => !excludedDrivers.has(m.driver));
      const top = live.reduce((t, m) => (m.points > t.points ? m : t), live[0]);
      return { value: String(top.points), source: `LexisNexis MVR · ${top.points ? top.driver : 'all drivers clear'}${excludedDrivers.size ? `, excluding ${[...excludedDrivers].join(', ')}` : ''}`, status: 'Answered' };
    }
    if (key === 'powerUnits') return { value: String(riskContext.powerUnits), source: 'Vehicle schedule', status: 'Answered' };
    if (key === 'safetyRating') return checks.fmcsa ? { value: FMCSA_RESULT.safetyRating, source: 'FMCSA', status: 'Answered' } : { value: '', source: 'FMCSA', status: 'Awaiting check' };
    if (key === 'yearsInBusiness' && checks.business) return { value: '10', source: 'ACORD 125 · verified by business data', status: 'Answered' };
    if (q.prefill) return { value: q.prefill, source: q.prefillFrom || 'Submission', status: 'Answered' };
    return { value: '', source: q.prefillFrom || '', status: 'Needs answer', detail: key === 'radius' ? 'Broker: about 80% of miles within 500 mi, weekly runs to Atlanta and Memphis' : undefined };
  };
  const answers = Object.fromEntries(QUESTIONS.map((q) => [q.key, answerOf(q.key).value]));
  const openQuestions = [...needed].filter((k) => answerOf(k).status !== 'Answered');
  const reqOpenKeys = [...needed].filter((k) => { const q = QUESTIONS.find((x) => x.key === k)!; return answerOf(k).status !== 'Answered' || Boolean(q.check && !checks[q.check]); });
  const neededChecks = CHECKS.filter((c) => (c.id === 'mvr' ? needed.has('maxMvrPoints') : c.id === 'fmcsa' ? needed.has('safetyRating') || needed.has('accidents3y') : needed.has('yearsInBusiness')));
  const pendingChecks = neededChecks.filter((c) => !checks[c.id]);

  const termsFor = (p: Product): MarketTerms =>
    ws.terms?.[p.id] || {
      limits: Object.fromEntries(p.coverages.map((c) => [c.code, c.defaultLimit])),
      deductibles: Object.fromEntries(p.coverages.map((c) => [c.code, c.defaultDeductible])),
      credits: {},
      creditReasons: {},
      fees: [],
      forms: Object.fromEntries(p.forms.map((f) => [f.id, f.mandatory]))
    };
  const ratingReady = markets.length > 0 && openQuestions.length === 0 && pendingChecks.length === 0;
  const rated = (p: Product) => {
    const lines = rateMarket(p.id, answers, termsFor(p), activeVehicles);
    return { lines, sum: premiumSummary(p, lines, termsFor(p)) };
  };

  // Underwriting alerts, evaluated on current data
  type UwAlert = { id: string; market?: string; kind: 'Product rule' | 'MGU guideline' | 'Authority' | 'Referral'; text: string; detail: string; route: 'carrier' | 'self' | 'supervisor' };
  const alerts: UwAlert[] = [];
  const appetiteIssues = (p: Product): UwAlert[] => {
    const rs = evaluateProduct(p, riskContext);
    const out: UwAlert[] = [];
    const st = rs.find((r) => r.key === 'states' && r.result === 'Refer');
    if (st) out.push({ id: `states-${p.id}`, market: p.id, kind: 'Product rule', text: `Operating states outside the filing: ${st.note?.split(' outside')[0]}`, detail: `${p.name} is filed for ${p.states.join(', ')}: refer to underwriter`, route: 'carrier' });
    rs.filter((r) => r.result === 'Fails').forEach((r) => out.push({ id: `appetite-${p.id}-${r.key}`, market: p.id, kind: 'Product rule', text: `${r.label} outside the product's appetite`, detail: `${p.name}: ${r.actual}, product allows ${r.requirement}. Exception needs the carrier`, route: 'carrier' }));
    return out;
  };
  if (markets.some((p) => p.id === 'gb-lha') && Number(answers.maxMvrPoints) > 4) {
    alerts.push({ id: 'gb-mvr', market: 'gb-lha', kind: 'Product rule', text: 'Driver MVR points greater than 4', detail: 'Tomas Reyes, 5 points · Long Haul Advantage: refer to underwriter', route: 'carrier' });
  }
  markets.forEach((p) => appetiteIssues(p).forEach((x) => alerts.push(x)));
  if (ws.answers?.accidents3y?.value === 'Yes' || ws.crashExplained) {
    alerts.push({ id: 'crash', kind: 'MGU guideline', text: 'Accident found that was not disclosed on the application', detail: `FMCSA: tow-away crash ${FMCSA_RESULT.crashes[0].date}, ${FMCSA_RESULT.crashes[0].place}`, route: 'self' });
  }
  if (completedYears < 5) {
    alerts.push({ id: 'loss-years', kind: 'MGU guideline', text: `Loss history covers ${completedYears} of 5 completed years`, detail: 'Jan 2021 – Jan 2023 not received', route: 'self' });
  }
  if (ratingReady) {
    markets.forEach((p) => {
      const s = rated(p).sum;
      if (s.premium > owner.premiumLimit) {
        alerts.push({ id: `auth-${p.id}`, market: p.id, kind: 'Authority', text: `Premium above your authority (${usd(owner.premiumLimit)})`, detail: `${p.name}: ${usd(s.premium)}`, route: 'supervisor' });
      }
    });
  }
  const lossTotals = lossTerms.reduce((acc, t) => ({ premium: acc.premium + t.premium, incurred: acc.incurred + t.paidOpen + t.paidClosed + t.reserve }), { premium: 0, incurred: 0 });
  const lossRatioPct = lossTotals.premium ? (lossTotals.incurred / lossTotals.premium) * 100 : 0;
  const lobCodes: Record<string, string> = { 'Commercial auto': 'AUTOB', 'General liability': 'CGL', Property: 'PROPC', Package: 'CPKGE' };
  const marketLines = [...new Set(markets.map((p) => p.line || 'Commercial auto'))];
  const gl = owner.guardrailLimits || {};
  const authorityChecks: { key: string; label: string; limit: string; actual: string; ok: boolean | null }[] = [
    { key: 'lob', label: 'Line of business', limit: 'Appointed lines', actual: marketLines.join(', ') || '—', ok: marketLines.every((l) => !lobCodes[l] || owner.lobs.includes(lobCodes[l])) },
    { key: 'premium', label: 'Premium per policy', limit: usd(owner.premiumLimit), actual: ratingReady ? usd(Math.max(...markets.map((p) => rated(p).sum.premium))) : '—', ok: ratingReady ? markets.every((p) => rated(p).sum.premium <= owner.premiumLimit) : null },
    ...(gl.maxTiv ? [{ key: 'tiv', label: 'Insured value', limit: usd(gl.maxTiv), actual: usd(activeTiv), ok: activeTiv <= gl.maxTiv }] : []),
    ...(gl.maxLossRatio ? [{ key: 'lossratio', label: 'Loss ratio', limit: `${gl.maxLossRatio}% or lower`, actual: `${lossRatioPct.toFixed(0)}% over ${completedYears} years`, ok: lossRatioPct <= gl.maxLossRatio }] : []),
    ...(gl.maxYearsInBusinessMin ? [{ key: 'years', label: 'Years in business', limit: `${gl.maxYearsInBusinessMin} or more`, actual: String(caseItem.insured.yearsInBusiness), ok: caseItem.insured.yearsInBusiness >= gl.maxYearsInBusinessMin }] : []),
    ...(gl.maxLocations ? [{ key: 'locations', label: 'Locations', limit: `Up to ${gl.maxLocations}`, actual: String(caseItem.insured.locations ?? 1), ok: (caseItem.insured.locations ?? 1) <= gl.maxLocations }] : [])
  ];
  authorityChecks.filter((c) => c.ok === false && c.key !== 'premium').forEach((c) => {
    alerts.push({ id: `auth-${c.key}`, kind: 'Authority', text: `${c.label} outside your authority`, detail: `${c.actual} against your limit of ${c.limit}`, route: 'supervisor' });
  });
  Object.entries(ws.alerts || {}).filter(([id]) => id.startsWith('manual-')).forEach(([id, st]) => alerts.push({ id, market: st.market, kind: 'Referral', text: st.text || 'Referral', detail: st.detail || '', route: st.market ? 'carrier' : 'supervisor' }));
  const alertState = (id: string): AlertState => ws.alerts?.[id] || { status: 'Open' };
  const openAlerts = alerts.filter((a) => !RESOLVED.includes(alertState(a.id).status));
  const conditions = ws.conditions || [];
  const canQuote = ratingReady && openAlerts.length === 0 && Boolean(ws.evaluation?.trim());

  // Stage progress
  const stageDone = [
    accepted,
    Boolean(ws.marketsConfirmed),
    ws.marketsConfirmed && openQuestions.length === 0 && pendingChecks.length === 0,
    ws.marketsConfirmed && openAlerts.length === 0 && Boolean(ws.evaluation?.trim()),
    Boolean(ws.quotesSentVersion && Object.keys(ws.quotesSentVersion).length),
    Boolean(ws.boundAt)
  ];
  const agency = ws.agency || {};
  const steps = sections.filter((s) => !RECORD_ICONS[s.key]);

  const pendingReplies = (ws.inbox || []).reduce((n, e) => n + e.lines.filter((l) => l.status === 'New').length, 0);
  const sectionState = (key: SectionKey): { tone: 'done' | 'todo' | 'locked' | 'none'; count?: number } => {
    switch (key) {
      case 'submission': return accepted ? { tone: 'done' } : { tone: 'todo' };
      case 'webreview': return !accepted ? { tone: 'locked' } : ready ? { tone: 'done' } : { tone: 'todo' };
      case 'coverage': return !ready ? { tone: 'locked' } : { tone: 'done' };
      case 'carrier': return !ready ? { tone: 'locked' } : agency.carrierId ? { tone: 'done' } : { tone: 'todo' };
      case 'agency': return !agency.carrierId ? { tone: 'locked' } : agency.agreement ? { tone: 'done' } : { tone: 'todo' };
      case 'agencyquote': return !agency.agreement ? { tone: 'locked' } : agency.quote ? { tone: 'done' } : { tone: 'todo' };
      case 'acceptance': return !agency.quote ? { tone: 'locked' } : agency.acceptance || agency.closed ? { tone: 'done' } : { tone: 'todo' };
      case 'agencybind': return !agency.acceptance ? { tone: 'locked' } : agency.servicing ? { tone: 'done' } : { tone: 'todo' };
      case 'markets': return !ready ? { tone: 'locked' } : ws.marketsConfirmed ? { tone: 'done' } : { tone: 'todo' };
      case 'requirements': return !ws.marketsConfirmed ? { tone: 'locked' } : reqOpenKeys.length + pendingReplies ? { tone: 'todo', count: reqOpenKeys.length + pendingReplies } : { tone: 'done' };
      case 'underwriting': return !ws.marketsConfirmed ? { tone: 'locked' } : openAlerts.length || !ws.evaluation?.trim() ? { tone: 'todo', count: openAlerts.length || undefined } : { tone: 'done' };
      case 'terms': return !ws.marketsConfirmed ? { tone: 'locked' } : { tone: 'none' };
      case 'premium': return !ratingReady ? { tone: 'locked' } : stageDone[4] ? { tone: 'done' } : { tone: 'todo' };
      case 'bind': return ws.boundAt ? { tone: 'done' } : ws.bindRequest ? { tone: 'todo' } : { tone: 'locked' };
      case 'work': { const n = caseTasks.filter((t) => t.status !== 'Completed' && t.status !== 'Waived').length; return n ? { tone: 'todo', count: n } : { tone: 'none' }; }
      default: return { tone: 'none' };
    }
  };

  // -------------------------------------------------------------------------
  // Broker email (one composer, purpose decides what comes back)
  // -------------------------------------------------------------------------
  const composeFor = (purpose: string, preset?: string) => {
    const sign = `Thanks,\n${owner.name}\n${owner.designation} | ${MGU}`;
    const body: Record<string, string> = {
      'loss-runs': `Hi ${firstName},\n\nThe Great Plains loss runs cover Jan 2023 onward. Could you send loss runs for Jan 2021 – Jan 2023 from the prior carrier, valued within the last 90 days?\n\n${sign}`,
      crash: `Hi ${firstName},\n\nFMCSA shows a tow-away crash on Aug 14, 2025 on I-20 near Shreveport, LA. The application says no accidents in the last 3 years. Can you tell us why it was not disclosed, what happened, who was driving and whether a claim was made?\n\n${sign}`,
      quote: '',
      request: `Hi ${firstName},\n\nTo keep Red River Freight Lines moving I need the following:\n\n${(ws.brokerItems || []).filter((b) => b.status === 'Draft').map((b, i) => `${i + 1}. ${b.label}${b.rejectedNote ? ` (${b.rejectedNote})` : ''}`).join('\n')}\n\n${sign}`,
      general: `Hi ${firstName},\n\n\n\n${sign}`
    };
    if (purpose === 'quote') {
      const lines = markets.map((p) => {
        const s = rated(p).sum;
        const v = (ws.quotes?.[p.id] || []).slice(-1)[0];
        return `- ${p.carrier}, ${p.name} (${p.admitted ? 'admitted' : 'non-admitted'}): ${usd(s.total)} total, quote v${v?.version ?? 1}${p.coverages.some((c) => c.code === 'MTC') ? '' : '. No motor truck cargo'}`;
      });
      const pre = conditions.filter((c) => c.type === 'Pre-bind').map((c) => `- ${c.text}`);
      body.quote = `Hi ${firstName},\n\nQuotes for Red River Freight Lines, effective Jan 15, 2027, are attached:\n\n${lines.join('\n')}\n\nSubject to before binding:\n${pre.length ? pre.join('\n') : '- Signed application'}\n\nQuotes are valid for 30 days.\n\n${sign}`;
    }
    setEmail({ purpose, text: preset ?? body[purpose], remind: purpose !== 'crash', remindOn: plusDays(2), to: caseItem.broker.email, cc: '' });
  };

  const sendEmail = () => {
    if (!email?.text.trim()) return;
    const purpose = email.purpose;
    const at = clock();
    const sentItems = purpose === 'request' ? (ws.brokerItems || []).filter((b) => b.status === 'Draft') : [];
    updateCase((c) => {
      let w: WS = c.ws || {};
      w = log(w, `Emailed ${caseItem.broker.producerName}: ${{ 'loss-runs': 'requested 2021–2023 loss runs', crash: 'asked about the Aug 2025 crash', quote: 'sent quotes', request: `sent a request list (${sentItems.length} items)`, general: 'general question' }[purpose]}`);
      if (purpose === 'request') w = { ...w, brokerItems: (w.brokerItems || []).map((b) => (b.status === 'Draft' ? { ...b, status: 'Asked' as const, askedAt: at, rejectedNote: undefined } : b)) };
      if (purpose === 'loss-runs') w = { ...w, lossRequested: true };
      if (purpose === 'quote') {
        const sent = markets.map((p) => ({ market: p.id, version: (w.quotes?.[p.id] || []).slice(-1)[0]?.version ?? 1, at: `Dec ${Number(today.slice(8, 10))}, ${at}`, to: email.to }));
        w = { ...w, quotesSentVersion: Object.fromEntries(sent.map((x) => [x.market, x.version])), quoteSends: [...(w.quoteSends || []), ...sent] };
      }
      const attachment = purpose === 'quote' ? markets.map((p) => `${(w.quotes?.[p.id] || []).slice(-1)[0]?.quoteNo}.pdf`).join(', ') : null;
      return { ...c, messages: [...c.messages, { id: `MSG-${Date.now()}`, sender: 'Underwriter', author: owner.name, timestamp: `Today · ${at}`, subject, to: email.to, cc: email.cc, text: email.text.trim(), attachment, ...(purpose === 'crash' ? { topic: 'accident' } : {}) }], ws: w };
    });
    if (email.remind) {
      const topic = { 'loss-runs': 'loss runs Jan 2021 – Jan 2023', crash: 'Aug 2025 crash explanation', quote: 'response to the quotes', request: 'open items', general: 'reply to my email' }[purpose] || 'reply';
      const id = props.onCreateTask(`Follow up with ${caseItem.broker.producerName}: ${topic}`, { due: `${email.remindOn}T17:00`, category: 'Broker Follow-up', priority: 'Medium', description: `If no reply to "${subject}" sent ${at}. Raised from ${sectionLabel(section)}.` });
      setWS((w) => log(w, `Follow-up ${id} set for ${email.remindOn}`));
    }
    setEmail(null);
    showToast(`Email sent to ${email.to}.`);
    if (purpose === 'request') setBrokerTab('waiting');
    brokerReply(purpose, sentItems);
  };

  const brokerReply = (purpose: string, items: BrokerItem[] = []) => {
    if (purpose === 'loss-runs' || purpose === 'request') {
      const first = owner.name.split(' ')[0];
      const answerFor: Record<string, string> = { radius: 'Intermediate (100–500 mi)' };
      const lines: ReplyLine[] = purpose === 'loss-runs'
        ? [{ id: 'L1', purpose, label: 'Loss runs, Jan 2021 – Jan 2023 (Brazos Valley Mutual)', doc: 'BrazosValley_LossRuns_RedRiver.pdf', note: 'Valued Dec 1. One closed claim, May 2022', status: 'New' }]
        : items.map((it, i) => ({
            id: `L${i + 1}`, itemId: it.id, key: it.key, label: it.label,
            ...(it.key && answerFor[it.key] ? { value: answerFor[it.key] } : it.kind === 'Document' ? { doc: `${it.label.replace(/[^A-Za-z0-9]+/g, '_').slice(0, 44)}.pdf` } : { note: 'Will cover this on a call this week' }),
            status: 'New' as const
          }));
      const text = `Hi ${first},\n\n${purpose === 'request' ? 'Answers below. ' : ''}${lines.map((l) => `${l.label}: ${l.value || (l.doc ? 'attached' : l.note)}`).join('\n')}\n\nMarcus`;
      window.setTimeout(() => {
        const at = clock();
        updateCase((c) => ({
          ...c,
          messages: [...c.messages, { id: `MSG-${Date.now()}`, sender: 'Broker', author: 'Marcus Lee (Lone Star Commercial)', timestamp: `Today · ${at}`, subject, text, attachment: lines.map((l) => l.doc).filter(Boolean).join(', ') || null }],
          ws: log({ ...(c.ws || {}), inbox: [...(c.ws?.inbox || []), { id: `IN-${Date.now()}`, at, text, lines }] }, 'Replied by email, waiting for your review in Requirements', caseItem.broker.producerName)
        }));
        setBrokerTab('replies');
        showToast(`${caseItem.broker.producerName} replied. Review it in Requirements.`);
      }, 6000);
      return;
    }
    const replies: Record<string, { text: string; attachment?: string; logText?: string; toast?: string; apply: (w: WS) => WS }> = {
      'loss-runs': {
        text: `Hi ${owner.name.split(' ')[0]},\n\nBefore Great Plains they were with Brazos Valley Mutual. Loss runs for Jan 2021 – Jan 2023 attached, valued Dec 1. One closed claim in May 2022.\n\nMarcus`,
        attachment: 'BrazosValley_LossRuns_RedRiver.pdf',
        apply: (w) => addDoc({ ...w, lossReceived: true }, { kind: 'Loss runs', file: 'BrazosValley_LossRuns_RedRiver.pdf', size: '142 KB', pages: 2 })
      },
      crash: {
        text: `Hi ${owner.name.split(' ')[0]},\n\nIt was left off because no claim was made: Rosa paid the repair herself and did not think it counted as an accident. Kevin Pham was rear-ended at low speed in a work zone on I-20. The truck was towed for a damaged rear bumper and lights. Rosa paid the $4,100 repair herself and the other driver's carrier accepted liability, so no claim went to Great Plains. Police report attached.\n\nMarcus`,
        attachment: 'Shreveport_PD_Report_2025-08-14.pdf',
        logText: 'Replied about the accident. Review it in Underwriting',
        toast: `${caseItem.broker.producerName} replied. Review it in Underwriting.`,
        apply: (w) => {
          const next = { ...w, crashExplained: true };
          const file = 'Shreveport_PD_Report_2025-08-14.pdf';
          return next.docs?.some((d) => d.file === file) ? next : addDoc(next, { kind: 'Police report', file, size: '520 KB', pages: 3 });
        }
      },
      quote: ws.bindRequest || ws.brokerAsk
        ? {
            text: `Hi ${owner.name.split(' ')[0]},\n\nPlease bind Granite Bay, quote v${(ws.quotes?.['gb-lha'] || []).slice(-1)[0]?.version ?? 2}, effective 1/15/27. Signed application and Rosa's signed acknowledgement of the Tomas Reyes restriction are attached. Agency bill.\n\nMarcus`,
            attachment: 'RedRiver_Signed_Application.pdf, Reyes_Restriction_Acknowledgement.pdf',
            apply: (w) =>
              addDoc(addDoc({ ...w, bindRequest: { market: 'gb-lha', version: (w.quotes?.['gb-lha'] || []).slice(-1)[0]?.version ?? 2, at: clock() } }, { kind: 'Signed application', file: 'RedRiver_Signed_Application.pdf', size: '640 KB', pages: 6 }), { kind: 'Acknowledgement', file: 'Reyes_Restriction_Acknowledgement.pdf', size: '96 KB', pages: 1 })
          }
        : {
            text: `Hi ${owner.name.split(' ')[0]},\n\nThanks. Rosa prefers Granite Bay because it includes cargo. Can you look at a $5,000 physical damage deductible to bring it closer to $92k?\n\nMarcus`,
            apply: (w) => ({ ...w, brokerAsk: 'APD deductible $5,000' })
          }
    };
    const reply = replies[purpose];
    if (!reply) return;
    window.setTimeout(() => {
      const at = clock();
      updateCase((c) => ({
        ...c,
        messages: [...c.messages, { id: `MSG-${Date.now()}`, sender: 'Broker', author: 'Marcus Lee (Lone Star Commercial)', timestamp: `Today · ${at}`, subject, text: reply.text, attachment: reply.attachment || null, ...(purpose === 'crash' ? { topic: 'accident' } : {}) }],
        ws: log(reply.apply(c.ws || {}), reply.logText || 'Replied by email', caseItem.broker.producerName)
      }));
      showToast(reply.toast || `${caseItem.broker.producerName} replied [${caseItem.id}]`);
    }, 6000);
  };

  // -------------------------------------------------------------------------
  // Actions
  // -------------------------------------------------------------------------
  const runChecks = (ids: string[]) => {
    setWS((w) => {
      let next: WS = { ...w, checks: { ...(w.checks || {}), ...Object.fromEntries(ids.map((id) => [id, clock()])) } };
      ids.forEach((id) => {
        const c = CHECKS.find((x) => x.id === id)!;
        next = log(next, `Ran ${c.source} ${c.name.toLowerCase()}${c.cost ? ` (${usd(c.cost)})` : ''}`);
        next = addDoc(next, { kind: `${c.source} report`, file: `${c.source.replace(/\W+/g, '')}_${id.toUpperCase()}_RedRiver.pdf`, size: '64 KB', pages: id === 'mvr' ? 7 : 2, internal: true });
      });
      return next;
    });
    showToast(`${ids.length === 1 ? 'Report' : 'Reports'} received.`);
  };

  const setAnswer = (key: string, value: string, source: string, reason?: string) =>
    setWS((w) => log({ ...w, answers: { ...(w.answers || {}), [key]: { value, source, reason } } }, `Answered "${QUESTIONS.find((q) => q.key === key)!.label}": ${value}${reason ? ` (${reason})` : ''}`));

  const setAlert = (id: string, state: AlertState, text: string) => setWS((w) => log({ ...w, alerts: { ...(w.alerts || {}), [id]: state } }, text));

  // -------------------------------------------------------------------------
  // Risk shaping: driver and vehicle decisions, broker requests and replies
  // -------------------------------------------------------------------------
  const driverLabel = (d: any) => `${d.firstName} ${d.lastName}`;
  const vehicleLabel = (v: any) => `Unit ${v.vehicleNumber}, ${v.year} ${v.make} ${v.model}`;
  const setDecision = (kind: 'driver' | 'vehicle', id: number, label: string, d: { action: 'Exclude' | 'Restrict'; reason: string; restriction?: string } | null) =>
    setWS((w) => {
      const field = kind === 'driver' ? 'driverDecisions' : 'vehicleDecisions';
      const cid = `c-${kind}-${id}`;
      const bid = `bi-${kind}-${id}`;
      const map: Record<number, Decision> = { ...((w as any)[field] || {}) };
      let conds = (w.conditions || []).filter((c) => c.id !== cid);
      let items = (w.brokerItems || []).filter((b) => b.id !== bid || b.status !== 'Draft');
      if (d) {
        map[id] = { ...d, at: clock() };
        const text = d.action === 'Restrict'
          ? `${label} restricted: ${d.restriction}. Signed acknowledgement from the insured`
          : kind === 'driver' ? `Signed named driver exclusion for ${label}` : `Insured's signed acknowledgement that ${label} is not covered`;
        conds = [...conds, { id: cid, type: 'Pre-bind', text, status: 'Open', from: owner.name }];
        if (!items.some((b) => b.id === bid)) items = [...items, { id: bid, label: d.action === 'Restrict' ? `Signed acknowledgement of the restriction on ${label}` : `Signed ${kind === 'driver' ? 'named driver exclusion' : 'acknowledgement of non-coverage'} for ${label}`, kind: 'Document', status: 'Draft' }];
      } else delete map[id];
      const stale = kind === 'driver' && d?.action === 'Exclude' && w.alerts?.['gb-mvr']?.status === 'With carrier' && MVR_RESULTS.filter((m) => m.driver !== label && !excludedDrivers.has(m.driver)).every((m) => m.points <= 4);
      if (stale) {
        const tid = w.alerts!['gb-mvr'].taskId;
        if (tid) window.setTimeout(() => props.onTaskStatus(tid, 'Completed'), 0);
        const { 'gb-mvr': _gone, ...rest } = w.alerts!;
        return log({ ...w, alerts: rest, [field]: map, conditions: conds, brokerItems: items }, `Excluded ${label}: ${d!.reason}. The carrier referral on MVR points is withdrawn`);
      }
      return log({ ...w, [field]: map, conditions: conds, brokerItems: items }, d ? `${d.action === 'Exclude' ? 'Excluded' : 'Restricted'} ${label}: ${d.reason}` : `Removed the decision on ${label}`);
    });


  const addItems = (list: { id: string; label: string; key?: string; kind: 'Question' | 'Document' }[]) => {
    setBrokerTab('send');
    setWS((w) => {
      const live = new Set((w.brokerItems || []).filter((b) => b.status === 'Draft' || b.status === 'Asked').map((b) => b.id));
      const add: BrokerItem[] = list.filter((i) => !live.has(i.id)).map((i) => ({ ...i, status: 'Draft' }));
      if (!add.length) return w;
      return log({ ...w, brokerItems: [...(w.brokerItems || []).filter((b) => !add.some((a) => a.id === b.id)), ...add] }, `Added ${add.length === 1 ? `"${add[0].label}"` : `${add.length} items`} to the broker request`);
    });
  };
  const patchItem = (id: string, patch: Partial<BrokerItem>, text?: string) =>
    setWS((w) => { const n = { ...w, brokerItems: (w.brokerItems || []).map((b) => (b.id === id ? { ...b, ...patch } : b)) }; return text ? log(n, text) : n; });
  const dropItem = (id: string) => setWS((w) => ({ ...w, brokerItems: (w.brokerItems || []).filter((b) => b.id !== id) }));

  const setLine = (w: WS, entryId: string, lineId: string, status: ReplyLine['status']): WS => ({
    ...w, inbox: (w.inbox || []).map((e) => (e.id === entryId ? { ...e, lines: e.lines.map((l) => (l.id === lineId ? { ...l, status } : l)) } : e))
  });
  const acceptLine = (entryId: string, line: ReplyLine) =>
    setWS((w) => {
      let n = w;
      if (line.purpose === 'loss-runs') n = addDoc({ ...n, lossReceived: true }, { kind: 'Loss runs', file: line.doc!, size: '142 KB', pages: 2 });
      else {
        if (line.key && line.value) n = { ...n, answers: { ...(n.answers || {}), [line.key]: { value: line.value, source: 'Broker reply' } } };
        if (line.doc) n = addDoc(n, { kind: 'Broker document', file: line.doc, size: '180 KB', pages: 2 });
        if (line.itemId) n = { ...n, conditions: (n.conditions || []).map((c) => (c.id === line.itemId!.replace('bi-', 'c-') ? { ...c, status: 'Received' as const } : c)) };
      }
      if (line.itemId && (line.value || line.doc)) n = { ...n, brokerItems: (n.brokerItems || []).map((b) => (b.id === line.itemId ? { ...b, status: 'Answered' } : b)) };
      return log(setLine(n, entryId, line.id, 'Accepted'), line.value || line.doc ? `Accepted broker reply: ${line.label}` : `Noted broker reply on "${line.label}"`);
    });
  const rejectLine = (entryId: string, line: ReplyLine) => {
    const why = (notes[`rej-${line.id}`] || '').trim();
    setWS((w) => {
      const n = line.itemId ? { ...w, brokerItems: (w.brokerItems || []).map((b) => (b.id === line.itemId ? { ...b, status: 'Draft' as const, rejectedNote: why || 'please resend' } : b)) } : w;
      return log(setLine(n, entryId, line.id, 'Rejected'), `Rejected broker reply on "${line.label}"${why ? `: ${why}` : ''}`);
    });
  };

  const referTo = (a: UwAlert, toId?: string, note?: string) => {
    if (a.route === 'carrier' && !toId) return requestCarrier(a, note);
    const recipient = props.underwriters.find((u) => u.id === (toId || owner.seniorId));
    const toName = recipient?.name || owner.seniorName;
    const txt = note ?? notes[a.id];
    const taskId = props.onCreateTask(`Approve: ${a.text} · ${caseItem.insured.name}`, { category: 'Referral & Approval', priority: 'High', assigneeId: recipient?.id || owner.seniorId, description: `${a.detail}${txt ? `. ${caseItem.id} note from ${owner.name}: ${txt}` : ''}` });
    setAlert(a.id, { status: 'With supervisor', at: clock(), note: txt, taskId, to: toName, toId: recipient?.id || owner.seniorId, text: a.text, detail: a.detail }, `Referred "${a.text}" to ${toName}`);
    window.setTimeout(() => {
      updateCase((c) => {
        const cur = (c.ws || {}).alerts?.[a.id];
        if (cur?.status !== 'With supervisor') return c;
        return { ...c, ws: log({ ...(c.ws || {}), alerts: { ...((c.ws || {}).alerts || {}), [a.id]: { ...cur, status: 'Approved', by: toName, at: clock(), note: 'Approved within my authority.' } } }, `Approved "${a.text}"`, toName) };
      });
      props.onTaskStatus(taskId, 'Completed');
    }, 30000);
  };

  const openApproval = (items: UwAlert[]) => items.length && setApproval({ items, to: items[0].route === 'carrier' && PRODUCTS.find((x) => x.id === items[0].market) ? 'carrier' : owner.seniorId, note: notes[items[0].id] || '' });
  // Refer from any step, not tied to a rule alert
  const openManualApproval = () => {
    const pool = markets.length ? markets : PRODUCTS;
    setApproval({ items: [], to: owner.seniorId, note: '', manual: { topic: '', step: sections.find((x) => x.key === section)?.label || 'Case', productId: agencyFlow ? '' : pool[0]?.id || '' } });
  };
  const submitApproval = () => {
    if (!approval) return;
    if (approval.manual) {
      const m = approval.manual;
      const viaCarrier = approval.to === 'carrier' && Boolean(m.productId);
      const a: UwAlert = { id: `manual-${Date.now()}`, market: viaCarrier ? m.productId : undefined, kind: 'Referral', text: m.topic.trim(), detail: `Raised at the ${m.step} step`, route: viaCarrier ? 'carrier' : 'supervisor' };
      if (viaCarrier) requestCarrier(a, approval.note); else referTo(a, approval.to, approval.note);
      setApproval(null);
      return;
    }
    approval.items.forEach((a) => (approval.to === 'carrier' ? requestCarrier(a, approval.note) : referTo({ ...a, route: 'supervisor' }, approval.to, approval.note)));
    setApproval(null);
  };

  const requestCarrier = (a: UwAlert, note?: string) => {
    const txt = note ?? notes[a.id];
    const product = PRODUCTS.find((p) => p.id === a.market)!;
    const viaPortal = product.carrier.startsWith('Granite Bay');
    const taskId = props.onCreateTask(`${viaPortal ? 'Approve' : 'Chase carrier'}: ${a.text} · ${caseItem.insured.name}`, { category: 'Referral & Approval', priority: 'High', assigneeId: viaPortal ? 'CAR-GB-01' : undefined, description: `${product.name}, ${product.carrier}. ${a.detail}${txt ? `. Note from ${owner.name}: ${txt}` : ''}` });
    setAlert(a.id, { status: 'With carrier', at: clock(), note: txt, taskId, to: product.carrierUnderwriter, market: a.market, text: a.text, detail: a.detail }, `Referred "${a.text}" to ${product.carrierUnderwriter}, ${product.carrier}`);
    window.setTimeout(() => {
      updateCase((c) => {
        let w: WS = c.ws || {};
        if (w.alerts?.[a.id]?.status !== 'With carrier') return c; // already decided from the carrier's dashboard
        window.setTimeout(() => props.onTaskStatus(taskId, 'Completed'), 0);
        const manual = a.id.startsWith('manual-');
        const reyes = a.id === 'gb-mvr';
        const exception = a.id.startsWith('appetite-');
        const note = manual ? 'Approved. Reviewed against the product guidelines; no extra conditions.' : reyes ? 'Approved. Tomas Reyes limited to intrastate runs; MVR re-check at 6 months.' : exception ? 'Approved as an exception for this account. Fleet size reviewed at the first renewal.' : 'Approved for TX, OK, LA and AR. Mileage by state reported at 6 months.';
        w = { ...w, alerts: { ...(w.alerts || {}), [a.id]: { ...w.alerts![a.id], status: 'Carrier approved', by: product.carrierUnderwriter, at: clock(), note } } };
        w = {
          ...w,
          conditions: [
            ...(w.conditions || []),
            ...(reyes
              ? [
                  { id: 'c-reyes', type: 'Pre-bind' as const, text: "Insured's signed acknowledgement that Tomas Reyes is limited to intrastate runs", status: 'Open' as const, from: product.carrierUnderwriter },
                  { id: 'c-reyes-mvr', type: 'Post-bind' as const, text: 'MVR re-check for Tomas Reyes at 6 months', status: 'Open' as const, from: product.carrierUnderwriter }
                ]
              : exception || manual
              ? []
              : [{ id: 'c-states', type: 'Post-bind' as const, text: 'Mileage by state at 6 months, to confirm operations stay within TX, OK, LA and AR', status: 'Open' as const, from: product.carrierUnderwriter }])
          ]
        };
        return { ...c, ws: log(w, note.replace('Approved', 'Approved with conditions'), `${product.carrierUnderwriter} (${product.carrier})`) };
      });
      showToast(`${product.carrierUnderwriter} approved the referral with conditions.`);
    }, 30000);
  };

  const setTerms = (p: Product, patch: Partial<MarketTerms>) => setWS((w) => ({ ...w, terms: { ...(w.terms || {}), [p.id]: { ...termsFor(p), ...patch } } }));

  const generateQuote = (p: Product) => {
    const s = rated(p).sum;
    setWS((w) => {
      const list = w.quotes?.[p.id] || [];
      const version = list.length + 1;
      const t = termsFor(p);
      const valid = new Date(`${today}T00:00:00Z`); valid.setUTCDate(valid.getUTCDate() + 30);
      const quoteNo = `Q-${caseItem.id.replace('UW-', '')}-${({ 'gb-lha': 'GB', 'ns-fp': 'NS', 'hc-fs': 'HC' } as Record<string, string>)[p.id] || 'XX'}-${String(version).padStart(2, '0')}`;
      const entry: QuoteVersion = { version, quoteNo, total: s.total, premium: s.premium, at: `Dec ${today.slice(8, 10)}, ${clock()}`, validUntil: valid.toISOString().slice(0, 10), limits: t.limits, deductibles: t.deductibles, credits: t.credits || {}, commissionRate: s.commissionRate, feeTotal: s.fee };
      const next = { ...w, quotes: { ...(w.quotes || {}), [p.id]: [...list, entry] } };
      return log(addDoc(next, { kind: 'Quote proposal', file: `${quoteNo}.pdf`, size: '210 KB', pages: 5, internal: true }), `Generated ${p.name} quote ${quoteNo}: ${usd(s.total)}`);
    });
  };

  // The quotation as the broker receives it, from the terms set in Terms & forms (or from a saved version)
  const quotationFor = (p: Product, q?: QuoteVersion): QuotationData => {
    const base = termsFor(p);
    const t: MarketTerms = q ? { ...base, limits: q.limits, deductibles: q.deductibles, credits: q.credits, commission: q.commissionRate } : base;
    const lines = rateMarket(p.id, answers, t, activeVehicles);
    const sum = premiumSummary(p, lines, t);
    const withTria = premiumSummary(p, lines, { ...t, tria: true });
    const noTria = premiumSummary(p, lines, { ...t, tria: false });
    const exclForm = p.forms.find((f) => /named driver exclusion/i.test(f.title));
    const exclAny = (caseItem.acordDetails.drivers as any[]).some((d) => ws.driverDecisions?.[d.driverNumber]?.action === 'Exclude');
    const edition = (/(\d{4})\.(\d{2})/.exec(p.release) || []).slice(1);
    const ed = edition.length ? `${edition[1]}/${edition[0]}` : '';
    const printed = conditions.filter((c) => c.id !== 'c-sl' || !p.admitted);
    const pre = printed.filter((c) => c.type === 'Pre-bind').map((c) => c.text);
    const issued = q ? (() => { const d = new Date(`${q.validUntil}T00:00:00Z`); d.setUTCDate(d.getUTCDate() - 30); return d.toISOString().slice(0, 10); })() : today;
    const valid = q ? q.validUntil : (() => { const d = new Date(`${today}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 30); return d.toISOString().slice(0, 10); })();
    const expiry = (() => { const d = new Date(`${caseItem.insured.effectiveDate}T00:00:00Z`); d.setUTCFullYear(d.getUTCFullYear() + 1); return d.toISOString().slice(0, 10); })();
    return {
      draft: !q, quoteNo: q?.quoteNo || 'Draft, not yet issued', version: q?.version ?? (ws.quotes?.[p.id]?.length || 0) + 1,
      issued, effective: caseItem.insured.effectiveDate, expiration: expiry, validUntil: valid,
      mgu: MGU, underwriter: owner.name, underwriterTitle: owner.designation,
      carrier: p.carrier, rating: veridexRating(p.carrier), admitted: p.admitted, productName: p.name, release: p.release,
      insured: { name: caseItem.insured.name, address: caseItem.insured.address },
      broker: { agency: caseItem.broker.agency, producer: caseItem.broker.producerName, email: caseItem.broker.email, phone: (caseItem.broker as any).phone },
      coverages: sum.lines.map((l) => {
        const c = p.coverages.find((x) => x.code === l.code)!;
        return {
          name: c.name,
          limit: c.limitLabel ? c.limitLabel(t.limits[c.code]) : c.limitOptions[0] ? usd(t.limits[c.code]) : '',
          deductible: c.deductibleOptions[0] ? usd(t.deductibles[c.code]) : 'None',
          credit: l.credit, premium: l.adjusted
        };
      }),
      premium: sum.premium, fees: sum.fees.map((f) => ({ name: f.name, amount: f.amount })),
      tria: { selected: Boolean(t.tria), amount: withTria.tria }, slTax: sum.slTax, stamping: sum.stamping, total: sum.total,
      totalWithoutTria: noTria.total, totalWithTria: withTria.total,
      commissionRate: sum.commissionRate, minEarned: p.minEarned,
      pre: [...pre, ...(pre.some((x) => /TRIA/i.test(x)) ? [] : ['Signed and dated TRIA election or rejection form']), 'Signed and dated quote accepting the terms and conditions'],
      post: printed.filter((c) => c.type === 'Post-bind').map((c) => c.text),
      forms: [
        ...p.forms.filter((f) => f.mandatory || t.forms?.[f.id] || (f === exclForm && exclAny)).map((f) => ({ number: f.number, edition: ed, title: f.title })),
        ...(p.admitted ? [] : [{ number: 'TX SL Notice', edition: '', title: 'Texas surplus lines disclosure' }])
      ],
      locations: ((caseItem.acordDetails as any).garagingLocations || []).map((g: any) => ({ address: g.address, type: g.locationType, units: g.garagedUnits })),
      units: (activeVehicles as any[]).map((v) => ({ year: v.year, make: v.make, model: v.model, type: v.vehicleType, vin: v.vin, stated: v.statedAmount })),
      notOffered: shortsOf(p).map((s) => `${s.why}${(base.shortReasons?.[s.code] || '').trim() ? ': ' + base.shortReasons![s.code] : ''}`)
    };
  };

  // -------------------------------------------------------------------------
  // Section renderers
  // -------------------------------------------------------------------------
  const lockedNotice = (text: string) => (
    <div className="flex items-center gap-2 rounded-lg border border-[#EAE4DE] bg-[#FAF8F6] p-3 text-stone-600"><Lock className="w-4 h-4" />{text}</div>
  );

  const surplusLinesCondition = { id: 'c-sl', type: 'Pre-bind' as const, text: 'Texas surplus lines disclosure signed by the insured (commercial purchaser, non-admitted placement)', status: 'Open' as const, from: owner.name };
  const withPlacementConditions = (w: WS, ids: string[]): WS => {
    const needsSL = ids.some((id) => PRODUCTS.find((p) => p.id === id)?.admitted === false);
    return needsSL && !(w.conditions || []).some((c) => c.id === 'c-sl') ? { ...w, conditions: [...(w.conditions || []), surplusLinesCondition] } : w;
  };

  const renderMarkets = () => {
    if (!ready) return lockedNotice(accepted ? 'Clear the web review first.' : 'Accept the submission first.');
    const requested = [
      { code: 'AL', name: 'Auto liability', limit: '$1,000,000 CSL' },
      { code: 'APD', name: 'Physical damage', limit: `${usd(caseItem.insured.tiv)} stated` },
      { code: 'MTC', name: 'Motor truck cargo', limit: '$100,000' }
    ];
    const requestedPolicyLimit = 1000000;
    const selected = ws.markets ?? defaultMarkets;
    const ruleSets = Object.fromEntries(PRODUCTS.map((p) => [p.id, evaluateProduct(p, riskContext)])) as Record<string, Rule[]>;
    const fails = (p: Product) => ruleSets[p.id].filter((r) => r.result === 'Fails');
    const selectable = (p: Product) => p.coverages.length > 0;
    const lineOf = (p: Product) => p.line || 'Commercial auto';
    const lines = [...new Set(PRODUCTS.map(lineOf))];
    const carriers = [...new Set(PRODUCTS.map((p) => p.carrier))];

    const q = browse.query.trim().toLowerCase();
    const visible = PRODUCTS.filter((p) =>
      (!browse.line || lineOf(p) === browse.line) &&
      (!browse.carrier || p.carrier === browse.carrier) &&
      (!browse.placement || (browse.placement === 'Admitted') === p.admitted) &&
      (!q || `${p.name} ${p.carrier} ${p.release}`.toLowerCase().includes(q))
    );
    const recommended = recommendedProducts;
    const others = visible.filter((p) => !recommendedProducts.includes(p));
    const shownOthers = showAllOthers ? others : others.slice(0, 5);
    const filtersChanged = browse.query || browse.line !== 'Commercial auto' || browse.carrier || browse.placement;
    const picked = selected.map((id) => PRODUCTS.find((p) => p.id === id)!).filter(Boolean);

    const addMarket = (p: Product) => setWS((w) => log(withPlacementConditions({ ...w, markets: [...selected, p.id] }, [p.id]), `Added market: ${p.name}`));
    const toggle = (p: Product, on: boolean) => setWS((w) => ({ ...w, markets: on ? [...selected, p.id] : selected.filter((x) => x !== p.id) }));

    const coveredCount = (p: Product) => requested.filter((r) => p.coverages.some((c) => c.code === r.code)).length;
    const bindText = (p: Product) => (p.authority === 'Binding' ? 'we quote and bind' : `carrier binds (${p.carrierUnderwriter})`);
    // One line that says why a product is (or is not) a match
    const why = (p: Product) => {
      const rs = ruleSets[p.id];
      if (rs[0]?.key === 'class' && rs[0].result === 'Fails') return rs[0].note;
      const f = fails(p);
      if (f.length) return `Outside appetite: ${f.map((r) => `${r.label.toLowerCase()} ${r.actual}, product allows ${r.requirement}`).join('; ')}`;
      const refer = rs.find((r) => r.result === 'Refer');
      return [`${coveredCount(p)} of ${requested.length} requested coverages`, bindText(p), refer ? `needs carrier approval for ${refer.note?.split(' outside')[0]}` : ''].filter(Boolean).join(' · ');
    };
    const chips = (p: Product) => {
      const rs = ruleSets[p.id];
      const refer = rs.filter((r) => r.result === 'Refer').length;
      const need = rs.filter((r) => r.result === 'Needs data').length;
      return (
        <>
          {isNamed(p) && p.coverages.length > 0 && <Pill tone="blue">Requested by {firstName}</Pill>}
          {refer > 0 && <Pill tone="amber">Refer to carrier</Pill>}
          {need > 0 && <Pill tone="stone">{need} need data</Pill>}
        </>
      );
    };
    const resultIcon = (r: Rule['result']) =>
      r === 'Meets' ? <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0 text-emerald-700" /> : r === 'Fails' ? <X className="w-3.5 h-3.5 mt-0.5 shrink-0 text-red-700" /> : <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-700" />;

    const authorityRows = (p: Product) => {
      const premiumOk = caseItem.targetPremium <= owner.premiumLimit;
      const limitOk = requestedPolicyLimit <= p.policyLimitAuthority;
      return [
        { label: 'Who binds', value: p.authority === 'Binding' ? 'You quote and bind' : `Quote only. ${p.carrierUnderwriter} at ${p.carrier.split(' ')[0]} binds`, ok: true },
        { label: 'Policy limit', value: `Up to ${usd(p.policyLimitAuthority)} · requested ${usd(requestedPolicyLimit)}`, ok: limitOk },
        { label: 'Your premium authority', value: `${usd(owner.premiumLimit)} · target ${usd(caseItem.targetPremium)}`, ok: premiumOk },
        { label: 'Pricing room', value: `±${owner.userGuardrailPct}% per coverage · commission up to ${p.commission}%`, ok: true },
        { label: 'Goes to the carrier', value: p.authority === 'Binding' ? `${p.appetite?.maxMvrPoints != null ? `Driver over ${p.appetite.maxMvrPoints} MVR points, ` : ''}anything outside appetite` : 'Every bind request, and anything outside appetite', ok: true }
      ];
    };

    const productRow = (p: Product) => {
      const isOn = selected.includes(p.id);
      return (
        <li key={p.id} className={isOn ? 'bg-[#FDF4F0]' : ''}>
          <div className={`flex items-start gap-2.5 px-3 py-2.5 ${selectable(p) ? '' : 'opacity-70'}`}>
            <input type="checkbox" aria-label={`Quote ${p.name}`} className="accent-[#9A3412] mt-1" disabled={!selectable(p) || (ws.marketsConfirmed && !isOn)} checked={isOn} onChange={(e) => toggle(p, e.target.checked)} />
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-[#1E1B18]">{p.name} <span className="font-normal text-stone-500">· {p.carrier} · {p.admitted ? 'Admitted' : 'Non-admitted'}</span> <RatingBadge rating={veridexRating(p.carrier)} /></div>
              <div className={ruleSets[p.id].some((r) => r.result === 'Fails') ? 'text-stone-500' : 'text-stone-600'}>{why(p)}</div>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              {chips(p)}
              {(() => {
                const issues = isOn ? appetiteIssues(p) : [];
                if (!issues.length) return null;
                const sts = issues.map((x) => ws.alerts?.[x.id]?.status);
                if (sts.every((x) => x === 'Approved' || x === 'Carrier approved')) return <Pill tone="green">Approved</Pill>;
                if (sts.every((x) => x === 'With carrier' || x === 'With supervisor')) return <Pill tone="blue">Approval requested</Pill>;
                return <button type="button" className={btn} onClick={() => openApproval(issues.filter((x) => !['With carrier', 'With supervisor', 'Approved', 'Carrier approved'].includes(ws.alerts?.[x.id]?.status || '')))}>Refer</button>;
              })()}
              <button type="button" className="px-2.5 py-1 rounded border border-[#DCD4CC] bg-white font-semibold text-stone-700 hover:border-[#9A3412]" onClick={() => setDetailId(p.id)}>View details</button>
              {ws.marketsConfirmed && !isOn && selectable(p) && <button type="button" className={btn} onClick={() => addMarket(p)}>Add market</button>}
            </div>
          </div>
        </li>
      );
    };

    const rowHead = 'py-2.5 px-3 text-stone-500 font-semibold align-top w-40';
    const cell = 'py-2.5 px-3 align-top';
    const ruleKeys = [...new Set(picked.flatMap((p) => ruleSets[p.id].map((r) => r.key)))];
    const ruleLabel = (key: string) => picked.map((p) => ruleSets[p.id].find((r) => r.key === key)).find(Boolean)!.label;
    const field = 'rounded border border-[#DCD4CC] bg-white px-2.5 py-1.5';

    return (
      <div className="space-y-3">
        <CoverageCheckCard caseItem={caseItem} />
        <Card title="Markets" aside={ws.marketsConfirmed ? <Pill tone="green">{markets.length} markets confirmed</Pill> : <span className="text-[11px] text-stone-500">Commercial auto · {riskContext.states.join(', ')} · effective Jan 15, 2027</span>}>
          {named ? (
            <p className="mb-3 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-sky-900">{caseItem.broker.producerName} asked for {caseItem.requestedCarrier}. Its products are selected and listed first; add others to compare.</p>
          ) : (
            <p className="mb-3 text-stone-500">{caseItem.broker.producerName} didn't name a carrier, so products are ranked by fit with the risk.</p>
          )}

          <h4 className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1">Recommended ({recommended.length})</h4>
          {recommended.length ? (
            <ul className="rounded-lg border border-[#EAE4DE] divide-y divide-[#F0EBE6]">{recommended.map(productRow)}</ul>
          ) : (
            <p className="rounded-lg border border-dashed border-[#DCD4CC] px-3 py-3 text-stone-500">No product in the distributed list fits this risk. Look under Other markets.</p>
          )}

          <h4 className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mt-5 mb-2">Other markets ({PRODUCTS.length - recommended.length})</h4>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <input aria-label="Search products" value={browse.query} onChange={(e) => setBrowse({ ...browse, query: e.target.value })} placeholder="Search product, carrier or release" className={`${field} w-64`} />
            <select aria-label="Line of business" value={browse.line} onChange={(e) => setBrowse({ ...browse, line: e.target.value })} className={field}>
              <option value="">All lines of business</option>
              {lines.map((l) => <option key={l}>{l}</option>)}
            </select>
            <select aria-label="Carrier" value={browse.carrier} onChange={(e) => setBrowse({ ...browse, carrier: e.target.value })} className={field}>
              <option value="">All carriers</option>
              {carriers.map((c) => <option key={c}>{c}</option>)}
            </select>
            <select aria-label="Placement" value={browse.placement} onChange={(e) => setBrowse({ ...browse, placement: e.target.value })} className={field}>
              <option value="">Admitted and non-admitted</option>
              <option>Admitted</option>
              <option>Non-admitted</option>
            </select>
            {filtersChanged && <button type="button" onClick={() => setBrowse({ query: '', line: 'Commercial auto', carrier: '', placement: '' })} className="font-semibold text-[#9A3412] hover:underline">Reset</button>}
            <span className="ml-auto text-[11px] text-stone-400">{others.length} of {PRODUCTS.length - recommended.length} markets</span>
          </div>

          {others.length ? (
            <>
              <ul className="rounded-lg border border-[#EAE4DE] divide-y divide-[#F0EBE6]">{shownOthers.map(productRow)}</ul>
              {others.length > shownOthers.length && <button type="button" onClick={() => setShowAllOthers(true)} className="mt-1.5 font-semibold text-[#9A3412] hover:underline">Show {others.length - shownOthers.length} more</button>}
            </>
          ) : (
            <p className="rounded-lg border border-dashed border-[#DCD4CC] px-3 py-3 text-stone-500">No market matches these filters.</p>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#F0EBE6] pt-3">
            <span className="text-stone-600">{picked.length ? `${picked.length} selected: ${picked.map((p) => p.name).join(', ')}` : 'No market selected'}</span>
            <div className="flex items-center gap-2">
              <button type="button" className={btn} disabled={picked.length < 2} title={picked.length < 2 ? 'Select two or more markets to compare' : undefined} onClick={() => setCompareOpen(true)}>Compare</button>
              {!ws.marketsConfirmed && (
                <button
                  type="button"
                  className={primary}
                  disabled={selected.length === 0}
                  onClick={() => { setWS((w) => log(withPlacementConditions({ ...w, markets: selected, marketsConfirmed: true }, selected), `Confirmed markets: ${selected.map((id) => PRODUCTS.find((p) => p.id === id)!.name).join(', ')}`)); }}
                >
                  Confirm {selected.length} market{selected.length === 1 ? '' : 's'}
                </button>
              )}
            </div>
          </div>
        </Card>

        {detailId && (() => {
          const p = PRODUCTS.find((x) => x.id === detailId)!;
          const rs = ruleSets[p.id];
          const resultCell = (r: Rule) =>
            r.result === 'Meets' ? <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700"><CheckCircle2 className="w-3.5 h-3.5" />Meets</span>
            : r.result === 'Fails' ? <span className="inline-flex items-center gap-1.5 font-semibold text-red-700"><X className="w-3.5 h-3.5" />Outside appetite</span>
            : r.result === 'Refer' ? <span className="inline-flex items-center gap-1.5 font-semibold text-amber-800"><AlertTriangle className="w-3.5 h-3.5" />Refer to carrier</span>
            : <span className="inline-flex items-center gap-1.5 font-semibold text-stone-600"><Circle className="w-3 h-3" />To check</span>;
          return (
            <Modal title={p.name} onClose={() => setDetailId(null)} wide>
              <div className="space-y-5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-stone-600">
                  <span>{p.carrier}</span><span className="text-stone-300">|</span>
                  <span>{p.admitted ? 'Admitted' : 'Non-admitted'}</span><span className="text-stone-300">|</span>
                  <span className="font-mono text-[11px]">{p.release}</span>
                </div>

                <section>
                  <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                    <h4 className="text-sm font-bold text-[#1E1B18]">Appetite</h4>
                    <span className="text-stone-500">{rs.filter((r) => r.result === 'Meets').length} of {rs.length} rules met{rs.some((r) => r.result === 'Needs data') ? ` · ${rs.filter((r) => r.result === 'Needs data').length} still to check` : ''}</span>
                  </div>
                  <div className="overflow-x-auto rounded-lg border border-[#EAE4DE]">
                    <table className="w-full min-w-[560px] text-left border-collapse">
                      <thead><tr className="bg-[#F6F3EF] text-[10px] font-bold uppercase text-stone-500"><Th>Rule</Th><Th>This risk</Th><Th>Product allows</Th><Th>Result</Th></tr></thead>
                      <tbody className="divide-y divide-[#F0EBE6]">
                        {rs.map((r) => (
                          <tr key={r.key}>
                            <td className="py-2.5 px-3 font-semibold text-[#1E1B18]">{r.label}</td>
                            <td className="py-2.5 px-3">{r.actual}</td>
                            <td className="py-2.5 px-3">{r.requirement}</td>
                            <td className="py-2.5 px-3">{resultCell(r)}{r.note && <span className="block text-[11px] font-normal text-stone-500">{r.note}</span>}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section>
                  <h4 className="mb-2 text-sm font-bold text-[#1E1B18]">Your authority</h4>
                  {selectable(p) ? (
                    <div className="overflow-x-auto rounded-lg border border-[#EAE4DE]">
                      <table className="w-full min-w-[560px] text-left border-collapse">
                        <tbody className="divide-y divide-[#F0EBE6]">
                          {authorityRows(p).map((r) => (
                            <tr key={r.label}>
                              <td className="py-2.5 px-3 w-52 font-semibold text-[#1E1B18]">{r.label}</td>
                              <td className="py-2.5 px-3">{r.value}</td>
                              <td className="py-2.5 px-3 w-8">{r.ok ? <CheckCircle2 className="w-4 h-4 text-emerald-700" /> : <AlertTriangle className="w-4 h-4 text-amber-700" />}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : <p className="text-stone-500">This product has no coverage to quote for this risk.</p>}
                </section>
              </div>
              <div className="mt-5 flex justify-end gap-2 border-t border-[#F0EBE6] pt-3">
                <button type="button" className={btn} onClick={() => setDetailId(null)}>Close</button>
                {selectable(p) && (ws.marketsConfirmed
                  ? !selected.includes(p.id) && <button type="button" className={primary} onClick={() => { addMarket(p); setDetailId(null); }}>Add market</button>
                  : <button type="button" className={primary} onClick={() => { toggle(p, !selected.includes(p.id)); setDetailId(null); }}>{selected.includes(p.id) ? 'Remove from selection' : 'Select this market'}</button>)}
              </div>
            </Modal>
          );
        })()}

        {compareOpen && picked.length >= 2 && (
          <Modal title="Compare markets" onClose={() => setCompareOpen(false)} wide>
            <div className="overflow-x-auto rounded-lg border border-[#EAE4DE]">
              <table className="w-full min-w-[640px] text-left border-collapse">
                <thead>
                  <tr className="bg-[#F6F3EF]">
                    <th className="py-2 px-3 w-40" />
                    {picked.map((p) => (
                      <th key={p.id} className="py-2.5 px-3 align-top font-normal">
                        <span className="block text-sm font-bold text-[#1E1B18]">{p.name}</span>
                        <span className="block text-stone-600">{p.carrier}</span>
                        <span className="block font-mono text-[10px] text-stone-400">{p.release}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EBE6]">
                  <tr>
                    <td className={rowHead}>
                      <button type="button" onClick={() => setRulesOpen(!rulesOpen)} aria-expanded={rulesOpen} className="inline-flex items-center gap-1 hover:text-[#9A3412]">
                        Appetite<ChevronDown className={`w-3 h-3 transition-transform ${rulesOpen ? 'rotate-180' : ''}`} />
                      </button>
                    </td>
                    {picked.map((p) => <td key={p.id} className={cell}><div>{why(p)}</div><div className="flex flex-wrap gap-1 mt-1">{chips(p)}</div></td>)}
                  </tr>
                  {rulesOpen && ruleKeys.map((key) => (
                    <tr key={key} className="bg-[#FAF8F6]">
                      <td className={`${rowHead} font-normal pl-6`}>{ruleLabel(key)}</td>
                      {picked.map((p) => {
                        const r = ruleSets[p.id].find((x) => x.key === key);
                        return (
                          <td key={p.id} className={cell}>
                            {r ? (
                              <span className="flex items-start gap-1.5">{resultIcon(r.result)}
                                <span>{r.actual}<span className="block text-stone-500">Product: {r.requirement}{r.note ? ` · ${r.note}` : ''}</span></span>
                              </span>
                            ) : <span className="text-stone-300">—</span>}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                  <tr>
                    <td className={rowHead}>Financial strength</td>
                    {picked.map((p) => <td key={p.id} className={cell}><RatingBadge rating={veridexRating(p.carrier)} /></td>)}
                  </tr>
                  {requested.map((r) => (
                    <tr key={r.code}>
                      <td className={rowHead}>{r.name}<span className="block font-normal text-stone-400">{r.limit}</span></td>
                      {picked.map((p) => {
                        const cov = p.coverages.find((c) => c.code === r.code);
                        return (
                          <td key={p.id} className={cell}>
                            {cov ? <span className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />{cov.mandatory ? 'Included' : 'Optional'}</span> : <span className="flex items-center gap-1.5 text-amber-800"><AlertTriangle className="w-3.5 h-3.5" />Not offered</span>}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                  <tr>
                    <td className={rowHead}>Authority</td>
                    {picked.map((p) => (
                      <td key={p.id} className={cell}>
                        <div>{p.authority === 'Binding' ? 'You quote and bind' : 'Quote only, carrier binds'}</div>
                        <div className="text-stone-500">Policy limit up to {usd(p.policyLimitAuthority)}</div>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className={rowHead}>Placement</td>
                    {picked.map((p) => (
                      <td key={p.id} className={cell}>
                        <div>{p.admitted ? 'Admitted' : 'Non-admitted'}</div>
                        <div className="text-stone-500">{p.commission}% commission{p.admitted ? '' : ' · surplus lines disclosure before bind'}</div>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className={rowHead}>Still needed</td>
                    {picked.map((p) => {
                      const dd = dataReadiness(p);
                      return (
                        <td key={p.id} className={cell}>
                          <div>{dd.total} questions · {dd.submission} answered from the submission</div>
                          <div className="text-stone-500">{[dd.checks ? `${dd.checks} third-party check${dd.checks > 1 ? 's' : ''}` : '', dd.broker ? `${dd.broker} from the broker` : ''].filter(Boolean).join(' · ') || 'Nothing further'}</div>
                        </td>
                      );
                    })}
                  </tr>
                </tbody>
              </table>
            </div>
          </Modal>
        )}
        {props.externalCoverage}
      </div>
    );
  };

  const renderRequirements = () => {
    if (!ws.marketsConfirmed) return lockedNotice('Confirm markets first. The products decide what has to be filled in and which checks to run.');
    const target = reqFilter === 'all' ? markets : markets.filter((p) => p.id === reqFilter);
    const keys = new Set(target.flatMap((p) => p.questions));
    const fieldsAll = QUESTIONS.filter((q) => keys.has(q.key));
    const checkOf = (q: (typeof QUESTIONS)[number]) => (q.check ? CHECKS.find((c) => c.id === q.check) : undefined);
    const isReady = (q: (typeof QUESTIONS)[number]) => answerOf(q.key).status === 'Answered' && (!q.check || Boolean(checks[q.check]));
    const readyOf = (list: typeof QUESTIONS) => list.filter(isReady).length;
    const shown = reqOnlyOpen ? fieldsAll.filter((q) => !isReady(q)) : fieldsAll;
    const groups = [...new Set(QUESTIONS.map((q) => q.group))];
    const neededNow = neededChecks.filter((c) => target.some((p) => p.questions.some((k) => QUESTIONS.find((q) => q.key === k)?.check === c.id)));
    const pendingNow = neededNow.filter((c) => !checks[c.id]);
    const openBroker = fieldsAll.filter((q) => answerOf(q.key).status === 'Needs answer');
    const signature = `Thanks,\n${owner.name}\n${owner.designation} | ${MGU}`;
    const askLine = (q: (typeof QUESTIONS)[number]) => `- ${q.ask || `${q.label}${q.options ? ` (${q.options.join(' / ')})` : ''}`}`;
    const emailFor = (list: (typeof QUESTIONS)) => composeFor('general', `Hi ${firstName},\n\nTo finish quoting Red River Freight Lines I still need:\n\n${list.map(askLine).join('\n')}\n\n${signature}`);
    const fieldActions = 'p-1.5 rounded border border-[#DCD4CC] bg-white text-stone-600 hover:border-[#9A3412] hover:text-[#9A3412]';
    const commit = (q: (typeof QUESTIONS)[number], value: string, reason?: string) => {
      setAnswer(q.key, value, 'Underwriter', reason);
      setReqDraft((d) => { const n = { ...d }; delete n[q.key]; return n; });
    };

    const control = (q: (typeof QUESTIONS)[number]) => {
      const a = answerOf(q.key);
      const draft = reqDraft[q.key];
      const value = draft ? draft.value : a.value;
      const locked = a.status === 'Awaiting check' || a.status === 'Conflict';
      const cls = 'rounded border border-[#DCD4CC] bg-white px-2.5 py-1.5 w-full max-w-xs disabled:bg-[#F6F3EF] disabled:text-stone-400';
      const onChange = (v: string) => {
        if (a.status === 'Needs answer' && q.type !== 'number') commit(q, v);
        else setReqDraft((d) => ({ ...d, [q.key]: { value: v, reason: d[q.key]?.reason || '' } }));
      };
      if (q.type === 'number') return <input aria-label={q.label} type="number" disabled={locked} value={value} onChange={(e) => onChange(e.target.value)} className={cls} />;
      const options = q.type === 'yesno' ? ['Yes', 'No'] : q.options || [];
      return (
        <select aria-label={q.label} disabled={locked} value={value} onChange={(e) => onChange(e.target.value)} className={cls}>
          <option value="">{a.status === 'Awaiting check' ? 'Not run yet' : 'Select…'}</option>
          {options.map((o) => <option key={o}>{o}</option>)}
        </select>
      );
    };

    const fieldRow = (q: (typeof QUESTIONS)[number]) => {
      const a = answerOf(q.key);
      const c = checkOf(q);
      const ran = c ? Boolean(checks[c.id]) : false;
      const draft = reqDraft[q.key];
      const changed = Boolean(draft) && draft!.value !== a.value;
      const needsReason = changed && a.status === 'Answered';
      const open = !isReady(q);
      const tags = markets.filter((p) => p.questions.includes(q.key)).map((p) => p.name);
      return (
        <div key={q.key} className={`grid grid-cols-1 md:grid-cols-[220px_minmax(0,1fr)_auto] gap-x-4 gap-y-1.5 px-3 py-3 ${open ? 'bg-amber-50/40' : ''}`}>
          <div>
            <div className="font-semibold text-[#1E1B18]">{q.label}</div>
            {reqFilter === 'all' && tags.length > 0 && <div className="text-[11px] text-stone-400">{tags.join(' · ')}</div>}
          </div>
          <div className="min-w-0 space-y-1.5">
            {control(q)}
            {a.status === 'Answered' && (
              <div className="flex items-center gap-1.5 text-[11px] text-stone-500"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />{a.source}{a.detail ? ` · ${a.detail}` : ''}{c && !ran && <span className="text-amber-800"> · not verified yet</span>}</div>
            )}
            {a.status === 'Needs answer' && (
              <div className="text-[11px] text-amber-900"><span className="inline-flex items-center gap-1.5"><AlertTriangle className="w-3.5 h-3.5" />Needs answer · {q.prefillFrom || q.source}</span>{a.detail && <span className="block text-stone-600">{a.detail}</span>}</div>
            )}
            {a.status === 'Awaiting check' && (
              <div className="flex items-center gap-1.5 text-[11px] text-stone-500"><Circle className="w-3 h-3" />Not run · {c?.source}{a.value ? ` · application says "${a.value}"` : ''}</div>
            )}
            {a.status === 'Conflict' && (
              <div className="space-y-1.5">
                <div className="flex items-start gap-1.5 text-amber-900"><AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" /><span><span className="font-semibold">Application says {a.value}.</span> {a.detail}</span></div>
                <input aria-label="Reason" placeholder="Reason for your choice" value={notes[q.key] || ''} onChange={(e) => setNotes((n) => ({ ...n, [q.key]: e.target.value }))} className="w-full max-w-md rounded border border-[#DCD4CC] bg-white px-2 py-1" />
                <div className="flex flex-wrap gap-1.5">
                  <button type="button" className={btn} disabled={!notes[q.key]?.trim()} onClick={() => setAnswer(q.key, 'Yes', 'FMCSA', notes[q.key])}>Use FMCSA: Yes</button>
                  <button type="button" className={btn} disabled={!notes[q.key]?.trim()} onClick={() => setAnswer(q.key, 'No', 'ACORD 125', notes[q.key])}>Keep application: No</button>
                </div>
                {ws.crashExplained && <div className="text-[11px] text-stone-600">Broker replied with an explanation and a police report. Review it in Underwriting.</div>}
              </div>
            )}
            {changed && (
              <div className="flex flex-wrap items-center gap-1.5">
                {needsReason && <input aria-label={`Reason for changing ${q.label}`} placeholder="Reason for the change" value={draft!.reason} onChange={(e) => setReqDraft((d) => ({ ...d, [q.key]: { ...d[q.key], reason: e.target.value } }))} className="w-64 rounded border border-[#DCD4CC] bg-white px-2 py-1" />}
                <button type="button" className={primary} disabled={needsReason && !draft!.reason.trim()} onClick={() => commit(q, draft!.value, needsReason ? draft!.reason.trim() : undefined)}>Save</button>
                <button type="button" className={btn} onClick={() => setReqDraft((d) => { const n = { ...d }; delete n[q.key]; return n; })}>Cancel</button>
              </div>
            )}
          </div>
          <div className="flex items-start gap-1.5 md:justify-end">
            {c && (ran
              ? <button type="button" className={`${fieldActions} inline-flex items-center gap-1 px-2.5 font-semibold`} onClick={() => setResultId(c.id)}><FileText className="w-3.5 h-3.5" />View result</button>
              : <button type="button" className={`${fieldActions} inline-flex items-center gap-1 px-2.5 font-semibold`} title={`${c.source}: ${c.name}`} onClick={() => setRunIds([c.id])}><Search className="w-3.5 h-3.5" />{c.api.provider.split(' ')[0]} · run</button>)}
            {(a.status === 'Needs answer' || a.status === 'Conflict') && (
              <>
                {(() => { const it = (ws.brokerItems || []).find((b) => b.id === `bi-q-${q.key}` && (b.status === 'Draft' || b.status === 'Asked')); return it && a.status !== 'Conflict' ? <Pill tone={it.status === 'Asked' ? 'blue' : 'stone'}>{it.status === 'Asked' ? 'Asked' : 'In request'}</Pill> : <button type="button" aria-label={`Ask ${firstName} about ${q.label}`} title={a.status === 'Conflict' ? 'Email broker' : 'Add to broker request'} className={fieldActions} onClick={() => (a.status === 'Conflict' ? composeFor('crash') : addItems([{ id: `bi-q-${q.key}`, key: q.key, label: q.ask || q.label, kind: 'Question' }]))}><Mail className="w-3.5 h-3.5" /></button>; })()}
                <button type="button" aria-label={`Create task for ${q.label}`} title="Create task" className={fieldActions} onClick={() => setTaskDraft({ title: `Get ${q.label.toLowerCase()} from ${caseItem.broker.producerName}`, kind: 'Task', due: plusDays(1), priority: 'Medium', note: '' })}><ClipboardList className="w-3.5 h-3.5" /></button>
              </>
            )}
          </div>
        </div>
      );
    };

    const losses5 = `${completedYears} of 5 completed years`;
    return (
      <div className="space-y-3">
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_330px] gap-3 items-start">
      <div className="space-y-3 min-w-0">
        <Card title="Third-party checks" aside={<span className="text-stone-500">{neededChecks.filter((c) => checks[c.id]).length} of {neededChecks.length} run</span>}>
          <ul className="divide-y divide-[#F0EBE6] rounded-lg border border-[#EAE4DE]">
            {neededChecks.map((c) => {
              const ran = checks[c.id];
              const fills = QUESTIONS.filter((q) => q.check === c.id && needed.has(q.key)).map((q) => q.label);
              return (
                <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5">
                  <div className="min-w-0">
                    <div className="font-semibold text-[#1E1B18]">{c.api.provider} <span className="font-normal text-stone-500">· {c.api.product}</span></div>
                    <div className="text-stone-600">{c.reason}</div>
                    <div className="text-[11px] text-stone-500">Fills: {fills.join(', ') || '—'} · {c.cost ? usd(c.cost) : 'no charge'} · {c.api.turnaround}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    {ran ? <><Pill tone="green">Run {ran}</Pill><button type="button" className={btn} onClick={() => setResultId(c.id)}>View result</button></> : <button type="button" className={primary} onClick={() => setRunIds([c.id])}><Search className="inline w-3.5 h-3.5 mr-1 -mt-0.5" />Review and run</button>}
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>

        {caseItem.lineCode === 'AUTOB' && (
          <DotRadiusCard
            caseItem={caseItem}
            updateCase={updateCase}
            fmcsaDone={neededChecks.some((c) => c.id === 'fmcsa') ? Boolean(checks.fmcsa) : undefined}
            onRadius={(miles, source) => setWS((w) => ({ ...w, answers: { ...(w.answers || {}), radius: { value: radiusBand(miles), source: `${source} · ${miles} mi` } } }))}
          />
        )}

        <Card
          title="Requirements"
          aside={
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-stone-600">{readyOf(fieldsAll)} of {fieldsAll.length} ready</span>
              <label className="flex items-center gap-1.5 text-stone-600"><input type="checkbox" className="accent-[#9A3412]" checked={reqOnlyOpen} onChange={(e) => setReqOnlyOpen(e.target.checked)} />Show only open</label>
              {pendingNow.length > 0 && <button type="button" className={btn} onClick={() => setRunIds(pendingNow.map((c) => c.id))}><Search className="inline w-3.5 h-3.5 mr-1 -mt-0.5" />Run {pendingNow.length} check{pendingNow.length > 1 ? 's' : ''} · {pendingNow.reduce((n, c) => n + c.cost, 0) ? usd(pendingNow.reduce((n, c) => n + c.cost, 0)) : 'free'}</button>}
            </div>
          }
        >
          <div className="mb-3 flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Product">
            {[{ id: 'all', name: 'All products', list: fieldsAll }, ...markets.map((p) => ({ id: p.id, name: p.name, list: QUESTIONS.filter((q) => p.questions.includes(q.key)) }))].map((t) => {
              const list = t.id === 'all' ? QUESTIONS.filter((q) => needed.has(q.key)) : t.list;
              return (
                <button key={t.id} type="button" role="tab" aria-selected={reqFilter === t.id} onClick={() => setReqFilter(t.id)} className={`px-2.5 py-1 rounded-full border ${reqFilter === t.id ? 'border-[#9A3412] bg-[#FDF4F0] text-[#9A3412] font-semibold' : 'border-[#EAE4DE] text-stone-600 hover:border-[#DCD4CC]'}`}>
                  {t.name} <span className="text-[11px] font-normal text-stone-500">{readyOf(list)} of {list.length}</span>
                </button>
              );
            })}
          </div>

          {groups.map((g) => {
            const rows = shown.filter((q) => q.group === g);
            if (!rows.length) return null;
            return (
              <section key={g} className="mb-4">
                <h4 className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1">{g}</h4>
                <div className="rounded-lg border border-[#EAE4DE] divide-y divide-[#F0EBE6]">{rows.map(fieldRow)}</div>
              </section>
            );
          })}
          {shown.length === 0 && <p className="rounded-lg border border-dashed border-[#DCD4CC] px-3 py-3 text-stone-500">Nothing open for {reqFilter === 'all' ? 'these products' : target[0]?.name}.</p>}

          <section>
            <h4 className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1">Schedules and documents</h4>
            <div className="rounded-lg border border-[#EAE4DE] divide-y divide-[#F0EBE6]">
              {[
                { label: 'Loss runs', value: losses5, ok: completedYears >= 5, action: completedYears >= 5 ? undefined : ws.lossRequested ? <Pill tone="blue">Requested from broker</Pill> : <button type="button" className={btn} onClick={() => composeFor('loss-runs')}>Request from broker</button> }
              ].map((r) => (
                <div key={r.label} className="flex flex-wrap items-center justify-between gap-3 px-3 py-3">
                  <div className="flex items-start gap-2">{r.ok ? <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 text-emerald-700" /> : <AlertTriangle className="w-3.5 h-3.5 mt-0.5 text-amber-700" />}<span><span className="font-semibold text-[#1E1B18]">{r.label}</span> <span className="text-stone-600">· {r.value}</span></span></div>
                  {r.action}
                </div>
              ))}
            </div>
          </section>
        </Card>


      </div>
      <aside aria-label="Broker requests" className="xl:sticky xl:top-0">
        {(() => {
          const items = ws.brokerItems || [];
          const toSend = items.filter((b) => b.status === 'Draft');
          const waiting = items.filter((b) => b.status === 'Asked');
          const done = items.filter((b) => b.status === 'Answered' || b.status === 'Waived');
          const entries = (ws.inbox || []).filter((e) => e.lines.some((l) => l.status === 'New'));
          const tab = brokerTab || (entries.length ? 'replies' : waiting.length && !toSend.length ? 'waiting' : 'send');
          const openNotQueued = openBroker.filter((q) => !items.some((b) => b.id === `bi-q-${q.key}` && (b.status === 'Draft' || b.status === 'Asked')));
          const tabBtn = (k: 'send' | 'waiting' | 'replies', label: string, n: number) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setBrokerTab(k)} className={`flex-1 px-2 py-1.5 border-b-2 ${tab === k ? 'border-[#9A3412] font-semibold text-[#9A3412]' : 'border-transparent text-stone-500 hover:text-stone-800'}`}>
              {label}{n > 0 && <span className={`ml-1 rounded-full px-1.5 text-[10px] font-bold ${k === 'replies' ? 'bg-amber-500 text-white' : 'bg-[#F0EBE6] text-stone-600'}`}>{n}</span>}
            </button>
          );
          return (
            <Card title={`Ask ${firstName}`} aside={<span className="text-stone-500">{caseItem.broker.agency.split(' ')[0]}</span>}>
              <p className="mb-2 text-stone-500">Queue what you need, send it as one email, then review the answers here.</p>
              <div role="tablist" aria-label="Broker requests" className="mb-3 flex border-b border-[#EAE4DE]">
                {tabBtn('send', 'To send', toSend.length)}{tabBtn('waiting', 'Waiting', waiting.length)}{tabBtn('replies', 'Replies', entries.reduce((n, e) => n + e.lines.filter((l) => l.status === 'New').length, 0))}
              </div>

              {tab === 'send' && (
                <div className="space-y-2">
                  {toSend.length === 0 && <div className="rounded-lg border border-dashed border-[#DCD4CC] px-3 py-3 text-stone-500">Nothing queued. Use the envelope beside a field, or add your own below.</div>}
                  <ul className="divide-y divide-[#F0EBE6] rounded-lg border border-[#EAE4DE]">
                    {toSend.map((b) => (
                      <li key={b.id} className="flex items-start justify-between gap-2 px-3 py-2">
                        <span>{b.label}{b.rejectedNote ? <span className="block text-amber-800">You asked again: {b.rejectedNote}</span> : null}<span className="block text-[11px] text-stone-400">{b.kind}</span></span>
                        <button type="button" aria-label={`Remove ${b.label}`} className="p-1 text-stone-400 hover:text-red-700" onClick={() => dropItem(b.id)}><X className="w-3.5 h-3.5" /></button>
                      </li>
                    ))}
                  </ul>
                  {openNotQueued.length > 0 && <button type="button" className="text-[11px] text-[#9A3412] underline" onClick={() => addItems(openNotQueued.map((q) => ({ id: `bi-q-${q.key}`, key: q.key, label: q.ask || q.label, kind: 'Question' as const })))}>Add the {openNotQueued.length} open field{openNotQueued.length > 1 ? 's' : ''}</button>}
                  <form className="space-y-1.5" onSubmit={(ev) => { ev.preventDefault(); const t = reqItemText.trim(); if (!t) return; addItems([{ id: `bi-c-${Date.now()}`, label: t, kind: reqItemKind }]); setReqItemText(''); }}>
                    <input aria-label="Ask the broker" value={reqItemText} onChange={(ev) => setReqItemText(ev.target.value)} placeholder="Add a question or a document" className="w-full rounded border border-[#DCD4CC] px-2 py-1.5" />
                    <div className="flex items-center gap-1.5">
                      <select aria-label="Type of request" value={reqItemKind} onChange={(ev) => setReqItemKind(ev.target.value as 'Question' | 'Document')} className="rounded border border-[#DCD4CC] bg-white px-2 py-1"><option>Question</option><option>Document</option></select>
                      <button type="submit" className={btn} disabled={!reqItemText.trim()}>Add to list</button>
                    </div>
                  </form>
                  <button type="button" className={`${primary} w-full`} disabled={toSend.length === 0} onClick={() => composeFor('request')}><Mail className="inline w-3.5 h-3.5 mr-1 -mt-0.5" />Review and send {toSend.length || ''} item{toSend.length === 1 ? '' : 's'}</button>
                </div>
              )}

              {tab === 'waiting' && (
                <div className="space-y-2">
                  {waiting.length === 0 && <div className="rounded-lg border border-dashed border-[#DCD4CC] px-3 py-3 text-stone-500">Nothing is waiting on the broker.</div>}
                  <ul className="divide-y divide-[#F0EBE6] rounded-lg border border-[#EAE4DE]">
                    {waiting.map((b) => (
                      <li key={b.id} className="flex items-start justify-between gap-2 px-3 py-2">
                        <span>{b.label}<span className="block text-[11px] text-stone-400">Asked {b.askedAt}</span></span>
                        <button type="button" className="shrink-0 text-[11px] text-stone-500 underline" onClick={() => patchItem(b.id, { status: 'Waived' }, `Waived "${b.label}"`)}>Waive</button>
                      </li>
                    ))}
                  </ul>
                  {done.length > 0 && (
                    <div>
                      <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-stone-400">Closed</div>
                      <ul className="space-y-1">{done.map((b) => <li key={b.id} className="flex items-center justify-between gap-2 text-stone-500"><span className={b.status === 'Waived' ? 'line-through' : ''}>{b.label}</span><Pill tone={b.status === 'Answered' ? 'green' : 'stone'}>{b.status}</Pill></li>)}</ul>
                    </div>
                  )}
                </div>
              )}

              {tab === 'replies' && (
                <div className="space-y-3">
                  {entries.length === 0 && <div className="rounded-lg border border-dashed border-[#DCD4CC] px-3 py-3 text-stone-500">No replies to review.</div>}
                  {entries.map((e) => (
                    <div key={e.id} className="rounded-lg border border-[#EAE4DE]">
                      <div className="border-b border-[#EAE4DE] bg-[#FAF8F6] px-3 py-1.5 text-[11px] text-stone-500">{caseItem.broker.producerName} replied at {e.at}</div>
                      <ul className="divide-y divide-[#F0EBE6]">
                        {e.lines.map((l) => (
                          <li key={l.id} className="space-y-1.5 px-3 py-2.5">
                            <div className="font-semibold text-[#1E1B18]">{l.label}</div>
                            <div className="text-stone-600">{l.value || l.doc || l.note}{l.value && l.doc ? ` · ${l.doc}` : ''}</div>
                            {l.status === 'New' ? (
                              <div className="space-y-1.5">
                                {(l.value || l.doc) && <input aria-label={`Why reject ${l.label}`} placeholder="If rejecting, say why" value={notes[`rej-${l.id}`] || ''} onChange={(ev) => setNotes((n) => ({ ...n, [`rej-${l.id}`]: ev.target.value }))} className="w-full rounded border border-[#DCD4CC] px-2 py-1" />}
                                <div className="flex gap-1.5">
                                  <button type="button" className={primary} onClick={() => acceptLine(e.id, l)}>{l.value || l.doc ? 'Accept' : 'Noted'}</button>
                                  {(l.value || l.doc) && <button type="button" className={btn} onClick={() => rejectLine(e.id, l)}>Reject and ask again</button>}
                                </div>
                              </div>
                            ) : <Pill tone={l.status === 'Accepted' ? 'green' : 'stone'}>{l.status}</Pill>}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          );
        })()}
      </aside>
      </div>
        {runIds && (() => {
          const list = runIds.map((id) => CHECKS.find((x) => x.id === id)!);
          const activeDrivers = (caseItem.acordDetails.drivers as any[]).filter((d) => !excludedDrivers.has(driverLabel(d)));
          const cost = (c: (typeof CHECKS)[number]) => (c.id === 'mvr' ? activeDrivers.length * 14.5 : c.cost);
          const payload = (c: (typeof CHECKS)[number]) =>
            c.id === 'mvr'
              ? { account: 'RIDGELINE-MGU-0417', purpose: 'insurance underwriting (DPPA permissible use)', drivers: activeDrivers.map((d) => ({ firstName: d.firstName, lastName: d.lastName, dob: d.dateOfBirth, licenseNumber: d.licenseNumber || '(missing)', state: d.licenseState || 'TX' })) }
              : c.id === 'fmcsa'
              ? { usdot: String(caseItem.insured.usDOTNumber || '').replace(/\D/g, ''), include: ['authority', 'safetyRating', 'basics', 'crashes24m', 'oosRates'] }
              : { legalName: caseItem.insured.name, fein: caseItem.insured.fein, address: caseItem.insured.address, match: 'identity and years in business' };
          return (
            <Modal title={list.length === 1 ? `Run ${list[0].api.provider}` : `Run ${list.length} checks`} onClose={() => setRunIds(null)} wide>
              <div className="space-y-4">
                {list.map((c) => (
                  <section key={c.id} className="rounded-lg border border-[#EAE4DE]">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE4DE] bg-[#FAF8F6] px-3 py-2">
                      <div><div className="font-semibold text-[#1E1B18]">{c.api.provider} · {c.api.product}</div><div className="text-[11px] text-stone-500">{c.scope}{c.id === 'mvr' ? ` (${activeDrivers.length} after exclusions)` : ''} · {c.api.turnaround}</div></div>
                      <div className="font-semibold">{cost(c) ? usd(cost(c)) : 'No charge'}</div>
                    </div>
                    <div className="space-y-2 px-3 py-3">
                      <div className="flex flex-wrap items-center gap-2"><span className="rounded bg-[#1E1B18] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">{c.api.method}</span><code className="break-all text-[11px] text-stone-700">{c.api.endpoint}</code></div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">What we send</div>
                      <pre className="max-h-48 overflow-auto rounded bg-[#1E1B18] p-3 text-[11px] leading-snug text-[#F4EFE9]">{JSON.stringify(payload(c), null, 2)}</pre>
                      <div className="text-stone-600"><span className="font-semibold">What comes back:</span> {c.api.returns}</div>
                      {c.id === 'mvr' && activeDrivers.some((d) => !d.licenseNumber) && <div className="text-amber-800">Darnell Brooks has no licence number on the driver schedule, so that record will come back unmatched.</div>}
                    </div>
                  </section>
                ))}
                <div className="flex items-center justify-between gap-3">
                  <span className="text-stone-600">Total {usd(list.reduce((n, c) => n + cost(c), 0))}, billed to the MGU account.</span>
                  <span className="flex gap-2"><button type="button" className={btn} onClick={() => setRunIds(null)}>Cancel</button><button type="button" className={primary} onClick={() => { runChecks(list.map((c) => c.id)); setRunIds(null); }}>Send request{list.length > 1 ? 's' : ''}</button></span>
                </div>
              </div>
            </Modal>
          );
        })()}

      </div>
    );
  };

  const downloadFile = (file: string) => {
    const url = URL.createObjectURL(dummyPdf(buildDummyDoc({ file }, caseItem)));
    const link = document.createElement('a');
    link.href = url;
    link.download = file;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  /** The broker and underwriter emails about the accident. */
  const accidentTrail = () => {
    const trail = caseItem.messages.filter((m: any) => m.topic === 'accident');
    return (
      <div className="space-y-2 rounded-lg border border-[#EAE4DE] bg-[#FAF8F6] p-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold text-[#1E1B18]">Emails about the accident ({trail.length})</span>
          <button type="button" className={trail.length ? btn : primary} onClick={() => composeFor('crash')}><Mail className="inline w-3.5 h-3.5 mr-1 -mt-0.5" />{trail.length ? 'Follow up by email' : 'Email broker'}</button>
        </div>
        {trail.length > 0 && (
          <ol aria-label="Accident email trail" className="max-h-80 space-y-1.5 overflow-auto">
            {trail.map((m: any) => (
              <li key={m.id} className={`rounded-lg border p-2.5 ${m.sender === 'Broker' ? 'border-sky-200 bg-sky-50' : 'border-[#EAE4DE] bg-white'}`}>
                <div className="flex flex-wrap justify-between gap-1 text-[11px] text-stone-500">
                  <span><b className="text-stone-800">{m.author}</b> to {m.sender === 'Broker' ? owner.name : m.to || caseItem.broker.email}</span>
                  <span>{m.timestamp}</span>
                </div>
                <div className="text-[11px] font-semibold text-stone-700">{m.subject}</div>
                <p className="mt-1 whitespace-pre-line leading-relaxed text-stone-700">{m.text}</p>
                {m.attachment && String(m.attachment).split(', ').map((file) => (
                  <div key={file} className="mt-1.5 flex flex-wrap items-center gap-2 rounded-lg border border-[#EAE4DE] bg-white px-2 py-1.5">
                    <FileText className="w-3.5 h-3.5 text-[#9A3412]" />
                    <span className="min-w-0 flex-1 truncate font-semibold">{file}</span>
                    {(ws.docs || []).some((d) => d.file === file) && <span className="text-[10px] font-semibold text-emerald-700">Saved to Documents</span>}
                    <button type="button" className={btn} onClick={() => props.onPreviewDocument({ kind: 'Police report', file, size: '520 KB' })}>Preview</button>
                    <button type="button" className={btn} aria-label={`Download ${file}`} onClick={() => downloadFile(file)}>Download</button>
                  </div>
                ))}
              </li>
            ))}
          </ol>
        )}
        {!ws.crashExplained && trail.length > 0 && <p className="text-[11px] text-amber-800">Waiting for the broker's explanation.</p>}
      </div>
    );
  };

  const renderUnderwriting = () => {
    if (!ws.marketsConfirmed) return lockedNotice('Confirm markets first.');
    const statusPill = (s: AlertState['status']) =>
      s === 'Open' ? <Pill tone="amber">Open</Pill> : s === 'Declined' ? <Pill tone="red">Declined</Pill> : s === 'With carrier' || s === 'With supervisor' ? <Pill tone="blue">{s}</Pill> : <Pill tone="green">{s}</Pill>;
    const marketAlerts = (id: string) => alerts.filter((a) => !a.market || a.market === id);
    const verdictOf = (id: string): { tone: 'green' | 'amber' | 'blue' | 'stone'; label: string } => {
      const list = marketAlerts(id);
      const open = list.filter((a) => ['Open', 'Declined'].includes(alertState(a.id).status));
      const waiting = list.filter((a) => ['With carrier', 'With supervisor'].includes(alertState(a.id).status));
      if (open.length) return { tone: 'amber', label: `${open.length} to resolve` };
      if (waiting.length) return { tone: 'blue', label: `Waiting on ${waiting.length}` };
      return { tone: 'green', label: 'Clear to quote' };
    };
    const draftFromFindings = () => {
      const parts: string[] = [];
      parts.push(`${caseItem.insured.name}: ${caseItem.insured.yearsInBusiness} years in business, ${riskContext.powerUnits} power units, operating in ${riskContext.states.join(', ')}. Requested ${usd(requestedLimitForNote)} auto liability.`);
      const lr = lossTotals.premium ? Math.round((lossTotals.incurred / lossTotals.premium) * 100) : 0;
      parts.push(`Loss history: ${completedYears} completed years, ${usd(lossTotals.incurred)} incurred against ${usd(lossTotals.premium)} premium (${lr}% loss ratio).`);
      if (checks.fmcsa) parts.push(`FMCSA ${FMCSA_RESULT.safetyRating} safety rating; tow-away crash ${FMCSA_RESULT.crashes[0].date} not disclosed on the application.`);
      if (checks.mvr) parts.push('MVRs run on all drivers; Tomas Reyes carries 5 points.');
      const decided = [
        ...(caseItem.acordDetails.drivers as any[]).filter((d) => ws.driverDecisions?.[d.driverNumber]).map((d) => `${driverLabel(d)} ${ws.driverDecisions![d.driverNumber].action === 'Exclude' ? 'excluded' : `restricted (${ws.driverDecisions![d.driverNumber].restriction})`}: ${ws.driverDecisions![d.driverNumber].reason}`),
        ...(vehicles as any[]).filter((v) => ws.vehicleDecisions?.[v.vehicleNumber]).map((v) => `${vehicleLabel(v)} ${ws.vehicleDecisions![v.vehicleNumber].action === 'Exclude' ? 'excluded' : `restricted (${ws.vehicleDecisions![v.vehicleNumber].restriction})`}: ${ws.vehicleDecisions![v.vehicleNumber].reason}`)
      ];
      if (decided.length) parts.push(`Risk shaped: ${decided.join('; ')}.`);
      alerts.forEach((a) => {
        const st = alertState(a.id);
        const where = a.market ? ` (${PRODUCTS.find((p) => p.id === a.market)?.name})` : '';
        parts.push(`${a.text}${where}: ${st.status === 'Open' ? 'still open' : `${st.status.toLowerCase()}${st.by ? ` by ${st.by}` : ''}${st.note ? `, ${st.note}` : ''}`}.`);
      });
      if (conditions.length) parts.push(`Conditions: ${conditions.map((c) => `${c.type.toLowerCase()} ${c.text.charAt(0).toLowerCase()}${c.text.slice(1)}`).join('; ')}.`);
      setEvaluationDraft(parts.join('\n'));
    };
    const requestedLimitForNote = 1000000;
    const packetItems = ['Submission summary', ...(checks.mvr ? ['MVR report'] : []), ...(checks.fmcsa ? ['FMCSA snapshot'] : [])];
    return (
      <div className="space-y-3">
        {(() => {
          const drivers = caseItem.acordDetails.drivers as any[];
          const decOf = (kind: 'driver' | 'vehicle', id: number): Decision | undefined => ((kind === 'driver' ? ws.driverDecisions : ws.vehicleDecisions) || {})[id];
          const decisionCell = (kind: 'driver' | 'vehicle', id: number, label: string) => {
            const d = decOf(kind, id);
            return d ? (
              <div className="flex flex-wrap items-center gap-2">
                <Pill tone={d.action === 'Exclude' ? 'amber' : 'blue'}>{d.action === 'Exclude' ? 'Excluded' : 'Restricted'}</Pill>
                <span className="text-stone-600">{d.action === 'Restrict' ? `${d.restriction}. ` : ''}{d.reason}</span>
                <button type="button" className="text-stone-500 underline" onClick={() => setDecision(kind, id, label, null)}>Undo</button>
              </div>
            ) : <button type="button" className={btn} onClick={() => { setDecideFor({ kind, id }); setDecDraft({ action: 'Exclude', reason: '', restriction: '' }); }}>Decide</button>;
          };
          const editor = (kind: 'driver' | 'vehicle', id: number, label: string, cols: number) =>
            decideFor?.kind === kind && decideFor.id === id ? (
              <tr className="bg-[#FAF8F6]">
                <td colSpan={cols} className="px-3 py-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <select aria-label="Decision" value={decDraft.action} onChange={(ev) => setDecDraft((d) => ({ ...d, action: ev.target.value as 'Exclude' | 'Restrict' }))} className="rounded border border-[#DCD4CC] bg-white px-2 py-1"><option value="Exclude">{kind === 'driver' ? 'Exclude this driver' : 'Exclude from cover'}</option><option value="Restrict">Restrict</option></select>
                    {decDraft.action === 'Restrict' && <input aria-label="Restriction" placeholder={kind === 'driver' ? 'e.g. intrastate runs only' : 'e.g. no hazmat loads'} value={decDraft.restriction} onChange={(ev) => setDecDraft((d) => ({ ...d, restriction: ev.target.value }))} className="w-56 rounded border border-[#DCD4CC] bg-white px-2 py-1" />}
                    <input aria-label="Reason" placeholder="Reason" value={decDraft.reason} onChange={(ev) => setDecDraft((d) => ({ ...d, reason: ev.target.value }))} className="flex-1 min-w-[220px] rounded border border-[#DCD4CC] bg-white px-2 py-1" />
                    <button type="button" className={primary} disabled={!decDraft.reason.trim() || (decDraft.action === 'Restrict' && !decDraft.restriction.trim())} onClick={() => { setDecision(kind, id, label, { action: decDraft.action, reason: decDraft.reason.trim(), restriction: decDraft.action === 'Restrict' ? decDraft.restriction.trim() : undefined }); setDecideFor(null); }}>Save</button>
                    <button type="button" className={btn} onClick={() => setDecideFor(null)}>Cancel</button>
                  </div>
                  <div className="mt-1.5 text-[11px] text-stone-500">Adds a pre-bind condition and a signed form to the broker request. {kind === 'driver' && decDraft.action === 'Exclude' ? 'The driver no longer counts toward the MVR points used for referral and rating.' : kind === 'vehicle' && decDraft.action === 'Exclude' ? 'The unit drops out of the stated value and premium.' : ''}</div>
                </td>
              </tr>
            ) : null;
          return (
            <Card title="Drivers and vehicles" aside={<div className="flex items-center gap-1.5">{checks.mvr && <button type="button" className={btn} onClick={() => setResultId('mvr')}>MVR results</button>}<button type="button" className={btn} onClick={() => jumpTo('general')}>View schedules</button></div>}>
              <h4 className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1">Drivers · {drivers.filter((d) => decOf('driver', d.driverNumber)?.action !== 'Exclude').length} of {drivers.length} on the policy</h4>
              <div className="overflow-x-auto rounded-lg border border-[#EAE4DE] mb-4">
                <table className="w-full min-w-[720px] text-left border-collapse">
                  <thead><tr className="bg-[#F6F3EF] text-[10px] font-bold uppercase text-stone-500"><Th>Driver</Th><Th>Licence</Th><Th>Experience</Th><Th>MVR points</Th><Th>Decision</Th></tr></thead>
                  <tbody className="divide-y divide-[#F0EBE6]">
                    {drivers.map((d) => {
                      const m = checks.mvr ? MVR_RESULTS.find((x) => x.driver === driverLabel(d)) : undefined;
                      return (
                        <React.Fragment key={d.driverNumber}>
                          <tr className={decOf('driver', d.driverNumber)?.action === 'Exclude' ? 'bg-stone-50 text-stone-500' : ''}>
                            <td className="py-2 px-3 font-semibold">{driverLabel(d)}<div className="text-[11px] font-normal text-stone-500">{d.driverStatus}</div></td>
                            <td className="py-2 px-3 font-mono text-[11px]">{d.licenseNumber} · {d.licenseClass}</td>
                            <td className="py-2 px-3">{d.yearsOfExperience} yrs</td>
                            <td className="py-2 px-3">{m ? <span className={m.points > 3 ? 'font-semibold text-amber-800' : ''}>{m.points}{m.points ? ` · ${m.violations}` : ''}</span> : <span className="text-stone-400">Not run</span>}</td>
                            <td className="py-2 px-3">{decisionCell('driver', d.driverNumber, driverLabel(d))}</td>
                          </tr>
                          {editor('driver', d.driverNumber, driverLabel(d), 5)}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <h4 className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1">Vehicles · {activeVehicles.length} of {vehicles.length} on the policy · {usd(activeTiv)} stated value</h4>
              <div className="overflow-x-auto rounded-lg border border-[#EAE4DE]">
                <table className="w-full min-w-[720px] text-left border-collapse">
                  <thead><tr className="bg-[#F6F3EF] text-[10px] font-bold uppercase text-stone-500"><Th>Unit</Th><Th>Type</Th><Th>VIN</Th><Th right>Stated value</Th><Th>Decision</Th></tr></thead>
                  <tbody className="divide-y divide-[#F0EBE6]">
                    {vehicles.map((v: any) => (
                      <React.Fragment key={v.vehicleNumber}>
                        <tr className={decOf('vehicle', v.vehicleNumber)?.action === 'Exclude' ? 'bg-stone-50 text-stone-500' : ''}>
                          <td className="py-2 px-3 font-semibold">{vehicleLabel(v)}</td><td className="py-2 px-3">{v.vehicleType}</td><td className="py-2 px-3 font-mono text-[11px]">{v.vin}</td><td className="py-2 px-3 text-right">{usd(v.statedAmount)}</td>
                          <td className="py-2 px-3">{decisionCell('vehicle', v.vehicleNumber, vehicleLabel(v))}</td>
                        </tr>
                        {editor('vehicle', v.vehicleNumber, vehicleLabel(v), 5)}
                      </React.Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          );
        })()}
        <Card title="Eligibility by market" aside={openAlerts.length ? <Pill tone="amber">{openAlerts.length} open</Pill> : <Pill tone="green">All cleared</Pill>}>
          <div className="overflow-x-auto rounded-lg border border-[#EAE4DE]">
            <table className="w-full text-left border-collapse">
              <thead><tr className="bg-[#F6F3EF] text-[10px] font-bold uppercase text-stone-500"><Th>Market</Th><Th>Appetite and referrals</Th><Th right>Premium</Th><Th>Verdict</Th></tr></thead>
              <tbody className="divide-y divide-[#F0EBE6]">
                {markets.map((p) => {
                  const v = verdictOf(p.id);
                  const list = marketAlerts(p.id).filter((a) => a.market === p.id);
                  return (
                    <tr key={p.id}>
                      <td className="py-2 px-3 align-top"><div className="font-semibold">{p.name}</div><div className="text-[11px] text-stone-500">{p.carrier}</div></td>
                      <td className="py-2 px-3 align-top text-stone-700">{list.length ? list.map((a) => <div key={a.id}>{a.text}</div>) : 'Within appetite, no referral'}</td>
                      <td className="py-2 px-3 text-right align-top">{ratingReady ? usd(rated(p).sum.premium) : <span className="text-stone-400">Not rated</span>}</td>
                      <td className="py-2 px-3 align-top"><Pill tone={v.tone}>{v.label}</Pill></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        <Card title={`Your authority · ${owner.name}`}>
          <div className="overflow-x-auto rounded-lg border border-[#EAE4DE]">
            <table className="w-full text-left border-collapse">
              <thead><tr className="bg-[#F6F3EF] text-[10px] font-bold uppercase text-stone-500"><Th>Check</Th><Th>Your limit</Th><Th>This risk</Th><Th>Result</Th></tr></thead>
              <tbody className="divide-y divide-[#F0EBE6]">
                {authorityChecks.map((c) => (
                  <tr key={c.key}>
                    <td className="py-2 px-3">{c.label}</td><td className="py-2 px-3 text-stone-600">{c.limit}</td><td className="py-2 px-3">{c.actual}</td>
                    <td className="py-2 px-3">{c.ok === null ? <span className="text-stone-400">Waiting for rating</span> : c.ok ? <Pill tone="green">Within</Pill> : <Pill tone="amber">Refer to {owner.seniorName}</Pill>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card title="Referrals and approvals">
          {alerts.length === 0 && <div className="text-stone-500">Nothing to refer on current data.{pendingChecks.length ? ' Third-party checks are still outstanding.' : ''}</div>}
          {alerts.length > 0 && (
          <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead><tr className="bg-[#F6F3EF] text-[10px] font-bold uppercase text-stone-500"><Th>Referral</Th><Th>Type</Th><Th>Market</Th><Th>Goes to</Th><Th>Status</Th><Th>Sent / decision</Th><Th>Action</Th></tr></thead>
            <tbody className="divide-y divide-[#F0EBE6]">
            {alerts.map((a) => {
              const st = alertState(a.id);
              const product = a.market ? PRODUCTS.find((p) => p.id === a.market) : null;
              const task = st.taskId ? props.tasks.find((t) => t.id === st.taskId) : null;
              const toName = a.route === 'carrier' ? product?.carrierUnderwriter : a.route === 'supervisor' ? owner.seniorName : owner.name;
              const inFlight = st.status === 'With carrier' || st.status === 'With supervisor';
              const approveBlock = (a.id === 'loss-years' && !ws.lossRequested) || (a.id === 'crash' && !ws.crashExplained);
              const approveWhy = a.id === 'loss-years' && !ws.lossRequested ? 'Request the missing loss runs first' : a.id === 'crash' && !ws.crashExplained ? "Wait for the broker's explanation" : undefined;
              const declineBlock = a.id === 'crash' && !ws.crashExplained;
              return (
                <React.Fragment key={a.id}>
                <tr className="align-top">
                  <td className="py-2.5 px-3 max-w-[280px]"><div className="font-semibold text-[#1E1B18]">{a.text}</div><div className="text-[11px] text-stone-600">{a.detail}</div></td>
                  <td className="py-2.5 px-3 whitespace-nowrap text-stone-600">{a.kind}</td>
                  <td className="py-2.5 px-3 text-stone-600">{product ? product.name : 'All markets'}</td>
                  <td className="py-2.5 px-3 text-stone-600">{a.route === 'self' ? 'Me (case owner)' : (inFlight && st.to) || toName || '-'}{a.route === 'carrier' && product ? <div className="text-[11px] text-stone-400">{product.carrier}</div> : null}</td>
                  <td className="py-2.5 px-3 whitespace-nowrap">{statusPill(st.status)}</td>
                  <td className="py-2.5 px-3 text-[11px] text-stone-600 max-w-[240px]">
                    {inFlight && <>Sent {st.at}{st.taskId ? ` as task ${st.taskId}${task ? ` (${task.status.toLowerCase()})` : ''}` : ''} to {st.to || toName}. They decide from their dashboard and you are notified here.</>}
                    {!inFlight && st.status !== 'Open' && st.note && <>{st.by ? `${st.by}: ` : ''}{st.note}</>}
                    {st.status === 'Open' && st.by && st.note && <span className={st.decided === 'returned' ? 'text-amber-800' : 'text-red-700'}>{st.by} {st.decided === 'returned' ? 'sent this back' : 'declined'}: {st.note}</span>}
                  </td>
                  <td className="py-2.5 px-3 min-w-[190px]">
                    {st.status === 'Open' && (
                      <div className="space-y-1.5">
                        {a.route !== 'self' && <div className="text-[11px] text-stone-500">Packet: {packetItems.join(', ')}, and your note.</div>}
                        <div className="flex flex-wrap items-center gap-1.5">
                          {a.route !== 'self' && <button type="button" className={primary} onClick={() => { setNotes((n) => n); openApproval([{ ...a }]); }}>Refer</button>}
                          {a.route === 'self' && <button type="button" className={primary} disabled={approveBlock} title={approveWhy} onClick={() => setRationale({ id: a.id, kind: 'approve' })}>Approve</button>}
                          {(a.id === 'crash' || a.id === 'loss-years') && (
                            <button type="button" className="rounded-lg border border-red-300 bg-white px-3 py-1.5 font-semibold text-red-700 hover:bg-red-50 disabled:opacity-40 disabled:cursor-not-allowed" disabled={declineBlock} title={declineBlock ? "Wait for the broker's explanation" : undefined} onClick={() => setRationale({ id: a.id, kind: 'decline' })}>Decline</button>
                          )}
                          {a.id === 'loss-years' && !ws.lossRequested && <button type="button" className={btn} onClick={() => composeFor('loss-runs')}><Mail className="inline w-3.5 h-3.5 mr-1 -mt-0.5" />Request loss runs</button>}
                        </div>
                      </div>
                    )}
                  </td>
                </tr>
                {(a.id === 'crash' || st.status === 'Declined') && (
                  <tr><td colSpan={7} className="px-3 pb-3 space-y-2">
                    {a.id === 'crash' && accidentTrail()}
                    {st.status === 'Declined' && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 p-2 text-[11px] text-red-800">
                        <span>Quoting stays blocked until this is approved.</span>
                        <button type="button" className={btn} onClick={() => setAlert(a.id, { status: 'Open' }, `Reopened "${a.text}"`)}>Review again</button>
                      </div>
                    )}
                  </td></tr>
                )}
                </React.Fragment>
              );
            })}
            </tbody>
          </table>
          </div>
          )}
        </Card>

        <Card title="File note" aside={ws.evaluation ? <Pill tone="green">Saved</Pill> : <span className="text-stone-500">Required before quotes</span>}>
          <textarea
            aria-label="File note"
            rows={5}
            value={evaluationDraft}
            onChange={(e) => setEvaluationDraft(e.target.value)}
            placeholder="Your assessment of the risk and why you are quoting it on these terms"
            className="w-full rounded-lg border border-[#DCD4CC] p-2 leading-relaxed"
          />
          <div className="mt-2 flex justify-end gap-1.5">
            <button type="button" className={btn} onClick={draftFromFindings}>Draft from findings</button>
            <button type="button" className={primary} disabled={!evaluationDraft.trim() || evaluationDraft === ws.evaluation} onClick={() => setWS((w) => log({ ...w, evaluation: evaluationDraft.trim() }, 'Saved file note'))}>Save</button>
          </div>
        </Card>

        <Card title={`Conditions and subjectivities${conditions.length ? ` · ${conditions.length}` : ''}`} aside={<button type="button" className={btn} onClick={() => setAddingCondition((v) => !v)}>{addingCondition ? 'Close' : 'Add condition'}</button>}>
          {conditions.length === 0 && <div className="text-stone-500">None yet.</div>}
          <ul className="divide-y divide-[#F0EBE6]">
            {conditions.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span><Pill tone={c.type === 'Pre-bind' ? 'amber' : 'stone'}>{c.type}</Pill> <span className="ml-1">{c.text}</span> <span className="text-[11px] text-stone-400">· {c.from}</span></span>
                {c.status === 'Received' && <Pill tone="green">Received</Pill>}
              </li>
            ))}
          </ul>
          {addingCondition && (
            <form
              className="mt-2 flex flex-wrap items-center gap-1.5"
              onSubmit={(e) => {
                e.preventDefault();
                if (!newCondition.text.trim()) return;
                setWS((w) => log({ ...w, conditions: [...(w.conditions || []), { id: `c-${Date.now()}`, type: newCondition.type, text: newCondition.text.trim(), status: 'Open', from: owner.name }] }, `Added ${newCondition.type.toLowerCase()} condition: ${newCondition.text.trim()}`));
                setNewCondition((n) => ({ ...n, text: '' }));
                setAddingCondition(false);
              }}
            >
              <select aria-label="Condition type" value={newCondition.type} onChange={(e) => setNewCondition((n) => ({ ...n, type: e.target.value as Condition['type'] }))} className="rounded border border-[#DCD4CC] px-2 py-1"><option>Pre-bind</option><option>Post-bind</option></select>
              <input aria-label="Condition" value={newCondition.text} onChange={(e) => setNewCondition((n) => ({ ...n, text: e.target.value }))} placeholder="e.g. Dashcam program evidence within 30 days" className="flex-1 min-w-[240px] rounded border border-[#DCD4CC] px-2 py-1" />
              <button type="submit" className={btn}>Add</button>
            </form>
          )}
        </Card>
        <RiskScorecard
          caseItem={caseItem}
          updateCase={updateCase}
          facts={{
            yearsInBusiness: Number(caseItem.insured.yearsInBusiness) || undefined,
            maxMvrPoints: answers.maxMvrPoints ? Number(answers.maxMvrPoints) : undefined
          }}
        />
      </div>
    );
  };

  const askedCoverages = [
    { code: 'AL', name: 'Auto liability', limit: 1000000, text: '$1,000,000 CSL' },
    { code: 'APD', name: 'Physical damage', limit: 0, text: 'Stated value' },
    { code: 'MTC', name: 'Motor truck cargo', limit: 100000, text: '$100,000' }
  ];
  const shortsOf = (p: Product): { code: string; name: string; why: string }[] =>
    askedCoverages.flatMap((a) => {
      const c = p.coverages.find((x) => x.code === a.code);
      if (!c) return [{ code: a.code, name: a.name, why: `not offering ${a.name.toLowerCase()} (asked ${a.text})` }];
      if (a.limit && termsFor(p).limits[a.code] < a.limit) return [{ code: a.code, name: a.name, why: `quoting ${a.name.toLowerCase()} below the ${a.text} asked` }];
      return [];
    });

  const applyAll = (from: Product, code: string, field: 'limits' | 'deductibles', value: number) => {
    const others = markets.filter((m) => m.id !== from.id);
    const fits = (m: Product) => { const c = m.coverages.find((x) => x.code === code); return Boolean(c && (field === 'limits' ? c.limitOptions : c.deductibleOptions).includes(value)); };
    const skipped = others.filter((m) => !fits(m)).map((m) => m.name);
    setWS((w) => {
      const terms = { ...(w.terms || {}) };
      others.filter(fits).forEach((m) => { const mt = w.terms?.[m.id] || termsFor(m); terms[m.id] = { ...mt, [field]: { ...mt[field], [code]: value } }; });
      return log({ ...w, terms }, `Applied ${code} ${field === 'limits' ? 'limit' : 'deductible'} ${usd(value)} to ${others.filter(fits).map((m) => m.name).join(', ') || 'no other market'}`);
    });
    showToast(skipped.length ? `Applied. Skipped ${skipped.join(', ')}: that option is not offered.` : 'Applied to the other markets.');
  };

  const renderTerms = () => {
    if (!ws.marketsConfirmed) return lockedNotice('Confirm markets first.');
    const p = markets.find((m) => m.id === termsTab) || markets[0];
    const t = termsFor(p);
    const sel = 'rounded border border-[#DCD4CC] px-2 py-1 bg-white';
    const live = ratingReady ? rated(p).sum : null;
    const latest = (ws.quotes?.[p.id] || []).slice(-1)[0];
    const maxCredit = Math.max(0, ...Object.values(t.credits || {}).map((v) => Math.abs(v as number)));
    const changes = latest ? [
      ...p.coverages.flatMap((c) => [
        ...(c.limitOptions[0] && t.limits[c.code] !== latest.limits[c.code] ? [`${c.name} limit ${usd(latest.limits[c.code])} to ${usd(t.limits[c.code])}`] : []),
        ...(c.deductibleOptions[0] && t.deductibles[c.code] !== latest.deductibles[c.code] ? [`${c.name} deductible ${usd(latest.deductibles[c.code])} to ${usd(t.deductibles[c.code])}`] : []),
        ...((t.credits?.[c.code] || 0) !== (latest.credits?.[c.code] || 0) ? [`${c.name} credit or debit ${latest.credits?.[c.code] || 0}% to ${t.credits?.[c.code] || 0}%`] : [])
      ])
    ] : [];
    const exclForm = p.forms.find((f) => /named driver exclusion/i.test(f.title));
    const exclNames = (caseItem.acordDetails.drivers as any[]).filter((d) => ws.driverDecisions?.[d.driverNumber]?.action === 'Exclude').map(driverLabel);
    const decisions = [
      ...(caseItem.acordDetails.drivers as any[]).filter((d) => ws.driverDecisions?.[d.driverNumber] && !(exclForm && ws.driverDecisions[d.driverNumber].action === 'Exclude')).map((d) => ({ id: `d${d.driverNumber}`, text: `${ws.driverDecisions![d.driverNumber].action === 'Exclude' ? 'Named driver exclusion' : 'Driver restriction endorsement'} · ${driverLabel(d)}` })),
      ...(vehicles as any[]).filter((v) => ws.vehicleDecisions?.[v.vehicleNumber]).map((v) => ({ id: `v${v.vehicleNumber}`, text: `${ws.vehicleDecisions![v.vehicleNumber].action === 'Exclude' ? 'Unit not covered' : 'Unit restriction endorsement'} · ${vehicleLabel(v)}` }))
    ];
    const printed = conditions.filter((c) => c.id !== 'c-sl' || !p.admitted);
    const shorts = shortsOf(p);
    const applyBtn = (code: string, field: 'limits' | 'deductibles', value: number) => markets.length > 1 ? <button type="button" title="Apply to the other markets" className="ml-1 text-[11px] text-stone-500 underline" onClick={() => applyAll(p, code, field, value)}>all</button> : null;
    return (
      <div className="space-y-3">
        {markets.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Market">
            {markets.map((m) => {
              const n = shortsOf(m).filter((s) => !(termsFor(m).shortReasons?.[s.code] || '').trim()).length;
              return (
                <button key={m.id} type="button" role="tab" aria-selected={m.id === p.id} onClick={() => setTermsTab(m.id)} className={`px-3 py-1.5 rounded-full border ${m.id === p.id ? 'border-[#9A3412] bg-[#FDF4F0] text-[#9A3412] font-semibold' : 'border-[#EAE4DE] text-stone-600 hover:border-[#9A3412]'}`}>
                  {m.name} <span className="text-[11px] font-normal text-stone-500">{m.carrier}</span>{n > 0 && <span className="ml-1.5 rounded-full bg-amber-500 px-1.5 text-[10px] font-bold text-white">{n}</span>}
                </button>
              );
            })}
          </div>
        )}

        <Card title={`${p.name} · ${p.carrier}`} aside={<span className="text-stone-500">{p.admitted ? 'Admitted' : 'Non-admitted'} · {p.release}</span>}>
          <dl className="grid grid-cols-2 lg:grid-cols-4 gap-2 mb-4">
            {[
              { label: 'Premium', value: live ? usd(live.premium) : 'Not rated yet', sub: live ? (live.premium > owner.premiumLimit ? `Above your ${usd(owner.premiumLimit)} limit, needs ${owner.seniorName}` : `Within your ${usd(owner.premiumLimit)} limit`) : 'Needs the requirements first', warn: Boolean(live && live.premium > owner.premiumLimit) },
              { label: 'Cost to the insured', value: live ? usd(live.total) : '—', sub: live ? `${usd(live.fee)} fees${live.slTax + live.stamping ? ` · ${usd(live.slTax + live.stamping)} tax` : ''}` : '' },
              { label: 'Your discretion', value: `${maxCredit}% of ±${owner.userGuardrailPct}%`, sub: 'Largest credit or debit used', warn: maxCredit >= owner.userGuardrailPct },
              { label: 'Broker commission', value: `${t.commission ?? p.commission}%`, sub: `Agreement allows up to ${p.commission}%` }
            ].map((f) => (
              <div key={f.label} className={`rounded-lg border px-2.5 py-2 ${f.warn ? 'border-amber-300 bg-amber-50' : 'border-[#F0EBE6] bg-[#FAF8F6]'}`}>
                <dt className="text-[10px] font-bold uppercase tracking-wider text-stone-400">{f.label}</dt>
                <dd className="font-bold text-[#1E1B18]">{f.value}</dd>
                <dd className="text-[11px] text-stone-500">{f.sub}</dd>
              </div>
            ))}
          </dl>
          {changes.length > 0 && <div className="mb-4 rounded-lg border border-sky-200 bg-sky-50 p-2.5 text-sky-900"><span className="font-semibold">Changes since v{latest!.version}:</span> {changes.join('; ')}{live ? `. Premium ${live.premium >= latest!.premium ? 'up' : 'down'} ${usd(Math.abs(live.premium - latest!.premium))}.` : ''}</div>}

          <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-5">
            <div>
              <h4 className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1">Coverages</h4>
              <div className="overflow-x-auto rounded-lg border border-[#EAE4DE]">
                <table className="w-full min-w-[640px] text-left border-collapse">
                  <thead><tr className="bg-[#F6F3EF] text-[10px] font-bold uppercase text-stone-500"><Th>Coverage</Th><Th>Asked</Th><Th>Limit</Th><Th>Deductible</Th><th className="py-2 px-3" title={`Your range ±${owner.userGuardrailPct}%`}>Credit / debit</th><Th right>Premium</Th></tr></thead>
                  <tbody className="divide-y divide-[#F0EBE6]">
                    {askedCoverages.filter((a) => !p.coverages.some((c) => c.code === a.code)).map((a) => (
                      <tr key={a.code} className="bg-amber-50/60 align-top">
                        <td className="py-2 px-3 font-semibold">{a.name}</td><td className="py-2 px-3 text-stone-600">{a.text}</td>
                        <td className="py-2 px-3" colSpan={4}>
                          <div className="font-semibold text-amber-900">Not offered</div>
                          <input aria-label={`Reason for not offering ${a.name}`} value={t.shortReasons?.[a.code] || ''} onChange={(e) => setTerms(p, { shortReasons: { ...(t.shortReasons || {}), [a.code]: e.target.value } })} placeholder="Reason, e.g. insured can place cargo separately" className="mt-1 w-full rounded border border-[#DCD4CC] bg-white px-2 py-1" />
                        </td>
                      </tr>
                    ))}
                    {p.coverages.map((c) => {
                      const ask = askedCoverages.find((a) => a.code === c.code);
                      const line = live?.lines.find((l) => l.code === c.code);
                      const short = shorts.find((s) => s.code === c.code);
                      const credit = t.credits?.[c.code] ?? 0;
                      return (
                        <React.Fragment key={c.code}>
                          <tr className="align-top">
                            <td className="py-2 px-3 font-semibold">{c.name}</td>
                            <td className="py-2 px-3 text-stone-600">{ask?.text || '—'}</td>
                            <td className="py-2 px-3 whitespace-nowrap">
                              {c.limitOptions[0]
                                ? <><select aria-label={`${c.name} limit`} value={t.limits[c.code]} onChange={(e) => setTerms(p, { limits: { ...t.limits, [c.code]: Number(e.target.value) } })} className={sel}>{c.limitOptions.map((o) => <option key={o} value={o}>{c.limitLabel ? c.limitLabel(o) : usd(o)}</option>)}</select>{applyBtn(c.code, 'limits', t.limits[c.code])}</>
                                : <span>{c.limitLabel?.(0) || 'Stated value'}</span>}
                            </td>
                            <td className="py-2 px-3 whitespace-nowrap">
                              {c.deductibleOptions[0]
                                ? <><select aria-label={`${c.name} deductible`} value={t.deductibles[c.code]} onChange={(e) => setTerms(p, { deductibles: { ...t.deductibles, [c.code]: Number(e.target.value) } })} className={sel}>{c.deductibleOptions.map((o) => <option key={o} value={o}>{usd(o)}</option>)}</select>{applyBtn(c.code, 'deductibles', t.deductibles[c.code])}</>
                                : <span className="text-stone-400">None</span>}
                            </td>
                            <td className="py-2 px-3">
                              <span className="flex items-center gap-1">
                                <input type="number" aria-label={`${c.name} credit or debit percent`} min={-owner.userGuardrailPct} max={owner.userGuardrailPct} step={1} value={credit} onChange={(e) => { const v = Math.max(-owner.userGuardrailPct, Math.min(owner.userGuardrailPct, Number(e.target.value) || 0)); setTerms(p, { credits: { ...(t.credits || {}), [c.code]: v } }); }} className="w-14 rounded border border-[#DCD4CC] px-1.5 py-1 text-right" />%
                              </span>
                            </td>
                            <td className="py-2 px-3 text-right font-semibold">{line ? usd(line.adjusted) : '—'}</td>
                          </tr>
                          {short && c.limitOptions[0] && (
                            <tr className="bg-amber-50/60"><td colSpan={6} className="px-3 pb-2"><div className="text-amber-900 mb-1">Below what was asked.</div><input aria-label={`Reason for ${short.why}`} value={t.shortReasons?.[c.code] || ''} onChange={(e) => setTerms(p, { shortReasons: { ...(t.shortReasons || {}), [c.code]: e.target.value } })} placeholder="Reason" className="w-full rounded border border-[#DCD4CC] bg-white px-2 py-1" /></td></tr>
                          )}
                          {credit !== 0 && (
                            <tr><td colSpan={6} className="px-3 pb-2"><input aria-label={`Reason for ${c.name} credit or debit`} value={t.creditReasons?.[c.code] || ''} onChange={(e) => setTerms(p, { creditReasons: { ...(t.creditReasons || {}), [c.code]: e.target.value } })} placeholder={`Reason for the ${credit > 0 ? 'debit' : 'credit'} on ${c.name.toLowerCase()}`} className="w-full rounded border border-[#DCD4CC] px-2 py-1" /></td></tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <h4 className="mt-4 text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1">Forms and endorsements</h4>
              <ul className="space-y-1">
                {decisions.map((d) => <li key={d.id} className="flex items-start gap-2"><input type="checkbox" className="mt-0.5 accent-[#9A3412]" checked disabled readOnly /><span>{d.text} <span className="text-stone-400">· added by your decision on the Requirements page</span></span></li>)}
                {!p.admitted && <li className="flex items-start gap-2"><input type="checkbox" className="mt-0.5 accent-[#9A3412]" checked disabled readOnly /><span>Texas surplus lines disclosure <span className="text-stone-400">· non-admitted placement</span></span></li>}
                {p.forms.map((f) => (
                  <li key={f.id}>
                    <label className="flex items-start gap-2">
                      <input type="checkbox" className="mt-0.5 accent-[#9A3412]" disabled={f.mandatory || (f === exclForm && exclNames.length > 0)} checked={Boolean(t.forms[f.id]) || (f === exclForm && exclNames.length > 0)} onChange={(e) => setTerms(p, { forms: { ...t.forms, [f.id]: e.target.checked } })} />
                      <span><span className="font-mono text-[11px]">{f.number}</span> {f.title}<span className="text-stone-400"> · {f === exclForm && exclNames.length ? `added by your exclusion of ${exclNames.join(', ')}` : f.mandatory ? 'mandatory for this product' : 'optional'}</span></span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h4 className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1">Will print on the quote</h4>
              <ul className="rounded-lg border border-[#EAE4DE] divide-y divide-[#F0EBE6] mb-1">
                {printed.length === 0 && <li className="px-3 py-2 text-stone-500">No conditions yet.</li>}
                {printed.map((c) => <li key={c.id} className="px-3 py-2"><Pill tone={c.type === 'Pre-bind' ? 'amber' : 'stone'}>{c.type}</Pill> <span className="ml-1">{c.text}</span></li>)}
              </ul>
              <button type="button" className="text-[11px] text-stone-500 underline" onClick={() => setSection('underwriting')}>Edit conditions in Underwriting</button>

              <h4 className="mt-4 text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1">Commission</h4>
              <div className="flex flex-wrap items-center gap-2">
                <input type="number" aria-label="Commission percent" min={0} max={p.commission} step={0.5} value={t.commission ?? p.commission} onChange={(e) => { const v = Math.max(0, Math.min(p.commission, Number(e.target.value) || 0)); setTerms(p, { commission: v }); }} className="w-16 rounded border border-[#DCD4CC] px-1.5 py-1 text-right" />
                <span className="text-stone-500">% · distribution agreement {p.commission}%, the maximum</span>
              </div>
              {t.commission !== undefined && t.commission < p.commission && (
                <input aria-label="Reason for commission override" value={t.commissionReason || ''} onChange={(e) => setTerms(p, { commissionReason: e.target.value })} placeholder="Reason, e.g. broker agreed to 12.5% to meet the target" className="mt-1.5 w-full rounded border border-[#DCD4CC] px-2 py-1" />
              )}

              <h4 className="mt-4 text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1">Fees and taxes</h4>
              <ul className="divide-y divide-[#F0EBE6]">
                <li className="flex items-center justify-between gap-2 py-1.5"><span>Policy fee <span className="text-stone-400">· product</span></span><span className="font-semibold">{usd(p.policyFee)}</span></li>
                {(t.fees || []).map((fee) => (
                  <li key={fee.id} className="flex items-center justify-between gap-2 py-1.5">
                    <span>{fee.name}{fee.taxable && !p.admitted ? <span className="text-stone-400"> · taxable</span> : null}</span>
                    <span className="flex items-center gap-1">
                      $<input type="number" aria-label={`${fee.name} amount`} min={0} value={fee.amount} onChange={(e) => setTerms(p, { fees: (t.fees || []).map((x) => (x.id === fee.id ? { ...x, amount: Math.max(0, Number(e.target.value) || 0) } : x)) })} className="w-20 rounded border border-[#DCD4CC] px-1.5 py-1 text-right" />
                      <button type="button" aria-label={`Remove ${fee.name}`} onClick={() => setTerms(p, { fees: (t.fees || []).filter((x) => x.id !== fee.id) })} className="p-1 text-stone-400 hover:text-red-700"><X className="w-3.5 h-3.5" /></button>
                    </span>
                  </li>
                ))}
                {live && t.tria && <li className="flex items-center justify-between gap-2 py-1.5"><span>TRIA terrorism charge <span className="text-stone-400">· 1% of premium</span></span><span className="font-semibold">{usd(live.tria)}</span></li>}
                {live && !p.admitted && <li className="flex items-center justify-between gap-2 py-1.5"><span>Surplus lines tax 4.85% and stamping fee 0.04%</span><span className="font-semibold">{usd(live.slTax + live.stamping)}</span></li>}
                {live && <li className="flex items-center justify-between gap-2 py-1.5 font-bold"><span>Total to the insured</span><span>{usd(live.total)}</span></li>}
              </ul>
              {FEE_CATALOG.some((fc) => !(t.fees || []).some((x) => x.id === fc.id)) && (
                <select aria-label="Add a fee" value="" onChange={(e) => { const fc = FEE_CATALOG.find((x) => x.id === e.target.value); if (fc) setTerms(p, { fees: [...(t.fees || []), { ...fc }] }); }} className="mt-1 rounded border border-[#DCD4CC] px-2 py-1 bg-white">
                  <option value="">Add a fee…</option>
                  {FEE_CATALOG.filter((fc) => !(t.fees || []).some((x) => x.id === fc.id)).map((fc) => <option key={fc.id} value={fc.id}>{fc.name} · {usd(fc.amount)}</option>)}
                </select>
              )}
              <label className="mt-3 flex items-start gap-2">
                <input type="checkbox" className="mt-0.5 accent-[#9A3412]" checked={Boolean(t.tria)} onChange={(e) => setTerms(p, { tria: e.target.checked })} />
                <span><span className="font-semibold">Include terrorism coverage (TRIA)</span><span className="block text-[11px] text-stone-500">{t.tria ? 'Accepted. Adds 1% of premium and the TRIA disclosure to the quote.' : 'Not included. Terrorism must still be offered, so the insured signs a rejection before binding.'}</span></span>
              </label>
              <div className="mt-3 text-[11px] text-stone-500">Minimum earned premium {p.minEarned}% · {p.admitted ? 'taxes included in admitted rates' : 'non-admitted, taxes added to the quote'}</div>
            </div>
          </div>
        </Card>
      </div>
    );
  };

  const renderPremium = () => {
    if (!ratingReady) return lockedNotice(`Rating needs every product question answered and third-party checks run (${openQuestions.length} questions, ${pendingChecks.length} checks open).`);
    const blockers = [
      ...(!ws.evaluation?.trim() ? ['File note not written'] : []),
      ...markets.flatMap((p) => shortsOf(p).filter((s) => !(termsFor(p).shortReasons?.[s.code] || '').trim()).map((s) => `${p.name}: reason for ${s.why}`)),
      ...markets.flatMap((p) => p.coverages.filter((c) => (termsFor(p).credits?.[c.code] || 0) !== 0 && !(termsFor(p).creditReasons?.[c.code] || '').trim()).map((c) => `${p.name}: reason for the ${c.name.toLowerCase()} credit/debit missing`)),
      ...markets.filter((p) => termsFor(p).commission !== undefined && termsFor(p).commission! < p.commission && !(termsFor(p).commissionReason || '').trim()).map((p) => `${p.name}: reason for the commission change missing`)
    ];
    const openFor = (p: Product) => alerts.filter((a) => (!a.market || a.market === p.id) && !RESOLVED.includes(alertState(a.id).status));
    const quotable = markets.filter((p) => openFor(p).length === 0);
    const held = markets.filter((p) => openFor(p).length > 0);
    const allGenerated = quotable.length > 0 && quotable.every((p) => (ws.quotes?.[p.id] || []).length > 0);
    const changedSinceSend = quotable.some((p) => (ws.quotes?.[p.id] || []).slice(-1)[0]?.version !== ws.quotesSentVersion?.[p.id]);
    return (
      <div className="space-y-3">
        {ws.brokerAsk && !ws.bindRequest && (() => {
          const p = PRODUCTS.find((x) => x.id === 'gb-lha')!;
          const t = termsFor(p);
          const alt = { ...t, deductibles: { ...t.deductibles, APD: 5000 } };
          const now$ = rated(p).sum.premium;
          const then$ = premiumSummary(p, rateMarket(p.id, answers, alt, activeVehicles), alt).premium;
          const delta = then$ - now$;
          const already = t.deductibles.APD === 5000;
          return (
            <div className="rounded-lg border border-sky-200 bg-sky-50 p-3 text-sky-900 space-y-2">
              <div><span className="font-semibold">{caseItem.broker.producerName} is asking:</span> {ws.brokerAsk} on {p.name}. {already ? 'Already applied in Terms & forms.' : `Premium would move from ${usd(now$)} to ${usd(then$)} (${delta < 0 ? '−' : '+'}${usd(Math.abs(delta))}).`}</div>
              <div className="flex flex-wrap gap-1.5">
                {!already && <button type="button" className={primary} onClick={() => { setTerms(p, { deductibles: alt.deductibles }); setWS((w) => log({ ...w, brokerAsk: undefined }, `Agreed to the broker's request: APD deductible $5,000, premium ${usd(then$)}. New version to follow`)); showToast('Applied. Generate the new version.'); }}>Agree and reprice</button>}
                <button type="button" className={btn} onClick={() => composeFor('general', `Hi ${firstName},\n\nI can move physical damage to a $5,000 deductible on Granite Bay. It brings the premium to ${usd(then$)}, a saving of ${usd(Math.abs(delta))}. I would need the signed application and the Reyes acknowledgement to bind. Let me know and I will issue a revised quote.\n\n${owner.name}\n${owner.designation} | ${MGU}`)}>Reply with a counter</button>
                <button type="button" className={btn} onClick={() => { composeFor('general', `Hi ${firstName},\n\nI cannot move the physical damage deductible on this account. The units are late-model and the loss history does not support the credit. The quote stands as sent.\n\n${owner.name}\n${owner.designation} | ${MGU}`); setWS((w) => log({ ...w, brokerAsk: undefined }, `Declined the broker's request: ${w.brokerAsk}`)); }}>Decline the change</button>
              </div>
            </div>
          );
        })()}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
          {markets.map((p) => {
            const { lines, sum } = rated(p);
            const versions = ws.quotes?.[p.id] || [];
            const latest = versions.slice(-1)[0];
            const stale = latest && latest.total !== sum.total;
            return (
              <Card key={p.id} title={`${p.name}`} aside={<span className="text-stone-500">{p.carrier}</span>}>
                <table className="w-full text-left border-collapse">
                  <tbody className="divide-y divide-[#F0EBE6]">
                    {lines.map((l) => (
                      <React.Fragment key={l.code}>
                        <tr>
                          <td className="py-2">
                            <button type="button" onClick={() => setOpenSteps(openSteps === `${p.id}-${l.code}` ? null : `${p.id}-${l.code}`)} className="flex items-center gap-1 font-semibold text-[#1E1B18] hover:text-[#9A3412]">
                              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${openSteps === `${p.id}-${l.code}` ? 'rotate-180' : ''}`} />{l.name}
                            </button>
                          </td>
                          <td className="py-2 text-right">
                            {(sum.lines.find((x) => x.code === l.code)?.credit || 0) !== 0 && <span className="mr-2 text-[11px] text-stone-500 line-through">{usd(l.premium)}</span>}
                            {usd(sum.lines.find((x) => x.code === l.code)?.adjusted ?? l.premium)}
                            {(sum.lines.find((x) => x.code === l.code)?.credit || 0) !== 0 && <span className="ml-1.5 text-[11px] text-[#9A3412]">{(sum.lines.find((x) => x.code === l.code)!.credit > 0 ? '+' : '')}{sum.lines.find((x) => x.code === l.code)!.credit}%</span>}
                          </td>
                        </tr>
                        {openSteps === `${p.id}-${l.code}` && (
                          <tr><td colSpan={2} className="pb-2 pl-5 text-stone-600"><ul className="list-disc pl-4 space-y-0.5">{l.steps.map((s) => <li key={s}>{s}</li>)}</ul></td></tr>
                        )}
                      </React.Fragment>
                    ))}
                    {sum.creditAmount !== 0 && <tr><td className="py-2 text-stone-500">Rated before your credit/debit</td><td className="py-2 text-right text-stone-500">{usd(sum.rated)}</td></tr>}
                    <tr><td className="py-2 font-semibold">Premium</td><td className="py-2 text-right font-semibold">{usd(sum.premium)}{sum.creditAmount !== 0 && <span className="ml-1.5 text-[11px] font-normal text-[#9A3412]">{sum.creditAmount < 0 ? '−' : '+'}{usd(Math.abs(sum.creditAmount))}</span>}</td></tr>
                    {sum.fees.map((fee) => <tr key={fee.id}><td className="py-2 text-stone-500">{fee.name}</td><td className="py-2 text-right">{usd(fee.amount)}</td></tr>)}
                    {sum.tria > 0 && <tr><td className="py-2 text-stone-500">TRIA terrorism charge 1%</td><td className="py-2 text-right">{usd(sum.tria)}</td></tr>}
                    {!p.admitted && <tr><td className="py-2 text-stone-500">TX surplus lines tax 4.85%</td><td className="py-2 text-right">{usd(sum.slTax)}</td></tr>}
                    {!p.admitted && <tr><td className="py-2 text-stone-500">Stamping fee 0.04%</td><td className="py-2 text-right">{usd(sum.stamping)}</td></tr>}
                    <tr className="bg-[#FAF8F6]"><td className="py-2 px-1 font-bold">Total</td><td className="py-2 px-1 text-right font-bold">{usd(sum.total)}</td></tr>
                    <tr><td className="py-2 text-stone-500">Broker commission {sum.commissionRate}%{sum.commissionRate < p.commission ? ` (reduced from ${p.commission}%)` : ''}</td><td className="py-2 text-right text-stone-500">{usd(sum.commission)}</td></tr>
                  </tbody>
                </table>
                {!p.coverages.some((c) => c.code === 'MTC') && <div className="mt-2 text-amber-800">No motor truck cargo. The insured would need to place cargo separately.</div>}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-stone-500">
                    {openFor(p).length ? `Held: ${openFor(p).length} referral${openFor(p).length > 1 ? 's' : ''} still open` : versions.length ? `v${latest.version} generated ${latest.at}${stale ? ' · terms changed since' : ''}` : 'No quote generated'}
                  </span>
                  <div className="flex items-center gap-2">
                  <button type="button" className={btn} onClick={() => setQuotation(quotationFor(p, latest && !stale ? latest : undefined))}>Preview quotation</button>
                  <button type="button" className={btn} disabled={blockers.length > 0 || openFor(p).length > 0 || Boolean(ws.boundAt) || (latest && !stale)} onClick={() => generateQuote(p)}>
                    Generate quote{versions.length ? ` v${versions.length + 1}` : ''}
                  </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
        {blockers.length > 0 && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">
            <div className="font-semibold">Before quoting</div>
            <ul className="list-disc pl-5">{blockers.map((b) => <li key={b}>{b}</li>)}</ul>
          </div>
        )}
        {held.length > 0 && quotable.length > 0 && <div className="rounded-lg border border-[#EAE4DE] bg-[#FAF8F6] p-3 text-stone-600">{held.map((p) => p.name).join(', ')} {held.length > 1 ? 'are' : 'is'} held for a referral. You can send the other quotes now and add {held.length > 1 ? 'these' : 'this one'} later.</div>}
        {!ws.boundAt && (
          <div className="flex justify-end">
            <button type="button" className={primary} disabled={!allGenerated || !changedSinceSend || blockers.length > 0} onClick={() => composeFor('quote')}>
              <Send className="inline w-3.5 h-3.5 mr-1 -mt-0.5" />Send quotes to broker
            </button>
          </div>
        )}
      </div>
    );
  };

  const renderQuotes = () => {
    const rows = PRODUCTS.flatMap((p) => (ws.quotes?.[p.id] || []).map((q) => ({ p, q })));
    if (!rows.length) return lockedNotice('No quotes yet. Generate quotes in Premium & quote.');
    const statusOf = (p: Product, q: QuoteVersion) => {
      const latest = (ws.quotes?.[p.id] || []).slice(-1)[0]?.version;
      const send = [...(ws.quoteSends || [])].reverse().find((x) => x.market === p.id && x.version === q.version);
      if (ws.boundAt) return ws.bindRequest?.market === p.id && ws.bindRequest.version === q.version ? 'Bound' : q.version === latest ? 'Not taken up' : 'Superseded';
      if (q.version !== latest) return 'Superseded';
      if (ws.bindRequest?.market === p.id) return 'Bind requested';
      return send ? 'Sent' : 'Draft';
    };
    const tone = (st: string) => (st === 'Bound' ? 'green' : st === 'Sent' || st === 'Bind requested' ? 'blue' : st === 'Draft' ? 'amber' : 'stone') as 'green' | 'blue' | 'amber' | 'stone';
    const terms = (p: Product, q: QuoteVersion) => p.coverages.map((c) => {
      const lim = c.limitOptions[0] ? (c.limitLabel ? c.limitLabel(q.limits[c.code]) : usd(q.limits[c.code])) : '';
      const ded = c.deductibleOptions[0] ? `${usd(q.deductibles[c.code])} ded.` : '';
      const cr = q.credits?.[c.code] ? ` · ${q.credits[c.code] > 0 ? '+' : ''}${q.credits[c.code]}%` : '';
      return `${c.name}: ${[lim, ded].filter(Boolean).join(', ')}${cr}`;
    });
    return (
      <div className="space-y-3">
      <Card title={`Quotes (${rows.length})`} aside={<span className="text-stone-500">{(ws.quoteSends || []).length ? `${new Set((ws.quoteSends || []).map((x) => x.at)).size} sent to the broker` : 'None sent yet'}</span>}>
        <div className="overflow-x-auto rounded-lg border border-[#EAE4DE]">
          <table className="w-full min-w-[900px] text-left border-collapse">
            <thead><tr className="bg-[#F6F3EF] text-[10px] font-bold uppercase text-stone-500"><Th>Quote</Th><Th>Market</Th><Th>Terms</Th><Th right>Premium</Th><Th right>Total</Th><Th>Created</Th><Th>Sent</Th><Th>Valid until</Th><Th>Status</Th><Th>{' '}</Th></tr></thead>
            <tbody className="divide-y divide-[#F0EBE6]">
              {rows.sort((x, y) => x.p.name.localeCompare(y.p.name) || y.q.version - x.q.version).map(({ p, q }) => {
                const st = statusOf(p, q);
                const send = [...(ws.quoteSends || [])].reverse().find((x) => x.market === p.id && x.version === q.version);
                return (
                  <tr key={q.quoteNo} className="align-top">
                    <td className="py-2 px-3"><div className="font-mono text-[11px] font-semibold">{q.quoteNo}</div><div className="text-stone-500">v{q.version}</div></td>
                    <td className="py-2 px-3"><div className="font-semibold">{p.name}</div><div className="text-stone-500">{p.carrier}</div><div className="mt-1"><RatingBadge rating={veridexRating(p.carrier)} /></div></td>
                    <td className="py-2 px-3 text-stone-600">{terms(p, q).map((x) => <div key={x}>{x}</div>)}<div>Commission {q.commissionRate}% · fees {usd(q.feeTotal)}</div></td>
                    <td className="py-2 px-3 text-right">{usd(q.premium)}</td>
                    <td className="py-2 px-3 text-right font-semibold">{usd(q.total)}</td>
                    <td className="py-2 px-3 whitespace-nowrap">{q.at}</td>
                    <td className="py-2 px-3">{send ? <><div className="whitespace-nowrap">{send.at}</div><div className="text-stone-500">{send.to}</div></> : <span className="text-stone-400">Not sent</span>}</td>
                    <td className="py-2 px-3 whitespace-nowrap">{new Date(`${q.validUntil}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}</td>
                    <td className="py-2 px-3"><Pill tone={tone(st)}>{st}</Pill></td>
                    <td className="py-2 px-3"><button type="button" onClick={() => setQuotation(quotationFor(p, q))} className="font-semibold text-[#9A3412] hover:underline">Preview</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
      {props.externalCoverage}
      </div>
    );
  };

  const renderBind = () => {
    if (!ws.bindRequest) return lockedNotice('Waiting for the broker to choose a quote and request binding.');
    const p = PRODUCTS.find((x) => x.id === ws.bindRequest!.market)!;
    const { sum } = rated(p);
    const pre = conditions.filter((c) => c.type === 'Pre-bind');
    const post = conditions.filter((c) => c.type === 'Post-bind');
    const preOpen = pre.filter((c) => c.status !== 'Received');
    const bound = Boolean(ws.boundAt);
    const appReceived = (ws.docs || []).some((d) => d.kind === 'Signed application');
    const canBind = !bound && p.authority === 'Binding' && appReceived && preOpen.length === 0;
    return (
      <div className="space-y-3">
        <div className="rounded-lg border border-sky-200 bg-sky-50 p-3 text-sky-900">
          {caseItem.broker.producerName} asked to bind <span className="font-semibold">{p.name} v{ws.bindRequest.version}</span> at {ws.bindRequest.at}, effective Jan 15, 2027.
        </div>
        <Card title="Pre-bind subjectivities" aside={preOpen.length ? <Pill tone="amber">{preOpen.length} open</Pill> : <Pill tone="green">All received</Pill>}>
          <ul className="divide-y divide-[#F0EBE6]">
            {[{ id: 'c-app', text: 'Signed application', status: (ws.docs || []).some((d) => d.kind === 'Signed application') ? 'Received' : 'Open' } as any, ...pre].map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>{c.text}</span>
                {c.status === 'Received' || c.id === 'c-app'
                  ? <Pill tone={c.status === 'Received' ? 'green' : 'amber'}>{c.status}</Pill>
                  : <button type="button" className={btn} disabled={bound} onClick={() => setWS((w) => log({ ...w, conditions: (w.conditions || []).map((x) => (x.id === c.id ? { ...x, status: 'Received' } : x)) }, `Marked received: ${c.text}`))}>Mark received</button>}
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Policy and invoice">
          <dl className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-1.5">
            {[
              ['Insured', caseItem.insured.name],
              ['Risk company', p.carrier],
              ['Market company', MGU],
              ['Basis', p.admitted ? 'Admitted' : 'Non-admitted (E&S)'],
              ['Line', 'Commercial auto'],
              ['Transaction', 'New business'],
              ['Term', 'Jan 15, 2027 – Jan 15, 2028'],
              ['Authority', p.authority === 'Binding' ? 'Ridgeline binds' : 'Carrier binds']
            ].map(([k, v]) => <div key={k} className="flex justify-between gap-3 py-1 border-b border-[#F0EBE6]"><dt className="text-stone-500">{k}</dt><dd className="font-semibold text-right">{v}</dd></div>)}
          </dl>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] text-stone-500">Billing</span>
              <select value={ws.billing || 'Agency bill'} disabled={bound} onChange={(e) => setWS((w) => ({ ...w, billing: e.target.value }))} className="rounded border border-[#DCD4CC] px-2 py-1 bg-white"><option>Agency bill</option><option>Direct bill</option></select>
            </label>
            <div className="flex flex-col gap-1">
              <span className="text-[11px] text-stone-500">Binder to</span>
              <span className="rounded border border-[#DCD4CC] bg-[#FAF8F6] px-2 py-1">binding@lonestarcommercial.com</span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-[11px] text-stone-500">Policy number</span>
              <span className="rounded border border-[#DCD4CC] bg-[#FAF8F6] px-2 py-1 font-mono">{ws.policyNumber || (bound ? 'Awaiting policy system' : 'Issued by the policy system after binding')}</span>
            </div>
          </div>
          <table className="mt-4 w-full text-left border-collapse">
            <thead><tr className="bg-[#F6F3EF] text-[10px] font-bold uppercase text-stone-500"><Th>Invoice line</Th><Th right>Amount</Th><Th right>Taxable</Th></tr></thead>
            <tbody className="divide-y divide-[#F0EBE6]">
              {[
                ['Premium', sum.premium, 'Yes'],
                ['Policy fee', sum.fee, 'Yes'],
                ...(sum.tria > 0 ? [['TRIA terrorism charge', sum.tria, 'Yes']] : []),
                ...(!p.admitted ? [['TX surplus lines tax', sum.slTax, '—'], ['Stamping fee', sum.stamping, '—']] : [])
              ].map(([k, v, tx]) => <tr key={k as string}><td className="py-2 px-3">{k}</td><td className="py-2 px-3 text-right">{usd(v as number)}</td><td className="py-2 px-3 text-right">{tx}</td></tr>)}
              <tr className="font-bold bg-[#FAF8F6]"><td className="py-2 px-3">Total due</td><td className="py-2 px-3 text-right">{usd(sum.total)}</td><td /></tr>
            </tbody>
          </table>
          {bound ? (
            <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-emerald-900">
              <span className="font-semibold">Bound {ws.boundAt}.</span> Binder {ws.binderNumber} sent to binding@lonestarcommercial.com. Invoice {ws.invoiceNumber} posted ({ws.billing || 'Agency bill'}). {ws.policyNumber ? `Policy ${ws.policyNumber} issued by the policy system.` : 'Waiting for the policy system to issue the policy number.'}
              {post.length > 0 && <div className="mt-1">Post-bind: {post.map((c) => c.text).join('; ')}</div>}
            </div>
          ) : (
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                className={primary}
                disabled={!canBind}
                title={!appReceived ? 'Signed application not received' : preOpen.length ? 'Pre-bind subjectivities open' : undefined}
                onClick={() => {
                  const binderNumber = 'RSU-BND-26-01187';
                  const invoiceNumber = 'INV-RSU-26-04412';
                  updateCase((c) => {
                    let w: WS = { ...(c.ws || {}), boundAt: clock(), binderNumber, invoiceNumber };
                    w = addDoc(w, { kind: 'Binder', file: `Binder_${binderNumber}.pdf`, size: '180 KB', pages: 4, internal: true });
                    w = addDoc(w, { kind: 'Invoice', file: `Invoice_${invoiceNumber}.pdf`, size: '64 KB', pages: 1, internal: true });
                    w = log(w, `Bound ${p.name} v${ws.bindRequest!.version}, binder ${binderNumber}; posted invoice ${invoiceNumber}; sent to the policy system. Fleet Protect quote closed, not taken up`);
                    return { ...c, ws: w, decision: 'Bind', statusBadge: 'Bound', stageLabel: 'Bound · awaiting policy', handoff: { brokerSent: true, pasSent: true, accountingSent: true }, messages: [...c.messages, { id: `MSG-${Date.now()}`, sender: 'Underwriter', author: owner.name, timestamp: `Today · ${clock()}`, subject, text: `Hi ${firstName},\n\nRed River Freight Lines is bound with ${p.carrier}, effective Jan 15, 2027. Binder ${binderNumber} and invoice ${invoiceNumber} are attached. The policy will follow from the carrier's policy system.\n\nPost-bind: ${post.map((x) => x.text).join('; ') || 'none'}.\n\nThanks,\n${owner.name}`, attachment: `Binder_${binderNumber}.pdf, Invoice_${invoiceNumber}.pdf` }] };
                  });
                  showToast('Bound. Binder and invoice sent to the broker.');
                  window.setTimeout(() => {
                    updateCase((c) => ({ ...c, stageLabel: 'Policy issued', ws: log({ ...(c.ws || {}), policyNumber: 'GBI-TX-CA-27-004418' }, 'Policy number GBI-TX-CA-27-004418 issued', 'Policy administration system') }));
                    showToast('Policy number GBI-TX-CA-27-004418 issued by the policy system.');
                  }, 5000);
                }}
              >
                Bind and post invoice
              </button>
            </div>
          )}
        </Card>
      </div>
    );
  };

  const renderDocuments = () => {
    const external = [
      ...submissionDocuments(caseItem).map((d) => ({ kind: 'Submission', file: d.file, size: d.size, at: caseItem.receivedAt.replace(', 2026 ·', ',') })),
      ...(intake.replyAt ? [{ kind: 'Driver licence', file: 'Brooks_CDL_front.jpg', size: '880 KB', at: intake.replyAt }] : []),
      ...(ws.docs || []).filter((d) => !d.internal)
    ];
    const internal = (ws.docs || []).filter((d) => d.internal);
    const list = (docs: { kind: string; file: string; size: string; at: string }[]) => (
      <ul className="divide-y divide-[#F0EBE6] rounded-lg border border-[#EAE4DE]">
        {docs.length === 0 && <li className="px-3 py-2.5 text-stone-500">None</li>}
        {docs.map((d) => (
          <li key={d.file} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
            <span className="flex items-center gap-2 min-w-0"><FileText className="w-4 h-4 text-stone-400 shrink-0" /><span className="font-semibold">{d.kind}</span><span className="text-stone-500 truncate">{d.file}</span></span>
            <span className="flex items-center gap-3"><span className="text-[11px] text-stone-400">{d.at}</span><button type="button" onClick={() => ((d as any).quote ? setQuoteDoc((d as any).quote) : props.onPreviewDocument(d))} className="font-semibold text-[#9A3412] hover:underline">Preview</button></span>
          </li>
        ))}
      </ul>
    );
    return (
      <div className="space-y-3">
        <Card title={`${agencyFlow ? 'Received' : 'From the broker'} (${external.length})`}>{list(external)}</Card>
        <Card title={`Internal (${internal.length})`}>{list(internal)}</Card>
        {quoteDoc && <Modal wide title="Extracted quote" onClose={() => setQuoteDoc(null)}><QuoteDocument data={quoteDoc} /></Modal>}
      </div>
    );
  };

  const renderEmails = () => {
    const thread = [...caseItem.messages].reverse();
    return (
      <Card title={`${agencyFlow ? 'Emails' : `Emails with ${caseItem.broker.producerName}`} (${caseItem.messages.length})`} aside={<button type="button" className={primary} onClick={() => composeFor('general')}><Mail className="inline w-3.5 h-3.5 mr-1 -mt-0.5" />New email</button>}>
        <ol className="space-y-2">
          {thread.map((m) => {
            const isOpen = openEmail === m.id || (openEmail === null && m.id === thread[0].id);
            return (
              <li key={m.id} className={`rounded-lg border ${m.sender === 'Broker' ? 'border-[#EAE4DE] bg-[#FAF8F6]' : 'border-[#E8CFC3] bg-[#FDF8F5]'}`}>
                <button type="button" onClick={() => setOpenEmail(isOpen ? '' : m.id)} aria-expanded={isOpen} className="w-full text-left px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#1E1B18]">{m.sender === 'Agency' ? `${m.author} <${m.from}>` : m.sender === 'Broker' ? `${caseItem.broker.producerName} <${caseItem.broker.email}>` : `${m.author.split(' (')[0]} <submissions@ridgelinespecialty.com>`}</span>
                    <span className="flex items-center gap-1 text-[11px] text-stone-400 whitespace-nowrap">{m.timestamp}<ChevronDown className={`w-3 h-3 transition-transform ${isOpen ? 'rotate-180' : ''}`} /></span>
                  </div>
                  <div className="text-stone-500 truncate">{m.subject || subject}</div>
                  {m.sender !== 'Broker' && m.to && <div className="text-[11px] text-stone-500 truncate">To {m.to}{m.cc ? ` · Cc ${m.cc}` : ''}</div>}
                  {!isOpen && <p className="mt-1 text-stone-600 line-clamp-1">{m.text}</p>}
                </button>
                {isOpen && <pre className="px-3 pb-3 whitespace-pre-wrap font-sans text-stone-800 leading-relaxed">{m.text}</pre>}
                {isOpen && m.attachment && <div className="px-3 pb-3 text-[11px] text-stone-500">Attachments: {m.attachment}</div>}
              </li>
            );
          })}
        </ol>
      </Card>
    );
  };

  const renderWork = () => {
    const open = (t: any) => t.status !== 'Completed' && t.status !== 'Waived';
    const followUps = caseTasks.filter((t) => t.category === 'Broker Follow-up');
    const others = caseTasks.filter((t) => t.category !== 'Broker Follow-up');
    const due = (t: any) => (t.dueDate ? new Date(`${t.dueDate.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }) : 'No date');
    const late = (t: any) => open(t) && t.dueDate && t.dueDate.slice(0, 10) < today;
    const taskList = (list: any[], empty: string, followUp?: boolean) => (
      <ul className="divide-y divide-[#F0EBE6]">
        {list.length === 0 && <li className="py-2 text-stone-500">{empty}</li>}
        {[...list].sort((x, y) => Number(!open(x)) - Number(!open(y)) || String(x.dueDate).localeCompare(String(y.dueDate))).map((t) => (
          <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <span className="min-w-0">
              <span className={`font-semibold ${open(t) ? 'text-[#1E1B18]' : 'text-stone-400 line-through'}`}>{t.title}</span>
              <span className="block text-[11px] text-stone-500">{t.id} · {t.priority} · {open(t) ? <span className={late(t) ? 'text-red-700 font-semibold' : ''}>due {due(t)}{late(t) ? ', overdue' : ''}</span> : t.status.toLowerCase()}{t.description ? ` · ${t.description}` : ''}</span>
            </span>
            {open(t) ? (
              <span className="flex gap-1.5">
                {followUp && <button type="button" className={btn} onClick={() => composeFor('general')}>Email broker</button>}
                <button type="button" className={btn} onClick={() => { props.onTaskStatus(t.id, 'Completed'); setWS((w) => log(w, `Completed ${t.id}: ${t.title}`)); }}>Mark done</button>
              </span>
            ) : <button type="button" className={btn} onClick={() => props.onTaskStatus(t.id, 'Not Started')}>Reopen</button>}
          </li>
        ))}
      </ul>
    );
    return (
      <div className="space-y-3">
        <Card title={`Follow-ups (${followUps.filter(open).length} open)`} aside={<button type="button" className={btn} onClick={() => setTaskDraft({ title: `Follow up with ${caseItem.broker.producerName}: `, kind: 'Follow-up', due: plusDays(2), priority: 'Medium', note: '' })}>+ Follow-up</button>}>
          {taskList(followUps, 'No follow-ups.', true)}
        </Card>
        <Card title={`Tasks (${others.filter(open).length} open)`} aside={<button type="button" className={btn} onClick={() => setTaskDraft({ title: '', kind: 'Task', due: plusDays(1), priority: 'Medium', note: '' })}>+ Task</button>}>
          {taskList(others, 'No tasks.')}
        </Card>
        <Card title={`Notes (${(ws.notes || []).length})`} aside={<button type="button" className={btn} onClick={() => setNoteDraft('')}>+ Note</button>}>
          {(ws.notes || []).length === 0 && <div className="text-stone-500">No notes.</div>}
          <ul className="space-y-2">
            {[...(ws.notes || [])].reverse().map((n) => (
              <li key={n.id} className="rounded-lg border border-[#EAE4DE] bg-[#FAF8F6] p-2.5">
                <div className="text-[11px] text-stone-500">{n.by} · {n.at} · {n.section}</div>
                <p className="mt-1 whitespace-pre-wrap text-stone-800">{n.text}</p>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    );
  };

  const renderActivity = () => {
    const items = [...(ws.activity || [])].reverse();
    return (
      <Card title="Activity">
        {items.length === 0 && <div className="text-stone-500">No activity yet.</div>}
        <ol className="space-y-2">
          {items.map((a, i) => (
            <li key={i} className="flex gap-3">
              <span className="w-16 shrink-0 text-[11px] text-stone-400">{a.at}</span>
              <span><span className="font-semibold">{a.who}</span> · {a.text}</span>
            </li>
          ))}
        </ol>
      </Card>
    );
  };

  const stepIndex = steps.findIndex((s) => s.key === section);
  const prevStep = steps[stepIndex - 1];
  const nextStep = steps[stepIndex + 1];
  const canGoNext = Boolean(nextStep) && sectionState(section).tone !== 'todo' && sectionState(section).tone !== 'locked' && sectionState(nextStep.key).tone !== 'locked';

  // -------------------------------------------------------------------------
  // Layout
  // -------------------------------------------------------------------------
  return (
    <div className="fixed inset-y-0 right-0 left-60 z-40 flex bg-[#F7F4F0]">
      {resultId && (() => {
        const c = CHECKS.find((x) => x.id === resultId)!;
        const mvrByName = Object.fromEntries(MVR_RESULTS.map((m) => [m.driver, m]));
        const limits = markets.filter((p) => p.appetite?.maxMvrPoints != null);
        return (
          <Modal title={`${c.source} · ${c.name}`} onClose={() => setResultId(null)} wide>
            <p className="mb-3 text-stone-500">Received {checks[c.id]} · {c.scope}</p>
            {c.id === 'mvr' && (
              <div className="overflow-x-auto rounded-lg border border-[#EAE4DE]">
                <table className="w-full min-w-[640px] text-left border-collapse">
                  <thead><tr className="bg-[#F6F3EF] text-[10px] font-bold uppercase text-stone-500"><Th>Driver</Th><Th>Licence</Th><Th>Points</Th><Th>Violations</Th><Th>Against product limit</Th></tr></thead>
                  <tbody className="divide-y divide-[#F0EBE6]">
                    {caseItem.acordDetails.drivers.map((d: any) => {
                      const m = mvrByName[`${d.firstName} ${d.lastName}`];
                      const over = m ? limits.filter((p) => m.points > p.appetite!.maxMvrPoints!) : [];
                      return (
                        <tr key={d.driverNumber} className={over.length ? 'bg-amber-50/60' : ''}>
                          <td className="py-2.5 px-3 font-semibold text-[#1E1B18]">{d.firstName} {d.lastName}</td>
                          <td className="py-2.5 px-3 font-mono text-[11px]">{m?.licence || d.licenseNumber}</td>
                          <td className="py-2.5 px-3 font-semibold">{m?.points ?? '—'}</td>
                          <td className="py-2.5 px-3 text-stone-600">{m?.violations}</td>
                          <td className="py-2.5 px-3">{over.length ? <span className="inline-flex items-center gap-1.5 font-semibold text-amber-800"><AlertTriangle className="w-3.5 h-3.5" />Over {over.map((p) => `${p.name} (${p.appetite!.maxMvrPoints})`).join(', ')}</span> : <span className="inline-flex items-center gap-1.5 text-emerald-700"><CheckCircle2 className="w-3.5 h-3.5" />Within limits</span>}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {c.id === 'fmcsa' && (
              <div className="space-y-4">
                <dl className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2">
                  <div><dt className="text-stone-500">Operating authority</dt><dd className="font-semibold">{FMCSA_RESULT.authority}</dd></div>
                  <div><dt className="text-stone-500">Safety rating</dt><dd className="font-semibold">{FMCSA_RESULT.safetyRating}</dd></div>
                  <div className="md:col-span-2"><dt className="text-stone-500">Out-of-service rates</dt><dd className="font-semibold">{FMCSA_RESULT.oos}</dd></div>
                </dl>
                <section>
                  <h4 className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-2">Safety categories against FMCSA's intervention threshold</h4>
                  <ul className="space-y-2">
                    {FMCSA_RESULT.basicsData.map((b) => (
                      <li key={b.name} className="grid grid-cols-[180px_minmax(0,1fr)_120px] items-center gap-3">
                        <span className="text-[#1E1B18]">{b.name}</span>
                        <span className="relative h-2.5 rounded-full bg-[#F0EBE6]">
                          <span className={`absolute inset-y-0 left-0 rounded-full ${b.pct >= b.threshold ? 'bg-red-500' : b.pct >= b.threshold - 10 ? 'bg-amber-500' : 'bg-emerald-600'}`} style={{ width: `${b.pct}%` }} />
                          <span className="absolute -top-1 -bottom-1 w-0.5 bg-stone-500" style={{ left: `${b.threshold}%` }} />
                        </span>
                        <span className="text-stone-600">{b.pct}% · limit {b.threshold}%</span>
                      </li>
                    ))}
                  </ul>
                </section>
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-amber-900">
                  <span className="font-semibold">Crash in the last 24 months:</span> {FMCSA_RESULT.crashes[0].type}, {FMCSA_RESULT.crashes[0].date}, {FMCSA_RESULT.crashes[0].place} · no injuries
                </div>
              </div>
            )}
            {c.id === 'business' && (
              <dl className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2">
                <div className="md:col-span-2 flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />{BUSINESS_RESULT.match}</div>
                <div><dt className="text-stone-500">Legal name</dt><dd className="font-semibold">{BUSINESS_RESULT.legalName}</dd></div>
                <div><dt className="text-stone-500">Formed</dt><dd className="font-semibold">{BUSINESS_RESULT.formed}</dd></div>
                <div><dt className="text-stone-500">Revenue</dt><dd className="font-semibold">{BUSINESS_RESULT.revenue}</dd></div>
                <div><dt className="text-stone-500">Employees</dt><dd className="font-semibold">{BUSINESS_RESULT.employees}</dd></div>
              </dl>
            )}
          </Modal>
        );
      })()}
      {quotation && <QuotationDocument data={quotation} onClose={() => setQuotation(null)} />}
      {brokerOpen && <BrokerPortfolioModal producer={caseItem.broker.producerName} onClose={() => setBrokerOpen(false)} />}
      <div className="w-full bg-[#F7F4F0] h-full flex flex-col text-xs">
        {/* Breadcrumb: current step shows here */}
        <nav aria-label="Breadcrumb" className="h-12 shrink-0 bg-[#FAF8F6] border-b border-[#EAE4DE] px-6 flex items-center gap-2 text-xs text-stone-500">
          <span className="font-medium text-stone-700">Northstar Mutual</span>
          <span>/</span>
          <button type="button" onClick={props.onClose} className="hover:text-[#9A3412] hover:underline">Submissions</button>
          <span>/</span>
          <span className="font-medium text-stone-700">{caseItem.id}</span>
          <span>/</span>
          <span aria-current="page" className="font-semibold text-[#9A3412]">{sectionLabel(section)}</span>
        </nav>
        {/* Header */}
        <header className="bg-white border-b border-[#EAE4DE] px-5 py-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex-1 basis-72 min-w-0">
              <div className="text-[11px] text-stone-500">{caseItem.id} · {caseItem.submissionId} · New business · Commercial auto</div>
              <h2 className="text-lg font-bold text-[#1E1B18]">{caseItem.insuredName}</h2>
              <div className="text-stone-600">{owner.name} · effective {effective} · quote due {caseItem.dueLabel}</div>
              <div className="flex flex-wrap items-center gap-1.5 text-stone-500">Broker: {caseItem.broker.producerName}, {caseItem.broker.agency} · {caseItem.broker.email} · {caseItem.broker.phone}<button type="button" onClick={() => setBrokerOpen(true)} title="Broker portfolio with us" aria-label="Broker portfolio" className="p-0.5 rounded text-[#9A3412] hover:bg-[#FDF4F0]"><BarChart3 className="w-3.5 h-3.5" /></button></div>
            </div>
            <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
              <button type="button" className={btn} onClick={() => composeFor('general')}><Mail className="inline w-3.5 h-3.5 mr-1 -mt-0.5" />Email broker</button>
              <button type="button" className={btn} onClick={openManualApproval}>Refer{Object.values(ws.alerts || {}).filter((x) => x.status === 'With carrier' || x.status === 'With supervisor').length > 0 && <span className="ml-1.5 min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-white text-[10px] font-bold inline-flex items-center justify-center">{Object.values(ws.alerts || {}).filter((x) => x.status === 'With carrier' || x.status === 'With supervisor').length}</span>}</button>
              <nav aria-label="Case records" className="contents">
                {sections.filter((s) => RECORD_ICONS[s.key]).map((s) => {
                  const Icon = RECORD_ICONS[s.key]!;
                  const count = sectionState(s.key).count;
                  const active = record === s.key;
                  return (
                    <button key={s.key} type="button" onClick={() => setRecord(active ? null : s.key)} aria-current={active ? 'page' : undefined} className={`${btn} flex items-center gap-1 ${active ? '!border-[#9A3412] !bg-[#FDF4F0] !text-[#9A3412]' : ''}`}>
                      <Icon className="w-3.5 h-3.5" />
                      {s.label}
                      {count ? <span className="min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-white text-[10px] font-bold flex items-center justify-center">{count}</span> : null}
                    </button>
                  );
                })}
              </nav>
              <button type="button" onClick={props.onClose} aria-label="Close" className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100"><X className="w-4 h-4" /></button>
            </div>
          </div>
          <nav aria-label="Case sections" className="mt-4 overflow-x-auto">
            <ol className="flex items-start min-w-[640px] pt-1">
              {steps.map((s, i) => {
                const st = sectionState(s.key);
                const done = st.tone === 'done';
                const active = section === s.key;
                const label = s.key === 'agencybind' && agency.closed ? 'Not taken up' : s.label;
                return (
                  <li key={s.key} className="relative flex-1 min-w-0">
                    {i < steps.length - 1 && <span aria-hidden="true" className={`absolute top-4 left-[calc(50%+22px)] right-[calc(-50%+22px)] h-px ${done ? 'bg-[#9A3412]' : 'bg-[#DCD4CC]'}`} />}
                    <button type="button" onClick={() => setSection(s.key)} aria-current={active ? 'step' : undefined} className="group w-full flex flex-col items-center gap-1.5 text-center">
                      <span className={`relative w-8 h-8 rounded-full flex items-center justify-center font-bold transition-colors ${active ? 'bg-[#9A3412] text-white ring-4 ring-[#9A3412]/15' : done ? 'bg-[#FDF4F0] border border-[#9A3412] text-[#9A3412]' : 'bg-[#E9E6E3] text-stone-500 group-hover:bg-[#DCD4CC]'}`}>
                        {done ? <Check className="w-4 h-4" /> : i + 1}
                        {st.count ? <span className="absolute -top-1 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-white text-[10px] font-bold flex items-center justify-center">{st.count}</span> : null}
                        {st.tone === 'locked' && <span className="absolute -bottom-0.5 -right-1 w-4 h-4 rounded-full bg-white border border-[#DCD4CC] flex items-center justify-center"><Lock className="w-2.5 h-2.5 text-stone-400" /></span>}
                      </span>
                      <span className={`px-1 ${active ? 'font-semibold text-[#9A3412]' : done ? 'font-semibold text-[#1E1B18]' : 'text-stone-500 group-hover:text-[#1E1B18]'}`}>{label}</span>
                      <span className="sr-only">{done ? 'done' : st.tone === 'locked' ? 'locked' : st.count ? 'open items' : ''}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>
        </header>

        {/* Submission parts */}
        {section === 'submission' && (
            <div className="bg-white border-b border-[#EAE4DE] px-5 py-2.5"><div role="tablist" aria-label="Submission parts" className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-[#F3F0EC] p-1">
              {submissionViews(caseItem).map((v) => (
                <button key={v.key} type="button" role="tab" aria-selected={subView === v.key} onClick={() => jumpTo(v.key)} className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-[13px] transition-colors ${subView === v.key ? 'bg-white shadow-sm text-[#9A3412] font-bold' : 'text-stone-600 font-medium hover:text-[#1E1B18]'}`}>
                  {v.label}
                  {v.count > 0 && <span className="min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-white text-[10px] font-bold flex items-center justify-center">{v.count}</span>}
                </button>
              ))}
            </div></div>
          )}

        <div className="flex flex-1 min-h-0">
          {/* Section body */}
          <main key={section} className="flex-1 min-w-0 overflow-y-auto p-4">
            {section === 'submission' && (
              <SubmissionIntake
                caseItem={caseItem}
                allCases={props.allCases}
                ownerName={owner.name}
                ownerId={caseItem.ownerId}
                now={props.now}
                underwriters={props.underwriters}
                onReassign={props.onReassign}
                onOpenBroker={() => setBrokerOpen(true)}
                view={subView}
                onView={setSubView}
                updateCase={updateCase}
                showToast={showToast}
                onCreateTask={props.onCreateTask}
                onPreviewDocument={props.onPreviewDocument}
                onDecline={props.onDecline}
                onAccept={() => {
                  setSection('webreview');
                  updateCase((c) => ({ ...c, stageLabel: 'Web review', intakeV2: { ...(c.intakeV2 || {}), acceptedAt: `Dec 08, ${clock()} · ${owner.name}` }, ws: log(c.ws || {}, 'Accepted the submission') }));
                }}
              />
            )}
            {section === 'webreview' && (accepted ? (
              <WebReview
                insuredName={caseItem.insuredName}
                producerName={caseItem.broker.producerName}
                brokerAgency={caseItem.broker.agency}
                continueLabel={`Continue to ${agencyFlow ? 'coverage check' : 'markets'} →`}
                result={webReview || null}
                scanning={scanning || !webReview}
                onRescan={runScan}
                onContinue={() => {
                  updateCase((c) => ({ ...c, stageLabel: agencyFlow ? 'Coverage check' : 'Choose product' }));
                  setSection(firstSection);
                }}
                onDecline={(emailText) => webReview && props.onDecline({ status: 'Declined - Claims Risk', reason: `Estimated claims: ${webReview.estimatedClaims} (web review)`, remarks: webReview.reasoning, emailText, step: 'Web review' })}
                onOverride={(reason) => {
                  setWS((w) => log({ ...w, webReview: applyOverride(w.webReview as WebReviewResult, reason, owner.name, new Date().toISOString()) }, `Overrode the web review decline: ${reason}`));
                  showToast('Web review override recorded.');
                }}
              />
            ) : lockedNotice('Accept the submission first.'))}
            {section === 'markets' && renderMarkets()}
            {section === 'requirements' && renderRequirements()}
            {section === 'coverage' && (ready ? <CoverageCheckCard caseItem={caseItem} onContinue={() => setSection('carrier')} /> : lockedNotice('Accept the submission first.'))}
            {(section === 'carrier' || section === 'agency' || section === 'agencyquote' || section === 'acceptance' || section === 'agencybind') && (
              !ready ? lockedNotice(accepted ? 'Clear the web review first.' : 'Accept the submission first.') : (
                <AgencyPlacement
                  key={section}
                  section={section}
                  caseItem={caseItem}
                  ownerName={owner.name}
                  now={props.now}
                  carriers={props.carriers}
                  access={props.carrierAccess}
                  updateCase={updateCase}
                  goTo={(key) => setSection(key as SectionKey)}
                  showToast={showToast}
                />
              )
            )}
            {section === 'underwriting' && renderUnderwriting()}
            {section === 'terms' && renderTerms()}
            {section === 'premium' && renderPremium()}
            {section === 'quotes' && renderQuotes()}
            {section === 'bind' && renderBind()}
          </main>
        </div>

        {/* Refer: opened from Markets, Requirements and Underwriting */}
        {approval && (() => {
          const man = approval.manual;
          const pool = markets.length ? markets : PRODUCTS;
          const prod = man ? (agencyFlow ? undefined : PRODUCTS.find((x) => x.id === man.productId)) : PRODUCTS.find((x) => x.id === approval.items[0].market);
          const team = props.underwriters.filter((u) => u.id !== caseItem.ownerId);
          return (
            <Modal title={man ? `Refer from ${man.step}` : 'Refer'} onClose={() => setApproval(null)}>
              <div className="space-y-3">
                {man && <label className="block"><span className="text-stone-500">What needs a decision</span><input value={man.topic} onChange={(e) => setApproval({ ...approval, manual: { ...man, topic: e.target.value } })} placeholder="For example: accept this class despite the loss history" className="mt-1 w-full rounded border border-[#DCD4CC] px-2 py-1.5" /></label>}
                {!man && <ul className="rounded-lg border border-[#EAE4DE] divide-y divide-[#F0EBE6]">
                  {approval.items.map((a) => <li key={a.id} className="px-3 py-2"><div className="font-semibold text-[#1E1B18]">{a.text}</div><div className="text-stone-600">{a.detail}</div></li>)}
                </ul>}
                <fieldset className="space-y-1.5">
                  <legend className="mb-1 text-[10px] font-bold uppercase tracking-wider text-stone-400">Who approves</legend>
                  {prod && (
                    <label className={`flex items-start gap-2 rounded-lg border px-3 py-2 ${approval.to === 'carrier' ? 'border-[#9A3412] bg-[#FDF4F0]' : 'border-[#EAE4DE]'}`}>
                      <input type="radio" name="approver" className="mt-0.5 accent-[#9A3412]" checked={approval.to === 'carrier'} onChange={() => setApproval({ ...approval, to: 'carrier' })} />
                      <span className="flex-1"><span className="font-semibold">The carrier</span>{man && <select aria-label="Product" value={man.productId} onChange={(e) => setApproval({ ...approval, to: 'carrier', manual: { ...man, productId: e.target.value } })} className="mt-1 block w-full rounded border border-[#DCD4CC] bg-white px-2 py-1">{pool.map((x) => <option key={x.id} value={x.id}>{x.name} · {x.carrier}</option>)}</select>}<span className="block text-stone-500">{prod.carrierUnderwriter}, {prod.carrier}{prod.carrier.startsWith('Granite Bay') ? ' · decides from their dashboard' : ' · you chase them by task'}</span></span>
                    </label>
                  )}
                  <label className={`flex items-start gap-2 rounded-lg border px-3 py-2 ${approval.to !== 'carrier' ? 'border-[#9A3412] bg-[#FDF4F0]' : 'border-[#EAE4DE]'}`}>
                    <input type="radio" name="approver" className="mt-0.5 accent-[#9A3412]" checked={approval.to !== 'carrier'} onChange={() => setApproval({ ...approval, to: team.find((u) => u.id === owner.seniorId)?.id || team[0]?.id || '' })} />
                    <span className="flex-1"><span className="font-semibold">Someone on my team</span>
                      <select aria-label="Team member" disabled={approval.to === 'carrier'} value={approval.to === 'carrier' ? '' : approval.to} onChange={(e) => setApproval({ ...approval, to: e.target.value })} className="mt-1 block w-full rounded border border-[#DCD4CC] bg-white px-2 py-1">
                        <option value="" disabled>Choose a person</option>
                        {team.map((u) => <option key={u.id} value={u.id}>{u.name} · {u.designation} · up to {usd(u.premiumLimit)}</option>)}
                      </select>
                    </span>
                  </label>
                </fieldset>
                <label className="block"><span className="text-stone-500">Why this risk is worth it</span><textarea rows={3} value={approval.note} onChange={(e) => setApproval({ ...approval, note: e.target.value })} className="mt-1 w-full rounded border border-[#DCD4CC] px-2 py-1.5" /></label>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-stone-500">Creates a task for the approver with the case summary attached.</span>
                  <span className="flex gap-2"><button type="button" className={btn} onClick={() => setApproval(null)}>Cancel</button><button type="button" className={primary} disabled={!approval.to || Boolean(man && !man.topic.trim())} onClick={submitApproval}>Send referral</button></span>
                </div>
              </div>
            </Modal>
          );
        })()}

        {/* Rationale for approving or declining an alert yourself */}
        {rationale && (() => {
          const a = alerts.find((x) => x.id === rationale.id);
          if (!a) return null;
          const ok = rationale.kind === 'approve';
          const text = notes[a.id] || '';
          const confirm = () => {
            setAlert(a.id, { status: ok ? 'Approved' : 'Declined', by: owner.name, at: clock(), note: text }, `${ok ? 'Approved' : 'Declined'} "${a.text}": ${text}`);
            setRationale(null);
          };
          return (
            <Modal title={`${ok ? 'Approve' : 'Decline'}: ${a.text}`} onClose={() => setRationale(null)}>
              <div className="space-y-3">
                <div className="rounded-lg border border-[#EAE4DE] px-3 py-2"><div className="font-semibold text-[#1E1B18]">{a.text}</div><div className="text-stone-600">{a.detail}</div></div>
                <label className="block"><span className="text-stone-500">{ok ? 'Your rationale for approving' : 'Why you are declining'}</span><textarea autoFocus rows={3} value={text} onChange={(e) => setNotes((n) => ({ ...n, [a.id]: e.target.value }))} className="mt-1 w-full rounded border border-[#DCD4CC] px-2 py-1.5" /></label>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-stone-500">{ok ? 'Recorded on the case and in the activity log.' : 'Quoting stays blocked until this is approved.'}</span>
                  <span className="flex gap-2"><button type="button" className={btn} onClick={() => setRationale(null)}>Cancel</button><button type="button" className={primary} disabled={!text.trim()} onClick={confirm}>{ok ? 'Approve' : 'Decline'}</button></span>
                </div>
              </div>
            </Modal>
          );
        })()}

        {/* Records drawer */}
        {record && (
          <div className="fixed inset-0 z-[45] flex justify-end bg-black/25" onClick={() => setRecord(null)}>
            <aside role="dialog" aria-label={sectionLabel(record)} onClick={(e) => e.stopPropagation()} className="w-full max-w-md h-full bg-[#F7F4F0] border-l border-[#EAE4DE] shadow-2xl flex flex-col text-xs">
              <div className="flex items-center justify-between bg-white border-b border-[#EAE4DE] px-4 py-3">
                <h3 className="text-sm font-bold text-[#1E1B18]">{sectionLabel(record)}</h3>
                <button type="button" onClick={() => setRecord(null)} aria-label="Close drawer" className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100"><X className="w-4 h-4" /></button>
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto p-4">
                {record === 'emails' && renderEmails()}
                {record === 'work' && renderWork()}
                {record === 'documents' && renderDocuments()}
                {record === 'activity' && renderActivity()}
              </div>
            </aside>
          </div>
        )}

        {stepIndex >= 0 && (
          <footer className="flex items-center justify-between gap-3 bg-white border-t border-[#EAE4DE] px-5 py-3">
            <button type="button" className={btn} disabled={!prevStep} onClick={() => setSection(prevStep.key)}>← Back</button>
            <span className="text-[11px] text-stone-500">Step {stepIndex + 1} of {steps.length}</span>
            {nextStep ? (
              <span title={canGoNext ? undefined : 'Complete this step to continue'}>
                <button type="button" className={primary} disabled={!canGoNext} onClick={() => setSection(nextStep.key)}>Next: {nextStep.label} →</button>
              </span>
            ) : <span aria-hidden="true" className="w-16" />}
          </footer>
        )}

        {/* Note, follow-up or task: one entry point */}
        {addDraft && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4" onClick={() => setAddDraft(null)}>
            <form
              role="dialog"
              aria-modal="true"
              aria-labelledby="add-title"
              onClick={(e) => e.stopPropagation()}
              onSubmit={(e) => {
                e.preventDefault();
                const d = addDraft;
                if (d.kind === 'Note') {
                  if (!d.note.trim()) return;
                  setWS((w) => log({ ...w, notes: [...(w.notes || []), { id: `N-${Date.now()}`, text: d.note.trim(), by: owner.name, at: clock(), section: sectionLabel(section) }] }, 'Added a note'));
                  showToast('Note added.');
                } else {
                  if (!d.title.trim()) return;
                  const id = props.onCreateTask(d.title.trim(), {
                    due: `${d.due}T${d.time}`,
                    category: d.kind === 'Follow-up' ? 'Broker Follow-up' : d.category,
                    priority: d.priority,
                    assigneeId: d.kind === 'Task' ? d.assigneeId : caseItem.ownerId,
                    description: [`Raised from ${sectionLabel(section)}`, d.note.trim()].filter(Boolean).join('. ')
                  });
                  setWS((w) => log(w, `Created ${d.kind.toLowerCase()} ${id}: ${d.title.trim()}`));
                }
                setAddDraft(null);
              }}
              className="w-full max-w-md rounded-xl bg-white border border-[#EAE4DE] shadow-2xl p-4 space-y-3 text-xs"
            >
              <div className="flex items-center justify-between">
                <h3 id="add-title" className="text-sm font-bold text-[#1E1B18]">New {addDraft.kind.toLowerCase()}</h3>
                <button type="button" onClick={() => setAddDraft(null)} aria-label="Close" className="p-1 text-stone-400 hover:text-stone-700"><X className="w-4 h-4" /></button>
              </div>
              <div className="inline-flex rounded-lg border border-[#DCD4CC] p-0.5">
                {(['Note', 'Follow-up', 'Task'] as const).map((k) => <button key={k} type="button" aria-pressed={addDraft.kind === k} onClick={() => setAddDraft({ ...addDraft, kind: k, category: k === 'Follow-up' ? 'Broker Follow-up' : addDraft.category === 'Broker Follow-up' ? 'Risk Assessment' : addDraft.category })} className={`px-3 py-1 rounded-md font-semibold ${addDraft.kind === k ? 'bg-[#F3EFEA] text-[#1E1B18]' : 'text-stone-500'}`}>{k}</button>)}
              </div>
              {addDraft.kind === 'Note' ? (
                <label className="block"><span className="text-stone-500">Note</span><textarea autoFocus rows={5} value={addDraft.note} onChange={(e) => setAddDraft({ ...addDraft, note: e.target.value })} className="mt-1 w-full rounded border border-[#DCD4CC] px-2 py-1.5" /></label>
              ) : (
                <>
                  <label className="block"><span className="text-stone-500">{addDraft.kind === 'Follow-up' ? 'Follow up on' : 'Task'}</span><input autoFocus value={addDraft.title} onChange={(e) => setAddDraft({ ...addDraft, title: e.target.value })} className="mt-1 w-full rounded border border-[#DCD4CC] px-2 py-1.5" /></label>
                  {addDraft.kind === 'Follow-up' && (
                    <div className="flex flex-wrap gap-1.5">
                      {[['Tomorrow', 1], ['In 2 days', 2], ['Next week', 5]].map(([l, n]) => <button key={l as string} type="button" onClick={() => setAddDraft({ ...addDraft, due: plusDays(n as number) })} className={`px-2.5 py-1 rounded-full border ${addDraft.due === plusDays(n as number) ? 'border-[#9A3412] bg-[#FDF4F0] text-[#9A3412] font-semibold' : 'border-[#EAE4DE] text-stone-600'}`}>{l}</button>)}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-3">
                    <label className="block"><span className="text-stone-500">{addDraft.kind === 'Follow-up' ? 'Date' : 'Deadline'}</span><input type="date" value={addDraft.due} onChange={(e) => setAddDraft({ ...addDraft, due: e.target.value })} className="mt-1 block rounded border border-[#DCD4CC] px-2 py-1.5" /></label>
                    <label className="block"><span className="text-stone-500">Time</span><input type="time" value={addDraft.time} onChange={(e) => setAddDraft({ ...addDraft, time: e.target.value })} className="mt-1 block rounded border border-[#DCD4CC] px-2 py-1.5" /></label>
                    {addDraft.kind === 'Task' && <label className="block"><span className="text-stone-500">Priority</span><select value={addDraft.priority} onChange={(e) => setAddDraft({ ...addDraft, priority: e.target.value as 'High' | 'Medium' | 'Low' })} className="mt-1 block rounded border border-[#DCD4CC] px-2 py-1.5 bg-white"><option>High</option><option>Medium</option><option>Low</option></select></label>}
                  </div>
                  {addDraft.kind === 'Task' && (
                    <div className="flex flex-wrap gap-3">
                      <label className="block"><span className="text-stone-500">Assign to</span><select value={addDraft.assigneeId} onChange={(e) => setAddDraft({ ...addDraft, assigneeId: e.target.value })} className="mt-1 block rounded border border-[#DCD4CC] px-2 py-1.5 bg-white">{props.underwriters.map((u) => <option key={u.id} value={u.id}>{u.name}{u.id === caseItem.ownerId ? ' (case owner)' : ''}</option>)}</select></label>
                      <label className="block"><span className="text-stone-500">Category</span><select value={addDraft.category} onChange={(e) => setAddDraft({ ...addDraft, category: e.target.value })} className="mt-1 block rounded border border-[#DCD4CC] px-2 py-1.5 bg-white">{TASK_CATEGORIES.filter((c) => c !== 'Broker Follow-up').map((c) => <option key={c}>{c}</option>)}</select></label>
                    </div>
                  )}
                  <label className="block"><span className="text-stone-500">Details</span><textarea rows={3} value={addDraft.note} onChange={(e) => setAddDraft({ ...addDraft, note: e.target.value })} className="mt-1 w-full rounded border border-[#DCD4CC] px-2 py-1.5" /></label>
                </>
              )}
              <div className="flex justify-between items-center">
                <span className="text-[11px] text-stone-500">From {sectionLabel(section)}{addDraft.kind === 'Follow-up' ? ` · reminder for ${owner.name}` : ''}</span>
                <span className="flex gap-2"><button type="button" className={btn} onClick={() => setAddDraft(null)}>Cancel</button><button type="submit" className={primary} disabled={addDraft.kind === 'Note' ? !addDraft.note.trim() : !addDraft.title.trim()}>{addDraft.kind === 'Note' ? 'Save note' : 'Create'}</button></span>
              </div>
            </form>
          </div>
        )}

        {email && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4" onClick={() => setEmail(null)}>
            <div role="dialog" aria-modal="true" aria-labelledby="email-title" onClick={(e) => e.stopPropagation()} className="w-full max-w-xl rounded-xl bg-white border border-[#EAE4DE] shadow-2xl p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <h3 id="email-title" className="text-sm font-bold text-[#1E1B18]">New email</h3>
                <button type="button" onClick={() => setEmail(null)} aria-label="Close" className="p-1 text-stone-400 hover:text-stone-700"><X className="w-4 h-4" /></button>
              </div>
              <div className="space-y-1.5">
                <label className="flex items-center gap-2"><span className="w-8 text-stone-500">To</span><input aria-label="To" value={email.to} onChange={(e) => setEmail({ ...email, to: e.target.value })} className="flex-1 rounded border border-[#DCD4CC] px-2 py-1" /></label>
                <label className="flex items-center gap-2"><span className="w-8 text-stone-500">Cc</span><input aria-label="Cc" value={email.cc} onChange={(e) => setEmail({ ...email, cc: e.target.value })} placeholder="Optional" className="flex-1 rounded border border-[#DCD4CC] px-2 py-1" /></label>
                <div className="flex flex-wrap items-center gap-1.5 pl-10">
                  {[['Producer', caseItem.broker.email], ['Bind confirmations', 'binding@lonestarcommercial.com'], ['Service', 'service@lonestarcommercial.com']].map(([label, addr]) => (
                    <button key={addr} type="button" onClick={() => setEmail({ ...email, to: addr })} className={`px-2 py-0.5 rounded-full border text-[11px] ${email.to === addr ? 'border-[#9A3412] bg-[#FDF4F0] text-[#9A3412]' : 'border-[#DCD4CC] text-stone-600 hover:border-[#9A3412]'}`}>{label}</button>
                  ))}
                </div>
                <div className="pl-10 text-[11px] text-stone-500">{subject}</div>
              </div>
              <textarea aria-label="Email body" value={email.text} onChange={(e) => setEmail({ ...email, text: e.target.value })} rows={14} className="w-full rounded-lg border border-[#DCD4CC] p-2 leading-relaxed" />
              <label className="flex flex-wrap items-center gap-2">
                <input type="checkbox" className="accent-[#9A3412]" checked={email.remind} onChange={(e) => setEmail({ ...email, remind: e.target.checked })} />
                Create a follow-up task if no reply by
                <input type="date" aria-label="Follow-up date" value={email.remindOn} disabled={!email.remind} onChange={(e) => setEmail({ ...email, remindOn: e.target.value })} className="rounded border border-[#DCD4CC] px-2 py-1" />
              </label>
              <div className="flex flex-wrap justify-between gap-2">
                <button type="button" className={btn} onClick={() => { setTaskDraft({ title: `Call ${caseItem.broker.producerName} about ${{ 'loss-runs': 'the 2021–2023 loss runs', crash: 'the Aug 2025 crash', quote: 'the quotes', general: 'Red River Freight Lines' }[email.purpose] || 'Red River Freight Lines'}`, kind: 'Follow-up', due: plusDays(1), priority: 'Medium', note: '' }); setEmail(null); }}>Create task instead</button>
                <span className="flex gap-2">
                  <button type="button" className={btn} onClick={() => setEmail(null)}>Cancel</button>
                  <button type="button" className={primary} onClick={sendEmail}><Send className="inline w-3.5 h-3.5 mr-1 -mt-0.5" />Send</button>
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
