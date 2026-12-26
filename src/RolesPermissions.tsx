import React, { useEffect, useMemo, useState } from 'react';
import {
  KeyRound,
  Pencil,
  Plus,
  Search,
  Shield,
  Trash2,
  X
} from 'lucide-react';

const NO_CARRIER_ACCESS = { view: false, add: false, edit: false, delete: false };
const CARRIER_ACTIONS = [
  { id: 'view', label: 'View', description: 'See the external carrier list and records, and place coverage with them' },
  { id: 'add', label: 'Add', description: 'Create a new external carrier' },
  { id: 'edit', label: 'Edit', description: 'Change an external carrier record, including its status' },
  { id: 'delete', label: 'Delete', description: 'Delete an external carrier that no case uses' }
] as const;

export interface Role {
  id: string;
  roleName: string;
  code: string;
  description: string;
  permissions: Record<string, { read: boolean; write: boolean }>;
  externalCarriers?: { view: boolean; add: boolean; edit: boolean; delete: boolean };
}

interface RolesPermissionsProps {
  initialRoles?: Role[];
  onRolesChange?: (roles: Role[]) => void;
  onToast?: (message: string, type?: string) => void;
}

interface RoleDraft {
  id?: string;
  roleName: string;
  code: string;
  description: string;
}

export const PERMISSION_MODULES = [
  {
    id: 'queue',
    name: 'Work Queue & Intake',
    description: 'View submissions, assign cases, and create new intakes'
  },
  {
    id: 'triage',
    name: 'Triage & Sanctions Unblock',
    description: 'Review appetite, API verification, and clear compliance holds'
  },
  {
    id: 'workbench',
    name: 'Workbench & Guardrail Rules',
    description: 'Evaluate risk rules, adjust guardrail tolerances, and escalate'
  },
  {
    id: 'pricing',
    name: 'Pricing & Quote Conditions',
    description: 'Manage Pre-Bind/Post-Bind conditions and trigger Rating Engine'
  },
  {
    id: 'quoteBind',
    name: 'Quote Issuance & Policy Bind',
    description: 'Negotiate quote revisions, bind policies, and trigger B·P·A handoff'
  },
  {
    id: 'declines',
    name: 'Decline Center & Carrier Referral',
    description: 'Decline submissions with remarks and refer out-of-appetite risks'
  },
  {
    id: 'authority',
    name: 'Authority & User Administration',
    description: 'Configure underwriter user levels, LOBs, and authority limits'
  }
];

const createPermissions = (read: boolean, write: boolean) =>
  Object.fromEntries(
    PERMISSION_MODULES.map((module) => [module.id, { read, write }])
  ) as Role['permissions'];

export const DEFAULT_ROLES: Role[] = [
  {
    id: 'ROLE-01',
    roleName: 'Associate Underwriter (L1)',
    code: 'UW_L1',
    externalCarriers: { view: true, add: false, edit: false, delete: false },
    description: 'Handles day-to-day intake and underwriting within assigned authority.',
    permissions: {
      ...createPermissions(false, false),
      queue: { read: true, write: true },
      triage: { read: true, write: true },
      workbench: { read: true, write: true },
      pricing: { read: true, write: false },
      quoteBind: { read: true, write: false },
      declines: { read: true, write: false }
    }
  },
  {
    id: 'ROLE-02',
    roleName: 'Senior Underwriter (L2)',
    code: 'UW_L2',
    externalCarriers: { view: true, add: true, edit: true, delete: false },
    description: 'Reviews escalations, sets terms, and manages complex submissions.',
    permissions: {
      ...createPermissions(true, false),
      queue: { read: true, write: true },
      triage: { read: true, write: true },
      workbench: { read: true, write: true },
      pricing: { read: true, write: true },
      quoteBind: { read: true, write: true },
      declines: { read: true, write: true }
    }
  },
  {
    id: 'ROLE-03',
    roleName: 'VP / Chief Underwriting Officer (Admin)',
    code: 'UW_ADMIN',
    externalCarriers: { view: true, add: true, edit: true, delete: true },
    description: 'Full underwriting and user-administration authority.',
    permissions: createPermissions(true, true)
  }
];

const ADMIN_CODE = 'UW_ADMIN';
const CHANGED_BY = 'Admin';
const TABS = ['Permissions', 'External APIs', 'Company login groups', 'Change history'] as const;

