<?php

namespace App\Blocks;

use App\Sites\Sections\Blocks\SectionBlocksDataService;
use App\Sites\Sections\SiteSectionsDataService;

/**
 * Where a site uses the files of its blocks: the sections, subsections and areas with a block that shows the file, as
 * its image or video or as a video's poster.
 */
class BlockMediaUsage
{
    /** The attributes that name a file, of a block or of a gallery's file */
    private const FILE_ATTRIBUTES = ['src', 'poster'];

    public function __construct(private string $site) {}

    /**
     * The places that use each file, by file name, in the order of the site's sections, the areas last. A file no block
     * uses isn't there.
     *
     * @return array<string, list<array{section: string, subsection: string|null}|array{area: string}>>
     */
    public function places(): array
    {
        $places = [];

        foreach ((new SiteSectionsDataService($this->site))->get() as $section) {
            $name = $section['name'] ?? null;

            if (! is_string($name) || $name === '') {
                continue;
            }

            foreach ([null, ...array_column(SiteSectionsDataService::subsectionsOf($section), 'name')] as $subsection) {
                $blocks = (new SectionBlocksDataService($this->site, $name, subsectionName: $subsection))->get()['blocks'];

                foreach ($this->fileNames($blocks) as $fileName) {
                    $places[$fileName][] = ['section' => $name, 'subsection' => $subsection];
                }
            }
        }

        foreach (BlockArea::cases() as $area) {
            foreach ($this->fileNames((new BlockAreaDataService($this->site, $area))->get()['blocks']) as $fileName) {
                $places[$fileName][] = ['area' => $area->value];
            }
        }

        return $places;
    }

    /**
     * The files the blocks and the blocks in them name, each once
     *
     * @param  array<int, mixed>  $blocks
     * @return list<string>
     */
    private function fileNames(array $blocks): array
    {
        $fileNames = [];

        foreach ($blocks as $block) {
            $attrs = is_array($block['attrs'] ?? null) ? $block['attrs'] : [];

            array_walk_recursive($attrs, function (mixed $value, int|string $key) use (&$fileNames): void {
                if (in_array($key, self::FILE_ATTRIBUTES, true) && BlockMediaFile::isName($value)) {
                    $fileNames[] = $value;
                }
            });

            if (is_array($block['children'] ?? null)) {
                array_push($fileNames, ...$this->fileNames($block['children']));
            }
        }

        return array_values(array_unique($fileNames));
    }
}
