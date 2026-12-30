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

// The design settings as the CSS custom properties their `css` names in template.conf.php: style.css reads them, so
// this file holds no layout rules. A block's design options name the palette colours: a block re-sets the colour
// properties for the blocks inside it, and the palette stays as it is.
$properties = [];

foreach ($s->settingsDefinition as $group => $settings) {
    foreach ($settings as $slug => $setting) {
        foreach ($setting['css'] ?? [] as $rule) {
            $properties[$rule['property']] = in_array($slug, ['fontFamily', 'googleFont'], true)
                ? $s->getFont($group)
                : $s->get($group, $slug);
        }
    }
}

echo ".bb-site {\n";
foreach ($properties as $property => $value) {
    echo "\t{$property}: {$value};\n";
}
echo "}\n";
