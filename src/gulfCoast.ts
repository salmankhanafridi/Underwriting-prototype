// ============================================================================
// GULF COAST REEFER LINES · demo submission from the Broker Portal whose
// coverages no Product Studio product offers, so it is placed through an
// alternative agency. All names and figures are made up.
// ============================================================================
import type { Clearance, ExtractedSubmission } from './redRiver';

export const GULF_COAST_ID = 'UW-2862';

const unit = (vehicleNumber: number, vin: string, year: number, make: string, model: string, vehicleType: string, statedAmount: number) =>
  ({ vehicleNumber, vin, year, make, model, vehicleType, statedAmount, garagingAddress: 'Houston, TX 77029', usage: 'For-hire' });

const vehicles = [
  unit(1, '3AKJHHDR8RSVA4101', 2024, 'Freightliner', 'Cascadia 126', 'Tractor', 186000),
  unit(2, '3AKJHHDRXRSVA4102', 2024, 'Freightliner', 'Cascadia 126', 'Tractor', 186000),
  unit(3, '1XKYD49X1PJ610233', 2023, 'Kenworth', 'T680', 'Tractor', 170000),
  unit(4, '4V4NC9EH7NN302118', 2022, 'Volvo', 'VNL 760', 'Tractor', 142000),
  unit(5, '1UYVS2535RU930011', 2024, 'Utility', '3000R 53 ft', 'Reefer trailer', 92000),
  unit(6, '1UYVS2537RU930012', 2024, 'Utility', '3000R 53 ft', 'Reefer trailer', 92000),
  unit(7, '1GRAA0620PB733904', 2023, 'Great Dane', 'Everest 53 ft', 'Reefer trailer', 86000),
  unit(8, '1JJV532D5ML322760', 2021, 'Wabash', 'ArcticLite 53 ft', 'Reefer trailer', 68000)
];
const fleetValue = vehicles.reduce((sum, v) => sum + v.statedAmount, 0);

const driver = (driverNumber: number, firstName: string, lastName: string, dateOfBirth: string, licenseNumber: string, yearsOfExperience: number, hireDate: string) =>
  ({ driverNumber, firstName, lastName, dateOfBirth, licenseNumber, licenseState: 'TX', licenseClass: 'CDL-A', yearsOfExperience, hireDate, driverStatus: 'Employee' });

const drivers = [
  driver(1, 'Elena', 'Garza', '1981-02-17', 'TX 22914075', 17, '2018-05-14'),
  driver(2, 'Marcus', 'Hale', '1986-09-03', 'TX 33480126', 12, '2019-02-04'),
  driver(3, 'Devon', 'Price', '1991-06-21', 'TX 41207753', 8, '2021-08-23'),
  driver(4, 'Luis', 'Ortega', '1978-12-11', 'TX 18856420', 21, '2020-01-06')
];

const party = (role: string, name: string, licenseNo: string, licenseExpiry: string) => ({
  role, name, state: 'TX', stateAllowed: true, licenseNo, licenseStatus: 'Valid', licenseExpiry,
  sanctions: 'Clear', sanctionsList: 'Sanctions List', sanctionsDetail: 'No match',
  watchlist: 'Clear', watchlistName: 'Internal Watchlist', watchlistDetail: 'No match', overall: 'PASS'
});

const PORTAL_MESSAGE = `Submitted through the Broker Portal.

Gulf Coast Reefer Lines is a refrigerated carrier out of Houston. Their auto liability and physical damage stay with the current carrier. They need the specialty cover that program does not include:

- Reefer breakdown, $100,000 limit, $2,500 deductible
- Contingent cargo, $100,000 limit
- Pollution liability for cargo spill, $250,000 limit

Operations are in TX and LA. Reefer units are serviced every 90 days. Requested effective date Feb 1, 2027.

Dana Whitaker
Bayou Commercial Brokers`;

