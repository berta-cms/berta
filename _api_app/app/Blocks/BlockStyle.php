<?php

namespace App\Blocks;

/**
 * A block's design options: its `style`, next to its attributes. A block type offers the options its `supports` names,
 * as `{"color": {"text": true}, "spacing": {"padding": true}}`. A style keeps names from the site's design (a palette
 * colour, as `accent`, or a size of a design scale, as `l`), so a change of the design changes the block too; only a
 * colour can be a value of its own, as `#1f5eff`.
 *
 * The site shows the styles of a section's blocks as one style sheet, a rule for each styled block, which has the class
 * `bb-s-<id>`. A colour sets the colour tokens too, so the blocks inside a block take its colours. The space between
 * the blocks inside a block depends on how its type lays them out, its definition's `layout`: one under the other
 * (`flow`), with a margin above each but the first, or side by side (`flex`), with a gap. A group set to a row lays
 * them out side by side whatever its type says. The editor's canvas builds
 * the same rules (block-style.ts); shared fixtures keep the two equal.
 *
 * @phpstan-type Style array<string, array<string, mixed>>
 * @phpstan-type Supports array<string, array<string, bool>>
 */
class BlockStyle
{
    /** The colours of the site's design a block can take by name */
    public const PALETTE = ['text', 'background', 'accent', 'muted'];

    /** The sizes of the site's spacing scale */
    public const SPACING_SIZES = ['s', 'm', 'l', 'xl'];

    public const SIDES = ['top', 'right', 'bottom', 'left'];

    /**
     * The design options by group, as a block type's `supports` names them, with the values each takes: a list of
     * names, a colour (`color`) or a size of the spacing scale for each side (`sides`)
     */
    public const OPTIONS = [
        'color' => ['text' => 'color', 'background' => 'color', 'link' => 'color'],
        'spacing' => ['padding' => 'sides', 'blockGap' => ['none', 's', 'm', 'l', 'xl']],
        'typography' => ['fontSize' => ['s', 'm', 'l', 'xl'], 'textAlign' => ['left', 'center', 'right']],
        'border' => ['width' => ['thin', 'medium', 'thick'], 'color' => 'color', 'radius' => ['none', 's', 'm', 'l', 'full']],
        'layout' => ['verticalAlignment' => ['top', 'center', 'bottom']],
    ];

    private const BORDER_WIDTHS = ['thin' => '1px', 'medium' => '2px', 'thick' => '4px'];

    private const RADII = ['none' => '0', 's' => 'var(--bb-radius-s)', 'm' => 'var(--bb-radius-m)', 'l' => 'var(--bb-radius-l)', 'full' => '9999px'];

    private const VERTICAL_ALIGNMENTS = ['top' => 'start', 'center' => 'center', 'bottom' => 'end'];

    /** A colour of a block's own, #rrggbb, or #rrggbbaa with its opacity */
    private const COLOR_PATTERN = '/^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/';

    private const ID_PATTERN = '/^[A-Za-z0-9_-]{1,64}$/';

    /**
     * The JSON Schema of the style of a block type: the options it supports, each with a name from the design or, for
     * a colour, a value of its own
     *
     * @param  Supports  $supports
     * @return array<string, mixed>
     */
    public static function schema(array $supports): array
    {
        $properties = [];

        foreach (self::OPTIONS as $group => $options) {
            $groupProperties = [];

            foreach ($options as $option => $values) {
                if (($supports[$group][$option] ?? false) !== true) {
                    continue;
                }

                $groupProperties[$option] = match ($values) {
                    'color' => ['type' => 'string', 'pattern' => '^(' . implode('|', self::PALETTE) . '|#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?)$'],
                    'sides' => self::objectSchema(array_fill_keys(self::SIDES, ['enum' => self::SPACING_SIZES])),
                    default => ['enum' => $values],
                };
            }

            if ($groupProperties !== []) {
                $properties[$group] = self::objectSchema($groupProperties);
            }
        }

        return self::objectSchema($properties);
    }

    /**
     * The style without its empty parts, or an empty array for none
     *
     * @param  array<string, mixed>  $style
     * @return array<string, mixed>
     */
    public static function withoutEmptyParts(array $style): array
    {
        foreach ($style as $key => $value) {
            if (is_array($value)) {
                $value = self::withoutEmptyParts($value);
            }

            if ($value === [] || $value === null) {
                unset($style[$key]);
            } else {
                $style[$key] = $value;
            }
        }

        return $style;
    }

