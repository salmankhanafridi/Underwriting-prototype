import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { missingVehicleDetails } from './policyRules';
import { Card, Pill, Th, btn, primary } from './workspaceUi';

const usd = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;
const input = 'mt-1 w-full rounded border border-[#DCD4CC] bg-white px-2 py-1.5';
const empty = { vin: '', year: '', make: '', model: '', vehicleType: 'Tractor', statedAmount: '', garagingAddress: '' };
const FIELDS: [keyof typeof empty, string, string, string][] = [
  ['vin', 'VIN', '17-character VIN', 'sm:col-span-2'],
  ['year', 'Year', 'e.g. 2022', ''],
  ['make', 'Make', 'e.g. Freightliner', ''],
  ['model', 'Model', 'e.g. Cascadia', ''],
  ['statedAmount', 'Stated value ($)', 'e.g. 85000', ''],
  ['garagingAddress', 'Garaging address', 'Where the vehicle is kept', 'sm:col-span-2']
];

export default function VehicleScheduleCard({ vehicles, removed, bound, onAdd, onRemove, onRestore }: {
  vehicles: any[];
  removed: number[];
  bound: boolean;
  onAdd: (vehicle: any) => void;
  onRemove: (vehicle: any, reason: string) => void;
  onRestore: (vehicle: any) => void;
}) {
  const [draft, setDraft] = useState(empty);
  const [error, setError] = useState('');
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState<number | null>(null);
  const [removing, setRemoving] = useState<{ number: number; reason: string } | null>(null);
  const active = vehicles.filter((v) => !removed.includes(v.vehicleNumber));
  const incomplete = active.filter((v) => missingVehicleDetails(v).length).length;
  const nextNumber = Math.max(0, ...vehicles.map((v) => v.vehicleNumber)) + 1;
  const close = () => { setAdding(false); setError(''); setDraft(empty); };
  const add = () => {
    const vin = draft.vin.trim();
    if (!vin && !draft.make.trim()) return setError('Enter at least a VIN or a make.');
    if (vin && vehicles.some((v) => v.vin?.toLowerCase() === vin.toLowerCase())) return setError('That VIN is already on the schedule.');
    onAdd({ ...draft, vin, vehicleNumber: nextNumber, year: Number(draft.year) || '', statedAmount: Number(draft.statedAmount) || 0, usage: 'For-hire' });
    setAdded(nextNumber);
    close();
  };
  const stat = (label: string, value: React.ReactNode, warn = false) => (
    <div className={`rounded-lg border px-3 py-2 ${warn ? 'border-amber-200 bg-amber-50' : 'border-[#EAE4DE] bg-[#FAF8F6]'}`}><div className="text-[11px] text-stone-500">{label}</div><div className={`text-lg font-bold ${warn ? 'text-amber-800' : 'text-[#1E1B18]'}`}>{value}</div></div>
  );

  return (
    <Card title="Vehicle schedule">
      <div className="space-y-3">
        <div className="grid grid-cols-3 gap-2">
          {stat('Vehicles on the policy', active.length)}
          {stat('Total stated value', usd(active.reduce((n, v) => n + (v.statedAmount || 0), 0)))}
          {stat('Vehicles needing details', incomplete || 'None', incomplete > 0)}
        </div>
        {added !== null && <p role="status" className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-emerald-900"><span>Vehicle #{added} was added to the schedule.</span><button type="button" aria-label="Dismiss" onClick={() => setAdded(null)}><X className="w-3.5 h-3.5" /></button></p>}
        <div className="overflow-x-auto rounded-lg border border-[#EAE4DE]">
          <table className="w-full min-w-[720px] border-collapse text-left">
            <thead><tr className="bg-[#F6F3EF] text-[10px] font-bold uppercase text-stone-500"><Th>Unit</Th><Th>Vehicle</Th><Th>Type</Th><Th>VIN</Th><Th right>Value</Th><Th>Status</Th>{!bound && <Th><span className="sr-only">Action</span></Th>}</tr></thead>
            <tbody className="divide-y divide-[#F0EBE6]">
              {vehicles.map((v) => {
                const off = removed.includes(v.vehicleNumber);
                const missing = missingVehicleDetails(v);
                const asking = removing?.number === v.vehicleNumber;
                return (
                  <React.Fragment key={v.vehicleNumber}>
                    <tr className={off ? 'bg-stone-50 text-stone-400' : ''}>
                      <td className="py-2 px-3 font-semibold">#{v.vehicleNumber}</td>
                      <td className={`py-2 px-3 ${off ? 'line-through' : 'font-semibold text-[#1E1B18]'}`}>{[v.year, v.make, v.model].filter(Boolean).join(' ') || 'Not described'}</td>
                      <td className="py-2 px-3">{v.vehicleType}</td>
                      <td className="py-2 px-3 font-mono text-[11px]">{v.vin || 'No VIN'}</td>
                      <td className="py-2 px-3 text-right">{usd(v.statedAmount || 0)}</td>
                      <td className="py-2 px-3">{off ? <Pill tone="stone">Removed</Pill> : missing.length ? <span className="text-[11px] font-semibold text-amber-800">Missing {missing.join(', ')}</span> : <Pill tone="green">Complete</Pill>}</td>
                      {!bound && <td className="py-2 px-3 text-right"><button type="button" aria-label={`${off ? 'Add back' : 'Remove'} vehicle ${v.vehicleNumber}`} className={btn} onClick={() => (off ? onRestore(v) : setRemoving({ number: v.vehicleNumber, reason: '' }))}>{off ? 'Add back' : 'Remove'}</button></td>}
                    </tr>
                    {asking && !off && !bound && (
                      <tr>
                        <td colSpan={7} className="bg-[#FAF8F6] px-3 py-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <input autoFocus aria-label="Reason for removing" placeholder="Reason for removing this vehicle" value={removing!.reason} onChange={(e) => setRemoving({ number: v.vehicleNumber, reason: e.target.value })} className="flex-1 min-w-[240px] rounded border border-[#DCD4CC] bg-white px-2 py-1" />
                            <button type="button" className={primary} disabled={!removing!.reason.trim()} onClick={() => { onRemove(v, removing!.reason.trim()); setRemoving(null); }}>Remove vehicle</button>
                            <button type="button" className={btn} onClick={() => setRemoving(null)}>Cancel</button>
                          </div>
                          <p className="mt-1 text-[11px] text-stone-500">Adds a pre-bind condition and a signed form to the broker request.</p>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        {!bound && !adding && (
          <button type="button" onClick={() => { setAdding(true); setAdded(null); }} className="flex w-full items-center gap-3 rounded-xl border-2 border-dashed border-[#9A3412]/50 bg-[#FDF4F0] px-4 py-3 text-left hover:border-[#9A3412]">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#9A3412] text-white"><Plus className="w-4 h-4" /></span>
            <span><span className="block text-sm font-bold text-[#9A3412]">Add a vehicle</span><span className="block text-stone-600">A VIN or a make is required.</span></span>
          </button>
        )}
        {!bound && adding && (
          <form aria-label="Add a vehicle" onSubmit={(e) => { e.preventDefault(); add(); }} className="space-y-3 rounded-xl border-2 border-dashed border-[#9A3412]/60 bg-[#FDF4F0] p-4">
            <h4 className="text-sm font-bold text-[#9A3412]">Add a vehicle (unit #{nextNumber})</h4>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
              <label className="block"><span className="text-stone-600">Vehicle type</span>
                <select value={draft.vehicleType} onChange={(e) => setDraft({ ...draft, vehicleType: e.target.value })} className={input}><option>Tractor</option><option>Dry van trailer</option><option>Refrigerated trailer</option><option>Straight truck</option><option>Light truck</option></select>
              </label>
              {FIELDS.map(([key, label, hint, span]) => (
                <label key={key} className={`block ${span}`}><span className="text-stone-600">{label}</span>
                  <input placeholder={hint} value={draft[key]} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} className={input} />
                </label>
              ))}
            </div>
            {error && <p role="alert" className="text-red-700">{error}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" className={btn} onClick={close}>Cancel</button>
              <button type="submit" className={primary}>Add to schedule</button>
            </div>
          </form>
        )}
      </div>
    </Card>
  );
}
