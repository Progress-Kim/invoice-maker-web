/* 할인·서비스 표기 + 품목 즐겨찾기 테스트 (DOM 스텁에서 실행) */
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
function rowAt(i){ return el('itemList').querySelectorAll('.item-row')[i]; }
function rowCount(){ return el('itemList').querySelectorAll('.item-row').length; }
function setKind(row, kind){
  var s = row.querySelector('[data-f="kind"]');
  s.value = kind;
  __fire(s, 'change');
}
function setCur(row, cur){
  var s = row.querySelector('[data-f="fxcur"]');
  s.value = cur;
  __fire(s, 'change');
}
function priceOf(row){ return row.querySelector('[data-f="price"]').value; }
function numOf(s){ return Number(String(s).replace(/[^0-9]/g, '')) || 0; }
function nameOf(row){ return row.querySelector('[data-f="name"]').value; }
function amtOf(row){ return row.querySelector('[data-role="amount"]').textContent; }
function starOf(row){ return row.querySelector('[data-act="fav"]'); }
function favStore(){ return JSON.parse(localStorage.getItem('fav_items') || 'null'); }
function api(){ return globalThis.__invoiceTest.api; }

var LEGACY = [
  { name: '커스텀 본체 케이스', spec: '$45.00', qty: 1, price: 60530, amount: 60530 },
  { name: '커스텀 팬 커버 240mm', spec: '$8.50', qty: 1, price: 11431, amount: 11431 },
  { name: '커스텀 팬', spec: '$2.50/개', qty: 9, price: 3363, amount: 30267 },
  { name: '해외 송금 수수료', spec: '1식', qty: 1, price: 772, amount: 772 },
  { name: '디자인비', spec: '1식', qty: 1, price: 40000, amount: 40000 }
];

/* ---------------- A. boot ---------------- */
eq('A1 즐겨찾기 버튼 기본 문구', el('btnFavs').textContent, '★ 즐겨찾기');
ok('A2 boot 때 fav_items 를 만들지 않는다', localStorage.getItem('fav_items') === null, localStorage.getItem('fav_items'));
ok('A3 즐겨찾기 패널은 닫혀 있다', el('favPanel').hidden === true);
eq('A4 줄 종류 기본값', rowAt(0).querySelector('[data-f="kind"]').value, 'normal');
eq('A5 일반 줄 단가칸 활성', rowAt(0).querySelector('[data-f="price"]').disabled, false);
eq('A6 일반 줄 금액', amtOf(rowAt(0)), '0');
eq('A7 종류 선택기는 select', rowAt(0).querySelector('[data-f="kind"]').tagName, 'SELECT');
eq('A8 종류 선택지 3개', rowAt(0).querySelector('[data-f="kind"]').querySelectorAll('option').length, 3);

/* ---------------- B. 일반 품목 ---------------- */
type(rowAt(0).querySelector('[data-f="name"]'), '본체');
type(rowAt(0).querySelector('[data-f="qty"]'), '1');
type(rowAt(0).querySelector('[data-f="price"]'), '10000');
eq('B1 일반 줄 금액', amtOf(rowAt(0)), '10,000');
eq('B2 일반 합계', el('tGrand').textContent, '11,000원');
ok('B3 일반 줄에 종류 클래스 없음', rowAt(0).className.indexOf('is-service') < 0 && rowAt(0).className.indexOf('is-discount') < 0, rowAt(0).className);

