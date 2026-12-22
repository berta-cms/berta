const SAFE_LINK = /^(https?:\/\/|mailto:|tel:|\/|#)/i;
// eslint-disable-next-line no-control-regex
const CONTROL_CHARACTERS = /[\u0000-\u001F\u007F]/;
const EMAIL_ADDRESS = /^[^\s@/:]+@[^\s@/:]+\.[^\s@/:]+$/;

/**
 * Whether a block can link to the address, as BlockLink on the server tells: a web address, an email or phone
 * link, or a link within the site, as `/section/` or `#top`
 */
export function isSafeLink(link: string): boolean {
  return SAFE_LINK.test(link) && !CONTROL_CHARACTERS.test(link);
}

/**
 * The address typed for a link as a block keeps it: an email address gets `mailto:` and any other address that
 * isn't safe as it is `https://`, as `example.com` does
 */
export function toLinkAddress(typed: string): string {
  // eslint-disable-next-line no-control-regex
  const link = typed.replace(/[\u0000-\u001F\u007F]/g, '').trim();

  if (link === '' || isSafeLink(link)) {
    return link;
  }

  return EMAIL_ADDRESS.test(link) ? `mailto:${link}` : `https://${link}`;
}
