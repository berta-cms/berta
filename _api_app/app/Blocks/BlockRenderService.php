<?php

namespace App\Blocks;

use Illuminate\Support\Facades\View;

/**
 * Renders a tree of blocks to HTML. Each block type has its markup in `Blocks/Definitions/<name>/block.twig`,
 * where `<name>` is the type without its `core/` prefix.
 */
class BlockRenderService
{
    private const ALIGNMENTS = ['wide', 'full'];

    /**
     * @param  list<array<string, mixed>>  $blocks
     */
    public function render(array $blocks): string
    {
        $html = '';

        foreach ($blocks as $block) {
            $html .= $this->renderBlock($block);
        }

        return $html;
    }

    /**
     * @param  array<string, mixed>  $block
     */
    private function renderBlock(array $block): string
    {
        $name = $this->getDefinitionName($block['type'] ?? '');

        // A block of a type this site doesn't know is left out rather than breaking the page
        if ($name === null || ! View::exists("Blocks/Definitions/{$name}/block")) {
            return '';
        }

        return view("Blocks/Definitions/{$name}/block", [
            'block' => $block,
            'attrs' => is_array($block['attrs'] ?? null) ? $block['attrs'] : [],
            'classes' => $this->getClasses($name, $block),
            'children' => $this->render(is_array($block['children'] ?? null) ? $block['children'] : []),
        ])->render();
    }

    private function getDefinitionName(mixed $type): ?string
    {
        if (! is_string($type) || ! preg_match('/^core\/([a-z][a-z0-9-]*)$/', $type, $matches)) {
            return null;
        }

        return $matches[1];
    }

    /**
     * @param  array<string, mixed>  $block
     */
    private function getClasses(string $name, array $block): string
    {
        $classes = ['bb', "bb-{$name}"];

        if (in_array($block['attrs']['align'] ?? null, self::ALIGNMENTS, true)) {
            $classes[] = "bb-align-{$block['attrs']['align']}";
        }

        return implode(' ', $classes);
    }
}
