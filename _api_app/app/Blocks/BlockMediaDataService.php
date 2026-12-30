<?php

namespace App\Blocks;

use App\Shared\Helpers;
use App\Shared\ImageHelpers;
use App\Shared\Storage;
use Illuminate\Http\UploadedFile;
use RuntimeException;

/**
 * The files of a site's blocks, in one folder of the site's media folder (BlockRenderService::MEDIA_FOLDER) rather
 * than a folder per section, as a block can move between sections.
 */
class BlockMediaDataService extends Storage
{
    /**
     * Keeps an uploaded image in the block media folder, downscaled to the largest size images are kept at. The file
     * is named after the uploaded file, made unique in the folder, with the extension of its content, so a file
     * named as a script is never kept as one.
     *
     * @return array{src: string, width: int, height: int} The file name, as an image block's `src`, and its size
     */
    public function uploadImage(UploadedFile $file): array
    {
        $path = $this->keep($file);
        ImageHelpers::downscaleToMaxSize($path);
        [$width, $height] = getimagesize($path);
        // Made now, so listing many new files isn't slow
        BlockMediaFile::copy($this, basename($path), $width, $height, BlockMediaFile::THUMBNAIL_WIDTH);

        return ['src' => basename($path), 'width' => $width, 'height' => $height];
    }

    /**
     * Keeps an uploaded video of a gallery in the block media folder, named as an image is
     *
     * @return array{src: string, type: 'video'} The file name, as a gallery file's `src`, and its type
     */
    public function uploadVideo(UploadedFile $file): array
    {
        return ['src' => basename($this->keep($file)), 'type' => 'video'];
    }

    /**
     * Moves an uploaded file into the block media folder, named after the uploaded file, made unique in the folder,
     * with the extension of its content. The name never starts with an underscore, as the names of images' smaller
     * copies do, which aren't files of their own.
     *
     * @return string The path the file is kept at
     */
    private function keep(UploadedFile $file): string
    {
        $folder = $this->MEDIA_ROOT . '/' . BlockRenderService::MEDIA_FOLDER;

        if (! is_dir($folder) && ! mkdir($folder, 0777, true) && ! is_dir($folder)) {
            throw new RuntimeException('The block media folder could not be made.');
        }

        $name = ltrim(Helpers::slugify(pathinfo($file->getClientOriginalName(), PATHINFO_FILENAME), '-', '-'), '_-');
        $fileName = $this->getUniqueFileName($folder, $name . '.' . $file->guessExtension());
        $file->move($folder, $fileName);
        (new BlockMediaIndex($this))->add($fileName);

        return $folder . '/' . $fileName;
    }
}
