import {
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { Store } from '@ngxs/store';

import { SettingConfigModel, SettingModel } from '../shared/interfaces';
import { SiteTemplateSettingsState } from '../sites/template-settings/site-template-settings.state';
import { SiteTemplatesState } from '../sites/template-settings/site-templates.state';
import { BlockPaletteColor } from './block-color-field.component';
import { isBlockMediaFileName } from './block-gallery';
import { BlockGalleryEditorService } from './block-gallery-editor.service';
import {
  BLOCK_PALETTE,
  BLOCK_STYLE_COLORS,
  BlockStyle,
  BlockStyleColor,
  blockStyleOption,
  isRow,
} from './block-style';
import {
  BlockSelectionService,
  SelectedBlock,
} from './block-selection.service';
import { toLinkAddress } from './block-link';
import { findBlock } from './block-tree';
import {
  BlockAttributeType,
  BlockSettingConfig,
  BlockType,
  BlockTypesStateModel,
} from './block-types-state/block-types-state.model';
import {
  BlocksStateModel,
  loadedBlockDoc,
} from './blocks-state/blocks-state.model';
import {
  UpdateBlockAttrsAction,
  UpdateBlockStyleAction,
} from './blocks-state/blocks.actions';

/**
 * A setting of the inspected block: one of its attributes
 */
interface InspectorField {
  /** The block it belongs to, so a value typed before another block was selected still goes to its own block */
  block: SelectedBlock;
  attribute: BlockAttributeType;
  config: SettingConfigModel;
  /** The attribute's name and value */
  setting: SettingModel;
}

/**
 * A colour of the inspected block
 */
interface ColorField {
  kind: 'color';
  block: SelectedBlock;
  option: string[];
  label: string;
  value: string | null;
}

/**
 * A design option of the inspected block with names to choose from, as a font size. One field may set more than one
 * option to the same value, as the padding at the top and the bottom.
 */
interface SelectField {
  kind: 'select';
  block: SelectedBlock;
  options: string[][];
  config: SettingConfigModel;
  setting: SettingModel;
}

type DesignField = ColorField | SelectField;

/** The design options of a group, as Typography, that the block type supports */
interface DesignSection {
  title: string;
  fields: DesignField[];
}

interface Inspected {
  title: string;
  fields: InspectorField[];
  design: DesignSection[];
  /** A video block's uploaded file, or the field to upload one, which come first */
  videoFile: InspectedVideoFile | null;
}

interface InspectedVideoFile {
  block: SelectedBlock;
  /** The file's name, empty for none */
  src: string;
  /** The poster's file name, empty for none */
  poster: string;
}

type InspectorTab = 'settings' | 'design';

const COLOR_LABELS: { [color in BlockStyleColor]: string } = {
  text: 'Text color',
  background: 'Background color',
  link: 'Link color',
};

/** The sizes of the Spacing design settings, as they are titled there */
const SPACING_SIZES = [
  { title: 'Small', value: 's' },
  { title: 'Medium', value: 'm' },
  { title: 'Large', value: 'l' },
  { title: 'Extra large', value: 'xl' },
];

/**
 * The settings of the block selected in the block canvas, from the attributes its block type gives a setting, and
 * on the Design tab its design options, as far as its type supports them. A change is saved right away and can be
 * undone, as other changes to blocks. The panel stays open while no block is selected, so selecting one doesn't
 * change the width of the canvas.
 */
@Component({
  selector: 'berta-block-inspector',
  standalone: false,
  template: `
    <div
      class="block-inspector setting-group is-expanded"
      role="complementary"
      aria-label="Block settings"
    >
      @if (inspected(); as inspected) {
        <h3>{{ inspected.title }}</h3>
        @if (hasDesign(inspected)) {
          <div class="block-inspector-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              [attr.aria-selected]="shownTab(inspected) === 'settings'"
              (click)="tab.set('settings')"
            >
              Settings
            </button>
            <button
              type="button"
              role="tab"
              [attr.aria-selected]="shownTab(inspected) === 'design'"
              (click)="tab.set('design')"
            >
              Design
            </button>
          </div>
        }
        @if (shownTab(inspected) === 'design') {
          <div class="settings" role="tabpanel">
            @for (section of inspected.design; track section.title) {
              <div class="block-inspector-section">
                <h4>{{ section.title }}</h4>
                @for (
                  field of section.fields;
                  track field.block.blockId + '/' + fieldKey(field)
                ) {
                  @if (field.kind === 'color') {
                    <berta-block-color-field
                      class="setting"
                      [label]="field.label"
                      [palette]="palette()"
                      [value]="field.value"
                      (change)="
                        updateStyle(field.block, [field.option], $event)
                      "
                      (preview)="
                        previewStyle(field.block, [field.option], $event)
                      "
                    ></berta-block-color-field>
                  } @else {
                    <berta-setting
                      [setting]="field.setting"
                      [config]="field.config"
                      (update)="updateSelect(field, $event.value)"
                    ></berta-setting>
                  }
                }
              </div>
            }
          </div>
        } @else if (showsGalleryFiles()) {
          <!-- The file clicked among the gallery's files over the canvas, then the gallery's own settings -->
          <div class="settings">
            <div class="block-inspector-section">
              <h4>File</h4>
              <berta-block-gallery-file-settings></berta-block-gallery-file-settings>
            </div>
            <div class="block-inspector-section">
              <h4>Gallery</h4>
              <ng-container
                *ngTemplateOutlet="fields; context: { $implicit: inspected }"
              ></ng-container>
            </div>
          </div>
        } @else if (inspected.videoFile; as file) {
          <!-- A video block's file, then the settings of the block -->
          <div class="settings">
            <div class="block-inspector-section">
              <h4>File</h4>
              <berta-block-video-file-settings
                [block]="file.block"
                [src]="file.src"
                [poster]="file.poster"
              ></berta-block-video-file-settings>
            </div>
            <div class="block-inspector-section">
              <h4>Video</h4>
              <ng-container
                *ngTemplateOutlet="fields; context: { $implicit: inspected }"
              ></ng-container>
            </div>
          </div>
        } @else {
          <div class="settings">
            <div>
              <ng-container
                *ngTemplateOutlet="fields; context: { $implicit: inspected }"
              ></ng-container>
            </div>
          </div>
        }
      } @else {
        <h3>Block</h3>
        <div class="settings">
          <div>
            <p class="setting setting-description">
              Select a block to change its settings.
            </p>
          </div>
        </div>
      }
    </div>
    <ng-template #fields let-inspected>
      @for (
        field of inspected.fields;
        track field.block.blockId + '/' + field.setting.slug
      ) {
        <berta-setting
          [setting]="field.setting"
          [config]="field.config"
          (update)="update(field, $event.value)"
        ></berta-setting>
      } @empty {
        <p class="setting setting-description">This block has no settings.</p>
      }
    </ng-template>
  `,
  styles: [
    `
      :host {
        display: contents;
      }

      .block-inspector {
        flex: 0 0 18rem;
        box-sizing: border-box;
        overflow-y: auto;
        border-left: 1px solid #e5e5e5;
      }

      .settings {
        padding-top: 1.3em;
      }

      /* One block's settings fill the panel: no line under them, as between the sidebar's groups */
      .block-inspector > .settings {
        border-bottom: 0;
      }

      .block-inspector-tabs {
        display: flex;
        gap: 1.5em;
        padding: 0 20px;
        border-bottom: 1px solid #e5e5e5;
      }

      .block-inspector-tabs button {
        margin-bottom: -1px;
        padding: 0.6em 0;
        border: 0;
        border-bottom: 2px solid transparent;
        background: none;
        color: inherit;
        font: inherit;
        cursor: pointer;
      }

      .block-inspector-tabs button[aria-selected='true'] {
        border-bottom-color: currentColor;
      }

      .block-inspector-section + .block-inspector-section {
        border-top: 1px solid rgb(0 0 0 / 10%);
      }

      /* The line between sections is the sections' own, not the one setting groups give their headings */
      .block-inspector-section h4 {
        margin: 0;
        padding: 1em 20px 0;
        border-top: 0;
        font-size: inherit;
        font-weight: bold;
      }

      /* The tabs' line is above the first section */
      .settings:has(> .block-inspector-section) {
        padding-top: 0;
      }
    `,
  ],
})
export class BlockInspectorComponent {
  private store = inject(Store);
  private selection = inject(BlockSelectionService);
  private galleryEditor = inject(BlockGalleryEditorService);

  private blockTypes = this.store.selectSignal(
    (state: { blockTypes: BlockTypesStateModel }) => state.blockTypes,
  );
  private blocks = this.store.selectSignal(
    (state: { blocks: BlocksStateModel }) => state.blocks,
  );
  private designSettings = this.store.selectSignal(
    SiteTemplateSettingsState.getCurrentSiteTemplateSettings,
  );
  private designConfig = this.store.selectSignal(
    SiteTemplatesState.getCurrentTemplateConfig,
  );

  /** The tab chosen last, shown for each block that has it */
  readonly tab = signal<InspectorTab>('settings');

  /** The colours of the site's design, as the Colors design settings have them now */
  readonly palette = computed((): BlockPaletteColor[] => {
    const config = this.designConfig()?.['colors'];
    const settings = this.designSettings()?.find(
      (group) => group.slug === 'colors',
    )?.settings;

    return BLOCK_PALETTE.map((name) => ({
      name,
      title: config?.[name]?.title ?? name,
      value: String(
        settings?.find((setting) => setting.slug === name)?.value ??
          config?.[name]?.default ??
          '',
      ),
    }));
  });

  readonly inspected = computed((): Inspected | null => {
    const selected = this.selection.selected();
    const blocks =
      selected && loadedBlockDoc(this.blocks(), selected.doc)?.blocks;
    const block = selected && blocks && findBlock(blocks, selected.blockId);
    const type = block && this.blockTypes()[block.type];

    if (!selected || !block || !type) {
      return null;
    }

    return {
      // A group set to a row is a Row, as the inserter names it
      title: isRow(block) ? 'Row' : type.title,
      design: designSections(selected, type, block.style, block.attrs),
      videoFile:
        block.type === 'core/video'
          ? {
              block: selected,
              src: isBlockMediaFileName(block.attrs?.['src'])
                ? (block.attrs!['src'] as string)
                : '',
              poster: isBlockMediaFileName(block.attrs?.['poster'])
                ? (block.attrs!['poster'] as string)
                : '',
            }
          : null,
      fields: Object.entries(type.attributes).flatMap(([name, attribute]) =>
        attribute.setting && isSettingShown(attribute.setting, block.attrs)
          ? [
              {
                block: selected,
                attribute,
                // Nothing replaces a field after a change, so it stays enabled for the next one
                config: isToggle(attribute.setting)
                  ? {
                      ...attribute.setting,
                      values: TOGGLE_VALUES,
                      enabledOnUpdate: true,
                    }
                  : { ...attribute.setting, enabledOnUpdate: true },
                setting: {
                  slug: name,
                  value: isToggle(attribute.setting)
                    ? (block.attrs?.[name] ?? attribute.default ?? '') ===
                      attribute.setting.values![0].value
                      ? TOGGLE_ON
                      : TOGGLE_OFF
                    : toFieldValue(block.attrs?.[name] ?? attribute.default),
                },
              },
            ]
          : [],
      ),
    };
  });

  /** Whether the inspected block is the gallery whose files show over the canvas */
  readonly showsGalleryFiles = computed(() => {
    const selected = this.selection.selected();

    return (
      !!selected && this.galleryEditor.isEdited(selected.doc, selected.blockId)
    );
  });

  constructor() {
    // A click on one of the gallery's files shows its settings
    effect(() => {
      this.galleryEditor.selectedSrc();

      if (untracked(this.showsGalleryFiles)) {
        this.tab.set('settings');
      }
    });
  }

  hasDesign(inspected: Inspected): boolean {
    return inspected.design.length > 0;
  }

  /** The Design tab for a block that has design options, if it's chosen; else the Settings tab */
  shownTab(inspected: Inspected): InspectorTab {
    return this.hasDesign(inspected) ? this.tab() : 'settings';
  }

  updateStyle(block: SelectedBlock, options: string[][], value: string | null) {
    this.store.dispatch(
      new UpdateBlockStyleAction(
        block.doc,
        block.blockId,
        options.map((option) => ({ option, value })),
      ),
    );
  }

  /** Shows a style in the canvas before it's made, or, for null, the block's own style again */
  previewStyle(
    block: SelectedBlock,
    options: string[][],
    value: string | null,
  ) {
    this.selection.stylePreview.set(
      value === null
        ? null
        : { ...block, changes: options.map((option) => ({ option, value })) },
    );
  }

  fieldKey(field: DesignField): string {
    return designFieldName(field);
  }

  /** The empty choice, as Default, removes the options */
  updateSelect(field: SelectField, value: unknown) {
    this.updateStyle(
      field.block,
      field.options,
      typeof value === 'string' && value !== '' ? value : null,
    );
  }

  /**
   * An empty choice of an attribute with fixed values, as the content width of an image, removes the attribute. A
   * link is tidied as `toLinkAddress` does, so it's one the server takes. A number typed for a whole number, as a
   * slideshow's autoplay seconds, is saved as one, and an empty field removes it.
   */
  update(field: InspectorField, value: unknown) {
    const enumValues = field.attribute.enum;
    const toggleValues = field.attribute.setting?.values;

    if (isToggle(field.attribute.setting) && toggleValues) {
      value = toggleValues[value === TOGGLE_ON ? 0 : 1].value;
    }

    if (field.attribute.format === 'link' && typeof value === 'string') {
      value = toLinkAddress(value);
    }

    if (field.attribute.type === 'integer' && typeof value === 'string') {
      value = value.trim() === '' ? null : Number(value);
    }

    this.store.dispatch(
      new UpdateBlockAttrsAction(field.block.doc, field.block.blockId, {
        [field.setting.slug]:
          value === '' && enumValues && !enumValues.includes('') ? null : value,
      }),
    );
  }
}

/** Whether the block's attributes have the values a setting's `when` names */
function isSettingShown(
  setting: Pick<BlockSettingConfig, 'when'>,
  attrs: { [name: string]: unknown } | undefined,
): boolean {
  return Object.entries(setting.when ?? {}).every(([name, value]) => {
    const attr = attrs?.[name] ?? '';

    if (typeof value === 'object' && !Array.isArray(value)) {
      return attr !== value.not;
    }

    return (Array.isArray(value) ? value : [value]).includes(attr as string);
  });
}

/** What a switch gives and takes: on or off */
const TOGGLE_ON = '1';
const TOGGLE_OFF = '0';
const TOGGLE_VALUES = [
  { title: '', value: TOGGLE_ON },
  { title: '', value: TOGGLE_OFF },
];

/**
 * A block setting shown as a switch: its first value is the one when it's on, its second the one when it's off, as
 * captions shown ('') and hidden ('hidden'). The switch itself only takes on and off.
 */
function isToggle(setting: BlockSettingConfig | undefined): boolean {
  return setting?.format === 'toggle' && setting.values?.length === 2;
}

function toFieldValue(value: unknown): string | number {
  return typeof value === 'number' || typeof value === 'string' ? value : '';
}

/**
 * The design options a block type supports, by group. A block with only a text colour, as a heading or a separator,
 * calls it its colour. The space between the blocks inside a block is named for how it lays them out. The type's
 * `design` may give a field another title, or show it only while the block's attributes have the values its `when`
 * names, as a gallery's space between images shows only for a grid.
 */
function designSections(
  block: SelectedBlock,
  type: BlockType,
  style: BlockStyle | undefined,
  attrs: { [name: string]: unknown } | undefined,
): DesignSection[] {
  const supports = type.supports ?? {};
  const colors = BLOCK_STYLE_COLORS.filter((color) => supports.color?.[color]);
  const color = (option: string[], label: string): ColorField => ({
    kind: 'color',
    block,
    option,
    label,
    value: blockStyleOption(style, option),
  });
  const select = (
    slug: string,
    title: string,
    options: string[][],
    values: { title: string; value: string }[],
  ): SelectField => ({
    kind: 'select',
    block,
    options,
    config: {
      title,
      format: 'select',
      values,
      enabledOnUpdate: true,
    } as SettingConfigModel,
    setting: {
      slug,
      value:
        options
          .map((option) => blockStyleOption(style, option))
          .find((value) => value !== null) ?? '',
    },
  });
  const sections: DesignSection[] = [
    {
      title: 'Color',
      fields: colors.map((name) =>
        color(
          ['color', name],
          colors.length === 1 && name === 'text' ? 'Color' : COLOR_LABELS[name],
        ),
      ),
    },
    {
      title: 'Typography',
      fields: [
        ...(supports.typography?.fontSize
          ? [
              select(
                'fontSize',
                'Font size',
                [['typography', 'fontSize']],
                [
                  { title: 'Default', value: '' },
                  { title: 'Small', value: 's' },
                  { title: 'Normal', value: 'm' },
                  { title: 'Large', value: 'l' },
                  { title: 'Extra large', value: 'xl' },
                ],
              ),
            ]
          : []),
        ...(supports.typography?.textAlign
          ? [
              select(
                'textAlign',
                'Alignment',
                [['typography', 'textAlign']],
                [
                  { title: 'Default', value: '' },
                  { title: 'Left', value: 'left' },
                  { title: 'Center', value: 'center' },
                  { title: 'Right', value: 'right' },
                ],
              ),
            ]
          : []),
      ],
    },
    {
      title: 'Spacing',
      fields: [
        ...(supports.spacing?.padding
          ? [
              select(
                'paddingBlock',
                'Padding top and bottom',
                [
                  ['spacing', 'padding', 'top'],
                  ['spacing', 'padding', 'bottom'],
                ],
                [{ title: 'None', value: '' }, ...SPACING_SIZES],
              ),
              select(
                'paddingInline',
                'Padding left and right',
                [
                  ['spacing', 'padding', 'left'],
                  ['spacing', 'padding', 'right'],
                ],
                [{ title: 'None', value: '' }, ...SPACING_SIZES],
              ),
            ]
          : []),
        ...(supports.spacing?.blockGap
          ? [
              select(
                'blockGap',
                type.layout === 'flex'
                  ? 'Space between columns'
                  : 'Space between blocks',
                [['spacing', 'blockGap']],
                [
                  { title: 'Default', value: '' },
                  { title: 'None', value: 'none' },
                  ...SPACING_SIZES,
                ],
              ),
            ]
          : []),
      ],
    },
    {
      title: 'Border',
      fields: [
        ...(supports.border?.width
          ? [
              select(
                'borderWidth',
                'Border width',
                [['border', 'width']],
                [
                  { title: 'None', value: '' },
                  { title: 'Thin', value: 'thin' },
                  { title: 'Medium', value: 'medium' },
                  { title: 'Thick', value: 'thick' },
                ],
              ),
            ]
          : []),
        ...(supports.border?.color
          ? [color(['border', 'color'], 'Border color')]
          : []),
        ...(supports.border?.radius
          ? [
              select(
                'borderRadius',
                'Corner radius',
                [['border', 'radius']],
                [
                  { title: 'Default', value: '' },
                  { title: 'None', value: 'none' },
                  { title: 'Small', value: 's' },
                  { title: 'Medium', value: 'm' },
                  { title: 'Large', value: 'l' },
                  { title: 'Round', value: 'full' },
                ],
              ),
            ]
          : []),
      ],
    },
    {
      title: 'Layout',
      fields: supports.layout?.verticalAlignment
        ? [
            select(
              'verticalAlignment',
              'Vertical alignment',
              [['layout', 'verticalAlignment']],
              [
                { title: 'Top', value: '' },
                { title: 'Center', value: 'center' },
                { title: 'Bottom', value: 'bottom' },
              ],
            ),
          ]
        : [],
    },
  ];

  return sections
    .map((section) => ({
      ...section,
      fields: section.fields.flatMap((field) => {
        const config = type.design?.[designFieldName(field)];

        if (config?.when && !isSettingShown(config, attrs)) {
          return [];
        }

        if (config?.title && field.kind === 'color') {
          return [{ ...field, label: config.title }];
        }

        if (config?.title && field.kind === 'select') {
          return [
            { ...field, config: { ...field.config, title: config.title } },
          ];
        }

        return [field];
      }),
    }))
    .filter((section) => section.fields.length > 0);
}

/** A design field's name, as a block type's `design` names it: `blockGap`, or a colour's option, as `color.text` */
function designFieldName(field: DesignField): string {
  return field.kind === 'color' ? field.option.join('.') : field.setting.slug;
}
