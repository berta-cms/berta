<?php

namespace App\Sites\Sections\Subsections;

/**
 * Adds a subsection to a section, with a title or untitled
 */
class CreateSubsectionRequest extends SectionSubsectionsRequest
{
    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            ...parent::rules(),
            'title' => ['nullable', 'string', 'max:255'],
        ];
    }
}
