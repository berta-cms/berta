import { BlockStyle } from '../block-style';

export interface Block {
  id: string;
  type: string;
  attrs?: { [key: string]: unknown };
  /** The block's design options */
  style?: BlockStyle;
  children?: Block[];
}

/** An area of blocks every page of a site shows */
export type BlockAreaName = 'header' | 'footer';

/**
 * Where blocks are kept: a section's page, or an area of blocks every page of the site shows
 */
export type BlockDocRef =
  { site: string; section: string } | { site: string; area: BlockAreaName };

/**
 * The blocks of a section or an area, as `blocks.<section>.json` and `blocks-area.<area>.json` keep them
 */
export interface BlockDoc {
  version: number;
  rev: number;
  blocks: Block[];
}

/**
 * Blocks as they were before or after a change made in this editor window. `at` orders the changes of all
 * documents: the higher, the later the change was made, undone or redone.
 */
export interface BlockHistoryEntry {
  blocks: Block[];
  at: number;
}

/**
 * A document's blocks as loaded in this editor window, with the blocks as they were before each change made here, to
 * undo the changes, and after each undone change, to redo them
 */
export interface LoadedBlockDoc extends BlockDoc {
  /** The oldest first */
  undo: BlockHistoryEntry[];
  /** The next to redo last */
  redo: BlockHistoryEntry[];
}

/**
 * The loaded block documents, by site name and blockDocKey
 */
export interface BlocksStateModel {
  [site: string]: { [docKey: string]: LoadedBlockDoc };
}

/** Tells a site's documents apart, as section:works or area:header */
export function blockDocKey(ref: BlockDocRef): string {
  return 'area' in ref ? `area:${ref.area}` : `section:${ref.section}`;
}

export function loadedBlockDoc(
  state: BlocksStateModel,
  ref: BlockDocRef,
): LoadedBlockDoc | undefined {
  return state[ref.site]?.[blockDocKey(ref)];
}

export function isSameBlockDoc(a: BlockDocRef, b: BlockDocRef): boolean {
  return a.site === b.site && blockDocKey(a) === blockDocKey(b);
}
