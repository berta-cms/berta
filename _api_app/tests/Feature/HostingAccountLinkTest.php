<?php

use App\Http\Middleware\SetupMiddleware;
use Illuminate\Support\Facades\File;

use function Pest\Laravel\getJson;
use function Pest\Laravel\postJson;
use function Pest\Laravel\withoutMiddleware;

beforeEach(function () {
    $this->bertaRoot = sys_get_temp_dir() . '/berta-hosting-account-' . uniqid();
    File::ensureDirectoryExists($this->bertaRoot . '/storage');
    linkBertaEngine($this->bertaRoot);
    givePlanFeatures($this->bertaRoot, []);
    config(['app.old_berta_root' => $this->bertaRoot]);

    // SetupMiddleware reconciles the real .env file on every request.
    withoutMiddleware(SetupMiddleware::class);
    // Without it a fresh checkout has no key to sign the login's token with.
    config(['app.key' => str_repeat('k', 32)]);

    // The legacy login reads it directly, and keeps the user in the PHP session
    $_SERVER['REMOTE_ADDR'] = '127.0.0.1';
});

afterEach(function () {
    unset($_SERVER['REMOTE_ADDR'], $_SESSION['_berta__user']);
    File::deleteDirectory($this->bertaRoot);
});

function logInToEditor()
{
    return postJson(route('login'), ['auth_user' => 'owner', 'auth_pass' => 'password'])->assertOk();
}

it('links to the hosting account page and keeps the login form on the login url', function () {
    File::put($this->bertaRoot . '/engine/hosting', json_encode([
        'login' => 'https://hosting.test/remote-login',
        'account' => 'https://hosting.test/settings/profile',
    ]));

    logInToEditor()->assertJsonPath('data.accountUrl', 'https://hosting.test/settings/profile');
    getJson(route('meta'))
        ->assertJsonPath('data.loginUrl', 'https://hosting.test/remote-login')
        ->assertJsonPath('data.isBertaHosting', true);
});

it('has no account link when the hosting config has no account url', function () {
    File::put($this->bertaRoot . '/engine/hosting', json_encode(['login' => 'https://hosting.test/log-in']));

    logInToEditor()->assertJsonPath('data.accountUrl', false);
    getJson(route('meta'))->assertJsonPath('data.isBertaHosting', true);
});

it('has no hosting account link when Berta is self-hosted', function () {
    File::delete($this->bertaRoot . '/engine/hosting');

    logInToEditor()->assertJsonPath('data.accountUrl', false);
    getJson(route('meta'))->assertJsonPath('data.isBertaHosting', false);
});
