/* 통화 단위 다종 확장 (11종) 테스트
   - 통화 목록·기호·소수 자리·금액 표기
   - 원화 기준 환율 모델(예전 {usdKrw,rmbKrw} 호환)과 교차 환산
   - 환율 보드의 통화 추가/빼기, 통화별 환율 직접 수정
   - 품목 통화, 주 통화·보조 표시 통화, 역산, 미리보기 HTML, 2x PNG
   - 예전 저장본(KRW/USD/RMB) 호환 */
var __result = [];
function ok(name, cond, detail){
  __result.push({ name: name, pass: !!cond, detail: detail === undefined ? '' : String(detail) });
}
function eq(name, got, want){
  ok(name, String(got) === String(want), 'got=' + got + ' want=' + want);
}
function el(id){ return document.getElementById(id); }
function type(node, text){ node.value = text; __fire(node, 'input'); }
function fireChange(node){ __fire(node, 'change'); }
function click(node){ __fire(node, 'click'); }
function api(){ return globalThis.__invoiceTest.api; }
function rows(){ return el('itemList').querySelectorAll('.item-row'); }
function rowAt(i){ return rows()[i]; }
function priceOf(row){ return row.querySelector('[data-f="price"]').value; }
function numOf(s){ return Number(String(s).replace(/[^0-9]/g, '')) || 0; }
function clearBoard(){
  /* 보드에 있는 모든 칸을 비운다(직접 넣은 금액 표시도 함께 풀린다) */
  var curs = api().fxBoardCurs();
  for (var i = 0; i < curs.length; i++){
    var box = el('fxBoard').querySelector('.fx-cell[data-cur="' + curs[i] + '"]');
    var input = box ? box.querySelector('.fx-amt') : null;
    if (input) type(input, '');
  }
}

/* ---------- A. 통화 목록 · 기호 · 소수 자리 ---------- */
var A = api();
eq('A1 통화 11종', A.curs().join(','), 'KRW,USD,CNY,EUR,JPY,GBP,CAD,AUD,HKD,TWD,SGD');
eq('A2 원화 기호', A.curSym('KRW'), '₩');
eq('A3 달러 기호', A.curSym('USD'), '$');
eq('A4 위안 기호', A.curSym('CNY'), '¥');
eq('A5 유로 기호', A.curSym('EUR'), '€');
eq('A6 엔 기호', A.curSym('JPY'), '¥');
eq('A7 파운드 기호', A.curSym('GBP'), '£');
eq('A8 캐나다달러 기호', A.curSym('CAD'), 'C$');
eq('A9 호주달러 기호', A.curSym('AUD'), 'A$');
eq('A10 홍콩달러 기호', A.curSym('HKD'), 'HK$');
eq('A11 대만달러 기호', A.curSym('TWD'), 'NT$');
eq('A12 싱가포르달러 기호', A.curSym('SGD'), 'S$');
eq('A13 소수 자리 원화', A.curDec('KRW'), 0);
eq('A14 소수 자리 엔', A.curDec('JPY'), 0);
eq('A15 소수 자리 대만달러', A.curDec('TWD'), 0);
eq('A16 소수 자리 유로', A.curDec('EUR'), 2);
eq('A17 소수 자리 파운드', A.curDec('GBP'), 2);
eq('A18 소수 자리 달러', A.curDec('USD'), 2);
eq('A19 소수 자리 위안', A.curDec('CNY'), 2);
eq('A20 RMB 별칭 → CNY', A.curCode('RMB'), 'CNY');
eq('A21 rmb 소문자도 별칭', A.curCode('rmb'), 'CNY');
eq('A22 모르는 통화는 원화', A.curCode('XXX'), 'KRW');
eq('A23 빈 값은 원화', A.curCode(''), 'KRW');

