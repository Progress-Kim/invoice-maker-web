/* 품목별 개별 할인(금액 · %) 테스트 (DOM 스텁에서 실행)
   - 일반 품목 줄마다 금액/퍼센트 할인을 직접 건다 (이미 올린 상품에 바로 적용)
   - 줄 금액을 넘는 할인은 줄 금액까지만 (0원 아래로 내려가지 않음)
   - 계산서 전체 할인(금액·%)은 개별 할인 후 일반 합계를 기준으로 그 위에 적용
   - 목표 합계 역산이 개별 % · 금액 할인과 전체 할인을 함께 정확히 맞춘다
   - 즐겨찾기·저장본에 itemDiscount/itemDiscountMode 저장, 예전 저장본은 할인 없음 */
var __result = [];
function ok(name, cond, detail){
  __result.push({ name: name, pass: !!cond, detail: detail === undefined ? '' : String(detail) });
}
function eq(name, got, want){
  ok(name, String(got) === String(want), 'got=' + got + ' want=' + want);
}
function el(id){ return document.getElementById(id); }
function type(node, text){ node.value = text; __fire(node, 'input'); }
function blur(node){ __fire(node, 'blur'); }
function click(node){ __fire(node, 'click'); }
function api(){ return globalThis.__invoiceTest.api; }
function rows(){ return el('itemList').querySelectorAll('.item-row'); }
function rowAt(i){ return rows()[i]; }
function amtOf(row){ return row.querySelector('[data-role="amount"]').textContent; }
function priceOf(row){ return row.querySelector('[data-f="price"]').value; }
function discIn(row){ return row.querySelector('[data-f="itemdisc"]'); }
function discModeSel(row){ return row.querySelector('[data-f="itemdiscmode"]'); }
function discBox(row){ return row.querySelector('.item-disc'); }
function discPrev(row){ return row.querySelector('[data-role="discpreview"]'); }
function setKind(row, kind){
  var s = row.querySelector('[data-f="kind"]');
  s.value = kind;
  __fire(s, 'change');
}
function setDiscMode(row, mode){
  var s = discModeSel(row);
  s.value = mode;
  __fire(s, 'change');
}
function typeDisc(row, text){ type(discIn(row), text); }
function newRow(index){
  while (rows().length <= index) click(el('btnAddItem'));
  return rowAt(index);
}
function clearRow(row){
  type(row.querySelector('[data-f="name"]'), '');
  type(row.querySelector('[data-f="qty"]'), '1');
  type(row.querySelector('[data-f="price"]'), '');
  typeDisc(row, '');
}

/* ---------- A. 계산 모델 ---------- */
eq('A1 개별 할인 방식 기본값', api().normItemDiscMode(undefined), 'amount');
eq('A2 모르는 값은 금액', api().normItemDiscMode('xx'), 'amount');
eq('A3 퍼센트 방식 보존', api().normItemDiscMode('percent'), 'percent');
var ONE = { name: '본체', qty: 1, price: 60530, kind: 'normal' };
eq('A4 줄 할인 전 금액', api().lineGross(ONE), 60530);
eq('A5 할인 없으면 0', api().lineDiscount(ONE), 0);
eq('A6 할인 없으면 순액 = 총액', api().lineNet(ONE), 60530);
var P10 = { name: '본체', qty: 1, price: 60530, kind: 'normal', itemDiscount: 10, itemDiscountMode: 'percent' };
eq('A7 퍼센트 10% 할인액', api().lineDiscount(P10), 6053);
eq('A8 퍼센트 10% 순액', api().lineNet(P10), 54477);
eq('A9 퍼센트 10% 줄 금액', api().itemAmount(P10), 54477);
var A5000 = { name: '본체', qty: 1, price: 60530, kind: 'normal', itemDiscount: 5000 };
eq('A10 금액 할인액', api().lineDiscount(A5000), 5000);
eq('A11 금액 할인 순액', api().lineNet(A5000), 55530);
eq('A12 금액 할인 방식 기본', api().itemDiscModeOf(A5000), 'amount');
eq('A13 퍼센트 150%는 100%로', api().lineDiscount({ qty: 1, price: 1000, kind: 'normal', itemDiscount: 150, itemDiscountMode: 'percent' }), 1000);
eq('A14 금액이 줄 금액보다 크면 줄 금액까지', api().lineDiscount({ qty: 1, price: 1000, kind: 'normal', itemDiscount: 999999 }), 1000);
eq('A15 음수 할인은 0', api().lineDiscount({ qty: 1, price: 1000, kind: 'normal', itemDiscount: -500 }), 0);
eq('A16 수량 곱해서 계산', api().lineDiscount({ qty: 9, price: 3363, kind: 'normal', itemDiscount: 10, itemDiscountMode: 'percent' }), 3027);
eq('A17 수량 9개 순액', api().lineNet({ qty: 9, price: 3363, kind: 'normal', itemDiscount: 10, itemDiscountMode: 'percent' }), 27240);
eq('A18 서비스 줄은 개별 할인 무시', api().itemAmount({ qty: 1, price: 5000, kind: 'service', itemDiscount: 1000 }), 0);
eq('A19 할인 줄은 개별 할인 무시', api().itemAmount({ qty: 1, price: 5000, kind: 'discount', itemDiscount: 1000 }), -5000);
eq('A20 예전 품목(필드 없음) 할인 0', api().lineDiscount({ qty: 2, price: 1500, kind: 'normal' }), 0);

