<?php

namespace App\Sites\Sections\Blocks;

use App\Blocks\BlockDocumentValidator;
use App\Http\Controllers\Controller;
use App\Sites\Sections\SiteSectionsDataService;
use Illuminate\Http\JsonResponse;

class SectionBlocksController extends Controller
{
    /**
     * The blocks of a section. Only a section of the site is read, so the request can't name another file.
     */
    public function show(ShowSectionBlocksRequest $request): JsonResponse
    {
        $site = $request->validated('site') ?? '';
        $section = $request->validated('section');
        abort_if((new SiteSectionsDataService($site))->get($section) === null, 404);

        return response()->json((new SectionBlocksDataService($site, $section))->get());
    }

    /**
     * Saves the blocks of a section, checked and cleaned against the block definitions, and returns them as saved.
     */
    public function update(UpdateSectionBlocksRequest $request, BlockDocumentValidator $validator): JsonResponse
    {
        $site = $request->validated('site') ?? '';
        $section = $request->validated('section');
        abort_if((new SiteSectionsDataService($site))->get($section) === null, 404);

        $blocks = $validator->validate($request->validated('blocks'));

        return response()->json((new SectionBlocksDataService($site, $section))->save($blocks));
    }
}
