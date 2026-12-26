// ============================================================================
// MY DASHBOARD MODEL
// Each widget shows one kind of work (its source). Every widget is customised
// the same way: Show only (filter), Show first (ordered rules), Display.
// Configuration is per person and kept in that person's browser.
// ============================================================================

export type Source = 'cases' | 'quotes' | 'tasks' | 'followups' | 'endorsements' | 'approvals' | 'renewals' | 'calendar' | 'board';
export type FieldType = 'text' | 'person' | 'list' | 'amount' | 'number' | 'date' | 'bool';
export type FieldDef = { key: string; label: string; type: FieldType; options?: string[] };

/** A row a widget can show. `values` holds the fields of its source. */
export type Item = {
  id: string;
  caseId?: string;
  values: Record<string, string | number | boolean | undefined>;
  urgent: boolean; // overdue or due today
  action?: { label: string; run: () => void };
  secondary?: { label: string; run: () => void }[];
};

// ---------------------------------------------------------------------------
// Conditions and rules
// ---------------------------------------------------------------------------
export type Op = 'is' | 'is any of' | 'is not' | 'contains' | 'equals' | 'above' | 'below' | 'between' | 'overdue' | 'today' | 'within next' | 'before' | 'after';
export type Condition = { field: string; op: Op; values: string[] }; // between uses values[0..1]; within next uses values[0] as days
export type Rule = { id: string; conditions: Condition[] };

export const OPS: Record<FieldType, Op[]> = {
  text: ['contains', 'is'],
  person: ['is', 'is any of', 'is not'],
  list: ['is', 'is any of', 'is not'],
  amount: ['above', 'below', 'between', 'equals'],
  number: ['above', 'below', 'between', 'equals'],
  date: ['overdue', 'today', 'within next', 'before', 'after'],
  bool: ['is']
};

const dayDiff = (today: string, iso: string) => Math.round((Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);

export function test(item: Item, c: Condition, defs: FieldDef[], today: string): boolean {
  const def = defs.find((d) => d.key === c.field);
  const raw = item.values[c.field];
  if (!def) return true;
  const v0 = c.values[0] ?? '';
  switch (def.type) {
    case 'text': {
      const s = String(raw ?? '').toLowerCase();
      return c.op === 'is' ? s === v0.toLowerCase() : s.includes(v0.toLowerCase());
    }
    case 'person':
    case 'list': {
      const s = String(raw ?? '');
      if (c.op === 'is') return s === v0;
      if (c.op === 'is not') return s !== v0;
      return c.values.includes(s);
    }
    case 'amount':
    case 'number': {
      const n = Number(raw ?? 0);
      if (c.op === 'above') return n > Number(v0);
      if (c.op === 'below') return n < Number(v0);
      if (c.op === 'equals') return n === Number(v0);
      return n >= Number(v0) && n <= Number(c.values[1] ?? v0);
    }
    case 'date': {
      if (!raw) return false;
      const d = dayDiff(today, String(raw));
      if (c.op === 'overdue') return d < 0;
      if (c.op === 'today') return d === 0;
      if (c.op === 'within next') return d >= 0 && d <= Number(v0 || 0);
      if (c.op === 'before') return String(raw).slice(0, 10) < v0;
      return String(raw).slice(0, 10) > v0;
    }
    case 'bool':
      return Boolean(raw) === (v0 === 'Yes');
    default:
      return true;
  }
}

export const describeCondition = (c: Condition, defs: FieldDef[]) => {
  const def = defs.find((d) => d.key === c.field);
  if (!def) return '';
  const money = (s: string) => `$${Number(s || 0).toLocaleString('en-US')}`;
  const val =
    c.op === 'between' ? `${def.type === 'amount' ? money(c.values[0]) : c.values[0]} – ${def.type === 'amount' ? money(c.values[1]) : c.values[1]}`
      : c.op === 'within next' ? `${c.values[0]} days`
      : c.op === 'overdue' || c.op === 'today' ? ''
      : c.op === 'is any of' ? c.values.join(', ')
      : def.type === 'amount' ? money(c.values[0])
      : c.values[0];
  return `${def.label} ${c.op}${val ? ` ${val}` : ''}`;
};

// ---------------------------------------------------------------------------
// Widgets
// ---------------------------------------------------------------------------
export type Widget = {
  id: string;
  source: Source;
  title: string;
  col: number;
  span?: boolean;
  collapsed?: boolean;
  filter: Condition[];
  rules: Rule[];
  sortBy: string;
  sortDir: 'asc' | 'desc';
  pinUrgent: boolean;
  columns: string[];
  groupBy: string;
  limit: number;
  // calendar
  days?: number;
  dateTypes?: string[];
  // board
  colours?: { id: string; colour: 'red' | 'amber' | 'blue' | 'green'; conditions: Condition[] }[];
  capacity?: Record<string, number>;
};

export type Ranked = { item: Item; rule: number; pinned: boolean };

export function apply(items: Item[], w: Widget, defs: FieldDef[], today: string): Ranked[] {
  const shown = items.filter((i) => w.filter.every((c) => test(i, c, defs, today)));
  const ranked = shown.map((item) => {
    const rule = w.rules.findIndex((r) => r.conditions.length > 0 && r.conditions.every((c) => test(item, c, defs, today)));
    return { item, rule: rule < 0 ? Infinity : rule, pinned: w.pinUrgent && item.urgent };
  });
  const sortDef = defs.find((d) => d.key === w.sortBy);
  const val = (i: Item) => {
    const v = i.values[w.sortBy];
    if (v === undefined || v === '') return w.sortDir === 'asc' ? '￿' : '';
    return sortDef && (sortDef.type === 'amount' || sortDef.type === 'number') ? Number(v) : String(v);
  };
  return ranked.sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    if (a.rule !== b.rule) return a.rule - b.rule;
    const x = val(a.item);
    const y = val(b.item);
    const cmp = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
    return w.sortDir === 'asc' ? cmp : -cmp;
  });
}

