// ============================================================================
// MY DASHBOARD DATA · people who can view the dashboard, in-force renewal book,
// and referrals already in flight when the demo starts.
// ============================================================================

export type Viewer = { id: string; name: string; role: 'Junior' | 'Senior' | 'Carrier'; title: string; organisation: string };

export const VIEWERS: Viewer[] = [
  { id: 'UW-01', name: 'Elena Rostova', role: 'Junior', title: 'Associate Underwriter', organisation: 'Ridgeline Specialty Underwriters' },
  { id: 'UW-02', name: 'Marcus Vance', role: 'Senior', title: 'Senior Underwriter', organisation: 'Ridgeline Specialty Underwriters' },
  { id: 'CAR-GB-01', name: 'Daniel Okafor', role: 'Carrier', title: 'Carrier Underwriter', organisation: 'Granite Bay Insurance Company' }
];

/** Working targets used to decide when something becomes a to-do. */
export const TARGETS = {
  intakeHours: 4,
  brokerFollowUpDays: 2,
  quoteResponseDays: 5,
  quoteValidityDays: 30,
  renewalStartDays: 90
};

/** Quotes sent and not yet answered when the demo starts (cases created here add their own). */
export const QUOTES_OUT: { id: string; ownerId: string; insured: string; line: string; agency: string; producer: string; email: string; premium: number; sentOn: string; validUntil: string }[] = [
  { id: 'QO-1', ownerId: 'UW-01', insured: 'Cedar Hollow Veterinary Group', line: 'Package · GL + Property', agency: 'Hub International', producer: 'Sophia Alvarez', email: 'salvarez@hub.example.com', premium: 18400, sentOn: '2026-11-30', validUntil: '2026-12-30' },
  { id: 'QO-2', ownerId: 'UW-01', insured: 'Redstone Roofing Contractors', line: 'General liability', agency: 'Lockton Companies', producer: 'Hannah Abbott', email: 'habbott@lockton.example.com', premium: 41200, sentOn: '2026-12-04', validUntil: '2027-01-03' },
  { id: 'QO-3', ownerId: 'UW-01', insured: 'Magnolia Senior Living LLC', line: 'Commercial property', agency: 'Aon Risk Solutions', producer: 'David Thorne', email: 'david.thorne@aon.example.com', premium: 76800, sentOn: '2026-11-12', validUntil: '2026-12-11' },
  { id: 'QO-4', ownerId: 'UW-02', insured: 'Delta Freight Brokers Inc.', line: 'Commercial auto', agency: 'Brown & Brown', producer: 'Rachel Kim', email: 'rkim@bbrown.example.com', premium: 138000, sentOn: '2026-12-02', validUntil: '2027-01-01' }
];

/** Mid-term change requests on in-force policies. They are worked like submissions, kept apart from new business. */
export const ENDORSEMENTS: { id: string; ownerId: string; insured: string; policyNumber: string; line: string; agency: string; producer: string; email: string; change: string; effective: string; respondBy: string; premiumChange: number; status: 'New' | 'Information requested' | 'Quoted' }[] = [
  { id: 'EN-1', ownerId: 'UW-01', insured: 'Bayou Cold Storage LLC', policyNumber: 'NSM-PRP-2026-31207', line: 'Commercial property', agency: 'Lockton Companies', producer: 'Hannah Abbott', email: 'habbott@lockton.example.com', change: 'Add a second location at 4410 Harbor Rd, Lake Charles', effective: '2026-12-15', respondBy: '2026-12-10', premiumChange: 3850, status: 'New' },
  { id: 'EN-2', ownerId: 'UW-01', insured: 'Panhandle Grain Haulers Inc.', policyNumber: 'GBI-TX-CA-26-002914', line: 'Commercial auto', agency: 'Lone Star Commercial', producer: 'Marcus Lee', email: 'mlee@lonestarcommercial.com', change: 'Add two tractors and one driver, Marcus Dent', effective: '2026-12-12', respondBy: '2026-12-09', premiumChange: 11200, status: 'Information requested' },
  { id: 'EN-3', ownerId: 'UW-01', insured: 'Lakeshore Dental Group', policyNumber: 'NSM-PKG-2026-29554', line: 'Package · GL + Property', agency: 'Hub International', producer: 'Sophia Alvarez', email: 'salvarez@hub.example.com', change: 'Raise business personal property limit to $650,000', effective: '2027-01-01', respondBy: '2026-12-18', premiumChange: 1420, status: 'Quoted' },
  { id: 'EN-4', ownerId: 'UW-01', insured: 'Cypress Creek Apartments LP', policyNumber: 'NSM-PRP-2026-28870', line: 'Commercial property', agency: 'Aon Risk Solutions', producer: 'David Thorne', email: 'david.thorne@aon.example.com', change: 'Remove the sold building at 36 Cypress Ln', effective: '2026-12-31', respondBy: '2026-12-22', premiumChange: -6900, status: 'New' },
  { id: 'EN-5', ownerId: 'UW-02', insured: 'Gulfport Marine Fabricators', policyNumber: 'NSM-CGL-2026-31544', line: 'General liability', agency: 'Brown & Brown', producer: 'Rachel Kim', email: 'rkim@bbrown.example.com', change: 'Add additional insured: Gulf Coast Port Authority', effective: '2026-12-18', respondBy: '2026-12-14', premiumChange: 450, status: 'New' }
];

