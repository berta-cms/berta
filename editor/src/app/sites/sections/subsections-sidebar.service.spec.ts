import { SubsectionsSidebarService } from './subsections-sidebar.service';

describe('SubsectionsSidebarService', () => {
  let service: SubsectionsSidebarService;

  beforeEach(() => {
    service = new SubsectionsSidebarService();
  });

  it('lists the subsections of the section the canvas shows', () => {
    expect(service.isUnfolded('', 'works', true)).toBeTrue();
    expect(service.isUnfolded('', 'about', false)).toBeFalse();
  });

  it('keeps the folding the user chose, whatever the canvas shows', () => {
    service.setUnfolded('', 'works', false);
    service.setUnfolded('', 'about', true);

    expect(service.isUnfolded('', 'works', true)).toBeFalse();
    expect(service.isUnfolded('', 'about', false)).toBeTrue();
  });

  it('keeps the folding of each site apart', () => {
    service.setUnfolded('', 'works', true);

    expect(service.isUnfolded('other', 'works', false)).toBeFalse();
  });
});
