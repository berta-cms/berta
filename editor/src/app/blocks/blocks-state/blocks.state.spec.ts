import { TestBed } from '@angular/core/testing';
import { NgxsModule, Store } from '@ngxs/store';
import { of, Subject } from 'rxjs';

import { AppStateService } from '../../app-state/app-state.service';
import { BlockDoc, BlockDocRef } from './blocks-state.model';
import {
  DuplicateBlockAction,
  InsertBlockAction,
  LoadBlocksAction,
  MoveBlockAction,
  RedoBlocksAction,
  RemoveBlockAction,
  UndoBlocksAction,
  UpdateBlockAttrsAction,
} from './blocks.actions';
import { MAX_UNDO, BlocksState } from './blocks.state';

const WORKS: BlockDocRef = { site: '', section: 'works' };
const HEADER: BlockDocRef = { site: '', area: 'header' };

describe('BlocksState saving', () => {
  let store: Store;
  /** The answers to the requests, in the order they were sent */
  let responses: Subject<BlockDoc>[];
  let sync: jasmine.Spy;

  const loaded: BlockDoc = {
    version: 1,
    rev: 4,
    blocks: [
      { id: 'a', type: 'core/heading', attrs: { text: 'A' } },
      { id: 'b', type: 'core/heading', attrs: { text: 'B' } },
    ],
  };

  const savedBlocks = (call: number) =>
    sync.calls.argsFor(call)[1].blocks as BlockDoc['blocks'];

  const answer = (call: number, rev: number) => {
    responses[call].next({ ...loaded, rev });
    responses[call].complete();
  };

  beforeEach(() => {
    responses = [];
    sync = jasmine.createSpy('sync').and.callFake(() => {
      const response = new Subject<BlockDoc>();

      responses.push(response);

      return response;
    });

    TestBed.configureTestingModule({
      imports: [NgxsModule.forRoot([BlocksState])],
      providers: [{ provide: AppStateService, useValue: { sync } }],
    });

    store = TestBed.inject(Store);
    store.reset({
      blocks: {
        '': {
          'section:works': { ...loaded, undo: [], redo: [] },
          'area:header': { ...loaded, undo: [], redo: [] },
        },
      },
    });
  });

  it('saves the blocks of the section after a move and takes the saved revision', () => {
    store.dispatch(new MoveBlockAction(WORKS, 'b', null, 'a'));

    expect(sync).toHaveBeenCalledOnceWith(
      'sectionBlocks',
      {
        site: '',
        section: 'works',
        blocks: [loaded.blocks[1], loaded.blocks[0]],
      },
      'PUT',
    );

    answer(0, 5);

    expect(store.snapshot().blocks['']['section:works'].rev).toBe(5);
  });

  it("loads and saves a subsection's blocks apart from its section's", () => {
    const prints: BlockDocRef = {
      site: '',
      section: 'works',
      subsection: 'prints',
    };

    store.dispatch(new LoadBlocksAction(prints));

    expect(sync).toHaveBeenCalledOnceWith(
      'sectionBlocks',
      { site: '', section: 'works', subsection: 'prints' },
      'GET',
    );

    answer(0, 2);
    store.dispatch(new MoveBlockAction(prints, 'b', null, 'a'));

    expect(sync.calls.argsFor(1)).toEqual([
      'sectionBlocks',
      {
        site: '',
        section: 'works',
        subsection: 'prints',
        blocks: [loaded.blocks[1], loaded.blocks[0]],
      },
      'PUT',
    ]);
    expect(store.snapshot().blocks['']['section:works~prints'].blocks).toEqual([
      loaded.blocks[1],
      loaded.blocks[0],
    ]);
    expect(store.snapshot().blocks['']['section:works'].blocks).toEqual(
      loaded.blocks,
    );
  });

  it('saves one change after the other, each with the blocks as they are when it starts', () => {
    store.dispatch(new MoveBlockAction(WORKS, 'b', null, 'a'));
    store.dispatch(new UpdateBlockAttrsAction(WORKS, 'a', { text: 'A2' }));

    expect(sync).toHaveBeenCalledTimes(1);

    answer(0, 5);

    expect(sync).toHaveBeenCalledTimes(2);
    expect(savedBlocks(1)).toEqual([
      loaded.blocks[1],
      { id: 'a', type: 'core/heading', attrs: { text: 'A2' } },
    ]);
  });

  it('goes on saving after a save failed', () => {
    store.dispatch(new MoveBlockAction(WORKS, 'b', null, 'a'));
    store.dispatch(new UpdateBlockAttrsAction(WORKS, 'a', { text: 'A2' }));

    responses[0].error(new Error('Server error'));

    expect(sync).toHaveBeenCalledTimes(2);

    answer(1, 6);

    expect(store.snapshot().blocks['']['section:works'].rev).toBe(6);
  });

  it('saves the blocks of the section after a block is removed', () => {
    store.dispatch(new RemoveBlockAction(WORKS, 'a'));

    expect(store.snapshot().blocks['']['section:works'].blocks).toEqual([
      loaded.blocks[1],
    ]);
    expect(savedBlocks(0)).toEqual([loaded.blocks[1]]);
  });

  it("doesn't save the removal of a block that isn't there", () => {
    store.dispatch(new RemoveBlockAction(WORKS, 'missing'));

    expect(sync).not.toHaveBeenCalled();
  });

  it("doesn't save a move that changes nothing", () => {
    store.dispatch(new MoveBlockAction(WORKS, 'a', 'a', null));

    expect(sync).not.toHaveBeenCalled();
  });

  it("saves an area's blocks as an area, and takes the saved revision", () => {
    store.dispatch(new RemoveBlockAction(HEADER, 'a'));

    expect(sync).toHaveBeenCalledOnceWith(
      'blockAreas',
      { site: '', area: 'header', blocks: [loaded.blocks[1]] },
      'PUT',
    );

    answer(0, 5);

    expect(store.snapshot().blocks['']['area:header'].rev).toBe(5);
    expect(store.snapshot().blocks['']['section:works'].rev).toBe(4);
  });

  it('loads an area next to the sections', () => {
    store.dispatch(new LoadBlocksAction({ site: 'sub', area: 'footer' }));

    expect(sync).toHaveBeenCalledOnceWith(
      'blockAreas',
      { site: 'sub', area: 'footer' },
      'GET',
    );

    answer(0, 2);

    expect(store.snapshot().blocks['sub']['area:footer']).toEqual({
      ...loaded,
      rev: 2,
      undo: [],
      redo: [],
    });
  });
});

