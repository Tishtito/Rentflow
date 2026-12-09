import { useEffect, useState } from 'react';
import { useCan, useDismissMessage, useFailedMessages, useResendAllMessages, useResendMessage, useRestoreMessage } from '@rentflow/api';
import { channelLabel, failureHelp, formatDateTime, type TenantMessage } from '@rentflow/core';
import {
  Button,
  Card,
  CloseIcon,
  DataTable,
  ErrorState,
  EyeIcon,
  FilterChips,
  LoadingState,
  MessagesNotice,
  Notice,
  PageHeader,
  Pager,
  PencilIcon,
  ReceiptIcon,
  RefreshIcon,
  SearchInput,
  actionsColumn,
} from '@rentflow/ui';
import { fieldErrors, formMessage } from '../errors';
import { MessagePanel, messageAbout } from '../panels/MessagePanel';

type Channel = '' | 'email' | 'whatsapp';

/** Bills, receipts and invitations that didn't reach the tenant: why, resend, dismiss. */
export function MessagesPage() {
  const can = useCan();
  const canManage = can('invoices.manage');
  const [channel, setChannel] = useState<Channel>('');
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<number | null>(null);
  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const messages = useFailedMessages({ search: debounced || undefined, channel: channel || undefined, page });
  const resend = useResendMessage();
  const resendAll = useResendAllMessages();
  const dismiss = useDismissMessage();
  const restore = useRestoreMessage();
  const actions = [resend, resendAll, dismiss, restore];
  // One notice at a time: the last thing done.
  const start = () => actions.forEach((a) => a.reset());
  const failure = actions.find((a) => a.error)?.error;
  const error = fieldErrors(failure).message ?? formMessage(failure, ['message']);
  const filtered = debounced !== '' || channel !== '';

  // The last row of the last page was resent or dismissed.
  const lastPage = messages.data?.meta.last_page;
  useEffect(() => {
    if (lastPage && page > lastPage) setPage(lastPage);
  }, [lastPage, page]);

  return (
    <>
      <PageHeader
        title="Messages"
        subtitle="Bills, receipts and invitations that didn't reach the tenant"
        actions={
          canManage && (messages.data?.meta.total ?? 0) > 0 && !filtered ? (
            <Button
              variant="primary"
              disabled={resendAll.isPending}
              onClick={() => {
                start();
                resendAll.mutate();
              }}
            >
              {resendAll.isPending ? 'Resending…' : 'Resend all'}
            </Button>
          ) : undefined
        }
      />

      {resendAll.data && <MessagesNotice title="Resending failed messages" messages={resendAll.data.messages} />}
      {resend.data && <MessagesNotice title="Resending the message" messages={resend.data.messages} />}
      {(resend.data || resendAll.data) && <span className="text-xs text-muted">If one fails again, it comes back to this list.</span>}
      {dismiss.isSuccess && (
        <Notice tone="info">
          Message dismissed.{' '}
          <button
            type="button"
            className="min-h-touch border-0 bg-transparent p-0 font-semibold underline"
            onClick={() => {
              const id = dismiss.variables;
              start();
              restore.mutate(id);
            }}
          >
            Undo
          </button>
        </Notice>
      )}
      {error && <Notice tone="danger">{error}</Notice>}

      <div className="flex flex-wrap items-start gap-6">
        <Card padded={false} className="min-w-0 flex-[3_1_560px]">
          <div className="flex flex-wrap items-end gap-4 px-4 pb-1.5 pt-4">
            <SearchInput
              label="Search messages"
              placeholder="Tenant or house"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full sm:max-w-[300px]"
            />
            <FilterChips<Channel>
              label="Sent by"
              value={channel}
              onChange={(v) => {
                setChannel(v);
                setPage(1);
              }}
              options={[
                { value: '', label: 'Any' },
                { value: 'email', label: 'Email' },
                { value: 'whatsapp', label: 'WhatsApp' },
              ]}
            />
          </div>
          {messages.isPending ? (
            <LoadingState />
          ) : messages.isError ? (
            <ErrorState className="m-4" message={messages.error.message} onRetry={() => void messages.refetch()} />
          ) : (
            <>
              <DataTable<TenantMessage>
                caption="Failed messages"
                rows={messages.data.data}
                rowKey={(m) => m.id}
                empty={filtered ? 'No failed messages match.' : 'No failed messages.'}
                columns={[
                  {
                    key: 'tenant',
                    header: 'Tenant',
                    cell: (m) => (
                      <>
                        {m.tenant?.full_name ?? '—'}
                        {m.unit_number && <span className="block text-xs text-muted">House {m.unit_number}</span>}
                      </>
                    ),
                  },
                  {
                    key: 'message',
                    header: 'Message',
                    cell: (m) => (
                      <>
                        {messageAbout(m)}
                        <span className="block break-all text-xs text-muted">
                          {channelLabel[m.channel]}
                          {m.recipient && ` · ${m.recipient}`}
                        </span>
                      </>
                    ),
                  },
                  {
                    key: 'why',
                    header: 'Why',
                    cell: (m) => (
                      <button
                        type="button"
                        className="max-w-[240px] cursor-pointer border-0 bg-transparent p-0 text-left text-sm text-danger-strong underline"
                        onClick={() => setOpenId(m.id)}
                      >
                        {m.failure ? failureHelp(m.failure).what : 'See details'}
                      </button>
                    ),
                  },
                  { key: 'when', header: 'When', cell: (m) => <span className="whitespace-nowrap">{formatDateTime(m.updated_at)}</span> },
                  actionsColumn<TenantMessage>((m) => [
                    { label: `Why ${messageAbout(m)} failed`, icon: EyeIcon, onClick: () => setOpenId(m.id) },
                    {
                      label: m.blocked ? m.blocked.message : `Resend to ${m.send_to}`,
                      icon: RefreshIcon,
                      hidden: !canManage,
                      disabled: m.blocked !== null || (resend.isPending && resend.variables === m.id),
                      onClick: () => {
                        start();
                        resend.mutate(m.id);
                      },
                    },
                    {
                      label: `Edit ${m.tenant?.full_name ?? 'tenant'}`,
                      icon: PencilIcon,
                      to: `/admin/tenants/${m.tenant?.id}?edit=1`,
                      hidden: !m.tenant || !can('tenants.manage'),
                    },
                    {
                      label: `View bill ${m.reference ?? ''}`,
                      icon: ReceiptIcon,
                      to: `/admin/bills/${m.invoice_id}`,
                      hidden: !m.invoice_id,
                    },
                    {
                      label: 'Dismiss',
                      icon: CloseIcon,
                      tone: 'danger',
                      hidden: !canManage,
                      disabled: dismiss.isPending,
                      onClick: () => {
                        start();
                        if (openId === m.id) setOpenId(null);
                        dismiss.mutate(m.id);
                      },
                    },
                  ]),
                ]}
              />
              <Pager meta={messages.data.meta} page={page} onPage={setPage} busy={messages.isFetching} />
            </>
          )}
        </Card>
        {openId !== null && <MessagePanel key={openId} id={openId} onClose={() => setOpenId(null)} />}
      </div>
    </>
  );
}
