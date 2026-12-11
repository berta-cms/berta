<?php

namespace App\Sites\Sections;

use App\Shared\I18n;
use App\User\UserModel;

/**
 * The "Built with Berta.me" credit in a site's footer, in the site's language. Only a site on a paid plan can hide it,
 * with the hideBertaCopyright setting.
 */
class BertaCopyright
{
    /**
     * The credit as HTML, or an empty string when the site hides it
     *
     * @param  array<string, mixed>  $siteSettings
     */
    public static function render(array $siteSettings, UserModel $user): string
    {
        $isHidden = ($siteSettings['settings']['hideBertaCopyright'] ?? null) === 'yes';

        if ($isHidden && $user->getPlan() > 1) {
            return '';
        }

        I18n::load_language($siteSettings['language']['language']);

        return I18n::_('berta_copyright_text');
    }
}
