import React, { useEffect, useRef } from 'react';
import { ArrowUpRight, X } from 'lucide-react';

export const ACORD_REFERENCES = [
  {
    id: '125',
    title: 'ACORD 125',
    description: 'Commercial insurance application',
    file: 'Acord-125-Type-in-Forms.pdf',
    url: 'https://www.redstoneinsurancebrokers.com/wp-content/uploads/2021/03/Acord-125-Type-in-Forms.pdf',
    sample: [
      ['Named insured', 'ABC Trucking LLC'],
      ['Mailing address', '100 Main Street, Dallas, TX 75001'],
      ['Agency', 'ABC Insurance Agency'],
      ['Producer', 'John Broker'],
      ['Policy effective date', '12/01/2026'],
      ['Business description', 'Interstate freight transportation']
    ]
  },
  {
    id: '163',
    title: 'ACORD 163',
    description: 'Driver schedule',
    file: 'Acord163 Driver Schedule.pdf',
    url: 'https://www.firstchoiceii.com/pdf/Acord163%20Driver%20Schedule.pdf',
    sample: [
      ['Named insured', 'ABC Trucking LLC'],
      ['Driver name', 'John Smith'],
      ['Date of birth', '05/15/1985'],
      ['License state', 'TX'],
      ['Years of experience', '15 years'],
      ['Driver status', 'Active']
    ]
  }
];

export type AcordReference = (typeof ACORD_REFERENCES)[number];

export default function AcordReferencePreview({
  form,
  onClose
}: {
  form: AcordReference;
  onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previousFocus = document.activeElement;
    closeRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="acord-preview-title"
        className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#EAE4DE] bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#EAE4DE] bg-[#FAF8F6] px-5 py-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#9A3412]">
              Reference form preview
            </p>
            <h2 id="acord-preview-title" className="mt-0.5 text-sm font-bold text-[#1E1B18]">
              {form.title} · {form.description}
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            aria-label="Close preview"
            onClick={onClose}
            className="rounded-lg p-2 text-stone-500 hover:bg-white hover:text-stone-800 focus:outline-none focus:ring-2 focus:ring-[#9A3412]/30"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="space-y-4 overflow-y-auto p-4 sm:p-5">
          <p className="text-xs leading-5 text-stone-600">
            This is a blank reference form from an external website, not a broker attachment.
            The sample data below is illustrative only; it is not inserted into the PDF or saved to this case.
          </p>
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(14rem,18rem)]">
            <div className="min-w-0 overflow-hidden rounded-lg border border-[#EAE4DE]">
              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F6F3EF] px-3 py-2">
                <span className="text-xs font-bold text-[#1E1B18]">Original blank PDF</span>
                <a
                  href={form.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#9A3412] hover:underline"
                >
                  Open original PDF <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
              <iframe
                title={`${form.title} original blank PDF`}
                src={form.url}
                className="block h-[60vh] min-h-[300px] w-full bg-[#F6F3EF]"
              />
              <p className="px-3 py-2 text-[11px] text-stone-500">
                If the preview is unavailable, use “Open original PDF”.
              </p>
            </div>
            <section aria-labelledby="acord-sample-heading" className="rounded-lg border border-[#EAE4DE] bg-[#FAF8F6] p-4">
              <h3 id="acord-sample-heading" className="text-xs font-bold text-[#1E1B18]">
                {form.title} sample data
              </h3>
              <p className="mt-1 text-[11px] text-stone-500">Static example · not case data</p>
              <dl className="mt-3 divide-y divide-[#EAE4DE]">
                {form.sample.map(([label, value]) => (
                  <div key={label} className="py-2">
                    <dt className="text-[11px] text-stone-500">{label}</dt>
                    <dd className="mt-0.5 text-xs font-semibold text-[#1E1B18]">{value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </div>
        </div>
      </section>
    </div>
  );
}
