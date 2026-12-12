import type { GameScreenState } from './types';
import type { YearGroup } from './mcqTypes';

export interface RouteStateSnapshot {
  screen: GameScreenState;
  year: YearGroup | null;
}

/**
 * Syncs interactive app screen + year selection smoothly into the URL query string
 * so browser Back/Forward works without destroying existing ?autostart / ?scenario deep links.
 */
export function pushRouteHistory(state: RouteStateSnapshot): void {
  if (typeof window === 'undefined' || !window.history?.pushState) return;
  const url = new URL(window.location.href);

  if (state.year) url.searchParams.set('year', state.year === 'year1' ? '1' : '2');
  else url.searchParams.delete('year');

  // Remove ephemeral mock launch flags unless active
  url.searchParams.delete('task1mock');
  url.searchParams.delete('task2mock');
  url.searchParams.delete('task3mock');
  url.searchParams.delete('screen');

  if (state.screen === 'task1-design') url.searchParams.set('task1mock', '1');
  else if (state.screen === 'task2-mock') url.searchParams.set('task2mock', '1');
  else if (state.screen === 'task3-mock') url.searchParams.set('task3mock', '1');
  else if (state.screen !== 'title') url.searchParams.set('screen', state.screen);

  const nextUrl = `${url.pathname}${url.search}${url.hash}`;
  const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (nextUrl !== currentUrl) {
    window.history.pushState(state, '', nextUrl);
  }
}

export function readRouteFromLocation(): RouteStateSnapshot {
  if (typeof window === 'undefined') return { screen: 'title', year: null };
  const params = new URLSearchParams(window.location.search);
  const yearParam = params.get('year');
  const year: YearGroup | null = yearParam === '1' ? 'year1' : yearParam === '2' ? 'year2' : null;

  if (params.get('task1mock') === '1') return { screen: 'task1-design', year: 'year2' };
  if (params.get('task2mock') === '1') return { screen: 'task2-mock', year: 'year2' };
  if (params.get('task3mock') === '1') return { screen: 'task3-mock', year: 'year2' };

  const screenParam = params.get('screen') as GameScreenState | null;
  if (screenParam === 'ca7-sim-lab') return { screen: 'ca7-sim-lab', year: year ?? 'year1' };
  if (screenParam === 'examiner') return { screen: 'examiner', year: 'year2' };
  if (screenParam === 'esp-mosey') return { screen: 'esp-mosey', year: 'year2' };

  return { screen: 'title', year };
}
