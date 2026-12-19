<?php

namespace App\Sites\Sections\Blocks;

use App\Blocks\BlocksFileDataService;

/**
 * The blocks of a section of the blocks template, kept in `blocks.<section>.json` next to the section's
 * `blog.<section>.xml`, or of one of its subsections, kept in `blocks.<section>~<subsection>.json`. Section and
 * subsection names never hold a tilde, so no file name can be read as another section's. A section or subsection
 * without the file has no blocks.
 */
class SectionBlocksDataService extends BlocksFileDataService
{
    public function __construct(
        string $site = '',
        private string $sectionName = '',
        ?string $xmlRoot = null,
        bool $isPreview = false,
        private ?string $subsectionName = null,
    ) {
        parent::__construct($site, $xmlRoot, $isPreview);
        $this->jsonFile = $this->fileOf($sectionName, $subsectionName);
    }

    /**
     * Gives the blocks to the section under its new name. Without blocks of its own, the section under the new name
     * has none either: a file left there by an earlier section of that name goes.
     *
     * @return bool Whether the blocks are under the new name, or none are left there
     */
    public function rename(string $newSectionName): bool
    {
        return $this->moveTo($this->fileOf($newSectionName, $this->subsectionName));
    }

    /**
     * Gives the blocks to the subsection under its new name, as rename() does for a section
     */
    public function renameSubsection(string $newSubsectionName): bool
    {
        return $this->moveTo($this->fileOf($this->sectionName, $newSubsectionName));
    }

    /**
     * Copies the blocks to a copy of the section. Without blocks of its own, the copy has none either.
     *
     * @return bool Whether the copy has the blocks, or none are left for it
     */
    public function copyTo(string $newSectionName): bool
    {
        $newFile = $this->fileOf($newSectionName, $this->subsectionName);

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

    private function moveTo(string $newFile): bool
    {
        if (is_file($this->jsonFile)) {
            return @rename($this->jsonFile, $newFile);
        }

        return ! is_file($newFile) || @unlink($newFile);
    }

    private function fileOf(string $sectionName, ?string $subsectionName): string
    {
        $name = $subsectionName === null ? $sectionName : "{$sectionName}~{$subsectionName}";

        return $this->xmlRoot . '/blocks.' . $name . '.json';
    }
}