/* ---------------- C. 서비스(무상) ---------------- */
type(rowAt(1).querySelector('[data-f="name"]'), '방문 설치');
setKind(rowAt(1), 'service');
ok('C1 서비스 줄 단가칸 비활성', rowAt(1).querySelector('[data-f="price"]').disabled === true);
eq('C2 서비스 단가 placeholder', rowAt(1).querySelector('[data-f="price"]').placeholder, '무상');
eq('C3 서비스 단가 비움', priceOf(rowAt(1)), '');
eq('C4 서비스 금액 표시', amtOf(rowAt(1)), '무상');
ok('C5 서비스 줄 클래스', rowAt(1).className.indexOf('is-service') >= 0, rowAt(1).className);
eq('C6 서비스는 합계에 영향 없음', el('tGrand').textContent, '11,000원');
eq('C7 서비스 선택기 클래스', rowAt(1).querySelector('[data-f="kind"]').className, 'kind-sel is-service');
eq('C8 서비스 금액 단위 숨김', rowAt(1).querySelector('[data-role="amtunit"]').hidden, true);
eq('C9 서비스 "=" 기호 숨김', rowAt(1).querySelector('[data-role="amtpre"]').hidden, true);
ok('C10 환산 요약에 서비스 제외', el('fxSumNote').innerHTML.indexOf('10,000원') >= 0, el('fxSumNote').innerHTML);
var readSvc = api().readItems().filter(function(it){ return it.kind === 'service'; });
eq('C11 readItems 서비스 항목', readSvc.length, 1);
eq('C12 readItems 서비스 금액 0', readSvc[0].amount, 0);
eq('C13 readItems 서비스 이름', readSvc[0].name, '방문 설치');

/* ---------------- D. 할인 ---------------- */
click(el('btnAddItem'));
var row2 = rowAt(2);
type(row2.querySelector('[data-f="name"]'), '단골 할인');
setKind(row2, 'discount');
eq('D1 할인 단가 placeholder', row2.querySelector('[data-f="price"]').placeholder, '할인액');
type(row2.querySelector('[data-f="price"]'), '1000');
eq('D2 할인 금액 음수 표시', amtOf(row2), '-1,000');
ok('D3 할인 줄 클래스', row2.className.indexOf('is-discount') >= 0, row2.className);
eq('D4 할인 반영 합계', el('tGrand').textContent, '9,900원');
eq('D5 할인 선택기 클래스', row2.querySelector('[data-f="kind"]').className, 'kind-sel is-discount');
eq('D5b 할인 줄은 통화 선택 숨김', row2.querySelector('.fx-mini').hidden, true);
type(row2.querySelector('[data-f="qty"]'), '2');
eq('D6 수량 2 할인 금액', amtOf(row2), '-2,000');
eq('D7 수량 2 할인 합계', el('tGrand').textContent, '8,800원');
type(row2.querySelector('[data-f="qty"]'), '1');
eq('D8 수량 되돌린 뒤 금액', amtOf(row2), '-1,000');

/* 단가 → 미리보기/PNG 텍스트 */
eq('D9 kindPriceText 일반', api().kindPriceText({ kind: 'normal', price: 10000 }), '10,000');
eq('D10 kindPriceText 서비스', api().kindPriceText({ kind: 'service', price: 5000 }), '무상');
eq('D11 kindPriceText 할인', api().kindPriceText({ kind: 'discount', price: 1000 }), '1,000');
eq('D12 kindAmountText 할인', api().kindAmountText({ kind: 'discount', qty: 2, price: 1000 }), '-2,000');
eq('D13 kindAmountText 서비스', api().kindAmountText({ kind: 'service', qty: 3, price: 9000 }), '0');
eq('D14 itemAmount 서비스', api().itemAmount({ kind: 'service', qty: 3, price: 9000 }), 0);
eq('D15 itemAmount 할인', api().itemAmount({ kind: 'discount', qty: 2, price: 1500 }), -3000);

