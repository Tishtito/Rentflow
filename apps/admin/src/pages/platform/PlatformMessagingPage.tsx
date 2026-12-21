import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ApiError,
  useDeliveryStats,
  usePlatformDeliveries,
  usePlatformSms,
  usePlatformWhatsApp,
  useRetryDelivery,
  useRetryFailedDeliveries,
} from '@rentflow/api';
import { channelLabel, formatDateTime, type PlatformDelivery, type PlatformSmsAccount, type PlatformWhatsAppNumber } from '@rentflow/core';
import {
  Button,
  Card,
  DataTable,
  DeliveryStatusBadge,
  ErrorState,
  EyeIcon,
  HomeIcon,
  FilterChips,
  LoadingState,
  MessagesNotice,
  Notice,
  PageHeader,
  Pager,
  RefreshIcon,
  SearchInput,
  StatCard,
  StatGrid,
  WhatsAppStatusBadge,
  actionsColumn,
} from '@rentflow/ui';
import { DefaultSenders } from './DefaultSenders';
import { MessageUsage } from './MessageUsage';

type Tab = 'messages' | 'usage' | 'defaults' | 'whatsapp' | 'sms';
type Status = '' | 'failed' | 'sent' | 'delivered' | 'queued';
type Channel = '' | 'email' | 'whatsapp' | 'sms';

/** Bill emails, WhatsApp messages and SMS across every account: failures and resending, plus each landlord's WhatsApp number and SMS account. */
export function PlatformMessagingPage() {
  const [params, setParams] = useSearchParams();
  const tabs: Tab[] = ['messages', 'usage', 'defaults', 'whatsapp', 'sms'];
  const tab: Tab = tabs.find((t) => t === params.get('tab')) ?? 'messages';
  const stats = useDeliveryStats();
  const count = (status: string) => (stats.data?.last_24h ?? []).filter((s) => s.status === status).reduce((n, s) => n + s.count, 0);

  return (
    <>
      <PageHeader title="Messaging & delivery" subtitle="Bills and invitations sent by email, WhatsApp and SMS, for every account" />
      {(tab === 'messages' || tab === 'whatsapp' || tab === 'sms') && (
        <StatGrid label="Last 24 hours">
          <StatCard label="Sent · 24 h" value={count('sent') + count('delivered')} />
          <StatCard label="Delivered · 24 h" value={count('delivered')} footnote="WhatsApp confirms delivery" />
          <StatCard label="Failed · 24 h" value={count('failed')} tone={count('failed') ? 'danger' : 'default'} />
          <StatCard
            label="Failed · waiting"
            value={stats.data?.failed_total ?? '—'}
            tone={stats.data?.failed_total ? 'warn' : 'default'}
            footnote="Not resent yet"
          />
        </StatGrid>
      )}
      <FilterChips<Tab>
        label="Section"
        value={tab}
        onChange={(v) => setParams(v === 'messages' ? {} : { tab: v }, { replace: true })}
        options={[
          { value: 'messages', label: 'Messages' },
          { value: 'usage', label: 'Usage & cost' },
          { value: 'defaults', label: 'Default accounts' },
          { value: 'whatsapp', label: 'WhatsApp numbers' },
          { value: 'sms', label: 'SMS accounts' },
        ]}
      />
      {tab === 'messages' ? (
        <Messages />
      ) : tab === 'usage' ? (
        <MessageUsage />
      ) : tab === 'defaults' ? (
        <DefaultSenders />
      ) : tab === 'sms' ? (
        <SmsAccounts />
      ) : (
        <WhatsAppNumbers />
      )}
    </>
  );
}