/** Results for the month before today's activity, with the targets a senior sets for each underwriter. */
export const MONTH_TO_DATE: Record<string, { quotes: number; bound: number; boundPremium: number; responseHours: number; target: { boundPremium: number; responseHours: number }; weekly: { quotes: number[]; bound: number[]; response: number[]; premium: number[] } }> = {
  'UW-01': { quotes: 14, bound: 5, boundPremium: 412000, responseHours: 3.2, target: { boundPremium: 600000, responseHours: 4 }, weekly: { quotes: [2, 4, 3, 5], bound: [1, 1, 2, 1], response: [3.8, 3.4, 3.1, 3.2], premium: [60000, 110000, 140000, 102000] } },
  'UW-02': { quotes: 9, bound: 4, boundPremium: 880000, responseHours: 2.6, target: { boundPremium: 1000000, responseHours: 4 }, weekly: { quotes: [1, 3, 2, 3], bound: [0, 1, 2, 1], response: [3.0, 2.8, 2.5, 2.6], premium: [150000, 260000, 330000, 140000] } }
};

/** In-force policies on each underwriter's book (not open cases in the queue). */
export type InForcePolicy = {
  id: string;
  ownerId: string;
  insured: string;
  line: string;
  carrier: string;
  policyNumber: string;
  expires: string; // ISO date
  premium: number;
  broker: string;
  brokerEmail: string;
  renewalSubmission: 'Not received' | 'Requested' | 'Received';
  flags: string[];
};

export const RENEWAL_BOOK: InForcePolicy[] = [
  { id: 'RN-1', ownerId: 'UW-01', insured: 'Bayou Cold Storage LLC', line: 'Commercial property', carrier: 'Northstar Mutual', policyNumber: 'NSM-PRP-2026-31207', expires: '2027-01-05', premium: 48200, broker: 'Hannah Abbott · Lockton Companies', brokerEmail: 'habbott@lockton.example.com', renewalSubmission: 'Not received', flags: ['1 claim since last term ($27,400 refrigeration loss)'] },
  { id: 'RN-2', ownerId: 'UW-01', insured: 'Trinity Valley Paving Co.', line: 'General liability', carrier: 'Northstar Mutual', policyNumber: 'NSM-CGL-2026-30881', expires: '2027-01-22', premium: 36900, broker: 'Claire Bennett · Marsh McLennan', brokerEmail: 'c.bennett@marsh.example.com', renewalSubmission: 'Received', flags: [] },
  { id: 'RN-3', ownerId: 'UW-01', insured: 'Panhandle Grain Haulers Inc.', line: 'Commercial auto', carrier: 'Granite Bay Insurance Company', policyNumber: 'GBI-TX-CA-26-002914', expires: '2027-02-10', premium: 71400, broker: 'Marcus Lee · Lone Star Commercial', brokerEmail: 'mlee@lonestarcommercial.com', renewalSubmission: 'Not received', flags: ['Loss ratio 58% on current term'] },
  { id: 'RN-4', ownerId: 'UW-01', insured: 'Lakeshore Dental Group', line: 'Package · GL + Property', carrier: 'Northstar Mutual', policyNumber: 'NSM-PKG-2026-29554', expires: '2027-02-28', premium: 22300, broker: 'Sophia Alvarez · Hub International', brokerEmail: 'salvarez@hub.example.com', renewalSubmission: 'Not received', flags: [] },
  { id: 'RN-5', ownerId: 'UW-01', insured: 'Cypress Creek Apartments LP', line: 'Commercial property', carrier: 'Northstar Mutual', policyNumber: 'NSM-PRP-2026-28870', expires: '2027-03-03', premium: 64800, broker: 'David Thorne · Aon Risk Solutions', brokerEmail: 'david.thorne@aon.example.com', renewalSubmission: 'Not received', flags: ['Roof 19 years old at renewal'] },
  { id: 'RN-6', ownerId: 'UW-02', insured: 'Gulfport Marine Fabricators', line: 'General liability', carrier: 'Northstar Mutual', policyNumber: 'NSM-CGL-2026-31544', expires: '2026-12-31', premium: 118500, broker: 'Rachel Kim · Brown & Brown', brokerEmail: 'rkim@bbrown.example.com', renewalSubmission: 'Received', flags: ['Renewal quote not yet issued'] },
  { id: 'RN-7', ownerId: 'UW-02', insured: 'High Plains Ag Supply', line: 'Commercial auto', carrier: 'Granite Bay Insurance Company', policyNumber: 'GBI-TX-CA-26-002201', expires: '2027-01-18', premium: 92600, broker: 'Liam Gallagher · Gallagher', brokerEmail: 'liam_g@ajg.example.com', renewalSubmission: 'Not received', flags: ['2 claims since last term'] },
  { id: 'RN-8', ownerId: 'UW-02', insured: 'Rio Vista Medical Plaza', line: 'Commercial property', carrier: 'Northstar Mutual', policyNumber: 'NSM-PRP-2026-30012', expires: '2027-02-21', premium: 133000, broker: 'Rachel Kim · Brown & Brown', brokerEmail: 'rkim@bbrown.example.com', renewalSubmission: 'Not received', flags: [] }
];

