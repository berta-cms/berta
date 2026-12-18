/** The height of the toolbar of the selected block */
export const TOOLBAR_HEIGHT = 36;
/** The space between the toolbar and its block */
export const TOOLBAR_GAP = 6;
/** How far the selection frame is drawn outside its block: its 2px outline, 2px away from the block */
export const FRAME_OUTSET = 4;

/** Where the toolbar starts across: in line with the selection frame's left edge, inside the canvas */
export function toolbarLeft(blockLeft: number): number {
  return Math.max(0, blockLeft - FRAME_OUTSET);
}

/**
 * Where the toolbar of the selected block goes, in the canvas's scrolled area: over the block, so it covers none of
 * it; under the block when there's no room above it, as for a block at the top of the page, unless that is out of
 * view; else inside the block's top.
 */
export function toolbarTop(
  block: { top: number; bottom: number },
  visibleBottom: number,
): number {
  const over = block.top - TOOLBAR_HEIGHT - TOOLBAR_GAP;
  const under = block.bottom + TOOLBAR_GAP;

  if (over >= 0) {
    return over;
  }

  return under + TOOLBAR_HEIGHT <= visibleBottom
    ? under
    : block.top + TOOLBAR_GAP;
}
