import { BlockStyle } from '../block-style';

export interface Block {
  id: string;
  type: string;
  attrs?: { [key: string]: unknown };
  /** The block's design options */
  style?: BlockStyle;
  children?: Block[];
}

/**
 * The blocks of a section, as `blocks.<section>.json` keeps them
 */
export interface SectionBlocks {
  version: number;
  rev: number;
  blocks: Block[];
}

/**
 * A section's blocks as loaded in this editor window, with the blocks as they were before each change made here, to
 * undo the changes, and after each undone change, to redo them
 */
export interface LoadedSectionBlocks extends SectionBlocks {
  /** The oldest first */
  undo: Block[][];
  /** The next to redo last */
  redo: Block[][];
}

/**
 * The loaded sections' blocks, by site name and section name
 */
export interface SectionBlocksStateModel {
  [site: string]: { [section: string]: LoadedSectionBlocks };
}
