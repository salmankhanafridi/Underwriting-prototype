import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  TASK_CATEGORIES, TASK_STATUSES, addDays, blockedBy, describeTask, isActive, isDueSoon, isEscalated, isOverdue,
  isPaused, rankTask, slaCompliance
} from './taskModel';
import type { Task, TaskCategory, TaskConfig, TaskDraft } from './taskModel';

type Person = { id: string; name: string; designation: string };
type CaseOption = { id: string; insuredName: string; ownerId: string; quoteDueDate?: string; decision?: string | null };

type Props = {
  tasks: Task[];
  cases: CaseOption[];
  people: Person[];
  currentUserId: string;
  /** Admins see the team views and rules; a standard underwriter sees only their own work. */
  isAdmin: boolean;
  now: string;
  caseFilter: string;
  onCaseFilterChange: (caseId: string) => void;
  canWaive: boolean;
  config: TaskConfig;
  onConfigChange: (config: TaskConfig) => void;
  /** Requirement ids per case that are now validated, used to suggest completion. */
  receivedRequirements: Record<string, string[]>;
  verifiedBy: (task: Task) => string;
  onCreate: (draft: Omit<TaskDraft, 'id'>) => void;
  onUpdate: (taskId: string, change: Partial<Task>) => void;
  onStatusChange: (taskId: string, status: Task['status']) => void;
  onWaive: (taskId: string, reason: string) => void;
  /** Manager moves an escalated task. dueDate is '' when the deadline is fixed. */
  onReallocate: (taskId: string, assigneeId: string, dueDate: string, reason: string) => void;
  onRemoveCondition: (task: Task) => void;
  onOpenCase: (caseId: string, task: Task) => void;
};

const input = 'w-full px-3 py-2 rounded-lg border border-[#DCD4CC] bg-white text-xs';
const primary = 'px-3 py-2 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white text-xs font-semibold disabled:opacity-50';
const secondary = 'px-3 py-1.5 rounded-lg border border-[#DCD4CC] bg-white hover:border-[#9A3412] text-xs font-semibold text-stone-700';
const chip = (on: boolean) => `px-3 py-1.5 rounded-lg border text-xs font-semibold ${on ? 'bg-[#9A3412] border-[#9A3412] text-white' : 'bg-white border-[#DCD4CC] text-stone-700'}`;
const card = 'bg-white rounded-2xl border border-[#EAE4DE] p-5 shadow-2xs';
const shown = (value: string) => (value ? value.replace('T', ' ') : '—');

const URGENCY_STYLE = {
  Critical: 'bg-red-700 text-white',
  High: 'bg-red-50 text-red-700 border border-red-200',
  Medium: 'bg-amber-50 text-amber-800 border border-amber-200',
  Low: 'bg-stone-100 text-stone-600',
  Closed: 'bg-stone-100 text-stone-400'
};

const BUCKETS = ['Active', 'Overdue', 'Upcoming', 'Closed', 'All'] as const;
type Bucket = (typeof BUCKETS)[number];

const emptyForm = { caseId: '', title: '', description: '', category: 'Submission Review' as TaskCategory, assigneeId: '', priority: 'Medium' as Task['priority'], dueDate: '', status: 'Not Started', recurrenceDays: 0, dependsOn: '' };