    /**
     * The CSS declarations of a style, by the part of the block they apply to: `color`, `spacing`, `blockGap` (the
     * blocks inside it), `typography`, `border` and `layout`. The space between the blocks inside is a margin for
     * a block that lays them out one under the other (`flow`), else a gap, or the custom property its type names,
     * as a gallery's `--bb-gallery-gap`, which its styles use. The space is a step of the site's spacing scale, or of
     * the scale its type names, as a gallery's smaller `--bb-gallery-space-*`. Values that aren't valid are left out,
     * as in a blocks file changed by hand.
     *
     * @return array<string, list<string>>
     */
    public static function declarations(mixed $style, ?string $layout = null, ?string $gapProperty = null, ?string $gapScale = null): array
    {
        $value = fn (string $group, string $option): mixed => is_array($style) && is_array($style[$group] ?? null)
            ? $style[$group][$option] ?? null
            : null;
        $named = fn (string $group, string $option): ?string => in_array($value($group, $option), self::OPTIONS[$group][$option], true)
            ? $value($group, $option)
            : null;
        $declarations = [];

        $text = self::colorValue($value('color', 'text'));
        $background = self::colorValue($value('color', 'background'));
        $link = self::colorValue($value('color', 'link'));

        if ($text !== null) {
            $declarations['color'][] = "--bb-color-text: {$text}";
            $declarations['color'][] = "color: {$text}";
        }

        if ($background !== null) {
            $declarations['color'][] = "--bb-color-background: {$background}";
            $declarations['color'][] = "background-color: {$background}";
        }

        if ($link !== null) {
            $declarations['color'][] = "--bb-color-link: {$link}";
            $declarations['color'][] = "--bb-color-link-hover: {$link}";
        }

        $padding = $value('spacing', 'padding');

        foreach (self::SIDES as $side) {
            $size = is_array($padding) ? $padding[$side] ?? null : null;

            if (in_array($size, self::SPACING_SIZES, true)) {
                $declarations['spacing'][] = "padding-{$side}: var(--bb-space-{$size})";
            }
        }

        if (($gap = $named('spacing', 'blockGap')) !== null) {
            // A custom property is used in calculations, where none needs a unit
            $space = $gap === 'none' ? ($gapProperty === null ? '0' : '0px') : 'var(' . ($gapScale ?? '--bb-space') . "-{$gap})";
            $declarations['blockGap'][] = ($gapProperty ?? ($layout === 'flow' ? 'margin-block-start' : 'gap')) . ": {$space}";
        }

        if (($fontSize = $named('typography', 'fontSize')) !== null) {
            $declarations['typography'][] = "font-size: var(--bb-text-{$fontSize})";
        }

        if (($textAlign = $named('typography', 'textAlign')) !== null) {
            $declarations['typography'][] = "text-align: {$textAlign}";
        }

        if (($width = $named('border', 'width')) !== null) {
            $declarations['border'][] = 'border-style: solid';
            $declarations['border'][] = 'border-width: ' . self::BORDER_WIDTHS[$width];
        }

        if (($borderColor = self::colorValue($value('border', 'color'))) !== null) {
            $declarations['border'][] = "border-color: {$borderColor}";
        }

        if (($radius = $named('border', 'radius')) !== null) {
            $declarations['border'][] = 'border-radius: ' . self::RADII[$radius];
        }

        if (($alignment = $named('layout', 'verticalAlignment')) !== null) {
            $declarations['layout'][] = 'align-content: ' . self::VERTICAL_ALIGNMENTS[$alignment];
        }

        return $declarations;
    }

    /**
     * The style sheet of blocks: a rule for each block with a style, the blocks inside other blocks too. A block type
     * may apply a part of its style to an element inside its block, as a button's colours to its link: the descendant
     * selector is in its definition's `selectors`, by part. The space between the blocks a block lays out one under the
     * other is a margin of each block but the first; a row's is a gap.
     *
     * @param  list<array<string, mixed>>  $blocks
     */
    public static function css(array $blocks, BlockRegistry $registry): string
    {
        $rules = [];

        foreach ($blocks as $block) {
            $id = $block['id'] ?? null;
            $definition = is_string($block['type'] ?? null) ? $registry->get($block['type']) : null;

            if (is_string($id) && preg_match(self::ID_PATTERN, $id)) {
                $layout = self::isRow($block) ? 'flex' : $definition['layout'] ?? null;

                foreach (self::declarations($block['style'] ?? null, $layout, $definition['gapProperty'] ?? null, $definition['gapScale'] ?? null) as $part => $declarations) {
                    $element = $part === 'blockGap' && $layout === 'flow' ? '> * + *' : $definition['selectors'][$part] ?? null;
                    $selector = ".bb-site .bb-s-{$id}" . (is_string($element) ? " {$element}" : '');
                    $rules[] = "{$selector} { " . implode('; ', $declarations) . '; }';
                }
            }

            if (is_array($block['children'] ?? null) && $block['children'] !== []) {
                $children = self::css($block['children'], $registry);

                if ($children !== '') {
                    $rules[] = $children;
                }
            }
        }

        return implode("\n", $rules);
    }

    /**
     * Whether a block lays out its blocks side by side, as a group set to a row, not as its type does
     *
     * @param  array<string, mixed>  $block
     */
    public static function isRow(array $block): bool
    {
        return is_array($block['attrs'] ?? null) && ($block['attrs']['layout'] ?? null) === 'row';
    }

    /**
     * The class of a styled block, or null for a block without a style the site shows
     *
     * @param  array<string, mixed>  $block
     */
    public static function className(array $block): ?string
    {
        $id = $block['id'] ?? null;

        return is_string($id) && preg_match(self::ID_PATTERN, $id) && self::declarations($block['style'] ?? null) !== []
            ? "bb-s-{$id}"
            : null;
    }

    private static function colorValue(mixed $color): ?string
    {
        if (in_array($color, self::PALETTE, true)) {
            return "var(--bb-palette-{$color})";
        }

        return is_string($color) && preg_match(self::COLOR_PATTERN, $color) ? strtolower($color) : null;
    }

    /**
     * @param  array<string, mixed>  $properties
     * @return array<string, mixed>
     */
    private static function objectSchema(array $properties): array
    {
        return ['type' => 'object', 'properties' => (object) $properties, 'additionalProperties' => false];
    }
}
