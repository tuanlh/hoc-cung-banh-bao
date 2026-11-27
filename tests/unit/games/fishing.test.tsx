import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { makeApi, mkLesson, stepOf } from './helpers';

jest.mock('../../../src/core/audio', () => ({ AudioManager: { play: jest.fn() } }));
jest.mock('../../../src/core/content', () => ({ assets: { image: () => 1, audio: () => 1, video: () => 1 } }));

import { AFTER_MS, CAST_MS, CATCH_MS, Fishing, GLYPH_SIGN_W, MISS_HOLD_MS, paramsSchema, RETURN_MS } from '../../../src/games/fishing';

const tick = (ms: number) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });

async function mount() {
  const lesson = mkLesson('fishing', ['a', 'b', 'c']);
  const api = makeApi();
  await render(<Fishing lesson={lesson} step={stepOf(lesson)} params={paramsSchema.parse({ choices: 3, rounds: 3 })} api={api} />);
  await act(async () => {
    screen.getByTestId('fishing').props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 752, height: 316 } } });
  });
  const target = () => (api.sayPromptWithItem.mock.calls.at(-1)![1] as { id: string }).id;
  const wrongs = () => ['a', 'b', 'c'].filter((i) => i !== target());
  return { api, target, wrongs };
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe('câu cá bên bờ hồ', () => {
  it('có bờ hồ, cần câu, dây, lưỡi câu và xô rỗng; chưa chạm gì thì không câu', async () => {
    const { api } = await mount();
    for (const id of ['fishing-lake', 'fishing-rod', 'fishing-line', 'drag-hook', 'fishing-bucket-0']) expect(screen.getByTestId(id)).toBeTruthy();
    expect(screen.queryByTestId('fishing-catch')).toBeNull();
    await tick(30_000);
    expect(api.reportAnswer).not.toHaveBeenCalled();
    expect(screen.getByTestId('fishing-bucket-0')).toBeTruthy();
  });

  it('cá mang chữ: biển đủ rộng cho cặp chữ trên một dòng ở cỡ sân nhỏ nhất', async () => {
    const lesson = mkLesson('fishing', ['a', 'b', 'c'], {}, { kind: 'letter', letter: 'w' });
    await render(<Fishing lesson={lesson} step={stepOf(lesson)} params={paramsSchema.parse({ choices: 3, rounds: 1 })} api={makeApi()} />);
    await act(async () => {
      screen.getByTestId('fishing').props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 752, height: 316 } } });
    });
    const sign = StyleSheet.flatten(screen.getByTestId('fish-sign-a').props.style);
    expect(sign.width).toBeGreaterThanOrEqual(GLYPH_SIGN_W);
  });

  it('chạm đúng cá: dây quăng tới, cá treo lên lưỡi câu rồi vào xô, sau đó sang lượt mới', async () => {
    const { api, target } = await mount();
    const first = target();
    await fireEvent.press(screen.getByTestId(`fish-${first}`));
    expect(api.reportAnswer).toHaveBeenCalledWith(true, expect.objectContaining({ id: first }));
    expect(screen.queryByTestId('fishing-catch')).toBeNull(); // dây còn đang bay
    await tick(CAST_MS + 20);
    expect(screen.getByTestId('fishing-catch')).toBeTruthy();
    expect(screen.queryByTestId(`fish-${first}`)).toBeNull();
    await tick(CATCH_MS - CAST_MS);
    expect(screen.queryByTestId('fishing-catch')).toBeNull();
    expect(screen.getByTestId('fishing-bucket-1')).toBeTruthy();
    expect(api.turnFinished).not.toHaveBeenCalled(); // cá vào xô xong mới đổi lượt
    await tick(AFTER_MS + 50);
    expect(api.turnFinished).toHaveBeenCalledTimes(1);
    expect(api.sayPromptWithItem).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId('fishing-bucket-1')).toBeTruthy(); // cá đã câu vẫn nằm trong xô
  });

  it('chạm nhầm: không mất gì, dây thu về; câu tiếp được', async () => {
    const { api, target, wrongs } = await mount();
    const [w] = wrongs();
    await fireEvent.press(screen.getByTestId(`fish-${w}`));
    expect(api.reportAnswer).toHaveBeenCalledWith(false, expect.objectContaining({ id: w }));
    await tick(CAST_MS + MISS_HOLD_MS + RETURN_MS + 50);
    expect(screen.getByTestId(`fish-${w}`)).toBeTruthy();
    expect(screen.getByTestId('fishing-bucket-0')).toBeTruthy();
    await fireEvent.press(screen.getByTestId(`fish-${target()}`));
    await tick(CATCH_MS + 50);
    expect(screen.getByTestId('fishing-bucket-1')).toBeTruthy();
  });

  it('đổi ý khi dây còn đang bay tới con sai: câu đúng vẫn trọn vẹn, chỉ một con vào xô', async () => {
    const { api, target, wrongs } = await mount();
    await fireEvent.press(screen.getByTestId(`fish-${wrongs()[0]}`));
    await tick(CAST_MS / 2);
    await fireEvent.press(screen.getByTestId(`fish-${target()}`));
    await tick(CATCH_MS + 50);
    expect(screen.getByTestId('fishing-bucket-1')).toBeTruthy();
    expect(api.reportAnswer).toHaveBeenCalledTimes(2);
  });

  it('đang kéo cá lên, chạm con khác không có tác dụng', async () => {
    const { api, target, wrongs } = await mount();
    const t = target();
    const [w] = wrongs();
    await fireEvent.press(screen.getByTestId(`fish-${t}`));
    await tick(CAST_MS + 20);
    await fireEvent.press(screen.getByTestId(`fish-${w}`));
    expect(api.reportAnswer).toHaveBeenCalledTimes(1);
  });
});
