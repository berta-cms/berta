<?php

namespace App\Blocks;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class BlockMediaController extends Controller
{
    /**
     * A batch of the files of the site's blocks, with the places that use each (BlockMediaList)
     */
    public function index(ShowBlockMediaRequest $request): JsonResponse
    {
        $filters = $request->validated();

        return response()->json((new BlockMediaList($filters['site'] ?? ''))->get([...$filters, 'unused' => $request->boolean('unused')]));
    }

    /**
     * Keeps an uploaded image, or a video of a gallery, and returns its file name, and an image's size, for the
     * block's attributes
     */
    public function upload(UploadBlockMediaRequest $request): JsonResponse
    {
        $media = new BlockMediaDataService($request->validated('site') ?? '');
        $file = $request->file('file');

        return response()->json($request->isVideo() ? $media->uploadVideo($file) : $media->uploadImage($file));
    }

    /**
     * Copies files of the galleries of the site's entries for its blocks, and returns the copies in the order asked,
     * each as an upload is returned
     */
    public function copy(CopyBlockMediaRequest $request): JsonResponse
    {
        $media = new BlockMediaDataService($request->validated('site') ?? '');

        return response()->json(['files' => array_map($media->copyEntryFile(...), $request->entryFiles())]);
    }

    /**
     * Deletes files no block uses. Those that are used, as since the editor listed them, are kept and returned with
     * the places that use them.
     */
    public function delete(DeleteBlockMediaRequest $request): JsonResponse
    {
        $media = new BlockMediaDataService($request->validated('site') ?? '');

        return response()->json($media->delete($request->validated('files')));
    }
}
