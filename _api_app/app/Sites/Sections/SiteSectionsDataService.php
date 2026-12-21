<?php

namespace App\Sites\Sections;

use App\Configuration\SiteTemplatesConfigService;
use App\Events\SectionUpdated;
use App\Shared\ConfigHelpers;
use App\Shared\Helpers;
use App\Shared\ImageHelpers;
use App\Shared\Storage;
use App\Sites\Sections\Blocks\SectionBlocksDataService;
use App\Sites\Sections\Entries\SectionEntriesDataService;
use App\Sites\Sections\Tags\SectionTagsDataService;
use App\Sites\Settings\SiteSettingsDataService;

/**
 * This class is a service that handles site section data for Berta CMS.
 * Sections are stored in `sections.xml` file for the corresponding site.
 *
 * The root site has its sections stored in `storage/sections.xml`,
 * any other site has it's sections in `storage/-sites/[site name]/sections.xml`
 *
 * @example an example of XML file:
 * ```xml
 * <?xml version="1.0" encoding="utf-8"?>
 * <sections>
 *   <section tags_behavior="invisible" published="1" entry_count="2" has_direct_content="0">
 *     <name><![CDATA[first section]]></name>
 *     <title><![CDATA[First Section]]></title>
 *     <backgroundVideoEmbed><![CDATA[https://youtu.be/video]]></backgroundVideoEmbed>
 *     <mediafolder><![CDATA[media-folder]]></mediafolder>
 *     <mediaCacheData hide_navigation="yes" caption_bg_color="235,73,73" autoplay="0" image_size="small">
 *       <file type="image" src="some-image.jpg" width="1200" height="640"><![CDATA[<p>A caption for this image</p>]]></file>
 *     </mediaCacheData>
 *   </section>
 *   <section tags_behavior="invisible" published="1" has_direct_content="0">
 *     <name><![CDATA[second section]]></name>
 *     <subsections>
 *       <subsection published="1">
 *         <name><![CDATA[prints]]></name>
 *         <title><![CDATA[Prints]]></title>
 *       </subsection>
 *     </subsections>
 *   </section>
 * </sections>
 * ```
 */
class SiteSectionsDataService extends Storage
{
    /**
     * @var array
     *            Associative array representing data structure handled by this service.
     */
    public static $JSON_SCHEMA = [
        '$schema' => 'http://json-schema.org/draft-07/schema#',
        'type' => 'array',
        'items' => [ // <section>
            'type' => 'object',
            'properties' => [
                'name' => ['type' => 'string'],
                'title' => ['type' => 'string'],
                'seoTitle' => ['type' => 'string'],
                'seoDescription' => ['type' => 'string'],
                'subsections' => [
                    '$comment' => 'The subsections of a section of the blocks template, each with blocks of its own (SectionSubsectionsDataService)',
                    'type' => 'object',
                    'properties' => [
                        'subsection' => [
                            'type' => 'array',
                            'items' => [
                                'type' => 'object',
                                'properties' => [
                                    'name' => ['type' => 'string'],
                                    'title' => ['type' => 'string'],
                                    'seoTitle' => ['type' => 'string'],
                                    'seoDescription' => ['type' => 'string'],
                                    '@attributes' => [
                                        'type' => 'object',
                                        'properties' => [
                                            'published' => ['type' => 'integer', 'enum' => [0, 1]],
                                        ],
                                    ],
                                ],
                                'required' => ['name'],
                            ],
                        ],
                    ],
                ],
                'backgroundVideoEmbed' => ['type' => 'string'],
                'mediafolder' => ['type' => 'string'],
                'mediaCacheData' => [
                    'type' => 'object',
                    'properties' => [
                        'file' => [
                            '$comment' => 'This field is a result of all <file> tags existing inside of <mediaCacheData> conversion to JSON',
                            'type' => 'array',
                            'items' => [
                                'type' => 'object',
                                'properties' => [
                                    '@value' => ['type' => 'string'],
                                    '@attributes' => [
                                        'type' => 'object',
                                        'properties' => [
                                            'type' => ['type' => 'string'],
                                            'src' => ['type' => 'string'],
                                            'width' => ['type' => 'integer'],
                                            'height' => ['type' => 'integer'],
                                        ],
                                        'required' => ['type', 'src', 'width', 'height'],
                                    ],
                                ],
                                'required' => ['@value', '@attributes'],
                            ],
                        ],
                        '@attributes' => [
                            'type' => 'object',
                            'properties' => [
                                'hide_navigation' => [
                                    'type' => 'string',
                                    'enum' => ['yes', 'no'],
                                    'format' => 'bt-select',
                                ],
                                'caption_bg_color' => ['type' => 'string'],
                                'autoplay' => [
                                    'type' => 'integer',
                                    'enum' => [0, 1],
                                ],
                                'image_size' => ['type' => 'string'],
                            ],
                        ],
                    ],
                ],
                '@attributes' => [
                    'type' => 'object',
                    'properties' => [
                        'tags_behavior' => ['type' => 'string'],
                        'type' => ['type' => 'string'],
                        'entry_count' => [
                            'type' => 'integer',
                            'minimum' => 0,
                        ],
                        'published' => [
                            'type' => 'integer',
                            'enum' => [0, 1],
                        ],
                        'has_direct_content' => [
                            'type' => 'integer',
                            'enum' => [0, 1],
                        ],
                    ],
                ],
            ],
            'required' => ['name'],
        ],
    ];

