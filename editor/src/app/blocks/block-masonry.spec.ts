import { placeMasonry } from './block-masonry';

describe('placeMasonry', () => {
  let items: HTMLElement;

  /** A masonry's files of these heights, in its columns with 10px between them */
  const masonry = (columns: number, heights: number[]) => {
    items = document.createElement('div');
    items.style.setProperty('--bb-gallery-columns', `${columns}`);
    items.style.columnGap = '10px';

    for (const height of heights) {
      const file = document.createElement('figure');

      file.style.height = `${height}px`;
      file.style.margin = '0';
      items.appendChild(file);
    }
    document.body.appendChild(items);
    placeMasonry(items);

    return Array.from(items.children).map((file) => [
      (file as HTMLElement).style.getPropertyValue(
        '--bb-gallery-masonry-column',
      ),
      (file as HTMLElement).style.getPropertyValue('--bb-gallery-masonry-top'),
    ]);
  };

  afterEach(() => items.remove());

  it('places each file at the top of the column that is shortest so far, the first one when columns are as tall', () => {
    expect(masonry(3, [100, 50, 80, 30, 40, 60])).toEqual([
      ['0', '0px'],
      ['1', '0px'],
      ['2', '0px'],
      // The second column ends first, at 60px with the space under its file
      ['1', '60px'],
      ['2', '90px'],
      ['1', '100px'],
    ]);
    expect(items.style.getPropertyValue('--bb-gallery-masonry-height')).toBe(
      '160px',
    );
    expect(items.classList).toContain('bb-gallery-placed');
  });

  it('fills rows from the left when files are as tall', () => {
    expect(masonry(2, [40, 40, 40]).map(([column]) => column)).toEqual([
      '0',
      '1',
      '0',
    ]);
  });

  it('places files again as their heights change', () => {
    masonry(2, [40, 40, 40]);
    (items.children[0] as HTMLElement).style.height = '100px';

    placeMasonry(items);

    expect(
      (items.children[2] as HTMLElement).style.getPropertyValue(
        '--bb-gallery-masonry-column',
      ),
    ).toBe('1');
  });

  it('makes no room for a masonry without files', () => {
    masonry(3, []);

    expect(items.style.getPropertyValue('--bb-gallery-masonry-height')).toBe(
      '0px',
    );
  });
});
