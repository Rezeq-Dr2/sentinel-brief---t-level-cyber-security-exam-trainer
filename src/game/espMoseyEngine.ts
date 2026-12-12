/**
 * Deterministic Calculation, Verification, Grading & Persistence Engine
 * for Original Core Employer Set Project Practice Suite (Bramwell & Crest Heritage Ltd).
 *
 * Pure TypeScript (no DOM dependencies in grading/calc functions) so every rule
 * can be unit-tested deterministically via `node:test`.
 */

import {
  ESP_19601_META,
  ESP_TASK1_FINANCIALS,
  ESP_TASK1_STAFF,
  ESP_TASK1_WORK_ITEMS,
  ESP_TASK2_GROUP_FTP_RIGHTS,
  ESP_TASK2_STAFF_ACCOUNTS,
  ESP_TASK2_SWITCH_PORTS,
  ESP_TASK3_NETWORK_ZONES,
  ESP_TASK4A_FIREWALL_RULES,
  ESP_TASK4A_SWITCH_PORTS,
  EspCloudScenarioId,
  EspStaffId,
  FtpPermissions,
} from './espMoseyData';
import { FinalExamReport, GameMode, TLevelBand, TLevelGrade } from './types';

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function gradeFromPercent(percent: number): TLevelGrade {
  if (percent >= 80) return 'Distinction';
  if (percent >= 65) return 'Merit';
  if (percent >= 50) return 'Pass';
  return 'Working Towards Pass';
}

function bandFromRatio(ratio: number): TLevelBand {
  if (ratio >= 0.78) return 3;
  if (ratio >= 0.5) return 2;
  if (ratio >= 0.22) return 1;
  return 0;
}

// ============================================================================
// ESP TASK 1: PROJECT PLANNING (GANTT, STAFF COSTS, 3-YEAR PROFIT & RATIONALE)
// ============================================================================

export interface EspTask1ScheduleEntry {
  staffId: EspStaffId;
  week: 1 | 2 | 3 | 4 | 5 | 6 | 7;
}

export interface EspTask1State {
  minorMeasuresCount: number;
  majorMeasuresCount: number;
  minorFaultsCount: number;
  majorFaultsCount: number;
  simulatedAttacksCount: number;
  majorWarrantyOption: 'option1' | 'option2';
  include24hSla: boolean;
  pmWorkingDays: number;
  schedule: Record<string, EspTask1ScheduleEntry>;
  rationaleDependencies: string;
  rationaleStaffAllocation: string;
  rationaleRisksBenefits: string;
  rationaleTimingCost: string;
}

export function createInitialEspTask1State(): EspTask1State {
  const schedule: Record<string, EspTask1ScheduleEntry> = {};
  for (const item of ESP_TASK1_WORK_ITEMS) {
    const defaultWeek = Math.min(7, Math.max(1, item.phaseOrder)) as 1 | 2 | 3 | 4 | 5 | 6 | 7;
    schedule[item.id] = {
      staffId: 'claire',
      week: defaultWeek,
    };
  }
  return {
    minorMeasuresCount: 4,
    majorMeasuresCount: 3,
    minorFaultsCount: 4,
    majorFaultsCount: 3,
    simulatedAttacksCount: 3,
    majorWarrantyOption: 'option1',
    include24hSla: true,
    pmWorkingDays: 35,
    schedule,
    rationaleDependencies: '',
    rationaleStaffAllocation: '',
    rationaleRisksBenefits: '',
    rationaleTimingCost: '',
  };
}

export function getWorkItemTotalHours(
  item: (typeof ESP_TASK1_WORK_ITEMS)[number],
  state: Pick<
    EspTask1State,
    'minorMeasuresCount' | 'majorMeasuresCount' | 'minorFaultsCount' | 'majorFaultsCount' | 'simulatedAttacksCount'
  >
): number {
  switch (item.multiplierKind) {
    case 'minorMeasures':
      return item.baseHours * Math.max(1, state.minorMeasuresCount);
    case 'majorMeasures':
      return item.baseHours * Math.max(1, state.majorMeasuresCount);
    case 'totalMeasures':
      return item.baseHours * Math.max(1, state.minorMeasuresCount + state.majorMeasuresCount);
    case 'minorFaults':
      return item.baseHours * Math.max(1, state.minorFaultsCount);
    case 'majorFaults':
      return item.baseHours * Math.max(1, state.majorFaultsCount);
    case 'simulatedAttacks':
      return item.baseHours * Math.max(1, state.simulatedAttacksCount);
    default:
      return item.baseHours;
  }
}

export interface EspTask1FinancialSummary {
  staffHours: Record<EspStaffId, number>;
  staffCosts: Record<EspStaffId, number>;
  staffSubtotal: number;
  totalProjectHours: number;
  measuresCost: number;
  slaCost: number;
  pmCost: number;
  oneOffProjectCost: number;
  annualOngoingCost: number;
  baselineAnnualProfit: number;
  yearlyForecast: {
    year: 1 | 2 | 3;
    income: number;
    totalCosts: number;
    netProfit: number;
    cumulativeProfitDeltaVsBaseline: number;
  }[];
  weeklyOverloads: { staffName: string; week: number; hours: number; limit: number }[];
  dependencyViolations: string[];
}

