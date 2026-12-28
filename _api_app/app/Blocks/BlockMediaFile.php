<?php

namespace App\Blocks;

use App\Shared\Storage;

/**
 * A file in the site's block media folder (BlockRenderService::MEDIA_FOLDER), as blocks name it: by its file name
 * alone, so a block can't point at a file in another folder.
 */
class BlockMediaFile
{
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
}
