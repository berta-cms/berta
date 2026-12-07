import { Block } from './section-blocks-state/section-blocks-state.model';

/**
 * The folder in the site's media folder that keeps the files of all its blocks, as BlockRenderService names it
 */
export const BLOCK_MEDIA_FOLDER = '~blocks';

const ALIGNMENTS = ['wide', 'full'];

/**
 * What the canvas shows for a block: the same classes and values the site's Twig templates render
 */
export interface BlockView {
  id: string;
  name: string;
  classes: string;
  level: number;
  text: string;
  image: BlockViewImage | null;
  children: BlockView[];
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
export function toBlockViews(blocks: Block[], mediaUrl: string): BlockView[] {
  return blocks
    .map((block) => toBlockView(block, mediaUrl))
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

function toBlockView(block: Block, mediaUrl: string): BlockView | null {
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

  const level = attrs['level'];

  return {
    id: block.id,
    name,
    classes: classes.join(' '),
    level:
      typeof level === 'number' &&
      Number.isInteger(level) &&
      level >= 1 &&
      level <= 6
        ? level
        : 2,
    text: typeof attrs['text'] === 'string' ? attrs['text'] : '',
    image: name === 'image' ? toImage(attrs, mediaUrl) : null,
    children: toBlockViews(block.children ?? [], mediaUrl),
  };
}

/**
 * The image of an image block, from the site's block media folder. A file name with a path shows nothing.
 */
function toImage(
  attrs: { [key: string]: unknown },
  mediaUrl: string,
): BlockViewImage | null {
  const fileName = attrs['src'];

  if (
    typeof fileName !== 'string' ||
    fileName === '' ||
    fileName.includes('/') ||
    fileName.includes('\\') ||
    fileName.startsWith('.')
  ) {
    return null;
  }

  const width = attrs['width'];
  const height = attrs['height'];
  const hasSize = Number.isInteger(width) && Number.isInteger(height);

  return {
    src: `${mediaUrl}/${BLOCK_MEDIA_FOLDER}/${encodeURIComponent(fileName)}`,
    width: hasSize ? (width as number) : null,
    height: hasSize ? (height as number) : null,
    alt: typeof attrs['alt'] === 'string' ? attrs['alt'] : '',
    caption: typeof attrs['caption'] === 'string' ? attrs['caption'] : '',
  };
}
