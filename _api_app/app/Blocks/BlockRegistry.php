<?php

namespace App\Blocks;

/**
 * The block types, each from the `block.json` in its folder of `Blocks/Definitions`. As in the WordPress block editor,
 * a definition names the type and describes its attributes as JSON Schema properties; `allowedBlocks` lists the
 * blocks it holds, and `parent` the only blocks it can be in. An attribute with a `setting`, in the format of the
 * editor's settings, is set in the editor's block inspector; the setting's `when` names the value, or the list of
 * values, other attributes must have for it to show there, as a row's justification shows for a group set to a row. `supports` names the design options a block of the type
 * has (BlockStyle), `selectors` the element inside the block a part of its style applies to, when not the block
 * itself, and `layout` how a block that holds blocks lays them out: one under the other (`flow`) or side by side
 * (`flex`); `gapProperty` names the custom property its space between blocks is written to, for a type whose styles
 * use it, as a gallery's, and `gapScale` the scale its steps come from when not the site's spacing scale (as a gallery's
 * smaller one). `design` tells the editor's Design tab how to show a design option: under another title, or only while
 * the block's attributes have the values its `when` names; a style it hides stays saved.
 *
 * @phpstan-type BlockDefinition array{
 *     name: string,
 *     title: string,
 *     attributes: array<string, array<string, mixed>>,
 *     allowedBlocks?: list<string>,
 *     parent?: list<string>,
 *     supports?: array<string, array<string, bool>>,
 *     selectors?: array<string, string>,
 *     layout?: 'flow'|'flex',
 *     gapProperty?: string,
 *     gapScale?: string,
 *     design?: array<string, array{title?: string, when?: array<string, string|list<string>>}>,
 * }
 */
class BlockRegistry
{
    private const DEFINITIONS_FOLDER = __DIR__ . '/Definitions';

    /** @var array<string, BlockDefinition>|null */
    private ?array $definitions = null;

    /**
     * The definition of a block type, as `core/heading`, or null for a type there is none of
     *
     * @return BlockDefinition|null
     */
    public function get(string $type): ?array
    {
        return $this->all()[$type] ?? null;
    }

    /**
     * @return array<string, BlockDefinition>
     */
    public function all(): array
    {
        if ($this->definitions === null) {
            $this->definitions = [];

            foreach (glob(self::DEFINITIONS_FOLDER . '/*/block.json') as $file) {
                $definition = json_decode(file_get_contents($file), true, flags: JSON_THROW_ON_ERROR);
                $this->definitions[$definition['name']] = $definition;
            }
        }

        return $this->definitions;
    }
}