var MIX = [
  { name: '본체', qty: 1, price: 60530, kind: 'normal' },
  { name: '팬', qty: 9, price: 3363, kind: 'normal', itemDiscount: 10, itemDiscountMode: 'percent' },
  { name: '전체 10%', qty: 1, price: 10, kind: 'discount', discountMode: 'percent' },
  { name: '단골 할인', qty: 1, price: 3000, kind: 'discount' },
  { name: '설치', qty: 1, price: 0, kind: 'service' }
];
eq('A21 일반 합계(할인 전)', api().normalGross(MIX), 90797);
eq('A22 일반 합계(개별 할인 후)', api().normalNet(MIX), 87770);
eq('A23 전체 퍼센트는 개별 할인 후 합계 기준', api().itemAmount(MIX[2], api().normalNet(MIX)), -8777);
eq('A24 전체 합계(개별 + 전체 할인)', api().itemsSum(MIX), 75993);
eq('A25 줄 순서를 바꿔도 같은 합계', api().itemsSum(MIX.slice().reverse()), 75993);
eq('A26 부가세 별도 합계', api().calcTotals('exclusive', MIX).grand, 83592);
eq('A27 부가세는 할인 후 공급가 기준', api().calcTotals('exclusive', MIX).vat, 7599);
eq('A28 부가세 포함 합계', api().calcTotals('inclusive', MIX).grand, 75993);
eq('A29 예전 품목만 있으면 예전과 같은 합계', api().itemsSum([
  { name: '본체', qty: 2, price: 50000, kind: 'normal' },
  { name: '10%', qty: 1, price: 10, kind: 'discount', discountMode: 'percent' }
]), 90000);
eq('A30 문서 품명 옆 할인 표시', api().itemDiscNote(P10), '할인 10% -6,053');
eq('A31 금액 할인 표시', api().itemDiscNote(A5000), '할인 -5,000');
eq('A32 할인 없으면 표시 없음', api().itemDiscNote(ONE), '');
eq('A33 단가별 순액(퍼센트)', api().netAtPrice(60530, 1, 10, 0), 54477);
eq('A34 단가별 순액(금액)', api().netAtPrice(60530, 1, 0, 5000), 55530);
eq('A35 단가별 순액(할인 없음)', api().netAtPrice(60530, 2, 0, 0), 121060);
var alloc = api().allocateNetPrices(100000, [
  { qty: 1, weight: 60000, pct: 0, amt: 0 },
  { qty: 2, weight: 40000, pct: 10, amt: 0 },
  { qty: 1, weight: 0, pct: 0, amt: 5000 }
]);
eq('A36 역산 배분: 목표 정확', alloc.sum, 100000);
eq('A37 역산 배분: 정확 표시', alloc.exact, true);
var allocNet = 0;
for (var ai = 0; ai < alloc.prices.length; ai++){
  allocNet += api().netAtPrice(alloc.prices[ai], [1, 2, 1][ai], [0, 10, 0][ai], [0, 0, 5000][ai]);
}
eq('A38 역산 배분: 단가로 다시 계산해도 목표', allocNet, 100000);
var allocNone = api().allocateNetPrices(0, [{ qty: 1, weight: 1000, pct: 100, amt: 0 }]);
eq('A39 100% 줄만 있으면 배분할 곳 없음', allocNone.sum, 0);

