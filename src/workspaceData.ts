// ============================================================================
// CASE WORKSPACE DATA · Red River Freight Lines (pilot case)
// Product Studio releases distributed to Ridgeline Specialty Underwriters (MGU),
// their questions, rules and raters, plus third-party data and loss history.
// ============================================================================

export const MGU = 'Ridgeline Specialty Underwriters';

// ---------------------------------------------------------------------------
// Questions (shared across products by key; answered once per case)
// ---------------------------------------------------------------------------
export type QuestionSource = 'Submission' | 'Schedule' | 'LexisNexis MVR' | 'FMCSA' | 'Business data' | 'Underwriter';
export type Question = {
  key: string;
  label: string;
  type: 'choice' | 'number' | 'yesno';
  options?: string[];
  source: QuestionSource;
  prefill?: string; // value read from the submission or schedules
  prefillFrom?: string;
  check?: string; // third-party check that answers or verifies it
  group: string; // section of the product form
  ask?: string; // wording used when asking the broker
};

export const QUESTIONS: Question[] = [
  { key: 'radius', label: 'Radius of operation', type: 'choice', options: ['Local (under 100 mi)', 'Intermediate (100–500 mi)', 'Long haul (over 500 mi)'], source: 'Submission', prefillFrom: 'Intake · confirmed with broker', group: 'Operations', ask: 'Radius of operation: local (under 100 miles), intermediate (100 to 500 miles) or long haul (over 500 miles)? You mentioned about 80% of miles are within 500 miles, with weekly runs to Atlanta and Memphis.' },
  { key: 'powerUnits', label: 'Power units', type: 'number', source: 'Schedule', prefill: '6', prefillFrom: 'Vehicle schedule', group: 'Operations' },
  { key: 'yearsInBusiness', label: 'Years in business', type: 'number', source: 'Submission', prefill: '10', prefillFrom: 'ACORD 125 · since Mar 2016', check: 'business', group: 'Operations' },
  { key: 'commodity', label: 'Primary commodity', type: 'choice', options: ['General freight', 'Refrigerated', 'Building materials', 'Hazardous materials'], source: 'Submission', prefill: 'General freight', prefillFrom: 'ACORD 127 p.3', group: 'Operations' },
  { key: 'hazmat', label: 'Hauls hazardous materials', type: 'yesno', source: 'Submission', prefill: 'No', prefillFrom: 'ACORD 127 p.3', group: 'Operations' },
  { key: 'maxMvrPoints', label: 'Highest driver MVR points', type: 'number', source: 'LexisNexis MVR', check: 'mvr', group: 'Drivers and safety' },
  { key: 'accidents3y', label: 'Accidents in the last 3 years', type: 'yesno', source: 'Submission', prefill: 'No', prefillFrom: 'ACORD 125 p.3', check: 'fmcsa', group: 'Drivers and safety' },
  { key: 'safetyRating', label: 'FMCSA safety rating', type: 'choice', options: ['Satisfactory', 'Conditional', 'Unsatisfactory', 'Unrated'], source: 'FMCSA', check: 'fmcsa', group: 'Drivers and safety' },
  { key: 'cargoSecurity', label: 'Cargo security', type: 'choice', options: ['Gated, lit, camera-monitored yard', 'Gated yard', 'Unsecured'], source: 'Submission', prefill: 'Gated, lit, camera-monitored yard', prefillFrom: 'ACORD 127 garaging', group: 'Operations' },
  { key: 'priorCancellation', label: 'Cancelled or non-renewed in last 3 years', type: 'yesno', source: 'Submission', prefill: 'No', prefillFrom: 'ACORD 125 p.3', group: 'History' }
];

