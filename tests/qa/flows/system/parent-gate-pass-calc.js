/* global maestro, output */
// Đọc 'a + b = ?' (maestro.copiedText) -> toạ độ phím hàng đơn vị của đáp án (10..18). Phím 1-5 hàng trên, 6-9,0 hàng dưới.
var n = maestro.copiedText.match(/\d+/g).map(Number);
var d = n[0] + n[1] - 10;
var col = d === 0 ? 4 : (d <= 5 ? d - 1 : d - 6);
// Cổng 2 cột trên màn 800x360dp: lưới phím bắt đầu x=256dp, phím 96dp, gap 10 -> tâm cột = 38% + 13,25% * col; hàng 1 y=37%, hàng 2 y=66%.
output.x = Math.round((38 + 13.25 * col) * 100) / 100;
output.y = (d === 0 || d >= 6) ? 66 : 37;
