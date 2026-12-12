import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Clock,
  Download,
  EyeOff,
  Radio,
  Search,
  UserCheck,
  UserX,
} from 'lucide-react';
import type { StudentAccountRecord } from '../game/cloudService';
import {
  buildLiveAttendanceCsv,
  buildLiveMonitorRows,
  formatDurationShort,
  formatRelativeTimeAgo,
  LiveMonitorSortKey,
  sortLiveMonitorRows,
  StudentPresenceRecord,
  summarizeLiveClassroom,
} from '../game/presenceEngine';
import { soundFx } from '../game/sound';

interface TutorLiveMonitorProps {
  accounts: StudentAccountRecord[];
  presenceByStudentId: Record<string, StudentPresenceRecord>;
  streamError?: string;
}

type StatusFilter = 'all' | 'connected' | 'active' | 'attention' | 'offline';
type YearFilter = 'all' | 'year1' | 'year2';

export function TutorLiveMonitor({
  accounts,
  presenceByStudentId,
  streamError,
}: TutorLiveMonitorProps) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [yearFilter, setYearFilter] = useState<YearFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [cohortFilter, setCohortFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<LiveMonitorSortKey>('status');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Local 1-second tick smoothly advances live active/idle durations between 30s heartbeats
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const allRows = useMemo(
    () => buildLiveMonitorRows(accounts, presenceByStudentId, nowMs),
    [accounts, presenceByStudentId, nowMs]
  );

  const cohorts = useMemo(() => {
    const set = new Set<string>();
    for (const row of allRows) {
      if (row.cohortLabel) set.add(row.cohortLabel);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [allRows]);

  const yearScopedRows = useMemo(() => {
    return allRows.filter((row) => {
      if (yearFilter !== 'all' && row.yearGroup !== yearFilter) return false;
      if (cohortFilter !== 'all' && row.cohortLabel !== cohortFilter) return false;
      return true;
    });
  }, [allRows, yearFilter, cohortFilter]);

  const summary = useMemo(() => summarizeLiveClassroom(yearScopedRows), [yearScopedRows]);

  const visibleRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = yearScopedRows.filter((row) => {
      if (statusFilter === 'connected' && !row.isConnected) return false;
      if (statusFilter === 'active' && row.effectiveStatus !== 'active') return false;
      if (
        statusFilter === 'attention' &&
        row.effectiveStatus !== 'idle' &&
        row.effectiveStatus !== 'hidden'
      ) {
        return false;
      }
      if (
        statusFilter === 'offline' &&
        row.effectiveStatus !== 'offline' &&
        row.effectiveStatus !== 'never_connected'
      ) {
        return false;
      }
      if (q) {
        const hay = `${row.studentId} ${row.cohortLabel} ${row.activityTitle} ${row.activityDetail}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return sortLiveMonitorRows(filtered, sortBy);
  }, [yearScopedRows, statusFilter, searchQuery, sortBy]);

  const handleDownloadAttendanceCsv = () => {
    soundFx.playClick();
    const csv = buildLiveAttendanceCsv(visibleRows, nowMs);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sentinel-brief-live-classroom-${new Date(nowMs).toISOString().slice(0, 16).replace(/[:T]/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5" data-testid="tutor-live-monitor">
      {/* Live Stream Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-emerald-400">
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              <span>LIVE CLASSROOM STREAM</span>
            </span>
            <span className="text-xs text-slate-500">·</span>
            <span className="text-xs text-slate-400">
              Real-time presence across Year 1 &amp; Year 2 (Idle after 60s · Offline after 75s)
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Monitor who is connected right now, what quiz or mock task each student has open, how
            long they have been active vs. idle, and when they switch away from the tab.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadAttendanceCsv}
          disabled={visibleRows.length === 0}
          data-testid="export-live-attendance-csv-btn"
          className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export Live Snapshot (CSV)</span>
        </button>
      </div>

      {streamError && (
        <div
          role="alert"
          className="p-3.5 rounded-lg bg-rose-950/35 border border-rose-500/50 text-xs text-rose-200 flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          <span>{streamError}</span>
        </div>
      )}

      {/* 5-Metric Live Classroom KPI Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="p-4 rounded-xl bg-[#0D1521] border border-emerald-500/35">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Connected Now</span>
            <UserCheck className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5 font-mono">
            <span className="text-2xl font-bold text-slate-50 tabular-nums">
              {summary.connectedCount}
            </span>
            <span className="text-xs text-slate-500 tabular-nums">/ {summary.totalStudents}</span>
          </div>
          <div className="mt-1 text-[11px] font-mono text-slate-400 tabular-nums">
            Y1: {summary.year1Connected} · Y2: {summary.year2Connected}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#0D1521] border border-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Actively Working</span>
            <Activity className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-emerald-300 tabular-nums">
            {summary.activeCount}
          </div>
          <div className="mt-1 text-[11px] font-mono text-slate-400 tabular-nums">
            {summary.avgEngagementPercent !== null
              ? `Avg focus: ${summary.avgEngagementPercent}%`
              : 'Waiting for active students'}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#0D1521] border border-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Tab Away</span>
            <EyeOff className="w-4 h-4 text-rose-400" />
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-rose-300 tabular-nums">
            {summary.hiddenCount}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Browser tab hidden / switched</div>
        </div>

        <div className="p-4 rounded-xl bg-[#0D1521] border border-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Idle (60s+)</span>
            <Clock className="w-4 h-4 text-amber-400" />
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-amber-300 tabular-nums">
            {summary.idleCount}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">No keyboard or mouse activity</div>
        </div>

        <div className="p-4 rounded-xl bg-[#0D1521] border border-slate-800 col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Offline / Not Joined</span>
            <UserX className="w-4 h-4 text-slate-500" />
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-slate-300 tabular-nums">
            {summary.offlineCount}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">Signed out or disconnected</div>
        </div>
      </div>

      {/* Filters & Sorting Bar */}
      <div className="p-3.5 rounded-xl bg-[#0D1521] border border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Year Filter */}
          <div
            className="inline-flex items-center rounded-lg bg-[#090F18] border border-slate-800 p-0.5"
            role="group"
            aria-label="Filter live monitor by year"
          >
            {(
              [
                { id: 'all', label: 'All Years' },
                { id: 'year1', label: 'Year 1' },
                { id: 'year2', label: 'Year 2' },
              ] as { id: YearFilter; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setYearFilter(opt.id)}
                data-testid={`live-year-filter-${opt.id}`}
                className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  yearFilter === opt.id
                    ? opt.id === 'year1'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-sky-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Status Filter */}
          <div
            className="inline-flex flex-wrap items-center rounded-lg bg-[#090F18] border border-slate-800 p-0.5"
            role="group"
            aria-label="Filter live monitor by status"
          >
            {(
              [
                { id: 'all', label: `All (${yearScopedRows.length})` },
                { id: 'connected', label: `Connected (${summary.connectedCount})` },
                { id: 'active', label: `Active (${summary.activeCount})` },
                {
                  id: 'attention',
                  label: `Idle / Away (${summary.idleCount + summary.hiddenCount})`,
                },
                { id: 'offline', label: `Offline (${summary.offlineCount})` },
              ] as { id: StatusFilter; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                data-testid={`live-status-filter-${opt.id}`}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === opt.id
                    ? 'bg-slate-700 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {cohorts.length > 1 && (
            <select
              value={cohortFilter}
              onChange={(e) => setCohortFilter(e.target.value)}
              aria-label="Filter by cohort"
              className="rounded-lg bg-[#090F18] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-200"
            >
              <option value="all">All Cohorts</option>
              {cohorts.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          )}

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as LiveMonitorSortKey)}
            aria-label="Sort live monitor students"
            className="rounded-lg bg-[#090F18] border border-slate-700 px-2.5 py-1.5 text-xs text-slate-200"
          >
            <option value="status">Sort: Live Status</option>
            <option value="idle">Sort: Longest Idle</option>
            <option value="active">Sort: Most Active</option>
            <option value="tabSwitches">Sort: Tab Switches</option>
            <option value="studentId">Sort: Student ID</option>
          </select>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ID or task..."
              aria-label="Search students or current activity"
              className="w-44 rounded-lg bg-[#090F18] border border-slate-700 pl-8 pr-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
            />
          </div>
        </div>
      </div>

      {/* Live Student Activity Table */}
      {visibleRows.length === 0 ? (
        <div className="p-8 rounded-xl bg-[#0D1521] border border-slate-800 text-center space-y-1.5">
          <p className="text-sm font-semibold text-slate-200">
            {accounts.length === 0
              ? 'No Student IDs provisioned yet'
              : 'No students match the current filter'}
          </p>
          <p className="text-xs text-slate-400">
            {accounts.length === 0
              ? 'Generate Year 1 or Year 2 Student IDs in the Student IDs tab — their live status will stream here automatically as soon as they sign in.'
              : 'Try switching the year or status filter above to see the rest of your classroom.'}
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-800 bg-[#0D1521] overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="border-b border-slate-800 bg-[#101927] text-[11px] font-mono uppercase tracking-wider text-slate-400">
                <th className="py-3 px-4">Student ID</th>
                <th className="py-3 px-4">Live Status</th>
                <th className="py-3 px-4">Current Activity</th>
                <th className="py-3 px-4">Active / Idle</th>
                <th className="py-3 px-4">Focus</th>
                <th className="py-3 px-4 text-right">Tab Away</th>
                <th className="py-3 px-4 text-right">Last Seen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-xs">
              {visibleRows.map((row) => {
                const statusDot =
                  row.effectiveStatus === 'active'
                    ? 'bg-emerald-400'
                    : row.effectiveStatus === 'hidden'
                      ? 'bg-rose-400'
                      : row.effectiveStatus === 'idle'
                        ? 'bg-amber-400'
                        : 'bg-slate-600';

                const statusTextColor =
                  row.effectiveStatus === 'active'
                    ? 'text-emerald-300'
                    : row.effectiveStatus === 'hidden'
                      ? 'text-rose-300'
                      : row.effectiveStatus === 'idle'
                        ? 'text-amber-300'
                        : 'text-slate-400';

                const statusLabel =
                  row.effectiveStatus === 'active'
                    ? 'Active'
                    : row.effectiveStatus === 'hidden'
                      ? 'Tab Away'
                      : row.effectiveStatus === 'idle'
                        ? 'Idle'
                        : row.effectiveStatus === 'offline'
                          ? 'Offline'
                          : 'Not Joined';

                return (
                  <tr
                    key={row.studentId}
                    data-testid={`live-row-${row.studentId}`}
                    className={`transition-colors ${
                      row.effectiveStatus === 'hidden'
                        ? 'bg-rose-950/15 hover:bg-rose-950/25'
                        : row.effectiveStatus === 'idle'
                          ? 'bg-amber-950/10 hover:bg-amber-950/20'
                          : 'hover:bg-[#121D2E]'
                    }`}
                  >
                    {/* Student ID & Year */}
                    <td className="py-3 px-4 align-top">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-slate-100">
                          {row.studentId}
                        </span>
                        <span
                          className={`text-[10px] font-mono uppercase font-semibold ${
                            row.yearGroup === 'year1' ? 'text-emerald-400' : 'text-sky-400'
                          }`}
                        >
                          {row.yearGroup === 'year1' ? 'Y1' : 'Y2'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 truncate max-w-[165px]">
                        {row.cohortLabel}
                      </div>
                    </td>

                    {/* Live Status */}
                    <td className="py-3 px-4 align-top whitespace-nowrap">
                      <div className={`inline-flex items-center gap-2 font-semibold ${statusTextColor}`}>
                        <span
                          className={`w-2 h-2 rounded-full ${statusDot} ${
                            row.effectiveStatus === 'active' ? 'animate-pulse' : ''
                          }`}
                        />
                        <span>{statusLabel}</span>
                      </div>
                      {row.currentIdleStreakSeconds > 0 && row.isConnected && (
                        <div className="mt-0.5 text-[11px] font-mono text-amber-300/90 tabular-nums">
                          {row.effectiveStatus === 'hidden' ? 'Away' : 'Idle'} for{' '}
                          {formatDurationShort(row.currentIdleStreakSeconds)}
                        </div>
                      )}
                      {row.effectiveStatus === 'active' && row.sessionDurationSeconds > 0 && (
                        <div className="mt-0.5 text-[11px] font-mono text-slate-400 tabular-nums">
                          Session {formatDurationShort(row.sessionDurationSeconds)}
                        </div>
                      )}
                    </td>

                    {/* Current Activity */}
                    <td className="py-3 px-4 align-top max-w-[280px]">
                      <div
                        className={`font-medium truncate ${
                          row.isConnected ? 'text-slate-100' : 'text-slate-400'
                        }`}
                        title={row.activityTitle}
                      >
                        {row.activityTitle}
                      </div>
                      {row.activityDetail && (
                        <div
                          className="text-[11px] text-slate-400 truncate mt-0.5"
                          title={row.activityDetail}
                        >
                          {row.activityDetail}
                        </div>
                      )}
                    </td>

                    {/* Active / Idle Timers */}
                    <td className="py-3 px-4 align-top whitespace-nowrap font-mono tabular-nums">
                      <div className="text-emerald-300">
                        Active: {formatDurationShort(row.liveActiveSeconds)}
                      </div>
                      <div
                        className={`text-[11px] mt-0.5 ${
                          row.liveIdleSeconds >= 120 ? 'text-amber-300' : 'text-slate-400'
                        }`}
                      >
                        Idle: {formatDurationShort(row.liveIdleSeconds)}
                      </div>
                    </td>

                    {/* Engagement / Focus Bar */}
                    <td className="py-3 px-4 align-top whitespace-nowrap">
                      {row.engagementPercent !== null ? (
                        <div className="w-24">
                          <div className="flex items-center justify-between text-[11px] font-mono tabular-nums mb-1">
                            <span
                              className={
                                row.engagementPercent >= 80
                                  ? 'text-emerald-300'
                                  : row.engagementPercent >= 50
                                    ? 'text-amber-300'
                                    : 'text-rose-300'
                              }
                            >
                              {row.engagementPercent}%
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all ${
                                row.engagementPercent >= 80
                                  ? 'bg-emerald-400'
                                  : row.engagementPercent >= 50
                                    ? 'bg-amber-400'
                                    : 'bg-rose-400'
                              } ${
                                row.engagementPercent >= 95
                                  ? 'w-full'
                                  : row.engagementPercent >= 85
                                    ? 'w-11/12'
                                    : row.engagementPercent >= 75
                                      ? 'w-4/5'
                                      : row.engagementPercent >= 65
                                        ? 'w-2/3'
                                        : row.engagementPercent >= 45
                                          ? 'w-1/2'
                                          : row.engagementPercent >= 25
                                            ? 'w-1/3'
                                            : row.engagementPercent > 0
                                              ? 'w-1/6'
                                              : 'w-0'
                              }`}
                            />
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-500 font-mono">—</span>
                      )}
                    </td>

                    {/* Tab Switches */}
                    <td className="py-3 px-4 align-top text-right font-mono tabular-nums whitespace-nowrap">
                      <span
                        className={
                          row.tabBlurCount >= 4
                            ? 'text-rose-300 font-bold'
                            : row.tabBlurCount >= 1
                              ? 'text-amber-300 font-semibold'
                              : 'text-slate-500'
                        }
                      >
                        {row.tabBlurCount}
                      </span>
                    </td>

                    {/* Last Seen */}
                    <td className="py-3 px-4 align-top text-right font-mono text-[11px] text-slate-400 whitespace-nowrap tabular-nums">
                      {row.isConnected ? (
                        <span className="text-emerald-400">
                          {formatRelativeTimeAgo(row.lastSeenAgoSeconds)}
                        </span>
                      ) : (
                        formatRelativeTimeAgo(row.lastSeenAgoSeconds)
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
