import { Block } from './blocks-state/blocks-state.model';

/**
 * A file of a gallery block, as its `items` attribute keeps it: an image, or with `type: 'video'` an uploaded video
 */
export interface GalleryItem {
  type?: 'video';
  src: string;
  width?: number;
  height?: number;
  /** A video's poster image */
  poster?: string;
  /** Whether a video plays, muted, when its slide shows */
  autoplay?: boolean;
  /** Rich text */
  caption?: string;
}

/** What the block media upload answers for a file, with a video's size as the editor reads it from the file */
export type UploadedGalleryFile =
  | { src: string; width: number; height: number }
  | { src: string; type: 'video'; width?: number; height?: number };

/** The file types a gallery takes, as the block media upload checks them, as a file input's `accept` list */
export const GALLERY_ALLOWED_FILE_TYPES =
  'image/png,image/jpeg,image/gif,video/mp4';

/**
 * The slide a slideshow of `count` slides shows after one of its buttons moves it a `step` on from `slide`: the
 * first after the last, and the last before the first
 */
export function slideAfter(slide: number, step: 1 | -1, count: number): number {
  return (((slide + step) % count) + count) % count;
}

/**
 * Puts the buttons of each slideshow in the element at the middle of the image or video its shown slide has, not of
 * the slide with its caption, as blocks.js does on the site
 */
export function placeSlideButtons(root: ParentNode) {
  root
    .querySelectorAll<HTMLElement>('.bb-gallery-slideshow.swiper')
    .forEach((gallery) => {
      const media = gallery.querySelector<HTMLElement>(
        '.bb-gallery-item:not([hidden]) .bb-gallery-media',
      );

      if (media) {
        gallery.style.setProperty(
          '--bb-gallery-media-middle',
          `${mediaMiddle(gallery, media)}px`,
        );
      }
    });
}

/** How much of its width a strip's buttons scroll it by, as blocks.js does on the site */
const STRIP_SCROLL = 0.8;

/** Whether a strip's files are scrolled to its start or to its end, which hide the button to that side */
export function stripEnds(items: {
  scrollLeft: number;
  scrollWidth: number;
  clientWidth: number;
}): { atStart: boolean; atEnd: boolean } {
  return {
    atStart: items.scrollLeft <= 1,
    atEnd: items.scrollLeft >= items.scrollWidth - items.clientWidth - 1,
  };
}

/** Shows each strip's buttons in the element while there is more to scroll to on their side, as blocks.js does */
export function showStripButtons(root: ParentNode) {
  root.querySelectorAll<HTMLElement>('.bb-gallery-strip').forEach((gallery) => {
    const items = gallery.querySelector<HTMLElement>('.bb-gallery-items');
    const previous = gallery.querySelector<HTMLElement>('.bb-gallery-previous');
    const next = gallery.querySelector<HTMLElement>('.bb-gallery-next');

    if (items && previous && next) {
      const { atStart, atEnd } = stripEnds(items);

      previous.hidden = atStart;
      next.hidden = atEnd;
    }
  });
}

/** Scrolls a strip's files by most of its width, back or on, as its buttons do on the site */
export function scrollStrip(gallery: Element, step: 1 | -1) {
  const items = gallery.querySelector('.bb-gallery-items');

  items?.scrollBy({
    left: step * items.clientWidth * STRIP_SCROLL,
    behavior: 'smooth',
  });
}

/** How far the middle of a slide's image or video is from the top of its slideshow */
function mediaMiddle(gallery: HTMLElement, media: HTMLElement): number {
  return (
    media.getBoundingClientRect().top -
    gallery.getBoundingClientRect().top +
    media.offsetHeight / 2
  );
}

/** Whether one of the gallery's files has a caption, which its styles keep closer to the file than to the next */
function hasCaptions(attrs: { [key: string]: unknown }): boolean {
  return (
    Array.isArray(attrs['items']) &&
    attrs['items'].some(
      (item) => typeof item?.caption === 'string' && item.caption !== '',
    )
  );
}

/** The layouts a gallery can have besides a slideshow, which it is without one */
const LAYOUTS = ['grid', 'masonry', 'rows', 'strip', 'stack'];

/** Whether the gallery is a slideshow, as it is without another layout */
export function isSlideshow(attrs: { [key: string]: unknown }): boolean {
  return !LAYOUTS.includes(attrs['layout'] as string);
}

/** A grid's columns, and on small screens */
const COLUMNS = [2, 3, 4, 5, 6];
const COLUMNS_MOBILE = [1, 2, 3];
/** The aspect ratios a grid can crop its files to */
const RATIOS = ['1-1', '4-3', '3-2', '16-9', '3-4'];
/** The heights rows or a strip of files can start from besides Medium */
const ROW_HEIGHTS = ['s', 'l'];

/**
 * A gallery's files, without any that isn't one, as in a blocks file changed by hand
 */
