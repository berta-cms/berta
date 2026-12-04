<?php

namespace App\Sites\Sections\Blocks;

use App\Shared\Storage;

/**
 * The blocks of a section of the blocks template, kept in `blocks.<section>.json` next to the section's
 * `blog.<section>.xml`. The file has the shape:
 *   {
 *     "version": 1,
 *     "rev": 0,
 *     "blocks": [
 *       { "id": "h1", "type": "core/heading", "attrs": { "text": "Hello", "level": 2 }, "children": [] }
 *     ]
 *   }
 */
class SectionBlocksDataService extends Storage
{
    private string $jsonFile;

    public function __construct(string $site = '', string $sectionName = '', ?string $xmlRoot = null, bool $isPreview = false)
    {
        parent::__construct($site, $isPreview);
        $xmlRoot = $xmlRoot ?: ($isPreview ? $this->XML_PREVIEW_ROOT : $this->getSiteXmlRoot($site));
        $this->jsonFile = $xmlRoot . '/blocks.' . $sectionName . '.json';
    }

    /**
     * The section's blocks, or none when the section has no blocks yet
     *
     * @return array{version: int, rev: int, blocks: list<array<string, mixed>>}
     */
    public function get(): array
    {
        $noBlocks = ['version' => 1, 'rev' => 0, 'blocks' => []];

        if (! is_file($this->jsonFile)) {
            return $noBlocks;
        }

        $sectionBlocks = json_decode(file_get_contents($this->jsonFile), true);

        if (! is_array($sectionBlocks) || ! isset($sectionBlocks['blocks']) || ! is_array($sectionBlocks['blocks'])) {
            return $noBlocks;
        }

        return $sectionBlocks + $noBlocks;
    }
}
