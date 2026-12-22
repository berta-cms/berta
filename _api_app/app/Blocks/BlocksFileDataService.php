<?php

namespace App\Blocks;

use App\Shared\Storage;

/**
 * Blocks kept in a JSON file of the site's storage. The file has the shape:
 *   {
 *     "version": 1,
 *     "rev": 0,
 *     "blocks": [
 *       { "id": "h1", "type": "core/heading", "attrs": { "text": "Hello", "level": 2 }, "children": [] }
 *     ]
 *   }
 */
abstract class BlocksFileDataService extends Storage
{
    protected string $xmlRoot;

    protected string $jsonFile;

    public function __construct(string $site = '', ?string $xmlRoot = null, bool $isPreview = false)
    {
        parent::__construct($site, $isPreview);
        $this->xmlRoot = $xmlRoot ?: ($isPreview ? $this->XML_PREVIEW_ROOT : $this->getSiteXmlRoot($site));
    }

    /**
     * The blocks, or the default ones when they were never saved
     *
     * @return array{version: int, rev: int, blocks: list<array<string, mixed>>}
     */
    public function get(): array
    {
        $noBlocks = ['version' => 1, 'rev' => 0, 'blocks' => $this->defaultBlocks()];

        if (! is_file($this->jsonFile)) {
            return $noBlocks;
        }

        $savedBlocks = json_decode(file_get_contents($this->jsonFile), true);

        if (! is_array($savedBlocks) || ! isset($savedBlocks['blocks']) || ! is_array($savedBlocks['blocks'])) {
            return $noBlocks;
        }

        return $savedBlocks + $noBlocks;
    }

    /**
     * Saves the blocks, one revision after the saved ones. The file is replaced at once, so the site shown meanwhile
     * reads either the old blocks or the new ones. The blocks must be valid (BlockDocumentValidator).
     *
     * @param  list<array<string, mixed>>  $blocks
     * @return array{version: int, rev: int, blocks: list<array<string, mixed>>}
     */
    public function save(array $blocks): array
    {
        $savedBlocks = ['version' => 1, 'rev' => $this->get()['rev'] + 1, 'blocks' => $blocks];
        // Named as a blocks file, so the web server refuses it as it refuses them
        $tempFile = substr($this->jsonFile, 0, -strlen('.json')) . '.' . bin2hex(random_bytes(6)) . '.json';

        file_put_contents($tempFile, json_encode($savedBlocks, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));

        if (! rename($tempFile, $this->jsonFile)) {
            @unlink($tempFile);

            throw new \RuntimeException("Could not save {$this->jsonFile}");
        }

        return $savedBlocks;
    }

    /**
     * The blocks before they are saved for the first time
     *
     * @return list<array<string, mixed>>
     */
    protected function defaultBlocks(): array
    {
        return [];
    }
}
