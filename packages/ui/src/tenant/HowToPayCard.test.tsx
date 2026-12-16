import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { HowToPayCard } from './HowToPayCard';

describe('HowToPayCard', () => {
  it('shows each method, copies only numbers, and escapes the note', () => {
    const html = renderToStaticMarkup(
      <HowToPayCard
        instructions={{
          methods: [
            {
              key: 'till',
              title: 'M-Pesa Till (Buy Goods)',
              lines: [
                { label: 'Till number', value: '832910', copy: true },
                { label: 'Name', value: 'KIMS PROPERTIES', copy: false },
              ],
            },
          ],
          note: 'Thank you <b>all</b>',
        }}
      />,
    );
    expect(html).toContain('832910');
    expect(html).toContain('KIMS PROPERTIES');
    expect(html).toContain('&lt;b&gt;all&lt;/b&gt;');
    expect(html).not.toContain('aria-label="Copy M-Pesa Till (Buy Goods): Name"');
  });
});
