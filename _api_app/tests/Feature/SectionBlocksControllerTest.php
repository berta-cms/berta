<?php

use App\Blocks\BlockDocumentValidator;
use App\Http\Middleware\Authenticate;
use App\Http\Middleware\SetupMiddleware;
use App\Models\User;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Route;

use function Pest\Laravel\actingAs;
use function Pest\Laravel\getJson;
use function Pest\Laravel\putJson;
use function Pest\Laravel\withoutMiddleware;

beforeEach(function () {
    $this->bertaRoot = sys_get_temp_dir() . '/berta_section_blocks_api_' . uniqid();
    $this->storage = $this->bertaRoot . '/storage';
    File::ensureDirectoryExists($this->storage . '/-sites/other');
    config(['app.old_berta_root' => $this->bertaRoot]);

    $sectionsXml = '<?xml version="1.0" encoding="utf-8"?><sections><section><name><![CDATA[works]]></name></section></sections>';
    file_put_contents($this->storage . '/sections.xml', $sectionsXml);
    file_put_contents($this->storage . '/-sites/other/sections.xml', $sectionsXml);

    // SetupMiddleware reconciles the real .env file on every request.
    withoutMiddleware(SetupMiddleware::class);
});

afterEach(function () {
    File::deleteDirectory($this->bertaRoot);
});

function worksBlocks(string $text): array
{
    return [
        'version' => 1,
        'rev' => 2,
        'blocks' => [['id' => 'h1', 'type' => 'core/heading', 'attrs' => ['text' => $text, 'level' => 1]]],
    ];
}

// A real unauthenticated request can't run here: the guard's failure path
// logs out through the legacy engine, which isn't present in the temp root.
it('requires authentication', function () {
    $middleware = Route::getRoutes()->getByName('section_blocks')->gatherMiddleware();

    expect($middleware)->toContain(Authenticate::class);
});

it('returns the blocks of a section of the main site and of a subsite', function () {
    file_put_contents($this->storage . '/blocks.works.json', json_encode(worksBlocks('Main')));
    file_put_contents($this->storage . '/-sites/other/blocks.works.json', json_encode(worksBlocks('Other')));
    actingAs(new User);

    getJson(route('section_blocks', ['site' => '', 'section' => 'works']))
        ->assertOk()
        ->assertExactJson(worksBlocks('Main'));

    getJson(route('section_blocks', ['site' => 'other', 'section' => 'works']))
        ->assertOk()
        ->assertExactJson(worksBlocks('Other'));
});

it('returns no blocks for a section without a blocks file', function () {
    actingAs(new User);

    getJson(route('section_blocks', ['site' => '', 'section' => 'works']))
        ->assertOk()
        ->assertExactJson(['version' => 1, 'rev' => 0, 'blocks' => []]);
});

it('returns 404 for a name that is not a section of the site', function (string $section) {
    file_put_contents($this->storage . '/blocks.missing.json', json_encode(worksBlocks('Not a section')));
    actingAs(new User);

    getJson(route('section_blocks', ['site' => '', 'section' => $section]))->assertNotFound();
})->with(['missing', '../-sites/other/blocks.works']);

it('returns 422 without a section', function () {
    actingAs(new User);

    getJson(route('section_blocks', ['site' => '']))
        ->assertUnprocessable()
        ->assertJsonValidationErrors('section');
});

function savedBlocks(string $site, string $section): array
{
    $file = config('app.old_berta_root') . '/storage' . ($site === '' ? '' : "/-sites/{$site}") . "/blocks.{$section}.json";

    return json_decode(file_get_contents($file), true);
}

function columnsBlock(array $children): array
{
    return ['id' => 'cols', 'type' => 'core/columns', 'children' => [['id' => 'col', 'type' => 'core/column', 'children' => $children]]];
}

it('requires authentication to save blocks', function () {
    $middleware = Route::getRoutes()->match(request()->create(route('section_blocks'), 'PUT'))->gatherMiddleware();

    expect($middleware)->toContain(Authenticate::class);
});

