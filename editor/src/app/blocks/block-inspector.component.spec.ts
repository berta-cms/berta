import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Store } from '@ngxs/store';

import { BlockInspectorComponent } from './block-inspector.component';
import { BlockSelectionService } from './block-selection.service';
import {
  UpdateBlockAttrsAction,
  UpdateBlockStyleAction,
} from './blocks-state/blocks.actions';
import { BlockDocRef } from './blocks-state/blocks-state.model';

const WORKS: BlockDocRef = { site: '', section: 'works' };

describe('BlockInspectorComponent', () => {
  const state = signal<object>({
    blockTypes: {
      'core/group': {
        name: 'core/group',
        title: 'Group',
        attributes: {
          layout: {
            type: 'string',
            enum: ['row'],
            setting: { title: 'Layout', format: 'select' },
          },
          justify: {
            type: 'string',
            enum: ['center'],
            setting: {
              title: 'Justify',
              format: 'select',
              when: { layout: 'row' },
            },
          },
        },
        supports: {
          color: { text: true, background: true, link: true },
          spacing: { padding: true, blockGap: true },
          border: { width: true, color: true, radius: true },
        },
        layout: 'flow',
      },
      'core/columns': {
        name: 'core/columns',
        title: 'Columns',
        attributes: {},
        supports: { spacing: { blockGap: true } },
        layout: 'flex',
      },
      'core/heading': {
        name: 'core/heading',
        title: 'Heading',
        attributes: {},
        supports: {
          color: { text: true },
          typography: { textAlign: true },
        },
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
    blocks: {
      '': {
        'section:works': {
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
                border: { radius: 'full' },
              },
              children: [{ id: 'h', type: 'core/heading' }],
            },
            {
              id: 'row',
              type: 'core/group',
              attrs: { layout: 'row', justify: 'center' },
              children: [],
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
    selection.selected.set({ doc: WORKS, blockId: 'img' });

    const inspected = inspector.inspected()!;

    expect(inspected.title).toBe('Image');
    expect(inspected.fields.map((field) => field.setting)).toEqual([
      { slug: 'alt', value: '' },
      { slug: 'align', value: 'wide' },
    ]);
  });

  it("shows a setting only while the block's other attributes have the values it names, and calls a row a Row", () => {
    const fieldsOf = (blockId: string) => {
      selection.selected.set({ doc: WORKS, blockId });

      return inspector.inspected()!.fields.map((field) => field.setting);
    };

    expect(fieldsOf('g')).toEqual([{ slug: 'layout', value: '' }]);
    expect(inspector.inspected()!.title).toBe('Group');
    expect(fieldsOf('row')).toEqual([
      { slug: 'layout', value: 'row' },
      { slug: 'justify', value: 'center' },
    ]);
    expect(inspector.inspected()!.title).toBe('Row');
  });

  it('changes an attribute of the block the field belongs to', () => {
    selection.selected.set({ doc: WORKS, blockId: 'img' });
    const [alt] = inspector.inspected()!.fields;
    selection.selected.set(null);

    inspector.update(alt, 'Coral reef');

    expect(dispatch).toHaveBeenCalledWith(
      new UpdateBlockAttrsAction(WORKS, 'img', {
        alt: 'Coral reef',
      }),
    );
  });

  it('removes an attribute with fixed values when its empty choice is chosen', () => {
    selection.selected.set({ doc: WORKS, blockId: 'img' });
    const [, align] = inspector.inspected()!.fields;

    inspector.update(align, '');

    expect(dispatch).toHaveBeenCalledWith(
      new UpdateBlockAttrsAction(WORKS, 'img', { align: null }),
    );
  });

  /** The design tab's sections, each with its fields' labels and values */
  function designOf(blockId: string) {
    selection.selected.set({ doc: WORKS, blockId });

    return inspector
      .inspected()!
      .design.map(({ title, fields }) => [
        title,
        fields.map((field) =>
          field.kind === 'color'
            ? [field.label, field.value]
            : [field.config.title, field.setting.value],
        ),
      ]);
  }

  it('offers the design options of the block type by group, with the values of the block', () => {
    expect(designOf('g')).toEqual([
      [
        'Color',
        [
          ['Text color', null],
          ['Background color', '#ffeedd'],
          ['Link color', null],
        ],
      ],
      [
        'Spacing',
        [
          ['Padding top and bottom', 'l'],
          ['Padding left and right', ''],
          ['Space between blocks', ''],
        ],
      ],
      [
        'Border',
        [
          ['Border width', ''],
          ['Border color', null],
          ['Corner radius', 'full'],
        ],
      ],
    ]);
  });

  it('names the space between blocks laid out side by side for columns, and the only colour of a block its colour', () => {
    expect(designOf('cols')).toEqual([
      ['Spacing', [['Space between columns', '']]],
    ]);
    expect(designOf('h')).toEqual([
      ['Color', [['Color', null]]],
      ['Typography', [['Alignment', '']]],
    ]);
  });

  it('shows no design tab for a block without design options', () => {
    selection.selected.set({ doc: WORKS, blockId: 'h' });
    inspector.tab.set('design');

    expect(inspector.shownTab(inspector.inspected()!)).toBe('design');

    selection.selected.set({ doc: WORKS, blockId: 'img' });

    expect(inspector.hasDesign(inspector.inspected()!)).toBeFalse();
    expect(inspector.shownTab(inspector.inspected()!)).toBe('settings');
  });

  it('sets a colour of the block, or clears it', () => {
    selection.selected.set({ doc: WORKS, blockId: 'g' });
    const [text] = colorFieldsOf(inspector);

    inspector.updateStyle(text.block, [text.option], 'accent');
    inspector.updateStyle(text.block, [text.option], null);

    expect(dispatch.calls.allArgs()).toEqual([
      [
        new UpdateBlockStyleAction(WORKS, 'g', [
          { option: ['color', 'text'], value: 'accent' },
        ]),
      ],
      [
        new UpdateBlockStyleAction(WORKS, 'g', [
          { option: ['color', 'text'], value: null },
        ]),
      ],
    ]);
  });

  it('shows a colour being picked in the canvas without changing the block, until the preview ends', () => {
    selection.selected.set({ doc: WORKS, blockId: 'g' });
    const [, background] = colorFieldsOf(inspector);

    inspector.previewStyle(background.block, [background.option], '#ff000080');

    expect(selection.stylePreview()).toEqual({
      doc: WORKS,
      blockId: 'g',
      changes: [{ option: ['color', 'background'], value: '#ff000080' }],
    });
    expect(dispatch).not.toHaveBeenCalled();

    inspector.previewStyle(background.block, [background.option], null);

    expect(selection.stylePreview()).toBeNull();
  });

  it('sets the padding of two opposite sides as one change, and removes it for None', () => {
    selection.selected.set({ doc: WORKS, blockId: 'g' });
    const [, inline] = selectFieldsOf(inspector);

    inspector.updateSelect(inline, 'm');
    inspector.updateSelect(inline, '');

    expect(dispatch.calls.allArgs()).toEqual([
      [
        new UpdateBlockStyleAction(WORKS, 'g', [
          { option: ['spacing', 'padding', 'left'], value: 'm' },
          { option: ['spacing', 'padding', 'right'], value: 'm' },
        ]),
      ],
      [
        new UpdateBlockStyleAction(WORKS, 'g', [
          { option: ['spacing', 'padding', 'left'], value: null },
          { option: ['spacing', 'padding', 'right'], value: null },
        ]),
      ],
    ]);
  });
});

function colorFieldsOf(inspector: BlockInspectorComponent) {
  return inspector
    .inspected()!
    .design.flatMap((section) => section.fields)
    .flatMap((field) => (field.kind === 'color' ? [field] : []));
}

function selectFieldsOf(inspector: BlockInspectorComponent) {
  return inspector
    .inspected()!
    .design.flatMap((section) => section.fields)
    .flatMap((field) => (field.kind === 'select' ? [field] : []));
}
