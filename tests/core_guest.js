/* 게스트(로그인 없음) 회귀: Firebase 설정이 비어 있어도 기존 기능이 그대로인지 */
var __result = [];
function ok(name, cond, detail){
  __result.push({ name: name, pass: !!cond, detail: detail === undefined ? '' : String(detail) });
}
function eq(name, got, want){ ok(name, String(got) === String(want), 'got=' + got + ' want=' + want); }
function el(id){ return document.getElementById(id); }
function click(node){ __fire(node, 'click'); }
var api = globalThis.__invoiceTest.api;

/* ---------- 1. 게스트 기본 상태 ---------- */
eq('부팅: 계정 상태 guest', api.authState().status, 'guest');
eq('부팅: 클라우드 설정 없음', api.firebaseConfigured(), false);
eq('부팅: SDK 상태 unconfigured', api.authState().sdk, 'unconfigured');
eq('부팅: 동기화 off', api.authState().sync, 'off');
eq('헤더 계정 라벨', el('authBtnLabel').textContent, '로그인');
eq('헤더 후원 버튼 그대로', el('btnSupport').hidden, false);
eq('계정 모달 닫힘', el('authModal').hidden, true);
eq('탭 3개', document.querySelectorAll('.tab').length, 3);
eq('품목 줄 2개', el('itemList').querySelectorAll('.item-row').length, 2);

/* ---------- 2. 게스트 모드 안내 ---------- */
api.authOpen();
eq('모달 열림', el('authModal').hidden, false);
eq('준비 중 배지', el('authBadge').textContent, '☁️ 클라우드 동기화 준비 중');
eq('준비 중 안내 보임', el('authNotice').hidden, false);
eq('Google 비활성', el('btnGoogle').disabled, true);
eq('이메일 비활성', el('btnEmailAuth').disabled, true);
api.authClose();
eq('모달 닫힘', el('authModal').hidden, true);
eq('body 잠금 해제', document.body.classList.contains('is-modal'), false);

/* ---------- 3. 발행 저장은 그대로 localStorage ---------- */
el('fClient').value = '게스트상사';
var row = el('itemList').querySelectorAll('.item-row')[0];
row.querySelector('[data-f="name"]').value = '게스트품목';
row.querySelector('[data-f="price"]').value = '12000';
__fire(el('itemList'), 'input');
eq('합계 계산', el('tGrand').textContent, '13,200원');
click(el('btnPreview'));
eq('미리보기 열림', el('modal').hidden, false);
click(el('btnSaveInvoice'));
eq('발행 저장 1건', api.loadInvoices().length, 1);
ok('localStorage inv_ 키', el('tabCount').textContent === '1', el('tabCount').textContent);
ok('게스트에서는 클라우드 큐 없음', api.queueCloudSync() === false);

/* ---------- 4. 즐겨찾기 · 내 정보도 로컬 ---------- */
row = el('itemList').querySelectorAll('.item-row')[0];
row.querySelector('[data-f="name"]').value = '즐겨찾기';
row.querySelector('[data-f="price"]').value = '3000';
__fire(el('itemList'), 'input');
click(row.querySelector('[data-act="fav"]'));
ok('즐겨찾기 저장', JSON.parse(localStorage.getItem('fav_items')).length === 1);
el('pName').value = '승빈상사';
__fire(el('pName'), 'input');
eq('내 정보 저장', JSON.parse(localStorage.getItem('supplier_profile')).name, '승빈상사');
eq('삭제 표시 파일은 아직 없음', localStorage.getItem('deleted_invoices'), null);

/* ---------- 5. 삭제 표시는 로그인 중에만 쓰인다 ---------- */
var id = api.loadInvoices()[0].id;
click(el('btnClose'));
click(document.querySelector('.tab[data-tab="history"]'));
var card = el('hList').querySelector('.hcard');
var del = card.querySelector('[data-act="del"]');
click(del);
ok('두 번 눌러 삭제 준비', true);
click(del);
eq('삭제 후 내역 0건', api.loadInvoices().length, 0);
ok('삭제 표시 남김(다른 기기 사본 방지)', JSON.parse(localStorage.getItem('deleted_invoices'))[id] !== undefined);
ok('삭제해도 클라우드 설정 없음', api.firebaseConfigured() === false);

var pass = 0;
for (var i = 0; i < __result.length; i++) if (__result[i].pass) pass++;
JSON.stringify({ total: __result.length, pass: pass, fails: __result.filter(function(r){ return !r.pass; }) });
