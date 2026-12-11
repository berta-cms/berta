<?php

namespace App\Sites\Sections;

use App\Blocks\BlockRenderService;
use App\Blocks\BlockSite;
use App\Sites\Sections\Blocks\SectionBlocksDataService;

/**
 * Renders a section of the blocks template: the section's blocks, inside the same page head and footer as the other
 * templates. Takes the same arguments as the other templates' render services, so the engine can call any of them.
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
            'bodyClasses' => $this->getBodyClasses($currentSection),
            ...$this->getBlocks(
                (string) $siteSlug,
                $currentSection,
                BlockSite::of($storageService, (string) $siteSlug, $siteSettings, $sections, $currentSection['name'] ?? null, (bool) $isPreviewMode),
                $isPreviewMode,
            ),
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
     * @param  array<string, mixed>|null  $currentSection
     */
    private function getBodyClasses(?array $currentSection): string
    {
        if (! $currentSection) {
            return 'xSectionType-default';
        }

        $type = $currentSection['@attributes']['type'] ?? 'default';

        return "xContent-{$currentSection['name']} xSectionType-{$type}";
    }

    /**
     * The section's blocks as HTML, and the style sheet of their design options. Only a section of the site is read,
     * so the address can't point at another file.
     *
     * @param  array<string, mixed>|null  $currentSection
     * @return array{blocks: string, blockStyles: string}
     */
    private function getBlocks(string $siteSlug, ?array $currentSection, BlockSite $site, bool $isPreviewMode): array
    {
        if (! $currentSection) {
            return ['blocks' => '', 'blockStyles' => ''];
        }

        $sectionBlocks = (new SectionBlocksDataService($siteSlug, $currentSection['name'], null, $isPreviewMode))->get();

        return [
            'blocks' => $this->blockRS->render($sectionBlocks['blocks'], $site),
            'blockStyles' => $this->blockRS->renderStyles($sectionBlocks['blocks']),
        ];
    }
}
