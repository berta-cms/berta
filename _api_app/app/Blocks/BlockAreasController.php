<?php

namespace App\Blocks;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class BlockAreasController extends Controller
{
    /**
     * The blocks of an area the site shows with every section, as its header
     */
    public function show(ShowBlockAreaRequest $request): JsonResponse
    {
        return response()->json($this->dataService($request)->get());
    }

    /**
     * Saves the blocks of an area, checked and cleaned against the block definitions, and returns them as saved
     */
    public function update(UpdateBlockAreaRequest $request, BlockDocumentValidator $validator): JsonResponse
    {
        $blocks = $validator->validate($request->validated('blocks'));

        return response()->json($this->dataService($request)->save($blocks));
    }

    private function dataService(ShowBlockAreaRequest $request): BlockAreaDataService
    {
        return new BlockAreaDataService($request->validated('site') ?? '', BlockArea::from($request->validated('area')));
    }
}
