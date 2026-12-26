// AI web review: simulated web-source findings per case. No network calls.
export const DECLINE_CLAIMS_THRESHOLD = 4;

export type Indicator = {
  id: string;
  kind: 'good' | 'bad';
  title: string;
  detail: string;
  source: string;
  sourceUrl: string;
  date: string;
  claimWeight: number;
};

export type WebReviewResult = {
  scannedAt: string;
  sources: string[];
  indicators: Indicator[];
  estimatedClaims: number;
  risk: 'Low' | 'Moderate' | 'High';
  reasoning: string;
  override?: { reason: string; by: string; at: string };
};

type Findings = { sources: string[]; indicators: Indicator[] };

const ind = (id: string, kind: 'good' | 'bad', title: string, detail: string, source: string, sourceUrl: string, date: string, claimWeight = 0): Indicator =>
  ({ id, kind, title, detail, source, sourceUrl, date, claimWeight });

const SIMULATED_FINDINGS: Record<string, Findings> = {
  'UW-2849': {
    sources: ['FMCSA SAFER', 'Google reviews', 'Dallas County court records', 'Local news'],
    indicators: [
      ind('g1', 'good', 'Satisfactory FMCSA safety rating', 'Rated Satisfactory at the last compliance review; no out-of-service orders in 24 months.', 'FMCSA SAFER', 'https://safer.fmcsa.dot.gov', '2026-09-14'),
      ind('g2', 'good', '4.6 average from 38 customer reviews', 'Shippers cite on-time delivery and driver professionalism; no cargo-loss complaints.', 'Google reviews', 'https://www.google.com/maps', '2026-11-30'),
      ind('g3', 'good', 'No civil suits in Dallas County', 'Search of civil dockets returned no negligence or cargo claims against the entity.', 'Dallas County court records', 'https://www.dallascounty.org/government/courts', '2026-12-02'),
      ind('b1', 'bad', 'Roadside inspection violation', 'Brake adjustment violation on one tractor during a Texas DPS inspection; cleared on the spot.', 'FMCSA SAFER', 'https://safer.fmcsa.dot.gov', '2025-08-21', 1)
    ]
  },
  'UW-2852': {
    sources: ['Google reviews', 'Healthgrades', 'Dental Board of California', 'San Diego Superior Court'],
    indicators: [
      ind('g1', 'good', 'Licences in good standing', 'All practising dentists hold active California licences with no board actions.', 'Dental Board of California', 'https://www.dbc.ca.gov', '2026-10-05'),
      ind('g2', 'good', '4.4 average across 3 offices', 'Reviews are mostly positive about chair-side manner and scheduling.', 'Google reviews', 'https://www.google.com/maps', '2026-12-01'),
      ind('b1', 'bad', 'Patient complaint over a failed implant', 'Public review alleges implant failure and a refund dispute at the La Jolla office.', 'Healthgrades', 'https://www.healthgrades.com', '2026-05-18', 1),
      ind('b2', 'bad', 'Billing dispute filed in small claims', 'Patient filed a $6,800 small claims case over a treatment plan; settled.', 'San Diego Superior Court', 'https://www.sdcourt.ca.gov', '2025-11-09', 1)
    ]
  },
  'UW-2861': {
    sources: ['FMCSA SAFER', 'Google reviews', 'Texas court records', 'Local news'],
    indicators: [
      ind('g1', 'good', 'Satisfactory FMCSA safety rating', 'Satisfactory at the last review; vehicle out-of-service rate below the national average.', 'FMCSA SAFER', 'https://safer.fmcsa.dot.gov', '2026-08-19'),
      ind('g2', 'good', '4.5 average from 61 customer reviews', 'Shippers cite reliable lanes and responsive dispatch.', 'Google reviews', 'https://www.google.com/maps', '2026-11-21'),
      ind('b1', 'bad', 'Minor cargo claim reported by a shipper', 'Pallet damage dispute resolved with a credit; no litigation.', 'Local news', 'https://www.dallasnews.com', '2025-10-08', 1)
    ]
  },
  'UW-2862': {
    sources: ['FMCSA SAFER', 'Google reviews', 'Harris County court records', 'Local news'],
    indicators: [
      ind('g1', 'good', 'Satisfactory FMCSA safety rating', 'No out-of-service orders in 24 months; reefer units serviced on a 90-day cycle.', 'FMCSA SAFER', 'https://safer.fmcsa.dot.gov', '2026-07-30'),
      ind('b1', 'bad', 'Spoiled load dispute with a grocery distributor', 'Distributor alleges temperature excursion on a produce load; claim paid by the prior carrier.', 'Harris County court records', 'https://www.hcdistrictclerk.com', '2025-12-04', 1),
      ind('b2', 'bad', 'Reefer breakdown delays on I-10', 'Two news reports of stalled refrigerated trailers delaying deliveries.', 'Local news', 'https://www.houstonchronicle.com', '2026-05-27', 1)
    ]
  },
  'UW-2857': {
    sources: ['FMCSA SAFER', 'Tarrant County court records', 'Local news', 'Google reviews', 'Trucking industry forums'],
    indicators: [
      ind('b1', 'bad', 'Conditional FMCSA safety rating', 'Conditional rating after a compliance review citing hours-of-service falsification and driver qualification gaps.', 'FMCSA SAFER', 'https://safer.fmcsa.dot.gov', '2026-04-09', 1),
      ind('b2', 'bad', 'Rear-end collision with injuries on I-35W', 'Tractor-trailer crash near Fort Worth sent two drivers to hospital; carrier named in coverage.', 'Local news', 'https://www.star-telegram.com', '2026-02-17', 1),
      ind('b3', 'bad', 'Wrongful death suit', 'Estate of a motorist sued the carrier and driver; filed in Tarrant County district court.', 'Tarrant County court records', 'https://www.tarrantcountytx.gov/en/district-clerk.html', '2026-06-03', 1),
      ind('b4', 'bad', 'Cargo claims from shippers', 'Three shippers report unpaid cargo damage claims on forum threads in the past year.', 'Trucking industry forums', 'https://www.truckersreport.com', '2026-09-22', 1),
      ind('g1', 'good', 'Active interstate authority', 'USDOT and MC authority active with required filings on record.', 'FMCSA SAFER', 'https://safer.fmcsa.dot.gov', '2026-11-03')
    ]
  }
};

