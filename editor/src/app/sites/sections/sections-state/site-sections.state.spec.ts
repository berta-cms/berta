import { TestBed } from '@angular/core/testing';
import { Actions, StateContext, Store } from '@ngxs/store';
import { of } from 'rxjs';

import { SiteSectionsState } from './site-sections.state';
import { SiteSectionStateModel } from './site-sections-state.model';
import {
  DeleteSubsectionAction,
  OrderSubsectionsAction,
  RenameSiteSectionAction,
  UpdateSubsectionAction,
} from './site-sections.actions';
import { AppState } from '../../../app-state/app.state';
import { AppStateService } from '../../../app-state/app-state.service';
import { UpdateAppStateAction } from '../../../app-state/app.actions';
import { FileUploadService } from '../../shared/file-upload.service';

describe('SiteSectionsState', () => {
  const SECTIONS = [
    { name: 'untitled-1', title: '', order: 0, site_name: '' },
    { name: 'about', title: 'About', order: 1, site_name: '' },
  ] as SiteSectionStateModel[];

  let dispatch: jasmine.Spy;

  const rename = (currentSection: string, section: SiteSectionStateModel) => {
    dispatch = jasmine.createSpy('dispatch');
    const sync = jasmine
      .createSpy('sync')
      .and.returnValue(of({ section: { title: 'News', name: 'news' } }));
    const store = {
      selectSnapshot: (selector: unknown) =>
        selector === AppState.getSite
          ? ''
          : selector === AppState.getSection
            ? currentSection
            : null,
    } as unknown as Store;
    const state = TestBed.runInInjectionContext(
      () =>
        new SiteSectionsState(
          { sync } as unknown as AppStateService,
          {} as Actions,
          store,
          {} as FileUploadService,
        ),
    );
    const context = {
      getState: () => SECTIONS,
      setState: jasmine.createSpy('setState'),
      dispatch,
    } as unknown as StateContext<SiteSectionStateModel[]>;

    state
      .renameSiteSection(
        context,
        new RenameSiteSectionAction(section, section.order, { title: 'News' }),
      )
      .subscribe();
  };

  const appStateUpdates = () =>
    dispatch.calls
      .allArgs()
      .map(([action]) => action)
      .filter((action) => action instanceof UpdateAppStateAction);

  it('moves the current section to its new name when it is renamed', () => {
    rename('untitled-1', SECTIONS[0]);

    expect(appStateUpdates().map((action) => action.payload)).toEqual([
      { section: 'news' },
    ]);
  });

  it('keeps the current section when another section is renamed', () => {
    rename('about', SECTIONS[0]);

    expect(appStateUpdates()).toEqual([]);
  });

  describe('subsections', () => {
    const PRINTS = { name: 'prints', title: 'Prints' };
    const TEAM = { name: 'team', title: 'Team' };
    const WITH_SUBSECTIONS = [
      SECTIONS[0],
      { ...SECTIONS[1], subsections: { subsection: [PRINTS, TEAM] } },
    ] as SiteSectionStateModel[];

    let sync: jasmine.Spy;
    let setState: jasmine.Spy;
    let subsectionsState: SiteSectionsState;
    let context: StateContext<SiteSectionStateModel[]>;

    const setUp = (response: object, shown: [string, string | null]) => {
      dispatch = jasmine.createSpy('dispatch');
      sync = jasmine.createSpy('sync').and.returnValue(of(response));
      setState = jasmine.createSpy('setState');
      const store = {
        selectSnapshot: (selector: unknown) =>
          selector === AppState.getSite
            ? ''
            : selector === AppState.getSection
              ? shown[0]
              : selector === AppState.getSubsection
                ? shown[1]
                : null,
      } as unknown as Store;
      subsectionsState = TestBed.runInInjectionContext(
        () =>
          new SiteSectionsState(
            { sync } as unknown as AppStateService,
            {} as Actions,
            store,
            {} as FileUploadService,
          ),
      );
      context = {
        getState: () => WITH_SUBSECTIONS,
        setState,
        dispatch,
      } as unknown as StateContext<SiteSectionStateModel[]>;
    };

    /** The about section as the state was last set */
    const about = () =>
      (setState.calls.mostRecent().args[0] as SiteSectionStateModel[])[1];

    it('renames a subsection and goes on showing it under its new name', () => {
      const renamed = { name: 'prints-sold', title: 'Prints sold' };
      setUp(
        {
          subsection: renamed,
          oldName: 'prints',
          subsections: [renamed, TEAM],
        },
        ['about', 'prints'],
      );

      subsectionsState
        .updateSubsection(
          context,
          new UpdateSubsectionAction(
            '',
            'about',
            'prints',
            'title',
            'Prints sold',
          ),
        )
        .subscribe();

      expect(sync).toHaveBeenCalledOnceWith(
        'sectionSubsections',
        {
          site: '',
          section: 'about',
          subsection: 'prints',
          field: 'title',
          value: 'Prints sold',
        },
        'PATCH',
      );
      expect(about().subsections).toEqual({ subsection: [renamed, TEAM] });
      expect(appStateUpdates().map((action) => action.payload)).toEqual([
        { subsection: 'prints-sold' },
      ]);
    });

    it('keeps the shown subsection when another one is renamed', () => {
      const renamed = { name: 'prints-sold', title: 'Prints sold' };
      setUp(
        {
          subsection: renamed,
          oldName: 'prints',
          subsections: [renamed, TEAM],
        },
        ['about', 'team'],
      );

      subsectionsState
        .updateSubsection(
          context,
          new UpdateSubsectionAction(
            '',
            'about',
            'prints',
            'title',
            'Prints sold',
          ),
        )
        .subscribe();

      expect(appStateUpdates()).toEqual([]);
    });

    it('shows the new order at once and sends it', () => {
      setUp({ subsections: [TEAM, PRINTS] }, ['about', null]);

      subsectionsState
        .orderSubsections(
          context,
          new OrderSubsectionsAction('', 'about', ['team', 'prints']),
        )
        .subscribe();

      expect(
        (setState.calls.first().args[0] as SiteSectionStateModel[])[1]
          .subsections,
      ).toEqual({ subsection: [TEAM, PRINTS] });
      expect(sync).toHaveBeenCalledOnceWith(
        'sectionSubsections',
        { site: '', section: 'about', subsections: ['team', 'prints'] },
        'PUT',
      );
    });

    it('leaves a section without subsections after deleting its last one', () => {
      setUp({ subsections: [] }, ['about', null]);

      subsectionsState
        .deleteSubsection(
          context,
          new DeleteSubsectionAction('', 'about', 'prints'),
        )
        .subscribe();

      expect('subsections' in about()).toBeFalse();
      expect(about().name).toBe('about');
    });
  });
});
