/** The video files a video block takes, as the block media upload checks them, as a file input's `accept` list */
export const VIDEO_FILE_TYPES = 'video/mp4';

/**
 * A video on YouTube or Vimeo, with the address of its own player
 */
export interface BlockVideo {
  provider: 'youtube' | 'vimeo';
  src: string;
}

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

/**
 * The video a video block embeds, as BlockVideo on the server reads it from an address on YouTube or Vimeo, typed
 * with or without `https://`. Only the video's id is taken from the address; null for an address of no such video.
 */
export function toBlockVideo(typed: string): BlockVideo | null {
  let address = typed.trim();

  if (!/^[a-z][a-z0-9+.-]*:/i.test(address)) {
    address = `https://${address}`;
  }

  let url: URL;

  try {
    url = new URL(address);
  } catch {
    return null;
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    return null;
  }

  const host = url.hostname.replace(/^(www|m)\./, '');
  const path = url.pathname;
  let match: RegExpMatchArray | null;

  switch (host) {
    case 'youtube.com':
    case 'youtube-nocookie.com':
      if (path === '/watch') {
        return youTube(url.searchParams.get('v'));
      }

      match = path.match(/^\/(?:embed|shorts|live)\/([^/]+)\/?$/);

      return youTube(match?.[1] ?? null);
    case 'youtu.be':
      match = path.match(/^\/([^/]+)\/?$/);

      return youTube(match?.[1] ?? null);
    case 'vimeo.com':
      match = path.match(/^\/(\d+)(?:\/([0-9a-f]+))?\/?$/);

      return match
        ? vimeo(match[1], match[2] ?? url.searchParams.get('h'))
        : null;
    case 'player.vimeo.com':
      match = path.match(/^\/video\/(\d+)\/?$/);

      return match ? vimeo(match[1], url.searchParams.get('h')) : null;
    default:
      return null;
  }
}

function youTube(id: string | null): BlockVideo | null {
  return id && YOUTUBE_ID.test(id)
    ? {
        provider: 'youtube',
        src: `https://www.youtube-nocookie.com/embed/${id}`,
      }
    : null;
}

/** A video by its id and, for one that is unlisted, the hash that lets it be seen */
function vimeo(id: string, hash: string | null): BlockVideo {
  const src = `https://player.vimeo.com/video/${id}`;

  return {
    provider: 'vimeo',
    src: hash && /^[0-9a-f]+$/.test(hash) ? `${src}?h=${hash}` : src,
  };
}
