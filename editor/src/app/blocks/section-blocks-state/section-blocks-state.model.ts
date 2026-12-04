export interface Block {
  id: string;
  type: string;
  attrs?: { [key: string]: unknown };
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
 * The loaded sections' blocks, by site name and section name
 */
export interface SectionBlocksStateModel {
  [site: string]: { [section: string]: SectionBlocks };
}
