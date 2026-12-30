<?php

use App\Http\Middleware\Authenticate;
use App\Http\Middleware\SetupMiddleware;
use App\Models\User;
use App\Sites\Sections\SiteSectionsDataService;
use App\Sites\Sections\Subsections\SectionSubsectionsDataService;
use App\Sites\SitesDataService;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Route;

use function Pest\Laravel\actingAs;
use function Pest\Laravel\deleteJson;
use function Pest\Laravel\getJson;
use function Pest\Laravel\postJson;
use function Pest\Laravel\putJson;
use function Pest\Laravel\travelTo;
use function Pest\Laravel\withoutMiddleware;

beforeEach(function () {
    $this->bertaRoot = sys_get_temp_dir() . '/berta_block_media_api_' . uniqid();
    $this->storage = $this->bertaRoot . '/storage';
    File::ensureDirectoryExists($this->storage . '/-sites/other');
    config(['app.old_berta_root' => $this->bertaRoot]);
    file_put_contents(
        $this->storage . '/-sites/sites.xml',
        '<?xml version="1.0" encoding="utf-8"?><sites><site><name></name></site><site><name>other</name></site></sites>'
    );

    // SetupMiddleware reconciles the real .env file on every request.
    withoutMiddleware(SetupMiddleware::class);
});

afterEach(function () {
    File::deleteDirectory($this->bertaRoot);
});

/**
 * A JPEG image uploaded with a PHP script's name
 */
function imageNamedAsScript(): UploadedFile
{
    // The fake image's file goes once nothing refers to it
    $image = UploadedFile::fake()->image('photo.jpg');

    return UploadedFile::fake()->createWithContent('shell.php', file_get_contents($image->getPathname()));
}

/**
 * An uploaded file with the start of an MP4 video, as much as tells its type by its content
 */
function fakeVideo(string $folder, string $name): UploadedFile
{
    $path = $folder . '/' . uniqid('video_');
    file_put_contents($path, "\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00mp42isom\x00\x00\x00\x08free");

    return new UploadedFile($path, $name, null, null, true);
}

// A real unauthenticated request can't run here: the guard's failure path
// logs out through the legacy engine, which isn't present in the temp root.
it('requires authentication', function () {
    $middleware = Route::getRoutes()->getByName('block_media_upload')->gatherMiddleware();

    expect($middleware)->toContain(Authenticate::class);
});

it('keeps an image in the block media folder of the main site and of a subsite', function () {
    actingAs(new User);

    postJson(route('block_media_upload'), ['site' => '', 'file' => UploadedFile::fake()->image('My Photo.jpg', 400, 300)])
        ->assertOk()
        ->assertExactJson(['src' => 'my-photo.jpg', 'width' => 400, 'height' => 300]);

    postJson(route('block_media_upload'), ['site' => 'other', 'file' => UploadedFile::fake()->image('photo.png', 10, 20)])
        ->assertOk()
        ->assertExactJson(['src' => 'photo.png', 'width' => 10, 'height' => 20]);

    expect($this->storage . '/media/~blocks/my-photo.jpg')->toBeFile()
        ->and($this->storage . '/-sites/other/media/~blocks/photo.png')->toBeFile();
});

it('gives each upload a file name of its own', function () {
    actingAs(new User);

    postJson(route('block_media_upload'), ['file' => UploadedFile::fake()->image('photo.jpg')])->assertJsonPath('src', 'photo.jpg');
    postJson(route('block_media_upload'), ['file' => UploadedFile::fake()->image('photo.jpg')])->assertJsonPath('src', 'photo_1.jpg');
});

it('names the file with the extension of its content', function () {
    actingAs(new User);
    $jpeg = UploadedFile::fake()->image('photo.jpg');
    $namedAsPng = new UploadedFile($jpeg->getPathname(), 'photo.png', 'image/png', null, true);

    postJson(route('block_media_upload'), ['file' => $namedAsPng])->assertOk()->assertJsonPath('src', 'photo.jpg');
});

it('downscales a large image', function () {
    actingAs(new User);

    postJson(route('block_media_upload'), ['file' => UploadedFile::fake()->image('wide.jpg', 5120, 1000)])
        ->assertOk()
        ->assertJsonPath('width', 2560)
        ->assertJsonPath('height', 500);
});

