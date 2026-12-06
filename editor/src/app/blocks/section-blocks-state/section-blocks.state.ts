import { Injectable } from '@angular/core';
import { State, Action, StateContext, Store } from '@ngxs/store';
import { EMPTY, Subject } from 'rxjs';
import { catchError, concatMap, tap } from 'rxjs/operators';

import { AppStateService } from '../../app-state/app-state.service';
import {
  SectionBlocks,
  SectionBlocksStateModel,
} from './section-blocks-state.model';
import {
  LoadSectionBlocksAction,
  MoveSectionBlockAction,
  RemoveSectionBlockAction,
  SectionBlocksSavedAction,
  UpdateSectionBlockAttrsAction,
} from './section-blocks.actions';
import { moveBlock, removeBlock, updateBlockAttrs } from '../block-tree';

/**
 * The blocks of the sections loaded in the editor. A change saves the section's blocks right away.
 */
@State<SectionBlocksStateModel>({
  name: 'sectionBlocks',
  defaults: {},
})
@Injectable()
export class SectionBlocksState {
  /** The sections to save, one save after the other */
  private saves$ = new Subject<{ site: string; section: string }>();

  constructor(
    private appStateService: AppStateService,
    private store: Store,
  ) {
    // Each save sends the blocks as they are when it starts, so a later change is never overwritten by an
    // earlier one. A failed save is shown to the user (AppStateService) and the next one still goes.
    this.saves$
      .pipe(
        concatMap(({ site, section }) => {
          const sectionBlocks = this.store.selectSnapshot(
            (state) =>
              (state.sectionBlocks as SectionBlocksStateModel)[site]?.[section],
          );

          if (!sectionBlocks) {
            return EMPTY;
          }

          return this.appStateService
            .sync(
              'sectionBlocks',
              { site, section, blocks: sectionBlocks.blocks },
              'PUT',
            )
            .pipe(
              tap((saved: SectionBlocks) =>
                this.store.dispatch(
                  new SectionBlocksSavedAction(site, section, saved.rev),
                ),
              ),
              catchError(() => EMPTY),
            );
        }),
      )
      .subscribe();
  }

  @Action(LoadSectionBlocksAction)
  loadSectionBlocks(
    { getState, patchState }: StateContext<SectionBlocksStateModel>,
    action: LoadSectionBlocksAction,
  ) {
    return this.appStateService
      .sync(
        'sectionBlocks',
        { site: action.site, section: action.section },
        'GET',
      )
      .pipe(
        tap((sectionBlocks: SectionBlocks) => {
          // Read the state when the response arrives, as other sections may have loaded meanwhile
          const state = getState();

          patchState({
            [action.site]: {
              ...state[action.site],
              [action.section]: sectionBlocks,
            },
          });
        }),
      );
  }

  @Action(MoveSectionBlockAction)
  moveSectionBlock(
    { getState, patchState }: StateContext<SectionBlocksStateModel>,
    action: MoveSectionBlockAction,
  ) {
    const state = getState();
    const sectionBlocks = state[action.site]?.[action.section];

    if (!sectionBlocks) {
      return;
    }

    const blocks = moveBlock(
      sectionBlocks.blocks,
      action.blockId,
      action.parentId,
      action.beforeId,
    );

    // A move moveBlock refuses, as a block into itself
    if (blocks === sectionBlocks.blocks) {
      return;
    }

    patchState({
      [action.site]: {
        ...state[action.site],
        [action.section]: { ...sectionBlocks, blocks },
      },
    });

    this.saves$.next({ site: action.site, section: action.section });
  }

  @Action(RemoveSectionBlockAction)
  removeSectionBlock(
    { getState, patchState }: StateContext<SectionBlocksStateModel>,
    action: RemoveSectionBlockAction,
  ) {
    const state = getState();
    const sectionBlocks = state[action.site]?.[action.section];

    if (!sectionBlocks) {
      return;
    }

    const blocks = removeBlock(sectionBlocks.blocks, action.blockId);

    if (blocks === sectionBlocks.blocks) {
      return;
    }

    patchState({
      [action.site]: {
        ...state[action.site],
        [action.section]: { ...sectionBlocks, blocks },
      },
    });

    this.saves$.next({ site: action.site, section: action.section });
  }

  @Action(UpdateSectionBlockAttrsAction)
  updateSectionBlockAttrs(
    { getState, patchState }: StateContext<SectionBlocksStateModel>,
    action: UpdateSectionBlockAttrsAction,
  ) {
    const state = getState();
    const sectionBlocks = state[action.site]?.[action.section];

    if (!sectionBlocks) {
      return;
    }

    patchState({
      [action.site]: {
        ...state[action.site],
        [action.section]: {
          ...sectionBlocks,
          blocks: updateBlockAttrs(
            sectionBlocks.blocks,
            action.blockId,
            action.attrs,
          ),
        },
      },
    });

    this.saves$.next({ site: action.site, section: action.section });
  }

  @Action(SectionBlocksSavedAction)
  sectionBlocksSaved(
    { getState, patchState }: StateContext<SectionBlocksStateModel>,
    action: SectionBlocksSavedAction,
  ) {
    const state = getState();
    const sectionBlocks = state[action.site]?.[action.section];

    if (!sectionBlocks) {
      return;
    }

    patchState({
      [action.site]: {
        ...state[action.site],
        [action.section]: { ...sectionBlocks, rev: action.rev },
      },
    });
  }
}
