<?php

namespace App\Sites\Sections\Subsections;

use App\Shared\Helpers;
use App\Sites\Sections\Blocks\SectionBlocksDataService;
use App\Sites\Sections\SiteSectionsDataService;

/**
 * The subsections of a section of the blocks template: each has blocks of its own, shown at
 * `/<section>/<subsection>/`, and the section's submenu lists them. They are kept in the section's `subsections` in
 * `sections.xml`, which the other templates ignore, and their blocks in `blocks.<section>~<subsection>.json`
 * (SectionBlocksDataService).
 */
class SectionSubsectionsDataService
{
    /** The subsection fields that can be changed, besides being published */
    public const TEXT_FIELDS = ['title', 'seoTitle', 'seoDescription'];

    private SiteSectionsDataService $sections;

    public function __construct(private string $site, private string $sectionName)
    {
        $this->sections = new SiteSectionsDataService($site);
    }

    public function sectionExists(): bool
    {
        return $this->sections->get($this->sectionName) !== null;
    }

    /**
     * The section's subsections, in their order
     *
     * @return list<array<string, mixed>>
     */
    public function get(): array
    {
        $section = $this->sections->get($this->sectionName);

        return $section === null ? [] : SiteSectionsDataService::subsectionsOf($section);
    }

    /**
     * @return array<string, mixed>|null
     */
    public function find(string $name): ?array
    {
        foreach ($this->get() as $subsection) {
            if ($subsection['name'] === $name) {
                return $subsection;
            }
        }

        return null;
    }

    /**
     * Adds a published subsection after the others, named after its title, or "untitled" without one
     *
     * @return array<string, mixed> The new subsection
     */
    public function create(?string $title): array
    {
        $title = trim((string) $title);
        $subsection = [
            '@attributes' => ['published' => '1'],
            'name' => $this->uniqueName($title),
            'title' => $title,
        ];

        $this->save([...$this->get(), $subsection]);

        return $subsection;
    }

    /**
     * Changes a field of a subsection. A new title renames it, and its blocks go with it.
     *
     * @return array{subsection: array<string, mixed>, oldName: string|null}|null The subsection as saved and its
     *                                                                            name before; null when its blocks
     *                                                                            couldn't be renamed
     */
    public function update(string $name, string $field, string|bool|null $value): ?array
    {
        $subsections = $this->get();
        $index = $this->indexOf($subsections, $name);
        $subsection = &$subsections[$index];
        $oldName = null;

        if ($field === 'published') {
            $subsection['@attributes']['published'] = $value ? '1' : '0';
        } else {
            $value = trim((string) $value);
            $subsection[$field] = $value;
        }

        if ($field === 'title') {
            $newName = $this->uniqueName($value, $name);

            if ($newName !== $name) {
                if (! $this->blocksOf($name)->renameSubsection($newName)) {
                    return null;
                }

                $subsection['name'] = $newName;
                $oldName = $name;
            }
        }

        $this->save($subsections);

        return ['subsection' => $subsection, 'oldName' => $oldName];
    }

    /**
     * Puts the subsections in the given order
     *
     * @param  list<string>  $names  The names of all the section's subsections
     * @return bool Whether the names were those of the section's subsections
     */
    public function order(array $names): bool
    {
        $subsections = array_column($this->get(), null, 'name');

        if (count($names) !== count($subsections) || array_diff($names, array_keys($subsections)) !== []) {
            return false;
        }

        $this->save(array_map(fn (string $name) => $subsections[$name], $names));

        return true;
    }

    /**
     * Deletes a subsection with its blocks
     *
     * @return bool Whether it is deleted: not when its blocks couldn't be
     */
    public function delete(string $name): bool
    {
        if (! $this->blocksOf($name)->delete()) {
            return false;
        }

        $this->save(array_values(array_filter($this->get(), fn (array $subsection) => $subsection['name'] !== $name)));

        return true;
    }

    /**
     * @param  list<array<string, mixed>>  $subsections
     */
    private function save(array $subsections): void
    {
        $this->sections->saveSubsections($this->sectionName, $subsections);
    }

    private function blocksOf(string $name): SectionBlocksDataService
    {
        return new SectionBlocksDataService($this->site, $this->sectionName, subsectionName: $name);
    }

    /**
     * @param  list<array<string, mixed>>  $subsections
     */
    private function indexOf(array $subsections, string $name): int
    {
        $index = array_search($name, array_column($subsections, 'name'), true);

        if ($index === false) {
            throw new \OutOfBoundsException("No subsection \"{$name}\"");
        }

        return $index;
    }

    /**
     * A name for the title that no other subsection of the section has, made as section names are, and "untitled" for
     * an empty title. $currentName is the renamed subsection's own name, which it may keep, as when only the title's
     * case changes.
     */
    private function uniqueName(string $title, ?string $currentName = null): string
    {
        $name = $title === '' ? 'untitled' : (Helpers::slugify($title, '-', '\._-', true) ?: '_');
        $names = array_diff(array_column($this->get(), 'name'), [$currentName]);
        $base = $name;
        $i = 1;

        while (in_array($name, $names, true)) {
            $name = "{$base}-{$i}";
            $i++;
        }

        return $name;
    }
}
