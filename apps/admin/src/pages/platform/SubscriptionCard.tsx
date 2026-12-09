import { useState } from 'react';
import { useRemoveSubscription, useRenewSubscription, useResendSubscriptionNotice, useSaveSubscription } from '@rentflow/api';
import {
  formatDate,
  formatDateTime,
  formatKES,
  subscriptionEnd,
  subscriptionLength,
  subscriptionNoticeLabel,
  type PlatformAccountDetail,
  type SubscriptionChange,
  type SubscriptionNotice,
} from '@rentflow/core';
import {
  Badge,
  Button,
  Card,
  CheckboxField,
  DataTable,
  Notice,
  RefreshIcon,
  SidePanel,
  SubscriptionBadge,
  TextAreaField,
  TextField,
  actionsColumn,
} from '@rentflow/ui';
import { fieldErrors, formMessage } from '../../errors';

const changeLabel: Record<SubscriptionChange['type'], string> = {
  trial: 'Trial started',
  set: 'Set up',
  edited: 'Edited',
  renewed: 'Renewed',
  removed: 'Removed',
};

const noticeTone = { sent: 'success', queued: 'neutral', failed: 'danger', skipped: 'neutral' } as const;
const noticeStatus = { sent: 'Sent', queued: 'Sending', failed: 'Failed', skipped: 'Not needed' } as const;

/** What this landlord pays to use Rentflow: price, dates, renewals and the emails they got. */
export function SubscriptionCard({ account }: { account: PlatformAccountDetail }) {
  const s = account.subscription;
  const [panel, setPanel] = useState<'edit' | 'renew' | null>(null);
  const [renewed, setRenewed] = useState(false);
  const resend = useResendSubscriptionNotice();
  const resendError = formMessage(resend.error);
  const set = s.state !== 'none';

  return (
    <div className="flex flex-wrap items-start gap-6">
      <Card
        title="Subscription"
        className="min-w-0 flex-[3_1_480px]"
        action={
          <span className="flex flex-wrap gap-2">
            <Button size="md" onClick={() => setPanel('edit')}>
              {set ? 'Edit' : 'Set up'}
            </Button>
            {set && (
              <Button size="md" variant="primary" onClick={() => setPanel('renew')}>
                Renew
              </Button>
            )}
          </span>
        }
      >
        <div className="flex flex-col gap-4">
          {renewed && <Notice tone="success">Renewed. The landlord is being emailed.</Notice>}
          {resend.isSuccess && <Notice tone="success">Sending the email again.</Notice>}
          {resendError && <Notice tone="danger">{resendError}</Notice>}
          {!set ? (
            <p className="m-0 text-sm text-muted">No subscription: this landlord has full access with no end date.</p>
          ) : (
            <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
              <dt className="text-muted">Status</dt>
              <dd className="m-0">
                <SubscriptionBadge subscription={s} />
              </dd>
              <dt className="text-muted">Price</dt>
              <dd className="m-0">
                {s.price === null ? 'Not set' : `${formatKES(s.price)} for ${subscriptionLength(s.period_months ?? 1)}`}
              </dd>
              <dt className="text-muted">Ends on</dt>
              <dd className="m-0">{s.ends_on && formatDate(s.ends_on, { year: true })}</dd>
              <dt className="text-muted">View only from</dt>
              <dd className="m-0">
                {s.view_only_from && formatDate(s.view_only_from, { year: true })}{' '}
                <span className="text-muted">
                  ({s.grace_days} grace day{s.grace_days === 1 ? '' : 's'})
                </span>
              </dd>
            </dl>
          )}
          {s.history.length > 0 && (
            <DataTable<SubscriptionChange>
              caption="Subscription history"
              rows={s.history}
              rowKey={(c) => c.id}
              empty="Nothing yet."
              columns={[
                { key: 'date', header: 'When', cell: (c) => formatDateTime(c.created_at) },
                {
                  key: 'what',
                  header: 'What',
                  cell: (c) => (
                    <>
                      {changeLabel[c.type]}
                      {(c.reference || c.note || c.by) && (
                        <span className="block text-xs text-muted">{[c.reference, c.note, c.by].filter(Boolean).join(' · ')}</span>
                      )}
                    </>
                  ),
                },
                {
                  key: 'period',
                  header: 'Dates',
                  cell: (c) =>
                    c.starts_on && c.ends_on
                      ? `${formatDate(c.starts_on, { year: true })} – ${formatDate(c.ends_on, { year: true })}`
                      : '—',
                },
                {
                  key: 'price',
                  header: 'Amount',
                  align: 'right',
                  numeric: true,
                  cell: (c) => (c.price === null ? '—' : formatKES(c.price)),
                },
              ]}
            />
          )}
          {s.notices.length > 0 && (
            <DataTable<SubscriptionNotice>
              caption="Subscription emails"
              rows={s.notices}
              rowKey={(n) => n.id}
              empty="None yet."
              columns={[
                {
                  key: 'type',
                  header: 'Email',
                  cell: (n) => (
                    <>
                      {subscriptionNoticeLabel(n.type)}
                      <span className="block text-xs text-muted">{n.error ?? n.sent_to.join(', ')}</span>
                    </>
                  ),
                },
                { key: 'when', header: 'When', cell: (n) => formatDateTime(n.sent_at ?? n.created_at) },
                { key: 'status', header: 'Status', cell: (n) => <Badge tone={noticeTone[n.status]}>{noticeStatus[n.status]}</Badge> },
                actionsColumn<SubscriptionNotice>((n) => [
                  {
                    label: `Send "${subscriptionNoticeLabel(n.type)}" again`,
                    icon: RefreshIcon,
                    onClick: () => resend.mutate({ accountId: account.id, noticeId: n.id }),
                    disabled: resend.isPending || n.status === 'queued',
                  },
                ]),
              ]}
            />
          )}
        </div>
      </Card>
      {panel === 'edit' && <EditPanel account={account} onClose={() => setPanel(null)} />}
      {panel === 'renew' && (
        <RenewPanel
          account={account}
          onClose={() => setPanel(null)}
          onDone={() => {
            setPanel(null);
            setRenewed(true);
          }}
        />
      )}
    </div>
  );
}