    protected static $DEFAULT_VALUES = [
        'name' => '',
        '@attributes' => [
            'tags_behavior' => 'invisible',
            'published' => 0,
            'has_direct_content' => 0,
        ],
    ];

    public $ROOT_ELEMENT = 'sections';

    private $SECTIONS = [];

    private $XML_FILE;

    private $XML_ROOT;

    private $site_name;

    private $isPreview;

    public function __construct(string $site = '', ?string $xml_root = null, bool $isPreview = false)
    {
        parent::__construct($site, $isPreview);
        $this->site_name = $site;
        $this->isPreview = $isPreview;
        $this->XML_ROOT = $xml_root ? $xml_root : $this->getSiteXmlRoot($site);
        $this->XML_FILE = $this->XML_ROOT . '/sections.xml';
    }

    /**
     * Returns all sections of site as an array
     *
     * @return array Array of sections
     */
    public function get(?string $sectionName = null)
    {
        if (! $this->SECTIONS) {
            $this->SECTIONS = $this->xmlFile2array($this->XML_FILE);

            if ($this->SECTIONS) {
                if (! isset($this->SECTIONS['section']) || ! $this->SECTIONS['section']) {
                    $this->SECTIONS['section'] = [];
                }

                $this->SECTIONS = $this->asList($this->SECTIONS['section']);

                foreach ($this->SECTIONS as $order => $section) {
                    if (isset($section['subsections'])) {
                        $this->SECTIONS[$order]['subsections'] = ['subsection' => self::subsectionsOf($section)];
                    }

                    if (isset($section['mediaCacheData']['file'])) {
                        $this->SECTIONS[$order]['mediaCacheData']['file'] = $this->asList($section['mediaCacheData']['file']);

                        if (! $this->SECTIONS[$order]['mediaCacheData']['file'][0]) {
                            $this->SECTIONS[$order]['mediaCacheData']['file'] = [];
                        }
                    }
                }
            }
        }

        if ($sectionName !== null) {
            foreach ($this->SECTIONS as $_section) {
                if ($_section['name'] === (string) $sectionName) {
                    return $_section;
                }
            }

            return null;
        }

        return $this->SECTIONS;
    }

    /**
     * Returns all site sections transformed for frontend needs
     *
     * @return array Array of sections
     */
    public function getState()
    {
        $sections = $this->get();
        foreach ($sections as $order => $section) {
            $sections[$order]['site_name'] = $this->site_name;
            $sections[$order]['order'] = $order;
        }

        return $sections;
    }

