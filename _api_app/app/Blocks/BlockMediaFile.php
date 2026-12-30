<?php

namespace App\Blocks;

use App\Shared\ImageHelpers;
use App\Shared\Storage;
use Symfony\Component\HttpFoundation\File\File;

/**
 * A file in the site's block media folder (BlockRenderService::MEDIA_FOLDER), as blocks name it: by its file name
 * alone, so a block can't point at a file in another folder.
 */
class BlockMediaFile
{
    /** The width of an image's smallest copy, which the editor lists it with */
    public const THUMBNAIL_WIDTH = 480;

    /**
     * Whether a block's value names a file of the block media folder: a file name without a path, not hidden
     */
    public static function isName(mixed $fileName): bool
    {
        return is_string($fileName) && $fileName !== '' && $fileName === basename($fileName) && ! str_starts_with($fileName, '.');
    }

    public static function path(Storage $storage, string $fileName): string
    {
        return $storage->MEDIA_ROOT . '/' . BlockRenderService::MEDIA_FOLDER . '/' . $fileName;
    }

    public static function url(Storage $storage, string $fileName): string
    {
        return $storage->MEDIA_URL . '/' . BlockRenderService::MEDIA_FOLDER . '/' . rawurlencode($fileName);
    }

    /**
     * The names of the images and videos in the block media folder, without the images' smaller copies
     *
     * @return list<string>
     */
    public static function all(Storage $storage): array
    {
        $folder = dirname(self::path($storage, '-'));

        return array_values(array_filter(
            is_dir($folder) ? scandir($folder) : [],
            fn (string $name): bool => self::isMedia($name) && is_file($folder . '/' . $name),
        ));
    }

    /**
     * Whether a value names an image or video of the block media folder that isn't a smaller copy of another
     */
    public static function isMedia(mixed $fileName): bool
    {
        return self::isName($fileName) && self::type($fileName) !== null && ! self::isCopy($fileName);
    }

    /**
     * The extension of an image or video that blocks can show, by the file's content; null for any other file
     */
    public static function extension(string $path): ?string
    {
        $extension = (new File($path))->guessExtension();
        $isImage = in_array($extension, config('app.image_mimes'), true) && @getimagesize($path) !== false;

        return $isImage || in_array($extension, config('app.video_mimes'), true) ? $extension : null;
    }

    /**
     * Whether a file is an image or a video, by its extension; null for any other file
     *
     * @return 'image'|'video'|null
     */
    public static function type(string $fileName): ?string
    {
        $extension = strtolower(pathinfo($fileName, PATHINFO_EXTENSION));

        return match (true) {
            in_array($extension, config('app.image_mimes'), true) => 'image',
            in_array($extension, config('app.video_mimes'), true) => 'video',
            default => null,
        };
    }

    /**
     * The file name of an image's copy of the given width, made if it isn't there yet
     *
     * @return string|null Null when the image isn't wider than the copy, or the copy can't be made, as of a file that
     *                     isn't there
     */
    public static function copy(Storage $storage, string $fileName, int $width, int $height, int $copyWidth): ?string
    {
        if ($copyWidth >= $width) {
            return null;
        }

        $copy = ImageHelpers::getResizedSrc(dirname(self::path($storage, $fileName)), $fileName, $copyWidth, self::copyHeight($width, $height, $copyWidth));

        return $copy === $fileName ? null : $copy;
    }

    /**
     * The file name an image's copy of the given width has (ImageHelpers::getResizedSrc())
     */
    public static function copyName(string $fileName, int $width, int $height, int $copyWidth): string
    {
        return '_' . $copyWidth . 'x' . self::copyHeight($width, $height, $copyWidth) . '_' . $fileName;
    }

    private static function copyHeight(int $width, int $height, int $copyWidth): int
    {
        return (int) max(1, round($height * $copyWidth / $width));
    }

    /**
     * Whether a file is named as an image's copy is
     */
    private static function isCopy(string $fileName): bool
    {
        return preg_match('/^_\d+x\d+_/', $fileName) === 1;
    }
}
