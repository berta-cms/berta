<?php

namespace App\Blocks;

use App\Sites\SitesDataService;
use Illuminate\Foundation\Http\FormRequest;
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
            'file' => [
                'required',
                'file',
                'max:' . config('app.image_max_file_size'),
                'mimes:' . implode(',', config('app.image_mimes')),
                'not_corrupted_image',
            ],
        ];
    }
}
