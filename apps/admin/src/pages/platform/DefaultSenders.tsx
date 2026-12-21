import { useEffect, useState } from 'react';
import { ApiError, useDefaultSms, useDefaultWhatsApp, useSaveDefaultSms, useSaveDefaultWhatsApp, useTurnOffDefault } from '@rentflow/api';
import { formatDateTime } from '@rentflow/core';
import { Badge, Button, Card, CopyIcon, ErrorState, LoadingState, Notice, TextField } from '@rentflow/ui';

/**
 * Rentflow's default WhatsApp number and SMS account: every landlord without their own sends from these (Rentflow pays).
 * Same fields as a landlord's own; secrets are never shown, left empty = keep.
 */
export function DefaultSenders() {
  return (
    <div className="flex flex-col gap-5">
      <p className="m-0 max-w-[760px] text-sm text-muted">
        Landlords who haven&apos;t connected their own WhatsApp number or Africa&apos;s Talking account send from these, and Rentflow pays
        for those messages (see Usage &amp; cost, “via Rentflow”). Landlords can switch to their own or turn a channel off; you can turn a
        channel off for one landlord on their account page.
      </p>
      <div className="flex flex-wrap items-start gap-5">
        <DefaultSmsCard />
        <DefaultWhatsAppCard />
      </div>
    </div>
  );
}

function DefaultSmsCard() {
  const current = useDefaultSms();
  const save = useSaveDefaultSms();
  const turnOff = useTurnOffDefault();
  const [f, setF] = useState({ username: '', api_key: '', sender_id: '' });
  const d = current.data;
  useEffect(() => {
    if (d) setF((x) => ({ ...x, username: d.username, sender_id: d.sender_id ?? '' }));
  }, [d]);
  const error = save.error instanceof ApiError ? save.error : null;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  if (current.isPending) return <LoadingState />;
  if (current.isError) return <ErrorState message={current.error.message} onRetry={() => void current.refetch()} />;

  return (
    <Card title="Rentflow's SMS account" description="Africa's Talking" className="min-w-0 flex-[1_1_420px] gap-4">
      <StatusLine status={d?.status} />
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(
            { username: f.username.trim(), api_key: f.api_key || undefined, sender_id: f.sender_id.trim() || null },
            { onSuccess: () => setF((x) => ({ ...x, api_key: '' })) },
          );
        }}
      >
        <TextField
          label="Username"
          required
          value={f.username}
          onChange={set('username')}
          hint="“sandbox” to test."
          error={error?.field('username')}
        />
        <TextField
          label="API key"
          type="password"
          autoComplete="off"
          required={!d}
          value={f.api_key}
          onChange={set('api_key')}
          hint={d ? 'Leave empty to keep the saved key.' : undefined}
          error={error?.field('api_key')}
        />
        <TextField
          label="Sender ID"
          maxLength={20}
          value={f.sender_id}
          onChange={set('sender_id')}
          hint="Empty = Africa's Talking's default."
          error={error?.field('sender_id')}
        />
        {save.isSuccess && <Notice tone="success">Saved. Africa&apos;s Talking accepted the details.</Notice>}
        {error && Object.keys(error.errors).length === 0 && <Notice tone="danger">{error.message}</Notice>}
        <Actions
          saving={save.isPending}
          saved={!!d}
          active={d?.status === 'active'}
          turningOff={turnOff.isPending}
          onTurnOff={() => turnOff.mutate('sms')}
        />
      </form>
      {d && (
        <dl className="m-0 flex flex-col gap-2 text-sm">
          {d.sandbox && <Notice tone="info">Sandbox: messages only reach the Africa&apos;s Talking simulator.</Notice>}
          <Row label="Balance">{d.balance ?? '—'}</Row>
          <Row label="Delivery report URL" copy={d.delivery_report_url} />
          {d.verified_at && <Row label="Checked">{formatDateTime(d.verified_at)}</Row>}
        </dl>
      )}
    </Card>
  );
}

