// ============================================================================
// RED RIVER FREIGHT LINES · new business trucking submission received by email.
// The pilot case for the redesigned flow. Only this case uses SubmissionIntake.
// ============================================================================

export const RED_RIVER_ID = 'UW-2861';

const vehicles = [
  { vehicleNumber: 1, vin: '3AKJHHDR4RSUE2817', year: 2024, make: 'Freightliner', model: 'Cascadia 126', vehicleType: 'Tractor', statedAmount: 189000, garagingAddress: 'Fort Worth, TX 76106', usage: 'For-hire' },
  { vehicleNumber: 2, vin: '3AKJHHDR6RSUE2818', year: 2024, make: 'Freightliner', model: 'Cascadia 126', vehicleType: 'Tractor', statedAmount: 189000, garagingAddress: 'Fort Worth, TX 76106', usage: 'For-hire' },
  { vehicleNumber: 3, vin: '1XKYD49X7PJ594302', year: 2023, make: 'Kenworth', model: 'T680', vehicleType: 'Tractor', statedAmount: 172000, garagingAddress: 'Fort Worth, TX 76106', usage: 'For-hire' },
  { vehicleNumber: 4, vin: '1XKYD49X3NJ481176', year: 2022, make: 'Kenworth', model: 'T680', vehicleType: 'Tractor', statedAmount: 158000, garagingAddress: 'Fort Worth, TX 76106', usage: 'For-hire' },
  { vehicleNumber: 5, vin: '4V4NC9EH5MN271940', year: 2021, make: 'Volvo', model: 'VNL 760', vehicleType: 'Tractor', statedAmount: 134000, garagingAddress: 'Fort Worth, TX 76106', usage: 'For-hire' },
  { vehicleNumber: 6, vin: '3AKJHHDR1LSLM6053', year: 2020, make: 'Freightliner', model: 'Cascadia 126', vehicleType: 'Tractor', statedAmount: 112000, garagingAddress: 'Fort Worth, TX 76106', usage: 'For-hire' },
  { vehicleNumber: 7, vin: '1UYVS2534RU918204', year: 2024, make: 'Utility', model: '4000D-X 53 ft', vehicleType: 'Dry van trailer', statedAmount: 64000, garagingAddress: 'Fort Worth, TX 76106', usage: 'For-hire' },
  { vehicleNumber: 8, vin: '1UYVS2536RU918205', year: 2024, make: 'Utility', model: '4000D-X 53 ft', vehicleType: 'Dry van trailer', statedAmount: 64000, garagingAddress: 'Fort Worth, TX 76106', usage: 'For-hire' },
  { vehicleNumber: 9, vin: '1GRAA0628PB712655', year: 2023, make: 'Great Dane', model: 'Champion CL 53 ft', vehicleType: 'Dry van trailer', statedAmount: 60000, garagingAddress: 'Fort Worth, TX 76106', usage: 'For-hire' },
  { vehicleNumber: 10, vin: '1JJV532D9ML308841', year: 2021, make: 'Wabash', model: 'DuraPlate 53 ft', vehicleType: 'Dry van trailer', statedAmount: 44000, garagingAddress: 'Fort Worth, TX 76106', usage: 'For-hire' }
];
const fleetValue = vehicles.reduce((sum, v) => sum + v.statedAmount, 0); // 1,186,000

const drivers = [
  { driverNumber: 1, firstName: 'Rosa', lastName: 'Delgado', dateOfBirth: '1979-04-22', licenseNumber: 'TX 31884207', licenseState: 'TX', licenseClass: 'CDL-A', yearsOfExperience: 19, hireDate: '2016-03-01', driverStatus: 'Owner-driver' },
  { driverNumber: 2, firstName: 'James', lastName: 'Whitaker', dateOfBirth: '1984-11-08', licenseNumber: 'TX 27719054', licenseState: 'TX', licenseClass: 'CDL-A', yearsOfExperience: 14, hireDate: '2017-06-12', driverStatus: 'Employee' },
  { driverNumber: 3, firstName: 'Tomas', lastName: 'Reyes', dateOfBirth: '1990-07-30', licenseNumber: 'TX 40355128', licenseState: 'TX', licenseClass: 'CDL-A', yearsOfExperience: 9, hireDate: '2021-02-15', driverStatus: 'Employee' },
  { driverNumber: 4, firstName: 'Kevin', lastName: 'Pham', dateOfBirth: '1987-01-19', licenseNumber: 'TX 29046631', licenseState: 'TX', licenseClass: 'CDL-A', yearsOfExperience: 11, hireDate: '2019-09-03', driverStatus: 'Employee' },
  { driverNumber: 5, firstName: 'Lamar', lastName: 'Gibson', dateOfBirth: '1976-05-05', licenseNumber: 'OK D402871395', licenseState: 'OK', licenseClass: 'CDL-A', yearsOfExperience: 22, hireDate: '2018-04-23', driverStatus: 'Employee' },
  { driverNumber: 6, firstName: 'Darnell', lastName: 'Brooks', dateOfBirth: '1993-10-14', licenseNumber: '', licenseState: 'TX', licenseClass: 'CDL-A', yearsOfExperience: 6, hireDate: '2023-01-09', driverStatus: 'Employee' },
  { driverNumber: 7, firstName: 'Shawn', lastName: 'McAllister', dateOfBirth: '1982-12-02', licenseNumber: 'TX 25510893', licenseState: 'TX', licenseClass: 'CDL-A', yearsOfExperience: 16, hireDate: '2020-08-17', driverStatus: 'Employee' }
];

