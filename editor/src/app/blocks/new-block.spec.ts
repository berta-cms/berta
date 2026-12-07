import { INSERTABLE_BLOCKS, insertableBlocks, newBlock } from './new-block';

describe('newBlock', () => {
  it('makes an empty second-level heading', () => {
    expect(newBlock('heading')).toEqual({
      id: jasmine.any(String),
      type: 'core/heading',
      attrs: { text: '', level: 2 },
    });
  });

  it('makes an empty text', () => {
    expect(newBlock('text')).toEqual({
      id: jasmine.any(String),
      type: 'core/text',
      attrs: { text: '' },
    });
  });

  it('makes an image without a file', () => {
    expect(newBlock('image')).toEqual({
      id: jasmine.any(String),
      type: 'core/image',
    });
  });

  it('makes a button without text or link', () => {
    expect(newBlock('button')).toEqual({
      id: jasmine.any(String),
      type: 'core/button',
      attrs: { text: '' },
    });
  });

  it('makes a video without an address, and a separator', () => {
    expect(newBlock('video')).toEqual({
      id: jasmine.any(String),
      type: 'core/video',
    });
    expect(newBlock('separator')).toEqual({
      id: jasmine.any(String),
      type: 'core/separator',
    });
  });

  it('makes a spacer of the default size', () => {
    expect(newBlock('spacer')).toEqual({
      id: jasmine.any(String),
      type: 'core/spacer',
    });
  });

  it('makes columns with two empty columns', () => {
    const columns = newBlock('columns');

    expect(columns.type).toBe('core/columns');
    expect(columns.children?.map((column) => column.type)).toEqual([
      'core/column',
      'core/column',
    ]);
    expect(columns.children?.map((column) => column.children)).toEqual([
      [],
      [],
    ]);
  });

  it('gives each block a different id the API accepts', () => {
    const columns = newBlock('columns');
    const ids = [columns.id, ...(columns.children ?? []).map((c) => c.id)];

    expect(new Set(ids).size).toBe(3);
    ids.forEach((id) => expect(id).toMatch(/^[A-Za-z0-9_-]{1,64}$/));
  });

  it('offers columns only at the top of a section, as a column can hold no columns', () => {
    expect(
      INSERTABLE_BLOCKS.filter((block) => block.topLevelOnly).map(
        (block) => block.name,
      ),
    ).toEqual(['columns']);
  });
});

describe('insertableBlocks', () => {
  const names = (inColumn: boolean, search?: string) =>
    insertableBlocks(inColumn, search).map((block) => block.name);

  it('offers all blocks at the top of a section, and no columns in a column', () => {
    expect(names(false)).toEqual(INSERTABLE_BLOCKS.map((block) => block.name));
    expect(names(true)).not.toContain('columns');
    expect(names(true).length).toBe(INSERTABLE_BLOCKS.length - 1);
  });

  it('finds blocks by their title, then by a keyword, ignoring case and extra spaces', () => {
    expect(names(false, ' VID ')).toEqual(['video']);
    expect(names(false, 'youtube')).toEqual(['video']);
    expect(names(false, 'call  to')).toEqual(['button']);
    expect(names(false, 'line')).toEqual(['separator']);
  });

  it('puts the blocks whose title starts with the search first', () => {
    expect(names(false, 'te')).toEqual(['text']);
    expect(names(false, 's')).toEqual([
      'separator',
      'spacer',
      'columns',
      'heading',
    ]);
    expect(names(false, 'link')).toEqual(['text', 'button']);
  });

  it('finds no blocks for a search that matches none, nor columns in a column', () => {
    expect(names(false, 'gallery')).toEqual([]);
    expect(names(true, 'grid')).toEqual([]);
    expect(names(false, 'grid')).toEqual(['columns']);
  });
});
