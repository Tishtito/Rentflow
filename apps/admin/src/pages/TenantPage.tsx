import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  downloadInvoicePdf,
  useAdjustBalance,
  useApi,
  useBalanceAdjustments,
  useBalanceExcusals,
  useCan,
  useChangeRent,
  useEndLease,
  useExcludeCharge,
  useExcuseBalance,
  useIncludeCharge,
  useLeaseCharges,
  useRentChanges,
  useResendInvitation,
  useSendTenantPasswordReset,
  useSetTenantPassword,
  useTenantDetail,
  useUndoBalanceAdjustment,
  useUndoBalanceExcusal,
  useUpdateTenant,
} from '@rentflow/api';
import {
  cn,
  formatAmount,
  formatDate,
  formatKES,
  formatPeriod,
  toCents,
  type AdminTenant,
  type Invoice,
  type LeaseCharge,
} from '@rentflow/core';
import {
  Badge,
  Button,
  ButtonLink,
  Card,
  CheckboxField,
  DataTable,
  ErrorState,
  EyeIcon,
  MessagesNotice,
  InvoiceStatusBadge,
  LeaseStatusBadge,
  LoadingState,
  Notice,
  PageHeader,
  PaymentHistoryList,
  ReceiptIcon,
  SegmentedControl,
  SidePanel,
  TextField,
  actionsColumn,
} from '@rentflow/ui';
import { fieldErrors, formMessage } from '../errors';
import { BillNowPanel } from '../panels/BillPanels';

type Panel = 'edit' | 'end' | 'password' | 'rent' | 'bill' | 'excuse' | 'adjust' | null;

