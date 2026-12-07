import { toBlockVideo } from './block-video';

describe('toBlockVideo', () => {
  // The addresses of the server's test of BlockVideo
  const addresses: [string, string | null][] = [
    [
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10s',
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    ],
    [
      'youtu.be/dQw4w9WgXcQ',
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    ],
    [
      'https://m.youtube.com/shorts/dQw4w9WgXcQ',
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    ],
    [
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    ],
    ['https://vimeo.com/76979871', 'https://player.vimeo.com/video/76979871'],
    [
      'https://vimeo.com/76979871/8272103f6e',
      'https://player.vimeo.com/video/76979871?h=8272103f6e',
    ],
    [
      'https://player.vimeo.com/video/76979871?h=8272103f6e&autoplay=1',
      'https://player.vimeo.com/video/76979871?h=8272103f6e',
    ],
    ['https://youtu.be/abc', null],
    ['https://www.youtube.com/watch?v=dQw4w9WgX"Q', null],
    ['https://example.com/watch?v=dQw4w9WgXcQ', null],
    ['https://youtube.com.example.com/watch?v=dQw4w9WgXcQ', null],
    ['https://vimeo.com/channels/staffpicks', null],
    ['javascript:alert(1)//youtu.be/dQw4w9WgXcQ', null],
    ['', null],
  ];

  it('gives the player of a YouTube or Vimeo video, and nothing for other addresses', () => {
    for (const [address, src] of addresses) {
      expect(toBlockVideo(address)?.src ?? null)
        .withContext(address)
        .toBe(src);
    }
  });

  it('tells the provider', () => {
    expect(toBlockVideo('youtu.be/dQw4w9WgXcQ')?.provider).toBe('youtube');
    expect(toBlockVideo('vimeo.com/76979871')?.provider).toBe('vimeo');
  });
});