// ---------------------------------------------------------------------------
// Products (Product Studio releases distributed to the MGU)
// ---------------------------------------------------------------------------
export type CoverageTerm = {
  code: string;
  name: string;
  mandatory: boolean;
  requires?: string;
  limitOptions: number[];
  defaultLimit: number;
  deductibleOptions: number[];
  defaultDeductible: number;
  limitLabel?: (limit: number) => string;
};
export type ProductForm = { id: string; number: string; title: string; mandatory: boolean };
export type Product = {
  id: string;
  release: string;
  name: string;
  carrier: string;
  carrierUnderwriter: string;
  admitted: boolean;
  classes: string[];
  states: string[];
  coverages: CoverageTerm[];
  questions: string[];
  authority: 'Binding' | 'Brokerage';
  commission: number;
  policyLimitAuthority: number;
  policyFee: number;
  minEarned: number;
  forms: ProductForm[];
  eligible: boolean;
  fit: string;
  line?: string;
  /** Appetite rules published in Product Studio. */
  appetite?: { minYears?: number; powerUnits?: [number, number]; noHazmat?: boolean; maxRadiusMiles?: number; maxMvrPoints?: number; safetyRating?: string };
};

const fmt = (n: number) => `$${n.toLocaleString('en-US')}`;

export const PRODUCTS: Product[] = [
  {
    id: 'gb-lha',
    release: 'GB-LHA-2026.02-RIDGELINE',
    name: 'Long Haul Advantage',
    carrier: 'Granite Bay Insurance Company',
    carrierUnderwriter: 'Daniel Okafor',
    admitted: false,
    classes: ['Trucking'],
    states: ['TX', 'OK', 'LA', 'AR', 'NM'],
    coverages: [
      { code: 'AL', name: 'Auto liability', mandatory: true, limitOptions: [750000, 1000000, 2000000], defaultLimit: 1000000, deductibleOptions: [0], defaultDeductible: 0, limitLabel: (l) => `${fmt(l)} CSL` },
      { code: 'APD', name: 'Physical damage', mandatory: false, requires: 'AL', limitOptions: [0], defaultLimit: 0, deductibleOptions: [1000, 2500, 5000, 10000], defaultDeductible: 2500, limitLabel: () => 'Stated value per unit' },
      { code: 'MTC', name: 'Motor truck cargo', mandatory: false, requires: 'AL', limitOptions: [50000, 100000, 250000], defaultLimit: 100000, deductibleOptions: [1000, 2500], defaultDeductible: 1000 }
    ],
    questions: ['radius', 'powerUnits', 'yearsInBusiness', 'commodity', 'hazmat', 'maxMvrPoints', 'accidents3y', 'safetyRating', 'cargoSecurity', 'priorCancellation'],
    authority: 'Binding',
    commission: 15,
    policyLimitAuthority: 2000000,
    policyFee: 250,
    minEarned: 25,
    forms: [
      { id: 'ca0001', number: 'CA 00 01', title: 'Business Auto Coverage Form', mandatory: true },
      { id: 'mcs90', number: 'MCS-90', title: 'Endorsement for Motor Carrier Policies of Insurance for Public Liability', mandatory: true },
      { id: 'mtc', number: 'GB-MTC-01', title: 'Motor Truck Cargo Legal Liability Form', mandatory: true },
      { id: 'ti', number: 'CA 23 17', title: 'Truckers – Trailer Interchange Coverage', mandatory: false },
      { id: 'dx', number: 'GB-DX-02', title: 'Named Driver Exclusion', mandatory: false }
    ],
    eligible: true,
    fit: 'Trucking class · TX · offers all 3 requested coverages',
    appetite: { minYears: 2, powerUnits: [1, 25], noHazmat: true, maxRadiusMiles: 500, maxMvrPoints: 4, safetyRating: 'Satisfactory' }
  },
  {
    id: 'ns-fp',
    release: 'NS-FP-2026.01-RIDGELINE',
    name: 'Fleet Protect',
    carrier: 'Northstar Mutual Insurance Company',
    carrierUnderwriter: 'Priya Raman',
    admitted: true,
    classes: ['Trucking'],
    states: ['TX', 'FL'],
    coverages: [
      { code: 'AL', name: 'Auto liability', mandatory: true, limitOptions: [500000, 1000000, 2000000], defaultLimit: 1000000, deductibleOptions: [0], defaultDeductible: 0, limitLabel: (l) => `${fmt(l)} CSL` },
      { code: 'APD', name: 'Physical damage', mandatory: false, requires: 'AL', limitOptions: [0], defaultLimit: 0, deductibleOptions: [2500], defaultDeductible: 2500, limitLabel: () => 'Stated value per unit' }
    ],
    questions: ['radius', 'powerUnits', 'yearsInBusiness', 'priorCancellation'],
    authority: 'Brokerage',
    commission: 12.5,
    policyLimitAuthority: 1000000,
    policyFee: 150,
    minEarned: 25,
    forms: [
      { id: 'ca0001', number: 'CA 00 01', title: 'Business Auto Coverage Form', mandatory: true },
      { id: 'mcs90', number: 'MCS-90', title: 'Endorsement for Motor Carrier Policies of Insurance for Public Liability', mandatory: true },
      { id: 'hna', number: 'CA 20 54', title: 'Employee Hired Autos', mandatory: false }
    ],
    eligible: true,
    fit: 'Trucking class · TX · no motor truck cargo coverage',
    appetite: { minYears: 3, powerUnits: [1, 15], noHazmat: true, maxRadiusMiles: 500 }
  },
  {
    id: 'hc-fs',
    release: 'HC-SFS-2026.02-RIDGELINE',
    name: 'Small Fleet Select',
    carrier: 'Heartland Casualty Company',
    carrierUnderwriter: 'Gwen Alvarez',
    admitted: true,
    classes: ['Trucking'],
    states: ['TX', 'OK', 'LA', 'AR', 'KS'],
    coverages: [
      { code: 'AL', name: 'Auto liability', mandatory: true, limitOptions: [750000, 1000000], defaultLimit: 1000000, deductibleOptions: [0], defaultDeductible: 0, limitLabel: (l) => `${fmt(l)} CSL` },
      { code: 'APD', name: 'Physical damage', mandatory: false, requires: 'AL', limitOptions: [0], defaultLimit: 0, deductibleOptions: [2500, 5000], defaultDeductible: 2500, limitLabel: () => 'Stated value per unit' },
      { code: 'MTC', name: 'Motor truck cargo', mandatory: false, requires: 'AL', limitOptions: [50000, 100000], defaultLimit: 100000, deductibleOptions: [1000, 2500], defaultDeductible: 1000 }
    ],
    questions: ['radius', 'powerUnits', 'yearsInBusiness', 'hazmat', 'maxMvrPoints', 'priorCancellation'],
    authority: 'Brokerage',
    commission: 12,
    policyLimitAuthority: 1000000,
    policyFee: 200,
    minEarned: 25,
    forms: [
      { id: 'ca0001', number: 'CA 00 01', title: 'Business Auto Coverage Form', mandatory: true },
      { id: 'mcs90', number: 'MCS-90', title: 'Endorsement for Motor Carrier Policies of Insurance for Public Liability', mandatory: true },
      { id: 'mtc', number: 'HC-MTC-01', title: 'Motor Truck Cargo Form', mandatory: true }
    ],
    eligible: true,
    fit: 'Trucking class · programme for fleets of up to 5 power units',
    appetite: { minYears: 3, powerUnits: [1, 5], noHazmat: true, maxRadiusMiles: 300, maxMvrPoints: 3 }
  },
  {
    id: 'ns-bas',
    release: 'NS-BAS-2026.03-RIDGELINE',
    name: 'Business Auto Select',
    carrier: 'Northstar Mutual Insurance Company',
    carrierUnderwriter: 'Priya Raman',
    admitted: true,
    classes: ['Commercial Fleet'],
    states: ['TX', 'FL', 'GA'],
    coverages: [],
    questions: [],
    authority: 'Binding',
    commission: 12.5,
    policyLimitAuthority: 1000000,
    policyFee: 150,
    minEarned: 25,
    forms: [],
    eligible: false,
    fit: 'Class is Commercial Fleet; for-hire trucking is not eligible'
  },
  {
    id: 'cp-cgl', release: 'CP-CGL-2026.02-RIDGELINE', name: 'Contractors General Liability', carrier: 'Cedar Point Insurance Company', carrierUnderwriter: 'Alan Whitfield', admitted: false, classes: ['Contractors'], states: ['TX', 'OK', 'LA'],
    coverages: [], questions: [], authority: 'Binding', commission: 12.5, policyLimitAuthority: 1000000, policyFee: 150, minEarned: 25, forms: [], eligible: false, fit: 'Contractors class', line: 'General liability'
  },
  {
    id: 'ns-bop', release: 'NS-BOP-2026.01-RIDGELINE', name: 'Main Street BOP', carrier: 'Northstar Mutual Insurance Company', carrierUnderwriter: 'Priya Raman', admitted: true, classes: ['Small Business'], states: ['TX', 'FL'],
    coverages: [], questions: [], authority: 'Binding', commission: 12.5, policyLimitAuthority: 1000000, policyFee: 150, minEarned: 25, forms: [], eligible: false, fit: 'Small business class', line: 'Business owners'
  },
  {
    id: 'gb-hab', release: 'GB-HAB-2026.03-RIDGELINE', name: 'Habitational Package', carrier: 'Granite Bay Insurance Company', carrierUnderwriter: 'Daniel Okafor', admitted: false, classes: ['Habitational'], states: ['TX', 'OK', 'NM'],
    coverages: [], questions: [], authority: 'Binding', commission: 12.5, policyLimitAuthority: 1000000, policyFee: 150, minEarned: 25, forms: [], eligible: false, fit: 'Habitational class', line: 'Property'
  },
  {
    id: 'cp-rest', release: 'CP-RST-2026.01-RIDGELINE', name: 'Restaurant Package', carrier: 'Cedar Point Insurance Company', carrierUnderwriter: 'Alan Whitfield', admitted: true, classes: ['Restaurants'], states: ['TX', 'LA'],
    coverages: [], questions: [], authority: 'Binding', commission: 12.5, policyLimitAuthority: 1000000, policyFee: 150, minEarned: 25, forms: [], eligible: false, fit: 'Restaurant class', line: 'Package'
  }
];

