import React from 'react';
import { Download, X } from 'lucide-react';
import { buildDummyDoc, dummyPdf } from './dummyDocs';

type Props = { doc: { label?: string; file: string; type?: string; size?: string; via?: string }; caseItem: any; onClose: () => void };

export default function DocumentViewer({ doc, caseItem, onClose }: Props) {
  const d = React.useMemo(() => buildDummyDoc(doc, caseItem), [doc, caseItem]);
  const download = () => {
    const url = URL.createObjectURL(dummyPdf(d));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${doc.file.replace(/\.[a-z0-9]+$/i, '')}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="doc-title" onClick={(e) => e.stopPropagation()} className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#EAE4DE] bg-[#EFEBE6] shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-[#EAE4DE] bg-white px-5 py-3">
          <div className="min-w-0">
            <h3 id="doc-title" className="truncate text-sm font-bold text-[#1E1B18]">{doc.label || d.title}</h3>
            <div className="truncate text-[11px] text-stone-500">{doc.file}{doc.size ? ` · ${doc.size}` : ''}{doc.via ? ` · ${doc.via}` : ''}</div>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={download} className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCD4CC] bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:border-[#9A3412]"><Download className="h-3.5 w-3.5" />Download PDF</button>
            <button type="button" aria-label="Close preview" onClick={onClose} className="rounded-lg p-1.5 text-stone-400 hover:text-stone-700"><X className="h-4 w-4" /></button>
          </div>
        </div>
        <div className="overflow-y-auto p-5">
          <article className="mx-auto min-h-[520px] max-w-2xl bg-white px-10 py-9 text-[12px] leading-relaxed text-[#1E1B18] shadow-md">
            <header className="mb-5 border-b-2 border-[#1E1B18] pb-3">
              <h1 className="text-lg font-bold">{d.title}</h1>
              <div className="text-stone-600">{d.subtitle}</div>
              <div className="mt-1 font-mono text-[10px] text-stone-400">{d.ref}</div>
            </header>
            {d.sections.map((s, i) => (
              <section key={i} className="mb-5">
                {s.heading && <h2 className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-500">{s.heading}</h2>}
                {s.rows && (
                  <dl className="divide-y divide-[#EFEBE6] border-y border-[#EFEBE6]">
                    {s.rows.map(([k, v]) => <div key={k} className="grid grid-cols-[200px_1fr] gap-3 py-1.5"><dt className="text-stone-500">{k}</dt><dd className="font-medium">{v}</dd></div>)}
                  </dl>
                )}
                {s.table && (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left text-[11px]">
                      <thead><tr className="border-b border-[#1E1B18]">{s.table.head.map((h) => <th key={h} className="px-2 py-1 font-bold">{h}</th>)}</tr></thead>
                      <tbody>{s.table.rows.map((r, ri) => <tr key={ri} className="border-b border-[#EFEBE6]">{r.map((c, ci) => <td key={ci} className="px-2 py-1">{c}</td>)}</tr>)}</tbody>
                    </table>
                  </div>
                )}
                {s.text && s.text.map((t, ti) => <p key={ti} className="mb-1">{t}</p>)}
              </section>
            ))}
          </article>
        </div>
      </div>
    </div>
  );
}
