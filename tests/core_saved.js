/* 저장된 계산서 복제(기존 데이터 호환) 시나리오 */
var __result = [];
function ok(name, cond, detail){
  __result.push({ name: name, pass: !!cond, detail: detail === undefined ? '' : String(detail) });
}
function eq(name, got, want){ ok(name, String(got) === String(want), 'got=' + got + ' want=' + want); }
function el(id){ return document.getElementById(id); }
function click(node){ __fire(node, 'click'); }

/* 저장된 환율로 시작 */
eq('저장 환율: 1$', el('fxUsdKrw').value, '1,500');
eq('저장 환율: 1¥', el('fxRmbKrw').value, '200');
eq('저장 환율: 1$=?¥', el('fxUsdRmb').value, '7.5');

/* 발행 내역 탭으로 */
click(document.querySelector('.tab[data-tab="history"]'));
ok('내역 탭 활성', document.body.getAttribute('data-tab') === 'history', document.body.getAttribute('data-tab'));
var cards = el('hList').querySelectorAll('.hcard');
eq('저장된 계산서 1건', cards.length, 1);
eq('카드 상호', cards[0].querySelector('.hclient').textContent, '적극적인잉어4962');

/* 복제 */
click(cards[0].querySelector('[data-act="dup"]'));
eq('복제 후 새 계산서 탭', document.body.getAttribute('data-tab'), 'create');
eq('복제된 품목 5줄', el('itemList').querySelectorAll('.item-row').length, 5);
var r0 = el('itemList').querySelectorAll('.item-row')[0];
eq('복제 품명', r0.querySelector('[data-f="name"]').value, '커스텀 본체 케이스');
eq('복제 규격', r0.querySelector('[data-f="spec"]').value, '$45.00 / 약 299 RMB');
eq('복제 단가', r0.querySelector('[data-f="price"]').value, '60,530');
eq('복제 통화 기본 원', r0.querySelector('[data-f="fxcur"]').value, 'KRW');
ok('복제 외화칸 숨김', r0.querySelector('[data-f="fx"]').hidden === true);
eq('복제 합계', el('tGrand').textContent, '143,000원');
eq('복제 상호', el('fClient').value, '적극적인잉어4962');
eq('복제 환산칸 비움', el('fxKrwIn').value, '');
eq('복제 목표칸 비움', el('fxTarget').value, '');

/* 복제본에서 통화 바꾸면 외화칸 열림 */
var sel = r0.querySelector('[data-f="fxcur"]');
sel.value = 'USD';
__fire(sel, 'change');
ok('통화 변경 시 외화칸 표시', r0.querySelector('[data-f="fx"]').hidden === false);
var fxi = r0.querySelector('[data-f="fx"]');
fxi.value = '45';
__fire(fxi, 'input');
eq('통화 변경 후 단가 환산(저장 환율 1,500)', r0.querySelector('[data-f="price"]').value, '67,500');

/* 미리보기 (기존 저장 데이터 렌더) */
click(el('btnPreview'));
ok('미리보기 열림', el('modal').hidden === false);
ok('미리보기 품목 포함', el('sheetWrap').innerHTML.indexOf('커스텀 팬') >= 0);
click(el('btnClose'));
ok('미리보기 닫힘', el('modal').hidden === true);

var pass = 0;
for (var i = 0; i < __result.length; i++) if (__result[i].pass) pass++;
JSON.stringify({ total: __result.length, pass: pass, fails: __result.filter(function(r){ return !r.pass; }) });
