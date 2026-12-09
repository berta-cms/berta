import {
  duplicateBlock,
  insertBlock,
  moveBlock,
  removeBlock,
  updateBlockAttrs,
  updateBlockStyle,
} from './block-tree';
import { Block } from './section-blocks-state/section-blocks-state.model';

/**
 * A heading and a text, then columns with a column of two blocks and an empty column
 */
function sectionBlocks(): Block[] {
  return [
    { id: 'h', type: 'core/heading' },
    { id: 'p', type: 'core/text' },
    {
      id: 'cols',
      type: 'core/columns',
      children: [
        {
          id: 'c1',
          type: 'core/column',
          children: [
            { id: 'img', type: 'core/image' },
            { id: 'txt', type: 'core/text' },
          ],
        },
        { id: 'c2', type: 'core/column', children: [] },
      ],
    },
  ];
}

/**
 * The ids of the blocks, with the ids of each block's children in brackets
 */
function ids(blocks: Block[]): string {
  return blocks
    .map(
      (block) => block.id + (block.children ? `[${ids(block.children)}]` : ''),
    )
    .join(' ');
}

describe('moveBlock', () => {
  it('moves a block before a sibling', () => {
    expect(ids(moveBlock(sectionBlocks(), 'p', null, 'h'))).toBe(
      'p h cols[c1[img txt] c2[]]',
    );
  });

  it('moves a block to the end without a sibling to go before', () => {
    expect(ids(moveBlock(sectionBlocks(), 'h', null, null))).toBe(
      'p cols[c1[img txt] c2[]] h',
    );
  });

  it('moves a block into a column', () => {
    expect(ids(moveBlock(sectionBlocks(), 'h', 'c2', null))).toBe(
      'p cols[c1[img txt] c2[h]]',
    );
  });

  it('moves a block between columns', () => {
    expect(ids(moveBlock(sectionBlocks(), 'txt', 'c2', null))).toBe(
      'h p cols[c1[img] c2[txt]]',
    );
  });

  it('moves a block out of a column', () => {
    expect(ids(moveBlock(sectionBlocks(), 'img', null, 'p'))).toBe(
      'h img p cols[c1[txt] c2[]]',
    );
  });

  it('keeps the attributes of the moved block', () => {
    const blocks: Block[] = [
      { id: 'a', type: 'core/heading', attrs: { text: 'A', level: 3 } },
      { id: 'c', type: 'core/column', children: [] },
    ];

    expect(moveBlock(blocks, 'a', 'c', null)).toEqual([
      {
        id: 'c',
        type: 'core/column',
        children: [
          { id: 'a', type: 'core/heading', attrs: { text: 'A', level: 3 } },
        ],
      },
    ]);
  });

  it('leaves the blocks it was given unchanged', () => {
    const blocks = sectionBlocks();

    moveBlock(blocks, 'txt', 'c2', null);

    expect(blocks).toEqual(sectionBlocks());
  });

  it('moves nothing into the block itself or a block inside it', () => {
    const blocks = sectionBlocks();

    expect(moveBlock(blocks, 'cols', 'cols', null)).toBe(blocks);
    expect(moveBlock(blocks, 'cols', 'c2', null)).toBe(blocks);
  });

  it('moves nothing when the block or the parent is missing', () => {
    const blocks = sectionBlocks();

    expect(moveBlock(blocks, 'missing', null, null)).toBe(blocks);
    expect(moveBlock(blocks, 'h', 'missing', null)).toBe(blocks);
  });
});