it('saves the blocks of a section of the main site and of a subsite, one revision on', function () {
    file_put_contents($this->storage . '/blocks.works.json', json_encode(worksBlocks('Before')));
    $blocks = [
        ['id' => 'h1', 'type' => 'core/heading', 'attrs' => ['text' => 'Hello', 'level' => 1]],
        columnsBlock([['id' => 't1', 'type' => 'core/text', 'attrs' => ['text' => '<p>In a <strong>column</strong></p>']]]),
    ];
    $saved = ['version' => 1, 'rev' => 3, 'blocks' => $blocks];
    actingAs(new User);

    putJson(route('section_blocks'), ['site' => '', 'section' => 'works', 'blocks' => $blocks])
        ->assertOk()
        ->assertExactJson($saved);
    putJson(route('section_blocks'), ['site' => 'other', 'section' => 'works', 'blocks' => []])
        ->assertOk()
        ->assertExactJson(['version' => 1, 'rev' => 1, 'blocks' => []]);

    expect(savedBlocks('', 'works'))->toBe($saved)
        ->and(savedBlocks('other', 'works'))->toBe(['version' => 1, 'rev' => 1, 'blocks' => []])
        ->and(glob($this->storage . '/blocks.works.*.json'))->toBe([]);
});

it('keeps only the HTML a text block can have', function () {
    $text = '<h2>Title</h2><p>Hi <script>alert(1)</script><span>gone</span><em>kept</em><br>'
        . '<a href="javascript:alert(1)">bad</a> <a href="/works/" target="_blank" rel="noopener" onclick="x">good</a></p>'
        . '<ul><li><p>item</p></li></ul>';
    actingAs(new User);

    putJson(route('section_blocks'), ['site' => '', 'section' => 'works', 'blocks' => [
        ['id' => 't1', 'type' => 'core/text', 'attrs' => ['text' => $text]],
    ]])->assertOk();

    expect(savedBlocks('', 'works')['blocks'][0]['attrs']['text'])->toBe(
        '<h2>Title</h2><p>Hi <em>kept</em><br /><a>bad</a> <a href="/works/" target="_blank" rel="noopener">good</a></p>'
        . '<ul><li><p>item</p></li></ul>'
    );
});

it('saves buttons and images with a web, email, phone or site link, spacers, videos at an address and uploaded, separators, site titles and menus, also in columns', function () {
    $blocks = [
        ['id' => 'b1', 'type' => 'core/button', 'attrs' => ['text' => 'Web', 'url' => 'HTTPS://example.com', 'newWindow' => 'yes']],
        ['id' => 'i1', 'type' => 'core/image', 'attrs' => ['src' => 'photo.jpg', 'alt' => 'Works', 'url' => '/works/', 'newWindow' => 'yes']],
        ['id' => 'b2', 'type' => 'core/button', 'attrs' => ['text' => 'Mail', 'url' => 'mailto:me@example.com']],
        ['id' => 'b3', 'type' => 'core/button', 'attrs' => ['text' => 'Call', 'url' => 'tel:+371 2000 0000']],
        ['id' => 'b4', 'type' => 'core/button', 'attrs' => ['text' => 'Up', 'url' => '#top']],
        ['id' => 's1', 'type' => 'core/spacer', 'attrs' => ['size' => 'xl']],
        columnsBlock([
            ['id' => 'b5', 'type' => 'core/button', 'attrs' => ['text' => 'Works', 'url' => '/works/']],
            ['id' => 's2', 'type' => 'core/spacer'],
            ['id' => 'v2', 'type' => 'core/video', 'attrs' => ['url' => 'not a video yet']],
            ['id' => 'hr2', 'type' => 'core/separator'],
        ]),
        ['id' => 'v1', 'type' => 'core/video', 'attrs' => ['url' => 'https://vimeo.com/76979871', 'caption' => 'Film', 'align' => 'full', 'ratio' => '9-16']],
        ['id' => 'v3', 'type' => 'core/video', 'attrs' => ['src' => 'film.mp4', 'width' => 1280, 'height' => 720, 'poster' => 'still.jpg', 'autoplay' => 'yes', 'loop' => 'yes', 'url' => 'https://vimeo.com/76979871']],
        ['id' => 'hr1', 'type' => 'core/separator', 'attrs' => ['align' => 'wide']],
        ['id' => 'st1', 'type' => 'core/site-title', 'style' => ['typography' => ['fontSize' => 'xl', 'textAlign' => 'center']]],
        ['id' => 'm1', 'type' => 'core/menu', 'style' => ['color' => ['text' => 'accent']]],
    ];
    actingAs(new User);

    putJson(route('section_blocks'), ['site' => '', 'section' => 'works', 'blocks' => $blocks])->assertOk();

    expect(savedBlocks('', 'works')['blocks'])->toBe($blocks);
});

