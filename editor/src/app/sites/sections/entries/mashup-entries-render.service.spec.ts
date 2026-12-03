import { MashupEntriesRenderService } from './mashup-entries-render.service';
import { GalleryRenderService } from './galleries/gallery-render.service';
import { TwigTemplateRenderService } from '../../../render/twig-template-render.service';
import { SectionEntry } from './entries-state/section-entries-state.model';

describe('MashupEntriesRenderService', () => {
  let service: MashupEntriesRenderService;

  beforeEach(() => {
    service = new MashupEntriesRenderService(
      {} as GalleryRenderService,
      {} as TwigTemplateRenderService,
    );
  });

  describe('getStyles', () => {
    it('places an entry without images on a non-responsive page', () => {
      const entry = { content: {} } as unknown as SectionEntry;

      const styles = service.getStyles(
        entry,
        { content: 'text', url: null, galleryItem: null },
        false,
      );

      expect(styles).toMatch(/^left:\d+px;top:\d+px$/);
    });

    it('uses the saved position', () => {
      const entry = {
        content: { positionXY: '10,20' },
      } as unknown as SectionEntry;

      expect(
        service.getStyles(
          entry,
          { content: 'text', url: null, galleryItem: null },
          false,
        ),
      ).toBe('left:10px;top:20px');
    });

    it('has no styles on a responsive page', () => {
      expect(
        service.getStyles(
          { content: {} } as unknown as SectionEntry,
          { content: 'text', url: null, galleryItem: null },
          true,
        ),
      ).toBeNull();
    });
  });
});
