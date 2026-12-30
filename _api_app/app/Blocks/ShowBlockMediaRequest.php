<?php

namespace App\Blocks;

use App\Sites\SitesDataService;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ShowBlockMediaRequest extends FormRequest
{
    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            // The default site's slug is an empty string, which arrives as null. Only a site's own name is taken, as
            // it is part of the path the files are kept at.
            'site' => ['nullable', 'string', Rule::in(array_column((new SitesDataService)->get(), 'name'))],
            'type' => ['nullable', Rule::in(['image', 'video'])],
            'unused' => ['nullable', 'boolean'],
            'section' => ['nullable', 'required_with:subsection', 'string'],
            'subsection' => ['nullable', 'string'],
            'area' => ['nullable', Rule::enum(BlockArea::class)],
            'search' => ['nullable', 'string', 'max:255'],
            'sort' => ['nullable', Rule::in(['newest', 'oldest', 'name'])],
            'offset' => ['nullable', 'integer', 'min:0'],
            'limit' => ['nullable', 'integer', 'min:1', 'max:' . BlockMediaList::MAX_LIMIT],
        ];
    }
}
