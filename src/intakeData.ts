// ============================================================================
// SUBMISSION INTAKE · dummy extraction, documents, clearance and appetite data
// Assumes submissions arrive from the broker portal (structured ACORD XML) or by
// email (PDF attachments + email body, read by an extraction service).
// ============================================================================

export type Confidence = 'High' | 'Medium' | 'Low';
export type ExtractedField = {
  key: string;
  section: 'Insured' | 'Policy request' | 'Broker' | 'Operations' | 'Loss history';
  label: string;
  value: string;
  source: string;
  confidence: number; // 0–1
};
export type IntakeDocument = { kind: string; file: string; size: string; pages?: number; receivedAt: string };
export type AccountPolicy = { policyNumber: string; term: string; line: string; premium: number; status: string; producer: string };
export type RelatedSubmission = { submissionId: string; producer: string; agency: string; receivedAt: string; line: string; status: string; daysAgo: number };
export type PriorTerm = { policyNumber: string; expires: string; premium: number; limit: string; deductible: string; claims: string };
/** A document the broker has not sent yet, and what extraction reads from it once it arrives. */
export type PendingDocument = { file: string; size: string; coverages?: { coverageCode: string; limit: string }[]; fields?: Record<string, string> };
export type IntakeReviewState = {
  confirmed?: Record<string, { value: string; by: string; at: string }>;
  receivedDocs?: IntakeDocument[];
  borResolution?: { note: string; by: string; at: string };
  status?: 'Awaiting broker';
  requestedAt?: string;
  acceptedAt?: string;
};

type Profile = {
  channel: string;
  extractedAt: string;
  documents: IntakeDocument[];
  overrides?: Record<string, Partial<ExtractedField>>;
  accountHistory?: AccountPolicy[];
  relatedSubmissions?: RelatedSubmission[];
  priorTerm?: PriorTerm;
  pendingDocuments?: Record<string, PendingDocument>;
  acceptedAt?: string;
};

// ---------------------------------------------------------------------------
// Required documents by line of business
// ---------------------------------------------------------------------------
export const REQUIRED_DOCUMENTS: Record<string, { kind: string; purpose: string }[]> = {
  AUTOB: [
    { kind: 'ACORD 125', purpose: 'Commercial insurance application' },
    { kind: 'ACORD 127', purpose: 'Business auto section' },
    { kind: 'ACORD 129', purpose: 'Vehicle schedule' },
    { kind: 'ACORD 163', purpose: 'Driver schedule' },
    { kind: 'Loss runs (5 yr)', purpose: 'Prior carrier loss history' }
  ],
  CGL: [
    { kind: 'ACORD 125', purpose: 'Commercial insurance application' },
    { kind: 'ACORD 126', purpose: 'General liability section and limits' },
    { kind: 'Loss runs (5 yr)', purpose: 'Prior carrier loss history' }
  ],
  PROPC: [
    { kind: 'ACORD 125', purpose: 'Commercial insurance application' },
    { kind: 'ACORD 140', purpose: 'Property section' },
    { kind: 'Statement of values', purpose: 'Building values by location' },
    { kind: 'Loss runs (5 yr)', purpose: 'Prior carrier loss history' }
  ],
  CPKGE: [
    { kind: 'ACORD 125', purpose: 'Commercial insurance application' },
    { kind: 'ACORD 126', purpose: 'General liability section and limits' },
    { kind: 'ACORD 140', purpose: 'Property section' },
    { kind: 'Statement of values', purpose: 'Building values by location' },
    { kind: 'Loss runs (5 yr)', purpose: 'Prior carrier loss history' }
  ]
};

// ---------------------------------------------------------------------------
// Company underwriting appetite (general, not product or carrier specific)
// ---------------------------------------------------------------------------
const CLASS_APPETITE: Record<string, { name: string; level: 'Preferred' | 'Acceptable' | 'Restricted' | 'Excluded' }> = {
  '236': { name: 'Building construction', level: 'Acceptable' },
  '311': { name: 'Food manufacturing', level: 'Acceptable' },
  '332': { name: 'Fabricated metal products', level: 'Acceptable' },
  '484': { name: 'Truck transportation', level: 'Acceptable' },
  '531': { name: 'Real estate lessors', level: 'Preferred' },
  '621': { name: 'Ambulatory health care offices', level: 'Preferred' },
  '713': { name: 'Amusement and recreation', level: 'Excluded' },
  '721': { name: 'Accommodation', level: 'Acceptable' }
};
export const LICENSED_STATES = ['AZ', 'CA', 'CO', 'FL', 'IL', 'NY', 'OH', 'OK', 'TX', 'WA'];

