import { Component, OnInit } from '@angular/core';
import { Location } from '@angular/common';
import { Observable } from 'rxjs';
import { Store } from '@ngxs/store';
import {
  SectionEntry,
  SectionEntryGalleryFile,
} from '../sections/entries/entries-state/section-entries-state.model';
import { UpdateEntryGalleryImageCropAction } from '../sections/entries/entries-state/section-entries.actions';
import { SiteStateModel } from '../sites-state/site-state.model';
import { ActivatedRoute } from '@angular/router';
import { filter, map, switchMap } from 'rxjs/operators';
import { SectionEntriesState } from '../sections/entries/entries-state/section-entries.state';
import { SiteSectionStateModel } from '../sections/sections-state/site-sections-state.model';
import { SitesState } from '../sites-state/sites.state';
import { HttpClient } from '@angular/common/http';
import {
  ImageCropperComponent,
  CropperPosition,
  ImageCroppedEvent,
  LoadedImage,
} from 'ngx-image-cropper';
import { SitesSharedModule } from '../shared/sites-shared.module';
import { SettingUpdate } from '../shared/setting.component';

@Component({
  selector: 'berta-entry-gallery-image-editor',
  imports: [ImageCropperComponent, SitesSharedModule],
  template: `
    <aside>
      <div class="setting-group" [class.is-expanded]="fileSettingsIsOpen">
        <h3
          (click)="fileSettingsIsOpen = !fileSettingsIsOpen"
          class="hoverable"
        >
          Crop settings
          <svg
            class="drop-icon"
            width="10"
            height="6"
            viewBox="0 0 10 6"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M9 1L4.75736 5.24264L0.514719 1"
              stroke="#9b9b9b"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </h3>
        <div class="settings">
          <div>
            @if (cropperIsReady) {
              <berta-setting
                [setting]="{
                  slug: 'width',
                  value: size.width,
                }"
                [config]="{
                  title: 'Width',
                  format: 'text',
                  enabledOnUpdate: true,
                }"
                [error]="''"
                [disabled]="false"
                (update)="updateSize($event)"
              >
              </berta-setting>
            }
            @if (cropperIsReady) {
              <berta-setting
                [setting]="{
                  slug: 'height',
                  value: size.height,
                }"
                [config]="{
                  title: 'Height',
                  format: 'text',
                  enabledOnUpdate: true,
                }"
                [error]="''"
                [disabled]="false"
                (update)="updateSize($event)"
              >
              </berta-setting>
            }
            <div class="setting">
              @if (cropperIsReady) {
                <button
                  type="button"
                  class="button"
                  [class.disabled]="!canCrop"
                  (click)="cropImage()"
                >
                  Crop
                </button>
              }
              <button
                type="button"
                class="button inverse"
                (click)="navigateBack()"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
    </aside>
    <div class="content">
      <div>
        <image-cropper
          [imageFile]="galleryImageFile"
          [maintainAspectRatio]="false"
          format="png"
          (imageLoaded)="imageLoaded($event)"
          (cropperReady)="cropperReady()"
          (imageCropped)="imageCropped($event)"
          [cropper]="position"
        ></image-cropper>
      </div>
    </div>
  `,
})
export class EntryGalleryImageEditorComponent implements OnInit {
  currentSite$: Observable<SiteStateModel | undefined>;
  site!: SiteStateModel;
  sectionName!: SiteSectionStateModel['name'];
  entryId!: SectionEntry['id'];
  imageOrder!: number;
  galleryFile!: SectionEntryGalleryFile;
  galleryImageFile!: File;
  fileSettingsIsOpen = true;
  cropperIsReady = false;
  canCrop = false;
  imageCroppedEvent: ImageCroppedEvent | undefined;
  position: CropperPosition;
  size!: { width: number; height: number };

  constructor(
    private _location: Location,
    private store: Store,
    private route: ActivatedRoute,
    private http: HttpClient,
  ) {
    this.currentSite$ = this.store.select(SitesState.getCurrentSite);
    this.position = { x1: 0, y1: 0, x2: 0, y2: 0 };
  }

  ngOnInit() {
    this.route.paramMap
      .pipe(
        filter(
          (p) => p.has('section') && p.has('entry_id') && p.has('image_order'),
        ),
      )
      .subscribe((params) => {
        // The filter above lets only routes with these params through
        this.sectionName = params.get('section')!;
        this.entryId = params.get('entry_id')!;
        this.imageOrder = Number(params.get('image_order'));

        this.currentSite$
          .pipe(
            switchMap((site) => {
              this.site = site!;
              return this.store
                .select(SectionEntriesState.getCurrentSiteEntries)
                .pipe(
                  map(
                    (e) =>
                      e.length > 0 &&
                      e.find(
                        (e) =>
                          e.sectionName === this.sectionName &&
                          e.id === this.entryId,
                      ),
                  ),
                  filter((e) => !!e),
                );
            }),
          )
          .subscribe((entry) => {
            this.galleryFile = entry.mediaCacheData.file[this.imageOrder];

            if (!this.galleryFile) {
              return;
            }

            const path = `${this.site.mediaUrl}/${entry.mediafolder}/${this.galleryFile['@attributes'].src}`;

            this.http
              .get(path, { responseType: 'blob' })
              .subscribe((imageBlob) => {
                this.galleryImageFile = new File(
                  [imageBlob],
                  this.galleryFile['@attributes'].src,
                  { type: imageBlob.type },
                );
              });
          });
      });
  }

  imageLoaded(image: LoadedImage) {
    this.size = {
      width: image.original.size.width,
      height: image.original.size.height,
    };
  }

  cropperReady() {
    this.position = { x1: 0, y1: 0, x2: this.size.width, y2: this.size.height };
    this.cropperIsReady = true;
  }

  imageCropped(event: ImageCroppedEvent) {
    this.imageCroppedEvent = event;
    this.canCrop =
      event.width !== parseInt(this.galleryFile['@attributes'].width!) ||
      event.height !== parseInt(this.galleryFile['@attributes'].height!);
    this.size = { width: event.width, height: event.height };
  }

  updateSize(e: SettingUpdate) {
    let value = parseInt(e.value as string);

    if (isNaN(value) || value < 1) {
      value = 1;
    }

    if (e.field === 'width') {
      const x2 =
        this.imageCroppedEvent!.cropperPosition.x1 +
        value *
          (this.imageCroppedEvent!.cropperPosition.x2 /
            this.imageCroppedEvent!.imagePosition.x2);
      this.position = {
        ...this.imageCroppedEvent!.cropperPosition,
        x2,
      };
    }

    if (e.field === 'height') {
      this.position = {
        ...this.imageCroppedEvent!.cropperPosition,
        y2:
          this.imageCroppedEvent!.cropperPosition.y1 +
          value *
            (this.imageCroppedEvent!.cropperPosition.y2 /
              this.imageCroppedEvent!.imagePosition.y2),
      };
    }
  }

  navigateBack() {
    this._location.back();
  }

  cropImage() {
    this.store.dispatch(
      new UpdateEntryGalleryImageCropAction(
        this.site.name,
        this.sectionName,
        this.entryId,
        this.imageOrder.toString(),
        {
          x: this.imageCroppedEvent!.imagePosition.x1,
          y: this.imageCroppedEvent!.imagePosition.y1,
          width: this.imageCroppedEvent!.width,
          height: this.imageCroppedEvent!.height,
        },
      ),
    );
  }
}
