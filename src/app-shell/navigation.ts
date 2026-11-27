export type RootStackParamList = {
  Splash: undefined;
  Lobby: undefined;
  Topic: { topicId: string };
  Game: { lessonId: string };
  Celebration: { lessonId: string };
  Album: undefined;
  TeacherCall: { topicId: string };
};

export type BackTarget = { name: keyof RootStackParamList; params?: object } | null;

/**
 * Màn hình "trước đó" theo luồng (app không có back stack, mỗi lần chỉ có một route):
 * Game -> Topic (chủ đề của bài đang chơi), Celebration -> Topic, Topic/Album -> Lobby; Lobby/Splash: không có.
 * `topicOf` tra topicId của một bài.
 */
export function backTarget(name: keyof RootStackParamList, params: object | undefined, topicOf: (lessonId: string) => string): BackTarget {
  switch (name) {
    case 'Game':
    case 'Celebration':
      return { name: 'Topic', params: { topicId: topicOf((params as { lessonId: string }).lessonId) } };
    case 'TeacherCall':
      return { name: 'Topic', params: { topicId: (params as { topicId: string }).topicId } };
    case 'Topic':
    case 'Album':
      return { name: 'Lobby' };
    default:
      return null;
  }
}