    public function create(?string $name = null, ?string $title = null)
    {
        if (! $name && $title) {
            $name = $this->getUniqueSlug($title);
        }

        $name = $name ?: 'untitled-' . uniqid();
        $sections = $this->get();

        $section_order = array_search($name, array_column($sections, 'name'));

        if ($section_order !== false) {
            return ['error_message' => 'Section "' . $name . '" already exists!'];
        }

        // Berta requires existing section file for entries
        $entries = new SectionEntriesDataService($this->SITE, $name, $title);
        $section_entries = $entries->create();

        $section = [
            '@attributes' => ['tags_behavior' => 'invisible', 'published' => 1],
            'name' => $name,
            'title' => $title ? $title : '',
        ];

        array_push($sections, $section);

        $this->array2xmlFile(['section' => $sections], $this->XML_FILE, $this->ROOT_ELEMENT);

        $section['order'] = count($sections) - 1;
        $section['site_name'] = $this->site_name;

        return $section;
    }

    public function cloneSection(?string $name = null, ?string $title = null)
    {
        $sections = $this->get();
        $title = empty($title) ? $name : $title;
        $section_order = array_search($name, array_column($sections, 'name'));

        if ($section_order === false) {
            return ['error_message' => 'Section "' . $name . '" not found!'];
        }

        // Berta requires existing section file for entries
        $entries = new SectionEntriesDataService($this->SITE, 'clone-of-' . $name, 'clone of ' . $title);
        $section_entries = $entries->create($name);

        if (isset($section_entries['error_message'])) {
            return $section_entries;
        }

        $section = $sections[$section_order];
        $section['name'] = $section_entries['name'];
        $section['title'] = $section_entries['title'];
        unset($section['positionXY']);

        if (! $this->copyBlocksFiles($section, $name, $section['name'])) {
            (new SectionEntriesDataService($this->SITE, $section['name']))->delete();

            return ['error_message' => 'Can\'t copy the blocks of the section! Check permissions and free disk space.'];
        }

        // copy mediafolder
        if (isset($section['mediafolder'])) {
            $section['mediafolder'] = $section_entries['name'] . '-background';

            if (! $this->copyFolder(
                realpath($this->MEDIA_ROOT) . '/' . $sections[$section_order]['mediafolder'],
                realpath($this->MEDIA_ROOT) . '/' . $section['mediafolder']
            )) {
                $this->delFolder(realpath($this->MEDIA_ROOT) . '/' . $section['mediafolder']);
                (new SectionEntriesDataService($this->SITE, $section_entries['name']))->delete();
                $this->deleteBlocksFiles($section, $section_entries['name']);

                return ['error_message' => 'Can\'t copy the background files of the section! Check permissions and free disk space.'];
            }
        }

        $section_order = count($sections);

        array_push($sections, $section);

        $tags = new SectionTagsDataService($this->SITE, $section['name']);
        $section_tags = $tags->populateTags();
        $allHaveTags = $section_tags['allHaveTags'];

        // update direct content property
        // @TODO redux also should know about this attribute change!
        $sections[$section_order]['@attributes']['has_direct_content'] = ! $allHaveTags ? '1' : '0';

        $this->array2xmlFile(['section' => $sections], $this->XML_FILE, $this->ROOT_ELEMENT);

        $section['order'] = count($sections) - 1;
        $section['site_name'] = $this->site_name;

        // @TODO Also return cloned entries and tags
        return $section;
    }