/** One tenant: contact, home and balance, bills and payments; edit, resend invitation, password, change rent, move out. */
export function TenantPage() {
  const id = Number(useParams().tenantId);
  const tenant = useTenantDetail(id);
  const can = useCan();
  const api = useApi();
  const canEdit = can('tenants.manage');
  const canEndLease = can('leases.manage');
  const canBill = can('billing.run');
  const invite = useResendInvitation();
  // ?edit=1 (the pencil in the tenants list) opens the edit panel straight away.
  const [params, setParams] = useSearchParams();
  const [panel, setPanelState] = useState<Panel>(params.get('edit') === '1' && canEdit ? 'edit' : null);
  const setPanel = (next: Panel) => {
    setPanelState(next);
    if (!next && params.has('edit')) setParams({}, { replace: true });
  };

  if (tenant.isPending) return <LoadingState />;
  if (tenant.isError) return <ErrorState message={tenant.error.message} onRetry={() => void tenant.refetch()} />;
  const t = tenant.data;
  const lease = t.current_lease;
  // After moving out, what they still owe is on their last lease.
  const balanceLease = lease ?? t.leases?.[0];
  const balance = lease?.balance ?? t.leases?.[0]?.balance ?? null;
  const canExcuse = can('balances.excuse');
  const canAdjust = can('balances.adjust');
  const inviteError = formMessage(invite.error);

  return (
    <>
      <PageHeader
        breadcrumb={[{ label: 'Tenants', to: '/admin/tenants' }, { label: t.full_name }]}
        title={t.full_name}
        badge={
          t.status === 'active' ? (
            <Badge tone="success">Portal active</Badge>
          ) : t.status === 'invited' ? (
            <Badge tone="info">Invited</Badge>
          ) : (
            <Badge>Inactive</Badge>
          )
        }
        actions={
          canEdit && (
            <>
              {t.status === 'invited' && t.email && (
                <Button onClick={() => invite.mutate(t.id)} disabled={invite.isPending}>
                  {invite.isPending ? 'Sending…' : 'Resend invitation'}
                </Button>
              )}
              <Button onClick={() => setPanel('edit')}>Edit details</Button>
              {t.status === 'active' && <Button onClick={() => setPanel('password')}>Password</Button>}
              {lease && (
                <ButtonLink variant="primary" to={`/admin/payments?lease=${lease.id}`}>
                  Record payment
                </ButtonLink>
              )}
            </>
          )
        }
      />

      {invite.data && (
        <MessagesNotice title="Invitation sent" messages={invite.data.messages}>
          <span>The link works for 3 days.</span>
        </MessagesNotice>
      )}
      {inviteError && <Notice tone="danger">{inviteError}</Notice>}

      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[3_1_560px] flex-col gap-6">
          <Card title="Bills" padded={false} id="bills">
            <DataTable<Invoice>
              caption="Bills"
              rows={t.invoices ?? []}
              rowKey={(i) => i.id}
              empty="No bills yet."
              columns={[
                { key: 'no', header: 'Bill', cell: (i) => <Link to={`/admin/bills/${i.id}`}>{i.invoice_number}</Link> },
                { key: 'period', header: 'Period', cell: (i) => formatPeriod(i.period_start, i.period_end) },
                { key: 'total', header: 'Total (KES)', align: 'right', numeric: true, cell: (i) => formatAmount(i.total_due) },
                { key: 'status', header: 'Status', cell: (i) => <InvoiceStatusBadge status={i.status} /> },
                actionsColumn<Invoice>((i) => [
                  { label: `View bill ${i.invoice_number}`, icon: EyeIcon, to: `/admin/bills/${i.id}` },
                  { label: `Download ${i.invoice_number} (PDF)`, icon: ReceiptIcon, onClick: () => void downloadInvoicePdf(api, i) },
                ]),
              ]}
            />
          </Card>
          <Card title="Payments" id="payments">
            {(t.payments ?? []).length ? (
              <PaymentHistoryList payments={t.payments ?? []} />
            ) : (
              <span className="text-sm text-muted">No payments yet.</span>
            )}
          </Card>
        </div>

        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">
          {panel === 'edit' && <EditTenantPanel tenant={t} onClose={() => setPanel(null)} />}
          {panel === 'password' && <PasswordPanel tenant={t} onClose={() => setPanel(null)} />}
          {panel === 'bill' && lease && <BillNowPanel lease={{ ...lease, tenant_name: t.full_name }} onClose={() => setPanel(null)} />}
          {panel === 'excuse' && balanceLease && balance != null && (
            <ExcuseBalancePanel leaseId={balanceLease.id} balance={balance} onClose={() => setPanel(null)} />
          )}
          {panel === 'adjust' && balanceLease && balance != null && (
            <AdjustArrearsPanel leaseId={balanceLease.id} balance={balance} onClose={() => setPanel(null)} />
          )}
          {panel === 'rent' && lease && (
            <ChangeRentPanel leaseId={lease.id} unit={lease.unit_number ?? ''} rent={lease.monthly_rent} onClose={() => setPanel(null)} />
          )}
          {panel === 'end' && lease && (
            <EndLeasePanel leaseId={lease.id} unit={lease.unit_number ?? ''} startDate={lease.start_date} onClose={() => setPanel(null)} />
          )}

          <Card
            title={lease ? `House ${lease.unit_number}` : 'No current home'}
            description={lease?.property_name ?? 'This tenant has moved out.'}
            id="lease"
          >
            {balance != null && (
              <span className={cn('num font-display text-[28px] font-bold', toCents(balance) > 0 ? 'text-warn-strong' : 'text-brand')}>
                {toCents(balance) < 0 ? `${formatKES(-toCents(balance) / 100)} credit` : formatKES(balance)}
              </span>
            )}
            {((canExcuse && balance != null && toCents(balance) > 0) || (canAdjust && balanceLease && balance != null)) && (
              <div className="flex flex-wrap gap-2">
                {canAdjust && balanceLease && balance != null && <Button onClick={() => setPanel('adjust')}>Adjust arrears…</Button>}
                {canExcuse && balance != null && toCents(balance) > 0 && (
                  <Button onClick={() => setPanel('excuse')}>Excuse balance…</Button>
                )}
              </div>
            )}
            {balanceLease && <ArrearsAdjustments leaseId={balanceLease.id} canUndo={canAdjust} />}
            {balanceLease && <ExcusedBalances leaseId={balanceLease.id} canUndo={canExcuse} />}
            {lease && (
              <dl className="num m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
                <dt className="text-muted">Rent</dt>
                <dd className="m-0">{formatKES(lease.monthly_rent)}</dd>
                <dt className="text-muted">Moved in</dt>
                <dd className="m-0">{formatDate(lease.start_date, { year: true })}</dd>
                <dt className="text-muted">Next bill</dt>
                <dd className="m-0">
                  {formatDate(lease.next_billing_date, { year: true })}
                  {lease.bill_due && (
                    <Badge tone="warn" className="ml-2">
                      Due, not made yet
                    </Badge>
                  )}
                </dd>
                <dt className="text-muted">Lease</dt>
                <dd className="m-0">
                  <LeaseStatusBadge status={lease.status} />
                </dd>
              </dl>
            )}
            {lease && <RentHistory leaseId={lease.id} />}
            {lease?.bill_due && canBill && (
              <Button variant="primary" className="self-start" onClick={() => setPanel('bill')}>
                Bill now…
              </Button>
            )}
            {canEndLease && lease && (
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => setPanel('rent')}>Change rent…</Button>
                <Button variant="danger-outline" onClick={() => setPanel('end')}>
                  Move out…
                </Button>
              </div>
            )}
          </Card>

          {lease && <ChargesCard leaseId={lease.id} nextBill={lease.next_billing_date} canManage={can('rates.manage')} />}

          <Card title="Contact" id="contact">
            <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
              <dt className="text-muted">Phone</dt>
              <dd className="num m-0">{t.phone}</dd>
              <dt className="text-muted">Email</dt>
              <dd className="m-0 break-all">{t.email ?? '—'}</dd>
              <dt className="text-muted">National ID</dt>
              <dd className="num m-0">{t.national_id ?? '—'}</dd>
              {t.next_of_kin_name && (
                <>
                  <dt className="text-muted">Next of kin</dt>
                  <dd className="m-0">
                    {t.next_of_kin_name} {t.next_of_kin_phone && <span className="num text-muted">· {t.next_of_kin_phone}</span>}
                  </dd>
                </>
              )}
            </dl>
          </Card>
        </div>
      </div>
    </>
  );
}

