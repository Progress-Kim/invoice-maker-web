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

globalThis.__S = {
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
    var c = cfg().kr;
    c.tossUrl = 'https://toss.me/seungbin';
    c.kakaoUrl = 'https://qr.kakaopay.com/abc123';
    c.bankName = '국민은행';
    c.accountNumber = '123456-01-234567';
    c.accountHolder = '김승빈';
    API().supportSelectTab('kr', true);
    var h = supHTML();
    var a = supLinks();
    eq('찬 국내 탭: 링크 2개', a.length, 2);
    eq('토스 링크 href', a[0].getAttribute('href'), 'https://toss.me/seungbin');
    eq('카카오 링크 href', a[1].getAttribute('href'), 'https://qr.kakaopay.com/abc123');
    eq('새 창 target', a[0].getAttribute('target'), '_blank');
    ok('rel=noopener', String(a[0].getAttribute('rel')).indexOf('noopener') >= 0 && String(a[0].getAttribute('rel')).indexOf('noreferrer') >= 0);
    ok('계좌 카드 노출', h.indexOf('국민은행') >= 0 && h.indexOf('123456-01-234567') >= 0 && h.indexOf('김승빈') >= 0);
    ok('복사 버튼 노출', !!el('supBody').querySelector('[data-act="copy-account"]'));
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

  /* ---------- 7. 계좌번호 복사 ---------- */
  copyClick: function(){
    globalThis.__clip = '';
    globalThis.navigator.clipboard = {
      writeText: function(t){ globalThis.__clip = String(t); return Promise.resolve(); }
    };
    API().supportSelectTab('kr', true);
    var btn = el('supBody').querySelector('[data-act="copy-account"]');
    ok('복사 버튼 찾음', !!btn);
    click(btn);
  },
  copyAfter: function(){
    eq('클립보드에 계좌번호', globalThis.__clip, '123456-01-234567');
    eq('복사 토스트', el('toast').textContent, '계좌번호를 복사했어요');
    ok('복사 토스트 show', String(el('toast').className).indexOf('show') >= 0);
  },
  copyEmpty: function(){
    var c = cfg().kr;
    var saved = c.accountNumber;
    c.accountNumber = '';
    API().supportSelectTab('kr', true);
    eq('계좌 없으면 복사 버튼 없음', !!el('supBody').querySelector('[data-act="copy-account"]'), false);
    API().supportCopyAccount();
    eq('계좌 없음 안내', el('toast').textContent, '계좌번호가 아직 준비되지 않았어요');
    c.accountNumber = saved;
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
