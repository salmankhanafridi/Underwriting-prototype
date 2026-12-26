// Rating Engine API.
// Set VITE_RATING_ENGINE_URL (in .env.local) to call a real engine. Without it, a mock reply is returned.
//
// Request:  POST <url>  body = CaseSummary (JSON)
// Response: RatingQuote (JSON), without `source`

export type CaseSummary = ReturnType<typeof buildCaseSummary>;

export type RatingQuote = {
  quoteNumber: string;
  generatedAt: string;
  validUntil: string;
  premium: {
    basePremium: number;
    creditDebit: number;
    surplusLinesTax: number;
    brokerCommission: number;
    totalPremium: number;
  };
  source: 'mock' | 'live';
};

const ENGINE_URL: string | undefined = (import.meta as any).env?.VITE_RATING_ENGINE_URL;

/** Everything the engine needs to rate a case. FEIN, driver birth dates and license numbers are left out. */
export function buildCaseSummary(c: any, owner: any, ruleResults: any[]) {
  const acord = c.acordDetails;
  return {
    caseId: c.id,
    submissionId: c.submissionId,
    transactionType: c.transactionType,
    lineCode: c.lineCode,
    lineName: c.lineName,
    product: c.product,
    carrier: c.carrier,
    insured: {
      name: c.insured.name,
      address: c.insured.address,
      naics: c.insured.naics,
      state: c.insured.proposedState,
      effectiveDate: c.insured.effectiveDate,
      policyLimit: c.insured.policyLimit,
      totalInsuredValue: c.insured.tiv,
      lossRatio: c.insured.lossRatio,
      yearsInBusiness: c.insured.yearsInBusiness,
      locations: c.insured.locations,
    },
    brokerAgency: c.broker.agency,
    operations: acord?.form127 ?? null,
    cargo: acord?.cargo ?? null,
    vehicles: (acord?.vehicles ?? []).map((v: any) => ({
      year: v.year,
      make: v.make,
      model: v.model,
      vehicleType: v.vehicleType,
      statedAmount: v.statedAmount,
    })),
    drivers: (acord?.drivers ?? []).map((d: any) => ({
      yearsOfExperience: d.yearsOfExperience,
      licenseState: d.licenseState,
      status: d.driverStatus,
    })),
    eligibilityStatus: c.eligibility.overallStatus,
    triage: (c.triage ?? []).map((t: any) => ({ field: t.field, status: t.status, material: t.material })),
    ruleResults,
    quoteConditions: c.quoteConditions.map((q: any) => ({
      type: q.type || 'Pre-Bind',
      text: q.text,
      status: q.status,
      dueDate: q.dueDate,
    })),
    underwriter: { id: owner.id, name: owner.name, level: owner.level },
    currentRating: {
      basePremium: c.rating.basePremium,
      creditDebit: c.rating.creditDebit,
      surplusLinesTax: c.rating.surplusLinesTax,
      brokerCommission: c.rating.brokerCommission,
      totalPremium: c.rating.totalPremium,
    },
  };
}

/** Mock engine: waits 3 seconds and echoes the premium already on the case. */
async function mockRating(summary: CaseSummary): Promise<RatingQuote> {
  await new Promise((resolve) => setTimeout(resolve, 3000));
  const now = new Date();
  const validUntil = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  return {
    quoteNumber: `Q-${summary.caseId}-${String(now.getTime()).slice(-5)}`,
    generatedAt: now.toISOString(),
    validUntil: validUntil.toISOString(),
    premium: { ...summary.currentRating },
    source: 'mock',
  };
}

export async function requestRating(summary: CaseSummary): Promise<RatingQuote> {
  if (!ENGINE_URL) return mockRating(summary);

  const response = await fetch(ENGINE_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(summary),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`Rating Engine returned HTTP ${response.status}`);

  const data = await response.json();
  const fields = ['basePremium', 'creditDebit', 'surplusLinesTax', 'brokerCommission', 'totalPremium'];
  if (!data?.quoteNumber || !fields.every((f) => Number.isFinite(data.premium?.[f]))) {
    throw new Error('Rating Engine reply is missing the quote number or premium fields');
  }
  return { ...data, source: 'live' };
}
