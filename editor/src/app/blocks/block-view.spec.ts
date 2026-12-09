import { placeBlockViews, toBlockViews } from './block-view';

const MEDIA_URL = '/storage/media';

describe('toBlockViews', () => {
  it('gives each block the classes of its type and alignment', () => {
    const [heading, image, columns] = toBlockViews(
      [
        { id: 'h', type: 'core/heading' },
        { id: 'i', type: 'core/image', attrs: { align: 'wide' } },
        { id: 'c', type: 'core/columns', attrs: { align: 'full' } },
      ],
      MEDIA_URL,
    );

    expect(heading.classes).toBe('bb bb-heading');
    expect(image.classes).toBe('bb bb-image bb-align-wide');
    expect(columns.classes).toBe('bb bb-columns bb-align-full');
  });

  it('gives a video the class of its aspect ratio, and none for an unknown ratio', () => {
    const [vertical, unknown] = toBlockViews(
      [
        { id: 'v1', type: 'core/video', attrs: { ratio: '9-16' } },
        { id: 'v2', type: 'core/video', attrs: { ratio: '16-10' } },
      ],
      MEDIA_URL,
    );

    expect(vertical.classes).toBe('bb bb-video bb-ratio-9-16');
    expect(unknown.classes).toBe('bb bb-video');
  });

  it('ignores an unknown alignment', () => {
    const [block] = toBlockViews(
      [{ id: 'p', type: 'core/text', attrs: { align: 'center' } }],
      MEDIA_URL,
    );

    expect(block.classes).toBe('bb bb-text');
  });

  it('leaves out blocks of an unknown type, as the site does', () => {
    const views = toBlockViews(
      [
        { id: 'a', type: 'plugin/heading' },
        { id: 'b', type: 'core/../heading' },
        { id: 'c', type: 'core/Heading' },
        { id: 'd', type: 'core/text' },
      ],
      MEDIA_URL,
    );

    expect(views.map((view) => view.id)).toEqual(['d']);
  });

  it('shows heading levels 1 to 6 and level 2 for any other level', () => {
    const levels = toBlockViews(
      [1, 6, 0, 7, 2.5, '3'].map((level, index) => ({
        id: `h${index}`,
        type: 'core/heading',
        attrs: { level },
      })),
      MEDIA_URL,
    ).map((view) => view.level);

    expect(levels).toEqual([1, 6, 2, 2, 2, 2]);
  });

  it('shows the safe link of a button, and whether it opens in a new window', () => {
    const views = toBlockViews(
      [
        {
          id: 'a',
          type: 'core/button',
          attrs: { text: 'Go', url: '/contact/', newWindow: 'yes' },
        },
        { id: 'b', type: 'core/button', attrs: { url: 'javascript:alert(1)' } },
        { id: 'c', type: 'core/button', attrs: { newWindow: 'no' } },
      ],
      MEDIA_URL,
    );

    expect(views.map((view) => [view.text, view.link, view.newWindow])).toEqual(
      [
        ['Go', '/contact/', true],
        ['', null, false],
        ['', null, false],
      ],
    );
  });

  it('shows the video of a video block, with its caption', () => {
    const [video, other, empty] = toBlockViews(
      [
        {
          id: 'a',
          type: 'core/video',
          attrs: { url: 'youtu.be/dQw4w9WgXcQ', caption: 'Song' },
        },
        { id: 'b', type: 'core/video', attrs: { url: 'example.com' } },
        { id: 'c', type: 'core/video' },
      ],
      MEDIA_URL,
    );

    expect(video.video?.src).toBe(
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    );
    expect(video.caption).toBe('Song');
    expect([other.video, other.url]).toEqual([null, 'example.com']);
    expect([empty.video, empty.url]).toEqual([null, '']);
  });

  it('shows spacers of their size, large for any other', () => {
    const sizes = toBlockViews(
      ['s', 'xl', undefined, 'huge'].map((size, index) => ({
        id: `s${index}`,
        type: 'core/spacer',
        attrs: size === undefined ? {} : { size },
      })),
      MEDIA_URL,
    ).map((view) => view.size);

    expect(sizes).toEqual(['s', 'xl', 'l', 'l']);
  });

  it('shows an image from the block media folder', () => {
    const [block] = toBlockViews(
      [
        {
          id: 'i',
          type: 'core/image',
          attrs: {
            src: 'coral reef#1.jpg',
            width: 800,
            height: 600,
            alt: 'Reef',
            caption: 'Coral',
          },
        },
      ],
      MEDIA_URL,
    );

    expect(block.image).toEqual({
      src: '/storage/media/~blocks/coral%20reef%231.jpg',
      width: 800,
      height: 600,
      alt: 'Reef',
      caption: 'Coral',
    });
  });

  it('leaves out the image size unless both width and height are whole numbers', () => {
    const [block] = toBlockViews(
      [
        {
          id: 'i',
          type: 'core/image',
          attrs: { src: 'a.jpg', width: 800, height: '600' },
        },
      ],
      MEDIA_URL,
    );

    expect(block.image?.width).toBeNull();
    expect(block.image?.height).toBeNull();
  });

  it('shows no image for a file name with a path or a leading dot', () => {
    const images = toBlockViews(
      ['../a.jpg', 'dir/a.jpg', 'dir\\a.jpg', '.htaccess', '', 5].map(
        (src, index) => ({
          id: `i${index}`,
          type: 'core/image',
          attrs: { src },
        }),
      ),
      MEDIA_URL,
    ).map((view) => view.image);

    expect(images).toEqual([null, null, null, null, null, null]);
  });

  it('shows the children of a block', () => {
    const [columns] = toBlockViews(
      [
        {
          id: 'c',
          type: 'core/columns',
          children: [
            {
              id: 'c1',
              type: 'core/column',
              children: [
                { id: 'p', type: 'core/text', attrs: { text: 'Hi' } },
                { id: 'x', type: 'acme/thing' },
              ],
            },
          ],
        },
      ],
      MEDIA_URL,
    );

    const [column] = columns.children;

    expect(column.classes).toBe('bb bb-column');
    expect(column.children.map((child) => child.text)).toEqual(['Hi']);
  });
});

describe('placeBlockViews', () => {
  it('places each block, inside other blocks too, under the block that holds it', () => {
    const placed = placeBlockViews(
      toBlockViews(
        [
          { id: 'h', type: 'core/heading' },
          {
            id: 'cols',
            type: 'core/columns',
            children: [
              {
                id: 'c1',
                type: 'core/column',
                children: [{ id: 't', type: 'core/text' }],
              },
            ],
          },
        ],
        MEDIA_URL,
      ),
    );

    expect(
      [...placed].map(([id, { block, parentId }]) => [
        id,
        block.name,
        parentId,
      ]),
    ).toEqual([
      ['h', 'heading', null],
      ['cols', 'columns', null],
      ['c1', 'column', 'cols'],
      ['t', 'text', 'c1'],
    ]);
  });
});
