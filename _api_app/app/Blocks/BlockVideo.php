<?php

namespace App\Blocks;

/**
 * The video a video block embeds, from its address on YouTube or Vimeo. Only the video's id is taken from the
 * address, so the embedded page is always the provider's own player; YouTube's is the one that sets no cookies until
 * the video plays.
 */
class BlockVideo
{
    private const YOUTUBE_ID = '/^[A-Za-z0-9_-]{11}$/';

    /**
     * The video's provider and the address of its player, or null for an address of no YouTube or Vimeo video. An
     * address may be typed without `https://`.
     *
     * @return array{provider: 'youtube'|'vimeo', src: string}|null
     */
    public static function fromUrl(string $url): ?array
    {
        $url = trim($url);

        if (! preg_match('~^[a-z][a-z0-9+.-]*:~i', $url)) {
            $url = 'https://' . $url;
        }

        $parts = parse_url($url);

        if ($parts === false || ! in_array(strtolower($parts['scheme'] ?? ''), ['http', 'https'], true)) {
            return null;
        }

        $host = preg_replace('/^(www|m)\./', '', strtolower($parts['host'] ?? ''));
        $path = $parts['path'] ?? '';
        parse_str($parts['query'] ?? '', $query);

        return match ($host) {
            'youtube.com', 'youtube-nocookie.com' => self::youTube(
                $path === '/watch' ? ($query['v'] ?? null) : (preg_match('~^/(?:embed|shorts|live)/([^/]+)/?$~', $path, $matches) ? $matches[1] : null)
            ),
            'youtu.be' => self::youTube(preg_match('~^/([^/]+)/?$~', $path, $matches) ? $matches[1] : null),
            'vimeo.com' => preg_match('~^/(\d+)(?:/([0-9a-f]+))?/?$~', $path, $matches)
                ? self::vimeo($matches[1], $matches[2] ?? ($query['h'] ?? null))
                : null,
            'player.vimeo.com' => preg_match('~^/video/(\d+)/?$~', $path, $matches)
                ? self::vimeo($matches[1], $query['h'] ?? null)
                : null,
            default => null,
        };
    }

    /**
     * @return array{provider: 'youtube', src: string}|null
     */
    private static function youTube(mixed $id): ?array
    {
        if (! is_string($id) || ! preg_match(self::YOUTUBE_ID, $id)) {
            return null;
        }

        return ['provider' => 'youtube', 'src' => "https://www.youtube-nocookie.com/embed/{$id}"];
    }

    /**
     * A video by its id and, for one that is unlisted, the hash that lets it be seen
     *
     * @return array{provider: 'vimeo', src: string}
     */
    private static function vimeo(string $id, mixed $hash): array
    {
        $src = "https://player.vimeo.com/video/{$id}";

        if (is_string($hash) && preg_match('/^[0-9a-f]+$/', $hash)) {
            $src .= "?h={$hash}";
        }

        return ['provider' => 'vimeo', 'src' => $src];
    }
}
