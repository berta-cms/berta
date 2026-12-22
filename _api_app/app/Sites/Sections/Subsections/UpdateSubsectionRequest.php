<?php

namespace App\Sites\Sections\Subsections;

use Illuminate\Validation\Rule;

/**
 * Changes one field of a subsection: its title, which also renames it, an SEO field, or whether it is published
 */
class UpdateSubsectionRequest extends SectionSubsectionsRequest
{
    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        $field = $this->input('field');

        return [
            ...parent::rules(),
            'subsection' => ['required', 'string'],
            'field' => ['required', Rule::in([...SectionSubsectionsDataService::TEXT_FIELDS, 'published'])],
            'value' => match ($field) {
                'published' => ['required', 'boolean'],
                'title' => ['present', 'nullable', 'string', 'max:255'],
                default => ['present', 'nullable', 'string', 'max:1000'],
            },
        ];
    }
}
