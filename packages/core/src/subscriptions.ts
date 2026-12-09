import type { ISODate, SubscriptionNotice, SubscriptionSummary } from './types';
import { formatDate } from './format';

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Last day of a period of whole months: 1 Jan + 1 month → 31 Jan. Mirrors backend SubscriptionState::periodEnd. */
export function subscriptionEnd(start: ISODate, months: number): ISODate {
  const [y, m, d] = start.split('-').map(Number) as [number, number, number];
  const lastDay = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  return iso(new Date(Date.UTC(y, m - 1 + months, Math.min(d, lastDay) - 1)));
}

/** "1 month", "3 months", "1 year". */
export function subscriptionLength(months: number): string {
  if (months % 12 === 0) return months === 12 ? '1 year' : `${months / 12} years`;
  return months === 1 ? '1 month' : `${months} months`;
}

export interface SubscriptionBanner {
  tone: 'warn' | 'danger';
  title: string;
  text: string;
}

/** What the landlord's staff should be told on every page, or null when there's nothing to say. */
export function subscriptionBanner(s: SubscriptionSummary | null | undefined): SubscriptionBanner | null {
  if (!s?.ends_on || !s.view_only_from) return null;
  const what = s.state === 'trial' ? 'Your free trial' : 'Your Rentflow subscription';
  if (s.state === 'ended')
    return {
      tone: 'danger',
      title: 'Your account is view only',
      text: `Your Rentflow subscription ended on ${formatDate(s.ends_on, { year: true })}. You can see everything but not change anything, and monthly bills aren't sent. Contact Rentflow to renew.`,
    };
  if (s.state === 'grace')
    return {
      tone: 'danger',
      title: `Your Rentflow subscription ended on ${formatDate(s.ends_on, { year: true })}`,
      text: `Your account becomes view only on ${formatDate(s.view_only_from, { year: true })}. Contact Rentflow to renew.`,
    };
  if (!s.ending_soon) return null;
  const when =
    s.days_left === 0 ? 'today' : s.days_left === 1 ? 'tomorrow' : `in ${s.days_left} days, on ${formatDate(s.ends_on, { year: true })}`;
  return { tone: 'warn', title: `${what} ends ${when}`, text: 'Contact Rentflow to renew.' };
}

/** Name of a subscription email. */
export function subscriptionNoticeLabel(type: SubscriptionNotice['type']): string {
  if (type.startsWith('ending_')) {
    const days = Number(type.slice(7));
    return `Ends in ${days} day${days === 1 ? '' : 's'}`;
  }
  return { ends_today: 'Ends today', grace: 'Ended', view_only: 'Now view only', renewed: 'Renewed' }[type] ?? type;
}
