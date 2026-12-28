<?php

use App\Http\Middleware\Authenticate;
use App\Http\Middleware\SetupMiddleware;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Route;

use function Pest\Laravel\actingAs;
use function Pest\Laravel\postJson;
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
