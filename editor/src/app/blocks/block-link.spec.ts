import { isSafeLink, toLinkAddress } from './block-link';

describe('isSafeLink', () => {
  it('takes web, email and phone links, and links within the site', () => {
    for (const link of [
      'https://example.com',
      'HTTP://example.com',
      'mailto:me@example.com',
      'tel:+371 2000 0000',
      '/contact/',
      '#top',
    ]) {
      expect(isSafeLink(link)).withContext(link).toBeTrue();
    }
  });

  it('refuses other links', () => {
    for (const link of [
      'javascript:alert(1)',
      ' https://example.com',
      'example.com',
      'contact/',
      '/a\nb',
    ]) {
      expect(isSafeLink(link)).withContext(link).toBeFalse();
    }
  });
});

describe('toLinkAddress', () => {
  it('keeps a safe link, trimmed', () => {
    expect(toLinkAddress('  /contact/ ')).toBe('/contact/');
    expect(toLinkAddress('mailto:me@example.com')).toBe(
      'mailto:me@example.com',
    );
  });

  it('makes an email address an email link', () => {
    expect(toLinkAddress('me@example.com')).toBe('mailto:me@example.com');
  });

  it('makes any other address a web address', () => {
    expect(toLinkAddress('example.com/works')).toBe(
      'https://example.com/works',
    );
    expect(toLinkAddress('javascript:alert(1)')).toBe(
      'https://javascript:alert(1)',
    );
  });

  it('keeps an empty link empty', () => {
    expect(toLinkAddress('   ')).toBe('');
  });
});
