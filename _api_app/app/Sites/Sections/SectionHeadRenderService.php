<?php

namespace App\Sites\Sections;

use App\Plugins\Shop\ShopSettingsDataService;
use App\Shared\Helpers;
use App\Shared\I18n;
use Illuminate\Support\Str;

class SectionHeadRenderService
{
    protected $version;

    private static $TITLE_SEPARATOR = ' / ';

    public function __construct()
    {
        include realpath(config('app.old_berta_root') . '/engine/inc.version.php');
        $this->version = $options['version'];
    }

    /**
     * The subsection of the blocks template's section shown, named by the tag of the address
     *
     * @param  array<string, mixed>|null  $currentSection
     * @return array<string, mixed>|null
     */
    private function getSubsection(?array $currentSection, $tagSlug): ?array
    {
        if (empty($currentSection) || empty($tagSlug)) {
            return null;
        }

        foreach (SiteSectionsDataService::subsectionsOf($currentSection) as $subsection) {
            if ($subsection['name'] === $tagSlug) {
                return $subsection;
            }
        }

        return null;
    }

    /**
     * The title a subsection has in the browser: its SEO title, or the site's title text (texts/pageTitle), the
     * section's title and its own
     *
     * @param  array<string, mixed>  $siteSettings
     * @param  array<string, mixed>  $currentSection
     * @param  array<string, mixed>  $subsection
     */
    private function getSubsectionTitle(array $siteSettings, array $currentSection, array $subsection): string
    {
        if (! empty($subsection['seoTitle'])) {
            return $subsection['seoTitle'];
        }

        return implode($this::$TITLE_SEPARATOR, array_filter([
            $siteSettings['texts']['pageTitle'] ?? '',
            $currentSection['title'] ?? '',
            $subsection['title'] ?? '',
        ]));
    }

    private function getTitle($siteSettings, $currentSection, $sectionTags, $tagSlug)
    {
        $titleParts = [];
        if (! empty($currentSection['seoTitle'])) {
            $titleParts[] = $currentSection['seoTitle'];
        } else {
            if (! empty($siteSettings['texts']['pageTitle'])) {
                $titleParts[] = $siteSettings['texts']['pageTitle'];
            }
            if (! empty($currentSection['title'])) {
                $titleParts[] = $currentSection['title'];
            }
            if (! empty($tagSlug) && ! empty($currentSection) && ! empty($sectionTags)) {
                $sectionIndex = array_search(
                    $currentSection['name'],
                    array_column(
                        array_column(
                            $sectionTags['section'],
                            '@attributes'
                        ),
                        'name'
                    )
                );

                if ($sectionIndex !== false) {
                    $tagIndex = array_search(
                        $tagSlug,
                        array_column(
                            array_column(
                                $sectionTags['section'][$sectionIndex]['tag'],
                                '@attributes'
                            ),
                            'name'
                        )
                    );
                    if ($tagIndex !== false) {
                        $titleParts[] = $sectionTags['section'][$sectionIndex]['tag'][$tagIndex]['@value'];
                    }
                }
            }
        }

        return implode($this::$TITLE_SEPARATOR, $titleParts);
    }

    private function getFavicons($siteSettings, $storageService)
    {
        $sizes = config('app.favicon_sizes');
        $hostname = request()->getSchemeAndHttpHost();
        $favicons = [];

        if (! empty($siteSettings['pageLayout']['favicon'])) {
            $filename = $siteSettings['pageLayout']['favicon'];

            if (Str::endsWith($filename, '.ico')) {
                $favicons[] = [
                    'rel' => 'icon',
                    'type' => 'image/x-icon',
                    'href' => $hostname . $storageService->MEDIA_URL . '/' . $filename,
                ];
            } else {
                foreach ($sizes as $size) {
                    $favicons[] = [
                        'rel' => $size[0] === 180 ? 'apple-touch-icon' : 'icon',
                        'type' => $size[0] === 180 ? null : 'image/png',
                        'sizes' => $size[0] . 'x' . $size[1],
                        'href' => $hostname . $storageService->MEDIA_URL . '/_' . $size[0] . 'x' . $size[1] . '_' . $filename,
                    ];
                }
            }
        } else {
            foreach ($sizes as $size) {
                $favicons[] = [
                    'rel' => $size[0] === 180 ? 'apple-touch-icon' : 'icon',
                    'type' => $size[0] === 180 ? null : 'image/png',
                    'sizes' => $size[0] . 'x' . $size[1],
                    'href' => $hostname . '/_templates/_includes/images/_' . $size[0] . 'x' . $size[1] . '_logo.png',
                ];
            }
        }

        return array_map(function ($favicon) {
            return Helpers::arrayToHtmlAttributes($favicon);
        }, $favicons);
    }

