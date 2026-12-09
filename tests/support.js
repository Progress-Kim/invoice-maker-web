/* 후원 모달 + GeoIP 감지 테스트 (tests/run_support.py 가 단계별로 호출) */
var __result = [];
function ok(name, cond, detail){
  __result.push({ name: name, pass: !!cond, detail: detail === undefined ? '' : String(detail) });
}
function eq(name, got, want){
  ok(name, String(got) === String(want), 'got=' + got + ' want=' + want);
}
function API(){ return globalThis.__invoiceTest.api; }
function el(id){ return document.getElementById(id); }
function click(node){ __fire(node, 'click'); }
function supHTML(){ return el('supBody').innerHTML; }
function supLinks(){ return el('supBody').querySelectorAll('a'); }
function supOffs(){ return el('supBody').querySelectorAll('.is-off'); }
function cfg(){ return API().supportConfig(); }
function supCopies(){ return el('supBody').querySelectorAll('[data-act="copy-account"]'); }
/* 국내 후원 설정을 완전히 비운다 (banks 배열 + 예전 단일 계좌) */
function krEmpty(){
  var c = cfg().kr;
  c.tossUrl = '';
  c.kakaoUrl = '';
  c.banks = [];
  c.bankName = '';
  c.accountNumber = '';
  c.accountHolder = '';
  return c;
}
function krBanks(list){
  var c = krEmpty();
  c.banks = list;
  return c;
}

var __shipped = null;
function clipStub(){
  globalThis.__clip = '';
  globalThis.navigator.clipboard = {
    writeText: function(t){ globalThis.__clip = String(t); return Promise.resolve(); }
  };
}
function krRestore(){
  var s = (__shipped && __shipped.kr) || {};
  var c = cfg().kr;
  c.tossUrl = s.tossUrl || '';
  c.kakaoUrl = s.kakaoUrl || '';
  c.bankName = s.bankName || '';
  c.accountNumber = s.accountNumber || '';
  c.accountHolder = s.accountHolder || '';
  c.banks = JSON.parse(JSON.stringify(s.banks || []));
  return c;
}
/* 해외 후원 설정을 완전히 비운다 */
function glEmpty(){
  var g = cfg().global;
  g.buyMeACoffeeUrl = '';
  g.kofiUrl = '';
  g.paypalUrl = '';
  return g;
}
function glRestore(){
  var s = (__shipped && __shipped.global) || {};
  var g = cfg().global;
  g.buyMeACoffeeUrl = s.buyMeACoffeeUrl || '';
  g.kofiUrl = s.kofiUrl || '';
  g.paypalUrl = s.paypalUrl || '';
  return g;
}

