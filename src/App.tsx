import React, { useState, useEffect, useMemo } from 'react';
import AcordReferencePreview, { ACORD_REFERENCES } from './AcordReferencePreview';
import CarrierDirectory, { CarrierNavButton } from './CarrierDirectory';
import { RatingBadge, veridexRating } from './amBest';
import { ExternalCarrierManager, ExternalCoveragePanel, useExternalCarriers } from './externalCarriers';
import RolesPermissions, { DEFAULT_ROLES } from './RolesPermissions';
import UserAuthorityDrawer, { CATALOG_LOB_CODES, authorityRows, lobCodesOf, seedRules, userTotals } from './UserAuthorityDrawer';
import GeneratedQuote from './GeneratedQuote';
import { buildCaseSummary, requestRating } from './ratingEngine';
import ProductSelection from './ProductSelection';
import type { ProductChoice } from './ProductSelection';
import RequirementMapping from './RequirementMapping';
import { INITIAL_CASES, INITIAL_TASKS, INITIAL_REQUIREMENT_OVERRIDES, getLossSummary, claimIncurred, daysUntil, DEMO_TODAY } from './demoCases';
import TaskManager from './TaskManager';
import { DEFAULT_CONFIG, applyEscalations, createTask, demoNow, generateTasks, isActive, reconcileTasks } from './taskModel';
import type { Task, TaskConfig, TaskDraft } from './taskModel';
import IntakeReview from './IntakeReview';
import WebReview from './WebReview';
import { applyOverride, runWebReview, shouldDecline } from './webReviewModel';
import { assessIntake } from './intakeData';
import SubmissionIntake, { REASSIGN_REASONS, submissionIntakeBlockers } from './SubmissionIntake';
import { RED_RIVER_CASE } from './redRiver';
import { GULF_COAST_CASE } from './gulfCoast';
import ErrorBoundary from './ErrorBoundary';
import CaseWorkspace from './CaseWorkspace';
import DocumentViewer from './DocumentViewer';
import MyDashboard from './MyDashboard';
import { blockingRequirements, buildRequirements, recordRequirementChange } from './requirements';
import type { RequirementCase, RequirementOverride, RequirementOverrides, RequirementStage } from './requirements';
import {
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Users,
  FileText,
  Sliders,
  ArrowUpRight,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Send,
  Download,
  Upload,
  Paperclip,
  Briefcase,
  Building2,
  DollarSign,
  Eye,
  Plus,
  Check,
  Lock,
  Unlock,
  Layers,
  Activity,
  X,
  Clock,
  ListChecks,
  Trash2,
  Truck,
  UserCheck,
  Ban,
  Award,
  Sparkles,
  Calendar,
  Cpu,
  Loader2,
  Mail,
  Globe,
  MoreHorizontal,
  Search,
  LayoutDashboard
} from 'lucide-react';

declare global {
  interface Window {
    Highcharts?: any;
  }
}

// ============================================================================
// STEP 1: AUTHORITY TABLE & UNDERWRITER USERS (ESCALATION CHAIN)
// ============================================================================

const INITIAL_UNDERWRITERS = [
  {
    id: 'UW-01',
    name: 'Elena Rostova',
    designation: 'Associate Underwriter',
    level: 1,
    lobs: ['CGL', 'PROPC', 'AUTOB', 'CPKGE'],
    specialties: ['Small Commercial', 'Light Manufacturing', 'Retail & Hospitality'],
    userGuardrailPct: 7,
    guardrailLimits: {
      maxTiv: 5000000,
      maxLossRatio: 45,
      maxYearsInBusinessMin: 3,
      maxLocations: 5
    },
    premiumLimit: 100000,
    seniorId: 'UW-02'
  },
  {
    id: 'UW-02',
    name: 'Marcus Vance',
    designation: 'Senior Underwriter',
    level: 2,
    lobs: ['CGL', 'PROPC', 'AUTOB', 'CPKGE', 'CYB'],
    specialties: ['Heavy Construction', 'Multi-State Fleet', 'Middle Market Property'],
    userGuardrailPct: 12,
    guardrailLimits: {
      maxTiv: 20000000,
      maxLossRatio: 65,
      maxYearsInBusinessMin: 1,
      maxLocations: 20
    },
    premiumLimit: 250000,
    seniorId: 'UW-03'
  },
  {
    id: 'UW-03',
    name: 'Victoria Sterling',
    designation: 'VP, Chief Underwriting Officer',
    level: 3,
    lobs: ['CGL', 'PROPC', 'AUTOB', 'CPKGE', 'CYB', 'WC'],
    specialties: ['Complex E&S', 'Catastrophe Property', 'Treaty & Executive Referral'],
    userGuardrailPct: 25,
    guardrailLimits: {
      maxTiv: 100000000,
      maxLossRatio: 95,
      maxYearsInBusinessMin: 0,
      maxLocations: 100
    },
    premiumLimit: 1000000,
    seniorId: null
  }
];

const GLOBAL_UNDERWRITER_DIRECTORY = [
  { id: 'UW-01', name: 'Elena Rostova' },
  { id: 'UW-02', name: 'Marcus Vance' },
  { id: 'UW-03', name: 'Victoria Sterling' },
  { id: 'UW-04', name: 'Rohan Mehta' },
  { id: 'UW-05', name: 'Aisha Patel' },
  { id: 'UW-06', name: 'Daniel Kim' }
];

const PARTNER_CARRIERS = [
  'Northgate Mutual Specialty E&S',
  'Ironclad Excess & Surplus Lines',
  'Meridian National Commercial',
  'Crestline Specialty Underwriters',
  'Beacon Hill Surplus Insurance Co.'
];

const DECLINE_STATUS_OPTIONS = [
  'Not in Appetite',
  'Loss History Exceeds Threshold',
  'Sanctions / Compliance Block',
  'Incomplete Broker Submission',
  'Pricing / Terms Uncompetitive'
];

// ============================================================================
// STEP 6a: PRODUCT STUDIO JSON RULES BY LOB
// ============================================================================
const PRODUCT_STUDIO_RULES = [
  {
    ruleId: 'RL-CGL-01',
    name: 'General Liability TIV / Exposure Cap',
    lob: 'CGL',
    metric: 'tiv',
    operator: '<=',
    thresholdLabel: 'Owner Max TIV Guardrail',
    guardrailKey: 'maxTiv',
    severity: 'Guardrail'
  },
  {
    ruleId: 'RL-CGL-02',
    name: '5-Year Incurred Loss Ratio Check',
    lob: 'CGL',
    metric: 'lossRatio',
    operator: '<=',
    thresholdLabel: 'Owner Max Loss Ratio %',
    guardrailKey: 'maxLossRatio',
    severity: 'Guardrail'
  },
  {
    ruleId: 'RL-CGL-03',
    name: 'Minimum Operating Tenure',
    lob: 'CGL',
    metric: 'yearsInBusiness',
    operator: '>=',
    thresholdLabel: 'Owner Min Years in Business',
    guardrailKey: 'maxYearsInBusinessMin',
    severity: 'Guardrail'
  },
  {
    ruleId: 'RL-PKG-01',
    name: 'Package Aggregate Property + GL TIV',
    lob: 'CPKGE',
    metric: 'tiv',
    operator: '<=',
    thresholdLabel: 'Owner Max TIV Guardrail',
    guardrailKey: 'maxTiv',
    severity: 'Guardrail'
  },
  {
    ruleId: 'RL-PKG-02',
    name: 'Multi-Location Spread Limit',
    lob: 'CPKGE',
    metric: 'locations',
    operator: '<=',
    thresholdLabel: 'Owner Max Locations',
    guardrailKey: 'maxLocations',
    severity: 'Guardrail'
  },
  {
    ruleId: 'RL-PRP-01',
    name: 'Commercial Property TIV Concentration',
    lob: 'PROPC',
    metric: 'tiv',
    operator: '<=',
    thresholdLabel: 'Owner Max TIV Guardrail',
    guardrailKey: 'maxTiv',
    severity: 'Guardrail'
  },
  {
    ruleId: 'RL-PRP-02',
    name: 'Property Loss Experience Ratio',
    lob: 'PROPC',
    metric: 'lossRatio',
    operator: '<=',
    thresholdLabel: 'Owner Max Loss Ratio %',
    guardrailKey: 'maxLossRatio',
    severity: 'Guardrail'
  },
  {
    ruleId: 'RL-AUT-01',
    name: 'Commercial Fleet Loss Ratio Limit',
    lob: 'AUTOB',
    metric: 'lossRatio',
    operator: '<=',
    thresholdLabel: 'Owner Max Loss Ratio %',
    guardrailKey: 'maxLossRatio',
    severity: 'Guardrail'
  },
  {
    ruleId: 'RL-AUT-02',
    name: 'Fleet Schedule TIV Limit',
    lob: 'AUTOB',
    metric: 'tiv',
    operator: '<=',
    thresholdLabel: 'Owner Max TIV Guardrail',
    guardrailKey: 'maxTiv',
    severity: 'Guardrail'
  }
];

const STEPPER_STEPS = [
  { num: 1, label: 'Intake' },
  { num: 2, label: 'Triage' },
  { num: 3, label: 'Workbench' },
  { num: 4, label: 'Pricing' },
  { num: 5, label: 'Quote' },
  { num: 6, label: 'Bind' }
];

// Stages shown in the stepper. Quote holds two screens: Pricing (4) first, then Quote (5).
const MAIN_STAGES = [
  { label: 'Intake', steps: [1] },
  { label: 'Web review', steps: [] },
  { label: 'Market placement', steps: [] },
  { label: 'Triage', steps: [2] },
  { label: 'Workbench', steps: [3] },
  { label: 'Quote', steps: [4, 5] },
  { label: 'Bind', steps: [6] }
];

const getStageNumber = (stepperIndex: number) =>
  MAIN_STAGES.findIndex((stage) => stage.steps.includes(stepperIndex)) + 1;

const INITIAL_DECLINED_CASES = [
  {
    id: 'UW-2804',
    submissionId: 'SUB-2804',
    insuredName: 'Apex Pyrotechnics & Events LLC',
    brokerAgency: 'Willis Towers Watson',
    producerName: 'Grant Miller',
    lineName: 'General liability',
    lineCode: 'CGL',
    proposedState: 'NV',
    tiv: 6500000,
    indicatedPremium: 148000,
    declinedAtStep: 'Triage',
    declineStatus: 'Not in Appetite',
    declineReason: 'Hazardous Class / Excluded NAICS (Pyrotechnics & Special Events)',
    remarks: 'Class code 713990 falls outside Northstar Mutual admitted GL appetite. Eligible for wholesale E&S carrier referral.',
    declinedBy: 'Elena Rostova',
    declinedDate: 'Dec 01, 2026 · 4:20 PM',
    referredCarrier: null
  },
  {
    id: 'UW-2798',
    submissionId: 'SUB-2798',
    insuredName: 'Coastal Demolition & Salvage Inc.',
    brokerAgency: 'Brown & Brown',
    producerName: 'Rachel Kim',
    lineName: 'Commercial auto',
    lineCode: 'AUTOB',
    proposedState: 'FL',
    tiv: 4100000,
    indicatedPremium: 192500,
    declinedAtStep: 'Workbench',
    declineStatus: 'Loss History Exceeds Threshold',
    declineReason: '5-Yr Incurred Loss Ratio at 118% (7 severe auto liability claims)',
    remarks: 'Repeated severe bodily injury losses over past 36 months with no corrective fleet safety controls.',
    declinedBy: 'Marcus Vance',
    declinedDate: 'Nov 30, 2026 · 1:45 PM',
    referredCarrier: null
  },
  {
    id: 'UW-2791',
    submissionId: 'SUB-2791',
    insuredName: 'Vanguard Offshore Marine Supply',
    brokerAgency: 'Marsh McLennan',
    producerName: 'Claire Bennett',
    lineName: 'Commercial property',
    lineCode: 'PROPC',
    proposedState: 'LA',
    tiv: 22000000,
    indicatedPremium: 340000,
    declinedAtStep: 'Intake',
    declineStatus: 'Not in Appetite',
    declineReason: 'Tier-1 Windstorm / Coastal Marine Exposure Outside Carrier Treaty',
    remarks: 'Primary waterfront warehouse within 0.4 miles of Gulf coast; recommend referring to specialty E&S partner carrier.',
    declinedBy: 'Elena Rostova',
    declinedDate: 'Nov 29, 2026 · 11:10 AM',
    referredCarrier: null
  }
];

