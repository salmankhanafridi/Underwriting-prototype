// ============================================================================
// CALENDAR · month and week grid (Sunday start) plus the agenda list.
// Compact inside the dashboard column; "Expand" opens a full-size grid.
// ============================================================================
import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react';

export type CalEvent = { id: string; date: string; type: string; title: string; run?: () => void };

const STYLE: Record<string, { chip: string; dot: string }> = {
  'Quote due': { chip: 'bg-blue-50 text-blue-900 border-l-blue-600', dot: 'bg-blue-600' },
  'Task due': { chip: 'bg-orange-50 text-orange-900 border-l-orange-500', dot: 'bg-orange-500' },
  'Policy expires': { chip: 'bg-purple-50 text-purple-900 border-l-purple-600', dot: 'bg-purple-600' },
  Effective: { chip: 'bg-emerald-50 text-emerald-900 border-l-emerald-600', dot: 'bg-emerald-600' }
};
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const focus = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#9A3412]';
const small = `px-2 py-1 rounded border border-[#DCD4CC] bg-white font-semibold text-stone-700 hover:border-[#9A3412] ${focus}`;

const date = (iso: string) => new Date(`${iso}T00:00:00Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (s: string, n: number) => iso(new Date(date(s).getTime() + n * 86_400_000));
const addMonths = (s: string, n: number) => iso(new Date(Date.UTC(date(s).getUTCFullYear(), date(s).getUTCMonth() + n, 1)));
const label = (s: string, o: Intl.DateTimeFormatOptions) => date(s).toLocaleDateString('en-US', { timeZone: 'UTC', ...o });
const weekStart = (s: string) => addDays(s, -date(s).getUTCDay());

type View = 'month' | 'week' | 'agenda';

export default function CalendarView({ today, events, types, agendaDays }: { today: string; events: CalEvent[]; types: string[]; agendaDays: number }) {
  const [view, setView] = useState<View>('month');
  const [cursor, setCursor] = useState(today);
  const [selected, setSelected] = useState(today);
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    if (!expanded) return undefined;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setExpanded(false);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [expanded]);

  const shown = events.filter((e) => types.includes(e.type));
  const on = (d: string) => shown.filter((e) => e.date === d);
  const run = (e: CalEvent) => { setExpanded(false); e.run?.(); };
  const move = (n: number) => {
    const next = view === 'week' ? addDays(cursor, n * 7) : addMonths(cursor, n);
    setCursor(next);
    setSelected(next);
  };
  const goToday = () => { setCursor(today); setSelected(today); };

  const days = (): string[] => {
    if (view === 'week') return Array.from({ length: 7 }, (_, n) => addDays(weekStart(cursor), n));
    const first = `${cursor.slice(0, 7)}-01`;
    const last = addDays(addMonths(first, 1), -1);
    const start = weekStart(first);
    const count = Math.ceil((date(first).getUTCDay() + Number(last.slice(8))) / 7) * 7;
    return Array.from({ length: count }, (_, n) => addDays(start, n));
  };
  const title = view === 'week'
    ? `${label(weekStart(cursor), { month: 'short', day: 'numeric' })} – ${label(addDays(weekStart(cursor), 6), { month: 'short', day: 'numeric', year: 'numeric' })}`
    : view === 'month' ? label(cursor, { month: 'long', year: 'numeric' }) : `Next ${agendaDays} days`;

  const chip = (e: CalEvent, wrap: boolean) => (
    <button key={e.id} type="button" onClick={() => run(e)} disabled={!e.run} title={`${e.type}: ${e.title}`} className={`block w-full text-left rounded border-l-[3px] px-1.5 py-1 text-[11px] leading-tight ${STYLE[e.type].chip} ${e.run ? 'hover:brightness-95' : ''} ${focus}`}>
      <span className={`block ${wrap ? '' : 'truncate'}`}>{e.title}</span>
    </button>
  );
  const dayList = (d: string) => (
    <div className="space-y-1">
      <div className="font-semibold text-[#1E1B18]">{d === today ? 'Today · ' : ''}{label(d, { weekday: 'long', month: 'short', day: 'numeric' })}</div>
      {on(d).length === 0 && <div className="text-stone-400">Nothing scheduled.</div>}
      {on(d).map((e) => (
        <button key={e.id} type="button" onClick={() => run(e)} disabled={!e.run} className={`block w-full text-left rounded border-l-[3px] px-2 py-1.5 ${STYLE[e.type].chip} ${e.run ? 'hover:brightness-95' : ''} ${focus}`}>
          <span className="block text-[10px] font-bold uppercase tracking-wide">{e.type}</span>
          <span className="block">{e.title}</span>
        </button>
      ))}
    </div>
  );

  const grid = (large: boolean) => {
    const list = days();
    const week = view === 'week';
    return (
      <div className="rounded-lg border border-[#EAE4DE] overflow-hidden">
        <div className="grid grid-cols-7 bg-[#F6F3EF] text-[11px] font-semibold text-stone-500">
          {WEEKDAYS.map((w) => <div key={w} className="px-1 py-1 text-center">{w}</div>)}
        </div>
        <div className="grid grid-cols-7 gap-px bg-[#EAE4DE]">
          {list.map((d) => {
            const items = on(d);
            const outside = !week && d.slice(0, 7) !== cursor.slice(0, 7);
            const number = <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full tabular-nums ${d === today ? 'bg-[#9A3412] text-white font-bold' : outside ? 'text-stone-400' : 'text-stone-800 font-semibold'}`}>{Number(d.slice(8))}</span>;
            const bg = d === selected ? 'bg-[#FDF4F0]' : outside ? 'bg-[#FAF8F6]' : 'bg-white';
            const name = `${label(d, { month: 'long', day: 'numeric' })}, ${items.length} event${items.length === 1 ? '' : 's'}`;
            if (large) {
              const max = week ? items.length : 3;
              return (
                <div key={d} className={`${bg} min-w-0 p-1 space-y-0.5 ${week ? 'min-h-[320px]' : 'min-h-[104px]'}`}>
                  <button type="button" aria-label={name} onClick={() => setSelected(d)} className={`rounded-full ${focus}`}>{number}</button>
                  {items.slice(0, max).map((e) => chip(e, week))}
                  {items.length > max && <button type="button" onClick={() => setSelected(d)} className={`text-[11px] font-semibold text-[#9A3412] hover:underline ${focus}`}>+{items.length - max} more</button>}
                </div>
              );
            }
            return (
              <button key={d} type="button" aria-label={name} aria-pressed={d === selected} onClick={() => setSelected(d)} className={`${bg} min-w-0 flex flex-col items-center gap-0.5 py-1 hover:bg-[#F3EFEA] ${week ? 'min-h-[64px]' : 'min-h-[46px]'} ${focus}`}>
                {number}
                <span className="flex items-center gap-0.5">
                  {items.slice(0, 3).map((e) => <span key={e.id} className={`w-1.5 h-1.5 rounded-full ${STYLE[e.type].dot}`} />)}
                  {items.length > 3 && <span className="text-[10px] leading-none text-stone-500">+{items.length - 3}</span>}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const agenda = (
    <ol className="divide-y divide-[#F0EBE6]">
      {Array.from({ length: agendaDays }, (_, n) => addDays(today, n)).map((d) => (
        <li key={d} className="flex gap-3 py-2">
          <span className={`w-20 shrink-0 font-semibold ${d === today ? 'text-[#9A3412]' : 'text-stone-600'}`}>{d === today ? 'Today' : label(d, { weekday: 'short', month: 'short', day: 'numeric' })}</span>
          <span className="flex-1 min-w-0 space-y-1">{on(d).length ? on(d).map((e) => chip(e, true)) : <span className="text-stone-400">—</span>}</span>
        </li>
      ))}
    </ol>
  );

  const toolbar = (large: boolean) => (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-1">
        {view !== 'agenda' && <>
          <button type="button" className={small} onClick={goToday}>Today</button>
          <button type="button" className={small} aria-label="Previous" onClick={() => move(-1)}><ChevronLeft className="w-3.5 h-3.5" /></button>
          <button type="button" className={small} aria-label="Next" onClick={() => move(1)}><ChevronRight className="w-3.5 h-3.5" /></button>
        </>}
        <span className="ml-1 font-bold text-[#1E1B18]">{title}</span>
      </div>
      <div className="flex items-center gap-1">
        <div role="group" aria-label="Calendar view" className="flex rounded border border-[#DCD4CC] overflow-hidden">
          {(['month', 'week', 'agenda'] as View[]).map((v) => <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={`px-2 py-1 font-semibold capitalize ${view === v ? 'bg-[#9A3412] text-white' : 'bg-white text-stone-700 hover:bg-[#F3EFEA]'} ${focus}`}>{v}</button>)}
        </div>
        {large
          ? <button type="button" className={small} aria-label="Close calendar" onClick={() => setExpanded(false)}><X className="w-3.5 h-3.5" /></button>
          : <button type="button" className={small} aria-label="Expand calendar" title="Expand" onClick={() => setExpanded(true)}><Maximize2 className="w-3.5 h-3.5" /></button>}
      </div>
    </div>
  );

  const legend = (
    <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-stone-500">
      {types.map((t) => STYLE[t] && <span key={t} className="flex items-center gap-1"><span className={`w-2 h-2 rounded-full ${STYLE[t].dot}`} />{t}</span>)}
    </div>
  );

  return (
    <div className="space-y-2">
      {toolbar(false)}
      {view === 'agenda' ? agenda : <>{grid(false)}{legend}{dayList(selected)}</>}
      {expanded && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/35 p-4" onClick={() => setExpanded(false)}>
          <div role="dialog" aria-modal="true" aria-label="Calendar" onClick={(e) => e.stopPropagation()} className="w-full max-w-6xl mt-4 rounded-xl bg-white border border-[#EAE4DE] shadow-2xl p-4 space-y-3 text-xs">
            {toolbar(true)}
            {view === 'agenda' ? agenda : <>{grid(true)}{legend}{view === 'month' && dayList(selected)}</>}
          </div>
        </div>
      )}
    </div>
  );
}
