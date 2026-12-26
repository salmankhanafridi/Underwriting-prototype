import React, { useState } from 'react';
import { AlertTriangle, Eye, FileText } from 'lucide-react';
import { ACORD_REFERENCES } from './AcordReferencePreview';
import type { AcordReference } from './AcordReferencePreview';

export const REQUIRED_DOCUMENTS = [
  { id: 'application', name: 'Signed insurance application', detail: 'Completed and signed application' },
  { id: 'loss-runs', name: 'Loss run reports', detail: 'Recent loss history, typically five years' },
  { id: 'financials', name: 'Financial statement / revenue summary', detail: 'Supporting financial information' },
  { id: 'license', name: 'Business license', detail: 'Applicable license or registration' },
  { id: 'schedule', name: 'Exposure / vehicle schedule', detail: 'Applicable locations, vehicles or exposures' }
];

export const ACORD_DOCUMENTS = [
  { id: 'acord-125', name: 'ACORD 125 · Commercial insurance application', detail: 'Form-specific attachment' },
  { id: 'acord-129', name: 'ACORD 129 · Vehicle schedule', detail: 'Form-specific attachment' },
  { id: 'acord-163', name: 'ACORD 163 · Driver schedule', detail: 'Form-specific attachment' }
];

export type DocumentStatus = 'Not reviewed' | 'Missing' | 'Request recorded' | 'Received' | 'Verified';
export type DocumentStatuses = Record<string, DocumentStatus>;
export type BrokerDocument = {
  label: string;
  file: string;
  type: string;
  size: string;
  via: string;
  requirementId?: string;
};
export type MissingAcordField = {
  id: string;
  formId: string;
  name: string;
  context: string;
  status: Exclude<DocumentStatus, 'Not reviewed'>;
};

const isMissing = (status: DocumentStatus) => status === 'Missing' || status === 'Request recorded';

export const hasMissingTriageItems = (statuses: DocumentStatuses = {}, fields: MissingAcordField[] = []) =>
  Object.values(statuses).some(isMissing) || fields.some((field) => isMissing(field.status));

