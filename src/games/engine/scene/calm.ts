import { createContext, useContext } from 'react';
import { qaRuntime } from '../../../core/qa/runtime';

/** true khi hệ thống gợi ý đang chỉ vào đáp án: vật đích phải chậm lại rồi đứng yên (constitution II). */
export const SceneCalmContext = createContext(false);
export const useSceneCalm = () => useContext(SceneCalmContext);

/** Bộ QA chạy với anim=off: mọi vật đứng yên ở chỗ gốc để đo toạ độ chính xác. Bản thường luôn true. */
export const sceneAnimated = () => qaRuntime.anim !== 'off';
