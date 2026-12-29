import { SettingConfigModel } from '../../shared/interfaces';
import { BlockSupports } from '../block-style';

/**
 * A block attribute, as JSON Schema describes it. One with a setting is set in the block inspector.
 */
export interface BlockAttributeType {
  type?: string;
  /** Rich text (`richtext`) or a link (`link`), which the server checks besides the JSON Schema */
  format?: string;
  enum?: unknown[];
  default?: unknown;
  setting?: BlockSettingConfig;
}

/**
 * How the block inspector shows an attribute: a setting of the editor's settings. It shows only while the block's
 * other attributes have the values its `when` names, an empty string for an attribute the block hasn't set.
 */
export interface BlockSettingConfig extends SettingConfigModel {
  when?: { [attribute: string]: string };
}

/**
 * A block type, from its `block.json`
 */
export interface BlockType {
  name: string;
  title: string;
  attributes: { [name: string]: BlockAttributeType };
  allowedBlocks?: string[];
  parent?: string[];
  /** The design options a block of the type has */
  supports?: BlockSupports;
  /** The element inside the block a part of its style applies to, by part, when not the block itself */
  selectors?: { [part: string]: string };
  /** How a block that holds blocks lays them out: one under the other or side by side */
  layout?: 'flow' | 'flex';
  /**
   * How the Design tab shows a design option of the type, by its field, as `blockGap`: under another title, or only
   * while the block's attributes have the values `when` names, as a setting's `when` does
   */
  design?: { [field: string]: BlockDesignFieldConfig };
}

export interface BlockDesignFieldConfig {
  title?: string;
  when?: { [attribute: string]: string };
}

/**
 * The block types by name, as core/heading
 */
export interface BlockTypesStateModel {
  [name: string]: BlockType;
}
