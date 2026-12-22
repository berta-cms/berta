import {
  keepPreviewWidth,
  previewWidthPx,
  readPreviewWidth,
} from './block-preview-width';

describe('preview width', () => {
  afterEach(() => sessionStorage.removeItem('berta.blocks.previewWidth'));

  it('shows the site at the full width of the canvas at first', () => {
    expect(readPreviewWidth()).toBe('desktop');
    expect(previewWidthPx('desktop')).toBeNull();
  });

  it('keeps the chosen width for the browser tab', () => {
    keepPreviewWidth('mobile');

    expect(readPreviewWidth()).toBe('mobile');
    expect(previewWidthPx('mobile')).toBe(390);
    expect(previewWidthPx('tablet')).toBe(768);
  });

  it('ignores a kept width it does not know', () => {
    sessionStorage.setItem('berta.blocks.previewWidth', 'watch');

    expect(readPreviewWidth()).toBe('desktop');
  });
});
