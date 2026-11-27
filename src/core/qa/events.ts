/** Phát sự kiện QA ra logcat dưới dạng `QA_EVT {"e":name,...data}`; no-op khi QA tắt. */
export function qaEvent(name: string, data?: Record<string, unknown>): void {
  // Điều kiện viết inline (không dùng biến QA) để Metro gập hằng số ở bản phát hành và loại cả chuỗi 'QA_EVT'.
  if (__DEV__ || process.env.EXPO_PUBLIC_E2E === '1') {
    // eslint-disable-next-line no-console
    // MỘT chuỗi duy nhất: nhiều đối số được RN in kèm nháy đơn ('QA_EVT', '{...}') làm JSON.parse của analyzer hỏng.
    console.log(`QA_EVT ${JSON.stringify({ e: name, t: Date.now(), ...data })}`);
  }
}
