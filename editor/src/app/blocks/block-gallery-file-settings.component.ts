import { Component, computed, inject } from '@angular/core';

import { SettingUpdate } from '../sites/shared/setting.component';
import { SitesSharedModule } from '../sites/shared/sites-shared.module';
import { GalleryItem, updateGalleryItem } from './block-gallery';
import {
  BlockGalleryEditorService,
  EditedGallery,
} from './block-gallery-editor.service';
import { BlockGalleryUploadService } from './block-gallery-upload.service';
import { BlockRichTextInputComponent } from './block-rich-text-input.component';

/** A file whose settings show, and the gallery it is in */
interface ShownFile {
  key: string;
  gallery: EditedGallery;
  item: GalleryItem;
}

/**
 * The settings of the file selected in the gallery editor, for the block inspector: its caption, and a video's
 * poster frame and autoplay. An empty gallery gets a word on how to add files instead.
 */
@Component({
  selector: 'berta-block-gallery-file-settings',
  template: `
    <!-- Each file gets its own fields: a caption being typed is saved to its own file when another is clicked -->
    @for (file of shownFiles(); track file.key) {
      <berta-block-rich-text-input
        class="setting"
        [label]="'Caption for ' + file.item.src"
        placeholder="Enter item caption here..."
        [value]="file.item.caption ?? ''"
        (update)="updateCaption(file, $event)"
      ></berta-block-rich-text-input>
      @if (file.item.type === 'video') {
        <berta-setting
          [setting]="{ slug: 'poster', value: file.item.poster ?? '' }"
          [config]="{
            title: 'Poster frame',
            format: 'image',
            enabledOnUpdate: true,
          }"
          [error]="''"
          [disabled]="false"
          (update)="updatePoster(file, $event)"
        ></berta-setting>
        <berta-setting
          [setting]="{
            slug: 'autoplay',
            value: file.item.autoplay ? '1' : '0',
          }"
          [config]="{
            title: 'Autoplay',
            format: 'toggle',
            values: [
              { title: '', value: '0' },
              { title: '', value: '1' },
            ],
            enabledOnUpdate: true,
          }"
          [error]="''"
          (update)="updateAutoplay(file, $event)"
        ></berta-setting>
      }
    } @empty {
      @if (editor.items()?.length === 0) {
        <p class="setting setting-description">
          This gallery has no images or videos yet. Add PNG, JPEG or GIF images
          and MP4 videos with “add items”.
        </p>
        <p class="setting setting-description">
          Then click a file to give it a caption, and a video its poster frame
          and autoplay. Drag files to change their order.
        </p>
      }
    }
  `,
  imports: [SitesSharedModule, BlockRichTextInputComponent],
})
export class BlockGalleryFileSettingsComponent {
  readonly editor = inject(BlockGalleryEditorService);
  private uploads = inject(BlockGalleryUploadService);

  /** The selected file, with the gallery it's in, as the one entry of a list keyed by both */
  readonly shownFiles = computed((): ShownFile[] => {
    const gallery = this.editor.edited();
    const item = this.editor.selectedItem();

    return gallery && item
      ? [
          {
            key: `${this.uploads.galleryKey(gallery.doc, gallery.blockId)}/${item.src}`,
            gallery,
            item,
          },
        ]
      : [];
  });

  updateCaption(file: ShownFile, caption: string) {
    this.editor.change(
      (items) => updateGalleryItem(items, file.item.src, { caption }),
      file.gallery,
    );
  }

  updateAutoplay(file: ShownFile, update: SettingUpdate) {
    this.editor.change(
      (items) =>
        updateGalleryItem(items, file.item.src, {
          autoplay: update.value === '1',
        }),
      file.gallery,
    );
  }

  /** A chosen image is uploaded as the poster; removing it leaves the video without one */
  updatePoster(file: ShownFile, update: SettingUpdate) {
    if (update.value instanceof File) {
      this.uploads.setPoster(
        file.gallery.doc,
        file.gallery.blockId,
        file.item.src,
        update.value,
      );
    } else if (!update.value) {
      this.editor.change(
        (items) => updateGalleryItem(items, file.item.src, { poster: null }),
        file.gallery,
      );
    }
  }
}