it('saves groups at the top of a section, in columns and in groups, stacks and rows', function () {
    $blocks = [
        ['id' => 'g1', 'type' => 'core/group', 'attrs' => ['align' => 'wide'], 'children' => [
            ['id' => 'h1', 'type' => 'core/heading', 'attrs' => ['text' => 'In a group', 'level' => 2]],
            ['id' => 'b1', 'type' => 'core/button', 'attrs' => ['text' => 'Go', 'url' => '/works/']],
        ]],
        ['id' => 'row', 'type' => 'core/group', 'attrs' => ['layout' => 'row', 'justify' => 'space-between', 'verticalAlignment' => 'top'], 'children' => [
            ['id' => 'stack', 'type' => 'core/group', 'children' => [['id' => 't1', 'type' => 'core/site-title']]],
            ['id' => 'm1', 'type' => 'core/menu'],
        ]],
        ['id' => 'g2', 'type' => 'core/group', 'children' => []],
        columnsBlock([['id' => 'g3', 'type' => 'core/group', 'children' => [['id' => 's1', 'type' => 'core/spacer']]]]),
    ];
    actingAs(new User);

    putJson(route('section_blocks'), ['site' => '', 'section' => 'works', 'blocks' => $blocks])->assertOk();

    expect(savedBlocks('', 'works')['blocks'])->toBe($blocks);
});

it('saves galleries of images and videos at the top of a section, in groups and in columns, keeping only the HTML a caption can have', function () {
    $items = [
        ['src' => 'photo.jpg', 'width' => 800, 'height' => 600, 'caption' => '<p>A <em>red</em> door<script>alert(1)</script> <a href="javascript:alert(1)">bad</a></p>'],
        ['type' => 'video', 'src' => 'film.mp4', 'poster' => 'still.jpg', 'autoplay' => true],
    ];
    $gallery = ['id' => 'g1', 'type' => 'core/gallery', 'attrs' => [
        'items' => $items, 'layout' => 'grid', 'columns' => 4, 'columnsMobile' => 2, 'ratio' => '4-3', 'captions' => 'hidden', 'fullscreen' => 'yes', 'align' => 'wide',
    ], 'style' => ['spacing' => ['blockGap' => 's'], 'typography' => ['textAlign' => 'center'], 'border' => ['radius' => 'm']]];
    actingAs(new User);

    putJson(route('section_blocks'), ['site' => '', 'section' => 'works', 'blocks' => [
        $gallery,
        ['id' => 'g2', 'type' => 'core/group', 'children' => [['id' => 'g3', 'type' => 'core/gallery', 'attrs' => ['autoplay' => 12, 'numbers' => 'yes']]]],
        ['id' => 'g5', 'type' => 'core/gallery', 'attrs' => ['layout' => 'strip', 'rowHeight' => 's']],
        ['id' => 'g6', 'type' => 'core/gallery', 'attrs' => ['layout' => 'masonry', 'columns' => 4]],
        columnsBlock([['id' => 'g4', 'type' => 'core/gallery', 'attrs' => ['layout' => 'rows', 'rowHeight' => 'l']]]),
    ]])->assertOk();

    $saved = savedBlocks('', 'works')['blocks'];

    expect($saved[0]['attrs']['items'][0]['caption'])->toBe('<p>A <em>red</em> door <a>bad</a></p>')
        ->and($saved[0]['attrs']['items'][1])->toBe($items[1])
        ->and($saved[0]['attrs']['ratio'])->toBe('4-3')
        ->and($saved[0]['style'])->toBe($gallery['style'])
        ->and($saved[1]['children'][0]['attrs'])->toBe(['autoplay' => 12, 'numbers' => 'yes'])
        ->and($saved[4]['children'][0]['children'][0]['type'])->toBe('core/gallery')
        ->and($saved[4]['children'][0]['children'][0]['attrs'])->toBe(['layout' => 'rows', 'rowHeight' => 'l'])
        ->and($saved[2]['attrs'])->toBe(['layout' => 'strip', 'rowHeight' => 's'])
        ->and($saved[3]['attrs'])->toBe(['layout' => 'masonry', 'columns' => 4]);
});