const party = (role: string, name: string, licenseNo: string, licenseExpiry: string) => ({
  role, name, state: 'TX', stateAllowed: true, licenseNo, licenseStatus: 'Valid', licenseExpiry,
  sanctions: 'Clear', sanctionsList: 'Sanctions List', sanctionsDetail: 'No match',
  watchlist: 'Clear', watchlistName: 'Internal Watchlist', watchlistDetail: 'No match', overall: 'PASS'
});

const BROKER_EMAIL = `Hi Ridgeline team,

Please see attached a new business submission for Red River Freight Lines, a six-tractor dry van carrier out of Fort Worth. They are currently with Great Plains Casualty, expiring 1/15/27.

Looking for:
- Auto liability $1M CSL
- Physical damage on the scheduled units, $2,500 deductible
- Motor truck cargo $100k, $1,000 deductible

Operations are regional and some long haul across TX, OK, LA and AR. Owner-operated by Rosa Delgado since 2016. ELDs and forward-facing dashcams on all tractors.

Current pricing is around $96k. We need to be at or below $92k to move them.

Attached: ACORD 125, ACORD 127, equipment list, driver list, 3 years of loss runs from Great Plains and their 2025 IFTA summary. Could you have something back to me by the 18th?

Thanks,
Marcus Lee
Commercial Lines Producer | Lone Star Commercial Insurance Agency
2800 Ross Ave, Suite 1400, Dallas, TX 75201 | (214) 555-0186`;

