/* UI + logic tests for the invoice mini-app, run on the DOM stub. */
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
function rowAt(i){ return el('itemList').querySelectorAll('.item-row')[i]; }
function rowCount(){ return el('itemList').querySelectorAll('.item-row').length; }
function setCur(row, cur){ var s = row.querySelector('[data-f="fxcur"]'); s.value = cur; __fire(s, 'change'); }
function dollars(s){ return Number(String(s).replace(/[^0-9.\-]/g, '')); }
function clearFx(){
  type(el('fxKrwIn'), '');
  type(el('fxUsdIn'), '');
  type(el('fxRmbIn'), '');
}
function numOf(s){ return Number(String(s).replace(/[^0-9]/g, '')) || 0; }
function itemSum(){
  var rows = el('itemList').querySelectorAll('.item-row');
  var sum = 0;
  for (var i = 0; i < rows.length; i++){
    var q = Number(rows[i].querySelector('[data-f="qty"]').value) || 0;
    var p = numOf(rows[i].querySelector('[data-f="price"]').value);
    sum += Math.round(q * p);
  }
  return sum;
}

/* ---------- 1. boot ---------- */
eq('boot: 두 품목 줄', rowCount(), 2);
eq('boot: 합계 0원', el('tGrand').textContent, '0원');
eq('boot: 1$ 환율', el('fxUsdKrw').value, '1,345');
eq('boot: 1¥ 환율', el('fxRmbKrw').value, '186');
eq('boot: 1$ = ?¥', el('fxUsdRmb').value, '7.23');
eq('boot: 환산 안내문', el('fxNote').textContent, '두 칸만 채우면 나머지 금액과 환율이 자동으로 맞춰져요.');
ok('boot: 품목 합계 숨김', el('fxSumNote').hidden === true, el('fxSumNote').hidden);
eq('boot: 역산 안내문', el('fxRevNote').textContent, '목표 합계를 넣고 역산하면 품목 비율대로 단가를 다시 계산해요.');

/* ---------- 2. 한 칸만 입력 -> 나머지 자동 ---------- */
clearFx();
type(el('fxUsdIn'), '76');
eq('USD만: KRW 자동', el('fxKrwIn').value, '102,220');
eq('USD만: RMB 자동', el('fxRmbIn').value, '549.57');
eq('USD만: 안내문', el('fxNote').textContent, '기준 환율로 나머지 두 칸을 채웠어요.');
var usdCell = el('fxBlock').querySelector('.fx-cell[data-cur="USD"]');
ok('USD만: 기준 배지', usdCell.querySelector('[data-role="anchor"]').hidden === false);
var krwCell = el('fxBlock').querySelector('.fx-cell[data-cur="KRW"]');
ok('USD만: KRW 배지 없음', krwCell.querySelector('[data-role="anchor"]').hidden === true);

/* ---------- 3. KRW + USD -> 환율 역산 ---------- */
clearFx();
type(el('fxKrwIn'), '134500');
eq('KRW만: USD', el('fxUsdIn').value, '100.00');
eq('KRW만: RMB', el('fxRmbIn').value, '723.12');
type(el('fxUsdIn'), '100');
eq('KRW+USD: 1$ 환율 표시', el('fxUsdKrw').value, '1,345');
eq('KRW+USD: RMB 계산', el('fxRmbIn').value, '723.12');
eq('KRW+USD: 안내문', el('fxNote').textContent.indexOf('두 금액으로 환율을 맞췄어요') === 0 ? 'yes' : 'no', 'yes');

/* ---------- 4. KRW + RMB ---------- */
clearFx();
type(el('fxKrwIn'), '186000');
type(el('fxRmbIn'), '1000');
eq('KRW+RMB: 1¥ 환율', el('fxRmbKrw').value, '186');
eq('KRW+RMB: USD 계산', el('fxUsdIn').value, '138.29');

/* ---------- 5. USD + RMB -> KRW ---------- */
clearFx();
type(el('fxUsdIn'), '100');
eq('USD만: KRW(기본환율)', el('fxKrwIn').value, '134,500');
type(el('fxRmbIn'), '723');
eq('USD+RMB: 1¥ = ?원', el('fxRmbKrw').value, '186.03');
eq('USD+RMB: KRW 재계산', el('fxKrwIn').value, '134,500');

