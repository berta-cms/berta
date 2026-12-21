import { Injectable } from '@angular/core';
import { State, Action, StateContext, Store } from '@ngxs/store';
import { EMPTY, Observable, Subject } from 'rxjs';
import { catchError, concatMap, tap } from 'rxjs/operators';

import { AppStateService } from '../../app-state/app-state.service';
import {
  Block,
  BlockDoc,
  BlockDocRef,
  BlockHistoryEntry,
  BlocksStateModel,
  LoadedBlockDoc,
  blockDocKey,
  loadedBlockDoc,
} from './blocks-state.model';
import {
  BlocksSavedAction,
  DuplicateBlockAction,
  InsertBlockAction,
  LoadBlocksAction,
  MoveBlockAction,
  RedoBlocksAction,
  RemoveBlockAction,
  UndoBlocksAction,
  UpdateBlockAttrsAction,
  UpdateBlockStyleAction,
} from './blocks.actions';
import {
  duplicateBlock,
  insertBlock,
  moveBlock,
  removeBlock,
  updateBlockAttrs,
  updateBlockStyle,
} from '../block-tree';

/** The most changes of a document that can be undone */
export const MAX_UNDO = 100;

type Context = StateContext<BlocksStateModel>;

/**
 * The blocks of the sections and areas loaded in the editor. A change saves the document's blocks right away, and can
 * be undone until the document is loaded again.
 */
@State<BlocksStateModel>({
  name: 'blocks',
  defaults: {},
})
@Injectable()
export class BlocksState {
  /** The documents to save, one save after the other */
  private saves$ = new Subject<BlockDocRef>();
  /** Counts the changes made, undone and redone, to order them across documents */
  private changeCount = 0;

  constructor(
    private appStateService: AppStateService,
    private store: Store,
  ) {
    // Each save sends the blocks as they are when it starts, so a later change is never overwritten by an
    // earlier one. A failed save is shown to the user (AppStateService) and the next one still goes.
    this.saves$
      .pipe(
        concatMap((doc) => {
          const loaded = loadedBlockDoc(
            this.store.selectSnapshot(
              (state) => state.blocks as BlocksStateModel,
            ),
            doc,
          );

          if (!loaded) {
            return EMPTY;
          }

          return this.sync(doc, 'PUT', loaded.blocks).pipe(
            tap((saved) =>
              this.store.dispatch(new BlocksSavedAction(doc, saved.rev)),
            ),
            catchError(() => EMPTY),
          );
        }),
      )
      .subscribe();
  }

  @Action(LoadBlocksAction)
  loadBlocks(context: Context, action: LoadBlocksAction) {
    return this.sync(action.doc, 'GET').pipe(
      // Put when the response arrives, as other documents may have loaded meanwhile
      tap((doc) =>
        this.put(context, action.doc, { ...doc, undo: [], redo: [] }),
      ),
    );
  }

  @Action(MoveBlockAction)
  moveBlock(context: Context, action: MoveBlockAction) {
    this.change(context, action.doc, (blocks) =>
      moveBlock(blocks, action.blockId, action.parentId, action.beforeId),
    );
  }

  @Action(RemoveBlockAction)
  removeBlock(context: Context, action: RemoveBlockAction) {
    this.change(context, action.doc, (blocks) =>
      removeBlock(blocks, action.blockId),
    );
  }

  @Action(InsertBlockAction)
  insertBlock(context: Context, action: InsertBlockAction) {
    this.change(context, action.doc, (blocks) =>
      insertBlock(blocks, action.block, action.place),
    );
  }

  @Action(DuplicateBlockAction)
  duplicateBlock(context: Context, action: DuplicateBlockAction) {
    this.change(context, action.doc, (blocks) =>
      duplicateBlock(blocks, action.blockId, action.copyId),
    );
  }

  @Action(UpdateBlockAttrsAction)
  updateBlockAttrs(context: Context, action: UpdateBlockAttrsAction) {
    this.change(context, action.doc, (blocks) =>
      updateBlockAttrs(blocks, action.blockId, action.attrs),
    );
  }

