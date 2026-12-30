<?php

namespace App\Blocks;

use App\Shared\Storage;
use Illuminate\Support\Facades\Date;
use RuntimeException;

/**
 * When each file of a site's blocks was uploaded, kept in `blocks-media.json` next to the site's blocks files, as the
 * files themselves lose it: copies of a site have files as new as the copy. The file has the shape:
 *   { "files": { "photo.jpg": { "uploaded": "2026-12-30T18:57:00+00:00", "copyOf": "6b1c…" } } }
 * `copyOf` is the hash of the entry's file that a file is a copy of, for one that is.
 */
class BlockMediaIndex
{
    private string $jsonFile;

    public function __construct(private Storage $storage)
    {
        $this->jsonFile = $storage->XML_STORAGE_ROOT . '/blocks-media.json';
    }

    /**
     * When each file in the block media folder was uploaded, by file name. A file the index doesn't know, as one copied
     * there by hand, is as old as its own date says and keeps that date from then on. A file that is gone is forgotten.
     *
     * @return array<string, string>
     */
    public function uploadTimes(): array
    {
        $fileNames = BlockMediaFile::all($this->storage);

        if ($fileNames === []) {
            return [];
        }

        $files = $this->update(function (array $files) use ($fileNames): array {
            $known = array_filter(
                array_intersect_key($files, array_flip($fileNames)),
                fn (mixed $file): bool => is_string($file['uploaded'] ?? null) && strtotime($file['uploaded']) !== false,
            );

            foreach ($fileNames as $fileName) {
                $known[$fileName] ??= ['uploaded' => $this->toTime(filemtime(BlockMediaFile::path($this->storage, $fileName)))];
            }

            return $known;
        });

        return array_map(fn (array $file): string => $file['uploaded'], $files);
    }

    /**
     * Keeps the current time as when the file was uploaded, or copied from the file with the given hash
     */
    public function add(string $fileName, ?string $copyOf = null): void
    {
        $file = ['uploaded' => $this->toTime(Date::now()->getTimestamp())];

        if ($copyOf !== null) {
            $file['copyOf'] = $copyOf;
        }

        $this->update(fn (array $files): array => [...$files, $fileName => $file]);
    }

    /**
     * The copy of the file with the given hash, null when there is none
     */
    public function copyOf(string $hash): ?string
    {
        $files = $this->update(fn (array $files): array => $files);

        return array_find_key(
            $files,
            fn (mixed $file, string $fileName): bool => ($file['copyOf'] ?? null) === $hash && is_file(BlockMediaFile::path($this->storage, $fileName)),
        );
    }

    /**
     * Changes the index while no other request can, as several files are uploaded at the same time
     *
     * @param  callable(array<string, mixed>): array<string, mixed>  $change
     * @return array<string, mixed> The files of the index as changed
     */
    private function update(callable $change): array
    {
        $handle = fopen($this->jsonFile, 'c+');

        if ($handle === false || ! flock($handle, LOCK_EX)) {
            throw new RuntimeException("Could not open {$this->jsonFile}");
        }

        try {
            $saved = json_decode((string) stream_get_contents($handle), true);
            $savedFiles = is_array($saved['files'] ?? null) ? $saved['files'] : [];
            $files = $change($savedFiles);

            if ($files !== $savedFiles) {
                ftruncate($handle, 0);
                rewind($handle);
                fwrite($handle, json_encode(['files' => $files], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));
                fflush($handle);
            }

            return $files;
        } finally {
            flock($handle, LOCK_UN);
            fclose($handle);
        }
    }

    private function toTime(int $timestamp): string
    {
        return Date::createFromTimestampUTC($timestamp)->toIso8601String();
    }
}
