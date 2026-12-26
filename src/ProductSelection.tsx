import { RatingBadge, veridexRating } from './amBest';
import React, { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { CARRIERS } from './CarrierDirectory';

type Product = {
  id: string;
  name: string;
  carrier: string;
  lineCode: string;
  coverageCodes: string[];
  industryPrefix?: string;
};

// Illustrative catalog and coverage mappings; these are not carrier eligibility rules.
export const PRODUCTS: Product[] = [
  { id: 'ns-contractors-gl', name: 'Contractors General Liability', carrier: 'Northstar Mutual', lineCode: 'CGL', industryPrefix: '236', coverageCodes: ['GENERAL_LIABILITY'] },
  { id: 'ns-commercial-gl', name: 'Commercial General Liability', carrier: 'Northstar Mutual', lineCode: 'CGL', coverageCodes: ['GENERAL_LIABILITY'] },
  { id: 'ns-property', name: 'Commercial Property All-Risk', carrier: 'Northstar Mutual', lineCode: 'PROPC', coverageCodes: ['BUILDING', 'BUSINESS_INTERRUPTION', 'COMMERCIAL_PROPERTY'] },
  { id: 'ns-package', name: 'Commercial Package Policy', carrier: 'Northstar Mutual', lineCode: 'CPKGE', coverageCodes: ['GENERAL_LIABILITY', 'BUILDING', 'BUSINESS_INTERRUPTION', 'COMMERCIAL_PROPERTY'] },
  { id: 'ns-fleet', name: 'Commercial Fleet Auto', carrier: 'Northstar Mutual', lineCode: 'AUTOB', coverageCodes: ['AUTO_LIABILITY', 'PHYSICAL_DAMAGE', 'UNINSURED_MOTORIST'] },
  { id: 'ns-auto', name: 'Business Auto', carrier: 'Northstar Mutual', lineCode: 'AUTOB', coverageCodes: ['AUTO_LIABILITY', 'UNINSURED_MOTORIST'] },
  { id: 'example-auto-cargo', name: 'Business Auto & Motor Truck Cargo', carrier: 'Example Insurance Company (NAIC 12345)', lineCode: 'AUTOB', coverageCodes: ['AUTO_LIABILITY', 'PHYSICAL_DAMAGE', 'UNINSURED_MOTORIST', 'MOTOR_TRUCK_CARGO', 'CARGO'] },
  { id: 'example-auto', name: 'Business Auto', carrier: 'Example Insurance Company (NAIC 12345)', lineCode: 'AUTOB', coverageCodes: ['AUTO_LIABILITY', 'PHYSICAL_DAMAGE', 'UNINSURED_MOTORIST'] }
];

const DEMO_COVERAGE_LIMITS: Record<string, number> = {
  GENERAL_LIABILITY: 2000000,
  BUILDING: 5000000,
  BUSINESS_INTERRUPTION: 500000,
  COMMERCIAL_PROPERTY: 5000000,
  AUTO_LIABILITY: 2000000,
  PHYSICAL_DAMAGE: 500000,
  UNINSURED_MOTORIST: 500000,
  MOTOR_TRUCK_CARGO: 250000,
  CARGO: 250000
};

export type ProductChoice = {
  productId: string;
  productName: string;
  recommendedProductId: string | null;
  recommendedProductName: string | null;
  overrideReason: string;
};

type Coverage = { coverageCode: string; limit?: string; deductible?: string };
type Props = {
  carrier: string;
  lineCode: string;
  lineName: string;
  state: string;
  naics: string;
  currentProduct: string;
  coverages: Coverage[];
  previousChoice?: ProductChoice;
  isBound: boolean;
  returnLabel: string;
  onClose: () => void;
  onConfirm: (choice: ProductChoice) => void;
};

const coverageName = (code: string) => code.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());

