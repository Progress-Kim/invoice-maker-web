/* 할인 방식(금액 · 퍼센트) + 여러 할인 줄 테스트 (DOM 스텁에서 실행)
   - 퍼센트 할인은 일반 품목의 할인 전 합계를 기준으로 계산
   - 금액 할인과 퍼센트 할인을 여러 줄 섞어도 순서와 무관하게 같은 합계
   - 목표 합계 역산이 퍼센트 + 금액 할인을 함께 반영
   - 예전 저장본(discountMode 없음)은 금액 할인으로 읽음 */
var __result = [];
function ok(name, cond, detail){
  __result.push({ name: name, pass: !!cond, detail: detail === undefined ? '' : String(detail) });
}
function eq(name, got, want){
  ok(name, String(got) === String(want), 'got=' + got + ' want=' + want);
}
function el(id){ return document.getElementById(id); }
function type(node, text){ node.value = text; __fire(node, 'input'); }
function click(node){ __fire(node, 'click'); }
function api(){ return globalThis.__invoiceTest.api; }
function rows(){ return el('itemList').querySelectorAll('.item-row'); }
function rowAt(i){ return rows()[i]; }
function amtOf(row){ return row.querySelector('[data-role="amount"]').textContent; }
function priceOf(row){ return row.querySelector('[data-f="price"]').value; }
function setKind(row, kind){
  var s = row.querySelector('[data-f="kind"]');
  s.value = kind;
  __fire(s, 'change');
}
function setMode(row, mode){
  var s = row.querySelector('[data-f="discmode"]');
  s.value = mode;
  __fire(s, 'change');
}
function favStore(){ return JSON.parse(localStorage.getItem('fav_items') || 'null'); }
function typePrice(row, text){ type(row.querySelector('[data-f="price"]'), text); }

/* ---------- A. 계산 모델 ---------- */
eq('A1 할인 방식 기본값', api().normDiscMode(undefined), 'amount');
eq('A2 모르는 값은 금액 할인', api().normDiscMode('xx'), 'amount');
eq('A3 퍼센트 값 보존', api().normDiscMode('percent'), 'percent');
var MIX = [
  { name: '본체', qty: 2, price: 50000, kind: 'normal' },
  { name: '10% 할인', qty: 1, price: 10, kind: 'discount', discountMode: 'percent' },
  { name: '5% 할인', qty: 1, price: 5, kind: 'discount', discountMode: 'percent' },
  { name: '단골 할인', qty: 1, price: 3000, kind: 'discount' },
  { name: '설치', qty: 1, price: 0, kind: 'service' }
];
eq('A4 일반 합계(할인 전)', api().normalGross(MIX), 100000);
eq('A5 퍼센트 할인율 합계', api().discountPctSum(MIX), 15);
eq('A6 금액 할인 합계', api().discountFixedSum(MIX), 3000);
eq('A7 퍼센트 할인 금액(기준 100,000)', api().itemAmount(MIX[1], 100000), -10000);
eq('A8 퍼센트 100 초과는 100으로', api().itemAmount({ kind: 'discount', discountMode: 'percent', price: 150 }, 100000), -100000);
eq('A9 음수 퍼센트는 0으로', api().itemAmount({ kind: 'discount', discountMode: 'percent', price: -5 }, 100000), 0);
eq('A10 전체 합계(혼합)', api().itemsSum(MIX), 82000);
var REV = MIX.slice().reverse();
eq('A11 줄 순서를 바꿔도 같은 합계', api().itemsSum(REV), 82000);
eq('A12 줄 순서를 바꿔도 같은 부가세', api().calcTotals('exclusive', REV).grand, 90200);
eq('A13 금액 할인(모드 없음) 호환', api().itemAmount({ kind: 'discount', qty: 2, price: 1500 }), -3000);
eq('A14 퍼센트 단가 칸 표기', api().kindPriceText(MIX[1]), '10%');
eq('A15 퍼센트 금액 칸 표기', api().kindAmountText(MIX[1], 100000), '-10,000');
eq('A16 퍼센트 품명 표기', api().itemNameText(MIX[1]), '10% 할인 (10%)');
eq('A17 금액 할인 품명은 그대로', api().itemNameText(MIX[3]), '단골 할인');
eq('A18 퍼센트 10.5 표기', api().pctText(10.5), '10.5');
eq('A19 역산: 퍼센트 없음', api().solveGrossForNet(11000, []), 11000);
eq('A20 역산: 10%면 1/0.9', api().solveGrossForNet(90000, [10]), 100000);

/* ---------- B. 화면: 퍼센트 할인 ---------- */
type(rowAt(0).querySelector('[data-f="name"]'), '본체');
type(rowAt(0).querySelector('[data-f="qty"]'), '1');
typePrice(rowAt(0), '100000');
eq('B1 일반 합계', el('tGrand').textContent, '110,000원');

