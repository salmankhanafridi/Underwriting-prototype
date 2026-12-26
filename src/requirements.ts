export type RequirementStage = 'Eligibility' | 'Risk Assessment' | 'Pre-Quote' | 'Pre-Bind' | 'Post-Bind';
export type RequirementGroup = 'Common' | 'COB' | 'Coverage' | 'Risk Object';
export type RequirementStatus = 'Mapped & Validated' | 'Missing' | 'Incomplete' | 'Conflicting' | 'Low Confidence' | 'Invalid' | 'Awaiting External Data' | 'Awaiting Broker' | 'Not Applicable';
type Validation = 'text' | 'state' | 'naics' | 'percentage' | 'currency';

export type RequirementSource = { label: string; value: string };
export type RequirementActivity = { at: string; actor: string; action: string; previousValue?: string; value?: string };
export type Requirement = {
  id: string;
  name: string;
  group: RequirementGroup;
  context: string;
  stage: RequirementStage;
  mandatory: boolean;
  validation: Validation;
  value: string;
  status: RequirementStatus;
  sources: RequirementSource[];
  mappedSource?: string;
  note?: string;
  waived?: boolean;
  document?: boolean;
  demoIntegration?: boolean;
  history?: RequirementActivity[];
};
export type RequirementOverride = {
  value?: string;
  source?: string;
  status?: RequirementStatus;
  note?: string;
  waived?: boolean;
  history?: RequirementActivity[];
};
export type RequirementOverrides = Record<string, RequirementOverride>;

export type RequirementCase = {
  product: string;
  lineCode: string;
  insured: {
    name?: string;
    proposedState?: string;
    naics?: string;
    address?: string;
    effectiveDate?: string;
    lossRatio?: number;
    yearsInBusiness?: number;
  };
  requestedCoverages?: { coverageCode: string; limit?: string }[];
  acordDetails?: {
    form127?: { requestedCoverages?: { coverageCode: string; limit?: string }[] };
    cargo?: { requested?: boolean; requestedLimit?: number };
    vehicles?: { vin?: string; vehicleNumber?: number }[];
  };
  triage?: { field: string; brokerVal: string; globalVal: string; govVal: string; status: string }[];
};

const nameForCoverage = (code: string) => code.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());

export function requirementExpectation(item: Requirement): string {
  if (item.document) return 'Supporting document or report reference';
  return {
    text: 'A non-empty response',
    state: 'Two-letter state code',
    naics: 'Six-digit NAICS code',
    percentage: 'Percentage from 0 to 100',
    currency: 'Positive monetary amount'
  }[item.validation];
}

export function requirementResolution(item: Requirement): string {
  if (item.status === 'Mapped & Validated') return 'No action needed';
  if (item.status === 'Not Applicable') return 'Excluded from checks';
  if (item.status === 'Awaiting Broker') return 'Await broker response';
  if (item.status === 'Awaiting External Data') return 'Await simulated report';
  if (item.status === 'Conflicting') return 'Clarify conflicting values';
  if (item.status === 'Invalid') return 'Request correction';
  if (item.status === 'Low Confidence') return 'Verify mapping';
  if (item.status === 'Incomplete') return 'Request missing details';
  return item.document ? 'Request supporting document' : 'Request missing information';
}

export function brokerQuestion(item: Requirement): string {
  const expected = requirementExpectation(item);
  if (item.status === 'Conflicting') {
    const alternatives = item.sources.map((source) => `${source.label}: ${source.value}`).join('; ');
    return `Please confirm the correct ${item.name}. ${alternatives}`;
  }
  if (item.status === 'Invalid') return `Please correct ${item.name} (${item.value || 'not provided'}). Expected: ${expected}.`;
  if (item.status === 'Incomplete') return `Please provide the missing details for ${item.name}. Expected: ${expected}.`;
  if (item.status === 'Low Confidence') return `Please verify ${item.name}${item.value ? ` (${item.value})` : ''}.`;
  return item.document ? `Please provide ${item.name}.` : `Please provide ${item.name}. Expected: ${expected}.`;
}

export function recordRequirementChange(previous: RequirementOverride | undefined, change: RequirementOverride, activity: RequirementActivity): RequirementOverride {
  return { ...previous, ...change, history: [...(previous?.history || []), activity] };
}

