import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, input, signal } from '@angular/core';
import { Store } from '@ngxs/store';

import { SettingUpdate } from '../sites/shared/setting.component';
import { SitesSharedModule } from '../sites/shared/sites-shared.module';
import {
  BlockMediaUploadService,
  uploadErrorReason,
} from './block-media-upload.service';
import { SelectedBlock } from './block-selection.service';
import { VIDEO_FILE_TYPES } from './block-video';
import { BlockVideoUploadService } from './block-video-upload.service';
import { UpdateBlockAttrsAction } from './blocks-state/blocks.actions';

/**
 * The uploaded file of a video block, for the block inspector. A block with an address can take a file too, which then
 * plays instead. Removing the file leaves the block with the video at its address, if it has one.
 */
@Component({
  selector: 'berta-block-video-file-settings',
  template: `
    <div class="setting">
      <berta-file-input
        label="Video file"
        property="src"
        [accept]="videoFileTypes"
        [maxFileSize]="maxVideoSize"
        [value]="src()"
        [disabled]="uploading()"
        [error]="videoUploads.error(block().doc, block().blockId)"
        (update)="updateFile($event)"
      ></berta-file-input>
    </div>
    @if (uploading()) {
      <p class="setting setting-description">Uploading the video…</p>
    } @else if (!src()) {
      <p class="setting setting-description">
        An MP4 video. It plays instead of the video at the address, which the
        block keeps.
      </p>
    }
    @if (src()) {
      <berta-setting
        [setting]="{ slug: 'poster', value: poster() }"
        [config]="{
          title: 'Poster frame',
          format: 'image',
          enabledOnUpdate: true,
        }"
        [error]="posterError()"
        [disabled]="false"
        (update)="updatePoster($event)"
      ></berta-setting>
    }
  `,
  imports: [SitesSharedModule],
})
export class BlockVideoFileSettingsComponent {
  private store = inject(Store);
  private mediaUploads = inject(BlockMediaUploadService);
  readonly videoUploads = inject(BlockVideoUploadService);

  readonly videoFileTypes = VIDEO_FILE_TYPES;
  /** The server checks a video's size, as its limit is its own */
  readonly maxVideoSize = Infinity;

  readonly block = input.required<SelectedBlock>();
  /** The file's name, empty for none */
  readonly src = input.required<string>();
  /** The poster's file name, empty for none */
  readonly poster = input.required<string>();

  /** Why the latest poster was refused */
  readonly posterError = signal('');

  readonly uploading = computed(() =>
    this.videoUploads.isUploading(this.block().doc, this.block().blockId),
  );

  /** A chosen file replaces the block's file; removing it removes the file's settings too */
  updateFile(update: string | File) {
    const block = this.block();

    if (update instanceof File) {
      this.videoUploads.upload(block.doc, block.blockId, update);
    } else if (!update) {
      this.removeFile();
    }
  }

  /** A chosen image is uploaded as the poster; removing it leaves the video without one */
  updatePoster(update: SettingUpdate) {
    const block = this.block();

    this.posterError.set('');

    if (update.value instanceof File) {
      this.mediaUploads.upload(block.doc.site, update.value).subscribe({
        next: (uploaded) => this.change(block, { poster: uploaded.src }),
        error: (error: HttpErrorResponse) =>
          this.posterError.set(
            uploadErrorReason(error, 'The image could not be uploaded.'),
          ),
      });
    } else if (!update.value) {
      this.change(block, { poster: null });
    }
  }

  /** The file goes with its size, poster and the options only a file has */
  removeFile() {
    const block = this.block();

    this.videoUploads.clearError(block.doc, block.blockId);
    this.change(block, {
      src: null,
      width: null,
      height: null,
      poster: null,
      autoplay: null,
      loop: null,
    });
  }

  private change(block: SelectedBlock, attrs: { [name: string]: unknown }) {
    this.store.dispatch(
      new UpdateBlockAttrsAction(block.doc, block.blockId, attrs),
    );
  }
}
