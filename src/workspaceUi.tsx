// Cards, pills and buttons shared by the case workspace screens.
import React from 'react';

export const btn = 'px-3 py-1.5 rounded-lg border border-[#DCD4CC] bg-white font-semibold text-stone-700 hover:border-[#9A3412] disabled:opacity-40 disabled:cursor-not-allowed';
export const primary = 'px-3.5 py-1.5 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white font-semibold disabled:opacity-40 disabled:cursor-not-allowed';

export function Pill({ tone, children }: { tone: 'green' | 'amber' | 'red' | 'blue' | 'stone'; children: React.ReactNode }) {
  const styles = {
    green: 'bg-emerald-50 border-emerald-200 text-emerald-800',
    amber: 'bg-amber-50 border-amber-200 text-amber-900',
    red: 'bg-red-50 border-red-200 text-red-800',
    blue: 'bg-sky-50 border-sky-200 text-sky-800',
    stone: 'bg-[#F3EFEA] border-[#EAE4DE] text-stone-700'
  };
  return <span className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-bold whitespace-nowrap ${styles[tone]}`}>{children}</span>;
}

export const Card = ({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) => (
  <section className="rounded-xl border border-[#EAE4DE] bg-white">
    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-[#EAE4DE]">
      <h3 className="text-sm font-bold text-[#1E1B18]">{title}</h3>
      {aside}
    </div>
    <div className="p-4">{children}</div>
  </section>
);

export const Th = ({ children, right }: { children: React.ReactNode; right?: boolean }) => <th className={`py-2 px-3 ${right ? 'text-right' : ''}`}>{children}</th>;
