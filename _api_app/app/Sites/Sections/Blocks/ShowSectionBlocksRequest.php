<?php

namespace App\Sites\Sections\Blocks;

use Illuminate\Foundation\Http\FormRequest;

class ShowSectionBlocksRequest extends FormRequest
{
    /**
     * @return array<string, array<int, string>>
     */
    public function rules(): array
    {
        return [
            // The default site's slug is an empty string, which arrives as null.
            'site' => ['nullable', 'string'],
            'section' => ['required', 'string'],
        ];
    }
}
