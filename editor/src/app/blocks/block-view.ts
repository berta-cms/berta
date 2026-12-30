import {
  galleryClasses,
  galleryImageDescription,
  galleryItems,
  isBlockMediaFileName,
  isSlideshow,
} from './block-gallery';
import { isSafeLink } from './block-link';
import { BlockMenuItem, BlockSite, BlockSubmenuItem } from './block-site';
import { blockStyleClass, isRow } from './block-style';
import { BlockVideo, toBlockVideo } from './block-video';
import { Block } from './blocks-state/blocks-state.model';

/**
 * The folder in the site's media folder that keeps the files of all its blocks, as BlockRenderService names it
 */
export const BLOCK_MEDIA_FOLDER = '~blocks';

const ALIGNMENTS = ['wide', 'full'];
/** A video's aspect ratios other than the 16:9 it has by default */
const RATIOS = ['4-3', '1-1', '9-16', '21-9'];
const SIZES = ['s', 'm', 'l', 'xl'];
/** How a row lays out its blocks other than from the left */
const JUSTIFICATIONS = ['center', 'right', 'space-between'];
/** Where a row puts its blocks other than in the middle */
const VERTICAL_ALIGNMENTS = ['top', 'bottom'];
/** When a menu folds behind its button other than when its links don't fit */
const MENU_FOLDS = ['always', 'never'];

/**
 * What the canvas shows for a block: the same classes and values the site's Twig templates render
 */
export interface BlockView {
  id: string;
  name: string;
  classes: string;
  /** Whether it lays out its blocks side by side, as a group set to a row */
  isRow: boolean;
  level: number;
  text: string;
  /** The url attribute as the block has it, as a video's address */
  url: string;
  /** A button's or image's link, null for none or one that isn't safe */
  link: string | null;
  /** Whether a button's or image's link opens in a new window */
  newWindow: boolean;
  /** A spacer's size, from the Spacing design settings */
  size: string;
  image: BlockViewImage | null;
  /** A gallery block's files and how it moves on by itself */
  gallery: BlockViewGallery | null;
  /**
   * A video block's video at its address, null for none, an address of no YouTube or Vimeo video, or a block that
   * plays its file
   */
  video: BlockVideo | null;
  /** A video block's uploaded file, which it plays rather than the video at its address */
  videoFile: BlockViewVideoFile | null;
  /** The caption of an image or video */
  caption: string;
  /** A menu's links */
  menu: BlockMenuItem[];
  /** A menu's links to the current section's subsections */
  submenu: BlockSubmenuItem[];
  /** Whether a subsection is shown, so a menu marks its section's link as part of the path to it */
  isSubsectionShown: boolean;
  /** Whether the navigation settings hide a site title or menu on this section, so the site leaves it out */
  hiddenHere: boolean;
  children: BlockView[];
}

export interface BlockViewGallery {
  items: BlockViewGalleryItem[];
  /** A slideshow's seconds before the next slide shows by itself, null for off */
  autoplay: number | null;
  /**
   * Whether its videos set to autoplay start by themselves: in every layout but a slideshow, and in a gallery of one file, which
   * shows it all the time. In a slideshow of more, a video plays when its slide shows.
   */
  playsVideos: boolean;
  /** Whether a slideshow of more files shows a number for each slide, as it's set to */
  numbers: boolean;
  /** Whether it is a strip, which scrolls sideways with buttons */
  strip: boolean;
}

export interface BlockViewGalleryItem {
  type: 'image' | 'video';
  /** The file name, as the gallery's `items` keep it */
  fileName: string;
  src: string;
  width: number | null;
  height: number | null;
  alt: string;
  /** Rich text */
  caption: string;
  /** A video's poster image */
  poster: string | null;
  /** Whether a video plays, muted, when its slide shows */
  autoplay: boolean;
}

export interface BlockViewVideoFile {
  src: string;
  width: number | null;
  height: number | null;
  poster: string | null;
  /** Whether it starts by itself, muted */
  autoplay: boolean;
  loop: boolean;
}

export interface BlockViewImage {
  src: string;
  width: number | null;
  height: number | null;
  alt: string;
  caption: string;
}