/* ---------- 6. 환율 직접 수정 -> 기준 칸에서 재계산 ---------- */
clearFx();
type(el('fxKrwIn'), '134500');
type(el('fxUsdKrw'), '1345');
type(el('fxRmbKrw'), '186');
eq('기준 환율 복구: USD', el('fxUsdIn').value, '100.00');
type(el('fxUsdKrw'), '1400');
eq('환율 수정: USD 재계산', el('fxUsdIn').value, '96.07');
eq('환율 수정: RMB 유지', el('fxRmbIn').value, '723.12');
eq('환율 수정: 1$ = ?¥', el('fxUsdRmb').value, '7.53');
type(el('fxUsdKrw'), '1345');
eq('환율 복구: USD', el('fxUsdIn').value, '100.00');

/* ---------- 7. 환산 접기 ---------- */
click(el('btnFxFold'));
ok('접기: 본문 숨김', el('fxBody').hidden === true, el('fxBody').hidden);
click(el('btnFxFold'));
ok('펼치기: 본문 표시', el('fxBody').hidden === false, el('fxBody').hidden);

/* ---------- 8. 품목 외화 단가 -> 원화 단가 자동 ---------- */
clearFx();
var r0 = rowAt(0);
type(r0.querySelector('[data-f="name"]'), '커스텀 본체 케이스');
setCur(r0, 'USD');
type(r0.querySelector('[data-f="fx"]'), '45');
eq('외화 45$: 단가 자동', r0.querySelector('[data-f="price"]').value, '60,525');
eq('외화 45$: 표시', r0.querySelector('[data-role="fxout"]').textContent, '$45.00 ≈ ');
ok('외화 45$: 표시 보임', r0.querySelector('[data-role="fxout"]').hidden === false);

var r1 = rowAt(1);
type(r1.querySelector('[data-f="name"]'), '커스텀 팬 커버');
setCur(r1, 'USD');
type(r1.querySelector('[data-f="fx"]'), '8.5');
eq('외화 8.5$: 단가', r1.querySelector('[data-f="price"]').value, '11,433');

click(el('btnAddItem')); click(el('btnAddItem')); click(el('btnAddItem'));
eq('품목 5줄', rowCount(), 5);
var r2 = rowAt(2), r3 = rowAt(3), r4 = rowAt(4);
type(r2.querySelector('[data-f="name"]'), '커스텀 팬');
type(r2.querySelector('[data-f="qty"]'), '9');
setCur(r2, 'USD');
type(r2.querySelector('[data-f="fx"]'), '2.5');
eq('외화 2.5$ x9: 단가', r2.querySelector('[data-f="price"]').value, '3,363');
type(r3.querySelector('[data-f="name"]'), '해외 송금 수수료');
type(r3.querySelector('[data-f="price"]'), '772');
type(r4.querySelector('[data-f="name"]'), '디자인비');
type(r4.querySelector('[data-f="price"]'), '40000');

ok('품목 합계 줄 표시', el('fxSumNote').hidden === false, el('fxSumNote').hidden);
eq('품목 합계 문구', el('fxSumNote').textContent, '품목 합계 142,992원 · $106.31 · ¥768.77');

/* ---------- 9. 총액 역산 (VAT 포함) ---------- */
var segVat = document.querySelector('[data-seg="vat"]');
click(segVat.querySelector('[data-v="inclusive"]'));
eq('VAT 포함: 라벨', el('fxTargetLabel').textContent, '목표 합계 (VAT 포함)');
type(el('fxTarget'), '143000');
fireChange(el('fxTarget'));
eq('목표 합계 콤마', el('fxTarget').value, '143,000');
eq('역산 미리보기', el('fxRevNote').textContent, '공급가액 130,000원 · 부가세 13,000원 · 합계 143,000원');
click(el('btnReverse'));
eq('역산: 단가 합계 정확', itemSum(), 143000);
eq('역산: 합계금액', el('tGrand').textContent, '143,000원');
eq('역산: 공급가액', el('tSupply').textContent, '130,000원');
eq('역산: 부가세', el('tVat').textContent, '13,000원');
ok('역산: 단가 0 없음', numOf(r0.querySelector('[data-f="price"]').value) > 0 && numOf(r4.querySelector('[data-f="price"]').value) > 0,
  r0.querySelector('[data-f="price"]').value + '/' + r4.querySelector('[data-f="price"]').value);

