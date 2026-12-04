<?php

use App\Http\Middleware\Authenticate;
use App\Http\Middleware\SetupMiddleware;
use App\Models\User;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Route;

use function Pest\Laravel\actingAs;
use function Pest\Laravel\getJson;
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
