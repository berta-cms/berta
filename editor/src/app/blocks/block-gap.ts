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
