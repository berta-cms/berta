<?php
include '../../engine/inc.page.php';

$s = &$berta->template->settings;

$expires = 60 * 60 * 24 * 1;	// 1 day
header('Pragma: public');
header('Cache-Control: max-age=' . $expires);
header('Expires: ' . gmdate('D, d M Y H:i:s', time() + $expires) . ' GMT');
if ($lastMod = $berta->settings->get('berta', 'lastUpdated')) {
    header('Last-Modified: ' . $lastMod);
}
header('Content-Type: text/css');

// The design settings as CSS custom properties: style.css reads them, so this file holds no layout rules.
// A block's design options name the palette colours: a block re-sets the colour properties for the blocks inside
// it, and the palette stays as it is.
$properties = [
    '--bb-palette-text' => $s->get('colors', 'text'),
    '--bb-palette-background' => $s->get('colors', 'background'),
    '--bb-palette-accent' => $s->get('colors', 'accent'),
    '--bb-palette-muted' => $s->get('colors', 'muted'),

    '--bb-color-text' => $s->get('colors', 'text'),
    '--bb-color-background' => $s->get('colors', 'background'),
    '--bb-color-accent' => $s->get('colors', 'accent'),
    '--bb-color-muted' => $s->get('colors', 'muted'),

    '--bb-font-body' => $s->getFont('generalFontSettings'),
    '--bb-font-size' => $s->get('generalFontSettings', 'fontSize'),
    '--bb-line-height' => $s->get('generalFontSettings', 'lineHeight'),

    '--bb-font-heading' => $s->getFont('headingFontSettings'),
    '--bb-font-weight-heading' => $s->get('headingFontSettings', 'fontWeight'),
    '--bb-line-height-heading' => $s->get('headingFontSettings', 'lineHeight'),

    '--bb-color-link' => $s->get('links', 'color'),
    '--bb-color-link-hover' => $s->get('links', 'colorHover'),
    '--bb-link-decoration' => $s->get('links', 'textDecoration'),

    '--bb-space-s' => $s->get('spacing', 'small'),
    '--bb-space-m' => $s->get('spacing', 'medium'),
    '--bb-space-l' => $s->get('spacing', 'large'),
    '--bb-space-xl' => $s->get('spacing', 'extraLarge'),

    '--bb-content-width' => $s->get('pageLayout', 'contentWidth'),
    '--bb-wide-width' => $s->get('pageLayout', 'wideWidth'),
    '--bb-side-padding' => $s->get('pageLayout', 'sidePadding'),
];

echo ".bb-site {\n";
foreach ($properties as $property => $value) {
    echo "\t{$property}: {$value};\n";
}
echo "}\n";