export function validateRequirement(value: string, validation: Validation): boolean {
  const text = value.trim();
  if (!text || /redacted/i.test(text)) return false;
  if (validation === 'state') return /^[A-Za-z]{2}$/.test(text);
  if (validation === 'naics') return /^\d{6}(?:\b.*)?$/.test(text);
  if (validation === 'percentage') {
    if (!/^\d+(?:\.\d+)?%?$/.test(text)) return false;
    const number = Number(text.replace('%', ''));
    return number >= 0 && number <= 100;
  }
  if (validation === 'currency') {
    if (!/^\$?\s*(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?$/.test(text)) return false;
    return Number(text.replace(/[$,\s]/g, '')) > 0;
  }
  return true;
}

export function buildRequirements(caseItem: RequirementCase, overrides: RequirementOverrides = {}): Requirement[] {
  const result: Requirement[] = [];
  const add = (input: Omit<Requirement, 'status'>, conflict = false) => {
    const override = overrides[input.id];
    const value = override?.value !== undefined ? override.value : input.value;
    const sources = override?.value !== undefined
      ? [...input.sources, { label: override.source || 'Underwriter correction', value: override.value }]
      : input.sources;
    let status: RequirementStatus = !value.trim() ? 'Missing' : !validateRequirement(value, input.validation)
      ? 'Invalid' : conflict && override?.value === undefined ? 'Conflicting' : 'Mapped & Validated';
    if (override?.status && !(input.mandatory && override.status === 'Not Applicable')) status = override.status;
    result.push({ ...input, value, sources, status, mappedSource: override?.value !== undefined ? (override.source || 'Underwriter correction') : input.sources[0]?.label, note: override?.note, waived: override?.waived, history: override?.history || [] });
  };
  const source = (label: string, value: string | number | undefined): RequirementSource[] =>
    value === undefined || value === null || String(value).trim() === '' ? [] : [{ label, value: String(value) }];
  const conflictSources = (term: RegExp) => {
    const row = caseItem.triage?.find((item) => term.test(item.field) && item.status === 'Mismatch');
    return row ? [
      { label: 'Submission comparison', value: row.brokerVal },
      { label: 'Sample global comparison', value: row.globalVal },
      { label: 'Sample government comparison', value: row.govVal }
    ].filter((item) => item.value && item.value !== 'N/A') : [];
  };

  add({ id: 'insured-name', name: 'Named insured', group: 'Common', context: 'Submission', stage: 'Eligibility', mandatory: true, validation: 'text', value: caseItem.insured.name || '', sources: source('Submission · insured name', caseItem.insured.name) });
  add({ id: 'state', name: 'Primary rating state', group: 'Common', context: 'Submission', stage: 'Eligibility', mandatory: true, validation: 'state', value: caseItem.insured.proposedState || '', sources: source('Submission · proposed state', caseItem.insured.proposedState) });
  add({ id: 'product', name: 'Selected product', group: 'Common', context: 'Market placement', stage: 'Eligibility', mandatory: true, validation: 'text', value: caseItem.product || '', sources: source('Market placement · product', caseItem.product) });

  const industryConflict = conflictSources(/NAICS/i);
  add({ id: 'industry', name: 'Industry / NAICS', group: 'COB', context: caseItem.lineCode, stage: 'Risk Assessment', mandatory: true, validation: 'naics', value: caseItem.insured.naics || '', sources: [...source('Submission · NAICS', caseItem.insured.naics), ...industryConflict] }, industryConflict.length > 0);
  const lossRatio = caseItem.insured.lossRatio == null ? '' : String(caseItem.insured.lossRatio);
  add({ id: 'loss-ratio', name: 'Loss ratio (%)', group: 'Common', context: 'Loss history', stage: 'Risk Assessment', mandatory: true, validation: 'percentage', value: lossRatio, sources: source('Submission · loss ratio', lossRatio) });
  const lossRow = caseItem.triage?.find((item) => /claims|loss/i.test(item.field));
  const lossConflict = conflictSources(/claims|loss/i);
  add({ id: 'loss-history', name: 'Prior loss history', group: 'Common', context: 'Submission comparison', stage: 'Risk Assessment', mandatory: true, validation: 'text', value: lossRow?.brokerVal || '', sources: lossConflict.length ? lossConflict : source('Submission · loss history', lossRow?.brokerVal) }, lossConflict.length > 0);
  add({ id: 'previous-insurer', name: 'Previous insurer', group: 'Common', context: 'Carrier question', stage: 'Pre-Quote', mandatory: false, validation: 'text', value: '', sources: [] });
  add({ id: 'binding-authorization', name: 'Binding authorization', group: 'Common', context: 'Sample broker confirmation', stage: 'Pre-Bind', mandatory: true, validation: 'text', value: '', sources: [] });
  const effectiveDate = caseItem.insured.effectiveDate;
  const deadline = effectiveDate ? new Date(`${effectiveDate}T00:00:00Z`) : null;
  if (deadline && !Number.isNaN(deadline.getTime())) deadline.setUTCDate(deadline.getUTCDate() + 30);
  const postBindDue = deadline && !Number.isNaN(deadline.getTime()) ? deadline.toISOString().slice(0, 10) : 'not set';
  add({ id: 'post-bind-document', name: 'Post-bind supporting document', group: 'Common', context: `Sample deadline: ${postBindDue} · 30 days after effective date`, stage: 'Post-Bind', mandatory: true, validation: 'text', value: '', sources: [], document: true });

  const integrationReady = Boolean(caseItem.insured.name?.trim() && validateRequirement(caseItem.insured.proposedState || '', 'state'));
  add({ id: 'demo-external-report', name: 'External report', group: 'Common', context: 'Demo integration · insured and state required', stage: 'Risk Assessment', mandatory: false, validation: 'text', value: '', sources: [], document: true, demoIntegration: true });
  if (integrationReady && !overrides['demo-external-report']) {
    result[result.length - 1].status = 'Awaiting External Data';
  }

  if (caseItem.insured.yearsInBusiness != null && caseItem.insured.yearsInBusiness < 3) {
    add({ id: 'business-plan', name: 'Business plan for new venture', group: 'COB', context: 'Conditional · fewer than 3 years in business', stage: 'Risk Assessment', mandatory: true, validation: 'text', value: '', sources: [], document: true });
  }

  const requested = caseItem.requestedCoverages ?? caseItem.acordDetails?.form127?.requestedCoverages ?? [];
  const coverages = [...requested];
  if (caseItem.acordDetails?.cargo?.requested && !coverages.some((item) => ['CARGO', 'MOTOR_TRUCK_CARGO'].includes(item.coverageCode))) {
    const limit = caseItem.acordDetails.cargo.requestedLimit;
    coverages.push({ coverageCode: 'MOTOR_TRUCK_CARGO', limit: limit != null ? String(limit) : undefined });
  }
  const grouped = new Map<string, { coverageCode: string; limit?: string }[]>();
  for (const coverage of coverages) {
    const code = coverage.coverageCode.trim().toUpperCase();
    if (code) grouped.set(code, [...(grouped.get(code) || []), coverage]);
  }
  for (const [code, items] of grouped) {
    const limits = items.map((item) => item.limit?.trim()).filter((value): value is string => Boolean(value));
    add({
      id: `coverage:${code}:limit`, name: `${nameForCoverage(code)} limit`, group: 'Coverage', context: `${caseItem.product || 'Unselected product'} · ${code}`, stage: 'Pre-Quote', mandatory: true, validation: 'currency',
      value: limits[0] || '', sources: limits.map((limit, index) => ({ label: `Submission · coverage request ${index + 1}`, value: limit }))
    }, new Set(limits).size > 1);
  }
  if (caseItem.acordDetails?.vehicles?.length) {
    caseItem.acordDetails.vehicles.forEach((vehicle, index) => {
      add({ id: `vehicle:${index}:vin`, name: `Vehicle ${vehicle.vehicleNumber || index + 1} VIN`, group: 'Risk Object', context: `Vehicle ${vehicle.vehicleNumber || index + 1}`, stage: 'Risk Assessment', mandatory: true, validation: 'text', value: vehicle.vin || '', sources: source(`Submission · vehicle ${vehicle.vehicleNumber || index + 1}`, vehicle.vin) });
    });
  } else {
    add({ id: 'location-address', name: 'Insured location', group: 'Risk Object', context: 'Primary location', stage: 'Risk Assessment', mandatory: true, validation: 'text', value: caseItem.insured.address || '', sources: source('Submission · insured address', caseItem.insured.address) });
  }
  return result;
}

export function blockingRequirements(requirements: Requirement[], stages: RequirementStage[]): Requirement[] {
  return requirements.filter((item) => stages.includes(item.stage) && item.mandatory && item.status !== 'Mapped & Validated' && item.status !== 'Not Applicable');
}
