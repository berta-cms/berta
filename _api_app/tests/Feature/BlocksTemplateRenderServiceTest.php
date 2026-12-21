<?php

use App\Configuration\SiteTemplatesConfigService;
use App\Shared\Storage;
use App\Sites\Sections\BlocksTemplateRenderService;
use App\Sites\Settings\SiteSettingsDataService;
use App\Sites\TemplateSettings\SiteTemplateSettingsDataService;
use App\User\UserModel;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\File;

beforeEach(function () {
    $this->bertaRoot = sys_get_temp_dir() . '/berta_blocks_template_' . uniqid();
    File::ensureDirectoryExists($this->bertaRoot . '/storage');
    config(['app.old_berta_root' => $this->bertaRoot]);
    linkBertaEngine($this->bertaRoot);
    givePlanFeatures($this->bertaRoot, []);
    writeTemplate($this->bertaRoot, 'blocks-0.1.0');
    // The pages show only their section's blocks, unless a test gives the site a header
    writeBlockArea($this->bertaRoot, 'header', []);
});

/**
 * @param  list<array<string, mixed>>  $blocks
 */
function writeBlockArea(string $bertaRoot, string $area, array $blocks): void
{
    file_put_contents("{$bertaRoot}/storage/blocks-area.{$area}.json", json_encode(['version' => 1, 'rev' => 1, 'blocks' => $blocks]));
}

afterEach(function () {
    File::deleteDirectory($this->bertaRoot);
});

/**
 * A page of the site's "works" or "about" section, or of a subsection of "works": "prints", or the unpublished "drafts"
 *
 * @param  array<string, mixed>  $siteTexts  The site's texts, as its heading
 * @param  array<string, mixed>  $settings  The site's general settings. The site is on a paid plan (givePlanFeatures), so
 *                                          the Berta credit is hidden unless a test shows it.
 * @param  array<string, mixed>  $prints  The fields of the "prints" subsection besides its name and title
 */
function renderBlocksSection(string $sectionSlug, array $siteTexts = [], array $settings = ['hideBertaCopyright' => 'yes'], ?string $subsection = null, array $prints = []): string
{
    $sections = [
        ['name' => 'works', 'title' => 'Works', '@attributes' => ['type' => 'default', 'published' => '1'], 'subsections' => ['subsection' => [
            ['name' => 'prints', 'title' => 'Prints', '@attributes' => ['published' => '1'], ...$prints],
            ['name' => 'drafts', 'title' => 'Drafts', '@attributes' => ['published' => '0']],
        ]]],
        ['name' => 'about', 'title' => 'About', '@attributes' => ['type' => 'default', 'published' => '1']],
    ];
    $siteSettings = (new SiteSettingsDataService)->getState();
    $siteSettings['siteTexts'] = $siteTexts + ($siteSettings['siteTexts'] ?? []);
    $siteSettings['settings'] = $settings + ($siteSettings['settings'] ?? []);

    return (string) (new BlocksTemplateRenderService)->render(
        Request::create("/{$sectionSlug}/"),
        [],
        '',
        $sections,
        $sectionSlug,
        $subsection,
        [],
        [],
        $siteSettings,
        (new SiteTemplateSettingsDataService('', 'blocks-0.1.0'))->getState(),
        (new SiteTemplatesConfigService)->getDefaults(),
        new UserModel,
        new Storage,
        false,
        false,
        false,
    );
}

it('renders the section blocks inside the site wrapper of a responsive page', function () {
    file_put_contents($this->bertaRoot . '/storage/blocks.about.json', json_encode([
        'version' => 1,
        'rev' => 1,
        'blocks' => [
            ['id' => 'h1', 'type' => 'core/heading', 'attrs' => ['text' => 'About us', 'level' => 1]],
            ['id' => 'p1', 'type' => 'core/text', 'attrs' => ['text' => '<p>We make things.</p>']],
        ],
    ]));

    $html = renderBlocksSection('about');

    expect($html)->toContain('<body class="xContent-about xSectionType-default">')
        ->toContain('<meta name="viewport"')
        ->toContain('/_templates/blocks-0.1.0/style.css')
        ->and(preg_replace('/\s+/', '', $html))->toContain(
            '<divclass="bb-site"><mainclass="bb-section"><h1class="bbbb-heading">Aboutus</h1><divclass="bbbb-text"><p>Wemakethings.</p></div></main></div>'
        );
});

