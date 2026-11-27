// Cấm <Text>, chuỗi JSX thô và chuỗi literal trong vùng của bé (features/child-zone, features/lesson, games);
// chỉ ui-kit/ContentLabel được render chữ. Vùng phụ huynh (features/parent-zone) được miễn.
const ALLOWED = /ui-kit[\\/]ContentLabel/;
const PARENT_ZONE = /features[\\/]parent-zone/;

const isStringy = (e) =>
  (e.type === 'Literal' && typeof e.value === 'string' && e.value.trim().length > 0) ||
  (e.type === 'TemplateLiteral' && e.expressions.length === 0 && e.quasis.some((q) => q.value.raw.trim().length > 0));

// Cuộc gọi cô giáo (spec 002, FR-009/hiến pháp): camera trước chỉ để PREVIEW. Cấm mọi API chụp/quay/đọc khung hình trong src/.
const CAPTURE_CALLS = new Set(['takePictureAsync', 'recordAsync', 'stopRecording', 'toggleRecordingAsync']);
const CAPTURE_PROPS = new Set(['onCameraReady', 'onBarcodeScanned', 'barcodeScannerSettings']);
const noCameraCapture = {
  meta: { type: 'problem', schema: [], messages: {
    call: 'Cấm API chụp/quay camera ({{name}}); camera chỉ để xem trực tiếp (preview), không lưu/ghi hình.',
    prop: 'Cấm prop {{name}} của camera (đọc khung hình/khởi động chụp); camera chỉ để xem trực tiếp.',
  } },
  create(context) {
    const name = (n) => (n.type === 'Identifier' ? n.name : n.type === 'Literal' ? String(n.value) : undefined);
    return {
      MemberExpression(node) {
        const n = name(node.property);
        if (n && CAPTURE_CALLS.has(n)) context.report({ node, messageId: 'call', data: { name: n } });
      },
      Property(node) {
        const n = name(node.key);
        if (n && CAPTURE_CALLS.has(n) && !node.computed) context.report({ node, messageId: 'call', data: { name: n } });
      },
      ImportSpecifier(node) {
        const n = name(node.imported);
        if (n && CAPTURE_CALLS.has(n)) context.report({ node, messageId: 'call', data: { name: n } });
      },
      JSXAttribute(node) {
        if (node.name.type === 'JSXIdentifier' && CAPTURE_PROPS.has(node.name.name)) {
          context.report({ node, messageId: 'prop', data: { name: node.name.name } });
        }
      },
    };
  },
};

module.exports = {
  rules: {
    'no-camera-capture-api': noCameraCapture,
    'no-raw-text-in-child-zone': {
      meta: { type: 'problem', schema: [], messages: {
        text: 'Không dùng <Text> trong vùng của bé; dùng ui-kit/ContentLabel với dữ liệu bài học.',
        raw: 'Không để chữ thô trong JSX ở vùng của bé.',
        literal: 'Không render chuỗi literal trong vùng của bé; dùng ui-kit/ContentLabel với dữ liệu bài học.',
      } },
      create(context) {
        const file = context.getFilename();
        if (ALLOWED.test(file) || PARENT_ZONE.test(file)) return {};
        return {
          JSXOpeningElement(node) {
            if (node.name.type === 'JSXIdentifier' && node.name.name === 'Text') {
              context.report({ node, messageId: 'text' });
            }
          },
          JSXText(node) {
            if (node.value.trim().length > 0) context.report({ node, messageId: 'raw' });
          },
          JSXExpressionContainer(node) {
            // Chỉ xét chuỗi literal làm con của phần tử (không phải giá trị thuộc tính).
            if (node.parent && (node.parent.type === 'JSXElement' || node.parent.type === 'JSXFragment') && isStringy(node.expression)) {
              context.report({ node, messageId: 'literal' });
            }
          },
        };
      },
    },
  },
};