export const RED_RIVER_CASE = {
  id: RED_RIVER_ID,
  submissionId: 'EML-SUB-20466',
  source: 'Email',
  intakeDesign: 'v2',
  receivedAt: 'Dec 08, 2026 · 11:20 AM',
  insuredName: 'Red River Freight Lines, LLC',
  transactionType: 'NBS',
  caseCategory: 'New business',
  lineName: 'Commercial auto',
  lineCode: 'AUTOB',
  product: '',
  carrier: '',
  submissionDescription: 'For-hire dry van carrier, 6 tractors and 4 trailers',
  quoteDueDate: '2026-12-18',
  dueLabel: 'Dec 18 · 5:00 PM',
  stageLabel: 'Intake',
  statusBadge: 'New submission',
  stepperIndex: 1,
  premiumDisplay: 0,
  targetPremium: 92000,
  priorCarrier: 'Great Plains Casualty',
  ownerId: 'UW-01',
  broker: {
    agency: 'Lone Star Commercial Insurance Agency',
    producerName: 'Marcus Lee',
    email: 'mlee@lonestarcommercial.com',
    phone: '(214) 555-0186',
    licenseNo: 'TX 2198844'
  },
  insured: {
    name: 'Red River Freight Lines, LLC',
    address: '4200 Blue Mound Rd, Fort Worth, TX 76106',
    fein: '82-4417390',
    naics: '484121 - General Freight Trucking, Long-Distance, Truckload',
    tiv: fleetValue,
    lossRatio: 0,
    yearsInBusiness: 10,
    locations: 1,
    proposedState: 'TX',
    effectiveDate: '2027-01-15',
    policyLimit: '$1,000,000 CSL · $100,000 Cargo',
    primaryContact: 'Rosa Delgado · Owner',
    usDOTNumber: 'USDOT 3184527',
    mcNumber: 'MC-1094410'
  },
  requestedCoverages: [
    { coverageCode: 'AUTO_LIABILITY', limit: '$1,000,000', deductible: '' },
    { coverageCode: 'PHYSICAL_DAMAGE', limit: `$${fleetValue.toLocaleString('en-US')}`, deductible: '$2,500' },
    { coverageCode: 'MOTOR_TRUCK_CARGO', limit: '$100,000', deductible: '$1,000' }
  ],
  acordDetails: {
    form127: {
      operationsDescription: 'For-hire dry van: packaged consumer goods, paper products, beverages',
      radiusOfOperations: '',
      statesOfOperation: ['TX', 'OK', 'LA', 'AR'],
      annualMileage: 600000,
      commoditiesTransported: ['Packaged consumer goods', 'Paper products', 'Beverages (non-alcoholic)'],
      requestedCoverages: []
    },
    vehicleValuationMethod: 'Stated amount',
    garagingLocations: [{ address: '4200 Blue Mound Rd, Fort Worth, TX 76106', locationType: 'Fenced truck yard', garagedUnits: 10, parking: 'Gated, lit, camera-monitored' }],
    vehicles,
    drivers,
    documents: []
  },
  riskProfile: {
    deductible: '$2,500 physical damage · $1,000 cargo',
    nonAdmitted: false,
    additionalParties: [{ name: 'Frost Bank Equipment Finance', role: 'loss payee' }],
    claims: [
      { id: 'GPC-23-118402', date: '2023-06-02', type: 'Comprehensive · windshield', status: 'Closed', paid: 1850 },
      { id: 'GPC-24-120977', date: '2024-03-11', type: 'Cargo theft · Dallas terminal', status: 'Closed', paid: 18200 }
    ]
  },
  eligibility: {
    overallStatus: 'PASS',
    parties: [
      party('Producer', 'Lone Star Commercial Insurance Agency (Marcus Lee)', 'TX 2198844', '2027-08-31'),
      party('Insured', 'Red River Freight Lines, LLC (USDOT 3184527)', 'MC-1094410', 'Active'),
      party('Underwriter', 'Elena Rostova', 'UW-TX-8820', '2028-01-01')
    ],
    complianceLog: null
  },
  triage: [],
  referralTrail: [],
  quoteConditions: [],
  rating: { exported: false, imported: false, ratingEngineHit: false, lastRatedAt: null, basePremium: 0, surplusLinesTax: 0, creditDebit: 0, brokerCommission: 0, totalPremium: 0 },
  messages: [
    {
      id: 'MSG-2861-1',
      sender: 'Broker',
      author: 'Marcus Lee (Lone Star Commercial)',
      timestamp: 'Dec 08 · 11:20 AM',
      subject: 'New business – Red River Freight Lines LLC – eff 1/15/27',
      text: BROKER_EMAIL,
      attachment: '6 attachments'
    }
  ],
  decision: null,
  handoff: { brokerSent: false, pasSent: false, accountingSent: false }
};

// ---------------------------------------------------------------------------
// Extracted submission · one generic shape for every line of business.
// A field or cell carries `verify` when extraction could not read it reliably.
// ---------------------------------------------------------------------------
export type Verify = { key: string; reason: string; read: string; confidence?: number };
export type Field = { label: string; value: string; source: string; verify?: Verify };
export type Cell = string | { value: string; verify: Verify };
export type TableSection = { key: string; title: string; summary?: string; source: string; columns: string[]; rows: Cell[][] };
export type ExtractedSubmission = {
  submission: Field[]; // general information about the request
  broker: Field[];
  insured: Field[];
  locations: TableSection[];
  coverage: { line: string; source: string; rows: { coverage: string; limit: string; deductible: string }[] }[];
  lineDetails: { line: string; source: string; fields: Field[] }[];
  schedules: TableSection[];
  losses: TableSection[];
  documents: { kind: string; file: string; size: string; pages: number | null }[];
};

export const CASE_REFERENCE = `[${RED_RIVER_ID}]`;

const money = (n: number) => `$${n.toLocaleString('en-US')}`;

