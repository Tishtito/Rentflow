import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCan, useMessage, useResendMessage } from '@rentflow/api';
import { channelLabel, failureHelp, formatDateTime, type MessageTry, type TenantMessage } from '@rentflow/core';
import { Button, CopyIcon, DeliveryStatusBadge, ErrorState, LoadingState, MessagesNotice, Notice, SidePanel } from '@rentflow/ui';
import { fieldErrors, formMessage } from '../errors';

const META_ERRORS = 'https://developers.facebook.com/docs/whatsapp/cloud-api/support/error-codes';
const sourceLabel = { whatsapp: 'WhatsApp (Meta)', email: 'Email server', sms: "SMS (Africa's Talking)", rentflow: 'Rentflow' } as const;
const detailLabel: Record<string, string> = {
  type: 'Type',
  title: 'Title',
  subcode: 'Subcode',
  details: 'Details',
  user_title: 'Title',
  user_message: 'Explanation',
  trace_id: 'Trace ID',
};

/** "Bill INV-2026-000001", "Receipt RCT-…", "Portal invitation". */
export function messageAbout(m: Pick<TenantMessage, 'type' | 'reference'>): string {
  if (m.type === 'tenant_invitation') return 'Portal invitation';
  return `${m.type === 'payment_receipt' ? 'Receipt' : 'Bill'} ${m.reference ?? ''}`.trim();
}

/** Why a message failed: plain words, the other service's exact error, every try, and resend. */
export function MessagePanel({ id, onClose }: { id: number; onClose: () => void }) {
  const message = useMessage(id);
  const resend = useResendMessage();
  const can = useCan();

  if (message.isPending || message.isError) {
    return (
      <SidePanel title="Message" onClose={onClose}>
        {message.isPending ? <LoadingState /> : <ErrorState message={message.error.message} onRetry={() => void message.refetch()} />}
      </SidePanel>
    );
  }

  const m = message.data;
  const help = m.failure && failureHelp(m.failure);
  const tries = m.tries ?? [];
  const error = fieldErrors(resend.error).message ?? formMessage(resend.error, ['message']);
  // Failed before tries were recorded: only the one line is known.
  const lastTry = tries[0]?.status === 'failed' ? tries[0] : null;

  return (
    <SidePanel
      title={m.failure ? 'Why it failed' : 'Message'}
      subtitle={`${messageAbout(m)} · ${channelLabel[m.channel]}`}
      onClose={onClose}
    >
      {resend.data && <MessagesNotice title="Resending the message" messages={resend.data.messages} />}
      {error && <Notice tone="danger">{error}</Notice>}

      {help ? (
        <Notice tone="warn" title={help.what}>
          {m.blocked?.message ?? help.fix}
        </Notice>
      ) : (
        <DeliveryStatusBadge status={m.status} />
      )}

      <div className="flex flex-wrap gap-2">
        {m.status === 'failed' && !m.blocked && can('invoices.manage') && (
          <Button variant="primary" disabled={resend.isPending} onClick={() => resend.mutate(m.id)}>
            {resend.isPending ? 'Resending…' : 'Resend'}
          </Button>
        )}
        <FixLink message={m} />
      </div>
      {m.status === 'failed' && !m.blocked && m.send_to && m.send_to !== m.recipient && (
        <span className="text-xs text-muted">Resending goes to their new contact, {m.send_to}.</span>
      )}

      {m.failure && (
        <ProviderError
          source={m.failure.source}
          code={m.failure.code}
          message={m.failure.message}
          httpStatus={lastTry?.http_status ?? null}
          details={lastTry?.details ?? {}}
        />
      )}

      {tries.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="m-0 text-sm font-semibold">Every try ({tries.length})</h3>
          <ul className="m-0 flex list-none flex-col divide-y divide-line p-0">
            {tries.map((t) => (
              <TryRow key={t.id} t={t} />
            ))}
          </ul>
        </section>
      )}
    </SidePanel>
  );
}

/** Where to go to fix what stops a resend, or the tenant's details. */
function FixLink({ message: m }: { message: TenantMessage }) {
  const can = useCan();
  if (m.status !== 'failed') return null;
  const link =
    m.blocked?.reason === 'whatsapp'
      ? can('whatsapp.manage') && { to: '/admin/settings/whatsapp', label: 'WhatsApp settings' }
      : m.blocked?.reason === 'sms'
        ? can('sms.manage') && { to: '/admin/settings/sms', label: 'SMS settings' }
        : m.tenant && can('tenants.manage')
          ? m.blocked?.reason === 'invitation'
            ? { to: `/admin/tenants/${m.tenant.id}`, label: 'Send a new invitation' }
            : m.blocked?.reason !== 'void' && { to: `/admin/tenants/${m.tenant.id}?edit=1`, label: "Edit tenant's contact" }
          : null;

  return link ? (
    <Link to={link.to} className="inline-flex min-h-touch items-center text-sm font-semibold">
      {link.label} →
    </Link>
  ) : null;
}

function ProviderError({
  source,
  code,
  message,
  httpStatus,
  details,
}: {
  source: keyof typeof sourceLabel;
  code: string | null;
  message: string;
  httpStatus: number | null;
  details: Record<string, string>;
}) {
  const [copied, setCopied] = useState(false);
  const rows: Array<[string, string]> = [
    ...(code ? [['Error code', code] as [string, string]] : []),
    ...(httpStatus ? [['HTTP status', String(httpStatus)] as [string, string]] : []),
    ...Object.entries(details).map(([k, v]): [string, string] => [detailLabel[k] ?? k, v]),
  ];
  const copy = () => {
    const text = [`${sourceLabel[source]}: ${message}`, ...rows.map(([k, v]) => `${k}: ${v}`)].join('\n');
    void navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="m-0 text-sm font-semibold">Error from {sourceLabel[source]}</h3>
        <Button onClick={copy}>
          <CopyIcon /> {copied ? 'Copied' : 'Copy'}
        </Button>
      </div>
      <p className="m-0 whitespace-pre-wrap break-words rounded-md bg-canvas p-3 font-mono text-xs">{message}</p>
      {rows.length > 0 && (
        <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs">
          {rows.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-muted">{k}</dt>
              <dd className="m-0 break-words">{v}</dd>
            </div>
          ))}
        </dl>
      )}
      {source === 'whatsapp' && code && (
        <a href={META_ERRORS} target="_blank" rel="noreferrer" className="text-xs">
          Meta&apos;s list of error codes
        </a>
      )}
    </section>
  );
}

function TryRow({ t }: { t: MessageTry }) {
  return (
    <li className="flex items-start justify-between gap-3 py-2">
      <span className="flex min-w-0 flex-col text-xs text-muted">
        <span>{formatDateTime(t.created_at)}</span>
        <span className="break-all">{t.recipient}</span>
        {t.message && <span className="break-words text-danger-strong">{t.message}</span>}
      </span>
      <DeliveryStatusBadge status={t.status} />
    </li>
  );
}
