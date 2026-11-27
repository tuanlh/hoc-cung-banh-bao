import { requireOptionalNativeModule } from 'expo';

interface BanhBaoDeviceNative {
  getBootId(): string | null;
  getElapsedMs(): number;
  getMusicVolume(): number;
}

/** undefined khi chạy ngoài Android thật (Jest, web) — mọi hàm dưới đây khi đó trả undefined. */
const native = requireOptionalNativeModule<BanhBaoDeviceNative>('BanhBaoDevice');

export const bootId = (): string | undefined => native?.getBootId() ?? undefined;
export const elapsedMs = (): number | undefined => native?.getElapsedMs();
/** 0..1; undefined nếu không đọc được. */
export const musicVolume = (): number | undefined => native?.getMusicVolume();