// ---------------------------------------------------------------------------
// Third-party checks (mapping kept in the workbench)
// ---------------------------------------------------------------------------
export const CHECKS = [
  { id: 'mvr', source: 'LexisNexis', name: 'Motor vehicle records', scope: '7 drivers', cost: 7 * 14.5, purpose: 'Fill', reason: 'Long Haul Advantage rates on driver violation points; the broker did not send them', api: { provider: 'LexisNexis Risk Solutions', product: 'Motor Vehicle Records API', method: 'POST', endpoint: 'https://api.risk.lexisnexis.com/v2/mvr/orders', turnaround: 'returns in about 30 seconds', returns: 'Licence status, points and violations with dates for each driver' } },
  { id: 'fmcsa', source: 'FMCSA', name: 'USDOT 3184527 safety and crash record', scope: '1 carrier', cost: 0, purpose: 'Verify', reason: 'Confirm safety rating and the "no accidents" answer on ACORD 125', api: { provider: 'FMCSA', product: 'QCMobile carrier API', method: 'GET', endpoint: 'https://mobile.fmcsa.dot.gov/qc/services/carriers/3184527?webKey=••••', turnaround: 'returns in a few seconds', returns: 'Operating authority, safety rating, safety category percentiles, out-of-service rates and 24 months of crashes' } },
  { id: 'business', source: 'Business data', name: 'Business identity and firmographics', scope: '1 entity', cost: 35, purpose: 'Verify', reason: 'Confirm legal entity and years in business', api: { provider: 'Dun & Bradstreet', product: 'Identity Resolution API', method: 'POST', endpoint: 'https://plus.dnb.com/v1/match/cleanseMatch', turnaround: 'returns in about 5 seconds', returns: 'Legal entity match, start date and employee count' } }
];