it('saves the design options a block type supports, without their empty parts', function () {
    actingAs(new User);

    putJson(route('section_blocks'), ['site' => '', 'section' => 'works', 'blocks' => [
        ['id' => 'g1', 'type' => 'core/group', 'style' => [
            'color' => ['text' => 'background', 'background' => '#1F5EFF', 'link' => 'accent'],
            'spacing' => ['padding' => ['top' => 'xl', 'right' => 's', 'bottom' => 'xl', 'left' => 's'], 'blockGap' => 'none'],
            'border' => ['width' => 'thin', 'color' => '#00000080', 'radius' => 'full'],
        ], 'children' => [
            ['id' => 'h1', 'type' => 'core/heading', 'style' => ['color' => ['text' => 'muted'], 'spacing' => [], 'typography' => ['textAlign' => 'center']]],
            ['id' => 't1', 'type' => 'core/text', 'style' => ['typography' => ['fontSize' => 'xl', 'textAlign' => 'right']]],
            ['id' => 'b1', 'type' => 'core/button', 'style' => ['color' => [], 'border' => ['radius' => 'none']]],
            ['id' => 'i1', 'type' => 'core/image', 'style' => ['border' => ['width' => 'thick']]],
        ]],
        ['id' => 'cols', 'type' => 'core/columns', 'style' => ['spacing' => ['blockGap' => 'xl']], 'children' => [
            ['id' => 'c1', 'type' => 'core/column', 'style' => ['layout' => ['verticalAlignment' => 'center']], 'children' => []],
        ]],
    ]])->assertOk();

    expect(savedBlocks('', 'works')['blocks'])->toBe([
        ['id' => 'g1', 'type' => 'core/group', 'style' => [
            'color' => ['text' => 'background', 'background' => '#1F5EFF', 'link' => 'accent'],
            'spacing' => ['padding' => ['top' => 'xl', 'right' => 's', 'bottom' => 'xl', 'left' => 's'], 'blockGap' => 'none'],
            'border' => ['width' => 'thin', 'color' => '#00000080', 'radius' => 'full'],
        ], 'children' => [
            ['id' => 'h1', 'type' => 'core/heading', 'style' => ['color' => ['text' => 'muted'], 'typography' => ['textAlign' => 'center']]],
            ['id' => 't1', 'type' => 'core/text', 'style' => ['typography' => ['fontSize' => 'xl', 'textAlign' => 'right']]],
            ['id' => 'b1', 'type' => 'core/button', 'style' => ['border' => ['radius' => 'none']]],
            ['id' => 'i1', 'type' => 'core/image', 'style' => ['border' => ['width' => 'thick']]],
        ]],
        ['id' => 'cols', 'type' => 'core/columns', 'style' => ['spacing' => ['blockGap' => 'xl']], 'children' => [
            ['id' => 'c1', 'type' => 'core/column', 'style' => ['layout' => ['verticalAlignment' => 'center']], 'children' => []],
        ]],
    ]);
});

