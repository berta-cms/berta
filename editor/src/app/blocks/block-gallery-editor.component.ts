import { CdkDragDrop, DragDropModule } from '@angular/cdk/drag-drop';
import { Component, computed, inject } from '@angular/core';
import { Store } from '@ngxs/store';

import { SiteSectionsState } from '../sites/sections/sections-state/site-sections.state';
import { SitesSharedModule } from '../sites/shared/sites-shared.module';
import {
  GALLERY_ALLOWED_FILE_TYPES,
  GalleryItem,
  moveGalleryItem,
  removeGalleryItem,
} from './block-gallery';
import { BlockGalleryEditorService } from './block-gallery-editor.service';
import { BlockGalleryUploadService } from './block-gallery-upload.service';
import { subsectionsOf } from './block-site';
import { blockMediaUrl } from './block-view';
import { SitesState } from '../sites/sites-state/sites.state';

/**
 * The files of a gallery block, over the canvas, as the gallery editor of entries shows them: drag them into order,
 * remove them, add more, and click one to change its settings in the block inspector beside them. Each change is one
 * the canvas can undo.
 */
@Component({
  selector: 'berta-block-gallery-editor',
  template: `
    <div class="content">
      <div class="header">
        <h3>Gallery editor / {{ location() }}</h3>
        <button class="close" title="Close" (click)="close()">&#10006;</button>
      </div>
      @if (editor.items(); as items) {
        <div
          class="entry-gallery-items"
          cdkDropList
          cdkDropListOrientation="mixed"
          (cdkDropListDropped)="onDrop($event)"
        >
          <!-- A video whose poster changes is made again: one that loses its poster otherwise shows nothing, not its first frame -->
          @for (item of items; track item.src + ' ' + item.poster) {
            <div
              class="entry-gallery-item"
              cdkDrag
              [class.selected]="item.src === editor.selectedItem()?.src"
              (click)="editor.selectedSrc.set(item.src)"
            >
              @if (item.type === 'video') {
                <div class="media video">
                  <video
                    [attr.poster]="item.poster ? mediaUrl(item.poster) : null"
                    [src]="mediaUrl(item.src)"
                    preload="metadata"
                    muted
                  ></video>
                </div>
              } @else {
                <div class="media image">
                  <img
                    [src]="mediaUrl(item.src)"
                    alt=""
                    loading="lazy"
                    draggable="false"
                  />
                </div>
              }
              <button
                type="button"
                title="move"
                class="action reorder"
                cdkDragHandle
              >
                <bt-icon-move></bt-icon-move>
              </button>
              <button
                type="button"
                title="delete"
                class="action delete"
                (click)="remove($event, item)"
              >
                <bt-icon-delete></bt-icon-delete>
              </button>
            </div>
          }
          <berta-files-input
            [accept]="allowedFileTypes"
            [label]="isUploading() ? 'uploading…' : 'add items'"
            [errors]="uploadErrors()"
            (update)="addFiles($event)"
          ></berta-files-input>
        </div>
      }
    </div>
  `,
  // Standalone, not declared in BlocksModule, whose drag directive takes every cdkDrag there for a block of the canvas
  imports: [DragDropModule, SitesSharedModule],
})
export class BlockGalleryEditorComponent {
  private store = inject(Store);
  private uploads = inject(BlockGalleryUploadService);
  readonly editor = inject(BlockGalleryEditorService);

  readonly allowedFileTypes = GALLERY_ALLOWED_FILE_TYPES;

  private readonly sections = this.store.selectSignal(
    SiteSectionsState.getCurrentSiteSections,
  );
  private readonly site = this.store.selectSignal(SitesState.getCurrentSite);

  /** Where the gallery is: the section, its subsection, the header or the footer */
  readonly location = computed(() => {
    const doc = this.editor.edited()?.doc;

    if (!doc) {
      return '';
    }

    if ('area' in doc) {
      return doc.area === 'header' ? 'Header' : 'Footer';
    }

    const section = this.sections().find((other) => other.name === doc.section);
    const subsection = subsectionsOf(section).find(
      (other) => other.name === doc.subsection,
    );
    const title = section?.title || 'Untitled';

    return doc.subsection
      ? `${title} / ${subsection?.title || 'Untitled'}`
      : title;
  });

  readonly isUploading = computed(() => {
    const edited = this.editor.edited();

    return (
      !!edited &&
      this.uploads
        .uploading()
        .includes(this.uploads.galleryKey(edited.doc, edited.blockId))
    );
  });

  readonly uploadErrors = computed(() => {
    const edited = this.editor.edited();

    return edited
      ? (this.uploads.errors()[
          this.uploads.galleryKey(edited.doc, edited.blockId)
        ] ?? [])
      : [];
  });

  mediaUrl(fileName: string): string {
    return blockMediaUrl(this.site()?.mediaUrl ?? '', fileName);
  }

  close() {
    this.editor.close();
  }

  addFiles(files: File[]) {
    const edited = this.editor.edited();

    if (edited) {
      this.uploads.addFiles(edited.doc, edited.blockId, [...files]);
    }
  }

  onDrop(event: CdkDragDrop<unknown>) {
    this.editor.change((items) =>
      moveGalleryItem(items, event.previousIndex, event.currentIndex),
    );
  }

  remove(event: Event, item: GalleryItem) {
    event.stopPropagation();

    if (this.editor.selectedSrc() === item.src) {
      this.editor.selectedSrc.set(null);
    }

    this.editor.change((items) => removeGalleryItem(items, item.src));
  }
}
