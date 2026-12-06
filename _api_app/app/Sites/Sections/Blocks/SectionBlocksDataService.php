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
    private string $xmlRoot;

    private string $jsonFile;

    public function __construct(string $site = '', string $sectionName = '', ?string $xmlRoot = null, bool $isPreview = false)
    {
        parent::__construct($site, $isPreview);
        $this->xmlRoot = $xmlRoot ?: ($isPreview ? $this->XML_PREVIEW_ROOT : $this->getSiteXmlRoot($site));
        $this->jsonFile = $this->fileOf($sectionName);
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

    /**
     * Gives the blocks to the section under its new name. Without blocks of its own, the section under the new name
     * has none either: a file left there by an earlier section of that name goes.
     *
     * @return bool Whether the blocks are under the new name, or none are left there
     */
    public function rename(string $newSectionName): bool
    {
        $newFile = $this->fileOf($newSectionName);

        if (is_file($this->jsonFile)) {
            return @rename($this->jsonFile, $newFile);
        }

        return ! is_file($newFile) || @unlink($newFile);
    }

    /**
     * Copies the blocks to a copy of the section. Without blocks of its own, the copy has none either.
     *
     * @return bool Whether the copy has the blocks, or none are left for it
     */
    public function copyTo(string $newSectionName): bool
    {
        $newFile = $this->fileOf($newSectionName);

        if (is_file($this->jsonFile)) {
            return @copy($this->jsonFile, $newFile);
        }

        return ! is_file($newFile) || @unlink($newFile);
    }

    /**
     * Whether the section has any blocks
     */
    public function hasBlocks(): bool
    {
        return $this->get()['blocks'] !== [];
    }

    /**
     * @return bool Whether the section has no blocks file left
     */
    public function delete(): bool
    {
        return ! is_file($this->jsonFile) || @unlink($this->jsonFile);
    }

    private function fileOf(string $sectionName): string
    {
        return $this->xmlRoot . '/blocks.' . $sectionName . '.json';
    }
}