export const RED_RIVER_EXTRACTED: ExtractedSubmission = {
  submission: [
    { label: 'Received', value: 'Email · Dec 08, 2026, 11:20 AM', source: 'submissions@ridgelinespecialty.com' },
    { label: 'Transaction', value: 'New business', source: 'Email subject' },
    { label: 'Effective date', value: 'Jan 15, 2027', source: 'ACORD 125 p.1' },
    { label: 'Quote needed by', value: 'Dec 18, 2026', source: 'Email body' },
    { label: 'Target premium', value: '$92,000 (currently about $96,000)', source: 'Email body' }
  ],
  broker: [
    { label: 'Producer', value: 'Marcus Lee, Commercial Lines Producer', source: 'Email signature' },
    { label: 'Agency', value: 'Lone Star Commercial Insurance Agency', source: 'Email signature' },
    { label: 'Agency address', value: '2800 Ross Ave, Suite 1400, Dallas, TX 75201', source: 'Email signature' },
    { label: 'Email', value: 'mlee@lonestarcommercial.com', source: 'Email sender' },
    { label: 'Phone', value: '(214) 555-0186', source: 'Email signature' },
    { label: 'Producer licence', value: 'TX 2198844 · active, expires Aug 31, 2027', source: 'ACORD 125 p.1' }
  ],
  locations: [
    {
      key: 'locations',
      title: 'Garaging and premises',
      source: 'ACORD 125 p.2 · ACORD 127 p.1',
      columns: ['#', 'Address', 'Use', 'Units garaged', 'Security'],
      rows: [['1', '4200 Blue Mound Rd, Fort Worth, TX 76106', 'Truck yard and office', '10', 'Gated, lit, camera-monitored']]
    }
  ],
  insured: [
    { label: 'Named insured', value: 'Red River Freight Lines, LLC', source: 'ACORD 125 p.1' },
    { label: 'FEIN', value: '82-4417390', source: 'ACORD 125 p.1' },
    { label: 'Mailing address', value: '4200 Blue Mound Rd, Fort Worth, TX 76106', source: 'ACORD 125 p.1' },
    { label: 'Business', value: 'For-hire motor carrier, dry van truckload · NAICS 484121', source: 'ACORD 125 p.2' },
    { label: 'In business since', value: 'March 2016', source: 'ACORD 125 p.2' },
    { label: 'Annual revenue', value: '$3,420,000', source: 'ACORD 125 p.2' },
    { label: 'Employees', value: '11', source: 'ACORD 125 p.2' },
    { label: 'Contact', value: 'Rosa Delgado, Owner · (817) 555-0142', source: 'ACORD 125 p.1' },
    { label: 'Current carrier', value: 'Great Plains Casualty · expires Jan 15, 2027', source: 'ACORD 125 p.3' }
  ],
  coverage: [
    {
      line: 'Commercial auto',
      source: 'ACORD 127 p.2',
      rows: [
        { coverage: 'Auto liability', limit: '$1,000,000 CSL', deductible: '—' },
        { coverage: 'Physical damage', limit: `${money(fleetValue)} stated value`, deductible: '$2,500' },
        { coverage: 'Motor truck cargo', limit: '$100,000', deductible: '$1,000' }
      ]
    }
  ],
  lineDetails: [
    {
      line: 'Commercial auto',
      source: 'ACORD 127',
      fields: [
        { label: 'USDOT / MC', value: '3184527 / MC-1094410', source: 'ACORD 127 p.1' },
        { label: 'Radius', value: 'Regional and some long haul', source: 'Email body · blank on ACORD 127' },
        { label: 'States', value: 'TX, OK, LA, AR', source: 'ACORD 127 p.1' },
        { label: 'Annual mileage', value: '600,000 estimated', source: 'ACORD 127 p.1' },
        { label: '2025 mileage', value: '641,280', source: 'IFTA report p.1' },
        { label: 'Commodities', value: 'Packaged consumer goods, paper products, non-alcoholic beverages', source: 'ACORD 127 p.3' },
        { label: 'Hazardous materials', value: 'None', source: 'ACORD 127 p.3' },
        { label: 'Safety equipment', value: 'ELD and forward-facing dashcams on all tractors', source: 'Email body' }
      ]
    }
  ],
  schedules: [
    {
      key: 'vehicles',
      title: 'Vehicles',
      summary: `10 units · ${money(fleetValue)}`,
      source: 'RedRiver_Equipment_List_2027.xlsx',
      columns: ['#', 'Year · make · model', 'Type', 'VIN', 'Stated value'],
      rows: vehicles.map((v) => [String(v.vehicleNumber), `${v.year} ${v.make} ${v.model}`, v.vehicleType, v.vin, money(v.statedAmount)])
    },
    {
      key: 'drivers',
      title: 'Drivers',
      summary: '7 drivers',
      source: 'RedRiver_Drivers_Scan.pdf',
      columns: ['#', 'Name', 'Date of birth', 'Licence', 'Class', 'Experience', 'Hired'],
      rows: drivers.map((d) => [
        String(d.driverNumber),
        `${d.firstName} ${d.lastName}`,
        d.dateOfBirth,
        d.licenseNumber
          ? d.licenseNumber
          : { value: '', verify: { key: 'driver-6-licence', reason: 'Two digits not legible on the scan', read: 'TX 48?10?37', confidence: 0.41 } },
        d.licenseClass,
        `${d.yearsOfExperience} yrs`,
        d.hireDate
      ])
    }
  ],
  losses: [
    {
      key: 'great-plains',
      title: 'Great Plains Casualty · Jan 15, 2023 – present',
      summary: 'Valued Nov 20, 2026 · 2 claims · $20,050',
      source: 'GreatPlains_LossRuns_RedRiver.pdf',
      columns: ['Claim', 'Date of loss', 'Description', 'Status', 'Incurred'],
      rows: [
        ['GPC-23-118402', 'Jun 02, 2023', 'Comprehensive · windshield', 'Closed', '$1,850'],
        ['GPC-24-120977', 'Mar 11, 2024', 'Cargo theft · Dallas yard', 'Closed', '$18,200']
      ]
    }
  ],
  documents: [
    { kind: 'ACORD 125', file: 'RedRiver_ACORD125_signed.pdf', size: '312 KB', pages: 4 },
    { kind: 'ACORD 127', file: 'RedRiver_ACORD127.pdf', size: '228 KB', pages: 3 },
    { kind: 'Vehicle schedule', file: 'RedRiver_Equipment_List_2027.xlsx', size: '24 KB', pages: null },
    { kind: 'Driver schedule', file: 'RedRiver_Drivers_Scan.pdf', size: '1.4 MB', pages: 1 },
    { kind: 'Loss runs', file: 'GreatPlains_LossRuns_RedRiver.pdf', size: '186 KB', pages: 3 },
    { kind: 'IFTA report', file: 'RedRiver_IFTA_2025.pdf', size: '402 KB', pages: 4 }
  ]
};