it('renders the style sheet of the blocks\' design options in the site wrapper, before the section', function () {
    file_put_contents($this->bertaRoot . '/storage/blocks.about.json', json_encode([
        'version' => 1,
        'rev' => 1,
        'blocks' => [
            ['id' => 'h1', 'type' => 'core/heading', 'attrs' => ['text' => 'About us'], 'style' => ['color' => ['text' => 'accent']]],
        ],
    ]));

    expect(preg_replace('/\s+/', ' ', renderBlocksSection('about')))->toContain(
        '<div class="bb-site"> <style>.bb-site .bb-s-h1 { --bb-color-text: var(--bb-palette-accent); color: var(--bb-palette-accent); }</style> '
        . '<main class="bb-section"> <h2 class="bb bb-heading bb-s-h1">About us</h2>'
    );
});

it('renders no style sheet when no block has design options', function () {
    file_put_contents($this->bertaRoot . '/storage/blocks.about.json', json_encode([
        'blocks' => [['id' => 'h1', 'type' => 'core/heading', 'attrs' => ['text' => 'About us']]],
    ]));

    expect(renderBlocksSection('about'))->not->toContain('<style>');
});

it('renders no blocks for an address that is not a section of the site', function () {
    file_put_contents($this->bertaRoot . '/storage/blocks.missing.json', json_encode([
        'blocks' => [['id' => 'h1', 'type' => 'core/heading', 'attrs' => ['text' => 'Not a section']]],
    ]));

    $html = renderBlocksSection('missing');

    expect($html)->toContain('<body class="xSectionType-default">')
        ->not->toContain('Not a section');
});

it('renders the site title and menu of the site the page is of, the page\'s section marked', function () {
    file_put_contents($this->bertaRoot . '/storage/blocks.about.json', json_encode([
        'version' => 1,
        'rev' => 1,
        'blocks' => [
            ['id' => 't', 'type' => 'core/site-title'],
            ['id' => 'm', 'type' => 'core/menu'],
        ],
    ]));

    $html = preg_replace('/\s+/', '', renderBlocksSection('about', ['siteHeading' => 'Studio']));

    expect($html)->toContain('<pclass="bbbb-site-title"><ahref="/">Studio</a></p>')
        ->toContain('<li><ahref="/">Works</a></li><li><ahref="/about/"aria-current="page">About</a></li>');
});

it('renders a row of the site title and menu in the header of a site that never saved its header', function () {
    unlink($this->bertaRoot . '/storage/blocks-area.header.json');
    file_put_contents($this->bertaRoot . '/storage/blocks.about.json', json_encode([
        'blocks' => [['id' => 'h1', 'type' => 'core/heading', 'attrs' => ['text' => 'About us']]],
    ]));

    $html = preg_replace('/\s+/', '', renderBlocksSection('about', ['siteHeading' => 'Studio']));

    expect($html)->toContain(
        '<headerclass="bb-header"><divclass="bbbb-groupbb-rowbb-justify-space-between"><pclass="bbbb-site-title"><ahref="/">Studio</a></p><navclass="bbbb-menubb-menu-auto"aria-label="Menu">'
    )
        ->toContain('</nav></div></header><mainclass="bb-section"><h2class="bbbb-heading">Aboutus</h2></main>')
        ->not->toContain('<footer');
});

it('renders the saved header and footer around the section, with their design options in the page\'s style sheet', function () {
    writeBlockArea($this->bertaRoot, 'header', [
        ['id' => 'logo', 'type' => 'core/site-title', 'style' => ['color' => ['text' => 'accent']]],
    ]);
    writeBlockArea($this->bertaRoot, 'footer', [
        ['id' => 'f1', 'type' => 'core/text', 'attrs' => ['text' => '<p>© Studio</p>']],
    ]);
    file_put_contents($this->bertaRoot . '/storage/blocks.about.json', json_encode([
        'blocks' => [['id' => 'h1', 'type' => 'core/heading', 'attrs' => ['text' => 'About us'], 'style' => ['color' => ['text' => 'muted']]]],
    ]));

    $html = preg_replace('/\s+/', ' ', renderBlocksSection('about', ['siteHeading' => 'Studio']));

    expect($html)->toContain(
        '<header class="bb-header"> <p class="bb bb-site-title bb-s-logo"><a href="/">Studio</a></p> </header> '
        . '<main class="bb-section"> <h2 class="bb bb-heading bb-s-h1">About us</h2> </main> '
        . '<footer class="bb-footer"> <div class="bb bb-text"><p>© Studio</p></div> </footer>'
    )
        ->toContain('.bb-site .bb-s-logo {')
        ->toContain('.bb-site .bb-s-h1 {');
});