/* 금액 표기 */
eq('B1 원화 정수 표기', A.fxAmtText('KRW', 1234.6), '1,235');
eq('B2 엔 정수 표기', A.fxAmtText('JPY', 1234.56), '1,235');
eq('B3 대만달러 정수 표기', A.fxAmtText('TWD', 1234.5), '1,235');
eq('B4 달러 소수 둘째', A.fxAmtText('USD', 1234.5), '1,234.50');
eq('B5 유로 소수 둘째', A.fxAmtText('EUR', 1234.567), '1,234.57');
eq('B6 파운드 0.5', A.fxAmtText('GBP', 0.5), '0.50');
eq('B7 RMB 별칭 표기', A.fxAmtText('RMB', 723.115), '723.12');
eq('B8 음수 표기', A.fxAmtText('EUR', -1234.5), '-1,234.50');
eq('B9 fxRound 엔', A.fxRound('JPY', 8.6), 9);
eq('B10 fxRound 유로', A.fxRound('EUR', 8.666), 8.67);
eq('B11 moneyFor 원화', A.moneyFor('KRW', 11000), '11,000원');
eq('B12 moneyFor 유로', A.moneyFor('EUR', 7.59), '€7.59');
eq('B13 moneyFor 엔', A.moneyFor('JPY', 1234.4), '¥1,234');
eq('B14 sheetMoney 원화는 숫자만', A.sheetMoney('KRW', 11000), '11,000');
eq('B15 sheetMoney 유로', A.sheetMoney('EUR', 7.59), '€7.59');

/* ---------- C. 환율 모델 ---------- */
var def = A.fxPer();
eq('C1 기본 1$ 원화', def.USD, 1345);
eq('C2 기본 1¥ 원화', def.CNY, 186);
eq('C3 기본 1€ 원화', def.EUR, 1450);
eq('C4 기본 1£ 원화', def.GBP, 1700);
eq('C5 기본 1엔 원화', def.JPY, 8.9);
eq('C6 기본 원화 1', def.KRW, 1);
var legacy = A.fxPer({ usdKrw: 1500, rmbKrw: 200 });
eq('C7 예전 환율 1$', legacy.USD, 1500);
eq('C8 예전 환율 1¥', legacy.CNY, 200);
eq('C9 예전 환율에도 1€ 기본값', legacy.EUR, 1450);
eq('C10 유로→달러 교차 환산', A.fxRound('USD', A.fxConvert(1000, 'EUR', 'USD', { usdKrw: 1345, rmbKrw: 186 })), 1078.07);
eq('C11 원화 100만 → 엔', A.fxRound('JPY', A.fxConvert(1000000, 'KRW', 'JPY', { usdKrw: 1345, rmbKrw: 186 })), 112360);
eq('C12 파운드→캐나다달러', A.fxRound('CAD', A.fxConvert(100, 'GBP', 'CAD', { usdKrw: 1345, rmbKrw: 186 })), 176.17);
eq('C13 왕복 환산 유로', A.fxRound('EUR', A.fxConvert(A.fxConvert(250, 'EUR', 'KRW'), 'KRW', 'EUR')), 250);
eq('C14 RMB = CNY 환산', A.fxConvert(500, 'RMB', 'USD'), A.fxConvert(500, 'CNY', 'USD'));
eq('C15 홍콩달러→대만달러', A.fxRound('TWD', A.fxConvert(1000, 'HKD', 'TWD')), 4145);
eq('C16 싱가포르→유로', A.fxRound('EUR', A.fxConvert(100, 'SGD', 'EUR')), 68.97);
eq('C17 fxPairRates 유로+달러', A.fxRound2(A.fxPairRates('EUR', 1000, 'USD', 1345, { usdKrw: 1345, rmbKrw: 186 }).per.EUR), 1809.03);
eq('C18 fxPairRates 달러 유지', A.fxRound2(A.fxPairRates('EUR', 1000, 'USD', 1345, { usdKrw: 1345, rmbKrw: 186 }).usdKrw), 1345);