const todayIn = (timeZone: string) => new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date());

const validMonths = (v: string) => /^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= 36;

/** Price, length and dates. Changing the length or start date moves the end date, which can then be changed by hand. */
function EditPanel({ account, onClose }: { account: PlatformAccountDetail; onClose: () => void }) {
  const s = account.subscription;
  const set = s.state !== 'none';
  const save = useSaveSubscription();
  const remove = useRemoveSubscription();
  const [confirm, setConfirm] = useState(false);
  const [trial, setTrial] = useState(s.is_trial);
  const [f, setF] = useState(() => {
    const starts_on = s.starts_on ?? todayIn(account.timezone);
    return {
      price: s.price ?? '',
      period_months: String(s.period_months ?? 1),
      starts_on,
      ends_on: s.ends_on ?? subscriptionEnd(starts_on, 1),
      grace_days: String(s.grace_days ?? 7),
      note: '',
    };
  });
  const errors = fieldErrors(save.error);
  const message = formMessage(save.error, Object.keys(f)) ?? formMessage(remove.error);
  const field = (k: keyof typeof f) => ({
    value: f[k],
    error: errors[k],
    onChange: (e: { target: { value: string } }) => {
      const next = { ...f, [k]: e.target.value };
      if ((k === 'period_months' || k === 'starts_on') && next.starts_on && validMonths(next.period_months)) {
        next.ends_on = subscriptionEnd(next.starts_on, Number(next.period_months));
      }
      setF(next);
    },
  });

  return (
    <SidePanel title={set ? 'Edit subscription' : 'Set up subscription'} subtitle={account.name} onClose={onClose}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(
            {
              accountId: account.id,
              price: f.price === '' ? null : f.price,
              period_months: Number(f.period_months),
              starts_on: f.starts_on,
              ends_on: f.ends_on,
              grace_days: Number(f.grace_days),
              is_trial: trial,
              note: f.note || null,
            },
            { onSuccess: onClose },
          );
        }}
      >
        {message && <Notice tone="danger">{message}</Notice>}
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Price (KES)" hint="0 = free" inputMode="decimal" numeric required={!trial} {...field('price')} />
          <TextField label="Months" hint="1 to 36" inputMode="numeric" numeric required {...field('period_months')} />
          <TextField label="Starts" type="date" required {...field('starts_on')} />
          <TextField label="Ends" hint="Last day covered" type="date" required {...field('ends_on')} />
        </div>
        <TextField
          label="Grace days"
          hint="Full access after the end date, then view only"
          inputMode="numeric"
          numeric
          required
          {...field('grace_days')}
        />
        <CheckboxField label="Free trial" checked={trial} onChange={setTrial} />
        <TextAreaField label="Note (optional)" hint="Kept in the history" rows={2} {...field('note')} />
        <span className="text-xs text-muted">The landlord isn&apos;t emailed about this change. If they paid, use Renew instead.</span>
        <Button type="submit" variant="primary" size="lg" disabled={save.isPending}>
          {save.isPending ? 'Saving…' : 'Save'}
        </Button>
        {set && (
          <Button
            variant="danger-outline"
            size="lg"
            disabled={remove.isPending}
            onClick={() => (confirm ? remove.mutate(account.id, { onSuccess: onClose }) : setConfirm(true))}
          >
            {confirm ? 'Click again: full access, no end date' : 'Remove subscription'}
          </Button>
        )}
      </form>
    </SidePanel>
  );
}

