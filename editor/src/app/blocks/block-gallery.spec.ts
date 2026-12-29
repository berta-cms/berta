import {
  GalleryItem,
  addGalleryFiles,
  galleryClasses,
  galleryImageDescription,
  galleryItems,
  moveGalleryItem,
  placeSlideButtons,
  removeGalleryItem,
  slideAfter,
  updateGalleryItem,
} from './block-gallery';

const ITEMS: GalleryItem[] = [
  { src: 'a.jpg', width: 800, height: 600 },
  { src: 'b.mp4', type: 'video' },
  { src: 'c.jpg', width: 600, height: 800, caption: '<p>Coral</p>' },
];

describe('galleryItems', () => {
  it('gives the files of a gallery, without any that has no file name', () => {
    expect(
      galleryItems({
        id: 'g',
        type: 'core/gallery',
        attrs: { items: [ITEMS[0], null, 'b.jpg', { width: 5 }, ITEMS[1]] },
      }),
    ).toEqual([ITEMS[0], ITEMS[1]]);
  });

  it('gives no files for a gallery without them', () => {
    expect(galleryItems({ id: 'g', type: 'core/gallery' })).toEqual([]);
    expect(
      galleryItems({ id: 'g', type: 'core/gallery', attrs: { items: 'a' } }),
    ).toEqual([]);
    expect(galleryItems(null)).toEqual([]);
  });
});

describe('gallery file changes', () => {
  it('adds uploaded images and videos after the files', () => {
    expect(
      addGalleryFiles(ITEMS.slice(0, 1), [
        { src: 'd.jpg', width: 10, height: 20 },
        { src: 'e.mp4', type: 'video' },
      ]),
    ).toEqual([
      ITEMS[0],
      { src: 'd.jpg', width: 10, height: 20 },
      { src: 'e.mp4', type: 'video' },
    ]);
  });

  it('moves a file to another place', () => {
    expect(moveGalleryItem(ITEMS, 0, 2).map((item) => item.src)).toEqual([
      'b.mp4',
      'c.jpg',
      'a.jpg',
    ]);
    expect(moveGalleryItem(ITEMS, 2, 0).map((item) => item.src)).toEqual([
      'c.jpg',
      'a.jpg',
      'b.mp4',
    ]);
  });

  it('keeps the files as they are for a move to the same place or out of the list', () => {
    expect(moveGalleryItem(ITEMS, 1, 1)).toBe(ITEMS);
    expect(moveGalleryItem(ITEMS, 1, 3)).toBe(ITEMS);
    expect(moveGalleryItem(ITEMS, 5, 0)).toBe(ITEMS);
  });

  it('removes a file', () => {
    expect(removeGalleryItem(ITEMS, 'b.mp4')).toEqual([ITEMS[0], ITEMS[2]]);
  });

  it("changes one file's fields and leaves out the ones it doesn't have", () => {
    const [, video, image] = updateGalleryItem(
      updateGalleryItem(ITEMS, 'b.mp4', {
        poster: 'p.jpg',
        autoplay: true,
        caption: '<p>Waves</p>',
      }),
      'c.jpg',
      { caption: '' },
    );

    expect(video).toEqual({
      src: 'b.mp4',
      type: 'video',
      poster: 'p.jpg',
      autoplay: true,
      caption: '<p>Waves</p>',
    });
    expect(image).toEqual({ src: 'c.jpg', width: 600, height: 800 });

    expect(
      updateGalleryItem([video], 'b.mp4', { poster: null, autoplay: false }),
    ).toEqual([{ src: 'b.mp4', type: 'video', caption: '<p>Waves</p>' }]);
  });
});

