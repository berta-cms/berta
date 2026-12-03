import { toHtmlAttributes } from './helpers';

describe('toHtmlAttributes', () => {
  it('outputs non-empty strings', () => {
    expect(toHtmlAttributes({ class: 'a b', 'data-loop': '0' })).toBe(
      ' class="a b" data-loop="0"',
    );
  });

  it('outputs numbers as strings', () => {
    expect(
      toHtmlAttributes({
        'data-original-width': 1200,
        'data-original-height': 800,
      }),
    ).toBe(' data-original-width="1200" data-original-height="800"');
  });

  it('outputs true as "1"', () => {
    expect(toHtmlAttributes({ 'data-as-row-gallery': true })).toBe(
      ' data-as-row-gallery="1"',
    );
  });

  it('leaves out null, undefined, false and empty strings', () => {
    expect(
      toHtmlAttributes({
        a: null,
        b: undefined,
        c: false,
        d: '',
        e: 'x',
      }),
    ).toBe(' e="x"');
  });
});
