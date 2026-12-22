<?php

namespace App\Sites\Sections;

use App\Blocks\BlockArea;
use App\Blocks\BlockAreaDataService;
use App\Blocks\BlockRenderService;
use App\Blocks\BlockSite;
use App\Sites\Sections\Blocks\SectionBlocksDataService;

/**
 * Renders a section of the blocks template, or one of its subsections: the site's header, the section's or
 * subsection's blocks and the site's footer, inside the same page head and footer as the other templates. Takes the
 * same arguments as the other templates' render services, so the engine can call any of them; the tag is the
 * subsection.
 */
class BlocksTemplateRenderService
{
    public function __construct(
        private SectionHeadRenderService $sectionHeadRS = new SectionHeadRenderService,
        private SectionFooterRenderService $sectionFooterRS = new SectionFooterRenderService,
        private BlockRenderService $blockRS = new BlockRenderService,
    ) {}

    public function render(
        $request,
        $sites,
        $siteSlug,
        $sections,
        $sectionSlug,
        $tagSlug,
        $tags,
        $entries,
        $siteSettings,
        $siteTemplateSettings,
        $siteTemplatesConfig,
        $user,
        $storageService,
        $isShopAvailable,
        $isPreviewMode,
        $isEditMode
    ) {
        $currentSection = $this->getCurrentSection($sections, $sectionSlug);
        $currentSubsection = $this->getCurrentSubsection($currentSection, $tagSlug);

        $data = [
            'sectionHead' => $this->sectionHeadRS->render(
                $siteSlug,
                $sections,
                $sectionSlug,
                $tagSlug,
                $tags,
                $siteSettings,
                $siteTemplateSettings,
                $siteTemplatesConfig,
                $user,
                $storageService,
                $isShopAvailable,
                $isPreviewMode,
                $isEditMode
            ),
            'googleTagManagerNoscript' => view('Sites/Sections/googleTagManagerNoscript', [
                'googleTagManagerContainerId' => $siteSettings['settings']['googleTagManagerContainerId'],
            ]),
            'bodyClasses' => $this->getBodyClasses($currentSection, $currentSubsection),
            ...$this->getBlocks(
                (string) $siteSlug,
                $currentSection,
                $currentSubsection,
                BlockSite::of($storageService, (string) $siteSlug, $siteSettings, $sections, $currentSection['name'] ?? null, (bool) $isPreviewMode, $currentSubsection),
                $isPreviewMode,
            ),
            'bertaCopyright' => BertaCopyright::render($siteSettings, $user),
            'sectionFooter' => $this->sectionFooterRS->render($siteSettings, $sections, $user, $request, $isEditMode),
        ];

        return view('Sites/Sections/blocksTemplate', $data);
    }

    /**
     * @param  list<array<string, mixed>>  $sections
     * @return array<string, mixed>|null
     */
    private function getCurrentSection(array $sections, ?string $sectionSlug): ?array
    {
        foreach ($sections as $section) {
            if ($section['name'] === $sectionSlug) {
                return $section;
            }
        }

        return null;
    }

    /**
     * The name of the section's subsection shown, none when the section itself is. The engine shows only the
     * published ones to visitors.
     *
     * @param  array<string, mixed>|null  $currentSection
     */
    private function getCurrentSubsection(?array $currentSection, mixed $tagSlug): ?string
    {
        if (! $currentSection || ! is_string($tagSlug) || $tagSlug === '') {
            return null;
        }

        $subsections = SiteSectionsDataService::subsectionsOf($currentSection);

        return in_array($tagSlug, array_column($subsections, 'name'), true) ? $tagSlug : null;
    }

    /**
     * @param  array<string, mixed>|null  $currentSection
     */
    private function getBodyClasses(?array $currentSection, ?string $currentSubsection): string
    {
        if (! $currentSection) {
            return 'xSectionType-default';
        }

        $type = $currentSection['@attributes']['type'] ?? 'default';
        $subsectionClass = $currentSubsection !== null ? " xSubsection-{$currentSubsection}" : '';

        return "xContent-{$currentSection['name']}{$subsectionClass} xSectionType-{$type}";
    }

    /**
     * The blocks as HTML: the site's header and footer, which the site shows with every section, and the blocks of
     * the section or subsection, with one style sheet of their design options. Only a section or subsection of the
     * site is read, so the address can't point at another file.
     *
     * @param  array<string, mixed>|null  $currentSection
     * @return array{header: string, blocks: string, footer: string, blockStyles: string}
     */
    private function getBlocks(string $siteSlug, ?array $currentSection, ?string $currentSubsection, BlockSite $site, bool $isPreviewMode): array
    {
        $header = (new BlockAreaDataService($siteSlug, BlockArea::Header, null, $isPreviewMode))->get()['blocks'];
        $footer = (new BlockAreaDataService($siteSlug, BlockArea::Footer, null, $isPreviewMode))->get()['blocks'];
        $blocks = $currentSection
            ? (new SectionBlocksDataService($siteSlug, $currentSection['name'], null, $isPreviewMode, $currentSubsection))->get()['blocks']
            : [];

        return [
            'header' => $this->blockRS->render($header, $site),
            'blocks' => $this->blockRS->render($blocks, $site),
            'footer' => $this->blockRS->render($footer, $site),
            'blockStyles' => $this->blockRS->renderStyles([...$header, ...$blocks, ...$footer]),
        ];
    }
}