describe('galleryClasses', () => {
  it('gives a slideshow for no layout, or a stack, hiding captions and opening images in full screen when it says so', () => {
    expect(galleryClasses({})).toEqual(['bb-gallery-slideshow']);
    expect(galleryClasses({ layout: 'stack', columns: 4 })).toEqual([
      'bb-gallery-stack',
    ]);
  });

  it('marks a grid or a stack with a caption shown, which keeps its files further apart', () => {
    const items = [{ src: 'a.jpg' }, { src: 'b.jpg', caption: '<p>Oak</p>' }];

    expect(galleryClasses({ layout: 'stack', items })).toEqual([
      'bb-gallery-stack',
      'bb-gallery-captioned',
    ]);
    expect(galleryClasses({ layout: 'grid', items })).toContain(
      'bb-gallery-captioned',
    );
    expect(galleryClasses({ items })).toEqual(['bb-gallery-slideshow']);
    expect(
      galleryClasses({ layout: 'stack', captions: 'hidden', items }),
    ).toEqual(['bb-gallery-stack', 'bb-gallery-captions-hidden']);
    expect(
      galleryClasses({ layout: 'stack', items: [{ src: 'a.jpg' }] }),
    ).toEqual(['bb-gallery-stack']);
    expect(galleryClasses({ fullscreen: 'yes', captions: 'hidden' })).toEqual([
      'bb-gallery-slideshow',
      'bb-gallery-captions-hidden',
      'bb-gallery-fullscreen',
    ]);
  });

  it('gives a grid of its columns, three and one for columns it cannot have', () => {
    expect(
      galleryClasses({
        layout: 'grid',
        columns: 5,
        columnsMobile: 2,
        captions: 'hidden',
      }),
    ).toEqual([
      'bb-gallery-grid',
      'bb-gallery-columns-5',
      'bb-gallery-columns-mobile-2',
      'bb-gallery-captions-hidden',
    ]);
    expect(
      galleryClasses({ layout: 'grid', columns: 9, columnsMobile: '2' }),
    ).toEqual([
      'bb-gallery-grid',
      'bb-gallery-columns-3',
      'bb-gallery-columns-mobile-1',
    ]);
  });

  it('gives rows the height they start from, Medium for none or one they cannot have', () => {
    expect(galleryClasses({ layout: 'rows' })).toEqual([
      'bb-gallery-rows',
      'bb-gallery-row-height-m',
    ]);
    expect(
      galleryClasses({
        layout: 'rows',
        rowHeight: 's',
        items: [{ src: 'a.jpg', caption: '<p>Oak</p>' }],
      }),
    ).toEqual([
      'bb-gallery-rows',
      'bb-gallery-row-height-s',
      'bb-gallery-captioned',
    ]);
    expect(galleryClasses({ layout: 'rows', rowHeight: 'xl' })).toEqual([
      'bb-gallery-rows',
      'bb-gallery-row-height-m',
    ]);
    expect(galleryClasses({ layout: 'grid', rowHeight: 's' })).not.toContain(
      'bb-gallery-row-height-s',
    );
  });

  it('gives a grid the aspect ratio it crops its files to, none for another layout or a ratio it cannot have', () => {
    expect(galleryClasses({ layout: 'grid', ratio: '3-4' })).toEqual([
      'bb-gallery-grid',
      'bb-gallery-columns-3',
      'bb-gallery-columns-mobile-1',
      'bb-gallery-ratio-3-4',
    ]);
    expect(galleryClasses({ layout: 'stack', ratio: '1-1' })).toEqual([
      'bb-gallery-stack',
    ]);
    expect(galleryClasses({ ratio: '1-1' })).toEqual(['bb-gallery-slideshow']);
    expect(galleryClasses({ layout: 'grid', ratio: '21-9' })).not.toContain(
      'bb-gallery-ratio-21-9',
    );
  });
});

describe('galleryImageDescription', () => {
  it("gives the caption's text, with a space where a line or paragraph ends", () => {
    expect(
      galleryImageDescription(
        '<p>Coral&nbsp;reef<br>at <strong>dawn</strong></p><p>Red Sea</p>',
      ),
    ).toBe('Coral reef at dawn Red Sea');
    expect(galleryImageDescription('')).toBe('');
  });
});

describe('slideAfter', () => {
  it('moves a slideshow to its next or previous slide, the first after the last and the last before the first', () => {
    expect(slideAfter(0, 1, 3)).toBe(1);
    expect(slideAfter(2, 1, 3)).toBe(0);
    expect(slideAfter(1, -1, 3)).toBe(0);
    expect(slideAfter(0, -1, 3)).toBe(2);
  });
});

describe('placeSlideButtons', () => {
  it("puts a slideshow's buttons at the middle of the image or video its shown slide has, leaving out its caption", () => {
    const root = document.createElement('div');

    root.innerHTML = `
      <div class="bb-gallery-slideshow swiper">
        <div class="bb-gallery-items">
          <figure class="bb-gallery-item" hidden style="margin: 0">
            <div class="bb-gallery-media" style="height: 400px"></div>
          </figure>
          <figure class="bb-gallery-item" style="margin: 0">
            <div class="bb-gallery-media" style="height: 200px"></div>
            <figcaption style="height: 100px">Oak</figcaption>
          </figure>
        </div>
      </div>
      <div class="bb-gallery-grid"><div class="bb-gallery-media"></div></div>`;
    document.body.appendChild(root);

    placeSlideButtons(root);

    expect(
      root
        .querySelector<HTMLElement>('.bb-gallery-slideshow')!
        .style.getPropertyValue('--bb-gallery-media-middle'),
    ).toBe('100px');
    expect(
      root
        .querySelector<HTMLElement>('.bb-gallery-grid')!
        .style.getPropertyValue('--bb-gallery-media-middle'),
    ).toBe('');
    root.remove();
  });
});
