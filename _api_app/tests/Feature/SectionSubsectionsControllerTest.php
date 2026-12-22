<?php

use App\Events\SectionUpdated;
use App\Http\Middleware\Authenticate;
use App\Http\Middleware\EditorSync;
use App\Http\Middleware\SetupMiddleware;
use App\Models\User;
use App\Sites\Sections\SiteSectionsDataService;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Route;

use function Pest\Laravel\actingAs;
use function Pest\Laravel\deleteJson;
use function Pest\Laravel\patchJson;
use function Pest\Laravel\postJson;
use function Pest\Laravel\putJson;
use function Pest\Laravel\withoutMiddleware;

beforeEach(function () {
    $this->bertaRoot = sys_get_temp_dir() . '/berta_section_subsections_api_' . uniqid();
    $this->storage = $this->bertaRoot . '/storage';
    File::ensureDirectoryExists($this->storage . '/-sites/other');
    config(['app.old_berta_root' => $this->bertaRoot]);

    file_put_contents(
        $this->storage . '/sections.xml',
        '<?xml version="1.0" encoding="utf-8"?><sections>'
        . '<section published="1"><name><![CDATA[works]]></name><title><![CDATA[Works]]></title>'
        . '<subsections>'
        . '<subsection published="1"><name><![CDATA[paintings]]></name><title><![CDATA[Paintings]]></title></subsection>'
        . '<subsection published="0"><name><![CDATA[prints]]></name><title><![CDATA[Prints]]></title></subsection>'
        . '</subsections></section>'
        . '<section published="1"><name><![CDATA[about]]></name><title><![CDATA[About]]></title></section>'
        . '</sections>',
    );
    file_put_contents($this->storage . '/-sites/other/sections.xml', '<?xml version="1.0" encoding="utf-8"?><sections><section><name><![CDATA[works]]></name></section></sections>');
    file_put_contents(
        $this->storage . '/-sites/sites.xml',
        '<?xml version="1.0" encoding="utf-8"?><sites><site published="1"><name></name></site><site published="1"><name>other</name></site></sites>',
    );

    // SetupMiddleware reconciles the real .env file on every request.
    withoutMiddleware(SetupMiddleware::class);
    Event::fake([SectionUpdated::class]);
    actingAs(new User);
});

afterEach(function () {
    File::deleteDirectory($this->bertaRoot);
});

/**
 * @return list<array{name: string, title: string, published: string}>
 */
function subsectionsOf(string $section, string $site = ''): array
{
    $sections = new SiteSectionsDataService($site);

    return array_map(fn (array $subsection) => [
        'name' => $subsection['name'],
        'title' => $subsection['title'] ?? '',
        'published' => $subsection['@attributes']['published'] ?? '',
    ], $sections->subsectionsOf($sections->get($section)));
}

function subsectionBlocks(string $text): string
{
    return json_encode(['version' => 1, 'rev' => 1, 'blocks' => [['id' => 'h1', 'type' => 'core/heading', 'attrs' => ['text' => $text]]]]);
}

// A real unauthenticated request can't run here: the guard's failure path
// logs out through the legacy engine, which isn't present in the temp root.
it('requires authentication and checks that the editor has seen the latest changes', function () {
    $middleware = Route::getRoutes()->getByName('section_subsections')->gatherMiddleware();

    expect($middleware)->toContain(Authenticate::class)->toContain(EditorSync::class);
});

it('adds a published subsection after the others, named after its title', function () {
    postJson(route('section_subsections'), ['site' => '', 'section' => 'works', 'title' => ' Sketch Books '])
        ->assertCreated()
        ->assertJsonPath('subsection.name', 'sketch-books')
        ->assertJsonPath('subsection.title', 'Sketch Books')
        ->assertJsonPath('subsections.2.name', 'sketch-books');

    expect(subsectionsOf('works'))->toBe([
        ['name' => 'paintings', 'title' => 'Paintings', 'published' => '1'],
        ['name' => 'prints', 'title' => 'Prints', 'published' => '0'],
        ['name' => 'sketch-books', 'title' => 'Sketch Books', 'published' => '1'],
    ]);
    Event::assertDispatched(SectionUpdated::class);
});

