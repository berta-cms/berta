import { camel2Words, splitCamel, toHtmlAttributes } from './helpers';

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

describe('splitCamel', () => {
  it('splits camelCased text into words', () => {
    expect(splitCamel('generalFontSettings')).toEqual([
      'general',
      'Font',
      'Settings',
    ]);
  });

  it('returns an empty list for text without letters', () => {
    expect(splitCamel('')).toEqual([]);
    expect(splitCamel('123')).toEqual([]);
    expect(splitCamel('_')).toEqual([]);
  });
});

describe('camel2Words', () => {
  it('turns camelCased text into capitalised words', () => {
    expect(camel2Words('generalFontSettings')).toBe('General Font Settings');
  });

  it('returns text with non-letter characters as it is, first letter uppercased', () => {
    expect(camel2Words('1')).toBe('1');
    expect(camel2Words('_')).toBe('_');
    expect(camel2Words('[x]')).toBe('[x]');
    expect(camel2Words('my-value')).toBe('My-value');
  });

  it('returns an empty string for empty text', () => {
    expect(camel2Words('')).toBe('');
  });
});
