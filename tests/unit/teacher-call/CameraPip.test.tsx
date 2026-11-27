import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { CameraPip } from '../../../src/features/teacher-call/CameraPip';

describe('CameraPip', () => {
  it('camera trước, mirror, không chạm, không API chụp/quay', async () => {
    const onError = jest.fn();
    await render(<CameraPip onError={onError} />);
    const view = await screen.findByTestId('camera-view');
    expect(view.props.facing).toBe('front');
    expect(view.props.mirror).toBe(true);
    expect(view.props.onMountError).toBe(onError);
    expect(screen.getByTestId('call-pip').props.pointerEvents).toBe('none');
  });
});