export const SOURCE_INFO: Record<Source, { title: string; description: string; primary: string }> = {
  cases: { title: 'Submissions', description: 'Submissions you own, each with its next step', primary: 'insured' },
  tasks: { title: 'Tasks', description: 'Tasks assigned to you', primary: 'title' },
  followups: { title: 'Follow-ups', description: 'What brokers, carriers and colleagues owe you, with a follow-up email', primary: 'insured' },
  approvals: { title: 'Approval needed', description: 'Submissions and tasks sent to you for a decision', primary: 'insured' },
  quotes: { title: 'Quotes out', description: 'Quotes sent and waiting on the broker, with when each expires', primary: 'insured' },
  endorsements: { title: 'Endorsements', description: 'Mid-term change requests, kept apart from new business and shown like submissions', primary: 'insured' },
  renewals: { title: 'Renewals', description: 'Policies on your book expiring soon', primary: 'insured' },
  calendar: { title: 'Calendar', description: 'Quote due, effective, task and expiry dates by day', primary: 'insured' },
  board: { title: 'Pipeline board', description: 'Your cases by stage, with lanes and colour rules', primary: 'insured' }
};

export const STAGES = ['Receive', 'Choose product', 'Complete application', 'Review risk', 'Price & quote', 'Bind'];

const rule = (id: string, ...conditions: Condition[]): Rule => ({ id, conditions });
const base = (id: string, source: Source, col: number, extra: Partial<Widget>): Widget => ({
  id, source, title: SOURCE_INFO[source].title, col, filter: [], rules: [], sortBy: '', sortDir: 'asc', pinUrgent: false, columns: [], groupBy: '', limit: 10, ...extra
});

const CASE_COLUMNS = ['line', 'stage', 'premium', 'agency', 'quoteDue', 'issues', 'risk', 'next'];

/** Sensible starting widgets for a widget type, used when a person adds one. */
export function newWidget(source: Source, id: string): Widget {
  switch (source) {
    case 'cases': return base(id, 'cases', 0, { sortBy: 'quoteDue', columns: [...CASE_COLUMNS] });
    case 'tasks': return base(id, 'tasks', 0, { sortBy: 'due', columns: ['case', 'priority', 'due'] });
    case 'followups': return base(id, 'followups', 1, { sortBy: 'daysWaiting', sortDir: 'desc', pinUrgent: false, columns: ['owes', 'what', 'daysWaiting'] });
    case 'quotes': return base(id, 'quotes', 0, { sortBy: 'expires', columns: ['line', 'agency', 'premium', 'daysWaiting', 'expires'] });
    case 'endorsements': return base(id, 'endorsements', 0, { sortBy: 'effective', columns: ['line', 'stage', 'premium', 'agency', 'quoteDue', 'issues', 'next'] });
    case 'approvals': return base(id, 'approvals', 0, { sortBy: 'premium', sortDir: 'desc', pinUrgent: false, columns: ['requestedBy', 'type', 'premium', 'reason'] });
    case 'renewals': return base(id, 'renewals', 1, { sortBy: 'expires', columns: ['line', 'expires', 'premium', 'submission'], filter: [{ field: 'expires', op: 'within next', values: ['90'] }] });
    case 'calendar': return base(id, 'calendar', 1, { days: 7, dateTypes: ['Quote due', 'Task due', 'Policy expires', 'Effective'], collapsed: false });
    case 'board': return base(id, 'board', 0, { span: true, sortBy: 'quoteDue', columns: ['premium', 'quoteDue', 'next'], groupBy: 'businessType', colours: [{ id: 'c1', colour: 'red', conditions: [{ field: 'quoteDue', op: 'today', values: [] }] }], capacity: { 'Price & quote': 4 } });
  }
}