const EXTERNAL_APIS = [
  { id: 'lexisnexis', name: 'LexisNexis Risk', endpoint: 'MVR SOAP request; commercial credit and business-owner credit reports', use: 'Driver history and credit for eligibility and rating' },
  { id: 'dronaaim', name: 'DronaAIM (Lonestar)', endpoint: '/b2b/fleets; /b2b/adddetails', use: 'Telematics fleet creation and vehicle or driver updates' },
  { id: 'kynd', name: 'KYND', endpoint: '/organisations; /reports', use: 'Cyber-risk reports and findings' },
  { id: 'hazardhub', name: 'HazardHub', endpoint: '/risks_and_enhanced_property', use: 'Property hazard information by address' },
  { id: 'carriersoftware', name: 'CarrierSoftware', endpoint: '/api/z_Proprietary3/{dotNumber}', use: 'Carrier snapshot, inspections and crash data by DOT' },
  { id: 'tsphub', name: 'TSP Hub', endpoint: '/api/carrier-summary-with-inspections', use: 'Carrier summary and inspections by DOT' },
  { id: 'fmcsa', name: 'FMCSA QCMobile', endpoint: '/qc/services/carriers/{dot}', use: 'Carrier details, cargo and operation classification' },
  { id: 'lossrun', name: 'Loss Run service', endpoint: 'get-lossrun-data; batch/status', use: 'Extracts data from uploaded loss-run documents' },
  { id: 'edgeclaims', name: 'Edge Claims', endpoint: 'policy/claim/loss/history/{policyNumber}', use: 'Claim loss history for policies held in Edge Claims' },
  { id: 'nta', name: 'NTA Accounting', endpoint: 'quoteop/*; newrater/*; invoice/*', use: 'Claim flags, related policies, broker fee split, rating context' }
];

type HistoryEntry = { at: string; area: string; change: string };

const DEFAULT_ROLE_IDS = ['ROLE-01', 'ROLE-02', 'ROLE-03'];

// Kept outside the component so settings survive moving between screens.
// Like the roles themselves, they reset when the page is refreshed.
const session = {
  apiOn: {} as Record<string, boolean>,
  apiRun: Object.fromEntries(EXTERNAL_APIS.map((api) => [api.id, DEFAULT_ROLE_IDS])) as Record<string, string[]>,
  sanctionsClear: ['ROLE-02', 'ROLE-03'] as string[],
  provider: 'Microsoft Entra ID',
  groups: { 'ROLE-01': 'UW-Associate-Underwriters', 'ROLE-02': 'UW-Senior-Underwriters', 'ROLE-03': 'UW-Admins' } as Record<string, string>,
  history: [] as HistoryEntry[]
};

// A leading =, +, - or @ would be run as a formula by Excel
const csvCell = (value: string) => `"${(/^[=+\-@]/.test(value) ? `'${value}` : value).replace(/"/g, '""')}"`;

