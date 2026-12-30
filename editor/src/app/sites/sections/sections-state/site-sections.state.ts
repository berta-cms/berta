import { get } from 'lodash';
import { concat } from 'rxjs';
import { take, switchMap, tap } from 'rxjs/operators';
import {
  Store,
  State,
  Action,
  StateContext,
  Selector,
  NgxsOnInit,
  Actions,
  ofActionSuccessful,
} from '@ngxs/store';

import { assignByPath } from '../../../shared/helpers';
import {
  SiteSectionBackgroundFile,
  SiteSectionStateModel,
  SiteSubsectionModel,
} from './site-sections-state.model';
import { subsectionsOf } from '../../../blocks/block-site';
import { AppStateService } from '../../../app-state/app-state.service';
import { AppState } from '../../../app-state/app.state';
import { UpdateAppStateAction } from '../../../app-state/app.actions';
import {
  UpdateSiteSectionAction,
  UpdateSiteSectionFromSyncAction,
  CreateSubsectionAction,
  UpdateSubsectionAction,
  OrderSubsectionsAction,
  DeleteSubsectionAction,
  DeleteSiteSectionsAction,
  RenameSiteSectionsSitenameAction,
  DeleteSiteSectionAction,
  CreateSectionAction,
  CloneSectionAction,
  RenameSiteSectionAction,
  AddSiteSectionsAction,
  ResetSiteSectionsAction,
  InitSiteSectionsAction,
  ReplaceSiteSectionsAction,
  UpdateSiteSectionBackgroundFromSyncAction,
  AddSiteSectionAction,
  ReOrderSiteSectionsAction,
  OrderSiteSectionBackgroundAction,
  DeleteSiteSectionBackgroundFileAction,
  AddSiteSectionBackgroundFileAction,
  UpdateSectionBackgroundFileAction,
  UpdateSiteSectionByPathAction,
  SwapContentsSitesSectionsAction,
} from './site-sections.actions';
import {
  DeleteSectionTagsAction,
  RenameSectionTagsAction,
  AddSectionTagsAction,
} from '../tags/section-tags.actions';
import {
  DeleteSectionEntriesAction,
  RenameSectionEntriesAction,
  AddSectionEntriesAction,
} from '../entries/entries-state/section-entries.actions';
import { UserLoginAction } from '../../../user/user.actions';
import { FileUploadService } from '../../shared/file-upload.service';
import { Injectable } from '@angular/core';

/**
 * The server's answer to a change of a section's subsections: their list as saved, and a changed subsection with its
 * name before the change
 */
interface SubsectionsResponse {
  subsections: SiteSubsectionModel[];
  subsection?: SiteSubsectionModel;
  oldName?: string | null;
}

@State<SiteSectionStateModel[]>({
  name: 'siteSections',
  defaults: [],
})
@Injectable()
export class SiteSectionsState implements NgxsOnInit {
  @Selector([SiteSectionsState, AppState.getSite])
  static getCurrentSiteSections(
    state: SiteSectionStateModel[],
    site: string | null,
  ): SiteSectionStateModel[] {
    return state
      .filter((section) => {
        return section.site_name === site;
      })
      .sort((sectionA, sectionB) => (sectionA.order > sectionB.order ? 1 : -1));
  }

  @Selector([SiteSectionsState.getCurrentSiteSections])
  static getCurrentSiteShopSections(
    sections: SiteSectionStateModel[],
  ): SiteSectionStateModel[] {
    return sections.filter(
      (section) => section['@attributes']?.type === 'shop',
    );
  }

  constructor(
    private appStateService: AppStateService,
    private actions$: Actions,
    private store: Store,
    private fileUploadService: FileUploadService,
  ) {}

  ngxsOnInit({ dispatch }: StateContext<SiteSectionStateModel[]>) {
    concat(
      this.appStateService.getInitialState('', 'site_sections').pipe(take(1)),
      this.actions$.pipe(
        ofActionSuccessful(UserLoginAction),
        switchMap(() => {
          return this.appStateService
            .getInitialState('', 'site_sections')
            .pipe(take(1));
        }),
      ),
    ).subscribe((sections) => {
      dispatch(new InitSiteSectionsAction(sections));
    });
  }