function EditTenantPanel({ tenant, onClose }: { tenant: AdminTenant; onClose: () => void }) {
  const save = useUpdateTenant();
  const [form, setForm] = useState({
    first_name: tenant.first_name,
    last_name: tenant.last_name,
    phone: tenant.phone,
    whatsapp_phone: tenant.whatsapp_phone ?? '',
    email: tenant.email ?? '',
    national_id: tenant.national_id ?? '',
    next_of_kin_name: tenant.next_of_kin_name ?? '',
    next_of_kin_phone: tenant.next_of_kin_phone ?? '',
  });
  const errors = fieldErrors(save.error);
  const message = formMessage(save.error, Object.keys(form));
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });

  return (
    <SidePanel title="Edit details" subtitle={tenant.full_name} onClose={onClose} className="flex-none">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          const blank = (v: string) => v.trim() || null;
          save.mutate(
            {
              id: tenant.id,
              first_name: form.first_name,
              last_name: form.last_name,
              phone: form.phone,
              whatsapp_phone: blank(form.whatsapp_phone),
              email: blank(form.email),
              national_id: blank(form.national_id),
              next_of_kin_name: blank(form.next_of_kin_name),
              next_of_kin_phone: blank(form.next_of_kin_phone),
            },
            { onSuccess: onClose },
          );
        }}
      >
        {message && <Notice tone="danger">{message}</Notice>}
        <div className="grid grid-cols-2 gap-3">
          <TextField label="First name" required value={form.first_name} onChange={set('first_name')} error={errors.first_name} />
          <TextField label="Last name" required value={form.last_name} onChange={set('last_name')} error={errors.last_name} />
          <TextField label="Phone" type="tel" required value={form.phone} onChange={set('phone')} error={errors.phone} />
          <TextField
            label="WhatsApp"
            type="tel"
            hint="If different"
            value={form.whatsapp_phone}
            onChange={set('whatsapp_phone')}
            error={errors.whatsapp_phone}
          />
        </div>
        <TextField label="Email" type="email" value={form.email} onChange={set('email')} error={errors.email} />
        <TextField
          label="National ID"
          inputMode="numeric"
          value={form.national_id}
          onChange={set('national_id')}
          error={errors.national_id}
        />
        <div className="grid grid-cols-2 gap-3">
          <TextField label="Next of kin" value={form.next_of_kin_name} onChange={set('next_of_kin_name')} error={errors.next_of_kin_name} />
          <TextField
            label="Their phone"
            type="tel"
            value={form.next_of_kin_phone}
            onChange={set('next_of_kin_phone')}
            error={errors.next_of_kin_phone}
          />
        </div>
        <Button type="submit" variant="primary" size="lg" disabled={save.isPending}>
          {save.isPending ? 'Saving…' : 'Save'}
        </Button>
      </form>
    </SidePanel>
  );
}