/** Referral raised from the queue before the demo starts: Elena sent Summit Ridge to Marcus this morning. */
export const SEEDED_REFERRALS: Record<string, { type: string; reason: string; fromId: string; toId: string; at: string; note: string }> = {
  'UW-2766': {
    type: 'Guardrail referral',
    reason: 'TIV $14,800,000 above Elena Rostova’s $5,000,000 guardrail',
    fromId: 'UW-01',
    toId: 'UW-02',
    at: '2026-12-08T09:40',
    note: 'Values up 18% after the 2026 appraisal. Loss ratio 19%, roof replaced 2015 on three of four buildings. Recommend renewing at current rate plus 6%.'
  }
};

/** Cases a senior assigned or referred down to an underwriter, with the note they left. */
export const ASSIGNED_BY_SENIOR: Record<string, { byId: string; note: string; at: string }> = {
  'UW-2833': { byId: 'UW-02', note: 'Gallagher is a key account for us. Please quote this one this week.', at: 'Dec 07, 2026' },
  'UW-2861': { byId: 'UW-02', note: 'New trucking account from Lone Star. Keep me posted on the driver records.', at: 'Dec 08, 2026' }
};

/** Who assigned each case to its underwriter. Cases not listed were assigned automatically from the queue. */
export const CASE_ASSIGNMENTS: Record<string, { byId: string; note?: string; at: string }> = {
  'UW-2861': { byId: 'UW-02', note: 'New trucking account from Lone Star. Keep me posted on the driver records.', at: '2026-12-08' },
  'UW-2833': { byId: 'UW-02', note: 'Gallagher is a key account for us. Please quote this one this week.', at: '2026-12-07' },
  'UW-2841': { byId: 'UW-03', note: 'Renewal for a long-standing Marsh account.', at: '2026-12-07' }
};

/** Requests already sent and not yet answered when the demo starts. */
export const OPEN_REQUESTS: { id: string; caseId: string; ownerId: string; owes: string; agency: string; email: string; what: string; sentOn: string }[] = [
  { id: 'FU-1', caseId: 'UW-2841', ownerId: 'UW-01', owes: 'Claire Bennett', agency: 'Marsh McLennan', email: 'c.bennett@marsh.example.com', what: 'Explanation of the 2025 completed-operations claim', sentOn: '2026-12-07' },
  { id: 'FU-2', caseId: 'UW-2833', ownerId: 'UW-01', owes: 'Liam Gallagher', agency: 'Gallagher', email: 'liam_g@ajg.example.com', what: 'Statement of values with 2027 replacement costs', sentOn: '2026-12-03' },
  { id: 'FU-3', caseId: 'UW-2838', ownerId: 'UW-01', owes: 'David Thorne', agency: 'Aon Risk Solutions', email: 'david.thorne@aon.example.com', what: 'Renewed Illinois producer licence', sentOn: '2026-12-05' }
];
