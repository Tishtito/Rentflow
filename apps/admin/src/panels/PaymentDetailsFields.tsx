import { Eyebrow, SegmentedControl, SwitchRow, TextAreaField, TextField } from '@rentflow/ui';
import type { PaymentDetails } from '@rentflow/core';

type Method = 'paybill' | 'till' | 'phone' | 'bank';

/** What's typed for each method; a method that is switched off keeps its text until the form closes. */
export interface PaymentForm {
  on: Record<Method, boolean>;
  paybill: { number: string; account: 'house' | 'fixed'; account_number: string };
  till: { number: string; name: string };
  phone: { number: string; name: string };
  bank: { bank: string; branch: string; account_name: string; account_number: string };
  note: string;
}

export const paymentForm = (d?: PaymentDetails | null): PaymentForm => ({
  on: { paybill: !!d?.paybill, till: !!d?.till, phone: !!d?.phone, bank: !!d?.bank },
  paybill: { number: '', account: 'house', account_number: '', ...d?.paybill },
  till: { number: '', name: '', ...d?.till },
  phone: { number: '', name: '', ...d?.phone },
  bank: { bank: '', branch: '', account_name: '', account_number: '', ...d?.bank },
  note: d?.note ?? '',
});

/** As the API takes it: methods switched off are null (removed). */
export const paymentBody = (f: PaymentForm): PaymentDetails => ({
  paybill: f.on.paybill ? f.paybill : null,
  till: f.on.till ? f.till : null,
  phone: f.on.phone ? f.phone : null,
  bank: f.on.bank ? f.bank : null,
  note: f.note.trim() || null,
});

/** "How tenants pay" on the property form: switch on each method and fill it in. */
export function PaymentDetailsFields({
  value,
  onChange,
  errors,
}: {
  value: PaymentForm;
  onChange: (value: PaymentForm) => void;
  errors: Record<string, string>;
}) {
  const field = <M extends Method>(method: M, key: keyof PaymentForm[M] & string) => ({
    value: String(value[method][key]),
    error: errors[`payment_details.${method}.${key}`],
    onChange: (e: { target: { value: string } }) => onChange({ ...value, [method]: { ...value[method], [key]: e.target.value } }),
  });
  const toggle = (method: Method, label: string, divider = true) => (
    <SwitchRow
      label={label}
      checked={value.on[method]}
      onChange={(on) => onChange({ ...value, on: { ...value.on, [method]: on } })}
      divider={divider}
    />
  );

  return (
    <fieldset className="m-0 flex flex-col gap-3 border-none p-0">
      <legend className="pb-1">
        <Eyebrow>How tenants pay</Eyebrow>
      </legend>
      <span className="text-xs text-muted">Shown on bills, in bill emails and in the tenant portal. Turn on each way you accept.</span>

      {toggle('paybill', 'M-Pesa Paybill', false)}
      {value.on.paybill && (
        <div className="flex flex-col gap-3 pb-2">
          <TextField label="Paybill number" inputMode="numeric" numeric required {...field('paybill', 'number')} />
          <SegmentedControl<'house' | 'fixed'>
            legend="Account number tenants use"
            name="paybill-account"
            value={value.paybill.account}
            onChange={(account) => onChange({ ...value, paybill: { ...value.paybill, account } })}
            error={errors['payment_details.paybill.account']}
            hint={
              value.paybill.account === 'house'
                ? 'Each bill shows the tenant’s own house number, e.g. 7-7.'
                : 'Every tenant in this property uses the same number.'
            }
            options={[
              { value: 'house', label: 'House number' },
              { value: 'fixed', label: 'Fixed number' },
            ]}
          />
          {value.paybill.account === 'fixed' && <TextField label="Account number" required {...field('paybill', 'account_number')} />}
        </div>
      )}

      {toggle('till', 'M-Pesa Till (Buy Goods)')}
      {value.on.till && (
        <div className="grid grid-cols-2 gap-3 pb-2">
          <TextField label="Till number" inputMode="numeric" numeric required {...field('till', 'number')} />
          <TextField label="Name" hint="As M-Pesa shows it" {...field('till', 'name')} />
        </div>
      )}

      {toggle('phone', 'M-Pesa Send Money')}
      {value.on.phone && (
        <div className="grid grid-cols-2 gap-3 pb-2">
          <TextField label="Phone number" type="tel" placeholder="07XX XXX XXX" required {...field('phone', 'number')} />
          <TextField label="Name" hint="As M-Pesa shows it" {...field('phone', 'name')} />
        </div>
      )}

      {toggle('bank', 'Bank transfer')}
      {value.on.bank && (
        <div className="grid grid-cols-2 gap-3 pb-2">
          <TextField label="Bank" required {...field('bank', 'bank')} />
          <TextField label="Branch" {...field('bank', 'branch')} />
          <TextField label="Account name" required {...field('bank', 'account_name')} />
          <TextField label="Account number" required {...field('bank', 'account_number')} />
        </div>
      )}

      <TextAreaField
        label="Payment note"
        hint="Optional. Tenants see this, e.g. who to send the M-Pesa message to"
        rows={2}
        maxLength={500}
        value={value.note}
        onChange={(e) => onChange({ ...value, note: e.target.value })}
        error={errors['payment_details.note']}
      />
    </fieldset>
  );
}
