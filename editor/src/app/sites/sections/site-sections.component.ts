import {
  afterNextRender,
  Component,
  Injector,
  OnInit,
  QueryList,
  ViewChildren,
} from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { CdkDragDrop, moveItemInArray } from '@angular/cdk/drag-drop';
import { Store } from '@ngxs/store';
import { Observable, combineLatest } from 'rxjs';
import { filter, map, shareReplay, take } from 'rxjs/operators';
import { SiteSectionStateModel } from './sections-state/site-sections-state.model';
import { AppState } from '../../app-state/app.state';
import { SiteTemplatesState } from '../template-settings/site-templates.state';
import { SiteSectionsState } from './sections-state/site-sections.state';
import { SiteSettingsState } from '../settings/site-settings.state';
import { camel2Words } from '../../shared/helpers';
import { SiteTemplateSettingsState } from '../template-settings/site-template-settings.state';
import { UpdateInputFocus } from '../../app-state/app.actions';
import {
  UpdateSiteSectionAction,
  CreateSectionAction,
  CloneSectionAction,
  RenameSiteSectionAction,
  ReOrderSiteSectionsAction,
} from './sections-state/site-sections.actions';
import { SettingConfigModel, SettingModel } from '../../shared/interfaces';
import { TemplateTranslationsModel } from '../template-settings/site-templates.interface';
import { SectionComponent } from './section.component';
import { SubsectionsSidebarService } from './subsections-sidebar.service';

interface SectionData {
  section: SiteSectionStateModel;
  params: {
    setting: SettingModel;
    config: SettingConfigModel;
  }[];
}

@Component({
  selector: 'berta-site-sections',
  template: `
    <div
      class="berta-site-sections"
      cdkDropList
      (cdkDropListDropped)="onDrop($event)"
    >
      @for (sd of sectionsList; track sd) {
        <berta-section
          cdkDrag
          [section]="sd.section"
          [isExpanded]="sd.section.name === currentSection"
          [params]="sd.params"
          [isBlocksTemplate]="(isBlocksTemplate$ | async) ?? false"
          [templateSectionTypes]="(sectionTypes$ | async)!"
          [translations]="(translations$ | async)!"
          (inputFocus)="updateComponentFocus($event)"
          (update)="updateSection(sd, $event)"
          (clone)="cloneSection(sd.section)"
        ></berta-section>
      }
    </div>
    <button type="button" class="button" (click)="createSection()">
      Create new section
    </button>
  `,
  standalone: false,
})
export class SiteSectionsComponent implements OnInit {
  // Going from /sections to /sections/:section replaces this component, so
  // the section whose title gets the cursor after navigating is kept here
  private static pendingTitleFocus: string | null = null;

  @ViewChildren(SectionComponent)
  sectionComponents!: QueryList<SectionComponent>;

  sectionsData$!: Observable<SectionData[]>;
  sectionsList!: SectionData[];
  sectionTypes$!: Observable<{ value: string; title: string }[]>;
  translations$!: Observable<TemplateTranslationsModel | undefined>;
  isBlocksTemplate$!: Observable<boolean>;
  currentSection!: string | null;

  constructor(
    private store: Store,
    private router: Router,
    private route: ActivatedRoute,
    private injector: Injector,
    private subsectionsSidebar: SubsectionsSidebarService,
  ) {}

  ngOnInit() {
    this.sectionTypes$ = this.store
      .select(SiteTemplatesState.getCurrentTemplateSectionTypes)
      .pipe(
        map((sectionTypes) => {
          return Object.keys(sectionTypes || {}).map((sectionType) => {
            return {
              value: sectionType,
              title: sectionTypes![sectionType].title,
            };
          });
        }),
        shareReplay(1), // Reuse the same observable for all sections
      );

    this.isBlocksTemplate$ = this.store
      .select(SiteSettingsState.getCurrentSiteTemplate)
      .pipe(
        map((template) => !!template?.startsWith('blocks-')),
        shareReplay(1),
      );

    this.translations$ = this.store
      .select(SiteTemplatesState.getCurrentTemplateSectionTranslations)
      .pipe(
        shareReplay(1), // Reuse the same observable for all sections)
      );

    this.sectionsData$ = combineLatest([
      this.store.select(SiteSectionsState.getCurrentSiteSections),
      this.store.select(SiteTemplatesState.getCurrentTemplateSectionTypes),
      this.store.select(SiteTemplateSettingsState.getIsResponsive),
    ]).pipe(
      filter(([sections, sectionTypes]) => !!sections && !!sectionTypes),
      map(([sections, loadedSectionTypes, isResponsive]) => {
        // The filter above lets only loaded section types through
        const sectionTypes = loadedSectionTypes!;
        return sections.map((section) => {
          if (
            section['@attributes'] &&
            sectionTypes[section['@attributes'].type!]
          ) {
            const params =
              (sectionTypes[section['@attributes'].type!] &&
                sectionTypes[section['@attributes'].type!].params) ||
              {};

            return {
              section,
              params: Object.keys(params)
                .filter((param) => {
                  // Filter out params according to other settings
                  if (
                    !isResponsive &&
                    ['default', 'shop'].indexOf(section['@attributes']!.type!) >
                      -1 &&
                    ['columns', 'entryMaxWidth', 'entryPadding'].indexOf(
                      param,
                    ) > -1
                  ) {
                    return false;
                  }
                  return true;
                })
                .map((param) => {
                  // A section stores its section type's params under their own names
                  const value = (
                    section as unknown as { [param: string]: string | number }
                  )[param];

                  return {
                    setting: {
                      slug: param,
                      value: !value && value !== 0 ? '' : value,
                    },
                    config: params[param],
                  };
                })
                .map((param) => {
                  // generate titles
                  if (!param.config.title && param.config.html_before) {
                    const wrapper = document.createElement('div');
                    wrapper.innerHTML = param.config.html_before;
                    return {
                      ...param,
                      config: { ...param.config, title: wrapper.innerText },
                    };
                  } else if (!param.config.title) {
                    return {
                      ...param,
                      config: {
                        ...param.config,
                        title: camel2Words(param.setting.slug),
                      },
                    };
                  }
                  return param;
                })
                .map((param) => {
                  // Assign default values:
                  if (param.setting.value || param.setting.value === 0) {
                    return param;
                  }

                  return {
                    ...param,
                    setting: {
                      ...param.setting,
                      value:
                        param.config.default || param.config.default === 0
                          ? param.config.default
                          : '',
                    },
                  };
                }),
            };
          }

          return { section, params: [] };
        });
      }),
    );

    this.sectionsData$.subscribe((sectionsData) => {
      this.sectionsList = [...sectionsData];
    });

    this.route.paramMap.subscribe((params) => {
      this.currentSection = params.get('section');

      // One settings panel is open at a time: a section's closes a subsection's
      if (this.currentSection) {
        this.subsectionsSidebar.expanded.set(null);
      }

      if (
        this.currentSection &&
        this.currentSection === SiteSectionsComponent.pendingTitleFocus
      ) {
        SiteSectionsComponent.pendingTitleFocus = null;
        this.focusSectionTitle(this.currentSection);
      }
    });
  }