export function calculateEspTask1Financials(state: EspTask1State): EspTask1FinancialSummary {
  const f = ESP_TASK1_FINANCIALS;
  const staffHours: Record<EspStaffId, number> = { claire: 0, tariq: 0, freya: 0, sam: 0 };
  const weeklyLoad: Record<string, number> = {};

  for (const item of ESP_TASK1_WORK_ITEMS) {
    const hrs = getWorkItemTotalHours(item, state);
    const entry = state.schedule[item.id] ?? { staffId: 'claire', week: 1 };
    const safeStaff: EspStaffId = entry.staffId in staffHours ? entry.staffId : 'claire';
    staffHours[safeStaff] += hrs;
    const wkKey = `${safeStaff}-${entry.week}`;
    weeklyLoad[wkKey] = (weeklyLoad[wkKey] ?? 0) + hrs;
  }

  const rateById = Object.fromEntries(
    ESP_TASK1_STAFF.map((s) => [s.id, s.hourlyRate])
  ) as Record<EspStaffId, number>;

  const staffCosts: Record<EspStaffId, number> = {
    claire: staffHours.claire * rateById.claire,
    tariq: staffHours.tariq * rateById.tariq,
    freya: staffHours.freya * rateById.freya,
    sam: staffHours.sam * rateById.sam,
  };
  const staffSubtotal =
    staffCosts.claire + staffCosts.tariq + staffCosts.freya + staffCosts.sam;
  const totalProjectHours =
    staffHours.claire + staffHours.tariq + staffHours.freya + staffHours.sam;

  const majorUnitCost =
    state.majorWarrantyOption === 'option2' ? f.majorOption2Cost : f.majorOption1Cost;
  const measuresCost =
    state.minorMeasuresCount * f.minorMeasureCost + state.majorMeasuresCount * majorUnitCost;
  const slaCost = state.include24hSla
    ? state.majorMeasuresCount * f.majorSlaOptionalExtra
    : 0;
  const pmCost = Math.max(0, state.pmWorkingDays) * f.pmDailyRate;

  const oneOffProjectCost =
    f.consultancyBaseFee +
    f.staffTrainingAndDowntime +
    measuresCost +
    slaCost +
    pmCost +
    staffSubtotal;

  const annualOngoingCost = f.annualThirdPartyAudit + f.annualMaintenance; // £6,450/yr
  const baselineAnnualProfit = f.currentAnnualIncome - f.currentAnnualCosts; // £128,300/yr

  // Compound revenue growth over 3 years (+3.5% Y1, +6.0% Y2, +11.0% Y3)
  const y1Income = Math.round(f.currentAnnualIncome * (1 + f.incomeGrowthYear1Rate));
  const y2Income = Math.round(y1Income * (1 + f.incomeGrowthYear2AdditionalRate));
  const y3Income = Math.round(y2Income * (1 + f.incomeGrowthYear3AdditionalRate));

  const y1Costs = Math.round(f.currentAnnualCosts + oneOffProjectCost + annualOngoingCost);
  const y2Costs = Math.round(f.currentAnnualCosts + annualOngoingCost);
  const y3Costs = Math.round(f.currentAnnualCosts + annualOngoingCost);

  const y1Profit = y1Income - y1Costs;
  const y2Profit = y2Income - y2Costs;
  const y3Profit = y3Income - y3Costs;

  const yearlyForecast: EspTask1FinancialSummary['yearlyForecast'] = [
    {
      year: 1,
      income: y1Income,
      totalCosts: y1Costs,
      netProfit: y1Profit,
      cumulativeProfitDeltaVsBaseline: y1Profit - baselineAnnualProfit,
    },
    {
      year: 2,
      income: y2Income,
      totalCosts: y2Costs,
      netProfit: y2Profit,
      cumulativeProfitDeltaVsBaseline: y1Profit + y2Profit - baselineAnnualProfit * 2,
    },
    {
      year: 3,
      income: y3Income,
      totalCosts: y3Costs,
      netProfit: y3Profit,
      cumulativeProfitDeltaVsBaseline:
        y1Profit + y2Profit + y3Profit - baselineAnnualProfit * 3,
    },
  ];

  // Weekly capacity checks (Qualified = 35h/wk; Apprentice Sam = 28h/wk)
  const weeklyOverloads: EspTask1FinancialSummary['weeklyOverloads'] = [];
  for (const staff of ESP_TASK1_STAFF) {
    for (let wk = 1; wk <= 7; wk++) {
      const hrs = weeklyLoad[`${staff.id}-${wk}`] ?? 0;
      if (hrs > staff.maxWeeklyHours) {
        weeklyOverloads.push({
          staffName: staff.name,
          week: wk,
          hours: hrs,
          limit: staff.maxWeeklyHours,
        });
      }
    }
  }

  // Dependency ordering checks
  const dependencyViolations: string[] = [];
  for (const item of ESP_TASK1_WORK_ITEMS) {
    const itemWeek = state.schedule[item.id]?.week ?? 1;
    for (const depId of item.dependsOnIds) {
      const depItem = ESP_TASK1_WORK_ITEMS.find((i) => i.id === depId);
      const depWeek = state.schedule[depId]?.week ?? 1;
      if (depItem && itemWeek < depWeek) {
        dependencyViolations.push(
          `"${item.title}" (W${itemWeek}) is scheduled before prerequisite "${depItem.title}" (W${depWeek}).`
        );
      }
    }
  }

  return {
    staffHours,
    staffCosts,
    staffSubtotal,
    totalProjectHours,
    measuresCost,
    slaCost,
    pmCost,
    oneOffProjectCost,
    annualOngoingCost,
    baselineAnnualProfit,
    yearlyForecast,
    weeklyOverloads,
    dependencyViolations,
  };
}

export interface EspTask1Eval {
  marks: number;
  maxMarks: number;
  band: TLevelBand;
  scheduleMarks: number;
  financialMarks: number;
  rationaleMarks: number;
  strengths: string[];
  improvements: string[];
}