/** They paid: record it, move the end date and email them. */
function RenewPanel({ account, onClose, onDone }: { account: PlatformAccountDetail; onClose: () => void; onDone: () => void }) {
  const s = account.subscription;
  const renew = useRenewSubscription();
  // The end date when the panel opened: the server refuses if it has changed since (no double renewals).
  const [expected] = useState(s.ends_on ?? '');
  const [f, setF] = useState(() => ({
    price: s.price ?? '',
    months: String(s.period_months ?? 1),
    starts_on: s.next_period?.starts_on ?? '',
    ends_on: s.next_period?.ends_on ?? '',
    reference: '',
    note: '',
  }));
  const errors = fieldErrors(renew.error);
  const message = formMessage(renew.error, Object.keys(f));
  const field = (k: keyof typeof f) => ({
    value: f[k],
    error: errors[k],
    onChange: (e: { target: { value: string } }) => {
      const next = { ...f, [k]: e.target.value };
      if ((k === 'months' || k === 'starts_on') && next.starts_on && validMonths(next.months)) {
        next.ends_on = subscriptionEnd(next.starts_on, Number(next.months));
      }
      setF(next);
    },
  });

  return (
    <SidePanel title="Renew subscription" subtitle={account.name} onClose={onClose}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          renew.mutate(
            {
              accountId: account.id,
              price: f.price,
              starts_on: f.starts_on,
              ends_on: f.ends_on,
              expected_ends_on: expected,
              reference: f.reference || null,
              note: f.note || null,
            },
            { onSuccess: onDone },
          );
        }}
      >
        {message && <Notice tone="danger">{message}</Notice>}
        {s.leases_behind > 0 && (
          <Notice tone="warn" title="Missed bills will be sent">
            {s.leases_behind} tenant{s.leases_behind === 1 ? ' is' : 's are'} due a bill that was held back. The daily run sends one month
            per tenant per day, so some may get several bills close together.
          </Notice>
        )}
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Amount paid (KES)" inputMode="decimal" numeric required {...field('price')} />
          <TextField label="Months" inputMode="numeric" numeric required {...field('months')} />
          <TextField label="Starts" type="date" required {...field('starts_on')} />
          <TextField label="Ends" hint="Last day covered" type="date" required {...field('ends_on')} />
        </div>
        <TextField label="Payment reference (optional)" hint="Shown to the landlord, e.g. the M-Pesa code" {...field('reference')} />
        <TextAreaField label="Note (optional)" hint="Only you see this" rows={2} {...field('note')} />
        <Button type="submit" variant="primary" size="lg" disabled={renew.isPending}>
          {renew.isPending ? 'Renewing…' : 'Renew & email landlord'}
        </Button>
      </form>
    </SidePanel>
  );
}
