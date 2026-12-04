import { Injectable } from '@angular/core';
import { State, Action, StateContext } from '@ngxs/store';
import { tap } from 'rxjs/operators';

import { AppStateService } from '../../app-state/app-state.service';
import {
  SectionBlocks,
  SectionBlocksStateModel,
} from './section-blocks-state.model';
import { LoadSectionBlocksAction } from './section-blocks.actions';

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
}