  @Action(UpdateBlockStyleAction)
  updateBlockStyle(context: Context, action: UpdateBlockStyleAction) {
    this.change(context, action.doc, (blocks) =>
      updateBlockStyle(blocks, action.blockId, action.changes),
    );
  }

  @Action(UndoBlocksAction)
  undoBlocks(context: Context, action: UndoBlocksAction) {
    const latest = this.latest(context, action.docs, 'undo');

    if (!latest) {
      return;
    }

    const { ref, doc } = latest;

    this.put(context, ref, {
      ...doc,
      blocks: doc.undo[doc.undo.length - 1].blocks,
      undo: doc.undo.slice(0, -1),
      redo: [...doc.redo, this.entry(doc.blocks)],
    });
    this.saves$.next(ref);
  }

  @Action(RedoBlocksAction)
  redoBlocks(context: Context, action: RedoBlocksAction) {
    const latest = this.latest(context, action.docs, 'redo');

    if (!latest) {
      return;
    }

    const { ref, doc } = latest;

    this.put(context, ref, {
      ...doc,
      blocks: doc.redo[doc.redo.length - 1].blocks,
      undo: [...doc.undo, this.entry(doc.blocks)],
      redo: doc.redo.slice(0, -1),
    });
    this.saves$.next(ref);
  }

  @Action(BlocksSavedAction)
  blocksSaved(context: Context, action: BlocksSavedAction) {
    const doc = loadedBlockDoc(context.getState(), action.doc);

    if (!doc) {
      return;
    }

    this.put(context, action.doc, { ...doc, rev: action.rev });
  }

  /**
   * Changes a document's blocks and saves them. The blocks as they were can be undone to; undone changes can't be
   * redone once another change is made. A change that leaves the blocks as they are, as a move of a block into
   * itself, is neither kept nor saved.
   */
  private change(
    context: Context,
    ref: BlockDocRef,
    update: (blocks: Block[]) => Block[],
  ) {
    const doc = loadedBlockDoc(context.getState(), ref);

    if (!doc) {
      return;
    }

    const blocks = update(doc.blocks);

    if (blocks === doc.blocks) {
      return;
    }

    this.put(context, ref, {
      ...doc,
      blocks,
      undo: [...doc.undo, this.entry(doc.blocks)].slice(-MAX_UNDO),
      redo: [],
    });
    this.saves$.next(ref);
  }

  /** Of the documents, the one whose latest change to undo, or to redo, is the latest of all */
  private latest(
    context: Context,
    refs: BlockDocRef[],
    history: 'undo' | 'redo',
  ): { ref: BlockDocRef; doc: LoadedBlockDoc } | null {
    let latest: { ref: BlockDocRef; doc: LoadedBlockDoc; at: number } | null =
      null;

    for (const ref of refs) {
      const doc = loadedBlockDoc(context.getState(), ref);
      const at = doc?.[history].at(-1)?.at;

      if (doc && at !== undefined && (!latest || at > latest.at)) {
        latest = { ref, doc, at };
      }
    }

    return latest;
  }

  private entry(blocks: Block[]): BlockHistoryEntry {
    return { blocks, at: ++this.changeCount };
  }

  private sync(
    ref: BlockDocRef,
    method: 'GET' | 'PUT',
    blocks?: Block[],
  ): Observable<BlockDoc> {
    const data = blocks ? { blocks } : {};

    return 'area' in ref
      ? this.appStateService.sync(
          'blockAreas',
          { site: ref.site, area: ref.area, ...data },
          method,
        )
      : this.appStateService.sync(
          'sectionBlocks',
          {
            site: ref.site,
            section: ref.section,
            ...(ref.subsection ? { subsection: ref.subsection } : {}),
            ...data,
          },
          method,
        );
  }

  private put(
    { getState, patchState }: Context,
    ref: BlockDocRef,
    doc: LoadedBlockDoc,
  ) {
    patchState({
      [ref.site]: { ...getState()[ref.site], [blockDocKey(ref)]: doc },
    });
  }
}
