import { BlockSite } from './block-site';
import { placeBlockViews, toBlockViews } from './block-view';

const MEDIA_URL = '/storage/media';
const SITE: BlockSite = {
  mediaUrl: MEDIA_URL,
  title: 'Studio',
  homeLink: '/',
  menu: [
    {
      title: 'Works',
      href: '/',
      section: 'works',
      target: null,
      current: true,
    },
  ],
  titleHidden: false,
  menuHidden: false,
  submenu: [
    {
      title: 'Prints',
      href: '/works/prints/',
      subsection: 'prints',
      current: true,
    },
  ],
  currentSubsection: 'prints',
};

describe('toBlockViews', () => {
  it('gives each block the classes of its type and alignment', () => {
    const [heading, image, columns] = toBlockViews(
      [
        { id: 'h', type: 'core/heading' },
        { id: 'i', type: 'core/image', attrs: { align: 'wide' } },
        { id: 'c', type: 'core/columns', attrs: { align: 'full' } },
      ],
      SITE,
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
      SITE,
    );

    expect(vertical.classes).toBe('bb bb-video bb-ratio-9-16');
    expect(unknown.classes).toBe('bb bb-video');
  });

  it('gives a group set to a row the classes of how it places its blocks, as the site does', () => {
    const groups = toBlockViews(
      [
        { layout: 'row' },
        { layout: 'row', justify: 'space-between', verticalAlignment: 'top' },
        {
          align: 'wide',
          layout: 'row',
          justify: 'center',
          verticalAlignment: 'bottom',
        },
        { justify: 'right', verticalAlignment: 'top' },
        { layout: 'row', justify: 'start', verticalAlignment: 'middle' },
      ].map((attrs, index) => ({
        id: `g${index}`,
        type: 'core/group',
        attrs,
        children: [],
      })),
      SITE,
    );

    expect(groups.map((group) => [group.classes, group.isRow])).toEqual([
      ['bb bb-group bb-row', true],
      ['bb bb-group bb-row bb-justify-space-between bb-valign-top', true],
      [
        'bb bb-group bb-align-wide bb-row bb-justify-center bb-valign-bottom',
        true,
      ],
      ['bb bb-group', false],
      ['bb bb-group bb-row', true],
    ]);
  });

  it("shows the site's heading in a site title, linked to the site's front, and the site's sections in a menu", () => {
    const [title, menu, heading] = toBlockViews(
      [
        { id: 't', type: 'core/site-title' },
        { id: 'm', type: 'core/menu' },
        { id: 'h', type: 'core/heading', attrs: { text: 'About' } },
      ],
      SITE,
    );

    expect([title.text, title.link]).toEqual(['Studio', '/']);
    expect(menu.menu).toEqual(SITE.menu);
    expect(menu.submenu).toEqual(SITE.submenu);
    expect(menu.isSubsectionShown).toBeTrue();
    expect(heading.menu).toEqual([]);
    expect(heading.submenu).toEqual([]);
  });

  it('gives a menu the class of when it folds behind its button, as the site does', () => {
    const menus = toBlockViews(
      [{}, { fold: 'always' }, { fold: 'never' }, { fold: 'sometimes' }].map(
        (attrs, i) => ({ id: `m${i}`, type: 'core/menu', attrs }),
      ),
      SITE,
    );

    expect(menus.map((menu) => menu.classes)).toEqual([
      'bb bb-menu bb-menu-auto',
      'bb bb-menu bb-menu-fold-always',
      'bb bb-menu bb-menu-fold-never',
      'bb bb-menu bb-menu-auto',
    ]);
  });

  it('tells which site title and menu the navigation settings hide on this section', () => {
    const blocks = [
      { id: 't', type: 'core/site-title' },
      { id: 'm', type: 'core/menu' },
    ];
    const shown = toBlockViews(blocks, SITE);
    const titleHidden = toBlockViews(blocks, { ...SITE, titleHidden: true });
    const menuHidden = toBlockViews(blocks, { ...SITE, menuHidden: true });

    expect(shown.map((view) => view.hiddenHere)).toEqual([false, false]);
    expect(titleHidden.map((view) => view.hiddenHere)).toEqual([true, false]);
    expect(menuHidden.map((view) => view.hiddenHere)).toEqual([false, true]);
  });

  it('ignores an unknown alignment', () => {
    const [block] = toBlockViews(
      [{ id: 'p', type: 'core/text', attrs: { align: 'center' } }],
      SITE,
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
      SITE,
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
      SITE,
    ).map((view) => view.level);

    expect(levels).toEqual([1, 6, 2, 2, 2, 2]);
  });

  it('shows the safe link of a button or an image, and whether it opens in a new window', () => {
    const views = toBlockViews(
      [
        {
          id: 'a',
          type: 'core/button',
          attrs: { text: 'Go', url: '/contact/', newWindow: 'yes' },
        },
        { id: 'b', type: 'core/button', attrs: { url: 'javascript:alert(1)' } },
        { id: 'c', type: 'core/button', attrs: { newWindow: 'no' } },
        {
          id: 'd',
          type: 'core/image',
          attrs: { src: 'a.jpg', url: 'https://example.com', newWindow: 'yes' },
        },
        {
          id: 'e',
          type: 'core/image',
          attrs: { src: 'a.jpg', url: '/works/' },
        },
      ],
      SITE,
    );

    expect(views.map((view) => [view.text, view.link, view.newWindow])).toEqual(
      [
        ['Go', '/contact/', true],
        ['', null, false],
        ['', null, false],
        ['', 'https://example.com', true],
        ['', '/works/', false],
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
      SITE,
    );

    expect(video.video?.src).toBe(
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    );
    expect(video.caption).toBe('Song');
    expect([other.video, other.url]).toEqual([null, 'example.com']);
    expect([empty.video, empty.url]).toEqual([null, '']);
  });

  it("plays a video block's uploaded file with its poster, as the site does, rather than the video at its address", () => {
    const [file, plain, outside] = toBlockViews(
      [
        {
          id: 'a',
          type: 'core/video',
          attrs: {
            src: 'film.mp4',
            width: 1280,
            height: 720,
            poster: 'still.jpg',
            autoplay: 'yes',
            loop: 'yes',
            url: 'https://vimeo.com/76979871',
            ratio: '4-3',
          },
        },
        {
          id: 'b',
          type: 'core/video',
          attrs: { src: 'clip.mp4', poster: '../still.jpg' },
        },
        {
          id: 'c',
          type: 'core/video',
          attrs: {
            src: '../film.mp4',
            url: 'https://vimeo.com/76979871',
            ratio: '4-3',
          },
        },
      ],
      SITE,
    );

    expect(file.videoFile).toEqual({
      src: '/storage/media/~blocks/film.mp4',
      width: 1280,
      height: 720,
      poster: '/storage/media/~blocks/still.jpg',
      autoplay: true,
      loop: true,
    });
    expect([file.video, file.classes]).toEqual([null, 'bb bb-video']);
    expect(plain.videoFile).toEqual({
      src: '/storage/media/~blocks/clip.mp4',
      width: null,
      height: null,
      poster: null,
      autoplay: false,
      loop: false,
    });
    expect(outside.videoFile).toBeNull();
    expect(outside.video?.src).toBe('https://player.vimeo.com/video/76979871');
    expect(outside.classes).toBe('bb bb-video bb-ratio-4-3');
  });

  it('narrows an uploaded video taller than it is wide, as the site does', () => {
    const classes = toBlockViews(
      [
        [720, 1280],
        [1280, 720],
        [720, 720],
      ].map(([width, height], index) => ({
        id: `v${index}`,
        type: 'core/video',
        attrs: { src: 'film.mp4', width, height },
      })),
      SITE,
    ).map((view) => view.classes);

    expect(classes).toEqual([
      'bb bb-video bb-video-portrait',
      'bb bb-video',
      'bb bb-video',
    ]);
  });

  it('shows spacers of their size, large for any other', () => {
    const sizes = toBlockViews(
      ['s', 'xl', undefined, 'huge'].map((size, index) => ({
        id: `s${index}`,
        type: 'core/spacer',
        attrs: size === undefined ? {} : { size },
      })),
      SITE,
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
      SITE,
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
      SITE,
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
      SITE,
    ).map((view) => view.image);

    expect(images).toEqual([null, null, null, null, null, null]);
  });

  it('shows the files of a gallery from the block media folder', () => {
    const [block] = toBlockViews(
      [
        {
          id: 'g',
          type: 'core/gallery',
          attrs: {
            layout: 'grid',
            columns: 4,
            autoplay: 3,
            items: [
              {
                src: 'reef 1.jpg',
                width: 800,
                height: 600,
                caption: '<p>Coral<br>reef</p>',
              },
              {
                type: 'video',
                src: 'waves.mp4',
                poster: 'waves.jpg',
                autoplay: true,
              },
              { src: '../a.jpg' },
            ],
          },
        },
      ],
      SITE,
    );

    expect(block.classes).toBe(
      'bb bb-gallery bb-gallery-grid bb-gallery-columns-4 bb-gallery-columns-mobile-1 bb-gallery-captioned',
    );
    expect(block.gallery).toEqual({
      items: [
        {
          type: 'image',
          fileName: 'reef 1.jpg',
          src: '/storage/media/~blocks/reef%201.jpg',
          width: 800,
          height: 600,
          alt: 'Coral reef',
          caption: '<p>Coral<br>reef</p>',
          poster: null,
          autoplay: false,
        },
        {
          type: 'video',
          fileName: 'waves.mp4',
          src: '/storage/media/~blocks/waves.mp4',
          width: null,
          height: null,
          alt: '',
          caption: '',
          poster: '/storage/media/~blocks/waves.jpg',
          autoplay: true,
        },
      ],
      autoplay: 3,
      playsVideos: true,
      numbers: false,
      strip: false,
    });
  });

  it('gives a slideshow of more files image numbers when it is set to show them', () => {
    const numbers = (attrs: { [key: string]: unknown }) =>
      toBlockViews([{ id: 'g', type: 'core/gallery', attrs }], SITE)[0].gallery!
        .numbers;
    const one = [{ src: 'reef.jpg' }];
    const two = [...one, { src: 'oak.jpg' }];

    expect(numbers({ items: two })).toBeFalse();
    expect(numbers({ items: two, numbers: 'yes' })).toBeTrue();
    expect(numbers({ items: one, numbers: 'yes' })).toBeFalse();
    expect(numbers({ layout: 'grid', items: two, numbers: 'yes' })).toBeFalse();
    expect(
      numbers({ layout: 'stack', items: two, numbers: 'yes' }),
    ).toBeFalse();
    expect(numbers({ layout: 'rows', items: two, numbers: 'yes' })).toBeFalse();
  });

  it("lets a gallery's videos start by themselves in a grid, rows, a stack and a gallery of one file, not in a slideshow of more", () => {
    const playsVideos = (attrs: { [key: string]: unknown }) =>
      toBlockViews([{ id: 'g', type: 'core/gallery', attrs }], SITE)[0].gallery!
        .playsVideos;
    const one = [{ type: 'video', src: 'waves.mp4', autoplay: true }];
    const two = [...one, { src: 'reef.jpg' }];

    expect(playsVideos({ items: one })).toBeTrue();
    expect(playsVideos({ items: two })).toBeFalse();
    expect(playsVideos({ layout: 'grid', items: two })).toBeTrue();
    expect(playsVideos({ layout: 'stack', items: two })).toBeTrue();
    expect(playsVideos({ layout: 'rows', items: two })).toBeTrue();
    expect(playsVideos({ layout: 'strip', items: two })).toBeTrue();
  });

  it('marks a strip, which scrolls sideways with buttons', () => {
    const strip = (attrs: { [key: string]: unknown }) =>
      toBlockViews([{ id: 'g', type: 'core/gallery', attrs }], SITE)[0].gallery!
        .strip;

    expect(strip({ layout: 'strip' })).toBeTrue();
    expect(strip({ layout: 'rows' })).toBeFalse();
    expect(strip({})).toBeFalse();
  });

  it('gives a gallery no autoplay for none, zero or a value that is no whole number', () => {
    const autoplays = toBlockViews(
      [undefined, 0, -2, 1.5, '4'].map((autoplay, index) => ({
        id: `g${index}`,
        type: 'core/gallery',
        attrs: { autoplay },
      })),
      SITE,
    ).map((view) => view.gallery);

    expect(autoplays).toEqual(
      Array(5).fill({
        items: [],
        autoplay: null,
        playsVideos: false,
        numbers: false,
        strip: false,
      }),
    );
  });

  it("gives only a video the class of its ratio, as a grid's aspect ratio has its own", () => {
    const [video, gallery] = toBlockViews(
      [
        { id: 'v1', type: 'core/video', attrs: { ratio: '1-1' } },
        {
          id: 'g1',
          type: 'core/gallery',
          attrs: { layout: 'grid', ratio: '1-1' },
        },
      ],
      SITE,
    );

    expect(video.classes).toBe('bb bb-video bb-ratio-1-1');
    expect(gallery.classes).toBe(
      'bb bb-gallery bb-gallery-grid bb-gallery-columns-3 bb-gallery-columns-mobile-1 bb-gallery-ratio-1-1',
    );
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
      SITE,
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
        SITE,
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
