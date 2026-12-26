import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';

// The quotation the underwriter sends to the broker: cover page with the premium breakdown, subjectivities,
// schedule of forms, schedule of locations and units, the TRIA election and, for non-admitted markets,
// the surplus lines tax filing sheet. Built from the same terms the underwriter set in Terms & forms.

export type QuotationData = {
  draft: boolean;
  quoteNo: string;
  version: number;
  issued: string; // ISO
  effective: string; // ISO
  expiration: string; // ISO
  validUntil: string; // ISO
  mgu: string;
  underwriter: string;
  underwriterTitle: string;
  carrier: string;
  rating: string;
  admitted: boolean;
  productName: string;
  release: string;
  insured: { name: string; address: string };
  broker: { agency: string; producer: string; email: string; phone?: string };
  coverages: { name: string; limit: string; deductible: string; credit: number; premium: number }[];
  premium: number;
  fees: { name: string; amount: number }[];
  tria: { selected: boolean; amount: number };
  slTax: number;
  stamping: number;
  total: number;
  totalWithoutTria: number;
  totalWithTria: number;
  commissionRate: number;
  minEarned: number;
  pre: string[];
  post: string[];
  forms: { number: string; edition: string; title: string }[];
  locations: { address: string; type?: string; units?: number }[];
  units: { year: number; make: string; model: string; type: string; vin: string; stated: number }[];
  notOffered: string[];
};