const formatCurrency = (val: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(val || 0);

// ============================================================================
// MAIN APPLICATION COMPONENT: VERIDEX | UNDERWRITING · LIGHT SIDEBAR
// ============================================================================
type IntakeCoverageCase = {
  requestedCoverages?: { coverageCode: string; limit?: string; deductible?: string }[];
  acordDetails?: {
    form127?: { requestedCoverages?: { coverageCode: string; limit?: string; deductible?: string }[] };
    cargo?: { requested?: boolean };
  };
};

const getRequestedCoverages = (caseItem: IntakeCoverageCase) =>
  caseItem.requestedCoverages ?? caseItem.acordDetails?.form127?.requestedCoverages ?? [];

const hasRequestedCoverage = (caseItem: IntakeCoverageCase) =>
  getRequestedCoverages(caseItem).some((coverage) => coverage.coverageCode?.trim())
  || Boolean(caseItem.acordDetails?.cargo?.requested);

const COVERAGE_REQUEST_TASK = 'Request coverage details from broker';
const INTAKE_REVIEW_TASK = 'Review intake findings with broker';

export default function App() {
  const [underwriters, setUnderwriters] = useState(INITIAL_UNDERWRITERS);
  const [underwriterRoles, setUnderwriterRoles] = useState(DEFAULT_ROLES);
  const [underwriterRoleAssignments, setUnderwriterRoleAssignments] = useState<Record<string, string>>({
    'UW-01': 'ROLE-01',
    'UW-02': 'ROLE-02',
    'UW-03': 'ROLE-03'
  });
  const [underwriterSearch, setUnderwriterSearch] = useState('');
  const availableNewUnderwriters = useMemo(
    () =>
      GLOBAL_UNDERWRITER_DIRECTORY.filter(
        (directoryUser) => !underwriters.some((uw) => uw.id === directoryUser.id)
      ),
    [underwriters]
  );
  const CARRIER_UW = { id: 'CAR-GB-01', name: 'Daniel Okafor', designation: 'Carrier Underwriter, Granite Bay', level: 0, specialties: [] as string[], seniorId: '', premiumLimit: 0, userGuardrailPct: 0, lobs: [] as string[], guardrailLimits: {} as any };
  const getUw = (id: string) => (id === CARRIER_UW.id ? CARRIER_UW : underwriters.find((u) => u.id === id) || underwriters[0]);
  // Inactive users keep their history but are not offered for new work, reassignment or escalation
  const assignable = underwriters.filter((u) => (u as any).active !== false);
  const toggleUserActive = (uw: (typeof underwriters)[number]) => {
    const on = (uw as any).active !== false;
    if (on && (cases.some((c) => c.ownerId === uw.id && c.decision !== 'Bind') || tasks.some((t) => t.assigneeId === uw.id && isActive(t)))) {
      // Open work has to move first: same reassign dialog, for everything this user holds
      setReassignCaseId(null);
      setReassignFromUserId(uw.id);
      setReassignToId('');
      setReassignReason('');
      setReassignNote('');
      return;
    }
    setUnderwriters((prev) => prev.map((item) => (item.id === uw.id ? { ...item, active: !on } : item)));
    showToast(`${uw.name} is now ${on ? 'inactive' : 'active'}.`);
  };
  const filteredUnderwriters = useMemo(() => {
    const query = underwriterSearch.trim().toLowerCase();
    if (!query) return underwriters;
    return underwriters.filter((uw) => {
      const role = underwriterRoles.find(
        (item) => item.id === underwriterRoleAssignments[uw.id]
      );
      return `${uw.name} ${uw.id} ${uw.designation} ${role?.roleName || ''} ${role?.code || ''}`
        .toLowerCase()
        .includes(query);
    });
  }, [underwriters, underwriterSearch, underwriterRoles, underwriterRoleAssignments]);

  React.useEffect(() => {
    const roleIds = new Set(underwriterRoles.map((role) => role.id));
    setUnderwriterRoleAssignments((previous) => {
      const remainingAssignments = Object.fromEntries(
        Object.entries(previous).filter(([, roleId]) => roleIds.has(roleId))
      );
      return Object.keys(remainingAssignments).length === Object.keys(previous).length
        ? previous
        : remainingAssignments;
    });
  }, [underwriterRoles]);

  const [highchartsReady, setHighchartsReady] = useState(
    () => typeof window !== 'undefined' && Boolean(window.Highcharts)
  );
  const lossChartContainerRef = React.useRef(null);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.Highcharts) {
      setHighchartsReady(true);
      return;
    }
    const scriptId = 'veridex-highcharts-cdn';
    let script = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.src = 'https://code.highcharts.com/highcharts.js';
      script.async = true;
      script.onload = () => setHighchartsReady(true);
      document.head.appendChild(script);
    } else {
      script.addEventListener('load', () => setHighchartsReady(true));
    }
  }, []);

  const [cases, setCases] = useState([RED_RIVER_CASE, GULF_COAST_CASE, ...INITIAL_CASES]);
  const [requirementOverrides, setRequirementOverrides] = useState<Record<string, RequirementOverrides>>(INITIAL_REQUIREMENT_OVERRIDES);
  const [intakeCoverageInput, setIntakeCoverageInput] = useState<Record<string, string>>({});
  const [productChoices, setProductChoices] = useState<Record<string, ProductChoice & { selectedBy: string; selectedAt: string }>>({});
  const [productReferrals, setProductReferrals] = useState<Record<string, { reason: string; recordedBy: string; recordedAt: string; resolved: boolean }>>({});
  const [marketPlacementCaseId, setMarketPlacementCaseId] = useState<string | null>(null);
  const [webReviewCaseId, setWebReviewCaseId] = useState<string | null>(null);
  const [webReviewScanningId, setWebReviewScanningId] = useState<string | null>(null);
  const [mainView, setMainView] = useState('queue'); // 'queue' | 'intake' | 'authority' | 'tasks' | 'blocked' | 'declined' | 'carriers'
  const [isAdminUser, setIsAdminUser] = useState(true);
  const [queueFilter, setQueueFilter] = useState('All');
  const [selectedCaseId, setSelectedCaseId] = useState('UW-2841');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [selectedDocPreview, setSelectedDocPreview] = useState<any>(null);
  const [selectedAcordReference, setSelectedAcordReference] = useState<any>(null);
  const [aiSummaryModalOpen, setAiSummaryModalOpen] = useState(false);
  const [ratingEngineLoading, setRatingEngineLoading] = useState(false);

  const [intakeAccordions, setIntakeAccordions] = useState({
    envelope: true,
    documents: false
  });
  const [uwAccordions, setUwAccordions] = useState({
    caseInfo: true,
    brokerDetails: false,
    insuredDetails: false,
    trucking: false,
    vehicles: false,
    drivers: false,
    fleetSummary: false,
    safetyCsa: false,
    lossAnalysis: false,
    documents: false,
    appetite: false,
    rulesEval: false
  });
  const [csaFetchedTimestamp, setCsaFetchedTimestamp] = useState('Dec 3, 3:47 PM');
  const [adminGuardrailOverrides, setAdminGuardrailOverrides] = useState<Record<string, number>>({});
  const [toast, setToast] = useState<{ msg: string; type: string } | null>(null);

  // Declined Cases & Step Decision Gate State
  const [declinedCases, setDeclinedCases] = useState<any[]>(INITIAL_DECLINED_CASES);
  const [stepDecisionModal, setStepDecisionModal] = useState({
    open: false,
    action: 'approve',
    targetStep: 2,
    declineStatus: 'Not in Appetite',
    declineReason: 'Outside Carrier Appetite / Class Guidelines',
    remarks: ''
  });
  const [carrierReferModal, setCarrierReferModal] = useState<{ open: boolean; declinedCase: any; selectedCarrier: string; referralNotes: string }>({
    open: false,
    declinedCase: null,
    selectedCarrier: PARTNER_CARRIERS[0],
    referralNotes: ''
  });

  // Senior Underwriter Guardrail Escalation Modal state
  const [guardrailEscalateModal, setGuardrailEscalateModal] = useState({
    open: false,
    targetUwId: 'UW-02',
    remarks: '',
    failedRulesSummary: ''
  });

  // Authority & Users Management Modal / Editing State
  const [editingUserModal, setEditingUserModal] = useState<any>(null);
  const [newUserForm, setNewUserForm] = useState({
    open: false,
    directoryUserId: '',
    designation: 'Underwriter',
    level: 1,
    lobs: ['CGL'],
    specialtiesText: 'General Commercial',
    userGuardrailPct: 7,
    maxTiv: 5000000,
    maxLossRatio: 45,
    premiumLimit: 100000,
    seniorId: 'UW-02'
  });

  const toggleIntakeAccordion = (key: keyof typeof intakeAccordions) => {
    setIntakeAccordions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleUwAccordion = (key: keyof typeof uwAccordions) => {
    setUwAccordions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Task Management State
  const [taskConfig, setTaskConfig] = useState<TaskConfig>(DEFAULT_CONFIG);
  const [tasks, setTaskList] = useState<Task[]>(() =>
    INITIAL_TASKS.map((task) => createTask(
      { ...(task as TaskDraft), status: task.status === 'Completed' ? 'Completed' : 'Not Started' },
      'system', demoNow(DEMO_TODAY)
    ))
  );
  const setTasks = (update: (previous: any[]) => any[]) =>
    setTaskList((previous) => reconcileTasks(previous, update(previous), 'UW-01', demoNow(DEMO_TODAY), taskConfig, (id) => getUw(id).name));
  const [removeConditionModal, setRemoveConditionModal] = useState<{ caseId: string; conditionId: string; reason: string } | null>(null);
  const [taskCaseFilter, setTaskCaseFilter] = useState('All');

  // New Submission Intake State
  const [intakeForm, setIntakeForm] = useState({
    insuredName: 'Cascade Timber & Millwork',
    brokerAgency: 'Marsh McLennan',
    producerName: 'Claire Bennett',
    licenseNo: 'WA-991042',
    lineCode: 'CPKGE',
    proposedState: 'WA',
    tiv: 6800000,
    lossRatio: 28,
    yearsInBusiness: 8,
    locations: 3,
    policyLimit: '$2,000,000 / $4,000,000',
    effectiveDate: '2027-01-01'
  });

  // Quote Conditions Form (User adds Pre-Bind & Post-Bind with Due Date & Verifier UW)
  const [newConditionType, setNewConditionType] = useState('Pre-Bind');
  const [newConditionText, setNewConditionText] = useState('');
  const [newConditionDate, setNewConditionDate] = useState('2026-12-08');
  const [newConditionVerifierId, setNewConditionVerifierId] = useState('UW-02');

  // Messaging Form
  const [chatSender] = useState('Underwriter');
  const [chatText, setChatText] = useState('');
  const [chatAttachment] = useState('');

  const showToast = (msg: string, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  const activeCase = useMemo(
    () => cases.find((c) => c.id === selectedCaseId) || cases[0],
    [cases, selectedCaseId]
  );

  // Render Highcharts column + spline chart when Loss Analysis accordion is expanded
  React.useEffect(() => {
    if (
      !drawerOpen ||
      !activeCase ||
      activeCase.stepperIndex !== 3 ||
      !uwAccordions.lossAnalysis ||
      !highchartsReady ||
      !window.Highcharts ||
      !lossChartContainerRef.current
    ) {
      return;
    }

    const lossRows = getLossSummary(activeCase).rows;

    const chart = window.Highcharts.chart(lossChartContainerRef.current, {
      chart: {
        type: 'column',
        height: 220,
        backgroundColor: 'transparent',
        style: { fontFamily: 'Inter, system-ui, sans-serif' },
        spacing: [12, 8, 8, 8]
      },
      title: { text: null },
      credits: { enabled: false },
      legend: {
        align: 'right',
        verticalAlign: 'top',
        itemStyle: { fontSize: '11px', fontWeight: '600', color: '#57534E' }
      },
      xAxis: {
        categories: ['2022', '2023', '2024', '2025', '2026'],
        lineColor: '#EAE4DE',
        tickColor: '#EAE4DE',
        labels: { style: { color: '#57534E', fontSize: '11px', fontWeight: '600' } }
      },
      yAxis: [
        {
          title: { text: 'Incurred Loss ($)', style: { color: '#78716C', fontSize: '10px' } },
          gridLineColor: '#F0EBE6',
          labels: {
            style: { color: '#78716C', fontSize: '10px' },
            formatter(this: any) {
              return '$' + (this.value / 1000).toFixed(0) + 'k';
            }
          }
        },
        {
          title: { text: 'Claim Ratio (%)', style: { color: '#9A3412', fontSize: '10px' } },
          opposite: true,
          gridLineWidth: 0,
          labels: {
            style: { color: '#9A3412', fontSize: '10px' },
            formatter(this: any) {
              return this.value + '%';
            }
          }
        }
      ],
      tooltip: {
        shared: true,
        backgroundColor: '#1E1B18',
        borderColor: '#1E1B18',
        style: { color: '#FAF8F6', fontSize: '11px' }
      },
      plotOptions: {
        column: {
          borderRadius: 5,
          pointPadding: 0.22,
          borderWidth: 0
        }
      },
      series: [
        {
          name: 'Incurred Losses ($)',
          type: 'column',
          color: '#9A3412',
          data: lossRows.map((row) => row.loss),
          tooltip: { valuePrefix: '$' }
        },
        {
          name: 'Cumulative Claim Ratio (%)',
          type: 'spline',
          yAxis: 1,
          color: '#D97706',
          marker: { radius: 4, fillColor: '#FFFFFF', lineWidth: 2, lineColor: '#D97706' },
          data: lossRows.map((row) => row.ratio),
          tooltip: { valueSuffix: '%' }
        }
      ]
    });

    return () => {
      if (chart && typeof chart.destroy === 'function') {
        chart.destroy();
      }
    };
  }, [drawerOpen, activeCase, uwAccordions.lossAnalysis, highchartsReady]);

  const updateCase = (caseId: string, updater: { (c: any): any; (c: any): any; (c: any): any; (c: any): any; (c: any): any; (c: any): any; (c: any): any; (c: any): any; (c: any): any; (c: any): any; (c: any): any; (c: any): any; (c: any): any; (c: any): any; (c: any): any; (c: any): any; (c: any): any; (c: any): any; (c: any): any; (c: any): any; (c: any): any; (c: any): any; (c: any): any; (c: any): any; (c: any): any; (c: any): any; (c: any): any; (arg0: any): any; }) => {
    setCases((prev) => prev.map((c) => (c.id === caseId ? updater(c) : c)));
  };

  const getCaseRequirements = (caseId: string, caseItem: RequirementCase) =>
    buildRequirements(caseItem, requirementOverrides[caseId] || {});

  const checkRequirementGate = (caseId: string, caseItem: RequirementCase, stages: RequirementStage[]) => {
    const blocking = blockingRequirements(getCaseRequirements(caseId, caseItem), stages);
    if (!blocking.length) return true;
    showToast(`Resolve mandatory ${blocking[0].stage} requirement: ${blocking[0].name}.`, 'error');
    return false;
  };

  const updateRequirement = (caseId: string, id: string, change: RequirementOverride, action: string) => {
    setRequirementOverrides((previous) => {
      const current = { ...previous[caseId] };
      const caseItem = cases.find((item) => item.id === caseId);
      const existing = caseItem ? buildRequirements(caseItem, current).find((item) => item.id === id) : undefined;
      current[id] = recordRequirementChange(current[id], change, {
        at: new Date().toISOString(),
        actor: action === 'Simulated report completed' ? 'System (simulation)' : getUw('UW-01').name,
        action,
        ...(change.value !== undefined ? { previousValue: existing?.value || '', value: change.value } : {})
      });
      return { ...previous, [caseId]: current };
    });
  };

  const openMarketPlacement = (caseId: string) => {
    const caseObj = cases.find((item) => item.id === caseId);
    if (!caseObj) return;
    if (caseObj.decision === 'Bind') {
      showToast('A bound case cannot change its product.', 'error');
      return;
    }
    if (!hasRequestedCoverage(caseObj)) {
      showToast('Record the requested coverage before selecting a product.', 'error');
      return;
    }
    if (ratingEngineLoading) {
      showToast('Wait for the rating request to finish before selecting a product.', 'error');
      return;
    }
    setWebReviewCaseId(null);
    setMarketPlacementCaseId(caseId);
  };

  const runCaseWebReview = (caseId: string) => {
    setMarketPlacementCaseId(null);
    setWebReviewCaseId(caseId);
    setWebReviewScanningId(caseId);
    setTimeout(() => {
      updateCase(caseId, (c) => {
        const fresh = runWebReview(c.id, c.insuredName, new Date().toISOString());
        const keep = c.webReview?.override && c.webReview.estimatedClaims === fresh.estimatedClaims;
        return { ...c, webReview: keep ? { ...fresh, override: c.webReview.override } : fresh };
      });
      setWebReviewScanningId((current) => (current === caseId ? null : current));
    }, 1500);
  };

  const declineForWebReview = (caseId: string) => {
    const dc = cases.find((c) => c.id === caseId);
    if (!dc?.webReview) return;
    const wr = dc.webReview;
    setDeclinedCases((prev) => [{
      id: dc.id,
      submissionId: dc.submissionId,
      insuredName: dc.insuredName,
      brokerAgency: dc.broker.agency,
      producerName: dc.broker.producerName,
      lineName: dc.lineName,
      lineCode: dc.lineCode,
      proposedState: dc.insured.proposedState,
      tiv: dc.insured.tiv,
      indicatedPremium: dc.premiumDisplay,
      declinedAtStep: 'Web review',
      declineStatus: 'Declined - Claims Risk',
      declineReason: `Estimated claims: ${wr.estimatedClaims} (web review)`,
      remarks: `${wr.reasoning} Declination emailed to broker.`,
      declinedBy: getUw(dc.ownerId).name,
      declinedDate: 'Just now',
      referredCarrier: null
    }, ...prev]);
    setCases((prev) => prev.filter((c) => c.id !== dc.id));
    setWebReviewCaseId(null);
    setDrawerOpen(false);
    setMainView('declined');
    showToast(`${dc.id} declined and ${dc.broker.producerName} notified. Logged in Decline Center.`);
  };

  const startWebReview = (caseId: string) => {
    const caseObj = cases.find((item) => item.id === caseId);
    if (!caseObj) return;
    if (caseObj.decision === 'Bind' || (caseObj.webReview && !shouldDecline(caseObj.webReview))) {
      openMarketPlacement(caseId);
      return;
    }
    if (caseObj.webReview) {
      setMarketPlacementCaseId(null);
      setWebReviewCaseId(caseId);
      return;
    }
    runCaseWebReview(caseId);
  };

  const navigateCase = (caseId: string, targetStep: number) => {
    const caseObj = cases.find((item) => item.id === caseId);
    if ((marketPlacementCaseId === caseId || webReviewCaseId === caseId) && targetStep > 1) {
      showToast('Confirm a product or return to the previous step before navigating.', 'error');
      return;
    }
    if (caseObj?.stepperIndex === 1 && targetStep > 1 && caseObj.decision !== 'Bind') {
      startWebReview(caseId);
      return;
    }
    if (caseObj?.stepperIndex === 2 && targetStep > 2 && caseObj.eligibility.overallStatus === 'BLOCKED') {
      showToast(`Case ${caseId} is blocked. It cannot move past Triage until an Admin clears the block.`, 'error');
      return;
    }
    if (caseObj && targetStep > caseObj.stepperIndex) {
      const stages: RequirementStage[] = [];
      if (targetStep > 2) stages.push('Eligibility');
      if (targetStep > 3) stages.push('Risk Assessment');
      if (!checkRequirementGate(caseId, caseObj, stages)) return;
    }
    setMarketPlacementCaseId(null); setWebReviewCaseId(null);
    updateCase(caseId, (c) => ({ ...c, stepperIndex: targetStep }));
  };

  const openCaseDrawer = (caseId: string, stepOverride: number | null = null) => {
    setMarketPlacementCaseId(null); setWebReviewCaseId(null);
    setSelectedCaseId(caseId);
    if (stepOverride !== null) {
      navigateCase(caseId, stepOverride);
    }
    setDrawerOpen(true);
  };

  const evaluateRulesForCase = (caseObj: any) => {
    const owner = getUw(caseObj.ownerId);
    const lobRules = PRODUCT_STUDIO_RULES.filter((r) => r.lob === caseObj.lineCode);
    return lobRules.map((rule) => {
      const actualVal = caseObj.insured[rule.metric];
      const limitVal = owner.guardrailLimits[rule.guardrailKey];
      const passed = rule.operator === '<=' ? actualVal <= limitVal : actualVal >= limitVal;
      return { ...rule, actualVal, limitVal, passed };
    });
  };

  const handlePremiumEscalate = () => {
    if (!activeCase) return;
    const currentOwner = getUw(activeCase.ownerId);
    if (!currentOwner.seniorId) {
      showToast('Already assigned to top-level authority.', 'error');
      return;
    }

    const totalPrem = activeCase.rating.totalPremium;
    const newHops: any[] = [];
    let hopFrom = currentOwner;
    let hopTo = getUw(currentOwner.seniorId);
    let finalOwner = hopTo;

    while (hopTo) {
      newHops.push({
        id: `REF-PREM-${Date.now()}-${hopTo.id}`,
        type: 'Premium referral',
        fromId: hopFrom.id,
        toId: hopTo.id,
        reason: `Rated premium (${formatCurrency(totalPrem)}) exceeds ${hopFrom.name}'s limit (${formatCurrency(hopFrom.premiumLimit)})`,
        timestamp: 'Just now'
      });

      if (totalPrem > hopTo.premiumLimit && hopTo.seniorId) {
        hopFrom = hopTo;
        hopTo = getUw(hopTo.seniorId);
      } else {
        finalOwner = hopTo;
        break;
      }
    }

    updateCase(activeCase.id, (c) => ({
      ...c,
      ownerId: finalOwner.id,
      stageLabel: 'Premium authorized',
      referralTrail: [...c.referralTrail, ...newHops]
    }));
    transferCaseWork(activeCase.id, currentOwner.id, finalOwner.id);

    showToast(
      `Premium referral completed. ${finalOwner.name} is now owner (prior quote conditions remain approved).`
    );
  };

  const handleRunRatingEngineWithLoader = async () => {
    if (!activeCase || ratingEngineLoading) return;
    const caseId = activeCase.id;
    if (!checkRequirementGate(caseId, activeCase, ['Pre-Quote'])) return;
    const summary = buildCaseSummary(
      activeCase,
      getUw(activeCase.ownerId),
      evaluateRulesForCase(activeCase)
    );
    setRatingEngineLoading(true);
    try {
      const quote = await requestRating(summary);
      updateCase(caseId, (c) => ({
        ...c,
        stageLabel: 'Rated · Ready for Quote',
        rating: {
          ...c.rating,
          ...quote.premium,
          exported: true,
          imported: true,
          ratingEngineHit: true,
          lastRatedAt: 'Just now'
        },
        ratingRequest: summary,
        ratingQuote: quote
      }));
      showToast(`Quote ${quote.quoteNumber} generated for ${caseId}. Open the Quote tab to view it.`);
    } catch (error) {
      showToast(`Rating Engine failed for ${caseId}: ${error instanceof Error ? error.message : String(error)}`, 'error');
    } finally {
      setRatingEngineLoading(false);
    }
  };

  const handleCreateSubmission = (e: React.FormEvent) => {
    e.preventDefault();
    const lineNames: Record<string, string> = {
      CGL: 'General liability',
      CPKGE: 'Package · GL + Property',
      PROPC: 'Commercial property',
      AUTOB: 'Commercial auto'
    };
    const eligibleUws = assignable.filter((u) => u.lobs.includes(intakeForm.lineCode));
    const defaultAssignee = eligibleUws[0] || underwriters[0];
    const newId = `UW-${Math.floor(2850 + Math.random() * 140)}`;
    const estPrem = Math.round(Number(intakeForm.tiv) * 0.018);

    const newCase = {
      id: newId,
      submissionId: `SUB-${newId.split('-')[1]}`,
      source: 'Broker',
      insuredName: intakeForm.insuredName,
      transactionType: 'NBS',
      caseCategory: 'New business',
      lineName: lineNames[intakeForm.lineCode] || 'General liability',
      lineCode: intakeForm.lineCode,
      product: '',
      carrier: 'Northstar Mutual',
      stageLabel: 'New intake',
      premiumDisplay: estPrem,
      dueLabel: 'Dec 11 · 5:00 PM',
      quoteDueDate: '2026-12-11',
      receivedAt: 'Just now',
      stepperIndex: 1,
      statusBadge: 'New submission',
      ownerId: defaultAssignee.id,
      broker: {
        agency: intakeForm.brokerAgency,
        producerName: intakeForm.producerName,
        email: 'producer@broker.example.com',
        licenseNo: intakeForm.licenseNo
      },
      insured: {
        name: intakeForm.insuredName,
        address: `100 Commerce Way, ${intakeForm.proposedState}`,
        fein: '82-4419023',
        naics: '321918 - Millwork & Manufacturing',
        tiv: Number(intakeForm.tiv),
        lossRatio: Number(intakeForm.lossRatio),
        yearsInBusiness: Number(intakeForm.yearsInBusiness),
        locations: Number(intakeForm.locations),
        proposedState: intakeForm.proposedState,
        effectiveDate: intakeForm.effectiveDate,
        policyLimit: intakeForm.policyLimit
      },
      eligibility: {
        overallStatus: 'PASS',
        parties: [
          { role: 'Producer', name: `${intakeForm.brokerAgency} (${intakeForm.producerName})`, state: intakeForm.proposedState, stateAllowed: true, licenseNo: intakeForm.licenseNo, licenseStatus: 'Valid', licenseExpiry: '2027-12-31', sanctions: 'Clear', sanctionsList: 'Sanctions List', sanctionsDetail: 'No match', watchlist: 'Clear', watchlistName: 'Internal Watchlist', watchlistDetail: 'No match', overall: 'PASS' },
          { role: 'Insured', name: intakeForm.insuredName, state: intakeForm.proposedState, stateAllowed: true, licenseNo: 'REG-88310', licenseStatus: 'Valid', licenseExpiry: '2027-09-30', sanctions: 'Clear', sanctionsList: 'Sanctions List', sanctionsDetail: 'No match', watchlist: 'Clear', watchlistName: 'Internal Watchlist', watchlistDetail: 'No match', overall: 'PASS' },
          { role: 'Underwriter', name: defaultAssignee.name, state: intakeForm.proposedState, stateAllowed: true, licenseNo: 'UW-LIC-901', licenseStatus: 'Valid', licenseExpiry: '2028-01-01', sanctions: 'Clear', sanctionsList: 'Sanctions List', sanctionsDetail: 'No match', watchlist: 'Clear', watchlistName: 'Internal Watchlist', watchlistDetail: 'No match', overall: 'PASS' },
          { role: 'Carrier', name: 'Northstar Mutual', state: intakeForm.proposedState, stateAllowed: true, licenseNo: 'NAIC-19402', licenseStatus: 'Valid', licenseExpiry: 'Perpetual', sanctions: 'Clear', sanctionsList: 'Sanctions List', sanctionsDetail: 'No match', watchlist: 'Clear', watchlistName: 'Internal Watchlist', watchlistDetail: 'No match', overall: 'PASS' }
        ],
        complianceLog: null
      },
      triage: [
        { group: 'Insured details', field: 'Legal Entity Name', brokerVal: intakeForm.insuredName, globalVal: intakeForm.insuredName, govVal: intakeForm.insuredName, status: 'Match', material: false },
        { group: 'Insured details', field: 'Primary Address', brokerVal: `100 Commerce Way, ${intakeForm.proposedState}`, globalVal: `100 Commerce Way, ${intakeForm.proposedState}`, govVal: `100 Commerce Way, ${intakeForm.proposedState}`, status: 'Match', material: true },
        { group: 'Insured details', field: 'FEIN / Tax ID', brokerVal: '82-4419023', globalVal: '82-4419023', govVal: '82-4419023', status: 'Match', material: true },
        { group: 'Insured details', field: 'Industry / NAICS', brokerVal: '321918 (Millwork)', globalVal: '321918 (Millwork)', govVal: '321918 (Millwork)', status: 'Match', material: true },
        { group: 'Driver info', field: 'Commercial Drivers', brokerVal: '5 drivers', globalVal: 'N/A', govVal: '5 verified · Clean MVR', status: 'Match', material: false },
        { group: 'Loss run history', field: '5-Yr Prior Claims & Losses', brokerVal: '0 claims ($0)', globalVal: 'N/A', govVal: '0 claims ($0)', status: 'Match', material: false }
      ],
      referralTrail: [],
      quoteConditions: [],
      rating: {
        exported: false,
        imported: false,
        ratingEngineHit: false,
        lastRatedAt: null,
        basePremium: Math.round(estPrem * 0.88),
        surplusLinesTax: Math.round(estPrem * 0.03),
        creditDebit: -Math.round(estPrem * 0.02),
        brokerCommission: Math.round(estPrem * 0.11),
        totalPremium: estPrem
      },
      messages: [],
      decision: null,
      handoff: { brokerSent: false, pasSent: false, accountingSent: false }
    };

    setCases((prev) => [newCase, ...prev]);
    setMarketPlacementCaseId(null); setWebReviewCaseId(null);
    setSelectedCaseId(newId);
    setMainView('queue');
    setDrawerOpen(true);
    showToast(`Case ${newId} created and assigned to ${defaultAssignee.name}.`);
  };

  // ---- Submission list: filters, sorting and row actions ----
  const QUEUE_TYPE_TABS = ['All', 'New business', 'Renewals', 'Endorsements'];
  const EMPTY_QUEUE_FILTERS = { search: '', lob: 'All', stage: 'All', ownerId: 'All', source: 'All', due: 'All' };
  const [queueFilters, setQueueFilters] = useState(EMPTY_QUEUE_FILTERS);
  const [queueSort, setQueueSort] = useState('received');
  const [workspaceSection, setWorkspaceSection] = useState<string | null>(null);
  const [renewalRequests, setRenewalRequests] = useState<Record<string, string>>({});
  const [queueMenu, setQueueMenu] = useState<{ caseId: string; top: number; right: number } | null>(null);
  const [reassignCaseId, setReassignCaseId] = useState<string | null>(null);
  const [reassignToId, setReassignToId] = useState('');
  const [reassignFromUserId, setReassignFromUserId] = useState<string | null>(null);
  const [reassignReason, setReassignReason] = useState('');
  const [reassignNote, setReassignNote] = useState('');

  const getQueueStage = (c: any) => (c.decision === 'Bind' ? 'Bound' : MAIN_STAGES[getStageNumber(c.stepperIndex) - 1]?.label || 'Intake');
  const daysSinceReceived = (c: any) => {
    if (!c.receivedAt || c.receivedAt === 'Just now') return 0;
    const received = new Date(c.receivedAt.split(' · ')[0]);
    if (Number.isNaN(received.getTime())) return null;
    const isoDay = `${received.getFullYear()}-${String(received.getMonth() + 1).padStart(2, '0')}-${String(received.getDate()).padStart(2, '0')}`;
    return -(daysUntil(isoDay) ?? 0);
  };
  const formatShortDate = (iso: any) =>
    iso ? new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric', timeZone: 'UTC' }) : 'Not provided';

  const activeQueueFilterCount = (Object.keys(EMPTY_QUEUE_FILTERS) as (keyof typeof EMPTY_QUEUE_FILTERS)[]).filter((key) => queueFilters[key] !== EMPTY_QUEUE_FILTERS[key]).length;

  // Work queue shows only these cases for now; the others stay in the data, just hidden from the queue.
  const QUEUE_VISIBLE_IDS = ['UW-2861', 'UW-2862'];
  const queueCases = cases.filter((c) => QUEUE_VISIBLE_IDS.includes(c.id));

  const filteredCases = useMemo(() => {
    const term = queueFilters.search.trim().toLowerCase();
    const visible = queueCases.filter((c) => {
      if (queueFilter !== 'All' && c.caseCategory !== queueFilter) return false;
      if (term && ![c.insuredName, c.id, c.submissionId, c.broker.producerName].some((value) => value?.toLowerCase().includes(term))) return false;
      if (queueFilters.lob !== 'All' && c.lineCode !== queueFilters.lob) return false;
      if (queueFilters.stage !== 'All' && getQueueStage(c) !== queueFilters.stage) return false;
      if (queueFilters.ownerId !== 'All' && c.ownerId !== queueFilters.ownerId) return false;
      if (queueFilters.source !== 'All' && c.source !== queueFilters.source) return false;
      if (queueFilters.due !== 'All') {
        const dueIn = c.decision === 'Bind' ? null : daysUntil(c.quoteDueDate);
        if (dueIn === null) return false;
        if (queueFilters.due === 'overdue' && dueIn > 0) return false;
        if (queueFilters.due === '3days' && dueIn > 3) return false;
        if (queueFilters.due === '7days' && dueIn > 7) return false;
      }
      return true;
    });
    const receivedTime = (c: any) =>
      !c.receivedAt || c.receivedAt === 'Just now' ? Number.MAX_SAFE_INTEGER : Date.parse(c.receivedAt.replace(' · ', ' ')) || 0;
    const sortKey = queueSort === 'received'
      ? (c: any) => (c.decision === 'Bind' ? Number.MAX_SAFE_INTEGER : -receivedTime(c))
      : (c: any) => (c.decision === 'Bind' ? Number.MAX_SAFE_INTEGER : daysUntil(c.quoteDueDate) ?? 0);
    return [...visible].sort((a, b) => sortKey(a) - sortKey(b));
  }, [cases, queueFilter, queueFilters, queueSort]);

  const openQueueMenu = (event: React.MouseEvent<HTMLElement>, caseId: string) => {
    event.stopPropagation();
    if (queueMenu?.caseId === caseId) {
      setQueueMenu(null);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    setQueueMenu({ caseId, top: rect.bottom + 4, right: window.innerWidth - rect.right });
  };

  const openReassign = (caseId: string) => {
    setQueueMenu(null);
    setReassignCaseId(caseId);
    setReassignToId('');
    setReassignReason('');
    setReassignNote('');
  };

  const closeReassign = () => { setReassignCaseId(null); setReassignFromUserId(null); };

  const confirmReassign = () => {
    if (reassignFromUserId) {
      if (!reassignToId || !reassignReason || (reassignReason === 'Other' && !reassignNote.trim())) return;
      const from = getUw(reassignFromUserId);
      const to = getUw(reassignToId);
      const at = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
      const note = reassignNote.trim();
      const text = `Reassigned to ${to.name} · ${reassignReason}${note ? `: ${note}` : ''}`;
      const owned = cases.filter((c) => c.ownerId === from.id && c.decision !== 'Bind');
      let moved = 0;
      owned.forEach((c) => {
        updateCase(c.id, (item) => ({
          ...item,
          ownerId: to.id,
          ws: {
            ...(item.ws || {}),
            notes: [...((item.ws || {}).notes || []), { id: `N-${Date.now()}-${c.id}`, text, by: from.name, at, section: 'Submission' }],
            activity: [...((item.ws || {}).activity || []), { at, who: from.name, text }]
          }
        }));
        moved += transferCaseWork(c.id, from.id, to.id);
      });
      // Tasks assigned to this user on other cases or on no case
      const loose = tasks.filter((t) => t.assigneeId === from.id && isActive(t) && !owned.some((c) => c.id === t.caseId));
      setTasks((prev) => prev.map((t) => (t.assigneeId === from.id && isActive(t) && !owned.some((c) => c.id === t.caseId) ? { ...t, assigneeId: to.id } : t)));
      setUnderwriters((prev) => prev.map((u) => (u.id === from.id ? { ...u, active: false } : u)));
      closeReassign();
      showToast(`${from.name} is now inactive. ${owned.length} case${owned.length === 1 ? '' : 's'} and ${moved + loose.length} task${moved + loose.length === 1 ? '' : 's'} moved to ${to.name}.`);
      return;
    }
    const caseObj = cases.find((c) => c.id === reassignCaseId);
    if (!caseObj || !reassignToId || !reassignReason || (reassignReason === 'Other' && !reassignNote.trim())) return;
    const from = getUw(caseObj.ownerId);
    const to = getUw(reassignToId);
    const at = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    const note = reassignNote.trim();
    const text = `Reassigned to ${to.name} · ${reassignReason}${note ? `: ${note}` : ''}`;
    updateCase(caseObj.id, (c) => ({
      ...c,
      ownerId: to.id,
      ws: {
        ...(c.ws || {}),
        notes: [...((c.ws || {}).notes || []), { id: `N-${Date.now()}`, text, by: from.name, at, section: 'Submission' }],
        activity: [...((c.ws || {}).activity || []), { at, who: from.name, text }]
      }
    }));
    const movedCount = transferCaseWork(caseObj.id, from.id, to.id);
    setReassignCaseId(null);
    showToast(`${caseObj.id} reassigned from ${from.name} to ${to.name}. Open tasks moved: ${movedCount}.`);
  };

  const addTaskForCase = (caseId: string) => {
    setQueueMenu(null);
    setTaskCaseFilter(caseId);
    setMainView('tasks');
  };

  const blockedCasesList = cases.filter((c) => c.eligibility.overallStatus === 'BLOCKED');
  const blockedCount = blockedCasesList.length;
  // A standard underwriter's sidebar badge counts only their own tasks
  const openTasksCount = tasks.filter((t) => isActive(t) && (isAdminUser || t.assigneeId === 'UW-01')).length;
  const declinedCount = declinedCases.length;

  const handleAdminUnblockCase = (caseId: string) => {
    if (!isAdminUser) {
      showToast('Access Denied: Only Admin users can unblock a compliance/eligibility hold.', 'error');
      return;
    }
    updateCase(caseId, (c) => ({
      ...c,
      statusBadge: 'Unblocked · PASS',
      stageLabel: 'Eligibility cleared (Admin)',
      eligibility: {
        ...c.eligibility,
        overallStatus: 'PASS',
        parties: c.eligibility.parties.map((p: any) => ({
          ...p,
          sanctions: 'Clear',
          watchlist: 'Clear',
          overall: 'PASS'
        })),
        complianceLog: {
          decision: 'Cleared (Admin Override)',
          decidedBy: 'Admin User',
          decidedAt: 'Just now',
          notes: 'Unblocked by Administrator after manual review.'
        }
      }
    }));
    showToast(`Case ${caseId} unblocked by Admin and restored to PASS.`);
  };

  const handleCreateIntakeRequestTask = (caseId: string, ownerId: string, title: string) => {
    if (tasks.some((task) => task.caseId === caseId && [COVERAGE_REQUEST_TASK, INTAKE_REVIEW_TASK].includes(task.title) && isActive(task))) {
      showToast('An open intake follow-up task already exists for this case.', 'error');
      return;
    }
    const created = {
      id: `TSK-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      caseId,
      title,
      assigneeId: ownerId,
      priority: 'Medium',
      dueDate: 'Not set',
      status: 'Open'
    };
    setTasks((prev) => [created, ...prev]);
    showToast(`Task created for ${getUw(ownerId).name}. No message was sent to the broker.`);
  };

  // Change a task's status AND sync back to any linked Quote Condition verification
  const changeTaskStatus = (taskId: string, status: Task['status']) => {
    const targetTask = tasks.find((t) => t.id === taskId);
    if (!targetTask || targetTask.status === status) return;
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status } : t)));

    const satisfied = status === 'Completed';
    if (targetTask.conditionId && satisfied !== (targetTask.status === 'Completed')) {
      updateCase(targetTask.caseId, (c) => ({
        ...c,
        quoteConditions: c.quoteConditions.map((qc: any) =>
          qc.id === targetTask.conditionId
            ? {
                ...qc,
                status: satisfied ? 'Satisfied' : (qc.type || 'Pre-Bind') === 'Pre-Bind' ? 'Pending UW Verification' : 'Scheduled Post-Bind',
                approvedById: satisfied ? currentUw.id : null
              }
            : qc
        )
      }));
      showToast(satisfied ? `Condition verified & satisfied by ${currentUw.name} via Task Manager.` : 'Condition reopened for Underwriter verification.');
    }
  };

  // A condition task and its quote condition always name the same verifier
  const syncConditionVerifier = (taskId: string, assigneeId: string) => {
    const targetTask = tasks.find((t) => t.id === taskId);
    if (!targetTask?.conditionId || !assigneeId) return;
    updateCase(targetTask.caseId, (c) => ({
      ...c,
      quoteConditions: c.quoteConditions.map((qc: any) => (qc.id === targetTask.conditionId ? { ...qc, assignedVerifierId: assigneeId } : qc))
    }));
  };

  // Manager reallocates an escalated task; a new due date restarts the SLA
  const reallocateTask = (taskId: string, assigneeId: string, dueDate: string, reason: string) => {
    if (!isAdminUser || !assigneeId || !reason) return;
    const comment = { at: demoNow(DEMO_TODAY), byId: currentUw.id, text: `Reallocation reason: ${reason}` };
    setTasks((prev) => prev.map((t) => (t.id === taskId
      ? { ...t, assigneeId, ...(dueDate ? { dueDate } : {}), comments: [...t.comments, comment] }
      : t)));
    syncConditionVerifier(taskId, assigneeId);
    showToast(`Task reallocated to ${getUw(assigneeId).name}.`);
  };

  // Removing a quote condition can lift the bind block, so it needs authority and a recorded reason
  const openRemoveCondition = (caseId: string, conditionId: string) => {
    if (!(isAdminUser || currentUw.level >= 2)) {
      showToast('Only an Admin or a Senior Underwriter (L2+) can remove a quote condition.', 'error');
      return;
    }
    setRemoveConditionModal({ caseId, conditionId, reason: '' });
  };

  const confirmRemoveCondition = () => {
    if (!removeConditionModal || !(isAdminUser || currentUw.level >= 2)) return;
    const { caseId, conditionId } = removeConditionModal;
    const reason = removeConditionModal.reason.trim();
    if (!reason) {
      showToast('Please enter a reason for removing this condition.', 'error');
      return;
    }
    updateCase(caseId, (c) => {
      const removed = c.quoteConditions.find((qc: any) => qc.id === conditionId);
      if (!removed) return c;
      return {
        ...c,
        quoteConditions: c.quoteConditions.filter((qc: any) => qc.id !== conditionId),
        removedConditions: [
          ...(c.removedConditions || []),
          { ...removed, removedById: currentUw.id, removedAt: new Date().toISOString(), removalReason: reason }
        ]
      };
    });
    setTasks((prev) => prev.map((t) => (t.conditionId === conditionId ? { ...t, status: 'Waived', waiveReason: reason } : t)));
    setRemoveConditionModal(null);
    showToast('Quote condition removed and recorded with your reason.');
  };

  // Pending work held by the previous case owner moves with the case; completed work and other assignees stay
  const transferCaseWork = (caseId: string, fromId: string, toId: string) => {
    if (fromId === toId) return 0;
    const isMoving = (t: Task) => t.caseId === caseId && t.assigneeId === fromId && isActive(t);
    const movedCount = tasks.filter(isMoving).length;
    setTasks((prev) => prev.map((t) => (isMoving(t) ? { ...t, assigneeId: toId } : t)));
    updateCase(caseId, (c) => ({
      ...c,
      quoteConditions: c.quoteConditions.map((qc: any) =>
        qc.assignedVerifierId === fromId && qc.status !== 'Satisfied' ? { ...qc, assignedVerifierId: toId } : qc
      )
    }));
    return movedCount;
  };

  // Tasks are never deleted; waiving keeps the history
  const waiveTask = (taskId: string, reason: string) => {
    const targetTask = tasks.find((t) => t.id === taskId);
    if (!targetTask || targetTask.conditionId || !(isAdminUser || currentUw.level >= 2)) return;
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status: 'Waived', waiveReason: reason } : t)));
    if (targetTask?.requirementIds?.length) {
      setRequirementOverrides((previous) => {
        const current = { ...previous[targetTask.caseId] };
        for (const id of targetTask.requirementIds || []) {
          const entry = current[id];
          if (entry?.status === 'Awaiting Broker' && entry.note === `Local task ${taskId}; no request sent.`) {
            current[id] = recordRequirementChange(entry, { status: undefined, note: undefined }, {
              at: new Date().toISOString(), actor: getUw('UW-01').name, action: `Reopened after local task ${taskId} was waived`
            });
          }
        }
        return { ...previous, [targetTask.caseId]: current };
      });
    }
    showToast(`Task ${taskId} waived.`);
  };

  // Submission list summary
  const openCases = queueCases.filter((c) => c.decision !== 'Bind');
  const dueTodayCount = openCases.filter((c) => (daysUntil(c.quoteDueDate) ?? 1) <= 0).length;
  const receivedTodayCount = queueCases.filter((c) => daysSinceReceived(c) === 0).length;
  const waitingOnBrokerCount = openCases.filter((c) => c.stepperIndex === 5).length;
  const renewalsDueSoonCount = openCases.filter((c) => {
    const days = daysUntil(c.insured.effectiveDate);
    return c.caseCategory === 'Renewals' && days !== null && days >= 0 && days <= 30;
  }).length;

  const currentUw = getUw('UW-01');

  // External carriers: the header toggle decides whether Admin or the user's assigned role applies
  const [externalCarriers, setExternalCarriers] = useExternalCarriers();
  const activeRole = isAdminUser
    ? underwriterRoles.find((role) => role.code === 'UW_ADMIN')
    : underwriterRoles.find((role) => role.id === underwriterRoleAssignments['UW-01']);
  const carrierAccess = activeRole?.externalCarriers ?? { view: false, add: false, edit: false, delete: false };
  const externalPanel = (caseItem, requested) => (
    <ExternalCoveragePanel
      key={`ext-${caseItem.id}`}
      caseItem={caseItem}
      requested={requested}
      updateCase={(updater) => updateCase(caseItem.id, updater)}
      carriers={externalCarriers}
      setCarriers={setExternalCarriers}
      access={carrierAccess}
      userName={currentUw.name}
      showToast={showToast}
    />
  );
  const taskNow = demoNow(DEMO_TODAY);
  const caseRequirementStates = useMemo(
    () => Object.fromEntries(cases.map((c) => [c.id, getCaseRequirements(c.id, c)])),
    [cases, requirementOverrides]
  );

  useEffect(() => {
    setTaskList((previous) => {
      const now = demoNow(DEMO_TODAY);
      const created = generateTasks(cases, caseRequirementStates, previous, now, taskConfig);
      return applyEscalations(
        created.length ? [...previous, ...created] : previous,
        now,
        (id) => (id ? getUw(id).seniorId || '' : ''),
        (id) => getUw(id).name
      );
    });
  }, [cases, caseRequirementStates, taskConfig, tasks]);

  return (
    <div className="min-h-screen bg-[#FAF8F6] text-[#1E1B18] flex font-sans antialiased selection:bg-[#9A3412]/15">
      {/* 3-Second Rating Engine Processing Loader Overlay */}
      {ratingEngineLoading && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-[2px] p-4">
          <div className="bg-white rounded-2xl border border-[#EAE4DE] shadow-2xl px-8 py-7 max-w-sm w-full text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FDF4F0] border border-[#E8CFC3] flex items-center justify-center relative">
              <Loader2 className="w-7 h-7 text-[#9A3412] animate-spin" />
            </div>
            <div className="space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-widest text-[#9A3412]">
                Veridex Rating Engine
              </div>
              <h3 className="text-base font-bold text-[#1E1B18]">
                Executing Actuarial Rating &amp; Guardrail Sync...
              </h3>
              <p className="text-xs text-stone-500">
                Calculating manual base rates, schedule credits/debits, taxes, and net premium for{' '}
                <strong>{activeCase?.id}</strong>.
              </p>
            </div>
            <div className="h-1.5 w-full bg-[#F3EFEA] rounded-full overflow-hidden">
              <div className="h-full bg-[#9A3412] w-full animate-pulse" />
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl shadow-lg border text-xs font-medium flex items-center gap-2.5 transition-all ${
            toast.type === 'error'
              ? 'bg-red-950 text-white border-red-800'
              : 'bg-[#1E1B18] text-white border-stone-700'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{toast.msg}</span>
        </div>
      )}

      {/* ====================================================================
          LIGHT SIDEBAR (VERIDEX | UNDERWRITING)
      ==================================================================== */}
      <aside className="w-60 bg-[#F6F3EF] border-r border-[#E6E0D8] flex flex-col shrink-0 select-none">
        <div className="h-14 px-4 flex items-center gap-2.5 border-b border-[#E6E0D8]">
          <div className="w-7 h-7 rounded-lg bg-[#9A3412] text-white flex items-center justify-center font-bold text-sm shadow-xs">
            V
          </div>
          <div className="leading-tight">
            <div className="text-xs font-bold tracking-tight text-[#1E1B18]">Veridex</div>
            <div className="text-[10px] font-medium text-[#9A3412]">Underwriting · Light</div>
          </div>
        </div>

        <div className="p-3 space-y-5">
          <div>
            <div className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-stone-400">
              UW Operations
            </div>
            <nav className="space-y-0.5">
              <button
                type="button"
                onClick={() => setMainView('dashboard')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition ${
                  mainView === 'dashboard'
                    ? 'bg-white text-[#9A3412] font-semibold shadow-2xs border border-[#E6E0D8]'
                    : 'text-stone-600 hover:bg-[#EDE8E2]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <LayoutDashboard className="w-4 h-4" />
                  <span>My Dashboard</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => setMainView('queue')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition ${
                  mainView === 'queue'
                    ? 'bg-white text-[#9A3412] font-semibold shadow-2xs border border-[#E6E0D8]'
                    : 'text-stone-600 hover:bg-[#EDE8E2]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Layers className="w-4 h-4" />
                  <span>Work queue</span>
                </span>
                <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-[#F3EFEA] text-stone-700 font-semibold">
                  {queueCases.length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setMainView('tasks')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition ${
                  mainView === 'tasks'
                    ? 'bg-white text-[#9A3412] font-semibold shadow-2xs border border-[#E6E0D8]'
                    : 'text-stone-600 hover:bg-[#EDE8E2]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <ListChecks className="w-4 h-4" />
                  <span>Task management</span>
                </span>
                {openTasksCount > 0 && (
                  <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-[#FDF4F0] border border-[#E8CFC3] text-[#9A3412] font-bold">
                    {openTasksCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setMainView('declined')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition ${
                  mainView === 'declined'
                    ? 'bg-white text-[#9A3412] font-semibold shadow-2xs border border-[#E6E0D8]'
                    : 'text-stone-600 hover:bg-[#EDE8E2]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <XCircle className="w-4 h-4 text-rose-700" />
                  <span>Decline center</span>
                </span>
                {declinedCount > 0 && (
                  <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-rose-100 text-rose-800 font-bold">
                    {declinedCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setMainView('authority')}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition ${
                  mainView === 'authority'
                    ? 'bg-white text-[#9A3412] font-semibold shadow-2xs border border-[#E6E0D8]'
                    : 'text-stone-600 hover:bg-[#EDE8E2]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Award className="w-4 h-4" />
                  <span>Authority & users</span>
                </span>
                <span className="px-1.5 py-0.5 text-[10px] rounded-full bg-[#F3EFEA] text-stone-700 font-semibold">
                  {underwriters.length}
                </span>
              </button>

              <CarrierNavButton active={mainView === 'carriers'} onClick={() => setMainView('carriers')} />

              <button
                type="button"
                onClick={() => setMainView('roles')}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition ${
                  mainView === 'roles'
                    ? 'bg-white text-[#9A3412] font-semibold shadow-2xs border border-[#E6E0D8]'
                    : 'text-stone-600 hover:bg-[#EDE8E2]'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Roles &amp; permissions</span>
              </button>
            </nav>
          </div>
        </div>

        <div className="mt-auto p-3 border-t border-[#E6E0D8]">
          <div className="px-3 py-2 rounded-lg bg-[#EDE8E2]/60 text-[11px] text-stone-600">
            <div className="font-semibold text-[#1E1B18]">Northstar Mutual</div>
            <div className="text-[10px] text-stone-500 mt-0.5">Active UW: {currentUw.name}</div>
          </div>
        </div>
      </aside>

      {/* ====================================================================
          MAIN CONTENT AREA
      ==================================================================== */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Breadcrumb & Role Bar */}
        {mainView !== 'dashboard' && <header className="h-12 bg-[#FAF8F6] border-b border-[#EAE4DE] px-6 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-2 text-xs text-stone-500">
            <span className="font-medium text-stone-700">Northstar Mutual</span>
            <span>/</span>
            <span className="font-semibold text-[#1E1B18] capitalize">{mainView}</span>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-[11px] text-stone-500">Role:</span>
            <button
              type="button"
              onClick={() => setIsAdminUser((prev) => !prev)}
              className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold transition ${
                isAdminUser
                  ? 'bg-[#FDF4F0] border-[#E8CFC3] text-[#9A3412]'
                  : 'bg-white border-[#DCD4CC] text-stone-700'
              }`}
            >
              {isAdminUser ? 'Admin (Unblock & Guardrail Access)' : 'Standard UW'}
            </button>
          </div>
        </header>}

        {/* WORK QUEUE VIEW */}
        {mainView === 'queue' && (
          <main className="p-6 max-w-[1440px] w-full mx-auto space-y-6">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-[#9A3412]">
                Underwriting
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-[#1E1B18] mt-1">
                Submissions
              </h1>
              <p className="text-xs text-stone-500 mt-0.5">
                Received from the broker portal and email. Open a case to work it from intake to bind.
              </p>
            </div>

            {/* Queue summary */}
            <div className="grid grid-cols-2 lg:grid-cols-5 bg-white rounded-xl border border-[#EAE4DE] divide-x divide-y lg:divide-y-0 divide-[#EAE4DE] shadow-2xs">
              {[
                { label: 'Open submissions', value: openCases.length, note: 'Not yet bound' },
                { label: 'Due today or overdue', value: dueTodayCount, note: 'Quote due date reached', urgent: dueTodayCount > 0 },
                { label: 'Received today', value: receivedTodayCount, note: 'New from portal or email' },
                { label: 'Quoted, awaiting broker', value: waitingOnBrokerCount, note: 'Quote issued, not bound' },
                { label: 'Renewals effective ≤ 30 days', value: renewalsDueSoonCount, note: 'Expiring policies to renew' }
              ].map((kpi) => (
                <div key={kpi.label} className="p-4">
                  <div className="text-[11px] font-medium text-stone-500">{kpi.label}</div>
                  <div className={`text-2xl font-bold mt-1.5 ${kpi.urgent ? 'text-red-700' : 'text-[#1E1B18]'}`}>{kpi.value}</div>
                  <div className="text-[11px] text-stone-500 mt-1">{kpi.note}</div>
                </div>
              ))}
            </div>

            <div className="bg-white rounded-2xl border border-[#EAE4DE] p-5 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold text-[#1E1B18]">Submission queue</h2>
                    <span className="px-2 py-0.5 rounded-full bg-[#F3EFEA] text-[11px] font-semibold text-stone-700">
                      {filteredCases.length}
                    </span>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-stone-500">
                    Sort by
                    <select
                      value={queueSort}
                      onChange={(e) => setQueueSort(e.target.value)}
                      className="px-2.5 py-1.5 rounded-lg border border-[#DCD4CC] bg-white text-stone-700 focus:outline-none focus:border-[#9A3412]"
                    >
                      <option value="received">Newest received</option>
                      <option value="due">Quote due date</option>
                    </select>
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-x-5 border-b border-[#EAE4DE] mt-4 text-xs">
                  {QUEUE_TYPE_TABS.map((label) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setQueueFilter(label)}
                      className={`pb-2.5 font-medium transition relative ${
                        queueFilter === label
                          ? 'text-[#9A3412] font-semibold'
                          : 'text-stone-500 hover:text-stone-800'
                      }`}
                    >
                      {label}{' '}
                      <span className="text-[11px] opacity-75">
                        {label === 'All' ? queueCases.length : queueCases.filter((c) => c.caseCategory === label).length}
                      </span>
                      {queueFilter === label && (
                        <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#9A3412]" />
                      )}
                    </button>
                  ))}
                </div>

                {/* Filters */}
                <div className="mt-3 flex flex-wrap items-end gap-2 text-xs">
                  <label className="flex flex-col gap-1 min-w-[220px] flex-1 sm:flex-none">
                    <span className="text-[11px] font-medium text-stone-500">Search</span>
                    <span className="relative">
                      <Search className="w-3.5 h-3.5 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="search"
                        value={queueFilters.search}
                        onChange={(e) => setQueueFilters((prev) => ({ ...prev, search: e.target.value }))}
                        placeholder="Insured, case ID or broker"
                        className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-[#DCD4CC] bg-white focus:outline-none focus:border-[#9A3412]"
                      />
                    </span>
                  </label>
                  {[
                    {
                      key: 'lob',
                      label: 'Line of business',
                      options: [...new Map(cases.map((c) => [c.lineCode, c.lineName])).entries()].map(([value, name]) => ({ value, label: name }))
                    },
                    {
                      key: 'stage',
                      label: 'Stage',
                      options: [...MAIN_STAGES.map((stage) => stage.label).filter((label) => label !== 'Market placement' && label !== 'Web review'), 'Bound'].map((value) => ({ value, label: value }))
                    },
                    {
                      key: 'due',
                      label: 'Quote due',
                      options: [
                        { value: 'overdue', label: 'Today or overdue' },
                        { value: '3days', label: 'Within 3 days' },
                        { value: '7days', label: 'Within 7 days' }
                      ]
                    },
                    {
                      key: 'source',
                      label: 'Received via',
                      options: [{ value: 'Broker', label: 'Broker portal' }, { value: 'Email', label: 'Email' }]
                    },
                    {
                      key: 'ownerId',
                      label: 'Underwriter',
                      options: underwriters.map((uw) => ({ value: uw.id, label: uw.name }))
                    }
                  ].map((filter) => (
                    <label key={filter.key} className="flex flex-col gap-1">
                      <span className="text-[11px] font-medium text-stone-500">{filter.label}</span>
                      <select
                        value={queueFilters[filter.key as keyof typeof queueFilters]}
                        onChange={(e) => setQueueFilters((prev) => ({ ...prev, [filter.key]: e.target.value }))}
                        className="px-2.5 py-1.5 rounded-lg border border-[#DCD4CC] bg-white focus:outline-none focus:border-[#9A3412]"
                      >
                        <option value="All">All</option>
                        {filter.options.map((option) => (
                          <option key={option.value} value={option.value}>{option.label}</option>
                        ))}
                      </select>
                    </label>
                  ))}
                  {activeQueueFilterCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setQueueFilters(EMPTY_QUEUE_FILTERS)}
                      className="px-2.5 py-1.5 rounded-lg text-[#9A3412] hover:bg-[#FDF4F0] font-semibold"
                    >
                      Clear filters ({activeQueueFilterCount})
                    </button>
                  )}
                </div>

                <div className="mt-3 overflow-x-auto rounded-xl border border-[#EAE4DE]">
                  <table className="w-full min-w-[1060px] text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F6F3EF] border-b border-[#EAE4DE] text-[11px] font-semibold text-stone-600">
                        <th scope="col" className="py-3 px-4">Insured</th>
                        <th scope="col" className="py-3 px-3">Received via</th>
                        <th scope="col" className="py-3 px-3">Type</th>
                        <th scope="col" className="py-3 px-3">Line of business</th>
                        <th scope="col" className="py-3 px-3">Broker</th>
                        <th scope="col" className="py-3 px-3">Stage</th>
                        <th scope="col" className="py-3 px-3">Effective date</th>
                        <th scope="col" className="py-3 px-3">Quote due</th>
                        <th scope="col" className="py-3 px-3">Underwriter</th>
                        <th scope="col" className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0EBE6] text-xs">
                      {filteredCases.length === 0 && (
                        <tr>
                          <td colSpan={10} className="py-10 text-center text-stone-500">
                            {queueFilter === 'Endorsements' && activeQueueFilterCount === 0
                              ? 'No endorsement requests received.'
                              : 'No submissions match these filters.'}
                          </td>
                        </tr>
                      )}
                      {filteredCases.map((c) => {
                        const owner = getUw(c.ownerId);
                        const isBound = c.decision === 'Bind';
                        const dueIn = daysUntil(c.quoteDueDate);
                        const dueUrgent = !isBound && dueIn !== null && dueIn <= 0;
                        const effectiveIn = daysUntil(c.insured.effectiveDate);
                        return (
                          <tr
                            key={c.id}
                            onClick={() => openCaseDrawer(c.id)}
                            className="hover:bg-[#FDF8F5] cursor-pointer transition group"
                          >
                            <td className="py-3.5 px-4">
                              <div className="font-semibold text-[#1E1B18] group-hover:text-[#9A3412] transition">
                                {c.insuredName}
                              </div>
                              <div className="text-[11px] text-stone-400">
                                {c.id}{c.receivedAt ? ` · ${c.receivedAt}` : ''}
                              </div>
                            </td>
                            <td className="py-3.5 px-3 text-stone-700 whitespace-nowrap">
                              <span className="inline-flex items-center gap-1.5">
                                {c.source === 'Email' ? (
                                  <Mail className="w-3.5 h-3.5 text-stone-400" />
                                ) : (
                                  <Globe className="w-3.5 h-3.5 text-stone-400" />
                                )}
                                {c.source === 'Email' ? 'Email' : 'Broker portal'}
                              </span>
                            </td>
                            <td className="py-3.5 px-3 text-stone-700 whitespace-nowrap">
                              {c.caseCategory === 'Renewals' ? 'Renewal' : c.caseCategory === 'Endorsements' ? 'Endorsement' : c.caseCategory}
                            </td>
                            <td className="py-3.5 px-3 text-stone-700">{c.lineName}</td>
                            <td className="py-3.5 px-3 text-stone-700">{c.broker.producerName}</td>
                            <td className="py-3.5 px-3 whitespace-nowrap">
                              <div className="font-medium text-stone-800">{getQueueStage(c)}</div>
                              <div className="text-[11px] text-stone-400">
                                Step {getStageNumber(c.stepperIndex)} of {MAIN_STAGES.length}
                              </div>
                            </td>
                            <td className="py-3.5 px-3 whitespace-nowrap">
                              <div className="text-stone-700">{formatShortDate(c.insured.effectiveDate)}</div>
                              {!isBound && effectiveIn !== null && (
                                <div className="text-[11px] text-stone-400">
                                  {effectiveIn > 0 ? `in ${effectiveIn} days` : effectiveIn === 0 ? 'today' : `${-effectiveIn} days ago`}
                                </div>
                              )}
                            </td>
                            <td className={`py-3.5 px-3 whitespace-nowrap ${dueUrgent ? 'text-red-700 font-semibold' : 'text-stone-700'}`}>
                              {c.dueLabel}
                            </td>
                            <td className="py-3.5 px-3 text-stone-700 whitespace-nowrap">{owner.name}</td>
                            <td className="py-3.5 px-4 text-right">
                              <button
                                type="button"
                                onClick={(e) => openQueueMenu(e, c.id)}
                                aria-haspopup="menu"
                                aria-expanded={queueMenu?.caseId === c.id}
                                aria-label={`Actions for ${c.id}`}
                                className="p-1.5 rounded-lg text-stone-500 hover:text-[#9A3412] hover:bg-[#F3EFEA]"
                              >
                                <MoreHorizontal className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
            </div>

            {/* Row action menu (fixed so the table's scroll area does not clip it) */}
            {queueMenu && (() => {
              const menuCase = cases.find((c) => c.id === queueMenu.caseId);
              if (!menuCase) return null;
              const items = [
                { label: 'View case', icon: Eye, onClick: () => { setQueueMenu(null); openCaseDrawer(menuCase.id); } },
                { label: 'Reassign', icon: UserCheck, onClick: () => openReassign(menuCase.id), disabled: menuCase.decision === 'Bind' },
                { label: 'Add task', icon: ListChecks, onClick: () => addTaskForCase(menuCase.id) },
                {
                  label: 'Copy case ID',
                  icon: FileText,
                  onClick: () => {
                    setQueueMenu(null);
                    navigator.clipboard?.writeText(menuCase.id).then(
                      () => showToast(`${menuCase.id} copied.`),
                      () => showToast('Could not copy the case ID.', 'error')
                    );
                  }
                }
              ];
              return (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setQueueMenu(null)} />
                  <div
                    role="menu"
                    onKeyDown={(e) => e.key === 'Escape' && setQueueMenu(null)}
                    style={{ top: queueMenu.top, right: queueMenu.right }}
                    className="fixed z-40 w-44 py-1 rounded-lg border border-[#EAE4DE] bg-white shadow-lg text-xs"
                  >
                    {items.map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        role="menuitem"
                        disabled={item.disabled}
                        onClick={item.onClick}
                        className="w-full px-3 py-2 flex items-center gap-2 text-left text-stone-700 hover:bg-[#FAF8F6] hover:text-[#9A3412] disabled:opacity-40 disabled:hover:bg-white disabled:hover:text-stone-700"
                      >
                        <item.icon className="w-3.5 h-3.5" />
                        {item.label}
                      </button>
                    ))}
                  </div>
                </>
              );
            })()}

          </main>
        )}

        {/* MY DASHBOARD · one underwriter's ranked work for today */}
        {mainView === 'dashboard' && (
          <ErrorBoundary resetKeys={['veridex.dashboard.', 'veridex.snooze.', 'veridex.chased.', 'veridex.viewed.']}>
          <MyDashboard
            cases={cases}
            tasks={tasks}
            underwriters={underwriters}
            now={demoNow(DEMO_TODAY)}
            updateCase={updateCase}
            onTaskStatus={(id, s) => changeTaskStatus(id, s as Task['status'])}
            openCase={(caseId, section) => {
              setWorkspaceSection(section || null);
              openCaseDrawer(caseId);
            }}
            openTasks={() => setMainView('tasks')}
            newSubmission={() => setMainView('intake')}
            showToast={showToast}
            renewalRequests={renewalRequests}
            onRenewalRequested={(id, at) => setRenewalRequests((prev) => ({ ...prev, [id]: at }))}
          />
          </ErrorBoundary>
        )}

        {/* NEW SUBMISSION INTAKE VIEW */}
        {mainView === 'intake' && (
          <main className="p-6 max-w-4xl w-full mx-auto">
            <form
              onSubmit={handleCreateSubmission}
              className="bg-white rounded-2xl border border-[#EAE4DE] p-6 shadow-2xs space-y-5"
            >
              <div className="flex items-center justify-between pb-4 border-b border-[#EAE4DE]">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#9A3412]">
                    New Underwriting Submission
                  </span>
                  <h2 className="text-lg font-bold text-[#1E1B18] mt-0.5">
                    Create Underwriter Case
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setMainView('queue')}
                  className="px-3 py-1.5 rounded-lg border border-[#DCD4CC] text-xs font-semibold text-stone-700 hover:bg-[#FAF8F6]"
                >
                  Back to Queue
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Named Insured *</label>
                  <input
                    type="text"
                    required
                    value={intakeForm.insuredName}
                    onChange={(e) => setIntakeForm({ ...intakeForm, insuredName: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#DCD4CC] bg-[#FAF8F6]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Broker Agency *</label>
                  <input
                    type="text"
                    required
                    value={intakeForm.brokerAgency}
                    onChange={(e) => setIntakeForm({ ...intakeForm, brokerAgency: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#DCD4CC] bg-[#FAF8F6]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Producer Name</label>
                  <input
                    type="text"
                    value={intakeForm.producerName}
                    onChange={(e) => setIntakeForm({ ...intakeForm, producerName: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#DCD4CC] bg-[#FAF8F6]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Line of Business (LOB)</label>
                  <select
                    value={intakeForm.lineCode}
                    onChange={(e) => setIntakeForm({ ...intakeForm, lineCode: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-[#DCD4CC] bg-[#FAF8F6]"
                  >
                    <option value="CGL">General Liability (CGL)</option>
                    <option value="CPKGE">Commercial Package (CPKGE)</option>
                    <option value="PROPC">Commercial Property (PROPC)</option>
                    <option value="AUTOB">Commercial Auto (AUTOB)</option>
                  </select>
                </div>
                <div>
                  <span className="block font-semibold text-stone-700 mb-1">Carrier</span>
                  <div className="w-full px-3 py-2 rounded-lg border border-[#DCD4CC] bg-[#FAF8F6]">Northstar Mutual <span className="text-stone-500">· Demo carrier</span></div>
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Proposed State</label>
                  <input
                    type="text"
                    value={intakeForm.proposedState}
                    onChange={(e) => setIntakeForm({ ...intakeForm, proposedState: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 rounded-lg border border-[#DCD4CC] bg-[#FAF8F6]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Total Insured Value (TIV $)</label>
                  <input
                    type="number"
                    value={intakeForm.tiv}
                    onChange={(e) => setIntakeForm({ ...intakeForm, tiv: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg border border-[#DCD4CC] bg-[#FAF8F6]"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-[#EAE4DE] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setMainView('queue')}
                  className="px-4 py-2 rounded-lg border border-[#DCD4CC] text-xs font-semibold text-stone-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white text-xs font-semibold"
                >
                  Create & Open Case →
                </button>
              </div>
            </form>
          </main>
        )}

        {/* TASK MANAGER */}
        {mainView === 'tasks' && (
          <TaskManager
            tasks={tasks}
            cases={cases}
            people={underwriters}
            currentUserId={currentUw.id}
            isAdmin={isAdminUser}
            now={taskNow}
            caseFilter={taskCaseFilter}
            onCaseFilterChange={setTaskCaseFilter}
            canWaive={isAdminUser || currentUw.level >= 2}
            config={taskConfig}
            onConfigChange={setTaskConfig}
            receivedRequirements={Object.fromEntries(Object.entries(caseRequirementStates).map(([caseId, items]) =>
              [caseId, (items as any[]).filter((item: any) => item.status === 'Mapped & Validated').map((item: any) => item.id)]))}
            verifiedBy={(task) => {
              const condition = cases.find((c) => c.id === task.caseId)?.quoteConditions.find((qc: any) => qc.id === task.conditionId);
              return task.conditionId && condition?.approvedById ? getUw(condition.approvedById).name : '';
            }}
            onCreate={(draft) => {
              const id = `TSK-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
              setTasks((prev) => [{ ...draft, id }, ...prev]);
              showToast(`Task created for ${draft.assigneeId ? getUw(draft.assigneeId).name : 'the team queue'} on ${draft.caseId}.`);
            }}
            onUpdate={(taskId, change) => {
              setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, ...change } : t)));
              if (change.assigneeId) syncConditionVerifier(taskId, change.assigneeId);
            }}
            onReallocate={reallocateTask}
            onStatusChange={changeTaskStatus}
            onWaive={waiveTask}
            onRemoveCondition={(task) => openRemoveCondition(task.caseId, task.conditionId as string)}
            onOpenCase={(caseId, task) => openCaseDrawer(caseId, task.conditionId ? 4 : cases.find((c) => c.id === caseId)?.stepperIndex)}
          />
        )}

        {/* BLOCKED CASES VIEW */}
        {mainView === 'blocked' && (
          <main className="p-6 max-w-[1440px] w-full mx-auto space-y-5">
            <div className="bg-white rounded-2xl border border-[#EAE4DE] p-6 shadow-2xs space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EAE4DE]">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-red-700">
                    Compliance & Sanctions Hold Queue
                  </span>
                  <h2 className="text-lg font-bold text-[#1E1B18] mt-0.5">
                    Blocked Submissions ({blockedCount})
                  </h2>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Submissions flagged by Sanctions List, Internal Watchlist, or regulatory holds cannot advance past Triage until unblocked by an Admin.
                  </p>
                </div>
              </div>

              {blockedCasesList.length === 0 ? (
                <div className="p-8 text-center rounded-xl bg-[#FAF8F6] border border-[#EAE4DE] text-xs text-stone-500">
                  No blocked cases in the queue. All active submissions have passed compliance screening.
                </div>
              ) : (
                <div className="space-y-3">
                  {blockedCasesList.map((bc) => {
                    const hitParties = bc.eligibility.parties.filter((p: any) => p.overall === 'BLOCKED');
                    return (
                      <div
                        key={bc.id}
                        className="p-4 rounded-xl border border-red-200 bg-red-50/40 flex flex-wrap items-center justify-between gap-4"
                      >
                        <div className="space-y-1 max-w-2xl">
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded bg-red-100 text-red-800 text-[11px] font-bold">
                              {bc.id} · BLOCKED
                            </span>
                            <span className="text-sm font-bold text-[#1E1B18]">{bc.insuredName}</span>
                            <span className="text-xs text-stone-500">
                              · {bc.broker.agency} · {bc.lineName} ({bc.insured.proposedState})
                            </span>
                          </div>
                          {hitParties.map((hp: any, i: number) => (
                            <div key={i} className="text-xs text-red-900">
                              <strong>Party Hit:</strong> {hp.role} ({hp.name}) —{' '}
                              <span className="underline">{hp.sanctionsList} / {hp.watchlistName}:</span>{' '}
                              {hp.sanctionsDetail}
                            </div>
                          ))}
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openCaseDrawer(bc.id, 2)}
                            className="px-3 py-1.5 rounded-lg border border-[#DCD4CC] bg-white text-xs font-semibold text-stone-700 hover:border-[#9A3412]"
                          >
                            Inspect Triage
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAdminUnblockCase(bc.id)}
                            disabled={!isAdminUser}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                              isAdminUser
                                ? 'bg-[#9A3412] hover:bg-[#7C2D12] text-white'
                                : 'bg-stone-200 text-stone-400 cursor-not-allowed'
                            }`}
                          >
                            <Unlock className="w-3.5 h-3.5" />
                            <span>Unblock & Mark PASS (Admin)</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </main>
        )}

        {/* DECLINE CENTER VIEW */}
        {mainView === 'declined' && (
          <main className="p-6 max-w-[1440px] w-full mx-auto space-y-5">
            <div className="bg-white rounded-2xl border border-[#EAE4DE] p-6 shadow-2xs space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EAE4DE]">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-rose-800">
                    Declined Submissions & Appetite Referral Desk
                  </span>
                  <h2 className="text-lg font-bold text-[#1E1B18] mt-0.5">
                    Decline Center ({declinedCount})
                  </h2>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Tracks all declined submissions with stage, reason, and remarks. Rows with status{' '}
                    <strong>Not in Appetite</strong> enable external referral to a partner carrier.
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-[#EAE4DE]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F6F3EF] border-b border-[#EAE4DE] text-[10px] font-bold uppercase tracking-wider text-stone-600">
                      <th className="py-3 px-4">Case / Submission</th>
                      <th className="py-3 px-3">Insured & Broker</th>
                      <th className="py-3 px-3">LOB / State</th>
                      <th className="py-3 px-3">TIV / Premium</th>
                      <th className="py-3 px-3">Declined At</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3">Reason & Remarks</th>
                      <th className="py-3 px-3">Declined By</th>
                      <th className="py-3 px-4 text-right">Carrier Referral</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0EBE6]">
                    {declinedCases.map((dc) => {
                      const canRefer = dc.declineStatus === 'Not in Appetite';
                      return (
                        <tr key={dc.id} className="hover:bg-[#FDF8F5] align-top">
                          <td className="py-3.5 px-4">
                            <div className="font-bold text-[#1E1B18]">{dc.id}</div>
                            <div className="text-[11px] text-stone-400">{dc.submissionId}</div>
                          </td>
                          <td className="py-3.5 px-3">
                            <div className="font-semibold text-[#1E1B18]">{dc.insuredName}</div>
                            <div className="text-[11px] text-stone-500">
                              {dc.brokerAgency} · {dc.producerName}
                            </div>
                          </td>
                          <td className="py-3.5 px-3">
                            <div className="font-medium text-stone-800">{dc.lineCode}</div>
                            <div className="text-[11px] text-stone-500">State: {dc.proposedState}</div>
                          </td>
                          <td className="py-3.5 px-3">
                            <div className="font-semibold text-[#1E1B18]">
                              {formatCurrency(dc.indicatedPremium)}
                            </div>
                            <div className="text-[11px] text-stone-500">
                              TIV: {formatCurrency(dc.tiv)}
                            </div>
                          </td>
                          <td className="py-3.5 px-3">
                            <span className="px-2 py-0.5 rounded bg-[#F3EFEA] text-stone-700 font-semibold text-[11px]">
                              {dc.declinedAtStep}
                            </span>
                          </td>
                          <td className="py-3.5 px-3">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                canRefer
                                  ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                  : 'bg-rose-100 text-rose-800 border border-rose-200'
                              }`}
                            >
                              {dc.declineStatus}
                            </span>
                          </td>
                          <td className="py-3.5 px-3 max-w-xs">
                            <div className="font-semibold text-stone-800">{dc.declineReason}</div>
                            <div className="text-[11px] text-stone-500 mt-0.5">{dc.remarks}</div>
                          </td>
                          <td className="py-3.5 px-3">
                            <div className="font-medium text-stone-800">{dc.declinedBy}</div>
                            <div className="text-[10px] text-stone-400">{dc.declinedDate}</div>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            {dc.referredCarrier ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-semibold">
                                <Check className="w-3 h-3" />
                                <span>Referred: {dc.referredCarrier}</span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={!canRefer}
                                onClick={() =>
                                  setCarrierReferModal({
                                    open: true,
                                    declinedCase: dc,
                                    selectedCarrier: PARTNER_CARRIERS[0],
                                    referralNotes: ''
                                  })
                                }
                                title={
                                  canRefer
                                    ? 'Refer out-of-appetite submission to partner carrier'
                                    : 'Refer action is only enabled for Not in Appetite declines'
                                }
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                                  canRefer
                                    ? 'bg-[#9A3412] hover:bg-[#7C2D12] text-white shadow-2xs'
                                    : 'bg-stone-100 text-stone-400 border border-stone-200 cursor-not-allowed'
                                }`}
                              >
                                Refer
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </main>
        )}

        {/* CARRIERS & GUARDRAILS VIEW */}
        {mainView === 'carriers' && (
          <main className="p-6 max-w-[1440px] w-full mx-auto">
            <CarrierDirectory />
            <ExternalCarrierManager
              carriers={externalCarriers}
              setCarriers={setExternalCarriers}
              cases={cases}
              access={carrierAccess}
              userName={currentUw.name}
              showToast={showToast}
            />
          </main>
        )}

        {/* AUTHORITY & USERS DIRECTORY VIEW */}
        {mainView === 'authority' && (
          <main className="p-6 max-w-[1440px] w-full mx-auto space-y-5">
            <div className="bg-white rounded-2xl border border-[#EAE4DE] p-6 shadow-2xs space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EAE4DE]">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#9A3412]">
                    Authority Table & Underwriter Users
                  </span>
                  <h2 className="text-lg font-bold text-[#1E1B18] mt-0.5">
                    Authority & User Directory
                  </h2>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Assign roles to underwriters here. Role permissions are managed separately in Roles & Permissions; user-level LOBs, guardrails, and authority limits stay independent.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setNewUserForm((prev) => ({
                      ...prev,
                      open: true,
                      directoryUserId: availableNewUnderwriters[0]?.id || ''
                    }))
                  }
                  className="px-3.5 py-2 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white text-xs font-semibold flex items-center gap-1.5 shadow-2xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Underwriter User</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="block w-full max-w-sm">
                  <span className="sr-only">Search underwriters by name, ID, or role</span>
                  <input
                    type="search"
                    value={underwriterSearch}
                    onChange={(event) => setUnderwriterSearch(event.target.value)}
                    placeholder="Search underwriter, ID, or role"
                    className="w-full rounded-lg border border-[#EAE4DE] bg-white px-3 py-2 text-xs text-[#1E1B18] outline-none placeholder:text-stone-400 focus:border-[#9A3412] focus:ring-2 focus:ring-[#9A3412]/15"
                  />
                </label>
                <span className="text-xs text-stone-500">
                  Showing {filteredUnderwriters.length} of {underwriters.length} users
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                {filteredUnderwriters.map((uw) => (
                  <div
                    key={uw.id}
                    className="p-3.5 rounded-xl bg-[#FAF8F6] border border-[#EAE4DE] flex items-center justify-between"
                  >
                    <div>
                      <div className="font-bold text-[#1E1B18]">{uw.name}</div>
                      <div className="text-[11px] text-stone-500">
                        Level {uw.level} · {uw.designation}
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="px-2.5 py-1 rounded-lg bg-[#FDF4F0] border border-[#E8CFC3] text-[#9A3412] font-bold">
                        Guardrail: ±{uw.userGuardrailPct}%
                      </span>
                      <div className="text-[10px] text-stone-400 mt-1">
                        Operates ≤ {uw.userGuardrailPct}% variance
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="overflow-x-auto rounded-xl border border-[#EAE4DE]">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F6F3EF] border-b border-[#EAE4DE] text-[10px] font-bold uppercase tracking-wider text-stone-600 whitespace-nowrap">
                      <th className="py-2.5 px-4">Underwriter User</th>
                      <th className="py-2.5 px-3">Role</th>
                      <th className="py-2.5 px-3">Carrier</th>
                      <th className="py-2.5 px-3">Product</th>
                      <th className="py-2.5 px-3">LOB</th>
                      <th className="py-2.5 px-3">Class of Business</th>
                      <th className="py-2.5 px-3">Jurisdiction</th>
                      <th className="py-2.5 px-3">Specialties</th>
                      <th className="py-2.5 px-3">Guardrail Cap</th>
                      <th className="py-2.5 px-3">Authority Limits</th>
                      <th className="py-2.5 px-3">Escalates To</th>
                      <th className="py-2.5 px-4 text-right">Manage</th>
                      <th className="py-2.5 px-4">Status</th>
                    </tr>
                  </thead>
                  {filteredUnderwriters.map((uw) => {
                    const senior = uw.seniorId ? getUw(uw.seniorId) : null;
                    const savedRoleId = underwriterRoleAssignments[uw.id] || '';
                    const assignedRoleId = underwriterRoles.some((role) => role.id === savedRoleId) ? savedRoleId : '';
                    const rules = authorityRows((uw as any).authorities || seedRules(uw.lobs, uw.level));
                    const legacyLobs = uw.lobs.filter((lob) => !CATALOG_LOB_CODES.includes(lob));
                    // One line per authority; the user's own columns span all of them
                    const lines: { key: string; rule?: (typeof rules)[number]; legacy?: boolean }[] = [
                      ...rules.map((rule) => ({ key: rule.id, rule })),
                      ...(legacyLobs.length ? [{ key: 'legacy', legacy: true }] : [])
                    ];
                    if (lines.length === 0) lines.push({ key: 'none' });
                    const span = lines.length;
                    const muted = <span className="text-stone-300">—</span>;
                    return (
                      <tbody key={uw.id} className={`group border-t border-[#EAE4DE] first:border-t-0 ${(uw as any).active === false ? 'bg-stone-50 text-stone-500' : ''}`}>
                        {lines.map((line, index) => (
                          <tr key={line.key} className={`align-middle ${index > 0 ? 'border-t border-[#F3EEE9]' : ''} group-hover:bg-[#FDF8F5]`}>
                            {index === 0 && (
                              <>
                                <td rowSpan={span} className="px-4 py-2 align-top">
                                  <div className="font-bold text-[#1E1B18] whitespace-nowrap">
                                    {uw.name} <span className="text-stone-400 font-normal">({uw.id})</span>
                                  </div>
                                  <div className="text-[11px] text-stone-500 mt-0.5 whitespace-nowrap">
                                    Level {uw.level} · {uw.designation}
                                  </div>
                                </td>
                                <td rowSpan={span} className="px-3 py-2 align-top">
                                  <select
                                    aria-label={`Role for ${uw.name}`}
                                    value={assignedRoleId}
                                    onChange={(event) => {
                                      const roleId = event.target.value;
                                      setUnderwriterRoleAssignments((previous) => ({ ...previous, [uw.id]: roleId }));
                                      const role = underwriterRoles.find((item) => item.id === roleId);
                                      showToast(
                                        role ? `Assigned ${role.roleName} to ${uw.name}.` : `Removed role assignment for ${uw.name}.`
                                      );
                                    }}
                                    className="w-36 rounded-lg border border-[#DCD4CC] bg-white px-2 py-1.5 text-xs text-[#1E1B18] outline-none focus:border-[#9A3412] focus:ring-2 focus:ring-[#9A3412]/15"
                                  >
                                    <option value="">No role assigned</option>
                                    {underwriterRoles.map((role) => (
                                      <option key={role.id} value={role.id}>
                                        {role.roleName}
                                      </option>
                                    ))}
                                  </select>
                                </td>
                              </>
                            )}

                            {line.rule ? (
                              <>
                                <td className="px-3 py-1.5 text-stone-700 whitespace-nowrap">{line.rule.carrier || <span className="text-stone-400">All carriers</span>}</td>
                                <td className="px-3 py-1.5 whitespace-nowrap">
                                  <span className="font-medium text-[#1E1B18]">{line.rule.productName}</span>
                                </td>
                                <td className="px-3 py-1.5 whitespace-nowrap">
                                  <span className="mr-1.5 inline-block rounded bg-[#9A3412] px-1.5 py-0.5 text-[10px] font-bold text-white">{line.rule.lobCode}</span>
                                  <span className="text-stone-700">{line.rule.lobName}</span>
                                </td>
                                <td className="px-3 py-1.5 whitespace-nowrap">
                                  {line.rule.className ? (
                                    <>
                                      <span className="text-stone-800">{line.rule.className}</span>
                                      {line.rule.coverageName && <span className="text-stone-400"> › {line.rule.coverageName}</span>}
                                    </>
                                  ) : (
                                    <span className="text-stone-400">All classes</span>
                                  )}
                                </td>
                                <td className="px-3 py-1.5 whitespace-nowrap">
                                  {line.rule.jurisdictions.length ? line.rule.jurisdictions.map((code) => <span key={code} className="mr-1 inline-block rounded bg-[#F3EFEA] px-1.5 py-0.5 text-[10px] font-bold text-stone-700">{code}</span>) : <span className="text-stone-400">All states</span>}
                                </td>
                              </>
                            ) : line.legacy ? (
                              <>
                                <td className="px-3 py-1.5">{muted}</td>
                                <td className="px-3 py-1.5 text-stone-400 whitespace-nowrap">Not in Product Studio</td>
                                <td className="px-3 py-1.5" colSpan={3}>
                                  <span className="flex flex-wrap gap-1">
                                    {legacyLobs.map((lob) => (
                                      <span key={lob} className="rounded bg-[#F3EFEA] px-1.5 py-0.5 text-[10px] font-bold text-stone-600">{lob}</span>
                                    ))}
                                  </span>
                                </td>
                              </>
                            ) : (
                              <>
                                <td className="px-3 py-1.5">{muted}</td>
                                <td className="px-3 py-1.5 text-stone-400 whitespace-nowrap">No authority set</td>
                                <td className="px-3 py-1.5">{muted}</td>
                                <td className="px-3 py-1.5">{muted}</td>
                                <td className="px-3 py-1.5">{muted}</td>
                              </>
                            )}

                            {index === 0 && (
                              <>
                                <td rowSpan={span} className="px-3 py-2 align-top">
                                  <div className="flex flex-wrap gap-1 max-w-[170px]">
                                    {(uw.specialties || []).slice(0, 2).map((spec, i) => (
                                      <span key={i} className="px-2 py-0.5 rounded-full bg-[#FAF8F6] border border-[#E6E0D8] text-stone-700 text-[10px] font-medium whitespace-nowrap">
                                        {spec}
                                      </span>
                                    ))}
                                    {(uw.specialties || []).length > 2 && (
                                      <span title={(uw.specialties || []).slice(2).join(', ')} className="px-2 py-0.5 rounded-full bg-[#F3EFEA] text-stone-500 text-[10px] font-medium">
                                        +{(uw.specialties || []).length - 2}
                                      </span>
                                    )}
                                  </div>
                                </td>

                                <td rowSpan={span} className="px-3 py-2 align-top">
                                  <div className="inline-flex items-center gap-1 bg-[#FDF4F0] border border-[#E8CFC3] rounded-lg px-2 py-1">
                                    <span className="font-bold text-[#9A3412]">±</span>
                                    <input
                                      type="number"
                                      min={0}
                                      max={100}
                                      aria-label={`Guardrail cap for ${uw.name}`}
                                      value={uw.userGuardrailPct}
                                      onChange={(e) => {
                                        const val = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                                        setUnderwriters((prev) =>
                                          prev.map((item) => (item.id === uw.id ? { ...item, userGuardrailPct: val } : item))
                                        );
                                      }}
                                      className="w-11 bg-white border border-[#DCD4CC] rounded px-1 py-0.5 text-center font-bold text-[#9A3412]"
                                    />
                                    <span className="font-bold text-[#9A3412]">%</span>
                                  </div>
                                </td>

                                <td rowSpan={span} className="px-3 py-2 align-top whitespace-nowrap">
                                  <div className="font-bold text-[#9A3412]">Prem: {formatCurrency(uw.premiumLimit)}</div>
                                  <div className="text-[11px] text-stone-500 mt-0.5">
                                    TIV ≤ {formatCurrency(uw.guardrailLimits.maxTiv)} · LR ≤ {uw.guardrailLimits.maxLossRatio}%
                                  </div>
                                </td>

                                <td rowSpan={span} className="px-3 py-2 align-top whitespace-nowrap">
                                  {senior ? (
                                    <span className="font-medium text-stone-800">
                                      {senior.name} (L{senior.level})
                                    </span>
                                  ) : (
                                    <span className="text-stone-400 italic">Top-level authority</span>
                                  )}
                                </td>

                                <td rowSpan={span} className="px-4 py-2 text-right align-top">
                                  <button
                                    type="button"
                                    onClick={() => setEditingUserModal(uw)}
                                    className="px-3 py-1 rounded-lg border border-[#DCD4CC] bg-white hover:border-[#9A3412] hover:text-[#9A3412] text-xs font-semibold text-stone-700 whitespace-nowrap"
                                  >
                                    Edit User
                                  </button>
                                </td>
                                <td rowSpan={span} className="px-4 py-2 align-top whitespace-nowrap">
                                  {(() => {
                                    const on = (uw as any).active !== false;
                                    return (
                                      <button type="button" role="switch" aria-checked={on} aria-label={`${uw.name} is ${on ? 'active' : 'inactive'}`} onClick={() => toggleUserActive(uw)} className="inline-flex items-center gap-2">
                                        <span className={`relative h-5 w-9 rounded-full transition-colors ${on ? 'bg-[#9A3412]' : 'bg-stone-300'}`}>
                                          <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${on ? 'left-[18px]' : 'left-0.5'}`} />
                                        </span>
                                        <span className={`font-semibold ${on ? 'text-emerald-700' : 'text-stone-500'}`}>{on ? 'Active' : 'Inactive'}</span>
                                      </button>
                                    );
                                  })()}
                                </td>
                              </>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    );
                  })}
                  {filteredUnderwriters.length === 0 && (
                    <tbody>
                      <tr>
                        <td colSpan={11} className="px-4 py-10 text-center text-xs text-stone-500">
                          No underwriters match “{underwriterSearch}”.
                        </td>
                      </tr>
                    </tbody>
                  )}
                </table>
              </div>
            </div>
          </main>
        )}

        {mainView === 'roles' && (
          <RolesPermissions
            initialRoles={underwriterRoles}
            onRolesChange={setUnderwriterRoles}
            onToast={(message, type) => showToast(message, type)}
          />
        )}
      </div>

      {/* ====================================================================
          SLIDE-OVER CASE WORKBENCH DRAWER WITH 6-STEP HORIZONTAL STEPPER
      ==================================================================== */}
      {drawerOpen && activeCase && activeCase.intakeDesign === 'v2' && (() => {
        const owner = getUw(activeCase.ownerId);
        return (
          <CaseWorkspace
            key={activeCase.id}
            carriers={externalCarriers}
            carrierAccess={carrierAccess}
            externalCoverage={externalPanel(activeCase, getRequestedCoverages(activeCase).map((item) => item.coverageCode))}
            caseItem={activeCase}
            allCases={cases}
            owner={{ name: owner.name, designation: owner.designation, premiumLimit: owner.premiumLimit, userGuardrailPct: owner.userGuardrailPct, seniorName: owner.seniorId ? getUw(owner.seniorId).name : owner.name, seniorId: owner.seniorId || '', lobs: owner.lobs || [], guardrailLimits: owner.guardrailLimits || {} }}
            updateCase={(updater) => updateCase(activeCase.id, updater)}
            initialSection={workspaceSection || undefined}
            onClose={() => { setDrawerOpen(false); setWorkspaceSection(null); }}
            underwriters={assignable.map((u) => ({ id: u.id, name: u.name, designation: u.designation, premiumLimit: u.premiumLimit, lobs: u.lobs || [], openCases: cases.filter((c) => c.ownerId === u.id).length }))}
            onDecline={({ status, reason, remarks, emailText, step }) => {
              setDeclinedCases((prev) => [{
                id: activeCase.id,
                submissionId: activeCase.submissionId,
                insuredName: activeCase.insuredName,
                brokerAgency: activeCase.broker.agency,
                producerName: activeCase.broker.producerName,
                lineName: activeCase.lineName,
                lineCode: activeCase.lineCode,
                proposedState: activeCase.insured.proposedState,
                tiv: activeCase.insured.tiv,
                indicatedPremium: activeCase.premiumDisplay,
                declinedAtStep: step || 'Submission intake',
                declineStatus: status,
                declineReason: reason,
                remarks: emailText ? remarks + ' · Declination emailed to broker.' : remarks,
                declinedBy: owner.name,
                declinedDate: 'Just now',
                referredCarrier: null
              }, ...prev]);
              setCases((prev) => prev.filter((c) => c.id !== activeCase.id));
              setDrawerOpen(false);
              setWorkspaceSection(null);
              setMainView('declined');
              showToast(`${activeCase.id} declined${emailText ? ` and ${activeCase.broker.producerName} notified` : ''}. Logged in Decline Center.`);
            }}
            onReassign={(toId, reason, note) => {
              const to = getUw(toId);
              const at = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
              const text = `Reassigned to ${to.name} · ${reason}${note ? `: ${note}` : ''}`;
              updateCase(activeCase.id, (c) => ({
                ...c,
                ownerId: toId,
                ws: {
                  ...(c.ws || {}),
                  notes: [...((c.ws || {}).notes || []), { id: `N-${Date.now()}`, text, by: owner.name, at, section: 'Submission' }],
                  activity: [...((c.ws || {}).activity || []), { at, who: owner.name, text }]
                }
              }));
              const moved = transferCaseWork(activeCase.id, owner.id, toId);
              setDrawerOpen(false);
              setWorkspaceSection(null);
              showToast(`${activeCase.id} reassigned to ${to.name}. Open tasks moved: ${moved}.`);
            }}
            onCreateTask={(title, opts) => {
              const taskId = `TSK-${Math.floor(200 + Math.random() * 790)}`;
              setTasks((prev) => [{
                id: taskId,
                caseId: activeCase.id,
                title,
                assigneeId: opts?.assigneeId || activeCase.ownerId,
                priority: opts?.priority || 'High',
                dueDate: opts?.due || 'Tomorrow · 12:00 PM',
                ...(opts?.category ? { category: opts.category } : {}),
                description: opts?.description || '',
                createdById: activeCase.ownerId,
                status: 'Not Started'
              }, ...prev]);
              showToast(`${opts?.category === 'Broker Follow-up' ? 'Follow-up' : opts?.category === 'Referral & Approval' ? 'Referral task' : 'Task'} ${taskId} created for ${getUw(opts?.assigneeId || activeCase.ownerId).name}.`);
              return taskId;
            }}
            tasks={tasks.filter((t: Task) => t.caseId === activeCase.id)}
            onTaskStatus={(taskId, status) => changeTaskStatus(taskId, status as Task['status'])}
            now={demoNow(DEMO_TODAY)}
            onPreviewDocument={(doc) => setSelectedDocPreview({ label: doc.kind, file: doc.file, type: (doc.file.split('.').pop() || 'pdf').toUpperCase(), size: doc.size, via: 'Case documents' })}
            showToast={showToast}
          />
        );
      })()}
      {drawerOpen && activeCase && activeCase.intakeDesign !== 'v2' && (() => {
        const isMarketPlacement = marketPlacementCaseId === activeCase.id;
        const isWebReview = webReviewCaseId === activeCase.id;
        const isSubStage = isMarketPlacement || isWebReview;
        const activeOwner = getUw(activeCase.ownerId);
        const caseTasks = tasks.filter((t) => t.caseId === activeCase.id);
        const caseTasksDone = caseTasks.filter((t) => t.status === 'Completed').length;
        const caseTasksOpen = caseTasks.filter(isActive).length;
        const caseRequirements = getCaseRequirements(activeCase.id, activeCase);

        const preBindConditions = activeCase.quoteConditions.filter(
          (qc: any) => (qc.type || 'Pre-Bind') === 'Pre-Bind'
        );
        const postBindConditions = activeCase.quoteConditions.filter(
          (qc: any) => qc.type === 'Post-Bind'
        );
        const pendingPreBindCount = preBindConditions.filter(
          (qc: any) => qc.status !== 'Satisfied'
        ).length;
        const allPreBindSatisfied = pendingPreBindCount === 0;
        const requestedCoverages = getRequestedCoverages(activeCase);
        const coverageIdentified = hasRequestedCoverage(activeCase);
        const duplicateSubmissions = activeCase.submissionId
          ? cases.filter((item) => item.id !== activeCase.id && item.submissionId?.trim().toLowerCase() === activeCase.submissionId.trim().toLowerCase())
          : [];
        const intakeIssues = [
          ...(!activeCase.lineCode ? ['Line of business is missing'] : []),
          ...(!activeCase.carrier ? ['Carrier is missing'] : []),
          ...(!coverageIdentified ? ['Requested coverage is missing'] : []),
          ...(!activeCase.submissionId ? ['Submission ID is missing; duplicate check unavailable'] : duplicateSubmissions.length ? [`Possible duplicate submission: ${duplicateSubmissions.map((item) => item.id).join(', ')}`] : [])
        ];
        const intakeRequestOpen = caseTasks.some((task) => [COVERAGE_REQUEST_TASK, INTAKE_REVIEW_TASK].includes(task.title) && isActive(task));
        const submissionSource = activeCase.source;
        const intakeEmailSubject = `Intake follow-up for ${activeCase.id}`;
        const intakeEmailBody = `Hello,\n\nPlease review and clarify the following intake findings for case ${activeCase.id}:\n\n${intakeIssues.map((issue) => `- ${issue}`).join('\n')}\n\nThank you.`;
        const requestedCargo = activeCase.acordDetails?.cargo?.requested
          && !requestedCoverages.some((coverage) => ['CARGO', 'MOTOR_TRUCK_CARGO'].includes(coverage.coverageCode))
          ? activeCase.acordDetails.cargo
          : null;
        const vehicles = activeCase.acordDetails?.vehicles;
        const fleetStatedValue = vehicles?.length && vehicles.every((vehicle: any) => typeof vehicle.statedAmount === 'number')
          ? vehicles.reduce((total: number, vehicle: any) => total + vehicle.statedAmount, 0)
          : null;
        const garagingLocations = activeCase.acordDetails?.garagingLocations || [];
        const isHarborIntake = activeCase.id === 'UW-2841';
        const risk = activeCase.riskProfile || {};
        const trucking = risk.trucking || null;
        const lossSummary = getLossSummary(activeCase);
        const isAutoCase = activeCase.lineCode === 'AUTOB';

        const brokerDocs = activeCase.acordDetails?.documents
          ? activeCase.acordDetails.documents.map((d: any) => ({
              label: d.documentType,
              file: d.fileName,
              type: 'PDF',
              size: d.size || '250 KB',
              via: 'Broker Portal',
              requirementId: ({ SignedApplication: 'application', LossRuns: 'loss-runs' } as Record<string, string>)[d.documentType]
            }))
          : [
              { label: 'Loss run history (5 years)', file: `LossRun_5yr_${activeCase.insuredName.replace(/\s+/g, '')}.pdf`, type: 'PDF', size: '297 KB', via: 'Broker Portal', requirementId: 'loss-runs' },
              { label: 'ACORD application', file: `ACORD_Application_${activeCase.insuredName.replace(/\s+/g, '')}.pdf`, type: 'PDF', size: '116 KB', via: 'Broker Portal', requirementId: 'application' },
              { label: 'Business license & certificate of good standing', file: `Business_License_${activeCase.insuredName.replace(/\s+/g, '')}.pdf`, type: 'PDF', size: '220 KB', via: 'Broker Portal', requirementId: 'license' },
              { label: 'Financial statement / revenue summary', file: `Financials_${activeCase.insuredName.replace(/\s+/g, '')}.pdf`, type: 'PDF', size: '336 KB', via: 'Broker Portal', requirementId: 'financials' }
            ];

        return (
          <div className="fixed inset-0 z-40 flex justify-end bg-black/35 backdrop-blur-[1px]">
            <div className="w-full max-w-4xl bg-white h-full shadow-2xl border-l border-[#EAE4DE] flex flex-col">
              {/* Drawer Header */}
              <div className="px-6 py-4 border-b border-[#EAE4DE] bg-[#FAF8F6] flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-[11px] font-semibold text-stone-500">
                    <span>
                      {activeCase.id} · {activeCase.transactionType} · {activeCase.lineCode}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#FDF4F0] border border-[#E8CFC3] text-[#9A3412] font-bold">
                      Owner: {activeOwner.name} (L{activeOwner.level} · ±{activeOwner.userGuardrailPct}% GR)
                    </span>
                  </div>
                  <h2 className="text-xl font-bold text-[#1E1B18] mt-0.5">
                    {activeCase.insuredName}
                  </h2>
                  <div className="text-xs text-stone-500 mt-0.5">
                    {activeCase.lineName} · {activeCase.broker.agency}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAssignModalOpen(true)}
                    className="px-3 py-1.5 rounded-lg border border-[#DCD4CC] bg-white hover:border-[#9A3412] text-xs font-semibold text-stone-700"
                  >
                    Assign
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateCase(activeCase.id, 5)}
                    className="px-3.5 py-1.5 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white text-xs font-semibold"
                  >
                    Decision
                  </button>
                  <button
                    type="button"
                    onClick={() => { setMarketPlacementCaseId(null); setWebReviewCaseId(null); setDrawerOpen(false); }}
                    className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* 5-Step Horizontal Stepper */}
              <div className="px-6 py-3.5 border-b border-[#EAE4DE] bg-white">
                <div className="flex items-center justify-between">
                  {MAIN_STAGES.map((st, idx) => {
                    const stageNum = idx + 1;
                    const lastStep = st.steps[st.steps.length - 1];
                    const isPlacementStage = st.label === 'Market placement';
                    const isWebStage = st.label === 'Web review';
                    const isCompleted = isWebStage
                      ? Boolean(activeCase.webReview) && !isWebReview && (activeCase.stepperIndex > 1 || isMarketPlacement || !shouldDecline(activeCase.webReview))
                      : isPlacementStage
                      ? activeCase.stepperIndex > 1 && !isSubStage
                      : activeCase.stepperIndex > lastStep || (st.label === 'Intake' && isSubStage);
                    const isActive = isWebStage ? isWebReview : isPlacementStage ? isMarketPlacement : st.steps.includes(activeCase.stepperIndex) && !isSubStage;
                    const isBlockedStep =
                      st.label === 'Triage' && activeCase.eligibility.overallStatus === 'BLOCKED';
                    return (
                      <React.Fragment key={st.label}>
                        <button
                          type="button"
                          onClick={() => isWebStage ? (activeCase.webReview ? (setMarketPlacementCaseId(null), setWebReviewCaseId(activeCase.id)) : startWebReview(activeCase.id)) : isPlacementStage ? (activeCase.webReview && !shouldDecline(activeCase.webReview) ? openMarketPlacement(activeCase.id) : startWebReview(activeCase.id)) : navigateCase(activeCase.id, st.steps[0])}
                          className="flex flex-col items-center gap-1 group focus:outline-none"
                        >
                          <div
                            className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition ${
                              isBlockedStep
                                ? 'bg-red-600 text-white'
                                : isActive
                                ? 'bg-[#9A3412] text-white ring-4 ring-[#9A3412]/15'
                                : isCompleted
                                ? 'bg-[#9A3412]/15 text-[#9A3412]'
                                : 'bg-[#F3EFEA] text-stone-500 group-hover:bg-stone-200'
                            }`}
                          >
                            {isBlockedStep ? '!' : isCompleted ? <Check className="w-3.5 h-3.5" /> : stageNum}
                          </div>
                          <span
                            className={`text-[11px] font-semibold ${
                              isActive ? 'text-[#9A3412]' : 'text-stone-500'
                            }`}
                          >
                            {st.label}
                          </span>
                        </button>
                        {idx < MAIN_STAGES.length - 1 && (
                          <div
                            className={`flex-1 h-[2px] mx-2 mb-4 ${
                              isCompleted ? 'bg-[#9A3412]' : 'bg-[#EAE4DE]'
                            }`}
                          />
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>

              {/* Case Checklist Banner */}
              <div className="px-6 py-2 bg-[#FAF8F6] border-b border-[#EAE4DE] flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 text-stone-600">
                  <ListChecks className="w-3.5 h-3.5 text-[#9A3412]" />
                  <span>
                    <strong>Case Checklist ({activeCase.id}):</strong> {caseTasksDone} completed ·{' '}
                    {caseTasksOpen} pending
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setTaskCaseFilter(activeCase.id);
                    setDrawerOpen(false);
                    setMainView('tasks');
                  }}
                  className="text-[11px] font-semibold text-[#9A3412] hover:underline"
                >
                  Manage Case Tasks ({caseTasks.length}) →
                </button>
              </div>

              {/* Drawer Step Content Body */}
              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                {!isSubStage && (activeCase.stepperIndex === 1 || activeCase.stepperIndex === 2) && productChoices[activeCase.id] && (
                  <div className="rounded-xl border border-[#E8CFC3] bg-[#FDF4F0] p-3 text-xs text-stone-700">
                    <strong>Underwriter-selected product:</strong> {productChoices[activeCase.id].productName}
                    {' · '}Selected by {productChoices[activeCase.id].selectedBy} on {new Date(productChoices[activeCase.id].selectedAt).toLocaleString()}
                    {productChoices[activeCase.id].overrideReason && <p className="mt-1"><strong>Recommended at selection:</strong> {productChoices[activeCase.id].recommendedProductName || 'None'}</p>}
                    {productChoices[activeCase.id].overrideReason && <p className="mt-1"><strong>Override reason:</strong> {productChoices[activeCase.id].overrideReason}</p>}
                  </div>
                )}
                {!isSubStage && activeCase.stepperIndex === 1 && productReferrals[activeCase.id] && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                    <strong>Product referral {productReferrals[activeCase.id].resolved ? 'resolved by selection' : 'recorded for review'}:</strong> {productReferrals[activeCase.id].reason}
                    {' · '}{productReferrals[activeCase.id].recordedBy} · {new Date(productReferrals[activeCase.id].recordedAt).toLocaleString()}
                    <p className="mt-1">Stored locally in this prototype; not sent to anyone.</p>
                  </div>
                )}
                {/* ============================================================
                    STEP 1: SUBMISSION INTAKE (summary, decision and tabs)
                ============================================================ */}
                {!isSubStage && activeCase.stepperIndex === 1 && activeCase.intakeDesign !== 'v2' && (
                  <IntakeReview
                    key={activeCase.id}
                    caseItem={activeCase}
                    allCases={cases}
                    ownerName={activeOwner.name}
                    today={DEMO_TODAY}
                    showToast={showToast}
                    onUpdateReview={(updater) =>
                      updateCase(activeCase.id, (c) => ({ ...c, intakeReview: updater(c.intakeReview || {}) }))
                    }
                    onConfirmField={(key, value) => {
                      const caseField = {
                        'effective-date': 'effectiveDate',
                        address: 'address',
                        contact: 'primaryContact',
                        'policy-limit': 'policyLimit',
                        'years-in-business': 'yearsInBusiness',
                        locations: 'locations'
                      }[key];
                      updateCase(activeCase.id, (c) => ({
                        ...c,
                        insured: caseField
                          ? { ...c.insured, [caseField]: ['yearsInBusiness', 'locations'].includes(caseField) ? Number(value) || c.insured[caseField] : value }
                          : c.insured,
                        intakeReview: {
                          ...(c.intakeReview || {}),
                          confirmed: { ...(c.intakeReview?.confirmed || {}), [key]: { value, by: activeOwner.name, at: 'Just now' } }
                        }
                      }));
                    }}
                    onRecordCoverages={(coverages) =>
                      updateCase(activeCase.id, (c) => ({ ...c, requestedCoverages: [...getRequestedCoverages(c), ...coverages] }))
                    }
                    onAccept={() =>
                      setStepDecisionModal({
                        open: true,
                        action: 'approve',
                        targetStep: 2,
                        declineStatus: 'Not in Appetite',
                        declineReason: 'Outside Carrier Appetite / Class Guidelines',
                        remarks: ''
                      })
                    }
                    onDecline={(declineStatus, declineReason) =>
                      setStepDecisionModal({ open: true, action: 'decline', targetStep: 2, declineStatus, declineReason, remarks: '' })
                    }
                    onRequestInfo={(message, itemCount) => {
                      const taskId = `TSK-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
                      updateCase(activeCase.id, (c) => ({
                        ...c,
                        stageLabel: 'Awaiting broker',
                        messages: [
                          ...c.messages,
                          { id: `MSG-${Date.now()}`, sender: 'Underwriter', author: `${activeOwner.name} (Underwriter)`, timestamp: 'Just now', text: message, attachment: null }
                        ]
                      }));
                      setTasks((prev) => [
                        { id: taskId, caseId: activeCase.id, title: `Intake: follow up on ${itemCount} item${itemCount === 1 ? '' : 's'} requested from ${activeCase.broker.producerName}`, assigneeId: activeCase.ownerId, priority: 'High', dueDate: 'Tomorrow · 12:00 PM', status: 'Open' },
                        ...prev
                      ]);
                      showToast(`Request sent to ${activeCase.broker.producerName}. Follow-up task ${taskId} created.`);
                    }}
                    onPreviewDocument={(doc) =>
                      setSelectedDocPreview({
                        label: doc.kind,
                        file: doc.file,
                        type: (doc.file.split('.').pop() || 'pdf').toUpperCase(),
                        size: doc.size,
                        via: activeCase.source === 'Email' ? 'Broker email' : 'Broker portal'
                      })
                    }
                    onPreviewAcord={(reference) => setSelectedAcordReference(reference)}
                  />
                )}

                {isMarketPlacement && (
                  <ProductSelection
                    key={activeCase.id}
                    carrier={activeCase.carrier}
                    lineCode={activeCase.lineCode}
                    lineName={activeCase.lineName}
                    state={activeCase.insured.proposedState}
                    naics={activeCase.insured.naics}
                    currentProduct={activeCase.product}
                    coverages={requestedCargo ? [...requestedCoverages, { coverageCode: 'MOTOR_TRUCK_CARGO', limit: requestedCargo.requestedLimit != null ? formatCurrency(requestedCargo.requestedLimit) : undefined }] : requestedCoverages}
                    previousChoice={productChoices[activeCase.id]}
                    isBound={activeCase.decision === 'Bind'}
                    returnLabel={STEPPER_STEPS[activeCase.stepperIndex - 1]?.label || 'Intake'}
                    onClose={() => setMarketPlacementCaseId(null)}
                    onConfirm={(choice) => {
                      const caseId = activeCase.id;
                      const selectedBy = getUw(activeCase.ownerId).name;
                      setProductChoices((prev) => ({ ...prev, [caseId]: { ...choice, selectedBy, selectedAt: new Date().toISOString() } }));
                      setProductReferrals((prev) => prev[caseId] ? { ...prev, [caseId]: { ...prev[caseId], resolved: true } } : prev);
                      updateCase(caseId, (c) => ({
                        ...c,
                        product: choice.productName,
                        stepperIndex: 2,
                        ...(c.product !== choice.productName ? {
                          rating: { ...c.rating, exported: false, imported: false, ratingEngineHit: false, lastRatedAt: null },
                          ratingRequest: null,
                          ratingQuote: null
                        } : {})
                      }));
                      setMarketPlacementCaseId(null); setWebReviewCaseId(null);
                      showToast('Product selected. Continue with Triage; re-rate if the product changed.');
                    }}
                  />
                )}

                {isWebReview && (
                  <WebReview
                    key={activeCase.id}
                    insuredName={activeCase.insuredName}
                    result={activeCase.webReview || null}
                    scanning={webReviewScanningId === activeCase.id}
                    onRescan={() => runCaseWebReview(activeCase.id)}
                    onContinue={() => openMarketPlacement(activeCase.id)}
                    producerName={activeCase.broker.producerName}
                    brokerAgency={activeCase.broker.agency}
                    onDecline={() => declineForWebReview(activeCase.id)}
                    onOverride={(reason) => {
                      updateCase(activeCase.id, (c) => ({ ...c, webReview: applyOverride(c.webReview, reason, getUw(c.ownerId).name, new Date().toISOString()) }));
                      showToast('Web review override recorded.');
                    }}
                  />
                )}

                {(isMarketPlacement || activeCase.stepperIndex <= 2) && externalPanel(
                  activeCase,
                  [...requestedCoverages.map((item) => item.coverageCode), ...(requestedCargo ? ['MOTOR_TRUCK_CARGO'] : [])]
                )}
                {!isSubStage && activeCase.stepperIndex > 2 && (activeCase.externalPlacements?.length || activeCase.additionalCoverages?.length) ? externalPanel(activeCase, requestedCoverages.map((item) => item.coverageCode)) : null}

                {/* ============================================================
                    STEP 2: TRIAGE
                ============================================================ */}
                {!isSubStage && activeCase.stepperIndex === 2 && (
                  <div className="space-y-3">
                    <RequirementMapping
                      key={activeCase.id}
                      carrier={activeCase.carrier}
                      product={activeCase.product}
                      jurisdiction={activeCase.insured.proposedState}
                      requirements={caseRequirements}
                      canWaive={isAdminUser || currentUw.level >= 2}
                      canFetchExternal={Boolean(activeCase.insured.name?.trim() && /^[A-Za-z]{2}$/.test(activeCase.insured.proposedState || ''))}
                      onChange={(id, change, action) => updateRequirement(activeCase.id, id, change, action)}
                      onCreateBrokerTask={(ids, questions) => {
                        const selected = caseRequirements.filter((item) => ids.includes(item.id) && item.status !== 'Awaiting Broker' && item.status !== 'Awaiting External Data' && item.status !== 'Mapped & Validated' && item.status !== 'Not Applicable');
                        if (!selected.length || selected.length !== ids.length || questions.length !== ids.length || questions.some((question) => !question.trim())) {
                          showToast('Select unresolved requirements that are not already awaiting the broker.', 'error');
                          return false;
                        }
                        const created = {
                          id: `TSK-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                          caseId: activeCase.id,
                          title: `Request information from broker: ${selected.map((item) => item.name).join(', ')}`,
                          requestDetails: questions.join('\n\n'),
                          requirementIds: ids,
                          assigneeId: activeCase.ownerId,
                          priority: 'Medium',
                          dueDate: 'Not set',
                          status: 'Open'
                        };
                        setTasks((previous) => [created, ...previous]);
                        setRequirementOverrides((previous) => {
                          const current = { ...previous[activeCase.id] };
                          for (const item of selected) current[item.id] = recordRequirementChange(current[item.id], { status: 'Awaiting Broker', note: `Local task ${created.id}; no request sent.` }, {
                            at: new Date().toISOString(), actor: currentUw.name, action: `Created local broker request ${created.id}`
                          });
                          return { ...previous, [activeCase.id]: current };
                        });
                        showToast(`Task ${created.id} created for ${activeOwner.name}; no message was sent.`);
                        return true;
                      }}
                    />
                  </div>
                )}

                {/* ============================================================
                    STEP 3: WORKBENCH (ACCORDIONS)
                ============================================================ */}
                {!isSubStage && activeCase.stepperIndex === 3 && (
                  <div className="space-y-3">
                    {/* Accordion 1: Case Information + Complete Case Data */}
                    <div className="rounded-xl border border-[#EAE4DE] bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleUwAccordion('caseInfo')}
                        className="w-full px-5 py-3.5 bg-[#FAF8F6] flex items-center justify-between text-left"
                      >
                        <div className="flex items-center gap-2">
                          <Briefcase className="w-4 h-4 text-[#9A3412]" />
                          <span className="text-sm font-bold text-[#1E1B18]">Case information</span>
                          <span className="px-2 py-0.5 rounded bg-[#F3EFEA] text-[10px] font-semibold text-stone-700">
                            {activeCase.id} · {activeCase.statusBadge}
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-stone-500 transition-transform ${
                            uwAccordions.caseInfo ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {uwAccordions.caseInfo && (
                        <div className="p-5 space-y-5 text-xs">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-2.5 gap-x-6">
                            <div className="text-stone-500">Case</div>
                            <div className="font-bold text-[#1E1B18]">
                              {activeCase.id}{' '}
                              <span className="ml-1 px-2 py-0.5 rounded bg-[#F3EFEA] text-[10px] font-semibold text-stone-700">
                                {activeCase.statusBadge}
                              </span>
                            </div>
                            <div className="text-stone-500">Owner</div>
                            <div className="font-semibold text-[#1E1B18]">{activeOwner.name}</div>
                            <div className="text-stone-500">Line / product</div>
                            <div className="font-semibold text-[#1E1B18]">
                              {activeCase.lineCode} · {activeCase.product}
                            </div>
                            <div className="text-stone-500">Carrier</div>
                            <div className="font-semibold text-[#1E1B18]">{activeCase.carrier}</div>
                            <div className="text-stone-500">Proposed state</div>
                            <div className="font-semibold text-[#1E1B18]">{activeCase.insured.proposedState}</div>
                            <div className="text-stone-500">Case type</div>
                            <div className="font-semibold text-[#1E1B18]">{activeCase.transactionType}</div>
                            <div className="text-stone-500">Submission</div>
                            <div className="font-semibold text-[#1E1B18]">{activeCase.submissionId} v1</div>
                            <div className="text-stone-500">Effective date</div>
                            <div className="font-semibold text-[#1E1B18]">{activeCase.insured.effectiveDate}</div>
                          </div>

                          <div className="pt-4 border-t border-[#EAE4DE] space-y-4">
                            <div className="text-sm font-bold text-[#1E1B18]">
                              Complete case data (as received from the broker)
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                              <div className="space-y-2">
                                <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                                  POLICY & COVERAGE
                                </div>
                                <div className="grid grid-cols-2 gap-y-2">
                                  <div className="text-stone-500">Limit</div>
                                  <div className="font-semibold text-[#1E1B18]">{activeCase.insured.policyLimit || 'Not provided'}</div>
                                  <div className="text-stone-500">Deductible</div>
                                  <div className="font-semibold text-[#1E1B18]">{risk.deductible || 'Not provided'}</div>
                                  <div className="text-stone-500">Credit/debit</div>
                                  <div className="font-semibold text-[#1E1B18]">
                                    {activeCase.rating.basePremium
                                      ? `${activeCase.rating.creditDebit > 0 ? '+' : ''}${Math.round((activeCase.rating.creditDebit / activeCase.rating.basePremium) * 1000) / 10}%`
                                      : '0%'}
                                  </div>
                                  <div className="text-stone-500">Non-admitted</div>
                                  <div className="font-semibold text-[#1E1B18]">{risk.nonAdmitted ? 'Yes' : 'No'}</div>
                                  <div className="text-stone-500">Base premium (Product Studio rater)</div>
                                  <div className="font-semibold text-[#1E1B18]">{formatCurrency(activeCase.rating.basePremium)}</div>
                                </div>
                              </div>

                              <div className="space-y-2">
                                <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                                  RISK DATA
                                </div>
                                <div className="grid grid-cols-2 gap-y-2">
                                  <div className="text-stone-500">TIV</div>
                                  <div className="font-semibold text-[#1E1B18]">
                                    {formatCurrency(activeCase.insured.tiv)}
                                  </div>
                                  {risk.roofAge != null && (
                                    <>
                                      <div className="text-stone-500">Roof age</div>
                                      <div className="font-semibold text-[#1E1B18]">{risk.roofAge} yrs</div>
                                    </>
                                  )}
                                  <div className="text-stone-500">5-yr losses</div>
                                  <div className="font-semibold text-[#1E1B18]">{formatCurrency(lossSummary.total)}</div>
                                  <div className="text-stone-500">Claims (5 yr)</div>
                                  <div className="font-semibold text-[#1E1B18]">{lossSummary.count}</div>
                                  {risk.mvrMaxPoints != null && (
                                    <>
                                      <div className="text-stone-500">MVR points (max)</div>
                                      <div className="font-semibold text-[#1E1B18]">{risk.mvrMaxPoints}</div>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div>
                              <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1">
                                ADDITIONAL PARTIES
                              </div>
                              {risk.additionalParties?.length ? (
                                risk.additionalParties.map((p: any) => (
                                  <div key={p.name} className="font-semibold text-[#1E1B18]">
                                    {p.name} <span className="font-normal text-stone-500">({p.role})</span>
                                  </div>
                                ))
                              ) : (
                                <div className="text-stone-500">None listed</div>
                              )}
                            </div>

                            <div>
                              <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1.5">
                                LOSS RUN
                              </div>
                              {lossSummary.claims.length === 0 ? (
                                <div className="p-3 rounded-lg bg-[#FAF8F6] border border-[#EAE4DE] text-stone-500">
                                  No claims reported in the last 5 years.
                                </div>
                              ) : (
                                <div className="overflow-x-auto rounded-lg border border-[#EAE4DE]">
                                  <table className="w-full text-left border-collapse text-xs">
                                    <thead>
                                      <tr className="bg-[#F6F3EF] border-b border-[#EAE4DE] text-[10px] font-bold uppercase text-stone-500">
                                        <th className="py-2 px-3">Claim</th>
                                        <th className="py-2 px-3">Date</th>
                                        <th className="py-2 px-3">Type</th>
                                        <th className="py-2 px-3">Status</th>
                                        <th className="py-2 px-3 text-right">Incurred</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[#F0EBE6]">
                                      {lossSummary.claims.map((claim) => (
                                        <tr key={claim.id}>
                                          <td className="py-2 px-3 font-semibold">{claim.id}</td>
                                          <td className="py-2 px-3">{claim.date}</td>
                                          <td className="py-2 px-3">
                                            {claim.type}
                                            {claim.note && (
                                              <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-semibold">
                                                {claim.note}
                                              </span>
                                            )}
                                          </td>
                                          <td className="py-2 px-3">{claim.status}</td>
                                          <td className="py-2 px-3 text-right font-semibold">{formatCurrency(claimIncurred(claim))}</td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Accordion 2: Broker Details */}
                    <div className="rounded-xl border border-[#EAE4DE] bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleUwAccordion('brokerDetails')}
                        className="w-full px-5 py-3.5 bg-[#FAF8F6] flex items-center justify-between text-left"
                      >
                        <div className="flex items-center gap-2">
                          <Users className="w-4 h-4 text-[#9A3412]" />
                          <span className="text-sm font-bold text-[#1E1B18]">Broker details</span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-stone-500 transition-transform ${
                            uwAccordions.brokerDetails ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {uwAccordions.brokerDetails && (
                        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-y-2.5 gap-x-6 text-xs">
                          <div className="text-stone-500">Agency</div>
                          <div className="font-semibold text-[#1E1B18]">{activeCase.broker.agency}</div>
                          <div className="text-stone-500">Producer</div>
                          <div className="font-semibold text-[#1E1B18]">{activeCase.broker.producerName}</div>
                          <div className="text-stone-500">Licence</div>
                          <div className="font-semibold text-[#1E1B18]">{activeCase.broker.licenseNo} · VALID</div>
                          <div className="text-stone-500">Placement route</div>
                          <div className="font-semibold text-[#1E1B18]">Direct to the carrier</div>
                          <div className="text-stone-500">Verification</div>
                          <div className="flex flex-wrap gap-1.5">
                            <span className="px-2 py-0.5 rounded bg-[#F3EFEA] font-semibold">Licence: PASS</span>
                            <span className="px-2 py-0.5 rounded bg-[#F3EFEA] font-semibold">Sanctions & watchlists: PASS</span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Accordion 3: Insured Details */}
                    <div className="rounded-xl border border-[#EAE4DE] bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleUwAccordion('insuredDetails')}
                        className="w-full px-5 py-3.5 bg-[#FAF8F6] flex items-center justify-between text-left"
                      >
                        <div className="flex items-center gap-2">
                          <Building2 className="w-4 h-4 text-[#9A3412]" />
                          <span className="text-sm font-bold text-[#1E1B18]">Insured details</span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-stone-500 transition-transform ${
                            uwAccordions.insuredDetails ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {uwAccordions.insuredDetails && (
                        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-y-2.5 gap-x-6 text-xs">
                          <div className="text-stone-500">Name</div>
                          <div className="font-semibold text-[#1E1B18]">{activeCase.insured.name}</div>
                          <div className="text-stone-500">Address</div>
                          <div className="font-semibold text-[#1E1B18]">{activeCase.insured.address}</div>
                          <div className="text-stone-500">FEIN / tax ID</div>
                          <div className="font-semibold text-[#1E1B18]">{activeCase.insured.fein}</div>
                          <div className="text-stone-500">Industry (NAICS)</div>
                          <div className="font-semibold text-[#1E1B18]">{activeCase.insured.naics}</div>
                          <div className="text-stone-500">Years in business</div>
                          <div className="font-semibold text-[#1E1B18]">{activeCase.insured.yearsInBusiness}</div>
                        </div>
                      )}
                    </div>

                    {/* Accordions 4-8 apply to commercial auto cases only */}
                    {isAutoCase && trucking && (<>
                    {/* Accordion 4: Trucking Operations */}
                    <div className="rounded-xl border border-[#EAE4DE] bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleUwAccordion('trucking')}
                        className="w-full px-5 py-3.5 bg-[#FAF8F6] flex items-center justify-between text-left"
                      >
                        <div className="flex items-center gap-2">
                          <Truck className="w-4 h-4 text-[#9A3412]" />
                          <span className="text-sm font-bold text-[#1E1B18]">Trucking operations</span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-stone-500 transition-transform ${
                            uwAccordions.trucking ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {uwAccordions.trucking && (
                        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                          <div className="grid grid-cols-2 gap-y-2.5">
                            <div className="text-stone-500">USDOT number</div>
                            <div className="font-semibold text-[#1E1B18]">
                              {activeCase.insured.usDOTNumber || 'USDOT 2852357'}
                            </div>
                            <div className="text-stone-500">MC number</div>
                            <div className="font-semibold text-[#1E1B18]">
                              {activeCase.insured.mcNumber || 'Not provided'}
                            </div>
                            <div className="text-stone-500">FMCSA safety rating</div>
                            <div>
                              <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-semibold text-[11px]">
                                {trucking.safetyRating}
                              </span>
                            </div>
                            <div className="text-stone-500">Operating radius</div>
                            <div className="font-semibold text-[#1E1B18]">{trucking.radius}</div>
                            <div className="text-stone-500">Commodity hauled</div>
                            <div className="font-semibold text-[#1E1B18]">{trucking.commodity}</div>
                          </div>
                          <div className="grid grid-cols-2 gap-y-2.5">
                            <div className="text-stone-500">Power units</div>
                            <div className="font-semibold text-[#1E1B18]">{trucking.powerUnits}</div>
                            <div className="text-stone-500">Drivers</div>
                            <div className="font-semibold text-[#1E1B18]">{trucking.drivers}</div>
                            <div className="text-stone-500">Youngest driver</div>
                            <div className="font-semibold text-[#1E1B18]">{trucking.youngestDriverAge} years</div>
                            <div className="text-stone-500">Oldest vehicle</div>
                            <div className="font-semibold text-[#1E1B18]">{trucking.oldestVehicleYears} years</div>
                            <div className="text-stone-500">ELD / Dashcams</div>
                            <div className="font-semibold text-[#1E1B18]">{trucking.eld ? 'Yes' : 'No'} · {trucking.dashcams ? 'Yes' : 'No'}</div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Accordion 5: Vehicle Details (ACORD 129) */}
                    <div className="rounded-xl border border-[#EAE4DE] bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleUwAccordion('vehicles')}
                        className="w-full px-5 py-3.5 bg-[#FAF8F6] flex items-center justify-between text-left"
                      >
                        <div className="flex items-center gap-2">
                          <Truck className="w-4 h-4 text-[#9A3412]" />
                          <span className="text-sm font-bold text-[#1E1B18]">
                            Vehicle details (ACORD 129 · Vehicle Schedule)
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-stone-500 transition-transform ${
                            uwAccordions.vehicles ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {uwAccordions.vehicles && (
                        <div className="p-4 overflow-x-auto">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="bg-[#F6F3EF] border-b border-[#EAE4DE] text-[10px] font-bold uppercase text-stone-500">
                                <th className="py-2 px-3">Unit #</th>
                                <th className="py-2 px-3">Year / Make / Model</th>
                                <th className="py-2 px-3">VIN</th>
                                <th className="py-2 px-3">Type</th>
                                <th className="py-2 px-3">Garaging / Usage</th>
                                <th className="py-2 px-3 text-right">Stated Amount</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#F0EBE6]">
                              {(
                                activeCase.acordDetails?.vehicles || [
                                  {
                                    vehicleNumber: 1,
                                    vin: '1HGCM82633A123456',
                                    year: 2024,
                                    make: 'Freightliner',
                                    model: 'Cascadia',
                                    vehicleType: 'Tractor',
                                    statedAmount: 85000,
                                    garagingAddress: activeCase.insured.proposedState,
                                    usage: 'Commercial'
                                  }
                                ]
                              ).map((v: any) => (
                                <tr key={v.vehicleNumber}>
                                  <td className="py-2.5 px-3 font-bold">#{v.vehicleNumber}</td>
                                  <td className="py-2.5 px-3 font-semibold text-[#1E1B18]">
                                    {v.year} {v.make} {v.model}
                                  </td>
                                  <td className="py-2.5 px-3 font-mono text-[11px] text-stone-600">
                                    {v.vin}
                                  </td>
                                  <td className="py-2.5 px-3">{v.vehicleType}</td>
                                  <td className="py-2.5 px-3 text-stone-600">
                                    {v.garagingAddress} · {v.usage}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-bold text-[#9A3412]">
                                    {formatCurrency(v.statedAmount)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    {/* Accordion 6: Driver Details (ACORD 163) */}
                    <div className="rounded-xl border border-[#EAE4DE] bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleUwAccordion('drivers')}
                        className="w-full px-5 py-3.5 bg-[#FAF8F6] flex items-center justify-between text-left"
                      >
                        <div className="flex items-center gap-2">
                          <UserCheck className="w-4 h-4 text-[#9A3412]" />
                          <span className="text-sm font-bold text-[#1E1B18]">
                            Driver details (ACORD 163 · Driver Information)
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-stone-500 transition-transform ${
                            uwAccordions.drivers ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {uwAccordions.drivers && (
                        <div className="p-4 overflow-x-auto">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="bg-[#F6F3EF] border-b border-[#EAE4DE] text-[10px] font-bold uppercase text-stone-500">
                                <th className="py-2 px-3">Driver #</th>
                                <th className="py-2 px-3">Driver Name</th>
                                <th className="py-2 px-3">DOB</th>
                                <th className="py-2 px-3">License State</th>
                                <th className="py-2 px-3">Experience</th>
                                <th className="py-2 px-3 text-right">Status</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#F0EBE6]">
                              {(
                                activeCase.acordDetails?.drivers || [
                                  {
                                    driverNumber: 1,
                                    firstName: 'John',
                                    lastName: 'Smith',
                                    dateOfBirth: '1985-05-15',
                                    licenseState: activeCase.insured.proposedState,
                                    yearsOfExperience: 15,
                                    driverStatus: 'Active'
                                  }
                                ]
                              ).map((d: any) => (
                                <tr key={d.driverNumber}>
                                  <td className="py-2.5 px-3 font-bold">#{d.driverNumber}</td>
                                  <td className="py-2.5 px-3 font-semibold text-[#1E1B18]">
                                    {d.firstName} {d.lastName}
                                  </td>
                                  <td className="py-2.5 px-3 text-stone-600">{d.dateOfBirth}</td>
                                  <td className="py-2.5 px-3">{d.licenseState}</td>
                                  <td className="py-2.5 px-3">{d.yearsOfExperience} yrs</td>
                                  <td className="py-2.5 px-3 text-right">
                                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
                                      {d.driverStatus}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    {/* Accordion 7: Fleet Summary */}
                    <div className="rounded-xl border border-[#EAE4DE] bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleUwAccordion('fleetSummary')}
                        className="w-full px-5 py-3.5 bg-[#FAF8F6] flex items-center justify-between text-left"
                      >
                        <div className="flex items-center gap-2">
                          <Truck className="w-4 h-4 text-[#9A3412]" />
                          <span className="text-sm font-bold text-[#1E1B18]">Fleet summary</span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-stone-500 transition-transform ${
                            uwAccordions.fleetSummary ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {uwAccordions.fleetSummary && (
                        <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2 text-xs">
                          <div className="grid grid-cols-2 gap-y-2">
                            <div className="text-stone-500">Power units</div>
                            <div className="font-semibold text-[#1E1B18]">
                              {trucking.powerUnits} ({formatCurrency(activeCase.insured.tiv)} stated)
                            </div>
                            <div className="text-stone-500">Average vehicle age</div>
                            <div className="font-semibold text-[#1E1B18]">{trucking.avgVehicleAge}</div>
                            <div className="text-stone-500">Drivers</div>
                            <div className="font-semibold text-[#1E1B18]">
                              {trucking.drivers} ({trucking.driversWith3Pts} with 3+ MVR pts)
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-y-2">
                            <div className="text-stone-500">Average driver experience</div>
                            <div className="font-semibold text-[#1E1B18]">{trucking.avgDriverExperience}</div>
                            <div className="text-stone-500">Average driver age</div>
                            <div className="font-semibold text-[#1E1B18]">{trucking.avgDriverAge}</div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Accordion 8: Safety Record (CSA) */}
                    <div className="rounded-xl border border-[#EAE4DE] bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleUwAccordion('safetyCsa')}
                        className="w-full px-5 py-3.5 bg-[#FAF8F6] flex items-center justify-between text-left"
                      >
                        <div className="flex items-center gap-2">
                          <ShieldCheck className="w-4 h-4 text-[#9A3412]" />
                          <span className="text-sm font-bold text-[#1E1B18]">Safety record (CSA)</span>
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
                            {trucking.csa.some((row: any) => row.pct >= row.alert) ? 'Alert' : 'No alerts'}
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-stone-500 transition-transform ${
                            uwAccordions.safetyCsa ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {uwAccordions.safetyCsa && (
                        <div className="p-4 space-y-3 text-xs">
                          <div className="p-2.5 rounded-lg bg-[#FAF8F6] border border-[#EAE4DE] flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <span className="font-semibold text-[#1E1B18]">
                                {activeCase.insured.usDOTNumber || 'USDOT not provided'}
                              </span>{' '}
                              → FMCSA API · received {csaFetchedTimestamp} ·{' '}
                              <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold text-[10px]">
                                200 OK
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setCsaFetchedTimestamp('Just now');
                                showToast('FMCSA CSA safety record refreshed.');
                              }}
                              className="px-2.5 py-1 rounded border border-[#DCD4CC] bg-white hover:border-[#9A3412] font-semibold text-stone-700"
                            >
                              ↻ Fetch again
                            </button>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2 pb-2 border-b border-[#F0EBE6]">
                            <div className="grid grid-cols-2 gap-y-1.5">
                              <div className="text-stone-500">Violations (Drivers)</div>
                              <div className="font-semibold text-[#1E1B18]">{trucking.violations}</div>
                              <div className="text-stone-500">Accidents (Drivers)</div>
                              <div className="font-semibold text-[#1E1B18]">{trucking.accidents}</div>
                            </div>
                            <div className="grid grid-cols-2 gap-y-1.5">
                              <div className="text-stone-500">Vehicle OOS Rate</div>
                              <div className="font-semibold text-[#1E1B18]">{trucking.vehicleOos}</div>
                              <div className="text-stone-500">Driver OOS Rate</div>
                              <div className="font-semibold text-[#1E1B18]">{trucking.driverOos}</div>
                            </div>
                          </div>

                          <div className="overflow-x-auto rounded-lg border border-[#EAE4DE]">
                            <table className="w-full text-left border-collapse text-xs">
                              <thead>
                                <tr className="bg-[#F6F3EF] border-b border-[#EAE4DE] text-[10px] font-bold uppercase text-stone-500">
                                  <th className="py-2 px-3">CSA Category</th>
                                  <th className="py-2 px-3">Percentile</th>
                                  <th className="py-2 px-3">Alert Level</th>
                                  <th className="py-2 px-3 text-right">Result</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#F0EBE6]">
                                {trucking.csa.map((row: any) => (
                                  <tr key={row.cat}>
                                    <td className="py-2 px-3 font-semibold text-[#1E1B18]">{row.cat}</td>
                                    <td className="py-2 px-3">
                                      <div className="flex items-center gap-2">
                                        <div className="w-28 h-1.5 bg-stone-200 rounded-full overflow-hidden">
                                          <div
                                            className="h-full bg-[#9A3412]"
                                            style={{ width: `${row.pct}%` }}
                                          />
                                        </div>
                                        <span className="font-bold">{row.pct}</span>
                                      </div>
                                    </td>
                                    <td className="py-2 px-3 text-stone-500">{row.alert}</td>
                                    <td className="py-2 px-3 text-right">
                                      <span className="px-2 py-0.5 rounded bg-[#F3EFEA] font-bold text-stone-700 text-[10px]">
                                        OK
                                      </span>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                    </div>

                    </>)}

                    {/* Accordion 9: Loss Analysis (Key-Value Metrics + Highcharts Graph) */}
                    <div className="rounded-xl border border-[#EAE4DE] bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleUwAccordion('lossAnalysis')}
                        className="w-full px-5 py-3.5 bg-[#FAF8F6] flex items-center justify-between text-left"
                      >
                        <div className="flex items-center gap-2">
                          <Activity className="w-4 h-4 text-[#9A3412]" />
                          <span className="text-sm font-bold text-[#1E1B18]">Loss analysis</span>
                          <span className="px-2 py-0.5 rounded bg-[#FDF4F0] border border-[#E8CFC3] text-[#9A3412] text-[10px] font-bold">
                            5-Yr Loss Trend · {activeCase.insured.lossRatio}% Claim Ratio
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-stone-500 transition-transform ${
                            uwAccordions.lossAnalysis ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {uwAccordions.lossAnalysis && (() => {
                        const total5YrLoss = lossSummary.total;
                        const claimCount = lossSummary.count;
                        const avgClaim = lossSummary.average;
                        const largestClaim = lossSummary.largest;
                        const chartRows = lossSummary.rows;
                        const maxLoss = Math.max(...chartRows.map((r) => r.loss), 15000);
                        const maxRatio = Math.max(...chartRows.map((r) => r.ratio), 40);

                        return (
                          <div className="p-4 space-y-4 text-xs">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-2 pb-3 border-b border-[#F0EBE6]">
                              <div className="grid grid-cols-2 gap-y-2">
                                <div className="text-stone-500">Claims (5 yr)</div>
                                <div className="font-semibold text-[#1E1B18]">
                                  {claimCount} <span className="text-stone-400 font-normal">({lossSummary.open} open)</span>
                                </div>
                                <div className="text-stone-500">Total losses (5 yr)</div>
                                <div className="font-bold text-[#9A3412]">
                                  {formatCurrency(total5YrLoss)}
                                </div>
                                <div className="text-stone-500">Claim ratio</div>
                                <div className="font-bold text-[#1E1B18]">
                                  {activeCase.insured.lossRatio}%
                                </div>
                              </div>
                              <div className="grid grid-cols-2 gap-y-2">
                                <div className="text-stone-500">Average per claim</div>
                                <div className="font-semibold text-[#1E1B18]">
                                  {formatCurrency(avgClaim)}
                                </div>
                                <div className="text-stone-500">Largest claim</div>
                                <div className="font-semibold text-[#1E1B18]">
                                  {formatCurrency(largestClaim)}
                                </div>
                                <div className="text-stone-500">Experience period</div>
                                <div className="font-semibold text-[#1E1B18]">2022 – 2026 (5 yrs)</div>
                              </div>
                            </div>

                            <div className="rounded-xl bg-[#FAF8F6] border border-[#EAE4DE] p-4">
                              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                                <span className="text-[11px] font-bold text-[#1E1B18]">
                                  5-Year Incurred Losses ($) & Cumulative Claim Ratio (%)
                                </span>
                                <div className="flex items-center gap-4 text-[11px] font-semibold text-stone-600">
                                  <span className="flex items-center gap-1.5">
                                    <span className="w-2.5 h-2.5 rounded-xs bg-[#9A3412] inline-block" />
                                    Incurred Losses ($)
                                  </span>
                                  <span className="flex items-center gap-1.5">
                                    <span className="w-2.5 h-2.5 rounded-full bg-amber-600 inline-block" />
                                    Claim Ratio (%)
                                  </span>
                                </div>
                              </div>

                              {highchartsReady && window.Highcharts ? (
                                <div ref={lossChartContainerRef} className="w-full min-h-[220px]" />
                              ) : (
                                <div className="w-full">
                                  <svg
                                    viewBox="0 0 640 210"
                                    className="w-full h-52 overflow-visible"
                                    role="img"
                                    aria-label="5-Year Incurred Losses and Claim Ratio Chart"
                                  >
                                    {[0, 0.25, 0.5, 0.75, 1].map((step, idx) => {
                                      const y = 165 - step * 130;
                                      const dollarLabel = `$${Math.round((maxLoss * step) / 1000)}k`;
                                      const pctLabel = `${Math.round(maxRatio * step)}%`;
                                      return (
                                        <g key={idx}>
                                          <line
                                            x1="52"
                                            y1={y}
                                            x2="588"
                                            y2={y}
                                            stroke="#E6E0D8"
                                            strokeDasharray={step === 0 ? '0' : '3 3'}
                                          />
                                          <text
                                            x="44"
                                            y={y + 4}
                                            textAnchor="end"
                                            className="fill-stone-400 text-[10px]"
                                          >
                                            {dollarLabel}
                                          </text>
                                          <text
                                            x="596"
                                            y={y + 4}
                                            textAnchor="start"
                                            className="fill-[#9A3412] text-[10px]"
                                          >
                                            {pctLabel}
                                          </text>
                                        </g>
                                      );
                                    })}

                                    {chartRows.map((row, idx) => {
                                      const colWidth = 44;
                                      const centerX = 105 + idx * 108;
                                      const barHeight =
                                        row.loss > 0 ? Math.max(8, (row.loss / maxLoss) * 130) : 3;
                                      const barY = 165 - barHeight;
                                      return (
                                        <g key={row.year}>
                                          <rect
                                            x={centerX - colWidth / 2}
                                            y={barY}
                                            width={colWidth}
                                            height={barHeight}
                                            rx="5"
                                            fill={row.loss > 0 ? '#9A3412' : '#DCD4CC'}
                                          />
                                          {row.loss > 0 && (
                                            <text
                                              x={centerX}
                                              y={barY - 6}
                                              textAnchor="middle"
                                              className="fill-[#1E1B18] text-[10px] font-bold"
                                            >
                                              {formatCurrency(row.loss)}
                                            </text>
                                          )}
                                          <text
                                            x={centerX}
                                            y="184"
                                            textAnchor="middle"
                                            className="fill-[#1E1B18] text-[11px] font-bold"
                                          >
                                            {row.year}
                                          </text>
                                          <text
                                            x={centerX}
                                            y="198"
                                            textAnchor="middle"
                                            className="fill-stone-400 text-[10px]"
                                          >
                                            {row.claims} claim(s)
                                          </text>
                                        </g>
                                      );
                                    })}

                                    <polyline
                                      fill="none"
                                      stroke="#D97706"
                                      strokeWidth="2.5"
                                      points={chartRows
                                        .map((row, idx) => {
                                          const cx = 105 + idx * 108;
                                          const cy = 165 - (row.ratio / maxRatio) * 130;
                                          return `${cx},${cy}`;
                                        })
                                        .join(' ')}
                                    />
                                    {chartRows.map((row, idx) => {
                                      const cx = 105 + idx * 108;
                                      const cy = 165 - (row.ratio / maxRatio) * 130;
                                      return (
                                        <g key={`pt-${row.year}`}>
                                          <circle
                                            cx={cx}
                                            cy={cy}
                                            r="4.5"
                                            fill="#FFFFFF"
                                            stroke="#D97706"
                                            strokeWidth="2.5"
                                          />
                                          {row.ratio > 0 && (
                                            <text
                                              x={cx + 8}
                                              y={cy - 6}
                                              className="fill-amber-800 text-[10px] font-bold"
                                            >
                                              {row.ratio}%
                                            </text>
                                          )}
                                        </g>
                                      );
                                    })}
                                  </svg>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })()}
                    </div>

                    {/* Accordion 10: Documents received from the Broker Portal */}
                    <div className="rounded-xl border border-[#EAE4DE] bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleUwAccordion('documents')}
                        className="w-full px-5 py-3.5 bg-[#FAF8F6] flex items-center justify-between text-left"
                      >
                        <div className="flex items-center gap-2">
                          <Paperclip className="w-4 h-4 text-[#9A3412]" />
                          <span className="text-sm font-bold text-[#1E1B18]">
                            Documents received from the Broker Portal ({brokerDocs.length})
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-stone-500 transition-transform ${
                            uwAccordions.documents ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {uwAccordions.documents && (
                        <div className="p-4 overflow-x-auto">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="bg-[#F6F3EF] border-b border-[#EAE4DE] text-[10px] font-bold uppercase text-stone-500">
                                <th className="py-2 px-3">Document</th>
                                <th className="py-2 px-3">File</th>
                                <th className="py-2 px-3">Type</th>
                                <th className="py-2 px-3">Size</th>
                                <th className="py-2 px-3 text-right">Preview</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#F0EBE6]">
                              {brokerDocs.map((doc: any, idx: number) => (
                                <tr key={idx}>
                                  <td className="py-2.5 px-3 font-medium text-[#1E1B18]">{doc.label}</td>
                                  <td className="py-2.5 px-3 text-stone-600">{doc.file}</td>
                                  <td className="py-2.5 px-3">{doc.type}</td>
                                  <td className="py-2.5 px-3 text-stone-500">{doc.size}</td>
                                  <td className="py-2.5 px-3 text-right">
                                    <button
                                      type="button"
                                      onClick={() => setSelectedDocPreview(doc)}
                                      className="px-2.5 py-1 rounded border border-[#DCD4CC] bg-white hover:border-[#9A3412] text-xs font-semibold text-stone-700"
                                    >
                                      View
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>

                    {/* Accordion 11: Carrier Appetite */}
                    <div className="rounded-xl border border-[#EAE4DE] bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleUwAccordion('appetite')}
                        className="w-full px-5 py-3.5 bg-[#FAF8F6] flex items-center justify-between text-left"
                      >
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-[#9A3412]" />
                          <span className="text-sm font-bold text-[#1E1B18]">
                            Carrier appetite · 7 of 7 checks passed
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-stone-500 transition-transform ${
                            uwAccordions.appetite ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {uwAccordions.appetite && (
                        <div className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                          {[
                            { title: 'State', allowed: 'TX, CA, NY, FL, IL, OH, WA, CO', actual: activeCase.insured.proposedState, pct: 100 },
                            { title: 'Line of business', allowed: 'GL, PROP, AUTO, CPKGE', actual: activeCase.lineCode, pct: 100 },
                            { title: 'Premium limit', allowed: 'Up to $500,000', actual: formatCurrency(activeCase.premiumDisplay), pct: 40 },
                            { title: 'Claim ratio', allowed: 'Max 80%', actual: `${activeCase.insured.lossRatio}%`, pct: 35 },
                            { title: 'Industry (NAICS)', allowed: 'Eligible class', actual: activeCase.insured.naics.split(' ')[0], pct: 35 },
                            { title: 'Total insured value', allowed: 'Up to $25,000,000', actual: formatCurrency(activeCase.insured.tiv), pct: 32 }
                          ].map((item, idx) => (
                            <div key={idx} className="p-3 rounded-lg bg-[#FAF8F6] border border-[#EAE4DE] space-y-1">
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-[#1E1B18]">{item.title}</span>
                                <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-semibold">
                                  ✓ Within appetite
                                </span>
                              </div>
                              <div className="text-[10px] text-stone-500">{item.allowed}</div>
                              <div className="font-bold text-[#9A3412]">{item.actual}</div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Accordion 12: Rules Evaluation & Guardrails */}
                    <div className="rounded-xl border border-[#EAE4DE] bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() => toggleUwAccordion('rulesEval')}
                        className="w-full px-5 py-3.5 bg-[#FAF8F6] flex items-center justify-between text-left"
                      >
                        <div className="flex items-center gap-2">
                          <Sliders className="w-4 h-4 text-[#9A3412]" />
                          <span className="text-sm font-bold text-[#1E1B18]">
                            Rules evaluation & guardrails
                          </span>
                          <span className="px-2 py-0.5 rounded bg-[#FDF4F0] border border-[#E8CFC3] text-[#9A3412] text-[10px] font-bold">
                            Owner Cap: ±{activeOwner.userGuardrailPct}%
                          </span>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 text-stone-500 transition-transform ${
                            uwAccordions.rulesEval ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                      {uwAccordions.rulesEval && (() => {
                        const evalRules = [
                          {
                            code: 'R1',
                            title: 'Total insured value',
                            sub: 'Numeric · TIV',
                            actual: activeCase.insured.tiv,
                            limit: activeOwner.guardrailLimits.maxTiv,
                            format: (v: number) => formatCurrency(v),
                            defaultGr: Math.min(activeOwner.userGuardrailPct, 10),
                            op: '<='
                          },
                          {
                            code: 'R3',
                            title: '5-year incurred loss ratio',
                            sub: 'Numeric · LOSS RATIO',
                            actual: activeCase.insured.lossRatio,
                            limit: activeOwner.guardrailLimits.maxLossRatio,
                            format: (v: number) => `${v}%`,
                            defaultGr: Math.min(activeOwner.userGuardrailPct, 10),
                            op: '<='
                          },
                          {
                            code: 'R5',
                            title: 'Years in business',
                            sub: 'Numeric · EXPERIENCE',
                            actual: activeCase.insured.yearsInBusiness,
                            limit: activeOwner.guardrailLimits.maxYearsInBusinessMin,
                            format: (v: number) => `${v} yrs`,
                            defaultGr: 0,
                            op: '>='
                          },
                          {
                            code: 'R6',
                            title: 'Highest driver MVR points',
                            sub: 'Numeric · MVR',
                            actual: 0,
                            limit: 6,
                            format: (v: number) => `${v} pts`,
                            defaultGr: 0,
                            op: '<='
                          }
                        ].map((r) => {
                          const key = `${activeCase.id}-${r.code}`;
                          const rawGr =
                            adminGuardrailOverrides[key] !== undefined
                              ? adminGuardrailOverrides[key]
                              : r.defaultGr;
                          const grPct = Math.min(activeOwner.userGuardrailPct, rawGr);
                          const effectiveLimit =
                            r.op === '<='
                              ? r.limit * (1 + grPct / 100)
                              : r.limit * (1 - grPct / 100);
                          const passed =
                            r.op === '<=' ? r.actual <= effectiveLimit : r.actual >= effectiveLimit;
                          const overBy =
                            r.op === '<=' && r.actual > r.limit
                              ? `+${Math.round(((r.actual - r.limit) / r.limit) * 100)}%`
                              : 'within';
                          return { ...r, grPct, passed, overBy };
                        });

                        const passingCount = evalRules.filter((r) => r.passed).length;
                        const failingCount = evalRules.filter((r) => !r.passed).length;

                        return (
                          <div className="p-4 space-y-4 text-xs">
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                              <div className="p-3 rounded-xl bg-[#FAF8F6] border border-[#EAE4DE]">
                                <div className="text-lg font-bold text-[#1E1B18]">{passingCount}</div>
                                <div className="text-[11px] text-stone-500">Passing</div>
                              </div>
                              <div className="p-3 rounded-xl bg-[#FAF8F6] border border-[#EAE4DE]">
                                <div className="text-lg font-bold text-[#9A3412]">{failingCount}</div>
                                <div className="text-[11px] text-stone-500">Failing – open</div>
                              </div>
                              <div className="p-3 rounded-xl bg-[#FAF8F6] border border-[#EAE4DE]">
                                <div className="text-lg font-bold text-[#1E1B18]">
                                  ±{activeOwner.userGuardrailPct}%
                                </div>
                                <div className="text-[11px] text-stone-500">User guardrail cap</div>
                              </div>
                              <div className="p-3 rounded-xl bg-[#FAF8F6] border border-[#EAE4DE]">
                                <div className="text-lg font-bold text-[#1E1B18]">{failingCount}</div>
                                <div className="text-[11px] text-stone-500">Need referral</div>
                              </div>
                            </div>

                            <div className="overflow-x-auto rounded-lg border border-[#EAE4DE]">
                              <table className="w-full text-left border-collapse text-xs">
                                <thead>
                                  <tr className="bg-[#F6F3EF] border-b border-[#EAE4DE] text-[10px] font-bold uppercase text-stone-500">
                                    <th className="py-2 px-3">Rule</th>
                                    <th className="py-2 px-3">Actual vs Threshold</th>
                                    <th className="py-2 px-3">Over By</th>
                                    <th className="py-2 px-3">Your Guardrail</th>
                                    <th className="py-2 px-3 text-right">Status</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-[#F0EBE6]">
                                  {evalRules.map((r) => {
                                    const key = `${activeCase.id}-${r.code}`;
                                    const pctFill = Math.min(
                                      100,
                                      Math.round((r.actual / (r.limit || 1)) * 75)
                                    );
                                    return (
                                      <tr key={r.code}>
                                        <td className="py-2.5 px-3">
                                          <div className="flex items-center gap-2">
                                            <span className="px-1.5 py-0.5 rounded bg-[#F3EFEA] font-bold text-[10px]">
                                              {r.code}
                                            </span>
                                            <div>
                                              <div className="font-semibold text-[#1E1B18]">{r.title}</div>
                                              <div className="text-[10px] text-stone-400">{r.sub}</div>
                                            </div>
                                          </div>
                                        </td>
                                        <td className="py-2.5 px-3">
                                          <div className="flex items-center justify-between text-[11px] mb-1">
                                            <span className="font-bold text-[#1E1B18]">
                                              {r.format(r.actual)}
                                            </span>
                                            <span className="text-stone-400">
                                              limit {r.op} {r.format(r.limit)}
                                            </span>
                                          </div>
                                          <div className="h-1.5 w-full bg-stone-200 rounded-full overflow-hidden">
                                            <div
                                              className={`h-full ${
                                                r.passed ? 'bg-[#9A3412]' : 'bg-red-600'
                                              }`}
                                              style={{ width: `${pctFill}%` }}
                                            />
                                          </div>
                                        </td>
                                        <td className="py-2.5 px-3 text-stone-600 font-medium">
                                          {r.overBy}
                                        </td>
                                        <td className="py-2.5 px-3">
                                          {isAdminUser ? (
                                            <div className="inline-flex items-center gap-1 bg-[#FDF4F0] border border-[#E8CFC3] rounded px-2 py-0.5">
                                              <span className="font-bold text-[#9A3412]">±</span>
                                              <input
                                                type="number"
                                                min={0}
                                                max={activeOwner.userGuardrailPct}
                                                value={r.grPct}
                                                onChange={(e) => {
                                                  const v = Math.max(
                                                    0,
                                                    Math.min(
                                                      activeOwner.userGuardrailPct,
                                                      Number(e.target.value) || 0
                                                    )
                                                  );
                                                  setAdminGuardrailOverrides((prev) => ({
                                                    ...prev,
                                                    [key]: v
                                                  }));
                                                }}
                                                className="w-11 bg-white border border-[#DCD4CC] rounded px-1 py-0.5 text-center font-bold text-[#9A3412]"
                                              />
                                              <span className="font-bold text-[#9A3412]">%</span>
                                            </div>
                                          ) : (
                                            <span className="px-2 py-0.5 rounded bg-[#FDF4F0] text-[#9A3412] font-bold">
                                              ±{r.grPct}%
                                            </span>
                                          )}
                                        </td>
                                        <td className="py-2.5 px-3 text-right">
                                          {r.passed ? (
                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F3EFEA] text-stone-800 font-semibold">
                                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                              <span>Passed</span>
                                            </span>
                                          ) : (
                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-red-100 text-red-800 font-bold">
                                              <AlertTriangle className="w-3 h-3" />
                                              <span>Exceeds</span>
                                            </span>
                                          )}
                                        </td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>

                            {failingCount > 0 && (
                              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-3">
                                <div className="text-amber-900">
                                  <strong>Guardrail Authority Exceeded:</strong> {failingCount}{' '}
                                  rule(s) fall outside {activeOwner.name}&apos;s ±
                                  {activeOwner.userGuardrailPct}% guardrail tolerance.
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const failedNames = evalRules
                                      .filter((r) => !r.passed)
                                      .map((r) => `${r.code} (${r.title})`)
                                      .join(', ');
                                    const seniorCandidates = assignable.filter(
                                      (u) => u.level > activeOwner.level
                                    );
                                    const defaultTarget =
                                      seniorCandidates[0]?.id ||
                                      underwriters.find((u) => u.id !== activeOwner.id)?.id ||
                                      'UW-02';
                                    setGuardrailEscalateModal({
                                      open: true,
                                      targetUwId: defaultTarget,
                                      remarks: '',
                                      failedRulesSummary: failedNames
                                    });
                                  }}
                                  className="px-3.5 py-1.5 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white font-semibold"
                                >
                                  Escalate to Senior UW →
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                )}

                {/* Quote stage: Pricing screen first, then Quote screen */}
                {!isSubStage && (activeCase.stepperIndex === 4 || activeCase.stepperIndex === 5) && (
                  <div className="flex gap-1 rounded-xl border border-[#EAE4DE] bg-[#FAF8F6] p-1 text-xs">
                    {[
                      { step: 4, label: '1. Pricing' },
                      { step: 5, label: '2. Quote' }
                    ].map((tab) => (
                      <button
                        key={tab.step}
                        type="button"
                        aria-current={activeCase.stepperIndex === tab.step ? 'step' : undefined}
                        onClick={() => {
                          if (
                            tab.step === 5 &&
                            activeCase.stepperIndex === 4 &&
                            !activeCase.rating.ratingEngineHit
                          ) {
                            showToast(
                              'Complete Pricing first: hit the Rating Engine before opening the quote.',
                              'error'
                            );
                            return;
                          }
                          updateCase(activeCase.id, (c) => ({ ...c, stepperIndex: tab.step }));
                        }}
                        className={`flex-1 rounded-lg px-3 py-2 font-semibold transition ${
                          activeCase.stepperIndex === tab.step
                            ? 'bg-white text-[#9A3412] shadow-2xs border border-[#E6E0D8]'
                            : 'text-stone-500 hover:bg-[#EDE8E2]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                )}

                {/* ============================================================
                    STEP 4: PRICING & QUOTE CONDITIONS (SYNCED WITH UW TASK LIST + 3s RATING LOADER)
                ============================================================ */}
                {!isSubStage && activeCase.stepperIndex === 4 && (
                  <div className="space-y-4 text-xs">
                    {/* Pre-Bind & Post-Bind Quote Conditions Manager */}
                    <div className="rounded-xl border border-[#EAE4DE] bg-white p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EAE4DE]">
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#9A3412]">
                            Step 4 · Quote · Conditions &amp; Underwriter Verification Gate
                          </span>
                          <h3 className="text-base font-bold text-[#1E1B18] mt-0.5">
                            Pre-Bind &amp; Post-Bind Quote Conditions
                          </h3>
                          <p className="text-[11px] text-stone-500 mt-0.5">
                            Every condition added here is automatically dispatched to the selected Underwriter&apos;s <strong>Task Management</strong> list with its due date. Pre-Bind conditions must be verified before binding.
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                              allPreBindSatisfied
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                : 'bg-amber-50 border-amber-300 text-amber-900'
                            }`}
                          >
                            {preBindConditions.length === 0
                              ? '0 Pre-Bind Conditions'
                              : allPreBindSatisfied
                              ? `All Pre-Bind Verified (${preBindConditions.length}/${preBindConditions.length})`
                              : `${pendingPreBindCount} Pre-Bind Awaiting UW Verification`}
                          </span>
                        </div>
                      </div>

                      {/* Add New Pre-Bind or Post-Bind Condition -> Automatically pushes to Verifying Underwriter's Task List */}
                      <div className="p-3.5 rounded-xl bg-[#FAF8F6] border border-[#EAE4DE] space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-stone-600">
                            Add Quote Condition &amp; Dispatch to Underwriter Task List
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setTaskCaseFilter(activeCase.id);
                              setDrawerOpen(false);
                              setMainView('tasks');
                            }}
                            className="text-[11px] font-semibold text-[#9A3412] hover:underline"
                          >
                            Open UW Task List →
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                          <select
                            value={newConditionType}
                            onChange={(e) => setNewConditionType(e.target.value)}
                            className="sm:col-span-3 px-2.5 py-2 rounded-lg border border-[#DCD4CC] bg-white font-semibold text-[#1E1B18]"
                          >
                            <option value="Pre-Bind">Pre-Bind Condition</option>
                            <option value="Post-Bind">Post-Bind Condition</option>
                          </select>
                          <input
                            type="text"
                            placeholder={`Enter ${newConditionType} condition requirement...`}
                            value={newConditionText}
                            onChange={(e) => setNewConditionText(e.target.value)}
                            className="sm:col-span-4 px-3 py-2 rounded-lg border border-[#DCD4CC] bg-white"
                          />
                          <input
                            type="date"
                            value={newConditionDate}
                            onChange={(e) => setNewConditionDate(e.target.value)}
                            title="Condition Due Date"
                            className="sm:col-span-2 px-2 py-2 rounded-lg border border-[#DCD4CC] bg-white font-medium text-stone-700"
                          />
                          <select
                            value={newConditionVerifierId}
                            onChange={(e) => setNewConditionVerifierId(e.target.value)}
                            title="Assign Verifying Underwriter"
                            className="sm:col-span-3 px-2.5 py-2 rounded-lg border border-[#DCD4CC] bg-white font-medium text-stone-700"
                          >
                            {assignable.map((u) => (
                              <option key={u.id} value={u.id}>
                                Verify: {u.name} (L{u.level})
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => {
                              if (!newConditionText.trim()) {
                                showToast('Please enter quote condition details.', 'error');
                                return;
                              }
                              if (!newConditionDate) {
                                showToast('Please select a due date for the condition.', 'error');
                                return;
                              }
                              const verifier = getUw(newConditionVerifierId);
                              const condId = `QC-${Date.now()}`;
                              const taskId = `TSK-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
                              const trimmedText = newConditionText.trim();

                              updateCase(activeCase.id, (c) => ({
                                ...c,
                                quoteConditions: [
                                  ...c.quoteConditions,
                                  {
                                    id: condId,
                                    taskId,
                                    type: newConditionType,
                                    text: trimmedText,
                                    dueDate: newConditionDate,
                                    raisedById: activeOwner.id,
                                    assignedVerifierId: verifier.id,
                                    approvedById: null,
                                    status:
                                      newConditionType === 'Pre-Bind'
                                        ? 'Pending UW Verification'
                                        : 'Scheduled Post-Bind'
                                  }
                                ]
                              }));

                              setTasks((prev) => [
                                {
                                  id: taskId,
                                  caseId: activeCase.id,
                                  conditionId: condId,
                                  conditionType: newConditionType,
                                  title: `Verify ${newConditionType} Condition: ${trimmedText}`,
                                  assigneeId: verifier.id,
                                  priority: newConditionType === 'Pre-Bind' ? 'High' : 'Medium',
                                  dueDate: newConditionDate,
                                  status: 'Open'
                                },
                                ...prev
                              ]);

                              setNewConditionText('');
                              showToast(
                                `${newConditionType} condition added (Due: ${newConditionDate}) & sent to ${verifier.name}'s Task List (${taskId}).`
                              );
                            }}
                            className="px-4 py-1.5 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white font-semibold"
                          >
                            + Add &amp; Send to UW Task List
                          </button>
                        </div>
                      </div>

                      {/* Two-Column Split: Pre-Bind vs Post-Bind Conditions */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Pre-Bind Conditions Column */}
                        <div className="p-3.5 rounded-xl bg-[#FAF8F6] border border-[#EAE4DE] space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#9A3412]">
                              Pre-Bind Conditions ({preBindConditions.length})
                            </span>
                            <span className="text-[10px] font-semibold text-stone-500">
                              Synced with UW Task List
                            </span>
                          </div>

                          {preBindConditions.length === 0 ? (
                            <div className="p-3.5 rounded-lg bg-white border border-dashed border-[#DCD4CC] text-[11px] text-stone-500">
                              No Pre-Bind conditions added yet. Add a Pre-Bind condition above or proceed directly with the Rating Engine.
                            </div>
                          ) : (
                            <div className="space-y-2.5">
                              {preBindConditions.map((qc: any) => {
                                const isVerified = qc.status === 'Satisfied';
                                const assignedVerifier = getUw(
                                  qc.assignedVerifierId || activeOwner.id
                                );
                                return (
                                  <div
                                    key={qc.id}
                                    className={`p-3 rounded-lg border transition ${
                                      isVerified
                                        ? 'bg-emerald-50/40 border-emerald-200'
                                        : 'bg-white border-amber-200'
                                    }`}
                                  >
                                    <div className="flex items-start justify-between gap-2">
                                      <div className="font-medium text-[#1E1B18]">{qc.text}</div>
                                      <span
                                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                                          isVerified
                                            ? 'bg-emerald-100 text-emerald-800'
                                            : 'bg-amber-100 text-amber-900'
                                        }`}
                                      >
                                        {isVerified ? 'Verified & Satisfied ✓' : 'In UW Task List'}
                                      </span>
                                    </div>

                                    <div className="mt-2 pt-2 border-t border-[#F0EBE6] space-y-2 text-[11px]">
                                      <div className="flex flex-wrap items-center justify-between gap-1 text-stone-500">
                                        <span className="inline-flex items-center gap-1 font-medium">
                                          <Calendar className="w-3 h-3 text-[#9A3412]" />
                                          Due: <strong className="text-[#1E1B18]">{qc.dueDate}</strong>
                                        </span>
                                        <span>
                                          Verifier UW:{' '}
                                          <strong className="text-[#9A3412]">
                                            {assignedVerifier.name}
                                          </strong>
                                          {qc.taskId && (
                                            <span className="ml-1 text-[10px] text-stone-400">
                                              ({qc.taskId})
                                            </span>
                                          )}
                                        </span>
                                      </div>

                                      <div className="flex items-center justify-between gap-2">
                                        {!isVerified ? (
                                          <select
                                            value={assignedVerifier.id}
                                            onChange={(e) => {
                                              const nextUw = getUw(e.target.value);
                                              updateCase(activeCase.id, (c) => ({
                                                ...c,
                                                quoteConditions: c.quoteConditions.map((item: any) =>
                                                  item.id === qc.id
                                                    ? { ...item, assignedVerifierId: nextUw.id }
                                                    : item
                                                )
                                              }));
                                              setTasks((prev) =>
                                                prev.map((t) =>
                                                  t.conditionId === qc.id
                                                    ? { ...t, assigneeId: nextUw.id }
                                                    : t
                                                )
                                              );
                                              showToast(
                                                `Condition & task reassigned to ${nextUw.name}.`
                                              );
                                            }}
                                            className="px-2 py-1 rounded border border-[#DCD4CC] bg-[#FAF8F6] text-[11px] font-medium text-stone-700"
                                          >
                                            {assignable.map((u) => (
                                              <option key={u.id} value={u.id}>
                                                Route to: {u.name}
                                              </option>
                                            ))}
                                          </select>
                                        ) : (
                                          <span className="text-[10px] text-emerald-700 font-semibold">
                                            Verified by {qc.approvedById ? getUw(qc.approvedById).name : 'not recorded'}
                                          </span>
                                        )}

                                        <div className="flex items-center gap-1.5">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              updateCase(activeCase.id, (c) => ({
                                                ...c,
                                                quoteConditions: c.quoteConditions.map((item: any) =>
                                                  item.id === qc.id
                                                    ? {
                                                        ...item,
                                                        status: isVerified
                                                          ? 'Pending UW Verification'
                                                          : 'Satisfied',
                                                        approvedById: !isVerified
                                                          ? currentUw.id
                                                          : null
                                                      }
                                                    : item
                                                )
                                              }));
                                              setTasks((prev) =>
                                                prev.map((t) =>
                                                  t.conditionId === qc.id
                                                    ? {
                                                        ...t,
                                                        status: !isVerified ? 'Completed' : 'Open'
                                                      }
                                                    : t
                                                )
                                              );
                                              showToast(
                                                !isVerified
                                                  ? `Verified & satisfied by ${currentUw.name} (Task synced ✓).`
                                                  : 'Condition reopened in UW Task List.'
                                              );
                                            }}
                                            className={`px-2.5 py-1 rounded font-semibold transition ${
                                              isVerified
                                                ? 'bg-white border border-[#DCD4CC] text-stone-600 hover:text-[#1E1B18]'
                                                : 'bg-[#9A3412] hover:bg-[#7C2D12] text-white'
                                            }`}
                                          >
                                            {isVerified ? 'Reopen' : 'UW Verify & Satisfy ✓'}
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => openRemoveCondition(activeCase.id, qc.id)}
                                            className="p-1 text-stone-400 hover:text-red-600"
                                            title="Remove condition & linked task"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        {/* Post-Bind Conditions Column */}
                        <div className="p-3.5 rounded-xl bg-[#FAF8F6] border border-[#EAE4DE] space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-700">
                              Post-Bind Conditions ({postBindConditions.length})
                            </span>
                            <span className="text-[10px] font-semibold text-stone-500">
                              Synced with UW Task List
                            </span>
                          </div>

                          {postBindConditions.length === 0 ? (
                            <div className="p-3.5 rounded-lg bg-white border border-dashed border-[#DCD4CC] text-[11px] text-stone-500">
                              No Post-Bind conditions added yet. Add any post-bind subjectivities with due dates above.
                            </div>
                          ) : (
                            <div className="space-y-2.5">
                              {postBindConditions.map((qc: any) => {
                                const assignedVerifier = getUw(
                                  qc.assignedVerifierId || activeOwner.id
                                );
                                return (
                                  <div
                                    key={qc.id}
                                    className="p-3 rounded-lg bg-white border border-[#EAE4DE]"
                                  >
                                    <div className="flex items-start justify-between gap-2">
                                      <div className="font-medium text-[#1E1B18]">{qc.text}</div>
                                      <span className="px-2 py-0.5 rounded-full bg-[#F3EFEA] text-stone-700 text-[10px] font-bold shrink-0">
                                        {qc.status === 'Satisfied' ? `Verified ✓${qc.approvedById ? ` by ${getUw(qc.approvedById).name}` : ''}` : 'Post-Bind Task'}
                                      </span>
                                    </div>
                                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-[#F0EBE6] text-[11px]">
                                      <span className="inline-flex items-center gap-1 text-stone-500 font-medium">
                                        <Calendar className="w-3 h-3 text-[#9A3412]" />
                                        Post-Bind Due: <strong className="text-[#1E1B18]">{qc.dueDate}</strong>
                                        <span className="text-stone-400">
                                          · UW: {assignedVerifier.name}
                                        </span>
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => openRemoveCondition(activeCase.id, qc.id)}
                                        className="p-1 text-stone-400 hover:text-red-600"
                                        title="Remove condition & linked task"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>

                      {activeCase.removedConditions?.length > 0 && (
                        <div className="p-3.5 rounded-xl bg-[#FAF8F6] border border-[#EAE4DE] space-y-1.5 text-[11px]">
                          <span className="font-bold uppercase tracking-wider text-stone-700">
                            Removed Conditions ({activeCase.removedConditions.length})
                          </span>
                          {activeCase.removedConditions.map((item: any) => (
                            <div key={item.id} className="text-stone-500">
                              <strong className="text-stone-700">{item.type}:</strong> {item.text} · Removed by {getUw(item.removedById).name} on{' '}
                              {new Date(item.removedAt).toLocaleString()} · Reason: {item.removalReason}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Rating Engine & Actuarial Breakdown Card */}
                    <div className="rounded-xl border border-[#EAE4DE] bg-white p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EAE4DE]">
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#9A3412]">
                            Actuarial &amp; Rating Engine
                          </span>
                          <h3 className="text-base font-bold text-[#1E1B18] mt-0.5">
                            Premium Breakdown &amp; Rating Engine Execution
                          </h3>
                        </div>
                        <span className="px-2.5 py-1 rounded bg-[#FAF8F6] border border-[#EAE4DE] font-semibold">
                          Owner Authority: {formatCurrency(activeOwner.premiumLimit)}
                        </span>
                      </div>

                        <div className="p-3.5 rounded-xl bg-[#FDF4F0] border border-[#E8CFC3] flex flex-wrap items-center justify-between gap-3">
                          <div className="space-y-0.5">
                            <div className="font-bold text-[#1E1B18] flex items-center gap-1.5">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                              <span>Rating Engine</span>
                            </div>
                            <div className="text-[11px] text-stone-600">
                              {activeCase.rating.ratingEngineHit
                                ? `Rating Engine executed (${activeCase.rating.lastRatedAt}) — Rates synced and verified.`
                                : 'Pre-Quote requirements are checked when the Rating Engine is run.'}
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={ratingEngineLoading}
                            onClick={handleRunRatingEngineWithLoader}
                            className="px-4 py-2 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] disabled:opacity-60 text-white font-semibold flex items-center gap-1.5 shadow-2xs transition"
                          >
                            <Cpu className="w-4 h-4" />
                            <span>
                              {activeCase.rating.ratingEngineHit
                                ? 'Re-Run Rating Engine ✓'
                                : 'Hit Rating Engine →'}
                            </span>
                          </button>
                        </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-2.5 gap-x-6 pt-1">
                        <div className="text-stone-500">Carrier</div>
                        <div className="font-semibold text-[#1E1B18]">{activeCase.carrier} <RatingBadge rating={veridexRating(activeCase.carrier)} /></div>
                        <div className="text-stone-500">Base manual premium</div>
                        <div className="font-semibold text-[#1E1B18]">
                          {formatCurrency(activeCase.rating.basePremium)}
                        </div>
                        <div className="text-stone-500">Schedule credit / debit</div>
                        <div className="font-semibold text-emerald-700">
                          {formatCurrency(activeCase.rating.creditDebit)}
                        </div>
                        <div className="text-stone-500">Surplus lines tax & fees</div>
                        <div className="font-semibold text-[#1E1B18]">
                          {formatCurrency(activeCase.rating.surplusLinesTax)}
                        </div>
                        <div className="text-stone-500">Broker commission</div>
                        <div className="font-semibold text-[#1E1B18]">
                          {formatCurrency(activeCase.rating.brokerCommission)}
                        </div>
                        <div className="text-stone-500 font-bold">Total Rated Premium</div>
                        <div className="text-base font-bold text-[#9A3412] flex items-center gap-2">
                          <span>{formatCurrency(activeCase.rating.totalPremium)}</span>
                          {activeCase.rating.ratingEngineHit && (
                            <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
                              Engine Rated ✓
                            </span>
                          )}
                        </div>
                      </div>

                      {activeCase.rating.totalPremium > activeOwner.premiumLimit && (
                        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-3">
                          <div className="text-amber-900">
                            <strong>Premium Authority Exceeded:</strong> Total premium (
                            {formatCurrency(activeCase.rating.totalPremium)}) exceeds{' '}
                            {activeOwner.name}&apos;s single-policy limit (
                            {formatCurrency(activeOwner.premiumLimit)}).
                          </div>
                          <button
                            type="button"
                            onClick={handlePremiumEscalate}
                            className="px-3.5 py-1.5 rounded-lg bg-[#9A3412] text-white font-semibold"
                          >
                            Escalate Premium Authority →
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* ============================================================
                    STEP 5: QUOTE & NEGOTIATION
                ============================================================ */}
                {!isSubStage && activeCase.stepperIndex === 5 && (
                  <div className="space-y-4 text-xs">
                    <GeneratedQuote
                      quote={activeCase.ratingQuote}
                      request={activeCase.ratingRequest}
                      outdated={
                        Boolean(activeCase.ratingRequest) &&
                        JSON.stringify(activeCase.ratingRequest.quoteConditions.map((q: any) => [q.type, q.text, q.status, q.dueDate])) !==
                          JSON.stringify(activeCase.quoteConditions.map((q: any) => [q.type || 'Pre-Bind', q.text, q.status, q.dueDate]))
                      }
                    />

                    <div className="rounded-xl border border-[#EAE4DE] bg-white p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-[#1E1B18]">
                          Quote Conditions Summary ({activeCase.quoteConditions.length})
                        </h3>
                        <span className="text-[11px] text-stone-500">
                          Pre-Bind &amp; Post-Bind terms with target due dates
                        </span>
                      </div>

                      {activeCase.quoteConditions.length === 0 ? (
                        <div className="p-3 rounded-lg bg-[#FAF8F6] border border-[#EAE4DE] text-stone-500">
                          No quote conditions attached to this quote.
                        </div>
                      ) : (
                        activeCase.quoteConditions.map((qc: any) => (
                          <div
                            key={qc.id}
                            className="p-3 rounded-lg bg-[#FAF8F6] border border-[#EAE4DE] flex flex-wrap items-center justify-between gap-2"
                          >
                            <div className="space-y-1">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                    (qc.type || 'Pre-Bind') === 'Pre-Bind'
                                      ? 'bg-[#FDF4F0] border border-[#E8CFC3] text-[#9A3412]'
                                      : 'bg-stone-200 text-stone-800'
                                  }`}
                                >
                                  {qc.type || 'Pre-Bind'}
                                </span>
                                <span className="font-medium text-[#1E1B18]">{qc.text}</span>
                              </div>
                              <div className="text-[10px] text-stone-500 flex items-center gap-2">
                                <span>
                                  Verifier UW:{' '}
                                  {getUw(qc.assignedVerifierId || qc.raisedById).name}
                                </span>
                                <span>·</span>
                                <span className="inline-flex items-center gap-1 font-semibold text-stone-700">
                                  <Calendar className="w-3 h-3 text-[#9A3412]" />
                                  Due Date: {qc.dueDate || '2026-12-10'}
                                </span>
                              </div>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                                qc.status === 'Satisfied'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-amber-50 text-amber-800 border border-amber-200'
                              }`}
                            >
                              {qc.status}
                            </span>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="rounded-xl border border-[#EAE4DE] bg-white p-5 space-y-3">
                      <h3 className="text-sm font-bold text-[#1E1B18]">
                        Broker Portal Quote Thread ({activeCase.messages.length})
                      </h3>
                      <div className="space-y-2 max-h-48 overflow-y-auto">
                        {activeCase.messages.map((m: any) => (
                          <div key={m.id} className="p-3 rounded-lg bg-[#FAF8F6] border border-[#EAE4DE]">
                            <div className="flex justify-between text-[10px] text-stone-400">
                              <span className="font-bold text-stone-700">{m.author}</span>
                              <span>{m.timestamp}</span>
                            </div>
                            <p className="text-stone-700 mt-1">{m.text}</p>
                          </div>
                        ))}
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="Send quote revision note to broker..."
                          value={chatText}
                          onChange={(e) => setChatText(e.target.value)}
                          className="flex-1 px-3 py-1.5 rounded-lg border border-[#DCD4CC]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!chatText.trim()) return;
                            updateCase(activeCase.id, (c) => ({
                              ...c,
                              messages: [
                                ...c.messages,
                                {
                                  id: `MSG-${Date.now()}`,
                                  sender: chatSender,
                                  author: `${activeOwner.name} (${chatSender})`,
                                  timestamp: 'Just now',
                                  text: chatText.trim(),
                                  attachment: chatAttachment || null
                                }
                              ]
                            }));
                            setChatText('');
                            showToast('Message logged on quote thread.');
                          }}
                          className="px-3.5 py-1.5 rounded-lg bg-[#9A3412] text-white font-semibold"
                        >
                          Send
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* ============================================================
                    STEP 6: BIND & DOWNSTREAM HANDOFF (B · P · A)
                ============================================================ */}
                {!isSubStage && activeCase.stepperIndex === 6 && (
                  <div className="rounded-xl border border-[#EAE4DE] bg-white p-5 space-y-4 text-xs">
                    <div className="flex items-center justify-between pb-3 border-b border-[#EAE4DE]">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                          Step 5 · Final Bind & Policy Issuance
                        </span>
                        <h3 className="text-base font-bold text-[#1E1B18] mt-0.5">
                          Bind Confirmation & B · P · A Downstream Handoff
                        </h3>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold">
                        {activeCase.decision === 'Bind' ? 'BOUND' : 'Ready to Bind'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {[
                        { key: 'brokerSent', label: 'B · Broker Binder Packet' },
                        { key: 'pasSent', label: 'P · Policy Admin System' },
                        { key: 'accountingSent', label: 'A · Billing & Accounting' }
                      ].map((item) => {
                        const done = activeCase.handoff[item.key];
                        return (
                          <div
                            key={item.key}
                            className="p-3.5 rounded-xl bg-[#FAF8F6] border border-[#EAE4DE] flex items-center justify-between"
                          >
                            <span className="font-semibold text-[#1E1B18]">{item.label}</span>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                done
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-stone-200 text-stone-600'
                              }`}
                            >
                              {done ? 'Sent ✓' : 'Pending'}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {postBindConditions.length > 0 && (
                      <div className="p-3.5 rounded-xl bg-[#FAF8F6] border border-[#EAE4DE] space-y-2">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-stone-600">
                          Post-Bind Conditions Scheduled ({postBindConditions.length})
                        </div>
                        {postBindConditions.map((qc: any) => (
                          <div key={qc.id} className="flex items-center justify-between text-xs">
                            <span className="text-[#1E1B18]">{qc.text}</span>
                            <span className="text-[11px] font-semibold text-[#9A3412]">
                              Due: {qc.dueDate}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex justify-end pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (!checkRequirementGate(activeCase.id, activeCase, ['Pre-Bind'])) return;
                          if (!allPreBindSatisfied) {
                            showToast(`Verify all ${pendingPreBindCount} Pre-Bind condition(s) before binding.`, 'error');
                            return;
                          }
                          updateCase(activeCase.id, (c) => ({
                            ...c,
                            decision: 'Bind',
                            statusBadge: 'Bound',
                            stageLabel: 'Policy issued',
                            handoff: { brokerSent: true, pasSent: true, accountingSent: true }
                          }));
                          showToast(`Case ${activeCase.id} bound and synced to Broker, PAS & Accounting!`);
                        }}
                        className="px-5 py-2 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white font-semibold"
                      >
                        Bind Policy & Trigger B · P · A Handoff
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Drawer Footer Navigation */}
              {!isSubStage && <div className="px-6 py-3.5 border-t border-[#EAE4DE] bg-[#FAF8F6] flex items-center justify-between text-xs">
                <button
                  type="button"
                  disabled={activeCase.stepperIndex === 1}
                  onClick={() => activeCase.stepperIndex === 2 && activeCase.decision !== 'Bind'
                    ? openMarketPlacement(activeCase.id)
                    : updateCase(activeCase.id, (c) => ({
                        ...c,
                        stepperIndex: Math.max(1, c.stepperIndex - 1)
                      }))
                  }
                  className="px-3.5 py-1.5 rounded-lg border border-[#DCD4CC] bg-white font-semibold text-stone-700 disabled:opacity-40 flex items-center gap-1"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Previous</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAiSummaryModalOpen(true)}
                    className="px-3.5 py-1.5 rounded-lg border border-[#E8CFC3] bg-[#FDF4F0] hover:bg-[#FAE8DF] text-[#9A3412] font-semibold flex items-center gap-1.5 transition"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>AI Summary</span>
                  </button>

                  {activeCase.stepperIndex < 6 && (
                    <button
                      type="button"
                      onClick={() => {
                        if (activeCase.stepperIndex === 1) {
                          const blockers = activeCase.intakeDesign === 'v2'
                            ? (activeCase.intakeV2?.acceptedAt ? [] : submissionIntakeBlockers(activeCase, cases))
                            : (() => { const intake = assessIntake(activeCase, cases, DEMO_TODAY); return intake.accepted ? [] : intake.blockers; })();
                          if (blockers.length) {
                            showToast(`Resolve intake first: ${blockers.join('; ')}.`, 'error');
                            return;
                          }
                        }
                        if (
                          activeCase.stepperIndex === 2 &&
                          activeCase.eligibility.overallStatus === 'BLOCKED'
                        ) {
                          showToast(
                            `Case ${activeCase.id} is BLOCKED due to compliance/sanctions hold. An Admin must unblock it before advancing to Workbench.`,
                            'error'
                          );
                          return;
                        }
                        if (
                          activeCase.stepperIndex === 4 &&
                          !activeCase.rating.ratingEngineHit
                        ) {
                          showToast(
                            'Please click "Hit Rating Engine" before advancing to Quote.',
                            'error'
                          );
                          return;
                        }
                        setStepDecisionModal({
                          open: true,
                          action: 'approve',
                          targetStep: activeCase.stepperIndex + 1,
                          declineStatus: 'Not in Appetite',
                          declineReason: 'Outside Carrier Appetite / Class Guidelines',
                          remarks: ''
                        });
                      }}
                      className="px-4 py-1.5 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white font-semibold flex items-center gap-1"
                    >
                      <span>Next: {activeCase.stepperIndex === 1 ? 'Market placement' : STEPPER_STEPS[activeCase.stepperIndex]?.label}</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>}
            </div>
          </div>
        );
      })()}

      {/* ====================================================================
          AI UNDERWRITING SUMMARY MODAL (OPENED FROM BOTTOM AI SUMMARY BUTTON)
      ==================================================================== */}
      {aiSummaryModalOpen && activeCase && (() => {
        const activeOwner = getUw(activeCase.ownerId);
        const total5YrLoss = getLossSummary(activeCase).total;
        const summaryTrucking = activeCase.riskProfile?.trucking;
        const summaryRules = evaluateRulesForCase(activeCase);
        const tivExceeds = activeCase.insured.tiv > activeOwner.guardrailLimits.maxTiv;
        const lrExceeds = activeCase.insured.lossRatio > activeOwner.guardrailLimits.maxLossRatio;
        const premExceeds = activeCase.rating.totalPremium > activeOwner.premiumLimit;
        const isBlocked = activeCase.eligibility.overallStatus === 'BLOCKED';
        const hasWarning = activeCase.eligibility.overallStatus === 'WARNING';
        const triageMismatches = activeCase.triage.filter((t: any) => t.status === 'Mismatch');
        const hasFleetData = activeCase.lineCode === 'AUTOB' && Boolean(summaryTrucking);
        const brokerDocsCount = activeCase.acordDetails?.documents?.length || 4;

        let postureLabel = 'Favorable · Proceed to Pricing';
        let postureBadgeClass = 'bg-emerald-50 border-emerald-200 text-emerald-800';
        let confidenceScore = 92;

        if (isBlocked) {
          postureLabel = 'Hold · Compliance Clearance Required';
          postureBadgeClass = 'bg-red-100 border-red-300 text-red-800';
          confidenceScore = 41;
        } else if (tivExceeds || lrExceeds || premExceeds) {
          postureLabel = 'Refer / Escalate · Guardrail Variance';
          postureBadgeClass = 'bg-amber-50 border-amber-300 text-amber-900';
          confidenceScore = 78;
        } else if (hasWarning || triageMismatches.length > 0) {
          postureLabel = 'Conditional · Verify Material Data';
          postureBadgeClass = 'bg-amber-50 border-amber-200 text-amber-800';
          confidenceScore = 84;
        }

        const strengths = [
          `${summaryRules.filter((r) => r.passed).length}/${summaryRules.length} Product Studio guardrail rules passed for ${activeCase.lineCode} in ${activeCase.insured.proposedState} with ${activeCase.insured.yearsInBusiness} yrs operating tenure.`,
          `5-year loss experience shows ${activeCase.insured.lossRatio}% claim ratio (${formatCurrency(total5YrLoss)} incurred) against an 80% carrier appetite ceiling.`,
          hasFleetData
            ? `FMCSA ${summaryTrucking.safetyRating} rating with ${summaryTrucking.violations} driver violations and ${summaryTrucking.accidents} accidents across ${summaryTrucking.powerUnits} power units and ${summaryTrucking.drivers} drivers${summaryTrucking.eld && summaryTrucking.dashcams ? ', ELD and dashcams fitted' : ''}.`
            : `All ${brokerDocsCount} core broker portal documents received, verified, and indexed.`
        ];

        const watchouts = [];
        if (tivExceeds) {
          watchouts.push(
            `TIV of ${formatCurrency(activeCase.insured.tiv)} exceeds ${activeOwner.name}'s L${activeOwner.level} authority cap (${formatCurrency(activeOwner.guardrailLimits.maxTiv)}) — Senior UW sign-off required.`
          );
        }
        if (lrExceeds) {
          watchouts.push(
            `Loss ratio (${activeCase.insured.lossRatio}%) breaches owner guardrail (${activeOwner.guardrailLimits.maxLossRatio}%).`
          );
        }
        if (premExceeds) {
          watchouts.push(
            `Indicated premium (${formatCurrency(activeCase.rating.totalPremium)}) exceeds single-policy limit (${formatCurrency(activeOwner.premiumLimit)}).`
          );
        }
        if (triageMismatches.length > 0) {
          watchouts.push(
            `${triageMismatches.length} triage verification variance(s) noted (${triageMismatches.map((m: any) => m.field).join(', ')}) — confirm prior to binding.`
          );
        }
        if (watchouts.length === 0) {
          watchouts.push(
            'No hard guardrail breaches or adverse CSA/sanctions alerts detected across current workbench telemetry.'
          );
        }

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[1px] p-4">
            <div className="bg-white rounded-2xl border border-[#EAE4DE] shadow-2xl max-w-2xl w-full overflow-hidden flex flex-col max-h-[90vh]">
              <div className="px-6 py-4 border-b border-[#E8CFC3] bg-gradient-to-r from-[#FDF4F0] to-[#FAF8F6] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-[#9A3412] text-white flex items-center justify-center shadow-2xs">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-[#1E1B18]">
                        AI Underwriting Summary
                      </h3>
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${postureBadgeClass}`}
                      >
                        {postureLabel}
                      </span>
                    </div>
                    <div className="text-[11px] text-stone-500 mt-0.5">
                      {activeCase.id} · {activeCase.insuredName} · Risk Fit Score:{' '}
                      <strong className="text-[#9A3412]">{confidenceScore}/100</strong>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAiSummaryModalOpen(false)}
                  className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 overflow-y-auto space-y-4 text-xs">
                <div className="p-4 rounded-xl bg-[#FAF8F6] border border-[#EAE4DE] leading-relaxed text-stone-700">
                  <span className="font-bold text-[#1E1B18]">
                    Executive Assessment ({activeCase.insuredName} · {activeCase.id}):{' '}
                  </span>
                  {activeCase.transactionType === 'RWL' ? 'Renewal' : 'New business'}{' '}
                  {activeCase.product || activeCase.lineName} submission placed via{' '}
                  <strong className="text-[#1E1B18]">{activeCase.broker.agency}</strong> in{' '}
                  <strong className="text-[#1E1B18]">{activeCase.insured.proposedState}</strong>{' '}
                  covering{' '}
                  <strong className="text-[#1E1B18]">
                    {formatCurrency(activeCase.insured.tiv)}
                  </strong>{' '}
                  TIV at an indicated premium of{' '}
                  <strong className="text-[#9A3412]">
                    {formatCurrency(activeCase.rating.totalPremium)}
                  </strong>
                  . Account demonstrates {activeCase.insured.yearsInBusiness} years of operational
                  stability ({activeCase.insured.naics.split(' - ')[0]}) with a{' '}
                  <strong className="text-[#1E1B18]">{activeCase.insured.lossRatio}%</strong>{' '}
                  5-year loss ratio.{' '}
                  {tivExceeds || lrExceeds || premExceeds
                    ? `Because exposure/authority metrics exceed ${activeOwner.name}'s ±${activeOwner.userGuardrailPct}% guardrail envelope, senior underwriter concurrence is recommended alongside binding subjectivities.`
                    : `Risk sits cleanly within ${activeOwner.name}'s L${activeOwner.level} underwriting authority (±${activeOwner.userGuardrailPct}% guardrail) and is positioned to advance to Pricing.`}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="p-3 rounded-xl bg-white border border-[#EAE4DE]">
                    <div className="text-[10px] font-semibold uppercase text-stone-400">
                      Exposure & TIV
                    </div>
                    <div className="font-bold text-[#1E1B18] mt-0.5">
                      {formatCurrency(activeCase.insured.tiv)}
                    </div>
                    <div className="text-[10px] text-stone-500">
                      {activeCase.insured.locations} loc ·{' '}
                      {tivExceeds ? 'Over L1 Cap' : 'Within Cap'}
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-white border border-[#EAE4DE]">
                    <div className="text-[10px] font-semibold uppercase text-stone-400">
                      5-Yr Loss Posture
                    </div>
                    <div className="font-bold text-[#9A3412] mt-0.5">
                      {activeCase.insured.lossRatio}% LR ({formatCurrency(total5YrLoss)})
                    </div>
                    <div className="text-[10px] text-stone-500">{getLossSummary(activeCase).open} open · Appetite max 80%</div>
                  </div>

                  {hasFleetData ? (
                    <div className="p-3 rounded-xl bg-white border border-[#EAE4DE]">
                      <div className="text-[10px] font-semibold uppercase text-stone-400">
                        Fleet & CSA Safety
                      </div>
                      <div className="font-bold text-[#1E1B18] mt-0.5">
                        {summaryTrucking.safetyRating} · {summaryTrucking.csa.filter((row: any) => row.pct >= row.alert).length} Alerts
                      </div>
                      <div className="text-[10px] text-stone-500">
                        {summaryTrucking.powerUnits} units · {summaryTrucking.drivers} drivers
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl bg-white border border-[#EAE4DE]">
                      <div className="text-[10px] font-semibold uppercase text-stone-400">
                        Eligibility
                      </div>
                      <div className="font-bold text-[#1E1B18] mt-0.5">{activeCase.eligibility.overallStatus}</div>
                      <div className="text-[10px] text-stone-500">Sanctions, watchlist & licences</div>
                    </div>
                  )}

                  <div className="p-3 rounded-xl bg-white border border-[#EAE4DE]">
                    <div className="text-[10px] font-semibold uppercase text-stone-400">
                      Appetite & Rules
                    </div>
                    <div className={`font-bold mt-0.5 ${summaryRules.every((r) => r.passed) ? 'text-emerald-700' : 'text-amber-700'}`}>
                      {summaryRules.filter((r) => r.passed).length}/{summaryRules.length} Rules Pass
                    </div>
                    <div className="text-[10px] text-stone-500">
                      Owner Cap: ±{activeOwner.userGuardrailPct}% GR
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl bg-white border border-[#EAE4DE] space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Key Underwriting Strengths</span>
                    </div>
                    <ul className="space-y-1.5 text-stone-600 list-disc pl-4">
                      {strengths.map((s, idx) => (
                        <li key={idx}>{s}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-3.5 rounded-xl bg-white border border-[#EAE4DE] space-y-2">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-amber-900 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                      <span>Watch-Outs & Recommended Action</span>
                    </div>
                    <ul className="space-y-1.5 text-stone-600 list-disc pl-4">
                      {watchouts.map((w, idx) => (
                        <li key={idx}>{w}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              <div className="px-6 py-3.5 border-t border-[#EAE4DE] bg-[#FAF8F6] flex items-center justify-between text-xs">
                <span className="text-[11px] text-stone-500">
                  Synthesized across Intake, Triage, Fleet/CSA, Loss Run & Guardrail Rules
                </span>
                <button
                  type="button"
                  onClick={() => setAiSummaryModalOpen(false)}
                  className="px-4 py-1.5 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white font-semibold"
                >
                  Close Summary
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ====================================================================
          STEP DECISION GATE MODAL (APPROVE OR DECLINE WITH REMARKS)
      ==================================================================== */}
      {stepDecisionModal.open && activeCase && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[1px] p-4">
          <div className="bg-white rounded-2xl border border-[#EAE4DE] shadow-2xl max-w-md w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-[#EAE4DE] flex items-center justify-between bg-[#FAF8F6]">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#9A3412]">
                  Stage Gate Review · {activeCase.id}
                </span>
                <h3 className="text-base font-bold text-[#1E1B18] mt-0.5">
                  Complete {STEPPER_STEPS[activeCase.stepperIndex - 1]?.label} Step
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setStepDecisionModal((prev) => ({ ...prev, open: false }))}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setStepDecisionModal((prev) => ({ ...prev, action: 'approve' }))}
                  className={`p-3 rounded-xl border text-left transition ${
                    stepDecisionModal.action === 'approve'
                      ? 'bg-emerald-50/70 border-emerald-500 text-emerald-950 font-semibold'
                      : 'bg-white border-[#EAE4DE] text-stone-600'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-bold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Approve & Advance</span>
                  </div>
                  <div className="text-[11px] opacity-80 mt-0.5">
                    Proceed to {activeCase.stepperIndex === 1 ? 'Market placement' : STEPPER_STEPS[stepDecisionModal.targetStep - 1]?.label}
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setStepDecisionModal((prev) => ({ ...prev, action: 'decline' }))}
                  className={`p-3 rounded-xl border text-left transition ${
                    stepDecisionModal.action === 'decline'
                      ? 'bg-rose-50/70 border-rose-500 text-rose-950 font-semibold'
                      : 'bg-white border-[#EAE4DE] text-stone-600'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-bold">
                    <Ban className="w-4 h-4 text-rose-600" />
                    <span>Decline Submission</span>
                  </div>
                  <div className="text-[11px] opacity-80 mt-0.5">
                    Close & move to Decline Center
                  </div>
                </button>
              </div>

              {stepDecisionModal.action === 'decline' && (
                <div className="space-y-3 p-4 rounded-xl bg-rose-50/40 border border-rose-200">
                  <div>
                    <label className="block font-semibold text-stone-700 mb-1">
                      Decline Status *
                    </label>
                    <select
                      value={stepDecisionModal.declineStatus}
                      onChange={(e) =>
                        setStepDecisionModal((prev) => ({ ...prev, declineStatus: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[#DCD4CC] bg-white"
                    >
                      {DECLINE_STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-stone-700 mb-1">
                      Reason Category *
                    </label>
                    <input
                      type="text"
                      value={stepDecisionModal.declineReason}
                      onChange={(e) =>
                        setStepDecisionModal((prev) => ({ ...prev, declineReason: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-[#DCD4CC] bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-stone-700 mb-1">
                      Underwriter Decline Remarks *
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Enter mandatory remarks explaining why this submission is being declined..."
                      value={stepDecisionModal.remarks}
                      onChange={(e) =>
                        setStepDecisionModal((prev) => ({ ...prev, remarks: e.target.value }))
                      }
                      className="w-full p-2.5 rounded-lg border border-[#DCD4CC] bg-white"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 py-3.5 border-t border-[#EAE4DE] bg-[#FAF8F6] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setStepDecisionModal((prev) => ({ ...prev, open: false }))}
                className="px-4 py-1.5 rounded-lg border border-[#DCD4CC] bg-white text-xs font-semibold text-stone-700"
              >
                Cancel
              </button>
              {stepDecisionModal.action === 'approve' ? (
                <button
                  type="button"
                  onClick={() => {
                    setStepDecisionModal((prev) => ({ ...prev, open: false }));
                    if (activeCase.stepperIndex === 1) {
                      const acceptedAt = `${new Date().toLocaleString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })} · ${getUw(activeCase.ownerId).name}`;
                      if (activeCase.intakeDesign === 'v2' && !activeCase.intakeV2?.acceptedAt) {
                        updateCase(activeCase.id, (c) => ({ ...c, stageLabel: 'Intake accepted', intakeV2: { ...(c.intakeV2 || {}), acceptedAt } }));
                      } else if (activeCase.intakeDesign !== 'v2' && !activeCase.intakeReview?.acceptedAt) {
                        updateCase(activeCase.id, (c) => ({
                          ...c,
                          stageLabel: 'Intake accepted',
                          intakeReview: { ...(c.intakeReview || {}), status: undefined, acceptedAt }
                        }));
                      }
                    }
                    navigateCase(activeCase.id, stepDecisionModal.targetStep);
                  }}
                  className="px-4 py-1.5 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white text-xs font-semibold"
                >
                  Confirm & Proceed →
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (!stepDecisionModal.remarks.trim()) {
                      showToast('Please enter decline remarks before declining.', 'error');
                      return;
                    }
                    const currentStepName =
                      STEPPER_STEPS[activeCase.stepperIndex - 1]?.label || 'Workbench';
                    const declinedRecord = {
                      id: activeCase.id,
                      submissionId: activeCase.submissionId,
                      insuredName: activeCase.insuredName,
                      brokerAgency: activeCase.broker.agency,
                      producerName: activeCase.broker.producerName,
                      lineName: activeCase.lineName,
                      lineCode: activeCase.lineCode,
                      proposedState: activeCase.insured.proposedState,
                      tiv: activeCase.insured.tiv,
                      indicatedPremium: activeCase.premiumDisplay,
                      declinedAtStep: currentStepName,
                      declineStatus: stepDecisionModal.declineStatus,
                      declineReason: stepDecisionModal.declineReason,
                      remarks: stepDecisionModal.remarks.trim(),
                      declinedBy: getUw(activeCase.ownerId).name,
                      declinedDate: 'Just now',
                      referredCarrier: null
                    };
                    setDeclinedCases((prev) => [declinedRecord, ...prev]);
                    setCases((prev) => prev.filter((c) => c.id !== activeCase.id));
                    setStepDecisionModal((prev) => ({ ...prev, open: false }));
                    setDrawerOpen(false);
                    setMainView('declined');
                    showToast(`Case ${activeCase.id} declined and logged in Decline Center.`);
                  }}
                  className="px-4 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold"
                >
                  Confirm Decline
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          PARTNER CARRIER REFERRAL MODAL (DECLINE CENTER -> NOT IN APPETITE)
      ==================================================================== */}
      {carrierReferModal.open && carrierReferModal.declinedCase && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[1px] p-4">
          <div className="bg-white rounded-2xl border border-[#EAE4DE] shadow-2xl max-w-md w-full overflow-hidden">
            <div className="px-6 py-4 border-b border-[#EAE4DE] flex items-center justify-between bg-[#FAF8F6]">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#9A3412]">
                  Out-of-Appetite Carrier Referral
                </span>
                <h3 className="text-base font-bold text-[#1E1B18] mt-0.5">
                  Refer {carrierReferModal.declinedCase.id} to Partner Carrier
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCarrierReferModal((prev) => ({ ...prev, open: false }))}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-stone-700 mb-1">
                  Select Target Partner Carrier *
                </label>
                <select
                  value={carrierReferModal.selectedCarrier}
                  onChange={(e) =>
                    setCarrierReferModal((prev) => ({ ...prev, selectedCarrier: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#DCD4CC] bg-[#FAF8F6]"
                >
                  {PARTNER_CARRIERS.map((carrier) => (
                    <option key={carrier} value={carrier}>
                      {carrier}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-stone-700 mb-1">
                  Referral Handoff Notes
                </label>
                <textarea
                  rows={3}
                  placeholder="Optional placement notes for the receiving carrier..."
                  value={carrierReferModal.referralNotes}
                  onChange={(e) =>
                    setCarrierReferModal((prev) => ({ ...prev, referralNotes: e.target.value }))
                  }
                  className="w-full p-2.5 rounded-lg border border-[#DCD4CC] bg-[#FAF8F6]"
                />
              </div>
            </div>

            <div className="px-6 py-3.5 border-t border-[#EAE4DE] bg-[#FAF8F6] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCarrierReferModal((prev) => ({ ...prev, open: false }))}
                className="px-4 py-1.5 rounded-lg border border-[#DCD4CC] bg-white text-xs font-semibold text-stone-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = carrierReferModal.declinedCase;
                  setDeclinedCases((prev) =>
                    prev.map((item) =>
                      item.id === target.id
                        ? { ...item, referredCarrier: carrierReferModal.selectedCarrier }
                        : item
                    )
                  );
                  setCarrierReferModal((prev) => ({ ...prev, open: false }));
                  showToast(`Case ${target.id} referred to ${carrierReferModal.selectedCarrier}.`);
                }}
                className="px-4 py-1.5 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white text-xs font-semibold"
              >
                Refer Submission →
              </button>
            </div>
          </div>
        </div>
      )}

      {removeConditionModal && (() => {
        const condition = cases
          .find((c) => c.id === removeConditionModal.caseId)
          ?.quoteConditions.find((qc: any) => qc.id === removeConditionModal.conditionId);
        if (!condition) return null;
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
            <div role="dialog" aria-modal="true" aria-labelledby="remove-condition-title" className="bg-white rounded-2xl border border-[#EAE4DE] shadow-2xl max-w-md w-full p-6 space-y-4 text-xs">
              <div>
                <h3 id="remove-condition-title" className="text-base font-bold text-[#1E1B18]">
                  Remove {condition.type} condition
                </h3>
                <p className="mt-1 text-stone-600">{removeConditionModal.caseId} · {condition.text}</p>
              </div>
              {condition.type === 'Pre-Bind' && condition.status !== 'Satisfied' && (
                <div className="p-3 rounded-xl bg-[#FDF4F0] border border-[#E8CFC3] text-[#9A3412]">
                  This condition is not yet satisfied. Removing it lifts its block on binding.
                </div>
              )}
              <label className="block font-semibold text-stone-700">
                Reason *
                <textarea
                  rows={3}
                  value={removeConditionModal.reason}
                  onChange={(e) => setRemoveConditionModal({ ...removeConditionModal, reason: e.target.value })}
                  className="mt-1 w-full p-2.5 rounded-lg border border-[#DCD4CC] bg-[#FAF8F6] font-normal"
                />
              </label>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setRemoveConditionModal(null)} className="px-4 py-1.5 rounded-lg border border-[#DCD4CC] bg-white font-semibold text-stone-700">
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!removeConditionModal.reason.trim()}
                  onClick={confirmRemoveCondition}
                  className="px-4 py-1.5 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white font-semibold disabled:opacity-50"
                >
                  Remove condition
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ====================================================================
          SENIOR UNDERWRITER GUARDRAIL ESCALATION MODAL
      ==================================================================== */}
      {guardrailEscalateModal.open && activeCase && (() => {
        const activeOwner = getUw(activeCase.ownerId);
        const seniorCandidates = assignable.filter((u) => u.level > activeOwner.level);
        const availableSeniors =
          seniorCandidates.length > 0
            ? seniorCandidates
            : assignable.filter((u) => u.id !== activeOwner.id);

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[1px] p-4">
            <div className="bg-white rounded-2xl border border-[#EAE4DE] shadow-2xl max-w-md w-full overflow-hidden">
              <div className="px-6 py-4 border-b border-[#EAE4DE] flex items-center justify-between bg-[#FAF8F6]">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#9A3412]">
                    Guardrail Authority Escalation
                  </span>
                  <h3 className="text-base font-bold text-[#1E1B18] mt-0.5">
                    Escalate {activeCase.id} to Senior Underwriter
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setGuardrailEscalateModal((prev) => ({ ...prev, open: false }))}
                  className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 space-y-4 text-xs">
                <div className="p-3 rounded-xl bg-[#FDF4F0] border border-[#E8CFC3] text-[#9A3412]">
                  <strong>Triggered Rule(s):</strong>{' '}
                  {guardrailEscalateModal.failedRulesSummary || 'Guardrail tolerance exceeded'}
                </div>

                <div>
                  <label className="block font-semibold text-stone-700 mb-1">
                    Select Senior Underwriter *
                  </label>
                  <select
                    value={guardrailEscalateModal.targetUwId}
                    onChange={(e) =>
                      setGuardrailEscalateModal((prev) => ({ ...prev, targetUwId: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[#DCD4CC] bg-[#FAF8F6]"
                  >
                    {availableSeniors.map((uw) => (
                      <option key={uw.id} value={uw.id}>
                        {uw.name} — {uw.designation} (Guardrail ±{uw.userGuardrailPct}% · Prem{' '}
                        {formatCurrency(uw.premiumLimit)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-stone-700 mb-1">
                    Escalation Remarks *
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Provide underwriting rationale and guardrail variance justification..."
                    value={guardrailEscalateModal.remarks}
                    onChange={(e) =>
                      setGuardrailEscalateModal((prev) => ({ ...prev, remarks: e.target.value }))
                    }
                    className="w-full p-2.5 rounded-lg border border-[#DCD4CC] bg-[#FAF8F6]"
                  />
                </div>
              </div>

              <div className="px-6 py-3.5 border-t border-[#EAE4DE] bg-[#FAF8F6] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setGuardrailEscalateModal((prev) => ({ ...prev, open: false }))}
                  className="px-4 py-1.5 rounded-lg border border-[#DCD4CC] bg-white text-xs font-semibold text-stone-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!guardrailEscalateModal.remarks.trim()) {
                      showToast('Please enter escalation remarks before proceeding.', 'error');
                      return;
                    }
                    const targetUw = getUw(guardrailEscalateModal.targetUwId);
                    const newHop = {
                      id: `REF-GR-${Date.now()}`,
                      type: 'Guardrail referral',
                      fromId: activeOwner.id,
                      toId: targetUw.id,
                      reason: `${guardrailEscalateModal.failedRulesSummary || 'Guardrail limit exceeded'} — Remarks: ${guardrailEscalateModal.remarks.trim()}`,
                      timestamp: 'Just now'
                    };

                    updateCase(activeCase.id, (c) => ({
                      ...c,
                      ownerId: targetUw.id,
                      stageLabel: `Escalated · ${targetUw.name}`,
                      referralTrail: [...c.referralTrail, newHop]
                    }));
                    transferCaseWork(activeCase.id, activeOwner.id, targetUw.id);

                    setGuardrailEscalateModal((prev) => ({ ...prev, open: false }));
                    setDrawerOpen(false);
                    showToast(
                      `Case ${activeCase.id} escalated and assigned to ${targetUw.name} (${targetUw.designation}).`
                    );
                  }}
                  className="px-4 py-1.5 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <ArrowUpRight className="w-3.5 h-3.5" />
                  <span>Proceed & Assign</span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}

    {/* Reassign dialog */}
    {(reassignCaseId || reassignFromUserId) && (() => {
      const bulkUser = reassignFromUserId ? getUw(reassignFromUserId) : null;
      const target = reassignCaseId ? cases.find((c) => c.id === reassignCaseId) : null;
      if (!target && !bulkUser) return null;
      const bulkCases = bulkUser ? cases.filter((c) => c.ownerId === bulkUser.id && c.decision !== 'Bind') : [];
      const bulkTaskCount = bulkUser ? tasks.filter((t) => t.assigneeId === bulkUser.id && isActive(t)).length : 0;
      const current = bulkUser || getUw(target!.ownerId);
      const lineText = bulkUser ? [...new Set(bulkCases.map((c) => c.lineName))].join(', ') || 'their work' : target!.lineName;
      const eligible = bulkUser
        ? assignable.filter((uw) => uw.id !== bulkUser.id && bulkCases.every((c) => uw.lobs.includes(c.lineCode)))
        : assignable.filter((uw) => uw.id !== target!.ownerId && uw.lobs.includes(target!.lineCode));
      return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4" onClick={closeReassign}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="reassign-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-xl bg-white border border-[#EAE4DE] shadow-2xl p-5 text-xs space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="reassign-title" className="text-base font-bold text-[#1E1B18]">{bulkUser ? 'Reassign work to set inactive' : 'Reassign case'}</h3>
                <p className="text-stone-500 mt-0.5">
                  {bulkUser
                    ? `${bulkUser.name} · ${bulkCases.length} open case${bulkCases.length === 1 ? '' : 's'} · ${bulkTaskCount} open task${bulkTaskCount === 1 ? '' : 's'}`
                    : `${target!.id} · ${target!.insuredName} · currently with ${current.name}`}
                </p>
              </div>
              <button type="button" onClick={closeReassign} aria-label="Close" className="p-1 rounded text-stone-400 hover:text-stone-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            {eligible.length === 0 ? (
              <p className="p-3 rounded-lg bg-[#FAF8F6] border border-[#EAE4DE] text-stone-600">
                {bulkUser ? `No other active underwriter writes all of ${lineText}. Reassign those cases one at a time from the work queue.` : `No other underwriter is licensed for ${lineText}.`}
              </p>
            ) : (
              <fieldset className="space-y-2">
                <legend className="text-[11px] font-medium text-stone-500 mb-1">Underwriters who write {lineText}</legend>
                {eligible.map((uw) => {
                  const workload = cases.filter((c) => c.ownerId === uw.id && c.decision !== 'Bind').length;
                  return (
                    <label
                      key={uw.id}
                      className={`flex items-center gap-3 p-2.5 rounded-lg border cursor-pointer ${
                        reassignToId === uw.id ? 'border-[#9A3412] bg-[#FDF4F0]' : 'border-[#EAE4DE] hover:border-[#DCD4CC]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="reassign-to"
                        value={uw.id}
                        checked={reassignToId === uw.id}
                        onChange={() => setReassignToId(uw.id)}
                        className="accent-[#9A3412]"
                      />
                      <span className="flex-1">
                        <span className="block font-semibold text-[#1E1B18]">{uw.name}</span>
                        <span className="block text-stone-500">{uw.designation} · {workload} open case{workload === 1 ? '' : 's'}</span>
                      </span>
                    </label>
                  );
                })}
              </fieldset>
            )}
            {eligible.length > 0 && (
              <>
                <label className="block">
                  <span className="block font-semibold text-stone-700 mb-1">Reason</span>
                  <select value={reassignReason} onChange={(e) => setReassignReason(e.target.value)} className="w-full rounded-lg border border-[#DCD4CC] bg-white px-2.5 py-1.5">
                    <option value="">Select…</option>
                    {REASSIGN_REASONS.map((r) => <option key={r}>{r}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="block font-semibold text-stone-700 mb-1">Note for {eligible.find((u) => u.id === reassignToId)?.name.split(' ')[0] || 'the underwriter'}{reassignReason === 'Other' ? '' : ' (optional)'}</span>
                  <textarea value={reassignNote} onChange={(e) => setReassignNote(e.target.value)} rows={3} className="w-full rounded-lg border border-[#DCD4CC] p-2" />
                </label>
              </>
            )}
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={closeReassign} className="px-3 py-1.5 rounded-lg border border-[#DCD4CC] font-semibold text-stone-700 hover:border-[#9A3412]">
                Cancel
              </button>
              <button
                type="button"
                disabled={!reassignToId || !reassignReason || (reassignReason === 'Other' && !reassignNote.trim())}
                onClick={confirmReassign}
                className="px-3.5 py-1.5 rounded-lg bg-[#9A3412] hover:bg-[#7C2D12] text-white font-semibold disabled:opacity-40"
              >
                {bulkUser ? 'Reassign and set inactive' : 'Reassign'}
              </button>
            </div>
          </div>
        </div>
      );
    })()}

      {/* ====================================================================
          USER AUTHORITY DRAWER (create + edit): Carrier → Product → LOB → Coverage guardrails
      ==================================================================== */}
      {(editingUserModal || newUserForm.open) && (
        <UserAuthorityDrawer
          key={editingUserModal ? editingUserModal.id : 'new-user'}
          mode={editingUserModal ? 'edit' : 'create'}
          directory={availableNewUnderwriters}
          legacyLobs={editingUserModal?.lobs}
          initial={
            editingUserModal
              ? {
                  id: editingUserModal.id,
                  name: editingUserModal.name,
                  designation: editingUserModal.designation,
                  level: editingUserModal.level,
                  specialtiesText: (editingUserModal.specialties || []).join(', '),
                  authorities:
                    editingUserModal.authorities ||
                    seedRules(editingUserModal.lobs || [], editingUserModal.level, {
                      guardrailPct: editingUserModal.userGuardrailPct,
                      premiumLimit: editingUserModal.premiumLimit,
                      maxTiv: editingUserModal.guardrailLimits.maxTiv
                    })
                }
              : {
                  id: availableNewUnderwriters[0]?.id || '',
                  name: availableNewUnderwriters[0]?.name || '',
                  designation: 'Associate Underwriter',
                  level: 1,
                  specialtiesText: 'General Commercial',
                  authorities: []
                }
          }
          onClose={() => {
            setEditingUserModal(null);
            setNewUserForm((prev) => ({ ...prev, open: false }));
          }}
          onSave={(draft) => {
            const specialties = draft.specialtiesText
              .split(',')
              .map((item) => item.trim())
              .filter(Boolean);
            // LOBs Product Studio doesn't offer yet can't be edited here, so keep what the user already has
            const lobs = [
              ...new Set([
                ...lobCodesOf(draft.authorities),
                ...(editingUserModal?.lobs || []).filter((code: string) => !CATALOG_LOB_CODES.includes(code))
              ])
            ];
            const totals = userTotals(draft.authorities);
            if (editingUserModal) {
              setUnderwriters((prev) =>
                prev.map((u) =>
                  u.id === draft.id
                    ? {
                        ...u,
                        name: draft.name.trim(),
                        designation: draft.designation,
                        level: draft.level,
                        specialties,
                        userGuardrailPct: totals.guardrailPct,
                        premiumLimit: totals.premiumLimit,
                        guardrailLimits: { ...u.guardrailLimits, maxTiv: totals.maxTiv },
                        lobs,
                        authorities: draft.authorities
                      }
                    : u
                )
              );
              showToast(`Saved ${lobs.length} LOB assignment(s) and guardrails for ${draft.name}.`);
            } else {
              if (underwriters.some((uw) => uw.id === draft.id)) {
                showToast('Select an available underwriter from the directory.', 'error');
                return;
              }
              const created = {
                id: draft.id,
                name: draft.name,
                designation: draft.designation,
                level: draft.level,
                lobs,
                authorities: draft.authorities,
                specialties,
                userGuardrailPct: totals.guardrailPct,
                guardrailLimits: {
                  maxTiv: totals.maxTiv,
                  maxLossRatio: draft.level === 1 ? 45 : draft.level === 2 ? 65 : 95,
                  maxYearsInBusinessMin: 2,
                  maxLocations: 10
                },
                premiumLimit: totals.premiumLimit,
                seniorId: draft.level === 1 ? 'UW-02' : draft.level === 2 ? 'UW-03' : null
              };
              setUnderwriters((prev) => [...prev, created]);
              showToast(`Added ${created.name} (${created.id}) with ${lobs.length} LOB(s) and ±${created.userGuardrailPct}% guardrail authority.`);
            }
            setEditingUserModal(null);
            setNewUserForm((prev) => ({ ...prev, open: false }));
          }}
        />
      )}

      {/* ====================================================================
          BROKER PORTAL DOCUMENT PREVIEW MODAL
      ==================================================================== */}
      {selectedAcordReference && (
        <AcordReferencePreview
          form={selectedAcordReference}
          onClose={() => setSelectedAcordReference(null)}
        />
      )}
      {selectedDocPreview && <DocumentViewer doc={selectedDocPreview} caseItem={activeCase} onClose={() => setSelectedDocPreview(null)} />}
    </div>
  );
}