it('gives a subsection a name no other subsection of the section has', function () {
    postJson(route('section_subsections'), ['site' => '', 'section' => 'works', 'title' => 'Paintings'])
        ->assertJsonPath('subsection.name', 'paintings-1');
    postJson(route('section_subsections'), ['site' => '', 'section' => 'works', 'title' => 'Paintings'])
        ->assertJsonPath('subsection.name', 'paintings-2');
    postJson(route('section_subsections'), ['site' => '', 'section' => 'about', 'title' => 'Paintings'])
        ->assertJsonPath('subsection.name', 'paintings');
});

it('adds a subsection to a section of a subsite', function () {
    postJson(route('section_subsections'), ['site' => 'other', 'section' => 'works', 'title' => 'Prints'])->assertCreated();

    expect(subsectionsOf('works', 'other'))->toBe([['name' => 'prints', 'title' => 'Prints', 'published' => '1']]);
});

it('adds an untitled subsection, named untitled', function (array $title) {
    postJson(route('section_subsections'), ['site' => '', 'section' => 'works', ...$title])
        ->assertCreated()
        ->assertJsonPath('subsection.name', 'untitled')
        ->assertJsonPath('subsection.title', '');
    postJson(route('section_subsections'), ['site' => '', 'section' => 'works', ...$title])
        ->assertJsonPath('subsection.name', 'untitled-1');

    expect(subsectionsOf('works')[2])->toBe(['name' => 'untitled', 'title' => '', 'published' => '1']);
})->with([
    'no title' => [[]],
    'an empty title' => [['title' => ' ']],
]);

it('refuses a subsection of a site or section that is not there', function (array $body, int $status) {
    postJson(route('section_subsections'), ['site' => '', 'section' => 'works', 'title' => 'Prints', ...$body])->assertStatus($status);

    expect(subsectionsOf('works'))->toHaveCount(2);
})->with([
    'a site that is not there' => [['site' => '../other'], 422],
    'a section that is not there' => [['section' => 'missing'], 404],
]);

it('renames a subsection with its title, its blocks going with it', function () {
    file_put_contents($this->storage . '/blocks.works~paintings.json', subsectionBlocks('Paintings'));

    patchJson(route('section_subsections'), ['site' => '', 'section' => 'works', 'subsection' => 'paintings', 'field' => 'title', 'value' => 'Oil paintings'])
        ->assertOk()
        ->assertJsonPath('subsection.name', 'oil-paintings')
        ->assertJsonPath('oldName', 'paintings');

    expect(subsectionsOf('works')[0])->toBe(['name' => 'oil-paintings', 'title' => 'Oil paintings', 'published' => '1'])
        ->and(file_get_contents($this->storage . '/blocks.works~oil-paintings.json'))->toBe(subsectionBlocks('Paintings'))
        ->and($this->storage . '/blocks.works~paintings.json')->not->toBeFile();
});

it('keeps the name of a subsection whose title only changes its case', function () {
    patchJson(route('section_subsections'), ['site' => '', 'section' => 'works', 'subsection' => 'paintings', 'field' => 'title', 'value' => 'PAINTINGS'])
        ->assertJsonPath('subsection.name', 'paintings')
        ->assertJsonPath('oldName', null);
});