export const MVR_RESULTS = [
  { driver: 'Rosa Delgado', licence: 'TX 31884207', status: 'Valid', points: 0, violations: '—' },
  { driver: 'James Whitaker', licence: 'TX 27719054', status: 'Valid', points: 0, violations: '—' },
  { driver: 'Tomas Reyes', licence: 'TX 40355128', status: 'Valid', points: 5, violations: 'Speeding 15+ over, Jun 2025 (3) · HOS logbook, Nov 2024 (2)' },
  { driver: 'Kevin Pham', licence: 'TX 29046631', status: 'Valid', points: 0, violations: '—' },
  { driver: 'Lamar Gibson', licence: 'OK D402871395', status: 'Valid', points: 2, violations: 'Improper lane change, Feb 2025 (2)' },
  { driver: 'Darnell Brooks', licence: 'TX 48210937', status: 'Valid', points: 0, violations: '—' },
  { driver: 'Shawn McAllister', licence: 'TX 25510893', status: 'Valid', points: 0, violations: '—' }
];

export const FMCSA_RESULT = {
  authority: 'Active · common and contract carrier since Apr 2016',
  safetyRating: 'Satisfactory',
  crashes: [{ date: 'Aug 14, 2025', place: 'I-20 westbound, Shreveport, LA', type: 'Tow-away', injuries: 0, fatalities: 0 }],
  oos: 'Vehicle 19% (national 21%) · driver 4.1% (national 6%)',
  basics: 'Unsafe driving 38% · HOS compliance 58% · vehicle maintenance 44% · no alerts',
  // FMCSA intervention thresholds for general carriers: 65% (unsafe driving, HOS) and 80% (vehicle maintenance)
  basicsData: [
    { name: 'Unsafe driving', pct: 38, threshold: 65 },
    { name: 'Hours of service compliance', pct: 58, threshold: 65 },
    { name: 'Vehicle maintenance', pct: 44, threshold: 80 }
  ]
};