/* ---------- 10. 환율 적용 -> 원화 단가 + 규격 ---------- */
eq('규격 비어 있음', r0.querySelector('[data-f="spec"]').value, '');
click(el('btnApplyFx'));
eq('규격에 외화 표기', r0.querySelector('[data-f="spec"]').value, '$45.00');
eq('환율 적용: 단가', r0.querySelector('[data-f="price"]').value, '60,525');
eq('환율 적용: 9개 단가', r2.querySelector('[data-f="price"]').value, '3,363');

/* ---------- 11. 총액 역산 (VAT 별도) ---------- */
click(segVat.querySelector('[data-v="exclusive"]'));
eq('VAT 별도: 라벨', el('fxTargetLabel').textContent, '목표 합계');
type(el('fxTarget'), '143000');
fireChange(el('fxTarget'));
eq('VAT 별도: 미리보기', el('fxRevNote').textContent, '공급가액 130,000원 · 부가세 13,000원 · 합계 143,000원');
click(el('btnReverse'));
eq('VAT 별도: 단가 합계 130,000', itemSum(), 130000);
eq('VAT 별도: 합계금액', el('tGrand').textContent, '143,000원');

/* ---------- 11-1. 적용 전 단가로 되돌리기 ---------- */
var beforePrices = [];
for (var bi = 0; bi < rowCount(); bi++) beforePrices.push(rowAt(bi).querySelector('[data-f="price"]').value);
type(el('fxTarget'), '200000');
fireChange(el('fxTarget'));
click(el('btnReverse'));
ok('역산 다시: 단가 변경', rowAt(0).querySelector('[data-f="price"]').value !== beforePrices[0], rowAt(0).querySelector('[data-f="price"]').value);
ok('되돌리기 버튼 보임', el('btnUndoReverse').hidden === false);
click(el('btnUndoReverse'));
var afterPrices = [];
for (var ai = 0; ai < rowCount(); ai++) afterPrices.push(rowAt(ai).querySelector('[data-f="price"]').value);
eq('되돌리기: 단가 복원', afterPrices.join('|'), beforePrices.join('|'));
ok('되돌리기 버튼 숨김', el('btnUndoReverse').hidden === true);

/* ---------- 12. 면세 ---------- */
click(segVat.querySelector('[data-v="exempt"]'));
eq('면세: 라벨', el('fxTargetLabel').textContent, '목표 합계 (면세)');
type(el('fxTarget'), '100000');
fireChange(el('fxTarget'));
click(el('btnReverse'));
eq('면세: 단가 합계', itemSum(), 100000);
eq('면세: 부가세 0', el('tVat').textContent, '0원');

/* ---------- 13. 현재 합계 넣기 ---------- */
click(el('btnUseTotal'));
eq('현재 합계 넣기', el('fxTarget').value, '100,000');

/* ---------- 14. 저장된 환율 ---------- */
var saved = JSON.parse(localStorage.getItem('fx_rates') || '{}');
ok('환율 저장', Math.abs(saved.usdKrw - 1345) < 0.01 && Math.abs(saved.rmbKrw - 186) < 0.01, JSON.stringify(saved));

/* ---------- 15. 발행 저장 흐름 (기존 기능 회귀) ---------- */
type(el('fClient'), '한결상사');
click(el('btnPreview'));
var sheetHtml = el('sheetWrap').innerHTML;
ok('미리보기: 상호', sheetHtml.indexOf('한결상사') >= 0);
ok('미리보기: 품목', sheetHtml.indexOf('커스텀 본체 케이스') >= 0);
ok('미리보기: 금액', sheetHtml.indexOf('100,000') >= 0, sheetHtml.length);
click(el('btnClose'));

