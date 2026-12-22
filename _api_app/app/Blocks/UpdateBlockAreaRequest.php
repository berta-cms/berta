<?php

namespace App\Blocks;

/**
 * The blocks themselves are checked against the block definitions by BlockDocumentValidator.
 */
class UpdateBlockAreaRequest extends ShowBlockAreaRequest
{
    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            ...parent::rules(),
            'blocks' => ['present', 'array', 'list'],
        ];
    }
}