export const GULF_COAST_CASE = {
  id: GULF_COAST_ID,
  submissionId: 'BP-SUB-30817',
  source: 'Broker Portal',
  intakeDesign: 'v2',
  receivedAt: 'Dec 08, 2026 · 9:05 AM',
  insuredName: 'Gulf Coast Reefer Lines, LLC',
  transactionType: 'NBS',
  caseCategory: 'New business',
  lineName: 'Commercial auto',
  lineCode: 'AUTOB',
  product: '',
  carrier: '',
  submissionDescription: 'Refrigerated carrier needing reefer breakdown, contingent cargo and cargo spill pollution',
  quoteDueDate: '2026-12-22',
  dueLabel: 'Dec 22 · 5:00 PM',
  stageLabel: 'Intake',
  statusBadge: 'New submission',
  stepperIndex: 1,
  premiumDisplay: 0,
  targetPremium: 14000,
  priorCarrier: 'Lone Oak Insurance',
  ownerId: 'UW-01',
  broker: {
    agency: 'Bayou Commercial Brokers',
    producerName: 'Dana Whitaker',
    email: 'dwhitaker@bayoubrokers.example.com',
    phone: '(713) 555-0148',
    licenseNo: 'TX 3055172'
  },
  insured: {
    name: 'Gulf Coast Reefer Lines, LLC',
    address: '9100 Market Street Rd, Houston, TX 77029',
    fein: '76-3308815',
    naics: '484230 - Specialized Freight Trucking, Long-Distance',
    tiv: fleetValue,
    lossRatio: 0,
    yearsInBusiness: 8,
    locations: 1,
    proposedState: 'TX',
    effectiveDate: '2027-02-01',
    policyLimit: '$250,000 pollution · $100,000 reefer',
    primaryContact: 'Elena Garza · Owner',
    usDOTNumber: 'USDOT 3390127',
    mcNumber: 'MC-1162205'
  },
  requestedCoverages: [
    { coverageCode: 'REEFER_BREAKDOWN', requestedPremium: 5500, limit: '$100,000', deductible: '$2,500' },
    { coverageCode: 'CONTINGENT_CARGO', requestedPremium: 3500, limit: '$100,000', deductible: '$1,000' },
    { coverageCode: 'POLLUTION', requestedPremium: 5000, limit: '$250,000', deductible: '$5,000' }
  ],
  acordDetails: {
    form127: {
      operationsDescription: 'For-hire refrigerated freight: produce, dairy, frozen food',
      radiusOfOperations: '',
      statesOfOperation: ['TX', 'LA'],
      annualMileage: 410000,
      commoditiesTransported: ['Produce', 'Dairy', 'Frozen food'],
      requestedCoverages: []
    },
    vehicleValuationMethod: 'Stated amount',
    garagingLocations: [{ address: '9100 Market Street Rd, Houston, TX 77029', locationType: 'Fenced truck yard', garagedUnits: 8, parking: 'Gated, lit' }],
    vehicles,
    drivers,
    documents: []
  },
  riskProfile: { deductible: '$2,500 reefer breakdown', nonAdmitted: true, additionalParties: [], claims: [] },
  eligibility: {
    overallStatus: 'PASS',
    parties: [
      party('Producer', 'Bayou Commercial Brokers (Dana Whitaker)', 'TX 3055172', '2027-10-31'),
      party('Insured', 'Gulf Coast Reefer Lines, LLC (USDOT 3390127)', 'MC-1162205', 'Active'),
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
      id: 'MSG-2862-1',
      sender: 'Broker',
      author: 'Dana Whitaker (Bayou Commercial Brokers)',
      timestamp: 'Dec 08 · 9:05 AM',
      subject: 'New business – Gulf Coast Reefer Lines LLC – eff 2/1/27',
      text: PORTAL_MESSAGE,
      attachment: '4 attachments'
    }
  ],
  decision: null,
  handoff: { brokerSent: false, pasSent: false, accountingSent: false }
};

const money = (n: number) => `$${n.toLocaleString('en-US')}`;