const downloadHistory = (history: HistoryEntry[]) => {
  const rows = [['Date', 'Time', 'Changed by', 'Area', 'Change'], ...history.map((entry) => {
    const at = new Date(entry.at);
    return [at.toLocaleDateString('en-US'), at.toLocaleTimeString('en-US'), CHANGED_BY, entry.area, entry.change];
  })];
  const csv = rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'roles-and-permissions-history.csv';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const card = 'overflow-hidden rounded-2xl border border-[#EAE4DE] bg-white';
const cardHead = 'flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE4DE] bg-[#FAF8F6] px-4 py-4 sm:px-5';
const th = 'px-4 py-3 text-left';
const tick = 'h-4 w-4 cursor-pointer accent-[#9A3412]';

const emptyDraft = (): RoleDraft => ({
  roleName: '',
  code: '',
  description: ''
});

export default function RolesPermissions({
  initialRoles = DEFAULT_ROLES,
  onRolesChange,
  onToast
}: RolesPermissionsProps) {
  const [roles, setRoles] = useState<Role[]>(() => initialRoles);
  const [selectedRoleId, setSelectedRoleId] = useState(initialRoles[0]?.id ?? '');
  const [search, setSearch] = useState('');
  const [roleDraft, setRoleDraft] = useState<RoleDraft | null>(null);
  const [roleToDelete, setRoleToDelete] = useState<Role | null>(null);
  const [validationError, setValidationError] = useState('');
  const [localToast, setLocalToast] = useState('');

  const selectedRole = roles.find((role) => role.id === selectedRoleId) ?? null;
  const [tab, setTab] = useState<(typeof TABS)[number]>('Permissions');
  const [confirmGrantAll, setConfirmGrantAll] = useState(false);
  const [, setVersion] = useState(0);
  const refresh = () => setVersion((v) => v + 1);
  const record = (area: string, change: string) => {
    session.history = [{ at: new Date().toISOString(), area, change }, ...session.history];
    refresh();
  };
  const roleName = (id: string) => roles.find((role) => role.id === id)?.roleName || id;
  const toggleIn = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  const visibleRoles = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return roles;
    return roles.filter((role) =>
      `${role.roleName} ${role.code}`.toLowerCase().includes(query)
    );
  }, [roles, search]);

  useEffect(() => {
    onRolesChange?.(roles);
  }, [roles, onRolesChange]);

  useEffect(() => {
    if (!localToast) return undefined;
    const timeoutId = window.setTimeout(() => setLocalToast(''), 3000);
    return () => window.clearTimeout(timeoutId);
  }, [localToast]);

  useEffect(() => {
    if (!roleDraft && !roleToDelete) return undefined;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setRoleDraft(null);
        setRoleToDelete(null);
        setValidationError('');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [roleDraft, roleToDelete]);

  const notify = (message: string, type = 'success') => {
    if (onToast) onToast(message, type);
    else setLocalToast(message);
  };

  const openCreateRole = () => {
    setValidationError('');
    setRoleDraft(emptyDraft());
  };

  const openEditRole = (role: Role) => {
    setValidationError('');
    setRoleDraft({
      id: role.id,
      roleName: role.roleName,
      code: role.code,
      description: role.description
    });
  };

  const saveRole = () => {
    if (!roleDraft) return;
    const roleName = roleDraft.roleName.trim();
    const code = roleDraft.code.trim().toUpperCase();
    if (!roleName || !code) {
      setValidationError('Role name and role code are required.');
      return;
    }
    if (
      roles.some(
        (role) => role.id !== roleDraft.id && role.code.toUpperCase() === code
      )
    ) {
      setValidationError('That role code is already in use.');
      return;
    }

    if (roleDraft.id && roles.find((role) => role.id === roleDraft.id)?.code === ADMIN_CODE && code !== ADMIN_CODE) {
      setValidationError('The Admin role code cannot be changed.');
      return;
    }

    if (roleDraft.id) {
      setRoles((previous) =>
        previous.map((role) =>
          role.id === roleDraft.id
            ? {
                ...role,
                roleName,
                code,
                description: roleDraft.description.trim()
              }
            : role
        )
      );
      record('Roles', `Role updated: ${roleName} (${code})`);
      notify(`${roleName} updated.`);
    } else {
      let roleNumber = roles.length + 1;
      let id = `ROLE-${String(roleNumber).padStart(2, '0')}`;
      while (roles.some((role) => role.id === id)) {
        roleNumber += 1;
        id = `ROLE-${String(roleNumber).padStart(2, '0')}`;
      }
      const createdRole: Role = {
        ...roleDraft,
        id,
        roleName,
        code,
        description: roleDraft.description.trim(),
        permissions: createPermissions(false, false)
      };
      setRoles((previous) => [...previous, createdRole]);
      setSelectedRoleId(createdRole.id);
      record('Roles', `Role created: ${roleName} (${code})`);
      notify(`${roleName} created.`);
    }
    setRoleDraft(null);
    setValidationError('');
  };

  const confirmDeleteRole = () => {
    if (!roleToDelete || roles.length <= 1 || roleToDelete.code === ADMIN_CODE) return;
    const deletedIndex = roles.findIndex((role) => role.id === roleToDelete.id);
    const remainingRoles = roles.filter((role) => role.id !== roleToDelete.id);
    setRoles(remainingRoles);
    if (selectedRoleId === roleToDelete.id) {
      setSelectedRoleId(remainingRoles[Math.min(deletedIndex, remainingRoles.length - 1)].id);
    }
    record('Roles', `Role deleted: ${roleToDelete.roleName} (${roleToDelete.code})`);
    notify(`${roleToDelete.roleName} deleted.`);
    setRoleToDelete(null);
  };

  const setModulePermission = (
    moduleId: string,
    permission: 'read' | 'write',
    checked: boolean
  ) => {
    if (!selectedRole) return;
    setRoles((previous) =>
      previous.map((role) => {
        if (role.id !== selectedRole.id) return role;
        const current = role.permissions[moduleId] ?? { read: false, write: false };
        const nextPermission =
          permission === 'write'
            ? { read: checked || current.read, write: checked }
            : { read: checked, write: checked && current.write };
        return {
          ...role,
          permissions: { ...role.permissions, [moduleId]: nextPermission }
        };
      })
    );
    const moduleName = PERMISSION_MODULES.find((module) => module.id === moduleId)?.name;
    record('Permissions', `${selectedRole.roleName}: ${permission === 'write' ? 'Write' : 'Read'} access ${checked ? 'granted' : 'revoked'} for ${moduleName}`);
    notify(
      `${permission === 'write' ? 'Write' : 'Read'} access ${checked ? 'granted' : 'revoked'}.`
    );
  };

  const applyPermissionPreset = (read: boolean, write: boolean, label: string) => {
    if (!selectedRole) return;
    setRoles((previous) =>
      previous.map((role) =>
        role.id === selectedRole.id
          ? { ...role, permissions: createPermissions(read, write), externalCarriers: { view: read, add: write, edit: write, delete: write } }
          : role
      )
    );
    record('Permissions', `${selectedRole.roleName}: ${label} applied to all modules`);
    notify(`${label} applied to ${selectedRole.roleName}.`);
  };

  const setCarrierAccess = (action: 'view' | 'add' | 'edit' | 'delete', checked: boolean) => {
    if (!selectedRole) return;
    // Add, edit and delete need view; removing view removes them all
    setRoles((previous) =>
      previous.map((role) => {
        if (role.id !== selectedRole.id) return role;
        const current = role.externalCarriers ?? NO_CARRIER_ACCESS;
        const next = action === 'view' && !checked ? NO_CARRIER_ACCESS : { ...current, [action]: checked, view: checked || current.view };
        return { ...role, externalCarriers: next };
      })
    );
    record('Permissions', `${selectedRole.roleName}: external carrier ${action} access ${checked ? 'granted' : 'revoked'}`);
    notify(`External carrier ${action} access ${checked ? 'granted' : 'revoked'}.`);
  };

  const updateDraft = (changes: Partial<RoleDraft>) => {
    setRoleDraft((previous) => (previous ? { ...previous, ...changes } : previous));
    setValidationError('');
  };

  return (
    <main className="p-4 sm:p-6 max-w-[1440px] w-full mx-auto space-y-5">
      {localToast && (
        <div
          role="status"
          className="fixed top-16 right-5 z-40 rounded-xl bg-[#1E1B18] px-4 py-3 text-sm text-white shadow-xl"
        >
          {localToast}
        </div>
      )}

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-widest text-[#9A3412]">
            Access control / Role administration
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#1E1B18]">
            Underwriter Roles &amp; Permissions (CRUD)
          </h1>
          <p className="mt-1 text-sm text-stone-500">
            Manage underwriting roles and module-level access.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateRole}
          className="inline-flex items-center gap-2 rounded-lg bg-[#9A3412] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#7C2D12] focus:outline-none focus:ring-2 focus:ring-[#9A3412] focus:ring-offset-2"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Create New Role
        </button>
      </header>

      <div role="tablist" className="flex flex-wrap gap-5 border-b border-[#EAE4DE]">
        {TABS.map((name) => (
          <button key={name} type="button" role="tab" aria-selected={tab === name} onClick={() => setTab(name)} className={`-mb-px border-b-2 pb-2 text-sm font-semibold ${tab === name ? 'border-[#9A3412] text-[#9A3412]' : 'border-transparent text-stone-500 hover:text-stone-800'}`}>
            {name}
          </button>
        ))}
      </div>

      {tab === 'Permissions' && (
      <>
      <section aria-labelledby="roles-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="roles-heading" className="text-sm font-bold text-[#1E1B18]">
              Roles
            </h2>
            <p className="text-xs text-stone-500">
              Select a role to review and edit its permissions.
            </p>
          </div>
          <label className="relative block w-full sm:w-72">
            <span className="sr-only">Search roles by name or code</span>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search role name or code"
              className="w-full rounded-lg border border-[#EAE4DE] bg-white py-2 pl-9 pr-3 text-sm text-[#1E1B18] outline-none placeholder:text-stone-400 focus:border-[#9A3412] focus:ring-2 focus:ring-[#9A3412]/15"
            />
          </label>
        </div>

        {visibleRoles.length ? (
          <div className="overflow-hidden rounded-xl border border-[#EAE4DE] bg-white divide-y divide-[#F0EBE6]">
            {visibleRoles.map((role) => {
              const isSelected = selectedRoleId === role.id;
              const enabledModules = Object.values(role.permissions).filter(
                (permission) => permission.read || permission.write
              ).length + (role.externalCarriers?.view ? 1 : 0);
              return (
                <article
                  key={role.id}
                  className={`flex items-center gap-1.5 px-2 py-1.5 transition sm:gap-2 sm:px-3 ${
                    isSelected ? 'bg-[#FDF4F0]' : 'bg-white hover:bg-[#FAF8F6]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedRoleId(role.id)}
                    aria-pressed={isSelected}
                    className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2 py-2 text-left focus:outline-none focus:ring-2 focus:ring-[#9A3412]/30 sm:gap-3"
                  >
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        isSelected ? 'bg-[#9A3412] text-white' : 'bg-[#F6F3EF] text-stone-500'
                      }`}
                    >
                      <Shield className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 sm:grid-cols-[minmax(12rem,1.1fr)_minmax(0,2fr)_auto]">
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="truncate text-sm font-semibold text-[#1E1B18]">
                          {role.roleName}
                        </span>
                        <span className="shrink-0 rounded border border-[#EAE4DE] bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-stone-500">
                          {role.code}
                        </span>
                      </span>
                      <span className="hidden truncate text-xs text-stone-500 sm:block">
                        {role.description || 'No description provided.'}
                      </span>
                      <span className="hidden items-center gap-1 whitespace-nowrap text-[11px] text-stone-500 sm:inline-flex">
                        <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                        {enabledModules}/{PERMISSION_MODULES.length + 1} modules
                      </span>
                    </span>
                  </button>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      aria-label={`Edit ${role.roleName}`}
                      title="Edit role"
                      onClick={() => openEditRole(role)}
                      className="rounded-lg p-2 text-stone-500 hover:bg-white hover:text-[#9A3412] focus:outline-none focus:ring-2 focus:ring-[#9A3412]/30"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${role.roleName}`}
                      title={role.code === ADMIN_CODE ? 'The Admin role cannot be deleted' : roles.length <= 1 ? 'Keep at least one role' : 'Delete role'}
                      disabled={roles.length <= 1 || role.code === ADMIN_CODE}
                      onClick={() => setRoleToDelete(role)}
                      className="rounded-lg p-2 text-stone-500 hover:bg-white hover:text-red-700 disabled:cursor-not-allowed disabled:opacity-40 focus:outline-none focus:ring-2 focus:ring-red-600/30"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-[#DCD4CC] bg-white p-8 text-center text-sm text-stone-500">
            No roles match “{search}”.
          </div>
        )}
      </section>

      <section
        aria-labelledby="permission-matrix-heading"
        className="overflow-hidden rounded-2xl border border-[#EAE4DE] bg-white"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE4DE] bg-[#FAF8F6] px-4 py-4 sm:px-5">
          <div>
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[#9A3412]" aria-hidden="true" />
              <h2 id="permission-matrix-heading" className="text-sm font-bold text-[#1E1B18]">
                Permissions Matrix
              </h2>
            </div>
            <p className="mt-1 text-xs text-stone-500">
              {selectedRole
                ? `Configure module access for ${selectedRole.roleName}.`
                : 'Select a role to configure module access.'}
            </p>
          </div>
          {selectedRole && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setConfirmGrantAll(true)}
                className="rounded-lg border border-[#E8CFC3] bg-[#FDF4F0] px-3 py-1.5 text-xs font-semibold text-[#9A3412] hover:bg-[#F9E8DF] focus:outline-none focus:ring-2 focus:ring-[#9A3412]/30"
              >
                Grant All
              </button>
              <button
                type="button"
                onClick={() => applyPermissionPreset(true, false, 'Read Only')}
                className="rounded-lg border border-[#DCD4CC] bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-[#F6F3EF] focus:outline-none focus:ring-2 focus:ring-[#9A3412]/30"
              >
                Read Only
              </button>
            </div>
          )}
        </div>

        {selectedRole ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#EAE4DE] bg-[#F6F3EF] text-[10px] font-bold uppercase tracking-wider text-stone-600">
                  <th scope="col" className="px-4 py-3 sm:px-5">Module</th>
                  <th scope="col" className="px-4 py-3">Description</th>
                  <th scope="col" className="w-24 px-4 py-3 text-center">Read</th>
                  <th scope="col" className="w-56 px-4 py-3 text-center">Write / Execute</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EBE6]">
                {PERMISSION_MODULES.map((module) => {
                  const permission = selectedRole.permissions[module.id] ?? {
                    read: false,
                    write: false
                  };
                  return (
                    <tr key={module.id} className="align-middle hover:bg-[#FDFBF9]">
                      <th scope="row" className="px-4 py-3.5 text-xs font-semibold text-[#1E1B18] sm:px-5">
                        {module.name}
                      </th>
                      <td className="px-4 py-3.5 text-xs leading-5 text-stone-500">
                        {module.description}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <input
                          type="checkbox"
                          aria-label={`Read access: ${module.name}`}
                          checked={permission.read}
                          onChange={(event) =>
                            setModulePermission(module.id, 'read', event.target.checked)
                          }
                          className="h-4 w-4 cursor-pointer accent-[#9A3412] focus:ring-[#9A3412]"
                        />
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <input
                          type="checkbox"
                          aria-label={`Write or execute access: ${module.name}`}
                          checked={permission.write}
                          onChange={(event) =>
                            setModulePermission(module.id, 'write', event.target.checked)
                          }
                          className="h-4 w-4 cursor-pointer accent-[#9A3412] focus:ring-[#9A3412]"
                        />
                      </td>
                    </tr>
                  );
                })}
                <tr className="align-middle hover:bg-[#FDFBF9]">
                  <th scope="row" className="px-4 py-3.5 text-xs font-semibold text-[#1E1B18] sm:px-5">External Carriers</th>
                  <td className="px-4 py-3.5 text-xs leading-5 text-stone-500">View, add, edit and delete external carrier records</td>
                  <td className="px-4 py-3.5 text-center">
                    <input type="checkbox" aria-label="Read access: External Carriers" checked={Boolean(selectedRole.externalCarriers?.view)} onChange={(event) => setCarrierAccess('view', event.target.checked)} className={tick} />
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex justify-center gap-3 text-xs text-stone-600">
                      {CARRIER_ACTIONS.slice(1).map((action) => (
                        <label key={action.id} title={action.description} className="flex cursor-pointer items-center gap-1">
                          <input type="checkbox" aria-label={`External carriers: ${action.label}`} checked={Boolean(selectedRole.externalCarriers?.[action.id])} onChange={(event) => setCarrierAccess(action.id, event.target.checked)} className={tick} />
                          {action.label}
                        </label>
                      ))}
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-8 text-center text-sm text-stone-500">
            Create a role or clear the search to choose one and edit its permissions.
          </div>
        )}
      </section>
      </>
      )}

      {tab === 'External APIs' && (
        <>
          <section className={card}>
            <div className={cardHead}>
              <div>
                <h2 className="text-sm font-bold text-[#1E1B18]">External APIs</h2>
                <p className="mt-1 text-xs text-stone-500">Only an Admin should turn an API on or off. Tick the roles that may run each one.</p>
              </div>
              <span className="text-xs font-semibold text-stone-500">{EXTERNAL_APIS.filter((api) => session.apiOn[api.id]).length} of {EXTERNAL_APIS.length} on</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#EAE4DE] bg-[#F6F3EF] text-[10px] font-bold uppercase tracking-wider text-stone-600">
                    <th scope="col" className={th}>API</th>
                    <th scope="col" className={th}>Used for</th>
                    <th scope="col" className="px-3 py-3 text-center">On / Off</th>
                    {roles.map((role) => <th key={role.id} scope="col" className="max-w-[120px] px-3 py-3 text-center">{role.roleName} can run</th>)}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EBE6]">
                  {EXTERNAL_APIS.map((api) => {
                    const on = Boolean(session.apiOn[api.id]);
                    return (
                      <tr key={api.id} className="align-middle hover:bg-[#FDFBF9]">
                        <th scope="row" className="px-4 py-3 text-left">
                          <span className="block font-semibold text-[#1E1B18]">{api.name}</span>
                          <span className="block max-w-[280px] break-words font-mono text-[10px] font-normal text-stone-400">{api.endpoint}</span>
                        </th>
                        <td className="px-4 py-3 text-stone-500">{api.use}</td>
                        <td className="px-3 py-3 text-center">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={on}
                            aria-label={`${api.name} on or off`}
                            onClick={() => { session.apiOn[api.id] = !on; record('External APIs', `${api.name} turned ${on ? 'off' : 'on'}`); }}
                            className={`relative h-5 w-9 rounded-full transition ${on ? 'bg-emerald-600' : 'bg-stone-300'} focus:outline-none focus:ring-2 focus:ring-[#9A3412]/30`}
                          >
                            <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${on ? 'left-[18px]' : 'left-0.5'}`} />
                          </button>
                        </td>
                        {roles.map((role) => {
                          const allowed = (session.apiRun[api.id] || []).includes(role.id);
                          return (
                            <td key={role.id} className="px-3 py-3 text-center">
                              <input
                                type="checkbox"
                                aria-label={`${role.roleName} can run ${api.name}`}
                                checked={allowed}
                                onChange={() => { session.apiRun[api.id] = toggleIn(session.apiRun[api.id] || [], role.id); record('External APIs', `${role.roleName}: ${allowed ? 'removed from' : 'allowed to'} run ${api.name}`); }}
                                className={tick}
                              />
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          <section className={`${card} p-4 sm:p-5`}>
            <h2 className="text-sm font-bold text-[#1E1B18]">Who can clear a sanctions match</h2>
            <p className="mt-1 text-xs text-stone-500">None of the APIs above screens sanctions lists. This sets who may clear a match once a screening service is connected.</p>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
              {roles.map((role) => {
                const allowed = session.sanctionsClear.includes(role.id);
                return (
                  <label key={role.id} className="flex items-center gap-2 text-xs font-medium text-stone-700">
                    <input
                      type="checkbox"
                      checked={allowed}
                      onChange={() => { session.sanctionsClear = toggleIn(session.sanctionsClear, role.id); record('Sanctions', `${role.roleName}: ${allowed ? 'can no longer' : 'can now'} clear a sanctions match`); }}
                      className={tick}
                    />
                    {role.roleName}
                  </label>
                );
              })}
            </div>
          </section>
        </>
      )}

      {tab === 'Company login groups' && (
        <section className={card}>
          <div className={cardHead}>
            <div>
              <h2 className="text-sm font-bold text-[#1E1B18]">Company login groups</h2>
              <p className="mt-1 text-xs text-stone-500">A person in a company group gets the matching role. This records the mapping; the login system is not connected yet.</p>
            </div>
            <label className="flex items-center gap-2 text-xs text-stone-500">
              Login system
              <select
                value={session.provider}
                onChange={(event) => { session.provider = event.target.value; record('Login groups', `Login system set to ${event.target.value}`); }}
                className="rounded-lg border border-[#DCD4CC] bg-white px-2 py-1.5 text-xs font-semibold text-[#1E1B18]"
              >
                <option>Microsoft Entra ID</option>
                <option>Okta</option>
                <option>Google Workspace</option>
              </select>
            </label>
          </div>
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#EAE4DE] bg-[#F6F3EF] text-[10px] font-bold uppercase tracking-wider text-stone-600">
                <th scope="col" className={th}>Company group name</th>
                <th scope="col" className={th}>Gets this role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EBE6]">
              {roles.map((role) => (
                <tr key={role.id}>
                  <td className="px-4 py-3">
                    <input
                      aria-label={`Company group for ${role.roleName}`}
                      defaultValue={session.groups[role.id] || ''}
                      placeholder="Not mapped"
                      onBlur={(event) => {
                        const value = event.target.value.trim();
                        const before = session.groups[role.id] || '';
                        if (value === before) return;
                        if (value && Object.entries(session.groups).some(([id, group]) => id !== role.id && roles.some((r) => r.id === id) && group.toLowerCase() === value.toLowerCase())) {
                          event.target.value = before;
                          notify('That group is already mapped to another role.', 'error');
                          return;
                        }
                        session.groups[role.id] = value;
                        record('Login groups', `${roleName(role.id)}: group changed from "${before || 'not mapped'}" to "${value || 'not mapped'}"`);
                        notify('Group mapping saved.');
                      }}
                      className="w-full max-w-sm rounded-lg border border-[#DCD4CC] bg-white px-3 py-2 outline-none focus:border-[#9A3412] focus:ring-2 focus:ring-[#9A3412]/15"
                    />
                  </td>
                  <td className="px-4 py-3 font-semibold text-[#1E1B18]">{role.roleName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {tab === 'Change history' && (
        <section className={card}>
          <div className={cardHead}>
            <div>
              <h2 className="text-sm font-bold text-[#1E1B18]">Change history</h2>
              <p className="mt-1 text-xs text-stone-500">Changes made on this screen since the page was opened. Role assignments made in Authority &amp; users are not included.</p>
            </div>
            <button
              type="button"
              disabled={session.history.length === 0}
              onClick={() => downloadHistory(session.history)}
              className="rounded-lg bg-[#9A3412] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#7C2D12] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Download CSV
            </button>
          </div>
          {session.history.length === 0 ? (
            <p className="p-8 text-center text-sm text-stone-500">No changes yet.</p>
          ) : (
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#EAE4DE] bg-[#F6F3EF] text-[10px] font-bold uppercase tracking-wider text-stone-600">
                  <th scope="col" className={th}>Date and time</th>
                  <th scope="col" className={th}>Changed by</th>
                  <th scope="col" className={th}>Area</th>
                  <th scope="col" className={th}>Change</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0EBE6]">
                {session.history.map((entry, n) => (
                  <tr key={`${entry.at}-${n}`}>
                    <td className="whitespace-nowrap px-4 py-2.5 text-stone-500">{new Date(entry.at).toLocaleString('en-US')}</td>
                    <td className="px-4 py-2.5">{CHANGED_BY}</td>
                    <td className="px-4 py-2.5 font-semibold text-stone-700">{entry.area}</td>
                    <td className="px-4 py-2.5 text-[#1E1B18]">{entry.change}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      {confirmGrantAll && selectedRole && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <section role="alertdialog" aria-modal="true" aria-labelledby="grant-all-title" className="w-full max-w-md rounded-2xl border border-[#EAE4DE] bg-white p-5 shadow-2xl">
            <h2 id="grant-all-title" className="font-bold text-[#1E1B18]">Grant all access?</h2>
            <p className="mt-1 text-sm text-stone-600">
              <strong>{selectedRole.roleName}</strong> will get Read and Write access to all {PERMISSION_MODULES.length + 1} modules.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" autoFocus onClick={() => setConfirmGrantAll(false)} className="rounded-lg border border-[#DCD4CC] bg-white px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-[#F6F3EF]">
                Cancel
              </button>
              <button type="button" onClick={() => { applyPermissionPreset(true, true, 'Grant All'); setConfirmGrantAll(false); }} className="rounded-lg bg-[#9A3412] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C2D12]">
                Grant all
              </button>
            </div>
          </section>
        </div>
      )}

      {roleDraft && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="role-dialog-title"
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#EAE4DE] bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#EAE4DE] bg-[#FAF8F6] px-5 py-4">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#9A3412]">
                  Role administration
                </div>
                <h2 id="role-dialog-title" className="mt-0.5 text-base font-bold text-[#1E1B18]">
                  {roleDraft.id ? 'Edit Role' : 'Create New Role'}
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close role form"
                onClick={() => {
                  setRoleDraft(null);
                  setValidationError('');
                }}
                className="rounded-lg p-2 text-stone-500 hover:bg-white hover:text-stone-800 focus:outline-none focus:ring-2 focus:ring-[#9A3412]/30"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="space-y-4 p-5">
              <div>
                <label htmlFor="role-name" className="mb-1 block text-xs font-semibold text-stone-700">
                  Role Name <span className="text-red-600">*</span>
                </label>
                <input
                  id="role-name"
                  autoFocus
                  required
                  value={roleDraft.roleName}
                  onChange={(event) => updateDraft({ roleName: event.target.value })}
                  className="w-full rounded-lg border border-[#DCD4CC] bg-white px-3 py-2 text-sm outline-none focus:border-[#9A3412] focus:ring-2 focus:ring-[#9A3412]/15"
                  placeholder="e.g. Associate Underwriter (L1)"
                />
              </div>
              <div>
                <label htmlFor="role-code" className="mb-1 block text-xs font-semibold text-stone-700">
                  Role Code <span className="text-red-600">*</span>
                </label>
                <input
                  id="role-code"
                  required
                  value={roleDraft.code}
                  onChange={(event) => updateDraft({ code: event.target.value.toUpperCase() })}
                  className="w-full rounded-lg border border-[#DCD4CC] bg-white px-3 py-2 font-mono text-sm uppercase outline-none focus:border-[#9A3412] focus:ring-2 focus:ring-[#9A3412]/15"
                  placeholder="e.g. UW_L1"
                />
              </div>
              <div>
                <label htmlFor="role-description" className="mb-1 block text-xs font-semibold text-stone-700">
                  Description
                </label>
                <textarea
                  id="role-description"
                  rows={3}
                  value={roleDraft.description}
                  onChange={(event) => updateDraft({ description: event.target.value })}
                  className="w-full resize-y rounded-lg border border-[#DCD4CC] bg-white px-3 py-2 text-sm outline-none focus:border-[#9A3412] focus:ring-2 focus:ring-[#9A3412]/15"
                  placeholder="Describe this role's responsibilities"
                />
              </div>
              {validationError && (
                <p role="alert" className="text-xs font-medium text-red-700">
                  {validationError}
                </p>
              )}
            </div>
            <div className="flex justify-end gap-2 border-t border-[#EAE4DE] bg-[#FAF8F6] px-5 py-3">
              <button
                type="button"
                onClick={() => {
                  setRoleDraft(null);
                  setValidationError('');
                }}
                className="rounded-lg border border-[#DCD4CC] bg-white px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-[#F6F3EF] focus:outline-none focus:ring-2 focus:ring-[#9A3412]/30"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveRole}
                className="rounded-lg bg-[#9A3412] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7C2D12] focus:outline-none focus:ring-2 focus:ring-[#9A3412] focus:ring-offset-2"
              >
                {roleDraft.id ? 'Save Changes' : 'Create Role'}
              </button>
            </div>
          </section>
        </div>
      )}

      {roleToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-role-title"
            aria-describedby="delete-role-description"
            className="w-full max-w-md rounded-2xl border border-[#EAE4DE] bg-white shadow-2xl"
          >
            <div className="p-5">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-700">
                  <Trash2 className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 id="delete-role-title" className="font-bold text-[#1E1B18]">
                    Delete role?
                  </h2>
                  <p id="delete-role-description" className="mt-1 text-sm text-stone-600">
                    Remove <strong>{roleToDelete.roleName}</strong> from the role directory? Assigned
                    users will be unassigned and retain their base authority limits.
                  </p>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-[#EAE4DE] bg-[#FAF8F6] px-5 py-3">
              <button
                type="button"
                onClick={() => setRoleToDelete(null)}
                className="rounded-lg border border-[#DCD4CC] bg-white px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-[#F6F3EF] focus:outline-none focus:ring-2 focus:ring-[#9A3412]/30"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDeleteRole}
                className="rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800 focus:outline-none focus:ring-2 focus:ring-red-700 focus:ring-offset-2"
              >
                Delete Role
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
