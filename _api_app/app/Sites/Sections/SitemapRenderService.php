<?php

namespace App\Sites\Sections;

use App\Shared\Helpers;

class SitemapRenderService
{
    private function getTags($sectionTags)
    {
        $tags = array_filter($sectionTags['section'], function ($section) {
            return ! empty($section['tag']);
        });

        $tags = array_reduce($tags, function ($sections, $section) {
            $sections[$section['@attributes']['name']] = array_map(function ($tag) {
                return $tag['@attributes']['name'];
            }, $section['tag']);

            return $sections;
        }, []);

        return $tags;
    }

    /**
     * The names of a section's published subsections with a title, which have addresses of their own in the blocks
     * template
     *
     * @param  array<string, mixed>  $section
     * @return list<string>
     */
    private function getSubsections(array $section): array
    {
        $subsections = array_filter(
            SiteSectionsDataService::subsectionsOf($section),
            fn (array $subsection) => ($subsection['@attributes']['published'] ?? '1') == '1' && trim((string) ($subsection['title'] ?? '')) !== '',
        );

        return array_values(array_column($subsections, 'name'));
    }

    private function getUrl($section, $siteSlug, $sections, $request, ?string $tag = null)
    {
        $urlParts = [];

        if (! empty($siteSlug)) {
            $urlParts['site'] = $siteSlug;
        }

        $isFirstSection = $section['name'] == $sections[0]['name'];

        if (! $isFirstSection || $tag) {
            $urlParts['section'] = $section['name'];
        }

        if ($tag) {
            $urlParts['tag'] = $tag;
        }

        $host = $request->getHost();
        $scheme = $request->getScheme();

        return "{$scheme}://{$host}" . Helpers::sitePath($urlParts);
    }

    private function getViewData(
        $request,
        $siteSlug,
        $sections,
        $sectionTags,
        bool $isBlocksTemplate
    ) {
        $tags = $this->getTags($sectionTags);

        // Filter sections
        $availableSections = array_filter($sections, function ($section) {
            $isPublished = $section['@attributes']['published'] == '1';
            $isEmptyTitle = empty($section['title']);
            $isCartSection = isset($section['@attributes']['type']) && $section['@attributes']['type'] == 'shopping_cart';

            return $isPublished && ! $isEmptyTitle && ! $isCartSection;
        });

        // A section of the blocks template has subsections in place of tags, and keeps its own address
        $availableSections = array_map(function ($section) use ($tags, $isBlocksTemplate) {
            if ($isBlocksTemplate) {
                $section['tags'] = $this->getSubsections($section);
                $section['@attributes']['has_direct_content'] = '1';

                return $section;
            }

            $section['tags'] = ! empty($tags[$section['name']]) ? $tags[$section['name']] : [];

            return $section;
        }, $availableSections);

        $urls = array_reduce($availableSections, function ($urls, $section) use ($request, $siteSlug, $sections) {
            $isExternalLink = isset($section['@attributes']['type']) && $section['@attributes']['type'] == 'external_link';
            if ($isExternalLink && ! empty($section['link'])) {
                array_push($urls, $section['link']);

                return $urls;
            }

            $urls[] = $this->getUrl($section, $siteSlug, $sections, $request, null);
            $hasDirectContent = ! empty($section['@attributes']['has_direct_content']) && $section['@attributes']['has_direct_content'];
            foreach ($section['tags'] as $i => $tag) {
                if (! $hasDirectContent && ! $i) {
                    continue;
                }
                $urls[] = $this->getUrl($section, $siteSlug, $sections, $request, $tag);
            }

            return $urls;
        }, []);

        return [
            'urls' => $urls,
        ];
    }

    public function render(
        $request,
        $siteSlug,
        $sections,
        $sectionTags,
        bool $isBlocksTemplate = false
    ) {
        $data = $this->getViewData(
            $request,
            $siteSlug,
            $sections,
            $sectionTags,
            $isBlocksTemplate
        );

        return view('Sites/Sections/sitemap', $data);
    }
}
