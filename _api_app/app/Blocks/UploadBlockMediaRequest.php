<?php

namespace App\Blocks;

use App\Sites\SitesDataService;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\UploadedFile;
use Illuminate\Validation\Rule;

class UploadBlockMediaRequest extends FormRequest
{
    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        $siteNames = array_column((new SitesDataService)->get(), 'name');

        return [
            // The default site's slug is an empty string, which arrives as null. Only a site's own name is taken, as
            // it is part of the path the file is kept at.
            'site' => ['nullable', 'string', Rule::in($siteNames)],
            'file' => $this->isVideo()
                ? [
                    'required',
                    'file',
                    'max:' . config('app.video_max_file_size'),
                    'mimes:' . implode(',', config('app.video_mimes')),
                ]
                : [
                    'required',
                    'file',
                    'max:' . config('app.image_max_file_size'),
                    'mimes:' . implode(',', config('app.image_mimes')),
                    'not_corrupted_image',
                ],
        ];
    }

    /**
     * Whether the upload is a video, by its content, as a gallery holds; any other file is checked as an image
     */
    public function isVideo(): bool
    {
        $file = $this->file('file');

        return $file instanceof UploadedFile && in_array($file->guessExtension(), config('app.video_mimes'), true);
    }
}
