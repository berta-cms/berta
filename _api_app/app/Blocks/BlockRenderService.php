<?php

namespace App\Blocks;

use App\Shared\Storage;
use Illuminate\Support\Facades\View;

/**
 * Renders a tree of blocks to HTML. Each block type has its markup in `Blocks/Definitions/<name>/block.twig`,
 * where `<name>` is the type without its `core/` prefix. The blocks' design options are a style sheet of their own
 * (renderStyles), which reaches each styled block by its class.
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

    /** A video's aspect ratios other than the 16:9 it has by default */
    private const RATIOS = ['4-3', '1-1', '9-16', '21-9'];

    /** How a row lays out its blocks other than from the left */
    private const JUSTIFICATIONS = ['center', 'right', 'space-between'];

    /** Where a row puts its blocks other than in the middle */
    private const VERTICAL_ALIGNMENTS = ['top', 'bottom'];

    /** When a menu folds behind its button other than when its items don't fit */
    private const MENU_FOLDS = ['always', 'never'];

    public function __construct(private BlockRegistry $registry = new BlockRegistry) {}

    /**
     * @param  list<array<string, mixed>>  $blocks
     */
    public function render(array $blocks, BlockSite $site): string
    {
        $html = '';

        foreach ($blocks as $block) {
            $html .= $this->renderBlock($block, $site);
        }

        return $html;
    }

    /**
     * The style sheet of the blocks' design options, empty when no block has any
     *
     * @param  list<array<string, mixed>>  $blocks
     */
    public function renderStyles(array $blocks): string
    {
        return BlockStyle::css($blocks, $this->registry);
    }

    /**
     * @param  array<string, mixed>  $block
     */
    private function renderBlock(array $block, BlockSite $site): string
    {
        $name = $this->getDefinitionName($block['type'] ?? '');

        // A block of a type this site doesn't know is left out rather than breaking the section
        if ($name === null || ! View::exists("Blocks/Definitions/{$name}/block")) {
            return '';
        }

        $attrs = is_array($block['attrs'] ?? null) ? $block['attrs'] : [];

        return view("Blocks/Definitions/{$name}/block", [
            'block' => $block,
            'attrs' => $attrs,
            'classes' => $this->getClasses($name, $block, $attrs),
            'children' => $this->render(is_array($block['children'] ?? null) ? $block['children'] : [], $site),
            'image' => $name === 'image' ? $this->getImage($attrs, $site->storage) : null,
            'gallery' => $name === 'gallery' ? BlockGallery::view($attrs, $site->storage) : null,
            'link' => $this->getLink($attrs['url'] ?? null),
            'video' => $name === 'video' ? BlockVideo::view($attrs, $site->storage) : null,
            'site' => $site,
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
     * @param  array<string, mixed>  $attrs
     */
    private function getClasses(string $name, array $block, array $attrs): string
    {
        $classes = ['bb', "bb-{$name}"];

        if (in_array($attrs['align'] ?? null, self::ALIGNMENTS, true)) {
            $classes[] = "bb-align-{$attrs['align']}";
        }

        // A file keeps its own shape, so only a video at an address takes the block's aspect ratio
        if ($name === 'video' && ! BlockVideo::hasFile($attrs) && in_array($attrs['ratio'] ?? null, self::RATIOS, true)) {
            $classes[] = "bb-ratio-{$attrs['ratio']}";
        }

        if ($name === 'video' && BlockVideo::isPortraitFile($attrs)) {
            $classes[] = 'bb-video-portrait';
        }

        // A block that lays out its blocks side by side, as a group set to a row, and how it places them
        if (BlockStyle::isRow($block)) {
            $classes[] = 'bb-row';

            if (in_array($attrs['justify'] ?? null, self::JUSTIFICATIONS, true)) {
                $classes[] = "bb-justify-{$attrs['justify']}";
            }

            if (in_array($attrs['verticalAlignment'] ?? null, self::VERTICAL_ALIGNMENTS, true)) {
                $classes[] = "bb-valign-{$attrs['verticalAlignment']}";
            }
        }

        // When a menu folds behind its button: when its items don't fit (blocks.js measures them), always or never
        if ($name === 'menu') {
            $classes[] = in_array($attrs['fold'] ?? null, self::MENU_FOLDS, true) ? "bb-menu-fold-{$attrs['fold']}" : 'bb-menu-auto';
        }

        // A gallery's layout: a grid of its columns and the aspect ratio it crops files to, masonry of its columns,
        // rows or a strip of their height, a stack or a slideshow, with or without captions
        if ($name === 'gallery') {
            if (in_array($attrs['layout'] ?? null, ['grid', 'masonry'], true)) {
                [$columns, $columnsMobile] = BlockGallery::columns($attrs);
                array_push($classes, "bb-gallery-{$attrs['layout']}", "bb-gallery-columns-{$columns}", "bb-gallery-columns-mobile-{$columnsMobile}");

                if (($ratio = BlockGallery::ratio($attrs)) !== null) {
                    $classes[] = "bb-gallery-ratio-{$ratio}";
                }
            } elseif (in_array($attrs['layout'] ?? null, ['rows', 'strip'], true)) {
                array_push($classes, "bb-gallery-{$attrs['layout']}", 'bb-gallery-row-height-' . BlockGallery::rowHeight($attrs));
            } elseif (($attrs['layout'] ?? null) === 'stack') {
                $classes[] = 'bb-gallery-stack';
            } else {
                $classes[] = 'bb-gallery-slideshow';
            }

            if (($attrs['captions'] ?? null) === 'hidden') {
                $classes[] = 'bb-gallery-captions-hidden';
            } elseif (! BlockGallery::isSlideshow($attrs) && BlockGallery::hasCaptions($attrs)) {
                $classes[] = 'bb-gallery-captioned';
            }

            if (($attrs['fullscreen'] ?? null) === 'yes') {
                $classes[] = 'bb-gallery-fullscreen';
            }
        }

        $styleClass = BlockStyle::className($block);

        if ($styleClass !== null) {
            $classes[] = $styleClass;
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

        if (! BlockMediaFile::isName($fileName)) {
            return null;
        }

        $width = $attrs['width'] ?? null;
        $height = $attrs['height'] ?? null;
        $path = BlockMediaFile::path($storage, $fileName);

        if ((! is_int($width) || ! is_int($height)) && is_file($path) && $size = getimagesize($path)) {
            [$width, $height] = $size;
        }

        return [
            'src' => BlockMediaFile::url($storage, $fileName),
            'width' => is_int($width) ? $width : null,
            'height' => is_int($height) ? $height : null,
        ];
    }
}