export function evaluateEspTask1(state: EspTask1State): EspTask1Eval {
  const fin = calculateEspTask1Financials(state);
  const strengths: string[] = [];
  const improvements: string[] = [];

  // 1. Schedule, Staff Fit & Dependencies (6 marks)
  let fitCount = 0;
  let apprenticeMajorErrors = 0;
  for (const item of ESP_TASK1_WORK_ITEMS) {
    const assigned = state.schedule[item.id]?.staffId ?? 'claire';
    if (item.acceptableStaff.includes(assigned)) fitCount += 1;
    if (
      assigned === 'sam' &&
      (item.id === 't1-major-measures' ||
        item.id === 't1-fix-major' ||
        item.id === 't1-sim-attacks' ||
        item.id === 't1-policies')
    ) {
      apprenticeMajorErrors += 1;
    }
  }
  const usedStaffCount = ESP_TASK1_STAFF.filter((s) => fin.staffHours[s.id] > 0).length;
  let scheduleMarks = 0;
  if (fitCount >= 14) scheduleMarks += 2;
  else if (fitCount >= 10) scheduleMarks += 1;
  if (usedStaffCount >= 4) scheduleMarks += 1;
  if (fin.dependencyViolations.length === 0) scheduleMarks += 2;
  else if (fin.dependencyViolations.length <= 2) scheduleMarks += 1;
  if (fin.weeklyOverloads.length <= 2 && apprenticeMajorErrors === 0) scheduleMarks += 1;

  if (fin.dependencyViolations.length === 0) {
    strengths.push(
      'Task sequencing honours all project prerequisites (Discovery → Consolidation → Implementation → Testing → Simulated Attacks).'
    );
  } else {
    improvements.push(
      `Resolve ${fin.dependencyViolations.length} task dependency ordering violation(s) in your Gantt schedule.`
    );
  }
  if (usedStaffCount === 4 && apprenticeMajorErrors === 0) {
    strengths.push(
      'Balanced all 4 staff members by expertise while keeping apprentice Sam off unsupervised major tasks.'
    );
  } else {
    improvements.push(
      'Distribute work across all 4 specialists (Tariq for testing/attacks, Freya for wireless/training, Claire for architecture, Sam for observations/minor fixes).'
    );
  }
  if (fin.weeklyOverloads.length > 2) {
    improvements.push(
      `Rebalance hours across Weeks 1–7 (${fin.weeklyOverloads.length} weekly capacity overload(s) detected; apprentice Sam works max 28h/wk).`
    );
  }

  // 2. Scope Assumptions & Financial Feasibility (4 marks)
  let financialMarks = 0;
  const assumptionsMet =
    state.minorMeasuresCount >= 4 &&
    state.majorMeasuresCount >= 3 &&
    state.minorFaultsCount >= 4 &&
    state.majorFaultsCount >= 3 &&
    state.simulatedAttacksCount >= 3;
  if (assumptionsMet) {
    financialMarks += 2;
    strengths.push(
      'Included all mandatory planning minimums (≥3 major & ≥4 minor upgrades/faults, 3 simulated attacks).'
    );
  } else {
    improvements.push(
      'Ensure baseline planning assumptions are met: ≥3 major & ≥4 minor security upgrades, ≥3 major & ≥4 minor faults, and 3 simulated attacks.'
    );
  }
  if (state.pmWorkingDays >= 25 && state.pmWorkingDays <= 45) financialMarks += 1;
  else
    improvements.push(
      'Align Project Coordinator working days to the 7-week delivery window (~35 working days).'
    );
  if (fin.staffSubtotal <= 24500) {
    financialMarks += 1;
    strengths.push(
      `Cost-effective staff mix (£${Math.round(fin.staffSubtotal).toLocaleString('en-GB')}) supports 3-year affordability.`
    );
  } else {
    improvements.push(
      'Reduce staff expenditure by delegating observations, site checks, and minor fixes away from £85/h architect Claire.'
    );
  }

  // 3. Planning Rationale (8 marks across 4 structured prompts)
  const combined = [
    state.rationaleDependencies,
    state.rationaleStaffAllocation,
    state.rationaleRisksBenefits,
    state.rationaleTimingCost,
  ].join(' ');
  const low = combined.toLowerCase();

  let rationaleMarks = 0;
  if (
    state.rationaleDependencies.trim().length >= 50 &&
    /(depend|prereq|before|after|sequence|phase|test|review|consolidat)/i.test(
      state.rationaleDependencies
    )
  ) {
    rationaleMarks += 2;
  } else {
    improvements.push(
      'Expand your Dependencies rationale explaining why testing and simulated attacks must follow consolidation and implementation.'
    );
  }

  if (
    state.rationaleStaffAllocation.trim().length >= 50 &&
    /(claire|tariq|freya|sam|apprentice|28|4 day|cost|skill)/i.test(
      state.rationaleStaffAllocation
    )
  ) {
    rationaleMarks += 2;
  } else {
    improvements.push(
      'Name specific team members (Claire, Tariq, Freya, Sam) and justify skill alignment, hourly cost, and Sam’s 4-day apprentice schedule.'
    );
  }

  if (
    state.rationaleRisksBenefits.trim().length >= 50 &&
    /(risk|benefit|first project|never worked|warranty|cover|sla|compliance|trust|expansion|breach)/i.test(
      state.rationaleRisksBenefits
    )
  ) {
    rationaleMarks += 2;
  } else {
    improvements.push(
      'Evaluate key project risks (new squad dynamics, apprentice supervision, warranty/SLA choice) alongside commercial benefits.'
    );
  }

  if (
    state.rationaleTimingCost.trim().length >= 50 &&
    /(profit|afford|year|3\.5|6%|6\.0|11%|£|week|49 day|ongoing|6,450|6450|audit|maintenance)/i.test(
      low
    )
  ) {
    rationaleMarks += 2;
    strengths.push(
      'Rationale cites concrete 3-year financial figures, ongoing maintenance costs, and delivery window trade-offs.'
    );
  } else {
    improvements.push(
      'Cite concrete 3-year income/profit figures (£), ongoing £6,450/yr audit & maintenance costs, and the 7-week (49-day) deadline.'
    );
  }

  const marks = clamp(scheduleMarks + financialMarks + rationaleMarks, 0, 18);
  return {
    marks,
    maxMarks: 18,
    band: bandFromRatio(marks / 18),
    scheduleMarks,
    financialMarks,
    rationaleMarks,
    strengths,
    improvements,
  };
}

// ============================================================================
// ESP TASK 2: BATH BRANCH NETWORK FAULTS & 4-COLUMN TEST LOG (21 MARKS)
// ============================================================================

export interface EspTask2FtpConfig {
  username: string;
  groupCode: string;
  perms: FtpPermissions;
}

export interface EspTask2TestLogRow {
  id: string;
  description: string;
  expectedOutcome: string;
  actualOutcome: string;
  commentsAndActions: string;
}

export interface EspTask2State {
  portVlans: Record<string, number>;
  wapSsid: string;
  wapSecurityMode: 'Open' | 'WEP' | 'WPA2-PSK-AES';
  wapPassphrase: string;
  httpEnabled: boolean;
  httpsEnabled: boolean;
  ftpAccounts: Record<string, EspTask2FtpConfig>;
  testLogRows: EspTask2TestLogRow[];
  verificationRun: boolean;
}

export function createInitialEspTask2State(): EspTask2State {
  const portVlans: Record<string, number> = {};
  for (const p of ESP_TASK2_SWITCH_PORTS) {
    portVlans[p.portId] = p.initialVlanId;
  }
  const ftpAccounts: Record<string, EspTask2FtpConfig> = {};
  for (const acc of ESP_TASK2_STAFF_ACCOUNTS) {
    ftpAccounts[acc.id] = {
      username: acc.initialUsername,
      groupCode: acc.initialGroupLabel,
      perms: { ...acc.initialPerms },
    };
  }
  return {
    portVlans,
    wapSsid: 'Default',
    wapSecurityMode: 'Open',
    wapPassphrase: '',
    httpEnabled: true,
    httpsEnabled: false,
    ftpAccounts,
    testLogRows: [
      {
        id: 't2-row-1',
        description: '',
        expectedOutcome: '',
        actualOutcome: '',
        commentsAndActions: '',
      },
      {
        id: 't2-row-2',
        description: '',
        expectedOutcome: '',
        actualOutcome: '',
        commentsAndActions: '',
      },
    ],
    verificationRun: false,
  };
}