export const BUSINESS_RESULT = {
  legalName: 'Red River Freight Lines, LLC',
  formed: 'Mar 08, 2016 · Texas',
  revenue: '$3.4M',
  employees: '11',
  match: 'Name, FEIN and address match the submission'
};

// ---------------------------------------------------------------------------
// Loss history by policy term
// ---------------------------------------------------------------------------
export type LossTerm = {
  carrier: string;
  term: string;
  premium: number;
  paidOpen: number;
  paidClosed: number;
  reserve: number;
  openClaims: number;
  closedClaims: number;
  source: string;
};

export const LOSS_TERMS: LossTerm[] = [
  { carrier: 'Great Plains Casualty', term: 'Jan 15, 2026 – Jan 15, 2027', premium: 96400, paidOpen: 0, paidClosed: 0, reserve: 0, openClaims: 0, closedClaims: 0, source: 'GreatPlains_LossRuns_RedRiver.pdf' },
  { carrier: 'Great Plains Casualty', term: 'Jan 15, 2025 – Jan 15, 2026', premium: 91200, paidOpen: 0, paidClosed: 0, reserve: 0, openClaims: 0, closedClaims: 0, source: 'GreatPlains_LossRuns_RedRiver.pdf' },
  { carrier: 'Great Plains Casualty', term: 'Jan 15, 2024 – Jan 15, 2025', premium: 87500, paidOpen: 0, paidClosed: 18200, reserve: 0, openClaims: 0, closedClaims: 1, source: 'GreatPlains_LossRuns_RedRiver.pdf' },
  { carrier: 'Great Plains Casualty', term: 'Jan 15, 2023 – Jan 15, 2024', premium: 82900, paidOpen: 0, paidClosed: 1850, reserve: 0, openClaims: 0, closedClaims: 1, source: 'GreatPlains_LossRuns_RedRiver.pdf' }
];

export const LOSS_TERMS_FROM_BROKER: LossTerm[] = [
  { carrier: 'Brazos Valley Mutual', term: 'Jan 15, 2022 – Jan 15, 2023', premium: 71600, paidOpen: 0, paidClosed: 42000, reserve: 0, openClaims: 0, closedClaims: 1, source: 'BrazosValley_LossRuns_RedRiver.pdf' },
  { carrier: 'Brazos Valley Mutual', term: 'Jan 15, 2021 – Jan 15, 2022', premium: 66300, paidOpen: 0, paidClosed: 0, reserve: 0, openClaims: 0, closedClaims: 0, source: 'BrazosValley_LossRuns_RedRiver.pdf' }
];

