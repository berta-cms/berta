<?php

namespace App\Blocks;

use App\Shared\ImageHelpers;
use App\Shared\Storage;

/**
 * The images and videos of a gallery block, as its markup shows them. An image comes with smaller copies of itself for
 * the browser to choose from by the width it shows the image at, made the first time the gallery is shown.
 */
class BlockGallery
{
    /** The widths of an image's smaller copies; an image is never enlarged */
    private const IMAGE_WIDTHS = [480, 960, 1600];

    /** The widest a small screen is, as the template's breakpoint */
    private const MOBILE_MAX_WIDTH = 599;

    /** The layouts a gallery can have besides a slideshow, which it is without one */
    public const LAYOUTS = ['grid', 'masonry', 'rows', 'strip', 'stack'];

    /** A grid's columns, and on small screens */
    private const COLUMNS = [2, 3, 4, 5, 6];

    private const COLUMNS_MOBILE = [1, 2, 3];

    /** The aspect ratios a grid can crop its files to, by name: their width to their height */
    private const RATIOS = ['1-1' => 1, '4-3' => 4 / 3, '3-2' => 3 / 2, '16-9' => 16 / 9, '3-4' => 3 / 4];

    /** The heights rows and strips of files start from, by name, in pixels at the template's text size; Medium is the default */
    private const ROW_HEIGHTS = ['s' => 160, 'm' => 240, 'l' => 360];

    /** How much wider than at the height it starts from a file in a row can show, as its row grows to fill the width */
    private const ROW_GROWTH = 2;

    /**
     * What a gallery block's markup shows: its files, each with the width its image takes on the screen, for browsers
     * that can't tell it from the layout (`sizes="auto"`), whether its images open in full screen, and whether its videos
     * set to autoplay start by themselves. They do in a grid or a stack, and in a gallery of one file, which shows it
     * all the time; in a slideshow of more, blocks.js plays a video when its slide shows. A slideshow of more files set to
     * show image numbers has a number for each slide.
     *
     * @param  array<string, mixed>  $attrs
     * @return array{items: list<array<string, mixed>>, fullscreen: bool, playsVideos: bool, numbers: bool}
     */
    public static function view(array $attrs, Storage $storage): array
    {
        $items = array_map(fn (array $item): array => [...$item, 'sizes' => self::sizes($attrs, $item)], self::items($attrs, $storage));

        return [
            'items' => $items,
            'fullscreen' => ($attrs['fullscreen'] ?? null) === 'yes',
            'playsVideos' => ! self::isSlideshow($attrs) || count($items) === 1,
            'numbers' => self::isSlideshow($attrs) && count($items) > 1 && ($attrs['numbers'] ?? null) === 'yes',
        ];
    }

    /**
     * A grid's or masonry's columns and its columns on small screens, three and one for none or ones it can't have
     *
     * @param  array<string, mixed>  $attrs
     * @return array{int, int}
     */
    public static function columns(array $attrs): array
    {
        return [
            in_array($attrs['columns'] ?? null, self::COLUMNS, true) ? $attrs['columns'] : 3,
            in_array($attrs['columnsMobile'] ?? null, self::COLUMNS_MOBILE, true) ? $attrs['columnsMobile'] : 1,
        ];
    }

    /**
     * The aspect ratio a grid crops its files to, none for another layout or a ratio it can't have
     *
     * @param  array<string, mixed>  $attrs
     */
    public static function ratio(array $attrs): ?string
    {
        $ratio = $attrs['ratio'] ?? null;

        return ($attrs['layout'] ?? null) === 'grid' && is_string($ratio) && array_key_exists($ratio, self::RATIOS) ? $ratio : null;
    }

    /**
     * The gallery's files in order, without those whose file name points outside the block media folder, as in a
     * blocks file changed by hand
     *
     * @param  array<string, mixed>  $attrs
     * @return list<array{type: 'image'|'video', src: string, srcset: string|null, width: int|null, height: int|null, alt: string, caption: string, poster: string|null, autoplay: bool}>
     */
    public static function items(array $attrs, Storage $storage): array
    {
        $items = [];

        foreach (is_array($attrs['items'] ?? null) ? $attrs['items'] : [] as $item) {
            if (! is_array($item) || ! BlockMediaFile::isName($item['src'] ?? null)) {
                continue;
            }

            $items[] = ($item['type'] ?? null) === 'video' ? self::video($item, $storage) : self::image($item, $storage);
        }

        return $items;
    }

    /**
     * @param  array<string, mixed>  $item
     * @return array{type: 'image', src: string, srcset: string|null, width: int|null, height: int|null, alt: string, caption: string, poster: null, autoplay: false}
     */
    private static function image(array $item, Storage $storage): array
    {
        $fileName = $item['src'];
        $width = $item['width'] ?? null;
        $height = $item['height'] ?? null;
        $path = BlockMediaFile::path($storage, $fileName);

        if ((! is_int($width) || ! is_int($height)) && is_file($path) && $size = getimagesize($path)) {
            [$width, $height] = $size;
        }

        $hasSize = is_int($width) && is_int($height);
        $caption = self::caption($item);

        return [
            'type' => 'image',
            'src' => BlockMediaFile::url($storage, $fileName),
            'srcset' => $hasSize ? self::srcset($storage, $fileName, $width, $height) : null,
            'width' => $hasSize ? $width : null,
            'height' => $hasSize ? $height : null,
            'alt' => self::description($caption),
            'caption' => $caption,
            'poster' => null,
            'autoplay' => false,
        ];
    }

