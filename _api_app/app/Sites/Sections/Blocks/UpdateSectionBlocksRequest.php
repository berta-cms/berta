<?php

namespace App\Sites\Sections\Blocks;

use Illuminate\Foundation\Http\FormRequest;

/**
 * The blocks themselves are checked against the block definitions by BlockDocumentValidator.
 */
class UpdateSectionBlocksRequest extends FormRequest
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
            // The blocks of one of the section's subsections, rather than of the section
            'subsection' => ['nullable', 'string'],
            'blocks' => ['present', 'array', 'list'],
        ];
    }
}
