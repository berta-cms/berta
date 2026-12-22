<?php

namespace App\Sites\Sections\Blocks;

use App\Blocks\BlockDocumentValidator;
use App\Http\Controllers\Controller;
use App\Sites\Sections\Subsections\SectionSubsectionsDataService;
use Illuminate\Http\JsonResponse;

class SectionBlocksController extends Controller
{
    /**
     * The blocks of a section or of one of its subsections. Only a section or subsection of the site is read, so the
     * request can't name another file.
     */
    public function show(ShowSectionBlocksRequest $request): JsonResponse
    {
        return response()->json($this->blocksOf($request)->get());
    }

    /**
     * Saves the blocks of a section or subsection, checked and cleaned against the block definitions, and returns
     * them as saved.
     */
    public function update(UpdateSectionBlocksRequest $request, BlockDocumentValidator $validator): JsonResponse
    {
        $blocks = $validator->validate($request->validated('blocks'));

        return response()->json($this->blocksOf($request)->save($blocks));
    }

    private function blocksOf(ShowSectionBlocksRequest|UpdateSectionBlocksRequest $request): SectionBlocksDataService
    {
        $site = $request->validated('site') ?? '';
        $section = $request->validated('section');
        $subsection = $request->validated('subsection');
        $subsections = new SectionSubsectionsDataService($site, $section);
        abort_unless($subsections->sectionExists(), 404);
        abort_if($subsection !== null && $subsections->find($subsection) === null, 404);

        return new SectionBlocksDataService($site, $section, subsectionName: $subsection);
    }
}
