import { describe, expect, it } from 'vitest';
import { subscriptionBanner, subscriptionEnd, subscriptionLength, subscriptionNoticeLabel } from './subscriptions';
import type { SubscriptionSummary } from './types';

const sub = (with_: Partial<SubscriptionSummary>): SubscriptionSummary => ({
  state: 'active',
  ends_on: '2026-12-31',
  view_only_from: '2027-01-08',
  days_left: 40,
  ending_soon: false,
  ...with_,
});

describe('subscriptions', () => {
  it('ends the day before the same date, never overflowing a short month', () => {
    expect(subscriptionEnd('2027-01-01', 1)).toBe('2027-01-31');
    expect(subscriptionEnd('2026-11-05', 3)).toBe('2027-02-04');
    expect(subscriptionEnd('2026-11-05', 12)).toBe('2027-11-04');
    expect(subscriptionEnd('2027-01-31', 1)).toBe('2027-02-27');
  });

  it('names lengths and emails', () => {
    expect([1, 3, 12, 24].map(subscriptionLength)).toEqual(['1 month', '3 months', '1 year', '2 years']);
    expect(subscriptionNoticeLabel('ending_1')).toBe('Ends in 1 day');
    expect(subscriptionNoticeLabel('view_only')).toBe('Now view only');
  });

  it('only shows a banner when it matters', () => {
    expect(subscriptionBanner(null)).toBeNull();
    expect(subscriptionBanner(sub({ state: 'none', ends_on: null, view_only_from: null }))).toBeNull();
    expect(subscriptionBanner(sub({}))).toBeNull();
    expect(subscriptionBanner(sub({ state: 'trial', ending_soon: true, days_left: 1 }))?.title).toBe('Your free trial ends tomorrow');
    expect(subscriptionBanner(sub({ state: 'grace', days_left: -2 }))?.tone).toBe('danger');
    expect(subscriptionBanner(sub({ state: 'ended', days_left: -20 }))?.title).toBe('Your account is view only');
  });
});