/**
 * The blocks as the canvas shows them. A block of an unknown type is left out, as on the site.
 */
export function toBlockViews(blocks: Block[], site: BlockSite): BlockView[] {
  return blocks
    .map((block) => toBlockView(block, site))
    .filter((view): view is BlockView => view !== null);
}

/** A shown block and the block that holds it, null at the top of the section */
export interface PlacedBlockView {
  block: BlockView;
  parentId: string | null;
}

/**
 * Each shown block by its id, the blocks inside other blocks too
 */
export function placeBlockViews(
  blocks: BlockView[],
  parentId: string | null = null,
  placed = new Map<string, PlacedBlockView>(),
): Map<string, PlacedBlockView> {
  for (const block of blocks) {
    placed.set(block.id, { block, parentId });
    placeBlockViews(block.children, block.id, placed);
  }

  return placed;
}

function toBlockView(block: Block, site: BlockSite): BlockView | null {
  const match = /^core\/([a-z][a-z0-9-]*)$/.exec(block.type ?? '');

  if (!match) {
    return null;
  }

  const name = match[1];
  const attrs = block.attrs ?? {};
  const classes = ['bb', `bb-${name}`];

  if (ALIGNMENTS.includes(attrs['align'] as string)) {
    classes.push(`bb-align-${attrs['align']}`);
  }

  const videoFile = name === 'video' ? toVideoFile(attrs, site.mediaUrl) : null;

  // A file keeps its own shape, so only a video at an address takes the block's aspect ratio. A file taller than it
  // is wide is narrowed as a vertical video at an address is.
  if (
    name === 'video' &&
    !videoFile &&
    RATIOS.includes(attrs['ratio'] as string)
  ) {
    classes.push(`bb-ratio-${attrs['ratio']}`);
  }

  if (
    videoFile?.width &&
    videoFile.height &&
    videoFile.height > videoFile.width
  ) {
    classes.push('bb-video-portrait');
  }

  if (isRow(block)) {
    classes.push('bb-row');

    if (JUSTIFICATIONS.includes(attrs['justify'] as string)) {
      classes.push(`bb-justify-${attrs['justify']}`);
    }

    if (VERTICAL_ALIGNMENTS.includes(attrs['verticalAlignment'] as string)) {
      classes.push(`bb-valign-${attrs['verticalAlignment']}`);
    }
  }

  if (name === 'gallery') {
    classes.push(...galleryClasses(attrs));
  }

  // When a menu folds behind its button: when its links don't fit (the canvas measures them), always or never
  if (name === 'menu') {
    classes.push(
      MENU_FOLDS.includes(attrs['fold'] as string)
        ? `bb-menu-fold-${attrs['fold']}`
        : 'bb-menu-auto',
    );
  }

  const styleClass = blockStyleClass(block);

  if (styleClass) {
    classes.push(styleClass);
  }

  const level = attrs['level'];

  return {
    id: block.id,
    name,
    classes: classes.join(' '),
    isRow: isRow(block),
    level:
      typeof level === 'number' &&
      Number.isInteger(level) &&
      level >= 1 &&
      level <= 6
        ? level
        : 2,
    // A site title shows the site's heading, linked to the site's front
    text:
      name === 'site-title'
        ? site.title
        : typeof attrs['text'] === 'string'
          ? attrs['text']
          : '',
    url: typeof attrs['url'] === 'string' ? attrs['url'] : '',
    link: name === 'site-title' ? site.homeLink : toLink(attrs['url']),
    newWindow: attrs['newWindow'] === 'yes',
    size: SIZES.includes(attrs['size'] as string)
      ? (attrs['size'] as string)
      : 'l',
    image: name === 'image' ? toImage(attrs, site.mediaUrl) : null,
    gallery: name === 'gallery' ? toGallery(block, site.mediaUrl) : null,
    video:
      name === 'video' && !videoFile && typeof attrs['url'] === 'string'
        ? toBlockVideo(attrs['url'])
        : null,
    videoFile,
    caption: typeof attrs['caption'] === 'string' ? attrs['caption'] : '',
    menu: name === 'menu' ? site.menu : [],
    submenu: name === 'menu' ? site.submenu : [],
    isSubsectionShown: site.currentSubsection !== null,
    hiddenHere:
      (name === 'site-title' && site.titleHidden) ||
      (name === 'menu' && site.menuHidden),
    children: toBlockViews(block.children ?? [], site),
  };
}