export function isFtpAccountDisguised(
  realStaffName: string,
  realGroup: string,
  username: string,
  groupCode: string
): boolean {
  const u = username.trim().toLowerCase();
  const g = groupCode.trim().toLowerCase();
  const nameRoot = realStaffName.slice(0, Math.max(4, realStaffName.length - 1)).toLowerCase();
  if (u.length < 3 || g.length < 2) return false;
  if (u.includes(nameRoot)) return false;
  const obviousGroups = ['management', 'booking', 'excursion', 'guide', 'abbey', 'cafe', 'café'];
  if (obviousGroups.some((word) => g.includes(word) || u.includes(word))) return false;
  if (g === realGroup.toLowerCase()) return false;
  return true;
}

export function permsEqual(a: FtpPermissions, b: FtpPermissions): boolean {
  return (
    a.write === b.write &&
    a.read === b.read &&
    a.delete === b.delete &&
    a.rename === b.rename &&
    a.list === b.list
  );
}

export interface EspTask2VerificationReport {
  vlansPassed: number;
  vlansTotal: number;
  wapPassed: boolean;
  webPassed: boolean;
  ftpDisguisedCount: number;
  ftpPermissionsCorrectCount: number;
  ftpTotal: number;
  checks: { id: string; label: string; passed: boolean; detail: string }[];
}

export function runEspTask2Verification(state: EspTask2State): EspTask2VerificationReport {
  let vlansPassed = 0;
  for (const p of ESP_TASK2_SWITCH_PORTS) {
    if (state.portVlans[p.portId] === p.expectedVlanId) vlansPassed += 1;
  }

  const wapPassed =
    state.wapSecurityMode === 'WPA2-PSK-AES' &&
    state.wapSsid.trim().length >= 4 &&
    state.wapSsid.trim().toLowerCase() !== 'default' &&
    state.wapPassphrase.trim().length >= 12;

  const webPassed = !state.httpEnabled && state.httpsEnabled;

  let ftpDisguisedCount = 0;
  let ftpPermissionsCorrectCount = 0;
  const usedUsernames = new Set<string>();
  for (const acc of ESP_TASK2_STAFF_ACCOUNTS) {
    const cfg = state.ftpAccounts[acc.id];
    if (!cfg) continue;
    const unameLower = cfg.username.trim().toLowerCase();
    const unique = unameLower.length >= 3 && !usedUsernames.has(unameLower);
    if (unique) usedUsernames.add(unameLower);
    if (unique && isFtpAccountDisguised(acc.realStaffName, acc.group, cfg.username, cfg.groupCode)) {
      ftpDisguisedCount += 1;
    }
    if (permsEqual(cfg.perms, ESP_TASK2_GROUP_FTP_RIGHTS[acc.group])) {
      ftpPermissionsCorrectCount += 1;
    }
  }

  const checks = [
    {
      id: 'chk-vlans',
      label: 'VLAN 15 / 25 / 35 / 45 Switch Port Segmentation',
      passed: vlansPassed === ESP_TASK2_SWITCH_PORTS.length,
      detail: `${vlansPassed}/${ESP_TASK2_SWITCH_PORTS.length} ports correctly mapped to VLANs 15, 25, 35, 45.`,
    },
    {
      id: 'chk-wap',
      label: 'Wireless Access Point Hardening (WPA2-PSK AES)',
      passed: wapPassed,
      detail: wapPassed
        ? `Hardened SSID "${state.wapSsid}" with WPA2-PSK AES and strong passphrase.`
        : 'Requires non-default SSID, WPA2-PSK AES encryption, and a 12+ character passphrase.',
    },
    {
      id: 'chk-web',
      label: 'Unencrypted Web Services Disabled (HTTP Off / HTTPS On)',
      passed: webPassed,
      detail: webPassed
        ? 'HTTP (port 80) disabled and HTTPS (port 443) enabled.'
        : 'Disable unencrypted HTTP and enable encrypted HTTPS.',
    },
    {
      id: 'chk-ftp-disguise',
      label: 'FTP Usernames & Group Labels Disguised (All 9 Staff)',
      passed: ftpDisguisedCount === ESP_TASK2_STAFF_ACCOUNTS.length,
      detail: `${ftpDisguisedCount}/${ESP_TASK2_STAFF_ACCOUNTS.length} accounts use unique, non-obvious usernames & opaque group codes.`,
    },
    {
      id: 'chk-ftp-perms',
      label: 'FTP Group RBAC Permissions Matrix (All 9 Staff)',
      passed: ftpPermissionsCorrectCount === ESP_TASK2_STAFF_ACCOUNTS.length,
      detail: `${ftpPermissionsCorrectCount}/${ESP_TASK2_STAFF_ACCOUNTS.length} accounts match the Bath branch RBAC specification.`,
    },
  ];

  return {
    vlansPassed,
    vlansTotal: ESP_TASK2_SWITCH_PORTS.length,
    wapPassed,
    webPassed,
    ftpDisguisedCount,
    ftpPermissionsCorrectCount,
    ftpTotal: ESP_TASK2_STAFF_ACCOUNTS.length,
    checks,
  };
}

export interface EspTask2Eval {
  marks: number;
  maxMarks: number;
  band: TLevelBand;
  networkFixMarks: number;
  testLogMarks: number;
  verification: EspTask2VerificationReport;
  strengths: string[];
  improvements: string[];
}

