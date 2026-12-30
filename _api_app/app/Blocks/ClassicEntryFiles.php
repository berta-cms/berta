<?php

namespace App\Blocks;

use App\Shared\Storage;
use App\Sites\Sections\Entries\SectionEntriesDataService;
use App\Sites\Sections\SiteSectionsDataService;

/**
 * The files in the galleries of a site's entries, which the other templates show. Blocks can take a copy of one, so
 * the file they show stays when its entry is changed or deleted.
 */
class ClassicEntryFiles
{
    private Storage $storage;

    private SiteSectionsDataService $sections;

    /** @var array<string, list<array<string, mixed>>> The entries of the sections looked in, by section name */
    private array $entries = [];

    public function __construct(private string $site)
    {
        $this->storage = new Storage($site);
        $this->sections = new SiteSectionsDataService($site);
    }

    /**
     * Finds a file by the gallery it is in, so no other file of the site can be asked for
     *
     * @return array{path: string, poster: string|null}|null The paths of the file and of a video's poster; null when
     *                                                       the entry's gallery has no such file or it isn't there
     */
    public function find(string $section, string $entryId, string $src): ?array
    {
        foreach ($this->entriesOf($section) as $entry) {
            if ((string) ($entry['id'] ?? '') !== $entryId) {
                continue;
            }

            foreach ($entry['mediaCacheData']['file'] ?? [] as $file) {
                if (($file['@attributes']['src'] ?? null) !== $src) {
                    continue;
                }

                $path = $this->path($entry, $src);

                return $path === null ? null : ['path' => $path, 'poster' => $this->path($entry, $file['@attributes']['poster_frame'] ?? null)];
            }
        }

        return null;
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function entriesOf(string $section): array
    {
        // Only a section of the site is looked in, as its name is part of the path of its entries
        return $this->entries[$section] ??= $this->sections->get($section) === null
            ? []
            : (new SectionEntriesDataService($this->site, $section))->get()['entry'];
    }

    /**
     * The path of a file in the entry's media folder, null when there is none
     *
     * @param  array<string, mixed>  $entry
     */
    private function path(array $entry, mixed $fileName): ?string
    {
        $folder = $entry['mediafolder'] ?? null;

        // Neither may lead out of the site's media folder, as in an entry changed by hand
        if (! BlockMediaFile::isName($folder) || ! BlockMediaFile::isName($fileName)) {
            return null;
        }

        $path = $this->storage->MEDIA_ROOT . '/' . $folder . '/' . $fileName;

        return is_file($path) ? $path : null;
    }
}
