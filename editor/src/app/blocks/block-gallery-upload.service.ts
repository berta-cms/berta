import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Store } from '@ngxs/store';
import { EMPTY, from } from 'rxjs';
import { catchError, concatMap, finalize, tap } from 'rxjs/operators';

import {
  GalleryItem,
  addGalleryFiles,
  galleryItems,
  updateGalleryItem,
} from './block-gallery';
import {
  BlockMediaUploadService,
  uploadErrorReason,
} from './block-media-upload.service';
import { findBlock } from './block-tree';
import {
  BlockDocRef,
  BlocksStateModel,
  blockDocKey,
  loadedBlockDoc,
} from './blocks-state/blocks-state.model';
import { UpdateBlockAttrsAction } from './blocks-state/blocks.actions';

/**
 * Uploads files to galleries, for the canvas and the gallery editor alike, so both show the same uploads and errors.
 * Each uploaded file is a change of the gallery that can be undone.
 */
@Injectable({ providedIn: 'root' })
export class BlockGalleryUploadService {
  private mediaUploads = inject(BlockMediaUploadService);
  private store = inject(Store);

  /** The galleries with files being uploaded, by galleryKey */
  readonly uploading = signal<string[]>([]);
  /** Why files of a gallery were refused, by galleryKey */
  readonly errors = signal<{ [key: string]: string[] }>({});

  /** Tells galleries apart across documents and sites */
  galleryKey(ref: BlockDocRef, blockId: string): string {
    return `${ref.site}/${blockDocKey(ref)}/${blockId}`;
  }

  /**
   * Uploads images and videos one after the other, in the order given, and adds each after the gallery's files once
   * it is uploaded. A refused file is left out, with the reason the API gives, and the others still go. A video keeps
   * its width and height (BlockMediaUploadService).
   */
  addFiles(ref: BlockDocRef, blockId: string, files: File[]) {
    const key = this.galleryKey(ref, blockId);

    if (files.length === 0) {
      return;
    }

    this.uploading.update((keys) => [...keys, key]);
    this.errors.update(({ [key]: _, ...others }) => others);

    from(files)
      .pipe(
        concatMap((file) =>
          this.mediaUploads.upload(ref.site, file).pipe(
            tap((uploaded) =>
              this.change(ref, blockId, (items) =>
                addGalleryFiles(items, [uploaded]),
              ),
            ),
            catchError((error: HttpErrorResponse) => {
              this.addError(key, file, error);

              return EMPTY;
            }),
          ),
        ),
        finalize(() =>
          this.uploading.update((keys) =>
            keys.filter((other) => other !== key),
          ),
        ),
      )
      .subscribe();
  }

  /**
   * Uploads an image as the poster of a gallery's video
   */
  setPoster(ref: BlockDocRef, blockId: string, src: string, file: File) {
    const key = this.galleryKey(ref, blockId);

    this.errors.update(({ [key]: _, ...others }) => others);
    this.mediaUploads.upload(ref.site, file).subscribe({
      next: (uploaded) =>
        this.change(ref, blockId, (items) =>
          updateGalleryItem(items, src, { poster: uploaded.src }),
        ),
      error: (error: HttpErrorResponse) => this.addError(key, file, error),
    });
  }

  /** Changes the gallery's files as they are when the upload ends, as other changes may have been made meanwhile */
  private change(
    ref: BlockDocRef,
    blockId: string,
    change: (items: GalleryItem[]) => GalleryItem[],
  ) {
    const doc = loadedBlockDoc(
      this.store.selectSnapshot((state) => state.blocks as BlocksStateModel),
      ref,
    );
    const block = doc ? findBlock(doc.blocks, blockId) : null;

    if (block) {
      this.store.dispatch(
        new UpdateBlockAttrsAction(ref, blockId, {
          items: change(galleryItems(block)),
        }),
      );
    }
  }

  private addError(key: string, file: File, error: HttpErrorResponse) {
    const reason = uploadErrorReason(error, 'The file could not be uploaded.');

    this.errors.update((errors) => ({
      ...errors,
      [key]: [...(errors[key] ?? []), `${file.name}: ${reason}`],
    }));
  }
}