// ---------------------------------------------------------------------------
// Rating (Product Studio raters: base rate × factors × account factor)
// ---------------------------------------------------------------------------
export type Answers = Record<string, string>;
export type Fee = { id: string; name: string; amount: number; taxable: boolean };
export type MarketTerms = {
  limits: Record<string, number>;
  deductibles: Record<string, number>;
  credits: Record<string, number>; // underwriter credit (-) or debit (+) % per coverage
  creditReasons: Record<string, string>;
  commission?: number; // override, never above the distribution rate
  commissionReason?: string;
  tria?: boolean; // terrorism coverage accepted by the insured
  shortReasons?: Record<string, string>; // why a coverage is not offered or is below what the broker asked
  fees: Fee[]; // additional fees beyond the product policy fee
  forms: Record<string, boolean>;
};

/** Fees an underwriter may add. Amounts are defaults and can be changed. */
export const FEE_CATALOG: Fee[] = [
  { id: 'inspection', name: 'Inspection fee', amount: 350, taxable: true },
  { id: 'reports', name: 'MVR and report fee', amount: 102, taxable: true },
  { id: 'loss-control', name: 'Loss control survey fee', amount: 450, taxable: true }
];
export type RatedLine = { code: string; name: string; premium: number; steps: string[] };

const round = (n: number) => Math.round(n);
const pct = (f: number) => (f === 1 ? 'no change' : `${f > 1 ? '+' : '−'}${Math.round(Math.abs(f - 1) * 100)}%`);

