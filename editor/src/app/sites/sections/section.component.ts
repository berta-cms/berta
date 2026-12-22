import {
  Component,
  ElementRef,
  Input,
  Output,
  EventEmitter,
  inject,
  OnInit,
  ViewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, ActivatedRoute } from '@angular/router';
import { combineLatest } from 'rxjs';
import { take, filter, switchMap, map } from 'rxjs/operators';
import { Store } from '@ngxs/store';
import { PopupService } from '../../popup/popup.service';
import { SiteSectionStateModel } from './sections-state/site-sections-state.model';
import { TemplateTranslationsModel } from '../template-settings/site-templates.interface';
import { DeleteSiteSectionAction } from './sections-state/site-sections.actions';
import { AppState } from '../../app-state/app.state';
import { SettingConfigModel } from '../../shared/interfaces';
import { InlineTextInputComponent } from '../../inputs/inline-text-input.component';
import { SettingUpdate } from '../shared/setting.component';
import { SubsectionsSidebarService } from './subsections-sidebar.service';

@Component({
  selector: 'berta-section',
  template: `
    <div
      class="setting-group"
      [class.is-expanded]="isExpanded"
      [class.is-unpublished]="!isPublished"
      [class.has-subsections-listed]="isUnfolded"
    >
      <h3>
        @if (isBlocksTemplate) {
          @if (canHaveSubsections) {
            <button
              type="button"
              class="fold"
              [attr.title]="
                isUnfolded ? 'Hide subsections' : 'Show subsections'
              "
              [attr.aria-expanded]="isUnfolded"
              (click)="toggleFolding()"
            >
              <svg
                class="fold-icon"
                [class.is-unfolded]="isUnfolded"
                width="10"
                height="6"
                viewBox="0 0 10 6"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <path
                  d="M9 1L4.75736 5.24264L0.514719 1"
                  stroke-width="1.5"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>
            </button>
          } @else {
            <span class="fold" aria-hidden="true"></span>
          }
        }
        <berta-inline-text-input
          [value]="section.title"
          placeholder="Section title"
          [class.clickable-text]="isClickableText"
          (inputFocus)="updateComponentFocus($event)"
          (update)="updateTextField('title', $event)"
          (textClick)="switchSection(section.name)"
        ></berta-inline-text-input>

        <div class="expand"></div>
        <button
          [attr.title]="isPublished ? 'Unpublish' : 'Publish'"
          (click)="
            updateField({
              '@attributes': {
                published: isPublished ? '0' : '1',
              },
            })
          "
        >
          <berta-icon-publish [published]="isPublished"></berta-icon-publish>
        </button>
        <button title="copy" (click)="clone.emit()">
          <bt-icon-clone></bt-icon-clone>
        </button>
        <button title="delete" class="delete" (click)="deleteSection()">
          <bt-icon-delete></bt-icon-delete>
        </button>
        <button
          title="settings"
          [class.active]="isExpanded"
          [routerLink]="['/sections', isExpanded ? '' : section.name]"
          queryParamsHandling="preserve"
        >
          <bt-icon-settings></bt-icon-settings>
        </button>
      </h3>
      <div class="settings">
        <div>
          <div class="setting">
            <berta-select-input
              [label]="translations.sectionTypes?.type"
              [tip]="translations.sectionTypes?.type_tip"
              [value]="section['@attributes']!.type"
              [values]="templateSectionTypes"
              (inputFocus)="updateComponentFocus($event)"
              (update)="updateField({ '@attributes': { type: $event } })"
            ></berta-select-input>
          </div>

          @if (params.length > 0) {
            <div class="section-params">
              @for (param of params; track param) {
                <berta-setting
                  [setting]="param.setting"
                  [config]="param.config"
                  (update)="updateSectionParams($event)"
                ></berta-setting>
              }
            </div>
          }

          <div class="setting">
            <h4>SEO</h4>
          </div>

          <div class="setting">
            <berta-long-text-input
              [label]="'Title'"
              [value]="section.seoTitle"
              (inputFocus)="updateComponentFocus($event)"
              (update)="updateTextField('seoTitle', $event)"
            ></berta-long-text-input>
          </div>

          <div class="setting">
            <berta-long-text-input
              [label]="'Description'"
              [value]="section.seoDescription"
              (inputFocus)="updateComponentFocus($event)"
              (update)="updateTextField('seoDescription', $event)"
            ></berta-long-text-input>
          </div>
        </div>
      </div>
    </div>
    @if (canHaveSubsections) {
      <berta-section-subsections
        [section]="section"
        [unfolded]="isUnfolded"
        (inputFocus)="updateComponentFocus($event)"
      ></berta-section-subsections>
    }
  `,
  styles: [
    `
      :host {
        display: block;
      }

      .expand,
      h3 input[type='text'] {
        flex-grow: 1;
      }
    `,
  ],
  standalone: false,
})
export class SectionComponent implements OnInit {
  @Input('section') section!: SiteSectionStateModel;
  @Input('isExpanded') isExpanded!: boolean;
  @Input('templateSectionTypes')
  templateSectionTypes: SettingConfigModel['values'];
  @Input('translations') translations!: TemplateTranslationsModel;
  @Input('params') params: any[] = [];
  /** Whether the site's template is the blocks template, whose sections, other than links, have subsections */
  @Input() isBlocksTemplate = false;

