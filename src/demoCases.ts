// ============================================================================
// DEMO SCENARIOS
// Prototype assumptions: submissions arrive from the broker portal (source 'Broker')
// or by email (source 'Email') and are already extracted into the case; products and
// their rater come from Product Studio. No real data flows anywhere.
// Each case below is one demo scenario. See DEMO_SCENARIOS.md for the walkthrough.
// ============================================================================

export const DEMO_TODAY = '2026-12-08';
const TODAY = DEMO_TODAY;

type Claim = { id: string; date: string; type: string; status: 'Open' | 'Closed'; paid: number; reserve?: number; note?: string };

const party = (role: string, name: string, state: string, licenseNo: string, licenseExpiry: string, extra: Record<string, unknown> = {}) => ({
  role, name, state, stateAllowed: true, licenseNo, licenseStatus: 'Valid', licenseExpiry,
  sanctions: 'Clear', sanctionsList: 'Sanctions List', sanctionsDetail: 'No match',
  watchlist: 'Clear', watchlistName: 'Internal Watchlist', watchlistDetail: 'No match', overall: 'PASS',
  ...extra
});

const carrierParty = (carrier: string, naic: string, state: string) => party('Carrier', carrier, state, naic, 'Perpetual');

const row = (group: string, field: string, brokerVal: string, globalVal: string, govVal: string, material: boolean, status: 'Match' | 'Mismatch' = 'Match') =>
  ({ group, field, brokerVal, globalVal, govVal, status, material });

/** Product Studio rater output: base premium, schedule credit/debit, fees and commission. */
const rating = (basePremium: number, creditDebitPct: number, rated: { at: string } | null = null) => {
  const creditDebit = Math.round((basePremium * creditDebitPct) / 100);
  const surplusLinesTax = Math.round(basePremium * 0.015);
  const brokerCommission = Math.round((basePremium + creditDebit) * 0.125);
  return {
    exported: Boolean(rated),
    imported: Boolean(rated),
    ratingEngineHit: Boolean(rated),
    lastRatedAt: rated?.at ?? null,
    basePremium,
    surplusLinesTax,
    creditDebit,
    brokerCommission,
    totalPremium: basePremium + creditDebit + surplusLinesTax + brokerCommission
  };
};

const usd = (value: number) => `$${value.toLocaleString('en-US')}`;

const noHandoff = { brokerSent: false, pasSent: false, accountingSent: false };

// ---------------------------------------------------------------------------
// Premiums (computed once so messages and quotes quote the same figures)
// ---------------------------------------------------------------------------
const abcRating = rating(31200, -2);
const brightwaterRating = rating(16800, 0);
const harborRating = rating(76800, 0);
const meridianRating = rating(57600, -3);
const pinePeakRating = rating(46400, 0);
const summitRating = rating(82000, -2);
const ironwoodRating = rating(150000, 0);
const northwindRating = rating(276000, -3.5, { at: 'Dec 05, 2026 · 10:40 AM' });
const cedarRating = rating(105000, -2, { at: 'Nov 28, 2026 · 3:05 PM' });

