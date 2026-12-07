import { nanoid } from 'nanoid';

import { Block } from './section-blocks-state/section-blocks-state.model';

export type InsertableBlockName =
  | 'heading'
  | 'text'
  | 'image'
  | 'video'
  | 'button'
  | 'separator'
  | 'spacer'
  | 'columns';

export type InsertableBlockCategory = 'text' | 'media' | 'design';

export interface InsertableBlock {
  name: InsertableBlockName;
  title: string;
  category: InsertableBlockCategory;
  /** Other words it is found by */
  keywords: string[];
  /** The path of its 24×24 icon, drawn as a line */
  icon: string;
  /** Whether the block can only be at the top of a section, not in a column */
  topLevelOnly: boolean;
}

export const INSERTABLE_BLOCK_CATEGORIES: {
  category: InsertableBlockCategory;
  title: string;
}[] = [
  { category: 'text', title: 'Text' },
  { category: 'media', title: 'Media' },
  { category: 'design', title: 'Design' },
];

/**
 * The blocks that can be added in the canvas, in the order they are offered
 */
export const INSERTABLE_BLOCKS: InsertableBlock[] = [
  {
    name: 'heading',
    title: 'Heading',
    category: 'text',
    keywords: ['title', 'headline', 'subtitle'],
    icon: 'M6 5v14M18 5v14M6 12h12',
    topLevelOnly: false,
  },
  {
    name: 'text',
    title: 'Text',
    category: 'text',
    keywords: ['paragraph', 'list', 'link'],
    icon: 'M4 6h16M4 10h16M4 14h16M4 18h10',
    topLevelOnly: false,
  },
  {
    name: 'image',
    title: 'Image',
    category: 'media',
    keywords: ['photo', 'picture'],
    icon: 'M4 5h16v14H4zM4 16l5-5 4 4 2.5-2.5L20 17M16.5 8.5a1.5 1.5 0 1 1-3 0a1.5 1.5 0 1 1 3 0',
    topLevelOnly: false,
  },
  {
    name: 'video',
    title: 'Video',
    category: 'media',
    keywords: ['youtube', 'vimeo', 'movie', 'film'],
    icon: 'M3 6h18v12H3zM10 9.5v5l4.5-2.5z',
    topLevelOnly: false,
  },
  {
    name: 'button',
    title: 'Button',
    category: 'design',
    keywords: ['link', 'call to action'],
    icon: 'M5 8h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2zM8 12h8',
    topLevelOnly: false,
  },
  {
    name: 'separator',
    title: 'Separator',
    category: 'design',
    keywords: ['divider', 'line', 'horizontal rule'],
    icon: 'M3 12h18M9 7h6M9 17h6',
    topLevelOnly: false,
  },
  {
    name: 'spacer',
    title: 'Spacer',
    category: 'design',
    keywords: ['space', 'gap', 'empty'],
    icon: 'M4 4h16M4 20h16M12 7v10M9 10l3-3 3 3M9 14l3 3 3-3',
    topLevelOnly: false,
  },
  {
    name: 'columns',
    title: 'Columns',
    category: 'design',
    keywords: ['layout', 'grid', 'row', 'side by side'],
    icon: 'M4 5h7v14H4zM13 5h7v14h-7z',
    topLevelOnly: true,
  },
];

/**
 * The blocks that can be added at a place, in a column or at the top of a section. Searched for, those whose title
 * starts with the words come first, then those whose title has them, then those with a keyword that starts with them.
 */
export function insertableBlocks(
  inColumn: boolean,
  search = '',
): InsertableBlock[] {
  const words = search.trim().toLowerCase().replace(/\s+/g, ' ');
  const allowed = INSERTABLE_BLOCKS.filter(
    (block) => !inColumn || !block.topLevelOnly,
  );

  if (!words) {
    return allowed;
  }

  const rank = (block: InsertableBlock): number => {
    const title = block.title.toLowerCase();

    if (title.startsWith(words)) {
      return 0;
    }
    if (title.includes(words)) {
      return 1;
    }
    return block.keywords.some((keyword) => keyword.startsWith(words)) ? 2 : 3;
  };

  return allowed
    .map((block) => ({ block, rank: rank(block) }))
    .filter(({ rank }) => rank < 3)
    .sort((a, b) => a.rank - b.rank)
    .map(({ block }) => block);
}

/**
 * A new, empty block, with a random id so blocks made in different editor windows don't get the same id. A heading
 * starts as a second-level heading, an image without a file, a video without an address, a button without a link, a
 * spacer of the default size, and columns as two empty columns.
 */
export function newBlock(name: InsertableBlockName): Block {
  switch (name) {
    case 'heading':
      return {
        id: nanoid(),
        type: 'core/heading',
        attrs: { text: '', level: 2 },
      };
    case 'text':
      return { id: nanoid(), type: 'core/text', attrs: { text: '' } };
    case 'image':
      return { id: nanoid(), type: 'core/image' };
    case 'video':
      return { id: nanoid(), type: 'core/video' };
    case 'separator':
      return { id: nanoid(), type: 'core/separator' };
    case 'button':
      return { id: nanoid(), type: 'core/button', attrs: { text: '' } };
    case 'spacer':
      return { id: nanoid(), type: 'core/spacer' };
    case 'columns':
      return {
        id: nanoid(),
        type: 'core/columns',
        children: [newColumn(), newColumn()],
      };
  }
}

function newColumn(): Block {
  return { id: nanoid(), type: 'core/column', children: [] };
}
