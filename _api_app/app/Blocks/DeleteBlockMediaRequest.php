<?php

namespace App\Blocks;

use App\Sites\SitesDataService;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class DeleteBlockMediaRequest extends FormRequest
{
    /** The most files deleted at once */
    private const MAX_FILES = 1000;

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            // The default site's slug is an empty string, which arrives as null. Only a site's own name is taken, as
            // it is part of the path the files are kept at.
            'site' => ['nullable', 'string', Rule::in(array_column((new SitesDataService)->get(), 'name'))],
            'files' => ['required', 'list', 'max:' . self::MAX_FILES],
            'files.*' => ['required', 'string', function (string $attribute, mixed $value, Closure $fail): void {
                if (! BlockMediaFile::isMedia($value)) {
                    $fail('The :attribute is not the name of a block file.');
                }
            }],
        ];
    }
}