export function rateMarket(productId: string, answers: Answers, terms: MarketTerms, vehicles: { vehicleType: string; statedAmount: number; year: number }[]): RatedLine[] {
  const tractors = vehicles.filter((v) => v.vehicleType === 'Tractor');
  const stated = vehicles.reduce((n, v) => n + v.statedAmount, 0);
  const radiusLong = (answers.radius || '').startsWith('Long');
  const years = Number(answers.yearsInBusiness) || 0;
  const accountFactor = Math.min(1.5, Math.max(0.85, (tractors.length >= 5 ? 0.9 : 1) + (years >= 3 ? -0.05 : 0.15) + 0.13));

  if (productId === 'gb-lha') {
    const mvr = Number(answers.maxMvrPoints || 0);
    const mvrF = mvr >= 5 ? 1.12 : mvr >= 3 ? 1.05 : 1;
    const radiusF = radiusLong ? 1.2 : (answers.radius || '').startsWith('Local') ? 0.9 : 1.05;
    const crashF = answers.accidents3y === 'Yes' ? 1.08 : 1;
    const limitF = terms.limits.AL >= 2000000 ? 1.18 : terms.limits.AL <= 750000 ? 0.92 : 1;
    const alBase = tractors.length * 9600;
    const al = alBase * radiusF * mvrF * crashF * limitF * accountFactor;
    const dedF = { 1000: 1.08, 2500: 1, 5000: 0.92, 10000: 0.85 }[terms.deductibles.APD] ?? 1;
    const apdBase = stated * 0.019;
    const apd = apdBase * dedF * accountFactor;
    const theftF = 1.15;
    const securityF = (answers.cargoSecurity || '').startsWith('Gated, lit') ? 0.95 : 1;
    const mtcBase = 3900 * (terms.limits.MTC / 100000);
    const mtc = mtcBase * theftF * securityF * accountFactor;
    return [
      { code: 'AL', name: 'Auto liability', premium: round(al), steps: [`Base ${fmt(alBase)} (${tractors.length} TX tractors × $9,600)`, `Radius ${answers.radius || '—'}: ${pct(radiusF)}`, `Highest MVR ${mvr} pts: ${pct(mvrF)}`, `Accident in last 3 years: ${pct(crashF)}`, `Limit ${fmt(terms.limits.AL)}: ${pct(limitF)}`, `Account adjustment: ${pct(accountFactor)}`] },
      { code: 'APD', name: 'Physical damage', premium: round(apd), steps: [`Base ${fmt(round(apdBase))} (1.9% of ${fmt(stated)} stated value)`, `Deductible ${fmt(terms.deductibles.APD)}: ${pct(dedF)}`, `Account adjustment: ${pct(accountFactor)}`] },
      { code: 'MTC', name: 'Motor truck cargo', premium: round(mtc), steps: [`Base ${fmt(round(mtcBase))} for ${fmt(terms.limits.MTC)} limit`, `Cargo theft in last 3 years: ${pct(theftF)}`, `Secured yard: ${pct(securityF)}`, `Account adjustment: ${pct(accountFactor)}`] }
    ];
  }
  if (productId === 'hc-fs') {
    const radF = radiusLong ? 1.25 : (answers.radius || '').startsWith('Local') ? 0.92 : 1.08;
    const alBase = tractors.length * 7400;
    const al = alBase * radF * accountFactor;
    const apdBase = stated * 0.021;
    const dedF = { 2500: 1, 5000: 0.93 }[terms.deductibles.APD] ?? 1;
    const apd = apdBase * dedF * accountFactor;
    const mtcBase = 3300 * (terms.limits.MTC / 100000);
    const mtc = mtcBase * accountFactor;
    return [
      { code: 'AL', name: 'Auto liability', premium: round(al), steps: [`Base ${fmt(alBase)} (${tractors.length} tractors × $7,400)`, `Radius ${answers.radius || '—'}: ${pct(radF)}`, `Account adjustment: ${pct(accountFactor)}`] },
      { code: 'APD', name: 'Physical damage', premium: round(apd), steps: [`Base ${fmt(round(apdBase))} (2.1% of ${fmt(stated)} stated value)`, `Deductible ${fmt(terms.deductibles.APD)}: ${pct(dedF)}`, `Account adjustment: ${pct(accountFactor)}`] },
      { code: 'MTC', name: 'Motor truck cargo', premium: round(mtc), steps: [`Base ${fmt(round(mtcBase))} for ${fmt(terms.limits.MTC)} limit`, `Account adjustment: ${pct(accountFactor)}`] }
    ];
  }
  // Northstar Fleet Protect
  const typeRadiusF = radiusLong ? 1.3 : 1.15;
  const alBase = tractors.length * 6000;
  const al = alBase * typeRadiusF * accountFactor;
  const band = (v: number) => (v < 50000 ? 0.04 : v < 100000 ? 0.035 : 0.03);
  const apdBase = vehicles.reduce((n, v) => n + v.statedAmount * band(v.statedAmount), 0);
  const avgAge = vehicles.reduce((n, v) => n + (2027 - v.year), 0) / vehicles.length;
  const ageF = avgAge < 3 ? 1.1 : avgAge < 10 ? 1 : 0.9;
  const apd = apdBase * ageF * accountFactor;
  return [
    { code: 'AL', name: 'Auto liability', premium: round(al), steps: [`Base ${fmt(alBase)} (${tractors.length} TX tractors × $6,000)`, `Tractor and ${radiusLong ? 'long haul' : 'intermediate'} radius: ${pct(typeRadiusF)}`, `Account adjustment: ${pct(accountFactor)}`] },
    { code: 'APD', name: 'Physical damage', premium: round(apd), steps: [`Base ${fmt(round(apdBase))} (3–4% of each unit's value by band)`, `Average unit age ${avgAge.toFixed(1)} yrs: ${pct(ageF)}`, `Account adjustment: ${pct(accountFactor)}`] }
  ];
}

export function premiumSummary(product: Product, lines: RatedLine[], terms: MarketTerms) {
  const adjusted = lines.map((l) => {
    const credit = terms.credits?.[l.code] || 0;
    return { ...l, credit, adjusted: round(l.premium * (1 + credit / 100)) };
  });
  const rated = lines.reduce((n, l) => n + l.premium, 0);
  const premium = adjusted.reduce((n, l) => n + l.adjusted, 0);
  const fees: Fee[] = [{ id: 'policy', name: 'Policy fee', amount: product.policyFee, taxable: true }, ...(terms.fees || [])];
  const feeTotal = fees.reduce((n, x) => n + x.amount, 0);
  const taxableBase = premium + fees.filter((x) => x.taxable).reduce((n, x) => n + x.amount, 0);
  const tria = terms.tria ? round(premium * 0.01) : 0;
  const slTax = product.admitted ? 0 : round((taxableBase + tria) * 0.0485);
  const stamping = product.admitted ? 0 : round((taxableBase + tria) * 0.0004);
  const commissionRate = terms.commission ?? product.commission;
  const commission = round(premium * (commissionRate / 100));
  return { rated, creditAmount: premium - rated, premium, lines: adjusted, fees, fee: feeTotal, slTax, stamping, tria, total: premium + feeTotal + tria + slTax + stamping, commission, commissionRate };
}

