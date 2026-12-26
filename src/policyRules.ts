// Operating radius rules: what the broker gave, what the DOT record says, and which one to price on.

export type RadiusChoice = 'declared' | 'dot';

export const brokerDot = (c: any): string =>
  String(c.insured?.usDOTNumber || c.acordDetails?.form127?.usdotNumber || c.insured?.usdot || '').replace(/\D/g, '');

/** The radius the broker gave us: miles when the text names a number, otherwise the top of the band they chose. */
export function brokerRadius(c: any): { miles: number; text: string } | null {
  const raw = String(c.acordDetails?.form127?.radiusOfOperations || c.insured?.radiusOfOperations || '').trim();
  if (!raw) return null;
  const miles = raw.match(/(\d{2,4})\s*(?:mi|miles)/i);
  if (miles) return { miles: Number(miles[1]), text: raw };
  const band = raw.toLowerCase().replace(/[^a-z]/g, '');
  if (band.startsWith('local')) return { miles: 100, text: 'Local (under 100 mi)' };
  if (band.startsWith('inter') || band.startsWith('regional')) return { miles: 500, text: 'Intermediate (100–500 mi)' };
  if (band.startsWith('long')) return { miles: 600, text: 'Long haul (over 500 mi)' };
  return null;
}

// Stand-in for the DOT service: the same number always gives the same radius
export const dotRecordRadius = (dotNumber: string) => 250 + ([...dotNumber].reduce((n, c) => n + Number(c), 0) * 37) % 600;

/** The system's recommendation: the insured-requested radius when it is the greater, the DOT-reported radius otherwise. */
export function recommendedRadius(declared: number, dot: number): { use: RadiusChoice; reason: string } | null {
  if (!declared && !dot) return null;
  if (!dot) return { use: 'declared', reason: 'No DOT record yet, so the insured-requested radius is the only figure.' };
  if (!declared) return { use: 'dot', reason: 'The insured requested no radius, so use the DOT-reported radius.' };
  if (declared < dot) return { use: 'dot', reason: `The requested radius (${declared} mi) is less than the DOT-reported radius (${dot} mi), so use the DOT-reported radius.` };
  if (declared > dot) return { use: 'declared', reason: `The requested radius (${declared} mi) is greater than the DOT-reported radius (${dot} mi), so use the insured-requested radius.` };
  return { use: 'dot', reason: 'The requested and DOT-reported radius are the same.' };
}

/** The radius to price on. The underwriter's choice wins; without one, the recommendation applies. */
export function applicableRadius(declared: number, dot: number, choice?: RadiusChoice) {
  if (!declared && !dot) return null;
  const use = choice && (choice === 'dot' ? dot : declared) ? choice : recommendedRadius(declared, dot)!.use;
  const miles = use === 'dot' ? dot : declared;
  const source = choice && use === choice && declared && dot && declared !== dot ? `${use === 'dot' ? 'DOT record' : 'Insured requested'} (underwriter's choice)`
    : !dot ? 'Insured declared (no DOT record)'
    : !declared ? 'DOT record (nothing declared)'
    : declared === dot ? 'Insured declared and DOT record'
    : miles === dot ? 'DOT record' : 'Insured declared';
  return { miles, source, discrepancy: Boolean(declared && dot && declared !== dot) };
}

export const radiusBand = (miles: number) => miles < 100 ? 'Local (under 100 mi)' : miles <= 500 ? 'Intermediate (100–500 mi)' : 'Long haul (over 500 mi)';

export const missingVehicleDetails = (v: any) => [
  !/^[A-HJ-NPR-Z0-9]{17}$/i.test(v.vin || '') && 'VIN (17 characters)',
  !v.year && 'year', !v.make && 'make', !v.vehicleType && 'vehicle type', !v.statedAmount && 'stated value', !v.garagingAddress && 'garaging address'
].filter(Boolean) as string[];
