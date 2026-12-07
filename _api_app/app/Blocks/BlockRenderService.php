<?php

namespace App\Blocks;

use App\Shared\Storage;
use Illuminate\Support\Facades\View;

/**
 * Renders a tree of blocks to HTML. Each block type has its markup in `Blocks/Definitions/<name>/block.twig`,
 * where `<name>` is the type without its `core/` prefix.
 */
class BlockRenderService
{
    /**
     * The folder in the site's media folder that keeps the files of all its blocks. Section names, and so the media
     * folders of their entries and backgrounds, have only letters, digits, dots, underscores and dashes: the tilde
     * keeps this folder apart from any of them.
     */
    public const MEDIA_FOLDER = '~blocks';

    private const ALIGNMENTS = ['wide', 'full'];

    /**
     * @param  list<array<string, mixed>>  $blocks
     */
    public function render(array $blocks, Storage $storage): string
    {
        $html = '';

        foreach ($blocks as $block) {
            $html .= $this->renderBlock($block, $storage);
        }

        return $html;
    }

    /**
     * @param  array<string, mixed>  $block
     */
    private function renderBlock(array $block, Storage $storage): string
    {
        $name = $this->getDefinitionName($block['type'] ?? '');

        // A block of a type this site doesn't know is left out rather than breaking the page
        if ($name === null || ! View::exists("Blocks/Definitions/{$name}/block")) {
            return '';
        }

        $attrs = is_array($block['attrs'] ?? null) ? $block['attrs'] : [];

        return view("Blocks/Definitions/{$name}/block", [
            'block' => $block,
            'attrs' => $attrs,
            'classes' => $this->getClasses($name, $attrs),
            'children' => $this->render(is_array($block['children'] ?? null) ? $block['children'] : [], $storage),
            'image' => $name === 'image' ? $this->getImage($attrs, $storage) : null,
            'link' => $this->getLink($attrs['url'] ?? null),
            'video' => $name === 'video' && is_string($attrs['url'] ?? null) ? BlockVideo::fromUrl($attrs['url']) : null,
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
     * @param  array<string, mixed>  $attrs
     */
    private function getClasses(string $name, array $attrs): string
    {
        $classes = ['bb', "bb-{$name}"];

        if (in_array($attrs['align'] ?? null, self::ALIGNMENTS, true)) {
            $classes[] = "bb-align-{$attrs['align']}";
        }

        return implode(' ', $classes);
    }

    /**
     * A block's link, or null for none or one that isn't safe, as in a blocks file changed by hand
     */
    private function getLink(mixed $url): ?string
    {
        return is_string($url) && $url !== '' && BlockLink::isSafe($url) ? $url : null;
    }

    /**
     * The image file of an image block, from the site's block media folder. The file is named without a path, so
     * a block can't show a file from another folder.
     *
     * @param  array<string, mixed>  $attrs
     * @return array{src: string, width: int|null, height: int|null}|null
     */
    private function getImage(array $attrs, Storage $storage): ?array
    {
        $fileName = $attrs['src'] ?? null;

        if (! is_string($fileName) || $fileName === '' || $fileName !== basename($fileName) || str_starts_with($fileName, '.')) {
            return null;
        }

        $width = $attrs['width'] ?? null;
        $height = $attrs['height'] ?? null;
        $path = $storage->MEDIA_ROOT . '/' . self::MEDIA_FOLDER . '/' . $fileName;

        if ((! is_int($width) || ! is_int($height)) && is_file($path) && $size = getimagesize($path)) {
            [$width, $height] = $size;
        }

        return [
            'src' => $storage->MEDIA_URL . '/' . self::MEDIA_FOLDER . '/' . rawurlencode($fileName),
            'width' => is_int($width) ? $width : null,
            'height' => is_int($height) ? $height : null,
        ];
    }
}
