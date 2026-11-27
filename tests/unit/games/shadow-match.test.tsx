import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import { makeApi, mkLesson, stepOf } from './helpers';

jest.mock('../../../src/core/audio', () => ({ AudioManager: { play: jest.fn() } }));
jest.mock('../../../src/core/content', () => ({ assets: { image: () => 1, audio: () => 1, video: () => 1 } }));

import { ShadowMatch, paramsSchema } from '../../../src/games/shadow-match';

describe('shadow-match', () => {
  const mount = async (api = makeApi()) => {
    const lesson = mkLesson('shadow-match', ['a', 'b', 'c']);
    await render(<ShadowMatch lesson={lesson} step={stepOf(lesson)} params={paramsSchema.parse({ choices: 3, rounds: 1 })} api={api} />);
    await waitFor(() => expect(api.setHintTarget).toHaveBeenCalled());
    return api;
  };
  const targetId = (api: ReturnType<typeof makeApi>) => (api.sayPromptWithItem.mock.calls[0][1] as { id: string }).id;
  const wrongId = (api: ReturnType<typeof makeApi>) => ['a', 'b', 'c'].find((i) => i !== targetId(api))!;

  it('chưa chọn: mọi hình là bóng, chưa có nhãn', async () => {
    await mount();
    expect(screen.getAllByTestId(/^shadow-[abc]$/)).toHaveLength(3);
    expect(screen.queryByTestId(/^label-/)).toBeNull();
  });

  it('sai 1 lần: chỉ báo sai (không truyền mục bị chạm), KHÔNG đọc từ của bóng sai; bóng không đổi màu', async () => {
    const api = await mount();
    await fireEvent.press(screen.getByTestId(`choice-${wrongId(api)}`));
    await waitFor(() => expect(api.reportAnswer).toHaveBeenCalledWith(false));
    expect(api.reportAnswer.mock.calls[0]).toHaveLength(1);
    expect(api.sayItem).not.toHaveBeenCalled();
    expect(screen.queryByTestId(/^color-/)).toBeNull();
  });

  it('sai 2 lần: đọc từ đích (sayItem đích) làm gợi ý', async () => {
    const api = await mount();
    const w = wrongId(api);
    await fireEvent.press(screen.getByTestId(`choice-${w}`));
    await new Promise((r) => setTimeout(r, 300));
    await fireEvent.press(screen.getByTestId(`choice-${w}`));
    await waitFor(() => expect(api.sayItem).toHaveBeenCalledTimes(1));
    expect((api.sayItem.mock.calls[0][0] as { id: string }).id).toBe(targetId(api));
  });

  it('đúng: bóng đổi thành ảnh màu + nhãn, hoàn thành', async () => {
    const api = await mount();
    await fireEvent.press(screen.getByTestId(`choice-${targetId(api)}`));
    await waitFor(() => expect(api.reportAnswer).toHaveBeenCalledWith(true, expect.anything()));
    expect(screen.getByTestId(`color-${targetId(api)}`)).toBeTruthy();
    expect(screen.getByTestId(`label-${targetId(api)}`)).toBeTruthy();
    await waitFor(() => expect(api.complete).toHaveBeenCalledTimes(1));
  });
});