it('refuses what is not an image, or for a site there is none of', function (array $data, string $field) {
    actingAs(new User);

    postJson(route('block_media_upload'), $data)->assertUnprocessable()->assertJsonValidationErrors($field);

    expect(is_dir($this->storage . '/media/~blocks'))->toBeFalse();
})->with([
    'no file' => [[], 'file'],
    'a text file' => [fn () => ['file' => UploadedFile::fake()->createWithContent('notes.txt', 'Hello')], 'file'],
    'a file named as an image' => [fn () => ['file' => UploadedFile::fake()->createWithContent('photo.jpg', 'Hello')], 'file'],
    'an image named as a script' => [fn () => ['file' => imageNamedAsScript()], 'file'],
    'a site there is none of' => [fn () => ['site' => '../../etc', 'file' => UploadedFile::fake()->image('photo.jpg')], 'site'],
]);

it('refuses an image over the size limit', function () {
    actingAs(new User);
    config(['app.image_max_file_size' => 1]);

    postJson(route('block_media_upload'), ['file' => UploadedFile::fake()->image('photo.jpg')->size(2)])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('file');
});

it('keeps a video for a gallery, named as an image is', function () {
    actingAs(new User);

    postJson(route('block_media_upload'), ['file' => fakeVideo($this->bertaRoot, 'My Film.mp4')])
        ->assertOk()
        ->assertExactJson(['src' => 'my-film.mp4', 'type' => 'video']);
    postJson(route('block_media_upload'), ['file' => fakeVideo($this->bertaRoot, 'clip.mov')])->assertOk()->assertJsonPath('src', 'clip.mp4');

    expect($this->storage . '/media/~blocks/my-film.mp4')->toBeFile();
});

it('refuses a video over the video size limit', function () {
    actingAs(new User);
    config(['app.video_max_file_size' => 0]);

    postJson(route('block_media_upload'), ['file' => fakeVideo($this->bertaRoot, 'film.mp4')])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('file');
});

it('never names a file as the smaller copies of images are named', function () {
    actingAs(new User);

    postJson(route('block_media_upload'), ['file' => UploadedFile::fake()->image('_600x400_photo.jpg')])
        ->assertOk()
        ->assertJsonPath('src', '600x400_photo.jpg');
});

/**
 * Puts files in a site's block media folder, uploaded a day after each other, the first on 1 December 2026
 *
 * @param  list<string>  $fileNames
 */
function putBlockFiles(string $siteStorage, array $fileNames, int $width = 40, int $height = 30): void
{
    $folder = $siteStorage . '/media/~blocks';
    File::ensureDirectoryExists($folder);

    foreach ($fileNames as $index => $fileName) {
        $file = $folder . '/' . $fileName;
        File::put($file, str_ends_with($fileName, '.jpg') ? UploadedFile::fake()->image($fileName, $width, $height)->getContent() : 'video');
        touch($file, strtotime("2026-12-01 12:00:00 UTC +{$index} days"));
    }
}

/**
 * Gives a site the sections "works", with the subsections "paintings" and "prints", and "about"
 */
function putSections(string $siteStorage): void
{
    File::put($siteStorage . '/sections.xml', <<<'XML'
        <?xml version="1.0" encoding="utf-8"?>
        <sections>
          <section published="1">
            <name><![CDATA[works]]></name>
            <subsections>
              <subsection published="1"><name><![CDATA[paintings]]></name></subsection>
              <subsection published="0"><name><![CDATA[prints]]></name></subsection>
            </subsections>
          </section>
          <section published="1"><name><![CDATA[about]]></name></section>
        </sections>
        XML);
}

/**
 * @param  list<array<string, mixed>>  $blocks
 */
function putBlocks(string $siteStorage, string $file, array $blocks): void
{
    File::put($siteStorage . '/' . $file, json_encode(['version' => 1, 'rev' => 1, 'blocks' => $blocks]));
}

function imageBlock(string $src): array
{
    return ['id' => 'image', 'type' => 'core/image', 'attrs' => ['src' => $src]];
}

it('requires authentication to list the files', function () {
    $middleware = Route::getRoutes()->getByName('block_media')->gatherMiddleware();

    expect($middleware)->toContain(Authenticate::class);
});

it('lists no files for a site without any', function () {
    actingAs(new User);

    getJson(route('block_media'))
        ->assertOk()
        ->assertExactJson(['files' => [], 'total' => 0, 'counts' => ['all' => 0, 'unused' => 0, 'places' => []]]);
});