setKind(rowAt(1), 'discount');
eq('B2 할인 줄 기본 방식 금액', rowAt(1).querySelector('[data-f="discmode"]').value, 'amount');
var modeSel = rowAt(1).querySelector('[data-f="discmode"]');
eq('B3 할인 줄이면 방식 선택기 보임', modeSel.hidden, false);
eq('B4 방식 선택지 2개', modeSel.querySelectorAll('option').length, 2);
setMode(rowAt(1), 'percent');
eq('B5 퍼센트 단가 placeholder', rowAt(1).querySelector('[data-f="price"]').placeholder, '할인율 (%)');
eq('B6 퍼센트 줄 수량 비활성', rowAt(1).querySelector('[data-f="qty"]').disabled, true);
eq('B7 퍼센트 줄 수량 1 고정', rowAt(1).querySelector('[data-f="qty"]').value, '1');
typePrice(rowAt(1), '10');
eq('B8 퍼센트 할인 금액', amtOf(rowAt(1)), '-10,000');
eq('B9 퍼센트 할인 합계', el('tGrand').textContent, '99,000원');
eq('B10 퍼센트 단가 칸 그대로', priceOf(rowAt(1)), '10');

click(el('btnAddItem'));
var row2 = rowAt(2);
setKind(row2, 'discount');
setMode(row2, 'percent');
typePrice(row2, '5');
eq('B11 두 번째 퍼센트 할인 금액', amtOf(row2), '-5,000');
eq('B12 퍼센트 두 줄 합계', el('tGrand').textContent, '93,500원');

click(el('btnAddItem'));
var row3 = rowAt(3);
setKind(row3, 'discount');
typePrice(row3, '3000');
eq('B13 금액 할인 줄은 수량 활성', row3.querySelector('[data-f="qty"]').disabled, false);
eq('B14 금액 할인 금액', amtOf(row3), '-3,000');
eq('B15 세 할인 줄 합계', el('tGrand').textContent, '90,200원');
eq('B16 할인 줄 3개 허용', rows().length, 4);

var read = api().readItems();
eq('B17 readItems 퍼센트 방식', read[1].discountMode, 'percent');
eq('B18 readItems 퍼센트 값', read[1].price, 10);
eq('B19 readItems 퍼센트 금액', read[1].amount, -10000);
eq('B20 readItems 금액 할인 방식', read[3].discountMode, 'amount');
eq('B21 readItems 금액 할인 금액', read[3].amount, -3000);
ok('B22 일반 품목에는 할인 방식 없음', !Object.prototype.hasOwnProperty.call(read[0], 'discountMode'), Object.keys(read[0]).join(','));

/* 방식 전환: 퍼센트 → 금액 → 퍼센트 */
setMode(rowAt(1), 'amount');
eq('B23 금액으로 바꾸면 수량 활성', rowAt(1).querySelector('[data-f="qty"]').disabled, false);
eq('B24 금액으로 바꾸면 placeholder', rowAt(1).querySelector('[data-f="price"]').placeholder, '할인액');
eq('B25 금액 10원으로 계산', amtOf(rowAt(1)), '-10');
setMode(rowAt(1), 'percent');
eq('B26 퍼센트로 되돌리면 금액', amtOf(rowAt(1)), '-10,000');
eq('B27 퍼센트 복귀 합계', el('tGrand').textContent, '90,200원');

/* 금액 할인을 퍼센트로 바꿀 때 100 초과 금액은 비운다 */
setMode(row3, 'percent');
eq('B28 100 초과 금액은 비움', priceOf(row3), '');
setMode(row3, 'amount');
eq('B29 금액으로 돌아와도 빈 칸', priceOf(row3), '');
typePrice(row3, '3000');

/* ---------- C. 미리보기 HTML · PNG 텍스트 ---------- */
var inv = {
  number: '2026-12-10-010', type: 'statement', vatMode: 'exclusive',
  issueDate: '2026-12-10', dueDate: '', clientName: '한결상사', clientBizNo: '', clientContact: '',
  items: MIX, memo: ''
};
var sheet = api().sheetHTML(inv);
ok('C1 미리보기 퍼센트 품명', sheet.indexOf('10% 할인 (10%)') >= 0, sheet.slice(0, 200));
ok('C2 미리보기 퍼센트 단가 칸', sheet.indexOf('>10%<') >= 0);
ok('C3 미리보기 퍼센트 금액 -10,000', sheet.indexOf('-10,000') >= 0);
ok('C4 미리보기 금액 할인 클래스', sheet.indexOf('c-amt is-disc') >= 0);
ok('C5 미리보기 합계 90,200', sheet.indexOf('90,200') >= 0);
eq('C6 미리보기 합계 계산', api().calcTotals('exclusive', MIX).grand, 90200);
eq('C7 부가세는 할인 후 공급가 기준', api().calcTotals('exclusive', MIX).vat, 8200);

