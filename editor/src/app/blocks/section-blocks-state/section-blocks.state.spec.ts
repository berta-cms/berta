import { TestBed } from '@angular/core/testing';
import { NgxsModule, Store } from '@ngxs/store';
import { of, Subject } from 'rxjs';

import { AppStateService } from '../../app-state/app-state.service';
import { SectionBlocks } from './section-blocks-state.model';
import {
  DuplicateSectionBlockAction,
  InsertSectionBlockAction,
  LoadSectionBlocksAction,
  MoveSectionBlockAction,
  RedoSectionBlocksAction,
  RemoveSectionBlockAction,
  UndoSectionBlocksAction,
  UpdateSectionBlockAttrsAction,
} from './section-blocks.actions';
import { MAX_UNDO, SectionBlocksState } from './section-blocks.state';

describe('SectionBlocksState saving', () => {
  let store: Store;
  /** The answers to the requests, in the order they were sent */
  let responses: Subject<SectionBlocks>[];
  let sync: jasmine.Spy;

  const loaded: SectionBlocks = {
    version: 1,
    rev: 4,
    blocks: [
      { id: 'a', type: 'core/heading', attrs: { text: 'A' } },
      { id: 'b', type: 'core/heading', attrs: { text: 'B' } },
    ],
  };

  const savedBlocks = (call: number) =>
    sync.calls.argsFor(call)[1].blocks as SectionBlocks['blocks'];

  const answer = (call: number, rev: number) => {
    responses[call].next({ ...loaded, rev });
    responses[call].complete();
  };

  beforeEach(() => {
    responses = [];
    sync = jasmine.createSpy('sync').and.callFake(() => {
      const response = new Subject<SectionBlocks>();

      responses.push(response);

      return response;
    });

    TestBed.configureTestingModule({
      imports: [NgxsModule.forRoot([SectionBlocksState])],
      providers: [{ provide: AppStateService, useValue: { sync } }],
    });

    store = TestBed.inject(Store);
    store.reset({
      sectionBlocks: { '': { works: { ...loaded, undo: [], redo: [] } } },
    });
  });

  it('saves the blocks of the section after a move and takes the saved revision', () => {
    store.dispatch(new MoveSectionBlockAction('', 'works', 'b', null, 'a'));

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

    expect(store.snapshot().sectionBlocks[''].works.rev).toBe(5);
  });

  it('saves one change after the other, each with the blocks as they are when it starts', () => {
    store.dispatch(new MoveSectionBlockAction('', 'works', 'b', null, 'a'));
    store.dispatch(
      new UpdateSectionBlockAttrsAction('', 'works', 'a', { text: 'A2' }),
    );

    expect(sync).toHaveBeenCalledTimes(1);

    answer(0, 5);

    expect(sync).toHaveBeenCalledTimes(2);
    expect(savedBlocks(1)).toEqual([
      loaded.blocks[1],
      { id: 'a', type: 'core/heading', attrs: { text: 'A2' } },
    ]);
  });

  it('goes on saving after a save failed', () => {
    store.dispatch(new MoveSectionBlockAction('', 'works', 'b', null, 'a'));
    store.dispatch(
      new UpdateSectionBlockAttrsAction('', 'works', 'a', { text: 'A2' }),
    );

    responses[0].error(new Error('Server error'));

    expect(sync).toHaveBeenCalledTimes(2);

    answer(1, 6);

    expect(store.snapshot().sectionBlocks[''].works.rev).toBe(6);
  });

  it('saves the blocks of the section after a block is removed', () => {
    store.dispatch(new RemoveSectionBlockAction('', 'works', 'a'));

    expect(store.snapshot().sectionBlocks[''].works.blocks).toEqual([
      loaded.blocks[1],
    ]);
    expect(savedBlocks(0)).toEqual([loaded.blocks[1]]);
  });

  it("doesn't save the removal of a block that isn't there", () => {
    store.dispatch(new RemoveSectionBlockAction('', 'works', 'missing'));

    expect(sync).not.toHaveBeenCalled();
  });

  it("doesn't save a move that changes nothing", () => {
    store.dispatch(new MoveSectionBlockAction('', 'works', 'a', 'a', null));

    expect(sync).not.toHaveBeenCalled();
  });
});