/* 미리보기 HTML */
var inv = {
  number: '2026-12-09-009', type: 'statement', vatMode: 'exclusive',
  issueDate: '2026-12-09', dueDate: '', clientName: '한결상사', clientBizNo: '', clientContact: '',
  items: [
    { name: '본체', spec: 'EA', qty: 1, price: 10000, kind: 'normal' },
    { name: '방문 설치', spec: '1식', qty: 1, price: 0, kind: 'service' },
    { name: '단골 할인', spec: '1식', qty: 1, price: 1000, kind: 'discount' }
  ],
  memo: '서비스 1건 포함'
};
var sheet = api().sheetHTML(inv);
ok('D16 미리보기 서비스 태그', sheet.indexOf('tag-svc') >= 0 && sheet.indexOf('서비스</span>') >= 0);
ok('D17 미리보기 서비스 단가 무상', sheet.indexOf('>무상<') >= 0);
ok('D18 미리보기 할인 태그', sheet.indexOf('tag-disc') >= 0 && sheet.indexOf('할인</span>') >= 0);
ok('D19 미리보기 할인 금액 -', sheet.indexOf('-1,000') >= 0);
ok('D20 미리보기 할인 금액 클래스', sheet.indexOf('c-amt is-disc') >= 0);
ok('D21 미리보기 서비스 금액 클래스', sheet.indexOf('c-amt is-svc') >= 0);
ok('D22 미리보기 합계 9,900', sheet.indexOf('9,900') >= 0);
eq('D23 calcTotals 할인 반영', api().calcTotals('exclusive', inv.items).grand, 9900);

/* ---------------- E. 종류 전환 시 단가 보존 ---------------- */
setKind(rowAt(1), 'normal');
type(rowAt(1).querySelector('[data-f="price"]'), '5000');
eq('E1 일반 복귀 뒤 단가 입력', priceOf(rowAt(1)), '5000');
eq('E2 일반 단가 합계 반영', el('tGrand').textContent, '15,400원');
setKind(rowAt(1), 'service');
eq('E3 서비스로 바꾸면 단가 비움', priceOf(rowAt(1)), '');
eq('E4 서비스 합계', el('tGrand').textContent, '9,900원');
setKind(rowAt(1), 'normal');
eq('E5 일반 복귀 시 단가 복원', priceOf(rowAt(1)), '5000');
ok('E6 일반 복귀 단가칸 활성', rowAt(1).querySelector('[data-f="price"]').disabled === false);
eq('E7 일반 복귀 합계', el('tGrand').textContent, '15,400원');
setKind(rowAt(1), 'service');
eq('E8 다시 서비스 단가 비움', priceOf(rowAt(1)), '');
eq('E9 다시 서비스 합계', el('tGrand').textContent, '9,900원');

/* ---------------- F. 역산(단가 역산) 호환 ---------------- */
type(el('fxTarget'), '11000');
click(el('btnReverse'));
eq('F1 역산: 일반 줄에만 배분', priceOf(rowAt(0)), '11,000');
eq('F2 역산: 서비스 줄 단가 그대로', priceOf(rowAt(1)), '');
ok('F3 역산: 서비스 줄 비활성 유지', rowAt(1).querySelector('[data-f="price"]').disabled === true);
eq('F4 역산: 할인 줄 금액 그대로', numOf(priceOf(rowAt(2))), 1000);
eq('F5 역산: 할인 포함 합계 일치', el('tGrand').textContent, '11,000원');
eq('F6 역산: 할인 줄 금액 표시 유지', amtOf(rowAt(2)), '-1,000');
click(el('btnUndoReverse'));
eq('F7 역산 되돌리기', numOf(priceOf(rowAt(0))), 10000);
eq('F8 되돌린 뒤 합계', el('tGrand').textContent, '9,900원');

