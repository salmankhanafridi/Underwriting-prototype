// ============================================================================
// PRODUCT STUDIO CATALOG · what a user can be assigned guardrails against
// Copied from the VeriDex Product Studio build 5810566a97cd (08-12-2026).
// Only Published products that have a LOB and coverages are listed:
//   PRD-002 "483 digital trucking" is Published but has no LOB or coverage yet.
//   PRD-003 "Test Product" is a Draft.
// Hierarchy: Carrier → Product → LOB → Class of business → Coverages.
// ============================================================================

export type PsLimit = { min: number; default: number; max: number };
/** kind 'None' = no deductible. min/max present = Product Studio lets the deductible be overridden in that range. */
export type PsDeductible = { kind: 'None' | 'Fixed' | 'Percentage'; value: number; min?: number; max?: number };
export type PsCoverage = {
  code: string;
  name: string;
  party: 'First party' | 'Third party';
  /** null = no limit in Product Studio (paid on stated value) */
  limit: PsLimit | null;
  deductible: PsDeductible;
};
/** Class of business: sits under a LOB and owns the coverages */
export type PsClass = {
  code: string;
  name: string;
  /** true = not in the published Product Studio product; shown for the demo and marked as sample */
  sample?: boolean;
  coverages: PsCoverage[];
};
export type PsLob = { code: string; name: string; classes: PsClass[] };
/** Every jurisdiction Product Studio offers: the 50 states and DC. */
export const STATE_NAMES: Record<string, string> = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'District of Columbia',
  FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana',
  ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska',
  NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma',
  OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont',
  VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming'
};
/** Product Studio sells a version in every state except those listed in its jurisdiction.excludedStates. */
const availableStates = (excluded: string[]) => Object.keys(STATE_NAMES).filter((code) => !excluded.includes(code));

export type PsProduct = {
  id: string;
  productId: string;
  name: string;
  version: string;
  carrier: string;
  /** true = demo data, not a product in Product Studio */
  sample?: boolean;
  /** States the product is available in (jurisdictions an authority can be limited to) */
  states: string[];
  lobs: PsLob[];
};

// Builders for the sample product below
const cov = (code: string, name: string, party: PsCoverage['party'], limit: PsLimit | null, deductible: PsDeductible): PsCoverage => ({ code, name, party, limit, deductible });
const lim = (min: number, def: number, max: number): PsLimit => ({ min, default: def, max });
const ded = (value: number, min?: number, max?: number): PsDeductible => ({ kind: 'Fixed', value, min, max });
const noDed: PsDeductible = { kind: 'None', value: 0 };