    private function getStyles($siteSlug, $siteSettings, $currentSection, $siteTemplateSettings, $siteTemplatesConfig, $templateName, $currentSectionType, $isShopAvailable, $isResponsive, $isAutoResponsive, $isPreviewMode, $isEditMode)
    {
        $googleWebFonts = [];
        $cssFiles = [];
        $inlineCSS = '';
        $cacheBoost = time();

        if ($isShopAvailable) {
            $shopSettingsDS = new ShopSettingsDataService($siteSlug);
            $shopSettings = $shopSettingsDS->get();
            $siteTemplateSettings = array_merge($siteTemplateSettings, $shopSettings);
        }

        foreach ($siteTemplateSettings as $settingGroup) {
            foreach ($settingGroup as $key => $value) {
                if (Str::endsWith($key, 'googleFont') && ! empty($value)) {
                    $googleWebFonts[] = urlencode($value);
                }
            }
        }
        $googleWebFonts = array_unique($googleWebFonts);
        $googleWebFonts = implode('|', $googleWebFonts);

        if ($isEditMode) {
            $cssFiles[] = "/engine/css/backend.min.css?{$this->version}";
            $cssFiles[] = "/engine/css/editor.css.php?{$cacheBoost}&{$this->version}";
            $cssFiles[] = '/_templates/' . $siteSettings['template']['template'] . "/editor.css.php?{$cacheBoost}&{$this->version}";
        } else {
            $cssFiles[] = "/engine/css/frontend.min.css?{$this->version}";
        }

        $cssFiles[] = '/_templates/' . $siteSettings['template']['template'] . "/style.css?{$this->version}";

        $queryParams = '';
        $queryParams .= ! empty($siteSlug) ? "&site={$siteSlug}" : '';
        $queryParams .= $currentSectionType == 'portfolio' ? '&responsive=1' : '';
        $queryParams .= $isEditMode ? '&engine=1' : '';
        $queryParams .= $isPreviewMode ? '&preview=1' : '';
        $cssFiles[] = '/_templates/' . $siteSettings['template']['template'] . "/style.css.php?{$cacheBoost}&{$this->version}{$queryParams}";

        if ($templateName == 'messy') {
            if ($isResponsive || $isAutoResponsive) {
                if ($isAutoResponsive) {
                    $inlineCSS .= '@media (max-width: 767px) {';
                }

                $entryPadding = ! empty($currentSection['entryPadding']) ? $currentSection['entryPadding'] : $siteTemplatesConfig[$siteSettings['template']['template']]['sectionTypes']['default']['entryPadding'];
                $entryMaxWidth = ! empty($currentSection['entryMaxWidth']) ? $currentSection['entryMaxWidth'] : '';
                $inlineCSS .= "
                    #pageEntries .xEntry {
                        padding: {$entryPadding};
                        " .
                    ($entryMaxWidth ? "max-width: {$entryMaxWidth}" : '')
                    . '
                    }
                ';
                if ($isAutoResponsive) {
                    $inlineCSS .= '}';
                }
            }

            if ($isShopAvailable) {
                $cssFiles[] = "/_plugin_shop/css/shop.css?{$this->version}";
                $inlineCSS .= $this->getShopCSS(
                    $this->withDefaults($siteTemplateSettings['group_price_item'] ?? [], array_map(fn ($setting) => $setting['default'] ?? null, $shopSettingsDS->getRawConfig())),
                    $this->withDefaults($siteTemplateSettings['entryHeading'] ?? [], $siteTemplatesConfig[$siteSettings['template']['template']]['templateConf']['entryHeading'] ?? []),
                    $siteTemplateSettings['pageLayout'] ?? [],
                );
            }
        }