function Messages() {
  const [params, setParams] = useSearchParams();
  const status = (params.get('status') ?? '') as Status;
  const accountId = params.get('account') ? Number(params.get('account')) : undefined;
  const [channel, setChannel] = useState<Channel>('');
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [page, setPage] = useState(1);
  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);
  const deliveries = usePlatformDeliveries({
    status: status || undefined,
    channel: channel || undefined,
    account_id: accountId,
    q: debounced || undefined,
    page,
  });
  const retry = useRetryDelivery();
  const retryAll = useRetryFailedDeliveries();
  const error = retry.error ?? retryAll.error;

  return (
    <Card padded={false}>
      <div className="flex flex-wrap items-end gap-4 px-4 pb-1.5 pt-4">
        <SearchInput
          label="Search messages"
          placeholder="Recipient or error"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full sm:max-w-[300px]"
        />
        <FilterChips<Status>
          label="Status"
          value={status}
          onChange={(v) => {
            const next = new URLSearchParams(params);
            if (v) next.set('status', v);
            else next.delete('status');
            setParams(next, { replace: true });
            setPage(1);
          }}
          options={[
            { value: '', label: 'All' },
            { value: 'failed', label: 'Failed' },
            { value: 'sent', label: 'Sent' },
            { value: 'delivered', label: 'Delivered' },
            { value: 'queued', label: 'Queued' },
          ]}
        />
        <FilterChips<Channel>
          label="Channel"
          value={channel}
          onChange={(v) => {
            setChannel(v);
            setPage(1);
          }}
          options={[
            { value: '', label: 'Any' },
            { value: 'email', label: 'Email' },
            { value: 'whatsapp', label: 'WhatsApp' },
            { value: 'sms', label: 'SMS' },
          ]}
        />
        <Button
          className="ml-auto"
          disabled={retryAll.isPending}
          onClick={() => {
            retry.reset();
            retryAll.mutate(accountId ?? null);
          }}
        >
          {retryAll.isPending ? 'Resending…' : accountId ? 'Resend failed (this account)' : 'Resend all failed'}
        </Button>
      </div>
      {accountId && (
        <p className="m-0 px-4 text-xs text-muted">
          One account only · <Link to="/platform/messaging">show all accounts</Link>
        </p>
      )}
      {retryAll.data &&
        (retryAll.data.messages.length > 0 ? (
          <MessagesNotice className="mx-4 mt-2" title="Failed messages are being resent" messages={retryAll.data.messages} />
        ) : (
          <Notice className="mx-4 mt-2" tone="info">
            No failed messages to resend.
          </Notice>
        ))}
      {retry.data && <MessagesNotice className="mx-4 mt-2" title="Resending the message" messages={retry.data.messages} />}
      {error && (
        <Notice className="mx-4 mt-2" tone="danger">
          {error instanceof ApiError ? error.message : "Can't reach the server."}
        </Notice>
      )}
      {deliveries.isPending ? (
        <LoadingState />
      ) : deliveries.isError ? (
        <ErrorState className="m-4" message={deliveries.error.message} onRetry={() => void deliveries.refetch()} />
      ) : (
        <>
          <DataTable<PlatformDelivery>
            caption="Messages"
            rows={deliveries.data.data}
            rowKey={(d) => d.id}
            empty="No messages match."
            columns={[
              { key: 'when', header: 'When', cell: (d) => <span className="whitespace-nowrap">{formatDateTime(d.created_at)}</span> },
              {
                key: 'account',
                header: 'Account',
                cell: (d) => (d.account ? <Link to={`/platform/accounts/${d.account.id}`}>{d.account.name}</Link> : '—'),
              },
              {
                key: 'to',
                header: 'To',
                cell: (d) => (
                  <>
                    {d.tenant ?? d.recipient}
                    <span className="block text-xs text-muted">
                      {channelLabel[d.channel]} · {d.type.replace(/_/g, ' ')}
                      {d.tenant && ` · ${d.recipient}`}
                    </span>
                  </>
                ),
              },
              {
                key: 'status',
                header: 'Status',
                cell: (d) => (
                  <>
                    <DeliveryStatusBadge status={d.status} />
                    {d.error && <span className="block max-w-[320px] text-xs text-danger-strong">{d.error}</span>}
                  </>
                ),
              },
              { key: 'tries', header: 'Tries', align: 'right', numeric: true, cell: (d) => d.attempts },
              actionsColumn<PlatformDelivery>((d) => [
                {
                  label: `Resend to ${d.recipient}`,
                  icon: RefreshIcon,
                  onClick: () => {
                    retryAll.reset();
                    retry.mutate(d.id);
                  },
                  hidden: d.status !== 'failed',
                  disabled: retry.isPending && retry.variables === d.id,
                },
                {
                  label: `View ${d.account?.name ?? 'account'}`,
                  icon: HomeIcon,
                  to: `/platform/accounts/${d.account?.id}`,
                  hidden: !d.account,
                },
              ]),
            ]}
          />
          <Pager meta={deliveries.data.meta} page={page} onPage={setPage} busy={deliveries.isFetching} />
        </>
      )}
    </Card>
  );
}

