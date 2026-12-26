// Reads the quote out of the carrier's email text. Pure, so it can be tested.
export type QuoteLine = { code: string; limit: string; deductible: string; requested: string; premium: number };
export type QuoteCharge = { label: string; amount: number };
export type ExtractedQuote = {
  number: string; quoteDate: string; validUntil: string; policyType: string; coverageBasis: string; periodFrom: string; periodTo: string;
  lines: QuoteLine[]; total: number; charges: QuoteCharge[]; totalDue: number; minimumEarned: string;
  forms: string[]; terms: string[]; conditions: string[]; exclusions: string[]; subjectivities: string[]; binding: string[];
};

const amount = (text: string) => Number(text.replace(/[$,]/g, ''));

export function extractQuote(text: string, codes: string[], nameOf: (code: string) => string): ExtractedQuote {
  const first = (pattern: RegExp) => text.match(pattern)?.[1]?.trim() ?? '';
  /** The "- " lines under a heading. */
  const list = (heading: string) => (text.match(new RegExp(`^${heading}:\\n((?:- .*(?:\\n|$))+)`, 'm'))?.[1] ?? '').split('\n').filter(Boolean).map((line) => line.slice(2));
  const rows = [...text.matchAll(/^- (.+?): limit (.+?), deductible (.+?), requested premium (.+?), quoted premium (\$[\d,]+)$/gm)];
  const lines = codes.flatMap((code) => {
    const row = rows.find((r) => r[1] === nameOf(code));
    return row ? [{ code, limit: row[2], deductible: row[3], requested: row[4], premium: amount(row[5]) }] : [];
  });
  const total = amount(first(/^Total premium (\$[\d,.]+)/m));
  return {
    number: first(/quotation (\S+) attached/),
    quoteDate: first(/^Quote date: (\d{4}-\d{2}-\d{2})/m),
    validUntil: first(/valid until (\d{4}-\d{2}-\d{2})/i),
    policyType: first(/^Policy type: (.+)$/m),
    coverageBasis: first(/^Coverage basis: (.+)$/m),
    periodFrom: first(/^Policy period: (\d{4}-\d{2}-\d{2}) to/m),
    periodTo: first(/^Policy period: \d{4}-\d{2}-\d{2} to (\d{4}-\d{2}-\d{2})/m),
    lines,
    total,
    charges: list('Taxes and fees').flatMap((line) => {
      const found = line.match(/^(.+): (\$[\d,.]+)$/);
      return found ? [{ label: found[1], amount: amount(found[2]) }] : [];
    }),
    totalDue: amount(first(/^Total amount due (\$[\d,.]+)/m)) || total,
    minimumEarned: first(/^Minimum earned premium: (.+)$/m),
    forms: list('Forms and endorsements'),
    terms: list('Terms'),
    conditions: list('Conditions'),
    exclusions: list('Exclusions'),
    subjectivities: list('Subjectivities before binding'),
    binding: list('To bind')
  };
}