/* ---------- D. 환율 보드: 통화 추가 ---------- */
eq('D1 추가 전 추가칸 없음', el('fxBoard').querySelectorAll('.fx-cell.is-extra').length, 0);
ok('D2 유로 추가', A.fxAddCur('EUR') === true);
eq('D3 추가칸 생김', el('fxBoard').querySelectorAll('.fx-cell.is-extra').length, 1);
ok('D4 유로 금액칸', !!el('fxIn_EUR'));
ok('D5 유로 환율칸', !!el('fxRate_EUR'));
eq('D6 유로 환율 기본값', el('fxRate_EUR').value, '1,450');
eq('D7 같은 통화 다시 추가 안 함', A.fxAddCur('EUR'), false);
eq('D8 기본 통화 추가 안 함', A.fxAddCur('USD'), false);
eq('D9 원화 추가 안 함', A.fxAddCur('KRW'), false);
eq('D10 모르는 통화 추가 안 함', A.fxAddCur('XXX'), false);
eq('D11 RMB 별칭은 이미 있는 위안', A.fxAddCur('RMB'), false);
ok('D12 추가 목록에서 빠짐', el('fxAddSel').innerHTML.indexOf('value="EUR"') < 0, el('fxAddSel').innerHTML.slice(0, 80));

clearBoard();
type(el('fxIn_EUR'), '100');
eq('D13 유로 → 원화', el('fxKrwIn').value, '145,000');
eq('D14 유로 → 달러', el('fxUsdIn').value, '107.81');
eq('D15 유로 → 위안', el('fxRmbIn').value, '779.57');
var eurCell = el('fxBoard').querySelector('.fx-cell[data-cur="EUR"]');
ok('D16 기준 배지 유로', eurCell.querySelector('[data-role="anchor"]').hidden === false);

clearBoard();
type(el('fxUsdIn'), '100');
eq('D17 달러 입력 시 유로', el('fxIn_EUR').value, '92.76');

clearBoard();
type(el('fxKrwIn'), '145000');
eq('D18 원화 입력 시 유로', el('fxIn_EUR').value, '100.00');
ok('D19 엔화칸 함께 추가', A.fxAddCur('JPY') === true);
eq('D20 추가해도 기존 유로 금액 유지', el('fxIn_EUR').value, '100.00');
eq('D21 새 엔화칸 자동 계산', el('fxIn_JPY').value, '16,292');
eq('D22 엔화 환율칸', el('fxRate_JPY').value, '8.9');
ok('D23 엔화칸 빼기', A.fxRemoveCur('JPY') === true);
eq('D24 빼도 유로 금액 유지', el('fxIn_EUR').value, '100.00');

/* ---------- E. 품목 통화 확장 ---------- */
clearBoard();
var r0 = rowAt(0);
type(r0.querySelector('[data-f="name"]'), '커스텀 본체');
var sel0 = r0.querySelector('[data-f="fxcur"]');
eq('E1 품목 통화 선택지 11개', sel0.querySelectorAll('option').length, 11);
sel0.value = 'EUR';
fireChange(sel0);
ok('E2 유로 외화칸 보임', r0.querySelector('[data-f="fx"]').hidden === false);
type(r0.querySelector('[data-f="fx"]'), '100');
eq('E3 유로 단가 → 원화', priceOf(r0), '145,000');
eq('E4 유로 표시', r0.querySelector('[data-role="fxout"]').textContent, '€100.00 ≈ ');
eq('E5 품목 합계에 유로', el('fxSumNote').textContent.indexOf('€100.00') >= 0 ? 'yes' : 'no', 'yes');
eq('E6 품목 합계 원화', el('fxSumNote').textContent.indexOf('145,000원') >= 0 ? 'yes' : 'no', 'yes');
click(r0.querySelector('[data-act="fav"]'));
var favStore = JSON.parse(localStorage.getItem('fav_items') || 'null');
eq('E7 즐겨찾기 통화 유로', favStore[0].cur, 'EUR');
eq('E8 즐겨찾기 외화 단가', favStore[0].fx, 100);