/** The broker's answer when asked about the unreadable licence. */
export const RED_RIVER_BROKER_REPLY = {
  author: 'Marcus Lee (Lone Star Commercial)',
  text: `Hi Elena,

Clear copy of Darnell's CDL attached.

Marcus`,
  attachment: { kind: 'Driver licence', file: 'Brooks_CDL_front.jpg', size: '880 KB', pages: 1 }
};

// ---------------------------------------------------------------------------
// Clearance · searched by insured name, FEIN, address and USDOT
// ---------------------------------------------------------------------------
export type Clearance = {
  account: { status: 'New account' | 'Existing account'; policies: { policyNumber: string; term: string; line: string; premium: number; status: string }[] };
  otherBroker: { producer: string; agency: string; receivedAt: string; status: string } | null;
  searchedBy: string;
};

export const RED_RIVER_CLEARANCE: Clearance = {
  account: { status: 'New account', policies: [] },
  otherBroker: null,
  searchedBy: 'Insured name, FEIN 82-4417390, USDOT 3184527'
};


// ---------------------------------------------------------------------------
// Broker portfolio with Ridgeline · opened from the broker icon
// ---------------------------------------------------------------------------
export const RED_RIVER_BROKER_PORTFOLIO = {
  producer: 'Marcus Lee',
  agency: 'Lone Star Commercial Insurance Agency',
  period: 'Jan 1 – Dec 8, 2026',
  submissions: 23,
  quoted: 15,
  pasSyncedAt: 'Dec 08, 2026 · 7:00 AM',
  // Bound through this broker; issue status comes from the policy administration system.
  bound: [
    { insured: 'Brazos Concrete Pumping LLC', line: 'Commercial auto', effective: 'Nov 15, 2026', premium: 112800, policyNo: 'GBI-TX-CA-26-003921', pas: 'Issued' },
    { insured: 'Lakeview Dental Group, PLLC', line: 'General liability', effective: 'Dec 01, 2026', premium: 18600, policyNo: '', pas: 'Awaiting issuance' },
    { insured: 'Trinity Valley Produce Haulers', line: 'Commercial auto', effective: 'Oct 01, 2026', premium: 96400, policyNo: 'GBI-TX-CA-26-003507', pas: 'Issued' },
    { insured: 'Pecos Valley Oilfield Services', line: 'Commercial auto', effective: 'Jun 01, 2026', premium: 71500, policyNo: 'GBI-TX-CA-26-002210', pas: 'Issued' },
    { insured: 'Mesquite Party Rentals', line: 'General liability', effective: 'Apr 15, 2026', premium: 63800, policyNo: 'NSI-TX-GL-26-009377', pas: 'Cancelled · non-payment' },
    { insured: 'Sabine Pass Marine Supply', line: 'Commercial auto', effective: 'Mar 01, 2026', premium: 55500, policyNo: 'GBI-TX-CA-26-001184', pas: 'Issued' }
  ]
};
