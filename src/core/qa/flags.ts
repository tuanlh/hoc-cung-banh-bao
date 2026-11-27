/** Cờ chế độ QA: chỉ bật ở bản dev hoặc bản E2E (EXPO_PUBLIC_E2E=1 lúc build). Bản phát hành thường: false. */
export const QA: boolean = __DEV__ || process.env.EXPO_PUBLIC_E2E === '1';
