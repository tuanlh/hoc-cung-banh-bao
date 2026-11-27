import React from 'react';
import { StyleSheet, View } from 'react-native';
import { SceneBackground, StarIcon, theme } from '../core/ui-kit';

/** Lỗi bất ngờ: hiện ngôi sao trên nền chơi rồi tự quay về sảnh — bé không bao giờ thấy màn lỗi. */
export class ErrorBoundary extends React.Component<
  { children: React.ReactNode; onReset(): void },
  { failed: boolean }
> {
  state = { failed: false };
  private timer?: ReturnType<typeof setTimeout>;

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    console.warn('[app] lỗi được chặn:', error.message);
    this.timer = setTimeout(() => {
      this.setState({ failed: false });
      this.props.onReset();
    }, 2500);
  }

  componentWillUnmount() {
    if (this.timer) clearTimeout(this.timer);
  }

  render() {
    if (this.state.failed) {
      return (
        <View style={styles.root} testID="error-fallback">
          <SceneBackground scene="play" />
          <StarIcon size={160} filled />
        </View>
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.bg },
});
