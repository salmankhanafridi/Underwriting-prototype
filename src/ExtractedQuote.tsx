// The carrier's quote, laid out as a US commercial insurance quotation. The
// carrier's terms come from the quote email; the insured and broker details come
// from the submission. Demo only: parties, forms and figures are made up.
import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { coverageName } from './externalCarriers';
import type { ExtractedQuote } from './quoteExtract';

export type QuoteDocData = ExtractedQuote & {
  carrier: { name: string; naic: string; rating: string; basis: string; contact: string; email: string; phone: string };
  wholesale: { name: string; contact: string; reference: string; commissionPct: number };
  producer: { agency: string; name: string; license: string; email: string; phone: string };
  insured: { name: string; address: string; contact: string; fein: string; dot: string; mc: string; business: string; years: number; operations: string; states: string; commodities: string; fleet: string; drivers: number };
  caseId: string;
  source: { from: string; subject: string; received: string; attachment: string };
};

const usd = (n: number, cents = false) => `$${n.toLocaleString('en-US', { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 })}`;
const date = (iso: string) => (iso ? new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) : '—');

const DESCRIPTIONS: Record<string, string> = {
  REEFER_BREAKDOWN: 'Spoilage of refrigerated cargo caused by sudden and accidental breakdown of the refrigeration unit.',
  CONTINGENT_CARGO: 'Cargo loss when the primary cargo insurance of the hauling carrier does not respond.',
  POLLUTION: 'Third-party liability and clean-up cost for a spill or release of transported cargo.'
};

// On paper, print only the quotation.
const PRINT_CSS = `
.xq-print { display: none; }
@media print {
  body > *:not(.xq-print) { display: none !important; }
  .xq-print { display: block !important; }
  .xq-print article { border: none !important; box-shadow: none !important; padding: 0 !important; }
  .xq-print section, .xq-print tr { break-inside: avoid; }
  @page { margin: 14mm; }
}`;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-5">
      <h5 className="mb-2 border-b border-stone-400 pb-1 text-[11px] font-bold uppercase tracking-widest text-[#9A3412]">{title}</h5>
      {children}
    </section>
  );
}

const Facts = ({ items }: { items: [string, React.ReactNode][] }) => (
  <dl className="grid grid-cols-[max-content_1fr] content-start gap-x-4 gap-y-0.5">
    {items.filter(([, value]) => value).map(([label, value]) => <React.Fragment key={label}><dt className="text-stone-500">{label}</dt><dd className="font-semibold text-stone-900">{value}</dd></React.Fragment>)}
  </dl>
);

const Clauses = ({ items }: { items: string[] }) => <ol className="list-decimal space-y-0.5 pl-5 text-stone-700">{items.map((item) => <li key={item}>{item}</li>)}</ol>;

const Signature = ({ label }: { label: string }) => <div className="mt-8 border-t border-stone-600 pt-1 text-[11px] text-stone-500">{label}</div>;

