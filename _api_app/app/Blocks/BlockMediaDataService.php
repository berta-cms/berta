<?php

namespace App\Blocks;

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
        $folder = $this->MEDIA_ROOT . '/' . BlockRenderService::MEDIA_FOLDER;

        if (! is_dir($folder) && ! mkdir($folder, 0777, true) && ! is_dir($folder)) {
            throw new RuntimeException('The block media folder could not be made.');
        }

        $name = pathinfo($file->getClientOriginalName(), PATHINFO_FILENAME);
        $fileName = $this->getUniqueFileName($folder, $name . '.' . $file->guessExtension());
        $file->move($folder, $fileName);

        $path = $folder . '/' . $fileName;
        ImageHelpers::downscaleToMaxSize($path);
        [$width, $height] = getimagesize($path);

        return ['src' => $fileName, 'width' => $width, 'height' => $height];
    }
}
