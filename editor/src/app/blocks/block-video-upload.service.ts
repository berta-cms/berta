import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Store } from '@ngxs/store';
import { finalize } from 'rxjs/operators';

import {
  BlockMediaUploadService,
  uploadErrorReason,
} from './block-media-upload.service';
import { VIDEO_FILE_TYPES } from './block-video';
import { BlockDocRef, blockDocKey } from './blocks-state/blocks-state.model';
import { UpdateBlockAttrsAction } from './blocks-state/blocks.actions';

/**
 * Uploads files to video blocks, for the canvas and the block inspector alike, so both show the same uploads and
 * errors. An uploaded file is a change of the block that can be undone; it plays rather than the video at the block's
 * address, which the block keeps.
 */
@Injectable({ providedIn: 'root' })
export class BlockVideoUploadService {
  private mediaUploads = inject(BlockMediaUploadService);
  private store = inject(Store);

  /** The video blocks with a file being uploaded, by blockKey */
  readonly uploading = signal<string[]>([]);
  /** Why the latest file of a video block was refused, by blockKey */
  readonly errors = signal<{ [key: string]: string }>({});

  /** Tells video blocks apart across documents and sites */
  blockKey(ref: BlockDocRef, blockId: string): string {
    return `${ref.site}/${blockDocKey(ref)}/${blockId}`;
  }

  isUploading(ref: BlockDocRef, blockId: string): boolean {
    return this.uploading().includes(this.blockKey(ref, blockId));
  }

  error(ref: BlockDocRef, blockId: string): string {
    return this.errors()[this.blockKey(ref, blockId)] ?? '';
  }

  /** Forgets why the block's latest file was refused, as when its file is removed */
  clearError(ref: BlockDocRef, blockId: string) {
    const key = this.blockKey(ref, blockId);

    this.errors.update(({ [key]: _, ...others }) => others);
  }

  /**
   * Uploads a video file and gives it to the block, with the width and height read from the file. A file of another
   * type is refused here, as the upload would take an image as one.
   */
  upload(ref: BlockDocRef, blockId: string, file: File) {
    const key = this.blockKey(ref, blockId);

    if (!VIDEO_FILE_TYPES.split(',').includes(file.type)) {
      this.errors.update((errors) => ({
        ...errors,
        [key]: 'A video block plays MP4 videos.',
      }));

      return;
    }

    this.uploading.update((keys) => [...keys, key]);
    this.clearError(ref, blockId);

    this.mediaUploads
      .upload(ref.site, file)
      .pipe(
        finalize(() =>
          this.uploading.update((keys) =>
            keys.filter((other) => other !== key),
          ),
        ),
      )
      .subscribe({
        next: (media) =>
          this.store.dispatch(
            new UpdateBlockAttrsAction(ref, blockId, {
              src: media.src,
              width: media.width ?? null,
              height: media.height ?? null,
            }),
          ),
        error: (error: HttpErrorResponse) =>
          this.errors.update((errors) => ({
            ...errors,
            [key]: uploadErrorReason(error, 'The video could not be uploaded.'),
          })),
      });
  }
}
