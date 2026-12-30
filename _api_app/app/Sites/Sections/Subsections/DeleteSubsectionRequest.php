<?php

namespace App\Sites\Sections\Subsections;

class DeleteSubsectionRequest extends SectionSubsectionsRequest
{
    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            ...parent::rules(),
            'subsection' => ['required', 'string'],
        ];
    }
}