  updateComponentFocus(isFocused: boolean) {
    this.store.dispatch(new UpdateInputFocus(isFocused));
  }

  createSection() {
    this.store.dispatch(new CreateSectionAction()).subscribe({
      next: () => this.openNewSection(this.getLastSection().name),
      error: (error) => console.error(error),
    });
  }

  cloneSection(section: SiteSectionStateModel) {
    this.store.dispatch(new CloneSectionAction(section)).subscribe({
      next: () => this.openNewSection(this.getLastSection().name),
      error: (error) => console.error(error),
    });
  }

  private getLastSection(): SiteSectionStateModel {
    const currentSite = this.store.selectSnapshot(AppState.getSite)!;
    return this.store
      .selectSnapshot((state): SiteSectionStateModel[] => state.siteSections)
      .filter((section) => section.site_name === currentSite)
      .reduce((prev, current) => {
        return prev.order > current.order ? prev : current;
      });
  }

  // Opens the section's settings, shows its page in the preview and
  // puts the cursor in its title
  private openNewSection(sectionName: string) {
    SiteSectionsComponent.pendingTitleFocus = sectionName;
    this.router.navigate(['/sections', sectionName], {
      queryParams: { section: sectionName },
      queryParamsHandling: 'merge',
    });
  }

  private focusSectionTitle(sectionName: string) {
    afterNextRender(
      () => {
        this.sectionComponents
          .find((component) => component.section.name === sectionName)
          ?.focusTitle();
      },
      { injector: this.injector },
    );
  }

  updateSection(
    sectionData: SectionData,
    updateEvent: { section: string | number; data: { [k: string]: any } },
  ) {
    const field = Object.keys(updateEvent.data)[0];

    if (field === 'title') {
      this.store
        .dispatch(
          new RenameSiteSectionAction(
            sectionData.section,
            parseInt(String(updateEvent.section), 10),
            updateEvent.data,
          ),
        )
        .subscribe({
          next: () => {
            const currentSite = this.store.selectSnapshot(AppState.getSite)!;
            const updatedSection = this.store
              .selectSnapshot(
                (state): SiteSectionStateModel[] => state.siteSections,
              )
              .find((section) => {
                return (
                  section.site_name === currentSite &&
                  section.order === sectionData.section.order
                );
              });

            this.route.queryParams
              .pipe(
                take(1),
                map((query) => {
                  const obj: {
                    query?: { section: string };
                    params?: string[];
                  } = {};

                  if (
                    query.section &&
                    query.section === sectionData.section.name
                  ) {
                    obj['query'] = { section: updatedSection!.name };
                  }

                  if (this.currentSection === sectionData.section.name) {
                    obj['params'] = ['/sections', updatedSection!.name];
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
                  replaceUrl: true,
                  queryParams: qParams,
                  queryParamsHandling: 'merge',
                });
              });
          },
          error: (error) => console.error(error),
        });
    } else {
      this.store.dispatch(
        new UpdateSiteSectionAction(
          sectionData.section.site_name,
          parseInt(String(updateEvent.section), 10),
          updateEvent.data,
        ),
      );
    }
  }

  onDrop(event: CdkDragDrop<string[]>) {
    if (event.previousIndex === event.currentIndex) {
      return;
    }

    moveItemInArray(this.sectionsList, event.previousIndex, event.currentIndex);
    this.store.dispatch(
      new ReOrderSiteSectionsAction(event.previousIndex, event.currentIndex),
    );
  }
}