/* ---------- B. 화면: 이미 올린 일반 품목에 할인 ---------- */
var r0 = rowAt(0);
type(r0.querySelector('[data-f="name"]'), '커스텀 본체 케이스');
type(r0.querySelector('[data-f="qty"]'), '1');
type(r0.querySelector('[data-f="price"]'), '60530');
eq('B1 할인 전 합계', el('tGrand').textContent, '66,583원');
eq('B2 일반 줄에 할인 칸 보임', discBox(r0).hidden, false);
eq('B3 할인 방식 기본 금액', discModeSel(r0).value, 'amount');
eq('B4 방식 선택지 2개', discModeSel(r0).querySelectorAll('option').length, 2);
eq('B5 할인 없을 때 미리보기 비어 있음', discPrev(r0).textContent, '');
setDiscMode(r0, 'percent');
eq('B6 퍼센트면 자리표시자 %', discIn(r0).placeholder, '%');
typeDisc(r0, '10');
eq('B7 퍼센트 10% 줄 금액', amtOf(r0), '54,477');
eq('B8 퍼센트 10% 합계', el('tGrand').textContent, '59,925원');
eq('B9 미리보기: 할인 -6,053 → 54,477', discPrev(r0).textContent, '10% · −6,053 → 54,477');
eq('B10 퍼센트 방식 유지', discModeSel(r0).value, 'percent');
ok('B11 할인 걸린 줄 표시', r0.classList.contains('has-itemdisc'), r0.className);

setDiscMode(r0, 'amount');
eq('B12 금액으로 바꾸면 자리표시자 0', discIn(r0).placeholder, '0');
typeDisc(r0, '5000');
eq('B13 금액 5,000 할인', amtOf(r0), '55,530');
eq('B14 금액 미리보기', discPrev(r0).textContent, '−5,000 → 55,530');
blur(discIn(r0));
eq('B15 금액은 쉼표로 정리', discIn(r0).value, '5,000');
typeDisc(r0, '999999');
eq('B16 줄 금액보다 큰 금액 할인은 0원까지', amtOf(r0), '0');
typeDisc(r0, '');
eq('B17 할인을 지우면 원래 금액', amtOf(r0), '60,530');
eq('B18 할인을 지우면 합계도 원래', el('tGrand').textContent, '66,583원');

setDiscMode(r0, 'percent');
typeDisc(r0, '150');
blur(discIn(r0));
eq('B19 퍼센트 100 초과는 100으로', discIn(r0).value, '100');
eq('B20 100%면 0원', amtOf(r0), '0');
setDiscMode(r0, 'amount');
typeDisc(r0, '200');
setDiscMode(r0, 'percent');
eq('B21 100 넘는 금액을 퍼센트로 쓸 수 없어 비움', discIn(r0).value, '');
typeDisc(r0, '10');
setDiscMode(r0, 'amount');
typeDisc(r0, '6053');
eq('B22 금액 6,053 할인', amtOf(r0), '54,477');

/* 서비스·할인 줄에는 개별 할인 칸이 없다 */
var r1 = newRow(1);
setKind(r1, 'service');
eq('B23 서비스 줄은 할인 칸 숨김', discBox(r1).hidden, true);
setKind(r1, 'discount');
eq('B24 할인 줄도 개별 할인 칸 숨김', discBox(r1).hidden, true);
setKind(r1, 'normal');
eq('B25 다시 일반이면 할인 칸 보임', discBox(r1).hidden, false);

var read = api().readItems();
eq('B26 readItems 개별 할인액', read[0].itemDiscount, 6053);
eq('B27 readItems 개별 할인 방식', read[0].itemDiscountMode, 'amount');
eq('B28 readItems 줄 금액은 할인 후', read[0].amount, 54477);
eq('B29 할인 없는 일반 줄도 필드 있음(0)', read.length >= 1 && read[0].itemDiscount !== undefined, true);

/* 두 줄: 한 줄은 금액, 한 줄은 % */
var r2 = newRow(2);
type(r2.querySelector('[data-f="name"]'), '커스텀 팬');
type(r2.querySelector('[data-f="qty"]'), '9');
type(r2.querySelector('[data-f="price"]'), '3363');
setDiscMode(r2, 'percent');
typeDisc(r2, '10');
eq('B30 둘째 줄 퍼센트 할인 금액', amtOf(r2), '27,240');
eq('B31 두 줄 합계', el('tGrand').textContent, '89,889원');
var read2 = api().readItems();
eq('B32 둘째 줄 방식 percent', read2[1].itemDiscountMode, 'percent');
eq('B33 둘째 줄 할인율 10', read2[1].itemDiscount, 10);

