/* eslint-disable @typescript-eslint/no-require-imports */
const { RuleTester } = require('eslint');
const plugin = require('../../../tools/eslint-rules');

const tester = new RuleTester({
  parser: require.resolve('@typescript-eslint/parser'),
  parserOptions: { ecmaVersion: 2022, sourceType: 'module', ecmaFeatures: { jsx: true } },
});

tester.run('no-raw-text-in-child-zone', plugin.rules['no-raw-text-in-child-zone'], {
  valid: [
    { code: '<View><ContentLabel item={i} field="en" /></View>', filename: 'src/games/find-it/index.tsx' },
    { code: '<View testID="x">{name}</View>', filename: 'src/features/lesson/A.tsx' },
    { code: '<Text>Chào ba mẹ</Text>', filename: 'src/features/parent-zone/Home.tsx' },
    { code: '<Text>{"Xin chào"}</Text>', filename: 'src/features/parent-zone/Home.tsx' },
    { code: '<Text>{text}</Text>', filename: 'src/core/ui-kit/ContentLabel.tsx' },
  ],
  invalid: [
    { code: '<Text>{x}</Text>', filename: 'src/games/count/index.tsx', errors: [{ messageId: 'text' }] },
    { code: '<View>xin chào</View>', filename: 'src/features/child-zone/A.tsx', errors: [{ messageId: 'raw' }] },
    { code: '<View>{"hello"}</View>', filename: 'src/features/lesson/A.tsx', errors: [{ messageId: 'literal' }] },
    { code: '<View>{`hello`}</View>', filename: 'src/games/pop-balloons/index.tsx', errors: [{ messageId: 'literal' }] },
    { code: '<Text>hi</Text>', filename: 'src/features/lesson/T.tsx', errors: [{ messageId: 'text' }, { messageId: 'raw' }] },
  ],
});

describe('no-raw-text-in-child-zone', () => { it('RuleTester chạy', () => { expect(true).toBe(true); }); });
