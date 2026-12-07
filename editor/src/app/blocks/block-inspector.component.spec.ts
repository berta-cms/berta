import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Store } from '@ngxs/store';

import { BlockInspectorComponent } from './block-inspector.component';
import { BlockSelectionService } from './block-selection.service';
import { UpdateSectionBlockAttrsAction } from './section-blocks-state/section-blocks.actions';

describe('BlockInspectorComponent', () => {
  const state = signal<object>({
    blockTypes: {
      'core/image': {
        name: 'core/image',
        title: 'Image',
        attributes: {
          src: { type: 'string' },
          alt: {
            type: 'string',
            default: '',
            setting: { title: 'Alternative text', format: 'text' },
          },
          align: {
            type: 'string',
            enum: ['wide', 'full'],
            setting: { title: 'Width', format: 'select' },
          },
        },
      },
    },
    sectionBlocks: {
      '': {
        works: {
          version: 1,
          rev: 1,
          undo: [],
          redo: [],
          blocks: [
            {
              id: 'cols',
              type: 'core/columns',
              children: [
                {
                  id: 'col',
                  type: 'core/column',
                  children: [
                    {
                      id: 'img',
                      type: 'core/image',
                      attrs: { src: 'a.jpg', align: 'wide' },
                    },
                  ],
                },
              ],
            },
          ],
        },
      },
    },
  });
  let dispatch: jasmine.Spy;
  let inspector: BlockInspectorComponent;
  let selection: BlockSelectionService;

  beforeEach(() => {
    dispatch = jasmine.createSpy('dispatch');
    TestBed.configureTestingModule({
      providers: [
        {
          provide: Store,
          useValue: {
            selectSignal: (selector: (value: object) => unknown) =>
              computed(() => selector(state())),
            dispatch,
          },
        },
      ],
    });
    selection = TestBed.inject(BlockSelectionService);
    inspector = TestBed.runInInjectionContext(
      () => new BlockInspectorComponent(),
    );
  });

  it('inspects nothing while no block is selected', () => {
    expect(inspector.inspected()).toBeNull();
  });

  it('gives the selected block the settings of its type, with their values or defaults', () => {
    selection.selected.set({ site: '', section: 'works', blockId: 'img' });

    const inspected = inspector.inspected()!;

    expect(inspected.title).toBe('Image');
    expect(inspected.fields.map((field) => field.setting)).toEqual([
      { slug: 'alt', value: '' },
      { slug: 'align', value: 'wide' },
    ]);
  });

  it('changes an attribute of the block the field belongs to', () => {
    selection.selected.set({ site: '', section: 'works', blockId: 'img' });
    const [alt] = inspector.inspected()!.fields;
    selection.selected.set(null);

    inspector.update(alt, 'Coral reef');

    expect(dispatch).toHaveBeenCalledWith(
      new UpdateSectionBlockAttrsAction('', 'works', 'img', {
        alt: 'Coral reef',
      }),
    );
  });

  it('removes an attribute with fixed values when its empty choice is chosen', () => {
    selection.selected.set({ site: '', section: 'works', blockId: 'img' });
    const [, align] = inspector.inspected()!.fields;

    inspector.update(align, '');

    expect(dispatch).toHaveBeenCalledWith(
      new UpdateSectionBlockAttrsAction('', 'works', 'img', { align: null }),
    );
  });
});