it('leaves out line breaks at the start and end of paragraphs, and empty paragraphs at the start and end of rich text', function () {
    actingAs(new User);

    putJson(route('section_blocks'), ['site' => '', 'section' => 'works', 'blocks' => [
        ['id' => 't1', 'type' => 'core/text', 'attrs' => ['text' => '<p></p><p><br></p><p>&nbsp;</p><p>A</p><p></p><p>B</p><p> </p><p><br /></p>']],
        ['id' => 't2', 'type' => 'core/text', 'attrs' => ['text' => '<p></p><p><br></p>']],
        ['id' => 't3', 'type' => 'core/text', 'attrs' => ['text' => '<p><br>A<br>B<br></p><p><br><br></p><h2>T<br></h2><ul><li><p> <br>C </p></li></ul>']],
    ]])->assertOk();

    expect(array_column(array_column(savedBlocks('', 'works')['blocks'], 'attrs'), 'text'))
        ->toBe(['<p>A</p><p></p><p>B</p>', '', '<p>A<br />B</p><p></p><h2>T</h2><ul><li><p>C</p></li></ul>']);
});

it('leaves out what a block has besides its id, type, attributes and children', function () {
    actingAs(new User);

    putJson(route('section_blocks'), ['site' => '', 'section' => 'works', 'blocks' => [
        ['id' => 'h1', 'type' => 'core/heading', 'attrs' => ['text' => 'Hi'], 'extra' => 'x'],
        ['id' => 'c1', 'type' => 'core/columns', 'attrs' => []],
    ]])->assertOk();

    expect(savedBlocks('', 'works')['blocks'])->toBe([
        ['id' => 'h1', 'type' => 'core/heading', 'attrs' => ['text' => 'Hi']],
        ['id' => 'c1', 'type' => 'core/columns', 'children' => []],
    ]);
});