export const INITIAL_CASES: any[] = [
  // -------------------------------------------------------------------------
  // S1 · Clean new business, end to end (Intake → Bind within authority)
  // -------------------------------------------------------------------------
  {
    id: 'UW-2849',
    submissionId: 'BRK-SUB-10001',
    source: 'Broker',
    receivedAt: 'Dec 08, 2026 · 10:05 AM',
    insuredName: 'ABC Trucking LLC',
    transactionType: 'NBS',
    caseCategory: 'New business',
    lineName: 'Commercial auto',
    lineCode: 'AUTOB',
    product: '',
    carrier: 'Example Insurance Company (NAIC 12345)',
    submissionDescription: 'Commercial auto and motor truck cargo for interstate freight operations',
    quoteDueDate: '2026-12-11',
    submissionNote: 'Seeking coverage for two commercial vehicles and general freight operations.',
    stageLabel: 'Intake verification',
    premiumDisplay: abcRating.totalPremium,
    dueLabel: 'Dec 11 · 5:00 PM',
    stepperIndex: 1,
    statusBadge: 'New ACORD submission',
    ownerId: 'UW-01',
    broker: { agency: 'ABC Insurance Agency', producerName: 'John Broker', email: 'broker@example.com', licenseNo: 'TX-994012' },
    insured: {
      name: 'ABC Trucking LLC',
      address: '100 Main Street, Dallas, TX 75001',
      fein: '75-3318402',
      naics: '484121 - General Freight Trucking, Long-Distance',
      tiv: 130000,
      lossRatio: 5,
      yearsInBusiness: 10,
      locations: 1,
      proposedState: 'TX',
      effectiveDate: '2027-01-01',
      policyLimit: '$1,000,000 Auto Liability · $100,000 Cargo',
      primaryContact: 'Sarah Miller · Fleet Manager',
      usDOTNumber: 'USDOT 1234567',
      mcNumber: 'MC-654321'
    },
    acordDetails: {
      form127: {
        operationsDescription: 'Interstate freight transportation',
        radiusOfOperations: 'LongHaul',
        statesOfOperation: ['TX', 'OK', 'CA'],
        annualMileage: 240000,
        commoditiesTransported: ['GeneralFreight'],
        requestedCoverages: [
          { coverageCode: 'AUTO_LIABILITY', limit: '$1,000,000' },
          { coverageCode: 'PHYSICAL_DAMAGE', limit: '$130,000', deductible: '$2,500 deductible' },
          { coverageCode: 'UNINSURED_MOTORIST', limit: '$100,000' }
        ]
      },
      vehicleValuationMethod: 'Stated amount',
      garagingLocations: [
        { address: '100 Main Street, Dallas, TX 75001', locationType: 'Secured truck yard', garagedUnits: 2, parking: 'Fenced outdoor parking' }
      ],
      vehicles: [
        { vehicleNumber: 1, vin: '3AKJHHDR5NSNA1234', year: 2024, make: 'Freightliner', model: 'Cascadia', vehicleType: 'Tractor', statedAmount: 85000, garagingAddress: 'Dallas, TX 75001', usage: 'Commercial' },
        { vehicleNumber: 2, vin: '1FTFW1E50MFA12345', year: 2023, make: 'Ford', model: 'F-150', vehicleType: 'Pickup', statedAmount: 45000, garagingAddress: 'Dallas, TX 75001', usage: 'Commercial' }
      ],
      drivers: [
        { driverNumber: 1, firstName: 'John', lastName: 'Smith', dateOfBirth: '1985-05-15', licenseNumber: 'REDACTED', licenseState: 'TX', yearsOfExperience: 15, driverStatus: 'Active' },
        { driverNumber: 2, firstName: 'Maria', lastName: 'Lopez', dateOfBirth: '1991-02-03', licenseNumber: 'REDACTED', licenseState: 'TX', yearsOfExperience: 8, driverStatus: 'Active' }
      ],
      cargo: { requested: true, commodities: ['GeneralFreight'], requestedLimit: 100000, deductible: 1000, operatingRadius: 'LongHaul' },
      documents: [
        { documentId: 'DOC-1001', documentType: 'SignedApplication', fileName: 'ACORD_125_127_ABC_Trucking.pdf', size: '312 KB' },
        { documentId: 'DOC-1002', documentType: 'LossRuns', fileName: 'ABC_Trucking_LossRuns_5yr.pdf', size: '248 KB' }
      ]
    },
    riskProfile: {
      deductible: '$2,500 physical damage · $1,000 cargo',
      nonAdmitted: false,
      mvrMaxPoints: 0,
      additionalParties: [{ name: 'Lone Star Equipment Finance', role: 'loss payee' }],
      claims: [
        { id: 'CLM-AT-2407', date: '2024-07-22', type: 'Cargo · water damage', status: 'Closed', paid: 9400 }
      ] as Claim[],
      trucking: {
        safetyRating: 'Satisfactory', radius: 'Long haul · TX, OK, CA', commodity: 'General freight',
        powerUnits: 2, drivers: 2, youngestDriverAge: 35, oldestVehicleYears: 3, eld: true, dashcams: true,
        avgVehicleAge: '2.5 yrs', avgDriverExperience: '11.5 yrs (min 8 yrs)', avgDriverAge: '38.5 yrs (youngest 35)', driversWith3Pts: 0,
        violations: 0, accidents: 0, vehicleOos: '12% (ref 21%)', driverOos: '0% (ref 6%)',
        csa: [
          { cat: 'Unsafe driving', pct: 14, alert: 65 }, { cat: 'Crash indicator', pct: 8, alert: 65 },
          { cat: 'Hours-of-service compliance', pct: 19, alert: 65 }, { cat: 'Vehicle maintenance', pct: 31, alert: 80 },
          { cat: 'Driver fitness', pct: 6, alert: 80 }, { cat: 'Controlled substances / alcohol', pct: 0, alert: 80 }
        ]
      }
    },
    eligibility: {
      overallStatus: 'PASS',
      parties: [
        party('Producer', 'ABC Insurance Agency (John Broker)', 'TX', 'TX-994012', '2027-09-30'),
        party('Insured', 'ABC Trucking LLC (USDOT 1234567)', 'TX', 'MC-654321', '2027-12-01'),
        party('Underwriter', 'Elena Rostova', 'TX', 'UW-TX-8820', '2028-01-01'),
        carrierParty('Example Insurance Company', 'NAIC-12345', 'TX')
      ],
      complianceLog: null
    },
    triage: [
      row('Insured details', 'Legal Entity Name', 'ABC Trucking LLC', 'ABC Trucking LLC', 'ABC Trucking LLC', false),
      row('Insured details', 'Address', '100 Main Street, Dallas, TX 75001', '100 Main St, Dallas, TX 75001', '100 Main St, Dallas, TX 75001', true),
      row('Insured details', 'USDOT / MC Authority', 'USDOT 1234567 / MC-654321', 'USDOT 1234567 / MC-654321', 'Active interstate authority', true),
      row('Driver info', 'Driver MVRs (2 drivers)', '2 drivers · 8–15 yrs experience', 'N/A', '0 violations · valid CDLs', false),
      row('Loss run history', '5-Yr Prior Claims', '1 claim ($9,400 incurred)', 'N/A', '1 claim ($9,400 incurred)', false)
    ],
    referralTrail: [],
    quoteConditions: [],
    rating: abcRating,
    messages: [
      { id: 'MSG-2849-1', sender: 'Broker', author: 'John Broker (ABC Insurance Agency)', timestamp: 'Dec 08 · 10:05 AM', text: 'ACORD 125, 127, 129 and 163 submitted through the broker portal with 5-year loss runs.', attachment: 'ACORD_125_127_ABC_Trucking.pdf' }
    ],
    decision: null,
    handoff: noHandoff
  },

  // -------------------------------------------------------------------------
  // S2 · Email submission with incomplete intake (no coverage requested)
  // -------------------------------------------------------------------------
  {
    id: 'UW-2852',
    submissionId: 'EML-SUB-20417',
    source: 'Email',
    receivedAt: 'Dec 08, 2026 · 8:42 AM',
    insuredName: 'Brightwater Dental Partners',
    transactionType: 'NBS',
    caseCategory: 'New business',
    lineName: 'General liability',
    lineCode: 'CGL',
    product: '',
    carrier: 'Northstar Mutual',
    submissionDescription: 'General liability for a three-office dental group',
    quoteDueDate: '2026-12-09',
    submissionNote: 'Broker email had ACORD 125 attached; ACORD 126 coverage page was not included.',
    stageLabel: 'Intake verification',
    premiumDisplay: brightwaterRating.totalPremium,
    dueLabel: 'Tomorrow · 12:00 PM',
    stepperIndex: 1,
    statusBadge: 'Email submission',
    ownerId: 'UW-01',
    brokerSubmissionFields: [
      { name: 'Email subject', value: 'New GL submission – Brightwater Dental Partners' },
      { name: 'Extracted from', value: 'Email body and ACORD 125 PDF' }
    ],
    requestedCoverages: [],
    broker: { agency: 'Hub International', producerName: 'Sophia Alvarez', email: 'salvarez@hub.example.com', licenseNo: 'CA-0H44120' },
    insured: {
      name: 'Brightwater Dental Partners',
      address: '2150 Fifth Ave, San Diego, CA 92101',
      fein: '33-1840297',
      naics: '621210 - Offices of Dentists',
      tiv: 2100000,
      lossRatio: 0,
      yearsInBusiness: 9,
      locations: 3,
      proposedState: 'CA',
      effectiveDate: '2027-01-15',
      policyLimit: 'Not stated in email',
      primaryContact: 'Dr. Priya Nair · Managing Partner'
    },
    riskProfile: {
      deductible: 'Not stated',
      nonAdmitted: false,
      additionalParties: [],
      claims: [] as Claim[]
    },
    eligibility: {
      overallStatus: 'PASS',
      parties: [
        party('Producer', 'Hub International (Sophia Alvarez)', 'CA', 'CA-0H44120', '2027-11-30'),
        party('Insured', 'Brightwater Dental Partners', 'CA', 'CA-DBC-55012', '2027-08-31'),
        party('Underwriter', 'Elena Rostova', 'CA', 'UW-CA-4410', '2028-01-01'),
        carrierParty('Northstar Mutual', 'NAIC-19402', 'CA')
      ],
      complianceLog: null
    },
    triage: [
      row('Insured details', 'Legal Entity Name', 'Brightwater Dental Partners', 'Brightwater Dental Partners PC', 'Brightwater Dental Partners PC', false),
      row('Insured details', 'Primary Address', '2150 Fifth Ave, San Diego, CA', '2150 5th Ave, San Diego, CA', '2150 5th Ave, San Diego, CA', true),
      row('Insured details', 'FEIN / Tax ID', '33-1840297', '33-1840297', '33-1840297', true),
      row('Insured details', 'Industry / NAICS', '621210 (Dentists)', '621210 (Dentists)', '621210 (Dentists)', true),
      row('Loss run history', '5-Yr Prior Claims & Losses', '0 claims ($0)', 'N/A', '0 claims ($0)', false)
    ],
    referralTrail: [],
    quoteConditions: [],
    rating: brightwaterRating,
    messages: [
      { id: 'MSG-2852-1', sender: 'Broker', author: 'Sophia Alvarez (Hub International)', timestamp: 'Dec 08 · 8:42 AM', text: 'Please quote GL for Brightwater Dental, three offices in San Diego. Application attached; renewal date Jan 15.', attachment: 'Brightwater_ACORD125.pdf' }
    ],
    decision: null,
    handoff: noHandoff
  },

  // -------------------------------------------------------------------------
  // S3 · Renewal with data conflicts found in triage (NAICS + undisclosed claim)
  // -------------------------------------------------------------------------
  {
    id: 'UW-2841',
    submissionId: 'BRK-SUB-09872',
    source: 'Broker',
    receivedAt: 'Dec 07, 2026 · 4:15 PM',
    insuredName: 'Harbor Point Construction',
    transactionType: 'RWL',
    caseCategory: 'Renewals',
    lineName: 'General liability',
    lineCode: 'CGL',
    product: 'Contractors General Liability',
    carrier: 'Northstar Mutual',
    submissionDescription: 'Renewal of contractors GL; insured requests flat renewal terms',
    quoteDueDate: '2026-12-08',
    submissionNote: 'Expiring premium $84,900. Updated 5-year loss runs and project schedule attached.',
    brokerSubmissionFields: [
      { name: 'Expiring policy', value: 'NSM-CGL-2025-41180 · expires Jan 01, 2027' },
      { name: 'Expiring premium', value: '$84,900' }
    ],
    requestedCoverages: [{ coverageCode: 'GENERAL_LIABILITY', limit: '$2,000,000' }],
    stageLabel: 'Data conflicts',
    premiumDisplay: harborRating.totalPremium,
    dueLabel: 'Today · 2:00 PM',
    stepperIndex: 2,
    statusBadge: 'Conflicts to resolve',
    ownerId: 'UW-01',
    broker: { agency: 'Marsh McLennan', producerName: 'Claire Bennett', email: 'c.bennett@marsh.example.com', licenseNo: 'CA-0K88412' },
    insured: {
      name: 'Harbor Point Construction',
      address: '450 Embarcadero West, Oakland, CA 94607',
      fein: '94-3829104',
      naics: '236220 - Commercial Building Construction',
      tiv: 4200000,
      lossRatio: 27,
      yearsInBusiness: 7,
      locations: 4,
      proposedState: 'CA',
      effectiveDate: '2027-01-01',
      policyLimit: '$2,000,000 / $4,000,000',
      primaryContact: 'Dana Whitfield · Risk Manager'
    },
    riskProfile: {
      deductible: '$10,000 per occurrence',
      nonAdmitted: false,
      additionalParties: [{ name: 'Port of Oakland', role: 'additional insured' }],
      claims: [
        { id: 'CLM-HP-2203', date: '2022-08-14', type: 'Third-party property damage', status: 'Closed', paid: 64000 },
        { id: 'CLM-HP-2311', date: '2023-11-02', type: 'Bodily injury · site visitor', status: 'Closed', paid: 54400 },
        { id: 'CLM-HP-2506', date: '2025-06-19', type: 'Completed operations', status: 'Open', paid: 9600, reserve: 14000, note: 'Not on broker loss run' }
      ] as Claim[]
    },
    eligibility: {
      overallStatus: 'PASS',
      parties: [
        party('Producer', 'Marsh McLennan (Claire Bennett)', 'CA', 'CA-0K88412', '2027-08-31'),
        party('Insured', 'Harbor Point Construction', 'CA', 'CSLB-991024', '2027-05-15'),
        party('Underwriter', 'Elena Rostova', 'CA', 'UW-CA-4410', '2028-01-01'),
        carrierParty('Northstar Mutual', 'NAIC-19402', 'CA')
      ],
      complianceLog: null
    },
    triage: [
      row('Insured details', 'Legal Entity Name', 'Harbor Point Construction', 'Harbor Point Construction Inc.', 'Harbor Point Construction Inc.', false),
      row('Insured details', 'Primary Address', '450 Embarcadero West, Oakland, CA', '450 Embarcadero W, Oakland, CA', '450 Embarcadero W, Oakland, CA', true),
      row('Insured details', 'FEIN / Tax ID', '94-3829104', '94-3829104', '94-3829104', true),
      row('Insured details', 'Industry / NAICS', '236220 (Commercial Bldg)', '236210 (Industrial Bldg)', '236220 (Commercial Bldg)', true, 'Mismatch'),
      row('Loss run history', '5-Yr Prior Claims & Losses', '2 claims ($118,400 incurred)', 'N/A', '3 claims ($142,000 incurred)', true, 'Mismatch')
    ],
    referralTrail: [],
    quoteConditions: [],
    rating: harborRating,
    messages: [
      { id: 'MSG-2841-1', sender: 'Broker', author: 'Claire Bennett (Marsh McLennan)', timestamp: 'Dec 07 · 4:15 PM', text: 'Renewal submission uploaded with updated 5-year loss runs and project schedule. Insured is requesting flat renewal terms.', attachment: 'HarborPoint_Renewal_App_2027.pdf' }
    ],
    decision: null,
    handoff: noHandoff
  },

  // -------------------------------------------------------------------------
  // S4 · Producer licence expired (eligibility warning)
  // -------------------------------------------------------------------------
  {
    id: 'UW-2838',
    submissionId: 'EML-SUB-20391',
    source: 'Email',
    receivedAt: 'Dec 05, 2026 · 2:30 PM',
    insuredName: 'Meridian Foods Group',
    transactionType: 'NBS',
    caseCategory: 'New business',
    lineName: 'Package · GL + Property',
    lineCode: 'CPKGE',
    product: 'Commercial Package Policy',
    carrier: 'Northstar Mutual',
    submissionDescription: 'Package policy for a frozen food manufacturer with three Chicago sites',
    quoteDueDate: '2026-12-10',
    submissionNote: 'Moving from incumbent carrier at expiry; wants combined GL and property.',
    requestedCoverages: [
      { coverageCode: 'GENERAL_LIABILITY', limit: '$1,000,000' },
      { coverageCode: 'BUILDING', limit: '$4,200,000' },
      { coverageCode: 'BUSINESS_INTERRUPTION', limit: '$500,000' }
    ],
    stageLabel: 'Licence check',
    premiumDisplay: meridianRating.totalPremium,
    dueLabel: 'Dec 10 · 4:30 PM',
    stepperIndex: 2,
    statusBadge: 'Licence warning',
    ownerId: 'UW-01',
    broker: { agency: 'Aon Risk Solutions', producerName: 'David Thorne', email: 'david.thorne@aon.example.com', licenseNo: 'IL-402918' },
    insured: {
      name: 'Meridian Foods Group',
      address: '820 W Fulton Market, Chicago, IL 60607',
      fein: '36-4910284',
      naics: '311412 - Frozen Specialty Food Mfg',
      tiv: 4200000,
      lossRatio: 6,
      yearsInBusiness: 11,
      locations: 3,
      proposedState: 'IL',
      effectiveDate: '2027-01-01',
      policyLimit: '$1,000,000 / $2,000,000 GL · $4,200,000 Property',
      primaryContact: 'Tom Reyes · CFO'
    },
    riskProfile: {
      deductible: '$5,000 property · $0 GL',
      nonAdmitted: false,
      roofAge: 6,
      additionalParties: [{ name: 'First Midwest Bank', role: 'mortgagee' }],
      claims: [
        { id: 'CLM-MF-2409', date: '2024-09-03', type: 'Refrigeration spoilage', status: 'Closed', paid: 18500 }
      ] as Claim[]
    },
    eligibility: {
      overallStatus: 'WARNING',
      parties: [
        party('Producer', 'Aon Risk Solutions (David Thorne)', 'IL', 'IL-402918', '2026-10-31', { licenseStatus: 'Expired', overall: 'WARNING' }),
        party('Insured', 'Meridian Foods Group', 'IL', 'IL-MFG-7741', '2027-06-30'),
        party('Underwriter', 'Elena Rostova', 'IL', 'UW-IL-1182', '2028-01-01'),
        carrierParty('Northstar Mutual', 'NAIC-19402', 'IL')
      ],
      complianceLog: null
    },
    triage: [
      row('Insured details', 'Legal Entity Name', 'Meridian Foods Group', 'Meridian Foods Group LLC', 'Meridian Foods Group LLC', false),
      row('Insured details', 'Primary Address', '820 W Fulton Market, Chicago, IL', '820 W Fulton Market, Chicago, IL', '820 W Fulton Market, Chicago, IL', true),
      row('Insured details', 'FEIN / Tax ID', '36-4910284', '36-4910284', '36-4910284', true),
      row('Insured details', 'Industry / NAICS', '311412 (Frozen Food Mfg)', '311412 (Frozen Food Mfg)', '311412 (Frozen Food Mfg)', true),
      row('Loss run history', '5-Yr Prior Claims & Losses', '1 claim ($18,500 incurred)', 'N/A', '1 claim ($18,500 incurred)', false)
    ],
    referralTrail: [],
    quoteConditions: [],
    rating: meridianRating,
    messages: [],
    decision: null,
    handoff: noHandoff
  },

  // -------------------------------------------------------------------------
  // S5 · Sanctions partial match (compliance block → Admin review)
  // -------------------------------------------------------------------------
  {
    id: 'UW-2819',
    submissionId: 'BRK-SUB-09755',
    source: 'Broker',
    receivedAt: 'Dec 04, 2026 · 11:20 AM',
    insuredName: 'Pine & Peak Hospitality',
    transactionType: 'NBS',
    caseCategory: 'New business',
    lineName: 'General liability',
    lineCode: 'CGL',
    product: 'Commercial General Liability',
    carrier: 'Northstar Mutual',
    submissionDescription: 'GL for two boutique hotels with guest shuttle service',
    quoteDueDate: '2026-12-09',
    submissionNote: 'New ownership group acquired the hotels in 2024.',
    requestedCoverages: [{ coverageCode: 'GENERAL_LIABILITY', limit: '$1,000,000' }],
    stageLabel: 'Compliance hold',
    premiumDisplay: pinePeakRating.totalPremium,
    dueLabel: 'Tomorrow · 10:00 AM',
    stepperIndex: 2,
    statusBadge: 'Compliance blocked',
    ownerId: 'UW-01',
    broker: { agency: 'Lockton Companies', producerName: 'Hannah Abbott', email: 'habbott@lockton.example.com', licenseNo: 'CO-551902' },
    insured: {
      name: 'Pine & Peak Hospitality',
      address: '610 Snowmass Village Rd, Aspen, CO 81611',
      fein: '84-3910442',
      naics: '721110 - Hotels and Motels',
      tiv: 3600000,
      lossRatio: 4,
      yearsInBusiness: 6,
      locations: 2,
      proposedState: 'CO',
      effectiveDate: '2027-01-01',
      policyLimit: '$1,000,000 / $2,000,000',
      primaryContact: 'Marco Bellini · General Manager'
    },
    riskProfile: {
      deductible: '$2,500 per occurrence',
      nonAdmitted: false,
      additionalParties: [],
      claims: [
        { id: 'CLM-PP-2502', date: '2025-02-11', type: 'Slip and fall · lobby', status: 'Closed', paid: 11200 }
      ] as Claim[]
    },
    eligibility: {
      overallStatus: 'BLOCKED',
      parties: [
        party('Producer', 'Lockton Companies (Hannah Abbott)', 'CO', 'CO-551902', '2027-07-31'),
        party('Insured', 'Pine & Peak Hospitality', 'CO', 'CO-BUS-9021', '2027-04-30', {
          sanctions: 'Hit', sanctionsDetail: 'Partial name similarity (84%) with "Peak Holdings Group" — beneficial ownership verification required.',
          watchlist: 'Hit', watchlistDetail: 'Flagged for prior affiliated entity name overlap.', overall: 'BLOCKED'
        }),
        party('Underwriter', 'Elena Rostova', 'CO', 'UW-CO-7120', '2028-01-01'),
        carrierParty('Northstar Mutual', 'NAIC-19402', 'CO')
      ],
      complianceLog: null
    },
    triage: [
      row('Insured details', 'Legal Entity Name', 'Pine & Peak Hospitality', 'Pine & Peak Hospitality LLC', 'Pine & Peak Hospitality LLC', false),
      row('Insured details', 'Primary Address', '610 Snowmass Village Rd, Aspen, CO', '610 Snowmass Village Rd, Aspen, CO', '610 Snowmass Village Rd, Aspen, CO', true),
      row('Insured details', 'FEIN / Tax ID', '84-3910442', '84-3910442', '84-3910442', true),
      row('Insured details', 'Industry / NAICS', '721110 (Hotels and Motels)', '721110 (Hotels and Motels)', '721110 (Hotels and Motels)', true),
      row('Loss run history', '5-Yr Prior Claims & Losses', '1 claim ($11,200)', 'N/A', '1 claim ($11,200 incurred)', false)
    ],
    referralTrail: [],
    quoteConditions: [],
    rating: pinePeakRating,
    messages: [],
    decision: null,
    handoff: noHandoff
  },

  // -------------------------------------------------------------------------
  // S6 · Renewal above the underwriter's TIV guardrail (guardrail referral)
  // -------------------------------------------------------------------------
  {
    id: 'UW-2766',
    submissionId: 'EML-SUB-20288',
    source: 'Email',
    receivedAt: 'Dec 02, 2026 · 9:10 AM',
    insuredName: 'Summit Ridge Properties',
    transactionType: 'RWL',
    caseCategory: 'Renewals',
    lineName: 'Commercial property',
    lineCode: 'PROPC',
    product: 'Commercial Property All-Risk',
    carrier: 'Northstar Mutual',
    submissionDescription: 'Renewal of blanket building cover for four Austin office buildings',
    quoteDueDate: '2026-12-12',
    submissionNote: 'Values increased 18% after 2026 appraisal. Expiring premium $86,300.',
    brokerSubmissionFields: [
      { name: 'Expiring policy', value: 'NSM-PRP-2025-20944 · expires Jan 01, 2027' },
      { name: 'Expiring premium', value: '$86,300' }
    ],
    requestedCoverages: [
      { coverageCode: 'BUILDING', limit: '$14,800,000' },
      { coverageCode: 'BUSINESS_INTERRUPTION', limit: '$1,200,000' }
    ],
    stageLabel: 'Risk assessment',
    premiumDisplay: summitRating.totalPremium,
    dueLabel: 'Dec 12 · 5:00 PM',
    stepperIndex: 3,
    statusBadge: 'Guardrail referral',
    ownerId: 'UW-01',
    broker: { agency: 'Hub International', producerName: 'Sophia Alvarez', email: 'salvarez@hub.example.com', licenseNo: 'TX-883920' },
    insured: {
      name: 'Summit Ridge Properties',
      address: '1400 Congress Ave, Austin, TX 78701',
      fein: '75-2049182',
      naics: '531120 - Lessors of Nonresidential Buildings',
      tiv: 14800000,
      lossRatio: 19,
      yearsInBusiness: 14,
      locations: 4,
      proposedState: 'TX',
      effectiveDate: '2027-01-01',
      policyLimit: '$14,800,000 Blanket Building · $1,200,000 BI',
      primaryContact: 'Laura Chen · Asset Manager'
    },
    riskProfile: {
      deductible: '$25,000 AOP · 2% wind/hail',
      nonAdmitted: false,
      roofAge: 11,
      additionalParties: [{ name: 'Frost Bank', role: 'mortgagee' }],
      claims: [
        { id: 'CLM-SR-2404', date: '2024-04-28', type: 'Hail · roof damage', status: 'Closed', paid: 71300 },
        { id: 'CLM-SR-2510', date: '2025-10-07', type: 'Water damage · burst pipe', status: 'Closed', paid: 16500 }
      ] as Claim[]
    },
    eligibility: {
      overallStatus: 'PASS',
      parties: [
        party('Producer', 'Hub International (Sophia Alvarez)', 'TX', 'TX-883920', '2027-11-30'),
        party('Insured', 'Summit Ridge Properties', 'TX', 'TX-SOS-0812', '2027-12-31'),
        party('Underwriter', 'Elena Rostova', 'TX', 'UW-TX-3019', '2028-01-01'),
        carrierParty('Northstar Mutual', 'NAIC-19402', 'TX')
      ],
      complianceLog: null
    },
    triage: [
      row('Insured details', 'Legal Entity Name', 'Summit Ridge Properties', 'Summit Ridge Properties LP', 'Summit Ridge Properties LP', false),
      row('Insured details', 'Primary Address', '1400 Congress Ave, Austin, TX', '1400 Congress Ave, Austin, TX', '1400 Congress Ave, Austin, TX', true),
      row('Insured details', 'FEIN / Tax ID', '75-2049182', '75-2049182', '75-2049182', true),
      row('Insured details', 'Industry / NAICS', '531120 (Commercial Lessors)', '531120 (Commercial Lessors)', '531120 (Commercial Lessors)', true),
      row('Loss run history', '5-Yr Prior Claims & Losses', '2 claims ($87,800 incurred)', 'N/A', '2 claims ($87,800 incurred)', false)
    ],
    referralTrail: [],
    quoteConditions: [],
    rating: summitRating,
    messages: [],
    decision: null,
    handoff: noHandoff
  },

  // -------------------------------------------------------------------------
  // S7 · Premium above the underwriter's authority (premium referral at Pricing)
  // -------------------------------------------------------------------------
  {
    id: 'UW-2833',
    submissionId: 'BRK-SUB-09811',
    source: 'Broker',
    receivedAt: 'Dec 03, 2026 · 1:45 PM',
    insuredName: 'Ironwood Precision Manufacturing',
    transactionType: 'NBS',
    caseCategory: 'New business',
    lineName: 'Package · GL + Property',
    lineCode: 'CPKGE',
    product: 'Commercial Package Policy',
    carrier: 'Northstar Mutual',
    submissionDescription: 'Package policy for a CNC machining manufacturer with three plants',
    quoteDueDate: '2026-12-10',
    submissionNote: 'Incumbent non-renewed due to carrier exit from manufacturing class.',
    requestedCoverages: [
      { coverageCode: 'GENERAL_LIABILITY', limit: '$2,000,000' },
      { coverageCode: 'BUILDING', limit: '$4,600,000' },
      { coverageCode: 'BUSINESS_INTERRUPTION', limit: '$750,000' }
    ],
    stageLabel: 'Ready to rate',
    premiumDisplay: ironwoodRating.totalPremium,
    dueLabel: 'Dec 10 · 12:00 PM',
    stepperIndex: 4,
    statusBadge: 'Pricing',
    ownerId: 'UW-01',
    broker: { agency: 'Gallagher', producerName: 'Liam Gallagher', email: 'liam_g@ajg.example.com', licenseNo: 'OH-1120448' },
    insured: {
      name: 'Ironwood Precision Manufacturing',
      address: '3300 Valley Industrial Pkwy, Columbus, OH 43219',
      fein: '31-5092214',
      naics: '332710 - Machine Shops',
      tiv: 4600000,
      lossRatio: 34,
      yearsInBusiness: 22,
      locations: 3,
      proposedState: 'OH',
      effectiveDate: '2027-01-01',
      policyLimit: '$2,000,000 / $4,000,000 GL · $4,600,000 Property',
      primaryContact: 'Greg Holloway · Controller'
    },
    riskProfile: {
      deductible: '$10,000 property · $5,000 GL',
      nonAdmitted: false,
      roofAge: 9,
      additionalParties: [{ name: 'Huntington National Bank', role: 'loss payee' }],
      claims: [
        { id: 'CLM-IW-2206', date: '2022-06-30', type: 'Products liability', status: 'Closed', paid: 120000 },
        { id: 'CLM-IW-2312', date: '2023-12-14', type: 'Fire · CNC equipment', status: 'Closed', paid: 98450 },
        { id: 'CLM-IW-2508', date: '2025-08-21', type: 'Bodily injury · vendor', status: 'Open', paid: 22000, reserve: 46000 }
      ] as Claim[]
    },
    eligibility: {
      overallStatus: 'PASS',
      parties: [
        party('Producer', 'Gallagher (Liam Gallagher)', 'OH', 'OH-1120448', '2027-09-15'),
        party('Insured', 'Ironwood Precision Manufacturing', 'OH', 'OH-SOS-4419', '2027-10-31'),
        party('Underwriter', 'Elena Rostova', 'OH', 'UW-OH-2207', '2028-01-01'),
        carrierParty('Northstar Mutual', 'NAIC-19402', 'OH')
      ],
      complianceLog: null
    },
    triage: [
      row('Insured details', 'Legal Entity Name', 'Ironwood Precision Manufacturing', 'Ironwood Precision Mfg. Inc.', 'Ironwood Precision Manufacturing Inc.', false),
      row('Insured details', 'Primary Address', '3300 Valley Industrial Pkwy, Columbus, OH', '3300 Valley Industrial Pkwy, Columbus, OH', '3300 Valley Industrial Pkwy, Columbus, OH', true),
      row('Insured details', 'FEIN / Tax ID', '31-5092214', '31-5092214', '31-5092214', true),
      row('Insured details', 'Industry / NAICS', '332710 (Machine Shops)', '332710 (Machine Shops)', '332710 (Machine Shops)', true),
      row('Loss run history', '5-Yr Prior Claims & Losses', '3 claims ($286,450 incurred)', 'N/A', '3 claims ($286,450 incurred)', false)
    ],
    referralTrail: [],
    quoteConditions: [],
    rating: ironwoodRating,
    messages: [],
    decision: null,
    handoff: noHandoff
  },

  // -------------------------------------------------------------------------
  // S8 · Quote negotiation, pre-bind condition, then bind
  // -------------------------------------------------------------------------
  {
    id: 'UW-2826',
    submissionId: 'BRK-SUB-09630',
    source: 'Broker',
    receivedAt: 'Nov 24, 2026 · 9:00 AM',
    insuredName: 'Northwind Logistics LLC',
    transactionType: 'RWL',
    caseCategory: 'Renewals',
    lineName: 'Commercial auto',
    lineCode: 'AUTOB',
    product: 'Commercial Fleet Auto',
    carrier: 'Northstar Mutual',
    submissionDescription: 'Fleet auto renewal for a 48-unit long-haul carrier',
    quoteDueDate: '2026-12-09',
    submissionNote: 'Broker asked for a higher physical damage deductible to bring premium down.',
    brokerSubmissionFields: [
      { name: 'Expiring policy', value: 'NSM-AUT-2025-07731 · expires Jan 01, 2027' },
      { name: 'Expiring premium', value: '$296,800' }
    ],
    requestedCoverages: [
      { coverageCode: 'AUTO_LIABILITY', limit: '$5,000,000' },
      { coverageCode: 'PHYSICAL_DAMAGE', limit: '$6,240,000', deductible: '$10,000 deductible' },
      { coverageCode: 'UNINSURED_MOTORIST', limit: '$1,000,000' }
    ],
    stageLabel: 'Quote negotiation',
    premiumDisplay: northwindRating.totalPremium,
    dueLabel: 'Tomorrow · 3:00 PM',
    stepperIndex: 5,
    statusBadge: 'Quote issued',
    ownerId: 'UW-03',
    broker: { agency: 'Gallagher', producerName: 'Liam Gallagher', email: 'liam_g@ajg.example.com', licenseNo: 'WA-772104' },
    insured: {
      name: 'Northwind Logistics LLC',
      address: '2900 Airport Way S, Seattle, WA 98134',
      fein: '91-4820193',
      naics: '484121 - General Freight Trucking, Long-Distance',
      tiv: 6240000,
      lossRatio: 32,
      yearsInBusiness: 16,
      locations: 6,
      proposedState: 'WA',
      effectiveDate: '2027-01-01',
      policyLimit: '$5,000,000 Combined Single Limit',
      primaryContact: 'Erik Lindqvist · Safety Director',
      usDOTNumber: 'USDOT 2291840',
      mcNumber: 'MC-781402'
    },
    acordDetails: {
      form127: {
        operationsDescription: 'Long-haul dry van freight',
        radiusOfOperations: 'LongHaul',
        statesOfOperation: ['WA', 'OR', 'ID', 'MT', 'CA', 'NV', 'UT'],
        annualMileage: 5600000,
        commoditiesTransported: ['GeneralFreight', 'PackagedFoods'],
        requestedCoverages: [
          { coverageCode: 'AUTO_LIABILITY', limit: '$5,000,000' },
          { coverageCode: 'PHYSICAL_DAMAGE', limit: '$6,240,000', deductible: '$10,000 deductible' },
          { coverageCode: 'UNINSURED_MOTORIST', limit: '$1,000,000' }
        ]
      },
      vehicleValuationMethod: 'Stated amount',
      garagingLocations: [
        { address: '2900 Airport Way S, Seattle, WA 98134', locationType: 'Terminal', garagedUnits: 30, parking: 'Gated, lit yard with cameras' },
        { address: '4100 N Freya St, Spokane, WA 99217', locationType: 'Terminal', garagedUnits: 18, parking: 'Gated yard' }
      ],
      vehicles: [
        { vehicleNumber: 1, vin: '1XKYD49X5LJ441201', year: 2022, make: 'Kenworth', model: 'T680', vehicleType: 'Tractor', statedAmount: 142000, garagingAddress: 'Seattle, WA 98134', usage: 'Commercial' },
        { vehicleNumber: 2, vin: '1XKYD49X7MJ452318', year: 2023, make: 'Kenworth', model: 'T680', vehicleType: 'Tractor', statedAmount: 151000, garagingAddress: 'Seattle, WA 98134', usage: 'Commercial' },
        { vehicleNumber: 3, vin: '3AKJHHDR9KSKD7712', year: 2018, make: 'Freightliner', model: 'Cascadia', vehicleType: 'Tractor', statedAmount: 68000, garagingAddress: 'Spokane, WA 99217', usage: 'Commercial' },
        { vehicleNumber: 4, vin: '1UYVS2538NM120044', year: 2022, make: 'Utility', model: '4000D-X', vehicleType: 'Trailer', statedAmount: 52000, garagingAddress: 'Spokane, WA 99217', usage: 'Commercial' }
      ],
      drivers: [
        { driverNumber: 1, firstName: 'Ana', lastName: 'Kowalski', dateOfBirth: '1979-03-12', licenseNumber: 'REDACTED', licenseState: 'WA', yearsOfExperience: 21, driverStatus: 'Active' },
        { driverNumber: 2, firstName: 'Ben', lastName: 'Okafor', dateOfBirth: '1988-07-29', licenseNumber: 'REDACTED', licenseState: 'WA', yearsOfExperience: 12, driverStatus: 'Active' },
        { driverNumber: 3, firstName: 'Chris', lastName: 'Dunn', dateOfBirth: '2000-01-17', licenseNumber: 'REDACTED', licenseState: 'OR', yearsOfExperience: 4, driverStatus: 'Active' }
      ],
      documents: [
        { documentId: 'DOC-9630-1', documentType: 'SignedApplication', fileName: 'Northwind_ACORD_125_127_129.pdf', size: '1.2 MB' },
        { documentId: 'DOC-9630-2', documentType: 'LossRuns', fileName: 'Northwind_LossRuns_5yr.pdf', size: '410 KB' }
      ]
    },
    riskProfile: {
      deductible: '$10,000 physical damage',
      nonAdmitted: false,
      mvrMaxPoints: 4,
      additionalParties: [{ name: 'PACCAR Financial', role: 'loss payee' }],
      claims: [
        { id: 'CLM-NW-2203', date: '2022-03-09', type: 'Rear-end collision · BI', status: 'Closed', paid: 162000 },
        { id: 'CLM-NW-2209', date: '2022-09-21', type: 'Cargo theft', status: 'Closed', paid: 38500 },
        { id: 'CLM-NW-2307', date: '2023-07-14', type: 'Jackknife · PD', status: 'Closed', paid: 74000 },
        { id: 'CLM-NW-2402', date: '2024-02-02', type: 'Windshield / glass', status: 'Closed', paid: 6000 },
        { id: 'CLM-NW-2411', date: '2024-11-18', type: 'Side-swipe · BI', status: 'Closed', paid: 121000 },
        { id: 'CLM-NW-2605', date: '2026-05-16', type: 'Collision · PD', status: 'Open', paid: 41000, reserve: 42000 }
      ] as Claim[],
      trucking: {
        safetyRating: 'Satisfactory', radius: 'Long haul · 7 western states', commodity: 'Dry van general freight',
        powerUnits: 48, drivers: 48, youngestDriverAge: 26, oldestVehicleYears: 9, eld: true, dashcams: true,
        avgVehicleAge: '4.8 yrs (oldest 9 yrs)', avgDriverExperience: '12.4 yrs (min 4 yrs)', avgDriverAge: '44.1 yrs (youngest 26)', driversWith3Pts: 1,
        violations: 3, accidents: 2, vehicleOos: '19% (ref 21%)', driverOos: '4.1% (ref 6%)',
        csa: [
          { cat: 'Unsafe driving', pct: 48, alert: 65 }, { cat: 'Crash indicator', pct: 41, alert: 65 },
          { cat: 'Hours-of-service compliance', pct: 52, alert: 65 }, { cat: 'Vehicle maintenance', pct: 61, alert: 80 },
          { cat: 'Driver fitness', pct: 9, alert: 80 }, { cat: 'Controlled substances / alcohol', pct: 0, alert: 80 }
        ]
      }
    },
    eligibility: {
      overallStatus: 'PASS',
      parties: [
        party('Producer', 'Gallagher (Liam Gallagher)', 'WA', 'WA-772104', '2027-09-15'),
        party('Insured', 'Northwind Logistics LLC', 'WA', 'USDOT-2291840', '2027-10-01'),
        party('Underwriter', 'Victoria Sterling', 'WA', 'UW-WA-0092', '2028-06-30'),
        carrierParty('Northstar Mutual', 'NAIC-19402', 'WA')
      ],
      complianceLog: null
    },
    triage: [
      row('Insured details', 'Legal Entity Name', 'Northwind Logistics LLC', 'Northwind Logistics LLC', 'Northwind Logistics LLC', false),
      row('Insured details', 'Primary Address', '2900 Airport Way S, Seattle, WA', '2900 Airport Way S, Seattle, WA', '2900 Airport Way S, Seattle, WA', true),
      row('Insured details', 'FEIN / Tax ID', '91-4820193', '91-4820193', '91-4820193', true),
      row('Insured details', 'Industry / NAICS', '484121 (Long-Distance Freight)', '484121 (Long-Distance Freight)', '484121 (Long-Distance Freight)', true),
      row('Driver info', 'CDL Driver Roster (48 drivers)', '48 active CDL drivers', 'N/A', '48 active · 1 driver with 4 MVR points', false),
      row('Loss run history', '5-Yr Prior Claims & Losses', '6 claims ($484,500 incurred)', 'N/A', '6 claims ($484,500 incurred)', false)
    ],
    referralTrail: [
      { id: 'REF-2826-1', type: 'Premium referral', fromId: 'UW-02', toId: 'UW-03', reason: `Rated premium (${usd(northwindRating.totalPremium)}) exceeds Senior UW limit ($250,000)`, timestamp: 'Dec 05, 2026 · 11:10 AM' }
    ],
    quoteConditions: [
      { id: 'QC-2826-1', taskId: 'TSK-105', type: 'Pre-Bind', text: 'Signed telematics and dashcam warranty for all 48 power units', dueDate: '2026-12-20', raisedById: 'UW-03', assignedVerifierId: 'UW-02', approvedById: null, status: 'Pending UW Verification' },
      { id: 'QC-2826-2', taskId: 'TSK-106', type: 'Post-Bind', text: 'Loss control survey of Spokane terminal within 60 days', dueDate: '2027-03-01', raisedById: 'UW-03', assignedVerifierId: 'UW-02', approvedById: null, status: 'Scheduled Post-Bind' }
    ],
    rating: northwindRating,
    messages: [
      { id: 'MSG-2826-1', sender: 'Underwriter', author: 'Victoria Sterling (VP, CUO)', timestamp: 'Dec 05 · 2:00 PM', text: 'Quote v1 issued at $318,400 with a $5,000 physical damage deductible, subject to the telematics warranty.', attachment: 'Northwind_Quote_v1.pdf' },
      { id: 'MSG-2826-2', sender: 'Broker', author: 'Liam Gallagher (Gallagher)', timestamp: 'Dec 06 · 9:30 AM', text: 'Insured would like the physical damage deductible raised to $10,000 to bring the premium down.', attachment: null },
      { id: 'MSG-2826-3', sender: 'Underwriter', author: 'Victoria Sterling (VP, CUO)', timestamp: 'Dec 06 · 10:45 AM', text: `Quote v2 issued at ${usd(northwindRating.totalPremium)} with a $10,000 physical damage deductible. Ready to bind once the telematics warranty is signed.`, attachment: 'Northwind_Quote_v2.pdf' }
    ],
    decision: null,
    handoff: noHandoff
  },

  // -------------------------------------------------------------------------
  // S9 · Bound policy with post-bind condition outstanding (end state)
  // -------------------------------------------------------------------------
  {
    id: 'UW-2812',
    submissionId: 'EML-SUB-20102',
    source: 'Email',
    receivedAt: 'Nov 18, 2026 · 3:40 PM',
    insuredName: 'Cedar Valley Medical Plaza',
    transactionType: 'NBS',
    caseCategory: 'New business',
    lineName: 'Commercial property',
    lineCode: 'PROPC',
    product: 'Commercial Property All-Risk',
    carrier: 'Northstar Mutual',
    submissionDescription: 'Property cover for a two-building medical office campus',
    quoteDueDate: '2026-11-30',
    submissionNote: 'Wind mitigation report provided; buildings constructed 2015.',
    requestedCoverages: [
      { coverageCode: 'BUILDING', limit: '$9,600,000' },
      { coverageCode: 'BUSINESS_INTERRUPTION', limit: '$900,000' }
    ],
    stageLabel: 'Policy issued',
    premiumDisplay: cedarRating.totalPremium,
    dueLabel: 'Bound Dec 01',
    stepperIndex: 6,
    statusBadge: 'Bound',
    ownerId: 'UW-02',
    broker: { agency: 'Brown & Brown', producerName: 'Rachel Kim', email: 'rkim@bbrown.example.com', licenseNo: 'FL-W229184' },
    insured: {
      name: 'Cedar Valley Medical Plaza',
      address: '7700 SW 88th St, Miami, FL 33156',
      fein: '65-2210984',
      naics: '531120 - Lessors of Nonresidential Buildings',
      tiv: 9600000,
      lossRatio: 7,
      yearsInBusiness: 11,
      locations: 2,
      proposedState: 'FL',
      effectiveDate: '2026-12-15',
      policyLimit: '$9,600,000 Building · $900,000 BI',
      primaryContact: 'Monica Alvarez · Property Manager'
    },
    riskProfile: {
      deductible: '$25,000 AOP · 5% named storm',
      nonAdmitted: false,
      roofAge: 11,
      additionalParties: [{ name: 'TD Bank', role: 'mortgagee' }],
      claims: [
        { id: 'CLM-CV-2410', date: '2024-10-10', type: 'Named storm · wind', status: 'Closed', paid: 41300 }
      ] as Claim[]
    },
    eligibility: {
      overallStatus: 'PASS',
      parties: [
        party('Producer', 'Brown & Brown (Rachel Kim)', 'FL', 'FL-W229184', '2027-06-30'),
        party('Insured', 'Cedar Valley Medical Plaza', 'FL', 'FL-DOS-77120', '2027-05-01'),
        party('Underwriter', 'Marcus Vance', 'FL', 'UW-FL-5521', '2028-03-31'),
        carrierParty('Northstar Mutual', 'NAIC-19402', 'FL')
      ],
      complianceLog: null
    },
    triage: [
      row('Insured details', 'Legal Entity Name', 'Cedar Valley Medical Plaza', 'Cedar Valley Medical Plaza LLC', 'Cedar Valley Medical Plaza LLC', false),
      row('Insured details', 'Primary Address', '7700 SW 88th St, Miami, FL', '7700 SW 88th St, Miami, FL', '7700 SW 88th St, Miami, FL', true),
      row('Insured details', 'FEIN / Tax ID', '65-2210984', '65-2210984', '65-2210984', true),
      row('Insured details', 'Industry / NAICS', '531120 (Commercial Lessors)', '531120 (Commercial Lessors)', '531120 (Commercial Lessors)', true),
      row('Loss run history', '5-Yr Prior Claims & Losses', '1 claim ($41,300 incurred)', 'N/A', '1 claim ($41,300 incurred)', false)
    ],
    referralTrail: [
      { id: 'REF-2812-1', type: 'Guardrail referral', fromId: 'UW-01', toId: 'UW-02', reason: 'TIV ($9,600,000) exceeds Elena Rostova\'s guardrail ($5,000,000)', timestamp: 'Nov 20, 2026 · 9:30 AM' }
    ],
    quoteConditions: [
      { id: 'QC-2812-1', taskId: 'TSK-107', type: 'Pre-Bind', text: 'Signed wind mitigation affidavit', dueDate: '2026-11-29', raisedById: 'UW-02', assignedVerifierId: 'UW-02', approvedById: 'UW-02', status: 'Satisfied' },
      { id: 'QC-2812-2', taskId: 'TSK-108', type: 'Post-Bind', text: 'Roof inspection report for Building B', dueDate: '2027-01-14', raisedById: 'UW-02', assignedVerifierId: 'UW-01', approvedById: null, status: 'Scheduled Post-Bind' }
    ],
    rating: cedarRating,
    ratingQuote: {
      quoteNumber: 'Q-UW-2812-40517',
      generatedAt: '2026-11-28T15:05:00.000Z',
      validUntil: '2026-12-28T15:05:00.000Z',
      premium: {
        basePremium: cedarRating.basePremium,
        creditDebit: cedarRating.creditDebit,
        surplusLinesTax: cedarRating.surplusLinesTax,
        brokerCommission: cedarRating.brokerCommission,
        totalPremium: cedarRating.totalPremium
      },
      source: 'mock'
    },
    messages: [
      { id: 'MSG-2812-1', sender: 'Underwriter', author: 'Marcus Vance (Senior Underwriter)', timestamp: 'Nov 28 · 3:30 PM', text: `Quote issued at ${usd(cedarRating.totalPremium)}, subject to a signed wind mitigation affidavit.`, attachment: 'CedarValley_Quote_v1.pdf' },
      { id: 'MSG-2812-2', sender: 'Broker', author: 'Rachel Kim (Brown & Brown)', timestamp: 'Nov 30 · 11:00 AM', text: 'Signed affidavit attached. Please bind effective Dec 15.', attachment: 'CedarValley_WindMitigation_Signed.pdf' }
    ],
    decision: 'Bind',
    handoff: { brokerSent: true, pasSent: true, accountingSent: true }
  }
];