/* ---------- C. 미리보기 HTML ---------- */
var inv = {
  number: '2026-12-10-011', type: 'statement', vatMode: 'exclusive',
  issueDate: '2026-12-10', dueDate: '', clientName: '한결상사', clientBizNo: '', clientContact: '',
  items: MIX, memo: ''
};
var sheet = api().sheetHTML(inv);
ok('C1 미리보기에 개별 할인 표시', sheet.indexOf('할인 10% -3,027') >= 0, sheet.slice(0, 200));
ok('C2 미리보기에 할인 후 줄 금액', sheet.indexOf('27,240') >= 0);
ok('C3 개별 할인 줄 클래스', sheet.indexOf('is-itemdisc') >= 0);
ok('C4 할인 배지 래퍼', sheet.indexOf('c-name-in') >= 0);
eq('C5 미리보기 합계', api().calcTotals('exclusive', MIX).grand, 83592);
ok('C6 미리보기에 깨짐 없음', sheet.indexOf('undefined') < 0 && sheet.indexOf('NaN') < 0);
var plain = api().sheetHTML({
  number: 'x', type: 'statement', vatMode: 'exclusive', issueDate: '2026-12-10', dueDate: '',
  clientName: 'A', clientBizNo: '', clientContact: '', items: [ONE], memo: ''
});
ok('C7 할인 없는 줄에는 배지 없음', plain.indexOf('c-name-in') < 0 && plain.indexOf('is-itemdisc') < 0);

/* ---------- D. 2x PNG ---------- */
function canvasStub(){
  var ctx = {
    _texts: [], _stack: [], _moved: false,
    font: '', fillStyle: '', strokeStyle: '', lineWidth: 1, textAlign: 'left', textBaseline: '', globalAlpha: 1,
    save: function(){ ctx._stack.push(ctx._moved); },
    restore: function(){ ctx._moved = !!ctx._stack.pop(); },
    scale: function(){}, translate: function(){ ctx._moved = true; }, rotate: function(){ ctx._moved = true; },
    beginPath: function(){}, moveTo: function(){}, lineTo: function(){}, quadraticCurveTo: function(){},
    closePath: function(){}, fill: function(){}, stroke: function(){}, fillRect: function(){}, strokeRect: function(){},
    measureText: function(s){ return { width: String(s).length * 6 }; },
    fillText: function(s, x, y){ ctx._texts.push(String(s)); }
  };
  return {
    width: 0, height: 0,
    getContext: function(){ return ctx; },
    toBlob: function(cb){ cb(null); },
    toDataURL: function(){ return 'data:image/png;base64,AAAA'; },
    _ctx: ctx
  };
}
var __origCreate = document.createElement;
globalThis.__canvas2 = null;
document.createElement = function(tag){
  if (String(tag).toLowerCase() === 'canvas'){
    globalThis.__canvas2 = canvasStub();
    return globalThis.__canvas2;
  }
  return __origCreate(tag);
};
api().exportPNG(inv);
document.createElement = __origCreate;
var drawn = globalThis.__canvas2 ? globalThis.__canvas2._ctx._texts.join('\n') : '';
ok('D1 PNG 캔버스 생성', !!globalThis.__canvas2);
ok('D2 PNG에 개별 할인 표시', drawn.indexOf('할인 10% -3,027') >= 0, drawn.slice(0, 400));
ok('D3 PNG에 할인 후 줄 금액', drawn.indexOf('27,240') >= 0);
ok('D4 PNG에 품명', drawn.indexOf('본체') >= 0);
ok('D5 PNG 합계', drawn.indexOf('83,592') >= 0, drawn.slice(-300));

/* ---------- E. 역산: 개별 % · 금액 + 전체 할인 ---------- */
clearRow(rowAt(2));
click(rowAt(2).querySelector('[data-act="remove"]'));
click(rowAt(1).querySelector('[data-act="remove"]'));
eq('E1 줄 1개로 정리', rows().length, 1);
type(rowAt(0).querySelector('[data-f="name"]'), '본체');
type(rowAt(0).querySelector('[data-f="qty"]'), '1');
type(rowAt(0).querySelector('[data-f="price"]'), '60530');
typeDisc(rowAt(0), '');
setDiscMode(rowAt(0), 'percent');
typeDisc(rowAt(0), '10');
type(el('fxTarget'), '60000');
click(el('btnReverse'));
eq('E2 퍼센트 10% 한 줄 역산 합계', el('tGrand').textContent, '60,000원');
eq('E3 역산 뒤에도 할인율 유지', discIn(rowAt(0)).value, '10');
eq('E4 역산 단가는 할인 전 금액(60,606)', priceOf(rowAt(0)), '60,606');
eq('E5 역산 줄 금액은 할인 후(공급가)', amtOf(rowAt(0)), '54,545');
ok('E6 역산 안내에 품목 할인', el('toast').textContent.indexOf('품목 할인') >= 0, el('toast').textContent);

