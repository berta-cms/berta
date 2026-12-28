<?php

namespace App\Blocks;

use Illuminate\Validation\ValidationException;
use Swaggest\JsonSchema\InvalidValue;
use Swaggest\JsonSchema\Schema;
use Symfony\Component\HtmlSanitizer\HtmlSanitizer;
use Symfony\Component\HtmlSanitizer\HtmlSanitizerConfig;

/**
 * Checks the blocks of a section before they are saved, against the block definitions (BlockRegistry): each block
 * has a unique id, a known type, attributes as its definition describes them, only the design options its type
 * supports (BlockStyle), and is in a block that may hold it.
 * Rich text keeps only the HTML a text block can have, since the site shows it as it is, with line breaks only
 * between text and without empty paragraphs at its start and end, and a link (an attribute of
 * the `link` format) must be safe to show (BlockLink).
 *
 * @phpstan-import-type BlockDefinition from BlockRegistry
 *
 * @phpstan-type Block array{id: string, type: string, attrs?: array<string, mixed>, style?: array<string, mixed>, children?: list<array<string, mixed>>}
 */
class BlockDocumentValidator
{
    public const MAX_BLOCKS = 1000;

    private const ID_PATTERN = '/^[A-Za-z0-9_-]{1,64}$/';

    /** The longest rich text, as its attribute's maxLength in the text block's definition */
    private const MAX_RICH_TEXT_LENGTH = 100000;

    /**
     * Line breaks and spaces right inside the start or the end of a paragraph, heading or list item. They are left out:
     * a line break at the end of a paragraph shows on the site as nothing, though the editor shows a blank line.
     */
    private const BREAKS_AT_STARTS = '~(<(?:p|h2|h3|h4|li)>)(?:\s|<br\s*/?>)+~';

    private const BREAKS_AT_ENDS = '~(?:\s|<br\s*/?>)+(</(?:p|h2|h3|h4|li)>)~';

    /**
     * Empty paragraphs at the start or the end of rich text, holding nothing but spaces and line breaks. They are
     * left out: the space they'd make is between the blocks already. Empty paragraphs between others stay.
     */
    private const EMPTY_PARAGRAPHS_AT_ENDS = '~^(?:\s*<p>(?:[\s\x{00A0}]|&nbsp;|<br\s*/?>)*</p>)+|(?:<p>(?:[\s\x{00A0}]|&nbsp;|<br\s*/?>)*</p>\s*)+$~u';

    private HtmlSanitizer $richTextSanitizer;

    /** @var array<string, Schema> */
    private array $attributeSchemas = [];

    /** @var array<string, Schema> */
    private array $styleSchemas = [];

    /** @var array<string, string> */
    private array $errors = [];

    /** @var array<string, true> */
    private array $ids = [];

    private int $blockCount = 0;

    public function __construct(private BlockRegistry $registry)
    {
        $this->richTextSanitizer = new HtmlSanitizer(
            (new HtmlSanitizerConfig)
                ->allowElement('p')
                ->allowElement('h2')
                ->allowElement('h3')
                ->allowElement('h4')
                ->allowElement('ul')
                ->allowElement('ol')
                ->allowElement('li')
                ->allowElement('strong')
                ->allowElement('em')
                ->allowElement('br')
                ->allowElement('a', ['href', 'target', 'rel'])
                ->allowLinkSchemes(['http', 'https', 'mailto', 'tel'])
                ->allowRelativeLinks()
                ->withMaxInputLength(self::MAX_RICH_TEXT_LENGTH)
        );
    }

    /**
     * The blocks as they are saved: each with its id, type, attributes, style and, if it holds blocks, its children.
     * Other keys and empty parts of a style are left out, and rich text is sanitized.
     *
     * @param  array<mixed>  $blocks
     * @return list<Block>
     *
     * @throws ValidationException when a block isn't valid, with an error for each, keyed by its path, as
     *                             `blocks.2.children.0.attrs`
     */
    public function validate(array $blocks): array
    {
        $this->errors = [];
        $this->ids = [];
        $this->blockCount = 0;

        $validBlocks = $this->validateList($blocks, null, 'blocks');

        if ($this->errors) {
            throw ValidationException::withMessages($this->errors);
        }

        return $validBlocks;
    }

    /**
     * @param  BlockDefinition|null  $parent  The block that holds the list, or null for the section
     * @return list<Block>
     */
    private function validateList(mixed $blocks, ?array $parent, string $path): array
    {
        if (! is_array($blocks) || ! array_is_list($blocks)) {
            $this->errors[$path] = 'The blocks must be a list.';

            return [];
        }

        $validBlocks = [];

        foreach ($blocks as $index => $block) {
            $validBlock = $this->validateBlock($block, $parent, "{$path}.{$index}");

            if ($validBlock !== null) {
                $validBlocks[] = $validBlock;
            }
        }

        return $validBlocks;
    }