/* ---------- 16. 순수 함수 ---------- */
var api = __invoiceTest.api;
var rates = { usdKrw: 1345, rmbKrw: 186 };
eq('fxConvert 134500원 -> $', api.fxConvert(134500, 'KRW', 'USD', rates), 100);
eq('fxConvert $100 -> 원', api.fxConvert(100, 'USD', 'KRW', rates), 134500);
eq('fxConvert $100 -> ¥', api.fxRound('RMB', api.fxConvert(100, 'USD', 'RMB', rates)), 723.12);
eq('fxConvert ¥505 -> $', api.fxRound('USD', api.fxConvert(505, 'RMB', 'USD', rates)), 69.84);
eq('fxPairRates KRW+USD', api.fxRound2(api.fxPairRates('KRW', 134500, 'USD', 100, rates).usdKrw), 1345);
eq('fxPairRates KRW+RMB', api.fxRound2(api.fxPairRates('RMB', 1000, 'KRW', 186000, rates).rmbKrw), 186);
eq('fxPairRates USD+RMB', api.fxRound2(api.fxPairRates('USD', 100, 'RMB', 723, rates).rmbKrw), 186.03);
eq('fxPairRates 순서 무관', api.fxRound2(api.fxPairRates('USD', 100, 'KRW', 134500, rates).usdKrw), 1345);
eq('fxPairRates 0 방어', api.fxPairRates('KRW', 0, 'USD', 100, rates).usdKrw, 1345);
eq('supplyForTotal 별도', api.supplyForTotal(143000, 'exclusive'), 130000);
eq('supplyForTotal 포함', api.supplyForTotal(143000, 'inclusive'), 143000);
eq('supplyForTotal 면세', api.supplyForTotal(143000, 'exempt'), 143000);
eq('supplyForTotal 0', api.supplyForTotal(0, 'inclusive'), 0);

/* 역산 정확도: 무작위 400건 (수량 최대공약수가 목표를 나누면 반드시 정확히 일치) */
function gcd(a, b){ while (b){ var t = a % b; a = b; b = t; } return a; }
var seed = 20261209;
function rnd(){ seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }
var exactNeed = 0, exactOk = 0, nearOk = 0, total = 0, negOk = true;
for (var it = 0; it < 400; it++){
  var n = 1 + Math.floor(rnd() * 6);
  var rows = [], g = 0;
  for (var j = 0; j < n; j++){
    var q = 1 + Math.floor(rnd() * 9);
    g = g ? gcd(g, q) : q;
    rows.push({ qty: q, weight: Math.round(1 + rnd() * 60000) });
  }
  var target = 1 + Math.floor(rnd() * 300000);
  var res = api.allocatePrices(target, rows);
  var sum = 0;
  for (var k = 0; k < rows.length; k++){
    if (res.prices[k] < 0) negOk = false;
    sum += Math.round(rows[k].qty * res.prices[k]);
  }
  total++;
  if (target % g === 0){ exactNeed++; if (sum === target && res.exact) exactOk++; }
  else if (Math.abs(sum - target) < g) nearOk++;
}
eq('역산: 음수 단가 없음', negOk, true);
eq('역산: 정확히 맞출 수 있으면 항상 일치', exactOk, exactNeed);
eq('역산: 불가능할 땐 최대공약수 미만', nearOk, total - exactNeed);

/* 기존 계산 회귀 */
eq('totals 별도', JSON.stringify(api.totalsFromSum('exclusive', 130000)), JSON.stringify({ supply: 130000, vat: 13000, grand: 143000 }));
eq('totals 포함', JSON.stringify(api.totalsFromSum('inclusive', 143000)), JSON.stringify({ supply: 130000, vat: 13000, grand: 143000 }));
eq('koreanAmount', api.koreanAmount(143000), '일금 일십사만삼천원정');
eq('comma', api.comma(1234567), '1,234,567');
eq('fxAmtText USD', api.fxAmtText('USD', 45), '45.00');
eq('fxRateText', api.fxRateText(1881.578947), '1,881.58');

/* 결과 요약 */
var pass = 0;
for (var p = 0; p < __result.length; p++) if (__result[p].pass) pass++;
JSON.stringify({ total: __result.length, pass: pass, fails: __result.filter(function(r){ return !r.pass; }) });
