import {
  Injectable,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
} from '@angular/core';
import { Store } from '@ngxs/store';

import { GalleryItem, galleryItems } from './block-gallery';
import { BlockGalleryUploadService } from './block-gallery-upload.service';
import { BlockSelectionService } from './block-selection.service';
import { findBlock } from './block-tree';
import {
  BlockDocRef,
  BlocksStateModel,
  loadedBlockDoc,
} from './blocks-state/blocks-state.model';
import { UpdateBlockAttrsAction } from './blocks-state/blocks.actions';

/** The gallery block the gallery editor shows */
export interface EditedGallery {
  doc: BlockDocRef;
  blockId: string;
  /** The file the gallery editor shows selected when it opens */
  selectedSrc?: string;
}

/**
 * The gallery block whose files the gallery editor shows over the canvas, and the file whose settings the block
 * inspector shows beside them. The gallery editor closes when the gallery is no longer the selected block, as when
 * the canvas shows another section, and when the gallery isn't there any more, as after an undo.
 */
@Injectable({ providedIn: 'root' })
export class BlockGalleryEditorService {
  private store = inject(Store);
  private uploads = inject(BlockGalleryUploadService);
  private selection = inject(BlockSelectionService);

  readonly edited = signal<EditedGallery | null>(null);

  /**
   * The clicked file, at first the one the gallery editor was opened with. Each click tells, also one on the file
   * already selected, so the block inspector shows the file's settings when another tab was open.
   */
  readonly selectedSrc = linkedSignal(
    () => this.edited()?.selectedSrc ?? null,
    { equal: () => false },
  );

  private readonly blocks = this.store.selectSignal(
    (state) => state.blocks as BlocksStateModel | undefined,
  );

  /** The gallery's files, null when the gallery isn't there */
  readonly items = computed((): GalleryItem[] | null => {
    const edited = this.edited();

    return edited ? this.itemsOf(edited) : null;
  });

  /** The file whose settings show: the clicked one, or the first file until one is clicked or when it was removed */
  readonly selectedItem = computed(() => {
    const items = this.items();

    return (
      items?.find((item) => item.src === this.selectedSrc()) ??
      items?.[0] ??
      null
    );
  });

  constructor() {
    effect(() => {
      const edited = this.edited();
      const selected = this.selection.selected();

      if (
        edited &&
        (!this.items() ||
          !selected ||
          !this.isEdited(selected.doc, selected.blockId))
      ) {
        this.close();
      }
    });
  }

  /** Shows the files of the selected gallery block, with the given file selected */
  open(doc: BlockDocRef, blockId: string, selectedSrc?: string) {
    this.edited.set(
      selectedSrc ? { doc, blockId, selectedSrc } : { doc, blockId },
    );
  }

  close() {
    this.edited.set(null);
  }

  /** Whether the gallery editor shows the given gallery block */
  isEdited(doc: BlockDocRef, blockId: string): boolean {
    const edited = this.edited();

    return (
      !!edited &&
      this.uploads.galleryKey(doc, blockId) ===
        this.uploads.galleryKey(edited.doc, edited.blockId)
    );
  }

  /**
   * Changes a gallery's files as they are now, as one change the canvas can undo; nothing is changed when they stay
   * as they are, as when a caption is left as it was. The gallery is the one shown, or the one a setting was shown
   * for, as a caption saved when its field goes away after the gallery editor closed.
   */
  change(
    change: (items: GalleryItem[]) => GalleryItem[],
    gallery: EditedGallery | null = this.edited(),
  ) {
    const items = gallery ? this.itemsOf(gallery) : null;
    const changed = items ? change(items) : null;

    if (gallery && items && JSON.stringify(changed) !== JSON.stringify(items)) {
      this.store.dispatch(
        new UpdateBlockAttrsAction(gallery.doc, gallery.blockId, {
          items: changed,
        }),
      );
    }
  }

  private itemsOf(gallery: EditedGallery): GalleryItem[] | null {
    const blocks = this.blocks();
    const doc = blocks ? loadedBlockDoc(blocks, gallery.doc) : null;
    const block = doc ? findBlock(doc.blocks, gallery.blockId) : null;

    return block?.type === 'core/gallery' ? galleryItems(block) : null;
  }
}
