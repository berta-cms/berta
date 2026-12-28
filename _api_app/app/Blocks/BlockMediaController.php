<?php

namespace App\Blocks;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class BlockMediaController extends Controller
{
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
