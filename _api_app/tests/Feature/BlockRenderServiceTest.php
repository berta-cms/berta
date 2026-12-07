<?php

use App\Blocks\BlockRenderService;
use App\Shared\Storage;
use Illuminate\Support\Facades\File;

beforeEach(function () {
    $this->bertaRoot = sys_get_temp_dir() . '/berta_block_render_' . uniqid();
    $this->blockMedia = $this->bertaRoot . '/storage/media/~blocks';
    File::ensureDirectoryExists($this->blockMedia);
    config(['app.old_berta_root' => $this->bertaRoot]);
});

afterEach(function () {
    File::deleteDirectory($this->bertaRoot);
});

function renderBlocks(array $blocks, bool $isPreview = false): string
{
    return (new BlockRenderService)->render($blocks, new Storage('', $isPreview));
}

function writeBlockImage(string $path, int $width, int $height): void
{
    File::ensureDirectoryExists(dirname($path));
    imagepng(imagecreatetruecolor($width, $height), $path);
}

it('renders a heading at its level', function () {
    $html = renderBlocks([
        ['id' => 'h1', 'type' => 'core/heading', 'attrs' => ['text' => 'Hello', 'level' => 3]],
    ]);

    expect($html)->toContain('<h3 class="bb bb-heading">Hello</h3>');
});

it('falls back to a second level heading when the level is not 1 to 6', function (mixed $level) {
    $html = renderBlocks([
        ['id' => 'h1', 'type' => 'core/heading', 'attrs' => ['text' => 'Hello', 'level' => $level]],
    ]);

    expect($html)->toContain('<h2 class="bb bb-heading">Hello</h2>');
})->with([7, '1 onclick="alert(1)"', null]);

it('escapes the heading text', function () {
    $html = renderBlocks([
        ['id' => 'h1', 'type' => 'core/heading', 'attrs' => ['text' => '<script>alert("xss")</script>', 'level' => 2]],
    ]);

    expect($html)->toContain('&lt;script&gt;')
        ->not->toContain('<script>');
});

it('renders the text with its paragraphs, lists and inline formatting', function () {
    $html = renderBlocks([
        ['id' => 't1', 'type' => 'core/text', 'attrs' => ['text' => '<p>Some <strong>bold</strong> text</p><ul><li>One</li></ul>']],
    ]);

    expect($html)->toContain('<div class="bb bb-text"><p>Some <strong>bold</strong> text</p><ul><li>One</li></ul></div>');
});

it('adds the alignment class only for wide and full alignment', function (string $align, string $classes) {
    $html = renderBlocks([
        ['id' => 'p1', 'type' => 'core/text', 'attrs' => ['text' => 'Text', 'align' => $align]],
    ]);

    expect($html)->toContain("<div class=\"{$classes}\">");
})->with([
    ['wide', 'bb bb-text bb-align-wide'],
    ['full', 'bb bb-text bb-align-full'],
    ['center" onclick="alert(1)', 'bb bb-text'],
]);

it('leaves out blocks of unknown types and keeps the others in order', function () {
    $html = renderBlocks([
        ['id' => 'a', 'type' => 'core/heading', 'attrs' => ['text' => 'First']],
        ['id' => 'b', 'type' => 'core/unknown'],
        ['id' => 'c', 'type' => 'core/../Sites/Sections/blocksTemplate'],
        ['id' => 'd', 'type' => 'other/heading'],
        ['id' => 'e'],
        ['id' => 'f', 'type' => 'core/text', 'attrs' => ['text' => '<p>Last</p>']],
    ]);

    expect(preg_replace('/\s+/', '', $html))->toBe('<h2class="bbbb-heading">First</h2><divclass="bbbb-text"><p>Last</p></div>');
});

it('renders an image from the block media folder with its size, alt text and caption', function () {
    writeBlockImage($this->blockMedia . '/my photo.png', 40, 30);

    $html = renderBlocks([
        ['id' => 'i1', 'type' => 'core/image', 'attrs' => ['src' => 'my photo.png', 'alt' => 'A <b>photo</b>', 'caption' => 'Taken <today>']],
    ]);

    expect($html)->toContain('<figure class="bb bb-image">')
        ->toContain('<img src="/storage/media/~blocks/my%20photo.png" alt="A &lt;b&gt;photo&lt;/b&gt;" width="40" height="30" loading="lazy">')
        ->toContain('<figcaption>Taken &lt;today&gt;</figcaption>');
});

