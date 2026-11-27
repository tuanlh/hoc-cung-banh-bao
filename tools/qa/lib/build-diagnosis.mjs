// Trần build + chẩn đoán khi build quá trần (hàm thuần/test được; phần thu thập hệ thống ở cuối, tách riêng).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

/** Trần build mặc định (phút). Quá trần = bất thường: dừng, điều tra nguyên nhân (không tăng trần cho qua). */
export const DEFAULT_BUILD_TIMEOUT_MIN = 7;
/** Mã thoát riêng khi build quá trần. */
export const BUILD_TIMEOUT_EXIT = 7;
/** Đường dẫn dài hơn mức này (ký tự) là nguy cơ lỗi CMake/ninja (giới hạn Windows 260). */
export const LONG_PATH_WARN = 240;
export const LOW_DISK_GB = 5;

/** Trần (phút) từ env QA_BUILD_TIMEOUT_MIN; thiếu/không hợp lệ/<=0 -> mặc định 7. */
export function resolveBuildTimeoutMin(envVal = process.env.QA_BUILD_TIMEOUT_MIN) {
  const n = Number(envVal);
  return envVal !== undefined && envVal !== '' && Number.isFinite(n) && n > 0 ? n : DEFAULT_BUILD_TIMEOUT_MIN;
}

/** Mã thoát của build: quá trần -> 7; lệnh lỗi -> mã lệnh (>0, nếu 0 mà lỗi thì 1); OK -> 0. */
export function buildExitCode({ timedOut = false, code = 0 } = {}) {
  if (timedOut) return BUILD_TIMEOUT_EXIT;
  return code === 0 ? 0 : code > 0 ? code : 1;
}

/** Giữ N dòng cuối của một chuỗi nhiều dòng. */
export function tailLines(text, n = 40) {
  const lines = String(text ?? '').split(/\r?\n/);
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  return lines.slice(-n);
}

/** Bộ đệm vòng giữ N dòng cuối của luồng (nhận chunk bất kỳ). */
export function createTailBuffer(n = 40) {
  let lines = [];
  let partial = '';
  return {
    push(chunk) {
      const parts = (partial + String(chunk)).split(/\r?\n/);
      partial = parts.pop();
      lines.push(...parts);
      if (lines.length > n * 4) lines = lines.slice(-n * 2);
    },
    lines: () => tailLines([...lines, partial].join('\n'), n),
  };
}

/** Phân tích đầu ra `adb devices` -> [{serial,state}]. */
export function parseAdbDevices(text) {
  return String(text ?? '').split(/\r?\n/).slice(1).map((l) => l.trim().split(/\s+/)).filter((p) => p[0]).map((p) => ({ serial: p[0], state: p[1] ?? '?' }));
}

/** Gợi ý nguyên nhân thường gặp từ dữ kiện đã thu (mảng chuỗi). */
export function diagnosisHints({ procs = [], adbDevices = [], longestPath = null, diskFreeGb = null, phases = {} } = {}) {
  const hints = [];
  const names = procs.map((p) => String(p.name ?? p).toLowerCase());
  if (names.some((n) => /java|gradle/.test(n))) hints.push('Gradle daemon/java còn sống sau khi kill: có thể daemon treo. Thử `cd C:\\bb\\android && gradlew --stop`, rồi chạy lại.');
  if (names.some((n) => /ninja|cmake/.test(n))) hints.push('ninja/cmake còn chạy: kẹt ở bước biên dịch native (worklets). Kiểm tra đường dẫn dài và dung lượng đĩa.');
  if (!adbDevices.length) hints.push('adb không thấy thiết bị nào: emulator chưa chạy/đã chết, bước cài APK sẽ treo/lỗi.');
  const bad = adbDevices.filter((d) => d.state !== 'device');
  if (bad.length) hints.push(`Thiết bị không ở trạng thái 'device' (${bad.map((d) => `${d.serial}=${d.state}`).join(', ')}): thiết bị offline/unauthorized làm bước cài treo. Thử \`adb kill-server\` rồi khởi động lại emulator.`);
  if (longestPath && longestPath.len > LONG_PATH_WARN) hints.push(`Đường dẫn dài ${longestPath.len} ký tự (> ${LONG_PATH_WARN}) dưới C:\\bb\\android: CMake/ninja dễ lỗi (giới hạn 260). Xoá thư mục build native liên quan: ${longestPath.path}`);
  if (diskFreeGb != null && diskFreeGb < LOW_DISK_GB) hints.push(`Ổ đĩa chỉ còn ${diskFreeGb.toFixed(1)} GB (< ${LOW_DISK_GB} GB): hết đĩa làm Gradle chậm/treo.`);
  if (phases.syncS != null && phases.syncS > 120) hints.push(`Bước đồng bộ C:\\bb mất ${phases.syncS}s (bất thường): kiểm tra tools/qa/sync-bb.ps1 / ổ đĩa / antivirus.`);
  if (!hints.length) hints.push('Không thấy dấu hiệu rõ: đọc 40 dòng cuối log ở trên (giai đoạn đang chạy khi quá trần) rồi điều tra giai đoạn đó. Đừng tăng trần để cho qua.');
  return hints;
}