/* 개별 금액 할인 + 전체 % + 전체 금액을 함께 */
var r1b = newRow(1);
type(r1b.querySelector('[data-f="name"]'), '팬');
type(r1b.querySelector('[data-f="qty"]'), '9');
type(r1b.querySelector('[data-f="price"]'), '3363');
setDiscMode(r1b, 'amount');
typeDisc(r1b, '5000');
blur(discIn(r1b));
var r2b = newRow(2);
setKind(r2b, 'discount');
var dm = r2b.querySelector('[data-f="discmode"]');
dm.value = 'percent';
__fire(dm, 'change');
type(r2b.querySelector('[data-f="price"]'), '10');
var r3b = newRow(3);
setKind(r3b, 'discount');
type(r3b.querySelector('[data-f="price"]'), '3000');
type(el('fxTarget'), '100000');
click(el('btnReverse'));
eq('E7 개별 금액 + 전체 % · 금액 역산 합계', el('tGrand').textContent, '100,000원');
eq('E8 개별 금액 할인 유지', discIn(r1b).value, '5,000');
var itemsE = api().readItems();
var unit1 = Math.abs(Number(itemsE[1].price));
eq('E9 개별 금액 할인 반영', itemsE[1].amount, Math.round(9 * unit1) - 5000);
eq('E10 전체 퍼센트는 개별 할인 후 합계 기준', itemsE[2].amount, -Math.round(api().normalNet(itemsE) * 10 / 100));
eq('E11 전체 금액 할인 그대로', itemsE[3].amount, -3000);
eq('E12 역산 뒤에도 할인 전 단가는 정수', itemsE[1].price, Math.round(itemsE[1].price));
eq('E13 품목 합계가 공급가와 일치', api().itemsSum(itemsE), api().supplyForTotal(100000, 'exclusive'));

/* 100% 개별 할인만 있으면 역산할 곳이 없다 */
setDiscMode(rowAt(0), 'percent');
typeDisc(rowAt(0), '100');
setDiscMode(r1b, 'percent');
typeDisc(r1b, '100');
var kept100 = priceOf(rowAt(0));
type(el('fxTarget'), '50000');
click(el('btnReverse'));
ok('E14 전부 100%면 역산 불가 안내', el('toast').textContent.indexOf('100%') >= 0, el('toast').textContent);
eq('E15 100%일 때 단가 그대로', priceOf(rowAt(0)), kept100);
typeDisc(rowAt(0), '10');
var rr = api().readItems()[0];
eq('E16 되돌린 뒤 줄 금액', rr.amount, api().lineNet(rr));

/* 100% 할인 줄은 단가를 그대로 두고 나머지 줄이 목표를 맞춘다 */
typeDisc(r1b, '100');
var price1b = priceOf(r1b);
type(el('fxTarget'), '60000');
click(el('btnReverse'));
eq('E17 100% 줄은 단가 유지', priceOf(r1b), price1b);
eq('E18 나머지 줄로 목표 달성', el('tGrand').textContent, '60,000원');

/* ---------- F. 즐겨찾기: 개별 할인 저장·복원 ---------- */
click(rowAt(0).querySelector('[data-act="fav"]'));
var store = JSON.parse(localStorage.getItem('fav_items') || 'null');
ok('F1 즐겨찾기 저장', store && store.length === 1, JSON.stringify(store));
eq('F2 저장된 개별 할인율', store[0].itemDiscount, 10);
eq('F3 저장된 개별 할인 방식', store[0].itemDiscountMode, 'percent');
eq('F4 저장된 종류', store[0].kind, 'normal');
api().toggleFavPanel(true);
ok('F5 즐겨찾기 목록에 할인 표시', el('favList').textContent.indexOf('할인 10%') >= 0, el('favList').textContent);
api().toggleFavPanel(false);
click(el('btnAddItem'));
var empty = rowAt(rows().length - 1);
api().insertFav(0);
eq('F6 복원된 할인 방식', discModeSel(empty).value, 'percent');
eq('F7 복원된 할인율', discIn(empty).value, '10');
eq('F8 복원된 줄 금액', amtOf(empty), api().comma(Number(store[0].price) - Math.round(Number(store[0].price) * 0.1)));
ok('F9 할인 다른 즐겨찾기는 다른 키', api().favKey(api().favList()[0]) !==
  api().favKey({ name: store[0].name, spec: store[0].spec, cur: store[0].cur, kind: 'normal', itemDiscount: 0, itemDiscountMode: 'amount' }));
