import React, { useState, useMemo } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Users,
  FileText,
  Sliders,
  ArrowUpRight,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Send,
  Download,
  Upload,
  MessageSquare,
  Paperclip,
  Briefcase,
  Building2,
  Scale,
  DollarSign,
  Eye,
  Plus,
  Check,
  Lock,
  Unlock,
  Layers,
  Activity,
  X,
  Clock,
  ListChecks,
  Trash2,
  CheckSquare,
  Square,
  Truck,
  UserCheck,
  Ban,
  Award,
  Sparkles,
  Calendar,
  Cpu,
  Loader2
} from 'lucide-react';

// ============================================================================
// STEP 1: AUTHORITY TABLE & UNDERWRITER USERS (ESCALATION CHAIN)
// ============================================================================
const ALL_LOBS = ['CGL', 'PROPC', 'AUTOB', 'CPKGE', 'CYB', 'WC'];

const INITIAL_UNDERWRITERS = [
  {
    id: 'UW-01',
    name: 'Elena Rostova',
    designation: 'Associate Underwriter',
    level: 1,
    lobs: ['CGL', 'PROPC', 'AUTOB', 'CPKGE'],
    specialties: ['Small Commercial', 'Light Manufacturing', 'Retail & Hospitality'],
    userGuardrailPct: 7,
    guardrailLimits: {
      maxTiv: 5000000,
      maxLossRatio: 45,
      maxYearsInBusinessMin: 3,
      maxLocations: 5
    },
    premiumLimit: 100000,
    seniorId: 'UW-02'
  },
  {
    id: 'UW-02',
    name: 'Marcus Vance',
    designation: 'Senior Underwriter',
    level: 2,
    lobs: ['CGL', 'PROPC', 'AUTOB', 'CPKGE', 'CYB'],
    specialties: ['Heavy Construction', 'Multi-State Fleet', 'Middle Market Property'],
    userGuardrailPct: 12,
    guardrailLimits: {
      maxTiv: 20000000,
      maxLossRatio: 65,
      maxYearsInBusinessMin: 1,
      maxLocations: 20
    },
    premiumLimit: 250000,
    seniorId: 'UW-03'
  },
  {
    id: 'UW-03',
    name: 'Victoria Sterling',
    designation: 'VP, Chief Underwriting Officer',
    level: 3,
    lobs: ['CGL', 'PROPC', 'AUTOB', 'CPKGE', 'CYB', 'WC'],
    specialties: ['Complex E&S', 'Catastrophe Property', 'Treaty & Executive Referral'],
    userGuardrailPct: 25,
    guardrailLimits: {
      maxTiv: 100000000,
      maxLossRatio: 95,
      maxYearsInBusinessMin: 0,
      maxLocations: 100
    },
    premiumLimit: 1000000,
    seniorId: null
  }
];

const PARTNER_CARRIERS = [
  'Northgate Mutual Specialty E&S',
  'Ironclad Excess & Surplus Lines',
  'Meridian National Commercial',
  'Crestline Specialty Underwriters',
  'Beacon Hill Surplus Insurance Co.'
];

const DECLINE_STATUS_OPTIONS = [
  'Not in Appetite',
  'Loss History Exceeds Threshold',
  'Sanctions / Compliance Block',
  'Incomplete Broker Submission',
  'Pricing / Terms Uncompetitive'
];

// ============================================================================
// STEP 6a: PRODUCT STUDIO JSON RULES BY LOB
// ============================================================================
const PRODUCT_STUDIO_RULES = [
  {
    ruleId: 'RL-CGL-01',
    name: 'General Liability TIV / Exposure Cap',
    lob: 'CGL',
    metric: 'tiv',
    operator: '<=',
    thresholdLabel: 'Owner Max TIV Guardrail',
    guardrailKey: 'maxTiv',
    severity: 'Guardrail'
  },
  {
    ruleId: 'RL-CGL-02',
    name: '5-Year Incurred Loss Ratio Check',
    lob: 'CGL',
    metric: 'lossRatio',
    operator: '<=',
    thresholdLabel: 'Owner Max Loss Ratio %',
    guardrailKey: 'maxLossRatio',
    severity: 'Guardrail'
  },
  {
    ruleId: 'RL-CGL-03',
    name: 'Minimum Operating Tenure',
    lob: 'CGL',
    metric: 'yearsInBusiness',
    operator: '>=',
    thresholdLabel: 'Owner Min Years in Business',
    guardrailKey: 'maxYearsInBusinessMin',
    severity: 'Guardrail'
  },
  {
    ruleId: 'RL-PKG-01',
    name: 'Package Aggregate Property + GL TIV',
    lob: 'CPKGE',
    metric: 'tiv',
    operator: '<=',
    thresholdLabel: 'Owner Max TIV Guardrail',
    guardrailKey: 'maxTiv',
    severity: 'Guardrail'
  },
  {
    ruleId: 'RL-PKG-02',
    name: 'Multi-Location Spread Limit',
    lob: 'CPKGE',
    metric: 'locations',
    operator: '<=',
    thresholdLabel: 'Owner Max Locations',
    guardrailKey: 'maxLocations',
    severity: 'Guardrail'
  },
  {
    ruleId: 'RL-PRP-01',
    name: 'Commercial Property TIV Concentration',
    lob: 'PROPC',
    metric: 'tiv',
    operator: '<=',
    thresholdLabel: 'Owner Max TIV Guardrail',
    guardrailKey: 'maxTiv',
    severity: 'Guardrail'
  },
  {
    ruleId: 'RL-PRP-02',
    name: 'Property Loss Experience Ratio',
    lob: 'PROPC',
    metric: 'lossRatio',
    operator: '<=',
    thresholdLabel: 'Owner Max Loss Ratio %',
    guardrailKey: 'maxLossRatio',
    severity: 'Guardrail'
  },
  {
    ruleId: 'RL-AUT-01',
    name: 'Commercial Fleet Loss Ratio Limit',
    lob: 'AUTOB',
    metric: 'lossRatio',
    operator: '<=',
    thresholdLabel: 'Owner Max Loss Ratio %',
    guardrailKey: 'maxLossRatio',
    severity: 'Guardrail'
  },
  {
    ruleId: 'RL-AUT-02',
    name: 'Fleet Schedule TIV Limit',
    lob: 'AUTOB',
    metric: 'tiv',
    operator: '<=',
    thresholdLabel: 'Owner Max TIV Guardrail',
    guardrailKey: 'maxTiv',
    severity: 'Guardrail'
  }
];

// ============================================================================
// INITIAL MOCK SUBMISSIONS / CASES (NO PRE-POPULATED QUOTE CONDITIONS)
// ============================================================================
const INITIAL_CASES = [
  {
    id: 'UW-2841',
    submissionId: 'SUB-2841',
    insuredName: 'Harbor Point Construction',
    transactionType: 'RWL',
    caseCategory: 'Renewals',
    lineName: 'General liability',
    lineCode: 'CGL',
    product: 'Commercial General Liability',
    carrier: 'Northstar Mutual',
    stageLabel: 'Authority referral',
    premiumDisplay: 186400,
    dueLabel: 'Today · 2:00 PM',
    stepperIndex: 3,
    statusBadge: 'Awaiting approval',
    ownerId: 'UW-01',
    broker: {
      agency: 'Marsh McLennan',
      producerName: 'Claire Bennett',
      email: 'c.bennett@marsh.example.com',
      licenseNo: 'CA-0K88412'
    },
    insured: {
      name: 'Harbor Point Construction',
      address: '450 Embarcadero West, Oakland, CA 94607',
      fein: '94-3829104',
      naics: '236220 - Commercial Building Construction',
      tiv: 8500000,
      lossRatio: 38,
      yearsInBusiness: 7,
      locations: 4,
      proposedState: 'CA',
      effectiveDate: '2026-12-01',
      policyLimit: '$2,000,000 / $4,000,000'
    },
    eligibility: {
      overallStatus: 'PASS',
      parties: [
        { role: 'Producer', name: 'Marsh McLennan (Claire Bennett)', state: 'CA', stateAllowed: true, licenseNo: 'CA-0K88412', licenseStatus: 'Valid', licenseExpiry: '2027-08-31', sanctions: 'Clear', sanctionsList: 'Sanctions List', sanctionsDetail: 'No match', watchlist: 'Clear', watchlistName: 'Internal Watchlist', watchlistDetail: 'No match', overall: 'PASS' },
        { role: 'Insured', name: 'Harbor Point Construction', state: 'CA', stateAllowed: true, licenseNo: 'CSLB-991024', licenseStatus: 'Valid', licenseExpiry: '2027-05-15', sanctions: 'Clear', sanctionsList: 'Sanctions List', sanctionsDetail: 'No match', watchlist: 'Clear', watchlistName: 'Internal Watchlist', watchlistDetail: 'No match', overall: 'PASS' },
        { role: 'Underwriter', name: 'Elena Rostova', state: 'CA', stateAllowed: true, licenseNo: 'UW-CA-4410', licenseStatus: 'Valid', licenseExpiry: '2028-01-01', sanctions: 'Clear', sanctionsList: 'Sanctions List', sanctionsDetail: 'No match', watchlist: 'Clear', watchlistName: 'Internal Watchlist', watchlistDetail: 'No match', overall: 'PASS' },
        { role: 'Carrier', name: 'Northstar Mutual', state: 'CA', stateAllowed: true, licenseNo: 'NAIC-19402', licenseStatus: 'Valid', licenseExpiry: 'Perpetual', sanctions: 'Clear', sanctionsList: 'Sanctions List', sanctionsDetail: 'No match', watchlist: 'Clear', watchlistName: 'Internal Watchlist', watchlistDetail: 'No match', overall: 'PASS' }
      ],
      complianceLog: null
    },
    triage: [
      { group: 'Insured details', field: 'Legal Entity Name', brokerVal: 'Harbor Point Construction', globalVal: 'Harbor Point Construction Inc.', govVal: 'Harbor Point Construction Inc.', status: 'Match', material: false },
      { group: 'Insured details', field: 'Primary Address', brokerVal: '450 Embarcadero West, Oakland, CA', globalVal: '450 Embarcadero W, Oakland, CA', govVal: '450 Embarcadero W, Oakland, CA', status: 'Match', material: true },
      { group: 'Insured details', field: 'FEIN / Tax ID', brokerVal: '94-3829104', globalVal: '94-3829104', govVal: '94-3829104', status: 'Match', material: true },
      { group: 'Insured details', field: 'Industry / NAICS', brokerVal: '236220 (Commercial Bldg)', globalVal: '236210 (Industrial Bldg)', govVal: '236220 (Commercial Bldg)', status: 'Mismatch', material: true },
      { group: 'Driver info', field: 'MVR & Fleet Operator Check', brokerVal: '14 active commercial drivers', globalVal: 'N/A', govVal: '14 verified · 0 major violations', status: 'Match', material: false },
      { group: 'Loss run history', field: '5-Yr Prior Claims & Losses', brokerVal: '2 claims ($118,400 incurred)', globalVal: 'N/A', govVal: '3 claims ($142,000 incurred)', status: 'Mismatch', material: false }
    ],
    referralTrail: [],
    quoteConditions: [],
    rating: {
      exported: false,
      imported: false,
      ratingEngineHit: false,
      lastRatedAt: null,
      basePremium: 162000,
      surplusLinesTax: 4860,
      creditDebit: -3240,
      brokerCommission: 22780,
      totalPremium: 186400
    },
    messages: [
      {
        id: 'MSG-1',
        sender: 'Broker',
        author: 'Claire Bennett (Marsh McLennan)',
        timestamp: 'Yesterday · 4:15 PM',
        text: 'Renewal submission uploaded with updated 5-year loss runs and project schedule. Insured is requesting flat renewal terms.',
        attachment: 'HarborPoint_Renewal_App_2026.pdf'
      }
    ],
    decision: null,
    handoff: { brokerSent: false, pasSent: false, accountingSent: false }
  },
  {
    id: 'UW-2849',
    submissionId: 'BRK-SUB-10001',
    insuredName: 'ABC Trucking LLC',
    transactionType: 'NBS',
    caseCategory: 'New business',
    lineName: 'Commercial auto',
    lineCode: 'AUTOB',
    product: 'Business Auto & Motor Truck Cargo',
    carrier: 'Example Insurance Company (NAIC 12345)',
    stageLabel: 'Intake verification',
    premiumDisplay: 142500,
    dueLabel: 'Today · 3:15 PM',
    stepperIndex: 1,
    statusBadge: 'New ACORD submission',
    ownerId: 'UW-01',
    broker: {
      agency: 'ABC Insurance Agency (AG-1001 · SUB-01)',
      producerName: 'John Broker',
      email: 'broker@example.com',
      licenseNo: 'TX-994012'
    },
    insured: {
      name: 'ABC Trucking LLC',
      address: '100 Main Street, Dallas, TX 75001',
      fein: 'REDACTED (CUST-1001)',
      naics: '484121 - Long Haul Trucking (Interstate Freight)',
      tiv: 3200000,
      lossRatio: 26,
      yearsInBusiness: 10,
      locations: 2,
      proposedState: 'TX',
      effectiveDate: '2026-12-01',
      policyLimit: '$1,000,000 Auto Liability · $100,000 Cargo',
      usDOTNumber: 'DOT1234567',
      mcNumber: '654321'
    },
    acordDetails: {
      form127: {
        operationsDescription: 'Interstate Freight Transportation',
        radiusOfOperations: 'LongHaul',
        statesOfOperation: ['TX', 'OK', 'CA'],
        annualMileage: 1200000,
        commoditiesTransported: ['GeneralFreight'],
        requestedCoverages: [
          { coverageCode: 'AUTO_LIABILITY', limit: '$1,000,000' },
          { coverageCode: 'PHYSICAL_DAMAGE', deductible: '$2,500 deductible' },
          { coverageCode: 'UNINSURED_MOTORIST', limit: '$100,000' }
        ]
      },
      vehicles: [
        {
          vehicleNumber: 1,
          vin: '1HGCM82633A123456',
          year: 2024,
          make: 'Freightliner',
          model: 'Cascadia',
          vehicleType: 'Tractor',
          statedAmount: 85000,
          garagingAddress: 'Dallas, TX 75001',
          usage: 'Commercial'
        },
        {
          vehicleNumber: 2,
          vin: '1FTFW1E50MFA12345',
          year: 2023,
          make: 'Ford',
          model: 'F150',
          vehicleType: 'Pickup',
          statedAmount: 45000,
          garagingAddress: 'Dallas, TX 75001',
          usage: 'Commercial'
        }
      ],
      drivers: [
        {
          driverNumber: 1,
          firstName: 'John',
          lastName: 'Smith',
          dateOfBirth: '1985-05-15',
          licenseNumber: 'REDACTED',
          licenseState: 'TX',
          yearsOfExperience: 15,
          driverStatus: 'Active'
        }
      ],
      cargo: {
        requested: true,
        commodities: ['GeneralFreight'],
        requestedLimit: 100000,
        deductible: 1000,
        operatingRadius: 'LongHaul'
      },
      documents: [
        { documentId: 'DOC-1001', documentType: 'SignedApplication', fileName: 'application.pdf', size: '312 KB' },
        { documentId: 'DOC-1002', documentType: 'LossRuns', fileName: 'loss-runs.pdf', size: '248 KB' }
      ]
    },
    eligibility: {
      overallStatus: 'PASS',
      parties: [
        { role: 'Producer', name: 'ABC Insurance Agency (John Broker)', state: 'TX', stateAllowed: true, licenseNo: 'TX-994012', licenseStatus: 'Valid', licenseExpiry: '2027-09-30', sanctions: 'Clear', sanctionsList: 'Sanctions List', sanctionsDetail: 'No match', watchlist: 'Clear', watchlistName: 'Internal Watchlist', watchlistDetail: 'No match', overall: 'PASS' },
        { role: 'Insured', name: 'ABC Trucking LLC (DOT1234567)', state: 'TX', stateAllowed: true, licenseNo: 'MC-654321', licenseStatus: 'Valid', licenseExpiry: '2027-12-01', sanctions: 'Clear', sanctionsList: 'Sanctions List', sanctionsDetail: 'No match', watchlist: 'Clear', watchlistName: 'Internal Watchlist', watchlistDetail: 'No match', overall: 'PASS' },
        { role: 'Underwriter', name: 'Elena Rostova', state: 'TX', stateAllowed: true, licenseNo: 'UW-TX-8820', licenseStatus: 'Valid', licenseExpiry: '2028-01-01', sanctions: 'Clear', sanctionsList: 'Sanctions List', sanctionsDetail: 'No match', watchlist: 'Clear', watchlistName: 'Internal Watchlist', watchlistDetail: 'No match', overall: 'PASS' },
        { role: 'Carrier', name: 'Example Insurance Company', state: 'TX', stateAllowed: true, licenseNo: 'NAIC-12345', licenseStatus: 'Valid', licenseExpiry: 'Perpetual', sanctions: 'Clear', sanctionsList: 'Sanctions List', sanctionsDetail: 'No match', watchlist: 'Clear', watchlistName: 'Internal Watchlist', watchlistDetail: 'No match', overall: 'PASS' }
      ],
      complianceLog: null
    },
    triage: [
      { group: 'Insured details', field: 'Legal Entity Name', brokerVal: 'ABC Trucking LLC', globalVal: 'ABC Trucking LLC', govVal: 'ABC Trucking LLC', status: 'Match', material: false },
      { group: 'Insured details', field: 'Address', brokerVal: '100 Main Street, Dallas, TX 75001', globalVal: '100 Main St, Dallas, TX 75001', govVal: '100 Main St, Dallas, TX 75001', status: 'Match', material: true },
      { group: 'Insured details', field: 'USDOT / MC Authority', brokerVal: 'DOT1234567 / MC-654321', globalVal: 'DOT1234567 / MC-654321', govVal: 'Active Interstate Authority', status: 'Match', material: true },
      { group: 'Driver info', field: 'Driver MVR (John Smith)', brokerVal: 'TX License · 15 yrs exp · Active', globalVal: 'N/A', govVal: '0 violations · Valid CDL', status: 'Match', material: false },
      { group: 'Loss run history', field: '5-Yr Prior Claims', brokerVal: 'Continuous coverage · 1 minor claim', globalVal: 'N/A', govVal: '1 claim ($9,400 incurred)', status: 'Match', material: false }
    ],
    referralTrail: [],
    quoteConditions: [],
    rating: {
      exported: false,
      imported: false,
      ratingEngineHit: false,
      lastRatedAt: null,
      basePremium: 124000,
      surplusLinesTax: 3720,
      creditDebit: -1800,
      brokerCommission: 16580,
      totalPremium: 142500
    },
    messages: [
      {
        id: 'MSG-2849-1',
        sender: 'Broker',
        author: 'John Broker (ABC Insurance Agency)',
        timestamp: 'Today · 10:05 AM',
        text: 'ACORD 125, 127, 129, 163, and 143 submitted via VeridexOne API (Correlation ID: CORR-10001).',
        attachment: 'application.pdf'
      }
    ],
    decision: null,
    handoff: { brokerSent: false, pasSent: false, accountingSent: false }
  },
  {
    id: 'UW-2838',
    submissionId: 'SUB-2838',
    insuredName: 'Meridian Foods Group',
    transactionType: 'NBS',
    caseCategory: 'New business',
    lineName: 'Package · GL + Property',
    lineCode: 'CPKGE',
    product: 'Commercial Package Policy',
    carrier: 'Northstar Mutual',
    stageLabel: 'Risk assessment',
    premiumDisplay: 94800,
    dueLabel: 'Today · 4:30 PM',
    stepperIndex: 2,
    statusBadge: 'License warning',
    ownerId: 'UW-01',
    broker: {
      agency: 'Aon Risk Solutions',
      producerName: 'David Thorne',
      email: 'david.thorne@aon.example.com',
      licenseNo: 'IL-402918'
    },
    insured: {
      name: 'Meridian Foods Group',
      address: '820 W Fulton Market, Chicago, IL 60607',
      fein: '36-4910284',
      naics: '311412 - Frozen Specialty Food Mfg',
      tiv: 4200000,
      lossRatio: 22,
      yearsInBusiness: 11,
      locations: 3,
      proposedState: 'IL',
      effectiveDate: '2026-12-15',
      policyLimit: '$1,000,000 / $2,000,000'
    },
    eligibility: {
      overallStatus: 'WARNING',
      parties: [
        { role: 'Producer', name: 'Aon Risk Solutions (David Thorne)', state: 'IL', stateAllowed: true, licenseNo: 'IL-402918', licenseStatus: 'Expired', licenseExpiry: '2026-10-31', sanctions: 'Clear', sanctionsList: 'Sanctions List', sanctionsDetail: 'No match', watchlist: 'Clear', watchlistName: 'Internal Watchlist', watchlistDetail: 'No match', overall: 'WARNING' },
        { role: 'Insured', name: 'Meridian Foods Group', state: 'IL', stateAllowed: true, licenseNo: 'IL-MFG-7741', licenseStatus: 'Valid', licenseExpiry: '2027-06-30', sanctions: 'Clear', sanctionsList: 'Sanctions List', sanctionsDetail: 'No match', watchlist: 'Clear', watchlistName: 'Internal Watchlist', watchlistDetail: 'No match', overall: 'PASS' },
        { role: 'Underwriter', name: 'Elena Rostova', state: 'IL', stateAllowed: true, licenseNo: 'UW-IL-1182', licenseStatus: 'Valid', licenseExpiry: '2028-01-01', sanctions: 'Clear', sanctionsList: 'Sanctions List', sanctionsDetail: 'No match', watchlist: 'Clear', watchlistName: 'Internal Watchlist', watchlistDetail: 'No match', overall: 'PASS' },
        { role: 'Carrier', name: 'Northstar Mutual', state: 'IL', stateAllowed: true, licenseNo: 'NAIC-19402', licenseStatus: 'Valid', licenseExpiry: 'Perpetual', sanctions: 'Clear', sanctionsList: 'Sanctions List', sanctionsDetail: 'No match', watchlist: 'Clear', watchlistName: 'Internal Watchlist', watchlistDetail: 'No match', overall: 'PASS' }
      ],
      complianceLog: null
    },
    triage: [
      { group: 'Insured details', field: 'Legal Entity Name', brokerVal: 'Meridian Foods Group', globalVal: 'Meridian Foods Group LLC', govVal: 'Meridian Foods Group LLC', status: 'Match', material: false },
      { group: 'Insured details', field: 'Primary Address', brokerVal: '820 W Fulton Market, Chicago, IL', globalVal: '820 W Fulton Market, Chicago, IL', govVal: '820 W Fulton Market, Chicago, IL', status: 'Match', material: true },
      { group: 'Insured details', field: 'FEIN / Tax ID', brokerVal: '36-4910284', globalVal: '36-4910284', govVal: '36-4910284', status: 'Match', material: true },
      { group: 'Insured details', field: 'Industry / NAICS', brokerVal: '311412 (Frozen Food Mfg)', globalVal: '311412 (Frozen Food Mfg)', govVal: '311412 (Frozen Food Mfg)', status: 'Match', material: true },
      { group: 'Driver info', field: 'Fleet Driver Records', brokerVal: '6 refrigerated delivery vans', globalVal: 'N/A', govVal: '6 verified drivers · Clean MVR', status: 'Match', material: false },
      { group: 'Loss run history', field: '5-Yr Prior Claims & Losses', brokerVal: '1 claim ($18,500 incurred)', globalVal: 'N/A', govVal: '1 claim ($18,500 incurred)', status: 'Match', material: false }
    ],
    referralTrail: [],
    quoteConditions: [],
    rating: {
      exported: false,
      imported: false,
      ratingEngineHit: false,
      lastRatedAt: null,
      basePremium: 84000,
      surplusLinesTax: 2520,
      creditDebit: -2100,
      brokerCommission: 10380,
      totalPremium: 94800
    },
    messages: [],
    decision: null,
    handoff: { brokerSent: false, pasSent: false, accountingSent: false }
  },
  {
    id: 'UW-2766',
    submissionId: 'SUB-2766',
    insuredName: 'Summit Ridge Properties',
    transactionType: 'RWL',
    caseCategory: 'Renewals',
    lineName: 'Commercial property',
    lineCode: 'PROPC',
    product: 'Commercial Property All-Risk',
    carrier: 'Northstar Mutual',
    stageLabel: 'Renewal triage',
    premiumDisplay: 224100,
    dueLabel: 'Nov 27, 2026',
    stepperIndex: 4,
    statusBadge: 'Premium check',
    ownerId: 'UW-01',
    broker: {
      agency: 'Hub International',
      producerName: 'Sophia Alvarez',
      email: 'salvarez@hub.example.com',
      licenseNo: 'TX-883920'
    },
    insured: {
      name: 'Summit Ridge Properties',
      address: '1400 Congress Ave, Austin, TX 78701',
      fein: '75-2049182',
      naics: '531120 - Lessors of Nonresidential Buildings',
      tiv: 4800000,
      lossRatio: 19,
      yearsInBusiness: 14,
      locations: 4,
      proposedState: 'TX',
      effectiveDate: '2026-12-01',
      policyLimit: '$15,000,000 Blanket Building'
    },
    eligibility: {
      overallStatus: 'PASS',
      parties: [
        { role: 'Producer', name: 'Hub International (Sophia Alvarez)', state: 'TX', stateAllowed: true, licenseNo: 'TX-883920', licenseStatus: 'Valid', licenseExpiry: '2027-11-30', sanctions: 'Clear', sanctionsList: 'Sanctions List', sanctionsDetail: 'No match', watchlist: 'Clear', watchlistName: 'Internal Watchlist', watchlistDetail: 'No match', overall: 'PASS' },
        { role: 'Insured', name: 'Summit Ridge Properties', state: 'TX', stateAllowed: true, licenseNo: 'TX-SOS-0812', licenseStatus: 'Valid', licenseExpiry: '2027-12-31', sanctions: 'Clear', sanctionsList: 'Sanctions List', sanctionsDetail: 'No match', watchlist: 'Clear', watchlistName: 'Internal Watchlist', watchlistDetail: 'No match', overall: 'PASS' },
        { role: 'Underwriter', name: 'Elena Rostova', state: 'TX', stateAllowed: true, licenseNo: 'UW-TX-3019', licenseStatus: 'Valid', licenseExpiry: '2028-01-01', sanctions: 'Clear', sanctionsList: 'Sanctions List', sanctionsDetail: 'No match', watchlist: 'Clear', watchlistName: 'Internal Watchlist', watchlistDetail: 'No match', overall: 'PASS' },
        { role: 'Carrier', name: 'Northstar Mutual', state: 'TX', stateAllowed: true, licenseNo: 'NAIC-19402', licenseStatus: 'Valid', licenseExpiry: 'Perpetual', sanctions: 'Clear', sanctionsList: 'Sanctions List', sanctionsDetail: 'No match', watchlist: 'Clear', watchlistName: 'Internal Watchlist', watchlistDetail: 'No match', overall: 'PASS' }
      ],
      complianceLog: null
    },
    triage: [
      { group: 'Insured details', field: 'Legal Entity Name', brokerVal: 'Summit Ridge Properties', globalVal: 'Summit Ridge Properties LP', govVal: 'Summit Ridge Properties LP', status: 'Match', material: false },
      { group: 'Insured details', field: 'Primary Address', brokerVal: '1400 Congress Ave, Austin, TX', globalVal: '1400 Congress Ave, Austin, TX', govVal: '1400 Congress Ave, Austin, TX', status: 'Match', material: true },
      { group: 'Insured details', field: 'FEIN / Tax ID', brokerVal: '75-2049182', globalVal: '75-2049182', govVal: '75-2049182', status: 'Match', material: true },
      { group: 'Insured details', field: 'Industry / NAICS', brokerVal: '531120 (Commercial Lessors)', globalVal: '531120 (Commercial Lessors)', govVal: '531120 (Commercial Lessors)', status: 'Match', material: true },
      { group: 'Driver info', field: 'Maintenance Fleet MVR', brokerVal: '2 light utility trucks', globalVal: 'N/A', govVal: '2 verified · Clean MVR', status: 'Match', material: false },
      { group: 'Loss run history', field: '5-Yr Prior Claims & Losses', brokerVal: '0 claims ($0 incurred)', globalVal: 'N/A', govVal: '0 claims ($0 incurred)', status: 'Match', material: false }
    ],
    referralTrail: [],
    quoteConditions: [],
    rating: {
      exported: true,
      imported: true,
      ratingEngineHit: false,
      lastRatedAt: null,
      basePremium: 196000,
      surplusLinesTax: 5880,
      creditDebit: -4200,
      brokerCommission: 26420,
      totalPremium: 224100
    },
    messages: [],
    decision: null,
    handoff: { brokerSent: false, pasSent: false, accountingSent: false }
  },
  {
    id: 'UW-2826',
    submissionId: 'SUB-2826',
    insuredName: 'Northwind Logistics LLC',
    transactionType: 'RWL',
    caseCategory: 'Renewals',
    lineName: 'Commercial auto',
    lineCode: 'AUTOB',
    product: 'Commercial Fleet Auto',
    carrier: 'Northstar Mutual',
    stageLabel: 'Quote negotiation',
    premiumDisplay: 312600,
    dueLabel: 'Nov 21, 2026',
    stepperIndex: 5,
    statusBadge: 'Bind ready',
    ownerId: 'UW-03',
    broker: {
      agency: 'Gallagher',
      producerName: 'Liam Gallagher',
      email: 'liam_g@ajg.example.com',
      licenseNo: 'WA-772104'
    },
    insured: {
      name: 'Northwind Logistics LLC',
      address: '2900 Airport Way S, Seattle, WA 98134',
      fein: '91-4820193',
      naics: '484121 - General Freight Trucking, Long-Distance',
      tiv: 18500000,
      lossRatio: 31,
      yearsInBusiness: 16,
      locations: 6,
      proposedState: 'WA',
      effectiveDate: '2026-12-01',
      policyLimit: '$5,000,000 Combined Single Limit'
    },
    eligibility: {
      overallStatus: 'PASS',
      parties: [
        { role: 'Producer', name: 'Gallagher (Liam Gallagher)', state: 'WA', stateAllowed: true, licenseNo: 'WA-772104', licenseStatus: 'Valid', licenseExpiry: '2027-09-15', sanctions: 'Clear', sanctionsList: 'Sanctions List', sanctionsDetail: 'No match', watchlist: 'Clear', watchlistName: 'Internal Watchlist', watchlistDetail: 'No match', overall: 'PASS' },
        { role: 'Insured', name: 'Northwind Logistics LLC', state: 'WA', stateAllowed: true, licenseNo: 'USDOT-2291840', licenseStatus: 'Valid', licenseExpiry: '2027-10-01', sanctions: 'Clear', sanctionsList: 'Sanctions List', sanctionsDetail: 'No match', watchlist: 'Clear', watchlistName: 'Internal Watchlist', watchlistDetail: 'No match', overall: 'PASS' },
        { role: 'Underwriter', name: 'Victoria Sterling', state: 'WA', stateAllowed: true, licenseNo: 'UW-WA-0092', licenseStatus: 'Valid', licenseExpiry: '2028-06-30', sanctions: 'Clear', sanctionsList: 'Sanctions List', sanctionsDetail: 'No match', watchlist: 'Clear', watchlistName: 'Internal Watchlist', watchlistDetail: 'No match', overall: 'PASS' },
        { role: 'Carrier', name: 'Northstar Mutual', state: 'WA', stateAllowed: true, licenseNo: 'NAIC-19402', licenseStatus: 'Valid', licenseExpiry: 'Perpetual', sanctions: 'Clear', sanctionsList: 'Sanctions List', sanctionsDetail: 'No match', watchlist: 'Clear', watchlistName: 'Internal Watchlist', watchlistDetail: 'No match', overall: 'PASS' }
      ],
      complianceLog: null
    },
    triage: [
      { group: 'Insured details', field: 'Legal Entity Name', brokerVal: 'Northwind Logistics LLC', globalVal: 'Northwind Logistics LLC', govVal: 'Northwind Logistics LLC', status: 'Match', material: false },
      { group: 'Insured details', field: 'Primary Address', brokerVal: '2900 Airport Way S, Seattle, WA', globalVal: '2900 Airport Way S, Seattle, WA', govVal: '2900 Airport Way S, Seattle, WA', status: 'Match', material: true },
      { group: 'Insured details', field: 'FEIN / Tax ID', brokerVal: '91-4820193', globalVal: '91-4820193', govVal: '91-4820193', status: 'Match', material: true },
      { group: 'Insured details', field: 'Industry / NAICS', brokerVal: '484121 (Long-Distance Freight)', globalVal: '484121 (Long-Distance Freight)', govVal: '484121 (Long-Distance Freight)', status: 'Match', material: true },
      { group: 'Driver info', field: 'CDL Driver Roster (48 drivers)', brokerVal: '48 active CDL drivers', globalVal: 'N/A', govVal: '48 active · 1 minor speeding citation', status: 'Match', material: false },
      { group: 'Loss run history', field: '5-Yr Prior Claims & Losses', brokerVal: '4 claims ($92,000 incurred)', globalVal: 'N/A', govVal: '4 claims ($92,000 incurred)', status: 'Match', material: false }
    ],
    referralTrail: [
      {
        id: 'REF-01',
        type: 'Premium referral',
        fromId: 'UW-02',
        toId: 'UW-03',
        reason: 'Total rated premium ($312,600) exceeds Senior UW limit ($250,000)',
        timestamp: 'Nov 20, 2026 · 11:10 AM'
      }
    ],
    quoteConditions: [],
    rating: {
      exported: true,
      imported: true,
      ratingEngineHit: true,
      lastRatedAt: 'Nov 21, 2026 · 10:40 AM',
      basePremium: 280000,
      surplusLinesTax: 8400,
      creditDebit: -9800,
      brokerCommission: 34000,
      totalPremium: 312600
    },
    messages: [
      {
        id: 'MSG-201',
        sender: 'Underwriter',
        author: 'Victoria Sterling (VP, CUO)',
        timestamp: 'Nov 20, 2026 · 2:00 PM',
        text: 'Formal quote v1 issued at $318,400 subject to telematics warranty.',
        attachment: 'Northwind_Quote_v1.pdf'
      },
      {
        id: 'MSG-202',
        sender: 'Broker',
        author: 'Liam Gallagher (Gallagher)',
        timestamp: 'Nov 21, 2026 · 9:30 AM',
        text: 'Insured requested changes: increase deductible from $5k to $10k to sharpen total premium below $315k.',
        attachment: null
      },
      {
        id: 'MSG-203',
        sender: 'Underwriter',
        author: 'Victoria Sterling (VP, CUO)',
        timestamp: 'Nov 21, 2026 · 10:45 AM',
        text: 'Revised quote v2 issued at $312,600 with $10,000 physical damage deductible. Ready to bind upon insured confirmation.',
        attachment: 'Northwind_Quote_v2_Revised.pdf'
      }
    ],
    decision: null,
    handoff: { brokerSent: false, pasSent: false, accountingSent: false }
  },
  {
    id: 'UW-2819',
    submissionId: 'SUB-2819',
    insuredName: 'Pine & Peak Hospitality',
    transactionType: 'NBS',
    caseCategory: 'New business',
    lineName: 'General liability',
    lineCode: 'CGL',
    product: 'Hospitality & Resort GL',
    carrier: 'Northstar Mutual',
    stageLabel: 'Compliance hold',
    premiumDisplay: 68250,
    dueLabel: 'Nov 22, 2026',
    stepperIndex: 2,
    statusBadge: 'Compliance blocked',
    ownerId: 'UW-01',
    broker: {
      agency: 'Lockton Companies',
      producerName: 'Hannah Abbott',
      email: 'habbott@lockton.example.com',
      licenseNo: 'CO-551902'
    },
    insured: {
      name: 'Pine & Peak Hospitality',
      address: '610 Snowmass Village Rd, Aspen, CO 81611',
      fein: '84-3910442',
      naics: '721110 - Hotels and Motels',
      tiv: 3600000,
      lossRatio: 15,
      yearsInBusiness: 6,
      locations: 2,
      proposedState: 'CO',
      effectiveDate: '2026-12-10',
      policyLimit: '$1,000,000 / $2,000,000'
    },
    eligibility: {
      overallStatus: 'BLOCKED',
      parties: [
        { role: 'Producer', name: 'Lockton Companies (Hannah Abbott)', state: 'CO', stateAllowed: true, licenseNo: 'CO-551902', licenseStatus: 'Valid', licenseExpiry: '2027-07-31', sanctions: 'Clear', sanctionsList: 'Sanctions List', sanctionsDetail: 'No match', watchlist: 'Clear', watchlistName: 'Internal Watchlist', watchlistDetail: 'No match', overall: 'PASS' },
        { role: 'Insured', name: 'Pine & Peak Hospitality', state: 'CO', stateAllowed: true, licenseNo: 'CO-BUS-9021', licenseStatus: 'Valid', licenseExpiry: '2027-04-30', sanctions: 'Hit', sanctionsList: 'Sanctions List', sanctionsDetail: 'Partial name similarity (84%) with "Peak Holdings Group" — beneficial ownership verification required.', watchlist: 'Hit', watchlistName: 'Internal Watchlist', watchlistDetail: 'Flagged for prior affiliated entity name overlap.', overall: 'BLOCKED' },
        { role: 'Underwriter', name: 'Elena Rostova', state: 'CO', stateAllowed: true, licenseNo: 'UW-CO-7120', licenseStatus: 'Valid', licenseExpiry: '2028-01-01', sanctions: 'Clear', sanctionsList: 'Sanctions List', sanctionsDetail: 'No match', watchlist: 'Clear', watchlistName: 'Internal Watchlist', watchlistDetail: 'No match', overall: 'PASS' },
        { role: 'Carrier', name: 'Northstar Mutual', state: 'CO', stateAllowed: true, licenseNo: 'NAIC-19402', licenseStatus: 'Valid', licenseExpiry: 'Perpetual', sanctions: 'Clear', sanctionsList: 'Sanctions List', sanctionsDetail: 'No match', watchlist: 'Clear', watchlistName: 'Internal Watchlist', watchlistDetail: 'No match', overall: 'PASS' }
      ],
      complianceLog: null
    },
    triage: [
      { group: 'Insured details', field: 'Legal Entity Name', brokerVal: 'Pine & Peak Hospitality', globalVal: 'Pine & Peak Hospitality LLC', govVal: 'Pine & Peak Hospitality LLC', status: 'Match', material: false },
      { group: 'Insured details', field: 'Primary Address', brokerVal: '610 Snowmass Village Rd, Aspen, CO', globalVal: '610 Snowmass Village Rd, Aspen, CO', govVal: '610 Snowmass Village Rd, Aspen, CO', status: 'Match', material: true },
      { group: 'Insured details', field: 'FEIN / Tax ID', brokerVal: '84-3910442', globalVal: '84-3910442', govVal: '84-3910442', status: 'Match', material: true },
      { group: 'Insured details', field: 'Industry / NAICS', brokerVal: '721110 (Hotels and Motels)', globalVal: '721110 (Hotels and Motels)', govVal: '721110 (Hotels and Motels)', status: 'Match', material: true },
      { group: 'Driver info', field: 'Guest Shuttle Drivers', brokerVal: '3 shuttle vans', globalVal: 'N/A', govVal: '3 verified drivers · Clean MVR', status: 'Match', material: false },
      { group: 'Loss run history', field: '5-Yr Prior Claims & Losses', brokerVal: '1 slip-and-fall claim ($11,200)', globalVal: 'N/A', govVal: '1 claim ($11,200 incurred)', status: 'Match', material: false }
    ],
    referralTrail: [],
    quoteConditions: [],
    rating: {
      exported: false,
      imported: false,
      ratingEngineHit: false,
      lastRatedAt: null,
      basePremium: 60000,
      surplusLinesTax: 1800,
      creditDebit: -1050,
      brokerCommission: 7500,
      totalPremium: 68250
    },
    messages: [],
    decision: null,
    handoff: { brokerSent: false, pasSent: false, accountingSent: false }
  }
];

