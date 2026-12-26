// ============================================================================
// SIMULATED AGENCY EMAIL · demo only. Nothing leaves the browser: the "sent"
// email is stored on the case and a made-up reply is added a few seconds later.
// ============================================================================
import React, { useEffect, useState } from 'react';
import { Mail, Paperclip } from 'lucide-react';
import { Pill } from './workspaceUi';

export const REPLY_DELAY_MS = 30000;

export type AgencyEmail = {
  id: string;
  agencyId: string;
  sender: 'Underwriter' | 'Agency' | 'Broker';
  author: string;
  from?: string;
  to?: string;
  timestamp: string;
  subject: string;
  text: string;
  attachment?: string | null;
};

const PREMIUMS: Record<string, number> = { REEFER_BREAKDOWN: 5200, CONTINGENT_CARGO: 3100, POLLUTION: 4800 };
/** Made-up premium for the demo quotation. */
export const demoPremium = (code: string) => PREMIUMS[code] ?? 2000 + (code.length % 7) * 300;

export const emailTime = () => `Today · ${new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;

/** One email, shown inside the step it belongs to. */
export function EmailCard({ email }: { email: AgencyEmail }) {
  const ours = email.sender === 'Underwriter';
  return (
    <article aria-label={ours ? 'Email sent to agency' : email.sender === 'Broker' ? 'Email received from broker' : 'Email received from agency'} className={`rounded-lg border ${ours ? 'border-[#E8CFC3] bg-[#FDF8F5]' : 'border-emerald-200 bg-emerald-50/50'}`}>
      <header className="border-b border-black/5 px-3 py-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2 font-semibold text-[#1E1B18]"><Pill tone={ours ? 'blue' : 'green'}>{ours ? 'Email sent' : 'Email received'}</Pill>{email.author}</span>
          <span className="whitespace-nowrap text-[11px] text-stone-400">{email.timestamp} · simulated</span>
        </div>
        <div className="mt-0.5 text-stone-500">{email.subject} · {ours ? `to ${email.to}` : `from ${email.from}`}</div>
      </header>
      <pre className="whitespace-pre-wrap px-3 py-2 font-sans leading-relaxed text-stone-800">{email.text}</pre>
      {email.attachment && <div className="flex items-center gap-1 px-3 pb-2 text-[11px] text-stone-500"><Paperclip className="h-3 w-3" />{email.attachment}</div>}
    </article>
  );
}

/** Counts down to the simulated reply. */
export function ReplyCountdown({ from, dueAt }: { from: string; dueAt?: number }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, []);
  const seconds = dueAt ? Math.max(0, Math.ceil((dueAt - now) / 1000)) : 0;
  return <p role="status" className="font-semibold text-amber-800">Waiting for a reply from {from}…{seconds > 0 && ` ${seconds} sec`}</p>;
}

export function AgencyThread({ emails, waitingFor, title = 'Email with agency' }: { emails: AgencyEmail[]; waitingFor?: string; title?: string }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const latest = emails[emails.length - 1]?.id;
  if (!emails.length) return null; // no empty email box
  return (
    <section aria-label={title} className="rounded-xl border border-[#EAE4DE] bg-white text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EAE4DE] px-4 py-2.5">
        <h4 className="flex items-center gap-1.5 text-sm font-bold text-[#1E1B18]"><Mail className="h-4 w-4 text-[#9A3412]" />{title} ({emails.length})</h4>
        <Pill tone="stone">Simulated · no real email is sent</Pill>
      </div>
      <ol className="space-y-2 p-3">
        {emails.map((m) => {
          const open = openId === null ? m.id === latest : openId === m.id;
          const ours = m.sender === 'Underwriter';
          return (
            <li key={m.id} className={`rounded-lg border ${ours ? 'border-[#E8CFC3] bg-[#FDF8F5]' : 'border-emerald-200 bg-emerald-50/50'}`}>
              <button type="button" aria-expanded={open} onClick={() => setOpenId(open ? '' : m.id)} className="w-full px-3 py-2 text-left">
                <span className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 font-semibold text-[#1E1B18]"><Pill tone={ours ? 'blue' : 'green'}>{ours ? 'Sent' : 'Received'}</Pill>{m.author}</span>
                  <span className="whitespace-nowrap text-[11px] text-stone-400">{m.timestamp}</span>
                </span>
                <span className="mt-0.5 block truncate text-stone-500">{m.subject} · {ours ? `to ${m.to}` : `from ${m.from}`}</span>
              </button>
              {open && <pre className="whitespace-pre-wrap px-3 pb-2 font-sans leading-relaxed text-stone-800">{m.text}</pre>}
              {open && m.attachment && <div className="flex items-center gap-1 px-3 pb-2 text-[11px] text-stone-500"><Paperclip className="h-3 w-3" />{m.attachment}</div>}
            </li>
          );
        })}
      </ol>
      {waitingFor && <p role="status" className="animate-pulse border-t border-[#EAE4DE] px-4 py-2 font-semibold text-amber-800">Waiting for a reply from {waitingFor}…</p>}
    </section>
  );
}