it('refuses blocks that are not valid, and keeps the saved ones', function (array $blocks, string $key, string $message) {
    file_put_contents($this->storage . '/blocks.works.json', json_encode(worksBlocks('Before')));
    actingAs(new User);

    putJson(route('section_blocks'), ['site' => '', 'section' => 'works', 'blocks' => $blocks])
        ->assertUnprocessable()
        ->assertJsonValidationErrors([$key => $message]);

    expect(savedBlocks('', 'works'))->toBe(worksBlocks('Before'));
})->with([
    'unknown type' => [[['id' => 'x', 'type' => 'core/table']], 'blocks.0.type', 'The block type is unknown.'],
    'no id' => [[['type' => 'core/heading']], 'blocks.0.id', 'A block id must have 1 to 64 letters, digits, dashes and underscores.'],
    'same id twice' => [
        [['id' => 'h', 'type' => 'core/heading'], columnsBlock([['id' => 'h', 'type' => 'core/heading']])],
        'blocks.1.children.0.children.0.id',
        'Another block has the same id.',
    ],
    'column at the top' => [[['id' => 'c', 'type' => 'core/column']], 'blocks.0.type', "A Column block can't be at the top of a section."],
    'heading right in columns' => [
        [['id' => 'cols', 'type' => 'core/columns', 'children' => [['id' => 'h', 'type' => 'core/heading']]]],
        'blocks.0.children.0.type',
        "A Columns block can't hold a Heading block.",
    ],
    'columns in a column' => [
        [columnsBlock([['id' => 'inner', 'type' => 'core/columns']])],
        'blocks.0.children.0.children.0.type',
        "A Column block can't hold a Columns block.",
    ],
    'group layout that is not a row' => [
        [['id' => 'g', 'type' => 'core/group', 'attrs' => ['layout' => 'grid'], 'children' => []]],
        'blocks.0.attrs',
        'The attributes are invalid: Enum failed, enum: ["row"], data: "grid" at #->properties:layout',
    ],
    'menu that folds other than always or never' => [
        [['id' => 'm', 'type' => 'core/menu', 'attrs' => ['fold' => 'sometimes']]],
        'blocks.0.attrs',
        'The attributes are invalid: Enum failed, enum: ["always","never"], data: "sometimes" at #->properties:fold',
    ],
    'gallery autoplay below zero' => [
        [['id' => 'g', 'type' => 'core/gallery', 'attrs' => ['autoplay' => -1]]],
        'blocks.0.attrs',
        'The attributes are invalid: Value more than 0 expected, -1 received at #->properties:autoplay',
    ],
    'gallery aspect ratio a grid cannot have' => [
        [['id' => 'g', 'type' => 'core/gallery', 'attrs' => ['layout' => 'grid', 'ratio' => '21-9']]],
        'blocks.0.attrs',
        'The attributes are invalid: Enum failed, enum: ["1-1","4-3","3-2","16-9","3-4"], data: "21-9" at #->properties:ratio',
    ],
    'gallery rows of a height they cannot have' => [
        [['id' => 'g', 'type' => 'core/gallery', 'attrs' => ['layout' => 'rows', 'rowHeight' => 'xl']]],
        'blocks.0.attrs',
        'The attributes are invalid: Enum failed, enum: ["s","l"], data: "xl" at #->properties:rowHeight',
    ],
    'gallery file without a file name' => [
        [['id' => 'g', 'type' => 'core/gallery', 'attrs' => ['items' => [['caption' => 'No file']]]]],
        'blocks.0.attrs',
        'The attributes are invalid: Required property missing: src, data: {"caption":"No file"} at #->properties:items->items[0]:0',
    ],
    'gallery file of another type than a video' => [
        [['id' => 'g', 'type' => 'core/gallery', 'attrs' => ['items' => [['type' => 'audio', 'src' => 'song.mp3']]]]],
        'blocks.0.attrs',
        'The attributes are invalid: Enum failed, enum: ["video"], data: "audio" at #->properties:items->items[0]:0->properties:type',
    ],
    'gallery file with what a file does not have' => [
        [['id' => 'g', 'type' => 'core/gallery', 'attrs' => ['items' => [['src' => 'photo.jpg', 'href' => 'https://example.com']]]]],
        'blocks.0.attrs',
        'The attributes are invalid: Additional properties not allowed: href at #->properties:items->items[0]:0',
    ],
    'columns in a group' => [
        [['id' => 'g', 'type' => 'core/group', 'children' => [['id' => 'cols', 'type' => 'core/columns', 'children' => []]]]],
        'blocks.0.children.0.type',
        "A Group block can't hold a Columns block.",
    ],
    'children of a heading' => [
        [['id' => 'h', 'type' => 'core/heading', 'children' => [['id' => 't', 'type' => 'core/text']]]],
        'blocks.0.children',
        "A Heading block can't hold blocks.",
    ],
    'attribute of a wrong type' => [
        [['id' => 'h', 'type' => 'core/heading', 'attrs' => ['level' => '2']]],
        'blocks.0.attrs',
        'The attributes are invalid: Integer expected, "2" received at #->properties:level',
    ],
    'link that is not safe' => [
        [['id' => 'b', 'type' => 'core/button', 'attrs' => ['text' => 'Go', 'url' => 'javascript:alert(1)']]],
        'blocks.0.attrs',
        'A link must be a web, email or phone address, or start with / or #.',
    ],
    'image link that is not safe' => [
        [['id' => 'i', 'type' => 'core/image', 'attrs' => ['src' => 'photo.jpg', 'url' => 'javascript:alert(1)']]],
        'blocks.0.attrs',
        'A link must be a web, email or phone address, or start with / or #.',
    ],
    'image link opening in a new window other than yes' => [
        [['id' => 'i', 'type' => 'core/image', 'attrs' => ['src' => 'photo.jpg', 'url' => '/works/', 'newWindow' => 'no']]],
        'blocks.0.attrs',
        'The attributes are invalid: Enum failed, enum: ["yes"], data: "no" at #->properties:newWindow',
    ],
    'link with a control character' => [
        [['id' => 'b', 'type' => 'core/button', 'attrs' => ['text' => 'Go', 'url' => "/a\nb"]]],
        'blocks.0.attrs',
        'A link must be a web, email or phone address, or start with / or #.',
    ],
    'video aspect ratio that is not one of its ratios' => [
        [['id' => 'v', 'type' => 'core/video', 'attrs' => ['url' => 'https://vimeo.com/76979871', 'ratio' => '16-10']]],
        'blocks.0.attrs',
        'The attributes are invalid: Enum failed, enum: ["4-3","1-1","9-16","21-9"], data: "16-10" at #->properties:ratio',
    ],
    'uploaded video starting by itself other than yes' => [
        [['id' => 'v', 'type' => 'core/video', 'attrs' => ['src' => 'film.mp4', 'autoplay' => 'no']]],
        'blocks.0.attrs',
        'The attributes are invalid: Enum failed, enum: ["yes"], data: "no" at #->properties:autoplay',
    ],
    'uploaded video looping as true rather than yes' => [
        [['id' => 'v', 'type' => 'core/video', 'attrs' => ['src' => 'film.mp4', 'loop' => true]]],
        'blocks.0.attrs',
        'The attributes are invalid: String expected, true received at #->properties:loop',
    ],
    'uploaded video of no height' => [
        [['id' => 'v', 'type' => 'core/video', 'attrs' => ['src' => 'film.mp4', 'width' => 1280, 'height' => 0]]],
        'blocks.0.attrs',
        'The attributes are invalid: Value more than 1 expected, 0 received at #->properties:height',
    ],
    'site title with a text of its own, as the site heading setting has it' => [
        [['id' => 't', 'type' => 'core/site-title', 'attrs' => ['text' => 'My site']]],
        'blocks.0.attrs',
        'The attributes are invalid: Additional properties not allowed: text',
    ],
    'unknown attribute' => [
        [['id' => 'h', 'type' => 'core/heading', 'attrs' => ['color' => 'red']]],
        'blocks.0.attrs',
        'The attributes are invalid: Additional properties not allowed: color',
    ],
    'style that is not an object' => [
        [['id' => 'h', 'type' => 'core/heading', 'style' => ['accent']]],
        'blocks.0.style',
        'The style must be an object.',
    ],
    'design option the block type does not support' => [
        [['id' => 'h', 'type' => 'core/heading', 'style' => ['color' => ['background' => 'accent']]]],
        'blocks.0.style',
        'The style is invalid: Additional properties not allowed: background at #->properties:color',
    ],
    'design options of a block type that has none' => [
        [['id' => 's', 'type' => 'core/spacer', 'style' => ['color' => ['text' => 'accent']]]],
        'blocks.0.style',
        'The style is invalid: Additional properties not allowed: color',
    ],
    'colour that is neither a palette colour nor #rrggbb or #rrggbbaa' => [
        [['id' => 'h', 'type' => 'core/heading', 'style' => ['color' => ['text' => 'red; } body { display: none']]]],
        'blocks.0.style',
        'The style is invalid: "red; } body { display: none" does not match to ^(text|background|accent|muted|#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?)$ at #->properties:color->properties:text',
    ],
    'padding that is not a size of the spacing scale' => [
        [['id' => 'g', 'type' => 'core/group', 'style' => ['spacing' => ['padding' => ['top' => '10px']]], 'children' => []]],
        'blocks.0.style',
        'The style is invalid: Enum failed, enum: ["s","m","l","xl"], data: "10px" at #->properties:spacing->properties:padding->properties:top',
    ],
    'font size that is not a size of the font size scale' => [
        [['id' => 't', 'type' => 'core/text', 'style' => ['typography' => ['fontSize' => '20px']]]],
        'blocks.0.style',
        'The style is invalid: Enum failed, enum: ["s","m","l","xl"], data: "20px" at #->properties:typography->properties:fontSize',
    ],
    'font size of a heading, whose size is its level\'s' => [
        [['id' => 'h', 'type' => 'core/heading', 'style' => ['typography' => ['fontSize' => 'l']]]],
        'blocks.0.style',
        'The style is invalid: Additional properties not allowed: fontSize at #->properties:typography',
    ],
    'border option a block type does not support' => [
        [['id' => 'b', 'type' => 'core/button', 'style' => ['border' => ['width' => 'thin']]]],
        'blocks.0.style',
        'The style is invalid: Additional properties not allowed: width at #->properties:border',
    ],
    'border colour that is neither a palette colour nor #rrggbb or #rrggbbaa' => [
        [['id' => 'i', 'type' => 'core/image', 'style' => ['border' => ['color' => 'red']]]],
        'blocks.0.style',
        'The style is invalid: "red" does not match to ^(text|background|accent|muted|#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?)$ at #->properties:border->properties:color',
    ],
]);