describe('updateBlockStyle', () => {
  it('sets design options of a block inside a group, keeping its other options', () => {
    const blocks: Block[] = [
      {
        id: 'g',
        type: 'core/group',
        children: [
          {
            id: 'h',
            type: 'core/heading',
            style: { color: { text: 'muted' } },
          },
        ],
      },
    ];

    expect(
      updateBlockStyle(blocks, 'h', [
        { option: ['spacing', 'padding', 'top'], value: 'l' },
        { option: ['spacing', 'padding', 'bottom'], value: 'l' },
      ]),
    ).toEqual([
      {
        id: 'g',
        type: 'core/group',
        children: [
          {
            id: 'h',
            type: 'core/heading',
            style: {
              color: { text: 'muted' },
              spacing: { padding: { top: 'l', bottom: 'l' } },
            },
          },
        ],
      },
    ]);
  });

  it('leaves out the style when its last option is removed', () => {
    expect(
      updateBlockStyle(
        [
          {
            id: 'h',
            type: 'core/heading',
            style: { color: { text: 'muted' } },
          },
        ],
        'h',
        [{ option: ['color', 'text'], value: null }],
      ),
    ).toEqual([{ id: 'h', type: 'core/heading' }]);
  });

  it('returns the blocks unchanged when the block has the value already, or is not there', () => {
    const blocks: Block[] = [
      { id: 'h', type: 'core/heading', style: { color: { text: 'muted' } } },
    ];

    const change = (option: string[], value: string | null) => [
      { option, value },
    ];

    expect(
      updateBlockStyle(blocks, 'h', change(['color', 'text'], 'muted')),
    ).toBe(blocks);
    expect(updateBlockStyle(blocks, 'h', change(['color', 'link'], null))).toBe(
      blocks,
    );
    expect(
      updateBlockStyle(blocks, 'x', change(['color', 'text'], 'accent')),
    ).toBe(blocks);
  });
});

describe('updateBlockAttrs', () => {
  it('replaces the given attributes of a block inside columns, keeping the others', () => {
    const blocks: Block[] = [
      {
        id: 'c',
        type: 'core/column',
        children: [
          { id: 'h', type: 'core/heading', attrs: { text: 'A', level: 3 } },
        ],
      },
    ];

    expect(updateBlockAttrs(blocks, 'h', { text: 'B' })).toEqual([
      {
        id: 'c',
        type: 'core/column',
        children: [
          { id: 'h', type: 'core/heading', attrs: { text: 'B', level: 3 } },
        ],
      },
    ]);
  });

  it('gives attributes to a block without any', () => {
    expect(
      updateBlockAttrs([{ id: 'p', type: 'core/text' }], 'p', {
        text: 'Hi',
      }),
    ).toEqual([{ id: 'p', type: 'core/text', attrs: { text: 'Hi' } }]);
  });

  it('removes the attributes given as null', () => {
    expect(
      updateBlockAttrs(
        [
          {
            id: 'i',
            type: 'core/image',
            attrs: { src: 'a.jpg', align: 'wide' },
          },
        ],
        'i',
        { align: null },
      ),
    ).toEqual([{ id: 'i', type: 'core/image', attrs: { src: 'a.jpg' } }]);
  });

  it('returns the blocks unchanged when the block has the attributes already', () => {
    const blocks: Block[] = [
      { id: 'h', type: 'core/heading', attrs: { text: 'A', level: 2 } },
    ];

    expect(updateBlockAttrs(blocks, 'h', { level: 2, align: null })).toBe(
      blocks,
    );
  });

  it('leaves the blocks it was given unchanged', () => {
    const blocks = sectionBlocks();

    updateBlockAttrs(blocks, 'txt', { text: 'New' });

    expect(blocks).toEqual(sectionBlocks());
  });

  it('changes nothing when the block is missing', () => {
    const blocks = sectionBlocks();

    expect(updateBlockAttrs(blocks, 'missing', { text: 'New' })).toBe(blocks);
  });
});

describe('removeBlock', () => {
  it('removes a block at the top of the section', () => {
    expect(ids(removeBlock(sectionBlocks(), 'p'))).toBe(
      'h cols[c1[img txt] c2[]]',
    );
  });

  it('removes a block from a column', () => {
    expect(ids(removeBlock(sectionBlocks(), 'img'))).toBe(
      'h p cols[c1[txt] c2[]]',
    );
  });

  it('removes the blocks a block holds with it', () => {
    expect(ids(removeBlock(sectionBlocks(), 'c1'))).toBe('h p cols[c2[]]');
  });

  it('removes a column', () => {
    expect(ids(removeBlock(sectionBlocks(), 'c2'))).toBe(
      'h p cols[c1[img txt]]',
    );
  });

  it('removes the columns block with its last column', () => {
    const blocks = removeBlock(sectionBlocks(), 'c2');

    expect(ids(removeBlock(blocks, 'c1'))).toBe('h p');
  });

  it("returns the blocks unchanged when the block isn't there", () => {
    const blocks = sectionBlocks();

    expect(removeBlock(blocks, 'missing')).toBe(blocks);
  });
});

