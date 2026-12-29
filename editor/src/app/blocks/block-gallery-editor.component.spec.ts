import { CdkDragDrop } from '@angular/cdk/drag-drop';
import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Store } from '@ngxs/store';

import { SiteSectionsState } from '../sites/sections/sections-state/site-sections.state';
import { SitesState } from '../sites/sites-state/sites.state';
import { GalleryItem } from './block-gallery';
import { BlockGalleryEditorComponent } from './block-gallery-editor.component';
import {
  BlockGalleryEditorService,
  EditedGallery,
} from './block-gallery-editor.service';
import { BlockGalleryUploadService } from './block-gallery-upload.service';
import { BlockDocRef } from './blocks-state/blocks-state.model';

const PRINTS: BlockDocRef = {
  site: '',
  section: 'works',
  subsection: 'prints',
};

const ITEMS: GalleryItem[] = [
  { src: 'a.jpg', width: 1, height: 1 },
  { src: 'b.mp4', type: 'video' },
  { src: 'c.jpg', width: 1, height: 1 },
];

describe('BlockGalleryEditorComponent', () => {
  let edited: ReturnType<typeof signal<EditedGallery | null>>;
  let selectedSrc: ReturnType<typeof signal<string | null>>;
  let changed: GalleryItem[] | null;
  let close: jasmine.Spy;
  let addFiles: jasmine.Spy;
  let component: BlockGalleryEditorComponent;

  beforeEach(() => {
    edited = signal<EditedGallery | null>({ doc: PRINTS, blockId: 'g' });
    selectedSrc = signal<string | null>(null);
    changed = null;
    close = jasmine.createSpy('close');
    addFiles = jasmine.createSpy('addFiles');

    TestBed.configureTestingModule({
      providers: [
        {
          provide: Store,
          useValue: {
            selectSignal: (selector: unknown) =>
              selector === SitesState.getCurrentSite
                ? signal({ mediaUrl: '/storage/media' })
                : selector === SiteSectionsState.getCurrentSiteSections
                  ? signal([
                      {
                        name: 'works',
                        title: 'Works',
                        subsections: {
                          subsection: [{ name: 'prints', title: '' }],
                        },
                      },
                    ])
                  : signal(undefined),
          },
        },
        {
          provide: BlockGalleryEditorService,
          useValue: {
            edited,
            selectedSrc,
            items: computed(() => ITEMS),
            close,
            change: (change: (items: GalleryItem[]) => GalleryItem[]) =>
              (changed = change(ITEMS)),
          },
        },
        {
          provide: BlockGalleryUploadService,
          useValue: {
            uploading: signal(['g']),
            errors: signal({ g: ['x.txt: Not a file it takes.'] }),
            galleryKey: (_ref: BlockDocRef, blockId: string) => blockId,
            addFiles,
          },
        },
      ],
    });
    component = TestBed.runInInjectionContext(
      () => new BlockGalleryEditorComponent(),
    );
  });

  it('names where the gallery is, and gives its files addresses', () => {
    expect(component.location()).toBe('Works / Untitled');

    edited.set({ doc: { site: '', area: 'footer' }, blockId: 'g' });
    expect(component.location()).toBe('Footer');

    expect(component.mediaUrl('a b.jpg')).toBe(
      '/storage/media/~blocks/a%20b.jpg',
    );
  });

  it("shows the gallery's uploads and why files were refused", () => {
    expect(component.isUploading()).toBeTrue();
    expect(component.uploadErrors()).toEqual(['x.txt: Not a file it takes.']);
  });

  it('adds the chosen files to the gallery', () => {
    const file = new File(['x'], 'd.jpg');

    component.addFiles([file]);

    expect(addFiles).toHaveBeenCalledOnceWith(PRINTS, 'g', [file]);
  });

  it('moves a dragged file to where it was dropped', () => {
    component.onDrop({
      previousIndex: 0,
      currentIndex: 2,
    } as CdkDragDrop<unknown>);

    expect(changed!.map((item) => item.src)).toEqual([
      'b.mp4',
      'c.jpg',
      'a.jpg',
    ]);
  });

  it('removes a file, and selects the first file when it was the selected one', () => {
    const click = new MouseEvent('click');

    selectedSrc.set('b.mp4');
    spyOn(click, 'stopPropagation');
    component.remove(click, ITEMS[0]);

    expect(click.stopPropagation).toHaveBeenCalled();
    expect(changed!.map((item) => item.src)).toEqual(['b.mp4', 'c.jpg']);
    expect(selectedSrc()).toBe('b.mp4');

    component.remove(click, ITEMS[1]);
    expect(selectedSrc()).toBeNull();
  });

  it('closes', () => {
    component.close();

    expect(close).toHaveBeenCalled();
  });
});
