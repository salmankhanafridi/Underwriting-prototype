import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, FileText, X } from 'lucide-react';
import { ACORD_REFERENCES } from './AcordReferencePreview';
import { ACORD_DOCUMENTS, REQUIRED_DOCUMENTS } from './TriageDocuments';
import type { BrokerDocument, DocumentStatus, DocumentStatuses, MissingAcordField } from './TriageDocuments';

type Coverage = { coverageCode: string; limit?: string; deductible?: string };
type Requirements = { forms: string[]; documents: string[] };
type SampleCase = {
  insured: { name?: string; address?: string; effectiveDate?: string; primaryContact?: string; naics?: string };
  brokerSubmissionFields?: { name: string; value: string }[];
  acordDetails?: {
    form127?: { operationsDescription?: string };
    drivers?: { firstName?: string; lastName?: string; dateOfBirth?: string; licenseNumber?: string; licenseState?: string; yearsOfExperience?: number }[];
    vehicles?: { year?: number; make?: string; model?: string; vin?: string; statedAmount?: number; garagingAddress?: string; licensePlate?: string }[];
  };
};
type Assessment = { name: string; context: string; status: 'Present' | 'Missing' | 'Unavailable' };

const AUTO_REQUIREMENTS: Record<string, Requirements> = {
  AUTO_LIABILITY: { forms: ['125', '163'], documents: ['loss-runs', 'schedule'] },
  PHYSICAL_DAMAGE: { forms: ['125', '129'], documents: ['loss-runs', 'schedule'] },
  UNINSURED_MOTORIST: { forms: ['125', '163'], documents: ['loss-runs', 'schedule'] },
  MOTOR_TRUCK_CARGO: { forms: ['125', '129'], documents: ['loss-runs', 'schedule'] },
  CARGO: { forms: ['125', '129'], documents: ['loss-runs', 'schedule'] }
};

const CARRIER_REQUIREMENTS: Record<string, Record<string, Requirements>> = {
  'Northstar Mutual': AUTO_REQUIREMENTS,
  'Example Insurance Company (NAIC 12345)': AUTO_REQUIREMENTS
};

const FORM_NAMES: Record<string, string> = {
  '125': 'Commercial insurance application',
  '129': 'Vehicle schedule',
  '163': 'Driver schedule'
};

const coverageName = (code: string) => code.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());

function assess(name: string, context: string, value: string | number | undefined): Assessment {
  const text = value == null ? '' : String(value).trim();
  return {
    name,
    context,
    status: !text ? 'Missing' : /redacted/i.test(text) ? 'Unavailable' : 'Present'
  };
}

function assessForm(formId: string, sample: SampleCase): Assessment[] {
  if (formId === '125') {
    const description = sample.acordDetails?.form127?.operationsDescription
      ?? sample.brokerSubmissionFields?.find((field) => field.name === 'Business operations')?.value;
    return [
      assess('Named insured', '', sample.insured.name),
      assess('Mailing address', '', sample.insured.address),
      assess('Effective date', '', sample.insured.effectiveDate),
      assess('Primary contact', '', sample.insured.primaryContact),
      assess('Industry / NAICS', '', sample.insured.naics),
      assess('Business operations', '', description)
    ];
  }
  if (formId === '163') {
    const drivers = sample.acordDetails?.drivers;
    if (!drivers?.length) return ['Driver name', 'Date of birth', 'License number', 'License state', 'Years of experience']
      .map((name): Assessment => ({ name, context: 'Driver schedule', status: 'Unavailable' }));
    return drivers.flatMap((driver, index) => {
      const context = `Driver #${index + 1}`;
      const fullName = driver.firstName && driver.lastName ? `${driver.firstName} ${driver.lastName}` : '';
      return [
        assess('Driver name', context, fullName),
        assess('Date of birth', context, driver.dateOfBirth),
        assess('License number', context, driver.licenseNumber),
        assess('License state', context, driver.licenseState),
        assess('Years of experience', context, driver.yearsOfExperience)
      ];
    });
  }
  if (formId === '129') {
    const vehicles = sample.acordDetails?.vehicles;
    if (!vehicles?.length) return ['Year', 'Make', 'Model', 'VIN', 'Stated amount', 'Garaging address', 'License plate']
      .map((name): Assessment => ({ name, context: 'Vehicle schedule', status: 'Unavailable' }));
    return vehicles.flatMap((vehicle, index) => {
      const context = `Vehicle #${index + 1}`;
      return [
        assess('Year', context, vehicle.year),
        assess('Make', context, vehicle.make),
        assess('Model', context, vehicle.model),
        assess('VIN', context, vehicle.vin),
        assess('Stated amount', context, vehicle.statedAmount),
        assess('Garaging address', context, vehicle.garagingAddress),
        assess('License plate', context, vehicle.licensePlate)
      ];
    });
  }
  return [];
}

