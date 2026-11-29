import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { makeApi, mkLesson, stepOf } from './helpers';

jest.mock('../../../src/core/audio', () => ({ AudioManager: { play: jest.fn() } }));
jest.mock('../../../src/core/content', () => ({ assets: { image: () => 1, audio: () => 1, video: () => 1 } }));

import { Peekaboo, paramsSchema } from '../../../src/games/peekaboo';

describe('peekaboo', () => {
  const mount = async () => {
    const api = makeApi();
    const lesson = mkLesson('peekaboo', ['bread', 'milk', 'egg']);
    await render(<Peekaboo lesson={lesson} step={stepOf(lesson)} params={paramsSchema.parse({})} api={api} />);
    await fireEvent(screen.getByTestId('peekaboo'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 800, height: 360 } } });
    return api;
  };
  const said = (api: ReturnType<typeof makeApi>) => api.sayItem.mock.calls.map((c) => c[0].id);

  it('chưa mở thì chưa có chữ; chạm vật → đọc tên và hiện chữ', async () => {
    const api = await mount();
    expect(screen.queryByTestId('label-egg')).toBeNull();
    await fireEvent.press(screen.getByTestId('peek-egg'));
    expect(said(api)).toEqual(['egg']);
    expect(screen.getByTestId('label-egg')).toBeTruthy();
  });

  it('chạm vào chữ dưới vật cũng đọc lại đúng từ đó', async () => {
    const api = await mount();
    await fireEvent.press(screen.getByTestId('peek-egg'));
    await fireEvent.press(screen.getByTestId('label-egg-text'));
    expect(said(api)).toEqual(['egg', 'egg']);
    expect(api.complete).not.toHaveBeenCalled();
  });
});