export type Preset = { label: string; patch: Partial<Widget> };
/** One-tap starting points for a tab's priority; the person can change anything afterwards. */
export function presetsFor(source: Source, senior: string): Preset[] {
  const p = (label: string, patch: Partial<Widget>): Preset => ({ label, patch: { rules: [], sortBy: '', sortDir: 'asc', ...patch } });
  const name = senior.split(' ')[0];
  switch (source) {
    case 'cases': return [
      p('Due soonest', { sortBy: 'quoteDue' }),
      p('Biggest premium first', { sortBy: 'premium', sortDir: 'desc' }),
      p('Overdue first, then biggest premium', { rules: [rule('p1', { field: 'quoteDue', op: 'overdue', values: [] }), rule('p2', { field: 'quoteDue', op: 'today', values: [] })], sortBy: 'premium', sortDir: 'desc' }),
      ...(senior ? [p(`${name}'s assignments first`, { rules: [rule('p1', { field: 'assignedBy', op: 'is', values: [senior] })], sortBy: 'quoteDue' })] : [])
    ];
    case 'tasks': return [
      p('Due soonest', { sortBy: 'due' }),
      p('High priority first', { rules: [rule('p1', { field: 'priority', op: 'is', values: ['High'] })], sortBy: 'due' }),
      p('Referrals and approvals first', { rules: [rule('p1', { field: 'category', op: 'is', values: ['Referral & Approval'] })], sortBy: 'due' }),
      ...(senior ? [p(`${name}'s asks, then due soonest`, { rules: [rule('p1', { field: 'createdBy', op: 'is', values: [senior] }, { field: 'due', op: 'within next', values: ['2'] }), rule('p2', { field: 'createdBy', op: 'is', values: [senior] })], sortBy: 'due' })] : [])
    ];
    case 'followups': return [
      p('Longest waiting first', { sortBy: 'daysWaiting', sortDir: 'desc' }),
      p('Brokers first, then longest waiting', { rules: [rule('p1', { field: 'daysWaiting', op: 'above', values: ['4'] })], sortBy: 'daysWaiting', sortDir: 'desc' })
    ];
    case 'renewals': return [
      p('Expiring soonest', { sortBy: 'expires' }),
      p('Not yet requested first', { rules: [rule('p1', { field: 'submission', op: 'is', values: ['Not received'] })], sortBy: 'expires' }),
      p('Biggest premium first', { sortBy: 'premium', sortDir: 'desc' })
    ];
    case 'quotes': return [
      p('Expiring soonest', { sortBy: 'expires' }),
      p('Longest out first', { sortBy: 'daysWaiting', sortDir: 'desc' }),
      p('Biggest premium first', { sortBy: 'premium', sortDir: 'desc' })
    ];
    case 'endorsements': return [
      p('Reply by soonest', { sortBy: 'quoteDue' }),
      p('Effective soonest', { sortBy: 'effective' }),
      p('Biggest premium change first', { sortBy: 'premium', sortDir: 'desc' })
    ];
    case 'approvals': return [
      p('Quote due soonest', { sortBy: 'quoteDue' }),
      p('Biggest premium first', { sortBy: 'premium', sortDir: 'desc' })
    ];
    default: return [];
  }
}

export type DashboardConfig = { version: 2; columns: 1 | 2 | 3; widgets: Widget[] };

