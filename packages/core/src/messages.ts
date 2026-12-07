import type { MessageFailure } from './types';

export interface FailureHelp {
  /** What happened, in plain words. */
  what: string;
  /** What to do about it. */
  fix: string;
}

const WRONG_NUMBER: FailureHelp = {
  what: "This number can't receive WhatsApp messages.",
  fix: 'Check the number is right and on WhatsApp, or send by email instead.',
};
const SETUP: FailureHelp = {
  what: 'WhatsApp no longer accepts your connection.',
  fix: 'Open WhatsApp settings and connect your number again with a new access token.',
};
const TEMPLATE: FailureHelp = {
  what: "The WhatsApp message template isn't set up correctly or isn't approved.",
  fix: 'Check the template name, language and approval in WhatsApp Manager, then resend.',
};
const BUSY: FailureHelp = { what: 'WhatsApp was busy or limited how fast messages are sent.', fix: 'Wait a little, then resend.' };
const REJECTED_LOGIN: FailureHelp = {
  what: "The mail server refused Rentflow's login.",
  fix: 'Nothing is wrong with the address. Contact Rentflow support.',
};

/** Meta error code → help: https://developers.facebook.com/docs/whatsapp/cloud-api/support/error-codes */
const WHATSAPP: Record<string, FailureHelp> = {
  '0': SETUP,
  '3': SETUP,
  '10': SETUP,
  '190': SETUP,
  '200': SETUP,
  '133010': { what: "Your WhatsApp number isn't registered with Meta.", fix: 'Finish registering it in WhatsApp Manager, then resend.' },
  '368': { what: 'Meta has restricted your WhatsApp account.', fix: 'Open WhatsApp Manager to see why and ask for a review.' },
  '131031': { what: 'Meta has locked your WhatsApp account.', fix: 'Open WhatsApp Manager to see why and ask for a review.' },
  '131042': {
    what: "There's a payment problem on your WhatsApp account.",
    fix: 'Add or fix the payment method in WhatsApp Manager, then resend.',
  },
  '131026': WRONG_NUMBER,
  '131021': { what: 'The tenant has the same number as your WhatsApp sender.', fix: "Correct the tenant's number, then resend." },
  '131030': {
    what: "Your WhatsApp account is in test mode and this number isn't on its test list.",
    fix: 'Add the number in the Meta app, or take the app live.',
  },
  '131049': {
    what: 'WhatsApp chose not to deliver this, to limit how many messages people get.',
    fix: 'Try again in a day, or send by email instead.',
  },
  '131050': { what: 'The tenant has stopped messages from your number.', fix: 'Send by email instead.' },
  '131053': { what: "WhatsApp couldn't use the attached PDF.", fix: 'Resend. If it keeps failing, contact Rentflow support.' },
  '132000': TEMPLATE,
  '132001': TEMPLATE,
  '132005': TEMPLATE,
  '132007': TEMPLATE,
  '132012': TEMPLATE,
  '132015': {
    what: 'Meta paused this message template.',
    fix: 'Open the template in WhatsApp Manager to see why, or wait for the pause to end.',
  },
  '132016': {
    what: 'Meta switched this message template off.',
    fix: 'Create a new template in WhatsApp Manager and set its name in WhatsApp settings.',
  },
  '1': BUSY,
  '2': BUSY,
  '4': BUSY,
  '80007': BUSY,
  '130429': BUSY,
  '131000': BUSY,
  '131016': BUSY,
  '131048': BUSY,
  '131056': BUSY,
};

const EMAIL: Record<string, FailureHelp> = {
  '530': REJECTED_LOGIN,
  '534': REJECTED_LOGIN,
  '535': REJECTED_LOGIN,
  '552': { what: "The tenant's mailbox is full, or the message was too big.", fix: 'Ask them to clear space, then resend.' },
};

/** What a failed message means and what to do, from who refused it and their error code. */
export function failureHelp({ source, code, message }: MessageFailure): FailureHelp {
  if (source === 'whatsapp') {
    if (!code) return { what: "Rentflow couldn't reach WhatsApp.", fix: 'Wait a little, then resend.' };
    return WHATSAPP[code] ?? { what: 'WhatsApp refused this message.', fix: "See WhatsApp's own error below." };
  }
  if (source === 'email') {
    if (!code)
      return {
        what: "Rentflow couldn't reach the mail server.",
        fix: 'Wait a little, then resend. If it keeps failing, contact Rentflow support.',
      };
    if (EMAIL[code]) return EMAIL[code];
    return code.startsWith('4')
      ? { what: 'The mail server was busy and asked to try later.', fix: 'Wait a little, then resend.' }
      : { what: 'The mail server refused this message.', fix: 'Usually the email address is wrong. Check it, then resend.' };
  }
  return { what: message, fix: '' };
}
