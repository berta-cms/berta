import { addButtonX, BlockGap, gapAt, ListedBlock } from './block-gap';

describe('gapAt', () => {
  // Three blocks of a list, 100px wide, with 16px between them, the second wider
  const blocks: ListedBlock[] = [
    { id: 'a', rect: { top: 100, bottom: 150, left: 50, right: 150 } },
    { id: 'b', rect: { top: 166, bottom: 200, left: 0, right: 200 } },
    { id: 'c', rect: { top: 216, bottom: 300, left: 50, right: 150 } },
  ];

  it('finds the gap between two blocks, across both, its line halfway', () => {
    expect(gapAt(100, 158, blocks)).toEqual({
      place: { beforeId: 'b' },
      y: 158,
      left: 0,
      right: 200,
    });
    expect(gapAt(100, 210, blocks)?.place).toEqual({ beforeId: 'c' });
  });

  it('reaches a few pixels into the blocks around a gap', () => {
    expect(gapAt(100, 145, blocks)?.place).toEqual({ beforeId: 'b' });
    expect(gapAt(100, 170, blocks)?.place).toEqual({ beforeId: 'b' });
  });

  it('finds the gap above the first block', () => {
    expect(gapAt(100, 90, blocks)).toEqual({
      place: { beforeId: 'a' },
      y: 92,
      left: 50,
      right: 150,
    });
  });

  it('finds the gap below the last block', () => {
    expect(gapAt(100, 310, blocks)).toEqual({
      place: { afterId: 'c' },
      y: 308,
      left: 50,
      right: 150,
    });
    expect(gapAt(100, 297, blocks)?.place).toEqual({ afterId: 'c' });
  });

  it('finds no gap inside a block, far above the first, far below the last or beside the blocks', () => {
    expect(gapAt(100, 125, blocks)).toBeNull();
    expect(gapAt(100, 70, blocks)).toBeNull();
    expect(gapAt(100, 330, blocks)).toBeNull();
    expect(gapAt(250, 158, blocks)).toBeNull();
  });

  it('finds no gap in an empty list', () => {
    expect(gapAt(100, 100, [])).toBeNull();
  });
});

describe('addButtonX', () => {
  const gap: BlockGap = {
    place: { beforeId: 'b' },
    y: 100,
    left: 0,
    right: 600,
  };

  it('puts the + in the middle of the line', () => {
    expect(addButtonX(gap, null)).toBe(300);
  });

  it('keeps it in the middle beside a toolbar that does not cover it', () => {
    expect(addButtonX(gap, { top: 80, bottom: 116, left: 0, right: 200 })).toBe(
      300,
    );
    expect(addButtonX(gap, { top: 20, bottom: 56, left: 0, right: 500 })).toBe(
      300,
    );
  });

  it('puts it right after a toolbar that covers the middle', () => {
    expect(addButtonX(gap, { top: 80, bottom: 116, left: 0, right: 420 })).toBe(
      440,
    );
  });

  it('leaves it out when there is no room after the toolbar', () => {
    expect(
      addButtonX(gap, { top: 80, bottom: 116, left: 0, right: 590 }),
    ).toBeNull();
  });
});
