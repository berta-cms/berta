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
     * Copies a file of an entry's gallery, and a video's poster, into the block media folder. A file copied before is
     * not copied again.
     *
     * @param  array{path: string, poster: string|null}  $file  As ClassicEntryFiles finds it
     * @return array{src: string, width: int, height: int}|array{src: string, type: 'video', poster?: string} The copy, as an upload is returned, with a video's poster
     */
    public function copyEntryFile(array $file): array
    {
        $src = $this->copy($file['path']);

        if (BlockMediaFile::type($src) === 'image') {
            [$width, $height] = getimagesize(BlockMediaFile::path($this, $src));

            return ['src' => $src, 'width' => $width, 'height' => $height];
        }

        $hasPoster = $file['poster'] !== null && BlockMediaFile::extension($file['poster']) !== null;

        return ['src' => $src, 'type' => 'video', ...($hasPoster ? ['poster' => $this->copy($file['poster'])] : [])];
    }

    /**
     * Deletes the files no block uses, with their smaller copies. Files that are used are kept.
     *
     * @param  list<string>  $fileNames
     * @return array{deleted: list<string>, kept: list<array{src: string, places: list<array<string, string|null>>}>} Files that weren't there any more count as deleted; the kept ones come with the places that use them
     */
    public function delete(array $fileNames): array
    {
        $places = (new BlockMediaUsage($this->SITE))->places();
        $deleted = [];
        $kept = [];

        foreach (array_unique($fileNames) as $fileName) {
            if (isset($places[$fileName])) {
                $kept[] = ['src' => $fileName, 'places' => $places[$fileName]];

                continue;
            }

            $path = BlockMediaFile::path($this, $fileName);
            self::removeImageWithThumbnails(dirname($path), $fileName);

            if (is_file($path)) {
                throw new RuntimeException("Could not delete {$path}");
            }

            $deleted[] = $fileName;
        }

        return ['deleted' => $deleted, 'kept' => $kept];
    }

    /**
     * Copies a file into the block media folder, a large image downscaled as an uploaded one is, unless there is a
     * copy of it already. Its thumbnail is made when it is first listed, so copying many files isn't slow.
     *
     * @return string The file name of the copy
     */
    private function copy(string $path): string
    {
        $index = new BlockMediaIndex($this);
        // The content tells a file that was copied before, whatever its entry's section or its own name is now
        $hash = hash_file('xxh128', $path);
        $copy = $index->copyOf($hash);

        if ($copy !== null) {
            return $copy;
        }

        $newPath = $this->newPath(basename($path), BlockMediaFile::extension($path));

        if (! copy($path, $newPath)) {
            throw new RuntimeException("Could not copy {$path}");
        }

        if (BlockMediaFile::type($newPath) === 'image') {
            [$width, $height] = getimagesize($newPath);

            if ($width > config('app.image_max_width') || $height > config('app.image_max_height')) {
                ImageHelpers::downscaleToMaxSize($newPath);
            }
        }

        $index->add(basename($newPath), $hash);

        return basename($newPath);
    }

    /**
     * Moves an uploaded file into the block media folder
     *
     * @return string The path the file is kept at
     */
    private function keep(UploadedFile $file): string
    {
        $path = $this->newPath($file->getClientOriginalName(), $file->guessExtension());
        $file->move(dirname($path), basename($path));
        (new BlockMediaIndex($this))->add(basename($path));

        return $path;
    }

    /**
     * The path for a new file in the block media folder, named after the given name, made unique in the folder, with
     * the extension of its content. The name never starts with an underscore, as the names of images' smaller copies
     * do, which aren't files of their own.
     */
    private function newPath(string $originalName, string $extension): string
    {
        $folder = $this->MEDIA_ROOT . '/' . BlockRenderService::MEDIA_FOLDER;

        if (! is_dir($folder) && ! mkdir($folder, 0777, true) && ! is_dir($folder)) {
            throw new RuntimeException('The block media folder could not be made.');
        }

        $name = ltrim(Helpers::slugify(pathinfo($originalName, PATHINFO_FILENAME), '-', '-'), '_-');

        return $folder . '/' . $this->getUniqueFileName($folder, $name . '.' . $extension);
    }
}
