import { TestBed } from '@angular/core/testing';
import { NgxsModule, Store } from '@ngxs/store';
import { Subject } from 'rxjs';

import { AppStateService } from '../../app-state/app-state.service';
import { SectionBlocks } from './section-blocks-state.model';
import {
  MoveSectionBlockAction,
  RemoveSectionBlockAction,
  UpdateSectionBlockAttrsAction,
} from './section-blocks.actions';
import { SectionBlocksState } from './section-blocks.state';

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
    store.reset({ sectionBlocks: { '': { works: loaded } } });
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
