<?php

use App\Configuration\SiteTemplatesConfigService;
use App\Shared\Storage;
use App\Sites\Sections\BlocksTemplateRenderService;
use App\Sites\Sections\DefaultTemplateRenderService;
use App\Sites\Sections\Entries\SectionEntriesDataService;
use App\Sites\Sections\MashupTemplateRenderService;
use App\Sites\Sections\MessyTemplateRenderService;
use App\Sites\Sections\SitemapRenderService;
use App\Sites\Sections\SiteSectionsDataService;
use App\Sites\Sections\Tags\SectionTagsDataService;
use App\Sites\Sections\WhiteTemplateRenderService;
use App\Sites\Settings\SiteSettingsDataService;
use App\Sites\SitesDataService;
use App\Sites\TemplateSettings\SiteTemplateSettingsDataService;
use App\User\UserModel;
use Illuminate\Http\Request;

class BertaTemplate extends BertaBase
{
    public $name;

    public $templateName;

    public $loggedIn = false;

    public $settings;

    private $sectionName;

    private $tagName;

    private $environment;

    private $twigOutput;

    public function __construct($templateName, $generalSettingsInstance = false, $loggedIn = false)
    {
        $this->name = $templateName;
        $this->templateName = explode('-', $this->name)[0];
        $this->loggedIn = $loggedIn;
        $this->environment = ! empty(self::$options['ENVIRONMENT']) ? self::$options['ENVIRONMENT'] : 'site';

        $this->load($this->name, $generalSettingsInstance);
    }

    public function load($templateName, $generalSettingsInstance = false)
    {
        // set default template as messy
        if (! $templateName) {
            foreach ($this->getAllTemplates() as $tpl) {
                [$template_all] = explode('-', $tpl);
                if ($template_all == 'messy') {
                    $templateName = $tpl;
                    break;
                } else {
                    $templateName = 'default';
                }
            }
            // Remember the default template, once there is a storage folder to keep it in.
            // Until then the setup wizard reports the missing folder.
            if (is_writable(self::$options['XML_ROOT'])) {
                $settings = new Settings(false);
                $settings->update('template', 'template', ['value' => $templateName]);
                $settings->save();
            }
        }

        $this->name = $templateName;

        $tPath = self::$options['TEMPLATES_FULL_SERVER_PATH'] . $this->name;
        if (! file_exists($tPath)) {
            $template = explode('-', $this->name);
            $template = $template[0];

            // try to get same template with different version if not exists
            foreach ($this->getAllTemplates() as $tpl) {
                [$template_all] = explode('-', $tpl);
                if ($template_all == $template) {
                    $this->name = $tpl;
                    break;
                    // default template = messy
                } else {
                    $this->name = 'default';
                }
            }
            $tPath = self::$options['TEMPLATES_FULL_SERVER_PATH'] . $this->name;
        }

        if (file_exists($tPath) && file_exists($tPath . '/template.conf.php')) {
            [, $settingsDefinition] = (include $tPath . '/template.conf.php')(bertaUntranslated(...), ! empty($GLOBALS['shopEnabled']));

            $this->settings = new Settings($settingsDefinition, $generalSettingsInstance, $this->name);

            return true;
        }

        return false;
    }

    public function addContent($sectionName, $tagName)
    {
        global $shopEnabled;

        $this->sectionName = $sectionName;
        $this->tagName = $tagName;

        $isShopAvailable = isset($shopEnabled) && $shopEnabled;

        $isEditMode = $this->environment == 'engine';
        $isPreviewMode = ! empty(self::$options['PREVIEW_FOLDER']);
        $request = Request::capture();
        $siteSlug = self::$options['MULTISITE'];

        $sectionsDS = new SiteSectionsDataService($siteSlug, self::$options['XML_ROOT']);
        $siteSections = $sectionsDS->getState();

        $sectionTagsDS = new SectionTagsDataService($siteSlug);
        $tags = $sectionTagsDS->get();

        if ($this->sectionName == 'sitemap.xml') {
            header('Content-type: text/xml; charset=utf-8');
            $sitemapRS = new SitemapRenderService;
            $this->twigOutput = $sitemapRS->render(
                $request,
                $siteSlug,
                $siteSections,
                $tags,
                $this->templateName == 'blocks'
            );

            return;
        }

        $sectionSlug = $this->sectionName;
        $tagSlug = $this->tagName;

        $sitesDataService = new SitesDataService;
        $sites = $sitesDataService->get();

        $siteSettingsDS = new SiteSettingsDataService($siteSlug, self::$options['XML_ROOT']);
        $siteSettings = $siteSettingsDS->getState();

        $siteTemplateSettingsDS = new SiteTemplateSettingsDataService($siteSlug, $siteSettings['template']['template'], self::$options['XML_ROOT']);
        $siteTemplateSettings = $siteTemplateSettingsDS->getState();

        $siteTemplatesConfigService = new SiteTemplatesConfigService;
        $siteTemplatesConfig = $siteTemplatesConfigService->getDefaults();

        $user = new UserModel;

        $storageService = new Storage($siteSlug, $isPreviewMode);

        $sectionEntriesDS = new SectionEntriesDataService($siteSlug, $sectionSlug, '', self::$options['XML_ROOT']);
        $entries = $sectionEntriesDS->getByTag($tagSlug, $isEditMode);

        switch ($this->templateName) {
            case 'white':
                $templateRenderService = new WhiteTemplateRenderService;
                break;

            case 'default':
                $templateRenderService = new DefaultTemplateRenderService;
                break;

            case 'mashup':
                $templateRenderService = new MashupTemplateRenderService;
                break;

            case 'blocks':
                $templateRenderService = new BlocksTemplateRenderService;
                break;

            default:
                // Messy
                $templateRenderService = new MessyTemplateRenderService;
                break;
        }

        $this->twigOutput = $templateRenderService->render(
            $request,
            $sites,
            $siteSlug,
            $siteSections,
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
        );
    }

    public function output()
    {
        return $this->twigOutput;
    }

    public static function getAllTemplates()
    {
        $returnArr = [];
        $d = dir(self::$options['TEMPLATES_ROOT']);
        while (false !== ($entry = $d->read())) {
            if ($entry != '.' && $entry != '..' && substr($entry, 0, 1) != '_' && is_dir(self::$options['TEMPLATES_ROOT'] . $entry)) {
                $returnArr[] = $entry;
            }
        }
        $d->close();

        return $returnArr;
    }
}
