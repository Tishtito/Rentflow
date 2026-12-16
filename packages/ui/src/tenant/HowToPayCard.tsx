import { useEffect, useId, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import type { PaymentInstructions } from '@rentflow/core';
import { GlassCard } from '../portal/Glass';

/** Copies one number; says "Copied" for two seconds. Hidden where the browser can't copy. */
function CopyButton({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  if (typeof navigator !== 'undefined' && !navigator.clipboard) return null;
  const Icon = copied ? Check : Copy;
  return (
    <button
      type="button"
      aria-label={`Copy ${label}`}
      onClick={() =>
        void navigator.clipboard.writeText(value).then(
          () => setCopied(true),
          () => undefined, // refused: the number is still there to read
        )
      }
      className="inline-flex min-h-touch shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-solid border-glass-edge bg-glass-fill px-3 text-[13px] font-medium text-glass-sage"
    >
      <Icon size={15} strokeWidth={1.75} aria-hidden="true" />
      <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
    </button>
  );
}

/** How to pay the landlord (the property's payment details): each method with its numbers to copy, and their note. */
export function HowToPayCard({ instructions, home }: { instructions: PaymentInstructions; home?: string }) {
  const id = useId();
  return (
    <GlassCard aria-labelledby={id} className="flex flex-col gap-4 p-5">
      <h2 id={id} className="m-0 flex flex-col gap-0.5 text-[17px] font-semibold">
        How to pay
        {home && <span className="text-xs font-normal text-glass-muted">{home}</span>}
      </h2>
      {instructions.methods.map((method) => (
        <div key={method.key} className="flex flex-col gap-1 border-0 border-t border-solid border-glass-line pt-3">
          <h3 className="m-0 text-[15px] font-semibold">{method.title}</h3>
          <dl className="m-0 flex flex-col gap-1.5">
            {method.lines.map((line) => (
              <div key={line.label} className="flex min-h-touch items-center justify-between gap-3">
                <div className="flex min-w-0 flex-col">
                  <dt className="text-xs text-glass-muted">{line.label}</dt>
                  <dd className="num m-0 break-words text-[15px] font-medium">{line.value}</dd>
                </div>
                {line.copy && <CopyButton label={`${method.title}: ${line.label}`} value={line.value} />}
              </div>
            ))}
          </dl>
        </div>
      ))}
      {instructions.note && (
        <p className="m-0 whitespace-pre-line border-0 border-t border-solid border-glass-line pt-3 text-sm leading-snug text-glass-muted">
          {instructions.note}
        </p>
      )}
    </GlassCard>
  );
}
