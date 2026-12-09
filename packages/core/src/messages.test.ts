import { describe, expect, it } from 'vitest';
import { failureHelp } from './messages';

describe('failureHelp', () => {
  it('explains known WhatsApp and mail errors', () => {
    expect(failureHelp({ source: 'whatsapp', code: '131026', message: 'x' }).what).toContain("can't receive WhatsApp");
    expect(failureHelp({ source: 'email', code: '535', message: 'x' }).fix).toContain('Rentflow support');
    expect(failureHelp({ source: 'email', code: '451', message: 'x' }).what).toContain('try later');
    expect(failureHelp({ source: 'email', code: '550', message: 'x' }).fix).toContain('address is wrong');
  });

  it('handles unknown codes, no code and our own errors', () => {
    expect(failureHelp({ source: 'whatsapp', code: '999999', message: 'x' }).what).toBe('WhatsApp refused this message.');
    expect(failureHelp({ source: 'whatsapp', code: null, message: 'x' }).what).toContain("couldn't reach");
    expect(failureHelp({ source: 'rentflow', code: null, message: 'Tenant has no phone number.' }).what).toBe(
      'Tenant has no phone number.',
    );
  });
});
