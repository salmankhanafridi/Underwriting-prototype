import React, { useState } from 'react';
import { ExternalLink, Loader2, RefreshCw, ThumbsDown, ThumbsUp } from 'lucide-react';
import { declineEmailDraft, shouldDecline } from './webReviewModel';
import type { Indicator, WebReviewResult } from './webReviewModel';

type Props = {
  insuredName: string;
  producerName: string;
  brokerAgency: string;
  continueLabel?: string;
  result: WebReviewResult | null;
  scanning: boolean;
  onRescan: () => void;
  onContinue: () => void;
  onDecline: (emailText: string) => void;
  onOverride: (reason: string) => void;
};

const RISK_STYLE = {
  Low: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Moderate: 'bg-amber-50 text-amber-800 border-amber-200',
  High: 'bg-rose-50 text-rose-800 border-rose-200'
};

const IndicatorList = ({ title, items, tone }: { title: string; items: Indicator[]; tone: 'good' | 'bad' }) => (
  <div className="rounded-xl border border-[#EAE4DE] bg-white">
    <div className="px-4 py-2.5 border-b border-[#EAE4DE] flex items-center gap-2 text-xs font-semibold text-stone-800">
      {tone === 'good' ? <ThumbsUp className="w-3.5 h-3.5 text-emerald-700" /> : <ThumbsDown className="w-3.5 h-3.5 text-rose-700" />}
      {title} ({items.length})
    </div>
    {items.length === 0 ? (
      <div className="px-4 py-3 text-xs text-stone-500">None found</div>
    ) : (
      <ul className="divide-y divide-[#F3EFEA]">
        {items.map((i) => (
          <li key={i.id} className="px-4 py-3">
            <div className="text-xs font-semibold text-stone-900">{i.title}</div>
            <div className="mt-0.5 text-xs text-stone-600">{i.detail}</div>
            <a href={i.sourceUrl} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-[11px] text-[#9A3412] hover:underline">
              {i.source} · {i.date}
              <ExternalLink className="w-3 h-3" />
            </a>
          </li>
        ))}
      </ul>
    )}
  </div>
);

export default function WebReview({ insuredName, producerName, brokerAgency, continueLabel = 'Continue to market placement →', result, scanning, onRescan, onContinue, onDecline, onOverride }: Props) {
  const [overriding, setOverriding] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const [reason, setReason] = useState('');

  if (scanning || !result) {
    return (
      <div className="px-6 py-10 flex flex-col items-center gap-3 text-center">
        <Loader2 className="w-6 h-6 animate-spin text-[#9A3412]" />
        <div className="text-sm font-semibold text-stone-900">Reviewing {insuredName}</div>
        <div className="text-xs text-stone-500">Checking safety records, court filings, news and customer reviews</div>
      </div>
    );
  }

  const decline = shouldDecline(result);
  const good = result.indicators.filter((i) => i.kind === 'good');
  const bad = result.indicators.filter((i) => i.kind === 'bad');

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[#EAE4DE] bg-white p-4 flex items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">Web review</div>
          <div className="mt-1 text-sm font-semibold text-stone-900">{insuredName}</div>
          <div className="mt-0.5 text-[11px] text-stone-500">{result.sources.join(' · ')}</div>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="text-2xl font-semibold text-stone-900 leading-none">{result.estimatedClaims}</div>
            <div className="mt-1 text-[11px] text-stone-500">Estimated claims</div>
          </div>
          <span className={`px-2.5 py-1 rounded-full border text-xs font-semibold ${RISK_STYLE[result.risk]}`}>{result.risk} risk</span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <IndicatorList title="Good indicators" items={good} tone="good" />
        <IndicatorList title="Bad indicators" items={bad} tone="bad" />
      </div>

      {bad.length > 0 && <div className="rounded-xl border border-[#EAE4DE] bg-[#FAF8F6] px-4 py-3 text-xs text-stone-700">{result.reasoning}</div>}

      {result.override && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          Overridden by {result.override.by}: {result.override.reason}
        </div>
      )}

      {decline && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 space-y-3">
          <div className="text-xs font-semibold text-rose-900">Decline recommended: {result.estimatedClaims} estimated claims</div>
          {overriding && (
            <div className="space-y-2">
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={2}
                placeholder="Reason for overriding"
                className="w-full rounded-lg border border-[#DCD4CC] bg-white px-3 py-2 text-xs"
              />
              <button
                type="button"
                disabled={!reason.trim()}
                onClick={() => { onOverride(reason.trim()); setOverriding(false); setReason(''); }}
                className="px-3 py-1.5 rounded-lg bg-stone-800 text-white text-xs font-semibold disabled:opacity-40"
              >
                Confirm override
              </button>
            </div>
          )}
        </div>
      )}

      <div className="flex items-center justify-between">
        <button type="button" onClick={onRescan} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DCD4CC] bg-white text-xs font-semibold text-stone-700">
          <RefreshCw className="w-3.5 h-3.5" />
          Re-scan
        </button>
        <div className="flex items-center gap-2">
          {decline && (
            <>
              <button type="button" onClick={() => setOverriding((v) => !v)} className="px-3 py-1.5 rounded-lg border border-[#DCD4CC] bg-white text-xs font-semibold text-stone-700">Override</button>
              <button type="button" onClick={() => setDraft(declineEmailDraft(insuredName, producerName, result))} className="px-3 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold">Decline &amp; notify broker</button>
            </>
          )}
          <button
            type="button"
            disabled={decline}
            onClick={onContinue}
            className="px-4 py-1.5 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white text-xs font-semibold disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {continueLabel}
          </button>
        </div>
      </div>
      {draft !== null && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-stone-900/50 p-4">
          <div className="w-full max-w-xl rounded-2xl bg-white shadow-2xl">
            <div className="px-5 py-4 border-b border-[#EAE4DE]">
              <div className="text-sm font-semibold text-stone-900">Decline {insuredName}</div>
              <div className="mt-0.5 text-xs text-stone-500">To {producerName} · {brokerAgency}</div>
            </div>
            <div className="p-5">
              <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={12} className="w-full rounded-lg border border-[#DCD4CC] px-3 py-2 text-xs text-stone-800" />
            </div>
            <div className="px-5 py-3 border-t border-[#EAE4DE] flex justify-end gap-2">
              <button type="button" onClick={() => setDraft(null)} className="px-4 py-1.5 rounded-lg border border-[#DCD4CC] bg-white text-xs font-semibold text-stone-700">Cancel</button>
              <button type="button" onClick={() => { const text = draft; setDraft(null); onDecline(text); }} className="px-4 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold">Decline &amp; send</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
