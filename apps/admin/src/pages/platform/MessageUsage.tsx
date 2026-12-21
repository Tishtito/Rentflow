import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMessageUsage, useSaveWhatsAppPrice, useWhatsAppPrices } from '@rentflow/api';
import {
  formatDate,
  formatDateTime,
  formatKES,
  formatUSD,
  nairobiToday,
  whatsAppCategoryLabel,
  type MessageUsageRow,
  type WhatsAppPrice,
} from '@rentflow/core';
import {
  Button,
  Card,
  DataTable,
  ErrorState,
  EyeIcon,
  LoadingState,
  Notice,
  SelectField,
  SidePanel,
  StatCard,
  StatGrid,
  TextField,
  actionsColumn,
} from '@rentflow/ui';
import { fieldErrors, formMessage } from '../../errors';

/** Messages each landlord sent in a month, by channel, and what their WhatsApp and SMS cost. */
export function MessageUsage() {
  const [month, setMonth] = useState(() => nairobiToday().slice(0, 7));
  const [prices, setPrices] = useState(false);
  const usage = useMessageUsage(month);
  const totals = usage.data?.totals;

  return (
    <>
      <StatGrid label="Messages this month">
        <StatCard label="Emails" value={totals?.email ?? '—'} />
        <StatCard label="WhatsApp messages" value={totals?.whatsapp ?? '—'} />
        <StatCard label="SMS" value={totals?.sms ?? '—'} />
        <StatCard label="SMS cost" value={totals ? formatKES(totals.sms_cost) : '—'} footnote="As charged by Africa's Talking" />
        <StatCard
          label="Paid by Rentflow"
          value={totals ? `${totals.whatsapp_via_rentflow + totals.sms_via_rentflow}` : '—'}
          footnote={totals ? `Messages via Rentflow's accounts · SMS ${formatKES(totals.sms_cost_via_rentflow)}` : undefined}
        />
        <StatCard
          label="Estimated WhatsApp cost"
          value={totals ? formatUSD(totals.estimated_cost) : '—'}
          footnote="Messages × the price list"
        />
        <StatCard
          label="Reported by Meta"
          value={totals?.reported_cost ? formatUSD(totals.reported_cost) : '—'}
          footnote="US dollar accounts only"
        />
      </StatGrid>
      <div className="flex flex-wrap items-start gap-5">
        <Card padded={false} className="min-w-0 flex-[3_1_560px]">
          <p className="m-0 max-w-[720px] px-4 pt-4 text-sm text-muted">
            Bills, receipts, invitations and password resets sent to tenants. Landlords on their own accounts pay Meta / Africa&apos;s
            Talking themselves; Rentflow pays for messages sent “via Rentflow”. Meta&apos;s figure also includes messages sent outside
            Rentflow.
          </p>
          <div className="flex flex-wrap items-end gap-4 px-4 pb-2 pt-3">
            <TextField
              label="Month"
              type="month"
              value={month}
              onChange={(e) => e.target.value && setMonth(e.target.value)}
              className="w-full sm:w-[170px]"
            />
            <Button className="ml-auto" onClick={() => setPrices(true)}>
              WhatsApp prices
            </Button>
          </div>
          {usage.isPending ? (
            <LoadingState />
          ) : usage.isError ? (
            <ErrorState className="m-4" message={usage.error.message} onRetry={() => void usage.refetch()} />
          ) : (
            <DataTable<MessageUsageRow>
              caption="Messages per landlord"
              rows={usage.data.accounts}
              rowKey={(r) => r.account_id}
              empty="No landlord accounts yet."
              columns={[
                {
                  key: 'account',
                  header: 'Landlord',
                  cell: (r) => (
                    <>
                      <Link to={`/platform/accounts/${r.account_id}`}>{r.account_name}</Link>
                      {r.account_status !== 'active' && <span className="block text-xs capitalize text-muted">{r.account_status}</span>}
                    </>
                  ),
                },
                { key: 'email', header: 'Email', align: 'right', numeric: true, cell: (r) => r.email },
                {
                  key: 'whatsapp',
                  header: 'WhatsApp',
                  align: 'right',
                  numeric: true,
                  cell: (r) => <Count total={r.whatsapp} viaRentflow={r.whatsapp_via_rentflow} using={r.whatsapp_using} />,
                },
                {
                  key: 'sms',
                  header: 'SMS',
                  align: 'right',
                  numeric: true,
                  cell: (r) => <Count total={r.sms} viaRentflow={r.sms_via_rentflow} using={r.sms_using} />,
                },
                {
                  key: 'sms_cost',
                  header: 'SMS cost',
                  align: 'right',
                  numeric: true,
                  cell: (r) =>
                    r.sms ? (
                      <>
                        {formatKES(r.sms_cost)}
                        {r.sms_via_rentflow > 0 && (
                          <span className="block text-xs text-muted">{formatKES(r.sms_cost_via_rentflow)} by Rentflow</span>
                        )}
                      </>
                    ) : (
                      '—'
                    ),
                },
                {
                  key: 'estimated',
                  header: 'WhatsApp est. cost',
                  align: 'right',
                  numeric: true,
                  cell: (r) => (r.whatsapp ? formatUSD(r.estimated_cost) : '—'),
                },
                { key: 'reported', header: 'Reported by Meta', align: 'right', numeric: true, cell: (r) => <Reported row={r} /> },
                actionsColumn<MessageUsageRow>((r) => [
                  { label: `View ${r.account_name}`, icon: EyeIcon, to: `/platform/accounts/${r.account_id}` },
                ]),
              ]}
            />
          )}
        </Card>
        {prices && <PricesPanel onClose={() => setPrices(false)} />}
      </div>
    </>
  );
}