/* ---------------- G. 즐겨찾기 저장 ---------------- */
click(starOf(rowAt(0)));
var store = favStore();
ok('G1 fav_items 생성', store && store.length === 1, JSON.stringify(store));
eq('G2 저장된 품명', store[0].name, '본체');
eq('G3 저장된 단가', store[0].price, 10000);
eq('G4 저장된 종류', store[0].kind, 'normal');
eq('G5 저장된 통화', store[0].cur, 'KRW');
ok('G6 저장 형식 키', ['name', 'spec', 'qty', 'price', 'cur', 'fx', 'kind'].every(function(k){ return Object.prototype.hasOwnProperty.call(store[0], k); }), Object.keys(store[0]).join(','));
eq('G7 즐겨찾기 버튼 개수', el('btnFavs').textContent, '★ 즐겨찾기 (1)');
ok('G8 별 채워짐', starOf(rowAt(0)).className.indexOf('on') >= 0, starOf(rowAt(0)).className);
click(starOf(rowAt(0)));
eq('G9 같은 품목 다시 저장해도 1개', favStore().length, 1);
click(starOf(rowAt(1)));
click(starOf(rowAt(2)));
eq('G10 세 종류 저장', favStore().length, 3);
eq('G11 버튼 개수 갱신', el('btnFavs').textContent, '★ 즐겨찾기 (3)');
eq('G12 최근 저장이 맨 앞', favStore()[0].kind, 'discount');
eq('G13 저장 목록 종류', favStore().map(function(f){ return f.kind; }).join(','), 'discount,service,normal');
eq('G14 서비스 즐겨찾기 단가 0', favStore()[1].price, 0);

/* 패널 */
click(el('btnFavs'));
ok('G15 패널 열림', el('favPanel').hidden === false);
eq('G16 패널 목록 3개', el('favList').querySelectorAll('.fav-item').length, 3);
ok('G17 패널에 품명', el('favList').innerHTML.indexOf('단골 할인') >= 0);
ok('G18 패널에 종류 태그', el('favList').innerHTML.indexOf('tag-disc') >= 0);
ok('G19 패널에 무상 표기', el('favList').innerHTML.indexOf('무상') >= 0);

/* ---------------- H. 즐겨찾기 불러오기 ---------------- */
var beforeRows = rowCount();
click(el('favList').querySelectorAll('.fav-add')[0]);
eq('H1 빈 줄 없으면 새 줄 추가', rowCount(), beforeRows + 1);
var last = rowAt(rowCount() - 1);
eq('H2 불러온 품명', nameOf(last), '단골 할인');
eq('H3 불러온 종류', last.querySelector('[data-f="kind"]').value, 'discount');
eq('H4 불러온 금액 음수', amtOf(last), '-1,000');
ok('H5 불러온 줄 클래스', last.className.indexOf('is-discount') >= 0, last.className);
eq('H6 불러온 단가칸 placeholder', last.querySelector('[data-f="price"]').placeholder, '할인액');
eq('H6b 불러온 할인 줄 통화 숨김', last.querySelector('.fx-mini').hidden, true);

/* 빈 줄 채우기 */
type(rowAt(0).querySelector('[data-f="name"]'), '');
type(rowAt(0).querySelector('[data-f="price"]'), '');
eq('H7 0번 줄 비움', nameOf(rowAt(0)), '');
var beforeFill = rowCount();
click(el('favList').querySelectorAll('.fav-add')[2]);
eq('H8 빈 줄을 채우면 줄 수 그대로', rowCount(), beforeFill);
eq('H9 빈 줄에 품명', nameOf(rowAt(0)), '본체');
eq('H10 빈 줄에 단가', priceOf(rowAt(0)), '10,000');
ok('H11 빈 줄 채운 뒤 별 채워짐', starOf(rowAt(0)).className.indexOf('on') >= 0, starOf(rowAt(0)).className);

/* ---------------- I. 즐겨찾기 삭제 ---------------- */
var n0 = favStore().length;
click(el('favList').querySelectorAll('.fav-add')[0].parentNode.querySelector('[data-act="drop"]'));
eq('I1 삭제 후 저장 개수', favStore().length, n0 - 1);
eq('I2 삭제 후 버튼 개수', el('btnFavs').textContent, '★ 즐겨찾기 (' + (n0 - 1) + ')');
eq('I3 삭제 후 패널 목록', el('favList').querySelectorAll('.fav-item').length, n0 - 1);
ok('I4 삭제된 품목은 사라짐', el('favList').innerHTML.indexOf('단골 할인') < 0);
eq('I5 삭제는 저장소에도 반영', JSON.parse(localStorage.getItem('fav_items')).length, n0 - 1);

