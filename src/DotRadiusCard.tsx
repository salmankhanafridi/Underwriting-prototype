import React, { useEffect, useState } from 'react';
import { applicableRadius, brokerDot, brokerRadius, dotRecordRadius, recommendedRadius } from './policyRules';
import { Card, btn } from './workspaceUi';

const input = 'ml-1 rounded border border-[#DCD4CC] bg-white px-2 py-1 disabled:bg-[#F6F3EF] disabled:text-stone-400';

/**
 * `fmcsaDone`: false while the FMCSA check has not run, true once it has. Leave it out where there is no FMCSA check.
 * The broker's DOT number and radius show straight away; the DOT record is fetched and matched once FMCSA is done.
 */
export default function DotRadiusCard({ caseItem, updateCase, onRadius, fmcsaDone }: {
  caseItem: any;
  updateCase: (updater: (c: any) => any) => void;
  onRadius: (miles: number, source: string) => void;
  fmcsaDone?: boolean;
}) {
  const saved = caseItem.uw?.radius || {};
  const bound = Boolean(caseItem.ws?.boundAt);
  const fromBroker = brokerDot(caseItem);
  const radiusFromBroker = brokerRadius(caseItem);
  const [dotNumber, setDotNumber] = useState<string>(String(saved.dotNumber || fromBroker));
  const [declared, setDeclared] = useState<string>(String(saved.declared || radiusFromBroker?.miles || ''));
  const result = applicableRadius(Number(saved.declared), Number(saved.dot), saved.choice);
  const advice = recommendedRadius(Number(saved.declared), Number(saved.dot));
  const waiting = fmcsaDone === false;

  const store = (radius: any) => updateCase((c) => ({ ...c, uw: { ...(c.uw || {}), radius } }));
  const save = (patch: any) => {
    const next = { ...saved, dotNumber, declared: Number(declared), ...patch };
    store(next);
    const r = applicableRadius(Number(next.declared), Number(next.dot), next.choice);
    if (r) onRadius(r.miles, r.source);
  };
  const record = () => ({ dot: dotRecordRadius(dotNumber), matched: dotNumber === fromBroker, at: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) });

  // Keep the broker's radius on the case without waiting for FMCSA
  useEffect(() => {
    if (bound || saved.declared || !Number(declared)) return;
    store({ ...saved, dotNumber, declared: Number(declared) });
  }, [caseItem.id]);
  // Once the FMCSA check is done, fetch the record and match it with the broker's details
  useEffect(() => {
    if (bound || saved.dot || waiting || dotNumber.length < 5) return;
    save(record());
  }, [caseItem.id, waiting]);

  const dotFromBroker = Boolean(fromBroker) && dotNumber === fromBroker;
  return (
    <Card title="DOT number and operating radius">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {dotFromBroker
            ? <span>DOT number <b aria-label="DOT number" className="mx-1 rounded border border-[#EAE4DE] bg-[#FAF8F6] px-2 py-1">{dotNumber}</b><span className="text-stone-500">from broker information</span></span>
            : <label>DOT number<input aria-label="DOT number" disabled={bound} value={dotNumber} onChange={(e) => setDotNumber(e.target.value.replace(/\D/g, ''))} className={`${input} w-28`} /></label>}
          <label>Insured-declared radius (miles)<input type="number" min="0" aria-label="Declared radius" disabled={bound} value={declared} onChange={(e) => setDeclared(e.target.value)} onBlur={() => save({})} className={`${input} w-24`} /></label>
          {radiusFromBroker && <span className="text-stone-500">broker: {radiusFromBroker.text}</span>}
          <button type="button" className={btn} disabled={bound || waiting || dotNumber.length < 5} onClick={() => save(record())}>{waiting ? 'Waiting for FMCSA check' : 'Refresh DOT record'}</button>
        </div>
        {waiting && !saved.dot
          ? <p className="text-stone-500">Broker values will be matched with FMCSA after the check.</p>
          : result && <p>DOT-reported: <b>{saved.dot ? `${saved.dot} mi` : 'not retrieved'}</b> · applicable radius: <b>{result.miles} mi</b> · source: {result.source}{saved.at ? ` (${saved.at})` : ''}</p>}
        {!waiting && !saved.dot && dotNumber.length < 5 && <p className="text-stone-500">No DOT number in the broker information. Enter it to fetch the DOT record.</p>}
        {saved.dot && (
          <p className={saved.matched ? 'text-emerald-800' : 'text-amber-800'}>FMCSA check: DOT number {saved.matched ? `matches the broker’s (${saved.dotNumber})` : 'does not match the broker’s'}. {!Number(saved.declared) ? 'The broker gave no radius, so the FMCSA radius is used.' : Number(saved.declared) === Number(saved.dot) ? 'The requested radius matches the FMCSA radius.' : `The requested radius (${saved.declared} mi) differs from the FMCSA radius (${saved.dot} mi).`}</p>
        )}
        {result?.discrepancy && <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-900">Declared ({saved.declared} mi) and DOT ({saved.dot} mi) radius differ. Choose which one to price on.</p>}
        {advice && Number(saved.declared) > 0 && Number(saved.dot) > 0 && (
          <fieldset className="space-y-1.5 rounded-lg border border-[#EAE4DE] bg-[#FAF8F6] p-2.5" disabled={bound}>
            <legend className="px-1 font-semibold text-[#1E1B18]">Operating radius to use</legend>
            <p className="text-stone-600">{advice.reason}</p>
            {([['declared', 'Insured-requested radius', saved.declared], ['dot', 'DOT-reported radius', saved.dot]] as const).map(([key, label, miles]) => (
              <label key={key} className="flex items-center gap-2">
                <input type="radio" name={`radius-${caseItem.id}`} className="accent-[#9A3412]" checked={(saved.choice || advice.use) === key} onChange={() => save({ choice: key })} />
                {label}: <b>{miles} mi</b>{advice.use === key && <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 text-[10px] font-bold text-emerald-800">Recommended</span>}
              </label>
            ))}
            {saved.choice && saved.choice !== advice.use && <p className="text-amber-800">You chose the {saved.choice === 'dot' ? 'DOT-reported' : 'insured-requested'} radius instead of the recommendation.</p>}
          </fieldset>
        )}
      </div>
    </Card>
  );
}