    /**
     * @param  array<string, mixed>  $item
     * @return array{type: 'video', src: string, srcset: null, width: int|null, height: int|null, alt: string, caption: string, poster: string|null, autoplay: bool}
     */
    private static function video(array $item, Storage $storage): array
    {
        $width = $item['width'] ?? null;
        $height = $item['height'] ?? null;
        $hasSize = is_int($width) && is_int($height);

        return [
            'type' => 'video',
            'src' => BlockMediaFile::url($storage, $item['src']),
            'srcset' => null,
            'width' => $hasSize ? $width : null,
            'height' => $hasSize ? $height : null,
            'alt' => '',
            'caption' => self::caption($item),
            'poster' => BlockMediaFile::isName($item['poster'] ?? null) ? BlockMediaFile::url($storage, $item['poster']) : null,
            'autoplay' => ($item['autoplay'] ?? false) === true,
        ];
    }

    /**
     * The height a gallery's rows or strip of files start from: Small, Medium or Large, Medium for none or one it can't
     * have
     *
     * @param  array<string, mixed>  $attrs
     */
    public static function rowHeight(array $attrs): string
    {
        $height = $attrs['rowHeight'] ?? null;

        return is_string($height) && array_key_exists($height, self::ROW_HEIGHTS) ? $height : 'm';
    }

    /**
     * Whether the gallery is a slideshow, as it is without another layout
     *
     * @param  array<string, mixed>  $attrs
     */
    public static function isSlideshow(array $attrs): bool
    {
        return ! in_array($attrs['layout'] ?? null, self::LAYOUTS, true);
    }

    /**
     * Whether one of the gallery's files has a caption, which its styles keep closer to the file than to the next
     *
     * @param  array<string, mixed>  $attrs
     */
    public static function hasCaptions(array $attrs): bool
    {
        foreach (is_array($attrs['items'] ?? null) ? $attrs['items'] : [] as $item) {
            if (is_array($item) && is_string($item['caption'] ?? null) && $item['caption'] !== '') {
                return true;
            }
        }

        return false;
    }

    /**
     * The screen width an image takes: a grid's or masonry's share of it by its columns, a stack's or a slideshow's all of it, in
     * rows its width at the rows' height as its row grows, and in a strip its width at the strip's height, but never
     * more than the screen. An image cropped to a narrower aspect ratio than its own shows wider than its grid cell,
     * which is the width `auto` takes, so its share is as many times wider.
     *
     * @param  array<string, mixed>  $attrs
     * @param  array{width: int|null, height: int|null}  $item
     */
    private static function sizes(array $attrs, array $item): string
    {
        $layout = $attrs['layout'] ?? null;

        if (($layout === 'rows' || $layout === 'strip') && $item['width'] !== null && $item['height'] !== null) {
            $growth = $layout === 'rows' ? self::ROW_GROWTH : 1;
            $width = (int) ceil(self::ROW_HEIGHTS[self::rowHeight($attrs)] * $item['width'] / $item['height'] * $growth);

            return sprintf('auto, (max-width: %dpx) 100vw, %dpx', $width, $width);
        }

        if ($layout !== 'grid' && $layout !== 'masonry') {
            return 'auto, 100vw';
        }

        [$columns, $columnsMobile] = self::columns($attrs);
        $ratio = self::ratio($attrs);
        $widen = $ratio !== null && $item['width'] !== null && $item['height'] !== null
            ? $item['width'] / $item['height'] / self::RATIOS[$ratio]
            : 1;

        if ($widen > 1) {
            return sprintf('(max-width: %dpx) %dvw, %dvw', self::MOBILE_MAX_WIDTH, ceil(100 / $columnsMobile * $widen), ceil(100 / $columns * $widen));
        }

        return sprintf('auto, (max-width: %dpx) %dvw, %dvw', self::MOBILE_MAX_WIDTH, ceil(100 / $columnsMobile), ceil(100 / $columns));
    }

    /**
     * An image's description for people who can't see it, from its caption, as a gallery has no other: its text, with
     * a space where a line or paragraph ends
     */
    private static function description(string $caption): string
    {
        $text = strip_tags((string) preg_replace('~<br\s*/?>|</(?:p|li|h2|h3|h4)>~i', ' ', $caption));

        return trim((string) preg_replace('/[\s\x{00A0}]+/u', ' ', html_entity_decode($text, ENT_QUOTES | ENT_HTML5)));
    }

    /**
     * @param  array<string, mixed>  $item
     */
    private static function caption(array $item): string
    {
        return is_string($item['caption'] ?? null) ? $item['caption'] : '';
    }

    /**
     * The image and its smaller copies, by width, or null for an image with none, as one narrower than the smallest
     * copy. A copy that can't be made, as of a file that isn't there, is left out.
     */
    private static function srcset(Storage $storage, string $fileName, int $width, int $height): ?string
    {
        $folder = dirname(BlockMediaFile::path($storage, $fileName));
        $candidates = [];

        foreach (self::IMAGE_WIDTHS as $copyWidth) {
            if ($copyWidth >= $width) {
                break;
            }

            $copyHeight = (int) max(1, round($height * $copyWidth / $width));
            $copy = ImageHelpers::getResizedSrc($folder, $fileName, $copyWidth, $copyHeight);

            if ($copy !== $fileName) {
                $candidates[] = BlockMediaFile::url($storage, $copy) . " {$copyWidth}w";
            }
        }

        if ($candidates === []) {
            return null;
        }

        $candidates[] = BlockMediaFile::url($storage, $fileName) . " {$width}w";

        return implode(', ', $candidates);
    }
}