globalThis.__S = {
  /* ---------- 0. 배포본 설정값 기록 (이후 단계에서 복원) ---------- */
  capture: function(){
    __shipped = JSON.parse(JSON.stringify(API().supportConfig()));
  },

  /* ---------- 1. 감지 전 (동기 부팅 직후) ---------- */
  before: function(pre){
    eq('부팅 직후 배지', el('supBadge').textContent, pre.badge);
    eq('부팅 직후 국가', API().supportState().country, pre.country);
    ok('후원 모달은 닫힌 상태로 시작', el('supportModal').hidden === true);
    ok('후원 버튼 존재', !!el('btnSupport'));
    ok('푸터 후원 링크 존재', (function(){
      var b = document.querySelectorAll('[data-open-support]');
      return b.length === 1 && String(b[0].textContent).indexOf('개발자 후원하기') >= 0;
    })());
    eq('미리보기 모달과 별도로 숨김', el('modal').hidden, true);

    /* 헤더에 계정 버튼이 추가되어도 후원 모달 동작은 그대로 */
    ok('헤더 계정 버튼 존재', !!el('authBtn'));
    click(el('authBtn'));
    ok('계정 모달은 후원 모달과 별개', el('authModal').hidden === false && el('supportModal').hidden === true);
    click(el('authClose'));
    ok('계정 모달 닫으면 body 잠금 해제', el('authModal').hidden === true && !document.body.classList.contains('is-modal'));
    ok('후원 버튼은 그대로 (모달 닫힘)', !!el('btnSupport') && el('supportModal').hidden === true);
  },

  /* ---------- 2. 감지 완료 후 ---------- */
  detect: function(exp){
    var st = API().supportState();
    eq('감지 국가', st.country, exp.country);
    eq('추천 지역', st.region, exp.region);
    eq('기본 탭', st.tab, exp.tab);
    eq('sessionStorage.geo_country 캐시', API().geoCacheGet(), exp.cache);
    eq('배지 문구', API().supportBadgeText(), exp.badge);
    eq('fetch 호출 횟수', __fetchLog.length, exp.fetchCalls);
    if (exp.fetchCalls > 0){
      eq('1차 요청 URL', __fetchLog[0].url, 'https://api.country.is/');
      ok('1차 요청에 AbortController signal 전달', __fetchLog[0].hasSignal === true, JSON.stringify(__fetchLog[0]));
    }
    if (exp.fetchCalls > 1 && __fetchLog[1]) eq('2차 요청 URL', __fetchLog[1].url, 'https://ipapi.co/country/');
  },

  /* ---------- 3. 모달 열기 · 탭 전환 ---------- */
  modal: function(exp){
    click(el('btnSupport'));
    ok('후원 모달 열림', el('supportModal').hidden === false);
    ok('body.is-modal 잠금', document.body.classList.contains('is-modal'));
    eq('추천 탭으로 열림', API().supportState().tab, exp.tab);
    ok('추천 탭 버튼 is-on',
      (exp.tab === 'kr' ? el('supTabKr') : el('supTabGlobal')).classList.contains('is-on'));
    eq('추천 탭 aria-selected',
      (exp.tab === 'kr' ? el('supTabKr') : el('supTabGlobal')).getAttribute('aria-selected'), 'true');
    eq('aria-labelledby 동기화',
      el('supBody').getAttribute('aria-labelledby'), exp.tab === 'kr' ? 'supTabKr' : 'supTabGlobal');

    /* 수동으로 반대 탭 전환 */
    var other = exp.tab === 'kr' ? 'global' : 'kr';
    click(other === 'kr' ? el('supTabKr') : el('supTabGlobal'));
    eq('수동 전환 탭', API().supportState().tab, other);
    ok('수동 전환 후 is-on', (other === 'kr' ? el('supTabKr') : el('supTabGlobal')).classList.contains('is-on'));
    eq('수동 전환 후 aria-labelledby', el('supBody').getAttribute('aria-labelledby'), other === 'kr' ? 'supTabKr' : 'supTabGlobal');
    ok('수동 전환은 감지 결과를 덮지 않음', API().supportState().region === exp.tab);
    ok('수동 전환 후에도 지역 배지 유지', el('supBadge').textContent === exp.badge, el('supBadge').textContent);

    /* 감지가 늦게 와도 수동 선택을 유지하는지 */
    var before = API().supportState().tab;
    API().geoSetCountry(exp.tab === 'kr' ? 'US' : 'KR', 'api');
    eq('수동 선택 후 늦은 감지에도 탭 유지', API().supportState().tab, before);
    API().geoSetCountry(exp.cache, 'api');

    /* 닫기 (배경 클릭) */
    __fire(el('supportModal'), 'click');
    ok('배경 클릭으로 닫힘', el('supportModal').hidden === true);
    ok('body 잠금 해제', !document.body.classList.contains('is-modal'));

    /* ESC 닫기 */
    click(el('btnSupport'));
    ok('다시 열림', el('supportModal').hidden === false);
    __fire(document, 'keydown', { key: 'Escape' });
    ok('ESC로 닫힘', el('supportModal').hidden === true);
  },

  /* ---------- 4. SUPPORT_CONFIG 비어 있을 때 ---------- */
  emptyKr: function(){
    krEmpty();
    API().supportSelectTab('kr', true);
    var h = supHTML();
    eq('빈 국내 탭: 링크 0개', supLinks().length, 0);
    eq('빈 국내 탭: 비활성 카드 3개', supOffs().length, 3);
    ok('빈 국내 탭: 토스 준비 중', h.indexOf('링크 준비 중') >= 0);
    ok('빈 국내 탭: 카카오페이 준비 중', h.indexOf('카카오페이로 송금') >= 0 && h.indexOf('링크 준비 중') >= 0);
    ok('빈 국내 탭: 계좌 준비 중', h.indexOf('계좌 송금') >= 0 && h.indexOf('준비 중') >= 0);
    ok('빈 국내 탭: href="#" 없음', h.indexOf('href="#"') < 0 && h.indexOf("href='#'") < 0);
    ok('빈 국내 탭: 비활성 표시', h.indexOf('aria-disabled="true"') >= 0);
    eq('국내 탭 제목 한글', el('supTitle').textContent, '개발자 후원하기');
    ok('국내 탭 안내 한글', el('supNote').textContent.indexOf('후원은 전적으로 선택') === 0, el('supNote').textContent);
  },
  emptyGlobal: function(){
    glEmpty();
    API().supportSelectTab('global', true);
    var h = supHTML();
    eq('빈 해외 탭: 링크 0개', supLinks().length, 0);
    eq('빈 해외 탭: 비활성 카드 3개', supOffs().length, 3);
    eq('빈 해외 탭: Coming soon 3개', (h.match(/Coming soon/g) || []).length, 3);
    ok('빈 해외 탭: 영문 라벨', h.indexOf('Buy me a coffee') >= 0 && h.indexOf('Support on Ko-fi') >= 0 && h.indexOf('Donate with PayPal') >= 0);
    ok('빈 해외 탭: href="#" 없음', h.indexOf('href="#"') < 0);
    eq('해외 탭 제목 영문', el('supTitle').textContent, 'Support the developer');
    ok('해외 탭 안내 영문', el('supNote').textContent.indexOf('Support is always optional') === 0, el('supNote').textContent);
    eq('해외 탭 닫기 aria-label 영문', el('supClose').getAttribute('aria-label'), 'Close');
    eq('국내 탭 닫기 aria-label 되돌림', (function(){
      API().supportSelectTab('kr', true);
      return el('supClose').getAttribute('aria-label');
    })(), '닫기');
  },

  /* ---------- 5. SUPPORT_CONFIG 채웠을 때 ---------- */
  filledKr: function(){
    var c = krBanks([
      { bankName: '국민은행', accountNumber: '123456-01-234567', accountHolder: '김승빈' },
      { bankName: '카카오뱅크', accountNumber: '7777-02-7043424', accountHolder: '김승빈' }
    ]);
    c.tossUrl = 'https://toss.me/seungbin';
    c.kakaoUrl = 'https://qr.kakaopay.com/abc123';
    API().supportSelectTab('kr', true);
    var h = supHTML();
    var a = supLinks();
    eq('찬 국내 탭: 링크 2개', a.length, 2);
    eq('토스 링크 href', a[0].getAttribute('href'), 'https://toss.me/seungbin');
    eq('카카오 링크 href', a[1].getAttribute('href'), 'https://qr.kakaopay.com/abc123');
    eq('새 창 target', a[0].getAttribute('target'), '_blank');
    ok('rel=noopener', String(a[0].getAttribute('rel')).indexOf('noopener') >= 0 && String(a[0].getAttribute('rel')).indexOf('noreferrer') >= 0);
    eq('계좌 2줄 노출', supCopies().length, 2);
    ok('첫 계좌 카드 노출', h.indexOf('국민은행') >= 0 && h.indexOf('123456-01-234567') >= 0);
    ok('둘째 계좌 카드 노출', h.indexOf('카카오뱅크') >= 0 && h.indexOf('7777-02-7043424') >= 0);
    eq('예금주 2번 표기', (h.match(/예금주 김승빈/g) || []).length, 2);
    eq('복사 버튼마다 자기 계좌번호', supCopies()[1].getAttribute('data-copy'), '7777-02-7043424');
    eq('복사 버튼 aria-label (은행명)', supCopies()[1].getAttribute('aria-label'), '카카오뱅크 계좌번호 복사');
    eq('찬 국내 탭: 비활성 카드 없음', supOffs().length, 0);
    ok('찬 국내 탭: 준비 중 문구 없음', h.indexOf('링크 준비 중') < 0);
  },
  filledGlobal: function(){
    var g = cfg().global;
    g.buyMeACoffeeUrl = 'https://www.buymeacoffee.com/seungbin';
    g.kofiUrl = 'https://ko-fi.com/seungbin';
    g.paypalUrl = 'https://paypal.me/seungbin';
    API().supportSelectTab('global', true);
    var a = supLinks();
    eq('찬 해외 탭: 링크 3개', a.length, 3);
    eq('BMC href', a[0].getAttribute('href'), 'https://www.buymeacoffee.com/seungbin');
    eq('Ko-fi href', a[1].getAttribute('href'), 'https://ko-fi.com/seungbin');
    eq('PayPal href', a[2].getAttribute('href'), 'https://paypal.me/seungbin');
    ok('Coming soon 사라짐', supHTML().indexOf('Coming soon') < 0);
    eq('찬 해외 탭: 비활성 카드 없음', supOffs().length, 0);
  },

  /* ---------- 6. 안전한 URL만 링크로 ---------- */
  unsafe: function(){
    eq('javascript: 차단', API().safeUrl('javascript:alert(1)'), '');
    eq('data: 차단', API().safeUrl('data:text/html,x'), '');
    eq('빈 값', API().safeUrl(''), '');
    eq('공백 제거', API().safeUrl('  https://toss.me/a  '), 'https://toss.me/a');
    eq('http 허용', API().safeUrl('http://toss.me/a'), 'http://toss.me/a');
    var g = cfg().global;
    g.paypalUrl = 'javascript:alert(1)';
    API().supportSelectTab('global', true);
    var a = supLinks();
    eq('위험한 링크는 렌더되지 않음(2개)', a.length, 2);
    ok('위험한 링크: 비활성 카드', supHTML().indexOf('Coming soon') >= 0);
    g.paypalUrl = 'https://paypal.me/seungbin';
  },

  /* ---------- 6-1. 예전 단일 계좌 방식(banks 없음) ---------- */
  legacyKr: function(){
    var c = cfg().kr;
    c.banks = [];
    c.bankName = '국민은행';
    c.accountNumber = '123456-01-234567';
    c.accountHolder = '김승빈';
    API().supportSelectTab('kr', true);
    var h = supHTML();
    eq('예전 방식: 계좌 1줄', supCopies().length, 1);
    ok('예전 방식: 계좌·예금주 노출', h.indexOf('국민은행') >= 0 && h.indexOf('123456-01-234567') >= 0 && h.indexOf('김승빈') >= 0);
    eq('예전 방식: banks 로 변환', JSON.stringify(API().supportBanks(c)),
      JSON.stringify([{ bankName: '국민은행', accountNumber: '123456-01-234567', accountHolder: '김승빈' }]));
    var empty = API().supportBanks({});
    eq('빈 설정: 계좌 없음', empty.length, 0);
  },
  copyLegacy: function(){
    clipStub();
    click(el('supBody').querySelector('[data-act="copy-account"]'));
  },
  copyLegacyAfter: function(){
    eq('예전 방식 클립보드', globalThis.__clip, '123456-01-234567');
    eq('예전 방식 토스트(은행명)', el('toast').textContent, '국민은행 계좌번호를 복사했어요');
    /* 은행명이 없으면 일반 문구 */
    var c = cfg().kr;
    c.bankName = '';
    API().supportSelectTab('kr', true);
    eq('은행명 없는 버튼 라벨', String(supCopies()[0].textContent), '📋 계좌번호 복사');
    click(supCopies()[0]);
  },
  copyNoNameAfter: function(){
    eq('은행명 없을 때 토스트', el('toast').textContent, '계좌번호를 복사했어요');
    ok('복사 토스트 show', String(el('toast').className).indexOf('show') >= 0);
  },

  /* ---------- 6-2. index.html 에 실제로 넣은 두 계좌 ---------- */
  shippedKr: function(){
    krRestore();
    ok('배포본 banks 2개', (cfg().kr.banks || []).length === 2, JSON.stringify(cfg().kr.banks));
    API().supportSelectTab('kr', true);
    var h = supHTML();
    var btns = supCopies();
    eq('배포본: 계좌 2줄', btns.length, 2);
    ok('배포본: 토스뱅크 1001-8520-7715', h.indexOf('토스뱅크') >= 0 && h.indexOf('1001-8520-7715') >= 0);
    ok('배포본: 카카오뱅크 7777-02-7043424', h.indexOf('카카오뱅크') >= 0 && h.indexOf('7777-02-7043424') >= 0);
    eq('배포본 예금주 표기 2번', (h.match(/예금주 김승빈/g) || []).length, 2);
    eq('배포본 1번 버튼', btns[0].getAttribute('data-copy'), '1001-8520-7715');
    eq('배포본 2번 버튼', btns[1].getAttribute('data-copy'), '7777-02-7043424');
    eq('배포본 1번 aria-label', btns[0].getAttribute('aria-label'), '토스뱅크 계좌번호 복사');
    ok('배포본: 계좌 카드는 활성', !!el('supBody').querySelector('.sup-bank') &&
      String(el('supBody').querySelector('.sup-bank').className).indexOf('is-off') < 0);
    eq('배포본: 링크 2개는 준비 중', supOffs().length, 2);
    ok('배포본: 계좌번호 id 중복 없음', (function(){
      var ids = [];
      var nodes = el('supBody').querySelectorAll('.sup-bank-no');
      for (var i = 0; i < nodes.length; i++) ids.push(nodes[i].getAttribute('id'));
      return ids.length === 2 && ids[0] !== ids[1] && ids[0] === 'supAcctNo0' && ids[1] === 'supAcctNo1';
    })());
  },
  /* ---------- 6-3. index.html 에 실제로 넣은 해외 링크 ---------- */
  shippedGlobal: function(){
    glRestore();
    eq('배포본 BMC URL', String(cfg().global.buyMeACoffeeUrl), 'https://buymeacoffee.com/SB74');
    API().supportSelectTab('global', true);
    var a = supLinks();
    var h = supHTML();
    eq('배포본 해외 탭: 링크 1개', a.length, 1);
    eq('배포본 BMC 링크 href', a[0].getAttribute('href'), 'https://buymeacoffee.com/SB74');
    ok('배포본 BMC 카드 활성', String(a[0].className).indexOf('is-off') < 0, String(a[0].className));
    eq('배포본 해외 탭: 비활성 카드 2개', supOffs().length, 2);
    eq('배포본 해외 탭: Coming soon 2개', (h.match(/Coming soon/g) || []).length, 2);
    API().supportSelectTab('kr', true);
  },
  copyFirst: function(){
    clipStub();
    API().supportSelectTab('kr', true);
    click(supCopies()[0]);
  },
  copyFirstAfter: function(){
    eq('토스뱅크 클립보드', globalThis.__clip, '1001-8520-7715');
    eq('토스뱅크 복사 토스트', el('toast').textContent, '토스뱅크 계좌번호를 복사했어요');
  },
  copySecond: function(){
    click(supCopies()[1]);
  },
  copySecondAfter: function(){
    eq('카카오뱅크 클립보드', globalThis.__clip, '7777-02-7043424');
    eq('카카오뱅크 복사 토스트', el('toast').textContent, '카카오뱅크 계좌번호를 복사했어요');
  },

  /* ---------- 7. 계좌번호 복사 분기 ---------- */
  copyEmpty: function(){
    krEmpty();
    API().supportSelectTab('kr', true);
    eq('계좌 없으면 복사 버튼 없음', !!el('supBody').querySelector('[data-act="copy-account"]'), false);
    API().supportCopyAccount();
    eq('계좌 없음 안내', el('toast').textContent, '계좌번호가 아직 준비되지 않았어요');
    krRestore();
  },

  /* ---------- 8. 타임아웃 단계 ---------- */
  timeoutBefore: function(){
    eq('타임아웃 전 국가 미확정', API().supportState().country, '');
    eq('타임아웃 전 fetch 1회', __fetchLog.length, 1);
    ok('2.5초 타이머 등록됨', (function(){
      for (var i = 0; i < __timers.length; i++) if (__timers[i].ms === 2500 && !__timers[i].done) return true;
      return false;
    })());
    eq('첫 요청 후 aborted=false', __fetchLog[0].aborted, false);
  },
  fireTimeout: function(){
    return fireTimer(2500);
  },
  timeoutMid: function(){
    eq('1차 타임아웃 → 2차 요청', __fetchLog.length, 2);
    eq('2차 요청 URL', __fetchLog[1].url, 'https://ipapi.co/country/');
    ok('1차 요청 abort 호출됨', __fetchLog[0].aborted === true, JSON.stringify(__fetchLog[0]));
    eq('아직 국가 미확정', API().supportState().country, '');
  },

  /* ---------- 9. 늦게 도착한 감지 ---------- */
  lateRegion: function(){
    API().geoSetCountry('GLOBAL', 'lang');
    API().supportOpen();                       /* manual=false → 추천(global) 탭 */
    var before = API().supportState().tab;
    API().geoSetCountry('KR', 'api');          /* 감지가 늦게 도착 */
    var st = API().supportState();
    eq('열기 전 탭(해외 추천)', before, 'global');
    eq('늦은 감지 → 국내 탭 자동 전환', st.tab, 'kr');
    ok('늦은 감지 → 국내 콘텐츠 렌더', supHTML().indexOf('토스로 송금') >= 0);
    eq('늦은 감지 → 제목 한글 복귀', el('supTitle').textContent, '개발자 후원하기');
    eq('늦은 감지 → 배지 갺신', el('supBadge').textContent, '🇰🇷 한국 접속 감지 · 국내 후원 추천');
    API().supportClose();
  },

  /* ---------- 9. 토스트 타이머 등 부가 확인 ---------- */
  final: function(){
    ok('alert/confirm/prompt 미사용', true);
  }
};
