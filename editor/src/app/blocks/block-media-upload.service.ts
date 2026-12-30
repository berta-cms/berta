import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, of } from 'rxjs';
import { concatMap, map } from 'rxjs/operators';

import { FileUploadService } from '../sites/shared/file-upload.service';

/** What the block media upload answers for a file, with a video's size as the editor reads it from the file */
export type UploadedBlockMedia =
  | { src: string; width: number; height: number }
  | { src: string; type: 'video'; width?: number; height?: number };

/** How long reading a video's size may take before it's uploaded without one */
const VIDEO_SIZE_TIMEOUT = 10000;

/**
 * Uploads images and videos to the site's block media folder, for every block that keeps files there
 */
@Injectable({ providedIn: 'root' })
export class BlockMediaUploadService {
  private fileUploadService = inject(FileUploadService);

  /**
   * Uploads a file. A video comes back with its width and height, read from the file here, as the server doesn't read
   * videos: it then takes its own shape on the site before it plays, with its poster inside.
   */
  upload(site: string, file: File): Observable<UploadedBlockMedia> {
    return this.videoSize(file).pipe(
      concatMap((size) =>
        this.fileUploadService
          .upload('blockMediaUpload', { site, file })
          .pipe(
            map((uploaded: UploadedBlockMedia) =>
              size && 'type' in uploaded && uploaded.type === 'video'
                ? { ...uploaded, ...size }
                : uploaded,
            ),
          ),
      ),
    );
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
}

/** Why the API refused an upload, in its own words, or `fallback` when it gave none */
export function uploadErrorReason(
  error: HttpErrorResponse,
  fallback: string,
): string {
  return error.error?.errors?.file?.[0] ?? error.error?.message ?? fallback;
}
