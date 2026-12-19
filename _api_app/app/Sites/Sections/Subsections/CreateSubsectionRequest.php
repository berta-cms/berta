<?php

namespace App\Sites\Sections\Subsections;

class CreateSubsectionRequest extends SectionSubsectionsRequest
{
    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            ...parent::rules(),
            'title' => ['required', 'string', 'max:255'],
        ];
    }
}