it('lists the files of the main site and of a subsite with what the editor shows of each', function () {
    putBlockFiles($this->storage, ['my photo.jpg']);
    putBlockFiles($this->storage . '/-sites/other', ['film.mp4']);
    actingAs(new User);

    getJson(route('block_media', ['site' => '']))->assertOk()->assertJsonPath('total', 1)->assertJsonPath('files', [[
        'src' => 'my photo.jpg',
        'type' => 'image',
        'width' => 40,
        'height' => 30,
        'size' => filesize($this->storage . '/media/~blocks/my photo.jpg'),
        'uploaded' => '2026-12-01T12:00:00+00:00',
        'url' => '/storage/media/~blocks/my%20photo.jpg',
        'thumbnail' => '/storage/media/~blocks/my%20photo.jpg',
        'places' => [],
    ]]);
    getJson(route('block_media', ['site' => 'other']))->assertOk()->assertJsonPath('files', [[
        'src' => 'film.mp4',
        'type' => 'video',
        'width' => null,
        'height' => null,
        'size' => 5,
        'uploaded' => '2026-12-01T12:00:00+00:00',
        'url' => '/storage/-sites/other/media/~blocks/film.mp4',
        'thumbnail' => null,
        'places' => [],
    ]]);
});

it('lists an uploaded file with the time it was uploaded at', function () {
    actingAs(new User);
    travelTo('2026-05-04 10:20:30');

    postJson(route('block_media_upload'), ['file' => UploadedFile::fake()->image('photo.jpg')])->assertOk();

    getJson(route('block_media'))->assertOk()->assertJsonPath('files.0.uploaded', '2026-05-04T10:20:30+00:00');
});

it('keeps when a file was uploaded once its own date changes, as in a copy of the site', function () {
    putBlockFiles($this->storage, ['photo.jpg']);
    actingAs(new User);

    getJson(route('block_media'))->assertOk();
    touch($this->storage . '/media/~blocks/photo.jpg', strtotime('2027-01-15 UTC'));

    getJson(route('block_media'))->assertOk()->assertJsonPath('files.0.uploaded', '2026-12-01T12:00:00+00:00');
});

it('dates the files again when the index is damaged', function (string $index) {
    putBlockFiles($this->storage, ['photo.jpg']);
    File::put($this->storage . '/blocks-media.json', $index);
    actingAs(new User);

    getJson(route('block_media'))->assertOk()->assertJsonPath('files.0.uploaded', '2026-12-01T12:00:00+00:00');
})->with([
    'not JSON' => ['{"files": {"photo'],
    'no files' => ['{"files": "none"}'],
    'a file without a time' => ['{"files": {"photo.jpg": {"uploaded": "some day"}}}'],
]);

it('leaves out a file that is gone, and one uploaded in its place is new', function () {
    putBlockFiles($this->storage, ['photo.jpg', 'other.jpg']);
    actingAs(new User);
    getJson(route('block_media'))->assertOk()->assertJsonPath('total', 2);

    File::delete($this->storage . '/media/~blocks/photo.jpg');

    getJson(route('block_media'))->assertOk()->assertJsonPath('total', 1)->assertJsonPath('files.0.src', 'other.jpg');
    travelTo('2027-02-03 04:05:06');
    postJson(route('block_media_upload'), ['file' => UploadedFile::fake()->image('photo.jpg')])->assertOk();
    getJson(route('block_media'))->assertOk()->assertJsonPath('files.0.uploaded', '2027-02-03T04:05:06+00:00');
});

it('leaves out images\' smaller copies, hidden files, folders and files of other types', function () {
    putBlockFiles($this->storage, ['photo.jpg', '_480x360_photo.jpg', '.hidden.jpg', 'notes.txt']);
    File::ensureDirectoryExists($this->storage . '/media/~blocks/folder.jpg');
    actingAs(new User);

    getJson(route('block_media'))->assertOk()->assertJsonPath('total', 1)->assertJsonPath('files.0.src', 'photo.jpg');
});

it('gives a large image a smaller thumbnail, made when it is uploaded or first listed', function () {
    putBlockFiles($this->storage, ['by-hand.jpg'], 960, 600);
    actingAs(new User);
    postJson(route('block_media_upload'), ['file' => UploadedFile::fake()->image('photo.jpg', 960, 720)])->assertOk();
    expect($this->storage . '/media/~blocks/_480x360_photo.jpg')->toBeFile();

    getJson(route('block_media', ['sort' => 'name']))
        ->assertOk()
        ->assertJsonPath('files.0.thumbnail', '/storage/media/~blocks/_480x300_by-hand.jpg')
        ->assertJsonPath('files.1.thumbnail', '/storage/media/~blocks/_480x360_photo.jpg');

    expect($this->storage . '/media/~blocks/_480x300_by-hand.jpg')->toBeFile();
});