/**
 * The house's charges (rent aside) and whether this tenant pays each one. Excuse a tenant from a charge, or charge
 * them again, from their next bill.
 */
function ChargesCard({ leaseId, nextBill, canManage }: { leaseId: number; nextBill: string; canManage: boolean }) {
  const charges = useLeaseCharges(leaseId);
  const include = useIncludeCharge();
  const [excusing, setExcusing] = useState<LeaseCharge | null>(null);
  const includeError = formMessage(include.error, ['charge_code']) ?? fieldErrors(include.error).charge_code;
  const rows = charges.data ?? [];

  return (
    <>
      {excusing && <ExcuseChargePanel leaseId={leaseId} charge={excusing} nextBill={nextBill} onClose={() => setExcusing(null)} />}
      <Card title="Charges" description="What this tenant pays besides rent" id="charges">
        {charges.isError && <Notice tone="danger">{charges.error.message}</Notice>}
        {includeError && <Notice tone="danger">{includeError}</Notice>}
        {charges.isPending ? (
          <span className="text-sm text-muted">Loading…</span>
        ) : rows.length === 0 ? (
          <span className="text-sm text-muted">This property has no charges besides rent.</span>
        ) : (
          <ul className="m-0 flex list-none flex-col divide-y divide-line p-0">
            {rows.map((c) => (
              <li key={c.charge_code} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span className="flex min-w-0 flex-col">
                  <span className={cn('font-semibold', c.excluded && 'text-muted line-through')}>{c.label}</span>
                  <span className="num text-xs text-muted">
                    {c.billing_type === 'metered'
                      ? `${formatKES(c.rate)} per ${c.unit_of_measure || 'unit'}`
                      : `${formatKES(c.rate)} a month`}
                    {c.excluded && c.reason ? ` · ${c.reason}` : ''}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  {c.excluded ? (
                    <Badge tone="info">
                      {c.excluded_from && c.excluded_from >= nextBill
                        ? `Excused from ${formatDate(c.excluded_from)}`
                        : `Excused since ${formatDate(c.excluded_from ?? nextBill)}`}
                    </Badge>
                  ) : c.charged_again_from ? (
                    <Badge tone="warn">Charged again from {formatDate(c.charged_again_from)}</Badge>
                  ) : (
                    <Badge tone="neutral">Charged</Badge>
                  )}
                  {canManage &&
                    (c.excluded ? (
                      <Button disabled={include.isPending} onClick={() => include.mutate({ leaseId, charge_code: c.charge_code })}>
                        Charge again
                      </Button>
                    ) : (
                      <Button onClick={() => setExcusing(c)}>Excuse…</Button>
                    ))}
                </span>
              </li>
            ))}
          </ul>
        )}
        {rows.length > 0 && (
          <span className="text-xs text-muted">Changes apply from the next bill ({formatDate(nextBill, { year: true })}).</span>
        )}
      </Card>
    </>
  );
}

