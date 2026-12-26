import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import type { CaseSummary, RatingQuote } from './ratingEngine';

// Insured-facing document. Internal underwriting data (triage, rule results, loss ratio) is deliberately not shown.

const money = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const date = (iso: string) => {
  if (!iso) return 'To be confirmed';
  // A plain YYYY-MM-DD is a calendar date: format it in UTC so it does not shift a day.
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    ...(iso.length === 10 ? { timeZone: 'UTC' } : {}),
  });
};
/** "AUTO_LIABILITY" -> "Auto liability", "GeneralFreight" -> "General freight" */
const words = (code: string) => {
  const text = code.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
};

// On paper, print only the quote: hide the app and let the document flow over several pages.
const PRINT_CSS = `
@media print {
  body > *:not(.quote-portal) { display: none !important; }
  .quote-portal { position: static !important; overflow: visible !important; background: none !important; padding: 0 !important; }
  .quote-portal .no-print { display: none !important; }
  .quote-portal article { box-shadow: none !important; max-width: none !important; padding: 0 !important; }
  .quote-portal section, .quote-portal tr { break-inside: avoid; }
  @page { margin: 16mm; }
}`;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-6">
      <h2 className="mb-2 border-b border-stone-300 pb-1 text-xs font-bold uppercase tracking-wider text-[#9A3412]">{title}</h2>
      {children}
    </section>
  );
}

function Facts({ items }: { items: [string, React.ReactNode][] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-2">
      {items
        .filter(([, value]) => value !== undefined && value !== null && value !== '')
        .map(([label, value]) => (
          <div key={label}>
            <dt className="text-[11px] text-stone-500">{label}</dt>
            <dd className="font-semibold text-stone-900">{value}</dd>
          </div>
        ))}
    </dl>
  );
}

