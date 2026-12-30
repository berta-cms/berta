<?php

namespace App\Blocks;

use App\Shared\Storage;

/**
 * The files of a site's blocks as the editor lists them: a batch at a time, filtered and sorted, each with a thumbnail
 * and the places that use it.
 */
class BlockMediaList
{
    public const DEFAULT_LIMIT = 60;

    public const MAX_LIMIT = 200;

    /** The most thumbnails made for one answer, as each takes time; the other files show themselves until the next */
    private const MAX_NEW_THUMBNAILS = 20;

    private Storage $storage;

    private int $newThumbnails = 0;

    public function __construct(private string $site)
    {
        $this->storage = new Storage($site);
    }

    /**
     * A batch of the files the filters leave, how many they leave in all, and how many files of the asked type there
     * are in all, used nowhere and in each place that uses any. A section has the files of its subsections too.
     *
     * @param  array{type?: string|null, unused?: bool|null, section?: string|null, subsection?: string|null, area?: string|null, search?: string|null, sort?: string|null, offset?: int|null, limit?: int|null}  $filters
     * @return array{files: list<array<string, mixed>>, total: int, counts: array{all: int, unused: int, places: list<array<string, mixed>>}}
     */
    public function get(array $filters): array
    {
        $uploadTimes = (new BlockMediaIndex($this->storage))->uploadTimes();
        $places = (new BlockMediaUsage($this->site))->places();
        $type = $filters['type'] ?? null;
        $ofType = array_filter(array_keys($uploadTimes), fn (string $fileName): bool => $type === null || BlockMediaFile::type($fileName) === $type);
        $listed = array_values(array_filter($ofType, fn (string $fileName): bool => $this->isListed($fileName, $places[$fileName] ?? [], $filters)));
        usort($listed, $this->order($filters['sort'] ?? null, $uploadTimes));
        $batch = array_slice($listed, (int) ($filters['offset'] ?? 0), (int) ($filters['limit'] ?? self::DEFAULT_LIMIT));

        return [
            'files' => array_map(fn (string $fileName): array => $this->file($fileName, $uploadTimes[$fileName], $places[$fileName] ?? []), $batch),
            'total' => count($listed),
            'counts' => $this->counts($ofType, $places),
        ];
    }

    /**
     * @param  list<array<string, string|null>>  $places
     * @param  array<string, mixed>  $filters
     */
    private function isListed(string $fileName, array $places, array $filters): bool
    {
        $wanted = array_filter(
            ['section' => $filters['section'] ?? null, 'subsection' => $filters['subsection'] ?? null, 'area' => $filters['area'] ?? null],
            fn (?string $name): bool => $name !== null,
        );
        $search = $filters['search'] ?? null;

        return (! ($filters['unused'] ?? false) || $places === [])
            && ($wanted === [] || array_any($places, fn (array $place): bool => array_intersect_assoc($wanted, $place) === $wanted))
            && ($search === null || mb_stripos($fileName, $search) !== false);
    }

    /**
     * Compares two file names for the sort: by when they were uploaded, the newest first unless it says otherwise, and
     * by name, which also orders files uploaded at the same time
     *
     * @param  array<string, string>  $uploadTimes
     * @return callable(string, string): int
     */
    private function order(?string $sort, array $uploadTimes): callable
    {
        $byName = fn (string $a, string $b): int => strnatcasecmp($a, $b) ?: strcmp($a, $b);

        return match ($sort) {
            'name' => $byName,
            'oldest' => fn (string $a, string $b): int => strtotime($uploadTimes[$a]) <=> strtotime($uploadTimes[$b]) ?: $byName($a, $b),
            default => fn (string $a, string $b): int => strtotime($uploadTimes[$b]) <=> strtotime($uploadTimes[$a]) ?: $byName($a, $b),
        };
    }

    /**
     * @param  list<array<string, string|null>>  $places
     * @return array{src: string, type: string, width: int|null, height: int|null, size: int, uploaded: string, url: string, thumbnail: string|null, places: list<array<string, string|null>>}
     */
    private function file(string $fileName, string $uploaded, array $places): array
    {
        $path = BlockMediaFile::path($this->storage, $fileName);
        $type = BlockMediaFile::type($fileName);
        // A video's size is known to the browser that plays it only
        [$width, $height] = ($type === 'image' ? @getimagesize($path) : false) ?: [null, null];

        return [
            'src' => $fileName,
            'type' => $type,
            'width' => $width,
            'height' => $height,
            'size' => (int) filesize($path),
            'uploaded' => $uploaded,
            'url' => BlockMediaFile::url($this->storage, $fileName),
            'thumbnail' => $type === 'image' ? BlockMediaFile::url($this->storage, $this->thumbnail($fileName, $width, $height)) : null,
            'places' => $places,
        ];
    }

    /**
     * The file name of an image's thumbnail: its smallest copy, or the image itself when it is as small or has none
     */
    private function thumbnail(string $fileName, ?int $width, ?int $height): string
    {
        if ($width === null || $height === null || $width <= BlockMediaFile::THUMBNAIL_WIDTH) {
            return $fileName;
        }

        $isMade = is_file(BlockMediaFile::path($this->storage, BlockMediaFile::copyName($fileName, $width, $height, BlockMediaFile::THUMBNAIL_WIDTH)));

        if (! $isMade && $this->newThumbnails++ >= self::MAX_NEW_THUMBNAILS) {
            return $fileName;
        }

        return BlockMediaFile::copy($this->storage, $fileName, $width, $height, BlockMediaFile::THUMBNAIL_WIDTH) ?? $fileName;
    }

    /**
     * @param  array<int, string>  $fileNames
     * @param  array<string, list<array<string, string|null>>>  $places
     * @return array{all: int, unused: int, places: list<array<string, mixed>>}
     */
    private function counts(array $fileNames, array $places): array
    {
        $counts = [];
        $unused = 0;

        foreach ($fileNames as $fileName) {
            $filePlaces = $places[$fileName] ?? [];
            $unused += $filePlaces === [] ? 1 : 0;
            $sections = array_map(
                fn (string $section): array => ['section' => $section, 'subsection' => null],
                array_column($filePlaces, 'section'),
            );

            foreach (array_unique([...$sections, ...$filePlaces], SORT_REGULAR) as $place) {
                $key = json_encode($place);
                $counts[$key] = [...$place, 'count' => ($counts[$key]['count'] ?? 0) + 1];
            }
        }

        return ['all' => count($fileNames), 'unused' => $unused, 'places' => array_values($counts)];
    }
}
