import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Store } from '@ngxs/store';
import { EMPTY, Observable, from, of } from 'rxjs';
import { catchError, concatMap, finalize, map, tap } from 'rxjs/operators';

import { FileUploadService } from '../sites/shared/file-upload.service';
import {
  GalleryItem,
  UploadedGalleryFile,
  addGalleryFiles,
  galleryItems,
  updateGalleryItem,
} from './block-gallery';
import { findBlock } from './block-tree';
import {
  BlockDocRef,
  BlocksStateModel,
  blockDocKey,
  loadedBlockDoc,
} from './blocks-state/blocks-state.model';
import { UpdateBlockAttrsAction } from './blocks-state/blocks.actions';

/** How long reading a video's size may take before it's uploaded without one */
const VIDEO_SIZE_TIMEOUT = 10000;

/**
 * Uploads files to galleries, for the canvas and the gallery editor alike, so both show the same uploads and errors.
 * Each uploaded file is a change of the gallery that can be undone.
 */
@Injectable({ providedIn: 'root' })
export class BlockGalleryUploadService {
  private fileUploadService = inject(FileUploadService);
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
   * its width and height, read from the file here, as the server doesn't read videos: it then takes its own shape
   * on the site before it plays, with its poster inside.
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
          this.videoSize(file).pipe(
            concatMap((size) =>
              this.upload(ref, file).pipe(
                map((uploaded) =>
                  size && 'type' in uploaded && uploaded.type === 'video'
                    ? { ...uploaded, ...size }
                    : uploaded,
                ),
              ),
            ),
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
    this.upload(ref, file).subscribe({
      next: (uploaded) =>
        this.change(ref, blockId, (items) =>
          updateGalleryItem(items, src, { poster: uploaded.src }),
        ),
      error: (error: HttpErrorResponse) => this.addError(key, file, error),
    });
  }

  /**
   * The width and height of a video file, from its metadata, or null for another file or a video the browser can't
   * read in time
   */
  videoSize(file: File): Observable<{ width: number; height: number } | null> {
    if (!file.type.startsWith('video/')) {
      return of(null);
    }

    return new Observable((subscriber) => {
      const video = document.createElement('video');
      const url = URL.createObjectURL(file);
      const done = (size: { width: number; height: number } | null) => {
        clearTimeout(timeout);
        video.removeAttribute('src');
        video.load();
        URL.revokeObjectURL(url);
        subscriber.next(size);
        subscriber.complete();
      };
      const timeout = setTimeout(() => done(null), VIDEO_SIZE_TIMEOUT);

      video.preload = 'metadata';
      video.muted = true;
      video.onloadedmetadata = () =>
        done(
          video.videoWidth > 0 && video.videoHeight > 0
            ? { width: video.videoWidth, height: video.videoHeight }
            : null,
        );
      video.onerror = () => done(null);
      video.src = url;
    });
  }

  private upload(
    ref: BlockDocRef,
    file: File,
  ): Observable<UploadedGalleryFile> {
    return this.fileUploadService.upload('blockMediaUpload', {
      site: ref.site,
      file,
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
    const reason =
      error.error?.errors?.file?.[0] ??
      error.error?.message ??
      'The file could not be uploaded.';

    this.errors.update((errors) => ({
      ...errors,
      [key]: [...(errors[key] ?? []), `${file.name}: ${reason}`],
    }));
  }
}