    /**
     * Saves a value with a given path and saves the change to XML file
     *
     * @param  string  $path  Slash delimited path to the value
     * @param  mixed  $value  Value to be saved
     * @return array Array of changed value and/or error messages
     */
    public function saveValueByPath($path, $value)
    {
        $sections['section'] = $this->get();
        $path_arr = array_slice(explode('/', $path), 1);
        $prop = $path_arr[count($path_arr) - 1];
        $order = $path_arr[1];
        $sectionName = $sections['section'][$order]['name'];
        $value = trim($value);
        $ret = [
            'site' => $this->site_name,
            'order' => $order,
            'old_name' => null,
            'path' => $path,
            'value' => $value,
            'real' => $value,
        ];

        if ($prop === 'title') {
            $old_name = $sectionName;
            $old_title = isset($sections['section'][$order]['title']) ? $sections['section'][$order]['title'] : '';
            $new_name = $this->getUniqueSlug($value, $sectionName);

            if (empty($value)) {
                $ret['value'] = $old_title;
                $ret['error_message'] = 'Section name cannot be empty!';

                return $ret;
            }

            // Compare the title when we rename it
            if ($old_name !== $new_name) {
                // Rename section name
                $this->setValueByPath(
                    $sections,
                    'section/' . $order . '/name',
                    $new_name
                );

                // Rename section background path
                if (! empty($sections['section'][$order]['mediafolder'])) {
                    $mediafolder = $new_name . '-background';
                    $old_media = realpath($this->MEDIA_ROOT) . '/' . $sections['section'][$order]['mediafolder'];
                    $new_media = realpath($this->MEDIA_ROOT) . '/' . $mediafolder;

                    // Keep pointing at the files when the folder can't be renamed, or the new name exists or another gallery refers to it
                    if (! isset($this->mediaFolderReferences()[$mediafolder])
                        && ! file_exists($new_media)
                        && (! file_exists($old_media) || @rename($old_media, $new_media))) {
                        $this->setValueByPath(
                            $sections,
                            'section/' . $order . '/mediafolder',
                            $mediafolder
                        );
                    }
                }

                // The blocks go first, as they can be moved back when the entries can't be renamed
                if (! $this->renameBlocksFiles($sections['section'][$order], $old_name, $new_name)) {
                    $ret['value'] = $old_title;
                    $ret['error_message'] = 'Can\'t rename the blocks file of the section! Check permissions.';

                    return $ret;
                }

                $entries = new SectionEntriesDataService($this->SITE, $old_name, $old_title);
                $ret = array_merge($ret, $entries->rename($new_name, $value));

                if (! $ret['success']) {
                    $this->renameBlocksFiles($sections['section'][$order], $new_name, $old_name);
                    $ret['value'] = $old_title;

                    return $ret;
                }

                $tags = new SectionTagsDataService($this->SITE, $old_name);
                $tags->renameSection($new_name);

                $sectionName = $new_name;

                $ret['old_name'] = $old_name;
                $ret['real'] = $new_name;
            } else {
                $ret['success'] = true;
            }
        }

        $this->setValueByPath(
            $sections,
            implode('/', $path_arr),
            $value
        );

        $this->array2xmlFile($sections, $this->XML_FILE, $this->ROOT_ELEMENT);
        SectionUpdated::dispatch($this->SITE, $sectionName);

        $ret['section'] = $sections['section'][$order];

        return $ret;
    }

    // Overwrite method from Storage class
    public function setValueByPath(&$sections, $path, $value)
    {
        $siteSettingsDataService = new SiteSettingsDataService($this->site_name);
        $siteSettings = $siteSettingsDataService->get();

        $siteTemplatesConfigService = new SiteTemplatesConfigService;
        $siteTemplatesConfig = $siteTemplatesConfigService->get();

        $config_path = ConfigHelpers::getSectionPathByXmlPath($path, $siteTemplatesConfig, $siteSettings, $sections);

        if ($config_path) {
            $value = ConfigHelpers::formatValue($siteTemplatesConfig, $config_path, $value);
        }

        parent::setValueByPath($sections, $path, $value);
    }

    public function unsetDemoStatus($sectionName)
    {
        $sections = $this->get();
        $sectionOrder = array_search($sectionName, array_column($sections, 'name'));
        if ($sectionOrder === false) {
            return;
        }

        $this->deleteValueByPath("/section/{$sectionOrder}/@attributes/demo");
    }

