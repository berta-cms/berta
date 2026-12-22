/** Where a block of a list is on the screen */
export interface ListedBlock {
  id: string;
  rect: { top: number; bottom: number; left: number; right: number };
}

/**
 * A gap of a list of blocks, where a new block can go: before a block, or after the list's last block. Its line is
 * across the blocks around it, at y.
 */
export interface BlockGap {
  place: { beforeId: string } | { afterId: string };
  y: number;
  left: number;
  right: number;
}

/** How far into the blocks around it a gap reaches, so a gap between blocks without space between them is found too */
const REACH = 6;
/** How far above a list's first block, and below its last, the gap there reaches */
const END_GAP = 16;

/**
 * The gap of a list of stacked blocks at a point: between two blocks, just above the first one or just below the
 * last one
 */
export function gapAt(
  x: number,
  y: number,
  blocks: ListedBlock[],
): BlockGap | null {
  for (const [index, { id, rect }] of blocks.entries()) {
    const previous = index > 0 ? blocks[index - 1].rect : null;
    const left = Math.min(rect.left, previous?.left ?? rect.left);
    const right = Math.max(rect.right, previous?.right ?? rect.right);
    const from = previous ? previous.bottom - REACH : rect.top - END_GAP;

    if (y >= from && y <= rect.top + REACH && x >= left && x <= right) {
      return {
        place: { beforeId: id },
        y: previous ? (previous.bottom + rect.top) / 2 : rect.top - END_GAP / 2,
        left,
        right,
      };
    }
  }

  const last = blocks.at(-1);

  if (
    last &&
    y >= last.rect.bottom - REACH &&
    y <= last.rect.bottom + END_GAP &&
    x >= last.rect.left &&
    x <= last.rect.right
  ) {
    return {
      place: { afterId: last.id },
      y: last.rect.bottom + END_GAP / 2,
      left: last.rect.left,
      right: last.rect.right,
    };
  }

  return null;
}

/**
 * A gap of a row of blocks, where a new block can go: before a block, or after the row's last block. Its line is
 * upright, between the blocks around it, at x.
 */
export interface RowGap {
  place: { beforeId: string } | { afterId: string };
  x: number;
  top: number;
  bottom: number;
}

/**
 * The gap of a row of blocks side by side at a point: between two blocks of a line, just before the first block of a
 * line, or just after the row's last block. A row wraps its blocks onto more lines when they don't fit.
 */
export function rowGapAt(
  x: number,
  y: number,
  blocks: ListedBlock[],
): RowGap | null {
  for (const [index, { id, rect }] of blocks.entries()) {
    const previous = index > 0 ? blocks[index - 1].rect : null;
    const before =
      previous &&
      previous.top < rect.bottom &&
      rect.top < previous.bottom &&
      previous.right <= rect.left + REACH
        ? previous
        : null;
    const top = Math.min(rect.top, before?.top ?? rect.top);
    const bottom = Math.max(rect.bottom, before?.bottom ?? rect.bottom);
    const from = before ? before.right - REACH : rect.left - END_GAP;

    if (x >= from && x <= rect.left + REACH && y >= top && y <= bottom) {
      return {
        place: { beforeId: id },
        x: before ? (before.right + rect.left) / 2 : rect.left - END_GAP / 2,
        top,
        bottom,
      };
    }
  }

  const last = blocks.at(-1);

  if (
    last &&
    x >= last.rect.right - REACH &&
    x <= last.rect.right + END_GAP &&
    y >= last.rect.top &&
    y <= last.rect.bottom
  ) {
    return {
      place: { afterId: last.id },
      x: last.rect.right + END_GAP / 2,
      top: last.rect.top,
      bottom: last.rect.bottom,
    };
  }

  return null;
}

/** Half the size of a gap's + */
const ADD_RADIUS = 12;
/** The space kept between a gap's + and the toolbar of the selected block */
const TOOLBAR_SPACE = 8;

/**
 * Where a gap's + goes across the screen: in the middle of its line, or right after the toolbar of the selected block
 * when the toolbar covers the middle. Null when there's no room for it beside the toolbar either.
 */
export function addButtonX(
  gap: BlockGap,
  toolbar: { top: number; bottom: number; left: number; right: number } | null,
): number | null {
  const middle = (gap.left + gap.right) / 2;

  if (
    !toolbar ||
    gap.y < toolbar.top - ADD_RADIUS ||
    gap.y > toolbar.bottom + ADD_RADIUS ||
    middle + ADD_RADIUS + TOOLBAR_SPACE < toolbar.left ||
    middle - ADD_RADIUS - TOOLBAR_SPACE > toolbar.right
  ) {
    return middle;
  }

  const beside = toolbar.right + TOOLBAR_SPACE + ADD_RADIUS;

  return beside + ADD_RADIUS <= gap.right ? beside : null;
}

/**
 * Where the + of a row's gap goes down the screen: in the middle of its line, or right under the toolbar of the
 * selected block when the toolbar covers the middle. Null when there's no room for it under the toolbar either.
 */
export function addButtonY(
  gap: RowGap,
  toolbar: { top: number; bottom: number; left: number; right: number } | null,
): number | null {
  const middle = (gap.top + gap.bottom) / 2;

  if (
    !toolbar ||
    gap.x < toolbar.left - ADD_RADIUS ||
    gap.x > toolbar.right + ADD_RADIUS ||
    middle + ADD_RADIUS + TOOLBAR_SPACE < toolbar.top ||
    middle - ADD_RADIUS - TOOLBAR_SPACE > toolbar.bottom
  ) {
    return middle;
  }

  const below = toolbar.bottom + TOOLBAR_SPACE + ADD_RADIUS;

  return below + ADD_RADIUS <= gap.bottom ? below : null;
}
