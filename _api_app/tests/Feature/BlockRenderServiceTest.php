<?php

use App\Blocks\BlockRegistry;
use App\Blocks\BlockRenderService;
use App\Blocks\BlockSite;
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

function renderBlocks(array $blocks, bool $isPreview = false, ?BlockSite $site = null): string
{
    return (new BlockRenderService)->render($blocks, $site ?? new BlockSite(new Storage('', $isPreview)));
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

it('renders an image with its link', function (array $attrs, string $html) {
    writeBlockImage($this->blockMedia . '/photo.png', 40, 30);

    $rendered = renderBlocks([['id' => 'i1', 'type' => 'core/image', 'attrs' => ['src' => 'photo.png', 'alt' => 'Works', ...$attrs]]]);

    expect(preg_replace('/>\s+</', '><', trim($rendered)))->toBe($html);
})->with([
    'a link' => [['url' => '/works/'], '<figure class="bb bb-image"><a class="bb-image-link" href="/works/"><img src="/storage/media/~blocks/photo.png" alt="Works" width="40" height="30" loading="lazy"></a></figure>'],
    'in a new window' => [['url' => 'https://example.com/?a=1&b="2"', 'newWindow' => 'yes'], '<figure class="bb bb-image"><a class="bb-image-link" href="https://example.com/?a=1&amp;b=&quot;2&quot;" target="_blank" rel="noopener"><img src="/storage/media/~blocks/photo.png" alt="Works" width="40" height="30" loading="lazy"></a></figure>'],
    'no link' => [['newWindow' => 'yes'], '<figure class="bb bb-image"><img src="/storage/media/~blocks/photo.png" alt="Works" width="40" height="30" loading="lazy"></figure>'],
    'a link that is not safe' => [['url' => 'javascript:alert(1)'], '<figure class="bb bb-image"><img src="/storage/media/~blocks/photo.png" alt="Works" width="40" height="30" loading="lazy"></figure>'],
]);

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

it('renders the blocks of a group inside it, with its width', function () {
    $html = renderBlocks([
        ['id' => 'g', 'type' => 'core/group', 'attrs' => ['align' => 'full'], 'children' => [
            ['id' => 'h1', 'type' => 'core/heading', 'attrs' => ['text' => 'Inside']],
        ]],
    ]);

    expect(preg_replace('/\s+/', '', $html))->toBe(
        '<divclass="bbbb-groupbb-align-full"><h2class="bbbb-heading">Inside</h2></div>'
    );
});

it('renders a group set to a row with how it places its blocks', function (array $attrs, string $classes) {
    expect(trim(renderBlocks([['id' => 'g', 'type' => 'core/group', 'attrs' => $attrs, 'children' => []]])))
        ->toBe("<div class=\"{$classes}\"></div>");
})->with([
    'row' => [['layout' => 'row'], 'bb bb-group bb-row'],
    'row with its blocks spaced out, at the top' => [
        ['layout' => 'row', 'justify' => 'space-between', 'verticalAlignment' => 'top'],
        'bb bb-group bb-row bb-justify-space-between bb-valign-top',
    ],
    'wide row centred, at the bottom' => [
        ['align' => 'wide', 'layout' => 'row', 'justify' => 'center', 'verticalAlignment' => 'bottom'],
        'bb bb-group bb-align-wide bb-row bb-justify-center bb-valign-bottom',
    ],
    'stack, keeping the row options it had' => [['justify' => 'right', 'verticalAlignment' => 'top'], 'bb bb-group'],
    'row options a blocks file changed by hand' => [
        ['layout' => 'row', 'justify' => 'start', 'verticalAlignment' => 'middle'],
        'bb bb-group bb-row',
    ],
]);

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

dataset('video addresses', [
    'YouTube watch page' => ['https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10s', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'],
    'YouTube short link without https' => ['youtu.be/dQw4w9WgXcQ', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'],
    'YouTube Shorts on mobile' => ['https://m.youtube.com/shorts/dQw4w9WgXcQ', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'],
    'YouTube embed' => ['https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'],
    'Vimeo' => ['https://vimeo.com/76979871', 'https://player.vimeo.com/video/76979871'],
    'unlisted Vimeo' => ['https://vimeo.com/76979871/8272103f6e', 'https://player.vimeo.com/video/76979871?h=8272103f6e'],
    'Vimeo player' => ['https://player.vimeo.com/video/76979871?h=8272103f6e&autoplay=1', 'https://player.vimeo.com/video/76979871?h=8272103f6e'],
    'YouTube id too short' => ['https://youtu.be/abc', null],
    'YouTube id with a quote' => ['https://www.youtube.com/watch?v=dQw4w9WgX"Q', null],
    'other site' => ['https://example.com/watch?v=dQw4w9WgXcQ', null],
    'look-alike host' => ['https://youtube.com.example.com/watch?v=dQw4w9WgXcQ', null],
    'Vimeo channel' => ['https://vimeo.com/channels/staffpicks', null],
    'not a web address' => ['javascript:alert(1)//youtu.be/dQw4w9WgXcQ', null],
]);

it('embeds a YouTube or Vimeo video in its own player, and nothing for other addresses', function (string $url, ?string $src) {
    $html = renderBlocks([
        ['id' => 'v1', 'type' => 'core/video', 'attrs' => ['url' => $url]],
    ]);

    if ($src === null) {
        expect(trim($html))->toBe('');

        return;
    }

    expect($html)->toContain('<figure class="bb bb-video">')
        ->toContain('<iframe class="bb-video-player" src="' . htmlspecialchars($src) . '" title="Video" loading="lazy"');
})->with('video addresses');

it('renders a video with its caption as its title, and its alignment', function () {
    $html = renderBlocks([
        ['id' => 'v1', 'type' => 'core/video', 'attrs' => ['url' => 'https://vimeo.com/76979871', 'caption' => 'A "film"', 'align' => 'wide']],
    ]);

    expect($html)->toContain('<figure class="bb bb-video bb-align-wide">')
        ->toContain('title="A &quot;film&quot;"')
        ->toContain('<figcaption>A &quot;film&quot;</figcaption>');
});

it('renders a video in its aspect ratio, and in 16:9 for an unknown ratio', function (string $ratio, string $classes) {
    $html = renderBlocks([
        ['id' => 'v1', 'type' => 'core/video', 'attrs' => ['url' => 'https://vimeo.com/76979871', 'ratio' => $ratio]],
    ]);

    expect($html)->toContain("<figure class=\"{$classes}\">");
})->with([
    'vertical' => ['9-16', 'bb bb-video bb-ratio-9-16'],
    'classic' => ['4-3', 'bb bb-video bb-ratio-4-3'],
    'unknown, as in a file changed by hand' => ['16-10', 'bb bb-video'],
]);

it('plays an uploaded video with its poster, in the shape of its file, muted when it starts by itself', function (array $attrs, string $video) {
    $html = renderBlocks([
        ['id' => 'v1', 'type' => 'core/video', 'attrs' => ['src' => 'film.mp4', ...$attrs]],
    ]);

    expect($html)->toContain('<figure class="bb bb-video">')
        ->toContain($video);
})->with([
    'without options' => [[], '<video class="bb-video-player" src="/storage/media/~blocks/film.mp4" controls controlslist="nodownload" preload="metadata" playsinline></video>'],
    'its size and poster' => [['width' => 1280, 'height' => 720, 'poster' => 'still.jpg'], '<video class="bb-video-player" src="/storage/media/~blocks/film.mp4" width="1280" height="720" poster="/storage/media/~blocks/still.jpg" controls controlslist="nodownload" preload="metadata" playsinline></video>'],
    'autoplay' => [['autoplay' => 'yes'], '<video class="bb-video-player" src="/storage/media/~blocks/film.mp4" controls controlslist="nodownload" preload="metadata" playsinline muted autoplay></video>'],
    'loop' => [['loop' => 'yes'], '<video class="bb-video-player" src="/storage/media/~blocks/film.mp4" controls controlslist="nodownload" preload="metadata" playsinline loop></video>'],
    'autoplay and loop' => [['autoplay' => 'yes', 'loop' => 'yes'], '<video class="bb-video-player" src="/storage/media/~blocks/film.mp4" controls controlslist="nodownload" preload="metadata" playsinline muted autoplay loop></video>'],
    'a poster outside the block media folder, as in a file changed by hand' => [['poster' => '../still.jpg'], '<video class="bb-video-player" src="/storage/media/~blocks/film.mp4" controls controlslist="nodownload" preload="metadata" playsinline></video>'],
]);

it('plays a block\'s file rather than the video at its address, and the address once the file points outside the block media folder', function (string $src, string $figure, string $player) {
    $html = renderBlocks([
        ['id' => 'v1', 'type' => 'core/video', 'attrs' => ['src' => $src, 'url' => 'https://vimeo.com/76979871', 'ratio' => '4-3']],
    ]);

    expect($html)->toContain($figure)
        ->toContain($player)
        ->and(substr_count($html, 'class="bb-video-player"'))->toBe(1);
})->with([
    'a file' => ['film.mp4', '<figure class="bb bb-video">', '<video class="bb-video-player" src="/storage/media/~blocks/film.mp4"'],
    'a file outside the folder' => ['../film.mp4', '<figure class="bb bb-video bb-ratio-4-3">', '<iframe class="bb-video-player" src="https://player.vimeo.com/video/76979871"'],
]);

it('narrows an uploaded video taller than it is wide, as a vertical video at an address', function (int $width, int $height, string $classes) {
    $html = renderBlocks([
        ['id' => 'v1', 'type' => 'core/video', 'attrs' => ['src' => 'film.mp4', 'width' => $width, 'height' => $height]],
    ]);

    expect($html)->toContain("<figure class=\"{$classes}\">");
})->with([
    'portrait' => [720, 1280, 'bb bb-video bb-video-portrait'],
    'landscape' => [1280, 720, 'bb bb-video'],
    'square' => [720, 720, 'bb bb-video'],
]);

it('renders a gallery as a slideshow of its images and videos, with their captions, a video of a known size in its shape', function () {
    writeBlockImage($this->blockMedia . '/photo.png', 40, 30);

    $html = renderBlocks([
        ['id' => 'g1', 'type' => 'core/gallery', 'attrs' => ['autoplay' => 5, 'items' => [
            ['src' => 'photo.png', 'caption' => '<p>A <em>red</em>&nbsp;door</p>'],
            ['type' => 'video', 'src' => 'film.mp4', 'poster' => 'still.jpg', 'autoplay' => true, 'width' => 1280, 'height' => 720, 'caption' => '<p>Film</p>'],
            ['type' => 'video', 'src' => 'clip.mp4'],
        ]]],
    ]);

    expect($html)->toContain('<div class="bb bb-gallery bb-gallery-slideshow" data-autoplay="5">')
        ->toContain('<figure class="bb-gallery-item" style="--bb-gallery-ratio: 40 / 30; --bb-gallery-image-width: 40px">')
        ->toContain('<img class="bb-gallery-media" src="/storage/media/~blocks/photo.png" alt="A red door" width="40" height="30" loading="lazy">')
        ->toContain('<figcaption class="bb-gallery-caption"><p>A <em>red</em>&nbsp;door</p></figcaption>')
        ->toContain('<figure class="bb-gallery-item" style="--bb-gallery-ratio: 1280 / 720">')
        ->toContain('<video class="bb-gallery-media" src="/storage/media/~blocks/film.mp4" width="1280" height="720" poster="/storage/media/~blocks/still.jpg" controls controlslist="nodownload" preload="metadata" playsinline muted data-autoplay></video>')
        ->toContain('<figcaption class="bb-gallery-caption"><p>Film</p></figcaption>')
        ->toContain('<video class="bb-gallery-media" src="/storage/media/~blocks/clip.mp4" controls controlslist="nodownload" preload="metadata" playsinline></video>')
        ->and(substr_count($html, '<figure class="bb-gallery-item"'))->toBe(3)
        ->and(substr_count($html, '<figcaption'))->toBe(2);
});

it('gives a slideshow set to show image numbers a number linking to each slide', function () {
    $html = renderBlocks([['id' => 'g1', 'type' => 'core/gallery', 'attrs' => ['numbers' => 'yes', 'items' => [
        ['src' => 'photo.png'], ['type' => 'video', 'src' => 'film.mp4'],
    ]]]]);

    expect($html)->toContain('<figure class="bb-gallery-item" id="bb-gallery-g1-1">')
        ->toContain('<figure class="bb-gallery-item" id="bb-gallery-g1-2">')
        ->toContain('<ol class="bb-gallery-numbers">')
        ->toContain('<li><a class="bb-gallery-number" href="#bb-gallery-g1-1">1</a></li>')
        ->toContain('<li><a class="bb-gallery-number" href="#bb-gallery-g1-2">2</a></li>');
});

it('gives a gallery no image numbers unless it is a slideshow of more files set to show them', function (array $attrs, array $items) {
    $html = renderBlocks([['id' => 'g1', 'type' => 'core/gallery', 'attrs' => ['items' => $items, ...$attrs]]]);

    expect($html)->toContain('<figure class="bb-gallery-item">')
        ->not->toContain('bb-gallery-numbers');
})->with([
    'not set' => [[], [['src' => 'photo.png'], ['src' => 'door.png']]],
    'a slideshow of one file' => [['numbers' => 'yes'], [['src' => 'photo.png']]],
    'a grid' => [['layout' => 'grid', 'numbers' => 'yes'], [['src' => 'photo.png'], ['src' => 'door.png']]],
    'a stack' => [['layout' => 'stack', 'numbers' => 'yes'], [['src' => 'photo.png'], ['src' => 'door.png']]],
    'rows' => [['layout' => 'rows', 'numbers' => 'yes'], [['src' => 'photo.png'], ['src' => 'door.png']]],
    'a strip' => [['layout' => 'strip', 'numbers' => 'yes'], [['src' => 'photo.png'], ['src' => 'door.png']]],
]);

it('starts a video set to autoplay by itself, muted, in a grid, rows, a strip, a stack and a gallery of one file', function (array $attrs, array $items, string $video) {
    $html = renderBlocks([['id' => 'g1', 'type' => 'core/gallery', 'attrs' => ['items' => $items, ...$attrs]]]);

    expect($html)->toContain($video);
})->with([
    'a grid' => [['layout' => 'grid'], [['src' => 'photo.png'], ['type' => 'video', 'src' => 'film.mp4', 'autoplay' => true]], '<video class="bb-gallery-media" src="/storage/media/~blocks/film.mp4" controls controlslist="nodownload" preload="metadata" playsinline muted data-autoplay autoplay></video>'],
    'a strip' => [['layout' => 'strip'], [['src' => 'photo.png'], ['type' => 'video', 'src' => 'film.mp4', 'autoplay' => true]], '<video class="bb-gallery-media" src="/storage/media/~blocks/film.mp4" controls controlslist="nodownload" preload="metadata" playsinline muted data-autoplay autoplay></video>'],
    'rows' => [['layout' => 'rows'], [['src' => 'photo.png'], ['type' => 'video', 'src' => 'film.mp4', 'autoplay' => true]], '<video class="bb-gallery-media" src="/storage/media/~blocks/film.mp4" controls controlslist="nodownload" preload="metadata" playsinline muted data-autoplay autoplay></video>'],
    'a stack' => [['layout' => 'stack'], [['src' => 'photo.png'], ['type' => 'video', 'src' => 'film.mp4', 'autoplay' => true]], '<video class="bb-gallery-media" src="/storage/media/~blocks/film.mp4" controls controlslist="nodownload" preload="metadata" playsinline muted data-autoplay autoplay></video>'],
    'a slideshow of one video' => [[], [['type' => 'video', 'src' => 'film.mp4', 'autoplay' => true]], '<video class="bb-gallery-media" src="/storage/media/~blocks/film.mp4" controls controlslist="nodownload" preload="metadata" playsinline muted data-autoplay autoplay></video>'],
    'a slideshow of more, where its slide starts it' => [[], [['src' => 'photo.png'], ['type' => 'video', 'src' => 'film.mp4', 'autoplay' => true]], '<video class="bb-gallery-media" src="/storage/media/~blocks/film.mp4" controls controlslist="nodownload" preload="metadata" playsinline muted data-autoplay></video>'],
    'a grid video not set to autoplay' => [['layout' => 'grid'], [['type' => 'video', 'src' => 'film.mp4']], '<video class="bb-gallery-media" src="/storage/media/~blocks/film.mp4" controls controlslist="nodownload" preload="metadata" playsinline></video>'],
]);

it('renders a slideshow that stays on its slide with autoplay empty or 0', function (array $attrs) {
    $html = renderBlocks([['id' => 'g1', 'type' => 'core/gallery', 'attrs' => ['items' => [['src' => 'photo.png']], ...$attrs]]]);

    expect($html)->toContain('<div class="bb bb-gallery bb-gallery-slideshow">')
        ->not->toContain('data-autoplay');
})->with(['no autoplay' => [[]], 'autoplay 0' => [['autoplay' => 0]]]);

it('renders a gallery as a grid of its columns, rows, a strip, a stack or a slideshow, with or without captions', function (array $attrs, string $classes, string $sizes) {
    writeBlockImage($this->blockMedia . '/photo.png', 1000, 500);

    $html = renderBlocks([['id' => 'g1', 'type' => 'core/gallery', 'attrs' => ['items' => [['src' => 'photo.png']], ...$attrs]]]);

    expect($html)->toContain("<div class=\"{$classes}\">")
        ->toContain("sizes=\"{$sizes}\"");
})->with([
    'its columns' => [['layout' => 'grid', 'columns' => 4, 'columnsMobile' => 2], 'bb bb-gallery bb-gallery-grid bb-gallery-columns-4 bb-gallery-columns-mobile-2', 'auto, (max-width: 599px) 50vw, 25vw'],
    'three columns and one on small screens by default' => [['layout' => 'grid'], 'bb bb-gallery bb-gallery-grid bb-gallery-columns-3 bb-gallery-columns-mobile-1', 'auto, (max-width: 599px) 100vw, 34vw'],
    'unknown columns, as in a file changed by hand' => [['layout' => 'grid', 'columns' => 9, 'columnsMobile' => 0], 'bb bb-gallery bb-gallery-grid bb-gallery-columns-3 bb-gallery-columns-mobile-1', 'auto, (max-width: 599px) 100vw, 34vw'],
    'captions hidden' => [['layout' => 'grid', 'captions' => 'hidden'], 'bb bb-gallery bb-gallery-grid bb-gallery-columns-3 bb-gallery-columns-mobile-1 bb-gallery-captions-hidden', 'auto, (max-width: 599px) 100vw, 34vw'],
    'a slideshow, the width of the screen' => [['columns' => 4], 'bb bb-gallery bb-gallery-slideshow', 'auto, 100vw'],
    'rows, an image as wide as at their height as its row grows' => [['layout' => 'rows'], 'bb bb-gallery bb-gallery-rows bb-gallery-row-height-m', 'auto, (max-width: 960px) 100vw, 960px'],
    'small rows' => [['layout' => 'rows', 'rowHeight' => 's'], 'bb bb-gallery bb-gallery-rows bb-gallery-row-height-s', 'auto, (max-width: 640px) 100vw, 640px'],
    'large rows with a caption' => [['layout' => 'rows', 'rowHeight' => 'l', 'items' => [['src' => 'photo.png', 'caption' => '<p>Door</p>']]], 'bb bb-gallery bb-gallery-rows bb-gallery-row-height-l bb-gallery-captioned', 'auto, (max-width: 1440px) 100vw, 1440px'],
    'rows of a height they cannot have, as in a file changed by hand' => [['layout' => 'rows', 'rowHeight' => 'xl'], 'bb bb-gallery bb-gallery-rows bb-gallery-row-height-m', 'auto, (max-width: 960px) 100vw, 960px'],
    'a strip, an image as wide as at its height' => [['layout' => 'strip'], 'bb bb-gallery bb-gallery-strip bb-gallery-row-height-m', 'auto, (max-width: 480px) 100vw, 480px'],
    'a large strip' => [['layout' => 'strip', 'rowHeight' => 'l'], 'bb bb-gallery bb-gallery-strip bb-gallery-row-height-l', 'auto, (max-width: 720px) 100vw, 720px'],
    'a stack, the width of the screen' => [['layout' => 'stack', 'columns' => 4], 'bb bb-gallery bb-gallery-stack', 'auto, 100vw'],
    'a grid with a caption' => [['layout' => 'grid', 'items' => [['src' => 'photo.png', 'caption' => '<p>Door</p>']]], 'bb bb-gallery bb-gallery-grid bb-gallery-columns-3 bb-gallery-columns-mobile-1 bb-gallery-captioned', 'auto, (max-width: 599px) 100vw, 34vw'],
    'a stack with a caption' => [['layout' => 'stack', 'items' => [['src' => 'photo.png', 'caption' => '<p>Door</p>']]], 'bb bb-gallery bb-gallery-stack bb-gallery-captioned', 'auto, 100vw'],
    'a stack with its captions hidden' => [['layout' => 'stack', 'captions' => 'hidden', 'items' => [['src' => 'photo.png', 'caption' => '<p>Door</p>']]], 'bb bb-gallery bb-gallery-stack bb-gallery-captions-hidden', 'auto, 100vw'],
    'a slideshow with a caption' => [['items' => [['src' => 'photo.png', 'caption' => '<p>Door</p>']]], 'bb bb-gallery bb-gallery-slideshow', 'auto, 100vw'],
    'a slideshow with captions hidden' => [['captions' => 'hidden'], 'bb bb-gallery bb-gallery-slideshow bb-gallery-captions-hidden', 'auto, 100vw'],
    'masonry of its columns' => [['layout' => 'masonry', 'columns' => 4, 'columnsMobile' => 2], 'bb bb-gallery bb-gallery-masonry bb-gallery-columns-4 bb-gallery-columns-mobile-2', 'auto, (max-width: 599px) 50vw, 25vw'],
    'masonry, which keeps its files\' aspect ratios' => [['layout' => 'masonry', 'ratio' => '1-1', 'items' => [['src' => 'photo.png', 'caption' => '<p>Door</p>']]], 'bb bb-gallery bb-gallery-masonry bb-gallery-columns-3 bb-gallery-columns-mobile-1 bb-gallery-captioned', 'auto, (max-width: 599px) 100vw, 34vw'],
    'a grid cropping its wide image to squares, which shows it twice as wide as its cell' => [['layout' => 'grid', 'ratio' => '1-1'], 'bb bb-gallery bb-gallery-grid bb-gallery-columns-3 bb-gallery-columns-mobile-1 bb-gallery-ratio-1-1', '(max-width: 599px) 200vw, 67vw'],
    'a grid cropping its wide image to 3:4' => [['layout' => 'grid', 'ratio' => '3-4', 'columns' => 4, 'columnsMobile' => 2], 'bb bb-gallery bb-gallery-grid bb-gallery-columns-4 bb-gallery-columns-mobile-2 bb-gallery-ratio-3-4', '(max-width: 599px) 134vw, 67vw'],
    'a stack, which keeps its files\' aspect ratios' => [['layout' => 'stack', 'ratio' => '1-1'], 'bb bb-gallery bb-gallery-stack', 'auto, 100vw'],
    'an aspect ratio a grid cannot have, as in a file changed by hand' => [['layout' => 'grid', 'ratio' => '21-9'], 'bb bb-gallery bb-gallery-grid bb-gallery-columns-3 bb-gallery-columns-mobile-1', 'auto, (max-width: 599px) 100vw, 34vw'],
    'a grid cropping its wide image to 3:2' => [['layout' => 'grid', 'ratio' => '3-2'], 'bb bb-gallery bb-gallery-grid bb-gallery-columns-3 bb-gallery-columns-mobile-1 bb-gallery-ratio-3-2', '(max-width: 599px) 134vw, 45vw'],
    'a grid cropping its wide image to 16:9' => [['layout' => 'grid', 'ratio' => '16-9'], 'bb bb-gallery bb-gallery-grid bb-gallery-columns-3 bb-gallery-columns-mobile-1 bb-gallery-ratio-16-9', '(max-width: 599px) 113vw, 38vw'],
]);

it('lets an image no wider than the aspect ratio its grid crops it to take the width of its cell', function () {
    writeBlockImage($this->blockMedia . '/photo.png', 600, 1200);

    $html = renderBlocks([['id' => 'g1', 'type' => 'core/gallery', 'attrs' => ['layout' => 'grid', 'ratio' => '4-3', 'items' => [['src' => 'photo.png']]]]]);

    expect($html)->toContain('sizes="auto, (max-width: 599px) 100vw, 34vw"');
});

it('gives a gallery image smaller copies of itself to choose from, never larger than it', function (int $width, array $copies) {
    writeBlockImage($this->blockMedia . '/photo.png', $width, 1000);

    $html = renderBlocks([['id' => 'g1', 'type' => 'core/gallery', 'attrs' => ['items' => [['src' => 'photo.png']]]]]);
    $srcset = collect($copies)
        ->map(fn (array $copy) => "/storage/media/~blocks/_{$copy[0]}x{$copy[1]}_photo.png {$copy[0]}w")
        ->push("/storage/media/~blocks/photo.png {$width}w")
        ->implode(', ');

    expect($html)->toContain("srcset=\"{$srcset}\"");

    foreach ($copies as [$copyWidth, $copyHeight]) {
        expect(array_slice(getimagesize("{$this->blockMedia}/_{$copyWidth}x{$copyHeight}_photo.png"), 0, 2))->toBe([$copyWidth, $copyHeight]);
    }
})->with([
    'a large image' => [2000, [[480, 240], [960, 480], [1600, 800]]],
    'a small image' => [600, [[480, 800]]],
]);

it('gives a gallery image no copies when it is no wider than the smallest', function () {
    writeBlockImage($this->blockMedia . '/photo.png', 480, 1000);

    $html = renderBlocks([['id' => 'g1', 'type' => 'core/gallery', 'attrs' => ['items' => [['src' => 'photo.png']]]]]);

    expect($html)->not->toContain('srcset')->not->toContain('sizes')
        ->and(glob($this->blockMedia . '/_*'))->toBe([]);
});

it('links a gallery\'s images to themselves when they open in full screen', function () {
    $html = renderBlocks([
        ['id' => 'g1', 'type' => 'core/gallery', 'attrs' => ['fullscreen' => 'yes', 'items' => [['src' => 'photo.png'], ['type' => 'video', 'src' => 'film.mp4']]]],
    ]);

    expect($html)->toContain('<div class="bb bb-gallery bb-gallery-slideshow bb-gallery-fullscreen">')
        ->toContain('<a class="bb-gallery-link" href="/storage/media/~blocks/photo.png"><img class="bb-gallery-media" src="/storage/media/~blocks/photo.png"')
        ->and(substr_count($html, '<a '))->toBe(1);
});

it('leaves out gallery files whose names point outside the block media folder, and a gallery without files', function () {
    $html = renderBlocks([
        ['id' => 'g1', 'type' => 'core/gallery', 'attrs' => ['items' => [
            ['src' => '../settings.xml'], ['src' => '.htaccess'], ['type' => 'video', 'src' => 'film.mp4', 'poster' => '../still.jpg'], 'photo.png',
        ]]],
        ['id' => 'g2', 'type' => 'core/gallery', 'attrs' => ['items' => [['src' => 'sub/photo.png']]]],
        ['id' => 'g3', 'type' => 'core/gallery'],
    ]);

    expect(substr_count($html, '<figure'))->toBe(1)
        ->and($html)->toContain('src="/storage/media/~blocks/film.mp4"')
        ->not->toContain('poster')
        ->and(substr_count($html, 'bb-gallery-slideshow'))->toBe(1);
});

it('renders a separator as a line of its width', function (array $attrs, string $classes) {
    expect(trim(renderBlocks([['id' => 's1', 'type' => 'core/separator', 'attrs' => $attrs]])))->toBe("<hr class=\"{$classes}\">");
})->with([
    'content width' => [[], 'bb bb-separator'],
    'wide' => [['align' => 'wide'], 'bb bb-separator bb-align-wide'],
    'full width' => [['align' => 'full'], 'bb bb-separator bb-align-full'],
]);

/**
 * The cases the editor's tests check too (block-style.spec.ts), so the canvas shows the blocks' design options as the site
 *
 * @return array{types: array<string, array{selectors?: array<string, string>, layout?: string, gapProperty?: string, gapScale?: string}>, cases: list<array{title: string, blocks: list<array<string, mixed>>, css: string}>}
 */
function blockStyleFixtures(): array
{
    return json_decode(file_get_contents(dirname(__DIR__, 3) . '/editor/src/app/blocks/block-style.fixtures.json'), true, flags: JSON_THROW_ON_ERROR);
}

dataset('block style fixtures', function () {
    $fixtures = blockStyleFixtures();

    foreach ($fixtures['cases'] as $case) {
        yield $case['title'] => [$case['blocks'], $case['css']];
    }
});

it('renders the style sheet of the blocks\' design options as the editor does', function (array $blocks, string $css) {
    expect((new BlockRenderService)->renderStyles($blocks))->toBe($css);
})->with('block style fixtures');

it('applies the design options to the elements the block types name, and lays out blocks, as the editor does', function () {
    $types = array_filter(array_map(
        fn (array $definition) => array_intersect_key($definition, ['selectors' => true, 'layout' => true, 'gapProperty' => true, 'gapScale' => true]),
        (new BlockRegistry)->all(),
    ));
    ksort($types);

    expect($types)->toBe(blockStyleFixtures()['types']);
});

it('gives a block with design options the class its style rule names', function () {
    $html = renderBlocks([
        ['id' => 'g1', 'type' => 'core/group', 'attrs' => ['align' => 'wide'], 'style' => ['spacing' => ['padding' => ['top' => 'l']]], 'children' => [
            ['id' => 'b1', 'type' => 'core/button', 'attrs' => ['text' => 'Go'], 'style' => ['color' => ['background' => '#000000']]],
            ['id' => 'h1', 'type' => 'core/heading', 'attrs' => ['text' => 'Plain'], 'style' => ['color' => ['text' => 'not a colour']]],
        ]],
    ]);

    expect(preg_replace('/\s+/', '', $html))->toBe(
        '<divclass="bbbb-groupbb-align-widebb-s-g1"><divclass="bbbb-buttonbb-s-b1"><aclass="bb-button-link">Go</a></div><h2class="bbbb-heading">Plain</h2></div>'
    );
});

/**
 * The cases the editor's tests check too (block-menu.spec.ts), so the canvas shows the same menu as the site
 *
 * @return list<array{name: string, site: string, current: string, subsection?: string, preview: bool, navigation?: array<string, string>, sections: list<array<string, mixed>>, menu: list<array<string, mixed>>, submenu?: list<array<string, mixed>>, titleHidden?: bool, menuHidden?: bool}>
 */
function blockMenuFixtures(): array
{
    return json_decode(file_get_contents(dirname(__DIR__, 3) . '/editor/src/app/blocks/block-menu.fixtures.json'), true, flags: JSON_THROW_ON_ERROR)['cases'];
}

dataset('block menu fixtures', function () {
    foreach (blockMenuFixtures() as $case) {
        yield $case['name'] => [$case];
    }
});

it('links a menu to the sections the editor shows it with, as the navigation settings say', function (array $case) {
    $site = BlockSite::of(new Storage($case['site']), $case['site'], ['navigation' => $case['navigation'] ?? []], $case['sections'], $case['current'], $case['preview'], $case['subsection'] ?? null);

    expect($site->menu)->toBe($case['menu'])
        ->and($site->submenu)->toBe($case['submenu'] ?? [])
        ->and($site->titleHidden)->toBe($case['titleHidden'] ?? false)
        ->and($site->menuHidden)->toBe($case['menuHidden'] ?? false);
})->with('block menu fixtures');

it('renders the site title as the site heading, linked to the site\'s front', function () {
    $site = BlockSite::of(new Storage('portfolio'), 'portfolio', ['siteTexts' => ['siteHeading' => ' Anna & Bo <b> ']], [], null, false);

    expect(trim(renderBlocks([['id' => 't', 'type' => 'core/site-title']], site: $site)))
        ->toBe('<p class="bb bb-site-title"><a href="/portfolio/">Anna &amp; Bo &lt;b&gt;</a></p>');
});

it('renders nothing for the site title of a site without a heading', function () {
    $site = BlockSite::of(new Storage, '', ['siteTexts' => ['siteHeading' => '']], [], null, false);

    expect(trim(renderBlocks([['id' => 't', 'type' => 'core/site-title']], site: $site)))->toBe('');
});

it('renders a menu of the site\'s sections, the current one marked and external links in their window', function () {
    $sections = [
        ['name' => 'works', 'title' => 'Works & more', '@attributes' => ['published' => '1']],
        ['name' => 'about', 'title' => 'About', '@attributes' => ['published' => '1']],
        ['name' => 'shop', 'title' => 'Shop', 'link' => 'https://shop.example.com', '@attributes' => ['published' => '1', 'type' => 'external_link']],
        ['name' => 'blog', 'title' => 'Blog', 'link' => 'https://blog.example.com', 'target' => '_self', '@attributes' => ['published' => '1', 'type' => 'external_link']],
    ];
    $site = BlockSite::of(new Storage, '', [], $sections, 'about', false);

    $html = renderBlocks([['id' => 'm', 'type' => 'core/menu']], site: $site);

    expect($html)->toContain('<nav class="bb bb-menu bb-menu-auto" aria-label="Menu">')
        ->toContain('<li><a href="/">Works &amp; more</a></li>')
        ->toContain('<li><a href="/about/" aria-current="page">About</a></li>')
        ->toContain('<li><a href="https://shop.example.com" target="_blank" rel="noopener">Shop</a></li>')
        ->toContain('<li><a href="https://blog.example.com" target="_self">Blog</a></li>');
});

it('renders a menu with a button that opens its links, folding them when they don\'t fit unless it is set to fold always or never', function (array $attrs, string $classes) {
    $site = BlockSite::of(new Storage, '', [], [['name' => 'works', 'title' => 'Works', '@attributes' => ['published' => '1']]], 'works', false);

    $html = preg_replace('/\s+/', ' ', renderBlocks([['id' => 'header-menu', 'type' => 'core/menu', 'attrs' => $attrs]], site: $site));

    expect($html)->toContain("<nav class=\"{$classes}\" aria-label=\"Menu\">")
        ->toContain('<button class="bb-menu-button" type="button" aria-expanded="false" aria-controls="bb-menu-header-menu" aria-label="Menu">')
        ->toContain('<ul class="bb-menu-list" id="bb-menu-header-menu">');
})->with([
    'when its links don\'t fit' => [[], 'bb bb-menu bb-menu-auto'],
    'always' => [['fold' => 'always'], 'bb bb-menu bb-menu-fold-always'],
    'never' => [['fold' => 'never'], 'bb bb-menu bb-menu-fold-never'],
    'a fold a blocks file changed by hand' => [['fold' => 'sometimes'], 'bb bb-menu bb-menu-auto'],
]);

it('renders the current section\'s subsections as a row under the menu, and under the section\'s link in its panel', function () {
    $sections = [
        ['name' => 'works', 'title' => 'Works', '@attributes' => ['published' => '1'], 'subsections' => ['subsection' => [
            ['name' => 'paintings', 'title' => 'Paintings', '@attributes' => ['published' => '1']],
            ['name' => 'prints', 'title' => 'Prints & more', '@attributes' => ['published' => '1']],
        ]]],
        ['name' => 'about', 'title' => 'About', '@attributes' => ['published' => '1']],
    ];
    $site = BlockSite::of(new Storage, '', [], $sections, 'works', false, 'prints');

    $html = preg_replace('/>\s+</', '><', renderBlocks([['id' => 'm', 'type' => 'core/menu']], site: $site));
    $submenu = '<li><a href="/works/paintings/">Paintings</a></li><li><a href="/works/prints/" aria-current="page">Prints &amp; more</a></li>';

    expect($html)->toContain(
        '<ul class="bb-menu-list" id="bb-menu-m"><li><a href="/" aria-current="true">Works</a>'
        . "<ul class=\"bb-submenu-in-panel\">{$submenu}</ul></li><li><a href=\"/about/\">About</a></li></ul>"
        . "<ul class=\"bb-submenu\">{$submenu}</ul></nav>"
    );
});

it('renders no submenu for a section without subsections', function () {
    $site = BlockSite::of(new Storage, '', [], [['name' => 'works', 'title' => 'Works', '@attributes' => ['published' => '1']]], 'works', false);

    expect(renderBlocks([['id' => 'm', 'type' => 'core/menu']], site: $site))->not->toContain('submenu');
});

it('renders nothing for the site title and menu on a section the navigation settings hide them on', function () {
    $sections = [['name' => 'works', 'title' => 'Works', '@attributes' => ['published' => '1']]];
    $site = BlockSite::of(new Storage, '', [
        'siteTexts' => ['siteHeading' => 'Studio'],
        'navigation' => ['landingSectionMenuVisible' => 'no', 'landingSectionPageHeadingVisible' => 'no'],
    ], $sections, 'works', false);

    expect(trim(renderBlocks([['id' => 't', 'type' => 'core/site-title'], ['id' => 'm', 'type' => 'core/menu']], site: $site)))->toBe('');
});

it('renders nothing for the menu of a site without published sections', function () {
    $site = BlockSite::of(new Storage, '', [], [['name' => 'draft', 'title' => 'Draft', '@attributes' => ['published' => '0']]], 'draft', false);

    expect(trim(renderBlocks([['id' => 'm', 'type' => 'core/menu']], site: $site)))->toBe('');
});