function ExcuseChargePanel({
  leaseId,
  charge,
  nextBill,
  onClose,
}: {
  leaseId: number;
  charge: LeaseCharge;
  nextBill: string;
  onClose: () => void;
}) {
  const exclude = useExcludeCharge();
  const [reason, setReason] = useState('');
  const errors = fieldErrors(exclude.error);
  const message = errors.charge_code ?? errors.lease ?? formMessage(exclude.error, ['charge_code', 'lease', 'reason']);

  return (
    <SidePanel title={`Excuse from ${charge.label.toLowerCase()}`} subtitle="This tenant only" onClose={onClose} className="flex-none">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          exclude.mutate({ leaseId, charge_code: charge.charge_code, reason }, { onSuccess: onClose });
        }}
      >
        {message && <Notice tone="danger">{message}</Notice>}
        <TextField
          label="Reason (optional)"
          value={reason}
          maxLength={500}
          onChange={(e) => setReason(e.target.value)}
          error={errors.reason}
        />
        <span className="text-xs text-muted">
          From the next bill ({formatDate(nextBill, { year: true })}), {charge.label.toLowerCase()} is left off this tenant&apos;s bills
          {charge.billing_type === 'metered'
            ? ' and no meter readings are needed (that bill still charges last month’s usage if it was read)'
            : ''}
          . The next tenant of this house pays it. To change a bill already made, open it and choose Re-bill.
        </span>
        <Button type="submit" variant="primary" size="lg" disabled={exclude.isPending}>
          {exclude.isPending ? 'Saving…' : 'Excuse tenant'}
        </Button>
      </form>
    </SidePanel>
  );
}

/** Write off part or all of what the tenant owes. Not a payment: money collected stays the same and nothing is sent. */
function ExcuseBalancePanel({ leaseId, balance, onClose }: { leaseId: number; balance: string; onClose: () => void }) {
  const excuse = useExcuseBalance();
  const [amount, setAmount] = useState(balance);
  const [reason, setReason] = useState('');
  const errors = fieldErrors(excuse.error);
  const message = formMessage(excuse.error, ['amount', 'reason']);
  const cents = toCents(amount.trim() || '0');
  const valid = cents > 0 && cents <= toCents(balance);

  return (
    <SidePanel title="Excuse balance" subtitle={`Owes ${formatKES(balance, { decimals: 2 })}`} onClose={onClose} className="flex-none">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          excuse.mutate({ leaseId, amount: amount.trim(), reason }, { onSuccess: onClose });
        }}
      >
        {message && <Notice tone="danger">{message}</Notice>}
        <TextField
          label="Amount to excuse (KES)"
          inputMode="decimal"
          numeric
          required
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          error={errors.amount}
        />
        <TextField
          label="Reason"
          required
          value={reason}
          maxLength={500}
          onChange={(e) => setReason(e.target.value)}
          error={errors.reason}
        />
        <span className="text-xs text-muted">
          {valid && `They'll owe ${formatKES((toCents(balance) - cents) / 100, { decimals: 2 })}. `}
          This isn&apos;t a payment, so money collected stays the same. The tenant isn&apos;t told and never sees the reason. You can undo
          it.
        </span>
        <Button type="submit" variant="primary" size="lg" disabled={excuse.isPending || !valid || reason.trim() === ''}>
          {excuse.isPending ? 'Saving…' : 'Excuse balance'}
        </Button>
      </form>
    </SidePanel>
  );
}

/**
 * Add arrears to or take them off the tenant's balance by hand, e.g. arrears forgotten or mistyped when an existing
 * tenant was set up. Bills already sent don't change: an addition shows as arrears on the next bill.
 */
