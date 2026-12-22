<?php

use App\Http\Middleware\SetupMiddleware;
use App\Models\User;
use Illuminate\Support\Facades\File;

use function Pest\Laravel\actingAs;
use function Pest\Laravel\getJson;
use function Pest\Laravel\withoutMiddleware;

beforeEach(function () {
    $this->bertaRoot = sys_get_temp_dir() . '/berta_state_api_' . uniqid();
    File::ensureDirectoryExists($this->bertaRoot . '/storage');

    // The templates and the engine's version come from the real root
    foreach (['_templates', '_themes', 'engine'] as $folder) {
        symlink(realpath(config('app.old_berta_root') . '/' . $folder), $this->bertaRoot . '/' . $folder);
    }

    config(['app.old_berta_root' => $this->bertaRoot]);

    // SetupMiddleware reconciles the real .env file on every request.
    withoutMiddleware(SetupMiddleware::class);
});

afterEach(function () {
    File::deleteDirectory($this->bertaRoot);
});

it('gives the editor the block types with the settings of their inspector', function () {
    actingAs(new User);

    getJson('/v1/state')
        ->assertOk()
        ->assertJsonPath('blockTypes.core/heading.title', 'Heading')
        ->assertJsonPath('blockTypes.core/heading.attributes.level.setting.format', 'select')
        ->assertJsonPath('blockTypes.core/image.attributes.alt.setting.title', 'Alternative text')
        ->assertJsonMissingPath('blockTypes.core/image.attributes.src.setting');
});