it('changes the SEO fields of a subsection and whether it is published', function () {
    patchJson(route('section_subsections'), ['site' => '', 'section' => 'works', 'subsection' => 'prints', 'field' => 'seoTitle', 'value' => ' Prints for sale '])
        ->assertJsonPath('subsection.seoTitle', 'Prints for sale');
    patchJson(route('section_subsections'), ['site' => '', 'section' => 'works', 'subsection' => 'prints', 'field' => 'seoDescription', 'value' => null])
        ->assertJsonPath('subsection.seoDescription', '');
    patchJson(route('section_subsections'), ['site' => '', 'section' => 'works', 'subsection' => 'prints', 'field' => 'published', 'value' => true])
        ->assertJsonPath('subsection.@attributes.published', '1');
    patchJson(route('section_subsections'), ['site' => '', 'section' => 'works', 'subsection' => 'paintings', 'field' => 'published', 'value' => false])
        ->assertJsonPath('subsection.@attributes.published', '0');

    $prints = (new SiteSectionsDataService)->subsectionsOf((new SiteSectionsDataService)->get('works'))[1];

    expect($prints['seoTitle'])->toBe('Prints for sale')
        ->and($prints['@attributes']['published'])->toBe('1');
});

it('names a subsection untitled when its title is cleared', function () {
    file_put_contents($this->storage . '/blocks.works~paintings.json', subsectionBlocks('Paintings'));

    patchJson(route('section_subsections'), ['site' => '', 'section' => 'works', 'subsection' => 'paintings', 'field' => 'title', 'value' => ' '])
        ->assertOk()
        ->assertJsonPath('subsection.name', 'untitled')
        ->assertJsonPath('oldName', 'paintings');

    expect(subsectionsOf('works')[0])->toBe(['name' => 'untitled', 'title' => '', 'published' => '1'])
        ->and(file_get_contents($this->storage . '/blocks.works~untitled.json'))->toBe(subsectionBlocks('Paintings'));
});

it('refuses a change to a field it does not have, or a subsection that is not there', function (array $body, int $status) {
    patchJson(route('section_subsections'), ['site' => '', 'section' => 'works', 'subsection' => 'paintings', ...$body])->assertStatus($status);

    expect(subsectionsOf('works')[0])->toBe(['name' => 'paintings', 'title' => 'Paintings', 'published' => '1']);
})->with([
    'a field it does not have' => [['field' => 'name', 'value' => 'other'], 422],
    'published that is not yes or no' => [['field' => 'published', 'value' => 'maybe'], 422],
    'a subsection that is not there' => [['subsection' => 'missing', 'field' => 'title', 'value' => 'Other'], 404],
]);

it('puts the subsections in a new order', function () {
    putJson(route('section_subsections'), ['site' => '', 'section' => 'works', 'subsections' => ['prints', 'paintings']])
        ->assertOk()
        ->assertJsonPath('subsections.0.name', 'prints');

    expect(array_column(subsectionsOf('works'), 'name'))->toBe(['prints', 'paintings']);
});

it('refuses an order that is not of all the subsections, each once', function (array $names, int $status) {
    putJson(route('section_subsections'), ['site' => '', 'section' => 'works', 'subsections' => $names])->assertStatus($status);

    expect(array_column(subsectionsOf('works'), 'name'))->toBe(['paintings', 'prints']);
})->with([
    'one missing' => [['prints'], 422],
    'one twice' => [['prints', 'prints'], 422],
    'one that is not there' => [['prints', 'drawings'], 422],
]);

it('deletes a subsection with its blocks', function () {
    file_put_contents($this->storage . '/blocks.works~prints.json', subsectionBlocks('Prints'));

    deleteJson(route('section_subsections'), ['site' => '', 'section' => 'works', 'subsection' => 'prints'])
        ->assertOk()
        ->assertJsonCount(1, 'subsections');

    expect(array_column(subsectionsOf('works'), 'name'))->toBe(['paintings'])
        ->and($this->storage . '/blocks.works~prints.json')->not->toBeFile();
});

it('leaves no empty subsections element after deleting the last subsection', function () {
    deleteJson(route('section_subsections'), ['site' => '', 'section' => 'works', 'subsection' => 'prints']);
    deleteJson(route('section_subsections'), ['site' => '', 'section' => 'works', 'subsection' => 'paintings']);

    expect(file_get_contents($this->storage . '/sections.xml'))->not->toContain('subsection');
});

it('returns 404 for deleting a subsection that is not there', function () {
    deleteJson(route('section_subsections'), ['site' => '', 'section' => 'works', 'subsection' => 'missing'])->assertNotFound();
});
