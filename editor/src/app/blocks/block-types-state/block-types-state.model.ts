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
 * other attributes have the values its `when` names: a value (an empty string for an attribute the block hasn't set),
 * one of the values a list names, or any value but the one `not` names.
 */
export interface BlockSettingConfig extends SettingConfigModel {
  when?: BlockWhen;
}

export type BlockWhen = {
  [attribute: string]: string | string[] | { not: string };
};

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
  /** The custom property its space between blocks is written to, for a type whose styles use it, as a gallery's */
  gapProperty?: string;
  /** The scale the steps of its space between blocks come from, when not the site's spacing scale, as a gallery's */
  gapScale?: string;
  /**
   * How the Design tab shows a design option of the type, by its field, as `blockGap`: under another title, or only
   * while the block's attributes have the values `when` names, as a setting's `when` does
   */
  design?: { [field: string]: BlockDesignFieldConfig };
}

export interface BlockDesignFieldConfig {
  title?: string;
  when?: BlockWhen;
}

/**
 * The block types by name, as core/heading
 */
export interface BlockTypesStateModel {
  [name: string]: BlockType;
}