describe('BlocksState undo', () => {
  let store: Store;
  let sync: jasmine.Spy;

  const a = { id: 'a', type: 'core/heading', attrs: { text: 'A' } };
  const b = { id: 'b', type: 'core/heading', attrs: { text: 'B' } };

  const h = { id: 'h', type: 'core/site-title' };

  const works = () => store.snapshot().blocks['']['section:works'];
  const ids = () => works().blocks.map((block: { id: string }) => block.id);
  const headerIds = () =>
    store
      .snapshot()
      .blocks['']['area:header'].blocks.map(
        (block: { id: string }) => block.id,
      );

  beforeEach(() => {
    // Saves answer right away, so each change is saved before the next
    sync = jasmine
      .createSpy('sync')
      .and.callFake((_type: string, data: { blocks?: unknown }) =>
        of({ version: 1, rev: 1, blocks: data.blocks ?? [a, b] }),
      );

    TestBed.configureTestingModule({
      imports: [NgxsModule.forRoot([BlocksState])],
      providers: [{ provide: AppStateService, useValue: { sync } }],
    });

    store = TestBed.inject(Store);
    store.reset({
      blocks: {
        '': {
          'section:works': {
            version: 1,
            rev: 1,
            blocks: [a, b],
            undo: [],
            redo: [],
          },
          'area:header': {
            version: 1,
            rev: 1,
            blocks: [h],
            undo: [],
            redo: [],
          },
        },
      },
    });
  });

  it('puts back the blocks as they were before the latest change, and saves them', () => {
    store.dispatch(new RemoveBlockAction(WORKS, 'a'));
    store.dispatch(new UndoBlocksAction([WORKS]));

    expect(ids()).toEqual(['a', 'b']);
    expect(sync.calls.mostRecent().args[1].blocks).toEqual([a, b]);
  });

  it('undoes the changes one after the other, then redoes them', () => {
    store.dispatch(new MoveBlockAction(WORKS, 'b', null, 'a'));
    store.dispatch(new RemoveBlockAction(WORKS, 'a'));

    store.dispatch(new UndoBlocksAction([WORKS]));
    expect(ids()).toEqual(['b', 'a']);

    store.dispatch(new UndoBlocksAction([WORKS]));
    expect(ids()).toEqual(['a', 'b']);

    store.dispatch(new RedoBlocksAction([WORKS]));
    expect(ids()).toEqual(['b', 'a']);

    store.dispatch(new RedoBlocksAction([WORKS]));
    expect(ids()).toEqual(['b']);
    expect(sync.calls.mostRecent().args[1].blocks).toEqual([b]);
  });

  it('saves an added block, and undoes the addition', () => {
    const c = { id: 'c', type: 'core/text', attrs: { text: '' } };

    store.dispatch(new InsertBlockAction(WORKS, c, { afterId: 'a' }));

    expect(ids()).toEqual(['a', 'c', 'b']);
    expect(sync.calls.mostRecent().args[1].blocks[1]).toEqual(c);

    store.dispatch(new UndoBlocksAction([WORKS]));

    expect(ids()).toEqual(['a', 'b']);
  });

  it('saves a duplicated block, and undoes the duplicate', () => {
    store.dispatch(new DuplicateBlockAction(WORKS, 'a', 'a2'));

    expect(ids()).toEqual(['a', 'a2', 'b']);
    expect(sync.calls.mostRecent().args[1].blocks[1]).toEqual({
      ...a,
      id: 'a2',
    });

    store.dispatch(new UndoBlocksAction([WORKS]));

    expect(ids()).toEqual(['a', 'b']);
  });

  it("can't redo once another change is made", () => {
    store.dispatch(new RemoveBlockAction(WORKS, 'a'));
    store.dispatch(new UndoBlocksAction([WORKS]));
    store.dispatch(new UpdateBlockAttrsAction(WORKS, 'b', { text: 'B2' }));

    expect(works().redo).toEqual([]);
  });

  it(`keeps the latest ${MAX_UNDO} changes to undo`, () => {
    for (let change = 1; change <= MAX_UNDO + 1; change++) {
      store.dispatch(
        new UpdateBlockAttrsAction(WORKS, 'a', {
          text: `A${change}`,
        }),
      );
    }

    expect(works().undo.length).toBe(MAX_UNDO);
    // The first change can't be undone, so the oldest blocks to go back to are those after it
    expect(works().undo[0].blocks[0].attrs.text).toBe('A1');
  });

  it("doesn't save when there is nothing to undo or redo", () => {
    store.dispatch(new UndoBlocksAction([WORKS]));
    store.dispatch(new RedoBlocksAction([WORKS]));

    expect(sync).not.toHaveBeenCalled();
  });

  it('forgets the changes when the section is loaded again', () => {
    store.dispatch(new RemoveBlockAction(WORKS, 'a'));
    store.dispatch(new LoadBlocksAction(WORKS));

    expect(works().undo).toEqual([]);
  });

  it('undoes the latest change of the given documents, and redoes the latest undone', () => {
    store.dispatch(new RemoveBlockAction(WORKS, 'a'));
    store.dispatch(new RemoveBlockAction(HEADER, 'h'));
    store.dispatch(new RemoveBlockAction(WORKS, 'b'));

    store.dispatch(new UndoBlocksAction([WORKS, HEADER]));
    expect([ids(), headerIds()]).toEqual([['b'], []]);

    store.dispatch(new UndoBlocksAction([WORKS, HEADER]));
    expect([ids(), headerIds()]).toEqual([['b'], ['h']]);
    expect(sync.calls.mostRecent().args).toEqual([
      'blockAreas',
      { site: '', area: 'header', blocks: [h] },
      'PUT',
    ]);

    store.dispatch(new UndoBlocksAction([WORKS, HEADER]));
    expect([ids(), headerIds()]).toEqual([['a', 'b'], ['h']]);

    store.dispatch(new RedoBlocksAction([WORKS, HEADER]));
    expect([ids(), headerIds()]).toEqual([['b'], ['h']]);

    store.dispatch(new RedoBlocksAction([WORKS, HEADER]));
    expect([ids(), headerIds()]).toEqual([['b'], []]);

    // A redone change is the latest change again
    store.dispatch(new UndoBlocksAction([WORKS, HEADER]));
    expect([ids(), headerIds()]).toEqual([['b'], ['h']]);
  });

  it('undoes only the changes of the given documents', () => {
    store.dispatch(new RemoveBlockAction(HEADER, 'h'));
    store.dispatch(new RemoveBlockAction(WORKS, 'a'));

    store.dispatch(new UndoBlocksAction([HEADER]));

    expect([ids(), headerIds()]).toEqual([['b'], ['h']]);
  });
});