/* 엔화처럼 소수 자리가 없는 통화 */
sel0.value = 'JPY';
fireChange(sel0);
type(r0.querySelector('[data-f="fx"]'), '1000');
eq('E9 엔 단가(1엔=8.9원)', priceOf(r0), '8,900');
eq('E10 엔 표시 정수', r0.querySelector('[data-role="fxout"]').textContent, '¥1,000 ≈ ');

/* ---------- F. 주 통화 · 보조 표시 통화 ---------- */
sel0.value = 'KRW';
fireChange(sel0);
type(r0.querySelector('[data-f="price"]'), '10000');
type(r0.querySelector('[data-f="qty"]'), '1');
eq('F1 기본 합계 원화', el('tGrand').textContent, '11,000원');
ok('F2 기본 보조 표시 숨김', el('tCurRef').hidden === true);
var fcur = el('fCur');
eq('F3 주 통화 기본 원화', fcur.value, 'KRW');
eq('F4 주 통화 선택지 11개', fcur.querySelectorAll('option').length, 11);
eq('F5 보조 통화 선택지 12개(없음 포함)', el('fCur2').querySelectorAll('option').length, 12);
fcur.value = 'EUR';
fireChange(fcur);
eq('F6 주 통화 유로 공급가', el('tSupply').textContent, '€6.90');
eq('F7 주 통화 유로 부가세', el('tVat').textContent, '€0.69');
eq('F8 주 통화 유로 합계', el('tGrand').textContent, '€7.59');
eq('F9 말표기 대신 원화 기준', el('tKor').textContent, '원화 환산 11,000원');
ok('F10 보조 통화 없으면 참고줄 숨김', el('tCurRef').hidden === true);
eq('F11 옆 종이 합계도 유로', el('sideTotal').textContent, '€7.59');
eq('F11b 옆 종이 기준 금액', el('sideKor').textContent, '원화 환산 11,000원');
var fcur2 = el('fCur2');
fcur2.value = 'USD';
fireChange(fcur2);
eq('F12 보조 통화 달러', el('tCurRef').textContent.indexOf('≈ $8.18') >= 0 ? 'yes' : 'no', 'yes');
eq('F13 주 통화 유지', el('tGrand').textContent, '€7.59');
eq('F14 잘못된 통화값은 원화로', (function(){ fcur.value = 'XXX'; fireChange(fcur); var v = el('tGrand').textContent; fcur.value = 'EUR'; fireChange(fcur); return v; })(), '11,000원');

/* 역산도 주 통화로 받는다 */
type(el('fxTarget'), '1000');
fireChange(el('fxTarget'));
eq('F15 역산 안내에 유로', el('fxRevNote').textContent, '공급가액 €909.09 · 부가세 €90.91 · 합계 €1,000.00');
click(el('btnReverse'));
eq('F16 역산: 유로 목표를 원화로', api().fxTargetKrw(1000), 1450000);
eq('F17 역산: 표시 금액 유로', el('tGrand').textContent, '€1,000.00');
eq('F18 역산: 단가 합계', numOf(priceOf(r0)), 1318182);
click(el('btnUndoReverse'));
type(r0.querySelector('[data-f="price"]'), '10000');

