import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react-native';
import { HoldButton } from '../../src/core/ui-kit/HoldButton';

const at = (x: number, y: number) => ({ nativeEvent: { pageX: x, pageY: y, touches: [] } });

describe('HoldButton', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('không giành JS responder (Pressable): màn bị gỡ khi ngón còn đè sẽ để responder treo, nuốt cú chạm đầu màn mới', async () => {
    await render(<HoldButton seconds={1} onComplete={jest.fn()} testID="h" />);
    const props = screen.getByTestId('h').props;
    for (const k of ['onStartShouldSetResponder', 'onResponderGrant', 'onResponderRelease', 'onPressIn', 'onPressOut']) {
      expect(props[k]).toBeUndefined();
    }
    expect(typeof props.onTouchStart).toBe('function');
    expect(typeof props.onTouchEnd).toBe('function');
    expect(typeof props.onTouchCancel).toBe('function');
  });

  it('đầy thanh thì gọi onComplete ngay khi ngón còn đè, đúng một lần; nhấc tay không gọi lại', async () => {
    const onComplete = jest.fn();
    await render(<HoldButton seconds={1} onComplete={onComplete} testID="h" />);
    await fireEvent(screen.getByTestId('h'), 'touchStart', at(10, 10));
    await act(async () => {
      jest.advanceTimersByTime(900);
    });
    expect(onComplete).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(150);
    });
    expect(onComplete).toHaveBeenCalledTimes(1);
    await fireEvent(screen.getByTestId('h'), 'touchEnd', at(10, 10));
    await act(async () => {
      jest.advanceTimersByTime(2000);
    });
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('nhấc tay sớm, trượt ngón ra xa hoặc touchCancel thì huỷ', async () => {
    const onComplete = jest.fn();
    await render(<HoldButton seconds={1} size={80} onComplete={onComplete} testID="h" />);
    const el = () => screen.getByTestId('h');
    await fireEvent(el(), 'touchStart', at(10, 10));
    await act(async () => {
      jest.advanceTimersByTime(500);
    });
    await fireEvent(el(), 'touchEnd', at(10, 10));
    await fireEvent(el(), 'touchStart', at(10, 10));
    await fireEvent(el(), 'touchMove', at(10, 300));
    await fireEvent(el(), 'touchStart', at(10, 10));
    await fireEvent(el(), 'touchCancel', at(10, 10));
    await act(async () => {
      jest.advanceTimersByTime(3000);
    });
    expect(onComplete).not.toHaveBeenCalled();
  });

  it('rung ngón nhẹ vẫn tính là giữ', async () => {
    const onComplete = jest.fn();
    await render(<HoldButton seconds={1} size={80} onComplete={onComplete} testID="h" />);
    await fireEvent(screen.getByTestId('h'), 'touchStart', at(10, 10));
    await fireEvent(screen.getByTestId('h'), 'touchMove', at(25, 20));
    await act(async () => {
      jest.advanceTimersByTime(1100);
    });
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('disabled: không nhận giữ, báo accessibilityState.disabled', async () => {
    const onComplete = jest.fn();
    await render(<HoldButton seconds={1} onComplete={onComplete} testID="h" disabled />);
    expect(screen.getByTestId('h').props.accessibilityState?.disabled).toBe(true);
    await fireEvent(screen.getByTestId('h'), 'touchStart', at(10, 10));
    await act(async () => {
      jest.advanceTimersByTime(2000);
    });
    expect(onComplete).not.toHaveBeenCalled();
  });
});
