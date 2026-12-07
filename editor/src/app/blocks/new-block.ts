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

export interface InsertableBlock {
  name: InsertableBlockName;
  title: string;
  /** Whether the block can only be at the top of a section, not in a column */
  topLevelOnly: boolean;
}

/**
 * The blocks that can be added in the canvas, in the order they are offered
 */
export const INSERTABLE_BLOCKS: InsertableBlock[] = [
  { name: 'heading', title: 'Heading', topLevelOnly: false },
  { name: 'text', title: 'Text', topLevelOnly: false },
  { name: 'image', title: 'Image', topLevelOnly: false },
  { name: 'video', title: 'Video', topLevelOnly: false },
  { name: 'button', title: 'Button', topLevelOnly: false },
  { name: 'separator', title: 'Separator', topLevelOnly: false },
  { name: 'spacer', title: 'Spacer', topLevelOnly: false },
  { name: 'columns', title: 'Columns', topLevelOnly: true },
];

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