/** Định dạng bản chẩn đoán (chuỗi nhiều dòng). Tất cả đầu vào đã thu sẵn -> thuần. */
export function formatDiagnosis(info) {
  const { flavor, timeoutMin, elapsedS, phases = {}, stage = null, logTail = [], procs = [], diskFreeGb = null, adbRaw = '', adbDevices = [], longestPath = null, at = new Date().toISOString() } = info;
  const ph = (k, label) => `  ${label}: ${phases[k] != null ? `${phases[k]}s` : '(chưa chạy/chưa đo)'}`;
  const out = [
    `CHẨN ĐOÁN BUILD QUÁ TRẦN (${at})`,
    `flavor=${flavor}  trần=${timeoutMin} phút  đã chạy=${elapsedS}s  giai đoạn đang chạy khi quá trần: ${stage ?? '?'}`,
    '',
    'Thời gian từng giai đoạn:',
    ph('syncS', 'sync C:\\bb'), ph('depsS', 'npm install C:\\bb (nếu cần)'), ph('cleanS', 'xoá cache gradle'), ph('gradleS', 'gradle + cài (assemble, tách pha install)'), ph('installS', 'adb install -r'),
    '',
    `${logTail.length} dòng cuối log build:`,
    ...(logTail.length ? logTail.map((l) => `  | ${l}`) : ['  (không có đầu ra)']),
    '',
    `Tiến trình java/node/ninja/cmake/gradle còn sống (${procs.length}):`,
    ...(procs.length ? procs.map((p) => `  ${typeof p === 'string' ? p : `${p.pid} ${p.name} ${p.ageS ?? '?'}s ${p.cmd ?? ''}`.trim()}`) : ['  (không có)']),
    '',
    `Đĩa trống: ${diskFreeGb != null ? `${diskFreeGb.toFixed(1)} GB` : '(không đọc được)'}`,
    `adb devices: ${adbDevices.length ? adbDevices.map((d) => `${d.serial}=${d.state}`).join(', ') : `(không có thiết bị)${adbRaw ? ` | raw: ${String(adbRaw).trim().replace(/\s+/g, ' ').slice(0, 200)}` : ''}`}`,
    `Đường dẫn dài nhất dưới C:\\bb\\android: ${longestPath ? `${longestPath.len} ký tự${longestPath.len > LONG_PATH_WARN ? ` CẢNH BÁO > ${LONG_PATH_WARN}` : ''}${longestPath.truncated ? ' (quét dở, đã dừng ở trần quét)' : ''} ${longestPath.path}` : '(không quét được)'}`,
    '',
    'Gợi ý nguyên nhân thường gặp:',
    ...diagnosisHints({ procs, adbDevices, longestPath, diskFreeGb, phases }).map((h) => `  - ${h}`),
  ];
  return out.join('\n');
}

/** Quét độ dài đường dẫn lớn nhất dưới dir; dừng khi quá maxEntries hoặc quá deadlineMs. Trả {len, path, entries, truncated} | null. */
export function longestPathUnder(dir, { maxEntries = 300_000, deadlineMs = 15_000, now = Date.now } = {}) {
  if (!fs.existsSync(dir)) return null;
  const t0 = now();
  let best = { len: dir.length, path: dir };
  let entries = 0;
  let truncated = false;
  const stack = [dir];
  while (stack.length) {
    const d = stack.pop();
    let list;
    try { list = fs.readdirSync(d, { withFileTypes: true }); } catch { continue; }
    for (const e of list) {
      const p = path.join(d, e.name);
      if (++entries > maxEntries || now() - t0 > deadlineMs) { truncated = true; stack.length = 0; break; }
      if (p.length > best.len) best = { len: p.length, path: p };
      if (e.isDirectory() && !e.isSymbolicLink()) stack.push(p);
    }
  }
  return { ...best, entries, truncated };
}

/** Tiến trình java/node/ninja/cmake/gradle còn sống (Win32_Process); không phải Windows -> []. */
export function listBuildProcesses() {
  if (process.platform !== 'win32') return [];
  const ps = "Get-CimInstance Win32_Process | Where-Object { $_.Name -match '^(java|node|ninja|cmake|gradle)' } | ForEach-Object { $c = [string]$_.CommandLine; if ($c.Length -gt 150) { $c = $c.Substring(0,150) }; $age = 0; if ($_.CreationDate) { $age = [int]((Get-Date) - $_.CreationDate).TotalSeconds }; \"$($_.ProcessId)|$($_.Name)|$age|$c\" }";
  const enc = Buffer.from(ps, 'utf16le').toString('base64');
  const r = spawnSync('powershell', ['-NoProfile', '-NonInteractive', '-EncodedCommand', enc], { encoding: 'utf8', windowsHide: true, timeout: 20_000 });
  return String(r.stdout ?? '').split(/\r?\n/).filter((l) => l.includes('|')).map((l) => {
    const [pid, name, ageS, ...cmd] = l.split('|');
    return { pid: Number(pid), name, ageS: Number(ageS), cmd: cmd.join('|') };
  }).filter((p) => p.pid !== process.pid);
}

/** Dung lượng trống (GB) của ổ chứa dir; null nếu không đọc được. */
export function diskFreeGbOf(dir) {
  try { const s = fs.statfsSync(dir); return (Number(s.bavail) * Number(s.bsize)) / 1024 ** 3; } catch { return null; }
}
