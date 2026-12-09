/* 재접속 시나리오: 저장된 즐겨찾기·계산서가 그대로 살아 있는지 */
var __result = [];
function ok(name, cond, detail){
  __result.push({ name: name, pass: !!cond, detail: detail === undefined ? '' : String(detail) });
}
function eq(name, got, want){
  ok(name, String(got) === String(want), 'got=' + got + ' want=' + want);
}
function el(id){ return document.getElementById(id); }
function click(node){ __fire(node, 'click'); }
function rowAt(i){ return el('itemList').querySelectorAll('.item-row')[i]; }
function priceOf(row){ return row.querySelector('[data-f="price"]').value; }
function amtOf(row){ return row.querySelector('[data-role="amount"]').textContent; }
function favStore(){ return JSON.parse(localStorage.getItem('fav_items') || 'none'); }

eq('P1 저장된 즐겨찾기 개수를 버튼에 표시', el('btnFavs').textContent, '★ 즐겨찾기 (2)');
eq('P2 boot 후에도 저장소 그대로', favStore().length, 2);
eq('P3 boot 후 저장 이름 유지', favStore()[0].name, '단골 할인');
ok('P4 즐겨찾기 패널 닫힘', el('favPanel').hidden === true);

click(el('btnFavs'));
eq('P5 패널 목록 2개', el('favList').querySelectorAll('.fav-item').length, 2);
ok('P6 패널에 할인 태그', el('favList').innerHTML.indexOf('tag-disc') >= 0);
ok('P7 패널에 외화 금액', el('favList').innerHTML.indexOf('$45.00') >= 0);

/* 빈 줄 0번에 할인 즐겨찾기 */
click(el('favList').querySelectorAll('.fav-add')[0]);
eq('P8 빈 줄에 할인 품명', rowAt(0).querySelector('[data-f="name"]').value, '단골 할인');
eq('P9 빈 줄에 할인 종류', rowAt(0).querySelector('[data-f="kind"]').value, 'discount');
eq('P10 빈 줄에 할인 금액', amtOf(rowAt(0)), '-3,000');
eq('P11 할인만 있으면 음수 합계', el('tGrand').textContent, '-3,000원');
eq('P12 음수 한글 금액', el('tKor').textContent, '마이너스 일금 삼천원정');

/* 남은 빈 줄 1번에 외화 즐겨찾기 */
click(el('favList').querySelectorAll('.fav-add')[1]);
eq('P13 외화 품목 이름', rowAt(1).querySelector('[data-f="name"]').value, '본체 케이스');
eq('P14 외화 품목 통화', rowAt(1).querySelector('[data-f="fxcur"]').value, 'USD');
eq('P15 외화 품목 외화 단가', rowAt(1).querySelector('[data-f="fx"]').value, '45');
eq('P16 외화 품목 원화 단가', priceOf(rowAt(1)), '60,530');
eq('P17 외화 품목 금액', amtOf(rowAt(1)), '121,060');
eq('P18 합계', el('tGrand').textContent, '129,866원');
eq('P19 줄 수는 그대로', el('itemList').querySelectorAll('.item-row').length, 2);

/* 저장된 계산서가 내역에 남아 있다 */
click(document.querySelector('.tab[data-tab="history"]'));
var cards = el('hList').querySelectorAll('.hcard');
eq('P20 저장된 계산서 1건', cards.length, 1);
eq('P21 계산서 상호', cards[0].querySelector('.hclient').textContent, '적극적인잉어4962');
eq('P22 계산서 금액', cards[0].querySelector('.hamount').textContent, '143,000원');
click(cards[0].querySelector('[data-act="preview"]'));
ok('P23 기존 계산서 미리보기 열림', el('modal').hidden === false);
ok('P24 기존 계산서 금액 표시', el('sheetWrap').innerHTML.indexOf('60,530') >= 0);
ok('P25 기존 계산서에 종류 태그 없음', el('sheetWrap').innerHTML.indexOf('tag-svc') < 0 && el('sheetWrap').innerHTML.indexOf('tag-disc') < 0);
click(el('btnClose'));
eq('P26 저장된 즐겨찾기는 그대로', favStore().length, 2);

var pass = 0;
for (var i = 0; i < __result.length; i++) if (__result[i].pass) pass++;
JSON.stringify({ total: __result.length, pass: pass, fails: __result.filter(function(r){ return !r.pass; }) });