export const estimateClaims = (indicators: Indicator[]): number =>
  Math.max(0, Math.round(indicators.filter((i) => i.kind === 'bad').reduce((sum, i) => sum + i.claimWeight, 0)));

export const riskLevel = (estimatedClaims: number): 'Low' | 'Moderate' | 'High' =>
  estimatedClaims >= DECLINE_CLAIMS_THRESHOLD ? 'High' : estimatedClaims >= 2 ? 'Moderate' : 'Low';

export const shouldDecline = (r: WebReviewResult): boolean =>
  r.estimatedClaims >= DECLINE_CLAIMS_THRESHOLD && !r.override;

export const applyOverride = (r: WebReviewResult, reason: string, by: string, at: string): WebReviewResult => {
  if (!reason.trim()) throw new Error('An override reason is required.');
  return { ...r, override: { reason: reason.trim(), by, at } };
};

export const runWebReview = (caseId: string, insuredName: string, now: string): WebReviewResult => {
  const found = SIMULATED_FINDINGS[caseId];
  if (!found) {
    return {
      scannedAt: now,
      sources: ['Google reviews', 'Court records', 'Local news'],
      indicators: [],
      estimatedClaims: 0,
      risk: 'Low',
      reasoning: `No adverse indicators found for ${insuredName}.`
    };
  }
  const estimatedClaims = estimateClaims(found.indicators);
  const badTitles = found.indicators.filter((i) => i.kind === 'bad').map((i) => i.title.toLowerCase());
  return {
    scannedAt: now,
    sources: found.sources,
    indicators: found.indicators,
    estimatedClaims,
    risk: riskLevel(estimatedClaims),
    reasoning: badTitles.length
      ? `${insuredName}: ${badTitles.join('; ')}. Together these point to about ${estimatedClaims} claim${estimatedClaims === 1 ? '' : 's'} over the policy term.`
      : `No adverse indicators found for ${insuredName}.`
  };
};

export const declineEmailDraft = (insuredName: string, producerName: string, r: WebReviewResult): string => {
  const first = producerName.split(' ')[0];
  const findings = r.indicators.filter((i) => i.kind === 'bad').map((i) => `- ${i.title} (${i.source}, ${i.date})`).join('\n');
  return `Hi ${first},\n\nThank you for submitting ${insuredName}. After our review of publicly available information, we estimate ${r.estimatedClaims} claims over the policy term, which is above what we can write, so we are unable to offer terms.\n\nWhat drove the decision:\n${findings}\n\nIf you have information that changes this picture, such as corrective action or updated loss runs, send it over and we will take another look.\n\nRegards`;
};
