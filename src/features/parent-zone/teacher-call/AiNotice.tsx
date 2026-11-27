import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { teacherCallModels } from '../../../core/teacher-call/manifest';
import { theme } from '../../../core/ui-kit';

/** Mục Giới thiệu (khu phụ huynh): nhãn AI + nguồn model/giấy phép từ manifest. */
export function AiNotice() {
  const models = teacherCallModels();
  return (
    <View testID="ai-notice" style={styles.box}>
      <Text style={styles.p}>Video cuộc gọi do AI tạo ra; nhân vật cô giáo không phải người thật.</Text>
      {models.map((m) => (
        <Text key={`${m.name}-${m.version}`} style={styles.small}>Model: {m.name} {m.version} (giấy phép {m.license})</Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 4 },
  p: { fontSize: 18, color: theme.colors.ink },
  small: { fontSize: 15, color: theme.colors.ink },
});
