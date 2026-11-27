import React from 'react';
import { Text } from 'react-native';
import { render, screen, act } from '@testing-library/react-native';
import { clearSpeaking, getSpeakingItem, nextSpeakingToken, setSpeaking, useSpeakingItem } from '../../../src/games/engine/speakingItem';

const Probe = () => <Text testID="p">{useSpeakingItem() ?? 'none'}</Text>;

afterEach(() => clearSpeaking());

test('hook phản ánh mục đang đọc rồi tắt', async () => {
  await render(<Probe />);
  expect(screen.getByTestId('p').props.children).toBe('none');
  const t = nextSpeakingToken();
  await act(async () => setSpeaking('a', t));
  expect(screen.getByTestId('p').props.children).toBe('a');
  await act(async () => clearSpeaking(t));
  expect(screen.getByTestId('p').props.children).toBe('none');
});

test('lần đọc cũ xong muộn không xoá id mới', () => {
  const t1 = nextSpeakingToken();
  setSpeaking('a', t1);
  const t2 = nextSpeakingToken();
  setSpeaking('b', t2);
  clearSpeaking(t1);
  expect(getSpeakingItem()).toBe('b');
  clearSpeaking(t2);
  expect(getSpeakingItem()).toBeUndefined();
});