it('refuses more blocks than a section can have', function () {
    $blocks = array_map(
        fn (int $index) => ['id' => "h{$index}", 'type' => 'core/heading'],
        range(1, BlockDocumentValidator::MAX_BLOCKS + 1),
    );
    actingAs(new User);

    putJson(route('section_blocks'), ['site' => '', 'section' => 'works', 'blocks' => $blocks])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['blocks' => 'A section can have at most 1000 blocks.']);
});

it('returns 404 when saving blocks of a name that is not a section of the site', function () {
    actingAs(new User);

    putJson(route('section_blocks'), ['site' => '', 'section' => '../-sites/other/blocks.works', 'blocks' => []])
        ->assertNotFound();

    expect(glob($this->storage . '/-sites/other/blocks.*'))->toBe([]);
});

it('returns 422 when saving without a section or blocks', function () {
    actingAs(new User);

    putJson(route('section_blocks'), ['site' => ''])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['section', 'blocks']);
});

function withPrintsSubsection(string $storage): void
{
    file_put_contents(
        $storage . '/sections.xml',
        '<?xml version="1.0" encoding="utf-8"?><sections><section><name><![CDATA[works]]></name>'
        . '<subsections><subsection published="1"><name><![CDATA[prints]]></name></subsection></subsections>'
        . '</section></sections>',
    );
}