// ---------------------------------------------------------------------------
// Market eligibility · the submission checked against each product's appetite
// ---------------------------------------------------------------------------
export type RuleResult = 'Meets' | 'Refer' | 'Fails' | 'Needs data';
export type Rule = { key: string; label: string; requirement: string; actual: string; result: RuleResult; note?: string };
export type RiskContext = { states: string[]; yearsInBusiness: number; powerUnits: number; hazmat: boolean };

export function evaluateProduct(p: Product, ctx: RiskContext): Rule[] {
  const rules: Rule[] = [];
  const isTrucking = p.classes.includes('Trucking');
  rules.push({ key: 'class', label: 'Class of business', requirement: p.classes.join(', '), actual: 'Trucking · for-hire dry van', result: isTrucking ? 'Meets' : 'Fails', note: isTrucking ? undefined : `Written for ${p.classes.join(', ').toLowerCase()} only` });
  if (!isTrucking) return rules;

  const inside = ctx.states.filter((st) => p.states.includes(st));
  const outside = ctx.states.filter((st) => !p.states.includes(st));
  rules.push({
    key: 'states', label: 'Operating states', requirement: p.states.join(', '), actual: ctx.states.join(', '),
    result: inside.length === 0 ? 'Fails' : outside.length ? 'Refer' : 'Meets',
    note: outside.length ? `${outside.join(', ')} outside the filing` : undefined
  });
  const a = p.appetite;
  if (!a) return rules;
  if (a.minYears != null) rules.push({ key: 'years', label: 'Years in business', requirement: `${a.minYears}+ years`, actual: `${ctx.yearsInBusiness} years`, result: ctx.yearsInBusiness >= a.minYears ? 'Meets' : 'Fails' });
  if (a.powerUnits) rules.push({ key: 'units', label: 'Power units', requirement: `${a.powerUnits[0]} to ${a.powerUnits[1]}`, actual: `${ctx.powerUnits}`, result: ctx.powerUnits >= a.powerUnits[0] && ctx.powerUnits <= a.powerUnits[1] ? 'Meets' : 'Fails' });
  if (a.noHazmat) rules.push({ key: 'hazmat', label: 'Hazardous materials', requirement: 'Not hauled', actual: ctx.hazmat ? 'Hauled' : 'None', result: ctx.hazmat ? 'Fails' : 'Meets' });
  if (a.maxRadiusMiles) rules.push({ key: 'radius', label: 'Radius', requirement: `Up to ${a.maxRadiusMiles} miles`, actual: 'Not on the application', result: 'Needs data', note: 'Ask broker' });
  if (a.maxMvrPoints != null) rules.push({ key: 'mvr', label: 'Driver MVR points', requirement: `${a.maxMvrPoints} or fewer per driver`, actual: 'Not run yet', result: 'Needs data', note: 'LexisNexis MVR' });
  if (a.safetyRating) rules.push({ key: 'safety', label: 'FMCSA safety rating', requirement: a.safetyRating, actual: 'Not checked yet', result: 'Needs data', note: 'FMCSA' });
  return rules;
}

/** Where each answer a product needs will come from. */
export function dataReadiness(p: Product) {
  const qs = p.questions.map((k) => QUESTIONS.find((q) => q.key === k)!).filter(Boolean);
  return {
    total: qs.length,
    submission: qs.filter((q) => q.prefill).length,
    checks: qs.filter((q) => !q.prefill && q.check).length,
    broker: qs.filter((q) => !q.prefill && !q.check).length
  };
}
