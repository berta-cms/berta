import { Injectable } from '@angular/core';
import { State, Action, StateContext, Store } from '@ngxs/store';
import { EMPTY, Subject } from 'rxjs';
import { catchError, concatMap, tap } from 'rxjs/operators';

import { AppStateService } from '../../app-state/app-state.service';
import {
  Block,
  LoadedSectionBlocks,
  SectionBlocks,
  SectionBlocksStateModel,
} from './section-blocks-state.model';
import {
  DuplicateSectionBlockAction,
  InsertSectionBlockAction,
  LoadSectionBlocksAction,
  MoveSectionBlockAction,
  RedoSectionBlocksAction,
  RemoveSectionBlockAction,
  SectionBlocksSavedAction,
  UndoSectionBlocksAction,
  UpdateSectionBlockAttrsAction,
  UpdateSectionBlockStyleAction,
} from './section-blocks.actions';
import {
  duplicateBlock,
  insertBlock,
  moveBlock,
  removeBlock,
  updateBlockAttrs,
  updateBlockStyle,
} from '../block-tree';

/** The most changes of a section that can be undone */
export const MAX_UNDO = 100;

type Context = StateContext<SectionBlocksStateModel>;

interface SectionRef {
  site: string;
  section: string;
}

/**
 * The blocks of the sections loaded in the editor. A change saves the section's blocks right away, and can be undone
 * until the section's blocks are loaded again.
 */
@State<SectionBlocksStateModel>({
  name: 'sectionBlocks',
  defaults: {},
})
@Injectable()
export class SectionBlocksState {
  /** The sections to save, one save after the other */
  private saves$ = new Subject<SectionRef>();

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
  loadSectionBlocks(context: Context, action: LoadSectionBlocksAction) {
    return this.appStateService
      .sync(
        'sectionBlocks',
        { site: action.site, section: action.section },
        'GET',
      )
      .pipe(
        // Put when the response arrives, as other sections may have loaded meanwhile
        tap((sectionBlocks: SectionBlocks) =>
          this.put(context, action, { ...sectionBlocks, undo: [], redo: [] }),
        ),
      );
  }

  @Action(MoveSectionBlockAction)
  moveSectionBlock(context: Context, action: MoveSectionBlockAction) {
    this.change(context, action, (blocks) =>
      moveBlock(blocks, action.blockId, action.parentId, action.beforeId),
    );
  }

  @Action(RemoveSectionBlockAction)
  removeSectionBlock(context: Context, action: RemoveSectionBlockAction) {
    this.change(context, action, (blocks) =>
      removeBlock(blocks, action.blockId),
    );
  }

  @Action(InsertSectionBlockAction)
  insertSectionBlock(context: Context, action: InsertSectionBlockAction) {
    this.change(context, action, (blocks) =>
      insertBlock(blocks, action.block, action.place),
    );
  }

  @Action(DuplicateSectionBlockAction)
  duplicateSectionBlock(context: Context, action: DuplicateSectionBlockAction) {
    this.change(context, action, (blocks) =>
      duplicateBlock(blocks, action.blockId, action.copyId),
    );
  }

  @Action(UpdateSectionBlockAttrsAction)
  updateSectionBlockAttrs(
    context: Context,
    action: UpdateSectionBlockAttrsAction,
  ) {
    this.change(context, action, (blocks) =>
      updateBlockAttrs(blocks, action.blockId, action.attrs),
    );
  }

  @Action(UpdateSectionBlockStyleAction)
  updateSectionBlockStyle(
    context: Context,
    action: UpdateSectionBlockStyleAction,
  ) {
    this.change(context, action, (blocks) =>
      updateBlockStyle(blocks, action.blockId, action.changes),
    );
  }

  @Action(UndoSectionBlocksAction)
  undoSectionBlocks(context: Context, action: UndoSectionBlocksAction) {
    const sectionBlocks = this.sectionBlocks(context, action);

    if (!sectionBlocks?.undo.length) {
      return;
    }

    this.put(context, action, {
      ...sectionBlocks,
      blocks: sectionBlocks.undo[sectionBlocks.undo.length - 1],
      undo: sectionBlocks.undo.slice(0, -1),
      redo: [...sectionBlocks.redo, sectionBlocks.blocks],
    });
    this.saves$.next({ site: action.site, section: action.section });
  }

  @Action(RedoSectionBlocksAction)
  redoSectionBlocks(context: Context, action: RedoSectionBlocksAction) {
    const sectionBlocks = this.sectionBlocks(context, action);

    if (!sectionBlocks?.redo.length) {
      return;
    }

    this.put(context, action, {
      ...sectionBlocks,
      blocks: sectionBlocks.redo[sectionBlocks.redo.length - 1],
      undo: [...sectionBlocks.undo, sectionBlocks.blocks],
      redo: sectionBlocks.redo.slice(0, -1),
    });
    this.saves$.next({ site: action.site, section: action.section });
  }

  @Action(SectionBlocksSavedAction)
  sectionBlocksSaved(context: Context, action: SectionBlocksSavedAction) {
    const sectionBlocks = this.sectionBlocks(context, action);

    if (!sectionBlocks) {
      return;
    }

    this.put(context, action, { ...sectionBlocks, rev: action.rev });
  }

  /**
   * Changes a section's blocks and saves them. The blocks as they were can be undone to; undone changes can't be
   * redone once another change is made. A change that leaves the blocks as they are, as a move of a block into
   * itself, is neither kept nor saved.
   */
  private change(
    context: Context,
    ref: SectionRef,
    update: (blocks: Block[]) => Block[],
  ) {
    const sectionBlocks = this.sectionBlocks(context, ref);

    if (!sectionBlocks) {
      return;
    }

    const blocks = update(sectionBlocks.blocks);

    if (blocks === sectionBlocks.blocks) {
      return;
    }

    this.put(context, ref, {
      ...sectionBlocks,
      blocks,
      undo: [...sectionBlocks.undo, sectionBlocks.blocks].slice(-MAX_UNDO),
      redo: [],
    });
    this.saves$.next({ site: ref.site, section: ref.section });
  }

  private sectionBlocks(
    { getState }: Context,
    { site, section }: SectionRef,
  ): LoadedSectionBlocks | undefined {
    return getState()[site]?.[section];
  }

  private put(
    { getState, patchState }: Context,
    { site, section }: SectionRef,
    sectionBlocks: LoadedSectionBlocks,
  ) {
    patchState({
      [site]: { ...getState()[site], [section]: sectionBlocks },
    });
  }
}
