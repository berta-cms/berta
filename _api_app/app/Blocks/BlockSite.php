<?php

namespace App\Blocks;

use App\Shared\Helpers;
use App\Shared\Storage;
use App\Sites\Sections\SiteSectionsDataService;

/**
 * What blocks show of their site: the files of its blocks, its title, the address of its front and the
 * sections of its menu. The site title and menu blocks show the site's own settings and sections, so they change
 * where those are changed, and the other templates show the same. The site's navigation settings apply as in the
 * other templates: they can leave the first section out of the menu, and hide the menu or the site title on the
 * first section. A section's subsections are its submenu, shown on the section and its subsections.
 */
final readonly class BlockSite
{
    /**
     * @param  list<array{title: string, href: string, section: string|null, target: string|null, current: bool}>  $menu
     * @param  bool  $titleHidden  Whether the navigation settings hide the site title here
     * @param  bool  $menuHidden  Whether the navigation settings hide the menu here
     * @param  list<array{title: string, href: string, subsection: string, current: bool}>  $submenu  The current section's subsections, when the menu links to it
     * @param  string|null  $currentSubsection  The subsection shown, none when the section itself is
     */
    public function __construct(
        public Storage $storage,
        public string $title = '',
        public string $homeLink = '/',
        public array $menu = [],
        public bool $titleHidden = false,
        public bool $menuHidden = false,
        public array $submenu = [],
        public ?string $currentSubsection = null,
    ) {}

    /**
     * The site as a section or subsection shows it
     *
     * @param  array<string, mixed>  $siteSettings
     * @param  list<array<string, mixed>>  $sections
     */
    public static function of(
        Storage $storage,
        string $siteSlug,
        array $siteSettings,
        array $sections,
        ?string $currentSection,
        bool $isPreviewMode,
        ?string $currentSubsection = null,
    ): self {
        $title = $siteSettings['siteTexts']['siteHeading'] ?? '';
        $navigation = is_array($siteSettings['navigation'] ?? null) ? $siteSettings['navigation'] : [];
        $isFirstSectionShown = $currentSection !== null && self::firstSection($sections) === $currentSection;
        $menu = self::menu($siteSlug, $sections, $currentSection, $isPreviewMode, ($navigation['landingSectionVisible'] ?? 'yes') !== 'no');
        $isCurrentSectionInMenu = $currentSection !== null && in_array($currentSection, array_column($menu, 'section'), true);

        return new self(
            $storage,
            is_string($title) ? trim($title) : '',
            Helpers::sitePath($siteSlug !== '' ? [$siteSlug] : [], $isPreviewMode),
            $menu,
            $isFirstSectionShown && ($navigation['landingSectionPageHeadingVisible'] ?? 'yes') === 'no',
            $isFirstSectionShown && ($navigation['landingSectionMenuVisible'] ?? 'yes') === 'no',
            $isCurrentSectionInMenu ? self::submenu($siteSlug, $sections, $currentSection, $currentSubsection, $isPreviewMode) : [],
            $currentSubsection,
        );
    }

    /**
     * The subsections a section's submenu links to: the published ones with a title. Their addresses are under the
     * section's, also for the site's first section, which is at the front of the site.
     *
     * @param  list<array<string, mixed>>  $sections
     * @return list<array{title: string, href: string, subsection: string, current: bool}>
     */
    public static function submenu(string $siteSlug, array $sections, string $sectionName, ?string $currentSubsection, bool $isPreviewMode = false): array
    {
        $section = current(array_filter($sections, fn ($section) => ($section['name'] ?? null) === $sectionName)) ?: [];
        $sitePath = $siteSlug !== '' ? [$siteSlug] : [];
        $submenu = [];

        foreach (SiteSectionsDataService::subsectionsOf($section) as $subsection) {
            $name = (string) $subsection['name'];
            $title = trim((string) ($subsection['title'] ?? ''));

            if ($title === '' || ($subsection['@attributes']['published'] ?? '1') !== '1') {
                continue;
            }

            $submenu[] = [
                'title' => $title,
                'href' => Helpers::sitePath([...$sitePath, $sectionName, $name], $isPreviewMode),
                'subsection' => $name,
                'current' => $name === $currentSubsection,
            ];
        }

        return $submenu;
    }

    /**
     * The sections a menu links to: the published ones with a title, the first of them only if the navigation
     * settings show it. The site's first section is at its front. A section that is an external link links to its
     * address, if that is safe, in a new window unless it says otherwise. Links to the site's own sections name their
     * section, so the editor can open it.
     *
     * @param  list<array<string, mixed>>  $sections
     * @return list<array{title: string, href: string, section: string|null, target: string|null, current: bool}>
     */
    public static function menu(string $siteSlug, array $sections, ?string $currentSection, bool $isPreviewMode = false, bool $isFirstSectionShown = true): array
    {
        $menu = [];
        $sitePath = $siteSlug !== '' ? [$siteSlug] : [];
        $firstSection = $isFirstSectionShown ? null : self::firstSection($sections);

        foreach (array_values($sections) as $order => $section) {
            $name = $section['name'] ?? null;
            $title = trim((string) ($section['title'] ?? ''));

            if (! self::isInMenu($section) || $name === $firstSection) {
                continue;
            }

            $attributes = $section['@attributes'] ?? [];

            $target = null;
            $linkedSection = $name;

            if (($attributes['type'] ?? '') === 'external_link') {
                $link = trim((string) ($section['link'] ?? ''));

                if ($link === '' || ! BlockLink::isSafe($link)) {
                    continue;
                }

                $href = $link;
                $linkedSection = null;
                $target = in_array($section['target'] ?? null, ['_self', '_blank'], true) ? $section['target'] : '_blank';
            } else {
                $href = Helpers::sitePath($order === 0 ? $sitePath : [...$sitePath, $name], $isPreviewMode);
            }

            $menu[] = ['title' => $title, 'href' => $href, 'section' => $linkedSection, 'target' => $target, 'current' => $name === $currentSection];
        }

        return $menu;
    }

    /**
     * The name of the first section a menu can link to, as the navigation settings mean the first section
     *
     * @param  list<array<string, mixed>>  $sections
     */
    private static function firstSection(array $sections): ?string
    {
        foreach ($sections as $section) {
            if (self::isInMenu($section)) {
                return $section['name'];
            }
        }

        return null;
    }

    /**
     * Whether a menu can link to the section: a published one with a title, not the shopping cart
     *
     * @param  array<string, mixed>  $section
     */
    private static function isInMenu(array $section): bool
    {
        $attributes = $section['@attributes'] ?? [];

        return is_string($section['name'] ?? null)
            && trim((string) ($section['title'] ?? '')) !== ''
            && ($attributes['published'] ?? '1') === '1'
            && ($attributes['type'] ?? '') !== 'shopping_cart';
    }
}