    public function deleteValueByPath($path)
    {
        $sections['section'] = $this->get();
        $path_arr = array_slice(explode('/', $path), 1);
        $section_idx = $path_arr[1];
        $this->unsetValueByPath($sections, implode('/', $path_arr));
        $this->array2xmlFile($sections, $this->XML_FILE, $this->ROOT_ELEMENT);
        $ret = [
            'site' => $this->SITE,
            'section_idx' => $section_idx,
            'path' => $path,
        ];

        return $ret;
    }

    public function delete($name)
    {
        $sections['section'] = $this->get();
        $section_idx = array_search($name, array_column($sections['section'], 'name'));

        if ($section_idx !== false) {
            // The blocks go first, so nothing is deleted when they can't be
            if (! $this->deleteBlocksFiles($sections['section'][$section_idx], $name)) {
                return [
                    'success' => false,
                    'error_message' => 'Unable to delete the blocks file of section "' . $name . '"!',
                ];
            }

            // delete all entries
            $entries = new SectionEntriesDataService($this->SITE, $name, '', $this->XML_ROOT, $this->isPreview);
            $res = $entries->delete();

            if (! $res['success']) {
                return $res;
            }

            // delete section media
            $section = $sections['section'][$section_idx];

            if (array_key_exists('mediafolder', $section) and ! empty($section['mediafolder'])
                and ! isset($this->mediaFoldersReferencedOutside($name)[$section['mediafolder']])) {
                $mediaFolder = $this->MEDIA_ROOT . '/' . $section['mediafolder'];

                if (file_exists($mediaFolder)) {
                    $dir = opendir($mediaFolder);

                    while ($fItem = readdir($dir)) {
                        if ($fItem != '.' && $fItem != '..') {
                            @unlink($mediaFolder . '/' . $fItem);
                        }
                    }

                    if (! @rmdir($mediaFolder)) {
                        return [
                            'success' => false,
                            'error_message' => 'Unable to remove folder "' . $mediaFolder . '"!',
                        ];
                    }
                }
            }

            // delete tags
            $tags = new SectionTagsDataService($this->SITE, $name, $this->XML_ROOT);
            $section_tags = $tags->delete();

            // delete section
            $section = array_splice($sections['section'], $section_idx, 1);
            $this->array2xmlFile($sections, $this->XML_FILE, $this->ROOT_ELEMENT);
            $ret = $section[0];
            $ret['site'] = $this->SITE;

            return $ret;
        }

        return ['error_message' => 'Section "' . $name . '" not found!'];
    }

    /**
     * Reorder sections and save to XML file
     *
     * @param  array  $names  Array of section names in a new order
     */
    public function order($names)
    {
        $sections['section'] = $this->get();
        $new_order = [];

        foreach ($names as $section_name) {
            $section_idx = array_search($section_name, array_column($sections['section'], 'name'));

            if ($section_idx !== false) {
                $new_order[] = $sections['section'][$section_idx];
            }
        }

        if (count($new_order) == count($sections['section'])) {
            $sections['section'] = $new_order;
            $this->array2xmlFile($sections, $this->XML_FILE, $this->ROOT_ELEMENT);
        }
    }

    public function backgroundGalleryDelete($name, $file)
    {
        $sections['section'] = $this->get();
        $section_order = array_search($name, array_column($sections['section'], 'name'));

        if ($section_order !== false) {
            $section = &$sections['section'][$section_order];

            $files = $this->asList($section['mediaCacheData']['file'] ?? []);
            $file_order = array_search(
                $file,
                array_column(
                    array_column(
                        $files,
                        '@attributes'
                    ),
                    'src'
                )
            );

            if ($file_order === false) {
                return ['error_message' => 'File "' . $file . '" not found!'];
            }

            if (! $this->isMediaFolderReferencedElsewhere((string) $section['mediafolder'], $name)) {
                $this->removeImageWithThumbnails($this->MEDIA_ROOT . '/' . $section['mediafolder'], $file);
            }

            $file = current(array_splice($files, $file_order, 1));

            $sections['section'][$section_order]['mediaCacheData']['file'] = array_filter($files, function ($f) use ($file) {
                return $f['@attributes']['src'] != $file;
            });

            $this->array2xmlFile($sections, $this->XML_FILE, $this->ROOT_ELEMENT);
            SectionUpdated::dispatch($this->SITE, $name);

            return [
                'site' => $this->SITE,
                'section' => $section['name'],
                'file' => $file['@attributes']['src'],
            ];
        }

        return ['error_message' => 'Section "' . $name . '" not found!'];
    }