  @Action(CreateSectionAction)
  createSection(
    { dispatch }: StateContext<SiteSectionStateModel[]>,
    action: CreateSectionAction,
  ) {
    const siteName = this.store.selectSnapshot(AppState.getSite)!;
    const data = {
      name: action.section ? action.section.name : null,
      site: siteName,
      title: action.section ? action.section.title : null,
    };

    return this.appStateService.sync('siteSections', data, 'POST').pipe(
      tap((response) => {
        if (response.error_message) {
          // @TODO handle error message
          console.error(response.error_message);
        } else {
          const newSiteSection: SiteSectionStateModel = response.section;

          dispatch(new AddSiteSectionAction(newSiteSection));

          if (response.entries && response.entries.length) {
            dispatch(new AddSectionEntriesAction(siteName, response.entries));
          }

          if (response.tags && response.tags) {
            dispatch(new AddSectionTagsAction(siteName, response.tags));
          }
        }
      }),
    );
  }

  @Action(AddSiteSectionAction)
  addSiteSection(
    { getState, setState }: StateContext<SiteSectionStateModel[]>,
    action: AddSiteSectionAction,
  ) {
    const state = getState();
    setState([...state, action.section]);
  }

  @Action(AddSiteSectionsAction)
  addSiteSections(
    { getState, setState }: StateContext<SiteSectionStateModel[]>,
    action: AddSiteSectionsAction,
  ) {
    const state = getState();
    setState([...state, ...action.sections]);
  }

  @Action(CloneSectionAction)
  cloneSection(
    { dispatch }: StateContext<SiteSectionStateModel[]>,
    action: CloneSectionAction,
  ) {
    return dispatch(new CreateSectionAction(action.section));
  }

  @Action(UpdateSiteSectionAction)
  updateSiteSection(
    { getState, setState }: StateContext<SiteSectionStateModel[]>,
    action: UpdateSiteSectionAction,
  ) {
    // @todo rewite this path lookup from payload
    const fieldKeys = [Object.keys(action.payload)[0]];
    if (action.payload[fieldKeys[0]] instanceof Object) {
      fieldKeys.push(Object.keys(action.payload[fieldKeys[0]])[0]);
    }
    const field = fieldKeys.join('/');
    const path = action.site + '/section/' + action.order + '/' + field;
    const value = get(action.payload, fieldKeys.join('.'));

    const data = {
      path: path,
      value: value,
    };

    return this.appStateService.sync('siteSections', data).pipe(
      tap((response) => {
        if (response.error_message) {
          // @TODO handle error message
          console.error(response.error_message);
        } else {
          const state = getState();
          setState(
            state.map((section) => {
              if (
                section.site_name !== action.site ||
                section.order !== action.order
              ) {
                return section;
              }
              /* Quick workaround for deep settings: */
              if (action.payload['@attributes']) {
                // sometimes we are getting numbers as action payload. But there are places in code where we need strings. Like '1'.
                const attrNames = Object.keys(action.payload['@attributes']);
                attrNames.forEach(
                  (key) =>
                    (action.payload['@attributes'][key] =
                      action.payload['@attributes'][key] + ''),
                );

                /** @todo rebuild this recursive */
                const attributes = {
                  ...section['@attributes'],
                  ...action.payload['@attributes'],
                };
                return {
                  ...section,
                  ...action.payload,
                  ...{ '@attributes': attributes },
                };
              }
              return { ...section, ...action.payload }; // Deep set must be done here for complex properties
            }),
          );
        }
      }),
    );
  }

  @Action(UpdateSiteSectionByPathAction)
  updateSiteSectionByPath(
    { setState, getState }: StateContext<SiteSectionStateModel[]>,
    action: UpdateSiteSectionByPathAction,
  ) {
    return this.appStateService
      .sync('siteSections', {
        path: action.path,
        value: action.payload,
      })
      .pipe(
        tap((response) => {
          if (response.error_message) {
            // @TODO handle error message
            console.error(response.error_message);
          } else {
            const state = getState();
            const path = action.path.split('/');
            const [currentSite, _, sectionOrder] = path;
            const siteName = currentSite === '0' ? '' : currentSite;

            setState(
              state.map((section) => {
                if (
                  section.site_name !== siteName ||
                  section.order !== parseInt(sectionOrder, 10)
                ) {
                  return section;
                }

                return assignByPath(
                  section,
                  path.slice(3).join('/'),
                  action.payload,
                );
              }),
            );
          }
        }),
      );
  }