// S10 · Intake-ready trucking submission whose web review estimates 4 claims (declines)
const redlineBase = INITIAL_CASES[0];
INITIAL_CASES.push({
  ...redlineBase,
  id: 'UW-2857',
  submissionId: 'BRK-SUB-10014',
  receivedAt: 'Dec 08, 2026 · 11:20 AM',
  insuredName: 'Redline Freight Carriers Inc.',
  quoteDueDate: '2026-12-12',
  dueLabel: 'Dec 12 · 5:00 PM',
  submissionNote: 'Seeking coverage for three tractors on regional freight lanes out of Fort Worth.',
  broker: { agency: 'Lone Star Risk Advisors', producerName: 'Grant Whitaker', email: 'gwhitaker@lonestarrisk.example.com', licenseNo: 'TX-871455' },
  insured: {
    ...redlineBase.insured,
    name: 'Redline Freight Carriers Inc.',
    address: '4120 Meacham Blvd, Fort Worth, TX 76106',
    fein: '75-2904417',
    tiv: 340000,
    lossRatio: 41,
    yearsInBusiness: 6,
    primaryContact: 'Daniel Ortiz · Operations Manager',
    usDOTNumber: 'USDOT 2874190',
    mcNumber: 'MC-903318'
  },
  eligibility: {
    ...redlineBase.eligibility,
    parties: [
      party('Producer', 'Lone Star Risk Advisors (Grant Whitaker)', 'TX', 'TX-871455', '2027-10-31'),
      party('Insured', 'Redline Freight Carriers Inc. (USDOT 2874190)', 'TX', 'MC-903318', '2027-12-01'),
      party('Underwriter', 'Elena Rostova', 'TX', 'UW-TX-8820', '2028-01-01'),
      carrierParty('Example Insurance Company', 'NAIC-12345', 'TX')
    ]
  },
  riskProfile: {
    ...redlineBase.riskProfile,
    additionalParties: [{ name: 'Metroplex Truck Finance', role: 'loss payee' }],
    claims: [
      { id: 'CLM-RF-2602', date: '2026-02-17', type: 'Auto liability · collision with injuries', status: 'Open', paid: 18500, reserve: 112000 },
      { id: 'CLM-RF-2511', date: '2025-11-04', type: 'Cargo · shipper damage', status: 'Closed', paid: 12900 }
    ] as Claim[],
    trucking: { ...redlineBase.riskProfile.trucking, safetyRating: 'Conditional', powerUnits: 3, drivers: 3, violations: 4, accidents: 1 }
  },
  messages: [
    { id: 'MSG-2857-1', sender: 'Broker', author: 'Grant Whitaker (Lone Star Risk Advisors)', timestamp: 'Dec 08 · 11:20 AM', text: 'ACORD 125 and 127 submitted through the broker portal with 5-year loss runs.' }
  ]
});

