import { BlockStyleChange } from '../block-style';
import { BlockPlace } from '../block-tree';
import { Block, BlockDocRef } from './blocks-state.model';

export class LoadBlocksAction {
  static readonly type = 'BLOCKS:LOAD';
  constructor(public doc: BlockDocRef) {}
}

/**
 * Moves a block into the children of another block, or to the top level of its document when parentId is null,
 * before the sibling beforeId, or last when beforeId is null
 */
export class MoveBlockAction {
  static readonly type = 'BLOCKS:MOVE';
  constructor(
    public doc: BlockDocRef,
    public blockId: string,
    public parentId: string | null,
    public beforeId: string | null,
  ) {}
}

/**
 * Removes a block, and with it the blocks it holds
 */
export class RemoveBlockAction {
  static readonly type = 'BLOCKS:REMOVE';
  constructor(
    public doc: BlockDocRef,
    public blockId: string,
  ) {}
}

/**
 * Adds a new block at a place: after or before a block, or at the end of a block's children or of the document
 */
export class InsertBlockAction {
  static readonly type = 'BLOCKS:INSERT';
  constructor(
    public doc: BlockDocRef,
    public block: Block,
    public place: BlockPlace,
  ) {}
}

/**
 * Puts a copy of a block, with the blocks it holds, right after it. The copy gets the id copyId.
 */
export class DuplicateBlockAction {
  static readonly type = 'BLOCKS:DUPLICATE';
  constructor(
    public doc: BlockDocRef,
    public blockId: string,
    public copyId: string,
  ) {}
}

/**
 * Replaces the given attributes of a block, as its text after editing
 */
export class UpdateBlockAttrsAction {
  static readonly type = 'BLOCKS:UPDATE_ATTRS';
  constructor(
    public doc: BlockDocRef,
    public blockId: string,
    public attrs: { [key: string]: unknown },
  ) {}
}

/**
 * Sets design options of a block, as one change: the padding at the top and the bottom, say
 */
export class UpdateBlockStyleAction {
  static readonly type = 'BLOCKS:UPDATE_STYLE';
  constructor(
    public doc: BlockDocRef,
    public blockId: string,
    public changes: BlockStyleChange[],
  ) {}
}

/**
 * Of the given documents, as those the canvas shows, puts back the one changed last in this editor window as it was
 * before that change
 */
export class UndoBlocksAction {
  static readonly type = 'BLOCKS:UNDO';
  constructor(public docs: BlockDocRef[]) {}
}

/**
 * Of the given documents, makes the change undone last again
 */
export class RedoBlocksAction {
  static readonly type = 'BLOCKS:REDO';
  constructor(public docs: BlockDocRef[]) {}
}

/**
 * A document's blocks were saved as the given revision
 */
export class BlocksSavedAction {
  static readonly type = 'BLOCKS:SAVED';
  constructor(
    public doc: BlockDocRef,
    public rev: number,
  ) {}
}