/* ---------- D. 역산: 퍼센트 + 금액 할인 ---------- */
/* 줄 정리: 0 일반 60,000 · 1 퍼센트 10% · 2 금액 5,000 */
typePrice(rowAt(0), '60000');
typePrice(rowAt(1), '10');
click(rowAt(3).querySelector('[data-act="remove"]'));
eq('D1 줄 3개', rows().length, 3);
setMode(rowAt(2), 'amount');
typePrice(rowAt(2), '5000');
var beforePct = priceOf(rowAt(1));
type(el('fxTarget'), '100000');
click(el('btnReverse'));
eq('D2 역산: 일반 단가(할인 전 합계)', priceOf(rowAt(0)), '106,566');
eq('D3 역산: 퍼센트 줄 금액', amtOf(rowAt(1)), '-10,657');
eq('D4 역산: 금액 줄 금액', amtOf(rowAt(2)), '-5,000');
eq('D5 역산: 목표 합계 일치', el('tGrand').textContent, '100,000원');
eq('D6 역산: 퍼센트 값 유지', priceOf(rowAt(1)), beforePct);
var revToast = el('toast').textContent;
ok('D7 역산 안내에 퍼센트', revToast.indexOf('할인율 10%') >= 0, revToast);
ok('D8 역산 안내에 금액 할인', revToast.indexOf('5,000') >= 0, revToast);

/* 퍼센트 100%는 역산 불가 안내 */
typePrice(rowAt(1), '100');
var kept = priceOf(rowAt(0));
click(el('btnReverse'));
ok('D9 100% 역산 안내', el('toast').textContent.indexOf('할인율 합계가 100% 이상') >= 0, el('toast').textContent);
eq('D10 100%일 때 단가 그대로', priceOf(rowAt(0)), kept);

/* ---------- E. 즐겨찾기: 할인 방식 저장·복원 ---------- */
typePrice(rowAt(1), '10');
click(rowAt(1).querySelector('[data-act="fav"]'));
var store = favStore();
ok('E1 즐겨찾기 저장', store && store.length === 1, JSON.stringify(store));
eq('E2 저장된 할인 방식', store[0].discountMode, 'percent');
eq('E3 저장된 할인율', store[0].price, 10);
eq('E4 저장된 종류', store[0].kind, 'discount');
click(el('btnAddItem'));
var empty = rowAt(rows().length - 1);
api().insertFav(0);
eq('E5 즐겨찾기 복원 방식', empty.querySelector('[data-f="discmode"]').value, 'percent');
eq('E6 즐겨찾기 복원 할인율', priceOf(empty), '10');
eq('E7 즐겨찾기 복원 종류', empty.getAttribute('data-kind'), 'discount');
eq('E8 즐겨찾기 복원 금액', amtOf(empty), '-10,657');

/* 예전 즐겨찾기(discountMode 없음)는 금액 할인 */
var legacyFavs = api().loadFavs();
eq('E9 예전 즐겨찾기 개수', legacyFavs.length, 1);
var legacyItem = api().favToItem({ name: '옛 할인', kind: 'discount', price: 2000, qty: 1, cur: 'KRW', fx: 0 });
eq('E10 예전 즐겨찾기 방식 기본', legacyItem.discountMode, 'amount');
eq('E11 예전 즐겨찾기 금액', api().itemAmount(legacyItem), -2000);

/* ---------- F. 예전 저장 계산서 호환 ---------- */
var LEGACY_INV = {
  number: '2026-12-09-001', type: 'statement', vatMode: 'inclusive',
  issueDate: '2026-12-09', dueDate: '', clientName: '적극적인잉어4962', clientBizNo: '', clientContact: '',
  items: [
    { name: '본체', spec: '', qty: 1, price: 100000, amount: 100000 },
    { name: '할인', spec: '', qty: 1, price: 10000, amount: -10000, kind: 'discount' }
  ],
  memo: ''
};
eq('F1 예전 계산서 합계', api().calcTotals('inclusive', LEGACY_INV.items).grand, 90000);
eq('F2 예전 계산서 공급가', api().calcTotals('inclusive', LEGACY_INV.items).supply, 81818);
ok('F3 예전 계산서 미리보기 할인', api().sheetHTML(LEGACY_INV).indexOf('-10,000') >= 0);

JSON.stringify({ total: __result.length, pass: __result.filter(function(r){ return r.pass; }).length,
  fails: __result.filter(function(r){ return !r.pass; }) });