    public function backgroundGalleryOrder($name, $new_files)
    {
        $sections['section'] = $this->get();
        $section_order = array_search($name, array_column($sections['section'], 'name'));

        if ($section_order !== false) {
            $section = &$sections['section'][$section_order];
            $section['mediaCacheData'] = isset($section['mediaCacheData']) ? $section['mediaCacheData'] : ['file' => []];
            $files = isset($section['mediaCacheData']['file']) ? $this->asList($section['mediaCacheData']['file']) : [];

            $reordered = [];

            foreach ($new_files as $file) {
                $file_order = array_search(
                    $file,
                    array_column(
                        array_column(
                            $files,
                            '@attributes'
                        ),
                        'src'
                    )
                );

                if ($file_order !== false) {
                    array_push($reordered, $files[$file_order]);
                }
            }

            $section['mediaCacheData']['file'] = $new_files ? $reordered : [];

            $this->array2xmlFile($sections, $this->XML_FILE, $this->ROOT_ELEMENT);
            SectionUpdated::dispatch($this->SITE, $name);

            return [
                'site' => $this->SITE,
                'section' => $name,
                'mediafolder' => $section['mediafolder'],
                'files' => $reordered,
            ];
        }

        return ['error_message' => 'Section "' . $name . '" not found!'];
    }

    public function backgroundGalleryUpload($path, $file)
    {
        $sections = $this->get();
        $section_name = explode('/', $path)[2];
        $section_order = array_search($section_name, array_column($sections, 'name'));
        $mediaRootDir = $this->getOrCreateMediaDir();
        $section = $sections[$section_order];
        $mediaDirName = isset($section['mediafolder']) ? $section['mediafolder'] : $section['name'] . '-background';
        $mediaDir = $mediaRootDir . '/' . $mediaDirName;

        if (! file_exists($mediaDir)) {
            mkdir($mediaDir, 0777, true);
        }

        $fileName = $this->getUniqueFileName($mediaDir, $file->getClientOriginalName());
        $fileSize = $file->getSize();
        $file->move($mediaDir, $fileName);

        ImageHelpers::downscaleToMaxSize($mediaDir . '/' . $fileName);

        [$width, $height] = getimagesize($mediaDir . '/' . $fileName);

        $smallThumb = ImageHelpers::getThumbnail($mediaDir . '/' . $fileName);
        [$smallThumbWidth, $smallThumbHeight] = getimagesize($smallThumb);
        $bgImage = ImageHelpers::getBackgroundImage($mediaDir . '/' . $fileName);
        [$bgImageWidth, $bgImageHeight] = getimagesize($bgImage);
        $gridImage = ImageHelpers::getGridImage($mediaDir . '/' . $fileName);
        [$gridImageWidth, $gridImageHeight] = getimagesize($gridImage);

        if (! isset($section['mediafolder'])) {
            $section['mediafolder'] = $mediaDirName;
        }

        if (! isset($section['mediaCacheData']['file'])) {
            unset($section['mediaCacheData']['@value']);
            $section['mediaCacheData']['file'] = [];
        }

        $section['mediaCacheData']['file'][] = [
            '@attributes' => [
                'type' => 'image',
                'src' => $fileName,
                'width' => $width,
                'height' => $height,
            ],
        ];

        $sections[$section_order] = $section;
        $this->array2xmlFile(['section' => $sections], $this->XML_FILE, $this->ROOT_ELEMENT);
        SectionUpdated::dispatch($this->SITE, $section['name']);

        return [
            'status' => 1,
            'hash' => md5_file($mediaDir . '/' . $fileName),
            'type' => 'image',
            'smallthumb_path' => $this->MEDIA_URL . '/' . $mediaDirName . '/' . basename($smallThumb),
            'smallthumb_width' => $smallThumbWidth,
            'smallthumb_height' => $smallThumbHeight,
            'mediafolder' => $mediaDirName,
            'path' => $this->MEDIA_URL . '/' . $mediaDirName . '/' . $fileName,
            'path_orig' => $this->MEDIA_URL . '/' . $mediaDirName . '/' . $fileName,
            'filename' => $fileName,
            'size' => $fileSize,
            'width' => $width,
            'height' => $height,
            'bg_image_width' => $bgImageWidth,
            'bg_image_height' => $bgImageHeight,
            'grid_image_width' => $gridImageWidth,
            'grid_image_height' => $gridImageHeight,
        ];
    }