function AdjustArrearsPanel({ leaseId, balance, onClose }: { leaseId: number; balance: string; onClose: () => void }) {
  const adjust = useAdjustBalance();
  const [direction, setDirection] = useState<'add' | 'reduce'>('add');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [billNote, setBillNote] = useState('');
  const [sameAsReason, setSameAsReason] = useState(false);
  const note = direction === 'add' ? (sameAsReason ? reason : billNote).trim() : '';
  const errors = fieldErrors(adjust.error);
  const message = formMessage(adjust.error, ['amount', 'reason', 'bill_note']);
  const owed = toCents(balance);
  const cents = toCents(amount.trim() || '0');
  const valid = cents > 0 && (direction === 'add' || cents <= Math.max(0, owed));
  const after = owed + (direction === 'add' ? cents : -cents);
  const owesText = (c: number) => (c < 0 ? `${formatKES(-c / 100, { decimals: 2 })} credit` : formatKES(c / 100, { decimals: 2 }));

  return (
    <SidePanel title="Adjust arrears" subtitle={`Owes ${owesText(owed)}`} onClose={onClose} className="flex-none">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          const signed = (direction === 'reduce' ? -cents : cents) / 100;
          adjust.mutate({ leaseId, amount: signed.toFixed(2), reason, bill_note: note || null }, { onSuccess: onClose });
        }}
      >
        {message && <Notice tone="danger">{message}</Notice>}
        <SegmentedControl<'add' | 'reduce'>
          legend="What do you want to do?"
          name={`arrears-direction-${leaseId}`}
          value={direction}
          onChange={setDirection}
          options={[
            { value: 'add', label: 'Add arrears' },
            { value: 'reduce', label: 'Take off arrears' },
          ]}
        />
        <TextField
          label={direction === 'add' ? 'Amount to add (KES)' : 'Amount to take off (KES)'}
          inputMode="decimal"
          numeric
          required
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          error={errors.amount}
          hint={direction === 'reduce' ? `At most ${owesText(Math.max(0, owed))}.` : undefined}
        />
        <TextField
          label="Reason"
          required
          value={reason}
          maxLength={500}
          placeholder="e.g. Arrears from before Rentflow"
          onChange={(e) => setReason(e.target.value)}
          error={errors.reason}
          hint="Private: only your team sees it."
        />
        {direction === 'add' && (
          <>
            <TextField
              label="Note on the tenant's bill (optional)"
              value={sameAsReason ? reason : billNote}
              maxLength={200}
              disabled={sameAsReason}
              placeholder="e.g. Water arrears for Aug 2026"
              onChange={(e) => setBillNote(e.target.value)}
              error={errors.bill_note}
              hint="Shown under the arrears on their next bill, so they know what it's for."
            />
            <CheckboxField label="Same as the reason" checked={sameAsReason} onChange={setSameAsReason} />
          </>
        )}
        <span className="text-xs text-muted">
          {valid && `They'll owe ${owesText(after)}. `}
          Bills already sent don&apos;t change:{' '}
          {direction === 'add' ? 'this shows as arrears on their next bill' : "what's left on them goes down"}. The tenant isn&apos;t
          messaged. You can undo it.
        </span>
        <Button type="submit" variant="primary" size="lg" disabled={adjust.isPending || !valid || reason.trim() === ''}>
          {adjust.isPending ? 'Saving…' : direction === 'add' ? 'Add arrears' : 'Take off arrears'}
        </Button>
      </form>
    </SidePanel>
  );
}

/** Arrears added or taken off by hand, newest first (hidden when there are none). */
function ArrearsAdjustments({ leaseId, canUndo }: { leaseId: number; canUndo: boolean }) {
  const adjustments = useBalanceAdjustments(leaseId);
  const undo = useUndoBalanceAdjustment();
  const rows = adjustments.data ?? [];
  const error = fieldErrors(undo.error).adjustment ?? formMessage(undo.error, ['adjustment']);
  if (rows.length === 0) return null;

  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-muted">Arrears adjustments ({rows.length})</summary>
      {error && <Notice tone="danger">{error}</Notice>}
      <ul className="m-0 mt-2 flex list-none flex-col gap-2 p-0">
        {rows.map((x) => (
          <li key={x.id} className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex min-w-0 flex-col">
              <span className={cn('num', x.undone_at && 'text-muted line-through')}>
                {toCents(x.amount) < 0
                  ? `− ${formatKES(-toCents(x.amount) / 100, { decimals: 2 })}`
                  : `+ ${formatKES(x.amount, { decimals: 2 })}`}
              </span>
              <span className="text-xs text-muted">
                {formatDate(x.created_at, { year: true })}
                {x.created_by ? ` · ${x.created_by}` : ''} · {x.reason}
              </span>
              {x.bill_note && (
                <span className="text-xs text-muted">
                  On the bill: “{x.bill_note}”
                  {x.billed_invoice ? (
                    <>
                      {' '}
                      · <Link to={`/admin/bills/${x.billed_invoice.id}`}>{x.billed_invoice.invoice_number}</Link>
                    </>
                  ) : (
                    ' · next bill'
                  )}
                </span>
              )}
              {x.undone_at && (
                <span className="text-xs text-muted">
                  Undone {formatDate(x.undone_at, { year: true })}
                  {x.undone_by ? ` · ${x.undone_by}` : ''}
                </span>
              )}
            </span>
            {canUndo && !x.undone_at && (
              <Button disabled={undo.isPending} onClick={() => undo.mutate({ leaseId, id: x.id })}>
                Undo
              </Button>
            )}
          </li>
        ))}
      </ul>
    </details>
  );
}