  @Action(UpdateSiteSectionFromSyncAction)
  updateSiteSettingsFromSync(
    { setState, getState }: StateContext<SiteSectionStateModel[]>,
    action: UpdateSiteSectionFromSyncAction,
  ) {
    return this.appStateService
      .sync('siteSections', {
        path: action.path,
        value: action.payload,
      })
      .pipe(
        tap((response) => {
          if (response.error_message) {
            /* This should probably be handled in sync */
            console.error(response.error_message);
          } else {
            const state = getState();
            const path = action.path.split('/');
            const [currentSite, _, sectionOrder] = path;
            const siteName = currentSite === '0' ? '' : currentSite;

            setState(
              state.map((section) => {
                if (
                  section.site_name !== siteName ||
                  section.order !== parseInt(sectionOrder, 10)
                ) {
                  return section;
                }

                return assignByPath(
                  section,
                  path.slice(3).join('/'),
                  action.payload,
                );
              }),
            );
          }
        }),
      );
  }

  @Action(UpdateSiteSectionBackgroundFromSyncAction)
  updateSiteSectionBackgroundFromSync(
    { getState, setState }: StateContext<SiteSectionStateModel[]>,
    action: UpdateSiteSectionBackgroundFromSyncAction,
  ) {
    return this.appStateService
      .sync(
        'siteSectionBackgrounds',
        {
          site: action.site,
          section: action.section,
          files: action.files,
        },
        'PUT',
      )
      .pipe(
        tap((response) => {
          if (response.error_message) {
            // @TODO handle error message
            console.error(response.error_message);
          } else {
            const state = getState();

            setState(
              state.map((section) => {
                if (
                  section.site_name !== action.site ||
                  section.name !== action.section
                ) {
                  return section;
                }

                const mediaCacheData = {
                  ...section.mediaCacheData,
                  file: response.files,
                };
                return {
                  ...section,
                  mediafolder: response.mediafolder,
                  mediaCacheData: mediaCacheData,
                };
              }),
            );
          }
        }),
      );
  }

  @Action(OrderSiteSectionBackgroundAction)
  orderSiteSectionBackground(
    { getState, setState }: StateContext<SiteSectionStateModel[]>,
    action: OrderSiteSectionBackgroundAction,
  ) {
    return this.appStateService
      .sync(
        'siteSectionBackgrounds',
        {
          site: action.site,
          section: action.section,
          files: action.files,
        },
        'PUT',
      )
      .pipe(
        tap((response) => {
          if (response.error_message) {
            // @TODO handle error message
            console.error(response.error_message);
          } else {
            const state = getState();

            setState(
              state.map((section) => {
                if (
                  section.site_name !== action.site ||
                  section.name !== action.section
                ) {
                  return section;
                }

                const mediaCacheData = {
                  ...section.mediaCacheData,
                  file: response.files,
                };
                return {
                  ...section,
                  mediafolder: response.mediafolder,
                  mediaCacheData: mediaCacheData,
                };
              }),
            );
          }
        }),
      );
  }

  @Action(DeleteSiteSectionBackgroundFileAction)
  deleteSiteSectionBackgroundFile(
    { getState, setState }: StateContext<SiteSectionStateModel[]>,
    action: DeleteSiteSectionBackgroundFileAction,
  ) {
    return this.appStateService
      .sync(
        'siteSectionBackgrounds',
        {
          site: action.site,
          section: action.section,
          file: action.file,
        },
        'DELETE',
      )
      .pipe(
        tap((response) => {
          if (response.error_message) {
            // @TODO handle error message
            console.error(response.error_message);
          } else {
            const state = getState();

            setState(
              state.map((section) => {
                if (
                  section.site_name !== action.site ||
                  section.name !== action.section
                ) {
                  return section;
                }

                const mediaCacheData = {
                  ...section.mediaCacheData,
                  file: section.mediaCacheData!.file!.filter(
                    (f) => f['@attributes'].src !== response.file,
                  ),
                };
                return { ...section, mediaCacheData: mediaCacheData };
              }),
            );
          }
        }),
      );
  }

