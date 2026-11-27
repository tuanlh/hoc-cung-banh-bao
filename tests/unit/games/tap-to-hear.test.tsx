import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react-native';
import { makeApi, mkLesson, stepOf } from './helpers';

jest.mock('../../../src/core/audio', () => ({ AudioManager: { play: jest.fn(), preload: jest.fn(), stopAll: jest.fn(), unload: jest.fn() } }));
jest.mock('../../../src/core/content', () => ({ assets: { image: () => 1, audio: () => 1, video: () => 1 } }));

import { StyleSheet } from 'react-native';
import { computeMetrics, fitRowBelowNav, NAV_CLEAR_TOP, theme } from '../../../src/core/ui-kit';
import { TapToHear, splitScenes, paramsSchema, tapToHearLabelMetrics, bigStageSpriteSize, STAGE_TOP } from '../../../src/games/tap-to-hear';

describe('tap-to-hear', () => {
  it('chia cảnh <= 4 vật theo perScene', () => {
    expect(splitScenes([1, 2, 3, 4, 5, 6], 4).map((s) => s.length)).toEqual([4, 2]);
    expect(splitScenes([1, 2, 3], 2).map((s) => s.length)).toEqual([2, 1]);
    expect(paramsSchema.safeParse({ perScene: 5 }).success).toBe(false);
  });

  it('chạm vật: đọc từ EN, hiện chữ; chạm hết -> complete', async () => {
    const api = makeApi();
    const lesson = mkLesson('tap-to-hear', ['a', 'b', 'c']);
    await render(<TapToHear lesson={lesson} step={stepOf(lesson)} params={paramsSchema.parse({ perScene: 4 })} api={api} />);
    expect(screen.queryByText('a')).toBeNull();
    await fireEvent.press(screen.getByTestId('item-a'));
    expect(api.sayItem).toHaveBeenCalledWith(expect.objectContaining({ id: 'a' }), { withPhrase: true });
    expect(screen.getByText('a')).toBeTruthy();
    await waitFor(() => expect(api.setHintTarget).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 300));
    await fireEvent.press(screen.getByTestId('item-b'));
    await new Promise((r) => setTimeout(r, 300));
    await fireEvent.press(screen.getByTestId('item-c'));
    await waitFor(() => expect(api.complete).toHaveBeenCalledTimes(1), { timeout: 2000 });
  });

  it('nhiều cảnh: chỉ hiện <= perScene vật mỗi cảnh', async () => {
    const api = makeApi();
    const lesson = mkLesson('tap-to-hear', ['a', 'b', 'c', 'd', 'e']);
    await render(<TapToHear lesson={lesson} step={stepOf(lesson)} params={paramsSchema.parse({ perScene: 3 })} api={api} />);
    expect(screen.queryAllByTestId(/^item-[a-e]$/)).toHaveLength(3);
  });

  it('lúc đầu chỉ vật 1 chạm được, các vật khác mờ và disabled', async () => {
    const api = makeApi();
    const lesson = mkLesson('tap-to-hear', ['a', 'b', 'c']);
    await render(<TapToHear lesson={lesson} step={stepOf(lesson)} params={paramsSchema.parse({ perScene: 4 })} api={api} />);
    expect(screen.getByTestId('item-a').props.accessibilityState?.disabled).toBeFalsy();
    expect(screen.getByTestId('item-b').props.accessibilityState?.disabled).toBe(true);
    expect(screen.getByTestId('item-c').props.accessibilityState?.disabled).toBe(true);
    await fireEvent.press(screen.getByTestId('item-b'));
    expect(api.sayItem).not.toHaveBeenCalled();
  });

  it('đang đọc thì khoá hết; đọc xong mới mở vật kế tiếp', async () => {
    let finish: () => void = () => {};
    const api = makeApi({ sayItem: jest.fn(() => new Promise<void>((r) => { finish = r; })) });
    const lesson = mkLesson('tap-to-hear', ['a', 'b', 'c']);
    await render(<TapToHear lesson={lesson} step={stepOf(lesson)} params={paramsSchema.parse({ perScene: 4 })} api={api} />);
    await fireEvent.press(screen.getByTestId('item-a'));
    expect(screen.getByTestId('item-a').props.accessibilityState?.disabled).toBe(true);
    await fireEvent.press(screen.getByTestId('item-b'));
    expect(api.sayItem).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('b')).toBeNull();
    await act(async () => { finish(); });
    expect(screen.getByTestId('item-b').props.accessibilityState?.disabled).toBeFalsy();
    expect(screen.getByTestId('item-c').props.accessibilityState?.disabled).toBe(true);
    await new Promise((r) => setTimeout(r, 300)); // chống chạm đúp của BigTouchable
    await fireEvent.press(screen.getByTestId('item-b'));
    expect(api.sayItem).toHaveBeenCalledTimes(2);
  });

  it('nhãn: lineHeight, includeFontPadding=false, textAlignVertical=center (chữ giữa pill, không bị cắt)', async () => {
    const api = makeApi();
    const lesson = mkLesson('tap-to-hear', ['a', 'b', 'c']);
    await render(<TapToHear lesson={lesson} step={stepOf(lesson)} params={paramsSchema.parse({ perScene: 4 })} api={api} />);
    await fireEvent.press(screen.getByTestId('item-a'));
    const style = StyleSheet.flatten(screen.getByTestId('label-a-text').props.style);
    const m = tapToHearLabelMetrics(false);
    expect(style.lineHeight).toBe(m.lineHeight);
    expect(style.lineHeight).toBeGreaterThanOrEqual(style.fontSize);
    expect(style.includeFontPadding).toBe(false);
    expect(style.textAlignVertical).toBe('center');
    expect(style.fontSize).toBeGreaterThanOrEqual(48);
  });

  it('hình học a22 (800x360dp): pill <= ô nhãn và cả hàng (sprite + gap + nhãn) vừa contentHeight', () => {
    const M = computeMetrics(800, 360);
    const m = tapToHearLabelMetrics(false);
    expect(m.fontSize).toBe(48);
    expect(m.pillH).toBeLessThanOrEqual(m.labelH - 4);
    const sprite = fitRowBelowNav(M, 4, theme.touch.object, m.labelH + 8);
    expect(sprite).toBeGreaterThanOrEqual(theme.touch.min);
    expect(NAV_CLEAR_TOP + sprite + 8 + m.labelH).toBeLessThanOrEqual(M.contentHeight);
    // chữ/số đơn: pill vẫn nằm gọn trong ô nhãn, cỡ chữ không bị hạ dưới 160sp
    const big = tapToHearLabelMetrics(true);
    expect(big.fontSize).toBeGreaterThanOrEqual(160);
    expect(big.pillH).toBeLessThanOrEqual(big.labelH - 4);
    // và cả hàng hình + sân khấu chữ lớn vừa chiều cao (không cắt chữ ở đáy màn)
    const bigSprite = bigStageSpriteSize(M, 3, big.labelH);
    expect(bigSprite).toBeGreaterThanOrEqual(theme.touch.min);
    expect(STAGE_TOP + bigSprite + big.labelH).toBeLessThanOrEqual(M.contentHeight);
  });

  it('chữ cái: chỉ một chữ lớn trên sân khấu chung, của hình vừa chạm', async () => {
    let finish: () => void = () => {};
    const api = makeApi({ sayItem: jest.fn(() => new Promise<void>((r) => { finish = r; })) });
    const lesson = mkLesson('tap-to-hear', ['a', 'b', 'c'], {}, { kind: 'letter' });
    await render(<TapToHear lesson={lesson} step={stepOf(lesson)} params={paramsSchema.parse({ perScene: 4 })} api={api} />);
    await fireEvent.press(screen.getByTestId('item-a'));
    expect(screen.getByTestId('label-a')).toBeTruthy();
    await act(async () => { finish(); });
    await new Promise((r) => setTimeout(r, 300));
    await fireEvent.press(screen.getByTestId('item-b'));
    expect(screen.getByTestId('label-b')).toBeTruthy();
    expect(screen.queryByTestId('label-a')).toBeNull();
  });
});