it('renders the header and footer on a page that is not of a section', function () {
    writeBlockArea($this->bertaRoot, 'footer', [
        ['id' => 'f1', 'type' => 'core/text', 'attrs' => ['text' => '<p>© Studio</p>']],
    ]);

    expect(preg_replace('/\s+/', ' ', renderBlocksSection('missing')))
        ->toContain('<main class="bb-section"> </main> <footer class="bb-footer"> <div class="bb bb-text"><p>© Studio</p></div> </footer>');
});

it('ends the footer with the Berta credit, also without footer blocks', function () {
    $html = preg_replace('/\s+/', ' ', renderBlocksSection('about', [], ['hideBertaCopyright' => 'no']));

    expect($html)->toContain(
        '</main> <footer class="bb-footer"> <p class="bb-berta-copyright">Built with <a href="https://www.berta.me/"'
    );
});

it('hides the Berta credit only on a paid plan that hides it', function (string $plan, string $hideBertaCopyright, bool $isShown) {
    file_put_contents($this->bertaRoot . '/engine/plan', $plan);

    $html = renderBlocksSection('about', [], ['hideBertaCopyright' => $hideBertaCopyright]);

    expect(str_contains($html, 'bb-berta-copyright'))->toBe($isShown)
        ->and(str_contains($html, '<footer'))->toBe($isShown);
})->with([
    'paid plan, hidden' => ['2', 'yes', false],
    'paid plan, shown' => ['2', 'no', true],
    'free plan, hidden' => ['1', 'yes', true],
]);

it('renders a subsection\'s own blocks, its section and itself marked in the menu', function () {
    writeBlockArea($this->bertaRoot, 'header', [['id' => 'm', 'type' => 'core/menu']]);
    file_put_contents($this->bertaRoot . '/storage/blocks.works.json', json_encode([
        'blocks' => [['id' => 'h1', 'type' => 'core/heading', 'attrs' => ['text' => 'All works']]],
    ]));
    file_put_contents($this->bertaRoot . '/storage/blocks.works~prints.json', json_encode([
        'blocks' => [['id' => 'h1', 'type' => 'core/heading', 'attrs' => ['text' => 'Prints for sale']]],
    ]));

    $html = renderBlocksSection('works', subsection: 'prints');

    expect($html)->toContain('<body class="xContent-works xSubsection-prints xSectionType-default">')
        ->toContain('Prints for sale')
        ->not->toContain('All works')
        ->toContain('<a href="/" aria-current="true">Works</a>')
        ->toContain('<a href="/works/prints/" aria-current="page">Prints</a>')
        ->not->toContain('Drafts');
});

it('renders the section\'s own page for a tag that is not one of its subsections', function () {
    file_put_contents($this->bertaRoot . '/storage/blocks.works.json', json_encode([
        'blocks' => [['id' => 'h1', 'type' => 'core/heading', 'attrs' => ['text' => 'All works']]],
    ]));
    file_put_contents($this->bertaRoot . '/storage/blocks.about~prints.json', json_encode([
        'blocks' => [['id' => 'h1', 'type' => 'core/heading', 'attrs' => ['text' => 'Not a subsection']]],
    ]));

    $html = renderBlocksSection('about', subsection: 'prints');

    expect($html)->toContain('<body class="xContent-about xSectionType-default">')
        ->not->toContain('Not a subsection');
});

it('titles a subsection\'s page with the site\'s page title, the section\'s and its own, or with its SEO title', function (array $prints, string $title, string $description) {
    $html = renderBlocksSection('works', subsection: 'prints', prints: $prints);

    expect($html)->toContain("<title>{$title}</title>")
        ->toContain("<meta name=\"description\" content=\"{$description}\"");
})->with([
    'without SEO fields' => [[], 'berta / Works / Prints', 'Personal portfolio built with Berta'],
    'with SEO fields' => [['seoTitle' => 'Prints for sale', 'seoDescription' => 'Signed prints'], 'Prints for sale', 'Signed prints'],
]);

it('keeps search engines away from an unpublished subsection', function () {
    expect(renderBlocksSection('works', subsection: 'drafts'))->toContain('noindex')
        ->and(renderBlocksSection('works', subsection: 'prints'))->not->toContain('noindex');
});
