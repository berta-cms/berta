import {
  FRAME_OUTSET,
  TOOLBAR_GAP,
  TOOLBAR_HEIGHT,
  toolbarLeft,
  toolbarTop,
} from './block-toolbar';

describe('toolbarTop', () => {
  it('puts the toolbar over the block when there is room above it', () => {
    expect(toolbarTop({ top: 100, bottom: 140 }, 800)).toBe(
      100 - TOOLBAR_HEIGHT - TOOLBAR_GAP,
    );
    expect(toolbarTop({ top: 42, bottom: 80 }, 800)).toBe(0);
  });

  it('puts it under a block at the top of the page, so it covers none of it', () => {
    expect(toolbarTop({ top: 30, bottom: 70 }, 800)).toBe(70 + TOOLBAR_GAP);
  });

  it('puts it inside the top of a block at the top of the page that reaches out of view', () => {
    expect(toolbarTop({ top: 30, bottom: 790 }, 800)).toBe(30 + TOOLBAR_GAP);
  });
});

describe('toolbarLeft', () => {
  it('lines the toolbar up with the selection frame', () => {
    expect(toolbarLeft(200)).toBe(200 - FRAME_OUTSET);
  });

  it('keeps it inside the canvas for a block at its left edge', () => {
    expect(toolbarLeft(0)).toBe(0);
  });
});
