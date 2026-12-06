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

    /**
     * Saves the section's blocks, one revision after the saved ones. The file is replaced at once, so a page shown
     * meanwhile reads either the old blocks or the new ones. The blocks must be valid (BlockDocumentValidator).
     *
     * @param  list<array<string, mixed>>  $blocks
     * @return array{version: int, rev: int, blocks: list<array<string, mixed>>}
     */
    public function save(array $blocks): array
    {
        $sectionBlocks = ['version' => 1, 'rev' => $this->get()['rev'] + 1, 'blocks' => $blocks];
        // Named as a blocks file, so the web server refuses it as it refuses them
        $tempFile = substr($this->jsonFile, 0, -strlen('.json')) . '.' . bin2hex(random_bytes(6)) . '.json';

        file_put_contents($tempFile, json_encode($sectionBlocks, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));

        if (! rename($tempFile, $this->jsonFile)) {
            @unlink($tempFile);

            throw new \RuntimeException("Could not save {$this->jsonFile}");
        }

        return $sectionBlocks;
    }
}