/* ---------------- J. 외화 품목 즐겨찾기 ---------------- */
setCur(rowAt(0), 'USD');
type(rowAt(0).querySelector('[data-f="fx"]'), '10');
eq('J1 외화 단가 환산', priceOf(rowAt(0)), '13,450');
click(starOf(rowAt(0)));
var usdFav = favStore()[0];
eq('J2 외화 즐겨찾기 통화', usdFav.cur, 'USD');
eq('J3 외화 즐겨찾기 외화 단가', usdFav.fx, 10);
eq('J4 외화 즐겨찾기 원화 단가', usdFav.price, 13450);
click(el('btnAddItem'));
var emptyRow = rowAt(rowCount() - 1);
click(el('favList').querySelectorAll('.fav-add')[0]);
eq('J5 외화 즐겨찾기 줄 수', rowCount(), 5);
eq('J6 외화 즐겨찾기 통화 복원', emptyRow.querySelector('[data-f="fxcur"]').value, 'USD');
eq('J7 외화 즐겨찾기 외화칸', emptyRow.querySelector('[data-f="fx"]').value, '10');
eq('J8 외화 즐겨찾기 원화 단가', priceOf(emptyRow), '13,450');
ok('J9 외화칸 보임', emptyRow.querySelector('[data-f="fx"]').hidden === false);

/* ---------------- K. 기존 저장 계산서 호환 ---------------- */
var legacyInv = {
  id: 'i2026120901', number: '2026-12-09-001', type: 'statement', vatMode: 'inclusive',
  issueDate: '2026-12-09', dueDate: '2027-01-08', clientName: '적극적인잉어4962',
  clientBizNo: '', clientContact: '', items: LEGACY,
  supplyTotal: 130000, vatTotal: 13000, grandTotal: 143000, status: 'unpaid'
};
eq('K1 기존 품목 합계(부가세 포함)', api().calcTotals('inclusive', LEGACY).grand, 143000);
eq('K2 기존 품목 공급가액', api().calcTotals('inclusive', LEGACY).supply, 130000);
eq('K3 kind 없는 품목은 일반', api().normKind(undefined), 'normal');
var legacySheet = api().sheetHTML(legacyInv);
ok('K4 기존 미리보기에 종류 태그 없음', legacySheet.indexOf('tag-svc') < 0 && legacySheet.indexOf('tag-disc') < 0);
ok('K5 기존 미리보기 금액 그대로', legacySheet.indexOf('60,530') >= 0);
ok('K6 기존 미리보기 합계 그대로', legacySheet.indexOf('143,000') >= 0);
eq('K7 기존 품목 itemAmount', api().itemAmount(LEGACY[2]), 30267);

/* ---------------- L. 음수 합계 처리 ---------------- */
eq('L1 마이너스 금액 한글', api().koreanAmount(-10000), '마이너스 일금 일만원정');
eq('L2 마이너스 공급가', api().totalsFromSum('exclusive', -5000).supply, -5000);
eq('L3 마이너스 부가세 0', api().totalsFromSum('exclusive', -5000).vat, 0);
eq('L4 마이너스 합계', api().totalsFromSum('exclusive', -5000).grand, -5000);
eq('L5 양수는 그대로', api().totalsFromSum('exclusive', 10000).grand, 11000);
var onlyDiscount = api().sheetHTML({
  number: 'x', type: 'statement', vatMode: 'exclusive', issueDate: '2026-12-09',
  items: [{ name: '전액 할인', qty: 1, price: 5000, kind: 'discount' }], memo: ''
});
ok('L6 음수 합계 미리보기', onlyDiscount.indexOf('-5,000') >= 0);
ok('L7 음수 한글 금액', onlyDiscount.indexOf('마이너스 일금 오천원정') >= 0, onlyDiscount.slice(0, 200));

var pass = 0;
for (var i = 0; i < __result.length; i++) if (__result[i].pass) pass++;
JSON.stringify({ total: __result.length, pass: pass, fails: __result.filter(function(r){ return !r.pass; }) });