it('returns and saves the blocks of a subsection apart from those of its section', function () {
    withPrintsSubsection($this->storage);
    file_put_contents($this->storage . '/blocks.works.json', json_encode(worksBlocks('Works')));
    file_put_contents($this->storage . '/blocks.works~prints.json', json_encode(worksBlocks('Prints')));
    $blocks = [['id' => 'h1', 'type' => 'core/heading', 'attrs' => ['text' => 'New prints', 'level' => 1]]];
    actingAs(new User);

    getJson(route('section_blocks', ['site' => '', 'section' => 'works', 'subsection' => 'prints']))
        ->assertOk()
        ->assertExactJson(worksBlocks('Prints'));
    putJson(route('section_blocks'), ['site' => '', 'section' => 'works', 'subsection' => 'prints', 'blocks' => $blocks])
        ->assertOk()
        ->assertExactJson(['version' => 1, 'rev' => 3, 'blocks' => $blocks]);

    expect(json_decode(file_get_contents($this->storage . '/blocks.works~prints.json'), true)['blocks'])->toBe($blocks)
        ->and(savedBlocks('', 'works'))->toBe(worksBlocks('Works'));
});

it('returns 404 for the blocks of a name that is not a subsection of the section', function (string $subsection) {
    withPrintsSubsection($this->storage);
    file_put_contents($this->storage . '/blocks.works~drawings.json', json_encode(worksBlocks('Not a subsection')));
    actingAs(new User);

    getJson(route('section_blocks', ['site' => '', 'section' => 'works', 'subsection' => $subsection]))->assertNotFound();
    putJson(route('section_blocks'), ['site' => '', 'section' => 'works', 'subsection' => $subsection, 'blocks' => []])->assertNotFound();

    expect(json_decode(file_get_contents($this->storage . '/blocks.works~drawings.json'), true))->toBe(worksBlocks('Not a subsection'));
})->with(['drawings', '../../-sites/other/blocks']);
