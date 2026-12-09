import { nanoid } from 'nanoid';

import {
  BlockStyleChange,
  blockStyleOption,
  withBlockStyleOptions,
} from './block-style';
import { Block } from './section-blocks-state/section-blocks-state.model';

/**
 * The blocks with one block moved into the children of another block, or to the top level when parentId is null.
 * The block goes before the sibling beforeId, or last when beforeId is null or not among the siblings. The blocks
 * are returned unchanged when the block or the parent isn't there, or when the parent is the block itself or inside
 * it.
 */
export function moveBlock(
  blocks: Block[],
  blockId: string,
  parentId: string | null,
  beforeId: string | null,
): Block[] {
  const block = findBlock(blocks, blockId);

  if (
    !block ||
    blockId === beforeId ||
    (parentId !== null &&
      (parentId === blockId ||
        !findBlock(blocks, parentId) ||
        findBlock(block.children ?? [], parentId)))
  ) {
    return blocks;
  }

  const others = withoutBlock(blocks, blockId);

  if (parentId === null) {
    return insertBefore(others, block, beforeId);
  }

  return updateBlock(others, parentId, (parent) => ({
    ...parent,
    children: insertBefore(parent.children ?? [], block, beforeId),
  }));
}

/**
 * The blocks with the given attributes of one block replaced; an attribute given as null is removed. The blocks are
 * returned unchanged when the block isn't there or already has these attributes.
 */
export function updateBlockAttrs(
  blocks: Block[],
  blockId: string,
  attrs: { [key: string]: unknown },
): Block[] {
  const block = findBlock(blocks, blockId);

  if (
    !block ||
    Object.entries(attrs).every(([name, value]) =>
      value === null
        ? !(name in (block.attrs ?? {}))
        : block.attrs?.[name] === value,
    )
  ) {
    return blocks;
  }

  return updateBlock(blocks, blockId, (found) => ({
    ...found,
    attrs: Object.fromEntries(
      Object.entries({ ...found.attrs, ...attrs }).filter(
        ([, value]) => value !== null,
      ),
    ),
  }));
}

/**
 * The blocks with design options of one block set, as ['color', 'text'], or removed for null. The blocks are
 * returned unchanged when the block isn't there or already has these values.
 */
export function updateBlockStyle(
  blocks: Block[],
  blockId: string,
  changes: BlockStyleChange[],
): Block[] {
  const block = findBlock(blocks, blockId);

  if (
    !block ||
    changes.every(
      ({ option, value }) => blockStyleOption(block.style, option) === value,
    )
  ) {
    return blocks;
  }

  return updateBlock(blocks, blockId, ({ style, ...found }) => {
    const changed = withBlockStyleOptions(style, changes);

    return changed ? { ...found, style: changed } : found;
  });
}

/**
 * The blocks without one block, and with it the blocks it holds. A columns block whose last column is removed goes
 * too, as it would show nothing. The blocks are returned unchanged when the block isn't there.
 */
export function removeBlock(blocks: Block[], blockId: string): Block[] {
  return findBlock(blocks, blockId) ? withoutBlock(blocks, blockId) : blocks;
}

/**
 * Where a new block goes: right after or right before a block, in the same list, or at the end of the children of the
 * block parentId, or of the section when parentId is null
 */
export type BlockPlace =
  { afterId: string } | { beforeId: string } | { parentId: string | null };

/**
 * The blocks with a new block at a place. The blocks are returned unchanged when the block the place names isn't
 * there, the parent holds no blocks, or the new block's id is taken.
 */
export function insertBlock(
  blocks: Block[],
  block: Block,
  place: BlockPlace,
): Block[] {
  if (findBlock(blocks, block.id)) {
    return blocks;
  }

  if ('afterId' in place || 'beforeId' in place) {
    const after = 'afterId' in place;
    const id = after ? place.afterId : place.beforeId;

    return findBlock(blocks, id)
      ? insertNextTo(blocks, id, block, after)
      : blocks;
  }

  if (place.parentId === null) {
    return [...blocks, block];
  }

  if (!findBlock(blocks, place.parentId)?.children) {
    return blocks;
  }

  return updateBlock(blocks, place.parentId, (parent) => ({
    ...parent,
    children: [...(parent.children ?? []), block],
  }));
}

/**
 * The blocks with a copy of one block right after it. The copy has the id copyId, and the blocks it holds are
 * copied too, with ids from newId. The blocks are returned unchanged when the block isn't there or copyId is taken.
 */
export function duplicateBlock(
  blocks: Block[],
  blockId: string,
  copyId: string,
  newId: () => string = nanoid,
): Block[] {
  const block = findBlock(blocks, blockId);

  if (!block || findBlock(blocks, copyId)) {
    return blocks;
  }

  return insertNextTo(
    blocks,
    blockId,
    { ...copyBlock(block, newId), id: copyId },
    true,
  );
}

/**
 * The block with the id, also inside other blocks, or null when it isn't there
 */
export function findBlock(blocks: Block[], id: string): Block | null {
  for (const block of blocks) {
    if (block.id === id) {
      return block;
    }

    const child = findBlock(block.children ?? [], id);

    if (child) {
      return child;
    }
  }

  return null;
}

function withoutBlock(blocks: Block[], id: string): Block[] {
  return blocks.flatMap((block) => {
    if (block.id === id) {
      return [];
    }

    if (!block.children) {
      return [block];
    }

    const children = withoutBlock(block.children, id);

    if (
      block.type === 'core/columns' &&
      block.children.length > 0 &&
      children.length === 0
    ) {
      return [];
    }

    return [{ ...block, children }];
  });
}

function updateBlock(
  blocks: Block[],
  id: string,
  update: (block: Block) => Block,
): Block[] {
  return blocks.map((block) => {
    if (block.id === id) {
      return update(block);
    }

    return block.children
      ? { ...block, children: updateBlock(block.children, id, update) }
      : block;
  });
}

function insertBefore(
  blocks: Block[],
  block: Block,
  beforeId: string | null,
): Block[] {
  const index = blocks.findIndex((sibling) => sibling.id === beforeId);

  return index === -1
    ? [...blocks, block]
    : [...blocks.slice(0, index), block, ...blocks.slice(index)];
}

function insertNextTo(
  blocks: Block[],
  id: string,
  block: Block,
  after: boolean,
): Block[] {
  return blocks.flatMap((each) => {
    if (each.id === id) {
      return after ? [each, block] : [block, each];
    }

    return [
      each.children
        ? {
            ...each,
            children: insertNextTo(each.children, id, block, after),
          }
        : each,
    ];
  });
}

function copyBlock(block: Block, newId: () => string): Block {
  return {
    ...block,
    id: newId(),
    ...(block.children && {
      children: block.children.map((child) => copyBlock(child, newId)),
    }),
  };
}
