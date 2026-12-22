<?php

use App\Events\SectionUpdated;
use App\Sites\Sections\SiteSectionsDataService;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\File;

beforeEach(function () {
    $this->bertaRoot = sys_get_temp_dir() . '/berta_section_blocks_files_' . uniqid();
    $this->storage = $this->bertaRoot . '/storage';
    File::ensureDirectoryExists($this->storage);
    config(['app.old_berta_root' => $this->bertaRoot]);
    linkBertaEngine($this->bertaRoot);
    writeTemplate($this->bertaRoot, 'messy');

    // "news" has blocks and a subsection "events" with blocks of its own, "about" has none
    file_put_contents(
        $this->storage . '/sections.xml',
        '<?xml version="1.0" encoding="utf-8"?><sections>'
        . '<section published="1"><name><![CDATA[news]]></name><title><![CDATA[News]]></title>'
        . '<subsections><subsection published="1"><name><![CDATA[events]]></name><title><![CDATA[Events]]></title></subsection></subsections>'
        . '</section>'
        . '<section published="1"><name><![CDATA[about]]></name><title><![CDATA[About]]></title></section>'
        . '</sections>',
    );

    foreach (['news', 'about'] as $section) {
        file_put_contents($this->storage . "/blog.{$section}.xml", "<?xml version=\"1.0\" encoding=\"utf-8\"?><blog section=\"{$section}\"></blog>");
    }

    file_put_contents($this->storage . '/blocks.news.json', blocksFile('News'));
    file_put_contents($this->storage . '/blocks.news~events.json', blocksFile('Events'));

    Event::fake([SectionUpdated::class]);
});

afterEach(function () {
    File::deleteDirectory($this->bertaRoot);
});

function blocksFile(string $text): string
{
    return json_encode(['version' => 1, 'rev' => 1, 'blocks' => [['id' => 'h1', 'type' => 'core/heading', 'attrs' => ['text' => $text]]]]);
}

it('gives the blocks to a renamed section', function () {
    (new SiteSectionsDataService)->saveValueByPath('/section/0/title', 'Archive');

    expect($this->storage . '/blocks.archive.json')->toBeFile()
        ->and(file_get_contents($this->storage . '/blocks.archive.json'))->toBe(blocksFile('News'))
        ->and($this->storage . '/blocks.news.json')->not->toBeFile()
        ->and(file_get_contents($this->storage . '/blocks.archive~events.json'))->toBe(blocksFile('Events'))
        ->and($this->storage . '/blocks.news~events.json')->not->toBeFile()
        ->and(array_column((new SiteSectionsDataService)->subsectionsOf((new SiteSectionsDataService)->get('archive')), 'name'))->toBe(['events']);
});

it('leaves a renamed section without blocks without the blocks an earlier section of the new name left', function () {
    file_put_contents($this->storage . '/blocks.contact.json', blocksFile('Left behind'));

    (new SiteSectionsDataService)->saveValueByPath('/section/1/title', 'Contact');

    expect($this->storage . '/blocks.contact.json')->not->toBeFile();
});

it('keeps the blocks under the old name when the section can not be renamed', function () {
    file_put_contents($this->storage . '/blog.archive.xml', '<?xml version="1.0" encoding="utf-8"?><blog section="archive"></blog>');

    $result = (new SiteSectionsDataService)->saveValueByPath('/section/0/title', 'Archive');

    expect($result['success'])->toBeFalse()
        ->and(file_get_contents($this->storage . '/blocks.news.json'))->toBe(blocksFile('News'))
        ->and(file_get_contents($this->storage . '/blocks.news~events.json'))->toBe(blocksFile('Events'))
        ->and($this->storage . '/blocks.archive.json')->not->toBeFile()
        ->and($this->storage . '/blocks.archive~events.json')->not->toBeFile();
});

it('copies the blocks to a copy of the section', function () {
    $copy = (new SiteSectionsDataService)->cloneSection('news', 'News');

    expect($copy['name'])->toBe('clone-of-news')
        ->and(file_get_contents($this->storage . '/blocks.clone-of-news.json'))->toBe(blocksFile('News'))
        ->and(file_get_contents($this->storage . '/blocks.news.json'))->toBe(blocksFile('News'))
        ->and(file_get_contents($this->storage . '/blocks.clone-of-news~events.json'))->toBe(blocksFile('Events'))
        ->and(file_get_contents($this->storage . '/blocks.news~events.json'))->toBe(blocksFile('Events'))
        ->and(array_column($copy['subsections']['subsection'], 'name'))->toBe(['events']);
});

it('deletes the blocks of a deleted section', function () {
    (new SiteSectionsDataService)->delete('news');

    expect($this->storage . '/blocks.news.json')->not->toBeFile()
        ->and($this->storage . '/blocks.news~events.json')->not->toBeFile()
        ->and($this->storage . '/blog.news.xml')->not->toBeFile();
});

it("doesn't replace a section that has blocks with a theme's section of the same name", function () {
    $theme = $this->bertaRoot . '/theme';
    File::ensureDirectoryExists($theme);
    file_put_contents(
        $theme . '/sections.xml',
        '<?xml version="1.0" encoding="utf-8"?><sections>'
        . '<section published="1"><name><![CDATA[news]]></name><title><![CDATA[Theme news]]></title></section>'
        . '<section published="1"><name><![CDATA[about]]></name><title><![CDATA[Theme about]]></title></section>'
        . '</sections>',
    );

    foreach (['news', 'about'] as $section) {
        file_put_contents($theme . "/blog.{$section}.xml", "<?xml version=\"1.0\" encoding=\"utf-8\"?><blog section=\"{$section}\"></blog>");
    }

    $sections = new SiteSectionsDataService;
    $sections->mergeSiteSections($theme);
    $titles = array_column((new SiteSectionsDataService)->get(), 'title', 'name');

    expect($titles['news'])->toBe('News')
        ->and($titles['about'])->toBe('Theme about')
        ->and(file_get_contents($this->storage . '/blocks.news.json'))->toBe(blocksFile('News'));
});

it("doesn't replace a section that has subsections with a theme's section of the same name", function () {
    unlink($this->storage . '/blocks.news.json');
    $theme = $this->bertaRoot . '/theme';
    File::ensureDirectoryExists($theme);
    file_put_contents(
        $theme . '/sections.xml',
        '<?xml version="1.0" encoding="utf-8"?><sections><section published="1"><name><![CDATA[news]]></name><title><![CDATA[Theme news]]></title></section></sections>',
    );
    file_put_contents($theme . '/blog.news.xml', '<?xml version="1.0" encoding="utf-8"?><blog section="news"></blog>');

    (new SiteSectionsDataService)->mergeSiteSections($theme);
    $news = (new SiteSectionsDataService)->get('news');

    expect($news['title'])->toBe('News')
        ->and(array_column((new SiteSectionsDataService)->subsectionsOf($news), 'name'))->toBe(['events']);
});
