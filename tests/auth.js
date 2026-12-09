/* 선택 로그인 · 클라우드 동기화 테스트 (tests/run_auth.py 가 단계별로 호출)
   - 설정 없음(게스트) 모드에서 앱이 그대로 동작하는지
   - Firebase SDK 지연 로딩 성공/실패
   - Google 팝업 로그인 · 팝업 차단 시 redirect 대체
   - 이메일 로그인/회원가입 · 입력 검증 · 오류 문구
   - 게스트 → 클라우드 합치기(merge) · updatedAt 충돌 해결 · 삭제 표시
   - 600ms 디바운스 동기화 · 로그아웃 후 쓰기 중단
   - 7개 국어 계정 모달 문구 */
var __result = [];
function ok(name, cond, detail){
  __result.push({ name: name, pass: !!cond, detail: detail === undefined ? '' : String(detail) });
}
function eq(name, got, want){
  ok(name, String(got) === String(want), 'got=' + got + ' want=' + want);
}
function API(){ return globalThis.__invoiceTest.api; }
function E(id){ return document.getElementById(id); }
function T(id){ var e = E(id); return e ? String(e.textContent) : ''; }
function Q(id, sel){ var e = E(id); if (!e) return null; var n = e.querySelector(sel); return n ? String(n.textContent) : null; }
function calls(fn){ return __fbCalls(fn); }
function lastSet(){
  var list = calls('set');
  return list.length ? list[list.length - 1] : null;
}
function clearCalls(){ __fb.calls.length = 0; }
function toastText(){ return T('toast'); }
function invById(id){ return localStorage.getItem('inv_' + id) ? JSON.parse(localStorage.getItem('inv_' + id)) : null; }
function seedCloud(data){ __fb.docs['users/u1/app/state'] = data; }
function cloudDoc(){ return __fb.docs['users/u1/app/state'] || null; }

/* 테스트용 설정 — 배포본 FIREBASE_CONFIG(실제 프로젝트)와 섞이지 않도록
   여섯 값을 모두 덮어쓴다. */
var TEST_CONFIG = {
  apiKey: 'AIza-test', authDomain: 'demo.firebaseapp.com', projectId: 'demo',
  storageBucket: 'demo.appspot.com', messagingSenderId: '1234567890',
  appId: '1:1234567890:web:test'
};
var SHIPPED_PROJECT = 'invoice-maker-web-8af43';
var SHIPPED_CONFIG = {
  apiKey: 'AIzaSyCfItbW3AeTfiH8y326gW0Wfgas92glU6g',
  authDomain: 'invoice-maker-web-8af43.firebaseapp.com',
  projectId: 'invoice-maker-web-8af43',
  storageBucket: 'invoice-maker-web-8af43.firebasestorage.app',
  messagingSenderId: '946615063877',
  appId: '1:946615063877:web:90d62b7be4dbad6bfc1a2c'
};

/* 로그인 상태까지 한 번에: 설정 + SDK(mock) + Google 로그인 */
function signInNow(){
  API().setFirebaseConfig(TEST_CONFIG);
  return API().authInit().then(function(){
    return API().authSignInGoogle();
  });
}