  @Action(AddSiteSectionBackgroundFileAction)
  addSiteSectionBackgroundFile(
    { getState, setState }: StateContext<SiteSectionStateModel[]>,
    action: AddSiteSectionBackgroundFileAction,
  ) {
    const data = {
      path: `${action.site}/section/${action.section}`,
      value: action.file,
    };

    return this.fileUploadService.upload('siteSectionBackgrounds', data).pipe(
      tap((response) => {
        if (response.error_message) {
          // @TODO handle error message
          console.error(response.error_message);

          return response.error_message;
        } else {
          const state = getState();

          setState(
            state.map((section) => {
              if (
                section.site_name !== action.site ||
                section.name !== action.section
              ) {
                return section;
              }

              const newFile: SiteSectionBackgroundFile = {
                '@value': '',
                '@attributes': {
                  type: response.type,
                  src: response.filename,
                  width: response.width,
                  height: response.height,
                },
              };

              const mediaCacheData = {
                ...section.mediaCacheData,
                file: [
                  ...(section.mediaCacheData && section.mediaCacheData.file
                    ? section.mediaCacheData.file
                    : []),
                  newFile,
                ],
              };

              return {
                ...section,
                mediafolder: response.mediafolder,
                mediaCacheData: mediaCacheData,
              };
            }),
          );
        }
      }),
    );
  }

  @Action(UpdateSectionBackgroundFileAction)
  updateSectionBackgroundFile(
    { setState, getState }: StateContext<SiteSectionStateModel[]>,
    action: UpdateSectionBackgroundFileAction,
  ) {
    return this.appStateService
      .sync('siteSections', {
        path: action.path,
        value: action.payload,
      })
      .pipe(
        tap((response) => {
          if (response.error_message) {
            /* This should probably be handled in sync */
            console.error(response.error_message);
          } else {
            const state = getState();
            const path = action.path.split('/');
            const [currentSite, _, sectionOrder] = path;
            const siteName = currentSite === '0' ? '' : currentSite;

            setState(
              state.map((section) => {
                if (
                  section.site_name !== siteName ||
                  section.order !== parseInt(sectionOrder, 10)
                ) {
                  return section;
                }

                return assignByPath(
                  section,
                  path.slice(3).join('/'),
                  action.payload,
                );
              }),
            );
          }
        }),
      );
  }

  @Action(RenameSiteSectionAction)
  renameSiteSection(
    { getState, setState, dispatch }: StateContext<SiteSectionStateModel[]>,
    action: RenameSiteSectionAction,
  ) {
    const path =
      action.section.site_name + '/section/' + action.order + '/title';
    const data = {
      path: path,
      value: action.payload.title,
    };

    return this.appStateService.sync('siteSections', data).pipe(
      tap((response) => {
        if (response.error_message) {
          // @TODO handle error message
          console.error(response.error_message);
        } else {
          const state = getState();
          setState(
            state.map((section) => {
              if (
                section.site_name !== action.section.site_name ||
                section.order !== action.order
              ) {
                return section;
              }
              return {
                ...section,
                title: response.section.title,
                name: response.section.name,
              };
            }),
          );

          // The preview re-renders when this action completes, before the
          // route catches up with the new name, so the section shown in the
          // preview moves to the new name here.
          if (
            this.store.selectSnapshot(AppState.getSite) ===
              action.section.site_name &&
            this.store.selectSnapshot(AppState.getSection) ===
              action.section.name
          ) {
            dispatch(
              new UpdateAppStateAction({ section: response.section.name }),
            );
          }

          // Section related data rename
          dispatch(
            new RenameSectionTagsAction(
              action.section.site_name,
              action.section,
              response.section.name,
            ),
          );
          dispatch(
            new RenameSectionEntriesAction(
              action.section.site_name,
              action.section,
              response.section.name,
            ),
          );
        }
      }),
    );
  }

  @Action(RenameSiteSectionsSitenameAction)
  renameSiteSectionsSitename(
    { getState, setState }: StateContext<SiteSectionStateModel[]>,
    action: RenameSiteSectionsSitenameAction,
  ) {
    const state = getState();

    setState(
      state.map((section) => {
        if (section.site_name !== action.site.name) {
          return section;
        }
        return { ...section, ...{ site_name: action.siteName } };
      }),
    );
  }