export function evaluateEspTask2(state: EspTask2State): EspTask2Eval {
  const verification = runEspTask2Verification(state);
  const strengths: string[] = [];
  const improvements: string[] = [];

  // Technical network fixes: 14 marks total
  // VLANs (4m) + WAP (2m) + HTTP/HTTPS (2m) + FTP Disguising (3m) + FTP RBAC (3m)
  const vlanMarks = Math.round((verification.vlansPassed / verification.vlansTotal) * 4);
  const wapMarks = verification.wapPassed ? 2 : 0;
  const webMarks = verification.webPassed ? 2 : 0;
  const disguiseMarks = Math.round((verification.ftpDisguisedCount / verification.ftpTotal) * 3);
  const permMarks = Math.round(
    (verification.ftpPermissionsCorrectCount / verification.ftpTotal) * 3
  );
  const networkFixMarks = clamp(
    vlanMarks + wapMarks + webMarks + disguiseMarks + permMarks,
    0,
    14
  );

  if (vlanMarks === 4) {
    strengths.push('All 6 PCs and the tablet WAP are accurately assigned to VLANs 15, 25, 35, and 45.');
  } else {
    improvements.push(
      `Correct remaining VLAN port assignments (${verification.vlansPassed}/${verification.vlansTotal} passed).`
    );
  }

  if (wapMarks === 2) {
    strengths.push(
      'Wireless Access Point hardened with WPA2-PSK AES, custom SSID, and strong passphrase.'
    );
  } else {
    improvements.push(
      'Harden the WAP with WPA2-PSK AES, a custom SSID, and a passphrase of 12+ characters.'
    );
  }

  if (webMarks === 2) {
    strengths.push('Unencrypted HTTP service disabled with HTTPS enabled.');
  } else {
    improvements.push('Disable unencrypted HTTP and enable HTTPS on the Bath branch server.');
  }

  if (disguiseMarks === 3 && permMarks === 3) {
    strengths.push(
      'All 9 FTP accounts are cleanly obfuscated and strictly match the Management/Bookings/Excursion Guides/Abbey Café RBAC table.'
    );
  } else {
    improvements.push(
      `Check FTP accounts: ${verification.ftpDisguisedCount}/9 disguised without revealing names/roles, ${verification.ftpPermissionsCorrectCount}/9 exact RBAC permissions.`
    );
  }

  // 4-Column Test Log quality: 7 marks total
  const completeRows = state.testLogRows.filter(
    (r) =>
      r.description.trim().length >= 12 &&
      r.expectedOutcome.trim().length >= 12 &&
      r.actualOutcome.trim().length >= 12 &&
      r.commentsAndActions.trim().length >= 12
  );
  const logText = completeRows
    .map((r) => `${r.description} ${r.expectedOutcome} ${r.actualOutcome} ${r.commentsAndActions}`)
    .join(' ')
    .toLowerCase();

  let testLogMarks = 0;
  if (completeRows.length >= 5) testLogMarks += 3;
  else if (completeRows.length >= 3) testLogMarks += 2;
  else if (completeRows.length >= 1) testLogMarks += 1;

  const domainsCovered = [
    /vlan|15|25|35|45/.test(logText),
    /wap|wireless|wifi|wpa2|ssid/.test(logText),
    /http|https|unencrypted|web/.test(logText),
    /ftp|disguis|obfuscat|permission|delete|rename|rbac/.test(logText),
  ].filter(Boolean).length;

  testLogMarks += domainsCovered; // up to 4 marks (total 7)
  testLogMarks = clamp(testLogMarks, 0, 7);

  if (testLogMarks >= 6) {
    strengths.push(
      '4-column Test Log thoroughly documents tests, expected vs actual outcomes, fixes, and re-tests across all security domains.'
    );
  } else {
    improvements.push(
      'Complete at least 5 detailed Test Log rows covering VLANs, WAP security, HTTP/HTTPS, FTP disguising, and FTP permissions.'
    );
  }

  const marks = clamp(networkFixMarks + testLogMarks, 0, 21);
  return {
    marks,
    maxMarks: 21,
    band: bandFromRatio(marks / 21),
    networkFixMarks,
    testLogMarks,
    verification,
    strengths,
    improvements,
  };
}

// ============================================================================
// ESP TASK 3: BATH VISITOR INFO HUB & ABBEY TERRACE CAFÉ SECURITY PLAN (18 MARKS)
// ============================================================================

export interface EspTask3PlanRow {
  id: string;
  areaOfRisk: string;
  actionToReduceRisk: string;
  furtherDetails: string;
}

export interface EspTask3State {
  rows: EspTask3PlanRow[];
}

export function createInitialEspTask3State(): EspTask3State {
  return {
    rows: [
      { id: 'sp-1', areaOfRisk: '', actionToReduceRisk: '', furtherDetails: '' },
      { id: 'sp-2', areaOfRisk: '', actionToReduceRisk: '', furtherDetails: '' },
      { id: 'sp-3', areaOfRisk: '', actionToReduceRisk: '', furtherDetails: '' },
    ],
  };
}

export interface EspTask3Eval {
  marks: number;
  maxMarks: number;
  band: TLevelBand;
  coverageMarks: number;
  technicalDepthMarks: number;
  qocMarks: number;
  coveredZoneIds: string[];
  hasExternalThreatCoverage: boolean;
  strengths: string[];
  improvements: string[];
}

export function evaluateEspTask3(state: EspTask3State): EspTask3Eval {
  const validRows = state.rows.filter(
    (r) =>
      r.areaOfRisk.trim().length >= 8 &&
      r.actionToReduceRisk.trim().length >= 15 &&
      r.furtherDetails.trim().length >= 25
  );
  const fullText = validRows
    .map((r) => `${r.areaOfRisk} ${r.actionToReduceRisk} ${r.furtherDetails}`)
    .join(' ')
    .toLowerCase();

  const zoneMatchers: Record<string, RegExp> = {
    'qr-codes': /qr|quish|sticker|tamper|table|courtyard|plaque/,
    'info-point': /info(rmation)?\s*(point|terminal)|kiosk|usb|lockdown/,
    'tablets-wap': /wap|wireless|wifi|wi-fi|tablet|wpa2|wpa3|ssid|mdm/,
    'cafe-till': /till|pos|payment|pci|card|caf[eé]|abbey/,
    'sales-pcs': /booking(s)?\s*pc|sales\s*pc|screen\s*filter|shoulder|special\s*category|accessibility|gdpr|mfa|rbac/,
    servers: /file\s*server|back-?up|encrypt|off-?site|3-2-1|locked\s*room/,
    'external-perimeter': /outside|external|wardriv|rogue\s*ap|evil\s*twin|firewall|ids|ips|tailgat|perimeter|signal\s*bleed/,
  };

  const coveredZoneIds = ESP_TASK3_NETWORK_ZONES.filter((z) =>
    zoneMatchers[z.id]?.test(fullText)
  ).map((z) => z.id);
  const hasExternalThreatCoverage = coveredZoneIds.includes('external-perimeter');

  // Coverage of internal & external threats: 8 marks
  const coverageMarks = clamp(
    Math.min(6, coveredZoneIds.length) + (hasExternalThreatCoverage ? 2 : 0),
    0,
    8
  );

  // Third-party technical implementation detail: 6 marks
  const techTerms = [
    /vlan|segment/,
    /wpa2|wpa3|aes|tls|https|bitlocker|encrypt/,
    /firewall|acl|port.?security|802\.1x|ids|ips/,
    /mdm|remote\s*wipe|kiosk|usb/,
    /gdpr|pci|iso|ncsc|least\s*privilege|rbac|mfa/,
    /3-2-1|immutable|off-?site|back-?up/,
  ].filter((rx) => rx.test(fullText)).length;
  const technicalDepthMarks = clamp(techTerms, 0, 6);

  // Quality of Communication (clarity, structured detail, third-party readiness): 4 marks
  const avgDetailLen =
    validRows.length > 0
      ? validRows.reduce((acc, r) => acc + r.furtherDetails.trim().length, 0) / validRows.length
      : 0;
  let qocMarks = 0;
  if (validRows.length >= 5) qocMarks += 2;
  else if (validRows.length >= 3) qocMarks += 1;
  if (avgDetailLen >= 80) qocMarks += 2;
  else if (avgDetailLen >= 45) qocMarks += 1;

  const strengths: string[] = [];
  const improvements: string[] = [];
  if (coveredZoneIds.length >= 5) {
    strengths.push(`Comprehensive coverage across ${coveredZoneIds.length}/7 Bath Network Plan zones.`);
  } else {
    improvements.push(
      `Cover more Bath Network Plan zones (${coveredZoneIds.length}/7 covered — include QR tables, Visitor Info Terminal, Bookings Tablets/WAP, Abbey Café Till, Bookings PCs, Servers, and Outside threats).`
    );
  }
  if (hasExternalThreatCoverage) {
    strengths.push(
      'Explicitly addresses threats from outside the building (e.g., Wi-Fi bleed, rogue APs, perimeter firewall/physical entry).'
    );
  } else {
    improvements.push(
      'Add specific protection against threats originating OUTSIDE the building (mandatory Task 3 brief requirement).'
    );
  }
  if (technicalDepthMarks >= 5 && qocMarks >= 3) {
    strengths.push(
      'High Quality of Communication — precise technical controls a third-party engineer could implement directly.'
    );
  } else {
    improvements.push(
      'Expand "Further details" with exact protocols/configurations (VLANs, WPA2/WPA3, TLS/AES-256, ACLs, UK GDPR Art. 9) so a third party can implement your plan.'
    );
  }

  const marks = clamp(coverageMarks + technicalDepthMarks + qocMarks, 0, 18);
  return {
    marks,
    maxMarks: 18,
    band: bandFromRatio(marks / 18),
    coverageMarks,
    technicalDepthMarks,
    qocMarks,
    coveredZoneIds,
    hasExternalThreatCoverage,
    strengths,
    improvements,
  };
}