export default function TriageDocuments({
  statuses,
  fields,
  brokerName,
  documents,
  onViewDocument,
  onViewForm,
  onStatusChange,
  onAddField,
  onFieldStatusChange,
  onRemoveField
}: {
  statuses: DocumentStatuses;
  fields: MissingAcordField[];
  brokerName: string;
  documents: BrokerDocument[];
  onViewDocument: (document: BrokerDocument) => void;
  onViewForm: (form: AcordReference) => void;
  onStatusChange: (id: string, status: DocumentStatus) => void;
  onAddField: (field: MissingAcordField) => void;
  onFieldStatusChange: (id: string, status: MissingAcordField['status']) => void;
  onRemoveField: (id: string) => void;
}) {
  const [formId, setFormId] = useState(ACORD_REFERENCES[0].id);
  const [fieldName, setFieldName] = useState('');
  const [fieldContext, setFieldContext] = useState('');
  const [fieldError, setFieldError] = useState('');
  const selectedForm = ACORD_REFERENCES.find((form) => form.id === formId);
  const missingCount = Object.values(statuses).filter(isMissing).length;
  const missingFieldCount = fields.filter((field) => isMissing(field.status)).length;
  const documentsToReview = [...REQUIRED_DOCUMENTS, ...ACORD_DOCUMENTS.filter((document) => statuses[document.id])];
  const requestedDocuments = documentsToReview.filter((document) => statuses[document.id] === 'Request recorded');
  const requestedFields = fields.filter((field) => field.status === 'Request recorded');

  const addField = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = fieldName.trim();
    const context = fieldContext.trim();
    if (!name) {
      setFieldError('Enter the missing field name.');
      return;
    }
    if (fields.some((field) => field.formId === formId && field.name.toLowerCase() === name.toLowerCase() && field.context.toLowerCase() === context.toLowerCase())) {
      setFieldError('This form, field and context are already being tracked.');
      return;
    }
    const id = JSON.stringify([formId, name.toLowerCase(), context.toLowerCase()]);
    onAddField({ id, formId, name, context, status: 'Missing' });
    setFieldName('');
    setFieldContext('');
    setFieldError('');
  };

  return (
    <section aria-labelledby="triage-documents-heading" className="overflow-hidden rounded-xl border border-[#EAE4DE] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FAF8F6] px-5 py-3.5">
        <h3 id="triage-documents-heading" className="flex items-center gap-2 text-sm font-bold text-[#1E1B18]">
          <FileText className="h-4 w-4 text-[#9A3412]" aria-hidden="true" />
          Required documents
        </h3>
        <span className="text-xs font-semibold text-stone-600">{missingCount} documents missing · {missingFieldCount} fields missing</span>
      </div>
      <div className="space-y-3 p-4">
        <p className="text-xs text-stone-600">
          Sample global list; Product Studio is not connected. Review applicability and document availability manually for this case.
          Attachment views show mock metadata only; the original files are not available in this prototype.
        </p>
        {(missingCount > 0 || missingFieldCount > 0) && (
          <p role="status" className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            These manually tracked items do not automatically block progression. Review the stage-specific requirement mapping above.
          </p>
        )}
        <div className="divide-y divide-[#EAE4DE] rounded-lg border border-[#EAE4DE]">
          {documentsToReview.map((document) => {
            const status = statuses[document.id] || 'Not reviewed';
            const attachments = documents.filter((attachment) => attachment.requirementId === document.id);
            return (
              <div key={document.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
                <div>
                  <div className="text-xs font-bold text-[#1E1B18]">{document.name}</div>
                  <div className="mt-1 text-[11px] text-stone-500">{document.detail}</div>
                  <div className={`mt-1 text-[11px] font-semibold ${status === 'Missing' || status === 'Request recorded' ? 'text-amber-800' : status === 'Verified' ? 'text-emerald-700' : 'text-stone-600'}`}>
                    {status}{status === 'Request recorded' && ' · not sent through portal'}
                  </div>
                  {attachments.length === 0 && <div className="mt-1 text-[11px] text-stone-500">No matching attachment available</div>}
                </div>
                <div className="flex flex-wrap gap-2">
                  {attachments.map((attachment, index) => (
                    <button key={`${attachment.file}-${index}`} type="button" onClick={() => onViewDocument(attachment)} aria-label={`View attachment details: ${document.name} · ${attachment.file}`} title={`View attachment details: ${attachment.file}`} className="inline-flex items-center gap-1 rounded-lg border border-[#DCD4CC] px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:border-[#9A3412]">
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" /> View details
                    </button>
                  ))}
                  {status !== 'Missing' && status !== 'Request recorded' && (
                    <button type="button" onClick={() => onStatusChange(document.id, 'Missing')} className="rounded-lg border border-[#DCD4CC] px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:border-[#9A3412]">
                      Mark missing<span className="sr-only">: {document.name}</span>
                    </button>
                  )}
                  {status === 'Missing' && (
                    <button type="button" onClick={() => onStatusChange(document.id, 'Request recorded')} className="rounded-lg bg-[#9A3412] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#7C2D12]">
                      Record broker request<span className="sr-only">: {document.name}</span>
                    </button>
                  )}
                  {status !== 'Received' && status !== 'Verified' && (
                    <button type="button" onClick={() => onStatusChange(document.id, 'Received')} className="rounded-lg border border-[#DCD4CC] px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:border-[#9A3412]">
                      Mark received<span className="sr-only">: {document.name}</span>
                    </button>
                  )}
                  {status === 'Received' && (
                    <button type="button" onClick={() => onStatusChange(document.id, 'Verified')} className="rounded-lg bg-[#9A3412] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#7C2D12]">
                      Verify<span className="sr-only">: {document.name}</span>
                    </button>
                  )}
                  {(status === 'Missing' || status === 'Request recorded') && (
                    <button type="button" onClick={() => onStatusChange(document.id, 'Not reviewed')} className="rounded-lg border border-[#DCD4CC] px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:border-[#9A3412]">
                      Marked missing in error<span className="sr-only">: {document.name}</span>
                    </button>
                  )}
                  {(status === 'Received' || status === 'Verified') && (
                    <button type="button" onClick={() => onStatusChange(document.id, 'Not reviewed')} className="rounded-lg border border-[#DCD4CC] px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:border-[#9A3412]">
                      Reset<span className="sr-only">: {document.name}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <div className="border-t border-[#EAE4DE] pt-4">
          <h4 className="text-sm font-bold text-[#1E1B18]">Incomplete ACORD fields</h4>
          <p className="mt-1 text-xs text-stone-600">
            Identify the form and missing field manually. Use context to identify a specific driver, vehicle or section; do not enter sensitive values.
          </p>
          <form onSubmit={addField} className="mt-3 grid gap-2 sm:grid-cols-2">
            <label className="text-xs font-semibold text-stone-700">
              ACORD form
              <select value={formId} onChange={(event) => setFormId(event.target.value)} className="mt-1 w-full rounded-lg border border-[#DCD4CC] bg-white px-3 py-2">
                {ACORD_REFERENCES.map((form) => <option key={form.id} value={form.id}>{form.title} · {form.description}</option>)}
              </select>
            </label>
            <label className="text-xs font-semibold text-stone-700">
              Missing field *
              <input value={fieldName} onChange={(event) => setFieldName(event.target.value)} list="acord-field-suggestions" placeholder="e.g. Date of birth" aria-describedby={fieldError ? 'acord-field-error' : undefined} className="mt-1 w-full rounded-lg border border-[#DCD4CC] px-3 py-2" />
              <datalist id="acord-field-suggestions">
                {selectedForm?.sample.map(([label]) => <option key={label} value={label} />)}
              </datalist>
            </label>
            <label className="text-xs font-semibold text-stone-700 sm:col-span-2">
              Section or clarification (optional)
              <input value={fieldContext} onChange={(event) => setFieldContext(event.target.value)} placeholder="e.g. Driver #1" className="mt-1 w-full rounded-lg border border-[#DCD4CC] px-3 py-2" />
            </label>
            {fieldError && <p id="acord-field-error" role="alert" className="text-xs text-red-700 sm:col-span-2">{fieldError}</p>}
            <div className="sm:col-span-2">
              <div className="flex flex-wrap gap-2">
                <button type="submit" className="rounded-lg bg-[#9A3412] px-3 py-2 text-xs font-semibold text-white hover:bg-[#7C2D12]">Add missing field</button>
                {selectedForm && (
                  <button type="button" onClick={() => onViewForm(selectedForm)} aria-label={`View ${selectedForm.title} blank reference`} className="inline-flex items-center gap-1 rounded-lg border border-[#DCD4CC] px-3 py-2 text-xs font-semibold text-stone-700 hover:border-[#9A3412]">
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" /> View {selectedForm.title} reference
                  </button>
                )}
              </div>
            </div>
          </form>
          {fields.length > 0 && (
            <div className="mt-3 divide-y divide-[#EAE4DE] rounded-lg border border-[#EAE4DE]">
              {fields.map((field) => {
                const form = ACORD_REFERENCES.find((reference) => reference.id === field.formId);
                const formTitle = form?.title || `ACORD ${field.formId}`;
                const fieldLabel = `${formTitle} · ${field.name}${field.context ? ` · ${field.context}` : ''}`;
                return (
                  <div key={field.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
                    <div>
                      <div className="text-xs font-bold text-[#1E1B18]">{fieldLabel}</div>
                      <div className={`mt-1 text-[11px] font-semibold ${isMissing(field.status) ? 'text-amber-800' : field.status === 'Verified' ? 'text-emerald-700' : 'text-stone-600'}`}>
                        {field.status}{field.status === 'Request recorded' && ' · not sent through portal'}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {form && (
                        <button type="button" onClick={() => onViewForm(form)} aria-label={`View ${formTitle} blank reference for ${field.name}${field.context ? ` · ${field.context}` : ''}`} className="inline-flex items-center gap-1 rounded-lg border border-[#DCD4CC] px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:border-[#9A3412]">
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" /> View reference
                        </button>
                      )}
                      {field.status === 'Missing' && (
                        <button type="button" onClick={() => onFieldStatusChange(field.id, 'Request recorded')} className="rounded-lg bg-[#9A3412] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#7C2D12]">Record broker request<span className="sr-only">: {fieldLabel}</span></button>
                      )}
                      {isMissing(field.status) && (
                        <button type="button" onClick={() => onFieldStatusChange(field.id, 'Received')} className="rounded-lg border border-[#DCD4CC] px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:border-[#9A3412]">Mark details received<span className="sr-only">: {fieldLabel}</span></button>
                      )}
                      {field.status === 'Received' && (
                        <button type="button" onClick={() => onFieldStatusChange(field.id, 'Verified')} className="rounded-lg bg-[#9A3412] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#7C2D12]">Verify details<span className="sr-only">: {fieldLabel}</span></button>
                      )}
                      {(field.status === 'Received' || field.status === 'Verified') && (
                        <button type="button" onClick={() => onFieldStatusChange(field.id, 'Missing')} className="rounded-lg border border-[#DCD4CC] px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:border-[#9A3412]">Mark missing again<span className="sr-only">: {fieldLabel}</span></button>
                      )}
                      <button type="button" onClick={() => onRemoveField(field.id)} className="rounded-lg border border-[#DCD4CC] px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:border-[#9A3412]">{isMissing(field.status) ? 'Remove (entered in error)' : 'Remove'}<span className="sr-only">: {fieldLabel}</span></button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        {(requestedDocuments.length > 0 || requestedFields.length > 0) && (
          <div className="rounded-lg border border-[#E8CFC3] bg-[#FDF4F0] p-3 text-xs text-stone-700">
            <div className="font-bold text-[#1E1B18]">Request for {brokerName} · not sent</div>
            {requestedDocuments.length > 0 && <p className="mt-1">Documents: {requestedDocuments.map((document) => document.name).join(', ')}.</p>}
            {requestedFields.length > 0 && (
              <ul className="mt-1 list-inside list-disc">
                {requestedFields.map((field) => (
                  <li key={field.id}>ACORD {field.formId}: {field.name}{field.context ? ` (${field.context})` : ''}</li>
                ))}
              </ul>
            )}
          </div>
        )}
        <p className="text-[11px] text-stone-500">
          Prototype only: changes are kept while the app is open. Contact the broker separately; receipt and verification are manual and do not upload documents or update form data.
        </p>
      </div>
    </section>
  );
}
