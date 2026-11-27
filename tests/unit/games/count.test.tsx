import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import { makeApi, mkLesson, mkItem, stepOf } from './helpers';

jest.mock('../../../src/core/audio', () => ({ AudioManager: { play: jest.fn() } }));
jest.mock('../../../src/core/content', () => ({
  assets: { image: () => 1, audio: () => 1, video: () => 1 },
  content: { item: (id: string) => ({ id, en: id, vi: id, kind: 'word', image: 'x/o', audioEn: 'en/o', style: 'cute-cartoon' }) },
}));

import { Count, numberItems, paramsSchema } from '../../../src/games/count';

const nums = (n: number) => Array.from({ length: n }, (_, i) => mkItem(`n${i + 1}`, { kind: 'number', value: i + 1 }));

describe('count', () => {
  it('numberItems lọc và sắp theo giá trị', () => {
    const shuffled = [nums(5)[3], nums(5)[0], nums(5)[2]];
    expect(numberItems(shuffled, 1, 3).map((i) => i.value)).toEqual([1, 3]);
  });
  it('schema: to tối đa 10', () => expect(paramsSchema.safeParse({ object: 'apple', to: 11 }).success).toBe(false));

  it('chỉ vật kế tiếp chạm được; đếm xong đọc lại cả dãy rồi complete', async () => {
    const api = makeApi();
    const lesson = mkLesson('count', ['n1', 'n2', 'n3'], {}, { kind: 'number' });
    lesson.items.forEach((it: { value?: number }, i: number) => (it.value = i + 1));
    await render(<Count lesson={lesson} step={stepOf(lesson)} params={paramsSchema.parse({ object: 'apple', to: 3 })} api={api} />);
    await waitFor(() => expect(api.setHintTarget).toHaveBeenCalled());

    // chạm vật thứ 3 khi chưa tới lượt: bị bỏ qua
    await fireEvent.press(screen.getByTestId('obj-2'));
    expect(api.sayItem).not.toHaveBeenCalled();

    for (let i = 0; i < 3; i++) {
      await fireEvent.press(screen.getByTestId(`obj-${i}`));
      await new Promise((r) => setTimeout(r, 300));
    }
    expect(api.sayItem.mock.calls.map((c) => c[0].id)).toEqual(['n1', 'n2', 'n3']);
    await waitFor(() => expect(api.complete).toHaveBeenCalledTimes(1));
    expect(api.say.mock.calls.map((c) => c[0])).toEqual(['en/n1', 'en/n2', 'en/n3']); // đọc lại cả dãy
  });
});
