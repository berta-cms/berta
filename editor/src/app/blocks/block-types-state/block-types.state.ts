import { Injectable } from '@angular/core';
import {
  Action,
  Actions,
  NgxsOnInit,
  State,
  StateContext,
  ofActionSuccessful,
} from '@ngxs/store';
import { concat } from 'rxjs';
import { switchMap, take } from 'rxjs/operators';

import { AppStateService } from '../../app-state/app-state.service';
import { UserLoginAction } from '../../user/user.actions';
import { BlockTypesStateModel } from './block-types-state.model';
import { InitBlockTypesAction } from './block-types.actions';

/**
 * The block types the API knows, with the settings their blocks have in the block inspector
 */
@State<BlockTypesStateModel>({
  name: 'blockTypes',
  defaults: {},
})
@Injectable()
export class BlockTypesState implements NgxsOnInit {
  constructor(
    private actions$: Actions,
    private appStateService: AppStateService,
  ) {}

  ngxsOnInit({ dispatch }: StateContext<BlockTypesStateModel>) {
    concat(
      this.appStateService.getInitialState('', 'blockTypes').pipe(take(1)),
      this.actions$.pipe(
        ofActionSuccessful(UserLoginAction),
        switchMap(() =>
          this.appStateService.getInitialState('', 'blockTypes').pipe(take(1)),
        ),
      ),
    ).subscribe({
      next: (blockTypes: BlockTypesStateModel) =>
        dispatch(new InitBlockTypesAction(blockTypes)),
      error: (error) => console.error(error),
    });
  }

  @Action(InitBlockTypesAction)
  initBlockTypes(
    { setState }: StateContext<BlockTypesStateModel>,
    action: InitBlockTypesAction,
  ) {
    setState(action.blockTypes ?? {});
  }
}
