<?php

namespace App\Blocks;

/**
 * The address a block links to, as a button's: a web address, an email or phone link, or a link within the site,
 * as `/section/` or `#top`. Nothing else, as a `javascript:` link, is shown on the site.
 */
class BlockLink
{
    private const SAFE_LINK_PATTERN = '~^(https?://|mailto:|tel:|/|#)~i';

    public static function isSafe(string $link): bool
    {
        return preg_match(self::SAFE_LINK_PATTERN, $link) === 1 && preg_match('/[\x00-\x1F\x7F]/', $link) !== 1;
    }
}
