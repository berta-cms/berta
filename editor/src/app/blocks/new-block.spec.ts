import { INSERTABLE_BLOCKS, newBlock } from './new-block';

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