const money = (n: number) => `$ ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const whole = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;
const day = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric', timeZone: 'UTC' });

const PRINT_CSS = `
@media print {
  body > *:not(.quotation-portal) { display: none !important; }
  .quotation-portal { position: static !important; overflow: visible !important; background: none !important; padding: 0 !important; }
  .quotation-portal .no-print { display: none !important; }
  .quotation-portal .sheet { box-shadow: none !important; margin: 0 !important; max-width: none !important; break-after: page; }
  @page { margin: 12mm; }
}`;

function Head({ d, title, quoteLabel = 'Quote number' }: { d: QuotationData; title: string; quoteLabel?: string }) {
  return (
    <header className="grid grid-cols-3 items-start gap-4 pb-3">
      <div>
        <div className="text-sm font-extrabold uppercase tracking-wide text-stone-900">{d.mgu}</div>
        <div className="mt-0.5 text-[11px] text-stone-600">{d.underwriter}, {d.underwriterTitle}</div>
      </div>
      <div className="text-center text-sm font-extrabold tracking-wide text-stone-900">{title}</div>
      <div className="text-right">
        <div className="text-[13px] font-extrabold uppercase leading-tight text-stone-900">{d.carrier}</div>
        <div className="text-[10px] text-stone-600">AM Best Rating: {d.rating === 'NR' ? 'Not rated' : d.rating} · {d.admitted ? 'Admitted' : 'Non-Admitted'}</div>
        <div className="mt-2 text-[11px]"><b>{quoteLabel}:</b> {d.quoteNo}</div>
      </div>
    </header>
  );
}

const Sheet = ({ children, footer }: { children: React.ReactNode; footer?: string }) => (
  <section className="sheet mx-auto mb-5 max-w-[820px] bg-white p-8 text-[12px] leading-relaxed text-stone-900 shadow-2xl">
    {children}
    {footer && <div className="mt-8 text-center text-[10px] italic text-stone-500">{footer}</div>}
  </section>
);

const Row = ({ label, value, bold }: { label: string; value: React.ReactNode; bold?: boolean }) => (
  <div className="flex justify-between gap-6 py-0.5">
    <span className={bold ? 'font-bold' : ''}>{label}</span>
    <span className={bold ? 'font-bold' : ''}>{value}</span>
  </div>
);

export default function QuotationDocument({ data: d, onClose }: { data: QuotationData; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const coverageTotal = d.coverages.reduce((n, c) => n + c.premium, 0);
  const feesTotal = d.fees.reduce((n, f) => n + f.amount, 0);
  const stateAmount = d.slTax + d.stamping;
  const boxed = 'border border-stone-700';

  return createPortal(
    <div className="quotation-portal fixed inset-0 z-[70] overflow-y-auto bg-black/60 p-4" role="dialog" aria-modal="true" aria-label={`Quotation ${d.quoteNo}`}>
      <style>{PRINT_CSS}</style>
      <div className="no-print mx-auto mb-3 flex max-w-[820px] flex-wrap items-center gap-2 text-xs">
        <span className="mr-auto rounded-lg bg-white/95 px-3 py-2 font-semibold text-stone-800">
          {d.draft ? 'Draft preview. Generate the quote to issue this number.' : `${d.quoteNo} · version ${d.version}`}
        </span>
        <button type="button" onClick={() => window.print()} className="rounded-lg bg-[#9A3412] px-4 py-2 font-semibold text-white">Print / Save as PDF</button>
        <button type="button" onClick={onClose} className="rounded-lg border border-stone-300 bg-white px-4 py-2 font-semibold text-stone-700">Close</button>
      </div>

      {/* Page 1: quotation */}
      <Sheet>
        <Head d={d} title="QUOTATION" />
        <div className="flex justify-between border-t border-stone-700 pt-1 text-[11px] font-bold"><span>POLICY NUMBER:</span><span className="font-normal text-stone-500">Issued at binding</span></div>
        <div className={`mt-1 grid grid-cols-6 text-center ${boxed}`}>
          <div className="border-r border-stone-700 p-1.5 font-bold">QUOTE ISSUED:</div><div className="border-r border-stone-700 p-1.5">{day(d.issued)}</div>
          <div className="border-r border-stone-700 p-1.5 font-bold">EFFECTIVE DATE</div><div className="border-r border-stone-700 p-1.5">{day(d.effective)}</div>
          <div className="border-r border-stone-700 p-1.5 font-bold">EXPIRATION DATE</div><div className="p-1.5">{day(d.expiration)}</div>
        </div>
        <div className={`${boxed} border-t-0 p-1.5 text-center text-[11px]`}>12:01 AM STANDARD TIME AT THE ADDRESS OF THE NAMED INSURED</div>
        <div className={`${boxed} border-t-0 space-y-4 p-4`}>
          <div className="grid grid-cols-[130px_1fr] gap-2"><b>APPLICANT NAME:</b><span className="uppercase">{d.insured.name}</span></div>
          <div className="grid grid-cols-[130px_1fr] gap-2"><b>MAILING ADDRESS:</b><span>{d.insured.address}</span></div>
          <div className="grid grid-cols-[130px_1fr] gap-2"><b>BROKER CONTACT:</b><span>{d.broker.agency}<br />{d.broker.producer} · {d.broker.email}{d.broker.phone ? ` · ${d.broker.phone}` : ''}</span></div>
          <div className="grid grid-cols-[130px_1fr] gap-2"><b>LOCATION ADDRESS:</b><span>{d.locations.length > 1 ? 'See attached for Schedule of Locations' : d.locations[0]?.address || d.insured.address}</span></div>
        </div>

        <div className={`${boxed} border-t-0 px-3 py-1 font-bold`}>COVERAGE – {d.productName.toUpperCase()}</div>
        <div className={`${boxed} border-t-0 p-3`}>
          <table className="w-full text-left text-[11px]">
            <thead><tr className="border-b border-stone-400 text-stone-600"><th className="py-1 font-semibold">Coverage</th><th className="py-1 font-semibold">Limit</th><th className="py-1 font-semibold">Deductible</th><th className="py-1 text-right font-semibold">Premium</th></tr></thead>
            <tbody>
              {d.coverages.map((c) => (
                <tr key={c.name} className="border-b border-stone-200">
                  <td className="py-1.5 font-semibold">{c.name}{c.credit !== 0 && <span className="ml-1 font-normal text-stone-500">({c.credit > 0 ? '+' : ''}{c.credit}% schedule {c.credit > 0 ? 'debit' : 'credit'} applied)</span>}</td>
                  <td className="py-1.5">{c.limit}</td>
                  <td className="py-1.5">{c.deductible}</td>
                  <td className="py-1.5 text-right">{money(c.premium)}</td>
                </tr>
              ))}
              <tr><td colSpan={3} className="py-1.5 font-bold">Total premium</td><td className="py-1.5 text-right font-bold">{money(coverageTotal)}</td></tr>
            </tbody>
          </table>
          {d.notOffered.length > 0 && <p className="mt-2 text-[11px] text-stone-700"><b>Not offered:</b> {d.notOffered.join('; ')}.</p>}
          <div className="mt-3 max-w-sm">
            <Row label="Total Premium:" value={money(d.premium)} />
            <Row label="Policy Fee:" value={money(d.fees.find((f) => /policy/i.test(f.name))?.amount ?? 0)} />
            <Row bold label="Total Cost of Policy:" value={money(d.totalWithoutTria)} />
            <div className="mt-2" />
            <Row label="TRIA Premium:" value={money(d.tria.amount)} />
            <Row bold label="Total Cost of Policy With TRIA:" value={money(d.totalWithTria)} />
          </div>
          <div className="mt-3 font-bold">Commission: <span className="font-normal">{d.commissionRate}%</span></div>
        </div>

        <div className={`${boxed} border-t-0 px-3 py-1 font-bold`}>PREMIUM BREAKDOWN:</div>
        <div className={`${boxed} border-t-0 px-3 py-4`}>
          <div className="mx-auto max-w-sm">
            <Row bold label="Premium:" value={money(d.premium)} />
            {d.fees.map((f) => <Row key={f.name} label={`${f.name}:`} value={money(f.amount)} />)}
            {d.tria.selected && <Row label="TRIA Premium:" value={money(d.tria.amount)} />}
            <Row label="Surplus Lines Tax:" value={d.admitted ? 'N/A' : money(d.slTax)} />
            <Row label="Stamping Fee:" value={d.admitted ? 'N/A' : money(d.stamping)} />
            <div className="mt-1 border-y border-stone-800 py-1"><Row bold label="Total Cost of Policy:" value={money(d.total)} /></div>
          </div>
        </div>
      </Sheet>

      {/* Page 2: subjectivities */}
      <Sheet>
        <Head d={d} title="QUOTATION" quoteLabel="Quote Number" />
        <div className={`${boxed} min-h-[520px] p-4`}>
          <div className="font-bold">SUBJECTIVES:</div>
          <ol className="mt-3 space-y-2 text-[11px]">
            {d.pre.map((text, i) => <li key={text}>{i + 1}) {text} <span className="font-semibold">(Required To Bind)</span></li>)}
            {d.post.map((text, i) => <li key={text}>{d.pre.length + i + 1}) {text} <span className="font-semibold">(Required After Binding)</span></li>)}
            {d.pre.length + d.post.length === 0 && <li className="text-stone-500">No subjectivities.</li>}
          </ol>
          <div className="mt-24 flex gap-6"><b>FORMS:</b><span>See attached for schedule of forms</span></div>
          <p className="mt-12">These terms and conditions are valid for 30 days from the date of this quotation or the effective date of this quote, whichever is earliest. Terms and conditions are subject to change.</p>
          <p className="mt-12">Formal request for binding these terms and conditions must be received in writing to our office before 12:01 AM of the requested effective date of coverage.</p>
          {d.minEarned > 0 && <p className="mt-6">Minimum earned premium: {d.minEarned}% of the premium is retained if the insured cancels.</p>}
        </div>
        <div className={`grid grid-cols-3 ${boxed} border-t-0 text-[11px]`}>
          {['Print Name:', 'Signature:', 'Date:'].map((l) => <div key={l} className="h-16 border-r border-stone-700 p-2 last:border-r-0">{l}</div>)}
        </div>
      </Sheet>

      {/* Page 3: schedule of forms */}
      <Sheet footer={`${d.release}`}>
        <h2 className="mb-6 text-center text-base font-extrabold">SCHEDULE OF FORMS</h2>
        <table className="w-full text-left text-[11px]">
          <thead><tr><th className="w-40 pb-2">Form Name</th><th className="w-24 pb-2">Edition</th><th className="pb-2">Form Description</th></tr></thead>
          <tbody>
            {d.forms.map((f) => <tr key={f.number}><td className="py-1">{f.number}</td><td className="py-1">{f.edition}</td><td className="py-1">{f.title}</td></tr>)}
          </tbody>
        </table>
      </Sheet>

      {/* Page 4: locations and units */}
      <Sheet footer={d.release}>
        <h2 className="mb-4 text-center text-base font-extrabold">Schedule of Locations</h2>
        <ol className="space-y-1 text-[11px]">
          {d.locations.map((l, i) => <li key={l.address}>{i + 1}) {l.address}{l.type ? ` · ${l.type}` : ''}{l.units ? ` · ${l.units} unit${l.units > 1 ? 's' : ''} garaged` : ''}</li>)}
          {d.locations.length === 0 && <li>{d.insured.address}</li>}
        </ol>
        {d.units.length > 0 && (
          <>
            <h2 className="mb-3 mt-8 text-center text-base font-extrabold">Schedule of Covered Units</h2>
            <table className="w-full text-left text-[11px]">
              <thead><tr className="border-b border-stone-400"><th className="py-1">#</th><th>Year, make and model</th><th>Type</th><th>VIN</th><th className="text-right">Stated amount</th></tr></thead>
              <tbody>
                {d.units.map((u, i) => (
                  <tr key={u.vin} className="border-b border-stone-200"><td className="py-1">{i + 1}</td><td>{u.year} {u.make} {u.model}</td><td>{u.type}</td><td className="font-mono">{u.vin}</td><td className="text-right">{whole(u.stated)}</td></tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </Sheet>

      {/* Page 5: TRIA */}
      <Sheet>
        <h2 className="text-center text-sm font-extrabold">POLICYHOLDER DISCLOSURE<br />NOTICE OF TERRORISM INSURANCE COVERAGE</h2>
        <p className="mt-4 text-justify text-[11px]">You are hereby notified that under the Terrorism Risk Insurance Act, as amended ("TRIA"), you have a right to purchase insurance coverage for losses arising out of acts of terrorism, as defined in Section 102(1) of the Act. Coverage for certified acts of terrorism is partially reimbursed by the United States under a formula established by federal law. Your policy may contain other exclusions which might affect your coverage, such as an exclusion for nuclear events. The Act contains a $100 billion cap that limits U.S. Government reimbursement as well as insurers' liability for losses resulting from certified acts of terrorism. The premium charged for this coverage is provided below and does not include any charges for the portion of loss covered by the federal government under the Act.</p>
        <div className={`mt-6 text-[11px] ${boxed}`}>
          <div className="flex items-center gap-3 border-b border-stone-700 p-2"><span className="inline-block h-4 w-4 border border-stone-800 text-center leading-4">{d.tria.selected ? 'X' : ''}</span><span className="flex-1">I hereby elect to purchase coverage for acts of terrorism for a prospective premium of USD</span><b>{money(d.tria.amount)}</b></div>
          <div className="flex items-center gap-3 p-2"><span className="inline-block h-4 w-4 border border-stone-800" /><span>I hereby elect to have coverage for acts of terrorism excluded from my policy. I understand that I will have no coverage for losses arising from terrorism.</span></div>
        </div>
        <div className="mt-14 grid grid-cols-2 gap-10 text-center text-[11px]">
          {['Policyholder/Applicant’s Signature', 'On behalf of Insurer', 'Print Name', 'Policy Name', 'Date'].map((l) => <div key={l} className="border-t border-stone-700 pt-1">{l}</div>)}
        </div>
      </Sheet>

      {/* Page 6: surplus lines tax filing, non-admitted only */}
      {!d.admitted && (
        <Sheet footer={d.release}>
          <h2 className="mb-5 text-center text-sm font-extrabold">SURPLUS LINES TAX FILING CONFIRMATION</h2>
          <div className="space-y-2 text-[11px]">
            <div><b>Named Insured:</b> {d.insured.name}</div>
            <div><b>Policy/Quote Number:</b> {d.quoteNo}</div>
            <div><b>Policy Effective Date:</b> {day(d.effective)}</div>
            <div><b>Home State for the Surplus Lines filing:</b> TX</div>
            {['Name of Surplus Lines Licensee', 'Surplus Lines License Number', 'Expiration Date of Surplus Lines License', 'Name of Individual Completing This Form'].map((l) => <div key={l}><b>{l}:</b> <span className="inline-block w-64 border-b border-stone-600" /></div>)}
          </div>
          <div className={`mt-5 grid grid-cols-2 text-[11px] ${boxed}`}>
            <div className="border-b border-r border-stone-700 p-2">Total Premium: <b>{money(d.premium + (d.tria.selected ? d.tria.amount : 0))}</b></div>
            <div className="border-b border-stone-700 p-2">Fees: <b>{money(feesTotal)}</b></div>
            <div className="border-b border-r border-stone-700 p-2">Stamping Fee: <b>{money(d.stamping)}</b></div>
            <div className="border-b border-stone-700 p-2">&nbsp;</div>
            <div className="border-r border-stone-700 p-2">Surplus Lines Tax: <b>{money(d.slTax)}</b></div>
            <div className="p-2">Total Amount Paid To State: <b>{money(stateAmount)}</b></div>
          </div>
          <div className="mt-8 grid grid-cols-2 gap-10 text-[11px]"><div className="border-t border-stone-700 pt-1">Signature</div><div className="border-t border-stone-700 pt-1">Date</div></div>
        </Sheet>
      )}
    </div>,
    document.body,
  );
}
