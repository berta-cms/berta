import { Block } from './section-blocks-state.model';

export class LoadSectionBlocksAction {
  static readonly type = 'SECTION_BLOCKS:LOAD';
  constructor(
    public site: string,
    public section: string,
  ) {}
}

/**
 * Moves a block into the children of another block, or to the top level of the section when parentId is null,
 * before the sibling beforeId, or last when beforeId is null
 */
export class MoveSectionBlockAction {
  static readonly type = 'SECTION_BLOCKS:MOVE';
  constructor(
    public site: string,
    public section: string,
    public blockId: string,
    public parentId: string | null,
    public beforeId: string | null,
  ) {}
}

/**
 * Removes a block, and with it the blocks it holds
 */
export class RemoveSectionBlockAction {
  static readonly type = 'SECTION_BLOCKS:REMOVE';
  constructor(
    public site: string,
    public section: string,
    public blockId: string,
  ) {}
}

/**
 * Adds a new block right after the block afterId or, when afterId is null, at the end of the children of the block
 * parentId, or of the section when parentId is null too
 */
export class InsertSectionBlockAction {
  static readonly type = 'SECTION_BLOCKS:INSERT';
  constructor(
    public site: string,
    public section: string,
    public block: Block,
    public afterId: string | null,
    public parentId: string | null = null,
  ) {}
}

/**
 * Puts a copy of a block, with the blocks it holds, right after it. The copy gets the id copyId.
 */
export class DuplicateSectionBlockAction {
  static readonly type = 'SECTION_BLOCKS:DUPLICATE';
  constructor(
    public site: string,
    public section: string,
    public blockId: string,
    public copyId: string,
  ) {}
}

/**
 * Replaces the given attributes of a block, as its text after editing
 */
export class UpdateSectionBlockAttrsAction {
  static readonly type = 'SECTION_BLOCKS:UPDATE_ATTRS';
  constructor(
    public site: string,
    public section: string,
    public blockId: string,
    public attrs: { [key: string]: unknown },
  ) {}
}

/**
 * Puts back the blocks as they were before the latest change made in this editor window
 */
export class UndoSectionBlocksAction {
  static readonly type = 'SECTION_BLOCKS:UNDO';
  constructor(
    public site: string,
    public section: string,
  ) {}
}

/**
 * Makes the latest undone change again
 */
export class RedoSectionBlocksAction {
  static readonly type = 'SECTION_BLOCKS:REDO';
  constructor(
    public site: string,
    public section: string,
  ) {}
}

/**
 * A section's blocks were saved as the given revision
 */
export class SectionBlocksSavedAction {
  static readonly type = 'SECTION_BLOCKS:SAVED';
  constructor(
    public site: string,
    public section: string,
    public rev: number,
  ) {}
}
