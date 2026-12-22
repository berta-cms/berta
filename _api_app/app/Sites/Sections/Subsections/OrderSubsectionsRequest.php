<?php

namespace App\Sites\Sections\Subsections;

class OrderSubsectionsRequest extends SectionSubsectionsRequest
{
    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            ...parent::rules(),
            'subsections' => ['present', 'array', 'list'],
            'subsections.*' => ['string', 'distinct'],
        ];
    }
}