    /**
     * @param  BlockDefinition|null  $parent
     * @return Block|null
     */
    private function validateBlock(mixed $block, ?array $parent, string $path): ?array
    {
        if (++$this->blockCount > self::MAX_BLOCKS) {
            $this->errors['blocks'] = 'A section can have at most ' . self::MAX_BLOCKS . ' blocks.';

            return null;
        }

        if (! is_array($block)) {
            $this->errors[$path] = 'A block must be an object.';

            return null;
        }

        $this->validateId($block['id'] ?? null, "{$path}.id");

        $definition = is_string($block['type'] ?? null) ? $this->registry->get($block['type']) : null;

        if ($definition === null) {
            $this->errors["{$path}.type"] = 'The block type is unknown.';

            return null;
        }

        if (! $this->canHold($parent, $definition)) {
            $this->errors["{$path}.type"] = $parent === null
                ? "A {$definition['title']} block can't be at the top of a section."
                : "A {$parent['title']} block can't hold a {$definition['title']} block.";
        }

        $validBlock = ['id' => $block['id'] ?? '', 'type' => $definition['name']];
        $attrs = $this->validateAttrs($block['attrs'] ?? [], $definition, "{$path}.attrs");

        if ($attrs !== []) {
            $validBlock['attrs'] = $attrs;
        }

        $style = $this->validateStyle($block['style'] ?? [], $definition, "{$path}.style");

        if ($style !== []) {
            $validBlock['style'] = $style;
        }

        if (isset($definition['allowedBlocks'])) {
            $validBlock['children'] = $this->validateList($block['children'] ?? [], $definition, "{$path}.children");
        } elseif (! empty($block['children'])) {
            $this->errors["{$path}.children"] = "A {$definition['title']} block can't hold blocks.";
        }

        return $validBlock;
    }

    private function validateId(mixed $id, string $path): void
    {
        if (! is_string($id) || ! preg_match(self::ID_PATTERN, $id)) {
            $this->errors[$path] = 'A block id must have 1 to 64 letters, digits, dashes and underscores.';
        } elseif (isset($this->ids[$id])) {
            $this->errors[$path] = 'Another block has the same id.';
        } else {
            $this->ids[$id] = true;
        }
    }

    /**
     * @param  BlockDefinition|null  $parent  null for the section
     * @param  BlockDefinition  $definition
     */
    private function canHold(?array $parent, array $definition): bool
    {
        if ($parent === null) {
            return ! isset($definition['parent']);
        }

        return in_array($definition['name'], $parent['allowedBlocks'] ?? [], true)
            && (! isset($definition['parent']) || in_array($parent['name'], $definition['parent'], true));
    }

    /**
     * @param  BlockDefinition  $definition
     * @return array<string, mixed>
     */
    private function validateAttrs(mixed $attrs, array $definition, string $path): array
    {
        if (! is_array($attrs) || ($attrs !== [] && array_is_list($attrs))) {
            $this->errors[$path] = 'The attributes must be an object.';

            return [];
        }

        try {
            // Objects inside the attributes, as a gallery's files, are checked as objects too, not as arrays
            $this->attributeSchema($definition)->in(json_decode(json_encode((object) $attrs)));
        } catch (InvalidValue $exception) {
            $this->errors[$path] = 'The attributes are invalid: ' . $exception->getMessage();

            return [];
        }

        foreach ($definition['attributes'] as $name => $attribute) {
            if (($attribute['format'] ?? null) === 'richtext' && isset($attrs[$name])) {
                $attrs[$name] = $this->tidyRichText($this->richTextSanitizer->sanitizeFor('body', $attrs[$name]));
            }

            // A list of objects, as a gallery's files, with rich text in its objects' fields, as their captions
            foreach ($attribute['items']['properties'] ?? [] as $field => $property) {
                if (($property['format'] ?? null) === 'richtext' && is_array($attrs[$name] ?? null)) {
                    foreach ($attrs[$name] as $index => $item) {
                        if (isset($item[$field])) {
                            $attrs[$name][$index][$field] = $this->tidyRichText($this->richTextSanitizer->sanitizeFor('body', $item[$field]));
                        }
                    }
                }
            }

            if (($attribute['format'] ?? null) === 'link' && ($attrs[$name] ?? '') !== '' && ! BlockLink::isSafe($attrs[$name])) {
                $this->errors[$path] = 'A link must be a web, email or phone address, or start with / or #.';

                return [];
            }
        }

        return $attrs;
    }

    /**
     * @param  BlockDefinition  $definition
     * @return array<string, mixed>
     */
    private function validateStyle(mixed $style, array $definition, string $path): array
    {
        if (! is_array($style) || ($style !== [] && array_is_list($style))) {
            $this->errors[$path] = 'The style must be an object.';

            return [];
        }

        $style = BlockStyle::withoutEmptyParts($style);

        try {
            $this->styleSchemas[$definition['name']] ??= Schema::import(json_decode(json_encode(
                BlockStyle::schema($definition['supports'] ?? [])
            )));
            $this->styleSchemas[$definition['name']]->in(json_decode(json_encode((object) $style)));
        } catch (InvalidValue $exception) {
            $this->errors[$path] = 'The style is invalid: ' . $exception->getMessage();

            return [];
        }

        return $style;
    }

    /**
     * Rich text with a line break only between text, and without empty paragraphs at its start and end
     */
    private function tidyRichText(string $html): string
    {
        $html = preg_replace(self::BREAKS_AT_STARTS, '$1', $html);
        $html = preg_replace(self::BREAKS_AT_ENDS, '$1', $html);

        return preg_replace(self::EMPTY_PARAGRAPHS_AT_ENDS, '', $html);
    }

    /**
     * @param  BlockDefinition  $definition
     */
    private function attributeSchema(array $definition): Schema
    {
        return $this->attributeSchemas[$definition['name']] ??= Schema::import(json_decode(json_encode([
            'type' => 'object',
            'properties' => (object) $definition['attributes'],
            'additionalProperties' => false,
        ])));
    }
}