describe('SectionBlocksState undo', () => {
  let store: Store;
  let sync: jasmine.Spy;

  const a = { id: 'a', type: 'core/heading', attrs: { text: 'A' } };
  const b = { id: 'b', type: 'core/heading', attrs: { text: 'B' } };

  const works = () => store.snapshot().sectionBlocks[''].works;
  const ids = () => works().blocks.map((block: { id: string }) => block.id);

  beforeEach(() => {
    // Saves answer right away, so each change is saved before the next
    sync = jasmine
      .createSpy('sync')
      .and.callFake((_type: string, data: { blocks?: unknown }) =>
        of({ version: 1, rev: 1, blocks: data.blocks ?? [a, b] }),
      );

    TestBed.configureTestingModule({
      imports: [NgxsModule.forRoot([SectionBlocksState])],
      providers: [{ provide: AppStateService, useValue: { sync } }],
    });

    store = TestBed.inject(Store);
    store.reset({
      sectionBlocks: {
        '': {
          works: { version: 1, rev: 1, blocks: [a, b], undo: [], redo: [] },
        },
      },
    });
  });

  it('puts back the blocks as they were before the latest change, and saves them', () => {
    store.dispatch(new RemoveSectionBlockAction('', 'works', 'a'));
    store.dispatch(new UndoSectionBlocksAction('', 'works'));

    expect(ids()).toEqual(['a', 'b']);
    expect(sync.calls.mostRecent().args[1].blocks).toEqual([a, b]);
  });

  it('undoes the changes one after the other, then redoes them', () => {
    store.dispatch(new MoveSectionBlockAction('', 'works', 'b', null, 'a'));
    store.dispatch(new RemoveSectionBlockAction('', 'works', 'a'));

    store.dispatch(new UndoSectionBlocksAction('', 'works'));
    expect(ids()).toEqual(['b', 'a']);

    store.dispatch(new UndoSectionBlocksAction('', 'works'));
    expect(ids()).toEqual(['a', 'b']);

    store.dispatch(new RedoSectionBlocksAction('', 'works'));
    expect(ids()).toEqual(['b', 'a']);

    store.dispatch(new RedoSectionBlocksAction('', 'works'));
    expect(ids()).toEqual(['b']);
    expect(sync.calls.mostRecent().args[1].blocks).toEqual([b]);
  });

  it('saves an added block, and undoes the addition', () => {
    const c = { id: 'c', type: 'core/text', attrs: { text: '' } };

    store.dispatch(
      new InsertSectionBlockAction('', 'works', c, { afterId: 'a' }),
    );

    expect(ids()).toEqual(['a', 'c', 'b']);
    expect(sync.calls.mostRecent().args[1].blocks[1]).toEqual(c);

    store.dispatch(new UndoSectionBlocksAction('', 'works'));

    expect(ids()).toEqual(['a', 'b']);
  });

  it('saves a duplicated block, and undoes the duplicate', () => {
    store.dispatch(new DuplicateSectionBlockAction('', 'works', 'a', 'a2'));

    expect(ids()).toEqual(['a', 'a2', 'b']);
    expect(sync.calls.mostRecent().args[1].blocks[1]).toEqual({
      ...a,
      id: 'a2',
    });

    store.dispatch(new UndoSectionBlocksAction('', 'works'));

    expect(ids()).toEqual(['a', 'b']);
  });

  it("can't redo once another change is made", () => {
    store.dispatch(new RemoveSectionBlockAction('', 'works', 'a'));
    store.dispatch(new UndoSectionBlocksAction('', 'works'));
    store.dispatch(
      new UpdateSectionBlockAttrsAction('', 'works', 'b', { text: 'B2' }),
    );

    expect(works().redo).toEqual([]);
  });

  it(`keeps the latest ${MAX_UNDO} changes to undo`, () => {
    for (let change = 1; change <= MAX_UNDO + 1; change++) {
      store.dispatch(
        new UpdateSectionBlockAttrsAction('', 'works', 'a', {
          text: `A${change}`,
        }),
      );
    }

    expect(works().undo.length).toBe(MAX_UNDO);
    // The first change can't be undone, so the oldest blocks to go back to are those after it
    expect(works().undo[0][0].attrs.text).toBe('A1');
  });

  it("doesn't save when there is nothing to undo or redo", () => {
    store.dispatch(new UndoSectionBlocksAction('', 'works'));
    store.dispatch(new RedoSectionBlocksAction('', 'works'));

    expect(sync).not.toHaveBeenCalled();
  });

  it('forgets the changes when the section is loaded again', () => {
    store.dispatch(new RemoveSectionBlockAction('', 'works', 'a'));
    store.dispatch(new LoadSectionBlocksAction('', 'works'));

    expect(works().undo).toEqual([]);
  });
});
