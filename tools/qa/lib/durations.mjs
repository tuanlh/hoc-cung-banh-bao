// Đo thời lượng bài từ QA_EVT (T131/SC-013) — thuần, test được. Dùng bởi tools/qa/durations.mjs.
// Sự kiện app (src): qa_launch (mở bài), game_ready{gameType} (vòng đầu đã render, hết thoại intro), tap_in, feedback{correct},
// game_end{index,gameType,stars} (LessonPlayer), transition_start/end{completed} (TransitionScreen), lesson_end{lessonId} (Celebration).
// Quy ước đo (chỉ số THAY THẾ do bot đo trên emulator, KHÔNG phải thời gian bé thật — bé thật là hậu kiểm H3):
//   game 1: từ qa_launch tới game_end[0] (gồm thoại intro); game k>1: từ transition_end[k-1] tới game_end[k-1] (gồm intro game);
//   màn chuyển: transition_end - transition_start; bài (3 game + 2 chuyển): game_end[cuối] - qa_launch; tới chúc mừng: lesson_end - qa_launch.
// Ngưỡng 90s/game là HƯỚNG DẪN MỀM (SC-013): chỉ ghi chú, không bao giờ làm fail.
import { median } from './schedule.mjs';

export const SOFT_GAME_SEC = 90;

const num = (x) => (Number.isFinite(x) ? x : null);

/** Chuẩn hoá nội dung JSON đọc từ qa-events.json: mảng sự kiện hoặc {events:[...]}; lọc đối tượng hợp lệ, sắp theo t. */
export function normalizeEvents(json) {
  const arr = Array.isArray(json) ? json : Array.isArray(json?.events) ? json.events : [];
  return arr.filter((e) => e && typeof e.e === 'string' && typeof e.t === 'number').sort((a, b) => a.t - b.t);
}

/**
 * Thời lượng một lượt chơi bài từ danh sách sự kiện (đã parse). Trả:
 * {complete, games:[{index,gameType,durMs,introMs,playMs,taps,wrong,stars}], transitions:[{completed,durMs}], lessonMs, toCelebrationMs, notes[]}
 * complete = đủ game_end của mọi game đã thấy tới game cuối (index 2) hoặc lesson_end.
 */
export function computeLessonDurations(rawEvents) {
  const ev = normalizeEvents(rawEvents);
  const notes = [];
  const ends = [];
  for (const e of ev) if (e.e === 'game_end' && Number.isInteger(e.index) && !ends.some((x) => x.index === e.index)) ends.push(e);
  ends.sort((a, b) => a.index - b.index);
  const lessonEnd = ev.find((e) => e.e === 'lesson_end');
  const firstEndT = ends.length ? ends[0].t : (lessonEnd?.t ?? Infinity);
  const launches = ev.filter((e) => e.e === 'qa_launch' && e.t <= firstEndT);
  const launch = launches.length ? launches[launches.length - 1] : ev.find((e) => e.e === 'game_ready') ?? ev[0];
  if (!launches.length) notes.push('không có qa_launch: lấy mốc game_ready đầu tiên (thiếu thoại intro game 1)');
  if (!launch) return { complete: false, games: [], transitions: [], lessonMs: null, toCelebrationMs: null, notes: ['không có sự kiện'] };

  const transitions = [];
  for (const e of ev) {
    if (e.e !== 'transition_end') continue;
    const st = [...ev].reverse().find((x) => x.e === 'transition_start' && x.completed === e.completed && x.t <= e.t);
    transitions.push({ completed: e.completed, startT: st?.t ?? null, endT: e.t, durMs: st ? e.t - st.t : null });
  }

  const games = [];
  let prevEndT = launch.t;
  for (const g of ends) {
    const tr = g.index > 0 ? transitions.find((t) => t.completed === g.index) : null;
    const startT = g.index === 0 ? launch.t : tr ? tr.endT : prevEndT;
    if (g.index > 0 && !tr) notes.push(`game ${g.index + 1}: không thấy transition_end(${g.index}), lấy mốc game_end trước`);
    const ready = ev.find((e) => e.e === 'game_ready' && e.t >= startT && e.t <= g.t);
    const inWin = (e) => e.t >= startT && e.t <= g.t;
    games.push({
      index: g.index,
      gameType: g.gameType ?? null,
      durMs: g.t - startT,
      introMs: ready ? ready.t - startT : null,
      playMs: ready ? g.t - ready.t : null,
      taps: ev.filter((e) => e.e === 'tap_in' && inWin(e)).length,
      wrong: ev.filter((e) => e.e === 'feedback' && e.correct === false && inWin(e)).length,
      stars: num(g.stars),
    });
    prevEndT = g.t;
  }
  const last = ends[ends.length - 1];
  const complete = !!lessonEnd || (!!last && last.index === 2);
  if (!complete) notes.push('bài chưa xong (thiếu game_end của game cuối / lesson_end)');
  return {
    complete,
    games,
    transitions: transitions.filter((t) => t.durMs !== null).map(({ completed, durMs }) => ({ completed, durMs })),
    lessonMs: last ? last.t - launch.t : null,
    toCelebrationMs: lessonEnd ? lessonEnd.t - launch.t : null,
    notes,
  };
}

