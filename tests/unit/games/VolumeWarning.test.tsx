import React from 'react';
import { act, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { VOLUME_POLL_MS, VolumeWarning, useSystemMuted } from '../../../src/games/engine/VolumeWarning';

function Probe({ read }: { read: () => number | undefined }) {
  const muted = useSystemMuted(read);
  return <Text testID="muted">{String(muted)}</Text>;
}

describe('VolumeWarning', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('hiện icon loa khi muted, ẩn khi không', async () => {
    const { rerender } = await render(<VolumeWarning muted />);
    expect(screen.getByTestId('volume-warning')).toBeTruthy();
    await rerender(<VolumeWarning muted={false} />);
    expect(screen.queryByTestId('volume-warning')).toBeNull();
  });

  it('useSystemMuted cập nhật theo âm lượng đọc được', async () => {
    let vol: number | undefined = 0;
    await render(<Probe read={() => vol} />);
    expect(screen.getByTestId('muted').props.children).toBe('true');
    vol = 0.5;
    await act(async () => {
      jest.advanceTimersByTime(VOLUME_POLL_MS);
    });
    expect(screen.getByTestId('muted').props.children).toBe('false');
  });

  it('không đọc được âm lượng (undefined) → không cảnh báo', async () => {
    await render(<Probe read={() => undefined} />);
    expect(screen.getByTestId('muted').props.children).toBe('false');
  });
});