const usingLabel = { own: 'Own account', default: "Rentflow's", off: 'Turned off', blocked: 'Off (by Rentflow)' } as const;

/** A month's count, how many went via Rentflow's accounts, and what the landlord sends from now. */
function Count({ total, viaRentflow, using }: { total: number; viaRentflow: number; using: MessageUsageRow['sms_using'] }) {
  return (
    <>
      {total}
      {viaRentflow > 0 && <span className="block text-xs text-muted">{viaRentflow} via Rentflow</span>}
      <span className="block text-xs text-muted">{using ? usingLabel[using] : 'Not set up'}</span>
    </>
  );
}

function Reported({ row }: { row: MessageUsageRow }) {
  const r = row.reported;
  if (!r) return <span className="text-muted">{row.whatsapp_connected ? 'No report yet' : 'Not connected'}</span>;
  return (
    <>
      {r.cost === null ? '—' : r.currency === 'USD' ? formatUSD(r.cost) : `${r.currency} ${Number(r.cost).toFixed(2)}`}
      {r.error ? (
        <span className="block max-w-[260px] text-xs text-danger-strong md:ml-auto">{r.error}</span>
      ) : (
        r.fetched_at && <span className="block text-xs text-muted">{formatDateTime(r.fetched_at)}</span>
      )}
    </>
  );
}

function PricesPanel({ onClose }: { onClose: () => void }) {
  const prices = useWhatsAppPrices();
  const save = useSaveWhatsAppPrice();
  const [f, setF] = useState(() => ({ category: 'utility', price: '', effective_from: nairobiToday() }));
  const errors = fieldErrors(save.error);
  const message = formMessage(save.error, Object.keys(f));
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => {
    save.reset();
    setF({ ...f, [k]: e.target.value });
  };

  return (
    <SidePanel title="WhatsApp prices" subtitle="US dollars per message, for estimated costs" onClose={onClose}>
      <div className="flex flex-col gap-5">
        <Notice tone="info">
          Rentflow&apos;s bills, receipts and invitations are utility messages. Check prices against Meta&apos;s rate card (Rest of Africa).
        </Notice>
        {prices.isPending ? (
          <LoadingState />
        ) : prices.isError ? (
          <ErrorState message={prices.error.message} onRetry={() => void prices.refetch()} />
        ) : (
          prices.data.map((p: WhatsAppPrice) => (
            <div key={p.category}>
              <p className="m-0 font-semibold">
                {whatsAppCategoryLabel[p.category]}: {p.current ? formatUSD(p.current) : 'no price'}
              </p>
              <ul className="m-0 mt-1 list-none p-0 text-xs text-muted">
                {p.history.map((h) => (
                  <li key={h.effective_from}>
                    {formatUSD(h.price)} from {formatDate(h.effective_from, { year: true })}
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate(f, { onSuccess: () => setF({ ...f, price: '' }) });
          }}
        >
          {message && <Notice tone="danger">{message}</Notice>}
          {save.isSuccess && <Notice tone="success">Price saved.</Notice>}
          <SelectField
            label="Message type"
            value={f.category}
            error={errors.category}
            onChange={set('category')}
            options={[
              { value: 'utility', label: whatsAppCategoryLabel.utility },
              { value: 'marketing', label: whatsAppCategoryLabel.marketing },
            ]}
          />
          <TextField label="New price (USD)" inputMode="decimal" required value={f.price} error={errors.price} onChange={set('price')} />
          <TextField
            label="Applies from"
            type="date"
            required
            hint="Messages sent before this date keep their price"
            value={f.effective_from}
            error={errors.effective_from}
            onChange={set('effective_from')}
          />
          <Button type="submit" variant="primary" size="lg" disabled={save.isPending}>
            {save.isPending ? 'Saving…' : 'Save price'}
          </Button>
        </form>
      </div>
    </SidePanel>
  );
}
