<?php

use App\Sites\Sections\SitemapRenderService;
use Illuminate\Http\Request;

/**
 * The addresses the sitemap lists for a site with a front page, a section with tags, an unpublished
 * section and the shop's cart
 *
 * @return list<string>
 */
function sitemapUrls(string $site): array
{
    $sections = [
        ['name' => 'home', 'title' => 'Home', '@attributes' => ['published' => '1']],
        ['name' => 'blog', 'title' => 'Blog', '@attributes' => ['published' => '1']],
        ['name' => 'draft', 'title' => 'Draft', '@attributes' => ['published' => '0']],
        ['name' => 'cart', 'title' => 'Cart', '@attributes' => ['published' => '1', 'type' => 'shopping_cart']],
    ];
    $tags = ['section' => [[
        '@attributes' => ['name' => 'blog'],
        'tag' => [['@attributes' => ['name' => 'news']], ['@attributes' => ['name' => 'events']]],
    ]]];

    $xml = (string) (new SitemapRenderService)->render(Request::create('http://shop.test/sitemap.xml'), $site, $sections, $tags);
    preg_match_all('#<loc>(.*?)</loc>#', $xml, $matches);

    return $matches[1];
}

it('lists each page at the address the site answers, ending in a slash', function () {
    // The section's first tag is the section's own page
    expect(sitemapUrls(''))->toBe([
        'http://shop.test/',
        'http://shop.test/blog/',
        'http://shop.test/blog/events/',
    ]);
});

it('lists the pages of a multisite site under the site', function () {
    expect(sitemapUrls('second'))->toBe([
        'http://shop.test/second/',
        'http://shop.test/second/blog/',
        'http://shop.test/second/blog/events/',
    ]);
});

it('lists the addresses of the blocks template\'s sections and their published subsections, in place of tags', function () {
    $sections = [
        ['name' => 'home', 'title' => 'Home', '@attributes' => ['published' => '1'], 'subsections' => ['subsection' => [
            ['name' => 'news', 'title' => 'News', '@attributes' => ['published' => '1']],
        ]]],
        ['name' => 'works', 'title' => 'Works', '@attributes' => ['published' => '1'], 'subsections' => ['subsection' => [
            ['name' => 'prints', 'title' => 'Prints', '@attributes' => ['published' => '1']],
            ['name' => 'drafts', 'title' => 'Drafts', '@attributes' => ['published' => '0']],
            ['name' => 'untitled', 'title' => '', '@attributes' => ['published' => '1']],
        ]]],
        ['name' => 'draft', 'title' => 'Draft', '@attributes' => ['published' => '0'], 'subsections' => ['subsection' => [
            ['name' => 'hidden', 'title' => 'Hidden', '@attributes' => ['published' => '1']],
        ]]],
    ];
    $tags = ['section' => [['@attributes' => ['name' => 'works'], 'tag' => [['@attributes' => ['name' => 'old-tag']]]]]];

    $xml = (string) (new SitemapRenderService)->render(Request::create('http://site.test/sitemap.xml'), '', $sections, $tags, true);
    preg_match_all('#<loc>(.*?)</loc>#', $xml, $matches);

    expect($matches[1])->toBe([
        'http://site.test/',
        'http://site.test/home/news/',
        'http://site.test/works/',
        'http://site.test/works/prints/',
    ]);
});
