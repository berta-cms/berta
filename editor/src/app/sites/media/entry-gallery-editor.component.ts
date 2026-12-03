import { Component, OnInit, DestroyRef, inject } from '@angular/core';
import { Observable, combineLatest, Subject } from 'rxjs';
import { Store } from '@ngxs/store';
import type { NgsgOrderChange } from 'ng-sortgrid';
import {
  SectionEntry,
  SectionEntryGalleryFile,
} from '../sections/entries/entries-state/section-entries-state.model';
import {
  AddEntryGalleryFileAction,
  DeleteEntryGalleryFileAction,
  OrderEntryGalleryFilesAction,
  UpdateEntryGalleryFileAction,
  UpdateEntryGalleryVideoPosterAction,
  UpdateSectionEntryAction,
} from '../sections/entries/entries-state/section-entries.actions';
import { SiteStateModel } from '../sites-state/site-state.model';
import { PopupService } from '../../../app/popup/popup.service';
import { ActivatedRoute, Router } from '@angular/router';
import { filter, map, take, debounceTime } from 'rxjs/operators';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SiteSectionsState } from '../sections/sections-state/site-sections.state';
import { SectionEntriesState } from '../sections/entries/entries-state/section-entries.state';
import { SiteSectionStateModel } from '../sections/sections-state/site-sections-state.model';
import { SitesState } from '../sites-state/sites.state';
import { SiteSettingsState } from '../settings/site-settings.state';
import { SettingUpdate } from '../shared/setting.component';