export const GULF_COAST_EXTRACTED: ExtractedSubmission = {
  submission: [
    { label: 'Received', value: 'Broker Portal · Dec 08, 2026, 9:05 AM', source: 'Broker Portal' },
    { label: 'Transaction', value: 'New business', source: 'Portal form' },
    { label: 'Effective date', value: 'Feb 1, 2027', source: 'ACORD 125 p.1' },
    { label: 'Quote needed by', value: 'Dec 22, 2026', source: 'Portal form' },
    { label: 'Target premium', value: '$14,000 (currently about $15,200)', source: 'Portal form' }
  ],
  broker: [
    { label: 'Producer', value: 'Dana Whitaker, Producer', source: 'Portal profile' },
    { label: 'Agency', value: 'Bayou Commercial Brokers', source: 'Portal profile' },
    { label: 'Email', value: 'dwhitaker@bayoubrokers.example.com', source: 'Portal profile' },
    { label: 'Phone', value: '(713) 555-0148', source: 'Portal profile' },
    { label: 'Producer licence', value: 'TX 3055172 · active, expires Oct 31, 2027', source: 'Portal profile' }
  ],
  insured: [
    { label: 'Named insured', value: 'Gulf Coast Reefer Lines, LLC', source: 'ACORD 125 p.1' },
    { label: 'FEIN', value: '76-3308815', source: 'ACORD 125 p.1' },
    { label: 'Mailing address', value: '9100 Market Street Rd, Houston, TX 77029', source: 'ACORD 125 p.1' },
    { label: 'Business', value: 'For-hire refrigerated carrier · NAICS 484230', source: 'ACORD 125 p.2' },
    { label: 'In business since', value: 'June 2018', source: 'ACORD 125 p.2' },
    { label: 'Annual revenue', value: '$2,180,000', source: 'ACORD 125 p.2' },
    { label: 'Employees', value: '7', source: 'ACORD 125 p.2' },
    { label: 'Contact', value: 'Elena Garza, Owner · (713) 555-0112', source: 'ACORD 125 p.1' },
    { label: 'Current carrier', value: 'Lone Oak Insurance · expires Feb 1, 2027', source: 'ACORD 125 p.3' }
  ],
  locations: [
    {
      key: 'locations',
      title: 'Garaging and premises',
      source: 'ACORD 125 p.2',
      columns: ['#', 'Address', 'Use', 'Units garaged', 'Security'],
      rows: [['1', '9100 Market Street Rd, Houston, TX 77029', 'Truck yard and office', '8', 'Gated, lit']]
    }
  ],
  coverage: [
    {
      line: 'Specialty trucking',
      source: 'Portal form',
      rows: [
        { coverage: 'Reefer breakdown', limit: '$100,000', deductible: '$2,500' },
        { coverage: 'Contingent cargo', limit: '$100,000', deductible: '$1,000' },
        { coverage: 'Pollution liability (cargo spill)', limit: '$250,000', deductible: '$5,000' }
      ]
    }
  ],
  lineDetails: [
    {
      line: 'Commercial auto',
      source: 'ACORD 127',
      fields: [
        { label: 'USDOT / MC', value: '3390127 / MC-1162205', source: 'ACORD 127 p.1' },
        { label: 'States', value: 'TX, LA', source: 'ACORD 127 p.1' },
        { label: 'Annual mileage', value: '410,000 estimated', source: 'ACORD 127 p.1' },
        { label: 'Commodities', value: 'Produce, dairy, frozen food', source: 'ACORD 127 p.3' },
        { label: 'Reefer maintenance', value: 'Serviced every 90 days', source: 'Portal form' }
      ]
    }
  ],
  schedules: [
    {
      key: 'vehicles',
      title: 'Vehicles',
      summary: `8 units · ${money(fleetValue)}`,
      source: 'GulfCoast_Equipment_List.xlsx',
      columns: ['#', 'Year · make · model', 'Type', 'VIN', 'Stated value'],
      rows: vehicles.map((v) => [String(v.vehicleNumber), `${v.year} ${v.make} ${v.model}`, v.vehicleType, v.vin, money(v.statedAmount)])
    },
    {
      key: 'drivers',
      title: 'Drivers',
      summary: '4 drivers',
      source: 'GulfCoast_Drivers.pdf',
      columns: ['#', 'Name', 'Date of birth', 'Licence', 'Class', 'Experience', 'Hired'],
      rows: drivers.map((d) => [String(d.driverNumber), `${d.firstName} ${d.lastName}`, d.dateOfBirth, d.licenseNumber, d.licenseClass, `${d.yearsOfExperience} yrs`, d.hireDate])
    }
  ],
  losses: [
    {
      key: 'lone-oak',
      title: 'Lone Oak Insurance · Feb 1, 2023 – present',
      summary: 'Valued Nov 25, 2026 · 1 claim · $7,400',
      source: 'GulfCoast_LossRuns.pdf',
      columns: ['Claim', 'Date of loss', 'Description', 'Status', 'Incurred'],
      rows: [['LOI-24-55102', 'Aug 19, 2024', 'Reefer unit failure · spoiled produce', 'Closed', '$7,400']]
    }
  ],
  documents: [
    { kind: 'ACORD 125', file: 'GulfCoast_ACORD125_signed.pdf', size: '298 KB', pages: 4 },
    { kind: 'Vehicle schedule', file: 'GulfCoast_Equipment_List.xlsx', size: '19 KB', pages: null },
    { kind: 'Driver schedule', file: 'GulfCoast_Drivers.pdf', size: '640 KB', pages: 1 },
    { kind: 'Loss runs', file: 'GulfCoast_LossRuns.pdf', size: '142 KB', pages: 2 }
  ]
};

export const GULF_COAST_CLEARANCE: Clearance = {
  account: { status: 'New account', policies: [] },
  otherBroker: null,
  searchedBy: 'Insured name, FEIN 76-3308815, USDOT 3390127'
};

export const GULF_COAST_BROKER_PORTFOLIO = {
  producer: 'Dana Whitaker',
  agency: 'Bayou Commercial Brokers',
  period: 'Jan 1 – Dec 8, 2026',
  submissions: 9,
  quoted: 6,
  pasSyncedAt: 'Dec 08, 2026 · 7:00 AM',
  bound: [
    { insured: 'Galveston Cold Storage Haulers', line: 'Commercial auto', effective: 'Sep 01, 2026', premium: 74200, policyNo: 'GBI-TX-CA-26-003102', pas: 'Issued' },
    { insured: 'Bayside Produce Transport', line: 'Commercial auto', effective: 'May 15, 2026', premium: 58900, policyNo: 'GBI-TX-CA-26-001977', pas: 'Issued' }
  ]
};
