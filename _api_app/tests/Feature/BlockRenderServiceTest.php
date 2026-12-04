<?php

use App\Blocks\BlockRenderService;

it('renders a heading at its level', function () {
    $html = (new BlockRenderService)->render([
        ['id' => 'h1', 'type' => 'core/heading', 'attrs' => ['text' => 'Hello', 'level' => 3]],
    ]);

    expect($html)->toContain('<h3 class="bb bb-heading">Hello</h3>');
});

it('falls back to a second level heading when the level is not 1 to 6', function (mixed $level) {
    $html = (new BlockRenderService)->render([
        ['id' => 'h1', 'type' => 'core/heading', 'attrs' => ['text' => 'Hello', 'level' => $level]],
    ]);

    expect($html)->toContain('<h2 class="bb bb-heading">Hello</h2>');
})->with([7, '1 onclick="alert(1)"', null]);

it('escapes the heading text', function () {
    $html = (new BlockRenderService)->render([
        ['id' => 'h1', 'type' => 'core/heading', 'attrs' => ['text' => '<script>alert("xss")</script>', 'level' => 2]],
    ]);

    expect($html)->toContain('&lt;script&gt;')
        ->not->toContain('<script>');
});

it('renders the paragraph text with its inline formatting', function () {
    $html = (new BlockRenderService)->render([
        ['id' => 'p1', 'type' => 'core/paragraph', 'attrs' => ['text' => 'Some <strong>bold</strong> text']],
    ]);

    expect($html)->toContain('<p class="bb bb-paragraph">Some <strong>bold</strong> text</p>');
});

it('adds the alignment class only for wide and full alignment', function (string $align, string $classes) {
    $html = (new BlockRenderService)->render([
        ['id' => 'p1', 'type' => 'core/paragraph', 'attrs' => ['text' => 'Text', 'align' => $align]],
    ]);

    expect($html)->toContain("<p class=\"{$classes}\">");
})->with([
    ['wide', 'bb bb-paragraph bb-align-wide'],
    ['full', 'bb bb-paragraph bb-align-full'],
    ['center" onclick="alert(1)', 'bb bb-paragraph'],
]);

it('leaves out blocks of unknown types and keeps the others in order', function () {
    $html = (new BlockRenderService)->render([
        ['id' => 'a', 'type' => 'core/heading', 'attrs' => ['text' => 'First']],
        ['id' => 'b', 'type' => 'core/unknown'],
        ['id' => 'c', 'type' => 'core/../Sites/Sections/blocksTemplate'],
        ['id' => 'd', 'type' => 'other/heading'],
        ['id' => 'e'],
        ['id' => 'f', 'type' => 'core/paragraph', 'attrs' => ['text' => 'Last']],
    ]);

    expect(preg_replace('/\s+/', '', $html))->toBe('<h2class="bbbb-heading">First</h2><pclass="bbbb-paragraph">Last</p>');
});
