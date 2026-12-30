import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Store } from '@ngxs/store';

import { GalleryItem } from './block-gallery';
import { BlockGalleryEditorService } from './block-gallery-editor.service';
import { BlockGalleryUploadService } from './block-gallery-upload.service';
import { BlockSelectionService } from './block-selection.service';
import { UpdateBlockAttrsAction } from './blocks-state/blocks.actions';
import { BlockDocRef, blockDocKey } from './blocks-state/blocks-state.model';

const PRINTS: BlockDocRef = {
  site: '',
  section: 'works',
  subsection: 'prints',
};

const ITEMS: GalleryItem[] = [
  { src: 'a.jpg', width: 1, height: 1, caption: '<p>A</p>' },
  { src: 'b.mp4', type: 'video', poster: 'p.jpg' },
  { src: 'c.jpg', width: 1, height: 1 },
];

/** The blocks state with the gallery's files as given */
const blocksWith = (items: GalleryItem[] | null) => ({
  '': {
    'section:works~prints': {
      version: 1,
      rev: 1,
      undo: [],
      redo: [],
      blocks: [
        ...(items ? [{ id: 'g', type: 'core/gallery', attrs: { items } }] : []),
        { id: 'h', type: 'core/heading' },
      ],
    },
  },
});

describe('BlockGalleryEditorService', () => {
  const blocks = signal<object>(blocksWith(ITEMS));
  let dispatch: jasmine.Spy;
  let selection: BlockSelectionService;
  let editor: BlockGalleryEditorService;

  const lastItems = () =>
    (dispatch.calls.mostRecent().args[0] as UpdateBlockAttrsAction).attrs[
      'items'
    ] as GalleryItem[];

  beforeEach(() => {
    blocks.set(blocksWith(ITEMS));
    dispatch = jasmine.createSpy('dispatch');

    TestBed.configureTestingModule({
      providers: [
        {
          provide: Store,
          useValue: {
            selectSignal: (selector: (state: object) => unknown) =>
              computed(() => selector({ blocks: blocks() })),
            dispatch,
          },
        },
        {
          provide: BlockGalleryUploadService,
          useValue: {
            galleryKey: (ref: BlockDocRef, blockId: string) =>
              `${ref.site}/${blockDocKey(ref)}/${blockId}`,
          },
        },
      ],
    });
    selection = TestBed.inject(BlockSelectionService);
    editor = TestBed.inject(BlockGalleryEditorService);
    selection.selected.set({ doc: PRINTS, blockId: 'g' });
    editor.open(PRINTS, 'g');
  });

  it("gives the gallery's files, and none for a block that isn't a gallery or is gone", () => {
    expect(editor.items()!.map((item) => item.src)).toEqual([
      'a.jpg',
      'b.mp4',
      'c.jpg',
    ]);

    editor.open(PRINTS, 'h');
    expect(editor.items()).toBeNull();

    editor.open(PRINTS, 'gone');
    expect(editor.items()).toBeNull();
  });

  it('selects the file it was opened with, or else the first file, and another when one is clicked', () => {
    expect(editor.selectedItem()!.src).toBe('a.jpg');

    editor.open(PRINTS, 'g', 'b.mp4');
    expect(editor.selectedItem()!.src).toBe('b.mp4');

    editor.selectedSrc.set('c.jpg');
    expect(editor.selectedItem()!.src).toBe('c.jpg');

    // A save gives the gallery's files anew, which keeps the selection
    blocks.set(structuredClone(blocks()));
    expect(editor.selectedItem()!.src).toBe('c.jpg');

    editor.open(PRINTS, 'g');
    expect(editor.selectedItem()!.src).toBe('a.jpg');
  });

  it('selects the first file when the selected one is gone, and none in an empty gallery', () => {
    editor.selectedSrc.set('c.jpg');
    blocks.set(blocksWith([{ src: 'b.mp4', type: 'video' }, { src: 'a.jpg' }]));
    expect(editor.selectedItem()!.src).toBe('b.mp4');

    blocks.set(blocksWith([]));
    expect(editor.items()).toEqual([]);
    expect(editor.selectedItem()).toBeNull();

    blocks.set(blocksWith([{ src: 'd.jpg' }]));
    expect(editor.selectedItem()!.src).toBe('d.jpg');
  });

  it("changes the gallery's files as one change, only when they change", () => {
    editor.change((items) => items);
    editor.change((items) => [...items]);
    expect(dispatch).not.toHaveBeenCalled();

    editor.change((items) => items.slice(1));
    expect(dispatch).toHaveBeenCalledOnceWith(
      new UpdateBlockAttrsAction(PRINTS, 'g', { items: ITEMS.slice(1) }),
    );
    expect(lastItems()).toEqual(ITEMS.slice(1));
  });

  it('changes the files of the gallery it is given, also once the gallery editor closed', () => {
    editor.close();
    editor.change((items) => items.slice(2), { doc: PRINTS, blockId: 'g' });

    expect(lastItems()).toEqual(ITEMS.slice(2));

    dispatch.calls.reset();
    editor.change((items) => items.slice(2));
    editor.change((items) => items.slice(2), { doc: PRINTS, blockId: 'h' });
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('tells the gallery it shows from other blocks', () => {
    expect(editor.isEdited(PRINTS, 'g')).toBeTrue();
    expect(editor.isEdited(PRINTS, 'h')).toBeFalse();
    expect(
      editor.isEdited({ ...PRINTS, subsection: undefined }, 'g'),
    ).toBeFalse();

    editor.close();
    expect(editor.isEdited(PRINTS, 'g')).toBeFalse();
  });

  it('closes when another block or none is selected, as in another section', () => {
    TestBed.tick();
    expect(editor.edited()).not.toBeNull();

    selection.selected.set({ doc: PRINTS, blockId: 'h' });
    TestBed.tick();
    expect(editor.edited()).toBeNull();

    selection.selected.set({ doc: PRINTS, blockId: 'g' });
    editor.open(PRINTS, 'g');
    selection.selected.set(null);
    TestBed.tick();
    expect(editor.edited()).toBeNull();
  });

  it("closes when the gallery isn't there any more, as after an undo", () => {
    blocks.set(blocksWith(null));
    TestBed.tick();

    expect(editor.edited()).toBeNull();
  });
});
