import React, { useState } from 'react';
import QuoteDocument from './QuoteDocument';
import type { CaseSummary, RatingQuote } from './ratingEngine';

const money = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const date = (iso: string) =>
  iso ? new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Not provided';

type Props = {
  quote?: RatingQuote;
  request?: CaseSummary;
  /** True when conditions changed after this quote was rated */
  outdated: boolean;
};

export default function GeneratedQuote({ quote, request, outdated }: Props) {
  const [showDocument, setShowDocument] = useState(false);

  if (!quote || !request) {
    return (
      <div className="rounded-xl border border-dashed border-[#DCD4CC] bg-white p-5 text-stone-500">
        No quote generated yet. Go to the Pricing tab and hit the Rating Engine.
      </div>
    );
  }

  const rows: [string, number][] = [
    ['Base manual premium', quote.premium.basePremium],
    ['Schedule credit / debit', quote.premium.creditDebit],
    ['Surplus lines tax & fees', quote.premium.surplusLinesTax],
    ['Broker commission', quote.premium.brokerCommission],
  ];

  return (
    <div className="rounded-xl border border-[#E8CFC3] bg-white p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#EAE4DE] pb-3">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#9A3412]">Generated quote</span>
          <h3 className="text-base font-bold text-[#1E1B18]">{quote.quoteNumber}</h3>
          <p className="text-[11px] text-stone-500">
            Generated {date(quote.generatedAt)} · Valid until {date(quote.validUntil)}
          </p>
        </div>
        {quote.source === 'mock' && (
          <span className="rounded-md border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-900">
            Mock response · not a real rate
          </span>
        )}
      </div>

      {outdated && (
        <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">
          Quote conditions changed after this quote was rated. Re-run the Rating Engine from the Pricing tab.
        </p>
      )}

      <dl className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
        {[
          ['Insured', request.insured.name],
          ['Carrier', request.carrier],
          ['Product', request.product],
          ['Effective date', date(request.insured.effectiveDate)],
          ['Policy limit', request.insured.policyLimit],
          ['Underwriter', request.underwriter.name],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-stone-500">{label}</dt>
            <dd className="font-semibold text-[#1E1B18]">{value || 'Not provided'}</dd>
          </div>
        ))}
      </dl>

      <table className="w-full border-t border-[#EAE4DE] text-left">
        <tbody>
          {rows.map(([label, value]) => (
            <tr key={label} className="border-b border-[#F0EBE6]">
              <th scope="row" className="py-2 font-normal text-stone-500">{label}</th>
              <td className="py-2 text-right font-semibold text-[#1E1B18]">{money(value)}</td>
            </tr>
          ))}
          <tr>
            <th scope="row" className="py-2 font-bold text-[#1E1B18]">Total premium</th>
            <td className="py-2 text-right text-base font-bold text-[#9A3412]">{money(quote.premium.totalPremium)}</td>
          </tr>
        </tbody>
      </table>

      <button
        type="button"
        onClick={() => setShowDocument(true)}
        className="rounded-lg bg-[#9A3412] px-4 py-2 font-semibold text-white hover:bg-[#7C2D12]"
      >
        View quote
      </button>

      {showDocument && (
        <QuoteDocument quote={quote} request={request} outdated={outdated} onClose={() => setShowDocument(false)} />
      )}
    </div>
  );
}
