import { Component, computed, inject } from '@angular/core';
import { Store } from '@ngxs/store';

import { SettingConfigModel, SettingModel } from '../shared/interfaces';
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
import { UpdateSectionBlockAttrsAction } from './section-blocks-state/section-blocks.actions';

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

interface Inspected {
  title: string;
  fields: InspectorField[];
}

/**
 * The settings of the block selected in the block canvas, from the attributes its block type gives a setting. A
 * change is saved right away and can be undone, as other changes to blocks. The panel stays open while no block is
 * selected, so selecting one doesn't change the width of the canvas.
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