var merged = api().mergeFavs([], [{ name: '케이스', spec: '', qty: 1, price: 10000, cur: 'KRW', fx: 0, kind: 'normal', itemDiscount: 15, itemDiscountMode: 'percent' }]);
eq('F10 클라우드 즐겨찾기 할인 보존', merged[0].itemDiscount, 15);
eq('F11 클라우드 즐겨찾기 방식 보존', merged[0].itemDiscountMode, 'percent');
var legacyMerged = api().mergeFavs([], [{ name: '옛 품목', spec: '', qty: 1, price: 10000, cur: 'KRW', fx: 0, kind: 'normal' }]);
eq('F12 예전 즐겨찾기 할인 0', legacyMerged[0].itemDiscount, 0);

/* ---------- G. 예전 저장본 호환 ---------- */
var LEGACY = {
  number: '2026-12-09-001', type: 'statement', vatMode: 'inclusive',
  issueDate: '2026-12-09', dueDate: '', clientName: '적극적인잉어4962', clientBizNo: '', clientContact: '',
  items: [
    { name: '본체', spec: '', qty: 1, price: 100000, amount: 100000 },
    { name: '할인', spec: '', qty: 1, price: 10000, amount: -10000, kind: 'discount' }
  ],
  memo: ''
};
eq('G1 예전 계산서 합계', api().calcTotals('inclusive', LEGACY.items).grand, 90000);
ok('G2 예전 계산서 미리보기 할인', api().sheetHTML(LEGACY).indexOf('-10,000') >= 0);
ok('G3 예전 계산서에는 개별 할인 배지 없음', api().sheetHTML(LEGACY).indexOf('c-name-in') < 0);
var legacyRow = api().addItemRow({ name: '옛 품목', qty: 2, price: 1500, kind: 'normal' });
eq('G4 예전 품목을 줄로 열면 할인 없음', discIn(legacyRow).value, '');
eq('G5 예전 품목 줄 금액', amtOf(legacyRow), '3,000');
eq('G6 예전 품목을 읽으면 할인 0', api().readItems()[api().readItems().length - 1].itemDiscount, 0);
var savedRow = api().addItemRow({ name: '저장 품목', qty: 1, price: 10000, kind: 'normal', itemDiscount: 10, itemDiscountMode: 'percent' });
eq('G7 저장본을 줄로 열면 할인율', discIn(savedRow).value, '10');
eq('G8 저장본을 줄로 열면 방식', discModeSel(savedRow).value, 'percent');
eq('G9 저장본을 줄로 열면 할인 후 금액', amtOf(savedRow), '9,000');
eq('G10 저장본을 다시 읽어도 그대로', api().readItems()[api().readItems().length - 1].itemDiscount, 10);
click(savedRow.querySelector('[data-act="remove"]'));
click(legacyRow.querySelector('[data-act="remove"]'));

/* ---------- H. 외화 품목의 개별 할인 ---------- */
while (rows().length > 1) click(rowAt(rows().length - 1).querySelector('[data-act="remove"]'));
clearRow(rowAt(0));
var rH = rowAt(0);
type(rH.querySelector('[data-f="name"]'), '외화 품목 USD');
var curSelH = rH.querySelector('[data-f="fxcur"]');
curSelH.value = 'USD';
__fire(curSelH, 'change');
type(rH.querySelector('[data-f="fx"]'), '45');
setDiscMode(rH, 'percent');
typeDisc(rH, '10');
eq('H1 외화 품목 단가 환산(1$=1,345원)', priceOf(rH), '60,525');
eq('H2 외화 품목 개별 할인 금액', amtOf(rH), '54,472');
eq('H3 환산 합계에도 개별 할인 반영', api().fxItemTotals().krw, 54472);
typeDisc(rH, '');
eq('H4 할인 지우면 환산 합계 원복', api().fxItemTotals().krw, 60525);

JSON.stringify({ total: __result.length, pass: __result.filter(function(r){ return r.pass; }).length,
  fails: __result.filter(function(r){ return !r.pass; }) });