var __A = {
  /* ---------- 1. 설정 없이 부팅 (게스트) ---------- */
  guestBoot: function(){
    var api = API(), st = api.authState();
    eq('게스트: 설정 없음', api.firebaseConfigured(), false);
    eq('게스트: SDK 상태', st.sdk, 'unconfigured');
    eq('게스트: 로그인 상태', st.status, 'guest');
    eq('게스트: 동기화 꺼짐', st.sync, 'off');
    eq('게스트: Firebase 호출 0회', __fb.calls.length, 0);
    eq('헤더 라벨', T('authBtnLabel'), '로그인');
    eq('헤더 아이콘', T('authBtnIco'), '👤');
    ok('헤더 동기화 표시 없음', !E('authBtn').classList.contains('is-signed'));
    eq('계정 모달은 닫힌 채 시작', E('authModal').hidden, true);
    eq('로그인 전 패널 보임', E('authSignedOut').hidden, false);
    eq('로그인 후 패널 숨김', E('authSignedIn').hidden, true);
    eq('+버튼(후원) 그대로', E('btnSupport').hidden, false);
    eq('탭 3개 유지', document.querySelectorAll('.tab').length, 3);
  },

  guestModal: function(){
    var api = API();
    api.authOpen();
    eq('모달 열림', E('authModal').hidden, false);
    eq('body 스크롤 잠금', document.body.classList.contains('is-modal'), true);
    eq('준비 중 배지', T('authBadge'), '☁️ 클라우드 동기화 준비 중');
    eq('준비 중 안내', E('authNotice').hidden, false);
    eq('안내 제목', Q('authNotice', 'b'), '클라우드 동기화 준비 중');
    eq('오프라인 안내 숨김', E('authOffline').hidden, true);
    eq('Google 버튼 비활성', E('btnGoogle').disabled, true);
    eq('이메일 버튼 비활성', E('btnEmailAuth').disabled, true);
    eq('이메일 입력 비활성', E('authEmail').disabled, true);
    eq('비밀번호 입력 비활성', E('authPassword').disabled, true);
    eq('Google 문구', T('authGoogleLabel'), 'Google로 계속하기');
    eq('게스트 안내 문구', T('authSub'), '로그인 없이도 브라우저에 저장되어 바로 쓸 수 있어요. 로그인하면 폰과 PC에서 내역이 자동 동기화됩니다.');
    api.authSignInGoogle();
    eq('설정이 없으면 팝업을 열지 않음', calls('signInWithPopup').length, 0);
    eq('Firebase 여전히 미호출', __fb.calls.length, 0);
    api.authClose();
    eq('모달 닫힘', E('authModal').hidden, true);
    eq('body 잠금 해제', document.body.classList.contains('is-modal'), false);
  },

  guestInvoice: function(){
    var api = API();
    E('fClient').value = '게스트상사';
    var row = E('itemList').querySelectorAll('.item-row')[0];
    row.querySelector('[data-f="name"]').value = '게스트품목';
    row.querySelector('[data-f="price"]').value = '10000';
    __fire(E('itemList'), 'input');
    __fire(E('btnPreview'), 'click');
    eq('게스트: 미리보기 열림', E('modal').hidden, false);
    __fire(E('btnSaveInvoice'), 'click');
    var list = api.loadInvoices();
    eq('게스트: 발행 저장', list.length, 1);
    ok('게스트: localStorage 저장', invById(list[0].id) !== null);
    eq('게스트: 클라우드 쓰기 0회', calls('set').length, 0);
    eq('게스트: 동기화 큐 없음', api.queueCloudSync(), false);
    eq('게스트: 삭제 표시 파일 없음', localStorage.getItem('deleted_invoices'), null);
    /* 즐겨찾기·내 정보도 그대로 로컬 저장 */
    row = E('itemList').querySelectorAll('.item-row')[0];
    row.querySelector('[data-f="name"]').value = '즐겨찾기품목';
    row.querySelector('[data-f="price"]').value = '4500';
    __fire(E('itemList'), 'input');
    __fire(row.querySelector('[data-act="fav"]'), 'click');
    ok('게스트: 즐겨찾기 로컬 저장', localStorage.getItem('fav_items') !== null);
    E('pName').value = '승빈상사';
    __fire(E('pName'), 'input');
    ok('게스트: 내 정보 로컬 저장', localStorage.getItem('supplier_profile') !== null);
    eq('게스트: 클라우드 쓰기 여전히 0회', calls('set').length, 0);
  },

  /* ---------- 2. 설정은 있는데 SDK를 못 받는 경우 (오프라인) ---------- */
  offlineInit: function(){
    var api = API();
    api.setFirebaseConfig(TEST_CONFIG);
    eq('설정 반영', api.firebaseConfigured(), true);
    globalThis.__sdkUrls = [];
    api.setScriptLoader(function(url){
      globalThis.__sdkUrls.push(url);
      return Promise.reject(new Error('offline'));
    });
    api.authInit();
  },

  offlineDone: function(){
    var api = API();
    eq('SDK 상태 실패', api.authState().sdk, 'failed');
    eq('첫 SDK 주소', globalThis.__sdkUrls[0], 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js');
    eq('첫 파일에서 멈춤', globalThis.__sdkUrls.length, 1);
    eq('로그인 상태는 게스트', api.authState().status, 'guest');
    api.authOpen();
    eq('오프라인 배지', T('authBadge'), '☁️ 지금은 게스트 저장 모드');
    eq('오프라인 안내', E('authOffline').hidden, false);
    eq('준비 중 안내 숨김', E('authNotice').hidden, true);
    eq('Google 버튼 비활성', E('btnGoogle').disabled, true);
    api.authClose();
    eq('오프라인이어도 앱 사용', api.loadInvoices().length, 0);
  },

  /* ---------- 3. SDK 3종 순서대로 로딩 → 준비 완료 ---------- */
  sdkSequence: function(){
    var api = API();
    api.setFirebaseConfig(TEST_CONFIG);
    globalThis.__sdkUrls = [];
    /* SDK 를 실제로 내려받는 상황을 보기 위해 미리 붙어 있는 대역을 잠시 뒤로
       (마지막 스크립트가 "로드"되면 그때 붙는다) */
    if (typeof firebase !== 'undefined') globalThis.firebase = undefined;
    api.setScriptLoader(function(url){
      globalThis.__sdkUrls.push(url);
      if (url.indexOf('firebase-firestore-compat.js') >= 0) __fbInstall();
      return Promise.resolve(true);
    });
    api.authInit();
  },

  readyUi: function(){
    var api = API();
    eq('SDK 상태 준비', api.authState().sdk, 'ready');
    eq('SDK 3종 순서', globalThis.__sdkUrls.join('|'),
      'https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js|' +
      'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth-compat.js|' +
      'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore-compat.js');
    eq('initializeApp 1회', calls('initializeApp').length, 1);
    eq('initializeApp 설정값', JSON.stringify(calls('initializeApp')[0].config),
      JSON.stringify(TEST_CONFIG));
    eq('onAuthStateChanged 등록', calls('onAuthStateChanged').length, 1);
    eq('getRedirectResult 확인', calls('getRedirectResult').length, 1);
    api.authOpen();
    eq('게스트 배지', T('authBadge'), '👤 게스트 · 이 브라우저에만 저장');
    eq('안내 숨김', E('authNotice').hidden, true);
    eq('Google 버튼 활성', E('btnGoogle').disabled, false);
    eq('이메일 버튼 활성', E('btnEmailAuth').disabled, false);
    eq('로그인 버튼 문구', T('btnEmailAuth'), '로그인');
    eq('모드 전환 문구', T('btnAuthMode'), '계정이 없나요? 회원가입');
  },

  /* ---------- 3-1. 배포본 FIREBASE_CONFIG (실제 프로젝트) ---------- */
  shippedConfig: function(){
    var api = API(), c = api.firebaseConfig(), st = api.authState();
    eq('배포본: 설정 있음', api.firebaseConfigured(), true);
    eq('배포본: projectId', c.projectId, SHIPPED_PROJECT);
    eq('배포본: authDomain', c.authDomain, SHIPPED_PROJECT + '.firebaseapp.com');
    eq('배포본: storageBucket', c.storageBucket, SHIPPED_PROJECT + '.firebasestorage.app');
    eq('배포본: messagingSenderId', c.messagingSenderId, '946615063877');
    ok('배포본: apiKey 형식', /^AIza[0-9A-Za-z_-]{30,}$/.test(c.apiKey), c.apiKey);
    ok('배포본: appId 형식', /^1:946615063877:web:[0-9a-f]+$/.test(c.appId), c.appId);
    eq('배포본: SDK 부팅 직후엔 idle (첫 화면 안 막음)', st.sdk, 'idle');
    eq('배포본: 부팅 시 Firebase 호출 0회', __fb.calls.length, 0);
    ok('배포본: \'준비 중\' 배지 아님', T('authBadge') !== '☁️ 클라우드 동기화 준비 중', T('authBadge'));
  },

  shippedLoad: function(){
    globalThis.__sdkUrls = [];
    /* 계정 모달을 열면(또는 부팅 한 박자 뒤) SDK 를 실제 script 태그로 내려받는다 */
    API().setFirebaseConfig(SHIPPED_CONFIG);   /* initPromise 초기화 */
    API().setScriptLoader(function(url){
      globalThis.__sdkUrls.push(url);
      if (url.indexOf('firebase-firestore-compat.js') >= 0) __fbInstall();
      return Promise.resolve(true);
    });
    API().authInit();
  },

  shippedReady: function(){
    var api = API(), app = calls('initializeApp')[0];
    eq('배포본: SDK 준비', api.authState().sdk, 'ready');
    eq('배포본: SDK 3종 로딩', globalThis.__sdkUrls.length, 3);
    eq('배포본: initializeApp 1회', calls('initializeApp').length, 1);
    eq('배포본: initializeApp 에 넘긴 설정', app ? JSON.stringify(app.config) : null,
      JSON.stringify(SHIPPED_CONFIG));
    eq('배포본: initializeApp 이 FIREBASE_CONFIG 값 그대로',
      app ? JSON.stringify(app.config) === JSON.stringify(api.firebaseConfig()) : null, true);
    eq('배포본: onAuthStateChanged 등록', calls('onAuthStateChanged').length, 1);
    api.authOpen();
    eq('배포본: Google 버튼 활성', E('btnGoogle').disabled, false);
    eq('배포본: 이메일 버튼 활성', E('btnEmailAuth').disabled, false);
    eq('배포본: 이메일 입력 활성', E('authEmail').disabled, false);
    eq('배포본: 비밀번호 입력 활성', E('authPassword').disabled, false);
    eq('배포본: Google 문구', T('authGoogleLabel'), 'Google로 계속하기');
    eq('배포본: 로그인 버튼', T('btnEmailAuth'), '로그인');
    ok('배포본: 계정 모달 열림 상태', E('authModal').hidden === false);
  },

  googleSignIn: function(){
    clearCalls();
    API().authSignInGoogle();
  },
  afterGoogle: function(){
    var api = API(), st = api.authState();
    eq('팝업 로그인 호출', calls('signInWithPopup').length, 1);
    eq('Google provider', calls('signInWithPopup')[0].provider, 'google.com');
    eq('로그인 상태', st.status, 'signed-in');
    eq('사용자 uid', st.user.uid, 'u1');
    eq('동기화 상태', st.sync, 'synced');
    eq('헤더 라벨(이름 첫 글자)', T('authBtnLabel'), '김');
    eq('헤더 아이콘', T('authBtnIco'), '☁️');
    ok('헤더 동기화 표시', E('authBtn').classList.contains('is-signed'));
    eq('로그인 패널 전환', E('authSignedIn').hidden, false);
    eq('로그아웃 패널 숨김', E('authSignedOut').hidden, true);
    eq('로그인 사용자 이름', T('authNameLabel'), '김승빈');
    eq('로그인 사용자 메일', T('authMailLabel'), 'seungbin@example.com');
    eq('동기화 배지', T('authSync'), '☁️ 클라우드 동기화 켜짐');
    eq('토스트', toastText(), '클라우드와 동기화했어요');
    eq('문서 경로', lastSet().path, 'users/u1/app/state');
    eq('merge 옵션', lastSet().opts && lastSet().opts.merge, true);
    ok('문서에 updatedAt', !!lastSet().data.updatedAt);
    ok('문서에 invoices 맵', typeof lastSet().data.invoices === 'object');
    ok('문서에 supplier_profile', typeof lastSet().data.supplier_profile === 'object');
    ok('문서에 fav_items 배열', Object.prototype.toString.call(lastSet().data.fav_items) === '[object Array]');
  },

  /* ---------- 4. merge 규칙 (순수 함수) ---------- */
  mergeRules: function(){
    var api = API();
    var local = {
      supplier_profile: { name: '로컬상사', bizNo: '', ceo: '', address: '', phone: '', bank: '' },
      fav_items: [{ name: 'A', spec: '', qty: 1, price: 100, cur: 'KRW', fx: 0, kind: 'normal' }],
      invoices: {
        i1: { id: 'i1', number: 'N1', grandTotal: 1000, createdAt: '2026-12-01T00:00:00.000Z' },
        i2: { id: 'i2', number: 'N2', grandTotal: 2000, createdAt: '2026-12-02T00:00:00.000Z' }
      },
      deleted: {}
    };
    var cloud = {
      supplier_profile: { name: '클라우드상사', bizNo: '111-11-11111', ceo: '', address: '', phone: '', bank: '' },
      fav_items: [
        { name: 'A', spec: '', qty: 2, price: 999, cur: 'KRW', fx: 0, kind: 'normal' },
        { name: 'B', spec: 'EA', qty: 1, price: 500, cur: 'KRW', fx: 0, kind: 'normal' }
      ],
      invoices: {
        i1: { id: 'i1', number: 'N1', grandTotal: 1500, createdAt: '2026-12-05T00:00:00.000Z' },
        i3: { id: 'i3', number: 'N3', grandTotal: 3000, createdAt: '2026-12-03T00:00:00.000Z' }
      },
      deleted: {}
    };
    var m = api.mergeState(local, cloud);
    eq('합집합: 로컬+클라우드 3건', Object.keys(m.invoices).length, 3);
    eq('충돌: 새 문서(클라우드) 우선', m.invoices.i1.grandTotal, 1500);
    eq('로컬에만 있는 계산서 유지', m.invoices.i2.grandTotal, 2000);
    eq('클라우드에만 있는 계산서 추가', m.invoices.i3.grandTotal, 3000);
    eq('즐겨찾기 중복 제거 2건', m.fav_items.length, 2);
    eq('즐겨찾기 로컬 우선', m.fav_items[0].price, 100);
    eq('즐겨찾기 새 항목 추가', m.fav_items[1].name, 'B');
    eq('내 정보: 클라우드 우선', m.supplier_profile.name, '클라우드상사');
    eq('내 정보: 빈 칸 보충 없음(클라우드가 채움)', m.supplier_profile.bizNo, '111-11-11111');
    ok('합친 결과 updatedAt', !!m.updatedAt);

    /* 환율 보드에 놓인 통화 목록: 나중에 저장한 쪽을 쓴다 */
    eq('보드: 클라우드가 최신이면 클라우드', api.mergeState(
      { fx: { board: ['KRW'], savedAt: 10 } },
      { fx: { board: ['USD', 'EUR'], savedAt: 20 } }).fx.board.join(','), 'USD,EUR');
    eq('보드: 로컬이 최신이면 로컬', api.mergeState(
      { fx: { board: ['JPY', 'GBP'], savedAt: 30 } },
      { fx: { board: ['KRW'], savedAt: 20 } }).fx.board.join(','), 'JPY,GBP');
    eq('보드: 한쪽에만 있어도 유지', api.mergeState({}, { fx: { board: ['CNY'], savedAt: 5 } }).fx.board.join(','), 'CNY');
    eq('보드: 둘 다 없으면 빈 값', api.mergeState({}, {}).fx, null);

    var onlyLocal = api.mergeState(local, {});
    eq('클라우드 비면 로컬 유지', onlyLocal.invoices.i1.grandTotal, 1000);
    eq('클라우드 비면 내 정보도 로컬', onlyLocal.supplier_profile.name, '로컬상사');
    var onlyCloud = api.mergeState({}, cloud);
    eq('로컬 비면 클라우드 그대로', Object.keys(onlyCloud.invoices).length, 2);
    var bothEmpty = api.mergeState({}, {});
    eq('둘 다 비면 계산서 0건', Object.keys(bothEmpty.invoices).length, 0);
    eq('둘 다 비면 내 정보 빈 값', bothEmpty.supplier_profile.name, '');

    /* 클라우드가 비었는데 로컬만 편집한 경우 → 로컬(편집분) 유지 */
    var editedLocal = api.mergeState(
      { supplier_profile: { name: '새이름', bizNo: '', ceo: '', address: '', phone: '', bank: '' } },
      { supplier_profile: { name: '', bizNo: '', ceo: '', address: '', phone: '', bank: '' } });
    eq('클라우드가 빈 내 정보면 로컬 편집분 유지', editedLocal.supplier_profile.name, '새이름');

    /* 즐겨찾기 50개 제한 */
    var many = [];
    for (var i = 0; i < 60; i++) many.push({ name: 'F' + i, spec: '', qty: 1, price: 100, cur: 'KRW', fx: 0, kind: 'normal' });
    eq('즐겨찾기 최대 50개', api.mergeFavs(many, []).length, 50);
  },

  conflictRules: function(){
    var api = API();
    var older = { id: 'x', grandTotal: 100, updatedAt: '2026-12-01T00:00:00.000Z' };
    var newer = { id: 'x', grandTotal: 200, updatedAt: '2026-12-08T00:00:00.000Z' };
    eq('로컬이 최신이면 로컬 유지',
      api.mergeState({ invoices: { x: newer } }, { invoices: { x: older } }).invoices.x.grandTotal, 200);
    eq('클라우드가 최신이면 클라우드',
      api.mergeState({ invoices: { x: older } }, { invoices: { x: newer } }).invoices.x.grandTotal, 200);
    var a = { id: 'y', grandTotal: 1, createdAt: '2026-12-01T00:00:00.000Z' };
    var b = { id: 'y', grandTotal: 2, savedAt: '2026-12-04T00:00:00.000Z' };
    eq('savedAt 도 시각으로 사용',
      api.mergeState({ invoices: { y: a } }, { invoices: { y: b } }).invoices.y.grandTotal, 2);
    var c = { id: 'z', grandTotal: 3 };
    var d = { id: 'z', grandTotal: 4 };
    eq('시각이 없으면 로컬 유지',
      api.mergeState({ invoices: { z: c } }, { invoices: { z: d } }).invoices.z.grandTotal, 3);
  },

  tombstoneRules: function(){
    var api = API();
    var inv = { id: 'del1', number: 'N', grandTotal: 10, updatedAt: '2026-12-05T00:00:00.000Z' };
    var m = api.mergeState(
      { invoices: {}, deleted: { del1: '2026-12-06T00:00:00.000Z' } },
      { invoices: { del1: inv }, deleted: {} });
    ok('삭제한 계산서는 클라우드 사본에서 되살아나지 않음', !m.invoices.del1);
    eq('삭제 표시 유지', m.deleted.del1, '2026-12-06T00:00:00.000Z');
    /* 삭제 후에 다시 편집된 사본은 남긴다 */
    var newer = { id: 'del1', number: 'N', grandTotal: 20, updatedAt: '2026-12-07T00:00:00.000Z' };
    var m2 = api.mergeState(
      { invoices: {}, deleted: { del1: '2026-12-06T00:00:00.000Z' } },
      { invoices: { del1: newer }, deleted: {} });
    eq('삭제보다 나중에 저장된 사본은 유지', m2.invoices.del1.grandTotal, 20);
  },

  /* ---------- 5. 로그인 시 게스트 데이터가 클라우드로 합쳐지는지 ---------- */
  mergeOnLogin: function(){
    signInNow();
  },

  mergeAfterLogin: function(){
    var api = API();
    eq('로그인 완료', api.authState().status, 'signed-in');
    var invA = invById('iA'), invB = invById('iB'), invC = invById('iC');
    ok('로컬 A 유지', !!invA);
    eq('A: 최신(클라우드) 채택', invA.grandTotal, 1500);
    ok('로컬에만 있던 B 유지', !!invB);
    ok('클라우드에만 있던 C 추가', !!invC);
    var favs = JSON.parse(localStorage.getItem('fav_items'));
    eq('즐겨찾기 2건', favs.length, 2);
    eq('즐겨찾기 로컬 우선', favs[0].name, '로컬품목');
    eq('즐겨찾기 새 항목', favs[1].name, '클라우드품목');
    var prof = JSON.parse(localStorage.getItem('supplier_profile'));
    eq('내 정보 클라우드 우선', prof.name, '클라우드상사');
    var doc = cloudDoc();
    ok('클라우드에 B 기록', !!doc.invoices.iB);
    eq('클라우드에 A 최신값', doc.invoices.iA.grandTotal, 1500);
    eq('토스트', toastText(), '클라우드와 동기화했어요');
    eq('탭 카운트 갱신', T('tabCount'), '3');
    eq('내 정보 입력칸 갱신', E('pName').value, '클라우드상사');
  },

  /* ---------- 6. 로그인 중 변경 → 600ms 디바운스로 한 번만 ---------- */
  syncNowClick: function(){
    clearCalls();
    __fire(E('btnSyncNow'), 'click');
  },

  syncNowCheck: function(){
    eq('지금 동기화: 1회 쓰기', calls('set').length, 1);
    eq('지금 동기화: 경로', lastSet().path, 'users/u1/app/state');
    eq('지금 동기화: 상태', API().authState().sync, 'synced');
  },

  debounceStart: function(){
    clearCalls();
    var api = API();
    E('fClient').value = '동기화상사';
    var row = E('itemList').querySelectorAll('.item-row')[0];
    row.querySelector('[data-f="name"]').value = '동기화품목';
    row.querySelector('[data-f="price"]').value = '7000';
    __fire(E('itemList'), 'input');
    __fire(E('btnPreview'), 'click');
    __fire(E('btnSaveInvoice'), 'click');
    eq('저장 직후엔 아직 안 올림', calls('set').length, 0);
    eq('동기화 표시는 진행 중', api.authState().sync, 'syncing');
    eq('배지 문구', T('authSync'), '🔄 동기화 중…');
  },

  debounceSecond: function(){
    /* 디바운스 시간 안에 한 번 더 저장 → 타이머 재시작 */
    E('fClient').value = '동기화상사';
    var row = E('itemList').querySelectorAll('.item-row')[0];
    row.querySelector('[data-f="name"]').value = '두번째품목';
    row.querySelector('[data-f="price"]').value = '9000';
    __fire(E('itemList'), 'input');
    __fire(E('btnPreview'), 'click');
    __fire(E('btnSaveInvoice'), 'click');
    eq('두 번 저장해도 아직 0회', calls('set').length, 0);
    eq('저장된 계산서 5건', API().loadInvoices().length, 5);
  },

  debounceFlush: function(){
    fireTimer(API().debounceMs());
  },

  debounceCheck: function(){
    eq('디바운스 후 정확히 1회 쓰기', calls('set').length, 1);
    eq('쓰기 경로', lastSet().path, 'users/u1/app/state');
    var keys = Object.keys(lastSet().data.invoices || {});
    eq('합쳐진 계산서 5건', keys.length, 5);
    eq('동기화 상태', API().authState().sync, 'synced');
    eq('배지 되돌림', T('authSync'), '☁️ 클라우드 동기화 켜짐');
  },

  /* ---------- 7. 로그인 중 삭제 → 클라우드에도 삭제 표시 ---------- */
  deleteWhileSignedIn: function(){
    clearCalls();
    __fire(E('btnClose'), 'click');
    __fire(document.querySelector('.tab[data-tab="history"]'), 'click');
    var card = E('hList').querySelectorAll('.hcard')[0];
    var victim = card.getAttribute('data-id');
    globalThis.__victim = victim;
    var del = card.querySelector('[data-act="del"]');
    __fire(del, 'click');
    __fire(del, 'click');
    eq('삭제 후 내역 4건', API().loadInvoices().length, 4);
    eq('아직 클라우드 안 감', calls('set').length, 0);
    ok('삭제 표시 로컬 기록', JSON.parse(localStorage.getItem('deleted_invoices'))[victim] !== undefined);
  },

  deleteFlush: function(){
    fireTimer(API().debounceMs());
  },

  deleteCheck: function(){
    eq('삭제도 1회만 쓰기', calls('set').length, 1);
    var doc = lastSet().data;
    ok('클라우드에 삭제 표시', !!doc.deleted[globalThis.__victim], JSON.stringify(doc.deleted));
    ok('클라우드 문서에서 빠짐', !doc.invoices[globalThis.__victim]);
  },

  /* ---------- 8. 로그아웃: 데이터는 남고 클라우드 쓰기는 멈춤 ---------- */
  signOutNow: function(){
    clearCalls();
    API().authSignOut();
  },

  afterSignOut: function(){
    var api = API();
    eq('signOut 호출', calls('signOut').length, 1);
    eq('로그인 상태 게스트', api.authState().status, 'guest');
    eq('동기화 꺼짐', api.authState().sync, 'off');
    eq('헤더 라벨 되돌림', T('authBtnLabel'), '로그인');
    eq('헤더 아이콘 되돌림', T('authBtnIco'), '👤');
    ok('헤더 표시 해제', !E('authBtn').classList.contains('is-signed'));
    ok('로컬 계산서 그대로', api.loadInvoices().length === 4);
    ok('로컬 즐겨찾기 그대로', JSON.parse(localStorage.getItem('fav_items')).length === 2);
    ok('로컬 내 정보 그대로', !!JSON.parse(localStorage.getItem('supplier_profile')).name);
    eq('토스트', toastText(), '로그아웃했어요 · 이 브라우저 저장은 그대로예요');
  },

  guestSaveAfterSignOut: function(){
    clearCalls();
    E('fClient').value = '로그아웃후상사';
    var row = E('itemList').querySelectorAll('.item-row')[0];
    row.querySelector('[data-f="name"]').value = '로그아웃후품목';
    row.querySelector('[data-f="price"]').value = '3000';
    __fire(E('itemList'), 'input');
    __fire(E('btnPreview'), 'click');
    __fire(E('btnSaveInvoice'), 'click');
    fireTimer(api_debounce());
    eq('로그아웃 후엔 클라우드로 안 감', calls('set').length, 0);
    eq('그래도 로컬 저장', API().loadInvoices().length, 5);
  },

  /* ---------- 8. 이메일 로그인/회원가입 ---------- */
  emailValidation: function(){
    var api = API();
    api.authOpen();
    eq('이메일 형식 ok', api.emailValid('me@example.com'), true);
    eq('이메일 형식 no', api.emailValid('me@example'), false);
    eq('이메일 형식 빈 값', api.emailValid(''), false);
    eq('비밀번호 6자 ok', api.passwordValid('123456'), true);
    eq('비밀번호 5자 no', api.passwordValid('12345'), false);
    clearCalls();
    E('authEmail').value = 'me@example';
    E('authPassword').value = '123456';
    api.authSubmitEmail();
    eq('잘못된 이메일: 호출 없음', calls('signInWithEmailAndPassword').length, 0);
    eq('잘못된 이메일: 안내', T('authError'), '이메일 주소를 확인해 주세요.');
    eq('오류 문구 보임', E('authError').hidden, false);
    E('authEmail').value = 'me@example.com';
    E('authPassword').value = '123';
    api.authSubmitEmail();
    eq('짧은 비밀번호: 호출 없음', calls('signInWithEmailAndPassword').length, 0);
    eq('짧은 비밀번호: 안내', T('authError'), '비밀번호는 6자 이상이어야 해요.');
  },

  emailSignIn: function(){
    var api = API();
    E('authEmail').value = 'writer@example.com';
    E('authPassword').value = 'goodpass1';
    api.authSubmitEmail();
  },

  emailAfterSignIn: function(){
    var api = API();
    eq('이메일 로그인 호출', calls('signInWithEmailAndPassword').length, 1);
    eq('보낸 이메일', calls('signInWithEmailAndPassword')[0].email, 'writer@example.com');
    eq('보낸 비밀번호', calls('signInWithEmailAndPassword')[0].password, 'goodpass1');
    eq('로그인 완료', api.authState().status, 'signed-in');
    eq('오류 문구 숨김', E('authError').hidden, true);
    eq('메일만 있으면 이름 대신 이메일', T('authNameLabel'), 'writer@example.com');
    eq('메일 보조줄 숨김', E('authMailLabel').hidden, true);
  },

  emailSignUp: function(){
    var api = API();
    api.authOpen();
    api.authSetMode('signup');
    eq('회원가입 모드 문구', T('btnEmailAuth'), '회원가입');
    eq('모드 전환 문구', T('btnAuthMode'), '이미 계정이 있나요? 로그인');
    eq('비밀번호 자동완성', E('authPassword').getAttribute('autocomplete'), 'new-password');
    clearCalls();
    E('authEmail').value = 'new@example.com';
    E('authPassword').value = 'newpass1';
    api.authSubmitEmail();
  },

  emailAfterSignUp: function(){
    var api = API();
    eq('회원가입 호출', calls('createUserWithEmailAndPassword').length, 1);
    eq('회원가입 이메일', calls('createUserWithEmailAndPassword')[0].email, 'new@example.com');
    eq('회원가입 후 로그인', api.authState().status, 'signed-in');
  },

  emailErrors: function(){
    var api = API();
    api.authSetMode('signin');
  },

  emailErrStart: function(code, mode){
    var api = API();
    api.authSetMode(mode === 'signup' ? 'signup' : 'signin');
    __fb.emailError = code ? { code: code } : null;
    __fb.createError = (code && mode === 'signup') ? { code: code } : null;
    E('authEmail').value = 'none@example.com';
    E('authPassword').value = 'goodpass1';
    api.authSubmitEmail();
  },

  emailErrEnd: function(){
    __fb.emailError = null;
    __fb.createError = null;
    API().authSetMode('signin');
  },

  popupRedirect: function(){
    var api = API();
    api.authOpen();
    clearCalls();
    __fb.popupError = { code: 'auth/popup-blocked' };
    api.authSignInGoogle();
  },

  afterPopupRedirect: function(){
    var api = API();
    eq('팝업 먼저 시도', calls('signInWithPopup').length, 1);
    eq('막히면 redirect 로 대체', calls('signInWithRedirect').length, 1);
    eq('오류 문구는 없음', T('authError'), '');
    __fb.popupError = null;
    clearCalls();
    __fb.popupError = { code: 'auth/popup-closed-by-user' };
    api.authSignInGoogle();
    eq('사용자가 닫으면 조용히', T('authError'), '');
    __fb.popupError = null;
  },

  /* ---------- 9. 오류 코드 → 문구 ---------- */
  errorMap: function(){
    var api = API(), d = api.i18n();
    api.setLang('en', true);
    var cases = [
      ['auth/wrong-password', 'auth.err.wrong'],
      ['auth/invalid-credential', 'auth.err.wrong'],
      ['auth/weak-password', 'auth.err.weak'],
      ['auth/unauthorized-domain', 'auth.err.domain'],
      ['auth/operation-not-allowed', 'auth.err.disabled'],
      ['auth/user-disabled', 'auth.err.disabledUser'],
      ['auth/invalid-api-key', 'auth.err.setup'],
      ['auth/configuration-not-found', 'auth.err.disabled'],
      ['auth/unknown-xyz', 'auth.err.generic']
    ];
    for (var i = 0; i < cases.length; i++){
      eq('오류 ' + cases[i][0], api.authErrorText({ code: cases[i][0] }), d.en[cases[i][1]]);
    }
    ok('오류 문구는 한국어가 아님', !/[\uAC00-\uD7A3]/.test(api.authErrorText({ code: 'auth/wrong-password' })));
  },

  /* ---------- 10. 7개 국어 계정 모달 문구 ---------- */
  i18nAll: function(){
    var api = API(), dict = api.i18n(), langs = api.langs();
    var keys = [
      'auth.btn', 'auth.btnAria', 'auth.title', 'auth.sub', 'auth.close',
      'auth.badge.guest', 'auth.badge.setup', 'auth.badge.offline', 'auth.badge.signedIn',
      'auth.setupTitle', 'auth.setupBody', 'auth.offlineTitle', 'auth.offlineBody',
      'auth.google', 'auth.or', 'auth.email', 'auth.emailPh', 'auth.password', 'auth.passwordPh',
      'auth.signIn', 'auth.signUp', 'auth.toSignUp', 'auth.toSignIn', 'auth.note',
      'auth.sync.on', 'auth.sync.syncing', 'auth.sync.error', 'auth.syncNow', 'auth.signOut', 'auth.signOutNote',
      'auth.toast.synced', 'auth.toast.signedIn', 'auth.toast.signedOut',
      'auth.err.email', 'auth.err.password', 'auth.err.notFound', 'auth.err.wrong', 'auth.err.exists',
      'auth.err.weak', 'auth.err.network', 'auth.err.tooMany', 'auth.err.disabled', 'auth.err.domain',
      'auth.err.disabledUser', 'auth.err.setup', 'auth.err.unavailable', 'auth.err.generic'
    ];
    eq('계정 문구 키 47개', keys.length, 47);
    for (var l = 0; l < langs.length; l++){
      var L = langs[l], table = dict[L] || {};
      var missing = [], blank = [], hangul = [];
      for (var i = 0; i < keys.length; i++){
        var v = table[keys[i]];
        if (v === undefined) missing.push(keys[i]);
        else if (!String(v).trim()) blank.push(keys[i]);
        if (L !== 'ko' && v && /[\uAC00-\uD7A3]/.test(String(v))) hangul.push(keys[i]);
      }
      ok(L + ': 계정 문구 키 모두 있음', missing.length === 0, missing.slice(0, 5).join(','));
      ok(L + ': 빈 계정 문구 없음', blank.length === 0, blank.slice(0, 5).join(','));
      if (L !== 'ko') ok(L + ': 한글 섞임 없음', hangul.length === 0, hangul.slice(0, 5).join(','));

      api.setLang(L, true);
      eq(L + ': 계정 제목', T('authTitle'), api.trIn(L, 'auth.title'));
      eq(L + ': 계정 부제', T('authSub'), api.trIn(L, 'auth.sub'));
      eq(L + ': 헤더 라벨', T('authBtnLabel'), api.trIn(L, 'auth.btn'));
      eq(L + ': 헤더 aria', E('authBtn').getAttribute('aria-label'), api.trIn(L, 'auth.btn'));
      eq(L + ': 준비 중 배지', T('authBadge'), api.trIn(L, 'auth.badge.setup'));
      eq(L + ': 준비 중 제목', Q('authNotice', 'b'), api.trIn(L, 'auth.setupTitle'));
      eq(L + ': 준비 중 본문', Q('authNotice', 'span'), api.trIn(L, 'auth.setupBody'));
      eq(L + ': Google 문구', T('authGoogleLabel'), api.trIn(L, 'auth.google'));
      eq(L + ': 로그인 버튼', T('btnEmailAuth'), api.trIn(L, 'auth.signIn'));
      eq(L + ': 회원가입 전환', T('btnAuthMode'), api.trIn(L, 'auth.toSignUp'));
      eq(L + ': 이메일 라벨', String(Q('authForm', 'label span') || '').trim(), api.trIn(L, 'auth.email'));
      eq(L + ': 이메일 placeholder', E('authEmail').getAttribute('placeholder'), api.trIn(L, 'auth.emailPh'));
      eq(L + ': 비밀번호 placeholder', E('authPassword').getAttribute('placeholder'), api.trIn(L, 'auth.passwordPh'));
      eq(L + ': 닫기 aria', E('authClose').getAttribute('aria-label'), api.trIn(L, 'auth.close'));
      eq(L + ': 지금 동기화', T('btnSyncNow'), api.trIn(L, 'auth.syncNow'));
      eq(L + ': 로그아웃', T('btnSignOut'), api.trIn(L, 'auth.signOut'));
      ok(L + ': 동기화 문구', T('authSync').length > 0 && T('authSync') === api.trIn(L, 'auth.sync.on'),
        T('authSync'));
      api.authSetMode('signup');
      eq(L + ': 회원가입 모드', T('btnEmailAuth'), api.trIn(L, 'auth.signUp'));
      api.authSetMode('signin');
      eq(L + ': 로그인 모드 복귀', T('btnEmailAuth'), api.trIn(L, 'auth.signIn'));
    }
    api.setLang('ko', true);
  }
};

function api_debounce(){ return API().debounceMs(); }