export const INITIAL_TASKS = [
  { id: 'TSK-101', description: 'A 2025 completed-operations claim appears to be undisclosed. Ask the broker to confirm it and provide the claim details before the risk is assessed.', caseId: 'UW-2841', title: 'Confirm the undisclosed 2025 completed-operations claim with Marsh McLennan', assigneeId: 'UW-01', priority: 'High', dueDate: 'Today · 1:00 PM', status: 'Open' },
  { id: 'TSK-102', description: 'The NAICS code needs checking. Compare 236220 and 236210 with the project schedule and record the correct class.', caseId: 'UW-2841', title: 'Verify NAICS 236220 vs 236210 against the project schedule', assigneeId: 'UW-01', priority: 'Medium', dueDate: 'Today · 5:00 PM', status: 'Open' },
  { id: 'TSK-103', description: 'Ask the producer for the renewed Illinois licence and verify it before the case moves forward.', caseId: 'UW-2838', title: 'Request renewed Illinois producer licence from David Thorne', assigneeId: 'UW-01', priority: 'High', dueDate: 'Tomorrow · 11:00 AM', status: 'Open' },
  { id: 'TSK-104', description: 'Check that quote v2 states the $10,000 deductible correctly.', caseId: 'UW-2826', title: 'Confirm $10,000 deductible wording on quote v2', assigneeId: 'UW-03', priority: 'Low', dueDate: 'Dec 06, 2026', status: 'Completed' },
  { id: 'TSK-105', description: 'Collect the signed telematics and dashcam warranty covering all 48 power units. Binding stays blocked until it is verified.', caseId: 'UW-2826', conditionId: 'QC-2826-1', conditionType: 'Pre-Bind', title: 'Verify Pre-Bind Condition: Signed telematics and dashcam warranty for all 48 power units', assigneeId: 'UW-02', priority: 'High', dueDate: '2026-12-20', status: 'Open' },
  { id: 'TSK-106', description: 'A loss control survey of the Spokane terminal is required within 60 days. Review the survey report when it arrives.', caseId: 'UW-2826', conditionId: 'QC-2826-2', conditionType: 'Post-Bind', title: 'Verify Post-Bind Condition: Loss control survey of Spokane terminal within 60 days', assigneeId: 'UW-02', priority: 'Medium', dueDate: '2027-03-01', status: 'Open' },
  { id: 'TSK-107', description: 'Confirm the signed wind mitigation affidavit is on file and complete.', caseId: 'UW-2812', conditionId: 'QC-2812-1', conditionType: 'Pre-Bind', title: 'Verify Pre-Bind Condition: Signed wind mitigation affidavit', assigneeId: 'UW-02', priority: 'High', dueDate: '2026-11-29', status: 'Completed' },
  { id: 'TSK-108', description: 'Obtain the roof inspection report for Building B and review any recommendations.', caseId: 'UW-2812', conditionId: 'QC-2812-2', conditionType: 'Post-Bind', title: 'Verify Post-Bind Condition: Roof inspection report for Building B', assigneeId: 'UW-01', priority: 'Medium', dueDate: '2027-01-14', status: 'Open' }
];