// ============================================================================
// ESP TASK 4A: DURHAM BRANCH NETWORK EXTENSION & CLI LAB (23 MARKS)
// ============================================================================

export interface EspTask4aState {
  portAllocations: Record<
    string,
    { target: string; portSecurity: boolean; shutdown: boolean }
  >;
  firewallEnabled: boolean;
  selectedFirewallRuleIds: string[];
  subnetInfoHubStaff: string;
  subnetInfoPoints: string;
  subnetRestaurantTablets: string;
  staticServersConfigured: boolean;
  dhcpScopesConfigured: boolean;
  scalabilityNote: string;
  cliCommandsExecuted: string[];
}

export function createInitialEspTask4aState(): EspTask4aState {
  const portAllocations: EspTask4aState['portAllocations'] = {};
  for (const p of ESP_TASK4A_SWITCH_PORTS) {
    portAllocations[p.portId] = {
      target: p.options[p.options.length - 1],
      portSecurity: false,
      shutdown: false,
    };
  }
  return {
    portAllocations,
    firewallEnabled: false,
    selectedFirewallRuleIds: [],
    subnetInfoHubStaff: '',
    subnetInfoPoints: '',
    subnetRestaurantTablets: '',
    staticServersConfigured: false,
    dhcpScopesConfigured: false,
    scalabilityNote: '',
    cliCommandsExecuted: [],
  };
}

function isValidPrivateCidr(cidr: string): boolean {
  const trimmed = cidr.trim();
  const match = trimmed.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/);
  if (!match) return false;
  const [, a, b, c, d, mask] = match.map(Number);
  if ([a, b, c, d].some((oct) => oct < 0 || oct > 255)) return false;
  if (mask < 16 || mask > 28) return false;
  const isRfc1918 =
    a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
  return isRfc1918;
}

export interface EspTask4aEval {
  marks: number;
  maxMarks: number;
  band: TLevelBand;
  topologyMarks: number;
  unauthDeviceMarks: number;
  firewallMarks: number;
  ipAndScaleMarks: number;
  cliMarks: number;
  readOnlySummary: string;
  strengths: string[];
  improvements: string[];
}

