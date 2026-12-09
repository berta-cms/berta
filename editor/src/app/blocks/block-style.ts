import { BlockTypesStateModel } from './block-types-state/block-types-state.model';
import { Block } from './section-blocks-state/section-blocks-state.model';

/**
 * A block's design options, as BlockStyle (PHP) describes them: names from the site's design (a palette colour, a
 * size of the spacing scale) or, for a colour, a value of its own, as #1f5eff
 */
export interface BlockStyle {
  color?: { [color in BlockStyleColor]?: string };
  spacing?: { padding?: { [side in BlockStyleSide]?: BlockSpacingSize } };
}

/** The design options a block type offers */
export interface BlockSupports {
  color?: { [color in BlockStyleColor]?: boolean };
  spacing?: { padding?: boolean };
}

/** A design option set, as ['color', 'text'], or removed for null */
export interface BlockStyleChange {
  option: string[];
  value: string | null;
}

export type BlockStyleColor = 'text' | 'background' | 'link';
export type BlockStyleSide = 'top' | 'right' | 'bottom' | 'left';
export type BlockSpacingSize = 's' | 'm' | 'l' | 'xl';

/** The colours of the site's design a block can take by name, as the Colors design settings */
export const BLOCK_PALETTE = ['text', 'background', 'accent', 'muted'];
export const BLOCK_SPACING_SIZES: BlockSpacingSize[] = ['s', 'm', 'l', 'xl'];
export const BLOCK_STYLE_COLORS: BlockStyleColor[] = [
  'text',
  'background',
  'link',
];
export const BLOCK_STYLE_SIDES: BlockStyleSide[] = [
  'top',
  'right',
  'bottom',
  'left',
];
/** A colour of a block's own, #rrggbb, or #rrggbbaa with its opacity */
const COLOR_PATTERN = /^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/;
const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

/**
 * The CSS declarations of a style, by the option they belong to. Values that aren't valid are left out.
 */
export function blockStyleDeclarations(style: unknown): {
  [option: string]: string[];
} {
  const color = objectAt(style, 'color');
  const padding = objectAt(objectAt(style, 'spacing'), 'padding');
  const declarations: { [option: string]: string[] } = {};
  const add = (option: string, ...values: string[]) =>
    (declarations[option] ??= []).push(...values);

  const text = colorValue(color['text']);
  const background = colorValue(color['background']);
  const link = colorValue(color['link']);

  if (text !== null) {
    add('color', `--bb-color-text: ${text}`, `color: ${text}`);
  }
  if (background !== null) {
    add(
      'color',
      `--bb-color-background: ${background}`,
      `background-color: ${background}`,
    );
  }
  if (link !== null) {
    add('color', `--bb-color-link: ${link}`, `--bb-color-link-hover: ${link}`);
  }

  for (const side of BLOCK_STYLE_SIDES) {
    const size = padding[side];

    if (BLOCK_SPACING_SIZES.includes(size as BlockSpacingSize)) {
      add('spacing', `padding-${side}: var(--bb-space-${size})`);
    }
  }

  return declarations;
}

/**
 * The style sheet of blocks, as the site renders it: a rule for each block with a style, the blocks inside other
 * blocks too, applied to the element inside the block its type names for the option, if it does
 */
export function blockStylesCss(
  blocks: Block[],
  types: BlockTypesStateModel,
): string {
  const rules: string[] = [];

  for (const block of blocks) {
    if (ID_PATTERN.test(block.id)) {
      for (const [option, declarations] of Object.entries(
        blockStyleDeclarations(block.style),
      )) {
        const element = types[block.type]?.selectors?.[option];

        rules.push(
          `.bb-site .bb-s-${block.id}${element ? ` ${element}` : ''} { ${declarations.join('; ')}; }`,
        );
      }
    }

    const children = blockStylesCss(block.children ?? [], types);

    if (children) {
      rules.push(children);
    }
  }

  return rules.join('\n');
}

/**
 * The class of a styled block, or null for a block without a style the site shows
 */
export function blockStyleClass(block: Block): string | null {
  return ID_PATTERN.test(block.id) &&
    Object.keys(blockStyleDeclarations(block.style)).length
    ? `bb-s-${block.id}`
    : null;
}

/**
 * The style with options changed, or removed for null, without the parts left empty; undefined for no style
 */
export function withBlockStyleOptions(
  style: BlockStyle | undefined,
  changes: BlockStyleChange[],
): BlockStyle | undefined {
  return withoutEmptyParts(
    changes.reduce<{ [key: string]: unknown }>(
      (changed, { option, value }) => setAt(changed, option, value),
      { ...style },
    ),
  ) as BlockStyle | undefined;
}

/** The value of a style option, as ['color', 'text'], or null for none */
export function blockStyleOption(
  style: BlockStyle | undefined,
  path: string[],
): string | null {
  const value = path.reduce<unknown>(
    (part, key) => (isObject(part) ? part[key] : undefined),
    style,
  );

  return typeof value === 'string' ? value : null;
}

function setAt(
  object: { [key: string]: unknown },
  [key, ...rest]: string[],
  value: string | null,
): { [key: string]: unknown } {
  return {
    ...object,
    [key]: rest.length
      ? setAt(isObject(object[key]) ? object[key] : {}, rest, value)
      : value,
  };
}

function withoutEmptyParts(value: unknown): unknown {
  if (!isObject(value)) {
    return value ?? undefined;
  }

  const entries = Object.entries(value)
    .map(([key, part]) => [key, withoutEmptyParts(part)] as const)
    .filter(([, part]) => part !== undefined);

  return entries.length ? Object.fromEntries(entries) : undefined;
}

function colorValue(color: unknown): string | null {
  if (BLOCK_PALETTE.includes(color as string)) {
    return `var(--bb-palette-${color})`;
  }

  return typeof color === 'string' && COLOR_PATTERN.test(color)
    ? color.toLowerCase()
    : null;
}

function objectAt(value: unknown, key: string): { [key: string]: unknown } {
  const part = isObject(value) ? value[key] : undefined;

  return isObject(part) ? part : {};
}

function isObject(value: unknown): value is { [key: string]: unknown } {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