export default function TaskManager(props: Props) {
  const { tasks, cases, people, currentUserId, isAdmin, now, caseFilter, config } = props;
  const [selectedTab, setTab] = useState<'mine' | 'team' | 'analytics' | 'rules'>('mine');
  // Switching to Standard UW while on an admin tab falls back to My Work.
  const tab = !isAdmin && (selectedTab === 'team' || selectedTab === 'rules') ? 'mine' : selectedTab;
  const [bucket, setBucket] = useState<Bucket>('Active');
  const [category, setCategory] = useState('All');
  const [member, setMember] = useState('All');
  const [selectedId, setSelectedId] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({ ...emptyForm, assigneeId: currentUserId });

  // Arriving from a case shows all of that case's tasks, whoever holds them.
  useEffect(() => {
    if (caseFilter !== 'All') {
      setTab(isAdmin ? 'team' : 'mine');
      setForm((previous) => ({ ...previous, caseId: caseFilter }));
    }
  }, [caseFilter]);

  const nameOf = (id: string) => (id === 'system' ? 'System' : id ? people.find((p) => p.id === id)?.name || id : 'Team queue');
  const insuredOf = (caseId: string) => cases.find((c) => c.id === caseId)?.insuredName || '';
  const selected = tasks.find((task) => task.id === selectedId);

  const scope = tasks.filter((task) =>
    (tab === 'mine' ? task.assigneeId === currentUserId || (task.escalatedToId === currentUserId && isActive(task)) : member === 'All' || task.assigneeId === (member === 'queue' ? '' : member)) &&
    (caseFilter === 'All' || task.caseId === caseFilter)
  );
  const inBucket = (task: Task) =>
    bucket === 'All' ? true : bucket === 'Closed' ? !isActive(task) : bucket === 'Overdue' ? isOverdue(task, now) : bucket === 'Upcoming' ? isDueSoon(task, now) : isActive(task);
  const infoReceived = (task: Task) =>
    Boolean(task.requirementIds?.length && task.requirementIds.every((id) => props.receivedRequirements[task.caseId]?.includes(id)));
  const urgency = new Map(scope.map((task) => {
    const linked = cases.find((c) => c.id === task.caseId);
    return [task.id, rankTask(task, now, {
      userId: currentUserId,
      quoteDueDate: linked && linked.decision !== 'Bind' ? linked.quoteDueDate : undefined,
      blocked: blockedBy(task, tasks).length > 0,
      infoReceived: infoReceived(task)
    })];
  }));
  const byDue = (a: Task, b: Task) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999');
  const rows = scope
    .filter((task) => inBucket(task) && (category === 'All' || task.category === category))
    .sort((a, b) => (tab === 'mine' ? urgency.get(b.id)!.score - urgency.get(a.id)!.score : 0) || byDue(a, b));

  const analyticsTasks = isAdmin ? tasks : tasks.filter((task) => task.assigneeId === currentUserId);
  const analyticsMembers = isAdmin ? [...people.map((p) => p.id), ''] : [currentUserId];
  const cards = [
    { label: 'Total tasks', value: scope.length, note: 'In this view' },
    { label: 'Overdue', value: scope.filter((t) => isOverdue(t, now)).length, note: 'Past due date' },
    { label: 'In progress', value: scope.filter((t) => t.status === 'In Progress').length, note: 'Currently working' },
    { label: 'Waiting', value: scope.filter((t) => isActive(t) && /Waiting|On Hold/.test(t.status)).length, note: 'Broker, approval or hold' },
    { label: 'Completed', value: scope.filter((t) => t.status === 'Completed').length, note: 'Successfully closed' }
  ];

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const caseId = form.caseId || cases[0]?.id;
    if (!caseId || !form.title.trim()) return;
    props.onCreate({
      caseId, title: form.title.trim(), description: form.description.trim(), category: form.category,
      assigneeId: form.assigneeId, priority: form.priority, dueDate: form.dueDate, status: form.status,
      recurrenceDays: Number(form.recurrenceDays) || 0, dependsOn: form.dependsOn ? [form.dependsOn] : []
    });
    setForm({ ...emptyForm, caseId, assigneeId: currentUserId });
    setShowCreate(false);
  };

  const badge = (task: Task) => (
    <div className="flex flex-wrap gap-1">
      <span className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold ${task.status === 'Completed' ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : task.status === 'Waived' ? 'bg-stone-100 border-stone-200 text-stone-500' : 'bg-amber-50 border-amber-200 text-amber-800'}`}>{task.status}</span>
      {isOverdue(task, now) && <span className="px-2 py-0.5 rounded-full bg-red-50 border border-red-200 text-red-700 text-[10px] font-bold">Overdue</span>}
      {isEscalated(task, now) && <span className="px-2 py-0.5 rounded-full bg-red-700 text-white text-[10px] font-bold">Escalated</span>}
      {isPaused(task) && <span className="px-2 py-0.5 rounded-full bg-stone-200 text-stone-700 text-[10px] font-semibold">SLA paused</span>}
      {isActive(task) && blockedBy(task, tasks).length > 0 && <span className="px-2 py-0.5 rounded-full bg-stone-800 text-white text-[10px] font-semibold">Blocked</span>}
      {isActive(task) && task.requirementIds?.every((id) => props.receivedRequirements[task.caseId]?.includes(id)) && <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-semibold">Info received</span>}
    </div>
  );

  const setRule = (key: 'surplusLinesFilingDays' | 'postBindReviewDays' | 'renewalReviewDays', value: string) =>
    props.onConfigChange({ ...config, rules: { ...config.rules, [key]: Math.max(0, Number(value) || 0) } });

  return (
    <main className="p-6 max-w-[1440px] w-full mx-auto space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-[#1E1B18]">Task Manager</h2>
        <button type="button" className={primary} onClick={() => setShowCreate((value) => !value)}>{showCreate ? 'Close form' : '+ Create task'}</button>
      </div>

      <div className="flex flex-wrap gap-2">
        {([['mine', 'My Work'], ['team', 'Team & Queue'], ['analytics', 'Analytics'], ['rules', 'SLA & Rules']] as const).filter(([key]) => isAdmin || key === 'mine' || key === 'analytics').map(([key, label]) => (
          <button key={key} type="button" className={chip(tab === key)} onClick={() => setTab(key)}>{label}</button>
        ))}
      </div>

      {showCreate && (
        <form onSubmit={submit} className={`${card} grid grid-cols-1 md:grid-cols-4 gap-3`}>
          <label>Linked submission
            <select className={input} value={form.caseId || cases[0]?.id} onChange={(e) => setForm({ ...form, caseId: e.target.value, dependsOn: '' })}>
              {cases.map((c) => <option key={c.id} value={c.id}>{c.id} · {c.insuredName}</option>)}
            </select>
          </label>
          <label className="md:col-span-3">Title *
            <input className={input} required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </label>
          <label className="md:col-span-4">Description
            <textarea className={input} rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </label>
          <label>Category
            <select className={input} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as TaskCategory })}>
              {TASK_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <label>Assigned to
            <select className={input} value={form.assigneeId} onChange={(e) => setForm({ ...form, assigneeId: e.target.value })}>
              <option value="">Team queue</option>
              {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <label>Priority
            <select className={input} value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as Task['priority'] })}>
              <option>High</option><option>Medium</option><option>Low</option>
            </select>
          </label>
          <label>Status
            <select className={input} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              {TASK_STATUSES.filter((s) => s !== 'Completed' && s !== 'Waived').map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
          <label>Due date &amp; time
            <input type="datetime-local" className={input} value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
            <span className="text-[10px] text-stone-400">Blank = SLA default ({config.sla[form.category].dueDays} day(s))</span>
          </label>
          <label>Depends on
            <select className={input} value={form.dependsOn} onChange={(e) => setForm({ ...form, dependsOn: e.target.value })}>
              <option value="">Nothing</option>
              {tasks.filter((t) => t.caseId === (form.caseId || cases[0]?.id) && isActive(t)).map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
            </select>
          </label>
          <label>Repeat every (days)
            <input type="number" min={0} className={input} value={form.recurrenceDays} onChange={(e) => setForm({ ...form, recurrenceDays: Number(e.target.value) })} />
          </label>
          <div className="flex items-end"><button type="submit" className={`${primary} w-full`}>Create task</button></div>
        </form>
      )}

      {(tab === 'mine' || tab === 'team') && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {cards.map((item) => (
              <div key={item.label} className={card}>
                <div className={`text-2xl font-bold ${item.label === 'Overdue' && item.value ? 'text-red-700' : 'text-[#1E1B18]'}`}>{item.value}</div>
                <div className="font-semibold">{item.label}</div>
                <div className="text-[10px] text-stone-400">{item.note}</div>
              </div>
            ))}
          </div>

          <div className={`${card} space-y-3`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                {BUCKETS.map((b) => <button key={b} type="button" className={chip(bucket === b)} onClick={() => setBucket(b)}>{b === 'Closed' ? 'Completed & Waived' : b}</button>)}
              </div>
              <div className="flex flex-wrap gap-2">
                {tab === 'team' && (
                  <select aria-label="Team member" className={`${input} !w-auto`} value={member} onChange={(e) => setMember(e.target.value)}>
                    <option value="All">All team members</option>
                    <option value="queue">Team queue (unassigned)</option>
                    {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                )}
                <select aria-label="Category" className={`${input} !w-auto`} value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="All">All categories</option>
                  {TASK_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </select>
                <select aria-label="Submission" className={`${input} !w-auto`} value={caseFilter} onChange={(e) => props.onCaseFilterChange(e.target.value)}>
                  <option value="All">All submissions</option>
                  {cases.map((c) => <option key={c.id} value={c.id}>{c.id} · {c.insuredName}</option>)}
                </select>
              </div>
            </div>

            {tab === 'mine' && (
              <p className="text-[10px] text-stone-500">
                Sorted by urgency: SLA breach and overdue age, due time, priority, bind and compliance impact, and quote due date. Blocked or paused tasks move down.
              </p>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="text-[10px] uppercase text-stone-500 border-b border-[#EAE4DE]">
                    {[...(tab === 'mine' ? ['Urgency'] : []), 'Task', 'Submission', 'Priority', 'Status', 'Assigned by', 'Assigned to', 'Created', 'Due', 'Last updated'].map((h) => <th key={h} className="py-2 px-2">{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((task) => (
                    <tr key={task.id} className="border-b border-[#F0EBE6] align-top hover:bg-[#FDF8F5]">
                      {tab === 'mine' && (
                        <td className="py-2 px-2">
                          <span title={`Score ${urgency.get(task.id)!.score}`} className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${URGENCY_STYLE[urgency.get(task.id)!.level]}`}>{urgency.get(task.id)!.level}</span>
                        </td>
                      )}
                      <td className="py-2 px-2 min-w-[220px]">
                        <button type="button" className="text-left font-semibold text-[#1E1B18] hover:text-[#9A3412]" onClick={() => setSelectedId(task.id)}>{task.title}</button>
                        <div className="text-[10px] text-stone-400">{task.category}{task.recurrenceDays > 0 && ` · repeats every ${task.recurrenceDays} days`}</div>
                        {tab === 'mine' && urgency.get(task.id)!.reasons.length > 0 && (
                          <div className="mt-0.5 text-[10px] font-semibold text-[#9A3412]">{urgency.get(task.id)!.reasons.join(' · ')}</div>
                        )}
                      </td>
                      <td className="py-2 px-2"><strong>{task.caseId}</strong><div className="text-[10px] text-stone-400">{insuredOf(task.caseId)}</div></td>
                      <td className="py-2 px-2">{task.priority}</td>
                      <td className="py-2 px-2">
                        {badge(task)}
                        {isAdmin && isEscalated(task, now) && (
                          <button type="button" className="mt-1 text-[10px] font-bold text-[#9A3412] underline" onClick={() => setSelectedId(task.id)}>Reallocate →</button>
                        )}
                      </td>
                      <td className="py-2 px-2">{nameOf(task.createdById)}</td>
                      <td className="py-2 px-2">{nameOf(task.assigneeId)}</td>
                      <td className="py-2 px-2 whitespace-nowrap">{shown(task.createdAt).slice(0, 10)}</td>
                      <td className="py-2 px-2 whitespace-nowrap">{shown(task.dueDate)}</td>
                      <td className="py-2 px-2 whitespace-nowrap">{shown(task.updatedAt)}</td>
                    </tr>
                  ))}
                  {!rows.length && <tr><td colSpan={10} className="py-6 text-center text-stone-400">No tasks match these filters.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {tab === 'analytics' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className={`${card} lg:col-span-2`}>
            <h3 className="font-bold mb-2">{isAdmin ? 'Team performance' : 'My performance'}</h3>
            <table className="w-full text-left">
              <thead><tr className="text-[10px] uppercase text-stone-500 border-b border-[#EAE4DE]">{['Member', 'Open', 'Overdue', 'Escalated', 'Completed', 'SLA compliance'].map((h) => <th key={h} className="py-2">{h}</th>)}</tr></thead>
              <tbody>
                {analyticsMembers.map((id) => {
                  const own = tasks.filter((t) => t.assigneeId === id);
                  const rate = slaCompliance(own);
                  return (
                    <tr key={id || 'queue'} className="border-b border-[#F0EBE6]">
                      <td className="py-2 font-semibold">{nameOf(id)}</td>
                      <td>{own.filter(isActive).length}</td>
                      <td>{own.filter((t) => isOverdue(t, now)).length}</td>
                      <td>{own.filter((t) => isEscalated(t, now)).length}</td>
                      <td>{own.filter((t) => t.status === 'Completed').length}</td>
                      <td>{rate === null ? 'No data' : `${rate}%`}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {([
            ['Tasks by status', TASK_STATUSES.map((s) => [s, analyticsTasks.filter((t) => t.status === s).length] as const)],
            ['Open tasks by category', TASK_CATEGORIES.map((c) => [c, analyticsTasks.filter((t) => t.category === c && isActive(t)).length] as const)]
          ] as const).map(([title, data]) => (
            <div key={title} className={card}>
              <h3 className="font-bold mb-2">{title}</h3>
              {data.map(([label, count]) => (
                <div key={label} className="flex items-center gap-2 py-1">
                  <span className="w-36 shrink-0">{label}</span>
                  <div className="flex-1 h-2 rounded-full bg-stone-100"><div className="h-2 rounded-full bg-[#9A3412]" style={{ width: `${(count / Math.max(1, ...data.map((d) => d[1]))) * 100}%` }} /></div>
                  <strong className="w-6 text-right">{count}</strong>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}

      {tab === 'rules' && (
        <div className="space-y-4">
          <p className="p-3 rounded-xl bg-[#FDF4F0] border border-[#E8CFC3] text-[#9A3412]">
            These are demo values, not regulatory advice. Compliance must confirm every state rule. Changes apply to tasks created afterwards.
          </p>
          <div className={card}>
            <h3 className="font-bold mb-2">SLA by category (days)</h3>
            <table className="w-full text-left">
              <thead><tr className="text-[10px] uppercase text-stone-500"><th>Category</th><th>Due after</th><th>Escalate after due</th></tr></thead>
              <tbody>
                {TASK_CATEGORIES.map((c) => (
                  <tr key={c}>
                    <td className="py-1">{c}</td>
                    {(['dueDays', 'escalateAfterDays'] as const).map((key) => (
                      <td key={key}>
                        <input type="number" min={0} aria-label={`${c} ${key}`} className={`${input} !w-24`} value={config.sla[c][key]}
                          onChange={(e) => props.onConfigChange({ ...config, sla: { ...config.sla, [c]: { ...config.sla[c], [key]: Math.max(0, Number(e.target.value) || 0) } } })} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className={`${card} grid grid-cols-1 md:grid-cols-3 gap-3`}>
            {([['surplusLinesFilingDays', 'Surplus lines filing (days after effective)'], ['postBindReviewDays', 'Post-bind review (days after effective)'], ['renewalReviewDays', 'Renewal review (days before expiry)']] as const).map(([key, label]) => (
              <label key={key}>{label}<input type="number" min={0} className={input} value={config.rules[key]} onChange={(e) => setRule(key, e.target.value)} /></label>
            ))}
            {Object.entries(config.rules.nonRenewalNoticeDays).map(([state, days]) => (
              <label key={state}>Nonrenewal notice · {state === 'default' ? 'other states' : state} (days)
                <input type="number" min={0} className={input} value={days}
                  onChange={(e) => props.onConfigChange({ ...config, rules: { ...config.rules, nonRenewalNoticeDays: { ...config.rules.nonRenewalNoticeDays, [state]: Math.max(0, Number(e.target.value) || 0) } } })} />
              </label>
            ))}
          </div>
        </div>
      )}

      {selected && (
        <TaskDetail key={selected.id} task={selected} {...props} nameOf={nameOf} badge={badge(selected)} onClose={() => setSelectedId('')} />
      )}
    </main>
  );
}

type ReallocateProps = { task: Task; tasks: Task[]; people: Person[]; now: string; dueDays: number; onReallocate: Props['onReallocate'] };

function Reallocate({ task, tasks, people, now, dueDays, onReallocate }: ReallocateProps) {
  const [assigneeId, setAssigneeId] = useState('');
  const [dueDate, setDueDate] = useState(`${addDays(now, dueDays).slice(0, 10)}T17:00`);
  const [reason, setReason] = useState('');
  const ready = assigneeId && reason.trim() && (task.fixedDeadline || dueDate > now);

  return (
    <section className="p-3 rounded-xl bg-red-50 border border-red-200 space-y-2">
      <h4 className="font-bold text-red-700">Escalated: reallocate this task</h4>
      <label className="block">Allot to *
        <select className={input} value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
          <option value="">Select underwriter</option>
          {people.map((p) => {
            const open = tasks.filter((t) => t.assigneeId === p.id && isActive(t));
            const current = p.id === task.assigneeId;
            return (
              <option key={p.id} value={p.id} disabled={current}>
                {p.name} · {open.length} open, {open.filter((t) => isOverdue(t, now)).length} overdue{current ? ' (current)' : ''}
              </option>
            );
          })}
        </select>
      </label>
      {task.fixedDeadline
        ? <p className="text-stone-600">This is a fixed deadline, so the due date stays {shown(task.dueDate)}.</p>
        : <label className="block">New due date &amp; time *
            <input type="datetime-local" className={input} min={now} value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </label>}
      <label className="block">Reason *
        <input className={input} value={reason} onChange={(e) => setReason(e.target.value)} />
      </label>
      <button type="button" className={primary} disabled={!ready} onClick={() => onReallocate(task.id, assigneeId, task.fixedDeadline ? '' : dueDate, reason.trim())}>Reallocate task</button>
    </section>
  );
}

type DetailProps = Props & { task: Task; nameOf: (id: string) => string; badge: React.ReactNode; onClose: () => void };

function TaskDetail({ task, tasks, cases, config, isAdmin, onReallocate, people, currentUserId, now, canWaive, nameOf, badge, onClose, verifiedBy, onUpdate, onStatusChange, onWaive, onRemoveCondition, onOpenCase }: DetailProps) {
  const [comment, setComment] = useState('');
  const [reason, setReason] = useState('');
  const blockers = blockedBy(task, tasks);
  const closed = !isActive(task);
  const escalated = isEscalated(task, now);
  // Once escalated, only the manager can move the task or change its deadline.
  const locked = escalated && !isAdmin;
  const verifier = verifiedBy(task);
  const linked = cases.find((c) => c.id === task.caseId);

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/35" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={task.title} className="w-full max-w-lg h-full overflow-y-auto bg-white p-5 space-y-4 text-xs" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[10px] text-stone-400">{task.id} · {task.category}</div>
            <h3 className="text-base font-bold text-[#1E1B18]">{task.title}</h3>
          </div>
          <button type="button" aria-label="Close" onClick={onClose}><X className="w-4 h-4" /></button>
        </div>
        {badge}
        <section className="p-3 rounded-xl bg-[#FAF8F6] border border-[#EAE4DE] space-y-1">
          <h4 className="font-bold">Description</h4>
          <p className="text-stone-600">{describeTask(task)}</p>
          {task.requestDetails && <p className="whitespace-pre-wrap text-stone-600">{task.requestDetails}</p>}
          <p className="text-[10px] text-stone-400">Submission: {task.caseId}{linked && ` · ${linked.insuredName}`}</p>
        </section>
        {task.waiveReason && task.status === 'Waived' && <p className="text-stone-600"><strong>Waived:</strong> {task.waiveReason}</p>}
        {verifier && <p><strong>Verified by:</strong> {verifier}</p>}
        {blockers.length > 0 && <p className="p-2 rounded-lg bg-stone-100">Waiting for: {blockers.map((b) => b.title).join(', ')}</p>}

        {escalated && isAdmin && (
          <Reallocate key={`${task.assigneeId}-${task.dueDate}`} task={task} tasks={tasks} people={people} now={now} dueDays={config.sla[task.category].dueDays} onReallocate={onReallocate} />
        )}
        {locked && <p className="p-2 rounded-lg bg-red-50 border border-red-200 text-red-700">This task is escalated. Only your manager can reassign it or change its due date.</p>}

        <div className="grid grid-cols-2 gap-3">
          <label>Status
            <select className={input} value={task.status} disabled={task.status === 'Waived'} onChange={(e) => onStatusChange(task.id, e.target.value as Task['status'])}>
              {TASK_STATUSES.filter((s) => s !== 'Waived' || task.status === 'Waived').map((s) => (
                <option key={s} disabled={(blockers.length > 0 && (s === 'In Progress' || s === 'Completed')) || (locked && (s === 'Waiting on Broker' || s === 'On Hold'))}>{s}</option>
              ))}
            </select>
          </label>
          <label>Assigned to
            <select className={input} value={task.assigneeId} disabled={closed || locked} onChange={(e) => onUpdate(task.id, { assigneeId: e.target.value })}>
              <option value="">Team queue</option>
              {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <label>Priority
            <select className={input} value={task.priority} disabled={closed} onChange={(e) => onUpdate(task.id, { priority: e.target.value as Task['priority'] })}>
              <option>High</option><option>Medium</option><option>Low</option>
            </select>
          </label>
          <label>Due date &amp; time
            <input type="datetime-local" className={input} value={task.dueDate} disabled={closed || locked || task.fixedDeadline} onChange={(e) => e.target.value && onUpdate(task.id, { dueDate: e.target.value })} />
          </label>
        </div>
        <div className="text-stone-500">
          Escalation date: {shown(task.escalateAt)}
          {task.escalatedToId && ` · escalated to ${nameOf(task.escalatedToId)}`}
          {task.fixedDeadline && ' · fixed deadline'}
        </div>

        <div className="flex flex-wrap gap-2">
          {!task.assigneeId && !closed && <button type="button" className={primary} onClick={() => onUpdate(task.id, { assigneeId: currentUserId })}>Pick up from queue</button>}
          {!closed && <button type="button" className={primary} disabled={blockers.length > 0} onClick={() => onStatusChange(task.id, 'Completed')}>{task.conditionId ? 'Verify & satisfy' : 'Mark complete'}</button>}
          <button type="button" className={secondary} onClick={() => { onClose(); onOpenCase(task.caseId, task); }}>Open submission →</button>
        </div>

        {task.conditionId && task.status !== 'Waived' && (
          <button type="button" className={secondary} onClick={() => onRemoveCondition(task)}>Waive / remove quote condition</button>
        )}
        {!task.conditionId && !closed && (
          canWaive ? (
            <div className="flex gap-2">
              <input aria-label="Waive reason" className={input} placeholder="Reason to waive this task" value={reason} onChange={(e) => setReason(e.target.value)} />
              <button type="button" className={`${secondary} shrink-0`} disabled={!reason.trim()} onClick={() => onWaive(task.id, reason.trim())}>Waive</button>
            </div>
          ) : <p className="text-stone-400">Only an Admin or Senior Underwriter (L2+) can waive a task.</p>
        )}

        <section className="space-y-2">
          <h4 className="font-bold">Attachments ({task.attachments.length})</h4>
          {task.attachments.map((file) => (
            <div key={file.url}><a className="underline text-[#9A3412]" href={file.url} download={file.name}>{file.name}</a> <span className="text-stone-400">{Math.ceil(file.size / 1024)} KB · {nameOf(file.byId)}</span></div>
          ))}
          <input type="file" aria-label="Attach document" onChange={(e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            onUpdate(task.id, {
              attachments: [...task.attachments, { at: now, byId: currentUserId, name: file.name, size: file.size, url: URL.createObjectURL(file) }],
              history: [...task.history, { at: now, byId: currentUserId, action: `Attached ${file.name}` }],
              updatedAt: now
            });
            e.target.value = '';
          }} />
          <p className="text-[10px] text-stone-400">Files stay in this browser session only.</p>
        </section>

        <section className="space-y-2">
          <h4 className="font-bold">Comments ({task.comments.length})</h4>
          {task.comments.map((item, index) => (
            <div key={index} className="p-2 rounded-lg bg-[#FAF8F6]"><div className="text-[10px] text-stone-400">{nameOf(item.byId)} · {shown(item.at)}</div>{item.text}</div>
          ))}
          <div className="flex gap-2">
            <input aria-label="New comment" className={input} placeholder="Add a comment" value={comment} onChange={(e) => setComment(e.target.value)} />
            <button type="button" className={`${primary} shrink-0`} disabled={!comment.trim()} onClick={() => {
              onUpdate(task.id, { comments: [...task.comments, { at: now, byId: currentUserId, text: comment.trim() }], updatedAt: now });
              setComment('');
            }}>Add</button>
          </div>
        </section>

        <section>
          <h4 className="font-bold mb-1">Activity history</h4>
          <ul className="space-y-1">
            {[...task.history].reverse().map((event, index) => (
              <li key={index} className="text-stone-600">{shown(event.at)} · <strong>{nameOf(event.byId)}</strong> · {event.action}</li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
