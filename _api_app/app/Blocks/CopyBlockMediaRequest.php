<?php

namespace App\Blocks;

use App\Sites\SitesDataService;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class CopyBlockMediaRequest extends FormRequest
{
    /** The most files copied at once */
    private const MAX_FILES = 100;

    /** @var list<array{path: string, poster: string|null}> */
    private array $entryFiles = [];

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
            'files.*.section' => ['required', 'string'],
            'files.*.entry' => ['required', 'string'],
            'files.*.src' => ['required', 'string'],
        ];
    }

    /**
     * Finds the files, so none is copied unless all can be
     *
     * @return list<Closure(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($validator->errors()->isNotEmpty()) {
                    return;
                }

                $files = new ClassicEntryFiles($this->input('site') ?? '');

                foreach ($this->input('files') as $index => ['section' => $section, 'entry' => $entry, 'src' => $src]) {
                    $file = $files->find($section, $entry, $src);

                    if ($file === null) {
                        $validator->errors()->add("files.{$index}.src", "{$src} is no longer in its entry.");
                    } elseif (BlockMediaFile::extension($file['path']) === null) {
                        $validator->errors()->add("files.{$index}.src", "{$src} is not an image or video that blocks can show.");
                    } else {
                        $this->entryFiles[] = $file;
                    }
                }
            },
        ];
    }

    /**
     * The asked files, in order
     *
     * @return list<array{path: string, poster: string|null}>
     */
    public function entryFiles(): array
    {
        return $this->entryFiles;
    }
}