it('makes at most 20 thumbnails for an answer and the others for the next ones', function () {
    putBlockFiles($this->storage, array_map(fn (int $number): string => "photo-{$number}.jpg", range(1, 21)), 500, 50);
    actingAs(new User);

    getJson(route('block_media', ['sort' => 'name']))
        ->assertOk()
        ->assertJsonPath('files.19.thumbnail', '/storage/media/~blocks/_480x48_photo-20.jpg')
        ->assertJsonPath('files.20.thumbnail', '/storage/media/~blocks/photo-21.jpg');
    getJson(route('block_media', ['sort' => 'name']))
        ->assertOk()
        ->assertJsonPath('files.20.thumbnail', '/storage/media/~blocks/_480x48_photo-21.jpg');
});

it('tells where each file is used: in blocks in others, galleries, posters, subsections and areas', function () {
    putSections($this->storage);
    putBlockFiles($this->storage, ['nested.jpg', 'in-gallery.jpg', 'film.mp4', 'poster.jpg', 'in-header.jpg', 'unused.jpg']);
    putBlocks($this->storage, 'blocks.works.json', [
        ['id' => 'group', 'type' => 'core/group', 'children' => [imageBlock('nested.jpg'), imageBlock('nested.jpg')]],
        ['id' => 'text', 'type' => 'core/text', 'attrs' => ['text' => 'unused.jpg']],
    ]);
    putBlocks($this->storage, 'blocks.works~prints.json', [
        ['id' => 'gallery', 'type' => 'core/gallery', 'attrs' => ['items' => [
            ['src' => 'in-gallery.jpg'],
            ['src' => 'film.mp4', 'type' => 'video', 'poster' => 'poster.jpg'],
        ]]],
    ]);
    putBlocks($this->storage, 'blocks.about.json', [imageBlock('nested.jpg')]);
    putBlocks($this->storage, 'blocks.gone.json', [imageBlock('unused.jpg')]);
    putBlocks($this->storage, 'blocks-area.header.json', [imageBlock('in-header.jpg')]);
    actingAs(new User);

    $files = getJson(route('block_media'))->assertOk()->json('files');

    expect(array_column($files, 'places', 'src'))->toEqual([
        'nested.jpg' => [['section' => 'works', 'subsection' => null], ['section' => 'about', 'subsection' => null]],
        'in-gallery.jpg' => [['section' => 'works', 'subsection' => 'prints']],
        'film.mp4' => [['section' => 'works', 'subsection' => 'prints']],
        'poster.jpg' => [['section' => 'works', 'subsection' => 'prints']],
        'in-header.jpg' => [['area' => 'header']],
        'unused.jpg' => [],
    ]);
});

/**
 * The places that use photo.jpg, as "section", "section/subsection" or "area"
 *
 * @return list<string>
 */
function photoPlaces(string $site = ''): array
{
    $file = collect(getJson(route('block_media', ['site' => $site]))->assertOk()->json('files'))->firstWhere('src', 'photo.jpg');

    return array_map(
        fn (array $place): string => $place['area'] ?? $place['section'] . ($place['subsection'] === null ? '' : '/' . $place['subsection']),
        $file['places'],
    );
}

it('follows sections and subsections as they are renamed, copied and deleted', function () {
    linkBertaEngine($this->bertaRoot);
    writeTemplate($this->bertaRoot, 'messy');
    putSections($this->storage);
    File::put($this->storage . '/blog.works.xml', '<?xml version="1.0" encoding="utf-8"?><blog section="works"></blog>');
    putBlockFiles($this->storage, ['photo.jpg']);
    putBlocks($this->storage, 'blocks.works.json', [imageBlock('photo.jpg')]);
    putBlocks($this->storage, 'blocks.works~paintings.json', [imageBlock('photo.jpg')]);
    actingAs(new User);
    expect(photoPlaces())->toBe(['works', 'works/paintings']);

    (new SectionSubsectionsDataService('', 'works'))->update('paintings', 'title', 'Drawings');
    expect(photoPlaces())->toBe(['works', 'works/drawings']);

    (new SiteSectionsDataService)->saveValueByPath('/section/0/title', 'Archive');
    expect(photoPlaces())->toBe(['archive', 'archive/drawings']);

    (new SiteSectionsDataService)->cloneSection('archive', 'Archive');
    expect(photoPlaces())->toEqualCanonicalizing(['archive', 'archive/drawings', 'clone-of-archive', 'clone-of-archive/drawings']);

    (new SectionSubsectionsDataService('', 'archive'))->delete('drawings');
    (new SiteSectionsDataService)->delete('clone-of-archive');
    expect(photoPlaces())->toBe(['archive']);

    (new SiteSectionsDataService)->delete('archive');
    expect(photoPlaces())->toBe([]);
});