export default function ProductSelection({
  carrier, lineCode, lineName, state, naics, currentProduct, coverages, previousChoice, isBound, returnLabel, onClose, onConfirm
}: Props) {
  const states = CARRIERS.find((item) => item.name === carrier)?.states
    ?? (carrier === 'Example Insurance Company (NAIC 12345)' ? ['TX'] : []);
  const stateMatches = states.includes(state);
  const candidates = PRODUCTS.filter((product) => product.carrier === carrier && product.lineCode === lineCode);
  const matches = stateMatches
    ? candidates.filter((product) => !product.industryPrefix || naics.startsWith(product.industryPrefix))
    : [];
  const knownCoverageCodes = new Set(PRODUCTS.flatMap((product) => product.coverageCodes));
  const supportsCoverage = (product: Product, coverage: Coverage) =>
    knownCoverageCodes.has(coverage.coverageCode)
      ? product.coverageCodes.includes(coverage.coverageCode)
      : candidates[0]?.id === product.id;
  const coverageCount = (product: Product) => coverages.filter((coverage) => supportsCoverage(product, coverage)).length;
  const recommended = matches.find((product) => coverages.length > 0 && coverageCount(product) === coverages.length)
    ?? matches.find((product) => product.industryPrefix) ?? matches[0];
  const previous = candidates.find((product) => product.id === previousChoice?.productId && stateMatches);
  const [selectedId, setSelectedId] = useState(previous?.id ?? recommended?.id ?? '');
  const [error, setError] = useState('');
  const selected = candidates.find((product) => product.id === selectedId);

  const handleConfirm = () => {
    if (isBound) {
      setError('A bound case cannot change product here.');
    } else if (!selected || !stateMatches) {
      setError('Select a product available for this carrier, line and state.');
    } else {
      onConfirm({
        productId: selected.id,
        productName: selected.name,
        recommendedProductId: recommended?.id ?? null,
        recommendedProductName: recommended?.name ?? null,
        overrideReason: ''
      });
    }
  };

  return (
    <section aria-labelledby="market-placement-title" className="rounded-xl border border-[#EAE4DE] bg-white p-5 text-xs">
      <p className="text-[10px] font-bold uppercase tracking-wider text-[#9A3412]">Intake / Market placement</p>
      <h2 id="market-placement-title" className="mt-1 text-base font-bold text-[#1E1B18]">Select market placement</h2>
      <p className="mt-1 text-stone-500">Products, coverages and limits are synced from Product Studio. Matches compare coverage names only, not limits.</p>

      <div className="mt-5 border-t border-[#EAE4DE] pt-4">
        <h3 className="text-sm font-bold text-[#1E1B18]">Broker requirements</h3>
        <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div><dt className="text-stone-500">LOB</dt><dd className="mt-1 font-semibold text-[#1E1B18]">{lineName} · {lineCode}</dd></div>
          <div><dt className="text-stone-500">Carrier</dt><dd className="mt-1 font-semibold text-[#1E1B18]">{carrier} <RatingBadge rating={veridexRating(carrier)} /></dd></div>
          <div><dt className="text-stone-500">State</dt><dd className="mt-1 font-semibold text-[#1E1B18]">{state || 'Not provided'}</dd></div>
        </dl>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left">
            <thead className="border-b border-[#EAE4DE] text-stone-500"><tr><th scope="col" className="py-2 font-medium">Requested coverage</th><th scope="col" className="py-2 font-medium">Limit</th></tr></thead>
            <tbody className="divide-y divide-[#F0EBE6]">
              {coverages.map((coverage, index) => <tr key={`${coverage.coverageCode}-${index}`}><td className="py-2">{coverageName(coverage.coverageCode)}</td><td className="py-2">{coverage.limit || 'Not provided'}</td></tr>)}
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-4 border-t border-[#EAE4DE] pt-4">
        <h3 className="text-sm font-bold text-[#1E1B18]">Matching Product Studio products</h3>
        <p className="mt-1 text-stone-500">{candidates.length} product(s) for this carrier and LOB · Industry: {naics || 'Not provided'}{currentProduct && ` · Existing product: ${currentProduct}`}</p>
        {isBound && <p role="status" className="mt-3 rounded-lg bg-amber-50 p-3 text-amber-900">This case is bound; its product cannot be changed here.</p>}
        {!recommended && <p role="status" className="mt-3 flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900"><AlertTriangle className="h-4 w-4 shrink-0" />No recommended product in the demo catalog for this carrier, line, state and industry.</p>}
        {candidates.length > 0 && (
          <fieldset className="mt-3 space-y-2">
            <legend className="sr-only">Select a product</legend>
            {candidates.map((product) => {
              const count = coverageCount(product);
              const match = count === coverages.length && count > 0 ? 'Full match' : count > 0 ? 'Partial match' : 'No match';
              const industryMatches = !product.industryPrefix || naics.startsWith(product.industryPrefix);
              return (
                <label key={product.id} className={`flex gap-3 rounded-lg border p-3 ${selectedId === product.id ? 'border-[#9A3412] bg-[#FDF4F0]' : 'border-[#EAE4DE]'} ${!stateMatches || isBound ? 'opacity-60' : ''}`}>
                  <input type="radio" name="product" value={product.id} checked={selectedId === product.id} disabled={!stateMatches || isBound} onChange={() => { setSelectedId(product.id); setError(''); }} className="mt-0.5 accent-[#9A3412]" />
                  <span className="flex-1">
                    <span className="font-bold text-[#1E1B18]">{product.name}</span>
                    {product.id === recommended?.id && <span className="ml-2 rounded bg-[#FDF4F0] px-2 py-0.5 text-[10px] font-bold text-[#9A3412]">Recommended</span>}
                    <span className="mt-1 block text-stone-500">{carrier} · {count} of {coverages.length} requested coverage(s) available in sample{product.industryPrefix && ` · Industry ${industryMatches ? 'matches' : 'does not match'} NAICS ${product.industryPrefix}*`}{!stateMatches && ` · State ${state || 'not provided'} not supported by demo`}</span>
                  </span>
                  <span className={`font-semibold ${match === 'Full match' ? 'text-emerald-700' : 'text-amber-700'}`}>{match}</span>
                </label>
              );
            })}
          </fieldset>
        )}
      </div>

      {selected && (
        <div className="mt-4 border-t border-[#EAE4DE] pt-4">
          <h3 className="text-sm font-bold text-[#1E1B18]">Coverage comparison</h3>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left">
              <thead className="border-b border-[#EAE4DE] text-stone-500"><tr><th scope="col" className="py-2 font-medium">Coverage</th><th scope="col" className="py-2 font-medium">Requested limit</th><th scope="col" className="py-2 font-medium">Product availability</th></tr></thead>
              <tbody className="divide-y divide-[#F0EBE6]">
                {coverages.map((coverage, index) => <tr key={`${coverage.coverageCode}-${index}`}><td className="py-2">{coverageName(coverage.coverageCode)}</td><td className="py-2">{coverage.limit || 'Not provided'}</td><td className={`py-2 font-medium ${supportsCoverage(selected, coverage) ? 'text-emerald-700' : 'text-amber-700'}`}>{supportsCoverage(selected, coverage) ? `Up to $${(DEMO_COVERAGE_LIMITS[coverage.coverageCode] ?? 1000000).toLocaleString('en-US')}` : 'Not available'}</td></tr>)}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {error && <p role="alert" className="mt-3 text-red-700">{error}</p>}
      <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-[#EAE4DE] pt-4">
        <button type="button" onClick={onClose} className="rounded-lg border border-[#DCD4CC] bg-white px-4 py-2 font-semibold text-stone-700">Back to {returnLabel}</button>
        <button type="button" onClick={handleConfirm} disabled={!selected || !stateMatches || isBound} className="rounded-lg bg-[#9A3412] px-4 py-2 font-semibold text-white hover:bg-[#7C2D12] disabled:cursor-not-allowed disabled:opacity-40">Confirm product &amp; coverage</button>
      </div>
    </section>
  );
}
