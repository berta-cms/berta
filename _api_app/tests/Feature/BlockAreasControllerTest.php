<?php

use App\Http\Middleware\Authenticate;
use App\Http\Middleware\EditorSync;
use App\Http\Middleware\SetupMiddleware;
use App\Models\User;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Route;

use function Pest\Laravel\actingAs;
use function Pest\Laravel\getJson;
use function Pest\Laravel\putJson;
use function Pest\Laravel\withoutMiddleware;

beforeEach(function () {
    $this->bertaRoot = sys_get_temp_dir() . '/berta_block_areas_api_' . uniqid();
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

function savedArea(string $site, string $area): array
{
    $file = config('app.old_berta_root') . '/storage' . ($site === '' ? '' : "/-sites/{$site}") . "/blocks-area.{$area}.json";

    return json_decode(file_get_contents($file), true);
}

// A real unauthenticated request can't run here: the guard's failure path
// logs out through the legacy engine, which isn't present in the temp root.
it('requires authentication, and saves only from an editor that has the latest changes', function (string $method) {
    $middleware = Route::getRoutes()->match(request()->create(route('block_areas'), $method))->gatherMiddleware();

    expect($middleware)->toContain(Authenticate::class)->toContain(EditorSync::class);
})->with(['GET', 'PUT']);

it('returns a row of the site title and menu as the header, and no footer, until they are saved', function () {
    actingAs(new User);

    getJson(route('block_areas', ['site' => '', 'area' => 'header']))
        ->assertOk()
        ->assertExactJson(['version' => 1, 'rev' => 0, 'blocks' => [
            ['id' => 'header-row', 'type' => 'core/group', 'attrs' => ['layout' => 'row', 'justify' => 'space-between'], 'children' => [
                ['id' => 'header-site-title', 'type' => 'core/site-title'],
                ['id' => 'header-menu', 'type' => 'core/menu'],
            ]],
        ]]);
    getJson(route('block_areas', ['site' => 'other', 'area' => 'footer']))
        ->assertOk()
        ->assertExactJson(['version' => 1, 'rev' => 0, 'blocks' => []]);
});

it('saves the areas of the main site and of a subsite, one revision on, and returns them as saved', function () {
    $header = [['id' => 'logo', 'type' => 'core/site-title', 'style' => ['color' => ['text' => 'accent']]]];
    $footer = [['id' => 'f1', 'type' => 'core/text', 'attrs' => ['text' => '<p>© Studio</p>']]];
    actingAs(new User);

    putJson(route('block_areas'), ['site' => '', 'area' => 'header', 'blocks' => $header])
        ->assertOk()
        ->assertExactJson(['version' => 1, 'rev' => 1, 'blocks' => $header]);
    putJson(route('block_areas'), ['site' => '', 'area' => 'header', 'blocks' => []])
        ->assertOk()
        ->assertExactJson(['version' => 1, 'rev' => 2, 'blocks' => []]);
    putJson(route('block_areas'), ['site' => 'other', 'area' => 'footer', 'blocks' => $footer])->assertOk();

    getJson(route('block_areas', ['site' => '', 'area' => 'header']))
        ->assertExactJson(['version' => 1, 'rev' => 2, 'blocks' => []]);
    expect(savedArea('other', 'footer'))->toBe(['version' => 1, 'rev' => 1, 'blocks' => $footer])
        ->and(is_file($this->storage . '/blocks-area.footer.json'))->toBeFalse()
        ->and(is_file($this->storage . '/-sites/other/blocks-area.header.json'))->toBeFalse();
});

it('cleans the blocks of an area as a section\'s', function () {
    actingAs(new User);

    putJson(route('block_areas'), ['site' => '', 'area' => 'footer', 'blocks' => [
        ['id' => 'f1', 'type' => 'core/text', 'attrs' => ['text' => '<p onclick="steal()">Hi<script>steal()</script></p>']],
    ]])->assertOk();

    expect(savedArea('', 'footer')['blocks'][0]['attrs']['text'])->toBe('<p>Hi</p>');
});

it('refuses blocks that are not valid, and keeps the saved ones', function () {
    $header = [['id' => 'logo', 'type' => 'core/site-title']];
    actingAs(new User);
    putJson(route('block_areas'), ['site' => '', 'area' => 'header', 'blocks' => $header])->assertOk();

    putJson(route('block_areas'), ['site' => '', 'area' => 'header', 'blocks' => [['id' => 'col', 'type' => 'core/column']]])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('blocks.0.type');

    expect(savedArea('', 'header')['blocks'])->toBe($header);
});

it('returns 422 for an area or site there is none of, or without blocks to save', function (string $method, array $data, array $errors) {
    actingAs(new User);

    $response = $method === 'GET'
        ? getJson(route('block_areas', $data))
        : putJson(route('block_areas'), $data);

    $response->assertUnprocessable()->assertJsonValidationErrors($errors);
    expect(glob($this->bertaRoot . '/*.json'))->toBe([])
        ->and(glob($this->storage . '/blocks-area.*'))->toBe([]);
})->with([
    'no area' => ['GET', ['site' => ''], ['area']],
    'an area there is none of' => ['GET', ['site' => '', 'area' => 'sidebar'], ['area']],
    'a site there is none of' => ['GET', ['site' => '..', 'area' => 'header'], ['site']],
    'saving to a site there is none of' => ['PUT', ['site' => '..', 'area' => 'header', 'blocks' => []], ['site']],
    'saving without blocks' => ['PUT', ['site' => '', 'area' => 'header'], ['blocks']],
]);