export type AppetiteResult = 'In' | 'Borderline' | 'Out';
export type AppetiteCheck = { name: string; value: string; guideline: string; result: AppetiteResult };

export function appetiteChecks(caseItem: any, today: string): AppetiteCheck[] {
  const naics = String(caseItem.insured.naics || '');
  const prefix = naics.slice(0, 3);
  const cls = CLASS_APPETITE[prefix];
  const state = caseItem.insured.proposedState;
  const tiv = Number(caseItem.insured.tiv) || 0;
  const lossRatio = Number(caseItem.insured.lossRatio) || 0;
  const years = Number(caseItem.insured.yearsInBusiness) || 0;
  const lead = caseItem.insured.effectiveDate
    ? Math.round((Date.parse(`${caseItem.insured.effectiveDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000)
    : null;
  return [
    {
      name: 'Business class',
      value: naics || 'Not provided',
      guideline: cls ? `${cls.name}: ${cls.level}` : 'Class not in appetite guide',
      result: !cls ? 'Borderline' : cls.level === 'Excluded' ? 'Out' : cls.level === 'Restricted' ? 'Borderline' : 'In'
    },
    {
      name: 'State',
      value: state || 'Not provided',
      guideline: 'Licensed states only',
      result: LICENSED_STATES.includes(state) ? 'In' : 'Out'
    },
    {
      name: 'Total insured value',
      value: `$${tiv.toLocaleString('en-US')}`,
      guideline: 'Up to $15M; $15M–$25M needs referral; over $25M out',
      result: tiv > 25_000_000 ? 'Out' : tiv > 15_000_000 ? 'Borderline' : 'In'
    },
    {
      name: '5-yr loss ratio',
      value: `${lossRatio}%`,
      guideline: 'Up to 45%; 45–65% borderline; over 65% out',
      result: lossRatio > 65 ? 'Out' : lossRatio > 45 ? 'Borderline' : 'In'
    },
    {
      name: 'Years in business',
      value: `${years} yrs`,
      guideline: '3+ years; 1–3 borderline; under 1 out',
      result: years < 1 ? 'Out' : years < 3 ? 'Borderline' : 'In'
    },
    {
      name: 'Lead time to effective date',
      value: lead === null ? 'Not provided' : lead < 0 ? `${-lead} days past` : `${lead} days`,
      guideline: '15+ days; under 15 is a rush; past dates out',
      result: lead === null ? 'Borderline' : lead < 0 ? 'Out' : lead < 15 ? 'Borderline' : 'In'
    }
  ];
}

export const overallAppetite = (checks: AppetiteCheck[]): AppetiteResult =>
  checks.some((c) => c.result === 'Out') ? 'Out' : checks.some((c) => c.result === 'Borderline') ? 'Borderline' : 'In';

// ---------------------------------------------------------------------------
// Per-scenario intake profiles
// ---------------------------------------------------------------------------
const PORTAL = 'Broker portal · ACORD XML';
const EMAIL = 'Email · PDF attachments and email body';

const PROFILES: Record<string, Profile> = {
  'UW-2849': {
    channel: PORTAL,
    extractedAt: 'Dec 08, 2026 · 10:05 AM',
    documents: [
      { kind: 'ACORD 125', file: 'ACORD_125_ABC_Trucking.xml', size: '42 KB', receivedAt: 'Dec 08 · 10:05 AM' },
      { kind: 'ACORD 127', file: 'ACORD_127_ABC_Trucking.xml', size: '38 KB', receivedAt: 'Dec 08 · 10:05 AM' },
      { kind: 'ACORD 129', file: 'ACORD_129_Vehicle_Schedule.xml', size: '21 KB', receivedAt: 'Dec 08 · 10:05 AM' },
      { kind: 'ACORD 163', file: 'ACORD_163_Driver_Schedule.xml', size: '19 KB', receivedAt: 'Dec 08 · 10:05 AM' },
      { kind: 'Loss runs (5 yr)', file: 'ABC_Trucking_LossRuns_5yr.pdf', size: '248 KB', pages: 4, receivedAt: 'Dec 08 · 10:05 AM' }
    ],
    overrides: {
      'loss-history': { source: 'Loss runs PDF p.2', confidence: 0.94 }
    }
  },
  'UW-2852': {
    channel: EMAIL,
    extractedAt: 'Dec 08, 2026 · 8:44 AM',
    documents: [
      { kind: 'ACORD 125', file: 'Brightwater_ACORD125.pdf', size: '186 KB', pages: 4, receivedAt: 'Dec 08 · 8:42 AM' },
      { kind: 'Broker email', file: 'New GL submission – Brightwater Dental Partners.eml', size: '9 KB', receivedAt: 'Dec 08 · 8:42 AM' }
    ],
    overrides: {
      'effective-date': { source: 'Email body: "renewal date Jan 15"', confidence: 0.66 },
      locations: { value: '3', source: 'Email body: "three offices in San Diego"', confidence: 0.74 },
      'years-in-business': { source: 'ACORD 125 p.2 (handwritten)', confidence: 0.81 },
      'policy-limit': { source: 'Not found in email or attachments', confidence: 0 },
      'loss-history': { value: 'Not provided', source: 'No loss runs attached', confidence: 0 }
    },
    relatedSubmissions: [
      { submissionId: 'BRK-SUB-09702', producer: 'Claire Bennett', agency: 'Marsh McLennan', receivedAt: 'Nov 21, 2026', line: 'General liability', status: 'Quoted · awaiting broker decision', daysAgo: 17 }
    ],
    pendingDocuments: {
      'ACORD 126': {
        file: 'Brightwater_ACORD126.pdf',
        size: '142 KB',
        coverages: [{ coverageCode: 'GENERAL_LIABILITY', limit: '$1,000,000' }],
        fields: { 'policy-limit': '$1,000,000 / $2,000,000' }
      },
      'Loss runs (5 yr)': { file: 'Brightwater_LossRuns_2021-2026.pdf', size: '96 KB', fields: { 'loss-history': '0 claims ($0 incurred)' } }
    }
  },
  'UW-2841': {
    channel: PORTAL,
    extractedAt: 'Dec 07, 2026 · 4:15 PM',
    acceptedAt: 'Dec 07, 2026 · 5:02 PM',
    documents: [
      { kind: 'ACORD 125', file: 'HarborPoint_ACORD125.xml', size: '44 KB', receivedAt: 'Dec 07 · 4:15 PM' },
      { kind: 'ACORD 126', file: 'HarborPoint_ACORD126.xml', size: '31 KB', receivedAt: 'Dec 07 · 4:15 PM' },
      { kind: 'Loss runs (5 yr)', file: 'HarborPoint_LossRuns_5yr.pdf', size: '312 KB', pages: 6, receivedAt: 'Dec 07 · 4:15 PM' },
      { kind: 'Project schedule', file: 'HarborPoint_Projects_2027.xlsx', size: '58 KB', receivedAt: 'Dec 07 · 4:15 PM' }
    ],
    overrides: { naics: { confidence: 0.88, source: 'ACORD 125 (broker-entered code)' } },
    accountHistory: [
      { policyNumber: 'NSM-CGL-2025-41180', term: 'Jan 2026 – Jan 2027', line: 'General liability', premium: 84900, status: 'In force · expiring', producer: 'Claire Bennett' },
      { policyNumber: 'NSM-CGL-2024-38812', term: 'Jan 2025 – Jan 2026', line: 'General liability', premium: 79600, status: 'Expired', producer: 'Claire Bennett' }
    ],
    priorTerm: { policyNumber: 'NSM-CGL-2025-41180', expires: 'Jan 01, 2027', premium: 84900, limit: '$2,000,000 / $4,000,000', deductible: '$10,000', claims: '2 claims on expiring term' }
  },
  'UW-2838': {
    channel: EMAIL,
    extractedAt: 'Dec 05, 2026 · 2:33 PM',
    acceptedAt: 'Dec 05, 2026 · 4:10 PM',
    documents: [
      { kind: 'ACORD 125', file: 'Meridian_ACORD125.pdf', size: '201 KB', pages: 4, receivedAt: 'Dec 05 · 2:30 PM' },
      { kind: 'ACORD 126', file: 'Meridian_ACORD126.pdf', size: '133 KB', pages: 3, receivedAt: 'Dec 05 · 2:30 PM' },
      { kind: 'ACORD 140', file: 'Meridian_ACORD140.pdf', size: '164 KB', pages: 3, receivedAt: 'Dec 05 · 2:30 PM' },
      { kind: 'Statement of values', file: 'Meridian_SOV_2027.xlsx', size: '27 KB', receivedAt: 'Dec 05 · 2:30 PM' },
      { kind: 'Loss runs (5 yr)', file: 'Meridian_LossRuns.pdf', size: '88 KB', pages: 2, receivedAt: 'Dec 05 · 2:30 PM' }
    ],
    overrides: { 'producer-licence': { confidence: 0.9, source: 'Email signature' } }
  },
  'UW-2819': {
    channel: PORTAL,
    extractedAt: 'Dec 04, 2026 · 11:20 AM',
    acceptedAt: 'Dec 04, 2026 · 1:30 PM',
    documents: [
      { kind: 'ACORD 125', file: 'PinePeak_ACORD125.xml', size: '40 KB', receivedAt: 'Dec 04 · 11:20 AM' },
      { kind: 'ACORD 126', file: 'PinePeak_ACORD126.xml', size: '29 KB', receivedAt: 'Dec 04 · 11:20 AM' },
      { kind: 'Loss runs (5 yr)', file: 'PinePeak_LossRuns.pdf', size: '74 KB', pages: 2, receivedAt: 'Dec 04 · 11:20 AM' }
    ]
  },
  'UW-2766': {
    channel: EMAIL,
    extractedAt: 'Dec 02, 2026 · 9:14 AM',
    acceptedAt: 'Dec 02, 2026 · 11:45 AM',
    documents: [
      { kind: 'ACORD 125', file: 'SummitRidge_ACORD125.pdf', size: '194 KB', pages: 4, receivedAt: 'Dec 02 · 9:10 AM' },
      { kind: 'ACORD 140', file: 'SummitRidge_ACORD140.pdf', size: '171 KB', pages: 3, receivedAt: 'Dec 02 · 9:10 AM' },
      { kind: 'Statement of values', file: 'SummitRidge_SOV_Appraisal_2026.xlsx', size: '45 KB', receivedAt: 'Dec 02 · 9:10 AM' },
      { kind: 'Loss runs (5 yr)', file: 'SummitRidge_LossRuns.pdf', size: '102 KB', pages: 3, receivedAt: 'Dec 02 · 9:10 AM' }
    ],
    overrides: { tiv: { source: 'Statement of values (2026 appraisal)', confidence: 0.97 } },
    accountHistory: [
      { policyNumber: 'NSM-PRP-2025-20944', term: 'Jan 2026 – Jan 2027', line: 'Commercial property', premium: 86300, status: 'In force · expiring', producer: 'Sophia Alvarez' },
      { policyNumber: 'NSM-PRP-2024-18501', term: 'Jan 2025 – Jan 2026', line: 'Commercial property', premium: 81200, status: 'Expired', producer: 'Sophia Alvarez' }
    ],
    priorTerm: { policyNumber: 'NSM-PRP-2025-20944', expires: 'Jan 01, 2027', premium: 86300, limit: '$12,540,000 blanket building', deductible: '$25,000 AOP · 2% wind/hail', claims: '1 claim on expiring term' }
  },
  'UW-2833': {
    channel: PORTAL,
    extractedAt: 'Dec 03, 2026 · 1:45 PM',
    acceptedAt: 'Dec 03, 2026 · 3:20 PM',
    documents: [
      { kind: 'ACORD 125', file: 'Ironwood_ACORD125.xml', size: '46 KB', receivedAt: 'Dec 03 · 1:45 PM' },
      { kind: 'ACORD 126', file: 'Ironwood_ACORD126.xml', size: '33 KB', receivedAt: 'Dec 03 · 1:45 PM' },
      { kind: 'ACORD 140', file: 'Ironwood_ACORD140.xml', size: '35 KB', receivedAt: 'Dec 03 · 1:45 PM' },
      { kind: 'Statement of values', file: 'Ironwood_SOV.xlsx', size: '31 KB', receivedAt: 'Dec 03 · 1:45 PM' },
      { kind: 'Loss runs (5 yr)', file: 'Ironwood_LossRuns.pdf', size: '214 KB', pages: 5, receivedAt: 'Dec 03 · 1:45 PM' }
    ],
    relatedSubmissions: [
      { submissionId: 'SUB-2219', producer: 'Liam Gallagher', agency: 'Gallagher', receivedAt: 'Oct 14, 2023', line: 'Package · GL + Property', status: 'Quoted · not taken up (price)', daysAgo: 1151 }
    ]
  },
  'UW-2826': {
    channel: PORTAL,
    extractedAt: 'Nov 24, 2026 · 9:00 AM',
    acceptedAt: 'Nov 24, 2026 · 10:30 AM',
    documents: [
      { kind: 'ACORD 125', file: 'Northwind_ACORD125.xml', size: '51 KB', receivedAt: 'Nov 24 · 9:00 AM' },
      { kind: 'ACORD 127', file: 'Northwind_ACORD127.xml', size: '44 KB', receivedAt: 'Nov 24 · 9:00 AM' },
      { kind: 'ACORD 129', file: 'Northwind_Vehicle_Schedule.xml', size: '120 KB', receivedAt: 'Nov 24 · 9:00 AM' },
      { kind: 'ACORD 163', file: 'Northwind_Driver_Schedule.xml', size: '96 KB', receivedAt: 'Nov 24 · 9:00 AM' },
      { kind: 'Loss runs (5 yr)', file: 'Northwind_LossRuns_5yr.pdf', size: '410 KB', pages: 8, receivedAt: 'Nov 24 · 9:00 AM' }
    ],
    accountHistory: [
      { policyNumber: 'NSM-AUT-2025-07731', term: 'Jan 2026 – Jan 2027', line: 'Commercial auto', premium: 296800, status: 'In force · expiring', producer: 'Liam Gallagher' },
      { policyNumber: 'NSM-AUT-2024-06110', term: 'Jan 2025 – Jan 2026', line: 'Commercial auto', premium: 281500, status: 'Expired', producer: 'Liam Gallagher' },
      { policyNumber: 'NSM-AUT-2023-04982', term: 'Jan 2024 – Jan 2025', line: 'Commercial auto', premium: 266000, status: 'Expired', producer: 'Liam Gallagher' }
    ],
    priorTerm: { policyNumber: 'NSM-AUT-2025-07731', expires: 'Jan 01, 2027', premium: 296800, limit: '$5,000,000 CSL', deductible: '$5,000 physical damage', claims: '1 open claim on expiring term' }
  },
  'UW-2812': {
    channel: EMAIL,
    extractedAt: 'Nov 18, 2026 · 3:44 PM',
    acceptedAt: 'Nov 18, 2026 · 5:15 PM',
    documents: [
      { kind: 'ACORD 125', file: 'CedarValley_ACORD125.pdf', size: '188 KB', pages: 4, receivedAt: 'Nov 18 · 3:40 PM' },
      { kind: 'ACORD 140', file: 'CedarValley_ACORD140.pdf', size: '159 KB', pages: 3, receivedAt: 'Nov 18 · 3:40 PM' },
      { kind: 'Statement of values', file: 'CedarValley_SOV.xlsx', size: '22 KB', receivedAt: 'Nov 18 · 3:40 PM' },
      { kind: 'Loss runs (5 yr)', file: 'CedarValley_LossRuns.pdf', size: '71 KB', pages: 2, receivedAt: 'Nov 18 · 3:40 PM' },
      { kind: 'Wind mitigation report', file: 'CedarValley_WindMitigation.pdf', size: '640 KB', pages: 9, receivedAt: 'Nov 18 · 3:40 PM' }
    ]
  }
};

const fallbackProfile = (caseItem: any): Profile => ({
  channel: caseItem.source === 'Email' ? EMAIL : PORTAL,
  extractedAt: caseItem.receivedAt || 'Just now',
  documents: [{ kind: 'ACORD 125', file: `ACORD_125_${caseItem.id}.pdf`, size: '180 KB', receivedAt: 'Just now' }]
});

export const getIntakeProfile = (caseItem: any): Profile => PROFILES[caseItem.id] || fallbackProfile(caseItem);

const coverageName = (code: string) => code.replace(/_/g, ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase());

/** Every field read from the submission, with where it came from and how sure the extraction is. */
export function buildExtractedFields(caseItem: any, profile: Profile): ExtractedField[] {
  const portal = profile.channel === PORTAL;
  const base = portal ? 0.99 : 0.95;
  const app = portal ? 'ACORD 125 (XML)' : 'ACORD 125 PDF p.1';
  const insured = caseItem.insured;
  const coverages = caseItem.requestedCoverages ?? caseItem.acordDetails?.form127?.requestedCoverages ?? [];
  const lossRow = caseItem.triage?.find((row: any) => /claims|loss/i.test(row.field));
  const fields: ExtractedField[] = [
    { key: 'legal-name', section: 'Insured', label: 'Legal entity name', value: insured.name, source: app, confidence: base },
    { key: 'address', section: 'Insured', label: 'Mailing address', value: insured.address, source: app, confidence: base - 0.02 },
    { key: 'fein', section: 'Insured', label: 'FEIN', value: insured.fein, source: app, confidence: base },
    { key: 'naics', section: 'Insured', label: 'Industry (NAICS)', value: insured.naics, source: app, confidence: base - 0.03 },
    { key: 'years-in-business', section: 'Insured', label: 'Years in business', value: String(insured.yearsInBusiness), source: portal ? app : 'ACORD 125 PDF p.2', confidence: base - 0.02 },
    { key: 'locations', section: 'Insured', label: 'Number of locations', value: String(insured.locations), source: portal ? app : 'ACORD 125 PDF p.2', confidence: base - 0.02 },
    { key: 'contact', section: 'Insured', label: 'Primary contact', value: insured.primaryContact || 'Not provided', source: app, confidence: insured.primaryContact ? base - 0.04 : 0 },
    { key: 'transaction', section: 'Policy request', label: 'Transaction', value: caseItem.caseCategory === 'Renewals' ? 'Renewal' : 'New business', source: portal ? 'Portal submission header' : 'Email subject', confidence: base },
    { key: 'line', section: 'Policy request', label: 'Line of business', value: caseItem.lineName, source: portal ? 'Portal submission header' : 'Email subject', confidence: base },
    { key: 'effective-date', section: 'Policy request', label: 'Requested effective date', value: insured.effectiveDate || 'Not provided', source: app, confidence: base },
    { key: 'state', section: 'Policy request', label: 'Primary rating state', value: insured.proposedState, source: app, confidence: base },
    { key: 'tiv', section: 'Policy request', label: 'Total insured value', value: `$${Number(insured.tiv).toLocaleString('en-US')}`, source: app, confidence: base - 0.03 },
    ...(coverages.length
      ? coverages.map((coverage: any, index: number) => ({
          key: `coverage-${index}`,
          section: 'Policy request' as const,
          label: `${coverageName(coverage.coverageCode)} limit`,
          value: `${coverage.limit || 'Limit not stated'}${coverage.deductible ? ` · ${coverage.deductible}` : ''}`,
          source: coverage.source || (portal ? `ACORD ${caseItem.lineCode === 'AUTOB' ? '127' : caseItem.lineCode === 'PROPC' ? '140' : '126'} (XML)` : 'ACORD section PDF'),
          confidence: coverage.confidence ?? (coverage.limit ? base - 0.02 : 0.6)
        }))
      : [{ key: 'coverage-missing', section: 'Policy request' as const, label: 'Requested coverages', value: 'Not provided', source: 'No coverage section received', confidence: 0 }]),
    { key: 'policy-limit', section: 'Policy request', label: 'Limits summary', value: insured.policyLimit || 'Not provided', source: app, confidence: base - 0.04 },
    { key: 'producer', section: 'Broker', label: 'Producer', value: caseItem.broker.producerName, source: portal ? 'Portal user account' : 'Email sender', confidence: 0.99 },
    { key: 'agency', section: 'Broker', label: 'Agency', value: caseItem.broker.agency, source: portal ? 'Portal user account' : 'Email signature', confidence: 0.99 },
    { key: 'producer-licence', section: 'Broker', label: 'Producer licence', value: caseItem.broker.licenseNo, source: portal ? 'Portal user account' : 'ACORD 125 producer block', confidence: base },
    { key: 'loss-history', section: 'Loss history', label: '5-yr losses (as submitted)', value: lossRow?.brokerVal || 'Not provided', source: portal ? 'Loss runs PDF' : 'Loss runs PDF', confidence: lossRow ? base - 0.06 : 0 }
  ];
  if (caseItem.lineCode === 'AUTOB') {
    const form = caseItem.acordDetails?.form127;
    fields.push(
      { key: 'usdot', section: 'Operations', label: 'USDOT number', value: insured.usDOTNumber || 'Not provided', source: 'ACORD 127 (XML)', confidence: insured.usDOTNumber ? base : 0 },
      { key: 'radius', section: 'Operations', label: 'Radius / states', value: form ? `${form.radiusOfOperations} · ${form.statesOfOperation.join(', ')}` : 'Not provided', source: 'ACORD 127 (XML)', confidence: form ? base - 0.02 : 0 },
      { key: 'units', section: 'Operations', label: 'Vehicles / drivers scheduled', value: `${caseItem.acordDetails?.vehicles?.length ?? 0} vehicles · ${caseItem.acordDetails?.drivers?.length ?? 0} drivers`, source: 'ACORD 129 / 163 (XML)', confidence: base }
    );
  } else if (caseItem.submissionDescription) {
    fields.push({ key: 'operations', section: 'Operations', label: 'Operations description', value: caseItem.submissionDescription, source: app, confidence: base - 0.05 });
  }
  return fields.map((field) => ({ ...field, ...(profile.overrides?.[field.key] || {}), confidence: Math.max(0, Math.min(1, profile.overrides?.[field.key]?.confidence ?? field.confidence)) }));
}

export const confidenceLevel = (value: number): Confidence => (value >= 0.9 ? 'High' : value >= 0.75 ? 'Medium' : 'Low');

// ---------------------------------------------------------------------------
// Intake assessment: everything the screen and the stage gate need
// ---------------------------------------------------------------------------
export const REVIEW_THRESHOLD = 0.85;

export function assessIntake(caseItem: any, allCases: any[], today: string) {
  const profile = getIntakeProfile(caseItem);
  const review: IntakeReviewState = caseItem.intakeReview || {};
  const confirmed = review.confirmed || {};
  const fields = buildExtractedFields(caseItem, profile);
  // Missing coverage is reported as its own blocker, so it is not counted as a field to confirm.
  const fieldsToReview = fields.filter((field) => field.key !== 'coverage-missing' && field.confidence < REVIEW_THRESHOLD && !confirmed[field.key]);

  const documents = [...profile.documents, ...(review.receivedDocs || [])];
  const required = (REQUIRED_DOCUMENTS[caseItem.lineCode] || REQUIRED_DOCUMENTS.CGL).map((doc) => ({
    ...doc,
    received: documents.find((item) => item.kind === doc.kind) || null
  }));
  const missingDocs = required.filter((doc) => !doc.received);
  const otherDocs = documents.filter((doc) => !required.some((item) => item.kind === doc.kind));

  const nameKey = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');
  const duplicates = allCases.filter(
    (other) => other.id !== caseItem.id
      && (nameKey(other.insuredName) === nameKey(caseItem.insuredName)
        || (other.submissionId && other.submissionId === caseItem.submissionId))
  );
  const related = profile.relatedSubmissions || [];
  const borConflicts = related.filter((item) => item.daysAgo <= 90 && item.producer !== caseItem.broker.producerName);
  const clearanceConflicts = (borConflicts.length + duplicates.length) > 0 && !review.borResolution ? borConflicts.length + duplicates.length : 0;

  const appetite = appetiteChecks(caseItem, today);
  const appetiteResult = overallAppetite(appetite);
  const coverageMissing = !(caseItem.requestedCoverages?.length || caseItem.acordDetails?.form127?.requestedCoverages?.length || caseItem.acordDetails?.cargo?.requested);

  const blockers: string[] = [];
  if (coverageMissing) blockers.push('Requested coverage not received');
  if (missingDocs.length) blockers.push(`${missingDocs.length} required document${missingDocs.length > 1 ? 's' : ''} missing`);
  if (fieldsToReview.length) blockers.push(`${fieldsToReview.length} extracted field${fieldsToReview.length > 1 ? 's' : ''} to confirm`);
  if (clearanceConflicts) blockers.push('Clearance conflict not resolved');
  if (appetiteResult === 'Out') blockers.push('Outside appetite');

  return {
    profile, review, fields, fieldsToReview, documents, required, missingDocs, otherDocs,
    duplicates, related, borConflicts, clearanceConflicts, appetite, appetiteResult, coverageMissing, blockers,
    accepted: Boolean(profile.acceptedAt || review.acceptedAt),
    acceptedAt: profile.acceptedAt || review.acceptedAt
  };
}
