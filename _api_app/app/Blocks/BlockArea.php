<?php

namespace App\Blocks;

/**
 * An area of the blocks template that every page of a site shows around its section's blocks
 */
enum BlockArea: string
{
    case Header = 'header';
    case Footer = 'footer';

    /**
     * The blocks the area has until it is saved: the header shows the site title and the menu, the footer nothing
     *
     * @return list<array<string, mixed>>
     */
    public function defaultBlocks(): array
    {
        return match ($this) {
            self::Header => [
                ['id' => 'header-site-title', 'type' => 'core/site-title'],
                ['id' => 'header-menu', 'type' => 'core/menu'],
            ],
            self::Footer => [],
        };
    }
}
