import { Injectable } from '@angular/core';
import { State, Action, StateContext } from '@ngxs/store';
import { tap } from 'rxjs/operators';

import { AppStateService } from '../../app-state/app-state.service';
import {
  SectionBlocks,
  SectionBlocksStateModel,
} from './section-blocks-state.model';
import {
  LoadSectionBlocksAction,
  MoveSectionBlockAction,
  UpdateSectionBlockAttrsAction,
} from './section-blocks.actions';
import { moveBlock, updateBlockAttrs } from '../block-tree';

@State<SectionBlocksStateModel>({
  name: 'sectionBlocks',
  defaults: {},
})
@Injectable()
export class SectionBlocksState {
  constructor(private appStateService: AppStateService) {}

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

    patchState({
      [action.site]: {
        ...state[action.site],
        [action.section]: {
          ...sectionBlocks,
          blocks: moveBlock(
            sectionBlocks.blocks,
            action.blockId,
            action.parentId,
            action.beforeId,
          ),
        },
      },
    });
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
  }
}