  @Action(SwapContentsSitesSectionsAction)
  swapContentsSitesSections(
    { getState, setState }: StateContext<SiteSectionStateModel[]>,
    action: SwapContentsSitesSectionsAction,
  ) {
    const sections = getState();
    setState(
      sections.map((section) => {
        if (section.site_name === action.payload.siteSlugFrom) {
          return { ...section, site_name: action.payload.siteSlugTo };
        } else if (section.site_name === action.payload.siteSlugTo) {
          return { ...section, site_name: action.payload.siteSlugFrom };
        }
        return section;
      }),
    );
  }

  @Action(ReOrderSiteSectionsAction)
  reOrderSiteSections(
    { getState, setState }: StateContext<SiteSectionStateModel[]>,
    action: ReOrderSiteSectionsAction,
  ) {
    const siteName = this.store.selectSnapshot(AppState.getSite)!;
    const sectionsToSort = this.store.selectSnapshot(
      SiteSectionsState.getCurrentSiteSections,
    );
    const indexToSortBy =
      action.currentOrder < action.payload
        ? action.payload + 0.5
        : action.payload - 0.5;

    sectionsToSort.sort((sectionA, sectionB) => {
      if (
        sectionA.order !== action.currentOrder &&
        sectionB.order !== action.currentOrder
      ) {
        return sectionB.order > sectionA.order ? -1 : 1;
      } else if (sectionA.order === action.currentOrder) {
        return sectionB.order > indexToSortBy ? -1 : 1;
      } else if (sectionB.order === action.currentOrder) {
        return sectionA.order < indexToSortBy ? -1 : 1;
      }

      return 0;
    });

    return this.appStateService
      .sync(
        'siteSections',
        {
          site: siteName,
          sections: sectionsToSort.map((section) => section.name),
        },
        'PUT',
      )
      .pipe(
        tap((response) => {
          if (response.error_message) {
            // @TODO handle error message
            console.error(response.error_message);
          } else {
            const sites = getState();

            setState(
              sites.map((section) => {
                if (
                  (<string[]>response.sections).indexOf(section.name) === -1
                ) {
                  // The order of this section was not updated in this request
                  return section;
                }
                return {
                  ...section,
                  order: (<string[]>response.sections).indexOf(section.name),
                };
              }),
            );
          }
        }),
      );
  }

  @Action(DeleteSiteSectionAction)
  deleteSiteSection(
    { getState, setState, dispatch }: StateContext<SiteSectionStateModel[]>,
    action: DeleteSiteSectionAction,
  ) {
    const data = {
      site: action.section.site_name,
      section: action.section.name,
    };

    return this.appStateService.sync('siteSections', data, 'DELETE').pipe(
      tap((response) => {
        if (response.error_message) {
          // @TODO handle error message
          console.error(response.error_message);
        } else {
          /** @todo: considder triggering `DeleteSiteSectionsAction` to reduce action clutter */
          const state = getState();
          let order = -1;

          setState(
            state
              .filter(
                (section) =>
                  !(
                    section.site_name === response.site &&
                    section.name === response.name
                  ),
              )
              // Update order
              .map((section) => {
                if (section.site_name === response.site) {
                  order++;

                  if (section.order !== order) {
                    return { ...section, ...{ order: order } };
                  }
                }
                return section;
              }),
          );
          dispatch(new DeleteSectionTagsAction(action.section));
          dispatch(new DeleteSectionEntriesAction(action.section));
        }
      }),
    );
  }

  @Action(CreateSubsectionAction)
  createSubsection(
    context: StateContext<SiteSectionStateModel[]>,
    action: CreateSubsectionAction,
  ) {
    return this.syncSubsections(
      context,
      action,
      { title: action.title },
      'POST',
    );
  }