function Sheet({ data }: { data: QuoteDocData }) {
  const { carrier, wholesale, producer, insured } = data;
  const surplusNotice = data.charges.some((c) => c.label.startsWith('Texas surplus lines tax'));
  const parties: [string, string, string[]][] = [
    ['Insurance carrier (issuing)', carrier.name, [carrier.contact && `Underwriter: ${carrier.contact}`, carrier.email, carrier.phone]],
    ['Wholesale broker', wholesale.name, [`Contact: ${wholesale.contact}`, `Agreement: ${wholesale.reference}`, `Commission: ${wholesale.commissionPct}% of premium`]],
    ['Retail broker / producer', producer.agency, [`Producer: ${producer.name}`, producer.license && `Licence: ${producer.license}`, producer.email, producer.phone]]
  ];
  return (
    <article aria-label="Extracted quotation document" className="mx-auto max-w-4xl border border-stone-300 bg-white p-8 text-xs leading-relaxed text-stone-800 shadow-sm">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b-4 border-double border-[#9A3412] pb-4">
        <div>
          <div className="font-serif text-xl font-bold text-stone-900">{carrier.name}</div>
          <div className="text-stone-600">{[carrier.naic && `NAIC ${carrier.naic}`, carrier.rating && `AM Best ${carrier.rating}`, carrier.basis].filter(Boolean).join(' · ')}</div>
          <div className="text-stone-600">{[carrier.email, carrier.phone].filter(Boolean).join(' · ')}</div>
          <div className="mt-3 font-serif text-2xl font-bold uppercase tracking-wide text-[#9A3412]">Insurance Quotation</div>
          <div className="font-semibold text-stone-700">{data.policyType}</div>
        </div>
        <table className="border-collapse border border-stone-300 text-left">
          <tbody>
            {[['Quote number', data.number], ['Quote date', date(data.quoteDate)], ['Quote expires', date(data.validUntil)], ['Submission no.', data.caseId], ['Transaction', 'New business']].map(([label, value]) => (
              <tr key={label} className="border-b border-stone-300"><th scope="row" className="bg-stone-100 px-3 py-1 font-semibold text-stone-600">{label}</th><td className="px-3 py-1 font-bold">{value}</td></tr>
            ))}
          </tbody>
        </table>
      </header>

      <p className="mt-3 border border-stone-400 bg-stone-50 px-3 py-1.5 text-center font-bold uppercase tracking-wide">This is a quotation, not a binder or policy. No coverage is in force until bound in writing.</p>

      <Section title="Parties">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {parties.map(([role, name, details]) => (
            <div key={role}>
              <div className="text-[10px] font-bold uppercase text-stone-500">{role}</div>
              <div className="font-bold text-stone-900">{name}</div>
              {details.filter(Boolean).map((line) => <div key={line} className="break-words text-stone-600">{line}</div>)}
            </div>
          ))}
        </div>
      </Section>

      <Section title="Named insured / applicant">
        <div className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
          <Facts items={[['Named insured', insured.name], ['Mailing address', insured.address], ['Contact', insured.contact], ['FEIN', insured.fein], ['USDOT / MC', [insured.dot.replace('USDOT ', ''), insured.mc].filter(Boolean).join(' / ')]]} />
          <Facts items={[['Business (NAICS)', insured.business], ['Years in business', insured.years || ''], ['Operations', insured.operations], ['States of operation', insured.states], ['Commodities', insured.commodities], ['Scheduled units', insured.fleet], ['Listed drivers', insured.drivers || '']]} />
        </div>
      </Section>

      <Section title="Policy information">
        <Facts items={[
          ['Policy type', data.policyType],
          ['Proposed policy period', `${date(data.periodFrom)} to ${date(data.periodTo)}, 12:01 a.m. standard time at the insured's mailing address`],
          ['Coverage basis', data.coverageBasis],
          ['Forms and endorsements', data.forms.join('; ')]
        ]} />
      </Section>

      <Section title="Schedule of coverages, limits and deductibles">
        <table className="w-full border-collapse text-left">
          <thead><tr className="border-y border-stone-400 bg-stone-100 text-[10px] font-bold uppercase text-stone-600"><th className="px-2 py-1.5">Coverage</th><th className="px-2 py-1.5">Limit per occurrence</th><th className="px-2 py-1.5">Deductible</th><th className="px-2 py-1.5 text-right">Premium</th></tr></thead>
          <tbody>
            {data.lines.map((l) => (
              <tr key={l.code} className="border-b border-stone-200 align-top">
                <td className="px-2 py-1.5"><div className="font-bold">{coverageName(l.code)}</div>{DESCRIPTIONS[l.code] && <div className="text-[11px] text-stone-500">{DESCRIPTIONS[l.code]}</div>}</td>
                <td className="whitespace-nowrap px-2 py-1.5">{l.limit}</td>
                <td className="px-2 py-1.5">{l.deductible}</td>
                <td className="px-2 py-1.5 text-right font-semibold">{usd(l.premium)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>

      <Section title="Premium, taxes and fees">
        <table className="ml-auto w-full max-w-sm border-collapse">
          <tbody>
            <tr className="border-b border-stone-200"><td className="py-1">Total premium</td><td className="py-1 text-right font-semibold">{usd(data.total, true)}</td></tr>
            {data.charges.map((c) => <tr key={c.label} className="border-b border-stone-200"><td className="py-1">{c.label}</td><td className="py-1 text-right">{usd(c.amount, true)}</td></tr>)}
            <tr className="border-y-2 border-stone-800 text-sm font-bold"><td className="py-1.5">Total amount due</td><td className="py-1.5 text-right">{usd(data.totalDue, true)}</td></tr>
          </tbody>
        </table>
        {data.minimumEarned && <p className="mt-1 text-right text-[11px] text-stone-500">Minimum earned premium: {data.minimumEarned}. Fees are fully earned at inception.</p>}
      </Section>

      <Section title="Terms"><Clauses items={data.terms} /></Section>
      <Section title="Conditions"><Clauses items={data.conditions} /></Section>
      <Section title="Principal exclusions">
        <Clauses items={data.exclusions} />
        <p className="mt-1 text-[11px] text-stone-500">This is a summary. The policy forms govern all coverage, exclusions and conditions.</p>
      </Section>
      <Section title="Subjectivities (required before binding)">
        <ul className="space-y-0.5">{data.subjectivities.map((item) => <li key={item} className="flex items-start gap-2"><span aria-hidden="true" className="mt-0.5 inline-block h-3 w-3 shrink-0 border border-stone-500" />{item}</li>)}</ul>
      </Section>
      <Section title="Binding requirements"><Clauses items={data.binding} /></Section>

      <Section title="Acceptance and request to bind">
        <p>I have reviewed this quotation, including its limits, deductibles, exclusions and subjectivities, and request that coverage be bound on these terms. I understand coverage is not in force until the carrier confirms binding in writing.</p>
        <div className="mt-2">Requested effective date: ______________________</div>
        <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-3">
          <Signature label={`Insured: ${insured.name} · name, title, signature, date`} />
          <Signature label={`Producer: ${producer.name} · signature, date`} />
          <Signature label={`Authorized representative of ${carrier.name} · signature, date`} />
        </div>
      </Section>

      {surplusNotice && (
        <p className="mt-5 border border-stone-500 p-2 text-[13px] leading-snug">
          This insurance contract is with an insurer not licensed to transact insurance in this state and is issued and delivered as surplus line coverage under the Texas insurance statutes. The Texas Department of Insurance does not audit the finances or review the solvency of the surplus lines insurer providing this coverage, and the insurer is not a member of the property and casualty insurance guaranty association created under Chapter 462, Insurance Code. Chapter 225, Insurance Code, requires payment of a 4.85 percent tax on gross premium.
        </p>
      )}

      <footer className="mt-4 border-t border-stone-300 pt-2 text-[10px] text-stone-500">
        Sample document with simulated data; not an offer of insurance. Prepared from the email “{data.source.subject}” from {data.source.from}, received {data.source.received}, attachment {data.source.attachment}, and submission {data.caseId}.
      </footer>
    </article>
  );
}

export function QuoteDocument({ data }: { data: QuoteDocData }) {
  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    if (!printing) return;
    window.print();
    setPrinting(false);
  }, [printing]);
  return (
    <div>
      <style>{PRINT_CSS}</style>
      <div className="mb-2 flex justify-end">
        <button type="button" onClick={() => setPrinting(true)} className="rounded-lg border border-[#DCD4CC] bg-white px-3 py-1.5 font-semibold text-stone-700 hover:bg-[#FAF8F6]">Print / Save as PDF</button>
      </div>
      <Sheet data={data} />
      {printing && createPortal(<div className="xq-print"><Sheet data={data} /></div>, document.body)}
    </div>
  );
}
