import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'Học cùng Bánh Bao',
  slug: 'hoc-cung-banh-bao',
  version: '0.1.1',
  scheme: 'banhbao',
  orientation: 'landscape',
  icon: './assets/icon.png',
  userInterfaceStyle: 'light',
  
  android: {
    package: 'com.banhbao.hoccung',
    versionCode: 2, // tăng 1 cho mỗi bản phát hành
    adaptiveIcon: {
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
      backgroundColor: '#FFFFFF',
    },
  },
  plugins: [
    'expo-font',
    ['expo-splash-screen', { image: './assets/splash-icon.png', backgroundColor: '#FFF4D6', imageWidth: 240 }],
    'expo-screen-orientation',
    'expo-navigation-bar',
    ['expo-build-properties', { android: { minSdkVersion: 28 } }],
    [
      'expo-camera',
      {
        cameraPermission: 'Cho phép dùng camera trước để bé thấy hình mình trong cuộc gọi với cô giáo. Hình không được lưu hay gửi đi.',
        microphonePermission: false,
        recordAudioAndroid: false,
      },
    ],
    './plugins/withNoInternet.js',
    './plugins/withTeacherCameraManifest.js',
  ],
  extra: {
    releaseBuild: process.env.APP_VARIANT === 'release',
    // stub (mặc định) | full; trùng cờ mà tools/build-content dùng để sinh teacherCallAssets.generated.ts
    teacherCallAssets: process.env.TEACHER_CALL_ASSETS === 'full' ? 'full' : 'stub',
  },
};

export default config;
