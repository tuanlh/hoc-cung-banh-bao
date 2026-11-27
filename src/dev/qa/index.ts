/** Chuỗi dò rò rỉ: tools/qa/leak-check.mjs tìm marker này trong bundle release thường (không được có). */
export const QA_HARNESS_MARKER = '__QA_HARNESS__';
export { QaRoot } from './QaRoot';
export { loadQaLaunch, applyLaunch, resolveTarget } from './launch';
export type { QaLaunchState, QaTarget } from './launch';