export const PRODUCT_CATALOG: PsProduct[] = [
  {
    id: 'PRD-001',
    productId: 'PRD-001',
    name: 'Commercial Trucking Insurance',
    version: '2026.02',
    carrier: 'Southlake Specialty Insurance Company',
    // Territories in the 2026.02 version cover CA, FL, NY and TX only
    // PRD-001 v2026.02 jurisdiction.excludedStates in Product Studio: everything except CA, FL, NY and TX
    states: availableStates(['AL', 'AK', 'AZ', 'AR', 'CO', 'CT', 'DE', 'GA', 'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ', 'NM', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC', 'SD', 'TN', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY', 'DC']),
    lobs: [
      {
        // Product Studio calls this LOB "Commercial Auto"; the workbench code for it is AUTOB
        code: 'AUTOB',
        name: 'Commercial Auto',
        classes: [
          {
            code: 'TRUCKING',
            name: 'Trucking',
            coverages: [
              {
                code: 'CAL',
                name: 'Commercial Auto Liability',
                party: 'Third party',
                limit: { min: 100_000, default: 1_000_000, max: 2_000_000 },
                deductible: { kind: 'Fixed', value: 500 }
              },
              {
                code: 'APD',
                name: 'Auto Physical Damage',
                party: 'First party',
                limit: null,
                deductible: { kind: 'Fixed', value: 2_500, min: 1_000, max: 20_000 }
              }
            ]
          },
          {
            // "Cars" is a class of business in Product Studio, but the published product does not use it yet.
            // These coverages and ranges are placeholders until it is configured there.
            code: 'CARS',
            name: 'Cars',
            sample: true,
            coverages: [
              {
                code: 'CAL',
                name: 'Commercial Auto Liability',
                party: 'Third party',
                limit: { min: 100_000, default: 500_000, max: 1_000_000 },
                deductible: { kind: 'Fixed', value: 500 }
              },
              {
                code: 'APD',
                name: 'Auto Physical Damage',
                party: 'First party',
                limit: null,
                deductible: { kind: 'Fixed', value: 1_000, min: 500, max: 10_000 }
              }
            ]
          }
        ]
      }
    ]
  },
  {
    // SAMPLE: a multi-LOB package so the drawer can be tried with several LOBs. Not in Product Studio.
    id: 'PRD-S01',
    productId: 'PRD-S01',
    name: 'Small Business Package',
    version: '2026.01',
    carrier: 'Northstar Mutual',
    sample: true,
    states: ['TX', 'OK', 'NM', 'FL'],
    lobs: [
      {
        code: 'CGL',
        name: 'Commercial General Liability',
        classes: [
          { code: 'CONTRACTORS', name: 'Contractors', coverages: [
            cov('GL', 'General Liability', 'Third party', lim(500_000, 1_000_000, 2_000_000), ded(1_000, 500, 10_000)),
            cov('PCO', 'Products & Completed Operations', 'Third party', lim(500_000, 1_000_000, 2_000_000), ded(1_000))
          ] },
          { code: 'RETAIL', name: 'Retail & Hospitality', coverages: [
            cov('GL', 'General Liability', 'Third party', lim(500_000, 1_000_000, 2_000_000), ded(500, 250, 5_000)),
            cov('LIQ', 'Liquor Liability', 'Third party', lim(500_000, 1_000_000, 1_000_000), ded(2_500))
          ] }
        ]
      },
      {
        code: 'PROPC',
        name: 'Commercial Property',
        classes: [
          { code: 'OFFICES', name: 'Offices', coverages: [
            cov('BLDG', 'Building', 'First party', lim(100_000, 1_000_000, 5_000_000), ded(2_500, 1_000, 25_000)),
            cov('BPP', 'Business Personal Property', 'First party', lim(50_000, 250_000, 2_000_000), ded(2_500, 1_000, 25_000)),
            cov('BI', 'Business Interruption', 'First party', lim(50_000, 250_000, 1_000_000), noDed)
          ] },
          { code: 'WAREHOUSES', name: 'Warehouses', coverages: [
            cov('BLDG', 'Building', 'First party', lim(250_000, 2_000_000, 5_000_000), ded(5_000, 2_500, 50_000)),
            cov('STOCK', 'Stock & Inventory', 'First party', lim(100_000, 500_000, 2_000_000), ded(5_000, 2_500, 50_000))
          ] }
        ]
      },
      {
        code: 'WC',
        name: "Workers' Compensation",
        classes: [
          { code: 'CLERICAL', name: 'Clerical', coverages: [
            cov('WC', "Workers' Compensation (statutory)", 'First party', null, noDed),
            cov('EL', 'Employers Liability', 'Third party', lim(100_000, 500_000, 1_000_000), noDed)
          ] },
          { code: 'LIGHT_MFG', name: 'Light Manufacturing', coverages: [
            cov('WC', "Workers' Compensation (statutory)", 'First party', null, noDed),
            cov('EL', 'Employers Liability', 'Third party', lim(100_000, 500_000, 1_000_000), noDed)
          ] }
        ]
      },
      {
        code: 'CYB',
        name: 'Cyber Liability',
        classes: [
          { code: 'PROF_SERVICES', name: 'Professional Services', coverages: [
            cov('BRC', 'Breach Response', 'First party', lim(100_000, 500_000, 1_000_000), ded(5_000, 2_500, 25_000)),
            cov('PRV', 'Privacy Liability', 'Third party', lim(250_000, 1_000_000, 2_000_000), ded(5_000, 2_500, 25_000)),
            cov('EXT', 'Cyber Extortion', 'First party', lim(50_000, 250_000, 500_000), ded(5_000, 2_500, 25_000))
          ] }
        ]
      }
    ]
  },
  {
    // SAMPLE: a second product under the same carrier, so carrier → product selection can be tried. Not in Product Studio.
    id: 'PRD-S02',
    productId: 'PRD-S02',
    name: 'Contractors Casualty',
    version: '2026.01',
    carrier: 'Southlake Specialty Insurance Company',
    sample: true,
    states: ['TX', 'FL', 'NY'],
    lobs: [
      {
        code: 'CGL',
        name: 'Commercial General Liability',
        classes: [
          { code: 'GEN_CONTRACTORS', name: 'General Contractors', coverages: [
            cov('GL', 'General Liability', 'Third party', lim(500_000, 1_000_000, 3_000_000), ded(2_500, 1_000, 25_000)),
            cov('PCO', 'Products & Completed Operations', 'Third party', lim(500_000, 1_000_000, 3_000_000), ded(2_500))
          ] },
          { code: 'SPECIALTY_TRADES', name: 'Specialty Trades', coverages: [
            cov('GL', 'General Liability', 'Third party', lim(250_000, 1_000_000, 2_000_000), ded(1_000, 500, 10_000))
          ] }
        ]
      },
      {
        code: 'AUTOB',
        name: 'Commercial Auto',
        classes: [
          { code: 'SERVICE_VEHICLES', name: 'Service Vehicles', coverages: [
            cov('CAL', 'Commercial Auto Liability', 'Third party', lim(100_000, 1_000_000, 1_000_000), ded(500)),
            cov('APD', 'Auto Physical Damage', 'First party', null, ded(1_000, 500, 10_000))
          ] }
        ]
      }
    ]
  }
];

/** LOB codes Product Studio can currently assign. */
export const CATALOG_LOB_CODES = [...new Set(PRODUCT_CATALOG.flatMap((p) => p.lobs.map((l) => l.code)))];

