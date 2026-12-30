<?php

namespace App\Sites\Sections\Subsections;

use App\Sites\SitesDataService;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

/**
 * A request about the subsections of a section of a site
 */
class SectionSubsectionsRequest extends FormRequest
{
    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            // The default site's slug is an empty string, which arrives as null. Only a site's own name is taken, as
            // it is part of the path its sections are kept at.
            'site' => ['nullable', 'string', Rule::in(array_column((new SitesDataService)->get(), 'name'))],
            'section' => ['required', 'string'],
        ];
    }
}