describe('duplicateBlock', () => {
  /** Ids n1, n2… in the order they are asked for */
  const counter = () => {
    let count = 0;

    return () => `n${++count}`;
  };

  it('puts a copy right after the block', () => {
    const blocks = duplicateBlock(sectionBlocks(), 'h', 'copy', counter());

    expect(ids(blocks)).toBe('h copy p cols[c1[img txt] c2[]]');
    expect(blocks[1].type).toBe('core/heading');
  });

  it('puts a copy of a block in a column into the column', () => {
    expect(ids(duplicateBlock(sectionBlocks(), 'img', 'copy', counter()))).toBe(
      'h p cols[c1[img copy txt] c2[]]',
    );
  });

  it('copies the blocks a block holds, with new ids', () => {
    expect(ids(duplicateBlock(sectionBlocks(), 'c1', 'copy', counter()))).toBe(
      'h p cols[c1[img txt] copy[n2 n3] c2[]]',
    );
  });

  it('copies the attributes', () => {
    const blocks = [{ id: 'h', type: 'core/heading', attrs: { text: 'Hi' } }];

    expect(duplicateBlock(blocks, 'h', 'copy')[1].attrs).toEqual({
      text: 'Hi',
    });
  });

  it("returns the blocks unchanged when the block isn't there or the copy's id is taken", () => {
    const blocks = sectionBlocks();

    expect(duplicateBlock(blocks, 'missing', 'copy')).toBe(blocks);
    expect(duplicateBlock(blocks, 'h', 'img')).toBe(blocks);
  });
});

describe('insertBlock', () => {
  const block = { id: 'new', type: 'core/text' };

  it('adds a block at the end of the section', () => {
    expect(ids(insertBlock(sectionBlocks(), block, { parentId: null }))).toBe(
      'h p cols[c1[img txt] c2[]] new',
    );
  });

  it('adds a block right after another', () => {
    expect(ids(insertBlock(sectionBlocks(), block, { afterId: 'h' }))).toBe(
      'h new p cols[c1[img txt] c2[]]',
    );
  });

  it('adds a block after a block in a column, into the column', () => {
    expect(ids(insertBlock(sectionBlocks(), block, { afterId: 'txt' }))).toBe(
      'h p cols[c1[img txt new] c2[]]',
    );
  });

  it('adds a block at the end of a column', () => {
    expect(ids(insertBlock(sectionBlocks(), block, { parentId: 'c2' }))).toBe(
      'h p cols[c1[img txt] c2[new]]',
    );
    expect(ids(insertBlock(sectionBlocks(), block, { parentId: 'c1' }))).toBe(
      'h p cols[c1[img txt new] c2[]]',
    );
  });

  it('adds a block right before another, the first of a section or column too', () => {
    expect(ids(insertBlock(sectionBlocks(), block, { beforeId: 'h' }))).toBe(
      'new h p cols[c1[img txt] c2[]]',
    );
    expect(ids(insertBlock(sectionBlocks(), block, { beforeId: 'img' }))).toBe(
      'h p cols[c1[new img txt] c2[]]',
    );
    expect(ids(insertBlock(sectionBlocks(), block, { beforeId: 'cols' }))).toBe(
      'h p new cols[c1[img txt] c2[]]',
    );
  });

  it("returns the blocks unchanged when the block to add next to or into isn't there, holds no blocks, or the new block's id is taken", () => {
    const blocks = sectionBlocks();

    expect(insertBlock(blocks, block, { afterId: 'missing' })).toBe(blocks);
    expect(insertBlock(blocks, block, { beforeId: 'missing' })).toBe(blocks);
    expect(insertBlock(blocks, block, { parentId: 'missing' })).toBe(blocks);
    expect(insertBlock(blocks, block, { parentId: 'h' })).toBe(blocks);
    expect(
      insertBlock(blocks, { ...block, id: 'img' }, { parentId: null }),
    ).toBe(blocks);
  });
});