        return [
            'googleWebFonts' => $googleWebFonts,
            'cssFiles' => $cssFiles,
            'inlineCSS' => $inlineCSS,
            'customCSS' => $siteTemplateSettings['css']['customCSS'],
        ];
    }

    /**
     * The shop's styles that depend on the site's settings, following the static `shop.css`
     *
     * @param  array<string, string>  $priceItem  The shop's price settings
     * @param  array<string, string>  $entryHeading  The template's entry heading settings
     * @param  array<string, string>  $pageLayout  The template's page layout settings
     */
    private function getShopCSS(array $priceItem, array $entryHeading, array $pageLayout): string
    {
        $isResponsive = ($pageLayout['responsive'] ?? '') == 'yes';
        $isCentered = ($pageLayout['centeredContents'] ?? '') == 'yes';

        $css = $this->getCSSRule('#pageEntries .cartPrice', [
            'color' => $priceItem['priceItemFontcolor'] ?? '',
            'font-family' => $this->getFontFamily($priceItem['priceItemgoogleFont'] ?? '', $priceItem['priceItemfontFamily'] ?? ''),
            'font-size' => $priceItem['priceItemfontSize'] ?? '',
            'font-weight' => $priceItem['priceItemfontWeight'] ?? '',
            'font-style' => $priceItem['priceItemfontStyle'] ?? '',
            'font-variant' => $priceItem['priceItemfontVariant'] ?? '',
            'line-height' => $priceItem['priceItemlineHeight'] ?? '',
        ]);
        $css .= $this->getCSSRule('#shoppingCartTitle, #shoppingCartEmpty', [
            'font-family' => $this->getFontFamily($entryHeading['googleFont'] ?? '', $entryHeading['fontFamily'] ?? ''),
            'font-weight' => $entryHeading['fontWeight'] ?? '',
            'font-style' => $entryHeading['fontStyle'] ?? '',
            'font-variant' => $entryHeading['fontVariant'] ?? '',
        ]);

        if ($isResponsive) {
            $css .= '#shoppingCart { position: relative; float: right; right: inherit; margin: 0 10px 10px 10px; }';

            if ($isCentered) {
                $css .= '#shoppingCart { margin-top: 20px; }';
                $css .= '#pageEntries .addToCart div, #pageEntries .addToCart div.cartPrice, #pageEntries .addToCart button.addToCartButton { float: none; }';
            }
        }

        if ($isCentered) {
            $css .= '@media (max-width: 767px) {';
            $css .= '.bt-auto-responsive #shoppingCart { margin-top: 20px; }';
            $css .= '.bt-auto-responsive #pageEntries .addToCart div, .bt-auto-responsive #pageEntries .addToCart div.cartPrice, .bt-auto-responsive #pageEntries .addToCart button.addToCartButton { float: none; }';
            $css .= '}';
        }

        return $css;
    }

    /**
     * Settings with each empty value replaced by its default, the way the site's settings files are read
     *
     * @param  array<string, string>  $values
     * @param  array<string, mixed>  $defaults
     * @return array<string, string>
     */
    private function withDefaults(array $values, array $defaults): array
    {
        foreach ($values as $key => $value) {
            if (trim((string) $value) === '' && is_string($defaults[$key] ?? null)) {
                $values[$key] = $defaults[$key];
            }
        }

        return $values;
    }

    /**
     * A Google font's family name, or else the chosen font family
     */
    private function getFontFamily(string $googleFont, string $fontFamily): string
    {
        return trim($googleFont) !== '' ? explode(':', $googleFont)[0] : $fontFamily;
    }

    /**
     * @param  array<string, string>  $declarations  Empty values are left out
     */
    private function getCSSRule(string $selector, array $declarations): string
    {
        $declarations = array_filter(array_map('trim', $declarations), fn ($value) => $value !== '');

        if (empty($declarations)) {
            return '';
        }

        return $selector . ' { ' . implode(' ', array_map(
            fn ($property, $value) => "{$property}: {$value};",
            array_keys($declarations),
            $declarations,
        )) . ' }';
    }

    public function getSentryScript($user)
    {
        $script = '';

        if (! $user->isBertaHosting()) {
            return $script;
        }

        $sentryScriptFile = config('app.old_berta_root') . '/../../includes/sentry_template.html';

        if (file_exists($sentryScriptFile)) {
            $script = file_get_contents($sentryScriptFile);
            $script = str_replace('RELEASE_VERSION', $this->version, $script);
        }

        return $script;
    }

    private function getScripts($siteSlug, $siteSettings, $currentSection, $templateName, $isShopAvailable, $isEditMode, $user)
    {
        $scriptFiles = [];

        $bertaGlobalOptions = [
            'templateName' => $siteSettings['template']['template'],
            'environment' => $isEditMode ? 'engine' : 'site',
            'backToTopEnabled' => $siteSettings['navigation']['backToTopEnabled'],
            'slideshowAutoRewind' => $siteSettings['entryLayout']['gallerySlideshowAutoRewind'],
            'sectionType' => ! empty($currentSection['@attributes']['type']) ? $currentSection['@attributes']['type'] : 'default',
            'gridStep' => $siteSettings['pageLayout']['gridStep'],
            'galleryFullScreenBackground' => $siteSettings['entryLayout']['galleryFullScreenBackground'],
            'galleryFullScreenImageNumbers' => $siteSettings['entryLayout']['galleryFullScreenImageNumbers'],
            'paths' => [
                'engineRoot' => '/engine/',
                'engineABSRoot' => '/engine/',
                'siteABSMainRoot' => '/',
                'siteABSRoot' => '/' . (! empty($siteSlug) ? $siteSlug . '/' : ''),
                'apiRoot' => '/' . config('app.api_prefix') . '/',
                'template' => '/_templates/' . $siteSettings['template']['template'] . '/',
                'site' => $siteSlug,
            ],
            'i18n' => [
                'create new entry here' => I18n::_('create new entry here'),
                'create new entry' => I18n::_('create new entry'),
            ],
        ];

        if ($isEditMode) {
            $scriptFiles[] = "/engine/js/backend.min.js?{$this->version}";
            $scriptFiles[] = "/engine/js/ng-backend.min.js?{$this->version}";
        } else {
            $scriptFiles[] = "/engine/js/frontend.min.js?{$this->version}";
        }

        if ($templateName == 'messy') {
            $scriptFiles[] = '/_templates/' . $siteSettings['template']['template'] . "/mess.js?{$this->version}";
            $scriptFiles[] = '/_templates/' . $siteSettings['template']['template'] . "/masonry.js?{$this->version}";

            if ($isShopAvailable) {
                $scriptFiles[] = "/_plugin_shop/js/shop.js?{$this->version}";
            }
        } elseif ($templateName != 'default') {
            $scriptFiles[] = '/_templates/' . $siteSettings['template']['template'] . "/{$templateName}.js?{$this->version}";
        }

        return [
            'bertaGlobalOptions' => json_encode($bertaGlobalOptions),
            'sentryScript' => $this->getSentryScript($user),
            'scriptFiles' => $scriptFiles,
        ];
    }

    private function getViewData(
        $siteSlug,
        $sections,
        $sectionSlug,
        $tagSlug,
        $sectionTags,
        $siteSettings,
        $siteTemplateSettings,
        $siteTemplatesConfig,
        $user,
        $storageService,
        $isShopAvailable,
        $isPreviewMode,
        $isEditMode
    ) {
        $data = [];
        $currentSection = null;
        $currentSectionType = null;

        I18n::load_language($siteSettings['language']['language']);

        if (! empty($sections)) {
            $currentSectionOrder = array_search($sectionSlug, array_column($sections, 'name'));
            $currentSection = $sections[$currentSectionOrder];
            $currentSectionType = isset($currentSection['@attributes']['type']) ? $currentSection['@attributes']['type'] : null;
        }

        $templateName = explode('-', $siteSettings['template']['template'])[0];
        // Block pages always adapt to the screen width, so the blocks template has no setting for it
        $isResponsiveTemplate = $templateName == 'blocks' || (isset($siteTemplateSettings['pageLayout']['responsive']) && $siteTemplateSettings['pageLayout']['responsive'] == 'yes');
        $isResponsive = $isResponsiveTemplate || (isset($currentSectionType) && $currentSectionType == 'portfolio' && $templateName == 'messy');
        $isAutoResponsive = ! $isResponsive && isset($siteTemplateSettings['pageLayout']['autoResponsive']) && $siteTemplateSettings['pageLayout']['autoResponsive'] == 'yes';

        // A section of the blocks template has subsections in place of tags
        $currentSubsection = $templateName == 'blocks' ? $this->getSubsection($currentSection, $tagSlug) : null;

        if ($currentSubsection) {
            $data['title'] = $this->getSubsectionTitle($siteSettings, $currentSection, $currentSubsection);
            $data['description'] = match (true) {
                ! empty($currentSubsection['seoDescription']) => $currentSubsection['seoDescription'],
                ! empty($currentSection['seoDescription']) => $currentSection['seoDescription'],
                default => $siteSettings['texts']['metaDescription'],
            };
        } else {
            $data['title'] = $this->getTitle($siteSettings, $currentSection, $sectionTags, $tagSlug);
            $data['description'] = ! empty($currentSection['seoDescription']) ? $currentSection['seoDescription'] : $siteSettings['texts']['metaDescription'];
        }

        $data['author'] = $siteSettings['texts']['ownerName'];
        $data['baseUrl'] = request()->getSchemeAndHttpHost();
        $data['requestUrl'] = request()->getSchemeAndHttpHost() . request()->getBaseUrl() . request()->getPathInfo();
        $data['noindex'] = ! isset($currentSection['@attributes']['published']) || $currentSection['@attributes']['published'] == '0'
            || ($currentSubsection['@attributes']['published'] ?? '1') == '0'
            || $user->noindex;
        $data['favicons'] = $this->getFavicons($siteSettings, $storageService);
        $data['styles'] = $this->getStyles($siteSlug, $siteSettings, $currentSection, $siteTemplateSettings, $siteTemplatesConfig, $templateName, $currentSectionType, $isShopAvailable, $isResponsive, $isAutoResponsive, $isPreviewMode, $isEditMode);
        $data['scripts'] = $this->getScripts($siteSlug, $siteSettings, $currentSection, $templateName, $isShopAvailable, $isEditMode, $user);
        $data['isResponsive'] = $isResponsive;
        $data['isAutoResponsive'] = $isAutoResponsive;
        $data['googleAnalyticsId'] = $siteSettings['settings']['googleAnalyticsId'];
        $data['googleTagManagerContainerId'] = $siteSettings['settings']['googleTagManagerContainerId'];

        if (in_array('custom_javascript', $user->features)) {
            $data['googleSiteVerificationTag'] = $siteSettings['settings']['googleSiteVerification'];
        }

        return $data;
    }

    public function render(
        $siteSlug,
        $sections,
        $sectionSlug,
        $tagSlug,
        $sectionTags,
        $siteSettings,
        $siteTemplateSettings,
        $siteTemplatesConfig,
        $user,
        $storageService,
        $isShopAvailable,
        $isPreviewMode,
        $isEditMode
    ) {
        $data = $this->getViewData(
            $siteSlug,
            $sections,
            $sectionSlug,
            $tagSlug,
            $sectionTags,
            $siteSettings,
            $siteTemplateSettings,
            $siteTemplatesConfig,
            $user,
            $storageService,
            $isShopAvailable,
            $isPreviewMode,
            $isEditMode
        );

        return view('Sites/Sections/sectionHead', $data);
    }
}