  @Action(UpdateSubsectionAction)
  updateSubsection(
    context: StateContext<SiteSectionStateModel[]>,
    action: UpdateSubsectionAction,
  ) {
    return this.syncSubsections(
      context,
      action,
      {
        subsection: action.subsection,
        field: action.field,
        value: action.value,
      },
      'PATCH',
    ).pipe(
      tap((response) => {
        // The canvas goes on showing a renamed subsection under its new name, before the route catches up with it
        if (
          response.oldName &&
          response.subsection &&
          this.store.selectSnapshot(AppState.getSite) === action.site &&
          this.store.selectSnapshot(AppState.getSection) === action.section &&
          this.store.selectSnapshot(AppState.getSubsection) === response.oldName
        ) {
          context.dispatch(
            new UpdateAppStateAction({ subsection: response.subsection.name }),
          );
        }
      }),
    );
  }

  @Action(OrderSubsectionsAction)
  orderSubsections(
    context: StateContext<SiteSectionStateModel[]>,
    action: OrderSubsectionsAction,
  ) {
    // The new order shows at once, as when sections are dragged
    this.setSubsections(
      context,
      action,
      action.subsections.flatMap(
        (name) =>
          subsectionsOf(
            context
              .getState()
              .find(
                (section) =>
                  section.site_name === action.site &&
                  section.name === action.section,
              ),
          ).find((subsection) => subsection.name === name) ?? [],
      ),
    );

    return this.syncSubsections(
      context,
      action,
      { subsections: action.subsections },
      'PUT',
    );
  }

  @Action(DeleteSubsectionAction)
  deleteSubsection(
    context: StateContext<SiteSectionStateModel[]>,
    action: DeleteSubsectionAction,
  ) {
    return this.syncSubsections(
      context,
      action,
      { subsection: action.subsection },
      'DELETE',
    );
  }

  /**
   * Sends a change of a section's subsections and keeps their list as the server answers it
   */
  private syncSubsections(
    context: StateContext<SiteSectionStateModel[]>,
    action: { site: string; section: string },
    data: { [key: string]: unknown },
    method: 'POST' | 'PATCH' | 'PUT' | 'DELETE',
  ) {
    return this.appStateService
      .sync(
        'sectionSubsections',
        { site: action.site, section: action.section, ...data },
        method,
      )
      .pipe(
        tap((response: SubsectionsResponse) =>
          this.setSubsections(context, action, response.subsections),
        ),
      );
  }

  private setSubsections(
    { getState, setState }: StateContext<SiteSectionStateModel[]>,
    action: { site: string; section: string },
    subsections: SiteSubsectionModel[],
  ) {
    setState(
      getState().map((section) => {
        if (
          section.site_name !== action.site ||
          section.name !== action.section
        ) {
          return section;
        }

        if (!subsections.length) {
          const withoutSubsections = { ...section };
          delete withoutSubsections.subsections;
          return withoutSubsections;
        }

        return { ...section, subsections: { subsection: subsections } };
      }),
    );
  }

  @Action(DeleteSiteSectionsAction)
  deleteSiteSections(
    { getState, setState }: StateContext<SiteSectionStateModel[]>,
    action: DeleteSiteSectionsAction,
  ) {
    const state = getState();
    setState(state.filter((section) => section.site_name !== action.siteName));
  }

  @Action(ResetSiteSectionsAction)
  resetSiteSections({ setState }: StateContext<SiteSectionStateModel[]>) {
    setState([]);
  }

  @Action(InitSiteSectionsAction)
  initSiteSections(
    { setState }: StateContext<SiteSectionStateModel[]>,
    action: InitSiteSectionsAction,
  ) {
    setState(
      action.payload instanceof Array
        ? action.payload.map((section) => SiteSectionsState.withType(section))
        : action.payload,
    );
  }

  @Action(ReplaceSiteSectionsAction)
  replaceSiteSections(
    { getState, setState }: StateContext<SiteSectionStateModel[]>,
    action: ReplaceSiteSectionsAction,
  ) {
    setState([
      ...getState().filter((section) => section.site_name !== action.siteName),
      ...action.sections.map((section) => SiteSectionsState.withType(section)),
    ]);
  }

  /** The section with its type, "default" when the server stores none. */
  private static withType(
    section: SiteSectionStateModel,
  ): SiteSectionStateModel {
    const attributes = section['@attributes'] ?? {};

    return attributes['type']
      ? { ...section, '@attributes': attributes }
      : { ...section, '@attributes': { ...attributes, type: 'default' } };
  }
}