/** Amounts excused on the lease, newest first (hidden when there are none). */
function ExcusedBalances({ leaseId, canUndo }: { leaseId: number; canUndo: boolean }) {
  const excusals = useBalanceExcusals(leaseId);
  const undo = useUndoBalanceExcusal();
  const rows = excusals.data ?? [];
  const error = fieldErrors(undo.error).excusal ?? formMessage(undo.error, ['excusal']);
  if (rows.length === 0) return null;

  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-muted">Excused balances ({rows.length})</summary>
      {error && <Notice tone="danger">{error}</Notice>}
      <ul className="m-0 mt-2 flex list-none flex-col gap-2 p-0">
        {rows.map((x) => (
          <li key={x.id} className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex min-w-0 flex-col">
              <span className={cn('num', x.undone_at && 'text-muted line-through')}>{formatKES(x.amount, { decimals: 2 })}</span>
              <span className="text-xs text-muted">
                {formatDate(x.created_at, { year: true })}
                {x.created_by ? ` · ${x.created_by}` : ''} · {x.reason}
              </span>
              {x.undone_at && (
                <span className="text-xs text-muted">
                  Undone {formatDate(x.undone_at, { year: true })}
                  {x.undone_by ? ` · ${x.undone_by}` : ''}
                </span>
              )}
            </span>
            {canUndo && !x.undone_at && (
              <Button disabled={undo.isPending} onClick={() => undo.mutate({ leaseId, id: x.id })}>
                Undo
              </Button>
            )}
          </li>
        ))}
      </ul>
    </details>
  );
}

/** New monthly rent from the next bill; bills already sent keep theirs (re-bill one to correct it). */
function ChangeRentPanel({ leaseId, unit, rent, onClose }: { leaseId: number; unit: string; rent: string; onClose: () => void }) {
  const change = useChangeRent();
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const errors = fieldErrors(change.error);
  const message = formMessage(change.error, ['monthly_rent', 'reason']);

  return (
    <SidePanel title={`Change rent for ${unit}`} subtitle={`Now ${formatKES(rent)} a month`} onClose={onClose} className="flex-none">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          change.mutate({ leaseId, monthly_rent: amount, reason }, { onSuccess: onClose });
        }}
      >
        {message && <Notice tone="danger">{message}</Notice>}
        <TextField
          label="New rent a month (KES)"
          inputMode="decimal"
          numeric
          required
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          error={errors.monthly_rent ?? errors.lease}
        />
        <TextField
          label="Reason (optional)"
          value={reason}
          maxLength={500}
          onChange={(e) => setReason(e.target.value)}
          error={errors.reason}
        />
        <span className="text-xs text-muted">
          Applies from the next bill. Bills already sent keep the old rent. To correct one, open the bill and choose Re-bill.
        </span>
        <Button type="submit" variant="primary" size="lg" disabled={change.isPending || amount.trim() === ''}>
          {change.isPending ? 'Saving…' : 'Change rent'}
        </Button>
      </form>
    </SidePanel>
  );
}

