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
     * The blocks the area has until it is saved: the header is a row with the site title on the left and the menu on the
     * right, the footer has nothing
     *
     * @return list<array<string, mixed>>
     */
    public function defaultBlocks(): array
    {
        return match ($this) {
            self::Header => [
                ['id' => 'header-row', 'type' => 'core/group', 'attrs' => ['layout' => 'row', 'justify' => 'space-between'], 'children' => [
                    ['id' => 'header-site-title', 'type' => 'core/site-title'],
                    ['id' => 'header-menu', 'type' => 'core/menu'],
                ]],
            ],
            self::Footer => [],
        };
    }
}