export function evaluateEspTask4a(state: EspTask4aState): EspTask4aEval {
  const strengths: string[] = [];
  const improvements: string[] = [];

  // 1. Dedicated Switch Topology (6 marks)
  let correctTargets = 0;
  for (const spec of ESP_TASK4A_SWITCH_PORTS) {
    if (state.portAllocations[spec.portId]?.target === spec.expectedTarget) {
      correctTargets += 1;
    }
  }
  const topologyMarks = Math.round((correctTargets / ESP_TASK4A_SWITCH_PORTS.length) * 6);
  if (topologyMarks === 6) {
    strengths.push(
      'Dedicated Durham switch (DUR-HUB-SW1) connects all required endpoints (central switch, Visitor Hub switch, 2 PCs, 2 Public Terminals, 4 Tea Room tablets + reserved spare ports).'
    );
  } else {
    improvements.push(
      `Review dedicated switch port connections (${correctTargets}/${ESP_TASK4A_SWITCH_PORTS.length} correct).`
    );
  }

  // 2. Prevent Unauthorised Devices (5 marks)
  let unauthDeviceMarks = 0;
  const activeSecurityPorts = ESP_TASK4A_SWITCH_PORTS.filter((p) => p.expectedPortSecurity);
  const securedActiveCount = activeSecurityPorts.filter(
    (p) => state.portAllocations[p.portId]?.portSecurity
  ).length;
  unauthDeviceMarks += Math.round((securedActiveCount / activeSecurityPorts.length) * 3);
  const unusedShut = Boolean(state.portAllocations['Fa0/6–0/24']?.shutdown);
  if (unusedShut) unauthDeviceMarks += 2;
  if (unauthDeviceMarks === 5) {
    strengths.push(
      'Port security enforced on active access ports and unused spare ports administratively shut down.'
    );
  } else {
    improvements.push(
      'Enable switch port-security on PC/Terminal/WAP access ports AND shut down unused spare ports (Fa0/6–0/24).'
    );
  }

  // 3. Firewall Protection (5 marks)
  let firewallMarks = 0;
  const hasTrap = state.selectedFirewallRuleIds.includes('fw-permit-any-trap');
  const essentialIds = ESP_TASK4A_FIREWALL_RULES.filter((r) => r.isEssential).map((r) => r.id);
  const essentialHit = essentialIds.filter((id) =>
    state.selectedFirewallRuleIds.includes(id)
  ).length;
  if (state.firewallEnabled) firewallMarks += 1;
  firewallMarks += essentialHit;
  if (hasTrap) firewallMarks = Math.max(0, firewallMarks - 3);
  firewallMarks = clamp(firewallMarks, 0, 5);
  if (firewallMarks === 5) {
    strengths.push(
      'Firewall enabled with least-privilege segmentation isolating Public Visitor Terminals & Tea Room Tablets from internal servers.'
    );
  } else {
    improvements.push(
      hasTrap
        ? 'Remove the dangerous "PERMIT IP ANY ANY" rule and enforce least-privilege firewall rules.'
        : 'Enable the firewall and apply all 4 essential isolation/default-deny rules.'
    );
  }

  // 4. Secure IP Addressing & Scalability (4 marks)
  const validSubnets = [
    state.subnetInfoHubStaff,
    state.subnetInfoPoints,
    state.subnetRestaurantTablets,
  ].filter(isValidPrivateCidr);
  const uniqueSubnets = new Set(validSubnets.map((s) => s.trim())).size;
  let ipAndScaleMarks = 0;
  if (uniqueSubnets === 3) ipAndScaleMarks += 2;
  else if (uniqueSubnets >= 1) ipAndScaleMarks += 1;
  if (state.staticServersConfigured && state.dhcpScopesConfigured) ipAndScaleMarks += 1;
  if (
    state.scalabilityNote.trim().length >= 35 &&
    /(cidr|\/24|\/25|spare|port|vlan|expand|grow|future|trunk|subnet)/i.test(state.scalabilityNote)
  ) {
    ipAndScaleMarks += 1;
  }
  if (ipAndScaleMarks === 4) {
    strengths.push(
      'Unique private RFC 1918 subnets, static server IPs, DHCP scopes, and clear scalability headroom configured.'
    );
  } else {
    improvements.push(
      'Enter 3 distinct RFC 1918 subnets (e.g. 10.45.55.0/24, 10.45.65.0/24, 10.45.45.0/24), enable static servers + DHCP, and document scalability.'
    );
  }

  // 5. Cisco CLI Hardening Verification (3 marks)
  const cliJoined = state.cliCommandsExecuted.join('\n').toLowerCase();
  const cliChecks = [
    /vlan\s+(45|55|65)/.test(cliJoined),
    /switchport\s+port-security|port-security/.test(cliJoined),
    /shutdown|access-list|ip\s+access-group|copy\s+run|wr/.test(cliJoined),
  ].filter(Boolean).length;
  const cliMarks = clamp(cliChecks, 0, 3);
  if (cliMarks === 3) {
    strengths.push(
      'CLI hardening commands executed cleanly for VLANs, switch port-security, and shutdown/ACL persistence.'
    );
  } else {
    improvements.push(
      'Complete the interactive Cisco IOS CLI exercise (create VLANs 45/55/65, apply switchport port-security, shut unused ports & save config).'
    );
  }

  const marks = clamp(
    topologyMarks + unauthDeviceMarks + firewallMarks + ipAndScaleMarks + cliMarks,
    0,
    23
  );

  const readOnlySummary = [
    'DURHAM BRANCH TASK 4A — CANDIDATE READ-ONLY EVIDENCE SNAPSHOT',
    `• Dedicated Switch Ports (DUR-HUB-SW1): ${correctTargets}/${ESP_TASK4A_SWITCH_PORTS.length} aligned (` +
      ESP_TASK4A_SWITCH_PORTS.map(
        (p) =>
          `${p.portId}=${state.portAllocations[p.portId]?.target ?? 'Unset'}${
            state.portAllocations[p.portId]?.portSecurity ? ' [PortSec]' : ''
          }${state.portAllocations[p.portId]?.shutdown ? ' [Shutdown]' : ''}`
      ).join('; ') +
      ')',
    `• Firewall: ${state.firewallEnabled ? 'ENABLED' : 'DISABLED'} · Active Rules (${state.selectedFirewallRuleIds.length}): ${
      state.selectedFirewallRuleIds.length > 0
        ? state.selectedFirewallRuleIds.join(', ')
        : 'None selected'
    }`,
    `• Secure IP Subnets: Visitor Hub Staff=${state.subnetInfoHubStaff || 'Not set'} | Public Terminals=${
      state.subnetInfoPoints || 'Not set'
    } | Viaduct Tea Room=${state.subnetRestaurantTablets || 'Not set'} | Static Servers=${
      state.staticServersConfigured ? 'Yes' : 'No'
    } | DHCP=${state.dhcpScopesConfigured ? 'Yes' : 'No'}`,
    `• Scalability Design: ${state.scalabilityNote.trim() || 'No scalability note recorded.'}`,
    `• Cisco CLI Commands Logged (${state.cliCommandsExecuted.length}): ${
      state.cliCommandsExecuted.slice(-8).join(' ; ') || 'None'
    }`,
  ].join('\n');

  return {
    marks,
    maxMarks: 23,
    band: bandFromRatio(marks / 23),
    topologyMarks,
    unauthDeviceMarks,
    firewallMarks,
    ipAndScaleMarks,
    cliMarks,
    readOnlySummary,
    strengths,
    improvements,
  };
}

// ============================================================================
// ESP TASK 4B: REFLECTIVE EVALUATION (9 MARKS)
// ============================================================================

export interface EspTask4bState {
  meetsRequirementsReview: string;
  furtherDevelopmentReview: string;
}

export function createInitialEspTask4bState(): EspTask4bState {
  return {
    meetsRequirementsReview: '',
    furtherDevelopmentReview: '',
  };
}

export interface EspTask4bEval {
  marks: number;
  maxMarks: number;
  band: TLevelBand;
  meetsReqMarks: number;
  furtherDevMarks: number;
  evidenceCitationMarks: number;
  strengths: string[];
  improvements: string[];
}