/** Requirement answers already captured on cases that are past triage. */
const confirmed = (value: string, source: string) => ({
  value,
  source,
  history: [{ at: '2026-12-01T10:00:00.000Z', actor: 'Broker portal', action: 'Mapped from broker confirmation', value }]
});

export const INITIAL_REQUIREMENT_OVERRIDES: Record<string, Record<string, any>> = {
  'UW-2826': { 'binding-authorization': confirmed('Insured to confirm in writing on acceptance of quote v2', 'Broker email · Dec 06') },
  'UW-2812': {
    'binding-authorization': confirmed('Bind request from Rachel Kim, Nov 30, 2026', 'Broker email · Nov 30'),
    'post-bind-document': confirmed('Roof inspection report (Building B) · due Jan 14, 2027', 'Post-bind task TSK-108')
  }
};

// ---------------------------------------------------------------------------
// Workbench helpers (fall back to estimates for cases created from the form)
// ---------------------------------------------------------------------------
const YEARS = ['2022', '2023', '2024', '2025', '2026'];

export function getLossSummary(caseItem: any) {
  const claims: Claim[] | undefined = caseItem.riskProfile?.claims;
  const annualPremium = caseItem.rating?.totalPremium || caseItem.premiumDisplay || 0;
  if (!claims) {
    const total = Math.round(((caseItem.insured.lossRatio || 0) / 100) * annualPremium * 5);
    const count = total > 0 ? 1 : 0;
    return {
      claims: [] as Claim[], count, open: 0, total, average: total, largest: total,
      rows: YEARS.map((year, index) => ({ year, loss: index === 4 ? total : 0, claims: index === 4 ? count : 0, ratio: index === 4 ? caseItem.insured.lossRatio || 0 : 0 }))
    };
  }
  const incurred = (claim: Claim) => claim.paid + (claim.reserve || 0);
  const total = claims.reduce((sum, claim) => sum + incurred(claim), 0);
  let cumulative = 0;
  const rows = YEARS.map((year, index) => {
    const yearClaims = claims.filter((claim) => claim.date.startsWith(year));
    const loss = yearClaims.reduce((sum, claim) => sum + incurred(claim), 0);
    cumulative += loss;
    const ratio = annualPremium ? Math.round((cumulative / (annualPremium * (index + 1))) * 1000) / 10 : 0;
    return { year, loss, claims: yearClaims.length, ratio };
  });
  return {
    claims,
    count: claims.length,
    open: claims.filter((claim) => claim.status === 'Open').length,
    total,
    average: claims.length ? Math.round(total / claims.length) : 0,
    largest: claims.reduce((max, claim) => Math.max(max, incurred(claim)), 0),
    rows
  };
}

export const claimIncurred = (claim: Claim) => claim.paid + (claim.reserve || 0);

/** Days from the demo's "today" to an ISO date; negative when overdue. */
export const daysUntil = (isoDate?: string) =>
  isoDate ? Math.round((new Date(`${isoDate}T00:00:00Z`).getTime() - new Date(`${TODAY}T00:00:00Z`).getTime()) / 86_400_000) : null;