/** Past rent changes on the lease, newest first (hidden when there are none). */
function RentHistory({ leaseId }: { leaseId: number }) {
  const changes = useRentChanges(leaseId);
  const rows = changes.data ?? [];
  if (rows.length === 0) return null;

  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-muted">Rent history ({rows.length})</summary>
      <ul className="m-0 mt-2 flex list-none flex-col gap-2 p-0">
        {rows.map((c) => (
          <li key={c.id} className="flex flex-col">
            <span className="num">
              {formatKES(c.old_rent)} → {formatKES(c.new_rent)}
            </span>
            <span className="text-xs text-muted">
              {formatDate(c.created_at, { year: true })}
              {c.changed_by ? ` · ${c.changed_by}` : ''}
              {c.reason ? ` · ${c.reason}` : ''}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}

function EndLeasePanel({ leaseId, unit, startDate, onClose }: { leaseId: number; unit: string; startDate: string; onClose: () => void }) {
  const end = useEndLease();
  const [date, setDate] = useState('');
  const errors = fieldErrors(end.error);
  const message = formMessage(end.error, ['end_date']);

  return (
    <SidePanel title={`Move out of ${unit}`} subtitle="Ends the lease; the unit becomes vacant" onClose={onClose} className="flex-none">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          end.mutate({ leaseId, end_date: date }, { onSuccess: onClose });
        }}
      >
        {message && <Notice tone="danger">{message}</Notice>}
        <TextField
          label="Last day in the unit"
          type="date"
          required
          min={startDate}
          value={date}
          onChange={(e) => setDate(e.target.value)}
          error={errors.end_date}
        />
        <span className="text-xs text-muted">
          What the tenant still owes (or their credit) stays on their statement. No more bills are created.
        </span>
        <Button type="submit" variant="danger-outline" size="lg" disabled={end.isPending}>
          {end.isPending ? 'Saving…' : 'End lease'}
        </Button>
      </form>
    </SidePanel>
  );
}

/**
 * A tenant's portal password: type a new one (works at once; tell the tenant) or email them a reset link
 * so they choose their own. Only for tenants who have set up their login.
 */
function PasswordPanel({ tenant, onClose }: { tenant: AdminTenant; onClose: () => void }) {
  const setPassword = useSetTenantPassword();
  const sendLink = useSendTenantPasswordReset();
  const [password, setValue] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [mismatch, setMismatch] = useState('');
  const errors = fieldErrors(setPassword.error);
  const message = formMessage(setPassword.error, ['password']);
  const linkError = formMessage(sendLink.error);

  return (
    <SidePanel title="Password" subtitle={tenant.full_name} onClose={onClose} className="flex-none">
      {setPassword.isSuccess ? (
        <Notice tone="success">
          Password changed. Let {tenant.first_name} know their new password; they log in with {tenant.email ?? `ID ${tenant.national_id}`}.
          Their app was logged out.
        </Notice>
      ) : (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (password !== confirm) return setMismatch("Passwords don't match");
            setPassword.mutate({ tenantId: tenant.id, password, password_confirmation: confirm });
          }}
        >
          <span className="text-sm text-muted">Type a new password and tell the tenant what it is. It works straight away.</span>
          {message && <Notice tone="danger">{message}</Notice>}
          <TextField
            label="New password"
            type={show ? 'text' : 'password'}
            autoComplete="new-password"
            required
            minLength={8}
            hint="At least 8 characters"
            value={password}
            onChange={(e) => setValue(e.target.value)}
            error={errors.password}
          />
          <TextField
            label="Confirm password"
            type={show ? 'text' : 'password'}
            autoComplete="new-password"
            required
            value={confirm}
            onChange={(e) => {
              setConfirm(e.target.value);
              setMismatch('');
            }}
            error={mismatch}
          />
          <CheckboxField label="Show password" checked={show} onChange={setShow} />
          <Button type="submit" variant="primary" size="lg" disabled={setPassword.isPending}>
            {setPassword.isPending ? 'Saving…' : 'Set password'}
          </Button>
        </form>
      )}

      <div className="flex flex-col gap-3 border-0 border-t border-solid border-line pt-4">
        <span className="text-sm text-muted">Or email {tenant.first_name} a link to choose their own password (works for 24 hours).</span>
        {sendLink.data ? (
          <MessagesNotice title="Reset link sent" messages={sendLink.data.messages} />
        ) : (
          <Button onClick={() => sendLink.mutate(tenant.id)} disabled={sendLink.isPending || !tenant.email}>
            {sendLink.isPending ? 'Sending…' : 'Email a reset link'}
          </Button>
        )}
        {!tenant.email && <span className="text-xs text-muted">Add the tenant&apos;s email first (Edit details).</span>}
        {linkError && <Notice tone="danger">{linkError}</Notice>}
      </div>
    </SidePanel>
  );
}