const INITIAL_TASKS = [
  {
    id: 'TSK-101',
    caseId: 'UW-2841',
    title: 'Verify subcontractor COI endorsements prior to binding',
    assigneeId: 'UW-02',
    priority: 'High',
    dueDate: 'Today · 3:30 PM',
    status: 'Open'
  },
  {
    id: 'TSK-102',
    caseId: 'UW-2841',
    title: 'Confirm updated 5-year loss run discrepancy with Marsh McLennan',
    assigneeId: 'UW-01',
    priority: 'Medium',
    dueDate: 'Today · 5:00 PM',
    status: 'Open'
  },
  {
    id: 'TSK-103',
    caseId: 'UW-2838',
    title: 'Request renewed Illinois producer license copy from David Thorne',
    assigneeId: 'UW-01',
    priority: 'High',
    dueDate: 'Tomorrow · 11:00 AM',
    status: 'Open'
  },
  {
    id: 'TSK-104',
    caseId: 'UW-2826',
    title: 'Confirm $10,000 deductible endorsement wording on Quote v2',
    assigneeId: 'UW-03',
    priority: 'Low',
    dueDate: 'Nov 24, 2026',
    status: 'Completed'
  }
];

const STEPPER_STEPS = [
  { num: 1, label: 'Intake' },
  { num: 2, label: 'Triage' },
  { num: 3, label: 'Workbench' },
  { num: 4, label: 'Pricing' },
  { num: 5, label: 'Quote' },
  { num: 6, label: 'Bind' }
];

const INITIAL_DECLINED_CASES = [
  {
    id: 'UW-2804',
    submissionId: 'SUB-2804',
    insuredName: 'Apex Pyrotechnics & Events LLC',
    brokerAgency: 'Willis Towers Watson',
    producerName: 'Grant Miller',
    lineName: 'General liability',
    lineCode: 'CGL',
    proposedState: 'NV',
    tiv: 6500000,
    indicatedPremium: 148000,
    declinedAtStep: 'Triage',
    declineStatus: 'Not in Appetite',
    declineReason: 'Hazardous Class / Excluded NAICS (Pyrotechnics & Special Events)',
    remarks: 'Class code 713990 falls outside Northstar Mutual admitted GL appetite. Eligible for wholesale E&S carrier referral.',
    declinedBy: 'Elena Rostova',
    declinedDate: 'Dec 01, 2026 · 4:20 PM',
    referredCarrier: null
  },
  {
    id: 'UW-2798',
    submissionId: 'SUB-2798',
    insuredName: 'Coastal Demolition & Salvage Inc.',
    brokerAgency: 'Brown & Brown',
    producerName: 'Rachel Kim',
    lineName: 'Commercial auto',
    lineCode: 'AUTOB',
    proposedState: 'FL',
    tiv: 4100000,
    indicatedPremium: 192500,
    declinedAtStep: 'Workbench',
    declineStatus: 'Loss History Exceeds Threshold',
    declineReason: '5-Yr Incurred Loss Ratio at 118% (7 severe auto liability claims)',
    remarks: 'Repeated severe bodily injury losses over past 36 months with no corrective fleet safety controls.',
    declinedBy: 'Marcus Vance',
    declinedDate: 'Nov 30, 2026 · 1:45 PM',
    referredCarrier: null
  },
  {
    id: 'UW-2791',
    submissionId: 'SUB-2791',
    insuredName: 'Vanguard Offshore Marine Supply',
    brokerAgency: 'Marsh McLennan',
    producerName: 'Claire Bennett',
    lineName: 'Commercial property',
    lineCode: 'PROPC',
    proposedState: 'LA',
    tiv: 22000000,
    indicatedPremium: 340000,
    declinedAtStep: 'Intake',
    declineStatus: 'Not in Appetite',
    declineReason: 'Tier-1 Windstorm / Coastal Marine Exposure Outside Carrier Treaty',
    remarks: 'Primary waterfront warehouse within 0.4 miles of Gulf coast; recommend referring to specialty E&S partner carrier.',
    declinedBy: 'Elena Rostova',
    declinedDate: 'Nov 29, 2026 · 11:10 AM',
    referredCarrier: null
  }
];

const formatCurrency = (val) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(val || 0);

