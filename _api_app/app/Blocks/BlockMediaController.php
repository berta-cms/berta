<?php

namespace App\Blocks;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class BlockMediaController extends Controller
{
    /**
     * Keeps an uploaded image for an image block, and returns its file name and size for the block's attributes
     */
    public function upload(UploadBlockMediaRequest $request): JsonResponse
    {
        $media = new BlockMediaDataService($request->validated('site') ?? '');

        return response()->json($media->uploadImage($request->file('file')));
    }
}
