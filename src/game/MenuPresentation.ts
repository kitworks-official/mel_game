import type {CampaignPhase} from './campaign/CampaignState';

export function menuTheme(phase: CampaignPhase) { return phase === 'forest' ? 'hammam' : 'space'; }
/** A finite crossing followed by a long empty interval. Purely decorative; never persisted. */
export function menuEventAt(time: number, theme: 'space' | 'hammam') {
  const duration = theme === 'space' ? 12 : 4.5;
  const interval = theme === 'space' ? 42 : 57;
  const elapsed = ((time - 5) % interval + interval) % interval;
  return {visible: time >= 5 && elapsed < duration, progress: elapsed / duration};
}
