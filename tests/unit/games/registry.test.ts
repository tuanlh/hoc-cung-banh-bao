jest.mock('expo-video', () => ({ VideoView: () => null, useVideoPlayer: () => ({}) }), { virtual: true });
jest.mock('../../../src/core/audio', () => ({ AudioManager: { play: jest.fn() } }));
jest.mock('../../../src/core/content', () => ({ assets: { image: () => 1, audio: () => 1, video: () => 1 } }));

import voice from '../../../content/voice/vi.json';
import { ITEM_RULES_V2, GameTypeV2Schema } from '../../../src/core/content/schema';
import { getGame, registeredGameTypes } from '../../../src/games/engine/registry';
import '../../../src/games';
import { HINT_BY_TYPE } from '../../../src/games/engine';

const ids = new Set((voice as unknown as { id: string }[]).map((v) => v.id));
const ALL = GameTypeV2Schema.options as readonly string[];
const SLOTS: Record<string, string[]> = {
  'tap-to-hear': ['G1'], 'talk-scene': ['G1'], video: ['G1'],
  'find-it': ['G2'], 'shadow-match': ['G2'], 'pop-balloons': ['G2'], 'feed-mascot': ['G2'],
  'memory-match': ['G3'], 'drag-match': ['G3'], jigsaw: ['G3'], 'trace-letter': ['G3'], count: ['G3'],
  peekaboo: ['G1'], 'explore-scene': ['G1'], fishing: ['G2'], 'mole-peek': ['G2'], 'catch-gift': ['G2'],
  'drive-path': ['G2', 'G3'], 'phonics-pair': ['G2', 'G3'], 'rhythm-drum': ['G2', 'G3'],
  'train-load': ['G3'], 'connect-dots': ['G3'], 'sort-baskets': ['G3'], 'stack-tower': ['G3'],
};

describe('registry 24 loại game', () => {
  it('đủ 24 loại', () => {
    expect(ALL).toHaveLength(24);
    expect([...registeredGameTypes()].sort()).toEqual([...ALL].sort());
  });

  it.each(ALL)('%s: slots, itemRules khớp ITEM_RULES_V2, estimatedSeconds hợp lý', (type) => {
    const def = getGame(type as never);
    expect(def.slots).toEqual(SLOTS[type]);
    const rule = ITEM_RULES_V2[type as keyof typeof ITEM_RULES_V2];
    expect(def.itemRules.min).toBe(rule.min);
    expect(def.itemRules.max).toBe(rule.max);
    for (const k of def.itemRules.kinds) expect(rule.kinds).toContain(k);
    // hướng dẫn mềm ≈ ≤ 90 s: vượt chỉ cảnh báo, không fail
    if (def.estimatedSeconds > 90) console.warn(`${type}: estimatedSeconds ${def.estimatedSeconds} > 90`);
    expect(def.estimatedSeconds).toBeGreaterThan(0);
  });

  it.each(ALL.filter((t) => t !== 'video'))('%s: có giọng gợi ý', (type) => {
    const hint = HINT_BY_TYPE[type];
    expect(hint).toBeDefined();
    expect(ids.has(hint.replace(/^vi\//, ''))).toBe(true);
  });
});
