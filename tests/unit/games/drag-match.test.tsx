import React from 'react';
import { act, render, screen, fireEvent } from '@testing-library/react-native';
import { PanResponder } from 'react-native';
import { makeApi, mkLesson, stepOf } from './helpers';

jest.mock('../../../src/core/audio', () => ({ AudioManager: { play: jest.fn() } }));
jest.mock('../../../src/core/content', () => ({ assets: { image: () => 1, audio: () => 1, video: () => 1 } }));

import { DragMatch, layoutRow, snapTarget, paramsSchema, zoneCenterY, LABEL_STRIP, LABEL_FONT, DRAG_MAX } from '../../../src/games/drag-match';
import { ContentLabel } from '../../../src/core/ui-kit';

describe('drag-match', () => {
  it('snap radius tối thiểu 80dp (schema)', () => {
    expect(paramsSchema.safeParse({ snapRadiusDp: 60 }).success).toBe(false);
    expect(paramsSchema.parse({}).snapRadiusDp).toBeGreaterThanOrEqual(80);
  });

  it('snapTarget chọn vùng gần nhất trong bán kính, ngoài bán kính -> -1 (thả sai trượt về)', () => {
    const zones = layoutRow(3, 900, 500); // x = 150, 450, 750
    expect(zones.map((z) => z.x)).toEqual([150, 450, 750]);
    expect(snapTarget({ x: 160, y: 510 }, zones, 100)).toBe(0);
    expect(snapTarget({ x: 520, y: 480 }, zones, 100)).toBe(1);
    expect(snapTarget({ x: 300, y: 500 }, zones, 100)).toBe(-1);
    expect(snapTarget({ x: 450, y: 100 }, zones, 100)).toBe(-1);
  });

  it('dải nhãn nằm dưới ô thả, không chồng lên vùng ảnh và không tràn màn', () => {
    for (const [h, sz] of [[316, 96], [700, 120], [400, 110]] as const) {
      const cy = zoneCenterY(h, sz);
      const imageBottom = cy + sz / 2;
      expect(imageBottom + LABEL_STRIP).toBeLessThanOrEqual(h); // dải nhãn nằm trọn trong màn
      expect(LABEL_FONT).toBeLessThan(48); // nhỏ hơn cỡ cũ 48sp
    }
  });

  it('nhãn fitWidth: một dòng, tự co, chữ dài không cắt', async () => {
    await render(<ContentLabel item={{ id: 's', kind: 'word', en: 'strawberry' } as never} fitWidth={96} style={{ fontSize: LABEL_FONT }} />);
    const t = screen.getByTestId('label-s-text');
    expect(t.props.numberOfLines).toBe(1);
    expect(t.props.adjustsFontSizeToFit).toBe(true);
  });

  it('chạm lại vật vừa thả đúng (đang chờ chuông) không làm kẹt khoá kéo của các vật còn lại', async () => {
    const configs: Record<string, any>[] = [];
    const create = PanResponder.create;
    const spy = jest.spyOn(PanResponder, 'create').mockImplementation((c) => {
      configs.push(c as never);
      return create(c);
    });
    let finish: () => void = () => {};
    const api = makeApi({ reportAnswer: jest.fn(() => new Promise<void>((r) => (finish = r))) } as never);
    const lesson = mkLesson('drag-match', ['a', 'b', 'c']);
    await render(<DragMatch lesson={lesson} step={stepOf(lesson)} params={paramsSchema.parse({})} api={api} />);
    await fireEvent(screen.getByTestId('drag-match'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 1200, height: 700 } } });
    const [a, b] = configs;
    const pos = (id: string) => {
      const s = Object.assign({}, ...[screen.getByTestId(id).props.style].flat(3));
      return { x: s.left as number, y: s.top as number };
    };
    const zoneA = layoutRow(3, 1200, 0)[0];
    const homeA = pos('drag-a');
    const size = DRAG_MAX;
    const g = { dx: zoneA.x - (homeA.x + size / 2), dy: zoneCenterY(700, size) - (homeA.y + size / 2) };
    expect(a.onStartShouldSetPanResponder()).toBe(true);
    await act(async () => {
      a.onPanResponderGrant({}, g);
      void a.onPanResponderRelease({}, g);
    });
    expect(api.reportAnswer).toHaveBeenLastCalledWith(true, expect.objectContaining({ id: 'a' }));
    expect(a.onStartShouldSetPanResponder()).toBe(false); // đã đúng: không cầm lại được
    await act(async () => finish());
    expect(screen.queryByTestId('drag-a')).toBeNull();
    expect(b.onStartShouldSetPanResponder()).toBe(true); // vật khác vẫn kéo được
    spy.mockRestore();
  });

  it('render: mỗi vật kéo được xuất hiện sau khi có kích thước (<= 4 vật chạm được)', async () => {
    const api = makeApi();
    const lesson = mkLesson('drag-match', ['a', 'b', 'c']);
    await render(<DragMatch lesson={lesson} step={stepOf(lesson)} params={paramsSchema.parse({})} api={api} />);
    await fireEvent(screen.getByTestId('drag-match'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 1200, height: 700 } } });
    expect(screen.getAllByTestId(/^drag-[abc]$/)).toHaveLength(3);
    expect(api.setHintTarget).toHaveBeenCalled();
  });
});