function WhatsAppNumbers() {
  const numbers = usePlatformWhatsApp();

  return (
    <Card padded={false} description="Each landlord sends bills from their own WhatsApp Business number. Tokens are never shown.">
      {numbers.isPending ? (
        <LoadingState />
      ) : numbers.isError ? (
        <ErrorState className="m-4" message={numbers.error.message} onRetry={() => void numbers.refetch()} />
      ) : (
        <DataTable<PlatformWhatsAppNumber>
          caption="WhatsApp numbers"
          rows={numbers.data}
          rowKey={(n) => n.account_id}
          empty="No landlord has connected WhatsApp yet."
          columns={[
            { key: 'account', header: 'Account', cell: (n) => <Link to={`/platform/accounts/${n.account_id}`}>{n.account_name}</Link> },
            {
              key: 'number',
              header: 'Number',
              cell: (n) => (
                <>
                  {n.display_phone_number ?? '—'}
                  {n.verified_name && <span className="block text-xs text-muted">{n.verified_name}</span>}
                </>
              ),
            },
            { key: 'template', header: 'Template', cell: (n) => n.template_name },
            { key: 'sent', header: 'Sent · 7d', align: 'right', numeric: true, cell: (n) => n.sent_7d },
            {
              key: 'failed',
              header: 'Failed · 7d',
              align: 'right',
              numeric: true,
              cell: (n) => (n.failed_7d ? <span className="text-danger-strong">{n.failed_7d}</span> : 0),
            },
            { key: 'checked', header: 'Last checked', cell: (n) => (n.verified_at ? formatDateTime(n.verified_at) : '—') },
            { key: 'status', header: 'Status', cell: (n) => <WhatsAppStatusBadge status={n.status} /> },
            actionsColumn<PlatformWhatsAppNumber>((n) => [
              { label: `View ${n.account_name}`, icon: EyeIcon, to: `/platform/accounts/${n.account_id}` },
            ]),
          ]}
        />
      )}
    </Card>
  );
}

function SmsAccounts() {
  const accounts = usePlatformSms();

  return (
    <Card padded={false} description="Each landlord sends SMS from their own Africa's Talking account. API keys are never shown.">
      {accounts.isPending ? (
        <LoadingState />
      ) : accounts.isError ? (
        <ErrorState className="m-4" message={accounts.error.message} onRetry={() => void accounts.refetch()} />
      ) : (
        <DataTable<PlatformSmsAccount>
          caption="SMS accounts"
          rows={accounts.data}
          rowKey={(a) => a.account_id}
          empty="No landlord has connected SMS yet."
          columns={[
            { key: 'account', header: 'Account', cell: (a) => <Link to={`/platform/accounts/${a.account_id}`}>{a.account_name}</Link> },
            {
              key: 'username',
              header: "Africa's Talking",
              cell: (a) => (
                <>
                  {a.username}
                  <span className="block text-xs text-muted">{a.sender_id ? `Sender ${a.sender_id}` : 'Default sender'}</span>
                </>
              ),
            },
            { key: 'balance', header: 'Balance', align: 'right', cell: (a) => a.balance ?? '—' },
            { key: 'sent', header: 'Sent · 7d', align: 'right', numeric: true, cell: (a) => a.sent_7d },
            {
              key: 'failed',
              header: 'Failed · 7d',
              align: 'right',
              numeric: true,
              cell: (a) => (a.failed_7d ? <span className="text-danger-strong">{a.failed_7d}</span> : 0),
            },
            { key: 'checked', header: 'Last checked', cell: (a) => (a.verified_at ? formatDateTime(a.verified_at) : '—') },
            { key: 'status', header: 'Status', cell: (a) => <WhatsAppStatusBadge status={a.status} /> },
            actionsColumn<PlatformSmsAccount>((a) => [
              { label: `View ${a.account_name}`, icon: EyeIcon, to: `/platform/accounts/${a.account_id}` },
            ]),
          ]}
        />
      )}
    </Card>
  );
}