@Component({
  selector: 'berta-entry-gallery-editor',
  template: `
    <aside>
      @if (selectedFile) {
        <div class="setting-group" [class.is-expanded]="fileSettingsIsOpen">
          <h3
            (click)="fileSettingsIsOpen = !fileSettingsIsOpen"
            class="hoverable"
          >
            Item settings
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
              <berta-setting
                [setting]="{ slug: '@value', value: selectedFile['@value'] }"
                [config]="{
                  title: 'Caption for ' + selectedFile['@attributes']['src'],
                  placeholder: 'Enter item caption here...',
                  format: 'richtext',
                  enabledOnUpdate: true,
                }"
                [error]="''"
                (update)="updateFile($event)"
              >
              </berta-setting>
              @if (selectedFile['@attributes']['type'] === 'video') {
                <berta-setting
                  [setting]="{
                    slug: '@attributes/poster_frame',
                    value: selectedFile['@attributes']['poster_frame']!,
                  }"
                  [config]="{
                    title: 'Poster frame',
                    format: 'image',
                    enabledOnUpdate: true,
                    disableRemove: true,
                  }"
                  [error]="''"
                  [disabled]="false"
                  (update)="updateVideoPosterFile($event)"
                ></berta-setting>
              }
              @if (selectedFile['@attributes']['type'] === 'video') {
                <berta-setting
                  [setting]="{
                    slug: '@attributes/autoplay',
                    value: selectedFile['@attributes']['autoplay']!,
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
                  [disabled]="false"
                  (update)="updateFile($event)"
                >
                </berta-setting>
              }
            </div>
          </div>
        </div>
      }
      @if (currentEntry) {
        <div class="setting-group" [class.is-expanded]="gallerySettingsIsOpen">
          <h3
            (click)="gallerySettingsIsOpen = !gallerySettingsIsOpen"
            class="hoverable"
          >
            Gallery settings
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
              <berta-setting
                [setting]="{
                  slug: 'type',
                  value: currentEntry['mediaCacheData']['@attributes'].type,
                }"
                [config]="{
                  title: 'Gallery type',
                  format: 'select',
                  values: [
                    { title: 'Slideshow', value: 'slideshow' },
                    { title: 'Row', value: 'row' },
                    { title: 'Column', value: 'column' },
                    { title: 'Pile', value: 'pile' },
                    { title: 'Link', value: 'link' },
                    { title: 'Grid', value: 'grid' },
                  ],
                  enabledOnUpdate: true,
                }"
                [error]="''"
                [disabled]="false"
                (update)="updateGallerySettings($event)"
              >
              </berta-setting>
              @if (
                currentEntry['mediaCacheData']['@attributes'].type ===
                'slideshow'
              ) {
                <berta-setting
                  [setting]="{
                    slug: 'autoplay',
                    value:
                      currentEntry['mediaCacheData']['@attributes'].autoplay ||
                      '0',
                  }"
                  [config]="{
                    title: 'Autoplay seconds',
                    format: 'text',
                    enabledOnUpdate: true,
                    validation: 'zero_or_positive_integer',
                  }"
                  [error]="''"
                  [disabled]="false"
                  (update)="updateGallerySettings($event)"
                >
                </berta-setting>
              }
              @if (
                currentEntry['mediaCacheData']['@attributes'].type ===
                'slideshow'
              ) {
                <berta-setting
                  [setting]="{
                    slug: 'slide_numbers_visible',
                    value:
                      currentEntry['mediaCacheData']['@attributes']
                        .slide_numbers_visible || 'yes',
                  }"
                  [config]="{
                    title: 'Show image numbers',
                    format: 'toggle',
                    values: [
                      { title: '', value: 'yes' },
                      { title: '', value: 'no' },
                    ],
                    enabledOnUpdate: true,
                  }"
                  [error]="''"
                  [disabled]="false"
                  (update)="updateGallerySettings($event)"
                >
                </berta-setting>
              }
              @if (
                currentEntry['mediaCacheData']['@attributes'].type ===
                  'slideshow' && templateName === 'messy'
              ) {
                <berta-setting
                  [setting]="{
                    slug: 'gallery_width_by_widest_slide',
                    value:
                      currentEntry['mediaCacheData']['@attributes']
                        .gallery_width_by_widest_slide || 'no',
                  }"
                  [config]="{
                    title: 'Width by widest slide',
                    format: 'toggle',
                    values: [
                      { title: '', value: 'yes' },
                      { title: '', value: 'no' },
                    ],
                    enabledOnUpdate: true,
                  }"
                  [error]="''"
                  [disabled]="false"
                  (update)="updateGallerySettings($event)"
                >
                </berta-setting>
              }
              @if (
                currentEntry['mediaCacheData']['@attributes'].type === 'row'
              ) {
                <berta-setting
                  [setting]="{
                    slug: 'row_gallery_padding',
                    value:
                      currentEntry['mediaCacheData']['@attributes']
                        .row_gallery_padding || '0',
                  }"
                  [config]="{
                    title: 'Image padding',
                    format: 'text',
                    enabledOnUpdate: true,
                  }"
                  [error]="''"
                  [disabled]="false"
                  (update)="updateGallerySettings($event)"
                >
                </berta-setting>
              }
              @if (
                currentEntry['mediaCacheData']['@attributes'].type === 'link'
              ) {
                <berta-setting
                  [setting]="{
                    slug: 'link_address',
                    value:
                      currentEntry['mediaCacheData']['@attributes']
                        .link_address || '',
                  }"
                  [config]="{
                    title: 'Link address',
                    format: 'url',
                    placeholder: 'https://example.com',
                    enabledOnUpdate: true,
                  }"
                  [error]="''"
                  [disabled]="false"
                  (update)="updateGallerySettings($event)"
                >
                </berta-setting>
              }
              @if (
                currentEntry['mediaCacheData']['@attributes'].type === 'link'
              ) {
                <berta-setting
                  [setting]="{
                    slug: 'linkTarget',
                    value:
                      currentEntry['mediaCacheData']['@attributes']
                        .linkTarget || '_self',
                  }"
                  [config]="{
                    title: 'Open in',
                    format: 'select',
                    values: [
                      { title: 'Same window', value: '_self' },
                      { title: 'New window', value: '_blank' },
                    ],
                    enabledOnUpdate: true,
                  }"
                  [error]="''"
                  [disabled]="false"
                  (update)="updateGallerySettings($event)"
                >
                </berta-setting>
              }
              @if (
                currentEntry['mediaCacheData']['@attributes'].type === 'grid'
              ) {
                <berta-setting
                  [setting]="{
                    slug: 'grid_columns_mobile',
                    value:
                      currentEntry['mediaCacheData']['@attributes']
                        .grid_columns_mobile || '1',
                  }"
                  [config]="{
                    title: 'Columns (mobile)',
                    description: 'Screen size < 768px',
                    format: 'text',
                    enabledOnUpdate: true,
                    validation: 'positive_integer',
                  }"
                  [error]="''"
                  [disabled]="false"
                  (update)="updateGallerySettings($event)"
                >
                </berta-setting>
              }
              @if (
                currentEntry['mediaCacheData']['@attributes'].type === 'grid'
              ) {
                <berta-setting
                  [setting]="{
                    slug: 'grid_columns_desktop',
                    value:
                      currentEntry['mediaCacheData']['@attributes']
                        .grid_columns_desktop || '2',
                  }"
                  [config]="{
                    title: 'Columns (desktop)',
                    description: 'Screen size between 768px and 1199px',
                    format: 'text',
                    enabledOnUpdate: true,
                    validation: 'positive_integer',
                  }"
                  [error]="''"
                  [disabled]="false"
                  (update)="updateGallerySettings($event)"
                >
                </berta-setting>
              }
              @if (
                currentEntry['mediaCacheData']['@attributes'].type === 'grid'
              ) {
                <berta-setting
                  [setting]="{
                    slug: 'grid_columns_large_desktop',
                    value:
                      currentEntry['mediaCacheData']['@attributes']
                        .grid_columns_large_desktop || '3',
                  }"
                  [config]="{
                    title: 'Columns (large desktop)',
                    description: 'Screen size > 1199px',
                    format: 'text',
                    enabledOnUpdate: true,
                    validation: 'positive_integer',
                  }"
                  [error]="''"
                  [disabled]="false"
                  (update)="updateGallerySettings($event)"
                >
                </berta-setting>
              }
              @if (
                currentEntry['mediaCacheData']['@attributes'].type === 'grid'
              ) {
                <berta-setting
                  [setting]="{
                    slug: 'grid_show_captions',
                    value:
                      currentEntry['mediaCacheData']['@attributes']
                        .grid_show_captions || 'yes',
                  }"
                  [config]="{
                    title: 'Show captions',
                    format: 'toggle',
                    values: [
                      { title: '', value: 'yes' },
                      { title: '', value: 'no' },
                    ],
                    enabledOnUpdate: true,
                  }"
                  [error]="''"
                  [disabled]="false"
                  (update)="updateGallerySettings($event)"
                >
                </berta-setting>
              }
              @if (
                currentEntry['mediaCacheData']['@attributes'].type === 'grid'
              ) {
                <berta-setting
                  [setting]="{
                    slug: 'grid_gap',
                    value:
                      currentEntry['mediaCacheData']['@attributes'].grid_gap ||
                      '1em',
                  }"
                  [config]="{
                    title: 'Gap between images',
                    format: 'text',
                    enabledOnUpdate: true,
                    allow_blank: true,
                    css_units: true,
                  }"
                  [error]="''"
                  [disabled]="false"
                  (update)="updateGallerySettings($event)"
                >
                </berta-setting>
              }
              <berta-setting
                [setting]="{
                  slug: 'fullscreen',
                  value:
                    currentEntry['mediaCacheData']['@attributes'].fullscreen ||
                    'yes',
                }"
                [config]="{
                  title: 'Fullscreen mode',
                  format: 'toggle',
                  values: [
                    { title: '', value: 'yes' },
                    { title: '', value: 'no' },
                  ],
                  enabledOnUpdate: true,
                }"
                [error]="''"
                [disabled]="false"
                (update)="updateGallerySettings($event)"
              >
              </berta-setting>
              <berta-setting
                [setting]="{
                  slug: 'size',
                  value:
                    currentEntry['mediaCacheData']['@attributes'].size ||
                    'large',
                }"
                [config]="{
                  title: 'File size',
                  format: 'select',
                  values: [
                    { title: 'Large', value: 'large' },
                    { title: 'Medium', value: 'medium' },
                    { title: 'Small', value: 'small' },
                  ],
                  enabledOnUpdate: true,
                }"
                [error]="''"
                [disabled]="false"
                (update)="updateGallerySettings($event)"
              >
              </berta-setting>
            </div>
          </div>
        </div>
      }
    </aside>
    @if (currentSection && currentEntry) {
      <div class="content">
        <div class="header">
          <h3>
            Gallery editor / entry #{{ currentEntry.id }} /
            {{ currentSection.title || 'Untitled' }}
          </h3>
          <button class="close" (click)="closeEditor()">&#10006;</button>
        </div>
        <div class="entry-gallery-items">
          @for (
            file of currentEntry.mediaCacheData.file;
            track identifyGalleryItem($index, file)
          ) {
            <div
              class="entry-gallery-item"
              [class.selected]="file === selectedFile"
              ngSortgridItem
              [ngSortGridGroup]="currentEntry.sectionName + currentEntry.id"
              [ngSortGridItems]="currentEntry.mediaCacheData.file"
              (sorted)="reorder($event)"
              (click)="onFileClick(file)"
            >
              @if (file['@attributes'].type === 'image') {
                <div class="media image">
                  <img
                    loading="lazy"
                    draggable="false"
                    src="{{ currentSite!.mediaUrl }}/{{
                      currentEntry!.mediafolder
                    }}/_smallthumb_{{ file['@attributes'].src }}"
                  />
                </div>
              }
              @if (file['@attributes'].type === 'video') {
                <div class="media video">
                  <video
                    [attr.poster]="
                      file['@attributes'].poster_frame
                        ? currentSite!.mediaUrl +
                          '/' +
                          currentEntry!.mediafolder +
                          '/' +
                          file['@attributes'].poster_frame
                        : null
                    "
                  >
                    <source
                      src="{{ currentSite!.mediaUrl }}/{{
                        currentEntry!.mediafolder
                      }}/{{ file['@attributes'].src }}"
                      type="video/mp4"
                    />
                  </video>
                </div>
              }
              <button title="move" class="action reorder">
                <bt-icon-move></bt-icon-move>
              </button>
              @if (file['@attributes'].type === 'image') {
                <button
                  title="crop"
                  class="action crop"
                  (click)="openCropItemPage($event, file['@attributes'].src)"
                >
                  <bt-icon-crop></bt-icon-crop>
                </button>
              }
              <button
                title="delete"
                class="action delete"
                (click)="deleteItem($event, file['@attributes'].src)"
              >
                <bt-icon-delete></bt-icon-delete>
              </button>
            </div>
          }
          <berta-files-input
            [accept]="'image/*, video/mp4'"
            [label]="'add items'"
            [errors]="uploadFilesErrors"
            (update)="uploadFiles($event)"
          ></berta-files-input>
        </div>
      </div>
    }
  `,
  standalone: false,
})
export class EntryGalleryEditorComponent implements OnInit {
  private readonly currentSite$: Observable<SiteStateModel | undefined>;
  private readonly destroyRef = inject(DestroyRef);
  private fileSelectionSubject$ = new Subject<SectionEntryGalleryFile>();

