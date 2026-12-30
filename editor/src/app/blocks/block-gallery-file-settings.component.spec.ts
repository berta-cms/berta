import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { GalleryItem } from './block-gallery';
import {
  BlockGalleryEditorService,
  EditedGallery,
} from './block-gallery-editor.service';
import { BlockGalleryFileSettingsComponent } from './block-gallery-file-settings.component';
import { BlockGalleryUploadService } from './block-gallery-upload.service';
import { BlockDocRef } from './blocks-state/blocks-state.model';

const PRINTS: BlockDocRef = {
  site: '',
  section: 'works',
  subsection: 'prints',
};

const ITEMS: GalleryItem[] = [
  { src: 'a.jpg', width: 1, height: 1, caption: '<p>A</p>' },
  { src: 'b.mp4', type: 'video', poster: 'p.jpg' },
];

describe('BlockGalleryFileSettingsComponent', () => {
  let edited: ReturnType<typeof signal<EditedGallery | null>>;
  let selected: ReturnType<typeof signal<GalleryItem | null>>;
  let changed: GalleryItem[] | null;
  let changedGallery: EditedGallery | null;
  let setPoster: jasmine.Spy;
  let component: BlockGalleryFileSettingsComponent;

  const shown = () => component.shownFiles()[0];

  beforeEach(() => {
    edited = signal<EditedGallery | null>({ doc: PRINTS, blockId: 'g' });
    selected = signal<GalleryItem | null>(ITEMS[0]);
    changed = null;
    changedGallery = null;
    setPoster = jasmine.createSpy('setPoster');

    TestBed.configureTestingModule({
      providers: [
        {
          provide: BlockGalleryEditorService,
          useValue: {
            edited,
            selectedItem: computed(() => selected()),
            change: (
              change: (items: GalleryItem[]) => GalleryItem[],
              gallery: EditedGallery,
            ) => {
              changed = change(ITEMS);
              changedGallery = gallery;
            },
          },
        },
        {
          provide: BlockGalleryUploadService,
          useValue: {
            galleryKey: (_ref: BlockDocRef, blockId: string) => blockId,
            setPoster,
          },
        },
      ],
    });
    component = TestBed.runInInjectionContext(
      () => new BlockGalleryFileSettingsComponent(),
    );
  });

  it('shows the selected file, keyed by its gallery and itself, so each file gets its own fields', () => {
    expect(component.shownFiles()).toEqual([
      {
        key: 'g/a.jpg',
        gallery: { doc: PRINTS, blockId: 'g' },
        item: ITEMS[0],
      },
    ]);

    selected.set(ITEMS[1]);
    expect(shown().key).toBe('g/b.mp4');

    edited.set({ doc: PRINTS, blockId: 'h' });
    expect(shown().key).toBe('h/b.mp4');

    selected.set(null);
    expect(component.shownFiles()).toEqual([]);
  });

  it('changes the caption of its own file in its own gallery, also once another file shows', () => {
    const first = shown();

    selected.set(ITEMS[1]);
    edited.set(null);
    component.updateCaption(first, '<p>Reef</p>');

    expect(changedGallery).toEqual({ doc: PRINTS, blockId: 'g' });
    expect(changed![0]).toEqual({
      src: 'a.jpg',
      width: 1,
      height: 1,
      caption: '<p>Reef</p>',
    });
    expect(changed![1]).toEqual(ITEMS[1]);

    component.updateCaption(first, '');
    expect(changed![0]).toEqual({ src: 'a.jpg', width: 1, height: 1 });
  });

  it("turns a video's autoplay on and off", () => {
    selected.set(ITEMS[1]);

    component.updateAutoplay(shown(), { field: 'autoplay', value: '1' });
    expect(changed![1]).toEqual({
      src: 'b.mp4',
      type: 'video',
      poster: 'p.jpg',
      autoplay: true,
    });

    component.updateAutoplay(shown(), { field: 'autoplay', value: '0' });
    expect(changed![1]).toEqual({
      src: 'b.mp4',
      type: 'video',
      poster: 'p.jpg',
    });
  });

  it("uploads a video's chosen poster, and removes it", () => {
    const poster = new File(['x'], 'poster.jpg');

    selected.set(ITEMS[1]);
    component.updatePoster(shown(), { field: 'poster', value: poster });
    expect(setPoster).toHaveBeenCalledOnceWith(PRINTS, 'g', 'b.mp4', poster);
    expect(changed).toBeNull();

    component.updatePoster(shown(), { field: 'poster', value: '' });
    expect(changed![1]).toEqual({ src: 'b.mp4', type: 'video' });
  });
});
