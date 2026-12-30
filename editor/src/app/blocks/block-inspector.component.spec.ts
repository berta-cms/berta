import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Store } from '@ngxs/store';

import { BlockGalleryEditorService } from './block-gallery-editor.service';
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
          // A switch that is on while the attribute is absent
          captions: {
            type: 'string',
            enum: ['hidden'],
            setting: {
              title: 'Show captions',
              format: 'toggle',
              values: [
                { title: 'Yes', value: '' },
                { title: 'No', value: 'hidden' },
              ],
            },
          },
        },
      },
      'core/video': {
        name: 'core/video',
        title: 'Video',
        attributes: {
          src: { type: 'string' },
          url: {
            type: 'string',
            default: '',
            setting: {
              title: 'Video address',
              format: 'text',
              when: { src: '' },
            },
          },
          loop: {
            type: 'string',
            enum: ['yes'],
            setting: {
              title: 'Loop',
              format: 'toggle',
              values: [
                { title: 'Yes', value: 'yes' },
                { title: 'No', value: '' },
              ],
              when: { src: { not: '' } },
            },
          },
        },
      },
      'core/gallery': {
        name: 'core/gallery',
        title: 'Gallery',
        attributes: { layout: { type: 'string', enum: ['grid', 'stack'] } },
        supports: { spacing: { blockGap: true }, border: { radius: true } },
        design: {
          blockGap: {
            title: 'Space between images',
            when: { layout: ['grid', 'stack'] },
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
            {
              id: 'embed',
              type: 'core/video',
              attrs: { url: 'https://vimeo.com/1' },
            },
            {
              id: 'film',
              type: 'core/video',
              attrs: {
                src: 'film.mp4',
                poster: 'still.jpg',
                url: 'https://vimeo.com/1',
              },
            },
            {
              id: 'outside',
              type: 'core/video',
              attrs: { src: '../film.mp4' },
            },
            { id: 'slideshow', type: 'core/gallery' },
            { id: 'grid', type: 'core/gallery', attrs: { layout: 'grid' } },
            { id: 'stack', type: 'core/gallery', attrs: { layout: 'stack' } },
          ],
        },
      },
    },
  });
  let dispatch: jasmine.Spy;
  let inspector: BlockInspectorComponent;
  let selection: BlockSelectionService;
  /** The block whose gallery files show over the canvas */
  let galleryShown: ReturnType<typeof signal<string | null>>;
  let gallerySelectedSrc: ReturnType<typeof signal<string | null>>;

  beforeEach(() => {
    dispatch = jasmine.createSpy('dispatch');
    galleryShown = signal<string | null>(null);
    gallerySelectedSrc = signal<string | null>(null, { equal: () => false });
    TestBed.configureTestingModule({
      providers: [
        {
          provide: BlockGalleryEditorService,
          useValue: {
            isEdited: (_doc: BlockDocRef, blockId: string) =>
              galleryShown() === blockId,
            selectedSrc: gallerySelectedSrc,
          },
        },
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

  it("shows the clicked file's settings on the Settings tab while the gallery's files show over the canvas", () => {
    selection.selected.set({ doc: WORKS, blockId: 'img' });
    TestBed.tick();
    expect(inspector.showsGalleryFiles()).toBeFalse();

    inspector.tab.set('design');
    gallerySelectedSrc.set('a.jpg');
    TestBed.tick();
    expect(inspector.tab()).toBe('design');

    galleryShown.set('img');
    expect(inspector.showsGalleryFiles()).toBeTrue();

    gallerySelectedSrc.set('a.jpg');
    TestBed.tick();
    expect(inspector.tab()).toBe('settings');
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
      { slug: 'captions', value: '1' },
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

  it("shows a video's address without a file, and the settings only a file has with one, after the file field", () => {
    const inspect = (blockId: string) => {
      selection.selected.set({ doc: WORKS, blockId });
      const inspected = inspector.inspected()!;

      return {
        fields: inspected.fields.map((field) => field.setting.slug),
        file: inspected.videoFile,
      };
    };

    // A video at an address can take a file too
    expect(inspect('embed')).toEqual({
      fields: ['url'],
      file: { block: { doc: WORKS, blockId: 'embed' }, src: '', poster: '' },
    });
    expect(inspect('film')).toEqual({
      fields: ['loop'],
      file: {
        block: { doc: WORKS, blockId: 'film' },
        src: 'film.mp4',
        poster: 'still.jpg',
      },
    });
    // A file name pointing outside the block media folder is no file, as on the site
    expect(inspect('outside').file!.src).toBe('');
    expect(inspect('img').file).toBeNull();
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

  it('saves a number typed for a whole number as one, and removes it when the field is emptied', () => {
    const setting = { title: 'Autoplay', format: 'text' as const };
    const autoplay = {
      block: { doc: WORKS, blockId: 'img' },
      attribute: { type: 'integer', setting },
      config: setting,
      setting: { slug: 'autoplay', value: '' },
    };

    inspector.update(autoplay, '5');
    expect(dispatch).toHaveBeenCalledWith(
      new UpdateBlockAttrsAction(WORKS, 'img', { autoplay: 5 }),
    );

    inspector.update(autoplay, '0');
    expect(dispatch).toHaveBeenCalledWith(
      new UpdateBlockAttrsAction(WORKS, 'img', { autoplay: 0 }),
    );

    inspector.update(autoplay, ' ');
    expect(dispatch).toHaveBeenCalledWith(
      new UpdateBlockAttrsAction(WORKS, 'img', { autoplay: null }),
    );
  });

  it("shows a switch as on for its setting's first value, and sets the first or the second value", () => {
    selection.selected.set({ doc: WORKS, blockId: 'img' });
    const [, , captions] = inspector.inspected()!.fields;

    expect(captions.config.values).toEqual([
      { title: '', value: '1' },
      { title: '', value: '0' },
    ]);

    inspector.update(captions, '0');
    expect(dispatch).toHaveBeenCalledWith(
      new UpdateBlockAttrsAction(WORKS, 'img', { captions: 'hidden' }),
    );

    inspector.update(captions, '1');
    expect(dispatch).toHaveBeenCalledWith(
      new UpdateBlockAttrsAction(WORKS, 'img', { captions: null }),
    );

    const before = state();
    const hidden = structuredClone(before) as {
      blocks: {
        '': {
          'section:works': {
            blocks: { children: { children: { attrs: object }[] }[] }[];
          };
        };
      };
    };

    hidden.blocks['']['section:works'].blocks[2].children[0].children[0].attrs =
      { src: 'a.jpg', captions: 'hidden' };
    state.set(hidden);
    expect(inspector.inspected()!.fields[2].setting.value).toBe('0');
    state.set(before);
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

  it("shows a design option under the title its block type gives it, only while the block's attributes have one of the values it names", () => {
    expect(designOf('grid')).toEqual([
      ['Spacing', [['Space between images', '']]],
      ['Border', [['Corner radius', '']]],
    ]);
    expect(designOf('stack')).toEqual([
      ['Spacing', [['Space between images', '']]],
      ['Border', [['Corner radius', '']]],
    ]);
    expect(designOf('slideshow')).toEqual([
      ['Border', [['Corner radius', '']]],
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