function FieldReview({
  formId, sample, fields, onClose, onTrackField
}: {
  formId: string;
  sample: SampleCase;
  fields: MissingAcordField[];
  onClose: () => void;
  onTrackField: (field: MissingAcordField) => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const reference = ACORD_REFERENCES.find((form) => form.id === formId);
  const assessments = assessForm(formId, sample);

  useEffect(() => {
    const previousFocus = document.activeElement;
    closeRef.current?.focus();
    return () => { if (previousFocus instanceof HTMLElement) previousFocus.focus(); };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
      <section role="dialog" aria-modal="true" aria-labelledby="coverage-form-title" className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#EAE4DE] bg-white shadow-2xl" onKeyDown={(event) => {
        if (event.key === 'Escape') onClose();
        if (event.key === 'Tab') {
          const focusable = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:not([disabled]), a[href]'));
          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
          else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
        }
      }}>
        <div className="flex items-start justify-between gap-3 border-b border-[#EAE4DE] bg-[#FAF8F6] px-5 py-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#9A3412]">Sample form comparison</p>
            <h2 id="coverage-form-title" className="mt-1 text-base font-bold text-[#1E1B18]">ACORD {formId} · {FORM_NAMES[formId]}</h2>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close form comparison" className="rounded-lg p-2 text-stone-500 hover:bg-white"><X className="h-4 w-4" /></button>
        </div>
        <div className="space-y-3 overflow-y-auto p-5 text-xs">
          <p className="rounded-lg bg-amber-50 p-3 text-amber-900">
            Simulated comparison against illustrative structured case data, not the submitted ACORD PDF. No backend model or document extraction is connected. Missing means absent from sample case data; unavailable means the data is absent or redacted and cannot be assessed. Review manually before tracking.
          </p>
          {reference ? (
            <a href={reference.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#9A3412] hover:underline">Open blank ACORD {formId} reference ↗</a>
          ) : <p className="text-stone-500">No blank reference PDF is available for this form.</p>}
          <div className="divide-y divide-[#EAE4DE] rounded-lg border border-[#EAE4DE]">
            {assessments.map((field) => {
              const tracked = fields.find((item) => item.formId === formId && item.name.toLowerCase() === field.name.toLowerCase() && item.context.toLowerCase() === field.context.toLowerCase());
              return (
                <div key={`${field.context}-${field.name}`} className="flex flex-wrap items-center justify-between gap-2 p-3">
                  <div>
                    <div className="font-semibold text-[#1E1B18]">{field.name}{field.context && ` · ${field.context}`}</div>
                    <div className={`mt-1 ${field.status === 'Missing' ? 'text-amber-800' : field.status === 'Present' ? 'text-emerald-700' : 'text-stone-600'}`}>
                      {field.status} in sample data{tracked && ` · Tracking: ${tracked.status}`}
                    </div>
                  </div>
                  {field.status !== 'Present' && !tracked && (
                    <button type="button" onClick={() => onTrackField({
                      id: JSON.stringify([formId, field.name.toLowerCase(), field.context.toLowerCase()]),
                      formId, name: field.name, context: field.context, status: 'Missing'
                    })} className="rounded-lg border border-[#DCD4CC] px-2.5 py-1.5 font-semibold text-stone-700 hover:border-[#9A3412]">
                      Track as missing<span className="sr-only">: {field.name}{field.context && ` · ${field.context}`}</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
        <div className="flex justify-end border-t border-[#EAE4DE] bg-[#FAF8F6] px-5 py-3">
          <button type="button" onClick={onClose} className="rounded-lg border border-[#DCD4CC] bg-white px-4 py-2 text-xs font-semibold text-stone-700">Close</button>
        </div>
      </section>
    </div>
  );
}

export default function CoverageReview({
  carrier, product, coverages, sample, documents, statuses, fields, onStatusChange, onTrackField
}: {
  carrier: string;
  product: string;
  coverages: Coverage[];
  sample: SampleCase;
  documents: BrokerDocument[];
  statuses: DocumentStatuses;
  fields: MissingAcordField[];
  onStatusChange: (id: string, status: DocumentStatus) => void;
  onTrackField: (field: MissingAcordField) => void;
}) {
  const [coverageCode, setCoverageCode] = useState('');
  const [openForm, setOpenForm] = useState<string | null>(null);
  const requirements = CARRIER_REQUIREMENTS[carrier]?.[coverageCode];

  return (
    <section aria-labelledby="coverage-review-heading" className="overflow-hidden rounded-xl border border-[#EAE4DE] bg-white">
      <div className="bg-[#FAF8F6] px-5 py-3.5">
        <h3 id="coverage-review-heading" className="flex items-center gap-2 text-sm font-bold text-[#1E1B18]"><FileText className="h-4 w-4 text-[#9A3412]" /> Coverage requirements review</h3>
      </div>
      <div className="space-y-4 p-4 text-xs">
        <p className="text-stone-600">Choose a requested coverage to review sample carrier requirements for {carrier}{product ? ` · ${product}` : ''}. These are illustrative, not Product Studio rules or confirmed coverage eligibility. Attachment names and case data are mock; no documents are analyzed.</p>
        {coverages.length === 0 ? (
          <p role="status" className="rounded-lg bg-amber-50 p-3 text-amber-900">No requested coverages are available in this submission. Review requirements manually.</p>
        ) : (
          <label className="block font-semibold text-stone-700">
            Requested coverage
            <select value={coverageCode} onChange={(event) => setCoverageCode(event.target.value)} className="mt-1 block w-full rounded-lg border border-[#DCD4CC] bg-white px-3 py-2">
              <option value="">Select a coverage</option>
              {coverages.map((coverage) => <option key={coverage.coverageCode} value={coverage.coverageCode}>{coverageName(coverage.coverageCode)}{coverage.limit ? ` · ${coverage.limit}` : coverage.deductible ? ` · ${coverage.deductible}` : ''}</option>)}
            </select>
          </label>
        )}
        {coverageCode && !requirements && (
          <p role="status" className="flex gap-2 rounded-lg bg-amber-50 p-3 text-amber-900"><AlertTriangle className="h-4 w-4 shrink-0" /> No sample requirements are configured for this carrier and coverage. Review manually.</p>
        )}
        {requirements && (
          <>
            <div>
              <h4 className="mb-2 font-bold text-[#1E1B18]">Required ACORD forms · sample</h4>
              <div className="divide-y divide-[#EAE4DE] rounded-lg border border-[#EAE4DE]">
                {requirements.forms.map((formId) => {
                  const document = ACORD_DOCUMENTS.find((item) => item.id === `acord-${formId}`);
                  const status = document ? statuses[document.id] || 'Not reviewed' : 'Not reviewed';
                  return (
                    <div key={formId} className="flex flex-wrap items-center justify-between gap-2 p-3">
                      <div>
                        <div className="font-semibold text-[#1E1B18]">ACORD {formId} · {FORM_NAMES[formId]}</div>
                        <div className="mt-1 text-stone-500">Form-specific attachment not identified in sample metadata</div>
                        <div className="mt-1 text-stone-600">Tracking: {status}</div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {document && status !== 'Missing' && status !== 'Request recorded' && (
                          <button type="button" onClick={() => onStatusChange(document.id, 'Missing')} className="rounded-lg border border-[#DCD4CC] px-3 py-1.5 font-semibold text-stone-700 hover:border-[#9A3412]">Mark form missing<span className="sr-only">: ACORD {formId}</span></button>
                        )}
                        <button type="button" onClick={() => setOpenForm(formId)} className="rounded-lg border border-[#DCD4CC] px-3 py-1.5 font-semibold text-[#9A3412] hover:border-[#9A3412]">Review fields<span className="sr-only"> for ACORD {formId}</span></button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div>
              <h4 className="mb-2 font-bold text-[#1E1B18]">Other pre-bind documents · sample</h4>
              <div className="divide-y divide-[#EAE4DE] rounded-lg border border-[#EAE4DE]">
                {requirements.documents.map((id) => {
                  const requirement = REQUIRED_DOCUMENTS.find((item) => item.id === id);
                  if (!requirement) return null;
                  const attachments = documents.filter((document) => document.requirementId === id);
                  const status = statuses[id] || 'Not reviewed';
                  return (
                    <div key={id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                      <div>
                        <div className="font-semibold text-[#1E1B18]">{requirement.name}</div>
                        <div className="mt-1 text-stone-500">{attachments.length ? `Sample metadata: ${attachments.map((item) => item.file).join(', ')}` : 'Potentially missing: no matching sample attachment'}</div>
                        <div className="mt-1 text-stone-600">Tracking: {status}</div>
                      </div>
                      {status !== 'Missing' && status !== 'Request recorded' && (
                        <button type="button" onClick={() => onStatusChange(id, 'Missing')} className="rounded-lg border border-[#DCD4CC] px-3 py-1.5 font-semibold text-stone-700 hover:border-[#9A3412]">Mark missing<span className="sr-only">: {requirement.name} for {coverageName(coverageCode)}</span></button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
            <p className="text-stone-500">Confirm missing items to add them to the tracking list below. Only tracked missing items block the next step; requests and verification are manual.</p>
          </>
        )}
      </div>
      {openForm && <FieldReview formId={openForm} sample={sample} fields={fields} onClose={() => setOpenForm(null)} onTrackField={onTrackField} />}
    </section>
  );
}
