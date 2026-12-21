import { ApiError, useToggleChannel } from '@rentflow/api';
import type { ChannelSetupStatus } from '@rentflow/core';
import { Badge, Button, Card, Notice } from '@rentflow/ui';

const labels = { whatsapp: 'WhatsApp', sms: 'SMS' } as const;

/** The badge for a landlord's WhatsApp / SMS: their own, Rentflow's, off, or turned off by Rentflow. */
export function SenderBadge({ using }: { using: ChannelSetupStatus['using'] }) {
  switch (using) {
    case 'own':
      return <Badge tone="success">Your own</Badge>;
    case 'default':
      return <Badge tone="info">Rentflow&apos;s</Badge>;
    case 'off':
      return <Badge tone="neutral">Off</Badge>;
    case 'blocked':
      return <Badge tone="danger">Turned off by Rentflow</Badge>;
    default:
      return <Badge>Not set up</Badge>;
  }
}

/**
 * "How tenants get WhatsApp / SMS": what messages go out from now, and the landlord's on/off switch. A channel Rentflow
 * has turned off can't be turned back on here.
 */
export function ChannelSetupCard({
  channel,
  setup,
  canEdit,
}: {
  channel: 'whatsapp' | 'sms';
  setup: ChannelSetupStatus;
  canEdit: boolean;
}) {
  const toggle = useToggleChannel();
  const label = labels[channel];
  const error = toggle.error instanceof ApiError ? toggle.error : null;
  const from =
    channel === 'whatsapp'
      ? [setup.default?.display_phone_number, setup.default?.verified_name].filter(Boolean).join(' · ')
      : setup.default?.sender_id || "Africa's Talking's default sender";

  return (
    <Card id="sending" title={`How tenants get ${label}`} className="gap-3">
      {setup.blocked ? (
        <Notice tone="danger">
          Rentflow has turned {label} off for your account, so tenants get no {label} messages. Contact Rentflow support to turn it back on.
        </Notice>
      ) : !setup.enabled ? (
        <p className="m-0 text-sm text-muted">
          {label} is off: tenants get no {label} messages (bills and receipts still go by email).
        </p>
      ) : setup.using === 'own' ? (
        <p className="m-0 text-sm text-muted">
          Sent from your own {channel === 'whatsapp' ? 'number' : "Africa's Talking account"} (below).
        </p>
      ) : setup.using === 'default' ? (
        <p className="m-0 text-sm text-muted">
          Sent from Rentflow&apos;s {channel === 'whatsapp' ? 'WhatsApp number' : 'SMS account'}
          {from && <strong className="text-ink"> ({from})</strong>}. Connect your own below to send from yours instead.
        </p>
      ) : (
        <p className="m-0 text-sm text-muted">Not set up yet: connect your own below.</p>
      )}
      {error && <Notice tone="danger">{error.field('enabled') ?? error.message}</Notice>}
      {canEdit && !setup.blocked && (
        <div>
          <Button
            variant={setup.enabled ? 'danger-outline' : 'primary'}
            disabled={toggle.isPending}
            onClick={() => toggle.mutate({ channel, enabled: !setup.enabled })}
          >
            {setup.enabled ? `Turn ${label} off` : `Turn ${label} on`}
          </Button>
        </div>
      )}
    </Card>
  );
}
