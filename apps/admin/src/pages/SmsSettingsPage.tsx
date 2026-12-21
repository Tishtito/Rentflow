import { useEffect, useState } from 'react';
import { ApiError, useCan, useDisconnectSms, useSaveSms, useSmsConnection, type SaveSmsBody } from '@rentflow/api';
import { formatDateTime } from '@rentflow/core';
import { Button, Card, ErrorState, LoadingState, Notice, PageHeader, TextField } from '@rentflow/ui';
import { ChannelSetupCard, SenderBadge } from '../panels/ChannelSetupCard';

const empty = { username: '', api_key: '', sender_id: '' };

/** Bills, receipts and tenant invitations by SMS from the landlord's own Africa's Talking account (GET/PUT/DELETE /api/admin/sms). */
export function SmsSettingsPage() {
  const canEdit = useCan()('sms.manage');
  const connection = useSmsConnection();
  const save = useSaveSms();
  const disconnect = useDisconnectSms();
  const [form, setForm] = useState(empty);

  const setup = connection.data;
  const current = setup?.data ?? null;
  useEffect(() => {
    if (current) setForm((f) => ({ ...f, username: current.username, sender_id: current.sender_id ?? '' }));
  }, [current]);

  if (connection.isPending) return <LoadingState />;
  if (connection.isError) return <ErrorState message={connection.error.message} onRetry={() => void connection.refetch()} />;

  const error = save.error instanceof ApiError ? save.error : null;
  const set = (key: keyof typeof empty) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: e.target.value });
  const active = current?.status === 'active';

  return (
    <>
      <PageHeader
        title="SMS"
        subtitle="Bills, receipts and tenant invitations by SMS: from Rentflow's account, or from your own Africa's Talking account (paid from your balance)."
        badge={<SenderBadge using={setup?.using ?? null} />}
      />

      {setup && <ChannelSetupCard channel="sms" setup={setup} canEdit={canEdit} />}

      <div className="flex flex-wrap items-start gap-6">
        <Card
          id="credentials"
          title={current ? "Your own Africa's Talking account" : "Use your own Africa's Talking account"}
          className="min-w-0 flex-[3_1_480px] gap-4"
        >
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              const body: SaveSmsBody = {
                username: form.username.trim(),
                // Empty = keep the stored key.
                api_key: form.api_key || undefined,
                sender_id: form.sender_id.trim() || null,
              };
              save.mutate(body, { onSuccess: () => setForm((f) => ({ ...f, api_key: '' })) });
            }}
          >
            <TextField
              label="Username"
              required
              autoComplete="off"
              value={form.username}
              onChange={set('username')}
              hint="Your Africa's Talking app's username (not your login email). Use “sandbox” to test with the simulator."
              error={error?.field('username')}
              disabled={!canEdit}
            />
            <TextField
              label="API key"
              type="password"
              autoComplete="off"
              required={!current}
              value={form.api_key}
              onChange={set('api_key')}
              hint={current ? 'Leave empty to keep the saved key.' : "Africa's Talking → your app → Settings → API Key."}
              error={error?.field('api_key')}
              disabled={!canEdit}
            />
            <TextField
              label="Sender ID"
              autoComplete="off"
              maxLength={20}
              value={form.sender_id}
              onChange={set('sender_id')}
              hint="Your approved sender ID or short code (e.g. KIMSPROP). Leave empty to use Africa's Talking's default."
              error={error?.field('sender_id')}
              disabled={!canEdit}
            />
            {save.isSuccess && <Notice tone="success">Saved. Africa&apos;s Talking accepted the details.</Notice>}
            {error && Object.keys(error.errors).length === 0 && <Notice tone="danger">{error.message}</Notice>}
            {canEdit && (
              <div className="flex flex-wrap gap-2.5">
                <Button type="submit" variant="primary" disabled={save.isPending}>
                  {save.isPending ? "Checking with Africa's Talking…" : current ? 'Save' : 'Connect'}
                </Button>
                {active && (
                  <Button type="button" variant="danger-outline" disabled={disconnect.isPending} onClick={() => disconnect.mutate()}>
                    {setup?.default ? "Switch back to Rentflow's account" : 'Disconnect'}
                  </Button>
                )}
              </div>
            )}
          </form>
        </Card>

        {current && (
          <Card
            id="africastalking"
            title="Paste into Africa's Talking"
            description="SMS → SMS Callback URLs → Delivery Reports, so Rentflow knows which SMS reached the tenant."
            className="min-w-0 flex-[1_1_320px] gap-3"
          >
            {current.sandbox && <Notice tone="info">Sandbox: messages only reach the Africa&apos;s Talking simulator, not phones.</Notice>}
            <dl className="m-0 flex flex-col gap-3 text-sm">
              <Detail label="Sender">{current.sender_id ?? "Africa's Talking default"}</Detail>
              <Detail label="Balance">{current.balance ?? '—'}</Detail>
              <Detail label="Delivery report URL" copy={current.delivery_report_url} />
              {current.verified_at && <Detail label="Checked">{formatDateTime(current.verified_at)}</Detail>}
            </dl>
          </Card>
        )}
      </div>
    </>
  );
}

function Detail({ label, copy, children }: { label: string; copy?: string; children?: React.ReactNode }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-muted">{label}</dt>
      <dd className="m-0 flex items-center justify-between gap-2 break-all font-medium">
        {copy ?? children}
        {copy && (
          <Button
            type="button"
            size="md"
            variant="ghost"
            onClick={() =>
              void navigator.clipboard.writeText(copy).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              })
            }
          >
            {copied ? 'Copied' : 'Copy'}
          </Button>
        )}
      </dd>
    </div>
  );
}