    /************************************************************
     * Private methods
     ************************************************************/

    /**
     * Replaces a section's subsections and saves them
     *
     * @param  list<array<string, mixed>>  $subsections
     * @return array<string, mixed>|null The section as saved, null when the site has no section of that name
     */
    public function saveSubsections(string $name, array $subsections): ?array
    {
        $sections['section'] = $this->get();
        $order = array_search($name, array_column($sections['section'], 'name'), true);

        if ($order === false) {
            return null;
        }

        if ($subsections === []) {
            unset($sections['section'][$order]['subsections']);
        } else {
            $sections['section'][$order]['subsections'] = ['subsection' => $subsections];
        }

        $this->array2xmlFile($sections, $this->XML_FILE, $this->ROOT_ELEMENT);
        $this->SECTIONS = $sections['section'];
        SectionUpdated::dispatch($this->SITE, $name);

        return $sections['section'][$order];
    }

    /**
     * A section's subsections, in their order
     *
     * @param  array<string, mixed>  $section
     * @return list<array<string, mixed>>
     */
    public static function subsectionsOf(array $section): array
    {
        $subsections = $section['subsections']['subsection'] ?? [];

        if (! is_array($subsections)) {
            return [];
        }

        return array_values(array_filter(
            Helpers::asList($subsections),
            fn ($subsection) => is_array($subsection) && isset($subsection['name']) && $subsection['name'] !== '',
        ));
    }

    /**
     * The blocks files of a section under the given name and of each of its subsections
     *
     * @param  array<string, mixed>  $section
     * @return list<SectionBlocksDataService>
     */
    private function blocksFilesOf(array $section, string $name): array
    {
        $files = [new SectionBlocksDataService($this->SITE, $name, $this->XML_ROOT, $this->isPreview)];

        foreach (self::subsectionsOf($section) as $subsection) {
            $files[] = new SectionBlocksDataService($this->SITE, $name, $this->XML_ROOT, $this->isPreview, $subsection['name']);
        }

        return $files;
    }

    /**
     * Gives the blocks of a section and its subsections to the section's new name, all or none of them
     *
     * @param  array<string, mixed>  $section
     */
    private function renameBlocksFiles(array $section, string $oldName, string $newName): bool
    {
        $renamed = 0;

        foreach ($this->blocksFilesOf($section, $oldName) as $file) {
            if (! $file->rename($newName)) {
                foreach (array_slice($this->blocksFilesOf($section, $newName), 0, $renamed) as $renamedFile) {
                    $renamedFile->rename($oldName);
                }

                return false;
            }

            $renamed++;
        }

        return true;
    }

    /**
     * Copies the blocks of a section and its subsections to a copy of the section, all or none of them
     *
     * @param  array<string, mixed>  $section
     */
    private function copyBlocksFiles(array $section, string $name, string $copyName): bool
    {
        foreach ($this->blocksFilesOf($section, $name) as $file) {
            if (! $file->copyTo($copyName)) {
                $this->deleteBlocksFiles($section, $copyName);

                return false;
            }
        }

        return true;
    }