/**
 * Gộp nhiều lượt (rows = [{id, durations}]) thành chỉ số tham khảo: trung vị và tối đa của game (kể cả/không kể game video),
 * màn chuyển, bài. softSec: ngưỡng ghi chú mỗi game (KHÔNG chặn).
 */
export function summarizeDurations(rows, { softSec = SOFT_GAME_SEC } = {}) {
  const complete = rows.filter((r) => r.durations?.complete);
  const stat = (xs) => ({ n: xs.length, medianMs: xs.length ? median(xs) : null, maxMs: xs.length ? Math.max(...xs) : null });
  const allGames = [];
  const noVideoGames = [];
  const overSoft = [];
  const trans = [];
  const lessons = [];
  for (const r of complete) {
    for (const g of r.durations.games) {
      allGames.push(g.durMs);
      if (g.gameType !== 'video') noVideoGames.push(g.durMs);
      if (g.durMs > softSec * 1000) overSoft.push({ id: r.id, index: g.index, gameType: g.gameType, durMs: g.durMs, video: g.gameType === 'video' });
    }
    for (const t of r.durations.transitions) trans.push(t.durMs);
    if (r.durations.lessonMs !== null) lessons.push(r.durations.lessonMs);
  }
  return {
    runs: rows.length,
    completeRuns: complete.length,
    softGameSec: softSec,
    gameAll: stat(allGames),
    gameNoVideo: stat(noVideoGames),
    transition: stat(trans),
    lesson: stat(lessons),
    overSoft,
    note: 'Chỉ số thay thế do bot đo trên emulator (gồm độ trễ Maestro), KHÔNG phải thời gian bé thật (H3). Ngưỡng 90s/game là hướng dẫn mềm, không chặn.',
  };
}

const sec = (ms) => (ms === null || ms === undefined ? '-' : (ms / 1000).toFixed(1));

/** Bảng văn bản (markdown-ish) cho người đọc. */
export function formatTable(rows, summary) {
  const out = [];
  out.push('| kịch bản | G1 (s) | chuyển 1 | G2 (s) | chuyển 2 | G3 (s) | bài 3 game+2 chuyển (s) | ghi chú |');
  out.push('|---|---|---|---|---|---|---|---|');
  for (const r of rows) {
    const d = r.durations;
    const g = (i) => {
      const x = d.games.find((q) => q.index === i);
      return x ? `${sec(x.durMs)} (${x.gameType ?? '?'})` : '-';
    };
    const t = (i) => sec(d.transitions.find((q) => q.completed === i)?.durMs ?? null);
    const flags = [];
    for (const x of d.games) if (x.durMs > (summary?.softGameSec ?? SOFT_GAME_SEC) * 1000) flags.push(`G${x.index + 1} >${summary?.softGameSec ?? SOFT_GAME_SEC}s${x.gameType === 'video' ? ' (video)' : ''}`);
    if (!d.complete) flags.push('chưa xong');
    out.push(`| ${r.id} | ${g(0)} | ${t(1)} | ${g(1)} | ${t(2)} | ${g(2)} | ${sec(d.lessonMs)} | ${flags.join('; ')} |`);
  }
  if (summary) {
    const line = (name, s) => `${name}: n=${s.n}, trung vị ${sec(s.medianMs)}s, tối đa ${sec(s.maxMs)}s`;
    out.push('');
    out.push(line('Game (không kể video)', summary.gameNoVideo));
    out.push(line('Game (kể cả video)', summary.gameAll));
    out.push(line('Màn chuyển', summary.transition));
    out.push(line('Bài (3 game + 2 chuyển)', summary.lesson));
    out.push(`Game vượt ${summary.softGameSec}s (ghi chú mềm, không fail): ${summary.overSoft.length ? summary.overSoft.map((o) => `${o.id}#G${o.index + 1}=${sec(o.durMs)}s`).join(', ') : 'không có'}`);
    out.push(summary.note);
  }
  return out.join('\n');
}
