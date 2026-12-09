import { useSubscription } from '@rentflow/api';
import { formatDate, formatKES, subscriptionBanner, subscriptionLength, type SubscriptionRenewal } from '@rentflow/core';
import { Card, DataTable, ErrorState, LoadingState, PageHeader, SubscriptionBadge } from '@rentflow/ui';

/** The landlord's own Rentflow subscription (Owners). Read only: Rentflow changes it. */
export function SubscriptionPage() {
  const subscription = useSubscription();

  if (subscription.isPending) return <LoadingState />;
  if (subscription.isError) return <ErrorState message={subscription.error.message} onRetry={() => void subscription.refetch()} />;
  const s = subscription.data;

  return (
    <>
      <PageHeader title="Subscription" subtitle="Your Rentflow subscription. Contact Rentflow to renew or change it." />
      <Card title="Your plan" className="max-w-[640px]">
        {s.state === 'none' ? (
          <p className="m-0 text-sm text-muted">Your account has full access.</p>
        ) : (
          <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
            <dt className="text-muted">Status</dt>
            <dd className="m-0">
              <SubscriptionBadge subscription={s} />
            </dd>
            {s.price !== null && (
              <>
                <dt className="text-muted">Price</dt>
                <dd className="m-0">
                  {formatKES(s.price)} for {subscriptionLength(s.period_months ?? 1)}
                </dd>
              </>
            )}
            <dt className="text-muted">{s.state === 'grace' || s.state === 'ended' ? 'Ended on' : 'Ends on'}</dt>
            <dd className="m-0">{s.ends_on && formatDate(s.ends_on, { year: true })}</dd>
            {!subscriptionBanner(s) && s.view_only_from && (
              <>
                <dt className="text-muted">If not renewed</dt>
                <dd className="m-0">View only from {formatDate(s.view_only_from, { year: true })}</dd>
              </>
            )}
          </dl>
        )}
      </Card>
      <Card title="Renewals" padded={false} className="max-w-[640px]">
        <DataTable<SubscriptionRenewal>
          caption="Renewals"
          rows={s.renewals}
          rowKey={(r) => r.id}
          empty="No renewals yet."
          columns={[
            { key: 'date', header: 'Renewed', cell: (r) => formatDate(r.renewed_at.slice(0, 10), { year: true }) },
            {
              key: 'period',
              header: 'Period',
              cell: (r) => `${formatDate(r.starts_on, { year: true })} – ${formatDate(r.ends_on, { year: true })}`,
            },
            { key: 'ref', header: 'Reference', cell: (r) => r.reference ?? <span className="text-muted">—</span> },
            { key: 'price', header: 'Amount', align: 'right', numeric: true, cell: (r) => formatKES(r.price) },
          ]}
        />
      </Card>
    </>
  );
}
