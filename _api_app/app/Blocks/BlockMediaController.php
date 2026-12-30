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
}
