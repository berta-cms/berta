<?php

/**
 * The template's section types and settings: their default values for the site engine, and their titles and
 * descriptions for the editor. `$translate` translates a title or description into the editor's language.
 *
 * Sections of this template are built from blocks. The settings are design tokens: style.css.php turns them into
 * CSS custom properties on `.bb-site`, and the block styles read those properties.
 *
 * @return Closure(callable(string): string, bool): array{0: array<string, mixed>, 1: array<string, mixed>, 2: array<string, mixed>}
 */
return static function (callable $translate, bool $isShopEnabled): array {
    ['fonts' => $fontOptions] = require dirname(__DIR__, 2) . '/engine/inc.font-options.php';

    $fontOptions = array_keys($fontOptions);

    // Section types that list entries (grid, portfolio) are left out: a section of this template holds blocks instead
    $sectionTypes = [
        'default' => [
            'title' => 'Default',
        ],
        'external_link' => [
            'title' => 'External link',
            'params' => [
                'link' => [
                    'format' => 'url',
                    'default' => '',
                    'allow_blank' => true,
                    'link' => true,
                ],
                'target' => [
                    'format' => 'select',
                    'values' => [
                        '_self' => 'Same window',
                        '_blank' => 'New window',
                    ],
                    'default' => '_blank',
                ],
            ],
        ],
    ];

    $templateConf = [
        'colors' => [
            '_' => [
                'title' => $translate('Colors'),
            ],
            'text' => [
                'format' => 'color',
                'default' => '#222222',
                'title' => $translate('Text color'),
            ],
            'background' => [
                'format' => 'color',
                'default' => '#ffffff',
                'title' => $translate('Background color'),
            ],
            'accent' => [
                'format' => 'color',
                'default' => '#1f5eff',
                'title' => $translate('Accent color'),
                'description' => $translate('Used for buttons and highlights.'),
            ],
            'muted' => [
                'format' => 'color',
                'default' => '#6b6b6b',
                'title' => $translate('Muted color'),
                'description' => $translate('Used for captions and secondary text.'),
            ],
        ],

        'generalFontSettings' => [
            '_' => [
                'title' => $translate('General font settings'),
            ],
            'fontFamily' => [
                'format' => 'fontselect',
                'values' => $fontOptions,
                'default' => 'Helvetica, Arial, sans-serif',
                'title' => $translate('Font face'),
            ],
            'googleFont' => [
                'format' => 'text',
                'default' => '',
                'allow_blank' => true,
                'html_entities' => true,
                'title' => 'Google web fonts',
                'description' => $translate('google_font_description'),
            ],
            'fontSize' => [
                'format' => 'text',
                'default' => '16px',
                'css_units' => true,
                'title' => $translate('Font size'),
            ],
            'lineHeight' => [
                'format' => 'text',
                'default' => '1.5',
                'title' => $translate('Line height'),
            ],
        ],

        'headingFontSettings' => [
            '_' => [
                'title' => $translate('Heading font settings'),
            ],
            'fontFamily' => [
                'format' => 'fontselect',
                'values' => $fontOptions,
                'default' => 'Helvetica, Arial, sans-serif',
                'title' => $translate('Font face'),
            ],
            'googleFont' => [
                'format' => 'text',
                'default' => '',
                'allow_blank' => true,
                'html_entities' => true,
                'title' => 'Google web fonts',
                'description' => $translate('google_font_description'),
            ],
            'fontWeight' => [
                'format' => 'select',
                'values' => [
                    'normal',
                    'bold',
                ],
                'default' => 'bold',
                'title' => $translate('Font weight'),
            ],
            'lineHeight' => [
                'format' => 'text',
                'default' => '1.2',
                'title' => $translate('Line height'),
            ],
        ],

        'links' => [
            '_' => [
                'title' => $translate('Hyperlinks'),
            ],
            'color' => [
                'format' => 'color',
                'default' => '#1f5eff',
                'title' => $translate('Link color'),
            ],
            'colorHover' => [
                'format' => 'color',
                'default' => '#0b3bb5',
                'title' => $translate('Link color when hovered'),
            ],
            'textDecoration' => [
                'format' => 'select',
                'values' => [
                    'none',
                    'underline',
                ],
                'default' => 'underline',
                'title' => $translate('Link decoration'),
            ],
        ],

        'spacing' => [
            '_' => [
                'title' => $translate('Spacing'),
            ],
            'small' => [
                'format' => 'text',
                'default' => '8px',
                'css_units' => true,
                'title' => $translate('Small'),
            ],
            'medium' => [
                'format' => 'text',
                'default' => '16px',
                'css_units' => true,
                'title' => $translate('Medium'),
            ],
            'large' => [
                'format' => 'text',
                'default' => '32px',
                'css_units' => true,
                'title' => $translate('Large'),
            ],
            'extraLarge' => [
                'format' => 'text',
                'default' => '64px',
                'css_units' => true,
                'title' => $translate('Extra large'),
            ],
        ],

        'pageLayout' => [
            '_' => [
                'title' => $translate('Page layout'),
            ],
            'contentWidth' => [
                'format' => 'text',
                'default' => '720px',
                'css_units' => true,
                'title' => $translate('Content width'),
                'description' => $translate('Width of text and other blocks.'),
            ],
            'wideWidth' => [
                'format' => 'text',
                'default' => '1200px',
                'css_units' => true,
                'title' => $translate('Wide width'),
                'description' => $translate('Width of blocks aligned "wide".'),
            ],
            'sidePadding' => [
                'format' => 'text',
                'default' => '20px',
                'css_units' => true,
                'title' => $translate('Side padding'),
                'description' => $translate('Space between the content and the edges of the screen.'),
            ],
        ],

        'css' => [
            '_' => [
                'title' => $translate('Custom CSS'),
            ],
            'customCSS' => [
                'format' => 'longtext',
                'allow_blank' => true,
                'default' => '',
                'html_entities' => true,
                'title' => $translate('Custom CSS'),
                'description' => $translate('custom_css_description'),
            ],
        ],

        'settings' => [
            '_' => [
                'title' => $translate('Other settings'),
            ],
            'resetTemplate' => [
                'format' => 'action',
                'default' => 'resetTemplate',
                'title' => $translate('Reset design'),
                'description' => $translate('Reset design to default values.'),
            ],
        ],
    ];

    $translations = [
        'sectionTypes' => [
            'type' => $translate('section_type'),
            'type_tip' => $translate('section_type_tip'),
        ],
    ];

    return [$sectionTypes, $templateConf, $translations];
};