it('keeps places and upload times in a copy of a site and when two sites swap their contents', function () {
    linkBertaEngine($this->bertaRoot);
    writeTemplate($this->bertaRoot, 'messy');
    putSections($this->storage);
    putBlockFiles($this->storage, ['photo.jpg']);
    putBlocks($this->storage, 'blocks.works.json', [imageBlock('photo.jpg')]);
    actingAs(new User);
    getJson(route('block_media'))->assertOk();
    $uploaded = fn (string $site): string => getJson(route('block_media', ['site' => $site]))->assertOk()->json('files.0.uploaded');

    $copy = (new SitesDataService)->create(Request::create('/'), '0');
    expect(photoPlaces($copy['name']))->toBe(['works'])
        ->and($uploaded($copy['name']))->toBe('2026-12-01T12:00:00+00:00');

    putJson(route('site_swap_contents_between_sites'), ['siteSlugFrom' => '', 'siteSlugTo' => 'other'])->assertOk();
    expect(photoPlaces('other'))->toBe(['works'])
        ->and($uploaded('other'))->toBe('2026-12-01T12:00:00+00:00');
    getJson(route('block_media'))->assertOk()->assertJsonPath('total', 0);
});

it('looks for used files in the blocks of the asked site only', function () {
    putSections($this->storage);
    putBlockFiles($this->storage . '/-sites/other', ['photo.jpg']);
    putBlocks($this->storage, 'blocks.works.json', [imageBlock('photo.jpg')]);
    actingAs(new User);

    getJson(route('block_media', ['site' => 'other']))->assertOk()->assertJsonPath('files.0.places', []);
});

/**
 * Six files: two in "works", one of them in "paintings" too, one in "paintings" only, one in the header, and an image
 * and a video no block uses
 */
function putFilesInPlaces(string $siteStorage): void
{
    putSections($siteStorage);
    putBlockFiles($siteStorage, ['b-works.jpg', 'a-both.jpg', 'c-paintings.jpg', 'logo.jpg', 'Unused-10.jpg', 'unused-9.mp4']);
    putBlocks($siteStorage, 'blocks.works.json', [imageBlock('b-works.jpg'), imageBlock('a-both.jpg')]);
    putBlocks($siteStorage, 'blocks.works~paintings.json', [imageBlock('a-both.jpg'), imageBlock('c-paintings.jpg')]);
    putBlocks($siteStorage, 'blocks-area.header.json', [imageBlock('logo.jpg')]);
}

it('filters the files', function (array $filters, array $fileNames) {
    putFilesInPlaces($this->storage);
    actingAs(new User);

    $response = getJson(route('block_media', ['sort' => 'name', ...$filters]))->assertOk()->assertJsonPath('total', count($fileNames));

    expect(array_column($response->json('files'), 'src'))->toBe($fileNames);
})->with([
    'images' => [['type' => 'image'], ['a-both.jpg', 'b-works.jpg', 'c-paintings.jpg', 'logo.jpg', 'Unused-10.jpg']],
    'videos' => [['type' => 'video'], ['unused-9.mp4']],
    'not used' => [['unused' => 1], ['unused-9.mp4', 'Unused-10.jpg']],
    'a section with its subsections' => [['section' => 'works'], ['a-both.jpg', 'b-works.jpg', 'c-paintings.jpg']],
    'a subsection' => [['section' => 'works', 'subsection' => 'paintings'], ['a-both.jpg', 'c-paintings.jpg']],
    'a section without files' => [['section' => 'about'], []],
    'an area' => [['area' => 'header'], ['logo.jpg']],
    'a search in any case' => [['search' => 'unused'], ['unused-9.mp4', 'Unused-10.jpg']],
    'a search in a section' => [['section' => 'works', 'search' => 'paint'], ['c-paintings.jpg']],
]);

it('sorts the files, the newest first by default', function (array $filters, array $fileNames) {
    putBlockFiles($this->storage, ['Photo-9.jpg', 'art.jpg', 'photo-10.jpg']);
    actingAs(new User);

    $files = getJson(route('block_media', $filters))->assertOk()->json('files');

    expect(array_column($files, 'src'))->toBe($fileNames);
})->with([
    'default' => [[], ['photo-10.jpg', 'art.jpg', 'Photo-9.jpg']],
    'newest' => [['sort' => 'newest'], ['photo-10.jpg', 'art.jpg', 'Photo-9.jpg']],
    'oldest' => [['sort' => 'oldest'], ['Photo-9.jpg', 'art.jpg', 'photo-10.jpg']],
    'name' => [['sort' => 'name'], ['art.jpg', 'Photo-9.jpg', 'photo-10.jpg']],
]);

