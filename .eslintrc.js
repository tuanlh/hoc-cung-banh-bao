const fs = require('fs');
const path = require('path');
const zone = (target, from) => ({ target, from });
// Mỗi thư mục trong src/games (trừ engine) là một game độc lập.
const GAMES = fs.readdirSync(path.join(__dirname, 'src', 'games'), { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== 'engine').map((d) => d.name);
module.exports = {
  root: true,
  parser: '@typescript-eslint/parser',
  plugins: ['@typescript-eslint', 'import', 'banhbao'],
  extends: ['eslint:recommended', 'plugin:@typescript-eslint/recommended'],
  env: { node: true, es2022: true, jest: true },
  settings: {
    'import/resolver': {
      node: {
        extensions: ['.ts', '.tsx', '.js', '.jsx', '.json'],
      },
    },
  },
  ignorePatterns: ['node_modules', 'src/core/content/generated', 'tools/eslint-rules'],
  rules: {
    '@typescript-eslint/no-explicit-any': 'warn',
    '@typescript-eslint/no-require-imports': 'off',
    'import/no-restricted-paths': ['error', {
      zones: [
        zone('./src/core', './src/features'),
        zone('./src/core', './src/games'),
        zone('./src/games', './src/features'),
        zone('./src/extensions', './src/features'),
        zone('./src/core/teacher-call', './src/features'),
        zone('./src/core/teacher-call', './src/games'),
        // teacher-call độc lập với các feature khác (cả hai chiều); feature cũ có import chéo sẵn có nên chưa cấm hết.
        ...['child-zone', 'lesson', 'parent-zone'].flatMap((o) => [
          zone('./src/features/teacher-call', `./src/features/${o}`),
          zone(`./src/features/${o}`, './src/features/teacher-call'),
        ]),
        ...GAMES.flatMap((g) => GAMES.filter((o) => o !== g).map((o) => zone(`./src/games/${g}`, `./src/games/${o}`))),
      ],
    }],
  },
  overrides: [
    {
      files: ['src/**/*.ts', 'src/**/*.tsx'],
      rules: { 'banhbao/no-camera-capture-api': 'error' },
    },
    {
      // Giao diện dàn trên sân khấu ảo (core/ui-kit/viewport): đọc thẳng cỡ cửa sổ sẽ lệch trên mọi màn khác cỡ tham chiếu.
      files: ['src/**/*.ts', 'src/**/*.tsx'],
      excludedFiles: ['src/core/ui-kit/viewport.tsx', 'src/core/qa/**'],
      rules: {
        'no-restricted-imports': ['error', { paths: [{ name: 'react-native', importNames: ['useWindowDimensions', 'Dimensions'], message: 'Dùng useViewport() từ core/ui-kit (cỡ sân khấu logic).' }] }],
      },
    },
    {
      files: ['src/features/child-zone/**/*.tsx', 'src/features/lesson/**/*.tsx', 'src/games/**/*.tsx'],
      rules: { 'banhbao/no-raw-text-in-child-zone': 'error' },
    },
  ],
};
