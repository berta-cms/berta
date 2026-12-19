<?php

namespace App\Sites\Sections\Subsections;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

/**
 * Adds, changes, orders and deletes the subsections of a section. Each answer holds the section's subsections as
 * they are after the change.
 */
class SectionSubsectionsController extends Controller
{
    public function create(CreateSubsectionRequest $request): JsonResponse
    {
        $subsections = $this->subsectionsOf($request);
        $subsection = $subsections->create($request->validated('title'));

        return response()->json(['subsection' => $subsection, 'subsections' => $subsections->get()], 201);
    }

    /**
     * Changes a field of a subsection. A new title renames it, and the answer tells its name before.
     */
    public function update(UpdateSubsectionRequest $request): JsonResponse
    {
        $subsections = $this->subsectionsOf($request);
        $name = $request->validated('subsection');
        abort_if($subsections->find($name) === null, 404);

        $updated = $subsections->update($name, $request->validated('field'), $request->validated('value'));
        abort_if($updated === null, 500, 'Can\'t rename the blocks file of the subsection! Check permissions.');

        return response()->json([
            'subsection' => $updated['subsection'],
            'oldName' => $updated['oldName'],
            'subsections' => $subsections->get(),
        ]);
    }

    public function order(OrderSubsectionsRequest $request): JsonResponse
    {
        $subsections = $this->subsectionsOf($request);
        abort_unless($subsections->order($request->validated('subsections')), 422, 'The subsections must be those of the section, each once.');

        return response()->json(['subsections' => $subsections->get()]);
    }

    public function delete(DeleteSubsectionRequest $request): JsonResponse
    {
        $subsections = $this->subsectionsOf($request);
        $name = $request->validated('subsection');
        abort_if($subsections->find($name) === null, 404);
        abort_unless($subsections->delete($name), 500, 'Can\'t delete the blocks file of the subsection! Check permissions.');

        return response()->json(['subsections' => $subsections->get()]);
    }

    /**
     * The subsections of the request's section, which must be a section of the site
     */
    private function subsectionsOf(SectionSubsectionsRequest $request): SectionSubsectionsDataService
    {
        $subsections = new SectionSubsectionsDataService($request->validated('site') ?? '', $request->validated('section'));
        abort_unless($subsections->sectionExists(), 404);

        return $subsections;
    }
}
