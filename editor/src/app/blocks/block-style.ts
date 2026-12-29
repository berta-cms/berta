import { BlockTypesStateModel } from './block-types-state/block-types-state.model';
import { Block } from './blocks-state/blocks-state.model';

/**
 * A block's design options, as BlockStyle (PHP) describes them: names from the site's design (a palette colour, a
 * size of a design scale) or, for a colour, a value of its own, as #1f5eff
 */
export interface BlockStyle {
  color?: { [color in BlockStyleColor]?: string };
  spacing?: {
    padding?: { [side in BlockStyleSide]?: BlockSpacingSize };
    blockGap?: string;
  };
  typography?: { fontSize?: string; textAlign?: string };
  border?: { width?: string; color?: string; radius?: string };
  layout?: { verticalAlignment?: string };
}

/** The design options a block type offers, by group, as ['typography', 'fontSize'] */
export type BlockSupports = {
  [group in keyof typeof BLOCK_STYLE_OPTIONS]?: {
    [option in keyof (typeof BLOCK_STYLE_OPTIONS)[group]]?: boolean;
  };
};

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

/**
 * The design options by group, as a block type's `supports` names them, with the values each takes: a list of names,
 * a colour ('color') or a size of the spacing scale for each side ('sides')
 */
export const BLOCK_STYLE_OPTIONS = {
  color: { text: 'color', background: 'color', link: 'color' },
  spacing: { padding: 'sides', blockGap: ['none', 's', 'm', 'l', 'xl'] },
  typography: {
    fontSize: ['s', 'm', 'l', 'xl'],
    textAlign: ['left', 'center', 'right'],
  },
  border: {
    width: ['thin', 'medium', 'thick'],
    color: 'color',
    radius: ['none', 's', 'm', 'l', 'full'],
  },
  layout: { verticalAlignment: ['top', 'center', 'bottom'] },
} as const;

const BORDER_WIDTHS: { [width: string]: string } = {
  thin: '1px',
  medium: '2px',
  thick: '4px',
};
const RADII: { [radius: string]: string } = {
  none: '0',
  s: 'var(--bb-radius-s)',
  m: 'var(--bb-radius-m)',
  l: 'var(--bb-radius-l)',
  full: '9999px',
};
const VERTICAL_ALIGNMENTS: { [alignment: string]: string } = {
  top: 'start',
  center: 'center',
  bottom: 'end',
};
/** A colour of a block's own, #rrggbb, or #rrggbbaa with its opacity */
const COLOR_PATTERN = /^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/;
const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

/**
 * The CSS declarations of a style, by the part of the block they apply to: color, spacing, blockGap (the blocks
 * inside it), typography, border and layout. The space between the blocks inside is a margin for a block that lays
 * them out one under the other ('flow'), else a gap, or the custom property its type names, as a gallery's
 * `--bb-gallery-gap`, which its styles use. The space is a step of the site's spacing scale, or of the scale its
 * type names, as a gallery's smaller `--bb-gallery-space-*`. Values that aren't valid are left out.
 */
export function blockStyleDeclarations(
  style: unknown,
  layout?: 'flow' | 'flex',
  gapProperty?: string,
  gapScale?: string,
): {
  [part: string]: string[];
} {
  const value = (group: string, option: string) =>
    objectAt(style, group)[option];
  const named = <G extends keyof typeof BLOCK_STYLE_OPTIONS>(
    group: G,
    option: keyof (typeof BLOCK_STYLE_OPTIONS)[G] & string,
  ): string | null => {
    const values = BLOCK_STYLE_OPTIONS[group][option] as unknown;
    const found = value(group, option);

    return Array.isArray(values) && values.includes(found)
      ? (found as string)
      : null;
  };
  const declarations: { [part: string]: string[] } = {};
  const add = (part: string, ...values: string[]) =>
    (declarations[part] ??= []).push(...values);

  const text = colorValue(value('color', 'text'));
  const background = colorValue(value('color', 'background'));
  const link = colorValue(value('color', 'link'));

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

  const padding = objectAt(objectAt(style, 'spacing'), 'padding');

  for (const side of BLOCK_STYLE_SIDES) {
    const size = padding[side];

    if (BLOCK_SPACING_SIZES.includes(size as BlockSpacingSize)) {
      add('spacing', `padding-${side}: var(--bb-space-${size})`);
    }
  }

  const gap = named('spacing', 'blockGap');

  if (gap !== null) {
    // A custom property is used in calculations, where none needs a unit
    const space =
      gap === 'none'
        ? gapProperty
          ? '0px'
          : '0'
        : `var(${gapScale ?? '--bb-space'}-${gap})`;

    add(
      'blockGap',
      `${gapProperty ?? (layout === 'flow' ? 'margin-block-start' : 'gap')}: ${space}`,
    );
  }

  const fontSize = named('typography', 'fontSize');
  const textAlign = named('typography', 'textAlign');

  if (fontSize !== null) {
    add('typography', `font-size: var(--bb-text-${fontSize})`);
  }
  if (textAlign !== null) {
    add('typography', `text-align: ${textAlign}`);
  }

  const width = named('border', 'width');
  const borderColor = colorValue(value('border', 'color'));
  const radius = named('border', 'radius');

  if (width !== null) {
    add(
      'border',
      'border-style: solid',
      `border-width: ${BORDER_WIDTHS[width]}`,
    );
  }
  if (borderColor !== null) {
    add('border', `border-color: ${borderColor}`);
  }
  if (radius !== null) {
    add('border', `border-radius: ${RADII[radius]}`);
  }

  const alignment = named('layout', 'verticalAlignment');

  if (alignment !== null) {
    add('layout', `align-content: ${VERTICAL_ALIGNMENTS[alignment]}`);
  }

  return declarations;
}

/**
 * The style sheet of blocks, as the site renders it: a rule for each block with a style, the blocks inside other
 * blocks too, applied to the element inside the block its type names for the part, if it does. The space between the
 * blocks a block lays out one under the other is a margin of each block but the first; a row's is a gap.
 */
export function blockStylesCss(
  blocks: Block[],
  types: BlockTypesStateModel,
): string {
  const rules: string[] = [];

  for (const block of blocks) {
    if (ID_PATTERN.test(block.id)) {
      const layout = isRow(block) ? 'flex' : types[block.type]?.layout;

      for (const [part, declarations] of Object.entries(
        blockStyleDeclarations(
          block.style,
          layout,
          types[block.type]?.gapProperty,
          types[block.type]?.gapScale,
        ),
      )) {
        const element =
          part === 'blockGap' && layout === 'flow'
            ? '> * + *'
            : types[block.type]?.selectors?.[part];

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

/** Whether a block lays out its blocks side by side, as a group set to a row, not as its type does */
export function isRow(block: Block): boolean {
  return block.attrs?.['layout'] === 'row';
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