/* ---------- G. 계산서 HTML ---------- */
var invEUR = {
  id: 'ieur01', number: '2026-12-10-001', type: 'statement', vatMode: 'exclusive',
  issueDate: '2026-12-10', dueDate: '', clientName: 'Berlin Handel', clientBizNo: '', clientContact: '',
  items: [{ name: '본체', spec: 'EA', qty: 1, price: 10000, amount: 10000, kind: 'normal' }],
  memo: '', supplyTotal: 10000, vatTotal: 1000, grandTotal: 11000,
  status: 'unpaid', cur: 'EUR', cur2: 'USD'
};
var sheetEUR = A.sheetHTML(invEUR);
ok('G1 미리보기 유로 합계', sheetEUR.indexOf('€7.59') >= 0, sheetEUR.slice(-400));
ok('G2 미리보기 보조 통화', sheetEUR.indexOf('≈ $8.18') >= 0);
ok('G3 미리보기 원화 기준', sheetEUR.indexOf('원화 환산 11,000원') >= 0);
ok('G4 미리보기 기준 금액 라벨', sheetEUR.indexOf('기준 금액') >= 0);
ok('G5 미리보기 통화 줄', sheetEUR.indexOf('sheet-cur') >= 0);
ok('G6 유로 계산서엔 일금 표기 없음', sheetEUR.indexOf('일금') < 0);
ok('G7 미리보기 나머지 온전', sheetEUR.indexOf('Berlin Handel') >= 0 && sheetEUR.indexOf('2026-12-10-001') >= 0);

var invJPY = {
  number: '2026-12-10-002', type: 'invoice', vatMode: 'exempt', issueDate: '2026-12-10',
  clientName: '東京商事', items: [{ name: '部品', spec: 'EA', qty: 1, price: 10000, amount: 10000, kind: 'normal' }],
  memo: '', status: 'unpaid', cur: 'JPY'
};
var sheetJPY = A.sheetHTML(invJPY);
ok('G8 엔화 계산서 정수 표기', sheetJPY.indexOf('¥1,124') >= 0, (sheetJPY.match(/¥[0-9,]+/g) || []).join(' '));
ok('G9 엔화 계산서 소수 없음', sheetJPY.indexOf('¥1,124.00') < 0);

/* 예전 저장본(RMB)은 위안으로 읽는다 */
var invRMB = {
  number: '2026-12-10-003', type: 'statement', vatMode: 'exempt', issueDate: '2026-12-10',
  clientName: '上海商会', items: [{ name: '部品', spec: 'EA', qty: 1, price: 10000, amount: 10000, kind: 'normal' }],
  memo: '', status: 'unpaid', cur: 'RMB'
};
var sheetRMB = A.sheetHTML(invRMB);
ok('G10 RMB 저장본은 위안으로 표기', sheetRMB.indexOf('CNY') >= 0 && sheetRMB.indexOf('¥53.76') >= 0, sheetRMB.slice(-300));

/* ---------- H. 예전 저장 계산서 100% 호환 ---------- */
var LEGACY = [
  { name: '커스텀 본체 케이스', spec: '$45.00', qty: 1, price: 60530, amount: 60530 },
  { name: '커스텀 팬 커버 240mm', spec: '$8.50', qty: 1, price: 11431, amount: 11431 },
  { name: '해외 송금 수수료', spec: '1식', qty: 1, price: 772, amount: 772 },
  { name: '디자인비', spec: '1식', qty: 1, price: 40000, amount: 40000 }
];
var legacyInv = {
  id: 'i2026120901', number: '2026-12-09-001', type: 'statement', vatMode: 'inclusive',
  issueDate: '2026-12-09', dueDate: '2027-01-08', clientName: '적극적인잉어4962',
  clientBizNo: '', clientContact: '', items: LEGACY,
  supplyTotal: 100000, vatTotal: 10000, grandTotal: 110000, status: 'unpaid'
};
var hOld = A.sheetHTML(legacyInv);
var hNew = A.sheetHTML({ id: 'i2026120901', number: '2026-12-09-001', type: 'statement', vatMode: 'inclusive',
  issueDate: '2026-12-09', dueDate: '2027-01-08', clientName: '적극적인잉어4962',
  clientBizNo: '', clientContact: '', items: LEGACY, memo: '', cur: 'KRW', cur2: '', status: 'unpaid' });
