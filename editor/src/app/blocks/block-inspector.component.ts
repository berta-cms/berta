import { Component, computed, inject, signal } from '@angular/core';
import { Store } from '@ngxs/store';

import { SettingConfigModel, SettingModel } from '../shared/interfaces';
import { SiteTemplateSettingsState } from '../sites/template-settings/site-template-settings.state';
import { SiteTemplatesState } from '../sites/template-settings/site-templates.state';
import { BlockPaletteColor } from './block-color-field.component';
import {
  BLOCK_PALETTE,
  BLOCK_SPACING_SIZES,
  BLOCK_STYLE_COLORS,
  BlockStyle,
  BlockStyleColor,
  BlockStyleSide,
  BlockSupports,
  blockStyleOption,
} from './block-style';
import {
  BlockSelectionService,
  SelectedBlock,
} from './block-selection.service';
import { toLinkAddress } from './block-link';
import { findBlock } from './block-tree';
import {
  BlockAttributeType,
  BlockTypesStateModel,
} from './block-types-state/block-types-state.model';
import { SectionBlocksStateModel } from './section-blocks-state/section-blocks-state.model';
import {
  UpdateSectionBlockAttrsAction,
  UpdateSectionBlockStyleAction,
} from './section-blocks-state/section-blocks.actions';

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
  block: SelectedBlock;
  option: string[];
  label: string;
  value: string | null;
}

/**
 * The padding of the inspected block on two opposite sides, set together
 */
interface PaddingField {
  block: SelectedBlock;
  sides: BlockStyleSide[];
  config: SettingConfigModel;
  setting: SettingModel;
}

interface Inspected {
  title: string;
  fields: InspectorField[];
  colors: ColorField[];
  paddings: PaddingField[];
}

type InspectorTab = 'settings' | 'design';

const COLOR_LABELS: { [color in BlockStyleColor]: string } = {
  text: 'Text color',
  background: 'Background color',
  link: 'Link color',
};

/** The sizes of the Spacing design settings, as they are titled there */
const PADDING_VALUES = [
  { title: 'None', value: '' },
  ...BLOCK_SPACING_SIZES.map((size) => ({
    title: { s: 'Small', m: 'Medium', l: 'Large', xl: 'Extra large' }[size],
    value: size,
  })),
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
            <div>
              @for (
                field of inspected.colors;
                track field.block.blockId + '/' + field.option.join('.')
              ) {
                <berta-block-color-field
                  class="setting"
                  [label]="field.label"
                  [palette]="palette()"
                  [value]="field.value"
                  (change)="updateStyle(field.block, [field.option], $event)"
                  (preview)="
                    previewStyle(field.block, [field.option], $event)
                  "
                ></berta-block-color-field>
              }
              @for (
                field of inspected.paddings;
                track field.block.blockId + '/' + field.setting.slug
              ) {
                <berta-setting
                  [setting]="field.setting"
                  [config]="field.config"
                  (update)="updatePadding(field, $event.value)"
                ></berta-setting>
              }
            </div>
          </div>
        } @else {
          <div class="settings">
            <div>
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
                <p class="setting setting-description">
                  This block has no settings.
                </p>
              }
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
    `,
  ],
})
export class BlockInspectorComponent {
  private store = inject(Store);
  private selection = inject(BlockSelectionService);

  private blockTypes = this.store.selectSignal(
    (state: { blockTypes: BlockTypesStateModel }) => state.blockTypes,
  );
  private sectionBlocks = this.store.selectSignal(
    (state: { sectionBlocks: SectionBlocksStateModel }) => state.sectionBlocks,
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
      selected &&
      this.sectionBlocks()[selected.site]?.[selected.section]?.blocks;
    const block = selected && blocks && findBlock(blocks, selected.blockId);
    const type = block && this.blockTypes()[block.type];

    if (!selected || !block || !type) {
      return null;
    }

    return {
      title: type.title,
      colors: colorFields(selected, type.supports, block.style),
      paddings: paddingFields(selected, type.supports, block.style),
      fields: Object.entries(type.attributes).flatMap(([name, attribute]) =>
        attribute.setting
          ? [
              {
                block: selected,
                attribute,
                // Nothing replaces a field after a change, so it stays enabled for the next one
                config: { ...attribute.setting, enabledOnUpdate: true },
                setting: {
                  slug: name,
                  value: toFieldValue(block.attrs?.[name] ?? attribute.default),
                },
              },
            ]
          : [],
      ),
    };
  });

  hasDesign(inspected: Inspected): boolean {
    return inspected.colors.length + inspected.paddings.length > 0;
  }

  /** The Design tab for a block that has design options, if it's chosen; else the Settings tab */
  shownTab(inspected: Inspected): InspectorTab {
    return this.hasDesign(inspected) ? this.tab() : 'settings';
  }

  updateStyle(block: SelectedBlock, options: string[][], value: string | null) {
    this.store.dispatch(
      new UpdateSectionBlockStyleAction(
        block.site,
        block.section,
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

  updatePadding(field: PaddingField, value: unknown) {
    this.updateStyle(
      field.block,
      field.sides.map((side) => ['spacing', 'padding', side]),
      typeof value === 'string' && value !== '' ? value : null,
    );
  }

  /**
   * An empty choice of an attribute with fixed values, as the content width of an image, removes the attribute. A
   * link is tidied as `toLinkAddress` does, so it's one the server takes.
   */
  update(field: InspectorField, value: unknown) {
    const enumValues = field.attribute.enum;

    if (field.attribute.format === 'link' && typeof value === 'string') {
      value = toLinkAddress(value);
    }

    this.store.dispatch(
      new UpdateSectionBlockAttrsAction(
        field.block.site,
        field.block.section,
        field.block.blockId,
        {
          [field.setting.slug]:
            value === '' && enumValues && !enumValues.includes('')
              ? null
              : value,
        },
      ),
    );
  }
}

function toFieldValue(value: unknown): string | number {
  return typeof value === 'number' || typeof value === 'string' ? value : '';
}

/**
 * The colours a block type supports. A block with only a text colour, as a heading or a separator, calls it its colour.
 */
function colorFields(
  block: SelectedBlock,
  supports: BlockSupports | undefined,
  style: BlockStyle | undefined,
): ColorField[] {
  const colors = BLOCK_STYLE_COLORS.filter((color) => supports?.color?.[color]);

  return colors.map((color) => {
    const option = ['color', color];

    return {
      block,
      option,
      label:
        colors.length === 1 && color === 'text' ? 'Color' : COLOR_LABELS[color],
      value: blockStyleOption(style, option),
    };
  });
}

/**
 * The padding at the top and the bottom, and at the sides, of a block type that supports padding
 */
function paddingFields(
  block: SelectedBlock,
  supports: BlockSupports | undefined,
  style: BlockStyle | undefined,
): PaddingField[] {
  if (!supports?.spacing?.padding) {
    return [];
  }

  const pairs: [string, string, BlockStyleSide[]][] = [
    ['paddingBlock', 'Padding top and bottom', ['top', 'bottom']],
    ['paddingInline', 'Padding left and right', ['left', 'right']],
  ];

  return pairs.map(([slug, title, sides]) => ({
    block,
    sides,
    config: {
      title,
      format: 'select',
      values: PADDING_VALUES,
      enabledOnUpdate: true,
    } as SettingConfigModel,
    setting: {
      slug,
      value:
        sides
          .map((side) => blockStyleOption(style, ['spacing', 'padding', side]))
          .find((value) => value !== null) ?? '',
    },
  }));
}