function Table({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  return (
    <table className="w-full text-left">
      <thead>
        <tr className="border-b border-stone-300 text-[11px] text-stone-500">
          {head.map((h) => (
            <th key={h} scope="col" className="py-1.5 pr-3 font-semibold">{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={i} className="border-b border-stone-200 align-top">
            {row.map((cell, j) => (
              <td key={j} className="py-1.5 pr-3">{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

type Props = {
  quote: RatingQuote;
  request: CaseSummary;
  outdated: boolean;
  onClose: () => void;
};

export default function QuoteDocument({ quote, request, outdated, onClose }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const { insured, operations, cargo, vehicles, drivers, quoteConditions, premium } = { ...request, premium: quote.premium };
  const coverages: any[] = operations?.requestedCoverages ?? [];
  const preBind = quoteConditions.filter((q) => q.type === 'Pre-Bind');
  const postBind = quoteConditions.filter((q) => q.type === 'Post-Bind');
  const conditionRows = (list: typeof quoteConditions) =>
    list.map((q, i) => [i + 1, q.text, date(q.dueDate), q.status === 'Satisfied' ? 'Satisfied' : 'Outstanding']);

  return createPortal(
    <div className="quote-portal fixed inset-0 z-[70] overflow-y-auto bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Insurance quote">
      <style>{PRINT_CSS}</style>

      <div className="no-print mx-auto mb-3 flex max-w-3xl flex-wrap items-center justify-end gap-2 text-xs">
        {outdated && (
          <span role="alert" className="mr-auto rounded-lg bg-amber-50 px-3 py-2 font-semibold text-amber-900">
            Conditions changed after rating. Re-run the Rating Engine before sending.
          </span>
        )}
        <button
          type="button"
          disabled={outdated}
          onClick={() => window.print()}
          className="rounded-lg bg-[#9A3412] px-4 py-2 font-semibold text-white disabled:opacity-50"
        >
          Print / Save as PDF
        </button>
        <button type="button" onClick={onClose} className="rounded-lg border border-stone-300 bg-white px-4 py-2 font-semibold text-stone-700">
          Close
        </button>
      </div>

      <article className="mx-auto max-w-3xl bg-white p-10 text-xs leading-relaxed text-stone-800 shadow-2xl">
        {quote.source === 'mock' && (
          <p className="mb-4 border-2 border-dashed border-red-600 p-2 text-center font-bold uppercase text-red-700">
            Sample quote from mock data. Not a real rate. Do not send to the insured.
          </p>
        )}

        <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#9A3412] pb-4">
          <div>
            <div className="text-lg font-bold text-stone-900">{request.carrier}</div>
            <h1 className="mt-1 text-2xl font-bold text-[#9A3412]">Insurance Quote</h1>
            <div className="text-stone-500">{request.product}</div>
          </div>
          <div className="text-right">
            <div>Quote no. <strong>{quote.quoteNumber}</strong></div>
            <div>Date issued: <strong>{date(quote.generatedAt)}</strong></div>
            <div>Valid until: <strong>{date(quote.validUntil)}</strong></div>
            <div>Reference: <strong>{request.submissionId}</strong></div>
          </div>
        </header>

        <p className="mt-5">Dear {insured.name},</p>
        <p className="mt-2">
          Thank you for the opportunity to quote your insurance. Based on the information submitted through{' '}
          {request.brokerAgency}, we are pleased to offer the terms set out below, subject to the conditions in this quote.
        </p>

        <Section title="Insured and policy details">
          <Facts
            items={[
              ['Named insured', insured.name],
              ['Mailing address', insured.address],
              ['Business class (NAICS)', insured.naics],
              ['Years in business', insured.yearsInBusiness],
              ['Number of locations', insured.locations],
              ['State', insured.state],
              ['Line of business', request.lineName],
              ['Proposed effective date', date(insured.effectiveDate)],
              ['Broker / agency', request.brokerAgency],
              ['Underwriter', request.underwriter.name],
            ]}
          />
        </Section>

        <Section title="Coverage summary">
          <Facts
            items={[
              ['Policy limit', insured.policyLimit],
              ['Total insured value', insured.totalInsuredValue ? money(insured.totalInsuredValue) : undefined],
            ]}
          />
          {coverages.length > 0 && (
            <div className="mt-3">
              <Table head={['Coverage', 'Limit / deductible']} rows={coverages.map((c) => [words(c.coverageCode), c.limit ?? c.deductible])} />
            </div>
          )}
          {cargo?.requested && (
            <div className="mt-3">
              <Facts
                items={[
                  ['Motor truck cargo limit', money(cargo.requestedLimit)],
                  ['Cargo deductible', money(cargo.deductible)],
                  ['Commodities', cargo.commodities?.map(words).join(', ')],
                ]}
              />
            </div>
          )}
        </Section>

        {operations && (
          <Section title="Operations">
            <Facts
              items={[
                ['Description', operations.operationsDescription],
                ['Radius of operations', operations.radiusOfOperations && words(operations.radiusOfOperations)],
                ['States of operation', operations.statesOfOperation?.join(', ')],
                ['Annual mileage', operations.annualMileage?.toLocaleString('en-US')],
                ['Listed drivers', drivers.length || undefined],
              ]}
            />
          </Section>
        )}

        {vehicles.length > 0 && (
          <Section title="Schedule of vehicles">
            <Table
              head={['#', 'Year, make and model', 'Type', 'Stated amount']}
              rows={vehicles.map((v: any, i: number) => [i + 1, `${v.year} ${v.make} ${v.model}`, v.vehicleType, money(v.statedAmount)])}
            />
          </Section>
        )}

        <Section title="Premium">
          <Table
            head={['Component', 'Amount']}
            rows={[
              ['Base premium', money(premium.basePremium)],
              ['Schedule credit / debit', money(premium.creditDebit)],
              ['Surplus lines tax and fees', money(premium.surplusLinesTax)],
              ['Broker commission', money(premium.brokerCommission)],
              [<strong>Total premium</strong>, <strong className="text-sm text-[#9A3412]">{money(premium.totalPremium)}</strong>],
            ]}
          />
        </Section>

        <Section title="Conditions required before binding">
          {preBind.length ? (
            <Table head={['#', 'Condition', 'Due date', 'Status']} rows={conditionRows(preBind)} />
          ) : (
            <p>No pre-bind conditions.</p>
          )}
        </Section>

        <Section title="Conditions required after binding">
          {postBind.length ? (
            <Table head={['#', 'Condition', 'Due date', 'Status']} rows={conditionRows(postBind)} />
          ) : (
            <p>No post-bind conditions.</p>
          )}
        </Section>

        <Section title="Important information">
          <ul className="list-disc space-y-1 pl-4">
            <li>This quote is not a policy or binder. No coverage is in force until binding is confirmed in writing.</li>
            <li>The terms are valid until {date(quote.validUntil)} and may change if the information provided changes or is inaccurate.</li>
            <li>Coverage is subject to the terms, conditions and exclusions of the policy form, which prevails over this summary.</li>
            <li>Please tell your broker of any material change or new loss before binding.</li>
          </ul>
        </Section>

        <Section title="Acceptance">
          <p>To accept this quote, sign below and return it to your broker before the validity date.</p>
          <div className="mt-8 grid grid-cols-2 gap-10">
            {['Insured: name, signature and date', 'Authorized underwriter: signature and date'].map((label) => (
              <div key={label} className="border-t border-stone-500 pt-1 text-[11px] text-stone-500">{label}</div>
            ))}
          </div>
        </Section>
      </article>
    </div>,
    document.body,
  );
}
