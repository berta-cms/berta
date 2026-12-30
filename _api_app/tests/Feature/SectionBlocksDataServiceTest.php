<?php

use App\Sites\Sections\Blocks\SectionBlocksDataService;
use Illuminate\Support\Facades\File;

beforeEach(function () {
    $this->bertaRoot = sys_get_temp_dir() . '/berta_section_blocks_' . uniqid();
    $this->storage = $this->bertaRoot . '/storage';
    File::ensureDirectoryExists($this->storage . '/-sites/other/preview');
    File::ensureDirectoryExists($this->storage . '/preview');
    config(['app.old_berta_root' => $this->bertaRoot]);
});

afterEach(function () {
    File::deleteDirectory($this->bertaRoot);
});

function sectionBlocks(string $text): array
{
    return [
        'version' => 1,
        'rev' => 3,
        'blocks' => [['id' => 'h1', 'type' => 'core/heading', 'attrs' => ['text' => $text]]],
    ];
}

it('reads the blocks of a section of the main site and of a subsite', function () {
    file_put_contents($this->storage . '/blocks.about.json', json_encode(sectionBlocks('Main')));
    file_put_contents($this->storage . '/-sites/other/blocks.about.json', json_encode(sectionBlocks('Other')));

    expect((new SectionBlocksDataService('', 'about'))->get())->toBe(sectionBlocks('Main'))
        ->and((new SectionBlocksDataService('other', 'about'))->get())->toBe(sectionBlocks('Other'));
});

it('reads the preview copy of the blocks in preview mode', function () {
    file_put_contents($this->storage . '/blocks.about.json', json_encode(sectionBlocks('Published')));
    file_put_contents($this->storage . '/preview/blocks.about.json', json_encode(sectionBlocks('Preview')));

    expect((new SectionBlocksDataService('', 'about', null, true))->get())->toBe(sectionBlocks('Preview'));
});

it('returns no blocks when the section has no valid blocks file', function (?string $contents) {
    if ($contents !== null) {
        file_put_contents($this->storage . '/blocks.about.json', $contents);
    }

    expect((new SectionBlocksDataService('', 'about'))->get())->toBe(['version' => 1, 'rev' => 0, 'blocks' => []]);
})->with([
    'no file' => null,
    'broken JSON' => '{"blocks": [',
    'no block list' => '{"version": 1, "blocks": "text"}',
]);