  get canHaveSubsections() {
    return (
      this.isBlocksTemplate &&
      this.section['@attributes']?.type !== 'external_link'
    );
  }

  /**
   * Whether the section's subsections are listed under its row: never while its settings are open, so the two don't
   * show together
   */
  get isUnfolded(): boolean {
    return (
      this.canHaveSubsections &&
      !this.isExpanded &&
      this.subsectionsSidebar.isUnfolded(
        this.section.site_name,
        this.section.name,
        this.shownSection() === this.section.name,
      )
    );
  }

  get isPublished() {
    return [1, '1'].includes(this.section['@attributes']?.published ?? '');
  }

  @Output() inputFocus = new EventEmitter();
  @Output('update') update = new EventEmitter<{
    section: string | number;
    data: { [k: string]: any };
  }>();
  @Output() clone = new EventEmitter<void>();

  @ViewChild(InlineTextInputComponent) titleInput!: InlineTextInputComponent;

  private readonly subsectionsSidebar = inject(SubsectionsSidebarService);
  private readonly shownSection = toSignal(
    inject(Store).select(AppState.getSection),
  );

  isClickableText!: boolean;

  constructor(
    private store: Store,
    private router: Router,
    private route: ActivatedRoute,
    private popupService: PopupService,
    private elementRef: ElementRef<HTMLElement>,
  ) {}

  ngOnInit() {
    this.isClickableText = !(
      this.section['@attributes']!.type &&
      this.section['@attributes']!.type === 'external_link'
    );
  }

  switchSection(sectionName: string) {
    if (!this.isClickableText) {
      return;
    }
    const siteName = this.store.selectSnapshot(AppState.getSite);
    this.router.navigate([], {
      queryParams: {
        site: siteName ? siteName : null,
        section: sectionName,
        subsection: null,
      },
      queryParamsHandling: 'merge',
    });
  }

  /** Lists the subsections or folds them away; listing them closes the section's settings */
  toggleFolding() {
    const unfolded = !this.isUnfolded;

    this.subsectionsSidebar.setUnfolded(
      this.section.site_name,
      this.section.name,
      unfolded,
    );

    if (unfolded && this.isExpanded) {
      this.router.navigate(['/sections'], { queryParamsHandling: 'preserve' });
    }
  }

  updateComponentFocus(isFocused: boolean) {
    this.inputFocus.emit(isFocused);
  }

  updateTextField(field: string, value: string) {
    const data: { [k: string]: string } = {};
    data[field] = value;

    this.updateField(data);
  }

  updateField(data: { [k: string]: any }) {
    this.update.emit({
      section: this.section.order,
      data,
    });
  }

  updateSectionParams(updateEvent: SettingUpdate) {
    this.updateField({
      [updateEvent.field]: updateEvent.value,
    });
  }

  focusTitle() {
    this.elementRef.nativeElement
      .querySelector('h3')!
      .scrollIntoView({ block: 'nearest' });
    this.titleInput.startEditing();
  }

  deleteSection() {
    this.popupService.showPopup({
      type: 'warn',
      content: 'Are you sure you want to delete this section?',
      showOverlay: true,
      actions: [
        {
          type: 'primary',
          label: 'OK',
          callback: (popupService) => {
            this.store
              .dispatch(new DeleteSiteSectionAction(this.section))
              .pipe(
                switchMap(() => {
                  return combineLatest([
                    this.route.queryParams,
                    this.route.paramMap,
                  ]);
                }),
                take(1),
                map(([query, params]) => {
                  const obj: {
                    query?: { section: null; subsection: null };
                    params?: string[];
                  } = {};

                  if (query.section && query.section === this.section.name) {
                    obj['query'] = { section: null, subsection: null };
                  }

                  if (
                    params.get('section') &&
                    params.get('section') === this.section.name
                  ) {
                    obj['params'] = ['/sections'];
                  }

                  return obj;
                }),
                filter((obj) => !!Object.keys(obj).length),
              )
              .subscribe((obj) => {
                const route =
                  'params' in obj ? Object.values(obj['params']!) : [];
                const qParams = 'query' in obj ? obj['query'] : {};

                this.router.navigate(route, {
                  queryParams: qParams,
                  queryParamsHandling: 'merge',
                });
              });

            popupService.closePopup();
          },
        },
        {
          label: 'Cancel',
        },
      ],
    });
  }
}