export function galleryItems(block: Block | null | undefined): GalleryItem[] {
  const items = block?.attrs?.['items'];

  return Array.isArray(items)
    ? items.filter(
        (item): item is GalleryItem =>
          typeof item === 'object' &&
          item !== null &&
          typeof item.src === 'string',
      )
    : [];
}

/** The gallery's files with uploaded files after them */
export function addGalleryFiles(
  items: GalleryItem[],
  files: UploadedGalleryFile[],
): GalleryItem[] {
  return [...items, ...files.map((file) => ({ ...file }))];
}

/** The gallery's files with one moved to another place */
export function moveGalleryItem(
  items: GalleryItem[],
  from: number,
  to: number,
): GalleryItem[] {
  if (from === to || !items[from] || to < 0 || to >= items.length) {
    return items;
  }

  const moved = [...items];
  const [item] = moved.splice(from, 1);
  moved.splice(to, 0, item);

  return moved;
}

/** The gallery's files without one */
export function removeGalleryItem(
  items: GalleryItem[],
  src: string,
): GalleryItem[] {
  return items.filter((item) => item.src !== src);
}

/**
 * The gallery's files with one's fields changed; a field given as null, an empty caption or a video that doesn't
 * autoplay is left out, as the file doesn't keep what it doesn't have
 */
export function updateGalleryItem(
  items: GalleryItem[],
  src: string,
  changes: Partial<{ [field in keyof GalleryItem]: GalleryItem[field] | null }>,
): GalleryItem[] {
  return items.map((item) =>
    item.src === src
      ? (Object.fromEntries(
          Object.entries({ ...item, ...changes }).filter(
            ([field, value]) =>
              value !== null &&
              value !== undefined &&
              !(field === 'caption' && value === '') &&
              !(field === 'autoplay' && value === false),
          ),
        ) as unknown as GalleryItem)
      : item,
  );
}

/**
 * A grid's or masonry's columns and its columns on small screens, three and one for none or ones it can't have, as on the site
 */
export function galleryColumns(attrs: {
  [key: string]: unknown;
}): [number, number] {
  return [
    COLUMNS.includes(attrs['columns'] as number)
      ? (attrs['columns'] as number)
      : 3,
    COLUMNS_MOBILE.includes(attrs['columnsMobile'] as number)
      ? (attrs['columnsMobile'] as number)
      : 1,
  ];
}

/**
 * The classes of a gallery's layout, as BlockRenderService gives them: a grid of its columns and the aspect ratio it
 * crops files to, masonry of its columns, rows or a strip of their height, a stack or a slideshow, with or without captions, and whether its images
 * open in full screen
 */
export function galleryClasses(attrs: { [key: string]: unknown }): string[] {
  const classes: string[] = [];

  if (attrs['layout'] === 'stack') {
    classes.push('bb-gallery-stack');
  } else if (attrs['layout'] === 'rows' || attrs['layout'] === 'strip') {
    classes.push(
      `bb-gallery-${attrs['layout']}`,
      `bb-gallery-row-height-${ROW_HEIGHTS.includes(attrs['rowHeight'] as string) ? attrs['rowHeight'] : 'm'}`,
    );
  } else if (attrs['layout'] === 'grid' || attrs['layout'] === 'masonry') {
    const [columns, columnsMobile] = galleryColumns(attrs);

    classes.push(
      `bb-gallery-${attrs['layout']}`,
      `bb-gallery-columns-${columns}`,
      `bb-gallery-columns-mobile-${columnsMobile}`,
    );

    if (
      attrs['layout'] === 'grid' &&
      RATIOS.includes(attrs['ratio'] as string)
    ) {
      classes.push(`bb-gallery-ratio-${attrs['ratio']}`);
    }
  } else {
    classes.push('bb-gallery-slideshow');
  }

  if (attrs['captions'] === 'hidden') {
    classes.push('bb-gallery-captions-hidden');
  } else if (!isSlideshow(attrs) && hasCaptions(attrs)) {
    classes.push('bb-gallery-captioned');
  }

  if (attrs['fullscreen'] === 'yes') {
    classes.push('bb-gallery-fullscreen');
  }

  return classes;
}

/**
 * Whether a block's value names a file of the block media folder: a file name without a path, not hidden
 */
export function isBlockMediaFileName(fileName: unknown): fileName is string {
  return (
    typeof fileName === 'string' &&
    fileName !== '' &&
    !fileName.includes('/') &&
    !fileName.includes('\\') &&
    !fileName.startsWith('.')
  );
}

/**
 * An image's description for people who can't see it, from its caption, as BlockGallery makes it: its text, with a
 * space where a line or paragraph ends
 */
export function galleryImageDescription(caption: string): string {
  const html = caption.replace(/<br\s*\/?>|<\/(?:p|li|h2|h3|h4)>/gi, ' ');
  const text =
    new DOMParser().parseFromString(html, 'text/html').body.textContent ?? '';

  return text.replace(/[\s\u00a0]+/g, ' ').trim();
}