export function evaluateEspTask4b(state: EspTask4bState): EspTask4bEval {
  const meets = state.meetsRequirementsReview.trim();
  const dev = state.furtherDevelopmentReview.trim();
  const meetsLow = meets.toLowerCase();
  const devLow = dev.toLowerCase();
  const combinedLow = `${meetsLow} ${devLow}`;

  const strengths: string[] = [];
  const improvements: string[] = [];

  // 1. Judgements + rationale on meeting Task 4a security requirements (4 marks)
  const reqThemes = [
    /switch|dedicated|trunk|visitor\s*hub|info(rmation)?\s*hub|tablet|tea\s*room/,
    /unauthoris|port.?security|mac|shutdown|unused\s*port|802\.1x/,
    /firewall|acl|isolat|deny|allow|threat/,
    /ip\s*address|subnet|rfc\s*1918|10\.|172\.|192\.168|dhcp|static|scalab|\/24|spare/,
  ].filter((rx) => rx.test(meetsLow)).length;

  let meetsReqMarks = 0;
  if (meets.length >= 160 && reqThemes >= 4) meetsReqMarks = 4;
  else if (meets.length >= 110 && reqThemes >= 3) meetsReqMarks = 3;
  else if (meets.length >= 60 && reqThemes >= 2) meetsReqMarks = 2;
  else if (meets.length >= 25 && reqThemes >= 1) meetsReqMarks = 1;

  if (meetsReqMarks >= 3) {
    strengths.push(
      'Evaluates how well Task 4a satisfies the Durham switch, unauthorised-device, firewall, IP, and scalability requirements.'
    );
  } else {
    improvements.push(
      'Evaluate all 5 Durham security requirements explicitly (dedicated switch, unauthorised device blocking, firewall, secure IPs, and scalability) with clear rationale.'
    );
  }

  // 2. Judgements + rationale on further development (3 marks)
  const futureIdeas = [
    /802\.1x|radius|wpa3|nac/,
    /ids|ips|siem|monitoring|log|soc/,
    /redundan|failover|ups|high\s*availab|dual\s*link|etherchannel/,
    /pci|pos|dmz|zero\s*trust|micro-?segment/,
    /off-?site|cloud\s*back-?up|immutable|dr|3-2-1|penetration\s*test|audit/,
  ].filter((rx) => rx.test(devLow)).length;

  let furtherDevMarks = 0;
  if (dev.length >= 140 && futureIdeas >= 3) furtherDevMarks = 3;
  else if (dev.length >= 80 && futureIdeas >= 2) furtherDevMarks = 2;
  else if (dev.length >= 30 && futureIdeas >= 1) furtherDevMarks = 1;

  if (furtherDevMarks >= 2) {
    strengths.push(
      'Proposes justified future developments (e.g., 802.1X/WPA3, IDS/IPS/SIEM, redundancy/UPS, immutable off-site backups).'
    );
  } else {
    improvements.push(
      'Suggest at least 3 concrete further developments with rationale (e.g., 802.1X RADIUS/WPA3, IDS/IPS & SIEM, redundant uplinks/UPS, immutable off-site backups).'
    );
  }

  // 3. Specific examples & balanced rationale language (2 marks)
  const hasSpecificExample =
    /(vlan\s*\d+|fa0\/|gi0\/|10\.\d+|172\.\d+|192\.168\.|\/24|\/25|sticky|tcp\s*443|deny\s*any|for example|e\.g\.|such as)/i.test(
      combinedLow
    );
  const hasRationaleLanguage =
    /(because|therefore|this ensures|however|limitation|trade-?off|although|mitigat|reduces the risk)/i.test(
      combinedLow
    );
  const evidenceCitationMarks = (hasSpecificExample ? 1 : 0) + (hasRationaleLanguage ? 1 : 0);

  if (evidenceCitationMarks === 2) {
    strengths.push('Supports judgements with concrete Task 4a examples and balanced critical rationale.');
  } else {
    improvements.push(
      'Cite specific examples from your read-only Task 4a evidence (VLAN IDs, ports, subnets, firewall rules) and explain WHY (rationale & trade-offs).'
    );
  }

  const marks = clamp(meetsReqMarks + furtherDevMarks + evidenceCitationMarks, 0, 9);
  return {
    marks,
    maxMarks: 9,
    band: bandFromRatio(marks / 9),
    meetsReqMarks,
    furtherDevMarks,
    evidenceCitationMarks,
    strengths,
    improvements,
  };
}

// ============================================================================
// UNIFIED REPORT & DOSSIER BUILDERS (COMPATIBLE WITH TUTOR CONSOLE & FIRESTORE)
// ============================================================================

export function buildEspFinalReport(params: {
  scenarioId: EspCloudScenarioId;
  mode: GameMode;
  marks: number;
  maxMarks: number;
  subPercents: [number, number, number];
  subBands: [TLevelBand, TLevelBand, TLevelBand];
  elapsedSeconds: number;
  strengths: string[];
  improvements: string[];
}): FinalExamReport {
  const {
    scenarioId,
    mode,
    marks,
    maxMarks,
    subPercents,
    subBands,
    elapsedSeconds,
    strengths,
    improvements,
  } = params;
  const meta = Object.values(ESP_19601_META).find((m) => m.scenarioId === scenarioId);
  const overallPercent = Math.round((marks / Math.max(1, maxMarks)) * 100);
  const grade = gradeFromPercent(overallPercent);

  return {
    scenarioId,
    scenarioTitle: meta
      ? `Core ESP Mock · ${meta.taskLabel}: ${meta.title} (Bramwell & Crest)`
      : scenarioId,
    mode,
    responseFormat: 'written',
    totalPoints: marks,
    maxPoints: maxMarks,
    overallPercent,
    grade,
    task1aPercent: subPercents[0],
    task1aBand: subBands[0],
    task1bPercent: subPercents[1],
    task1bBand: subBands[1],
    task1cPercent: subPercents[2],
    task1cBand: subBands[2],
    budgetSpent: 0,
    budgetLimit: 0,
    averageInherentRisk: 0,
    averageResidualRisk: 0,
    elapsedSeconds,
    evidenceBonusPoints: 0,
    pushbackBonusPoints: 0,
    attacksBlocked: Math.max(1, Math.round((overallPercent / 100) * 5)),
    totalAttacks: 5,
    simulatedLossGbp: 0,
    poScores: {
      po1: subPercents[0],
      po2: subPercents[1],
      po3: subPercents[2],
    },
    strengths: strengths.length > 0 ? strengths : ['Attempt submitted for tutor review.'],
    improvements:
      improvements.length > 0
        ? improvements
        : ['Strong Band 3 evidence matching the Core ESP practice rubric.'],
  };
}

// ============================================================================
// LOCAL STORAGE DRAFT PERSISTENCE FOR CORE ESP PRACTICE SUITE
// ============================================================================

const ESP_DRAFT_KEY = 'sentinel_brief_esp_practice_draft_v2';

export interface EspMoseyDraftBundle {
  task1: EspTask1State;
  task2: EspTask2State;
  task3: EspTask3State;
  task4a: EspTask4aState;
  task4b: EspTask4bState;
  task4aLockedSnapshot?: string;
  elapsedSecondsByTask: Record<string, number>;
  updatedAtIso: string;
}

export function loadEspMoseyDraft(): EspMoseyDraftBundle | null {
  try {
    if (typeof window === 'undefined') return null;
    const raw = window.localStorage.getItem(ESP_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as EspMoseyDraftBundle;
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveEspMoseyDraft(bundle: EspMoseyDraftBundle): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(ESP_DRAFT_KEY, JSON.stringify(bundle));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearEspMoseyDraft(): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.removeItem(ESP_DRAFT_KEY);
  } catch {
    // Ignore
  }
}