  currentSite: SiteStateModel | undefined;
  currentSection: SiteSectionStateModel | undefined;
  currentEntry: SectionEntry | undefined;
  templateName!: string;
  selectedFile!: SectionEntryGalleryFile | null;
  fileSettingsIsOpen: boolean = true;
  gallerySettingsIsOpen: boolean = true;
  uploadFilesErrors: string[] = [];

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private store: Store,
    private popupService: PopupService,
  ) {
    this.currentSite$ = this.store.select(SitesState.getCurrentSite);
  }

  ngOnInit() {
    // Debounce file selection to allow pending updates to complete first
    this.fileSelectionSubject$
      .pipe(
        debounceTime(200), // Wait 200ms for any pending updates
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((file) => {
        this.setSelectedFile(file);
      });

    this.route.paramMap
      .pipe(
        filter((p) => p.has('section') && p.has('entry_id')),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((params) => {
        const sectionName = params.get('section');
        const entryId = params.get('entry_id');

        combineLatest([
          this.currentSite$,
          this.store
            .select(SiteSettingsState.getCurrentSiteTemplate)
            .pipe(filter((template) => !!template)),
          this.store.select(SiteSectionsState.getCurrentSiteSections).pipe(
            filter((s) => s.length > 0),
            map((s) => s.find((s) => s.name === sectionName)),
          ),
          this.store.select(SectionEntriesState.getCurrentSiteEntries).pipe(
            filter((e) => e.length > 0),
            map((e) =>
              e.find((e) => e.sectionName === sectionName && e.id === entryId),
            ),
          ),
        ])
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe(([site, template, section, entry]) => {
            this.currentSite = site;
            this.currentSection = section;
            this.currentEntry = entry;
            this.templateName = template!.split('-').shift()!;

            this.setSelectedFile();
          });
      });
  }

  onFileClick(file: SectionEntryGalleryFile) {
    // Emit to the debounced subject instead of calling setSelectedFile directly
    this.fileSelectionSubject$.next(file);
  }

  updateFile(e: SettingUpdate) {
    const index = this.currentEntry!['mediaCacheData']['file'].findIndex(
      (f) => f === this.selectedFile,
    );
    const path = `${this.currentSite!.name}/entry/${this.currentEntry!.sectionName}/${this.currentEntry!.id}/mediaCacheData/file/${index}/${e.field}`;
    this.store.dispatch(new UpdateEntryGalleryFileAction(path, e.value));
  }

  updateVideoPosterFile(e: SettingUpdate) {
    this.store.dispatch(
      new UpdateEntryGalleryVideoPosterAction(
        this.currentSite!.name,
        this.currentEntry!.sectionName,
        this.currentEntry!.id,
        this.selectedFile!['@attributes'].src,
        e.value as File,
      ),
    );
  }

  updateGallerySettings(e: SettingUpdate) {
    const path = `${this.currentSite!.name}/entry/${this.currentEntry!.sectionName}/${this.currentEntry!.id}/mediaCacheData/@attributes/${e.field}`;
    this.store.dispatch(new UpdateSectionEntryAction(path, e.value));
  }

  setSelectedFile(selectedFile: SectionEntryGalleryFile | null = null) {
    const file = this.currentEntry?.mediaCacheData?.file;
    if (!file || file.length === 0) {
      this.selectedFile = null;
      return;
    }

    const lookupFile = selectedFile || this.selectedFile;
    if (lookupFile) {
      const selectedFile = this.currentEntry!.mediaCacheData.file.find(
        (f) => f['@attributes'].src === lookupFile['@attributes'].src,
      );

      if (selectedFile) {
        this.selectedFile = selectedFile;
        return;
      }
    }

    this.selectedFile = this.currentEntry!.mediaCacheData.file[0];
  }

  uploadFiles(files: File[]) {
    this.uploadFilesErrors = [];

    files.map((file) => {
      this.store
        .dispatch(
          new AddEntryGalleryFileAction(
            this.currentSite!.name,
            this.currentEntry!.sectionName,
            this.currentEntry!.id,
            file,
          ),
        )
        .pipe(take(1))
        .subscribe(
          () => {},
          (error) => {
            this.uploadFilesErrors.push(error.error.error);
          },
        );
    });
  }

  identifyGalleryItem(_: number, item: SectionEntryGalleryFile) {
    return item['@attributes'].src;
  }

  reorder(orderChangeEvent: NgsgOrderChange<SectionEntryGalleryFile>) {
    if (orderChangeEvent.currentOrder.length < 2) {
      return;
    }
    this.store.dispatch(
      new OrderEntryGalleryFilesAction(
        this.currentSite!.name,
        this.currentEntry!.sectionName,
        this.currentEntry!.id,
        orderChangeEvent.currentOrder.map((f) => f['@attributes'].src),
      ),
    );
  }

  openCropItemPage(event: MouseEvent, fileName: string) {
    event.stopPropagation();
    const image_order = this.currentEntry!.mediaCacheData.file.findIndex(
      (file) => file['@attributes'].src === fileName,
    );
    const url = `/media/image/${this.currentEntry!.sectionName}/${this.currentEntry!.id}/${image_order}`;
    this.router.navigate([url], { queryParamsHandling: 'preserve' });
  }

  deleteItem(event: MouseEvent, file: string) {
    event.stopPropagation();
    this.popupService.showPopup({
      type: 'warn',
      content: 'Are you sure you want to delete this item?',
      showOverlay: true,
      actions: [
        {
          type: 'primary',
          label: 'OK',
          callback: (popupService) => {
            this.store.dispatch(
              new DeleteEntryGalleryFileAction(
                this.currentSite!.name,
                this.currentEntry!.sectionName,
                this.currentEntry!.id,
                file,
              ),
            );

            popupService.closePopup();
          },
        },
        {
          label: 'Cancel',
        },
      ],
    });
  }

  closeEditor() {
    this.router.navigate(['/'], { queryParamsHandling: 'preserve' });
  }
}