it('gives the files a batch at a time, 60 unless asked for another number', function () {
    putBlockFiles($this->storage, array_map(fn (int $number): string => "film-{$number}.mp4", range(1, 61)));
    actingAs(new User);

    getJson(route('block_media'))->assertOk()->assertJsonCount(60, 'files')->assertJsonPath('total', 61);
    getJson(route('block_media', ['offset' => 60]))->assertOk()->assertJsonCount(1, 'files')->assertJsonPath('files.0.src', 'film-1.mp4');
    getJson(route('block_media', ['offset' => 2, 'limit' => 2]))
        ->assertOk()
        ->assertJsonCount(2, 'files')
        ->assertJsonPath('files.0.src', 'film-59.mp4')
        ->assertJsonPath('files.1.src', 'film-58.mp4');
});

it('counts the files of the asked type in each place, whatever else is asked for', function () {
    putFilesInPlaces($this->storage);
    actingAs(new User);
    $places = [
        ['section' => 'works', 'subsection' => null, 'count' => 3],
        ['section' => 'works', 'subsection' => 'paintings', 'count' => 2],
        ['area' => 'header', 'count' => 1],
    ];

    $counts = getJson(route('block_media', ['area' => 'header', 'search' => 'logo', 'limit' => 1]))->assertOk()->json('counts');
    $imageCounts = getJson(route('block_media', ['type' => 'image']))->assertOk()->json('counts');

    expect($counts)->toMatchArray(['all' => 6, 'unused' => 2])
        ->and($counts['places'])->toEqualCanonicalizing($places)
        ->and($imageCounts)->toMatchArray(['all' => 5, 'unused' => 1]);
});

it('returns 422 for a filter it does not know', function (array $filters, string $field) {
    actingAs(new User);

    getJson(route('block_media', $filters))->assertUnprocessable()->assertJsonValidationErrors($field);
})->with([
    'a site there is none of' => [['site' => '../../etc'], 'site'],
    'a type' => [['type' => 'audio'], 'type'],
    'an area' => [['area' => 'sidebar'], 'area'],
    'a sort' => [['sort' => 'size'], 'sort'],
    'a subsection without its section' => [['subsection' => 'paintings'], 'section'],
    'an offset before the first file' => [['offset' => -1], 'offset'],
    'more files than a batch can have' => [['limit' => 201], 'limit'],
]);

/**
 * Gives a site's section "works" an entry "7" with a gallery of the given files, in the media folder "works7"
 *
 * @param  array<string, string>  $files  The files' contents by name
 * @param  string  $records  The gallery's file records, one image record for each file by default
 */
function putClassicEntry(string $siteStorage, array $files, ?string $records = null, string $mediaFolder = 'works7'): void
{
    putSections($siteStorage);
    File::ensureDirectoryExists($siteStorage . '/media/works7');

    foreach ($files as $fileName => $content) {
        File::put($siteStorage . '/media/works7/' . $fileName, $content);
    }

    $records ??= implode('', array_map(fn (string $fileName): string => "<file type=\"image\" src=\"{$fileName}\"/>", array_keys($files)));
    File::put($siteStorage . '/blog.works.xml', <<<XML
        <?xml version="1.0" encoding="utf-8"?>
        <blog section="works">
          <entry><id><![CDATA[3]]></id></entry>
          <entry><id><![CDATA[7]]></id><mediafolder><![CDATA[{$mediaFolder}]]></mediafolder><mediaCacheData type="slideshow">{$records}</mediaCacheData></entry>
        </blog>
        XML);
}

function jpeg(int $width, int $height): string
{
    return UploadedFile::fake()->image('photo.jpg', $width, $height)->getContent();
}

/**
 * The start of an MP4 video, as much as tells its type by its content
 */
function mp4(): string
{
    return "\x00\x00\x00\x18ftypmp42\x00\x00\x00\x00mp42isom\x00\x00\x00\x08free";
}

/**
 * @return array{section: string, entry: string, src: string}
 */
function entryFile(string $src, string $section = 'works', string $entry = '7'): array
{
    return ['section' => $section, 'entry' => $entry, 'src' => $src];
}

it('requires authentication to copy and to delete files', function () {
    $copy = Route::getRoutes()->getByName('block_media_copy')->gatherMiddleware();
    $delete = Route::getRoutes()->match(request()->create(route('block_media'), 'DELETE'))->gatherMiddleware();

    expect($copy)->toContain(Authenticate::class)
        ->and($delete)->toContain(Authenticate::class);
});

