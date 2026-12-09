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
  setting?: SettingConfigModel;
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
  /** The element inside the block a design option applies to, by option, when not the block itself */
  selectors?: { [option: string]: string };
}

/**
 * The block types by name, as core/heading
 */
export interface BlockTypesStateModel {
  [name: string]: BlockType;
}