eq('H1 예전 저장본과 원화 계산서 동일', hOld === hNew ? 'same' : 'diff', 'same');
ok('H2 예전 저장본 합계 그대로', hOld.indexOf('112,733') >= 0, hOld.slice(-300));
ok('H3 예전 저장본 말표기 그대로', hOld.indexOf(api().koreanAmount(112733)) >= 0, hOld.slice(-300));
ok('H4 통화 줄 없음', hOld.indexOf('sheet-cur') < 0);
eq('H5 예전 저장본 금액 합계', A.calcTotals('inclusive', LEGACY).grand, 112733);

/* ---------- I. 2x PNG ---------- */
function canvasStub(){
  var ctx = {
    _texts: [], _stack: [], _moved: false,
    font: '', fillStyle: '', strokeStyle: '', lineWidth: 1,
    textAlign: 'left', textBaseline: '', globalAlpha: 1,
    save: function(){ ctx._stack.push(ctx._moved); },
    restore: function(){ ctx._moved = !!ctx._stack.pop(); },
    scale: function(){}, translate: function(){ ctx._moved = true; }, rotate: function(){ ctx._moved = true; },
    beginPath: function(){}, moveTo: function(){}, lineTo: function(){}, quadraticCurveTo: function(){}, closePath: function(){},
    fill: function(){}, stroke: function(){}, fillRect: function(){}, strokeRect: function(){},
    measureText: function(s){ return { width: String(s).length * 6 }; },
    fillText: function(s, x, y){
      ctx._texts.push({ s: String(s), x: Number(x), y: Number(y), align: ctx.textAlign, w: String(s).length * 6, moved: ctx._moved });
    }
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
globalThis.__canvas = null;
document.createElement = function(tag){
  if (String(tag).toLowerCase() === 'canvas'){
    globalThis.__canvas = canvasStub();
    return globalThis.__canvas;
  }
  return __origCreate(tag);
};
el('toast').textContent = '';
A.exportPNG(invEUR);
var cv = globalThis.__canvas;
ok('I1 PNG 캔버스 생성', !!cv);
if (cv){
  eq('I2 PNG 2배 해상도', cv.width, 1800);
  var texts = cv._ctx._texts;
  var all = texts.map(function(t){ return t.s; }).join('\n');
  ok('I3 PNG 유로 합계', all.indexOf('€7.59') >= 0, all.slice(-200));
  ok('I4 PNG 원화 기준·보조 통화', all.indexOf('원화 환산 11,000원') >= 0 && all.indexOf('≈ $8.18') >= 0);
  ok('I5 PNG 기준 금액 라벨', all.indexOf('기준 금액') >= 0);
  eq('I6 PNG 저장 토스트', el('toast').textContent, '이미지로 저장했어요');
  var W = cv.width / 2, H = cv.height / 2, out = [];
  for (var i = 0; i < texts.length; i++){
    var t = texts[i];
    if (t.moved) continue;
    var left = t.align === 'right' ? t.x - t.w : (t.align === 'center' ? t.x - t.w / 2 : t.x);
    if (left < 0 || left + t.w > W + 0.5 || t.y < 0 || t.y > H) out.push(t.s + ' @' + Math.round(left));
  }
  ok('I7 PNG 캔버스 밖 글자 없음', out.length === 0, out.slice(0, 4).join(' | '));
}
document.createElement = __origCreate;
/* 원화 계산서 PNG 는 예전 그대로 */
globalThis.__canvas = null;
A.exportPNG(legacyInv);
var cv2 = globalThis.__canvas;
if (cv2){
  var all2 = cv2._ctx._texts.map(function(t){ return t.s; }).join('\n');
  ok('I8 원화 PNG 단위 표기', all2.indexOf('원') >= 0);
  ok('I9 원화 PNG 통화 줄 없음', all2.indexOf('€') < 0 && all2.indexOf('sheet-cur') < 0);
}

/* ---------- J. 통화별 환율 직접 수정 ---------- */
clearBoard();
ok('J0 앞선 유로칸 정리', A.fxRemoveCur('EUR') === true || el('fxBoard').querySelectorAll('.fx-cell.is-extra').length === 0);
ok('J1 유로칸 다시 추가', A.fxAddCur('EUR') === true);
type(el('fxIn_EUR'), '100');
eq('J2 수정 전 원화', el('fxKrwIn').value, '145,000');
type(el('fxRate_EUR'), '1500');
fireChange(el('fxRate_EUR'));
eq('J3 환율 수정: 유로 금액 유지', el('fxIn_EUR').value, '100');
eq('J4 환율 수정: 원화 재계산', el('fxKrwIn').value, '150,000');
eq('J5 환율 수정: 달러 재계산', el('fxUsdIn').value, '111.52');
var savedRates = JSON.parse(localStorage.getItem('fx_rates') || '{}');
eq('J6 저장된 유로 환율', savedRates.per && savedRates.per.EUR, 1500);
eq('J7 예전 키도 함께 저장', savedRates.usdKrw, 1345);
ok('J8 통화 빼기', A.fxRemoveCur('EUR') === true);
eq('J9 뺀 뒤 칸 없음', el('fxBoard').querySelectorAll('.fx-cell.is-extra').length, 0);
ok('J10 뺀 뒤 금액칸 없음', !el('fxIn_EUR'));
eq('J11 있는 통화는 못 뺀다', A.fxRemoveCur('USD'), false);
eq('J12 환율은 남는다', A.fxPer().EUR, 1500);

/* 발행 시점 환율로 저장하면 나중에 환율이 바뀌어도 금액이 그대로다 */
var invFixed = {
  number: '2026-12-10-004', type: 'statement', vatMode: 'exclusive', issueDate: '2026-12-10',
  clientName: 'Paris SARL', memo: '', status: 'unpaid', cur: 'EUR', curRate: 1500,
  items: [{ name: '본체', spec: 'EA', qty: 1, price: 10000, amount: 10000, kind: 'normal' }]
};
var sheetFixed = A.sheetHTML(invFixed);
ok('J13 발행 시점 환율 사용', sheetFixed.indexOf('€7.34') >= 0, (sheetFixed.match(/€[0-9.,]+/g) || []).join(' '));

/* ---------- K. 다국어 키 ---------- */
var dict = A.i18n();
var need = ['cur.main', 'cur.second', 'cur.none', 'cur.add', 'cur.addAria', 'cur.removeAria',
  'cur.rateAria', 'cur.amtAria', 'cur.baseLabel', 'cur.refKrw', 'fx.sumPick'];
var langs = A.langs();
var missing = [];
for (var li = 0; li < langs.length; li++){
  for (var ki = 0; ki < need.length; ki++){
    if (!dict[langs[li]] || !dict[langs[li]][need[ki]]) missing.push(langs[li] + ':' + need[ki]);
  }
}
ok('K1 7개 국어에 통화 키 모두 있음', missing.length === 0, missing.slice(0, 5).join(','));
var hangul = [];
for (var lj = 1; lj < langs.length; lj++){
  for (var kj = 0; kj < need.length; kj++){
    if (/[\uAC00-\uD7A3]/.test(String(dict[langs[lj]][need[kj]]))) hangul.push(langs[lj] + ':' + need[kj]);
  }
}
ok('K2 다른 언어에 한글 없음', hangul.length === 0, hangul.slice(0, 5).join(','));
eq('K3 품목 합계 문구 키', dict.ko['fx.sumPick'], '품목 합계 {{parts}}');

/* ---------- 결과 ---------- */
var pass = 0;
for (var i2 = 0; i2 < __result.length; i2++) if (__result[i2].pass) pass++;
JSON.stringify({ total: __result.length, pass: pass, fails: __result.filter(function(r){ return !r.pass; }) });
