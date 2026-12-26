import React from 'react';
import { FRAMEWORK, SCALE, assess, responsesFor } from './scorecardRules';
import type { CaseFacts, OwnResponse } from './scorecardRules';
import { Card, Th } from './workspaceUi';

/** The underwriter's assessment under TRUCK-QUAL v1: five weighted dimensions scored 1 to 5, an overall score and a risk grade. */
export default function RiskScorecard({ caseItem, updateCase, facts }: {
  caseItem: any;
  updateCase: (updater: (c: any) => any) => void;
  facts: CaseFacts;
}) {
  const own: Record<string, OwnResponse> = caseItem.uw?.assessment?.responses || {};
  const bound = Boolean(caseItem.ws?.boundAt);
  const result = assess(responsesFor(`ASM-${caseItem.id}`, facts, own));

  /** Empty fields go back to the case data. */
  const answer = (dimensionId: string, patch: OwnResponse) =>
    updateCase((item) => {
      const uw = item.uw || {};
      const responses = { ...(uw.assessment?.responses || {}) };
      const next = { ...(responses[dimensionId] || {}), ...patch };
      if (next.score === undefined && !next.comment && !next.evidence) delete responses[dimensionId];
      else responses[dimensionId] = next;
      return { ...item, uw: { ...uw, assessment: { ...(uw.assessment || {}), responses } } };
    });

  const worked = result.rows.filter((r) => r.response).map((r) => `(${r.weight.toFixed(2)}×${r.response!.score})`).join(' + ');
  const input = 'w-full rounded border border-[#DCD4CC] bg-white px-2 py-1 disabled:bg-[#F6F3EF]';

  return (
    <Card title="Underwriter assessment" aside={<span className="text-stone-500">{FRAMEWORK.framework_code} · scored 1 to 5, 5 is the best risk</span>}>
      <div className="space-y-3">
        <div className="overflow-x-auto rounded-lg border border-[#EAE4DE]">
          <table className="w-full min-w-[820px] border-collapse text-left">
            <thead><tr className="bg-[#F6F3EF] text-[10px] font-bold uppercase text-stone-500"><Th>Dimension</Th><Th>Weight</Th><Th>Score</Th><Th>Comment</Th><Th>Evidence</Th><Th right>Weighted</Th></tr></thead>
            <tbody className="divide-y divide-[#F0EBE6]">
              {result.rows.map((r) => {
                const mine = own[r.dimension_id] || {};
                return (
                  <tr key={r.dimension_id} className="align-top">
                    <td className="py-2 px-3"><span className="font-semibold text-[#1E1B18]">{r.name}</span><span className="block text-[11px] text-stone-500">{r.guide}</span></td>
                    <td className="py-2 px-3">{r.weight.toFixed(2)}</td>
                    <td className="py-2 px-3">
                      <select aria-label={`${r.name} score`} disabled={bound} value={r.response?.score ?? ''} onChange={(e) => answer(r.dimension_id, { score: e.target.value ? Number(e.target.value) : undefined })} className="w-16 rounded border border-[#DCD4CC] bg-white px-2 py-1 disabled:bg-[#F6F3EF]">
                        <option value="">–</option>
                        {SCALE.map((n) => <option key={n} value={n}>{n}</option>)}
                      </select>
                      {!bound && r.response?.source === 'underwriter' && <button type="button" className="mt-1 block text-[11px] text-stone-500 underline" onClick={() => answer(r.dimension_id, { score: undefined })}>Reset to case data</button>}
                    </td>
                    <td className="py-2 px-3"><input aria-label={`${r.name} comment`} disabled={bound} value={mine.comment ?? r.response?.comment ?? ''} onChange={(e) => answer(r.dimension_id, { comment: e.target.value })} className={input} /></td>
                    <td className="py-2 px-3"><input aria-label={`${r.name} evidence`} disabled={bound} value={mine.evidence ?? r.response?.evidence ?? ''} onChange={(e) => answer(r.dimension_id, { evidence: e.target.value })} placeholder="Document or source" className={input} /></td>
                    <td className="py-2 px-3 text-right tabular-nums">{r.contribution === null ? '—' : r.contribution.toFixed(2)}</td>
                  </tr>
                );
              })}
              <tr className="bg-[#FAF8F6] font-bold text-[#1E1B18]"><td className="py-2 px-3">Total</td><td className="py-2 px-3">1.00</td><td colSpan={3} /><td className="py-2 px-3 text-right tabular-nums">{result.score.toFixed(2)}</td></tr>
            </tbody>
          </table>
        </div>
        <div className="rounded-lg border border-[#EAE4DE] bg-[#FAF8F6] p-2.5 text-stone-600">
          <p className="font-semibold text-[#1E1B18]">Overall score = Σ (weight × score)</p>
          {worked && <p className="break-words">{worked} = <b>{result.score.toFixed(2)}</b></p>}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-[#E8CFC3] bg-[#FDF4F0] p-4 text-center">
            <p className="text-[10px] font-bold uppercase tracking-wider text-stone-500">Weighted overall score</p>
            <p className="text-3xl font-bold text-[#9A3412]">{result.complete ? result.score.toFixed(2) : '—'}</p>
            <p className="text-[11px] text-stone-500">out of 5</p>
          </div>
          <div className="rounded-xl border border-[#E8CFC3] bg-[#FDF4F0] p-4 text-center">
            <p className="text-[10px] font-bold uppercase tracking-wider text-stone-500">Risk grade</p>
            <p className="text-3xl font-bold text-[#9A3412]">{result.grade || '—'}</p>
            <p className="text-[11px] text-stone-500">{result.complete ? 'A 4.0+ · B 3.0 to 3.99 · C 2.0 to 2.99 · D below 2.0' : `${result.missing} dimension${result.missing === 1 ? '' : 's'} still to score`}</p>
          </div>
        </div>
      </div>
    </Card>
  );
}