function toLink(url: unknown): string | null {
  return typeof url === 'string' && url !== '' && isSafeLink(url) ? url : null;
}

/**
 * The image of an image block, from the site's block media folder. A file name with a path shows nothing.
 */
function toImage(
  attrs: { [key: string]: unknown },
  mediaUrl: string,
): BlockViewImage | null {
  const fileName = attrs['src'];

  if (!isBlockMediaFileName(fileName)) {
    return null;
  }

  const width = attrs['width'];
  const height = attrs['height'];
  const hasSize = Number.isInteger(width) && Number.isInteger(height);

  return {
    src: blockMediaUrl(mediaUrl, fileName),
    width: hasSize ? (width as number) : null,
    height: hasSize ? (height as number) : null,
    alt: typeof attrs['alt'] === 'string' ? attrs['alt'] : '',
    caption: typeof attrs['caption'] === 'string' ? attrs['caption'] : '',
  };
}

/**
 * The uploaded file of a video block, from the site's block media folder. A file name with a path is no file, so the
 * block plays the video at its address, as on the site.
 */
function toVideoFile(
  attrs: { [key: string]: unknown },
  mediaUrl: string,
): BlockViewVideoFile | null {
  const fileName = attrs['src'];

  if (!isBlockMediaFileName(fileName)) {
    return null;
  }

  const width = attrs['width'];
  const height = attrs['height'];
  const hasSize = Number.isInteger(width) && Number.isInteger(height);

  return {
    src: blockMediaUrl(mediaUrl, fileName),
    width: hasSize ? (width as number) : null,
    height: hasSize ? (height as number) : null,
    poster: isBlockMediaFileName(attrs['poster'])
      ? blockMediaUrl(mediaUrl, attrs['poster'])
      : null,
    autoplay: attrs['autoplay'] === 'yes',
    loop: attrs['loop'] === 'yes',
  };
}

/**
 * The files of a gallery block, without those whose names point outside the block media folder, as on the site
 */
function toGallery(block: Block, mediaUrl: string): BlockViewGallery {
  const autoplay = block.attrs?.['autoplay'];
  const items: BlockViewGalleryItem[] = galleryItems(block)
    .filter((item) => isBlockMediaFileName(item.src))
    .map((item) => {
      const hasSize =
        Number.isInteger(item.width) && Number.isInteger(item.height);
      const caption = typeof item.caption === 'string' ? item.caption : '';
      const isVideo = item.type === 'video';

      return {
        type: isVideo ? 'video' : 'image',
        fileName: item.src,
        src: blockMediaUrl(mediaUrl, item.src),
        width: hasSize ? (item.width as number) : null,
        height: hasSize ? (item.height as number) : null,
        alt: isVideo ? '' : galleryImageDescription(caption),
        caption,
        poster:
          isVideo && isBlockMediaFileName(item.poster)
            ? blockMediaUrl(mediaUrl, item.poster)
            : null,
        autoplay: isVideo && item.autoplay === true,
      };
    });

  return {
    items,
    playsVideos: !isSlideshow(block.attrs ?? {}) || items.length === 1,
    numbers:
      isSlideshow(block.attrs ?? {}) &&
      items.length > 1 &&
      block.attrs?.['numbers'] === 'yes',
    strip: block.attrs?.['layout'] === 'strip',
    autoplay:
      typeof autoplay === 'number' && Number.isInteger(autoplay) && autoplay > 0
        ? autoplay
        : null,
  };
}

/** The address of a file of the site's block media folder */
export function blockMediaUrl(mediaUrl: string, fileName: string): string {
  return `${mediaUrl}/${BLOCK_MEDIA_FOLDER}/${encodeURIComponent(fileName)}`;
}