it('copies files of an entry for the blocks of the main site and of a subsite, in the order asked', function (string $site, string $folder) {
    $storage = $this->storage . $folder;
    putClassicEntry($storage, ['one.jpg' => jpeg(40, 30), 'two.jpg' => jpeg(20, 50)]);
    actingAs(new User);

    postJson(route('block_media_copy'), ['site' => $site, 'files' => [entryFile('two.jpg'), entryFile('one.jpg')]])
        ->assertOk()
        ->assertExactJson(['files' => [
            ['src' => 'two.jpg', 'width' => 20, 'height' => 50],
            ['src' => 'one.jpg', 'width' => 40, 'height' => 30],
        ]]);

    expect(File::get($storage . '/media/~blocks/one.jpg'))->toBe(jpeg(40, 30))
        ->and($storage . '/media/works7/one.jpg')->toBeFile();
})->with([
    'the main site' => ['', ''],
    'a subsite' => ['other', '/-sites/other'],
]);

it("copies a video with its poster, without the size of its record, which is the poster's", function () {
    putClassicEntry($this->storage, ['film.mp4' => mp4(), 'frame.jpg' => jpeg(40, 30)], '<file type="video" src="film.mp4" poster_frame="frame.jpg" width="40" height="30"/>');
    actingAs(new User);

    postJson(route('block_media_copy'), ['files' => [entryFile('film.mp4')]])
        ->assertOk()
        ->assertExactJson(['files' => [['src' => 'film.mp4', 'type' => 'video', 'poster' => 'frame.jpg']]]);

    expect($this->storage . '/media/~blocks/frame.jpg')->toBeFile();
});

it('copies a video whose poster is gone without one', function () {
    putClassicEntry($this->storage, ['film.mp4' => mp4()], '<file type="video" src="film.mp4" poster_frame="frame.jpg"/>');
    actingAs(new User);

    postJson(route('block_media_copy'), ['files' => [entryFile('film.mp4')]])
        ->assertOk()
        ->assertExactJson(['files' => [['src' => 'film.mp4', 'type' => 'video']]]);
});

it('uses the copy it has of a file, also after its section is renamed, and makes a new one once that is deleted', function () {
    putClassicEntry($this->storage, ['one.jpg' => jpeg(40, 30)]);
    linkBertaEngine($this->bertaRoot);
    writeTemplate($this->bertaRoot, 'messy');
    actingAs(new User);
    $copy = fn (string $section): string => postJson(route('block_media_copy'), ['files' => [entryFile('one.jpg', $section)]])->assertOk()->json('files.0.src');
    $files = fn (): array => array_map(basename(...), glob($this->storage . '/media/~blocks/*'));

    expect($copy('works'))->toBe('one.jpg');
    // Listing the files keeps what the index knows of them
    getJson(route('block_media'))->assertOk();
    (new SiteSectionsDataService)->saveValueByPath('/section/0/title', 'Archive');
    expect($copy('archive'))->toBe('one.jpg')
        ->and($files())->toBe(['one.jpg']);

    deleteJson(route('block_media'), ['files' => ['one.jpg']])->assertOk();
    expect($copy('archive'))->toBe('one.jpg')
        ->and($files())->toBe(['one.jpg']);
});

it('gives a copy a file name of its own when another file has the name', function () {
    putBlockFiles($this->storage, ['one.jpg'], 10, 10);
    putClassicEntry($this->storage, ['one.jpg' => jpeg(40, 30)]);
    actingAs(new User);

    postJson(route('block_media_copy'), ['files' => [entryFile('one.jpg')]])->assertOk()->assertJsonPath('files.0.src', 'one_1.jpg');
});

it('downscales the copy of an image larger than images are kept at', function () {
    putClassicEntry($this->storage, ['wide.jpg' => jpeg(5120, 1000)]);
    actingAs(new User);

    postJson(route('block_media_copy'), ['files' => [entryFile('wide.jpg')]])
        ->assertOk()
        ->assertJsonPath('files.0.width', 2560)
        ->assertJsonPath('files.0.height', 500);

    expect(getimagesize($this->storage . '/media/works7/wide.jpg')[0])->toBe(5120);
});

