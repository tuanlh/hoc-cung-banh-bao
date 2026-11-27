import { ROUTE_MARKERS, screenMarkerId } from '../../../src/dev/qa/screens';

/**
 * Bảng route -> testID marker (đối chiếu cho tests/qa):
 *  Splash screen-splash | Lobby screen-lobby | Topic screen-topic | Game screen-game | Celebration screen-celebration
 *  Album screen-album | Transition screen-transition (chưa có route) | Rest (overlay/hết giờ) screen-rest
 *  Khu phụ huynh screen-parent | gallery screen-gallery | unsupported screen-unsupported
 */
describe('screenMarkerId', () => {
  const base = { overlay: null, parent: null, locked: false } as const;

  it.each([
    ['Splash', 'screen-splash'],
    ['Lobby', 'screen-lobby'],
    ['Topic', 'screen-topic'],
    ['Game', 'screen-game'],
    ['Celebration', 'screen-celebration'],
    ['Album', 'screen-album'],
    ['Transition', 'screen-transition'],
  ])('route %s -> %s', (route, id) => {
    expect(screenMarkerId({ ...base, route })).toBe(id);
    expect(ROUTE_MARKERS[route]).toBe(id);
  });

  it('route lạ/chưa có -> undefined', () => {
    expect(screenMarkerId({ ...base })).toBeUndefined();
    expect(screenMarkerId({ ...base, route: 'X' })).toBeUndefined();
  });

  it('ưu tiên overlay > phụ huynh > hết giờ > route', () => {
    expect(screenMarkerId({ route: 'Game', overlay: 'gallery', parent: 'zone', locked: true })).toBe('screen-gallery');
    expect(screenMarkerId({ route: 'Game', overlay: 'unsupported', parent: null, locked: false })).toBe('screen-unsupported');
    expect(screenMarkerId({ route: 'Game', overlay: 'rest', parent: null, locked: false })).toBe('screen-rest');
    expect(screenMarkerId({ route: 'Game', overlay: null, parent: 'gate', locked: true })).toBe('screen-parent');
    expect(screenMarkerId({ route: 'Game', overlay: null, parent: 'zone', locked: false })).toBe('screen-parent');
    expect(screenMarkerId({ route: 'Game', overlay: null, parent: null, locked: true })).toBe('screen-rest');
  });
});
