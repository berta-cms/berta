import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Store } from '@ngxs/store';

import { BlockInspectorComponent } from './block-inspector.component';
import { BlockSelectionService } from './block-selection.service';
import {
  UpdateSectionBlockAttrsAction,
  UpdateSectionBlockStyleAction,
} from './section-blocks-state/section-blocks.actions';

describe('BlockInspectorComponent', () => {
  const state = signal<object>({
    blockTypes: {
      'core/group': {
        name: 'core/group',
        title: 'Group',
        attributes: {},
        supports: {
          color: { text: true, background: true, link: true },
          spacing: { padding: true },
        },
      },
      'core/heading': {
        name: 'core/heading',
        title: 'Heading',
        attributes: {},
        supports: { color: { text: true } },
      },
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
              id: 'g',
              type: 'core/group',
              style: {
                color: { background: '#ffeedd' },
                spacing: { padding: { top: 'l', bottom: 'l' } },
              },
              children: [{ id: 'h', type: 'core/heading' }],
            },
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

  it('offers the design options of the block type, with the values of the block', () => {
    selection.selected.set({ site: '', section: 'works', blockId: 'g' });

    const inspected = inspector.inspected()!;

    expect(inspected.colors.map(({ label, value }) => [label, value])).toEqual([
      ['Text color', null],
      ['Background color', '#ffeedd'],
      ['Link color', null],
    ]);
    expect(inspected.paddings.map((field) => field.setting)).toEqual([
      { slug: 'paddingBlock', value: 'l' },
      { slug: 'paddingInline', value: '' },
    ]);
  });

  it('calls the only colour of a block its colour, and shows no design tab for a block without design options', () => {
    selection.selected.set({ site: '', section: 'works', blockId: 'h' });
    inspector.tab.set('design');

    expect(inspector.inspected()!.colors.map((field) => field.label)).toEqual([
      'Color',
    ]);
    expect(inspector.shownTab(inspector.inspected()!)).toBe('design');

    selection.selected.set({ site: '', section: 'works', blockId: 'img' });

    expect(inspector.hasDesign(inspector.inspected()!)).toBeFalse();
    expect(inspector.shownTab(inspector.inspected()!)).toBe('settings');
  });

  it('sets a colour of the block, or clears it', () => {
    selection.selected.set({ site: '', section: 'works', blockId: 'g' });
    const [text] = inspector.inspected()!.colors;

    inspector.updateStyle(text.block, [text.option], 'accent');
    inspector.updateStyle(text.block, [text.option], null);

    expect(dispatch.calls.allArgs()).toEqual([
      [
        new UpdateSectionBlockStyleAction('', 'works', 'g', [
          { option: ['color', 'text'], value: 'accent' },
        ]),
      ],
      [
        new UpdateSectionBlockStyleAction('', 'works', 'g', [
          { option: ['color', 'text'], value: null },
        ]),
      ],
    ]);
  });

  it('shows a colour being picked in the canvas without changing the block, until the preview ends', () => {
    selection.selected.set({ site: '', section: 'works', blockId: 'g' });
    const [, background] = inspector.inspected()!.colors;

    inspector.previewStyle(background.block, [background.option], '#ff000080');

    expect(selection.stylePreview()).toEqual({
      site: '',
      section: 'works',
      blockId: 'g',
      changes: [{ option: ['color', 'background'], value: '#ff000080' }],
    });
    expect(dispatch).not.toHaveBeenCalled();

    inspector.previewStyle(background.block, [background.option], null);

    expect(selection.stylePreview()).toBeNull();
  });

  it('sets the padding of two opposite sides as one change, and removes it for None', () => {
    selection.selected.set({ site: '', section: 'works', blockId: 'g' });
    const [, inline] = inspector.inspected()!.paddings;

    inspector.updatePadding(inline, 'm');
    inspector.updatePadding(inline, '');

    expect(dispatch.calls.allArgs()).toEqual([
      [
        new UpdateSectionBlockStyleAction('', 'works', 'g', [
          { option: ['spacing', 'padding', 'left'], value: 'm' },
          { option: ['spacing', 'padding', 'right'], value: 'm' },
        ]),
      ],
      [
        new UpdateSectionBlockStyleAction('', 'works', 'g', [
          { option: ['spacing', 'padding', 'left'], value: null },
          { option: ['spacing', 'padding', 'right'], value: null },
        ]),
      ],
    ]);
  });
});
