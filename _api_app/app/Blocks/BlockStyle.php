<?php

namespace App\Blocks;

/**
 * A block's design options: its `style`, next to its attributes. A block type offers the options its `supports` names,
 * as `{"color": {"text": true}, "spacing": {"padding": true}}`. A style keeps names from the site's design (a palette
 * colour, as `accent`, or a size of the spacing scale, as `l`), so a change of the design changes the block too; only a
 * colour can be a value of its own, as `#1f5eff`.
 *
 * The site shows the styles of a section's blocks as one style sheet, a rule for each styled block, which has the class
 * `bb-s-<id>`. A colour sets the colour tokens too, so the blocks inside a block take its colours. The editor's canvas
 * builds the same rules (block-style.ts); shared fixtures keep the two equal.
 *
 * @phpstan-type Style array{color?: array{text?: string, background?: string, link?: string}, spacing?: array{padding?: array{top?: string, right?: string, bottom?: string, left?: string}}}
 * @phpstan-type Supports array{color?: array{text?: bool, background?: bool, link?: bool}, spacing?: array{padding?: bool}}
 */
class BlockStyle
{
    /** The colours of the site's design a block can take by name */
    public const PALETTE = ['text', 'background', 'accent', 'muted'];

    /** The sizes of the site's spacing scale */
    public const SPACING_SIZES = ['s', 'm', 'l', 'xl'];

    public const COLORS = ['text', 'background', 'link'];

    public const SIDES = ['top', 'right', 'bottom', 'left'];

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
        $colors = array_filter(
            array_fill_keys(self::COLORS, ['type' => 'string', 'pattern' => '^(' . implode('|', self::PALETTE) . '|#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?)$']),
            fn (string $color) => ($supports['color'][$color] ?? false) === true,
            ARRAY_FILTER_USE_KEY,
        );
        $properties = [];

        if ($colors !== []) {
            $properties['color'] = self::objectSchema($colors);
        }

        if (($supports['spacing']['padding'] ?? false) === true) {
            $properties['spacing'] = self::objectSchema([
                'padding' => self::objectSchema(array_fill_keys(self::SIDES, ['enum' => self::SPACING_SIZES])),
            ]);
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
     * The CSS declarations of a style, by the option they belong to (`color`, `spacing`). Values that aren't valid
     * are left out, as in a blocks file changed by hand.
     *
     * @return array<string, list<string>>
     */
    public static function declarations(mixed $style): array
    {
        $color = is_array($style) && is_array($style['color'] ?? null) ? $style['color'] : [];
        $padding = is_array($style) && is_array($style['spacing']['padding'] ?? null) ? $style['spacing']['padding'] : [];
        $declarations = [];

        $text = self::colorValue($color['text'] ?? null);
        $background = self::colorValue($color['background'] ?? null);
        $link = self::colorValue($color['link'] ?? null);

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

        foreach (self::SIDES as $side) {
            if (in_array($padding[$side] ?? null, self::SPACING_SIZES, true)) {
                $declarations['spacing'][] = "padding-{$side}: var(--bb-space-{$padding[$side]})";
            }
        }

        return $declarations;
    }

    /**
     * The style sheet of blocks: a rule for each block with a style, the blocks inside other blocks too. A block type
     * may apply an option to an element inside its block, as a button's colours to its link: the descendant selector
     * is in its definition's `selectors`, by option.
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
                foreach (self::declarations($block['style'] ?? null) as $option => $declarations) {
                    $element = $definition['selectors'][$option] ?? null;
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