export function defaultConfig(viewerId: string): DashboardConfig {
  if (viewerId === 'CAR-GB-01') {
    return { version: 2, columns: 1, widgets: [{ ...newWidget('approvals', 'w1'), title: 'Referrals waiting on me' }] };
  }
  if (viewerId === 'UW-02') {
    return {
      version: 2,
      columns: 2,
      widgets: [
        { ...newWidget('approvals', 'w1'), col: 0 },
        { ...newWidget('cases', 'w2'), col: 0, rules: [rule('r1', { field: 'premium', op: 'above', values: ['100000'] })] },
        { ...newWidget('renewals', 'w3'), col: 1, rules: [rule('r1', { field: 'submission', op: 'is', values: ['Received'] }), rule('r2', { field: 'flagged', op: 'is', values: ['Yes'] })] },
        { ...newWidget('followups', 'w4'), col: 1 },
        { ...newWidget('tasks', 'w5'), col: 0 },
        { ...newWidget('quotes', 'w7'), col: 0 },
        { ...newWidget('endorsements', 'w8'), col: 1 },
        { ...newWidget('calendar', 'w6'), col: 1 }
      ]
    };
  }
  return {
    version: 2,
    columns: 2,
    widgets: [
      {
        ...newWidget('cases', 'w1'),
        col: 0,
        rules: [
          rule('r0', { field: 'quoteDue', op: 'within next', values: ['1'] }),
          rule('r1', { field: 'assignedBy', op: 'is', values: ['Marcus Vance'] }),
          rule('r2', { field: 'line', op: 'is', values: ['Commercial auto'] }, { field: 'premium', op: 'between', values: ['50000', '200000'] }),
          rule('r3', { field: 'agency', op: 'is any of', values: ['Lone Star Commercial Insurance Agency', 'Marsh McLennan'] })
        ]
      },
      { ...newWidget('approvals', 'w6'), col: 0 },
      { ...newWidget('quotes', 'w7'), col: 0 },
      { ...newWidget('tasks', 'w2'), col: 0, rules: [rule('r1', { field: 'createdBy', op: 'is', values: ['Marcus Vance'] }, { field: 'due', op: 'within next', values: ['2'] }), rule('r2', { field: 'due', op: 'overdue', values: [] }), rule('r3', { field: 'priority', op: 'is', values: ['High'] })] },
      { ...newWidget('followups', 'w3'), col: 1, rules: [rule('r1', { field: 'agency', op: 'is', values: ['Marsh McLennan'] })] },
      { ...newWidget('endorsements', 'w8'), col: 1 },
      { ...newWidget('renewals', 'w4'), col: 1, filter: [{ field: 'expires', op: 'within next', values: ['60'] }], rules: [rule('r1', { field: 'submission', op: 'is', values: ['Not received'] })] },
      { ...newWidget('calendar', 'w5'), col: 1 }
    ]
  };
}

const KEY = (viewerId: string) => `veridex.dashboard.v5.${viewerId}`;
export function loadConfig(viewerId: string): DashboardConfig {
  try {
    const raw = window.localStorage.getItem(KEY(viewerId));
    if (raw) {
      const parsed = JSON.parse(raw);
      // Cards saved with the earlier default columns pick up the new ones; customised choices are kept.
      if (parsed?.version === 2 && Array.isArray(parsed.widgets)) {
        // Saved widgets are merged over fresh defaults so a missing or older field can never break the page.
        const known: Source[] = ['cases', 'quotes', 'tasks', 'followups', 'endorsements', 'approvals', 'renewals', 'calendar', 'board'];
        const widgets = parsed.widgets.filter((w: Widget) => w && known.includes(w.source)).map((w: Widget) => {
          const merged: Widget = { ...newWidget(w.source, w.id || `w-${Math.random().toString(36).slice(2, 7)}`), ...w };
          merged.rules = Array.isArray(w.rules) ? w.rules.filter((r) => r && Array.isArray(r.conditions)) : [];
          merged.filter = Array.isArray(w.filter) ? w.filter : [];
          merged.columns = Array.isArray(w.columns) && w.columns.length ? w.columns : newWidget(w.source, merged.id).columns;
          return merged.source === 'cases' && merged.columns.join() === 'stage,premium,quoteDue,next' ? { ...merged, columns: [...CASE_COLUMNS] } : merged;
        });
        return { ...parsed, columns: [1, 2, 3].includes(parsed.columns) ? parsed.columns : 2, widgets };
      }
    }
  } catch { /* storage unavailable */ }
  return defaultConfig(viewerId);
}
export function saveConfig(viewerId: string, config: DashboardConfig) {
  try { window.localStorage.setItem(KEY(viewerId), JSON.stringify(config)); } catch { /* storage unavailable */ }
}