    /**
     * @param  array<string, mixed>  $section
     * @return bool Whether no blocks file of the section or its subsections is left
     */
    private function deleteBlocksFiles(array $section, string $name): bool
    {
        $deleted = true;

        foreach ($this->blocksFilesOf($section, $name) as $file) {
            $deleted = $file->delete() && $deleted;
        }

        return $deleted;
    }

    /**
     * A section name for the title that no other section has. $currentName is the renamed section's own name,
     * which it may keep, e.g. when only the title's case changes.
     */
    private function getUniqueSlug($title, ?string $currentName = null)
    {
        $sections['section'] = $this->get();
        $title = trim($title);

        if (strlen($title) < 1) {
            return '';
        }

        $slug = Helpers::slugify($title, '-', '\._-', true);
        $slug = $slug ?: '_';
        $names = array_values(array_diff(array_column($sections['section'], 'name'), [$currentName]));

        $notUnique = true;
        $i = 1;

        while ($notUnique) {
            if (in_array($slug, $names)) {
                $slug = preg_replace('/(^.*?)+([\-])+([0-9])+$/', '$1', $slug);
                $slug .= '-' . $i;

                $i++;
            } else {
                $notUnique = false;
            }
        }

        return $slug;
    }

    /**
     * Merge site sections from other source folder
     *
     * @param  string  $src_root  site sections source root folder
     */
    public function mergeSiteSections($src_root)
    {
        $currentSiteSections = $this->get();

        // filter and delete `demo` sections
        $currentSiteSections = array_values(array_filter($currentSiteSections, function ($section) {
            $isDemo = isset($section['@attributes']['demo']) && $section['@attributes']['demo'];
            if ($isDemo) {
                $this->delete($section['name']);
            }

            return ! $isDemo;
        }));

        $siteSectionsDS = new self('', $src_root);
        $themeSiteSections = array_reverse($siteSectionsDS->get());

        foreach ($themeSiteSections as $themeSiteSection) {
            $sectionOrder = array_search($themeSiteSection['name'], array_column($currentSiteSections, 'name'));

            // Found existing section with same name
            if ($sectionOrder !== false) {
                $hasContent = (isset($currentSiteSections[$sectionOrder]['@attributes']['entry_count']) && $currentSiteSections[$sectionOrder]['@attributes']['entry_count'] > 0)
                    || (new SectionBlocksDataService($this->SITE, $themeSiteSection['name'], $this->XML_ROOT))->hasBlocks()
                    || self::subsectionsOf($currentSiteSections[$sectionOrder]) !== [];

                // Skip merge for sections with existing content
                if ($hasContent) {
                    continue;
                }
            }

            // copy section mediafolder (background gallery)
            if (isset($themeSiteSection['mediafolder'])) {
                $this->copyFolder(
                    $src_root . '/' . $this->MEDIA_FOLDER . '/' . $themeSiteSection['mediafolder'],
                    $this->XML_ROOT . '/' . $this->MEDIA_FOLDER . '/' . $themeSiteSection['mediafolder']
                );
            }

            // Copy section entries
            copy($src_root . '/blog.' . $themeSiteSection['name'] . '.xml', $this->XML_ROOT . '/blog.' . $themeSiteSection['name'] . '.xml');

            // Copy section entry media files
            $sectionEntriesDS = new SectionEntriesDataService($this->SITE, $themeSiteSection['name'], null, $src_root);
            $sectionEntriesDS->copyMediaFiles($this->XML_ROOT);

            // Mark section as demo (section with demo data)
            $themeSiteSection['@attributes']['demo'] = 1;

            // Replace existing section with theme section
            if ($sectionOrder !== false) {
                $currentSiteSections[$sectionOrder] = $themeSiteSection;
                // Merge as new section at the beginning of section list
            } else {
                array_unshift($currentSiteSections, $themeSiteSection);
            }
        }

        $this->array2xmlFile(['section' => $currentSiteSections], $this->XML_FILE, $this->ROOT_ELEMENT);
    }
}