it('takes the image size from the block when it has one', function () {
    writeBlockImage($this->blockMedia . '/photo.png', 40, 30);

    $html = renderBlocks([
        ['id' => 'i1', 'type' => 'core/image', 'attrs' => ['src' => 'photo.png', 'width' => 800, 'height' => 600]],
    ]);

    expect($html)->toContain('width="800" height="600"');
});

it('renders the image from the preview media folder in preview mode', function () {
    writeBlockImage($this->bertaRoot . '/storage/preview/media/~blocks/photo.png', 40, 30);

    $html = renderBlocks([['id' => 'i1', 'type' => 'core/image', 'attrs' => ['src' => 'photo.png']]], true);

    expect($html)->toContain('src="/storage/preview/media/~blocks/photo.png"');
});

it('leaves out an image block whose file name points outside the block media folder', function (mixed $src) {
    $html = renderBlocks([['id' => 'i1', 'type' => 'core/image', 'attrs' => ['src' => $src]]]);

    expect(trim($html))->toBe('');
})->with(['../settings.xml', 'sub/photo.png', '.htaccess', '', null]);

it('renders the blocks of each column inside the columns', function () {
    $html = renderBlocks([
        ['id' => 'c', 'type' => 'core/columns', 'children' => [
            ['id' => 'c1', 'type' => 'core/column', 'children' => [
                ['id' => 'h1', 'type' => 'core/heading', 'attrs' => ['text' => 'Left']],
                ['id' => 'p1', 'type' => 'core/text', 'attrs' => ['text' => '<p>Left text</p>']],
            ]],
            ['id' => 'c2', 'type' => 'core/column', 'children' => [
                ['id' => 'h2', 'type' => 'core/heading', 'attrs' => ['text' => 'Right']],
            ]],
        ]],
    ]);

    expect(preg_replace('/\s+/', '', $html))->toBe(
        '<divclass="bbbb-columns">'
        . '<divclass="bbbb-column"><h2class="bbbb-heading">Left</h2><divclass="bbbb-text"><p>Lefttext</p></div></div>'
        . '<divclass="bbbb-column"><h2class="bbbb-heading">Right</h2></div>'
        . '</div>'
    );
});

it('renders a button with its link', function (array $attrs, string $link) {
    $html = renderBlocks([
        ['id' => 'b1', 'type' => 'core/button', 'attrs' => ['text' => 'Contact <me>', ...$attrs]],
    ]);

    expect(trim($html))->toBe("<div class=\"bb bb-button\">\n    <a class=\"bb-button-link\"{$link}>Contact &lt;me&gt;</a>\n  </div>");
})->with([
    'a section' => [['url' => '/contact/'], ' href="/contact/"'],
    'in a new window' => [['url' => 'https://example.com/?a=1&b="2"', 'newWindow' => 'yes'], ' href="https://example.com/?a=1&amp;b=&quot;2&quot;" target="_blank" rel="noopener"'],
    'no link' => [['newWindow' => 'yes'], ''],
    'a link that is not safe' => [['url' => 'javascript:alert(1)'], ''],
]);

it('leaves out a button without text', function () {
    expect(trim(renderBlocks([['id' => 'b1', 'type' => 'core/button', 'attrs' => ['url' => '/contact/']]])))->toBe('');
});

it('renders a spacer of its size, large when it has none', function (mixed $size, string $class) {
    $html = renderBlocks([
        ['id' => 's1', 'type' => 'core/spacer', 'attrs' => $size === null ? [] : ['size' => $size]],
    ]);

    expect(trim($html))->toBe("<div class=\"bb bb-spacer {$class}\" aria-hidden=\"true\"></div>");
})->with([
    ['s', 'bb-size-s'],
    ['xl', 'bb-size-xl'],
    [null, 'bb-size-l'],
    ['huge" onclick="alert(1)', 'bb-size-l'],
]);