function DefaultWhatsAppCard() {
  const current = useDefaultWhatsApp();
  const save = useSaveDefaultWhatsApp();
  const turnOff = useTurnOffDefault();
  const [f, setF] = useState({
    phone_number_id: '',
    business_account_id: '',
    access_token: '',
    app_secret: '',
    template_name: 'rentflow_bill_issued',
    invitation_template_name: 'rentflow_tenant_invitation',
    receipt_template_name: 'rentflow_payment_receipt',
    template_language: 'en_US',
  });
  const d = current.data;
  useEffect(() => {
    if (d)
      setF((x) => ({
        ...x,
        phone_number_id: d.phone_number_id,
        business_account_id: d.business_account_id,
        template_name: d.template_name,
        invitation_template_name: d.invitation_template_name,
        receipt_template_name: d.receipt_template_name,
        template_language: d.template_language,
      }));
  }, [d]);
  const error = save.error instanceof ApiError ? save.error : null;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  if (current.isPending) return <LoadingState />;
  if (current.isError) return <ErrorState message={current.error.message} onRetry={() => void current.refetch()} />;

  return (
    <Card title="Rentflow's WhatsApp number" description="Meta WhatsApp Cloud API" className="min-w-0 flex-[1_1_420px] gap-4">
      <StatusLine status={d?.status} detail={[d?.display_phone_number, d?.verified_name].filter(Boolean).join(' · ')} />
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(
            { ...f, access_token: f.access_token || undefined, app_secret: f.app_secret || undefined },
            { onSuccess: () => setF((x) => ({ ...x, access_token: '', app_secret: '' })) },
          );
        }}
      >
        <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3">
          <TextField
            label="Phone number ID"
            required
            inputMode="numeric"
            value={f.phone_number_id}
            onChange={set('phone_number_id')}
            error={error?.field('phone_number_id')}
          />
          <TextField
            label="Business Account ID"
            required
            inputMode="numeric"
            value={f.business_account_id}
            onChange={set('business_account_id')}
            error={error?.field('business_account_id')}
          />
        </div>
        <TextField
          label="Access token"
          type="password"
          autoComplete="off"
          required={!d}
          value={f.access_token}
          onChange={set('access_token')}
          hint={d ? 'Leave empty to keep the saved token.' : undefined}
          error={error?.field('access_token')}
        />
        <TextField
          label="App secret"
          type="password"
          autoComplete="off"
          required={!d}
          value={f.app_secret}
          onChange={set('app_secret')}
          hint={d ? 'Leave empty to keep the saved secret.' : undefined}
          error={error?.field('app_secret')}
        />
        <div className="grid grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-3">
          <TextField label="Bill template" value={f.template_name} onChange={set('template_name')} error={error?.field('template_name')} />
          <TextField
            label="Invitation template"
            value={f.invitation_template_name}
            onChange={set('invitation_template_name')}
            error={error?.field('invitation_template_name')}
          />
          <TextField
            label="Receipt template"
            value={f.receipt_template_name}
            onChange={set('receipt_template_name')}
            error={error?.field('receipt_template_name')}
          />
          <TextField
            label="Language"
            value={f.template_language}
            onChange={set('template_language')}
            error={error?.field('template_language')}
          />
        </div>
        {save.isSuccess && <Notice tone="success">Saved. Meta accepted the credentials.</Notice>}
        {error && Object.keys(error.errors).length === 0 && <Notice tone="danger">{error.message}</Notice>}
        <Actions
          saving={save.isPending}
          saved={!!d}
          active={d?.status === 'active'}
          turningOff={turnOff.isPending}
          onTurnOff={() => turnOff.mutate('whatsapp')}
        />
      </form>
      {d && (
        <dl className="m-0 flex flex-col gap-2 text-sm">
          <Row label="Webhook callback URL" copy={d.webhook_url} />
          <Row label="Verify token" copy={d.webhook_verify_token} />
          {d.verified_at && <Row label="Checked">{formatDateTime(d.verified_at)}</Row>}
        </dl>
      )}
    </Card>
  );
}

function StatusLine({ status, detail }: { status?: 'active' | 'disabled'; detail?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      {status === 'active' ? <Badge tone="success">On</Badge> : status ? <Badge tone="neutral">Off</Badge> : <Badge>Not set up</Badge>}
      {detail && <span className="text-muted">{detail}</span>}
    </div>
  );
}

function Actions({
  saving,
  saved,
  active,
  turningOff,
  onTurnOff,
}: {
  saving: boolean;
  saved: boolean;
  active: boolean;
  turningOff: boolean;
  onTurnOff: () => void;
}) {
  return (
    <div className="flex flex-wrap gap-2.5">
      <Button type="submit" variant="primary" disabled={saving}>
        {saving ? 'Checking…' : saved ? (active ? 'Save' : 'Save and turn on') : 'Set up'}
      </Button>
      {active && (
        <Button type="button" variant="danger-outline" disabled={turningOff} onClick={onTurnOff}>
          Turn off
        </Button>
      )}
    </div>
  );
}

function Row({ label, copy, children }: { label: string; copy?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-muted">{label}</dt>
      <dd className="m-0 flex items-center justify-between gap-2 break-all font-medium">
        {copy ?? children}
        {copy && (
          <Button
            type="button"
            size="md"
            variant="ghost"
            aria-label={`Copy ${label}`}
            onClick={() => void navigator.clipboard.writeText(copy)}
          >
            <CopyIcon />
          </Button>
        )}
      </dd>
    </div>
  );
}
