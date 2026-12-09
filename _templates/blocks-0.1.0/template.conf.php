<?php

/**
 * The template's section types and settings: their default values for the site engine, and their titles and
 * descriptions for the editor. `$translate` translates a title or description into the editor's language.
 *
 * Sections of this template are built from blocks. The settings are design tokens: each names in its `css` the CSS
 * custom properties on `.bb-site` it sets, and the block styles read those properties.
 *
 * @return Closure(callable(string): string, bool): array{0: array<string, mixed>, 1: array<string, mixed>, 2: array<string, mixed>}
 */
return static function (callable $translate, bool $isShopEnabled): array {
    ['fonts' => $fontOptions] = require dirname(__DIR__, 2) . '/engine/inc.font-options.php';

    $fontOptions = array_keys($fontOptions);

    // A setting's `css` names the custom properties on .bb-site that take its value: style.css.php writes them, and
    // the editor's block canvas sets them as soon as the setting changes. A font family setting and a Google font
    // setting of a group set the same property, to the Google font if there is one.
    $properties = static fn (string ...$names): array => array_map(
        static fn (string $name): array => ['selector' => '.bb-site', 'property' => $name],
        $names,
    );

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
                'css' => $properties('--bb-palette-text', '--bb-color-text'),
            ],
            'background' => [
                'format' => 'color',
                'default' => '#ffffff',
                'title' => $translate('Background color'),
                'css' => $properties('--bb-palette-background', '--bb-color-background'),
            ],
            'accent' => [
                'format' => 'color',
                'default' => '#1f5eff',
                'title' => $translate('Accent color'),
                'description' => $translate('Used for buttons and highlights.'),
                'css' => $properties('--bb-palette-accent', '--bb-color-accent'),
            ],
            'muted' => [
                'format' => 'color',
                'default' => '#6b6b6b',
                'title' => $translate('Muted color'),
                'description' => $translate('Used for captions and secondary text.'),
                'css' => $properties('--bb-palette-muted', '--bb-color-muted'),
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
                'css' => $properties('--bb-font-body'),
            ],
            'googleFont' => [
                'format' => 'text',
                'default' => '',
                'allow_blank' => true,
                'html_entities' => true,
                'title' => 'Google web fonts',
                'description' => $translate('google_font_description'),
                'css' => $properties('--bb-font-body'),
            ],
            'fontSize' => [
                'format' => 'text',
                'default' => '16px',
                'css_units' => true,
                'title' => $translate('Font size'),
                'css' => $properties('--bb-font-size', '--bb-font-size-m'),
            ],
            'lineHeight' => [
                'format' => 'text',
                'default' => '1.5',
                'title' => $translate('Line height'),
                'css' => $properties('--bb-line-height'),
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
                'css' => $properties('--bb-font-heading'),
            ],
            'googleFont' => [
                'format' => 'text',
                'default' => '',
                'allow_blank' => true,
                'html_entities' => true,
                'title' => 'Google web fonts',
                'description' => $translate('google_font_description'),
                'css' => $properties('--bb-font-heading'),
            ],
            'fontWeight' => [
                'format' => 'select',
                'values' => [
                    'normal',
                    'bold',
                ],
                'default' => 'bold',
                'title' => $translate('Font weight'),
                'css' => $properties('--bb-font-weight-heading'),
            ],
            'h1FontSize' => [
                'format' => 'text',
                'default' => '40px',
                'css_units' => true,
                'title' => $translate('Heading 1 size'),
                'css' => $properties('--bb-font-size-h1'),
            ],
            'h2FontSize' => [
                'format' => 'text',
                'default' => '32px',
                'css_units' => true,
                'title' => $translate('Heading 2 size'),
                'css' => $properties('--bb-font-size-h2'),
            ],
            'h3FontSize' => [
                'format' => 'text',
                'default' => '24px',
                'css_units' => true,
                'title' => $translate('Heading 3 size'),
                'css' => $properties('--bb-font-size-h3'),
            ],
            'h4FontSize' => [
                'format' => 'text',
                'default' => '20px',
                'css_units' => true,
                'title' => $translate('Heading 4 size'),
                'css' => $properties('--bb-font-size-h4'),
            ],
            'h5FontSize' => [
                'format' => 'text',
                'default' => '16px',
                'css_units' => true,
                'title' => $translate('Heading 5 size'),
                'css' => $properties('--bb-font-size-h5'),
            ],
            'h6FontSize' => [
                'format' => 'text',
                'default' => '14px',
                'css_units' => true,
                'title' => $translate('Heading 6 size'),
                'css' => $properties('--bb-font-size-h6'),
            ],
            'lineHeight' => [
                'format' => 'text',
                'default' => '1.2',
                'title' => $translate('Line height'),
                'css' => $properties('--bb-line-height-heading'),
            ],
        ],

        // Normal is the font size of the general font settings
        'fontSizes' => [
            '_' => [
                'title' => $translate('Font sizes'),
            ],
            'small' => [
                'format' => 'text',
                'default' => '14px',
                'css_units' => true,
                'title' => $translate('Small'),
                'css' => $properties('--bb-font-size-s'),
            ],
            'large' => [
                'format' => 'text',
                'default' => '24px',
                'css_units' => true,
                'title' => $translate('Large'),
                'css' => $properties('--bb-font-size-l'),
            ],
            'extraLarge' => [
                'format' => 'text',
                'default' => '36px',
                'css_units' => true,
                'title' => $translate('Extra large'),
                'css' => $properties('--bb-font-size-xl'),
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
                'css' => $properties('--bb-color-link'),
            ],
            'colorHover' => [
                'format' => 'color',
                'default' => '#0b3bb5',
                'title' => $translate('Link color when hovered'),
                'css' => $properties('--bb-color-link-hover'),
            ],
            'textDecoration' => [
                'format' => 'select',
                'values' => [
                    'none',
                    'underline',
                ],
                'default' => 'underline',
                'title' => $translate('Link decoration'),
                'css' => $properties('--bb-link-decoration'),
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
                'css' => $properties('--bb-space-s'),
            ],
            'medium' => [
                'format' => 'text',
                'default' => '16px',
                'css_units' => true,
                'title' => $translate('Medium'),
                'css' => $properties('--bb-space-m'),
            ],
            'large' => [
                'format' => 'text',
                'default' => '32px',
                'css_units' => true,
                'title' => $translate('Large'),
                'css' => $properties('--bb-space-l'),
            ],
            'extraLarge' => [
                'format' => 'text',
                'default' => '64px',
                'css_units' => true,
                'title' => $translate('Extra large'),
                'css' => $properties('--bb-space-xl'),
            ],
        ],

        'cornerRadius' => [
            '_' => [
                'title' => $translate('Corner radius'),
            ],
            'small' => [
                'format' => 'text',
                'default' => '4px',
                'css_units' => true,
                'title' => $translate('Small'),
                'css' => $properties('--bb-radius-s'),
            ],
            'medium' => [
                'format' => 'text',
                'default' => '8px',
                'css_units' => true,
                'title' => $translate('Medium'),
                'css' => $properties('--bb-radius-m'),
            ],
            'large' => [
                'format' => 'text',
                'default' => '16px',
                'css_units' => true,
                'title' => $translate('Large'),
                'css' => $properties('--bb-radius-l'),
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
                'css' => $properties('--bb-content-width'),
            ],
            'wideWidth' => [
                'format' => 'text',
                'default' => '1200px',
                'css_units' => true,
                'title' => $translate('Wide width'),
                'description' => $translate('Width of blocks aligned "wide".'),
                'css' => $properties('--bb-wide-width'),
            ],
            'sidePadding' => [
                'format' => 'text',
                'default' => '20px',
                'css_units' => true,
                'title' => $translate('Side padding'),
                'description' => $translate('Space between the content and the edges of the screen.'),
                'css' => $properties('--bb-side-padding'),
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
