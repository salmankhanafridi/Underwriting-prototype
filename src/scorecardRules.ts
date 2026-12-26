// Underwriter's assessment, following assessment_framework TRUCK-QUAL v1 (story chapter 26).
// Five weighted dimensions, each answered on a 1–5 scale where 5 is the best risk.
// Overall score = sum of weight × score; the risk grade comes from the overall score.

export type AssessmentFramework = { framework_id: string; framework_code: string; line_code: string };
export type AssessmentDimension = { dimension_id: string; framework_id: string; weight: number; name: string; guide: string; response_type: 'scale 1–5' };
export type AssessmentResponse = { response_id: string; assessment_id: string; dimension_id: string; score: number; comment: string; evidence: string; source: 'case data' | 'underwriter' };
export type UwAssessment = { assessment_id: string; uw_case_id: string; framework_id: string; risk_grade: string };

/** What the case already knows; anything left out is for the underwriter to score. */
export type CaseFacts = { yearsInBusiness?: number; maxMvrPoints?: number };

/** The underwriter's own answers for one dimension; empty fields fall back to the case data. */
export type OwnResponse = { score?: number; comment?: string; evidence?: string };

export const FRAMEWORK: AssessmentFramework = { framework_id: 'fw-truck-qual-v1', framework_code: 'TRUCK-QUAL v1', line_code: 'CAUTO' };
const dim = (dimension_id: string, weight: number, name: string, guide: string): AssessmentDimension => ({ framework_id: FRAMEWORK.framework_id, dimension_id, weight, name, guide, response_type: 'scale 1–5' });

export const DIMENSIONS: AssessmentDimension[] = [
  dim('mgmt', 0.2, 'Management quality', 'Years in trucking, owner involvement in operations'),
  dim('maint', 0.25, 'Fleet maintenance', 'Written maintenance programme, service intervals, fleet age'),
  dim('mvr', 0.25, 'Driver hiring and MVR controls', 'MVR checks at hire and each year, points on the worst driver'),
  dim('tech', 0.15, 'Safety technology', 'Telematics and dashcams installed'),
  dim('fin', 0.15, 'Financial strength', 'Profit, tax liens, payment history')
];

export const SCALE = [1, 2, 3, 4, 5];
const clamp = (n: number) => Math.max(1, Math.min(5, Math.round(n)));

/** The score the case data supports for a dimension, or null when the data is not there. */
export function scoreFromFacts(dimensionId: string, f: CaseFacts): { score: number; comment: string; evidence: string } | null {
  if (dimensionId === 'mgmt' && f.yearsInBusiness) {
    const y = f.yearsInBusiness;
    return { score: y >= 10 ? 4 : y >= 5 ? 3 : y >= 3 ? 2 : 1, comment: `${y} years in business`, evidence: '' };
  }
  if (dimensionId === 'mvr' && f.maxMvrPoints !== undefined) {
    const p = f.maxMvrPoints;
    return { score: p === 0 ? 5 : p <= 3 ? 4 : p <= 7 ? 3 : p <= 10 ? 2 : 1, comment: `Worst driver has ${p} MVR point${p === 1 ? '' : 's'}`, evidence: 'MVR results' };
  }
  return null;
}

/** One response per dimension that has a score: the underwriter's own answer wins over the case data. */
export function responsesFor(assessmentId: string, facts: CaseFacts, own: Record<string, OwnResponse> = {}): AssessmentResponse[] {
  return DIMENSIONS.flatMap((d) => {
    const auto = scoreFromFacts(d.dimension_id, facts);
    const mine = own[d.dimension_id] || {};
    const score = mine.score ?? auto?.score;
    if (score === undefined) return [];
    const typedComment = mine.comment?.trim();
    const typedEvidence = mine.evidence?.trim();
    return [{
      response_id: `${assessmentId}-${d.dimension_id}`,
      assessment_id: assessmentId,
      dimension_id: d.dimension_id,
      score: clamp(score),
      comment: typedComment || auto?.comment || '',
      evidence: typedEvidence || auto?.evidence || '',
      source: mine.score === undefined ? 'case data' as const : 'underwriter' as const
    }];
  });
}

/** A: 4.0 and above, B: 3.0 to 3.99, C: 2.0 to 2.99, D: below 2.0. */
export const gradeFor = (score: number) => (score >= 4 ? 'A' : score >= 3 ? 'B' : score >= 2 ? 'C' : 'D');
const two = (n: number) => Math.round(n * 100) / 100;

/** Each dimension's weighted contribution and their sum. The grade is given only once every dimension is answered. */
export function assess(responses: AssessmentResponse[]) {
  const rows = DIMENSIONS.map((d) => {
    const response = responses.find((r) => r.dimension_id === d.dimension_id);
    return { ...d, response, contribution: response ? two(d.weight * response.score) : null };
  });
  const score = two(rows.reduce((n, r) => n + (r.contribution || 0), 0));
  const missing = rows.filter((r) => !r.response).length;
  return { rows, score, missing, complete: !missing, grade: missing ? '' : gradeFor(score) };
}
