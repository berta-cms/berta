<?php

namespace App\Blocks;

/**
 * The blocks of an area of the blocks template that the site shows with every section, as its header, kept in
 * `blocks-area.<area>.json` next to the sections' blocks files. Section blocks files are named `blocks.<section>.json`,
 * so no section's file can be an area's.
 */
class BlockAreaDataService extends BlocksFileDataService
{
    public function __construct(string $site, private BlockArea $area, ?string $xmlRoot = null, bool $isPreview = false)
    {
        parent::__construct($site, $xmlRoot, $isPreview);
        $this->jsonFile = $this->xmlRoot . '/blocks-area.' . $area->value . '.json';
    }

    protected function defaultBlocks(): array
    {
        return $this->area->defaultBlocks();
    }
}