// ============================================================================
// MAIN APPLICATION COMPONENT: VERIDEX | UNDERWRITING · LIGHT SIDEBAR
// ============================================================================
export default function App() {
  const [underwriters, setUnderwriters] = useState(INITIAL_UNDERWRITERS);
  const getUw = (id) => underwriters.find((u) => u.id === id) || underwriters[0];

  const [highchartsReady, setHighchartsReady] = useState(
    () => typeof window !== 'undefined' && Boolean(window.Highcharts)
  );
  const lossChartContainerRef = React.useRef(null);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.Highcharts) {
      setHighchartsReady(true);
      return;
    }
    const scriptId = 'veridex-highcharts-cdn';
    let script = document.getElementById(scriptId);
    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.src = 'https://code.highcharts.com/highcharts.js';
      script.async = true;
      script.onload = () => setHighchartsReady(true);
      document.head.appendChild(script);
    } else {
      script.addEventListener('load', () => setHighchartsReady(true));
    }
  }, []);

  const [cases, setCases] = useState(INITIAL_CASES);
  const [mainView, setMainView] = useState('queue'); // 'queue' | 'intake' | 'authority' | 'tasks' | 'blocked' | 'declined'
  const [isAdminUser, setIsAdminUser] = useState(true);
  const [queueFilter, setQueueFilter] = useState('All');
  const [selectedCaseId, setSelectedCaseId] = useState('UW-2841');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [selectedDocPreview, setSelectedDocPreview] = useState(null);
  const [aiSummaryModalOpen, setAiSummaryModalOpen] = useState(false);
  const [ratingEngineLoading, setRatingEngineLoading] = useState(false);

  const [intakeAccordions, setIntakeAccordions] = useState({
    envelope: true,
    insured: false,
    trucking: false,
    vehicles: false,
    drivers: false,
    documents: false
  });
  const [triageAccordions, setTriageAccordions] = useState({
    appetite: true,
    eligibility: false,
    verification: false,
    askBroker: false
  });
  const [uwAccordions, setUwAccordions] = useState({
    caseInfo: true,
    brokerDetails: false,
    insuredDetails: false,
    trucking: false,
    vehicles: false,
    drivers: false,
    fleetSummary: false,
    safetyCsa: false,
    lossAnalysis: false,
    documents: false,
    appetite: false,
    rulesEval: false
  });
  const [csaFetchedTimestamp, setCsaFetchedTimestamp] = useState('Dec 3, 3:47 PM');
  const [adminGuardrailOverrides, setAdminGuardrailOverrides] = useState({});
  const [brokerInquiryText, setBrokerInquiryText] = useState('');
  const [toast, setToast] = useState(null);

  // Declined Cases & Step Decision Gate State
  const [declinedCases, setDeclinedCases] = useState(INITIAL_DECLINED_CASES);
  const [stepDecisionModal, setStepDecisionModal] = useState({
    open: false,
    action: 'approve',
    targetStep: 2,
    declineStatus: 'Not in Appetite',
    declineReason: 'Outside Carrier Appetite / Class Guidelines',
    remarks: ''
  });
  const [carrierReferModal, setCarrierReferModal] = useState({
    open: false,
    declinedCase: null,
    selectedCarrier: PARTNER_CARRIERS[0],
    referralNotes: ''
  });

  // Senior Underwriter Guardrail Escalation Modal state
  const [guardrailEscalateModal, setGuardrailEscalateModal] = useState({
    open: false,
    targetUwId: 'UW-02',
    remarks: '',
    failedRulesSummary: ''
  });

  // Authority & Users Management Modal / Editing State
  const [editingUserModal, setEditingUserModal] = useState(null);
  const [newUserForm, setNewUserForm] = useState({
    open: false,
    name: '',
    designation: 'Underwriter',
    level: 1,
    lobs: ['CGL'],
    specialtiesText: 'General Commercial',
    userGuardrailPct: 7,
    maxTiv: 5000000,
    maxLossRatio: 45,
    premiumLimit: 100000,
    seniorId: 'UW-02'
  });

  const toggleIntakeAccordion = (key) => {
    setIntakeAccordions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleTriageAccordion = (key) => {
    setTriageAccordions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleUwAccordion = (key) => {
    setUwAccordions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Task Management State
  const [tasks, setTasks] = useState(INITIAL_TASKS);
  const [taskFilter, setTaskFilter] = useState('All');
  const [taskCaseFilter, setTaskCaseFilter] = useState('All');
  const [quickCaseTaskText, setQuickCaseTaskText] = useState({});
  const [newTaskForm, setNewTaskForm] = useState({
    caseId: 'UW-2841',
    title: '',
    assigneeId: 'UW-01',
    priority: 'Medium',
    dueDate: 'Tomorrow · 2:00 PM'
  });

  // New Submission Intake State
  const [intakeForm, setIntakeForm] = useState({
    insuredName: 'Cascade Timber & Millwork',
    brokerAgency: 'Marsh McLennan',
    producerName: 'Claire Bennett',
    licenseNo: 'OR-991042',
    product: 'Commercial Package Policy',
    lineCode: 'CPKGE',
    proposedState: 'OR',
    tiv: 6800000,
    lossRatio: 28,
    yearsInBusiness: 8,
    locations: 3,
    policyLimit: '$2,000,000 / $4,000,000',
    effectiveDate: '2027-01-01'
  });

  // Quote Conditions Form (User adds Pre-Bind & Post-Bind with Due Date & Verifier UW)
  const [newConditionType, setNewConditionType] = useState('Pre-Bind');
  const [newConditionText, setNewConditionText] = useState('');
  const [newConditionDate, setNewConditionDate] = useState('2026-12-08');
  const [newConditionVerifierId, setNewConditionVerifierId] = useState('UW-02');

  // Messaging Form
  const [chatSender] = useState('Underwriter');
  const [chatText, setChatText] = useState('');
  const [chatAttachment] = useState('');

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  const activeCase = useMemo(
    () => cases.find((c) => c.id === selectedCaseId) || cases[0],
    [cases, selectedCaseId]
  );

  // Render Highcharts column + spline chart when Loss Analysis accordion is expanded
  React.useEffect(() => {
    if (
      !drawerOpen ||
      !activeCase ||
      activeCase.stepperIndex !== 3 ||
      !uwAccordions.lossAnalysis ||
      !highchartsReady ||
      !window.Highcharts ||
      !lossChartContainerRef.current
    ) {
      return;
    }

    const total5YrLoss = Math.round((activeCase.insured.lossRatio / 100) * activeCase.premiumDisplay) || 12000;
    const yr2024Loss = Math.round(total5YrLoss * 0.22);
    const yr2025Loss = Math.round(total5YrLoss * 0.31);
    const yr2026Loss = Math.max(12000, total5YrLoss - yr2024Loss - yr2025Loss);

    const chart = window.Highcharts.chart(lossChartContainerRef.current, {
      chart: {
        type: 'column',
        height: 220,
        backgroundColor: 'transparent',
        style: { fontFamily: 'Inter, system-ui, sans-serif' },
        spacing: [12, 8, 8, 8]
      },
      title: { text: null },
      credits: { enabled: false },
      legend: {
        align: 'right',
        verticalAlign: 'top',
        itemStyle: { fontSize: '11px', fontWeight: '600', color: '#57534E' }
      },
      xAxis: {
        categories: ['2022', '2023', '2024', '2025', '2026'],
        lineColor: '#EAE4DE',
        tickColor: '#EAE4DE',
        labels: { style: { color: '#57534E', fontSize: '11px', fontWeight: '600' } }
      },
      yAxis: [
        {
          title: { text: 'Incurred Loss ($)', style: { color: '#78716C', fontSize: '10px' } },
          gridLineColor: '#F0EBE6',
          labels: {
            style: { color: '#78716C', fontSize: '10px' },
            formatter() {
              return '$' + (this.value / 1000).toFixed(0) + 'k';
            }
          }
        },
        {
          title: { text: 'Claim Ratio (%)', style: { color: '#9A3412', fontSize: '10px' } },
          opposite: true,
          gridLineWidth: 0,
          labels: {
            style: { color: '#9A3412', fontSize: '10px' },
            formatter() {
              return this.value + '%';
            }
          }
        }
      ],
      tooltip: {
        shared: true,
        backgroundColor: '#1E1B18',
        borderColor: '#1E1B18',
        style: { color: '#FAF8F6', fontSize: '11px' }
      },
      plotOptions: {
        column: {
          borderRadius: 5,
          pointPadding: 0.22,
          borderWidth: 0
        }
      },
      series: [
        {
          name: 'Incurred Losses ($)',
          type: 'column',
          color: '#9A3412',
          data: [0, 0, yr2024Loss, yr2025Loss, yr2026Loss],
          tooltip: { valuePrefix: '$' }
        },
        {
          name: 'Cumulative Claim Ratio (%)',
          type: 'spline',
          yAxis: 1,
          color: '#D97706',
          marker: { radius: 4, fillColor: '#FFFFFF', lineWidth: 2, lineColor: '#D97706' },
          data: [0, 0, 8.4, 16.2, activeCase.insured.lossRatio || 28.6],
          tooltip: { valueSuffix: '%' }
        }
      ]
    });

    return () => {
      if (chart && typeof chart.destroy === 'function') {
        chart.destroy();
      }
    };
  }, [drawerOpen, activeCase, uwAccordions.lossAnalysis, highchartsReady]);

  const updateCase = (caseId, updater) => {
    setCases((prev) => prev.map((c) => (c.id === caseId ? updater(c) : c)));
  };

  const openCaseDrawer = (caseId, stepOverride = null) => {
    setSelectedCaseId(caseId);
    if (stepOverride !== null) {
      updateCase(caseId, (c) => ({ ...c, stepperIndex: stepOverride }));
    }
    setDrawerOpen(true);
  };

  const evaluateRulesForCase = (caseObj) => {
    const owner = getUw(caseObj.ownerId);
    const lobRules = PRODUCT_STUDIO_RULES.filter((r) => r.lob === caseObj.lineCode);
    return lobRules.map((rule) => {
      const actualVal = caseObj.insured[rule.metric];
      const limitVal = owner.guardrailLimits[rule.guardrailKey];
      const passed = rule.operator === '<=' ? actualVal <= limitVal : actualVal >= limitVal;
      return { ...rule, actualVal, limitVal, passed };
    });
  };

  const handlePremiumEscalate = () => {
    if (!activeCase) return;
    const currentOwner = getUw(activeCase.ownerId);
    if (!currentOwner.seniorId) {
      showToast('Already assigned to top-level authority.', 'error');
      return;
    }

    const totalPrem = activeCase.rating.totalPremium;
    const newHops = [];
    let hopFrom = currentOwner;
    let hopTo = getUw(currentOwner.seniorId);
    let finalOwner = hopTo;

    while (hopTo) {
      newHops.push({
        id: `REF-PREM-${Date.now()}-${hopTo.id}`,
        type: 'Premium referral',
        fromId: hopFrom.id,
        toId: hopTo.id,
        reason: `Rated premium (${formatCurrency(totalPrem)}) exceeds ${hopFrom.name}'s limit (${formatCurrency(hopFrom.premiumLimit)})`,
        timestamp: 'Just now'
      });

      if (totalPrem > hopTo.premiumLimit && hopTo.seniorId) {
        hopFrom = hopTo;
        hopTo = getUw(hopTo.seniorId);
      } else {
        finalOwner = hopTo;
        break;
      }
    }

    updateCase(activeCase.id, (c) => ({
      ...c,
      ownerId: finalOwner.id,
      stageLabel: 'Premium authorized',
      referralTrail: [...c.referralTrail, ...newHops]
    }));

    showToast(
      `Premium referral completed. ${finalOwner.name} is now owner (prior quote conditions remain approved).`
    );
  };

  const handleRunRatingEngineWithLoader = () => {
    if (!activeCase || ratingEngineLoading) return;
    setRatingEngineLoading(true);
    setTimeout(() => {
      updateCase(activeCase.id, (c) => ({
        ...c,
        stageLabel: 'Rated · Ready for Quote',
        rating: {
          ...c.rating,
          exported: true,
          imported: true,
          ratingEngineHit: true,
          lastRatedAt: 'Just now'
        }
      }));
      setRatingEngineLoading(false);
      showToast(
        `Rating Engine completed for ${activeCase.id}! Rated premium ${formatCurrency(
          activeCase.rating.totalPremium
        )} calculated & locked.`
      );
    }, 3000);
  };

  const handleCreateSubmission = (e) => {
    e.preventDefault();
    const lineNames = {
      CGL: 'General liability',
      CPKGE: 'Package · GL + Property',
      PROPC: 'Commercial property',
      AUTOB: 'Commercial auto'
    };
    const eligibleUws = underwriters.filter((u) => u.lobs.includes(intakeForm.lineCode));
    const defaultAssignee = eligibleUws[0] || underwriters[0];
    const newId = `UW-${Math.floor(2850 + Math.random() * 140)}`;
    const estPrem = Math.round(Number(intakeForm.tiv) * 0.018);

    const newCase = {
      id: newId,
      submissionId: `SUB-${newId.split('-')[1]}`,
      insuredName: intakeForm.insuredName,
      transactionType: 'NBS',
      caseCategory: 'New business',
      lineName: lineNames[intakeForm.lineCode] || 'General liability',
      lineCode: intakeForm.lineCode,
      product: intakeForm.product,
      carrier: 'Northstar Mutual',
      stageLabel: 'New intake',
      premiumDisplay: estPrem,
      dueLabel: 'Today · 5:00 PM',
      stepperIndex: 1,
      statusBadge: 'New submission',
      ownerId: defaultAssignee.id,
      broker: {
        agency: intakeForm.brokerAgency,
        producerName: intakeForm.producerName,
        email: 'producer@broker.example.com',
        licenseNo: intakeForm.licenseNo
      },
      insured: {
        name: intakeForm.insuredName,
        address: `100 Commerce Way, ${intakeForm.proposedState}`,
        fein: '82-4419023',
        naics: '321918 - Millwork & Manufacturing',
        tiv: Number(intakeForm.tiv),
        lossRatio: Number(intakeForm.lossRatio),
        yearsInBusiness: Number(intakeForm.yearsInBusiness),
        locations: Number(intakeForm.locations),
        proposedState: intakeForm.proposedState,
        effectiveDate: intakeForm.effectiveDate,
        policyLimit: intakeForm.policyLimit
      },
      eligibility: {
        overallStatus: 'PASS',
        parties: [
          { role: 'Producer', name: `${intakeForm.brokerAgency} (${intakeForm.producerName})`, state: intakeForm.proposedState, stateAllowed: true, licenseNo: intakeForm.licenseNo, licenseStatus: 'Valid', licenseExpiry: '2027-12-31', sanctions: 'Clear', sanctionsList: 'Sanctions List', sanctionsDetail: 'No match', watchlist: 'Clear', watchlistName: 'Internal Watchlist', watchlistDetail: 'No match', overall: 'PASS' },
          { role: 'Insured', name: intakeForm.insuredName, state: intakeForm.proposedState, stateAllowed: true, licenseNo: 'REG-88310', licenseStatus: 'Valid', licenseExpiry: '2027-09-30', sanctions: 'Clear', sanctionsList: 'Sanctions List', sanctionsDetail: 'No match', watchlist: 'Clear', watchlistName: 'Internal Watchlist', watchlistDetail: 'No match', overall: 'PASS' },
          { role: 'Underwriter', name: defaultAssignee.name, state: intakeForm.proposedState, stateAllowed: true, licenseNo: 'UW-LIC-901', licenseStatus: 'Valid', licenseExpiry: '2028-01-01', sanctions: 'Clear', sanctionsList: 'Sanctions List', sanctionsDetail: 'No match', watchlist: 'Clear', watchlistName: 'Internal Watchlist', watchlistDetail: 'No match', overall: 'PASS' },
          { role: 'Carrier', name: 'Northstar Mutual', state: intakeForm.proposedState, stateAllowed: true, licenseNo: 'NAIC-19402', licenseStatus: 'Valid', licenseExpiry: 'Perpetual', sanctions: 'Clear', sanctionsList: 'Sanctions List', sanctionsDetail: 'No match', watchlist: 'Clear', watchlistName: 'Internal Watchlist', watchlistDetail: 'No match', overall: 'PASS' }
        ],
        complianceLog: null
      },
      triage: [
        { group: 'Insured details', field: 'Legal Entity Name', brokerVal: intakeForm.insuredName, globalVal: intakeForm.insuredName, govVal: intakeForm.insuredName, status: 'Match', material: false },
        { group: 'Insured details', field: 'Primary Address', brokerVal: `100 Commerce Way, ${intakeForm.proposedState}`, globalVal: `100 Commerce Way, ${intakeForm.proposedState}`, govVal: `100 Commerce Way, ${intakeForm.proposedState}`, status: 'Match', material: true },
        { group: 'Insured details', field: 'FEIN / Tax ID', brokerVal: '82-4419023', globalVal: '82-4419023', govVal: '82-4419023', status: 'Match', material: true },
        { group: 'Insured details', field: 'Industry / NAICS', brokerVal: '321918 (Millwork)', globalVal: '321918 (Millwork)', govVal: '321918 (Millwork)', status: 'Match', material: true },
        { group: 'Driver info', field: 'Commercial Drivers', brokerVal: '5 drivers', globalVal: 'N/A', govVal: '5 verified · Clean MVR', status: 'Match', material: false },
        { group: 'Loss run history', field: '5-Yr Prior Claims & Losses', brokerVal: '0 claims ($0)', globalVal: 'N/A', govVal: '0 claims ($0)', status: 'Match', material: false }
      ],
      referralTrail: [],
      quoteConditions: [],
      rating: {
        exported: false,
        imported: false,
        ratingEngineHit: false,
        lastRatedAt: null,
        basePremium: Math.round(estPrem * 0.88),
        surplusLinesTax: Math.round(estPrem * 0.03),
        creditDebit: -Math.round(estPrem * 0.02),
        brokerCommission: Math.round(estPrem * 0.11),
        totalPremium: estPrem
      },
      messages: [],
      decision: null,
      handoff: { brokerSent: false, pasSent: false, accountingSent: false }
    };

    setCases((prev) => [newCase, ...prev]);
    setSelectedCaseId(newId);
    setMainView('queue');
    setDrawerOpen(true);
    showToast(`Case ${newId} created and assigned to ${defaultAssignee.name}.`);
  };

  const filteredCases = useMemo(() => {
    if (queueFilter === 'All') return cases;
    return cases.filter((c) => c.caseCategory === queueFilter);
  }, [cases, queueFilter]);

  const blockedCasesList = cases.filter((c) => c.eligibility.overallStatus === 'BLOCKED');
  const blockedCount = blockedCasesList.length;
  const openTasksCount = tasks.filter((t) => t.status === 'Open').length;
  const completedTasksCount = tasks.filter((t) => t.status === 'Completed').length;
  const declinedCount = declinedCases.length;

  const handleAdminUnblockCase = (caseId) => {
    if (!isAdminUser) {
      showToast('Access Denied: Only Admin users can unblock a compliance/eligibility hold.', 'error');
      return;
    }
    updateCase(caseId, (c) => ({
      ...c,
      statusBadge: 'Unblocked · PASS',
      stageLabel: 'Eligibility cleared (Admin)',
      eligibility: {
        ...c.eligibility,
        overallStatus: 'PASS',
        parties: c.eligibility.parties.map((p) => ({
          ...p,
          sanctions: 'Clear',
          watchlist: 'Clear',
          overall: 'PASS'
        })),
        complianceLog: {
          decision: 'Cleared (Admin Override)',
          decidedBy: 'Admin User',
          decidedAt: 'Just now',
          notes: 'Unblocked by Administrator after manual review.'
        }
      }
    }));
    showToast(`Case ${caseId} unblocked by Admin and restored to PASS.`);
  };

  const tasksGroupedByCase = useMemo(() => {
    return cases
      .filter((c) => taskCaseFilter === 'All' || c.id === taskCaseFilter)
      .map((c) => {
        const allForCase = tasks.filter((t) => t.caseId === c.id);
        const visibleForCase = allForCase.filter((t) =>
          taskFilter === 'All' ? true : t.status === taskFilter
        );
        const doneCount = allForCase.filter((t) => t.status === 'Completed').length;
        const openCount = allForCase.filter((t) => t.status === 'Open').length;
        return {
          caseItem: c,
          allTasks: allForCase,
          visibleTasks: visibleForCase,
          doneCount,
          openCount,
          totalCount: allForCase.length
        };
      })
      .filter((group) => group.totalCount > 0 || taskCaseFilter !== 'All');
  }, [cases, tasks, taskFilter, taskCaseFilter]);

  const handleCreateTask = (e) => {
    e.preventDefault();
    if (!newTaskForm.title.trim()) return;
    const created = {
      id: `TSK-${Math.floor(105 + Math.random() * 890)}`,
      caseId: newTaskForm.caseId,
      title: newTaskForm.title.trim(),
      assigneeId: newTaskForm.assigneeId,
      priority: newTaskForm.priority,
      dueDate: newTaskForm.dueDate,
      status: 'Open'
    };
    setTasks((prev) => [created, ...prev]);
    setNewTaskForm((prev) => ({ ...prev, title: '' }));
    showToast(`Task ${created.id} assigned to ${getUw(created.assigneeId).name} for ${created.caseId}.`);
  };

  const handleQuickAddTaskToCase = (caseId, ownerId) => {
    const text = (quickCaseTaskText[caseId] || '').trim();
    if (!text) return;
    const created = {
      id: `TSK-${Math.floor(105 + Math.random() * 890)}`,
      caseId,
      title: text,
      assigneeId: ownerId,
      priority: 'Medium',
      dueDate: 'Today · 5:00 PM',
      status: 'Open'
    };
    setTasks((prev) => [created, ...prev]);
    setQuickCaseTaskText((prev) => ({ ...prev, [caseId]: '' }));
    showToast(`Added task to ${caseId}.`);
  };

  // Toggle task status AND sync back to any linked Quote Condition verification
  const toggleTaskStatus = (taskId) => {
    const targetTask = tasks.find((t) => t.id === taskId);
    const nextStatus = targetTask?.status === 'Open' ? 'Completed' : 'Open';
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, status: nextStatus } : t))
    );

    if (targetTask?.conditionId) {
      const verifier = getUw(targetTask.assigneeId);
      updateCase(targetTask.caseId, (c) => ({
        ...c,
        quoteConditions: c.quoteConditions.map((qc) =>
          qc.id === targetTask.conditionId
            ? {
                ...qc,
                status:
                  nextStatus === 'Completed'
                    ? 'Satisfied'
                    : (qc.type || 'Pre-Bind') === 'Pre-Bind'
                    ? 'Pending UW Verification'
                    : 'Scheduled Post-Bind',
                approvedById: nextStatus === 'Completed' ? verifier.id : null
              }
            : qc
        )
      }));
      showToast(
        nextStatus === 'Completed'
          ? `Condition verified & satisfied by ${verifier.name} via Task List!`
          : 'Condition reopened for Underwriter verification.'
      );
    }
  };

  const deleteTask = (taskId) => {
    const targetTask = tasks.find((t) => t.id === taskId);
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    if (targetTask?.conditionId) {
      updateCase(targetTask.caseId, (c) => ({
        ...c,
        quoteConditions: c.quoteConditions.filter((qc) => qc.id !== targetTask.conditionId)
      }));
    }
    showToast(`Task ${taskId} removed.`);
  };

  const needsAuthorityCount = cases.filter(
    (c) => evaluateRulesForCase(c).some((r) => !r.passed) || c.rating.totalPremium > getUw(c.ownerId).premiumLimit
  ).length;
  const waitingOnBrokerCount = cases.filter((c) => c.stepperIndex === 5 && !c.decision).length;
  const bindReadyCount = cases.filter((c) => c.decision === 'Bind' || c.statusBadge === 'Bind ready').length;

  const currentUw = getUw('UW-01');

  return (
    <div className="min-h-screen bg-[#FAF8F6] text-[#1E1B18] flex font-sans antialiased selection:bg-[#9A3412]/15">
      {/* 3-Second Rating Engine Processing Loader Overlay */}
      {ratingEngineLoading && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4">
          <div className="bg-white rounded-2xl border border-[#EAE4DE] shadow-2xl px-8 py-7 max-w-sm w-full text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FDF4F0] border border-[#E8CFC3] flex items-center justify-center relative">
              <Loader2 className="w-7 h-7 text-[#9A3412] animate-spin" />
            </div>
            <div className="space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-widest text-[#9A3412]">
                Veridex Rating Engine
              </div>
              <h3 className="text-base font-bold text-[#1E1B18]">
                Executing Actuarial Rating &amp; Guardrail Sync...
              </h3>
              <p className="text-xs text-stone-500">
                Calculating manual base rates, schedule credits/debits, taxes, and net premium for{' '}
                <strong>{activeCase?.id}</strong>.
              </p>
            </div>
            <div className="h-1.5 w-full bg-[#F3EFEA] rounded-full overflow-hidden">
              <div className="h-full bg-[#9A3412] w-full animate-pulse" />
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl shadow-lg border text-xs font-medium flex items-center gap-2.5 transition-all ${
            toast.type === 'error'
              ? 'bg-red-950 text-white border-red-800'
              : 'bg-[#1E1B18] text-white border-stone-700'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{toast.msg}</span>
        </div>
      )}

      {/* ====================================================================
          LIGHT SIDEBAR (VERIDEX | UNDERWRITING)
      ==================================================================== */}
      <aside className="w-60 bg-[#F6F3EF] border-r border-[#E6E0D8] flex flex-col shrink-0 select-none">
        <div className="h-14 px-4 flex items-center gap-2.5 border-b border-[#E6E0D8]">
          <div className="w-7 h-7 rounded-lg bg-[#9A3412] text-white flex items-center justify-center font-bold text-sm shadow-xs">
            V
          </div>
          <div className="leading-tight">
            <div className="text-xs font-bold tracking-tight text-[#1E1B18]">Veridex</div>
            <div className="text-[10px] font-medium text-[#9A3412]">Underwriting · Light</div>
          </div>
        </div>

        <div className="p-3 space-y-5">
          <div>
            <div className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-stone-400">
              UW Operations
            </div>
            <nav className="space-y-0.5">
              <button
                type="button"
                onClick={() => setMainView('queue')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition ${
                  mainView === 'queue'
                    ? 'bg-white text-[#9A3412] font-semibold shadow-2xs border border-[#E6E0D8]'
                    : 'text-stone-600 hover:bg-[#EDE8E2]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Layers className="w-4 h-4" />
                  <span>Work queue</span>
                </span>
                <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-[#F3EFEA] text-stone-700 font-semibold">
                  {cases.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setMainView('intake')}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition ${
                  mainView === 'intake'
                    ? 'bg-white text-[#9A3412] font-semibold shadow-2xs border border-[#E6E0D8]'
                    : 'text-stone-600 hover:bg-[#EDE8E2]'
                }`}
              >
                <Plus className="w-4 h-4" />
                <span>New submission</span>
              </button>

              <button
                type="button"
                onClick={() => setMainView('tasks')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition ${
                  mainView === 'tasks'
                    ? 'bg-white text-[#9A3412] font-semibold shadow-2xs border border-[#E6E0D8]'
                    : 'text-stone-600 hover:bg-[#EDE8E2]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <ListChecks className="w-4 h-4" />
                  <span>Task management</span>
                </span>
                {openTasksCount > 0 && (
                  <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-[#FDF4F0] border border-[#E8CFC3] text-[#9A3412] font-bold">
                    {openTasksCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setMainView('blocked')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition ${
                  mainView === 'blocked'
                    ? 'bg-white text-[#9A3412] font-semibold shadow-2xs border border-[#E6E0D8]'
                    : 'text-stone-600 hover:bg-[#EDE8E2]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <ShieldAlert className="w-4 h-4 text-red-600" />
                  <span>Blocked cases</span>
                </span>
                {blockedCount > 0 && (
                  <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-red-100 text-red-700 font-bold">
                    {blockedCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setMainView('declined')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition ${
                  mainView === 'declined'
                    ? 'bg-white text-[#9A3412] font-semibold shadow-2xs border border-[#E6E0D8]'
                    : 'text-stone-600 hover:bg-[#EDE8E2]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <XCircle className="w-4 h-4 text-rose-700" />
                  <span>Decline center</span>
                </span>
                {declinedCount > 0 && (
                  <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-rose-100 text-rose-800 font-bold">
                    {declinedCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setMainView('authority')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition ${
                  mainView === 'authority'
                    ? 'bg-white text-[#9A3412] font-semibold shadow-2xs border border-[#E6E0D8]'
                    : 'text-stone-600 hover:bg-[#EDE8E2]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Award className="w-4 h-4" />
                  <span>Authority & users</span>
                </span>
                <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-[#F3EFEA] text-stone-700 font-semibold">
                  {underwriters.length}
                </span>
              </button>
            </nav>
          </div>
        </div>

        <div className="mt-auto p-3 border-t border-[#E6E0D8]">
          <div className="px-3 py-2 rounded-lg bg-[#EDE8E2]/60 text-[11px] text-stone-600">
            <div className="font-semibold text-[#1E1B18]">Northstar Mutual</div>
            <div className="text-[10px] text-stone-500 mt-0.5">Active UW: {currentUw.name}</div>
          </div>
        </div>
      </aside>

      {/* ====================================================================
          MAIN CONTENT AREA
      ==================================================================== */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Breadcrumb & Role Bar */}
        <header className="h-12 bg-[#FAF8F6] border-b border-[#EAE4DE] px-6 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-2 text-xs text-stone-500">
            <span className="font-medium text-stone-700">Northstar Mutual</span>
            <span>/</span>
            <span className="font-semibold text-[#1E1B18] capitalize">{mainView}</span>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-[11px] text-stone-500">Role:</span>
            <button
              type="button"
              onClick={() => setIsAdminUser((prev) => !prev)}
              className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold transition ${
                isAdminUser
                  ? 'bg-[#FDF4F0] border-[#E8CFC3] text-[#9A3412]'
                  : 'bg-white border-[#DCD4CC] text-stone-700'
              }`}
            >
              {isAdminUser ? 'Admin (Unblock & Guardrail Access)' : 'Standard UW'}
            </button>
          </div>
        </header>

        {/* WORK QUEUE VIEW */}
        {mainView === 'queue' && (
          <main className="p-6 max-w-[1440px] w-full mx-auto space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-[#9A3412]">
                  UW Operations / Light Sidebar
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-[#1E1B18] mt-1">
                  Submission workbench
                </h1>
                <p className="text-xs text-stone-500 mt-0.5">
                  Triage new business, renewals, and midterm changes in one place.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMainView('intake')}
                className="px-3.5 py-2 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New submission</span>
              </button>
            </div>

            {/* 5 KPI Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 bg-white rounded-xl border border-[#EAE4DE] divide-y sm:divide-y-0 sm:divide-x divide-[#EAE4DE] shadow-2xs">
              <div className="p-4 relative">
                <div className="text-[11px] font-medium text-stone-500">My open queue</div>
                <div className="text-2xl font-bold text-[#9A3412] mt-1.5">{cases.length}</div>
                <div className="flex items-center gap-1.5 text-[11px] text-stone-500 mt-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#9A3412]" />
                  <span>All active work</span>
                </div>
                <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#9A3412]" />
              </div>

              <div className="p-4">
                <div className="text-[11px] font-medium text-stone-500">Needs authority</div>
                <div className="text-2xl font-bold text-[#1E1B18] mt-1.5">{needsAuthorityCount}</div>
                <div className="flex items-center gap-1.5 text-[11px] text-stone-500 mt-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#9A3412]" />
                  <span>Guardrail or premium referral</span>
                </div>
              </div>

              <div className="p-4">
                <div className="text-[11px] font-medium text-stone-500">Waiting on broker</div>
                <div className="text-2xl font-bold text-[#1E1B18] mt-1.5">{waitingOnBrokerCount}</div>
                <div className="flex items-center gap-1.5 text-[11px] text-stone-500 mt-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#9A3412]" />
                  <span>Quote decision pending</span>
                </div>
              </div>

              <div className="p-4">
                <div className="text-[11px] font-medium text-stone-500">Bind ready</div>
                <div className="text-2xl font-bold text-[#1E1B18] mt-1.5">{bindReadyCount}</div>
                <div className="flex items-center gap-1.5 text-[11px] text-stone-500 mt-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#9A3412]" />
                  <span>Ready for B · P · A handoff</span>
                </div>
              </div>

              <div className="p-4">
                <div className="text-[11px] font-medium text-stone-500">Team response</div>
                <div className="text-2xl font-bold text-[#1E1B18] mt-1.5">1.8 days</div>
                <div className="flex items-center gap-1.5 text-[11px] text-stone-500 mt-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#9A3412]" />
                  <span>↓ 0.4d vs. last month</span>
                </div>
              </div>
            </div>

            {/* Main Split: Assigned to me Live Queue + Right Operational Rail */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              <div className="xl:col-span-9 bg-white rounded-2xl border border-[#EAE4DE] p-5 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold text-[#1E1B18]">Assigned to me</h2>
                    <span className="px-2 py-0.5 rounded-full bg-[#F3EFEA] text-[11px] font-semibold text-stone-700">
                      {filteredCases.length}
                    </span>
                    <span className="text-xs text-stone-400">Live queue</span>
                  </div>
                </div>
                <p className="text-xs text-stone-500 mt-0.5">
                  Prioritized by urgency, renewal date, and referral SLA
                </p>

                <div className="flex items-center gap-5 border-b border-[#EAE4DE] mt-4 text-xs">
                  {[
                    { label: 'All', count: cases.length },
                    { label: 'New business', count: cases.filter((c) => c.caseCategory === 'New business').length },
                    { label: 'Renewals', count: cases.filter((c) => c.caseCategory === 'Renewals').length },
                    { label: 'Endorsements', count: 0 }
                  ].map((tab) => (
                    <button
                      key={tab.label}
                      type="button"
                      onClick={() => setQueueFilter(tab.label)}
                      className={`pb-2.5 font-medium transition relative ${
                        queueFilter === tab.label
                          ? 'text-[#9A3412] font-semibold'
                          : 'text-stone-500 hover:text-stone-800'
                      }`}
                    >
                      {tab.label} <span className="text-[11px] opacity-75">{tab.count}</span>
                      {queueFilter === tab.label && (
                        <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#9A3412]" />
                      )}
                    </button>
                  ))}
                </div>

                <div className="mt-3 overflow-x-auto rounded-xl border border-[#EAE4DE]">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F6F3EF] border-b border-[#EAE4DE] text-[11px] font-semibold text-stone-600">
                        <th className="py-3 px-4">Submission / Broker</th>
                        <th className="py-3 px-3">Line</th>
                        <th className="py-3 px-3">Stage</th>
                        <th className="py-3 px-3">Premium</th>
                        <th className="py-3 px-3">Due</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0EBE6] text-xs">
                      {filteredCases.map((c) => {
                        const owner = getUw(c.ownerId);
                        return (
                          <tr
                            key={c.id}
                            onClick={() => openCaseDrawer(c.id)}
                            className="hover:bg-[#FDF8F5] cursor-pointer transition group"
                          >
                            <td className="py-3.5 px-4">
                              <div className="font-semibold text-[#1E1B18] group-hover:text-[#9A3412] transition">
                                {c.insuredName}{' '}
                                <span className="text-stone-400 font-normal">· {c.id}</span>
                              </div>
                              <div className="text-[11px] text-stone-500 mt-0.5">
                                · {c.broker.agency} · {c.transactionType} · Owner: {owner.name}
                              </div>
                            </td>
                            <td className="py-3.5 px-3 text-stone-700">
                              <div>{c.lineName}</div>
                              <div className="text-[11px] text-stone-400">· {c.lineCode}</div>
                            </td>
                            <td className="py-3.5 px-3">
                              <div className="font-medium text-stone-800">{c.stageLabel}</div>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <span className="text-[10px] text-stone-400">
                                  Step {c.stepperIndex}/6 · {STEPPER_STEPS[c.stepperIndex - 1]?.label}
                                </span>
                                {c.eligibility.overallStatus === 'BLOCKED' && (
                                  <span className="px-1.5 py-0.2 rounded bg-red-100 text-red-700 text-[10px] font-bold">
                                    Blocked
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3.5 px-3 font-semibold text-[#1E1B18]">
                              {formatCurrency(c.premiumDisplay)}
                            </td>
                            <td className="py-3.5 px-3 text-stone-600">{c.dueLabel}</td>
                            <td className="py-3.5 px-4 text-right">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openCaseDrawer(c.id);
                                }}
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9A3412] hover:text-[#7C2D12]"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>View case</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="xl:col-span-3 space-y-3.5">
                <div className="bg-white rounded-xl border border-[#EAE4DE] p-4 shadow-2xs">
                  <div className="text-[11px] font-medium text-stone-500">Portfolio capacity</div>
                  <div className="text-sm font-bold text-[#1E1B18] mt-1">General liability</div>
                  <div className="text-[11px] text-stone-500 mt-1">
                    Authority level: L{currentUw.level} ({formatCurrency(currentUw.premiumLimit)} max)
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-[#EAE4DE] p-4 shadow-2xs">
                  <div className="text-[11px] font-medium text-stone-500">Next best action</div>
                  <div className="text-sm font-bold text-[#1E1B18] mt-1">Keep work moving</div>
                  <p className="text-[11px] text-stone-500 mt-1">
                    Review {blockedCount} compliance hold(s) and {needsAuthorityCount} authority escalation(s).
                  </p>
                </div>

                <div
                  onClick={() => setMainView('tasks')}
                  className="bg-white rounded-xl border border-[#EAE4DE] p-4 shadow-2xs hover:border-[#9A3412]/40 cursor-pointer transition"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-stone-500">My tasks</span>
                    <span className="text-[10px] font-semibold text-[#9A3412]">Manage all →</span>
                  </div>
                  <div className="text-sm font-bold text-[#1E1B18] mt-1">
                    {openTasksCount} open tasks
                  </div>
                  <div className="text-[11px] text-stone-500 mt-0.5">
                    {completedTasksCount} completed across active cases
                  </div>
                </div>

                <div
                  onClick={() => setMainView('authority')}
                  className="bg-white rounded-xl border border-[#EAE4DE] p-4 shadow-2xs hover:border-[#9A3412]/40 cursor-pointer transition"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-stone-500">Authority & users</span>
                    <span className="text-[10px] font-semibold text-[#9A3412]">Directory →</span>
                  </div>
                  <div className="text-sm font-bold text-[#1E1B18] mt-1">
                    {underwriters.length} underwriters
                  </div>
                  <div className="text-[11px] text-stone-500 mt-0.5">
                    Guardrail caps & multi-LOB permissions
                  </div>
                </div>
              </div>
            </div>
          </main>
        )}

        {/* NEW SUBMISSION INTAKE VIEW */}
        {mainView === 'intake' && (
          <main className="p-6 max-w-4xl w-full mx-auto">
            <form
              onSubmit={handleCreateSubmission}
              className="bg-white rounded-2xl border border-[#EAE4DE] p-6 shadow-2xs space-y-5"
            >
              <div className="flex items-center justify-between pb-4 border-b border-[#EAE4DE]">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#9A3412]">
                    New Underwriting Submission
                  </span>
                  <h2 className="text-lg font-bold text-[#1E1B18] mt-0.5">
                    Create Underwriter Case
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setMainView('queue')}
                  className="px-3 py-1.5 rounded-lg border border-[#DCD4CC] text-xs font-semibold text-stone-700 hover:bg-[#FAF8F6]"
                >
                  Back to Queue
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Named Insured *</label>
                  <input
                    type="text"
                    required
                    value={intakeForm.insuredName}
                    onChange={(e) => setIntakeForm({ ...intakeForm, insuredName: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#DCD4CC] bg-[#FAF8F6]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Broker Agency *</label>
                  <input
                    type="text"
                    required
                    value={intakeForm.brokerAgency}
                    onChange={(e) => setIntakeForm({ ...intakeForm, brokerAgency: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#DCD4CC] bg-[#FAF8F6]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Producer Name</label>
                  <input
                    type="text"
                    value={intakeForm.producerName}
                    onChange={(e) => setIntakeForm({ ...intakeForm, producerName: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#DCD4CC] bg-[#FAF8F6]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Line of Business (LOB)</label>
                  <select
                    value={intakeForm.lineCode}
                    onChange={(e) => setIntakeForm({ ...intakeForm, lineCode: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#DCD4CC] bg-[#FAF8F6]"
                  >
                    <option value="CGL">General Liability (CGL)</option>
                    <option value="CPKGE">Commercial Package (CPKGE)</option>
                    <option value="PROPC">Commercial Property (PROPC)</option>
                    <option value="AUTOB">Commercial Auto (AUTOB)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Proposed State</label>
                  <input
                    type="text"
                    value={intakeForm.proposedState}
                    onChange={(e) => setIntakeForm({ ...intakeForm, proposedState: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 rounded-lg border border-[#DCD4CC] bg-[#FAF8F6]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Total Insured Value (TIV $)</label>
                  <input
                    type="number"
                    value={intakeForm.tiv}
                    onChange={(e) => setIntakeForm({ ...intakeForm, tiv: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg border border-[#DCD4CC] bg-[#FAF8F6]"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-[#EAE4DE] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setMainView('queue')}
                  className="px-4 py-2 rounded-lg border border-[#DCD4CC] text-xs font-semibold text-stone-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white text-xs font-semibold"
                >
                  Create & Open Case →
                </button>
              </div>
            </form>
          </main>
        )}

        {/* CASE-CONNECTED TASK MANAGEMENT VIEW */}
        {mainView === 'tasks' && (
          <main className="p-6 max-w-[1440px] w-full mx-auto space-y-5">
            <div className="bg-white rounded-2xl border border-[#EAE4DE] p-6 shadow-2xs space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EAE4DE]">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#9A3412]">
                    Case-Connected Checklist &amp; Condition Verifications
                  </span>
                  <h2 className="text-lg font-bold text-[#1E1B18] mt-0.5">
                    Task Management by Underwriting Case
                  </h2>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Pre-Bind &amp; Post-Bind quote conditions routed to an Underwriter automatically appear in their case task list—checking them off verifies the condition and unlocks the Rating Engine.
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-semibold">
                    {openTasksCount} Pending
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold">
                    {completedTasksCount} Completed
                  </span>
                </div>
              </div>

              <form
                onSubmit={handleCreateTask}
                className="grid grid-cols-1 md:grid-cols-12 gap-2.5 p-3.5 rounded-xl bg-[#FAF8F6] border border-[#EAE4DE] text-xs"
              >
                <select
                  value={newTaskForm.caseId}
                  onChange={(e) => setNewTaskForm({ ...newTaskForm, caseId: e.target.value })}
                  className="md:col-span-3 px-3 py-2 rounded-lg border border-[#DCD4CC] bg-white font-semibold"
                >
                  {cases.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.id} · {c.insuredName}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Enter new underwriting task description..."
                  value={newTaskForm.title}
                  onChange={(e) => setNewTaskForm({ ...newTaskForm, title: e.target.value })}
                  className="md:col-span-4 px-3 py-2 rounded-lg border border-[#DCD4CC] bg-white"
                />
                <select
                  value={newTaskForm.assigneeId}
                  onChange={(e) => setNewTaskForm({ ...newTaskForm, assigneeId: e.target.value })}
                  className="md:col-span-2 px-3 py-2 rounded-lg border border-[#DCD4CC] bg-white"
                >
                  {underwriters.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
                <select
                  value={newTaskForm.priority}
                  onChange={(e) => setNewTaskForm({ ...newTaskForm, priority: e.target.value })}
                  className="md:col-span-1 px-2 py-2 rounded-lg border border-[#DCD4CC] bg-white"
                >
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
                <button
                  type="submit"
                  className="md:col-span-2 px-3 py-2 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white font-semibold"
                >
                  + Assign to Case
                </button>
              </form>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs">
                  {['All', 'Open', 'Completed'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setTaskFilter(st)}
                      className={`px-3 py-1.5 rounded-lg border font-semibold transition ${
                        taskFilter === st
                          ? 'bg-[#9A3412] border-[#9A3412] text-white'
                          : 'bg-white border-[#DCD4CC] text-stone-700'
                      }`}
                    >
                      {st === 'Open' ? 'Pending / Open' : st}
                    </button>
                  ))}
                </div>

                <select
                  value={taskCaseFilter}
                  onChange={(e) => setTaskCaseFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-[#DCD4CC] bg-white text-xs font-semibold text-stone-700"
                >
                  <option value="All">All Underwriting Cases</option>
                  {cases.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.id} · {c.insuredName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-4">
                {tasksGroupedByCase.map(({ caseItem, visibleTasks, doneCount, totalCount }) => {
                  const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;
                  return (
                    <div
                      key={caseItem.id}
                      className="rounded-xl border border-[#EAE4DE] bg-[#FAF8F6] overflow-hidden"
                    >
                      <div className="px-5 py-3.5 bg-white border-b border-[#EAE4DE] flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded bg-[#FDF4F0] border border-[#E8CFC3] text-[#9A3412] text-[11px] font-bold">
                              {caseItem.id}
                            </span>
                            <span className="text-sm font-bold text-[#1E1B18]">
                              {caseItem.insuredName}
                            </span>
                            <span className="text-xs text-stone-400">
                              · {caseItem.lineName} · Owner: {getUw(caseItem.ownerId).name}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-4">
                          <div className="w-36">
                            <div className="flex justify-between text-[10px] font-semibold text-stone-500 mb-1">
                              <span>
                                {doneCount} of {totalCount} done
                              </span>
                              <span>{pct}%</span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-stone-200 overflow-hidden">
                              <div
                                className={`h-full transition-all ${
                                  pct === 100 ? 'bg-emerald-600' : 'bg-[#9A3412]'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => openCaseDrawer(caseItem.id, caseItem.stepperIndex)}
                            className="px-3 py-1.5 rounded-lg border border-[#DCD4CC] bg-white hover:border-[#9A3412] text-xs font-semibold text-[#9A3412]"
                          >
                            Open Case →
                          </button>
                        </div>
                      </div>

                      <div className="divide-y divide-[#EAE4DE] bg-white">
                        {visibleTasks.map((t) => (
                          <div
                            key={t.id}
                            className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs hover:bg-[#FDF8F5]"
                          >
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => toggleTaskStatus(t.id)}
                                className="text-[#9A3412]"
                                title={
                                  t.conditionId
                                    ? 'Click to verify & satisfy linked quote condition'
                                    : 'Toggle task completion'
                                }
                              >
                                {t.status === 'Completed' ? (
                                  <CheckSquare className="w-4 h-4 text-emerald-600" />
                                ) : (
                                  <Square className="w-4 h-4 text-stone-400" />
                                )}
                              </button>
                              <div>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {t.conditionType && (
                                    <span
                                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                        t.conditionType === 'Pre-Bind'
                                          ? 'bg-[#FDF4F0] border border-[#E8CFC3] text-[#9A3412]'
                                          : 'bg-stone-200 text-stone-800'
                                      }`}
                                    >
                                      {t.conditionType} Condition
                                    </span>
                                  )}
                                  <span
                                    className={`font-medium ${
                                      t.status === 'Completed'
                                        ? 'line-through text-stone-400'
                                        : 'text-[#1E1B18]'
                                    }`}
                                  >
                                    {t.title}
                                  </span>
                                </div>
                                <div className="text-[10px] text-stone-400 mt-0.5">
                                  {t.id} · Assigned to <strong className="text-stone-600">{getUw(t.assigneeId).name}</strong> · Due: {t.dueDate}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              {t.conditionId && t.status === 'Open' && (
                                <button
                                  type="button"
                                  onClick={() => toggleTaskStatus(t.id)}
                                  className="px-2.5 py-1 rounded bg-[#9A3412] hover:bg-[#7C2D12] text-white text-[10px] font-semibold"
                                >
                                  Verify &amp; Satisfy ✓
                                </button>
                              )}
                              {t.conditionId && (
                                <button
                                  type="button"
                                  onClick={() => openCaseDrawer(t.caseId, 4)}
                                  className="px-2.5 py-1 rounded border border-[#DCD4CC] bg-white hover:border-[#9A3412] text-[10px] font-semibold text-stone-700"
                                >
                                  Inspect in Pricing →
                                </button>
                              )}
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                  t.status === 'Completed'
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : 'bg-amber-50 text-amber-800 border border-amber-200'
                                }`}
                              >
                                {t.status === 'Completed' ? '✓ Completed' : 'Pending'}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-[#F3EFEA] text-stone-700 text-[10px] font-semibold">
                                {t.priority}
                              </span>
                              <button
                                type="button"
                                onClick={() => deleteTask(t.id)}
                                className="p-1 text-stone-400 hover:text-red-600"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="px-5 py-2.5 bg-[#FAF8F6] border-t border-[#EAE4DE] flex items-center gap-2 text-xs">
                        <input
                          type="text"
                          placeholder={`+ Add a task directly to ${caseItem.id}...`}
                          value={quickCaseTaskText[caseItem.id] || ''}
                          onChange={(e) =>
                            setQuickCaseTaskText((prev) => ({
                              ...prev,
                              [caseItem.id]: e.target.value
                            }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleQuickAddTaskToCase(caseItem.id, caseItem.ownerId);
                            }
                          }}
                          className="flex-1 px-3 py-1.5 rounded-lg border border-[#DCD4CC] bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => handleQuickAddTaskToCase(caseItem.id, caseItem.ownerId)}
                          className="px-3 py-1.5 rounded-lg bg-[#9A3412] text-white font-semibold"
                        >
                          Add Task
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </main>
        )}

        {/* BLOCKED CASES VIEW */}
        {mainView === 'blocked' && (
          <main className="p-6 max-w-[1440px] w-full mx-auto space-y-5">
            <div className="bg-white rounded-2xl border border-[#EAE4DE] p-6 shadow-2xs space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EAE4DE]">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-red-700">
                    Compliance & Sanctions Hold Queue
                  </span>
                  <h2 className="text-lg font-bold text-[#1E1B18] mt-0.5">
                    Blocked Submissions ({blockedCount})
                  </h2>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Submissions flagged by Sanctions List, Internal Watchlist, or regulatory holds cannot advance past Triage until unblocked by an Admin.
                  </p>
                </div>
              </div>

              {blockedCasesList.length === 0 ? (
                <div className="p-8 text-center rounded-xl bg-[#FAF8F6] border border-[#EAE4DE] text-xs text-stone-500">
                  No blocked cases in the queue. All active submissions have passed compliance screening.
                </div>
              ) : (
                <div className="space-y-3">
                  {blockedCasesList.map((bc) => {
                    const hitParties = bc.eligibility.parties.filter((p) => p.overall === 'BLOCKED');
                    return (
                      <div
                        key={bc.id}
                        className="p-4 rounded-xl border border-red-200 bg-red-50/40 flex flex-wrap items-center justify-between gap-4"
                      >
                        <div className="space-y-1 max-w-2xl">
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded bg-red-100 text-red-800 text-[11px] font-bold">
                              {bc.id} · BLOCKED
                            </span>
                            <span className="text-sm font-bold text-[#1E1B18]">{bc.insuredName}</span>
                            <span className="text-xs text-stone-500">
                              · {bc.broker.agency} · {bc.lineName} ({bc.insured.proposedState})
                            </span>
                          </div>
                          {hitParties.map((hp, i) => (
                            <div key={i} className="text-xs text-red-900">
                              <strong>Party Hit:</strong> {hp.role} ({hp.name}) —{' '}
                              <span className="underline">{hp.sanctionsList} / {hp.watchlistName}:</span>{' '}
                              {hp.sanctionsDetail}
                            </div>
                          ))}
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openCaseDrawer(bc.id, 2)}
                            className="px-3 py-1.5 rounded-lg border border-[#DCD4CC] bg-white text-xs font-semibold text-stone-700 hover:border-[#9A3412]"
                          >
                            Inspect Triage
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAdminUnblockCase(bc.id)}
                            disabled={!isAdminUser}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                              isAdminUser
                                ? 'bg-[#9A3412] hover:bg-[#7C2D12] text-white'
                                : 'bg-stone-200 text-stone-400 cursor-not-allowed'
                            }`}
                          >
                            <Unlock className="w-3.5 h-3.5" />
                            <span>Unblock & Mark PASS (Admin)</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </main>
        )}

        {/* DECLINE CENTER VIEW */}
        {mainView === 'declined' && (
          <main className="p-6 max-w-[1440px] w-full mx-auto space-y-5">
            <div className="bg-white rounded-2xl border border-[#EAE4DE] p-6 shadow-2xs space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EAE4DE]">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-rose-800">
                    Declined Submissions & Appetite Referral Desk
                  </span>
                  <h2 className="text-lg font-bold text-[#1E1B18] mt-0.5">
                    Decline Center ({declinedCount})
                  </h2>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Tracks all declined submissions with stage, reason, and remarks. Rows with status{' '}
                    <strong>Not in Appetite</strong> enable external referral to a partner carrier.
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-[#EAE4DE]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F6F3EF] border-b border-[#EAE4DE] text-[10px] font-bold uppercase tracking-wider text-stone-600">
                      <th className="py-3 px-4">Case / Submission</th>
                      <th className="py-3 px-3">Insured & Broker</th>
                      <th className="py-3 px-3">LOB / State</th>
                      <th className="py-3 px-3">TIV / Premium</th>
                      <th className="py-3 px-3">Declined At</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3">Reason & Remarks</th>
                      <th className="py-3 px-3">Declined By</th>
                      <th className="py-3 px-4 text-right">Carrier Referral</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0EBE6]">
                    {declinedCases.map((dc) => {
                      const canRefer = dc.declineStatus === 'Not in Appetite';
                      return (
                        <tr key={dc.id} className="hover:bg-[#FDF8F5] align-top">
                          <td className="py-3.5 px-4">
                            <div className="font-bold text-[#1E1B18]">{dc.id}</div>
                            <div className="text-[11px] text-stone-400">{dc.submissionId}</div>
                          </td>
                          <td className="py-3.5 px-3">
                            <div className="font-semibold text-[#1E1B18]">{dc.insuredName}</div>
                            <div className="text-[11px] text-stone-500">
                              {dc.brokerAgency} · {dc.producerName}
                            </div>
                          </td>
                          <td className="py-3.5 px-3">
                            <div className="font-medium text-stone-800">{dc.lineCode}</div>
                            <div className="text-[11px] text-stone-500">State: {dc.proposedState}</div>
                          </td>
                          <td className="py-3.5 px-3">
                            <div className="font-semibold text-[#1E1B18]">
                              {formatCurrency(dc.indicatedPremium)}
                            </div>
                            <div className="text-[11px] text-stone-500">
                              TIV: {formatCurrency(dc.tiv)}
                            </div>
                          </td>
                          <td className="py-3.5 px-3">
                            <span className="px-2 py-0.5 rounded bg-[#F3EFEA] text-stone-700 font-semibold text-[11px]">
                              {dc.declinedAtStep}
                            </span>
                          </td>
                          <td className="py-3.5 px-3">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                canRefer
                                  ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                  : 'bg-rose-100 text-rose-800 border border-rose-200'
                              }`}
                            >
                              {dc.declineStatus}
                            </span>
                          </td>
                          <td className="py-3.5 px-3 max-w-xs">
                            <div className="font-semibold text-stone-800">{dc.declineReason}</div>
                            <div className="text-[11px] text-stone-500 mt-0.5">{dc.remarks}</div>
                          </td>
                          <td className="py-3.5 px-3">
                            <div className="font-medium text-stone-800">{dc.declinedBy}</div>
                            <div className="text-[10px] text-stone-400">{dc.declinedDate}</div>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            {dc.referredCarrier ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-semibold">
                                <Check className="w-3 h-3" />
                                <span>Referred: {dc.referredCarrier}</span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={!canRefer}
                                onClick={() =>
                                  setCarrierReferModal({
                                    open: true,
                                    declinedCase: dc,
                                    selectedCarrier: PARTNER_CARRIERS[0],
                                    referralNotes: ''
                                  })
                                }
                                title={
                                  canRefer
                                    ? 'Refer out-of-appetite submission to partner carrier'
                                    : 'Refer action is only enabled for Not in Appetite declines'
                                }
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                                  canRefer
                                    ? 'bg-[#9A3412] hover:bg-[#7C2D12] text-white shadow-2xs'
                                    : 'bg-stone-100 text-stone-400 border border-stone-200 cursor-not-allowed'
                                }`}
                              >
                                Refer
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </main>
        )}

        {/* AUTHORITY & USERS DIRECTORY VIEW */}
        {mainView === 'authority' && (
          <main className="p-6 max-w-[1440px] w-full mx-auto space-y-5">
            <div className="bg-white rounded-2xl border border-[#EAE4DE] p-6 shadow-2xs space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EAE4DE]">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#9A3412]">
                    Authority Table & Underwriter Users
                  </span>
                  <h2 className="text-lg font-bold text-[#1E1B18] mt-0.5">
                    Authority & User Directory
                  </h2>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Assign multiple LOBs and specialties per underwriter, configure user-level guardrail caps (e.g. if a user is granted <strong>7%</strong> guardrail, they operate within &lt; 7% tolerance before escalating), and manage authority limits.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setNewUserForm((prev) => ({ ...prev, open: true }))}
                  className="px-3.5 py-2 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white text-xs font-semibold flex items-center gap-1.5 shadow-2xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Underwriter User</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                {underwriters.map((uw) => (
                  <div
                    key={uw.id}
                    className="p-3.5 rounded-xl bg-[#FAF8F6] border border-[#EAE4DE] flex items-center justify-between"
                  >
                    <div>
                      <div className="font-bold text-[#1E1B18]">{uw.name}</div>
                      <div className="text-[11px] text-stone-500">
                        Level {uw.level} · {uw.designation}
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="px-2.5 py-1 rounded-lg bg-[#FDF4F0] border border-[#E8CFC3] text-[#9A3412] font-bold">
                        Guardrail: ±{uw.userGuardrailPct}%
                      </span>
                      <div className="text-[10px] text-stone-400 mt-1">
                        Operates ≤ {uw.userGuardrailPct}% variance
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="overflow-x-auto rounded-xl border border-[#EAE4DE]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F6F3EF] border-b border-[#EAE4DE] text-[10px] font-bold uppercase tracking-wider text-stone-600">
                      <th className="py-3 px-4">Underwriter User</th>
                      <th className="py-3 px-3">Assigned LOBs (Multi-Select)</th>
                      <th className="py-3 px-3">Specialties</th>
                      <th className="py-3 px-3">User Guardrail Cap</th>
                      <th className="py-3 px-3">Authority Limits</th>
                      <th className="py-3 px-3">Escalates To</th>
                      <th className="py-3 px-4 text-right">Manage</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0EBE6]">
                    {underwriters.map((uw) => {
                      const senior = uw.seniorId ? getUw(uw.seniorId) : null;
                      return (
                        <tr key={uw.id} className="hover:bg-[#FDF8F5] transition align-top">
                          <td className="py-3.5 px-4">
                            <div className="font-bold text-[#1E1B18]">
                              {uw.name} <span className="text-stone-400 font-normal">({uw.id})</span>
                            </div>
                            <div className="text-[11px] text-stone-500 mt-0.5">
                              Level {uw.level} · {uw.designation}
                            </div>
                          </td>

                          <td className="py-3.5 px-3">
                            <div className="flex flex-wrap gap-1 max-w-[210px]">
                              {ALL_LOBS.map((lob) => {
                                const assigned = uw.lobs.includes(lob);
                                return (
                                  <button
                                    key={lob}
                                    type="button"
                                    onClick={() => {
                                      setUnderwriters((prev) =>
                                        prev.map((item) => {
                                          if (item.id !== uw.id) return item;
                                          const exists = item.lobs.includes(lob);
                                          const updatedLobs = exists
                                            ? item.lobs.filter((l) => l !== lob)
                                            : [...item.lobs, lob];
                                          return {
                                            ...item,
                                            lobs: updatedLobs.length > 0 ? updatedLobs : [lob]
                                          };
                                        })
                                      );
                                      showToast(`Updated LOB permissions for ${uw.name}.`);
                                    }}
                                    title="Click to toggle LOB assignment"
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold transition ${
                                      assigned
                                        ? 'bg-[#9A3412] text-white'
                                        : 'bg-[#F3EFEA] text-stone-400 hover:text-stone-700'
                                    }`}
                                  >
                                    {lob}
                                  </button>
                                );
                              })}
                            </div>
                          </td>

                          <td className="py-3.5 px-3">
                            <div className="flex flex-wrap gap-1 max-w-[200px]">
                              {(uw.specialties || []).map((spec, i) => (
                                <span
                                  key={i}
                                  className="px-2 py-0.5 rounded-full bg-[#FAF8F6] border border-[#E6E0D8] text-stone-700 text-[10px] font-medium"
                                >
                                  {spec}
                                </span>
                              ))}
                            </div>
                          </td>

                          <td className="py-3.5 px-3">
                            <div className="inline-flex items-center gap-1 bg-[#FDF4F0] border border-[#E8CFC3] rounded-lg px-2 py-1">
                              <span className="font-bold text-[#9A3412]">±</span>
                              <input
                                type="number"
                                min={0}
                                max={100}
                                value={uw.userGuardrailPct}
                                onChange={(e) => {
                                  const val = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                                  setUnderwriters((prev) =>
                                    prev.map((item) =>
                                      item.id === uw.id ? { ...item, userGuardrailPct: val } : item
                                    )
                                  );
                                }}
                                className="w-11 bg-white border border-[#DCD4CC] rounded px-1 py-0.5 text-center font-bold text-[#9A3412]"
                              />
                              <span className="font-bold text-[#9A3412]">%</span>
                            </div>
                            <div className="text-[10px] text-stone-400 mt-1">
                              Rules capped below {uw.userGuardrailPct}%
                            </div>
                          </td>

                          <td className="py-3.5 px-3">
                            <div className="font-bold text-[#9A3412]">
                              Prem: {formatCurrency(uw.premiumLimit)}
                            </div>
                            <div className="text-[11px] text-stone-500 mt-0.5">
                              TIV ≤ {formatCurrency(uw.guardrailLimits.maxTiv)} · LR ≤{' '}
                              {uw.guardrailLimits.maxLossRatio}%
                            </div>
                          </td>

                          <td className="py-3.5 px-3">
                            {senior ? (
                              <span className="font-medium text-stone-800">
                                {senior.name} (L{senior.level})
                              </span>
                            ) : (
                              <span className="text-stone-400 italic">Top-level authority</span>
                            )}
                          </td>

                          <td className="py-3.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setEditingUserModal({
                                  ...uw,
                                  specialtiesText: (uw.specialties || []).join(', ')
                                })
                              }
                              className="px-3 py-1 rounded-lg border border-[#DCD4CC] bg-white hover:border-[#9A3412] hover:text-[#9A3412] text-xs font-semibold text-stone-700"
                            >
                              Edit User
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </main>
        )}
      </div>

      {/* ====================================================================
          SLIDE-OVER CASE WORKBENCH DRAWER WITH 6-STEP HORIZONTAL STEPPER
      ==================================================================== */}
      {drawerOpen && activeCase && (() => {
        const activeOwner = getUw(activeCase.ownerId);
        const caseTasks = tasks.filter((t) => t.caseId === activeCase.id);
        const caseTasksDone = caseTasks.filter((t) => t.status === 'Completed').length;
        const caseTasksOpen = caseTasks.filter((t) => t.status === 'Open').length;

        const preBindConditions = activeCase.quoteConditions.filter(
          (qc) => (qc.type || 'Pre-Bind') === 'Pre-Bind'
        );
        const postBindConditions = activeCase.quoteConditions.filter(
          (qc) => qc.type === 'Post-Bind'
        );
        const pendingPreBindCount = preBindConditions.filter(
          (qc) => qc.status !== 'Satisfied'
        ).length;
        const allPreBindSatisfied = pendingPreBindCount === 0;

        const brokerDocs = activeCase.acordDetails?.documents
          ? activeCase.acordDetails.documents.map((d) => ({
              label: d.documentType,
              file: d.fileName,
              type: 'PDF',
              size: d.size || '250 KB',
              via: 'Broker Portal'
            }))
          : [
              { label: 'Loss run history (5 years)', file: `LossRun_5yr_${activeCase.insuredName.replace(/\s+/g, '')}.pdf`, type: 'PDF', size: '297 KB', via: 'Broker Portal' },
              { label: 'ACORD application', file: `ACORD_Application_${activeCase.insuredName.replace(/\s+/g, '')}.pdf`, type: 'PDF', size: '116 KB', via: 'Broker Portal' },
              { label: 'Business license & certificate of good standing', file: `Business_License_${activeCase.insuredName.replace(/\s+/g, '')}.pdf`, type: 'PDF', size: '220 KB', via: 'Broker Portal' },
              { label: 'Financial statement / revenue summary', file: `Financials_${activeCase.insuredName.replace(/\s+/g, '')}.pdf`, type: 'PDF', size: '336 KB', via: 'Broker Portal' }
            ];

        return (
          <div className="fixed inset-0 z-40 flex justify-end bg-black/35 backdrop-blur-[1px]">
            <div className="w-full max-w-4xl bg-white h-full shadow-2xl border-l border-[#EAE4DE] flex flex-col">
              {/* Drawer Header */}
              <div className="px-6 py-4 border-b border-[#EAE4DE] bg-[#FAF8F6] flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-[11px] font-semibold text-stone-500">
                    <span>
                      {activeCase.id} · {activeCase.transactionType} · {activeCase.lineCode}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#FDF4F0] border border-[#E8CFC3] text-[#9A3412] font-bold">
                      Owner: {activeOwner.name} (L{activeOwner.level} · ±{activeOwner.userGuardrailPct}% GR)
                    </span>
                  </div>
                  <h2 className="text-xl font-bold text-[#1E1B18] mt-0.5">
                    {activeCase.insuredName}
                  </h2>
                  <div className="text-xs text-stone-500 mt-0.5">
                    {activeCase.lineName} · {activeCase.broker.agency}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAssignModalOpen(true)}
                    className="px-3 py-1.5 rounded-lg border border-[#DCD4CC] bg-white hover:border-[#9A3412] text-xs font-semibold text-stone-700"
                  >
                    Assign
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateCase(activeCase.id, (c) => ({ ...c, stepperIndex: 5 }))
                    }
                    className="px-3.5 py-1.5 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white text-xs font-semibold"
                  >
                    Decision
                  </button>
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* 6-Step Horizontal Stepper */}
              <div className="px-6 py-3.5 border-b border-[#EAE4DE] bg-white">
                <div className="flex items-center justify-between">
                  {STEPPER_STEPS.map((st, idx) => {
                    const isCompleted = activeCase.stepperIndex > st.num;
                    const isActive = activeCase.stepperIndex === st.num;
                    const isBlockedStep =
                      st.num === 2 && activeCase.eligibility.overallStatus === 'BLOCKED';
                    return (
                      <React.Fragment key={st.num}>
                        <button
                          type="button"
                          onClick={() =>
                            updateCase(activeCase.id, (c) => ({ ...c, stepperIndex: st.num }))
                          }
                          className="flex flex-col items-center gap-1 group focus:outline-none"
                        >
                          <div
                            className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition ${
                              isBlockedStep
                                ? 'bg-red-600 text-white'
                                : isActive
                                ? 'bg-[#9A3412] text-white ring-4 ring-[#9A3412]/15'
                                : isCompleted
                                ? 'bg-[#9A3412]/15 text-[#9A3412]'
                                : 'bg-[#F3EFEA] text-stone-500 group-hover:bg-stone-200'
                            }`}
                          >
                            {isBlockedStep ? '!' : isCompleted ? <Check className="w-3.5 h-3.5" /> : st.num}
                          </div>
                          <span
                            className={`text-[11px] font-semibold ${
                              isActive ? 'text-[#9A3412]' : 'text-stone-500'
                            }`}
                          >
                            {st.label}
                          </span>
                        </button>
                        {idx < STEPPER_STEPS.length - 1 && (
                          <div
                            className={`flex-1 h-[2px] mx-2 mb-4 ${
                              activeCase.stepperIndex > st.num ? 'bg-[#9A3412]' : 'bg-[#EAE4DE]'
                            }`}
                          />
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>

              {/* Case Checklist Banner */}
              <div className="px-6 py-2 bg-[#FAF8F6] border-b border-[#EAE4DE] flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 text-stone-600">
                  <ListChecks className="w-3.5 h-3.5 text-[#9A3412]" />
                  <span>
                    <strong>Case Checklist ({activeCase.id}):</strong> {caseTasksDone} completed ·{' '}
                    {caseTasksOpen} pending
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setTaskCaseFilter(activeCase.id);
                    setDrawerOpen(false);
                    setMainView('tasks');
                  }}
                  className="text-[11px] font-semibold text-[#9A3412] hover:underline"
                >
                  Manage Case Tasks ({caseTasks.length}) →
                </button>
              </div>

              {/* Drawer Step Content Body */}
              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                {/* ============================================================
                    STEP 1: INTAKE (ACCORDIONS)
                ============================================================ */}
                {activeCase.stepperIndex === 1 && (
                  <div className="space-y-3">
                    {/* Accordion 1: Submission Envelope */}
                    <div className="rounded-xl border border-[#EAE4DE] bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleIntakeAccordion('envelope')}
                        className="w-full px-5 py-3.5 bg-[#FAF8F6] flex items-center justify-between text-left"
                      >
                        <div className="flex items-center gap-2">
                          <FileText className="w-4 h-4 text-[#9A3412]" />
                          <span className="text-sm font-bold text-[#1E1B18]">Submission envelope</span>
                          <span className="px-2 py-0.5 rounded bg-[#F3EFEA] text-[10px] font-semibold text-stone-600">
                            {activeCase.submissionId}
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-stone-500 transition-transform ${
                            intakeAccordions.envelope ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {intakeAccordions.envelope && (
                        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-y-2.5 gap-x-6 text-xs">
                          <div className="text-stone-500">Submission ID</div>
                          <div className="font-semibold text-[#1E1B18]">{activeCase.submissionId}</div>
                          <div className="text-stone-500">Case type</div>
                          <div className="font-semibold text-[#1E1B18]">{activeCase.transactionType}</div>
                          <div className="text-stone-500">Carrier / product</div>
                          <div className="font-semibold text-[#1E1B18]">
                            {activeCase.carrier} · {activeCase.product}
                          </div>
                          <div className="text-stone-500">Broker / producer</div>
                          <div className="font-semibold text-[#1E1B18]">
                            {activeCase.broker.agency} · {activeCase.broker.producerName}
                          </div>
                          <div className="text-stone-500">Documents</div>
                          <div className="font-semibold text-[#1E1B18]">{brokerDocs.length} attached</div>
                        </div>
                      )}
                    </div>

                    {/* Accordion 2: Insured */}
                    <div className="rounded-xl border border-[#EAE4DE] bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleIntakeAccordion('insured')}
                        className="w-full px-5 py-3.5 bg-[#FAF8F6] flex items-center justify-between text-left"
                      >
                        <div className="flex items-center gap-2">
                          <Building2 className="w-4 h-4 text-[#9A3412]" />
                          <span className="text-sm font-bold text-[#1E1B18]">Insured</span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-stone-500 transition-transform ${
                            intakeAccordions.insured ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {intakeAccordions.insured && (
                        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-y-2.5 gap-x-6 text-xs">
                          <div className="text-stone-500">Name</div>
                          <div className="font-semibold text-[#1E1B18]">{activeCase.insured.name}</div>
                          <div className="text-stone-500">Address</div>
                          <div className="font-semibold text-[#1E1B18]">{activeCase.insured.address}</div>
                          <div className="text-stone-500">FEIN / tax ID</div>
                          <div className="font-semibold text-[#1E1B18]">{activeCase.insured.fein}</div>
                          <div className="text-stone-500">Industry (NAICS)</div>
                          <div className="font-semibold text-[#1E1B18]">{activeCase.insured.naics}</div>
                          <div className="text-stone-500">Years in business</div>
                          <div className="font-semibold text-[#1E1B18]">{activeCase.insured.yearsInBusiness}</div>
                          <div className="text-stone-500">Prior cancellation</div>
                          <div className="font-semibold text-[#1E1B18]">No</div>
                        </div>
                      )}
                    </div>

                    {/* Accordion 3: Trucking Operations */}
                    <div className="rounded-xl border border-[#EAE4DE] bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleIntakeAccordion('trucking')}
                        className="w-full px-5 py-3.5 bg-[#FAF8F6] flex items-center justify-between text-left"
                      >
                        <div className="flex items-center gap-2">
                          <Truck className="w-4 h-4 text-[#9A3412]" />
                          <span className="text-sm font-bold text-[#1E1B18]">Trucking operations</span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-stone-500 transition-transform ${
                            intakeAccordions.trucking ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {intakeAccordions.trucking && (
                        <div className="p-5 space-y-3 text-xs">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="grid grid-cols-2 gap-y-2.5">
                              <div className="text-stone-500">USDOT number</div>
                              <div className="font-semibold text-[#1E1B18]">
                                {activeCase.insured.usDOTNumber || 'USDOT 2852357'}
                              </div>
                              <div className="text-stone-500">MC number</div>
                              <div className="font-semibold text-[#1E1B18]">
                                {activeCase.insured.mcNumber || 'MC-152818'}
                              </div>
                              <div className="text-stone-500">FMCSA safety rating</div>
                              <div>
                                <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-semibold text-[11px]">
                                  Satisfactory
                                </span>
                              </div>
                              <div className="text-stone-500">Operating radius</div>
                              <div className="font-semibold text-[#1E1B18]">
                                {activeCase.acordDetails?.form127?.radiusOfOperations || 'Up to 500 miles'}
                              </div>
                              <div className="text-stone-500">Commodity hauled</div>
                              <div className="font-semibold text-[#1E1B18]">
                                {activeCase.acordDetails?.form127?.commoditiesTransported?.join(', ') ||
                                  'Building materials'}
                              </div>
                            </div>
                            <div className="grid grid-cols-2 gap-y-2.5">
                              <div className="text-stone-500">Power units</div>
                              <div className="font-semibold text-[#1E1B18]">
                                {activeCase.acordDetails?.vehicles?.length || 3}
                              </div>
                              <div className="text-stone-500">Drivers</div>
                              <div className="font-semibold text-[#1E1B18]">
                                {activeCase.acordDetails?.drivers?.length || 3}
                              </div>
                              <div className="text-stone-500">Youngest driver</div>
                              <div className="font-semibold text-[#1E1B18]">29 years</div>
                              <div className="text-stone-500">Oldest vehicle</div>
                              <div className="font-semibold text-[#1E1B18]">5 years</div>
                              <div className="text-stone-500">ELD fitted</div>
                              <div>
                                <span className="px-2 py-0.5 rounded bg-[#F3EFEA] text-stone-800 font-semibold text-[11px]">
                                  Yes
                                </span>
                              </div>
                              <div className="text-stone-500">Dashcams fitted</div>
                              <div>
                                <span className="px-2 py-0.5 rounded bg-[#F3EFEA] text-stone-800 font-semibold text-[11px]">
                                  Yes
                                </span>
                              </div>
                            </div>
                          </div>
                          <div className="text-[11px] text-stone-400 pt-2 border-t border-[#F0EBE6]">
                            USDOT, safety rating, drivers (MVR) and vehicles (registration, VIN) are checked against external APIs – all mocked.
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Accordion 4: Vehicle Details (ACORD 129) */}
                    <div className="rounded-xl border border-[#EAE4DE] bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleIntakeAccordion('vehicles')}
                        className="w-full px-5 py-3.5 bg-[#FAF8F6] flex items-center justify-between text-left"
                      >
                        <div className="flex items-center gap-2">
                          <Truck className="w-4 h-4 text-[#9A3412]" />
                          <span className="text-sm font-bold text-[#1E1B18]">
                            Vehicle details (ACORD 129 · Vehicle Schedule)
                          </span>
                          <span className="px-2 py-0.5 rounded bg-[#F3EFEA] text-[10px] font-semibold text-stone-600">
                            {activeCase.acordDetails?.vehicles?.length || 1} units
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-stone-500 transition-transform ${
                            intakeAccordions.vehicles ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {intakeAccordions.vehicles && (
                        <div className="p-4 overflow-x-auto">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="bg-[#F6F3EF] border-b border-[#EAE4DE] text-[10px] font-bold uppercase text-stone-500">
                                <th className="py-2 px-3">Unit #</th>
                                <th className="py-2 px-3">Year / Make / Model</th>
                                <th className="py-2 px-3">VIN</th>
                                <th className="py-2 px-3">Type</th>
                                <th className="py-2 px-3">Garaging / Usage</th>
                                <th className="py-2 px-3 text-right">Stated Amount</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#F0EBE6]">
                              {(
                                activeCase.acordDetails?.vehicles || [
                                  {
                                    vehicleNumber: 1,
                                    vin: '1HGCM82633A123456',
                                    year: 2024,
                                    make: 'Freightliner',
                                    model: 'Cascadia',
                                    vehicleType: 'Tractor',
                                    statedAmount: 85000,
                                    garagingAddress: activeCase.insured.proposedState,
                                    usage: 'Commercial'
                                  }
                                ]
                              ).map((v) => (
                                <tr key={v.vehicleNumber}>
                                  <td className="py-2.5 px-3 font-bold">#{v.vehicleNumber}</td>
                                  <td className="py-2.5 px-3 font-semibold text-[#1E1B18]">
                                    {v.year} {v.make} {v.model}
                                  </td>
                                  <td className="py-2.5 px-3 font-mono text-[11px] text-stone-600">
                                    {v.vin}
                                  </td>
                                  <td className="py-2.5 px-3">{v.vehicleType}</td>
                                  <td className="py-2.5 px-3 text-stone-600">
                                    {v.garagingAddress} · {v.usage}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-bold text-[#9A3412]">
                                    {formatCurrency(v.statedAmount)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    {/* Accordion 5: Driver Details (ACORD 163) */}
                    <div className="rounded-xl border border-[#EAE4DE] bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleIntakeAccordion('drivers')}
                        className="w-full px-5 py-3.5 bg-[#FAF8F6] flex items-center justify-between text-left"
                      >
                        <div className="flex items-center gap-2">
                          <UserCheck className="w-4 h-4 text-[#9A3412]" />
                          <span className="text-sm font-bold text-[#1E1B18]">
                            Driver details (ACORD 163 · Driver Information)
                          </span>
                          <span className="px-2 py-0.5 rounded bg-[#F3EFEA] text-[10px] font-semibold text-stone-600">
                            {activeCase.acordDetails?.drivers?.length || 1} drivers
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-stone-500 transition-transform ${
                            intakeAccordions.drivers ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {intakeAccordions.drivers && (
                        <div className="p-4 overflow-x-auto">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="bg-[#F6F3EF] border-b border-[#EAE4DE] text-[10px] font-bold uppercase text-stone-500">
                                <th className="py-2 px-3">Driver #</th>
                                <th className="py-2 px-3">Driver Name</th>
                                <th className="py-2 px-3">DOB</th>
                                <th className="py-2 px-3">License State</th>
                                <th className="py-2 px-3">Experience</th>
                                <th className="py-2 px-3 text-right">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#F0EBE6]">
                              {(
                                activeCase.acordDetails?.drivers || [
                                  {
                                    driverNumber: 1,
                                    firstName: 'John',
                                    lastName: 'Smith',
                                    dateOfBirth: '1985-05-15',
                                    licenseState: activeCase.insured.proposedState,
                                    yearsOfExperience: 15,
                                    driverStatus: 'Active'
                                  }
                                ]
                              ).map((d) => (
                                <tr key={d.driverNumber}>
                                  <td className="py-2.5 px-3 font-bold">#{d.driverNumber}</td>
                                  <td className="py-2.5 px-3 font-semibold text-[#1E1B18]">
                                    {d.firstName} {d.lastName}
                                  </td>
                                  <td className="py-2.5 px-3 text-stone-600">{d.dateOfBirth}</td>
                                  <td className="py-2.5 px-3">{d.licenseState}</td>
                                  <td className="py-2.5 px-3">{d.yearsOfExperience} yrs</td>
                                  <td className="py-2.5 px-3 text-right">
                                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
                                      {d.driverStatus}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    {/* Accordion 6: Documents received from the Broker Portal */}
                    <div className="rounded-xl border border-[#EAE4DE] bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleIntakeAccordion('documents')}
                        className="w-full px-5 py-3.5 bg-[#FAF8F6] flex items-center justify-between text-left"
                      >
                        <div className="flex items-center gap-2">
                          <Paperclip className="w-4 h-4 text-[#9A3412]" />
                          <span className="text-sm font-bold text-[#1E1B18]">
                            Documents received from the Broker Portal ({brokerDocs.length})
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-stone-500 transition-transform ${
                            intakeAccordions.documents ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {intakeAccordions.documents && (
                        <div className="p-4 overflow-x-auto">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="bg-[#F6F3EF] border-b border-[#EAE4DE] text-[10px] font-bold uppercase text-stone-500">
                                <th className="py-2 px-3">Document</th>
                                <th className="py-2 px-3">File</th>
                                <th className="py-2 px-3">Type</th>
                                <th className="py-2 px-3">Size</th>
                                <th className="py-2 px-3">Received Via</th>
                                <th className="py-2 px-3 text-right">Preview</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#F0EBE6]">
                              {brokerDocs.map((doc, idx) => (
                                <tr key={idx}>
                                  <td className="py-2.5 px-3 font-medium text-[#1E1B18]">{doc.label}</td>
                                  <td className="py-2.5 px-3 text-stone-600">{doc.file}</td>
                                  <td className="py-2.5 px-3">{doc.type}</td>
                                  <td className="py-2.5 px-3 text-stone-500">{doc.size}</td>
                                  <td className="py-2.5 px-3 text-stone-500">{doc.via}</td>
                                  <td className="py-2.5 px-3 text-right">
                                    <button
                                      type="button"
                                      onClick={() => setSelectedDocPreview(doc)}
                                      className="px-2.5 py-1 rounded border border-[#DCD4CC] bg-white hover:border-[#9A3412] text-xs font-semibold text-stone-700"
                                    >
                                      View
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* ============================================================
                    STEP 2: TRIAGE (ACCORDIONS)
                ============================================================ */}
                {activeCase.stepperIndex === 2 && (
                  <div className="space-y-3">
                    {activeCase.eligibility.overallStatus === 'BLOCKED' && (
                      <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2.5 text-red-900">
                          <ShieldAlert className="w-5 h-5 text-red-600 shrink-0" />
                          <div>
                            <div className="font-bold">
                              Compliance & Sanctions Block Active ({activeCase.id})
                            </div>
                            <div className="text-[11px] text-red-700">
                              Advancing to Workbench is locked until an Admin clears the Sanctions/Watchlist hold.
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleAdminUnblockCase(activeCase.id)}
                          disabled={!isAdminUser}
                          className={`px-3.5 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 ${
                            isAdminUser
                              ? 'bg-[#9A3412] hover:bg-[#7C2D12] text-white'
                              : 'bg-stone-200 text-stone-400 cursor-not-allowed'
                          }`}
                        >
                          <Unlock className="w-3.5 h-3.5" />
                          <span>Unblock & Mark PASS (Admin)</span>
                        </button>
                      </div>
                    )}

                    {/* Triage Accordion 1: Carrier Appetite */}
                    <div className="rounded-xl border border-[#EAE4DE] bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleTriageAccordion('appetite')}
                        className="w-full px-5 py-3.5 bg-[#FAF8F6] flex items-center justify-between text-left"
                      >
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-[#9A3412]" />
                          <span className="text-sm font-bold text-[#1E1B18]">
                            Carrier appetite · 7 of 7 checks passed
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-stone-500 transition-transform ${
                            triageAccordions.appetite ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {triageAccordions.appetite && (
                        <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                          {[
                            { title: 'State', allowed: 'TX, CA, NY, FL, IL, OH, WA, CO', actual: activeCase.insured.proposedState, pct: 100 },
                            { title: 'Line of business', allowed: 'GL, PROP, AUTO, CPKGE', actual: activeCase.lineCode, pct: 100 },
                            { title: 'Premium limit', allowed: 'Up to $500,000', actual: formatCurrency(activeCase.premiumDisplay), pct: Math.min(100, Math.round((activeCase.premiumDisplay / 500000) * 100)) },
                            { title: 'Claim ratio', allowed: 'Max 80%', actual: `${activeCase.insured.lossRatio}%`, pct: Math.min(100, Math.round((activeCase.insured.lossRatio / 80) * 100)) },
                            { title: 'Industry (NAICS)', allowed: 'Eligible class', actual: activeCase.insured.naics.split(' ')[0], pct: 35 },
                            { title: 'Total insured value', allowed: 'Up to $25,000,000', actual: formatCurrency(activeCase.insured.tiv), pct: Math.min(100, Math.round((activeCase.insured.tiv / 25000000) * 100)) }
                          ].map((item, idx) => (
                            <div key={idx} className="p-3 rounded-lg bg-[#FAF8F6] border border-[#EAE4DE] space-y-1.5">
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-[#1E1B18]">{item.title}</span>
                                <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-semibold">
                                  ✓ Within appetite
                                </span>
                              </div>
                              <div className="text-[10px] text-stone-500">{item.allowed}</div>
                              <div className="font-bold text-[#9A3412]">{item.actual}</div>
                              <div className="h-1 w-full bg-stone-200 rounded-full overflow-hidden">
                                <div className="h-full bg-[#9A3412]" style={{ width: `${item.pct}%` }} />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Triage Accordion 2: Eligibility & Sanctions */}
                    <div className="rounded-xl border border-[#EAE4DE] bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleTriageAccordion('eligibility')}
                        className="w-full px-5 py-3.5 bg-[#FAF8F6] flex items-center justify-between text-left"
                      >
                        <div className="flex items-center gap-2">
                          <ShieldCheck className="w-4 h-4 text-[#9A3412]" />
                          <span className="text-sm font-bold text-[#1E1B18]">
                            Eligibility – producer licence & appointment, insured, additional parties, sanctions
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              activeCase.eligibility.overallStatus === 'BLOCKED'
                                ? 'bg-red-100 text-red-800'
                                : activeCase.eligibility.overallStatus === 'WARNING'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {activeCase.eligibility.overallStatus}
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-stone-500 transition-transform ${
                            triageAccordions.eligibility ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {triageAccordions.eligibility && (
                        <div className="p-4 overflow-x-auto">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="bg-[#F6F3EF] border-b border-[#EAE4DE] text-[10px] font-bold uppercase text-stone-500">
                                <th className="py-2 px-3">Role</th>
                                <th className="py-2 px-3">Party Name</th>
                                <th className="py-2 px-3">Licence / ID</th>
                                <th className="py-2 px-3">Sanctions & Watchlist</th>
                                <th className="py-2 px-3 text-right">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#F0EBE6]">
                              {activeCase.eligibility.parties.map((p, idx) => (
                                <tr key={idx}>
                                  <td className="py-2.5 px-3 font-semibold">{p.role}</td>
                                  <td className="py-2.5 px-3 text-[#1E1B18]">{p.name}</td>
                                  <td className="py-2.5 px-3 text-stone-600">
                                    {p.licenseNo} ({p.licenseStatus})
                                  </td>
                                  <td className="py-2.5 px-3 text-stone-600">
                                    {p.sanctions} · {p.watchlist}
                                  </td>
                                  <td className="py-2.5 px-3 text-right">
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                        p.overall === 'BLOCKED'
                                          ? 'bg-red-100 text-red-800'
                                          : p.overall === 'WARNING'
                                          ? 'bg-amber-100 text-amber-800'
                                          : 'bg-emerald-50 text-emerald-700'
                                      }`}
                                    >
                                      {p.overall}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    {/* Triage Accordion 3: Verification – submission data vs Global Platform & Government API */}
                    <div className="rounded-xl border border-[#EAE4DE] bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleTriageAccordion('verification')}
                        className="w-full px-5 py-3.5 bg-[#FAF8F6] flex items-center justify-between text-left"
                      >
                        <div className="flex items-center gap-2">
                          <Scale className="w-4 h-4 text-[#9A3412]" />
                          <span className="text-sm font-bold text-[#1E1B18]">
                            Verification – submission data vs Global Platform & Government API
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-stone-500 transition-transform ${
                            triageAccordions.verification ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {triageAccordions.verification && (
                        <div className="p-4 overflow-x-auto">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="bg-[#F6F3EF] border-b border-[#EAE4DE] text-[10px] font-bold uppercase text-stone-500">
                                <th className="py-2 px-3">Group</th>
                                <th className="py-2 px-3">Field</th>
                                <th className="py-2 px-3">Insured Info</th>
                                <th className="py-2 px-3">Global Platform</th>
                                <th className="py-2 px-3">Government</th>
                                <th className="py-2 px-3 text-right">Material</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#F0EBE6]">
                              {activeCase.triage.map((row, idx) => (
                                <tr key={idx}>
                                  <td className="py-2.5 px-3 text-stone-500">{row.group}</td>
                                  <td className="py-2.5 px-3 font-semibold text-[#1E1B18]">{row.field}</td>
                                  <td className="py-2.5 px-3">{row.brokerVal}</td>
                                  <td className="py-2.5 px-3">
                                    <span>{row.globalVal}</span>
                                    {row.globalVal !== 'N/A' && (
                                      <span
                                        className={`ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                          row.status === 'Mismatch'
                                            ? 'bg-amber-100 text-amber-800'
                                            : 'bg-[#F3EFEA] text-stone-700'
                                        }`}
                                      >
                                        {row.status}
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-2.5 px-3">
                                    <span>{row.govVal}</span>
                                    <span className="ml-1.5 px-1.5 py-0.5 rounded bg-[#F3EFEA] text-stone-700 text-[10px] font-semibold">
                                      Match
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-3 text-right">
                                    {row.material && (
                                      <span className="px-2 py-0.5 rounded bg-[#FDF4F0] border border-[#E8CFC3] text-[#9A3412] text-[10px] font-semibold">
                                        material
                                      </span>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    {/* Triage Accordion 4: Ask the broker for correct data */}
                    <div className="rounded-xl border border-[#EAE4DE] bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleTriageAccordion('askBroker')}
                        className="w-full px-5 py-3.5 bg-[#FAF8F6] flex items-center justify-between text-left"
                      >
                        <div className="flex items-center gap-2">
                          <MessageSquare className="w-4 h-4 text-[#9A3412]" />
                          <span className="text-sm font-bold text-[#1E1B18]">
                            Ask the broker for correct data
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-stone-500 transition-transform ${
                            triageAccordions.askBroker ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {triageAccordions.askBroker && (
                        <div className="p-4 space-y-3 text-xs">
                          <div className="p-3 rounded-lg bg-[#FAF8F6] border border-[#EAE4DE] text-stone-600">
                            Opens an auto-generated email you can edit; it is sent through the portal and logged on the case. Sanctions or watchlist matches are never shared with the broker.
                          </div>
                          <textarea
                            rows={2}
                            placeholder="Optional clarification request for the broker..."
                            value={brokerInquiryText}
                            onChange={(e) => setBrokerInquiryText(e.target.value)}
                            className="w-full p-2.5 rounded-lg border border-[#DCD4CC] bg-white"
                          />
                          <div className="flex justify-end">
                            <button
                              type="button"
                              onClick={() => {
                                showToast(`Data verification inquiry sent to ${activeCase.broker.producerName}.`);
                                setBrokerInquiryText('');
                              }}
                              className="px-3.5 py-1.5 rounded-lg bg-[#9A3412] text-white font-semibold"
                            >
                              Send Broker Inquiry
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* ============================================================
                    STEP 3: WORKBENCH (ACCORDIONS)
                ============================================================ */}
                {activeCase.stepperIndex === 3 && (
                  <div className="space-y-3">
                    {/* Accordion 1: Case Information + Complete Case Data */}
                    <div className="rounded-xl border border-[#EAE4DE] bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleUwAccordion('caseInfo')}
                        className="w-full px-5 py-3.5 bg-[#FAF8F6] flex items-center justify-between text-left"
                      >
                        <div className="flex items-center gap-2">
                          <Briefcase className="w-4 h-4 text-[#9A3412]" />
                          <span className="text-sm font-bold text-[#1E1B18]">Case information</span>
                          <span className="px-2 py-0.5 rounded bg-[#F3EFEA] text-[10px] font-semibold text-stone-700">
                            {activeCase.id} · {activeCase.statusBadge}
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-stone-500 transition-transform ${
                            uwAccordions.caseInfo ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {uwAccordions.caseInfo && (
                        <div className="p-5 space-y-5 text-xs">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-2.5 gap-x-6">
                            <div className="text-stone-500">Case</div>
                            <div className="font-bold text-[#1E1B18]">
                              {activeCase.id}{' '}
                              <span className="ml-1 px-2 py-0.5 rounded bg-[#F3EFEA] text-[10px] font-semibold text-stone-700">
                                {activeCase.statusBadge}
                              </span>
                            </div>
                            <div className="text-stone-500">Owner</div>
                            <div className="font-semibold text-[#1E1B18]">{activeOwner.name}</div>
                            <div className="text-stone-500">Line / product</div>
                            <div className="font-semibold text-[#1E1B18]">
                              {activeCase.lineCode} · {activeCase.product}
                            </div>
                            <div className="text-stone-500">Carrier</div>
                            <div className="font-semibold text-[#1E1B18]">{activeCase.carrier}</div>
                            <div className="text-stone-500">Proposed state</div>
                            <div className="font-semibold text-[#1E1B18]">{activeCase.insured.proposedState}</div>
                            <div className="text-stone-500">Case type</div>
                            <div className="font-semibold text-[#1E1B18]">{activeCase.transactionType}</div>
                            <div className="text-stone-500">Submission</div>
                            <div className="font-semibold text-[#1E1B18]">{activeCase.submissionId} v1</div>
                            <div className="text-stone-500">Effective date</div>
                            <div className="font-semibold text-[#1E1B18]">{activeCase.insured.effectiveDate}</div>
                          </div>

                          <div className="pt-4 border-t border-[#EAE4DE] space-y-4">
                            <div className="text-sm font-bold text-[#1E1B18]">
                              Complete case data (as received from the broker)
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                              <div className="space-y-2">
                                <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                                  POLICY & COVERAGE
                                </div>
                                <div className="grid grid-cols-2 gap-y-2">
                                  <div className="text-stone-500">Limit</div>
                                  <div className="font-semibold text-[#1E1B18]">$1,000,000</div>
                                  <div className="text-stone-500">Deductible</div>
                                  <div className="font-semibold text-[#1E1B18]">$2,500</div>
                                  <div className="text-stone-500">Credit/debit</div>
                                  <div className="font-semibold text-[#1E1B18]">-3%</div>
                                  <div className="text-stone-500">Non-admitted</div>
                                  <div className="font-semibold text-[#1E1B18]">No</div>
                                  <div className="text-stone-500">Broker base premium</div>
                                  <div className="font-semibold text-[#1E1B18]">$8,400</div>
                                </div>
                              </div>

                              <div className="space-y-2">
                                <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                                  RISK DATA
                                </div>
                                <div className="grid grid-cols-2 gap-y-2">
                                  <div className="text-stone-500">TIV</div>
                                  <div className="font-semibold text-[#1E1B18]">
                                    {formatCurrency(activeCase.insured.tiv)}
                                  </div>
                                  <div className="text-stone-500">Roof age</div>
                                  <div className="font-semibold text-[#1E1B18]">8 yrs</div>
                                  <div className="text-stone-500">5-yr losses</div>
                                  <div className="font-semibold text-[#1E1B18]">$12,000</div>
                                  <div className="text-stone-500">Claims (5 yr)</div>
                                  <div className="font-semibold text-[#1E1B18]">1</div>
                                  <div className="text-stone-500">MVR points (max)</div>
                                  <div className="font-semibold text-[#1E1B18]">0</div>
                                </div>
                              </div>
                            </div>

                            <div>
                              <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1">
                                ADDITIONAL PARTIES
                              </div>
                              <div className="font-semibold text-[#1E1B18]">
                                Gulf Coast Bank <span className="font-normal text-stone-500">(loss payee)</span>
                              </div>
                            </div>

                            <div>
                              <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1.5">
                                LOSS RUN
                              </div>
                              <div className="overflow-x-auto rounded-lg border border-[#EAE4DE]">
                                <table className="w-full text-left border-collapse text-xs">
                                  <thead>
                                    <tr className="bg-[#F6F3EF] border-b border-[#EAE4DE] text-[10px] font-bold uppercase text-stone-500">
                                      <th className="py-2 px-3">Claim</th>
                                      <th className="py-2 px-3">Date</th>
                                      <th className="py-2 px-3">Type</th>
                                      <th className="py-2 px-3">Status</th>
                                      <th className="py-2 px-3 text-right">Paid</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    <tr>
                                      <td className="py-2 px-3 font-semibold">CLM-1000</td>
                                      <td className="py-2 px-3">2026-05-16</td>
                                      <td className="py-2 px-3">Collision</td>
                                      <td className="py-2 px-3">Closed</td>
                                      <td className="py-2 px-3 text-right font-semibold">$12,000</td>
                                    </tr>
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Accordion 2: Broker Details */}
                    <div className="rounded-xl border border-[#EAE4DE] bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleUwAccordion('brokerDetails')}
                        className="w-full px-5 py-3.5 bg-[#FAF8F6] flex items-center justify-between text-left"
                      >
                        <div className="flex items-center gap-2">
                          <Users className="w-4 h-4 text-[#9A3412]" />
                          <span className="text-sm font-bold text-[#1E1B18]">Broker details</span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-stone-500 transition-transform ${
                            uwAccordions.brokerDetails ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {uwAccordions.brokerDetails && (
                        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-y-2.5 gap-x-6 text-xs">
                          <div className="text-stone-500">Agency</div>
                          <div className="font-semibold text-[#1E1B18]">{activeCase.broker.agency}</div>
                          <div className="text-stone-500">Producer</div>
                          <div className="font-semibold text-[#1E1B18]">{activeCase.broker.producerName}</div>
                          <div className="text-stone-500">Licence</div>
                          <div className="font-semibold text-[#1E1B18]">{activeCase.broker.licenseNo} · VALID</div>
                          <div className="text-stone-500">Placement route</div>
                          <div className="font-semibold text-[#1E1B18]">Direct to the carrier</div>
                          <div className="text-stone-500">Verification</div>
                          <div className="flex flex-wrap gap-1.5">
                            <span className="px-2 py-0.5 rounded bg-[#F3EFEA] font-semibold">Licence: PASS</span>
                            <span className="px-2 py-0.5 rounded bg-[#F3EFEA] font-semibold">Sanctions & watchlists: PASS</span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Accordion 3: Insured Details */}
                    <div className="rounded-xl border border-[#EAE4DE] bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleUwAccordion('insuredDetails')}
                        className="w-full px-5 py-3.5 bg-[#FAF8F6] flex items-center justify-between text-left"
                      >
                        <div className="flex items-center gap-2">
                          <Building2 className="w-4 h-4 text-[#9A3412]" />
                          <span className="text-sm font-bold text-[#1E1B18]">Insured details</span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-stone-500 transition-transform ${
                            uwAccordions.insuredDetails ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {uwAccordions.insuredDetails && (
                        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-y-2.5 gap-x-6 text-xs">
                          <div className="text-stone-500">Name</div>
                          <div className="font-semibold text-[#1E1B18]">{activeCase.insured.name}</div>
                          <div className="text-stone-500">Address</div>
                          <div className="font-semibold text-[#1E1B18]">{activeCase.insured.address}</div>
                          <div className="text-stone-500">FEIN / tax ID</div>
                          <div className="font-semibold text-[#1E1B18]">{activeCase.insured.fein}</div>
                          <div className="text-stone-500">Industry (NAICS)</div>
                          <div className="font-semibold text-[#1E1B18]">{activeCase.insured.naics}</div>
                          <div className="text-stone-500">Years in business</div>
                          <div className="font-semibold text-[#1E1B18]">{activeCase.insured.yearsInBusiness}</div>
                        </div>
                      )}
                    </div>

                    {/* Accordion 4: Trucking Operations */}
                    <div className="rounded-xl border border-[#EAE4DE] bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleUwAccordion('trucking')}
                        className="w-full px-5 py-3.5 bg-[#FAF8F6] flex items-center justify-between text-left"
                      >
                        <div className="flex items-center gap-2">
                          <Truck className="w-4 h-4 text-[#9A3412]" />
                          <span className="text-sm font-bold text-[#1E1B18]">Trucking operations</span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-stone-500 transition-transform ${
                            uwAccordions.trucking ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {uwAccordions.trucking && (
                        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                          <div className="grid grid-cols-2 gap-y-2.5">
                            <div className="text-stone-500">USDOT number</div>
                            <div className="font-semibold text-[#1E1B18]">
                              {activeCase.insured.usDOTNumber || 'USDOT 2852357'}
                            </div>
                            <div className="text-stone-500">MC number</div>
                            <div className="font-semibold text-[#1E1B18]">
                              {activeCase.insured.mcNumber || 'MC-152818'}
                            </div>
                            <div className="text-stone-500">FMCSA safety rating</div>
                            <div>
                              <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-semibold text-[11px]">
                                Satisfactory
                              </span>
                            </div>
                            <div className="text-stone-500">Operating radius</div>
                            <div className="font-semibold text-[#1E1B18]">Up to 500 miles</div>
                            <div className="text-stone-500">Commodity hauled</div>
                            <div className="font-semibold text-[#1E1B18]">Building materials</div>
                          </div>
                          <div className="grid grid-cols-2 gap-y-2.5">
                            <div className="text-stone-500">Power units</div>
                            <div className="font-semibold text-[#1E1B18]">
                              {activeCase.acordDetails?.vehicles?.length || 3}
                            </div>
                            <div className="text-stone-500">Drivers</div>
                            <div className="font-semibold text-[#1E1B18]">
                              {activeCase.acordDetails?.drivers?.length || 3}
                            </div>
                            <div className="text-stone-500">Youngest driver</div>
                            <div className="font-semibold text-[#1E1B18]">29 years</div>
                            <div className="text-stone-500">Oldest vehicle</div>
                            <div className="font-semibold text-[#1E1B18]">5 years</div>
                            <div className="text-stone-500">ELD / Dashcams</div>
                            <div className="font-semibold text-[#1E1B18]">Yes · Yes</div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Accordion 5: Vehicle Details (ACORD 129) */}
                    <div className="rounded-xl border border-[#EAE4DE] bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleUwAccordion('vehicles')}
                        className="w-full px-5 py-3.5 bg-[#FAF8F6] flex items-center justify-between text-left"
                      >
                        <div className="flex items-center gap-2">
                          <Truck className="w-4 h-4 text-[#9A3412]" />
                          <span className="text-sm font-bold text-[#1E1B18]">
                            Vehicle details (ACORD 129 · Vehicle Schedule)
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-stone-500 transition-transform ${
                            uwAccordions.vehicles ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {uwAccordions.vehicles && (
                        <div className="p-4 overflow-x-auto">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="bg-[#F6F3EF] border-b border-[#EAE4DE] text-[10px] font-bold uppercase text-stone-500">
                                <th className="py-2 px-3">Unit #</th>
                                <th className="py-2 px-3">Year / Make / Model</th>
                                <th className="py-2 px-3">VIN</th>
                                <th className="py-2 px-3">Type</th>
                                <th className="py-2 px-3">Garaging / Usage</th>
                                <th className="py-2 px-3 text-right">Stated Amount</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#F0EBE6]">
                              {(
                                activeCase.acordDetails?.vehicles || [
                                  {
                                    vehicleNumber: 1,
                                    vin: '1HGCM82633A123456',
                                    year: 2024,
                                    make: 'Freightliner',
                                    model: 'Cascadia',
                                    vehicleType: 'Tractor',
                                    statedAmount: 85000,
                                    garagingAddress: activeCase.insured.proposedState,
                                    usage: 'Commercial'
                                  }
                                ]
                              ).map((v) => (
                                <tr key={v.vehicleNumber}>
                                  <td className="py-2.5 px-3 font-bold">#{v.vehicleNumber}</td>
                                  <td className="py-2.5 px-3 font-semibold text-[#1E1B18]">
                                    {v.year} {v.make} {v.model}
                                  </td>
                                  <td className="py-2.5 px-3 font-mono text-[11px] text-stone-600">
                                    {v.vin}
                                  </td>
                                  <td className="py-2.5 px-3">{v.vehicleType}</td>
                                  <td className="py-2.5 px-3 text-stone-600">
                                    {v.garagingAddress} · {v.usage}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-bold text-[#9A3412]">
                                    {formatCurrency(v.statedAmount)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    {/* Accordion 6: Driver Details (ACORD 163) */}
                    <div className="rounded-xl border border-[#EAE4DE] bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleUwAccordion('drivers')}
                        className="w-full px-5 py-3.5 bg-[#FAF8F6] flex items-center justify-between text-left"
                      >
                        <div className="flex items-center gap-2">
                          <UserCheck className="w-4 h-4 text-[#9A3412]" />
                          <span className="text-sm font-bold text-[#1E1B18]">
                            Driver details (ACORD 163 · Driver Information)
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-stone-500 transition-transform ${
                            uwAccordions.drivers ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {uwAccordions.drivers && (
                        <div className="p-4 overflow-x-auto">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="bg-[#F6F3EF] border-b border-[#EAE4DE] text-[10px] font-bold uppercase text-stone-500">
                                <th className="py-2 px-3">Driver #</th>
                                <th className="py-2 px-3">Driver Name</th>
                                <th className="py-2 px-3">DOB</th>
                                <th className="py-2 px-3">License State</th>
                                <th className="py-2 px-3">Experience</th>
                                <th className="py-2 px-3 text-right">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#F0EBE6]">
                              {(
                                activeCase.acordDetails?.drivers || [
                                  {
                                    driverNumber: 1,
                                    firstName: 'John',
                                    lastName: 'Smith',
                                    dateOfBirth: '1985-05-15',
                                    licenseState: activeCase.insured.proposedState,
                                    yearsOfExperience: 15,
                                    driverStatus: 'Active'
                                  }
                                ]
                              ).map((d) => (
                                <tr key={d.driverNumber}>
                                  <td className="py-2.5 px-3 font-bold">#{d.driverNumber}</td>
                                  <td className="py-2.5 px-3 font-semibold text-[#1E1B18]">
                                    {d.firstName} {d.lastName}
                                  </td>
                                  <td className="py-2.5 px-3 text-stone-600">{d.dateOfBirth}</td>
                                  <td className="py-2.5 px-3">{d.licenseState}</td>
                                  <td className="py-2.5 px-3">{d.yearsOfExperience} yrs</td>
                                  <td className="py-2.5 px-3 text-right">
                                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
                                      {d.driverStatus}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    {/* Accordion 7: Fleet Summary */}
                    <div className="rounded-xl border border-[#EAE4DE] bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleUwAccordion('fleetSummary')}
                        className="w-full px-5 py-3.5 bg-[#FAF8F6] flex items-center justify-between text-left"
                      >
                        <div className="flex items-center gap-2">
                          <Truck className="w-4 h-4 text-[#9A3412]" />
                          <span className="text-sm font-bold text-[#1E1B18]">Fleet summary</span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-stone-500 transition-transform ${
                            uwAccordions.fleetSummary ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {uwAccordions.fleetSummary && (
                        <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2 text-xs">
                          <div className="grid grid-cols-2 gap-y-2">
                            <div className="text-stone-500">Power units</div>
                            <div className="font-semibold text-[#1E1B18]">
                              {activeCase.acordDetails?.vehicles?.length || 3} ($800,000 stated)
                            </div>
                            <div className="text-stone-500">Average vehicle age</div>
                            <div className="font-semibold text-[#1E1B18]">5 yrs (oldest 6 yrs)</div>
                            <div className="text-stone-500">Drivers</div>
                            <div className="font-semibold text-[#1E1B18]">
                              {activeCase.acordDetails?.drivers?.length || 3} (0 with 3+ MVR pts)
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-y-2">
                            <div className="text-stone-500">Average driver experience</div>
                            <div className="font-semibold text-[#1E1B18]">6.7 yrs (min 3 yrs)</div>
                            <div className="text-stone-500">Average driver age</div>
                            <div className="font-semibold text-[#1E1B18]">39.7 yrs (youngest 29)</div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Accordion 8: Safety Record (CSA) */}
                    <div className="rounded-xl border border-[#EAE4DE] bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleUwAccordion('safetyCsa')}
                        className="w-full px-5 py-3.5 bg-[#FAF8F6] flex items-center justify-between text-left"
                      >
                        <div className="flex items-center gap-2">
                          <ShieldCheck className="w-4 h-4 text-[#9A3412]" />
                          <span className="text-sm font-bold text-[#1E1B18]">Safety record (CSA)</span>
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
                            No alerts
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-stone-500 transition-transform ${
                            uwAccordions.safetyCsa ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {uwAccordions.safetyCsa && (
                        <div className="p-4 space-y-3 text-xs">
                          <div className="p-2.5 rounded-lg bg-[#FAF8F6] border border-[#EAE4DE] flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <span className="font-semibold text-[#1E1B18]">
                                {activeCase.insured.usDOTNumber || 'USDOT 2852357'}
                              </span>{' '}
                              → FMCSA API · received {csaFetchedTimestamp} ·{' '}
                              <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold text-[10px]">
                                200 OK
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setCsaFetchedTimestamp('Just now');
                                showToast('FMCSA CSA safety record refreshed.');
                              }}
                              className="px-2.5 py-1 rounded border border-[#DCD4CC] bg-white hover:border-[#9A3412] font-semibold text-stone-700"
                            >
                              ↻ Fetch again
                            </button>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2 pb-2 border-b border-[#F0EBE6]">
                            <div className="grid grid-cols-2 gap-y-1.5">
                              <div className="text-stone-500">Violations (Drivers)</div>
                              <div className="font-semibold text-[#1E1B18]">0</div>
                              <div className="text-stone-500">Accidents (Drivers)</div>
                              <div className="font-semibold text-[#1E1B18]">0</div>
                            </div>
                            <div className="grid grid-cols-2 gap-y-1.5">
                              <div className="text-stone-500">Vehicle OOS Rate</div>
                              <div className="font-semibold text-[#1E1B18]">18% (ref 21%)</div>
                              <div className="text-stone-500">Driver OOS Rate</div>
                              <div className="font-semibold text-[#1E1B18]">2.8% (ref 6%)</div>
                            </div>
                          </div>

                          <div className="overflow-x-auto rounded-lg border border-[#EAE4DE]">
                            <table className="w-full text-left border-collapse text-xs">
                              <thead>
                                <tr className="bg-[#F6F3EF] border-b border-[#EAE4DE] text-[10px] font-bold uppercase text-stone-500">
                                  <th className="py-2 px-3">CSA Category</th>
                                  <th className="py-2 px-3">Percentile</th>
                                  <th className="py-2 px-3">Alert Level</th>
                                  <th className="py-2 px-3 text-right">Result</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#F0EBE6]">
                                {[
                                  { cat: 'Unsafe driving', pct: 22, alert: 65 },
                                  { cat: 'Crash indicator', pct: 12, alert: 65 },
                                  { cat: 'Hours-of-service compliance', pct: 25, alert: 65 },
                                  { cat: 'Vehicle maintenance', pct: 55, alert: 80 },
                                  { cat: 'Driver fitness', pct: 11, alert: 80 },
                                  { cat: 'Controlled substances / alcohol', pct: 18, alert: 80 }
                                ].map((row) => (
                                  <tr key={row.cat}>
                                    <td className="py-2 px-3 font-semibold text-[#1E1B18]">{row.cat}</td>
                                    <td className="py-2 px-3">
                                      <div className="flex items-center gap-2">
                                        <div className="w-28 h-1.5 bg-stone-200 rounded-full overflow-hidden">
                                          <div
                                            className="h-full bg-[#9A3412]"
                                            style={{ width: `${row.pct}%` }}
                                          />
                                        </div>
                                        <span className="font-bold">{row.pct}</span>
                                      </div>
                                    </td>
                                    <td className="py-2 px-3 text-stone-500">{row.alert}</td>
                                    <td className="py-2 px-3 text-right">
                                      <span className="px-2 py-0.5 rounded bg-[#F3EFEA] font-bold text-stone-700 text-[10px]">
                                        OK
                                      </span>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Accordion 9: Loss Analysis (Key-Value Metrics + Highcharts Graph) */}
                    <div className="rounded-xl border border-[#EAE4DE] bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleUwAccordion('lossAnalysis')}
                        className="w-full px-5 py-3.5 bg-[#FAF8F6] flex items-center justify-between text-left"
                      >
                        <div className="flex items-center gap-2">
                          <Activity className="w-4 h-4 text-[#9A3412]" />
                          <span className="text-sm font-bold text-[#1E1B18]">Loss analysis</span>
                          <span className="px-2 py-0.5 rounded bg-[#FDF4F0] border border-[#E8CFC3] text-[#9A3412] text-[10px] font-bold">
                            5-Yr Loss Trend · {activeCase.insured.lossRatio || 28.6}% Claim Ratio
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-stone-500 transition-transform ${
                            uwAccordions.lossAnalysis ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {uwAccordions.lossAnalysis && (() => {
                        const total5YrLoss =
                          Math.round((activeCase.insured.lossRatio / 100) * activeCase.premiumDisplay) ||
                          12000;
                        const claimCount = activeCase.insured.lossRatio > 0 ? 2 : 0;
                        const avgClaim = claimCount > 0 ? Math.round(total5YrLoss / claimCount) : 0;
                        const largestClaim = Math.max(12000, Math.round(total5YrLoss * 0.55));
                        const yr2024 = Math.round(total5YrLoss * 0.22);
                        const yr2025 = Math.round(total5YrLoss * 0.31);
                        const yr2026 = Math.max(12000, total5YrLoss - yr2024 - yr2025);
                        const chartRows = [
                          { year: '2022', loss: 0, ratio: 0, claims: 0 },
                          { year: '2023', loss: 0, ratio: 0, claims: 0 },
                          { year: '2024', loss: yr2024, ratio: 8.4, claims: yr2024 > 0 ? 1 : 0 },
                          { year: '2025', loss: yr2025, ratio: 16.2, claims: yr2025 > 0 ? 1 : 0 },
                          {
                            year: '2026',
                            loss: yr2026,
                            ratio: activeCase.insured.lossRatio || 28.6,
                            claims: 1
                          }
                        ];
                        const maxLoss = Math.max(...chartRows.map((r) => r.loss), 15000);
                        const maxRatio = Math.max(...chartRows.map((r) => r.ratio), 40);

                        return (
                          <div className="p-4 space-y-4 text-xs">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2 pb-3 border-b border-[#F0EBE6]">
                              <div className="grid grid-cols-2 gap-y-2">
                                <div className="text-stone-500">Claims (5 yr)</div>
                                <div className="font-semibold text-[#1E1B18]">
                                  {claimCount} <span className="text-stone-400 font-normal">(0 open)</span>
                                </div>
                                <div className="text-stone-500">Total losses (5 yr)</div>
                                <div className="font-bold text-[#9A3412]">
                                  {formatCurrency(total5YrLoss)}
                                </div>
                                <div className="text-stone-500">Claim ratio</div>
                                <div className="font-bold text-[#1E1B18]">
                                  {activeCase.insured.lossRatio || 28.6}%
                                </div>
                              </div>
                              <div className="grid grid-cols-2 gap-y-2">
                                <div className="text-stone-500">Average per claim</div>
                                <div className="font-semibold text-[#1E1B18]">
                                  {formatCurrency(avgClaim)}
                                </div>
                                <div className="text-stone-500">Largest claim</div>
                                <div className="font-semibold text-[#1E1B18]">
                                  {formatCurrency(largestClaim)}
                                </div>
                                <div className="text-stone-500">Experience period</div>
                                <div className="font-semibold text-[#1E1B18]">2022 – 2026 (5 yrs)</div>
                              </div>
                            </div>

                            <div className="rounded-xl bg-[#FAF8F6] border border-[#EAE4DE] p-4">
                              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                                <span className="text-[11px] font-bold text-[#1E1B18]">
                                  5-Year Incurred Losses ($) & Cumulative Claim Ratio (%)
                                </span>
                                <div className="flex items-center gap-4 text-[11px] font-semibold text-stone-600">
                                  <span className="flex items-center gap-1.5">
                                    <span className="w-2.5 h-2.5 rounded-xs bg-[#9A3412] inline-block" />
                                    Incurred Losses ($)
                                  </span>
                                  <span className="flex items-center gap-1.5">
                                    <span className="w-2.5 h-2.5 rounded-full bg-amber-600 inline-block" />
                                    Claim Ratio (%)
                                  </span>
                                </div>
                              </div>

                              {highchartsReady && window.Highcharts ? (
                                <div ref={lossChartContainerRef} className="w-full min-h-[220px]" />
                              ) : (
                                <div className="w-full">
                                  <svg
                                    viewBox="0 0 640 210"
                                    className="w-full h-52 overflow-visible"
                                    role="img"
                                    aria-label="5-Year Incurred Losses and Claim Ratio Chart"
                                  >
                                    {[0, 0.25, 0.5, 0.75, 1].map((step, idx) => {
                                      const y = 165 - step * 130;
                                      const dollarLabel = `$${Math.round((maxLoss * step) / 1000)}k`;
                                      const pctLabel = `${Math.round(maxRatio * step)}%`;
                                      return (
                                        <g key={idx}>
                                          <line
                                            x1="52"
                                            y1={y}
                                            x2="588"
                                            y2={y}
                                            stroke="#E6E0D8"
                                            strokeDasharray={step === 0 ? '0' : '3 3'}
                                          />
                                          <text
                                            x="44"
                                            y={y + 4}
                                            textAnchor="end"
                                            className="fill-stone-400 text-[10px]"
                                          >
                                            {dollarLabel}
                                          </text>
                                          <text
                                            x="596"
                                            y={y + 4}
                                            textAnchor="start"
                                            className="fill-[#9A3412] text-[10px]"
                                          >
                                            {pctLabel}
                                          </text>
                                        </g>
                                      );
                                    })}

                                    {chartRows.map((row, idx) => {
                                      const colWidth = 44;
                                      const centerX = 105 + idx * 108;
                                      const barHeight =
                                        row.loss > 0 ? Math.max(8, (row.loss / maxLoss) * 130) : 3;
                                      const barY = 165 - barHeight;
                                      return (
                                        <g key={row.year}>
                                          <rect
                                            x={centerX - colWidth / 2}
                                            y={barY}
                                            width={colWidth}
                                            height={barHeight}
                                            rx="5"
                                            fill={row.loss > 0 ? '#9A3412' : '#DCD4CC'}
                                          />
                                          {row.loss > 0 && (
                                            <text
                                              x={centerX}
                                              y={barY - 6}
                                              textAnchor="middle"
                                              className="fill-[#1E1B18] text-[10px] font-bold"
                                            >
                                              {formatCurrency(row.loss)}
                                            </text>
                                          )}
                                          <text
                                            x={centerX}
                                            y="184"
                                            textAnchor="middle"
                                            className="fill-[#1E1B18] text-[11px] font-bold"
                                          >
                                            {row.year}
                                          </text>
                                          <text
                                            x={centerX}
                                            y="198"
                                            textAnchor="middle"
                                            className="fill-stone-400 text-[10px]"
                                          >
                                            {row.claims} claim(s)
                                          </text>
                                        </g>
                                      );
                                    })}

                                    <polyline
                                      fill="none"
                                      stroke="#D97706"
                                      strokeWidth="2.5"
                                      points={chartRows
                                        .map((row, idx) => {
                                          const cx = 105 + idx * 108;
                                          const cy = 165 - (row.ratio / maxRatio) * 130;
                                          return `${cx},${cy}`;
                                        })
                                        .join(' ')}
                                    />
                                    {chartRows.map((row, idx) => {
                                      const cx = 105 + idx * 108;
                                      const cy = 165 - (row.ratio / maxRatio) * 130;
                                      return (
                                        <g key={`pt-${row.year}`}>
                                          <circle
                                            cx={cx}
                                            cy={cy}
                                            r="4.5"
                                            fill="#FFFFFF"
                                            stroke="#D97706"
                                            strokeWidth="2.5"
                                          />
                                          {row.ratio > 0 && (
                                            <text
                                              x={cx + 8}
                                              y={cy - 6}
                                              className="fill-amber-800 text-[10px] font-bold"
                                            >
                                              {row.ratio}%
                                            </text>
                                          )}
                                        </g>
                                      );
                                    })}
                                  </svg>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })()}
                    </div>

                    {/* Accordion 10: Documents received from the Broker Portal */}
                    <div className="rounded-xl border border-[#EAE4DE] bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleUwAccordion('documents')}
                        className="w-full px-5 py-3.5 bg-[#FAF8F6] flex items-center justify-between text-left"
                      >
                        <div className="flex items-center gap-2">
                          <Paperclip className="w-4 h-4 text-[#9A3412]" />
                          <span className="text-sm font-bold text-[#1E1B18]">
                            Documents received from the Broker Portal ({brokerDocs.length})
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-stone-500 transition-transform ${
                            uwAccordions.documents ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {uwAccordions.documents && (
                        <div className="p-4 overflow-x-auto">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="bg-[#F6F3EF] border-b border-[#EAE4DE] text-[10px] font-bold uppercase text-stone-500">
                                <th className="py-2 px-3">Document</th>
                                <th className="py-2 px-3">File</th>
                                <th className="py-2 px-3">Type</th>
                                <th className="py-2 px-3">Size</th>
                                <th className="py-2 px-3 text-right">Preview</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#F0EBE6]">
                              {brokerDocs.map((doc, idx) => (
                                <tr key={idx}>
                                  <td className="py-2.5 px-3 font-medium text-[#1E1B18]">{doc.label}</td>
                                  <td className="py-2.5 px-3 text-stone-600">{doc.file}</td>
                                  <td className="py-2.5 px-3">{doc.type}</td>
                                  <td className="py-2.5 px-3 text-stone-500">{doc.size}</td>
                                  <td className="py-2.5 px-3 text-right">
                                    <button
                                      type="button"
                                      onClick={() => setSelectedDocPreview(doc)}
                                      className="px-2.5 py-1 rounded border border-[#DCD4CC] bg-white hover:border-[#9A3412] text-xs font-semibold text-stone-700"
                                    >
                                      View
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    {/* Accordion 11: Carrier Appetite */}
                    <div className="rounded-xl border border-[#EAE4DE] bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleUwAccordion('appetite')}
                        className="w-full px-5 py-3.5 bg-[#FAF8F6] flex items-center justify-between text-left"
                      >
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-[#9A3412]" />
                          <span className="text-sm font-bold text-[#1E1B18]">
                            Carrier appetite · 7 of 7 checks passed
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-stone-500 transition-transform ${
                            uwAccordions.appetite ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {uwAccordions.appetite && (
                        <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                          {[
                            { title: 'State', allowed: 'TX, CA, NY, FL, IL, OH, WA, CO', actual: activeCase.insured.proposedState, pct: 100 },
                            { title: 'Line of business', allowed: 'GL, PROP, AUTO, CPKGE', actual: activeCase.lineCode, pct: 100 },
                            { title: 'Premium limit', allowed: 'Up to $500,000', actual: formatCurrency(activeCase.premiumDisplay), pct: 40 },
                            { title: 'Claim ratio', allowed: 'Max 80%', actual: `${activeCase.insured.lossRatio}%`, pct: 35 },
                            { title: 'Industry (NAICS)', allowed: 'Eligible class', actual: activeCase.insured.naics.split(' ')[0], pct: 35 },
                            { title: 'Total insured value', allowed: 'Up to $25,000,000', actual: formatCurrency(activeCase.insured.tiv), pct: 32 }
                          ].map((item, idx) => (
                            <div key={idx} className="p-3 rounded-lg bg-[#FAF8F6] border border-[#EAE4DE] space-y-1">
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-[#1E1B18]">{item.title}</span>
                                <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-semibold">
                                  ✓ Within appetite
                                </span>
                              </div>
                              <div className="text-[10px] text-stone-500">{item.allowed}</div>
                              <div className="font-bold text-[#9A3412]">{item.actual}</div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Accordion 12: Rules Evaluation & Guardrails */}
                    <div className="rounded-xl border border-[#EAE4DE] bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleUwAccordion('rulesEval')}
                        className="w-full px-5 py-3.5 bg-[#FAF8F6] flex items-center justify-between text-left"
                      >
                        <div className="flex items-center gap-2">
                          <Sliders className="w-4 h-4 text-[#9A3412]" />
                          <span className="text-sm font-bold text-[#1E1B18]">
                            Rules evaluation & guardrails
                          </span>
                          <span className="px-2 py-0.5 rounded bg-[#FDF4F0] border border-[#E8CFC3] text-[#9A3412] text-[10px] font-bold">
                            Owner Cap: ±{activeOwner.userGuardrailPct}%
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-stone-500 transition-transform ${
                            uwAccordions.rulesEval ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {uwAccordions.rulesEval && (() => {
                        const evalRules = [
                          {
                            code: 'R1',
                            title: 'Total insured value',
                            sub: 'Numeric · TIV',
                            actual: activeCase.insured.tiv,
                            limit: activeOwner.guardrailLimits.maxTiv,
                            format: (v) => formatCurrency(v),
                            defaultGr: Math.min(activeOwner.userGuardrailPct, 10),
                            op: '<='
                          },
                          {
                            code: 'R3',
                            title: '5-year incurred loss ratio',
                            sub: 'Numeric · LOSS RATIO',
                            actual: activeCase.insured.lossRatio,
                            limit: activeOwner.guardrailLimits.maxLossRatio,
                            format: (v) => `${v}%`,
                            defaultGr: Math.min(activeOwner.userGuardrailPct, 10),
                            op: '<='
                          },
                          {
                            code: 'R5',
                            title: 'Years in business',
                            sub: 'Numeric · EXPERIENCE',
                            actual: activeCase.insured.yearsInBusiness,
                            limit: activeOwner.guardrailLimits.maxYearsInBusinessMin,
                            format: (v) => `${v} yrs`,
                            defaultGr: 0,
                            op: '>='
                          },
                          {
                            code: 'R6',
                            title: 'Highest driver MVR points',
                            sub: 'Numeric · MVR',
                            actual: 0,
                            limit: 6,
                            format: (v) => `${v} pts`,
                            defaultGr: 0,
                            op: '<='
                          }
                        ].map((r) => {
                          const key = `${activeCase.id}-${r.code}`;
                          const rawGr =
                            adminGuardrailOverrides[key] !== undefined
                              ? adminGuardrailOverrides[key]
                              : r.defaultGr;
                          const grPct = Math.min(activeOwner.userGuardrailPct, rawGr);
                          const effectiveLimit =
                            r.op === '<='
                              ? r.limit * (1 + grPct / 100)
                              : r.limit * (1 - grPct / 100);
                          const passed =
                            r.op === '<=' ? r.actual <= effectiveLimit : r.actual >= effectiveLimit;
                          const overBy =
                            r.op === '<=' && r.actual > r.limit
                              ? `+${Math.round(((r.actual - r.limit) / r.limit) * 100)}%`
                              : 'within';
                          return { ...r, grPct, passed, overBy };
                        });

                        const passingCount = evalRules.filter((r) => r.passed).length;
                        const failingCount = evalRules.filter((r) => !r.passed).length;

                        return (
                          <div className="p-4 space-y-4 text-xs">
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                              <div className="p-3 rounded-xl bg-[#FAF8F6] border border-[#EAE4DE]">
                                <div className="text-lg font-bold text-[#1E1B18]">{passingCount}</div>
                                <div className="text-[11px] text-stone-500">Passing</div>
                              </div>
                              <div className="p-3 rounded-xl bg-[#FAF8F6] border border-[#EAE4DE]">
                                <div className="text-lg font-bold text-[#9A3412]">{failingCount}</div>
                                <div className="text-[11px] text-stone-500">Failing – open</div>
                              </div>
                              <div className="p-3 rounded-xl bg-[#FAF8F6] border border-[#EAE4DE]">
                                <div className="text-lg font-bold text-[#1E1B18]">
                                  ±{activeOwner.userGuardrailPct}%
                                </div>
                                <div className="text-[11px] text-stone-500">User guardrail cap</div>
                              </div>
                              <div className="p-3 rounded-xl bg-[#FAF8F6] border border-[#EAE4DE]">
                                <div className="text-lg font-bold text-[#1E1B18]">{failingCount}</div>
                                <div className="text-[11px] text-stone-500">Need referral</div>
                              </div>
                            </div>

                            <div className="overflow-x-auto rounded-lg border border-[#EAE4DE]">
                              <table className="w-full text-left border-collapse text-xs">
                                <thead>
                                  <tr className="bg-[#F6F3EF] border-b border-[#EAE4DE] text-[10px] font-bold uppercase text-stone-500">
                                    <th className="py-2 px-3">Rule</th>
                                    <th className="py-2 px-3">Actual vs Threshold</th>
                                    <th className="py-2 px-3">Over By</th>
                                    <th className="py-2 px-3">Your Guardrail</th>
                                    <th className="py-2 px-3 text-right">Status</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-[#F0EBE6]">
                                  {evalRules.map((r) => {
                                    const key = `${activeCase.id}-${r.code}`;
                                    const pctFill = Math.min(
                                      100,
                                      Math.round((r.actual / (r.limit || 1)) * 75)
                                    );
                                    return (
                                      <tr key={r.code}>
                                        <td className="py-2.5 px-3">
                                          <div className="flex items-center gap-2">
                                            <span className="px-1.5 py-0.5 rounded bg-[#F3EFEA] font-bold text-[10px]">
                                              {r.code}
                                            </span>
                                            <div>
                                              <div className="font-semibold text-[#1E1B18]">{r.title}</div>
                                              <div className="text-[10px] text-stone-400">{r.sub}</div>
                                            </div>
                                          </div>
                                        </td>
                                        <td className="py-2.5 px-3">
                                          <div className="flex items-center justify-between text-[11px] mb-1">
                                            <span className="font-bold text-[#1E1B18]">
                                              {r.format(r.actual)}
                                            </span>
                                            <span className="text-stone-400">
                                              limit {r.op} {r.format(r.limit)}
                                            </span>
                                          </div>
                                          <div className="h-1.5 w-full bg-stone-200 rounded-full overflow-hidden">
                                            <div
                                              className={`h-full ${
                                                r.passed ? 'bg-[#9A3412]' : 'bg-red-600'
                                              }`}
                                              style={{ width: `${pctFill}%` }}
                                            />
                                          </div>
                                        </td>
                                        <td className="py-2.5 px-3 text-stone-600 font-medium">
                                          {r.overBy}
                                        </td>
                                        <td className="py-2.5 px-3">
                                          {isAdminUser ? (
                                            <div className="inline-flex items-center gap-1 bg-[#FDF4F0] border border-[#E8CFC3] rounded px-2 py-0.5">
                                              <span className="font-bold text-[#9A3412]">±</span>
                                              <input
                                                type="number"
                                                min={0}
                                                max={activeOwner.userGuardrailPct}
                                                value={r.grPct}
                                                onChange={(e) => {
                                                  const v = Math.max(
                                                    0,
                                                    Math.min(
                                                      activeOwner.userGuardrailPct,
                                                      Number(e.target.value) || 0
                                                    )
                                                  );
                                                  setAdminGuardrailOverrides((prev) => ({
                                                    ...prev,
                                                    [key]: v
                                                  }));
                                                }}
                                                className="w-11 bg-white border border-[#DCD4CC] rounded px-1 py-0.5 text-center font-bold text-[#9A3412]"
                                              />
                                              <span className="font-bold text-[#9A3412]">%</span>
                                            </div>
                                          ) : (
                                            <span className="px-2 py-0.5 rounded bg-[#FDF4F0] text-[#9A3412] font-bold">
                                              ±{r.grPct}%
                                            </span>
                                          )}
                                        </td>
                                        <td className="py-2.5 px-3 text-right">
                                          {r.passed ? (
                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F3EFEA] text-stone-800 font-semibold">
                                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                              <span>Passed</span>
                                            </span>
                                          ) : (
                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-red-100 text-red-800 font-bold">
                                              <AlertTriangle className="w-3 h-3" />
                                              <span>Exceeds</span>
                                            </span>
                                          )}
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>

                            {failingCount > 0 && (
                              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-3">
                                <div className="text-amber-900">
                                  <strong>Guardrail Authority Exceeded:</strong> {failingCount}{' '}
                                  rule(s) fall outside {activeOwner.name}&apos;s ±
                                  {activeOwner.userGuardrailPct}% guardrail tolerance.
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const failedNames = evalRules
                                      .filter((r) => !r.passed)
                                      .map((r) => `${r.code} (${r.title})`)
                                      .join(', ');
                                    const seniorCandidates = underwriters.filter(
                                      (u) => u.level > activeOwner.level
                                    );
                                    const defaultTarget =
                                      seniorCandidates[0]?.id ||
                                      underwriters.find((u) => u.id !== activeOwner.id)?.id ||
                                      'UW-02';
                                    setGuardrailEscalateModal({
                                      open: true,
                                      targetUwId: defaultTarget,
                                      remarks: '',
                                      failedRulesSummary: failedNames
                                    });
                                  }}
                                  className="px-3.5 py-1.5 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white font-semibold"
                                >
                                  Escalate to Senior UW →
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                )}

                {/* ============================================================
                    STEP 4: PRICING & QUOTE CONDITIONS (SYNCED WITH UW TASK LIST + 3s RATING LOADER)
                ============================================================ */}
                {activeCase.stepperIndex === 4 && (
                  <div className="space-y-4 text-xs">
                    {/* Pre-Bind & Post-Bind Quote Conditions Manager */}
                    <div className="rounded-xl border border-[#EAE4DE] bg-white p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EAE4DE]">
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#9A3412]">
                            Step 4 · Quote Conditions &amp; Underwriter Verification Gate
                          </span>
                          <h3 className="text-base font-bold text-[#1E1B18] mt-0.5">
                            Pre-Bind &amp; Post-Bind Quote Conditions
                          </h3>
                          <p className="text-[11px] text-stone-500 mt-0.5">
                            Every condition added here is automatically dispatched to the selected Underwriter&apos;s <strong>Task Management</strong> list with its due date. Once the Underwriter opens and verifies all Pre-Bind conditions, the Rating Engine unlocks.
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                              allPreBindSatisfied
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                : 'bg-amber-50 border-amber-300 text-amber-900'
                            }`}
                          >
                            {preBindConditions.length === 0
                              ? '0 Pre-Bind Conditions'
                              : allPreBindSatisfied
                              ? `All Pre-Bind Verified (${preBindConditions.length}/${preBindConditions.length})`
                              : `${pendingPreBindCount} Pre-Bind Awaiting UW Verification`}
                          </span>
                        </div>
                      </div>

                      {/* Add New Pre-Bind or Post-Bind Condition -> Automatically pushes to Verifying Underwriter's Task List */}
                      <div className="p-3.5 rounded-xl bg-[#FAF8F6] border border-[#EAE4DE] space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-stone-600">
                            Add Quote Condition &amp; Dispatch to Underwriter Task List
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setTaskCaseFilter(activeCase.id);
                              setDrawerOpen(false);
                              setMainView('tasks');
                            }}
                            className="text-[11px] font-semibold text-[#9A3412] hover:underline"
                          >
                            Open UW Task List →
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                          <select
                            value={newConditionType}
                            onChange={(e) => setNewConditionType(e.target.value)}
                            className="sm:col-span-3 px-2.5 py-2 rounded-lg border border-[#DCD4CC] bg-white font-semibold text-[#1E1B18]"
                          >
                            <option value="Pre-Bind">Pre-Bind Condition</option>
                            <option value="Post-Bind">Post-Bind Condition</option>
                          </select>
                          <input
                            type="text"
                            placeholder={`Enter ${newConditionType} condition requirement...`}
                            value={newConditionText}
                            onChange={(e) => setNewConditionText(e.target.value)}
                            className="sm:col-span-4 px-3 py-2 rounded-lg border border-[#DCD4CC] bg-white"
                          />
                          <input
                            type="date"
                            value={newConditionDate}
                            onChange={(e) => setNewConditionDate(e.target.value)}
                            title="Condition Due Date"
                            className="sm:col-span-2 px-2 py-2 rounded-lg border border-[#DCD4CC] bg-white font-medium text-stone-700"
                          />
                          <select
                            value={newConditionVerifierId}
                            onChange={(e) => setNewConditionVerifierId(e.target.value)}
                            title="Assign Verifying Underwriter"
                            className="sm:col-span-3 px-2.5 py-2 rounded-lg border border-[#DCD4CC] bg-white font-medium text-stone-700"
                          >
                            {underwriters.map((u) => (
                              <option key={u.id} value={u.id}>
                                Verify: {u.name} (L{u.level})
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => {
                              if (!newConditionText.trim()) {
                                showToast('Please enter quote condition details.', 'error');
                                return;
                              }
                              if (!newConditionDate) {
                                showToast('Please select a due date for the condition.', 'error');
                                return;
                              }
                              const verifier = getUw(newConditionVerifierId);
                              const condId = `QC-${Date.now()}`;
                              const taskId = `TSK-${Math.floor(200 + Math.random() * 790)}`;
                              const trimmedText = newConditionText.trim();

                              updateCase(activeCase.id, (c) => ({
                                ...c,
                                quoteConditions: [
                                  ...c.quoteConditions,
                                  {
                                    id: condId,
                                    taskId,
                                    type: newConditionType,
                                    text: trimmedText,
                                    dueDate: newConditionDate,
                                    raisedById: activeOwner.id,
                                    assignedVerifierId: verifier.id,
                                    approvedById: null,
                                    status:
                                      newConditionType === 'Pre-Bind'
                                        ? 'Pending UW Verification'
                                        : 'Scheduled Post-Bind'
                                  }
                                ]
                              }));

                              setTasks((prev) => [
                                {
                                  id: taskId,
                                  caseId: activeCase.id,
                                  conditionId: condId,
                                  conditionType: newConditionType,
                                  title: `Verify ${newConditionType} Condition: ${trimmedText}`,
                                  assigneeId: verifier.id,
                                  priority: newConditionType === 'Pre-Bind' ? 'High' : 'Medium',
                                  dueDate: newConditionDate,
                                  status: 'Open'
                                },
                                ...prev
                              ]);

                              setNewConditionText('');
                              showToast(
                                `${newConditionType} condition added (Due: ${newConditionDate}) & sent to ${verifier.name}'s Task List (${taskId}).`
                              );
                            }}
                            className="px-4 py-1.5 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white font-semibold"
                          >
                            + Add &amp; Send to UW Task List
                          </button>
                        </div>
                      </div>

                      {/* Two-Column Split: Pre-Bind vs Post-Bind Conditions */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Pre-Bind Conditions Column */}
                        <div className="p-3.5 rounded-xl bg-[#FAF8F6] border border-[#EAE4DE] space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#9A3412]">
                              Pre-Bind Conditions ({preBindConditions.length})
                            </span>
                            <span className="text-[10px] font-semibold text-stone-500">
                              Synced with UW Task List
                            </span>
                          </div>

                          {preBindConditions.length === 0 ? (
                            <div className="p-3.5 rounded-lg bg-white border border-dashed border-[#DCD4CC] text-[11px] text-stone-500">
                              No Pre-Bind conditions added yet. Add a Pre-Bind condition above or proceed directly with the Rating Engine.
                            </div>
                          ) : (
                            <div className="space-y-2.5">
                              {preBindConditions.map((qc) => {
                                const isVerified = qc.status === 'Satisfied';
                                const assignedVerifier = getUw(
                                  qc.assignedVerifierId || activeOwner.id
                                );
                                return (
                                  <div
                                    key={qc.id}
                                    className={`p-3 rounded-lg border transition ${
                                      isVerified
                                        ? 'bg-emerald-50/40 border-emerald-200'
                                        : 'bg-white border-amber-200'
                                    }`}
                                  >
                                    <div className="flex items-start justify-between gap-2">
                                      <div className="font-medium text-[#1E1B18]">{qc.text}</div>
                                      <span
                                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                                          isVerified
                                            ? 'bg-emerald-100 text-emerald-800'
                                            : 'bg-amber-100 text-amber-900'
                                        }`}
                                      >
                                        {isVerified ? 'Verified & Satisfied ✓' : 'In UW Task List'}
                                      </span>
                                    </div>

                                    <div className="mt-2 pt-2 border-t border-[#F0EBE6] space-y-2 text-[11px]">
                                      <div className="flex flex-wrap items-center justify-between gap-1 text-stone-500">
                                        <span className="inline-flex items-center gap-1 font-medium">
                                          <Calendar className="w-3 h-3 text-[#9A3412]" />
                                          Due: <strong className="text-[#1E1B18]">{qc.dueDate}</strong>
                                        </span>
                                        <span>
                                          Verifier UW:{' '}
                                          <strong className="text-[#9A3412]">
                                            {assignedVerifier.name}
                                          </strong>
                                          {qc.taskId && (
                                            <span className="ml-1 text-[10px] text-stone-400">
                                              ({qc.taskId})
                                            </span>
                                          )}
                                        </span>
                                      </div>

                                      <div className="flex items-center justify-between gap-2">
                                        {!isVerified ? (
                                          <select
                                            value={assignedVerifier.id}
                                            onChange={(e) => {
                                              const nextUw = getUw(e.target.value);
                                              updateCase(activeCase.id, (c) => ({
                                                ...c,
                                                quoteConditions: c.quoteConditions.map((item) =>
                                                  item.id === qc.id
                                                    ? { ...item, assignedVerifierId: nextUw.id }
                                                    : item
                                                )
                                              }));
                                              setTasks((prev) =>
                                                prev.map((t) =>
                                                  t.conditionId === qc.id
                                                    ? { ...t, assigneeId: nextUw.id }
                                                    : t
                                                )
                                              );
                                              showToast(
                                                `Condition & task reassigned to ${nextUw.name}.`
                                              );
                                            }}
                                            className="px-2 py-1 rounded border border-[#DCD4CC] bg-[#FAF8F6] text-[11px] font-medium text-stone-700"
                                          >
                                            {underwriters.map((u) => (
                                              <option key={u.id} value={u.id}>
                                                Route to: {u.name}
                                              </option>
                                            ))}
                                          </select>
                                        ) : (
                                          <span className="text-[10px] text-emerald-700 font-semibold">
                                            Verified by {assignedVerifier.name}
                                          </span>
                                        )}

                                        <div className="flex items-center gap-1.5">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              updateCase(activeCase.id, (c) => ({
                                                ...c,
                                                quoteConditions: c.quoteConditions.map((item) =>
                                                  item.id === qc.id
                                                    ? {
                                                        ...item,
                                                        status: isVerified
                                                          ? 'Pending UW Verification'
                                                          : 'Satisfied',
                                                        approvedById: !isVerified
                                                          ? assignedVerifier.id
                                                          : null
                                                      }
                                                    : item
                                                )
                                              }));
                                              setTasks((prev) =>
                                                prev.map((t) =>
                                                  t.conditionId === qc.id
                                                    ? {
                                                        ...t,
                                                        status: !isVerified ? 'Completed' : 'Open'
                                                      }
                                                    : t
                                                )
                                              );
                                              showToast(
                                                !isVerified
                                                  ? `Verified & satisfied by ${assignedVerifier.name} (Task synced ✓).`
                                                  : 'Condition reopened in UW Task List.'
                                              );
                                            }}
                                            className={`px-2.5 py-1 rounded font-semibold transition ${
                                              isVerified
                                                ? 'bg-white border border-[#DCD4CC] text-stone-600 hover:text-[#1E1B18]'
                                                : 'bg-[#9A3412] hover:bg-[#7C2D12] text-white'
                                            }`}
                                          >
                                            {isVerified ? 'Reopen' : 'UW Verify & Satisfy ✓'}
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              updateCase(activeCase.id, (c) => ({
                                                ...c,
                                                quoteConditions: c.quoteConditions.filter(
                                                  (item) => item.id !== qc.id
                                                )
                                              }));
                                              setTasks((prev) =>
                                                prev.filter((t) => t.conditionId !== qc.id)
                                              );
                                            }}
                                            className="p-1 text-stone-400 hover:text-red-600"
                                            title="Remove condition & linked task"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        {/* Post-Bind Conditions Column */}
                        <div className="p-3.5 rounded-xl bg-[#FAF8F6] border border-[#EAE4DE] space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-700">
                              Post-Bind Conditions ({postBindConditions.length})
                            </span>
                            <span className="text-[10px] font-semibold text-stone-500">
                              Synced with UW Task List
                            </span>
                          </div>

                          {postBindConditions.length === 0 ? (
                            <div className="p-3.5 rounded-lg bg-white border border-dashed border-[#DCD4CC] text-[11px] text-stone-500">
                              No Post-Bind conditions added yet. Add any post-bind subjectivities with due dates above.
                            </div>
                          ) : (
                            <div className="space-y-2.5">
                              {postBindConditions.map((qc) => {
                                const assignedVerifier = getUw(
                                  qc.assignedVerifierId || activeOwner.id
                                );
                                return (
                                  <div
                                    key={qc.id}
                                    className="p-3 rounded-lg bg-white border border-[#EAE4DE]"
                                  >
                                    <div className="flex items-start justify-between gap-2">
                                      <div className="font-medium text-[#1E1B18]">{qc.text}</div>
                                      <span className="px-2 py-0.5 rounded-full bg-[#F3EFEA] text-stone-700 text-[10px] font-bold shrink-0">
                                        {qc.status === 'Satisfied' ? 'Verified ✓' : 'Post-Bind Task'}
                                      </span>
                                    </div>
                                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-[#F0EBE6] text-[11px]">
                                      <span className="inline-flex items-center gap-1 text-stone-500 font-medium">
                                        <Calendar className="w-3 h-3 text-[#9A3412]" />
                                        Post-Bind Due: <strong className="text-[#1E1B18]">{qc.dueDate}</strong>
                                        <span className="text-stone-400">
                                          · UW: {assignedVerifier.name}
                                        </span>
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          updateCase(activeCase.id, (c) => ({
                                            ...c,
                                            quoteConditions: c.quoteConditions.filter(
                                              (item) => item.id !== qc.id
                                            )
                                          }));
                                          setTasks((prev) =>
                                            prev.filter((t) => t.conditionId !== qc.id)
                                          );
                                        }}
                                        className="p-1 text-stone-400 hover:text-red-600"
                                        title="Remove condition & linked task"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Rating Engine & Actuarial Breakdown Card */}
                    <div className="rounded-xl border border-[#EAE4DE] bg-white p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EAE4DE]">
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#9A3412]">
                            Actuarial &amp; Rating Engine
                          </span>
                          <h3 className="text-base font-bold text-[#1E1B18] mt-0.5">
                            Premium Breakdown &amp; Rating Engine Execution
                          </h3>
                        </div>
                        <span className="px-2.5 py-1 rounded bg-[#FAF8F6] border border-[#EAE4DE] font-semibold">
                          Owner Authority: {formatCurrency(activeOwner.premiumLimit)}
                        </span>
                      </div>

                      {/* Rating Engine Action Gate */}
                      {!allPreBindSatisfied ? (
                        <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200 flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-2 text-amber-950">
                            <Lock className="w-4 h-4 text-amber-700 shrink-0" />
                            <span>
                              <strong>Rating Engine Locked:</strong> All{' '}
                              <strong>{pendingPreBindCount} Pre-Bind condition(s)</strong> are in the assigned Underwriter&apos;s Task List and must be verified &amp; satisfied before the Rating Engine unlocks.
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setTaskCaseFilter(activeCase.id);
                              setDrawerOpen(false);
                              setMainView('tasks');
                            }}
                            className="px-3 py-1 rounded-lg bg-white border border-amber-300 text-amber-950 font-semibold hover:bg-amber-100/60"
                          >
                            Verify in Task List →
                          </button>
                        </div>
                      ) : (
                        <div className="p-3.5 rounded-xl bg-[#FDF4F0] border border-[#E8CFC3] flex flex-wrap items-center justify-between gap-3">
                          <div className="space-y-0.5">
                            <div className="font-bold text-[#1E1B18] flex items-center gap-1.5">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                              <span>Rating Engine Unlocked &amp; Ready</span>
                            </div>
                            <div className="text-[11px] text-stone-600">
                              {activeCase.rating.ratingEngineHit
                                ? `Rating Engine executed (${activeCase.rating.lastRatedAt}) — Rates synced and verified.`
                                : 'Click Hit Rating Engine to run actuarial rating (3-second calculation cycle).'}
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={ratingEngineLoading}
                            onClick={handleRunRatingEngineWithLoader}
                            className="px-4 py-2 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] disabled:opacity-60 text-white font-semibold flex items-center gap-1.5 shadow-2xs transition"
                          >
                            <Cpu className="w-4 h-4" />
                            <span>
                              {activeCase.rating.ratingEngineHit
                                ? 'Re-Run Rating Engine ✓'
                                : 'Hit Rating Engine →'}
                            </span>
                          </button>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-2.5 gap-x-6 pt-1">
                        <div className="text-stone-500">Base manual premium</div>
                        <div className="font-semibold text-[#1E1B18]">
                          {formatCurrency(activeCase.rating.basePremium)}
                        </div>
                        <div className="text-stone-500">Schedule credit / debit</div>
                        <div className="font-semibold text-emerald-700">
                          {formatCurrency(activeCase.rating.creditDebit)}
                        </div>
                        <div className="text-stone-500">Surplus lines tax & fees</div>
                        <div className="font-semibold text-[#1E1B18]">
                          {formatCurrency(activeCase.rating.surplusLinesTax)}
                        </div>
                        <div className="text-stone-500">Broker commission</div>
                        <div className="font-semibold text-[#1E1B18]">
                          {formatCurrency(activeCase.rating.brokerCommission)}
                        </div>
                        <div className="text-stone-500 font-bold">Total Rated Premium</div>
                        <div className="text-base font-bold text-[#9A3412] flex items-center gap-2">
                          <span>{formatCurrency(activeCase.rating.totalPremium)}</span>
                          {activeCase.rating.ratingEngineHit && (
                            <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
                              Engine Rated ✓
                            </span>
                          )}
                        </div>
                      </div>

                      {activeCase.rating.totalPremium > activeOwner.premiumLimit && (
                        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-3">
                          <div className="text-amber-900">
                            <strong>Premium Authority Exceeded:</strong> Total premium (
                            {formatCurrency(activeCase.rating.totalPremium)}) exceeds{' '}
                            {activeOwner.name}&apos;s single-policy limit (
                            {formatCurrency(activeOwner.premiumLimit)}).
                          </div>
                          <button
                            type="button"
                            onClick={handlePremiumEscalate}
                            className="px-3.5 py-1.5 rounded-lg bg-[#9A3412] text-white font-semibold"
                          >
                            Escalate Premium Authority →
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* ============================================================
                    STEP 5: QUOTE & NEGOTIATION
                ============================================================ */}
                {activeCase.stepperIndex === 5 && (
                  <div className="space-y-4 text-xs">
                    <div className="rounded-xl border border-[#EAE4DE] bg-white p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-[#1E1B18]">
                          Quote Conditions Summary ({activeCase.quoteConditions.length})
                        </h3>
                        <span className="text-[11px] text-stone-500">
                          Pre-Bind &amp; Post-Bind terms with target due dates
                        </span>
                      </div>

                      {activeCase.quoteConditions.length === 0 ? (
                        <div className="p-3 rounded-lg bg-[#FAF8F6] border border-[#EAE4DE] text-stone-500">
                          No quote conditions attached to this quote.
                        </div>
                      ) : (
                        activeCase.quoteConditions.map((qc) => (
                          <div
                            key={qc.id}
                            className="p-3 rounded-lg bg-[#FAF8F6] border border-[#EAE4DE] flex flex-wrap items-center justify-between gap-2"
                          >
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                    (qc.type || 'Pre-Bind') === 'Pre-Bind'
                                      ? 'bg-[#FDF4F0] border border-[#E8CFC3] text-[#9A3412]'
                                      : 'bg-stone-200 text-stone-800'
                                  }`}
                                >
                                  {qc.type || 'Pre-Bind'}
                                </span>
                                <span className="font-medium text-[#1E1B18]">{qc.text}</span>
                              </div>
                              <div className="text-[10px] text-stone-500 flex items-center gap-2">
                                <span>
                                  Verifier UW:{' '}
                                  {getUw(qc.assignedVerifierId || qc.raisedById).name}
                                </span>
                                <span>·</span>
                                <span className="inline-flex items-center gap-1 font-semibold text-stone-700">
                                  <Calendar className="w-3 h-3 text-[#9A3412]" />
                                  Due Date: {qc.dueDate || '2026-12-10'}
                                </span>
                              </div>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                                qc.status === 'Satisfied'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-amber-50 text-amber-800 border border-amber-200'
                              }`}
                            >
                              {qc.status}
                            </span>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="rounded-xl border border-[#EAE4DE] bg-white p-5 space-y-3">
                      <h3 className="text-sm font-bold text-[#1E1B18]">
                        Broker Portal Quote Thread ({activeCase.messages.length})
                      </h3>
                      <div className="space-y-2 max-h-48 overflow-y-auto">
                        {activeCase.messages.map((m) => (
                          <div key={m.id} className="p-3 rounded-lg bg-[#FAF8F6] border border-[#EAE4DE]">
                            <div className="flex justify-between text-[10px] text-stone-400">
                              <span className="font-bold text-stone-700">{m.author}</span>
                              <span>{m.timestamp}</span>
                            </div>
                            <p className="text-stone-700 mt-1">{m.text}</p>
                          </div>
                        ))}
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="Send quote revision note to broker..."
                          value={chatText}
                          onChange={(e) => setChatText(e.target.value)}
                          className="flex-1 px-3 py-1.5 rounded-lg border border-[#DCD4CC]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!chatText.trim()) return;
                            updateCase(activeCase.id, (c) => ({
                              ...c,
                              messages: [
                                ...c.messages,
                                {
                                  id: `MSG-${Date.now()}`,
                                  sender: chatSender,
                                  author: `${activeOwner.name} (${chatSender})`,
                                  timestamp: 'Just now',
                                  text: chatText.trim(),
                                  attachment: chatAttachment || null
                                }
                              ]
                            }));
                            setChatText('');
                            showToast('Message logged on quote thread.');
                          }}
                          className="px-3.5 py-1.5 rounded-lg bg-[#9A3412] text-white font-semibold"
                        >
                          Send
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* ============================================================
                    STEP 6: BIND & DOWNSTREAM HANDOFF (B · P · A)
                ============================================================ */}
                {activeCase.stepperIndex === 6 && (
                  <div className="rounded-xl border border-[#EAE4DE] bg-white p-5 space-y-4 text-xs">
                    <div className="flex items-center justify-between pb-3 border-b border-[#EAE4DE]">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                          Step 6 · Final Bind & Policy Issuance
                        </span>
                        <h3 className="text-base font-bold text-[#1E1B18] mt-0.5">
                          Bind Confirmation & B · P · A Downstream Handoff
                        </h3>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold">
                        {activeCase.decision === 'Bind' ? 'BOUND' : 'Ready to Bind'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {[
                        { key: 'brokerSent', label: 'B · Broker Binder Packet' },
                        { key: 'pasSent', label: 'P · Policy Admin System' },
                        { key: 'accountingSent', label: 'A · Billing & Accounting' }
                      ].map((item) => {
                        const done = activeCase.handoff[item.key];
                        return (
                          <div
                            key={item.key}
                            className="p-3.5 rounded-xl bg-[#FAF8F6] border border-[#EAE4DE] flex items-center justify-between"
                          >
                            <span className="font-semibold text-[#1E1B18]">{item.label}</span>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                done
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-stone-200 text-stone-600'
                              }`}
                            >
                              {done ? 'Sent ✓' : 'Pending'}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {postBindConditions.length > 0 && (
                      <div className="p-3.5 rounded-xl bg-[#FAF8F6] border border-[#EAE4DE] space-y-2">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-stone-600">
                          Post-Bind Conditions Scheduled ({postBindConditions.length})
                        </div>
                        {postBindConditions.map((qc) => (
                          <div key={qc.id} className="flex items-center justify-between text-xs">
                            <span className="text-[#1E1B18]">{qc.text}</span>
                            <span className="text-[11px] font-semibold text-[#9A3412]">
                              Due: {qc.dueDate}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex justify-end pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          updateCase(activeCase.id, (c) => ({
                            ...c,
                            decision: 'Bind',
                            statusBadge: 'Bound',
                            stageLabel: 'Policy issued',
                            handoff: { brokerSent: true, pasSent: true, accountingSent: true }
                          }));
                          showToast(`Case ${activeCase.id} bound and synced to Broker, PAS & Accounting!`);
                        }}
                        className="px-5 py-2 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white font-semibold"
                      >
                        Bind Policy & Trigger B · P · A Handoff
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Drawer Footer Navigation */}
              <div className="px-6 py-3.5 border-t border-[#EAE4DE] bg-[#FAF8F6] flex items-center justify-between text-xs">
                <button
                  type="button"
                  disabled={activeCase.stepperIndex === 1}
                  onClick={() =>
                    updateCase(activeCase.id, (c) => ({
                      ...c,
                      stepperIndex: Math.max(1, c.stepperIndex - 1)
                    }))
                  }
                  className="px-3.5 py-1.5 rounded-lg border border-[#DCD4CC] bg-white font-semibold text-stone-700 disabled:opacity-40 flex items-center gap-1"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Previous</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAiSummaryModalOpen(true)}
                    className="px-3.5 py-1.5 rounded-lg border border-[#E8CFC3] bg-[#FDF4F0] hover:bg-[#FAE8DF] text-[#9A3412] font-semibold flex items-center gap-1.5 transition"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>AI Summary</span>
                  </button>

                  {activeCase.stepperIndex < 6 && (
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          activeCase.stepperIndex === 2 &&
                          activeCase.eligibility.overallStatus === 'BLOCKED'
                        ) {
                          showToast(
                            `Case ${activeCase.id} is BLOCKED due to compliance/sanctions hold. An Admin must unblock it before advancing to Workbench.`,
                            'error'
                          );
                          return;
                        }
                        if (activeCase.stepperIndex === 4 && !allPreBindSatisfied) {
                          showToast(
                            `All ${pendingPreBindCount} Pre-Bind condition(s) must be verified & satisfied by the assigned Underwriter before moving to Quote.`,
                            'error'
                          );
                          return;
                        }
                        if (
                          activeCase.stepperIndex === 4 &&
                          !activeCase.rating.ratingEngineHit
                        ) {
                          showToast(
                            'Please click "Hit Rating Engine" after satisfying Pre-Bind conditions before advancing to Quote.',
                            'error'
                          );
                          return;
                        }
                        setStepDecisionModal({
                          open: true,
                          action: 'approve',
                          targetStep: activeCase.stepperIndex + 1,
                          declineStatus: 'Not in Appetite',
                          declineReason: 'Outside Carrier Appetite / Class Guidelines',
                          remarks: ''
                        });
                      }}
                      className="px-4 py-1.5 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white font-semibold flex items-center gap-1"
                    >
                      <span>Next: {STEPPER_STEPS[activeCase.stepperIndex]?.label}</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ====================================================================
          AI UNDERWRITING SUMMARY MODAL (OPENED FROM BOTTOM AI SUMMARY BUTTON)
      ==================================================================== */}
      {aiSummaryModalOpen && activeCase && (() => {
        const activeOwner = getUw(activeCase.ownerId);
        const total5YrLoss =
          Math.round((activeCase.insured.lossRatio / 100) * activeCase.premiumDisplay) || 12000;
        const tivExceeds = activeCase.insured.tiv > activeOwner.guardrailLimits.maxTiv;
        const lrExceeds = activeCase.insured.lossRatio > activeOwner.guardrailLimits.maxLossRatio;
        const premExceeds = activeCase.rating.totalPremium > activeOwner.premiumLimit;
        const isBlocked = activeCase.eligibility.overallStatus === 'BLOCKED';
        const hasWarning = activeCase.eligibility.overallStatus === 'WARNING';
        const triageMismatches = activeCase.triage.filter((t) => t.status === 'Mismatch');
        const hasFleetData =
          Boolean(activeCase.acordDetails) || activeCase.lineCode === 'AUTOB';
        const powerUnits = activeCase.acordDetails?.vehicles?.length || 3;
        const driverCount = activeCase.acordDetails?.drivers?.length || 3;
        const brokerDocsCount = activeCase.acordDetails?.documents?.length || 4;

        let postureLabel = 'Favorable · Proceed to Pricing';
        let postureBadgeClass = 'bg-emerald-50 border-emerald-200 text-emerald-800';
        let confidenceScore = 92;

        if (isBlocked) {
          postureLabel = 'Hold · Compliance Clearance Required';
          postureBadgeClass = 'bg-red-100 border-red-300 text-red-800';
          confidenceScore = 41;
        } else if (tivExceeds || lrExceeds || premExceeds) {
          postureLabel = 'Refer / Escalate · Guardrail Variance';
          postureBadgeClass = 'bg-amber-50 border-amber-300 text-amber-900';
          confidenceScore = 78;
        } else if (hasWarning || triageMismatches.length > 0) {
          postureLabel = 'Conditional · Verify Material Data';
          postureBadgeClass = 'bg-amber-50 border-amber-200 text-amber-800';
          confidenceScore = 84;
        }

        const strengths = [
          `7/7 carrier appetite rules satisfied for ${activeCase.lineCode} in ${activeCase.insured.proposedState} with ${activeCase.insured.yearsInBusiness} yrs operating tenure.`,
          `5-year loss experience shows ${activeCase.insured.lossRatio}% claim ratio (${formatCurrency(total5YrLoss)} incurred) against an 80% carrier appetite ceiling.`,
          hasFleetData
            ? `FMCSA CSA safety profile is clean (0 driver violations, 0 accidents, Satisfactory rating) across ${powerUnits} power units and ${driverCount} vetted drivers with ELD & dashcams fitted.`
            : `All ${brokerDocsCount} core broker portal documents received, verified, and indexed.`
        ];

        const watchouts = [];
        if (tivExceeds) {
          watchouts.push(
            `TIV of ${formatCurrency(activeCase.insured.tiv)} exceeds ${activeOwner.name}'s L${activeOwner.level} authority cap (${formatCurrency(activeOwner.guardrailLimits.maxTiv)}) — Senior UW sign-off required.`
          );
        }
        if (lrExceeds) {
          watchouts.push(
            `Loss ratio (${activeCase.insured.lossRatio}%) breaches owner guardrail (${activeOwner.guardrailLimits.maxLossRatio}%).`
          );
        }
        if (premExceeds) {
          watchouts.push(
            `Indicated premium (${formatCurrency(activeCase.rating.totalPremium)}) exceeds single-policy limit (${formatCurrency(activeOwner.premiumLimit)}).`
          );
        }
        if (triageMismatches.length > 0) {
          watchouts.push(
            `${triageMismatches.length} triage verification variance(s) noted (${triageMismatches.map((m) => m.field).join(', ')}) — confirm prior to binding.`
          );
        }
        if (watchouts.length === 0) {
          watchouts.push(
            'No hard guardrail breaches or adverse CSA/sanctions alerts detected across current workbench telemetry.'
          );
        }

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[1px] p-4">
            <div className="bg-white rounded-2xl border border-[#EAE4DE] shadow-2xl max-w-2xl w-full overflow-hidden flex flex-col max-h-[90vh]">
              <div className="px-6 py-4 border-b border-[#E8CFC3] bg-gradient-to-r from-[#FDF4F0] to-[#FAF8F6] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-[#9A3412] text-white flex items-center justify-center shadow-2xs">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-[#1E1B18]">
                        AI Underwriting Summary
                      </h3>
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${postureBadgeClass}`}
                      >
                        {postureLabel}
                      </span>
                    </div>
                    <div className="text-[11px] text-stone-500 mt-0.5">
                      {activeCase.id} · {activeCase.insuredName} · Risk Fit Score:{' '}
                      <strong className="text-[#9A3412]">{confidenceScore}/100</strong>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAiSummaryModalOpen(false)}
                  className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 overflow-y-auto space-y-4 text-xs">
                <div className="p-4 rounded-xl bg-[#FAF8F6] border border-[#EAE4DE] leading-relaxed text-stone-700">
                  <span className="font-bold text-[#1E1B18]">
                    Executive Assessment ({activeCase.insuredName} · {activeCase.id}):{' '}
                  </span>
                  {activeCase.transactionType === 'RWL' ? 'Renewal' : 'New business'}{' '}
                  {activeCase.product} submission placed via{' '}
                  <strong className="text-[#1E1B18]">{activeCase.broker.agency}</strong> in{' '}
                  <strong className="text-[#1E1B18]">{activeCase.insured.proposedState}</strong>{' '}
                  covering{' '}
                  <strong className="text-[#1E1B18]">
                    {formatCurrency(activeCase.insured.tiv)}
                  </strong>{' '}
                  TIV at an indicated premium of{' '}
                  <strong className="text-[#9A3412]">
                    {formatCurrency(activeCase.rating.totalPremium)}
                  </strong>
                  . Account demonstrates {activeCase.insured.yearsInBusiness} years of operational
                  stability ({activeCase.insured.naics.split(' - ')[0]}) with a{' '}
                  <strong className="text-[#1E1B18]">{activeCase.insured.lossRatio}%</strong>{' '}
                  5-year loss ratio.{' '}
                  {tivExceeds || lrExceeds || premExceeds
                    ? `Because exposure/authority metrics exceed ${activeOwner.name}'s ±${activeOwner.userGuardrailPct}% guardrail envelope, senior underwriter concurrence is recommended alongside binding subjectivities.`
                    : `Risk sits cleanly within ${activeOwner.name}'s L${activeOwner.level} underwriting authority (±${activeOwner.userGuardrailPct}% guardrail) and is positioned to advance to Pricing.`}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="p-3 rounded-xl bg-white border border-[#EAE4DE]">
                    <div className="text-[10px] font-semibold uppercase text-stone-400">
                      Exposure & TIV
                    </div>
                    <div className="font-bold text-[#1E1B18] mt-0.5">
                      {formatCurrency(activeCase.insured.tiv)}
                    </div>
                    <div className="text-[10px] text-stone-500">
                      {activeCase.insured.locations} loc ·{' '}
                      {tivExceeds ? 'Over L1 Cap' : 'Within Cap'}
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-white border border-[#EAE4DE]">
                    <div className="text-[10px] font-semibold uppercase text-stone-400">
                      5-Yr Loss Posture
                    </div>
                    <div className="font-bold text-[#9A3412] mt-0.5">
                      {activeCase.insured.lossRatio}% LR ({formatCurrency(total5YrLoss)})
                    </div>
                    <div className="text-[10px] text-stone-500">0 open · Appetite max 80%</div>
                  </div>

                  <div className="p-3 rounded-xl bg-white border border-[#EAE4DE]">
                    <div className="text-[10px] font-semibold uppercase text-stone-400">
                      Fleet & CSA Safety
                    </div>
                    <div className="font-bold text-[#1E1B18] mt-0.5">Satisfactory · 0 Alerts</div>
                    <div className="text-[10px] text-stone-500">
                      {powerUnits} units · {driverCount} drivers · ELD/Cam
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-white border border-[#EAE4DE]">
                    <div className="text-[10px] font-semibold uppercase text-stone-400">
                      Appetite & Rules
                    </div>
                    <div className="font-bold text-emerald-700 mt-0.5">7/7 Appetite Pass</div>
                    <div className="text-[10px] text-stone-500">
                      Owner Cap: ±{activeOwner.userGuardrailPct}% GR
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl bg-white border border-[#EAE4DE] space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Key Underwriting Strengths</span>
                    </div>
                    <ul className="space-y-1.5 text-stone-600 list-disc pl-4">
                      {strengths.map((s, idx) => (
                        <li key={idx}>{s}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-3.5 rounded-xl bg-white border border-[#EAE4DE] space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-amber-900 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                      <span>Watch-Outs & Recommended Action</span>
                    </div>
                    <ul className="space-y-1.5 text-stone-600 list-disc pl-4">
                      {watchouts.map((w, idx) => (
                        <li key={idx}>{w}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              <div className="px-6 py-3.5 border-t border-[#EAE4DE] bg-[#FAF8F6] flex items-center justify-between text-xs">
                <span className="text-[11px] text-stone-500">
                  Synthesized across Intake, Triage, Fleet/CSA, Loss Run & Guardrail Rules
                </span>
                <button
                  type="button"
                  onClick={() => setAiSummaryModalOpen(false)}
                  className="px-4 py-1.5 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white font-semibold"
                >
                  Close Summary
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ====================================================================
          STEP DECISION GATE MODAL (APPROVE OR DECLINE WITH REMARKS)
      ==================================================================== */}
      {stepDecisionModal.open && activeCase && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[1px] p-4">
          <div className="bg-white rounded-2xl border border-[#EAE4DE] shadow-2xl max-w-md w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-[#EAE4DE] flex items-center justify-between bg-[#FAF8F6]">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#9A3412]">
                  Stage Gate Review · {activeCase.id}
                </span>
                <h3 className="text-base font-bold text-[#1E1B18] mt-0.5">
                  Complete {STEPPER_STEPS[activeCase.stepperIndex - 1]?.label} Step
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setStepDecisionModal((prev) => ({ ...prev, open: false }))}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setStepDecisionModal((prev) => ({ ...prev, action: 'approve' }))}
                  className={`p-3 rounded-xl border text-left transition ${
                    stepDecisionModal.action === 'approve'
                      ? 'bg-emerald-50/70 border-emerald-500 text-emerald-950 font-semibold'
                      : 'bg-white border-[#EAE4DE] text-stone-600'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-bold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Approve & Advance</span>
                  </div>
                  <div className="text-[11px] opacity-80 mt-0.5">
                    Proceed to {STEPPER_STEPS[stepDecisionModal.targetStep - 1]?.label}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setStepDecisionModal((prev) => ({ ...prev, action: 'decline' }))}
                  className={`p-3 rounded-xl border text-left transition ${
                    stepDecisionModal.action === 'decline'
                      ? 'bg-rose-50/70 border-rose-500 text-rose-950 font-semibold'
                      : 'bg-white border-[#EAE4DE] text-stone-600'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-bold">
                    <Ban className="w-4 h-4 text-rose-600" />
                    <span>Decline Submission</span>
                  </div>
                  <div className="text-[11px] opacity-80 mt-0.5">
                    Close & move to Decline Center
                  </div>
                </button>
              </div>

              {stepDecisionModal.action === 'decline' && (
                <div className="space-y-3 p-4 rounded-xl bg-rose-50/40 border border-rose-200">
                  <div>
                    <label className="block font-semibold text-stone-700 mb-1">
                      Decline Status *
                    </label>
                    <select
                      value={stepDecisionModal.declineStatus}
                      onChange={(e) =>
                        setStepDecisionModal((prev) => ({ ...prev, declineStatus: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[#DCD4CC] bg-white"
                    >
                      {DECLINE_STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-stone-700 mb-1">
                      Reason Category *
                    </label>
                    <input
                      type="text"
                      value={stepDecisionModal.declineReason}
                      onChange={(e) =>
                        setStepDecisionModal((prev) => ({ ...prev, declineReason: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[#DCD4CC] bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-stone-700 mb-1">
                      Underwriter Decline Remarks *
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Enter mandatory remarks explaining why this submission is being declined..."
                      value={stepDecisionModal.remarks}
                      onChange={(e) =>
                        setStepDecisionModal((prev) => ({ ...prev, remarks: e.target.value }))
                      }
                      className="w-full p-2.5 rounded-lg border border-[#DCD4CC] bg-white"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 py-3.5 border-t border-[#EAE4DE] bg-[#FAF8F6] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setStepDecisionModal((prev) => ({ ...prev, open: false }))}
                className="px-4 py-1.5 rounded-lg border border-[#DCD4CC] bg-white text-xs font-semibold text-stone-700"
              >
                Cancel
              </button>
              {stepDecisionModal.action === 'approve' ? (
                <button
                  type="button"
                  onClick={() => {
                    updateCase(activeCase.id, (c) => ({
                      ...c,
                      stepperIndex: stepDecisionModal.targetStep
                    }));
                    setStepDecisionModal((prev) => ({ ...prev, open: false }));
                  }}
                  className="px-4 py-1.5 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white text-xs font-semibold"
                >
                  Confirm & Proceed →
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (!stepDecisionModal.remarks.trim()) {
                      showToast('Please enter decline remarks before declining.', 'error');
                      return;
                    }
                    const currentStepName =
                      STEPPER_STEPS[activeCase.stepperIndex - 1]?.label || 'Workbench';
                    const declinedRecord = {
                      id: activeCase.id,
                      submissionId: activeCase.submissionId,
                      insuredName: activeCase.insuredName,
                      brokerAgency: activeCase.broker.agency,
                      producerName: activeCase.broker.producerName,
                      lineName: activeCase.lineName,
                      lineCode: activeCase.lineCode,
                      proposedState: activeCase.insured.proposedState,
                      tiv: activeCase.insured.tiv,
                      indicatedPremium: activeCase.premiumDisplay,
                      declinedAtStep: currentStepName,
                      declineStatus: stepDecisionModal.declineStatus,
                      declineReason: stepDecisionModal.declineReason,
                      remarks: stepDecisionModal.remarks.trim(),
                      declinedBy: getUw(activeCase.ownerId).name,
                      declinedDate: 'Just now',
                      referredCarrier: null
                    };
                    setDeclinedCases((prev) => [declinedRecord, ...prev]);
                    setCases((prev) => prev.filter((c) => c.id !== activeCase.id));
                    setStepDecisionModal((prev) => ({ ...prev, open: false }));
                    setDrawerOpen(false);
                    setMainView('declined');
                    showToast(`Case ${activeCase.id} declined and logged in Decline Center.`);
                  }}
                  className="px-4 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold"
                >
                  Confirm Decline
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          PARTNER CARRIER REFERRAL MODAL (DECLINE CENTER -> NOT IN APPETITE)
      ==================================================================== */}
      {carrierReferModal.open && carrierReferModal.declinedCase && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[1px] p-4">
          <div className="bg-white rounded-2xl border border-[#EAE4DE] shadow-2xl max-w-md w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-[#EAE4DE] flex items-center justify-between bg-[#FAF8F6]">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#9A3412]">
                  Out-of-Appetite Carrier Referral
                </span>
                <h3 className="text-base font-bold text-[#1E1B18] mt-0.5">
                  Refer {carrierReferModal.declinedCase.id} to Partner Carrier
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCarrierReferModal((prev) => ({ ...prev, open: false }))}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-stone-700 mb-1">
                  Select Target Partner Carrier *
                </label>
                <select
                  value={carrierReferModal.selectedCarrier}
                  onChange={(e) =>
                    setCarrierReferModal((prev) => ({ ...prev, selectedCarrier: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#DCD4CC] bg-[#FAF8F6]"
                >
                  {PARTNER_CARRIERS.map((carrier) => (
                    <option key={carrier} value={carrier}>
                      {carrier}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-stone-700 mb-1">
                  Referral Handoff Notes
                </label>
                <textarea
                  rows={3}
                  placeholder="Optional placement notes for the receiving carrier..."
                  value={carrierReferModal.referralNotes}
                  onChange={(e) =>
                    setCarrierReferModal((prev) => ({ ...prev, referralNotes: e.target.value }))
                  }
                  className="w-full p-2.5 rounded-lg border border-[#DCD4CC] bg-[#FAF8F6]"
                />
              </div>
            </div>

            <div className="px-6 py-3.5 border-t border-[#EAE4DE] bg-[#FAF8F6] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCarrierReferModal((prev) => ({ ...prev, open: false }))}
                className="px-4 py-1.5 rounded-lg border border-[#DCD4CC] bg-white text-xs font-semibold text-stone-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = carrierReferModal.declinedCase;
                  setDeclinedCases((prev) =>
                    prev.map((item) =>
                      item.id === target.id
                        ? { ...item, referredCarrier: carrierReferModal.selectedCarrier }
                        : item
                    )
                  );
                  setCarrierReferModal((prev) => ({ ...prev, open: false }));
                  showToast(`Case ${target.id} referred to ${carrierReferModal.selectedCarrier}.`);
                }}
                className="px-4 py-1.5 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white text-xs font-semibold"
              >
                Refer Submission →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          SENIOR UNDERWRITER GUARDRAIL ESCALATION MODAL
      ==================================================================== */}
      {guardrailEscalateModal.open && activeCase && (() => {
        const activeOwner = getUw(activeCase.ownerId);
        const seniorCandidates = underwriters.filter((u) => u.level > activeOwner.level);
        const availableSeniors =
          seniorCandidates.length > 0
            ? seniorCandidates
            : underwriters.filter((u) => u.id !== activeOwner.id);

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[1px] p-4">
            <div className="bg-white rounded-2xl border border-[#EAE4DE] shadow-2xl max-w-md w-full overflow-hidden">
              <div className="px-6 py-4 border-b border-[#EAE4DE] flex items-center justify-between bg-[#FAF8F6]">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#9A3412]">
                    Guardrail Authority Escalation
                  </span>
                  <h3 className="text-base font-bold text-[#1E1B18] mt-0.5">
                    Escalate {activeCase.id} to Senior Underwriter
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setGuardrailEscalateModal((prev) => ({ ...prev, open: false }))}
                  className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 space-y-4 text-xs">
                <div className="p-3 rounded-xl bg-[#FDF4F0] border border-[#E8CFC3] text-[#9A3412]">
                  <strong>Triggered Rule(s):</strong>{' '}
                  {guardrailEscalateModal.failedRulesSummary || 'Guardrail tolerance exceeded'}
                </div>

                <div>
                  <label className="block font-semibold text-stone-700 mb-1">
                    Select Senior Underwriter *
                  </label>
                  <select
                    value={guardrailEscalateModal.targetUwId}
                    onChange={(e) =>
                      setGuardrailEscalateModal((prev) => ({ ...prev, targetUwId: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#DCD4CC] bg-[#FAF8F6]"
                  >
                    {availableSeniors.map((uw) => (
                      <option key={uw.id} value={uw.id}>
                        {uw.name} — {uw.designation} (Guardrail ±{uw.userGuardrailPct}% · Prem{' '}
                        {formatCurrency(uw.premiumLimit)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-stone-700 mb-1">
                    Escalation Remarks *
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Provide underwriting rationale and guardrail variance justification..."
                    value={guardrailEscalateModal.remarks}
                    onChange={(e) =>
                      setGuardrailEscalateModal((prev) => ({ ...prev, remarks: e.target.value }))
                    }
                    className="w-full p-2.5 rounded-lg border border-[#DCD4CC] bg-[#FAF8F6]"
                  />
                </div>
              </div>

              <div className="px-6 py-3.5 border-t border-[#EAE4DE] bg-[#FAF8F6] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setGuardrailEscalateModal((prev) => ({ ...prev, open: false }))}
                  className="px-4 py-1.5 rounded-lg border border-[#DCD4CC] bg-white text-xs font-semibold text-stone-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!guardrailEscalateModal.remarks.trim()) {
                      showToast('Please enter escalation remarks before proceeding.', 'error');
                      return;
                    }
                    const targetUw = getUw(guardrailEscalateModal.targetUwId);
                    const newHop = {
                      id: `REF-GR-${Date.now()}`,
                      type: 'Guardrail referral',
                      fromId: activeOwner.id,
                      toId: targetUw.id,
                      reason: `${guardrailEscalateModal.failedRulesSummary || 'Guardrail limit exceeded'} — Remarks: ${guardrailEscalateModal.remarks.trim()}`,
                      timestamp: 'Just now'
                    };

                    updateCase(activeCase.id, (c) => ({
                      ...c,
                      ownerId: targetUw.id,
                      stageLabel: `Escalated · ${targetUw.name}`,
                      referralTrail: [...c.referralTrail, newHop]
                    }));

                    setGuardrailEscalateModal((prev) => ({ ...prev, open: false }));
                    setDrawerOpen(false);
                    showToast(
                      `Case ${activeCase.id} escalated and assigned to ${targetUw.name} (${targetUw.designation}).`
                    );
                  }}
                  className="px-4 py-1.5 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span>Proceed & Assign</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ====================================================================
          EDIT UNDERWRITER USER & GUARDRAIL MODAL
      ==================================================================== */}
      {editingUserModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[1px] p-4">
          <div className="bg-white rounded-2xl border border-[#EAE4DE] shadow-2xl max-w-lg w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-[#EAE4DE] flex items-center justify-between bg-[#FAF8F6]">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#9A3412]">
                  User Authority & Guardrail Configuration
                </span>
                <h3 className="text-base font-bold text-[#1E1B18] mt-0.5">
                  Edit {editingUserModal.name} ({editingUserModal.id})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingUserModal(null)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    value={editingUserModal.name}
                    onChange={(e) =>
                      setEditingUserModal((prev) => ({ ...prev, name: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#DCD4CC] bg-[#FAF8F6]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Designation</label>
                  <input
                    type="text"
                    value={editingUserModal.designation}
                    onChange={(e) =>
                      setEditingUserModal((prev) => ({ ...prev, designation: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#DCD4CC] bg-[#FAF8F6]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-stone-700 mb-1">
                  Assigned Lines of Business (Multi-Select)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {ALL_LOBS.map((lob) => {
                    const active = editingUserModal.lobs.includes(lob);
                    return (
                      <button
                        key={lob}
                        type="button"
                        onClick={() =>
                          setEditingUserModal((prev) => ({
                            ...prev,
                            lobs: active
                              ? prev.lobs.filter((l) => l !== lob)
                              : [...prev.lobs, lob]
                          }))
                        }
                        className={`px-3 py-1.5 rounded-lg font-bold transition ${
                          active
                            ? 'bg-[#9A3412] text-white'
                            : 'bg-[#F3EFEA] text-stone-600 hover:bg-stone-200'
                        }`}
                      >
                        {lob}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-stone-700 mb-1">
                  Specialties (comma-separated)
                </label>
                <input
                  type="text"
                  value={editingUserModal.specialtiesText}
                  onChange={(e) =>
                    setEditingUserModal((prev) => ({ ...prev, specialtiesText: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#DCD4CC] bg-[#FAF8F6]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">
                    User Guardrail Cap (±%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={editingUserModal.userGuardrailPct}
                    onChange={(e) =>
                      setEditingUserModal((prev) => ({
                        ...prev,
                        userGuardrailPct: Number(e.target.value) || 0
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#DCD4CC] bg-[#FDF4F0] font-bold text-[#9A3412]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">
                    Max TIV Limit ($)
                  </label>
                  <input
                    type="number"
                    value={editingUserModal.guardrailLimits.maxTiv}
                    onChange={(e) =>
                      setEditingUserModal((prev) => ({
                        ...prev,
                        guardrailLimits: {
                          ...prev.guardrailLimits,
                          maxTiv: Number(e.target.value) || 0
                        }
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#DCD4CC] bg-[#FAF8F6]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">
                    Premium Limit ($)
                  </label>
                  <input
                    type="number"
                    value={editingUserModal.premiumLimit}
                    onChange={(e) =>
                      setEditingUserModal((prev) => ({
                        ...prev,
                        premiumLimit: Number(e.target.value) || 0
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#DCD4CC] bg-[#FAF8F6]"
                  />
                </div>
              </div>
            </div>

            <div className="px-6 py-3.5 border-t border-[#EAE4DE] bg-[#FAF8F6] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingUserModal(null)}
                className="px-4 py-1.5 rounded-lg border border-[#DCD4CC] bg-white text-xs font-semibold text-stone-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setUnderwriters((prev) =>
                    prev.map((u) =>
                      u.id === editingUserModal.id
                        ? {
                            ...editingUserModal,
                            lobs:
                              editingUserModal.lobs.length > 0 ? editingUserModal.lobs : ['CGL'],
                            specialties: editingUserModal.specialtiesText
                              .split(',')
                              .map((s) => s.trim())
                              .filter(Boolean)
                          }
                        : u
                    )
                  );
                  showToast(
                    `Saved authority & ${editingUserModal.userGuardrailPct}% guardrail cap for ${editingUserModal.name}.`
                  );
                  setEditingUserModal(null);
                }}
                className="px-4 py-1.5 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white text-xs font-semibold"
              >
                Save User Authority
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          ADD NEW UNDERWRITER USER MODAL
      ==================================================================== */}
      {newUserForm.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[1px] p-4">
          <div className="bg-white rounded-2xl border border-[#EAE4DE] shadow-2xl max-w-lg w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-[#EAE4DE] flex items-center justify-between bg-[#FAF8F6]">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#9A3412]">
                  New Underwriter Onboarding
                </span>
                <h3 className="text-base font-bold text-[#1E1B18] mt-0.5">
                  Add Underwriter User & Guardrail Level
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setNewUserForm((prev) => ({ ...prev, open: false }))}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Full Name *</label>
                  <input
                    type="text"
                    placeholder="e.g. Rohan Mehta"
                    value={newUserForm.name}
                    onChange={(e) =>
                      setNewUserForm((prev) => ({ ...prev, name: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#DCD4CC] bg-[#FAF8F6]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Level & Role</label>
                  <select
                    value={newUserForm.level}
                    onChange={(e) => {
                      const lvl = Number(e.target.value);
                      setNewUserForm((prev) => ({
                        ...prev,
                        level: lvl,
                        designation:
                          lvl === 1
                            ? 'Associate Underwriter'
                            : lvl === 2
                            ? 'Senior Underwriter'
                            : 'VP, Chief Underwriting Officer',
                        userGuardrailPct: lvl === 1 ? 7 : lvl === 2 ? 12 : 25
                      }));
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-[#DCD4CC] bg-[#FAF8F6]"
                  >
                    <option value={1}>Level 1 · Associate Underwriter</option>
                    <option value={2}>Level 2 · Senior Underwriter</option>
                    <option value={3}>Level 3 · VP / CUO</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-stone-700 mb-1">
                  Assign Multiple LOBs
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {ALL_LOBS.map((lob) => {
                    const active = newUserForm.lobs.includes(lob);
                    return (
                      <button
                        key={lob}
                        type="button"
                        onClick={() =>
                          setNewUserForm((prev) => ({
                            ...prev,
                            lobs: active
                              ? prev.lobs.filter((l) => l !== lob)
                              : [...prev.lobs, lob]
                          }))
                        }
                        className={`px-3 py-1.5 rounded-lg font-bold transition ${
                          active
                            ? 'bg-[#9A3412] text-white'
                            : 'bg-[#F3EFEA] text-stone-600'
                        }`}
                      >
                        {lob}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-stone-700 mb-1">
                  Specialties (comma-separated)
                </label>
                <input
                  type="text"
                  value={newUserForm.specialtiesText}
                  onChange={(e) =>
                    setNewUserForm((prev) => ({ ...prev, specialtiesText: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#DCD4CC] bg-[#FAF8F6]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">
                    User Guardrail Cap (±%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={newUserForm.userGuardrailPct}
                    onChange={(e) =>
                      setNewUserForm((prev) => ({
                        ...prev,
                        userGuardrailPct: Number(e.target.value) || 0
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#DCD4CC] bg-[#FDF4F0] font-bold text-[#9A3412]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">
                    Single Premium Limit ($)
                  </label>
                  <input
                    type="number"
                    value={newUserForm.premiumLimit}
                    onChange={(e) =>
                      setNewUserForm((prev) => ({
                        ...prev,
                        premiumLimit: Number(e.target.value) || 0
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#DCD4CC] bg-[#FAF8F6]"
                  />
                </div>
              </div>
            </div>

            <div className="px-6 py-3.5 border-t border-[#EAE4DE] bg-[#FAF8F6] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewUserForm((prev) => ({ ...prev, open: false }))}
                className="px-4 py-1.5 rounded-lg border border-[#DCD4CC] bg-white text-xs font-semibold text-stone-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!newUserForm.name.trim()) {
                    showToast('Please enter the underwriter name.', 'error');
                    return;
                  }
                  const newUwId = `UW-0${underwriters.length + 1}`;
                  const created = {
                    id: newUwId,
                    name: newUserForm.name.trim(),
                    designation: newUserForm.designation,
                    level: newUserForm.level,
                    lobs: newUserForm.lobs.length > 0 ? newUserForm.lobs : ['CGL'],
                    specialties: newUserForm.specialtiesText
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                    userGuardrailPct: newUserForm.userGuardrailPct,
                    guardrailLimits: {
                      maxTiv: newUserForm.maxTiv,
                      maxLossRatio: newUserForm.maxLossRatio,
                      maxYearsInBusinessMin: 2,
                      maxLocations: 10
                    },
                    premiumLimit: newUserForm.premiumLimit,
                    seniorId:
                      newUserForm.level === 1 ? 'UW-02' : newUserForm.level === 2 ? 'UW-03' : null
                  };
                  setUnderwriters((prev) => [...prev, created]);
                  setNewUserForm((prev) => ({ ...prev, open: false, name: '' }));
                  showToast(
                    `Added ${created.name} (${newUwId}) with ±${created.userGuardrailPct}% guardrail authority.`
                  );
                }}
                className="px-4 py-1.5 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white text-xs font-semibold"
              >
                Create User
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          BROKER PORTAL DOCUMENT PREVIEW MODAL
      ==================================================================== */}
      {selectedDocPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[1px] p-4">
          <div className="bg-white rounded-2xl border border-[#EAE4DE] shadow-2xl max-w-md w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-[#EAE4DE] flex items-center justify-between bg-[#FAF8F6]">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#9A3412]">
                  Broker Portal Document Viewer
                </span>
                <h3 className="text-sm font-bold text-[#1E1B18] mt-0.5">
                  {selectedDocPreview.label}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDocPreview(null)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div className="p-4 rounded-xl bg-[#FAF8F6] border border-[#EAE4DE] space-y-1.5">
                <div>
                  <strong>File Name:</strong> {selectedDocPreview.file}
                </div>
                <div>
                  <strong>Format & Size:</strong> {selectedDocPreview.type} · {selectedDocPreview.size}
                </div>
                <div>
                  <strong>Source:</strong> {selectedDocPreview.via}
                </div>
              </div>
              <p className="text-stone-500">
                Verified submission attachment attached to the underwriting envelope.
              </p>
            </div>
            <div className="px-6 py-3 border-t border-[#EAE4DE] bg-[#FAF8F6] flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedDocPreview(null)}
                className="px-4 py-1.5 rounded-lg bg-[#9A3412] text-white text-xs font-semibold"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}