it("copies no file unless all are in their entries' galleries and can be shown", function (array $file, string $message) {
    putClassicEntry(
        $this->storage,
        ['one.jpg' => jpeg(40, 30), 'other.jpg' => jpeg(40, 30), 'notes.jpg' => 'Hello'],
        '<file type="image" src="one.jpg"/><file type="image" src="gone.jpg"/><file type="image" src="notes.jpg"/><file type="image" src="../../sections.xml"/>',
    );
    actingAs(new User);

    postJson(route('block_media_copy'), ['files' => [entryFile('one.jpg'), $file]])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['files.1.src' => $message]);

    expect(is_dir($this->storage . '/media/~blocks'))->toBeFalse();
})->with([
    'a file the gallery does not have' => [entryFile('other.jpg'), 'other.jpg is no longer in its entry.'],
    'a file that is gone' => [entryFile('gone.jpg'), 'gone.jpg is no longer in its entry.'],
    'a file outside the media folder' => [entryFile('../../sections.xml'), '../../sections.xml is no longer in its entry.'],
    'another entry' => [entryFile('one.jpg', entry: '3'), 'one.jpg is no longer in its entry.'],
    'a section there is none of' => [entryFile('one.jpg', '../-sites/other/works'), 'one.jpg is no longer in its entry.'],
    'a file that is not an image' => [entryFile('notes.jpg'), 'notes.jpg is not an image or video that blocks can show.'],
]);

it('copies nothing from a media folder outside those of the site', function () {
    putClassicEntry($this->storage, ['one.jpg' => jpeg(40, 30)], mediaFolder: '../media/works7');
    actingAs(new User);

    postJson(route('block_media_copy'), ['files' => [entryFile('one.jpg')]])->assertUnprocessable()->assertJsonValidationErrors('files.0.src');
});

it('returns 422 for a request to copy that is not complete', function (array $data, string $field) {
    actingAs(new User);

    postJson(route('block_media_copy'), $data)->assertUnprocessable()->assertJsonValidationErrors($field);
})->with([
    'no files' => [[], 'files'],
    'a file without its entry' => [['files' => [['section' => 'works', 'src' => 'one.jpg']]], 'files.0.entry'],
    'more files than are copied at once' => [['files' => array_fill(0, 101, entryFile('one.jpg'))], 'files'],
    'a site there is none of' => [['site' => '../../etc', 'files' => [entryFile('one.jpg')]], 'site'],
]);

it('deletes files no block uses with their smaller copies, and keeps the others', function () {
    putSections($this->storage);
    putBlockFiles($this->storage, ['1.jpg', '_480x360_1.jpg', '_960x720_1.jpg', '11.jpg', '_480x360_11.jpg', 'film.mp4', 'used.jpg', '_480x360_used.jpg']);
    putBlocks($this->storage, 'blocks.works~prints.json', [imageBlock('used.jpg')]);
    actingAs(new User);

    deleteJson(route('block_media'), ['files' => ['1.jpg', 'used.jpg', 'film.mp4', 'gone.jpg']])
        ->assertOk()
        ->assertExactJson([
            'deleted' => ['1.jpg', 'film.mp4', 'gone.jpg'],
            'kept' => [['src' => 'used.jpg', 'places' => [['section' => 'works', 'subsection' => 'prints']]]],
        ]);

    expect(array_map(basename(...), glob($this->storage . '/media/~blocks/*')))
        ->toEqualCanonicalizing(['11.jpg', '_480x360_11.jpg', 'used.jpg', '_480x360_used.jpg']);
});

it("deletes only the asked site's file", function () {
    putBlockFiles($this->storage, ['photo.jpg']);
    putBlockFiles($this->storage . '/-sites/other', ['photo.jpg']);
    actingAs(new User);

    deleteJson(route('block_media'), ['site' => 'other', 'files' => ['photo.jpg']])->assertOk()->assertJsonPath('deleted', ['photo.jpg']);

    expect($this->storage . '/media/~blocks/photo.jpg')->toBeFile()
        ->and($this->storage . '/-sites/other/media/~blocks/photo.jpg')->not->toBeFile();
});

it('returns 422 for deleting what is not a block file, and deletes nothing', function (mixed $file, string $field) {
    putBlockFiles($this->storage, ['photo.jpg', '_480x360_photo.jpg', 'notes.txt']);
    actingAs(new User);

    deleteJson(route('block_media'), ['files' => ['photo.jpg', $file]])->assertUnprocessable()->assertJsonValidationErrors($field);

    expect($this->storage . '/media/~blocks/photo.jpg')->toBeFile();
})->with([
    'a path' => ['../works7/one.jpg', 'files.1'],
    'a smaller copy' => ['_480x360_photo.jpg', 'files.1'],
    'a file of another type' => ['notes.txt', 'files.1'],
    'not a name' => [['photo.jpg'], 'files.1'],
]);
