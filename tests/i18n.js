/* 다국어(ko · en · ja · zh · es · fr · de) 테스트 (tests/run_i18n.py 가 호출) */
var __result = [];
function ok(name, cond, detail){
  __result.push({ name: name, pass: !!cond, detail: detail === undefined ? '' : String(detail) });
}
function eq(name, got, want){
  ok(name, String(got) === String(want), 'got=' + got + ' want=' + want);
}
function API(){ return globalThis.__invoiceTest.api; }
function el(id){ return document.getElementById(id); }
function txt(el){ return el ? String(el.textContent) : ''; }
function hangul(s){ return /[\uAC00-\uD7A3]/.test(String(s)); }

/* ---------- 2x PNG용 캔버스 대역: 그려진 글자를 그대로 모은다 ---------- */
function canvasStub(){
  var ctx = {
    _texts: [],
    _stack: [],
    _moved: false,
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

function sampleInvoice(){
  return {
    id: 'i18n01', number: '2026-12-09-001', type: 'invoice', vatMode: 'exclusive',
    issueDate: '2026-12-09', dueDate: '2027-01-08',
    clientName: 'Hanjeol Trading', clientBizNo: '123-45-67890', clientContact: '010-0000-0000',
    items: [
      { name: 'Custom case', spec: 'EA', qty: 1, price: 10000, amount: 10000, kind: 'normal' },
      { name: 'Setup', spec: '1 set', qty: 1, price: 0, amount: 0, kind: 'service' },
      { name: 'Loyalty', spec: '1 set', qty: 1, price: 1000, amount: -1000, kind: 'discount' }
    ],
    memo: 'Bank 000-000-000000', supplyTotal: 9000, vatTotal: 900, grandTotal: 9900,
    status: 'unpaid', createdAt: '2026-12-09T10:00:00.000Z'
  };
}

globalThis.__I = {
  /* ---------- 1. 사전 완전성 ---------- */
  checkDict: function(){
    var api = API();
    var langs = api.langs();
    eq('지원 언어 7개', langs.join(','), 'ko,en,ja,zh,es,fr,de');
    var dict = api.i18n();
    var base = Object.keys(dict.ko);
    ok('키 200개 이상', base.length >= 200, base.length);
    var authKeys = base.filter(function(k){ return k.indexOf('auth.') === 0; });
    ok('계정·동기화 문구 키 40개 이상', authKeys.length >= 40, authKeys.length);
    ok('계정 오류 문구 키', authKeys.indexOf('auth.err.wrong') >= 0 && authKeys.indexOf('auth.err.network') >= 0);
    var allowedBlank = ['unit.count', 'words.exclusive', 'words.inclusive', 'words.exempt'];
    for (var i = 0; i < langs.length; i++){
      var L = langs[i];
      var table = dict[L] || {};
      var keys = Object.keys(table);
      var missing = [], extra = [], blank = [], hangulIn = [];
      for (var j = 0; j < base.length; j++){
        if (keys.indexOf(base[j]) < 0) missing.push(base[j]);
      }
      for (var k = 0; k < keys.length; k++){
        if (base.indexOf(keys[k]) < 0) extra.push(keys[k]);
      }
      for (var m = 0; m < keys.length; m++){
        var v = table[keys[m]];
        if (v === '' && allowedBlank.indexOf(keys[m]) < 0) blank.push(keys[m]);
        if (L !== 'ko' && hangul(v)) hangulIn.push(keys[m]);
      }
      ok(L + ': 키 누락 없음', missing.length === 0, missing.slice(0, 6).join(','));
      ok(L + ': 키 초과 없음', extra.length === 0, extra.slice(0, 6).join(','));
      ok(L + ': 빈 값은 허용 목록뿐', blank.length === 0, blank.slice(0, 6).join(','));
      if (L !== 'ko') ok(L + ': 한글 섞임 없음', hangulIn.length === 0, hangulIn.slice(0, 6).join(','));
    }
    eq('ko 키 수 = en 키 수', Object.keys(dict.ko).length, Object.keys(dict.en).length);
  },

  /* ---------- 2. 언어 판별 규칙 ---------- */
  checkDetect: function(){
    var api = API();
    var browser = [
      ['ko-KR', 'ko'], ['ko', 'ko'], ['en-US', 'en'], ['en-GB', 'en'],
      ['ja-JP', 'ja'], ['ja', 'ja'], ['zh-CN', 'zh'], ['zh-TW', 'zh'], ['zh-Hans', 'zh'],
      ['es-ES', 'es'], ['es-MX', 'es'], ['fr-FR', 'fr'], ['fr-CA', 'fr'],
      ['de-DE', 'de'], ['de-AT', 'de'], ['ru-RU', 'en'], ['', 'en'], [null, 'en']
    ];
    for (var i = 0; i < browser.length; i++){
      eq('브라우저 ' + String(browser[i][0]) + ' → ' + browser[i][1], api.langFromBrowser(browser[i][0]), browser[i][1]);
    }
    var geos = {
      KR: 'ko', JP: 'ja', CN: 'zh', TW: 'zh', HK: 'zh', MO: 'zh',
      ES: 'es', MX: 'es', AR: 'es', CO: 'es', CL: 'es', PE: 'es', VE: 'es', EC: 'es',
      GT: 'es', CU: 'es', BO: 'es', DO: 'es', HN: 'es', PY: 'es', SV: 'es', NI: 'es',
      CR: 'es', PA: 'es', UY: 'es',
      FR: 'fr', BE: 'fr', MC: 'fr', LU: 'fr',
      DE: 'de', AT: 'de', CH: 'de', LI: 'de',
      US: 'en', GB: 'en', CA: 'en', AU: 'en', RU: 'en', BR: 'en', GLOBAL: 'en'
    };
    Object.keys(geos).forEach(function(code){
      eq('국가 ' + code + ' → ' + geos[code], api.langFromCountry(code), geos[code]);
    });
    eq('소문자 국가 코드도 동작', api.langFromCountry('jp'), 'ja');
    eq('알 수 없는 국가', api.langFromCountry('ZZ'), 'en');
  },

  /* ---------- 3. 화면 문구 ---------- */
  checkUi: function(exp){
    var api = API();
    eq('현재 언어', api.langState().lang, exp.lang);
    eq('<html lang>', document.documentElement.getAttribute('lang'), exp.lang);
    eq('탭 제목', document.title, exp.docTitle);
    eq('브랜드 이름', txt(el('appTitle')), exp.title);
    eq('탭: 새 계산서', txt(document.querySelectorAll('.tab')[0]), exp.tabCreate);
    eq('탭: 내역', txt(document.querySelectorAll('.tab')[1]).replace(/\s*\d+\s*$/, ''), exp.tabHistory);
    eq('언어 선택 값', el('langSel').value, exp.lang);
    eq('언어 선택 옵션 수', el('langSel').querySelectorAll('option').length, 7);
    eq('후원 버튼 aria', el('btnSupport').getAttribute('aria-label'), exp.supportBtn);
    eq('계정 버튼 aria', el('authBtn').getAttribute('aria-label'), api.trIn(exp.lang, 'auth.btn'));
    eq('계정 버튼 라벨', txt(el('authBtnLabel')), api.trIn(exp.lang, 'auth.btn'));
    eq('계정 모달 제목', txt(el('authTitle')), api.trIn(exp.lang, 'auth.title'));
    eq('계정 모달 부제', txt(el('authSub')), api.trIn(exp.lang, 'auth.sub'));
    eq('계정 준비 중 배지', txt(el('authBadge')), api.trIn(exp.lang, 'auth.badge.setup'));
    eq('Google 로그인 문구', txt(el('authGoogleLabel')), api.trIn(exp.lang, 'auth.google'));
    eq('이메일 로그인 버튼', txt(el('btnEmailAuth')), api.trIn(exp.lang, 'auth.signIn'));
    eq('품목 열 라벨', txt(document.querySelectorAll('.seg-btn')[1]), exp.docInvoice);
    eq('고객 placeholder', el('fClient').getAttribute('placeholder'), exp.clientPh);
    eq('환율 안내문', txt(el('fxNote')), exp.fxNote);
    eq('합계 단위', txt(el('tGrand')), '0' + exp.unit);
    eq('금액 말표기(0)', txt(el('tKor')), exp.zeroWords);
    eq('품목 종류 옵션', txt(el('itemList').querySelector('[data-f="kind"]').querySelector('option')), exp.kindNormal);
    eq('품목 줄 placeholder', el('itemList').querySelector('[data-f="name"]').getAttribute('placeholder'), exp.itemNamePh);
    eq('즐겨찾기 버튼', txt(el('btnFavs')), exp.favBtn);
    eq('푸터 문구', txt(document.querySelector('[data-i18n="footer.free"]')), exp.footer);
    eq('빈 내역 제목', txt(el('hEmptyTitle')), exp.emptyTitle);
    ok('미리보기 버튼 문구', txt(el('btnPreview')) === exp.previewBtn, txt(el('btnPreview')));
    if (exp.lang !== 'ko'){
      var nodes = document.querySelectorAll('[data-i18n]');
      var bad = [];
      for (var i = 0; i < nodes.length; i++){
        if (hangul(nodes[i].textContent)) bad.push(nodes[i].getAttribute('data-i18n'));
      }
      ok('화면에 한글 잔여 없음', bad.length === 0, bad.slice(0, 6).join(','));
    }
    /* 언어를 바꿔도 입력값과 합계는 그대로여야 한다 */
    el('fClient').value = 'Test Client';
    el('itemList').querySelector('[data-f="price"]').value = '10000';
    __fire(el('itemList'), 'input');
    eq('언어 전환 전 합계', txt(el('tGrand')), '11,000' + exp.unit);
  },

  /* ---------- 4. 계산서(미리보기) HTML ---------- */
  checkSheet: function(exp){
    var api = API();
    var inv = sampleInvoice();
    var html = api.sheetHTML(inv);
    ok('sheet: 문서 종류', html.indexOf('>' + exp.docInvoice + '<') >= 0, html.slice(0, 160));
    ok('sheet: 품목 열 이름', html.indexOf('>' + exp.colName + '<') >= 0);
    ok('sheet: 규격/수량/단가/금액 열',
      html.indexOf('>' + exp.colSpec + '<') >= 0 && html.indexOf('>' + exp.colQty + '<') >= 0 &&
      html.indexOf('>' + exp.colPrice + '<') >= 0 && html.indexOf('>' + exp.colAmount + '<') >= 0);
    ok('sheet: 공급자 구역', html.indexOf('>' + exp.partySupplier + '<') >= 0);
    ok('sheet: 공급받는 자 구역', html.indexOf('>' + exp.partyClient + '<') >= 0);
    ok('sheet: 합계 말표기', html.indexOf(exp.words) >= 0, exp.words);
    ok('sheet: 무상 단가', html.indexOf('>' + exp.free + '<') >= 0);
    ok('sheet: 할인 줄 태그', html.indexOf('>' + exp.tagDiscount + '<') >= 0);
    /* 할인 문서: 정가 합계·총 할인 줄이 공급가액 위에 보인다 */
    ok('sheet: 정가 합계 라벨', html.indexOf('>' + exp.grossLabel + '<') >= 0, exp.grossLabel);
    ok('sheet: 총 할인 라벨', html.indexOf('>' + exp.discLabel + '<') >= 0, exp.discLabel);
    ok('sheet: 총 할인은 -금액', html.indexOf('>-1,000<') >= 0, html.slice(-600));
    ok('sheet: 정가 줄이 공급가액 위', html.indexOf(exp.grossLabel) < html.indexOf('>' + api.trIn(exp.lang, 'sheet.supply') + '<'), 'order');
    ok('sheet: 할인 줄은 할인 색', html.indexOf('class="sl disc"') >= 0);
    ok('sheet: 발행일 라벨', html.indexOf('>' + exp.issueDate + '<') >= 0);
    ok('sheet: 비고 라벨', html.indexOf('>' + exp.memo + '<') >= 0);
    ok('sheet: 특수문자 없는 깨짐 없음', html.indexOf('undefined') < 0 && html.indexOf('{{') < 0);
    if (exp.lang !== 'ko') ok('sheet: 한글 잔여 없음', !hangul(html), (html.match(/[\uAC00-\uD7A3]+/g) || []).slice(0, 5).join(','));
    /* 고객 이름·메모는 그대로 남는다 */
    ok('sheet: 입력값 보존', html.indexOf('Hanjeol Trading') >= 0 && html.indexOf('Bank 000-000-000000') >= 0);
  },

  /* ---------- 5. 2x PNG ---------- */
  checkPng: function(exp){
    var api = API();
    globalThis.__canvas = null;
    el('toast').textContent = '';
    api.exportPNG(sampleInvoice());
    var canvas = globalThis.__canvas;
    ok('PNG: 캔버스 생성', !!canvas);
    if (!canvas) return;
    eq('PNG: 2배 해상도', canvas.width, 1800);
    var texts = canvas._ctx._texts;
    var all = texts.map(function(t){ return t.s; }).join('\n');
    ok('PNG: 문서 종류', all.indexOf(exp.docInvoice) >= 0, exp.docInvoice);
    ok('PNG: 열 이름', all.indexOf(exp.colName) >= 0 && all.indexOf(exp.colQty) >= 0 && all.indexOf(exp.colPrice) >= 0);
    ok('PNG: 공급자/고객', all.indexOf(exp.partySupplier) >= 0 && all.indexOf(exp.partyClient) >= 0);
    ok('PNG: 합계 말표기', all.indexOf(exp.words) >= 0, exp.words);
    ok('PNG: 비고 라벨', all.indexOf(exp.memo) >= 0);
    ok('PNG: 단위 표기', all.indexOf(exp.unit.trim()) >= 0, all.slice(-120));
    ok('PNG: 태그', all.indexOf(exp.tagService) >= 0 && all.indexOf(exp.tagDiscount) >= 0);
    ok('PNG: 정가 합계 라벨', all.indexOf(exp.grossLabel) >= 0, exp.grossLabel);
    ok('PNG: 총 할인 라벨', all.indexOf(exp.discLabel) >= 0, exp.discLabel);
    ok('PNG: 총 할인 금액', all.indexOf('-1,000') >= 0, all.slice(-260));
    if (exp.lang !== 'ko') ok('PNG: 한글 잔여 없음', !hangul(all), (all.match(/[\uAC00-\uD7A3]+/g) || []).slice(0, 5).join(','));
    eq('PNG: 저장 토스트', txt(el('toast')), exp.pngSaved);
    /* 잘림 없음: 모든 글자가 캔버스 안에 들어온다 */
    var W = canvas.width / 2, H = canvas.height / 2;
    var out = [];
    for (var i = 0; i < texts.length; i++){
      var t = texts[i];
      if (t.moved) continue;   /* 도장처럼 회전·이동한 글자는 좌표계가 다르다 */
      var left = t.align === 'right' ? t.x - t.w : (t.align === 'center' ? t.x - t.w / 2 : t.x);
      if (left < 0 || left + t.w > W + 0.5 || t.y < 0 || t.y > H) out.push(t.s + ' @' + Math.round(left) + '+' + t.w);
    }
    ok('PNG: 캔버스 밖으로 나간 글자 없음', out.length === 0, out.slice(0, 5).join(' | '));
  },

  /* ---------- 6. 후원 모달 ---------- */
  checkSupport: function(exp){
    var api = API();
    api.supportSelectTab('kr', true);
    eq('후원 제목', txt(el('supTitle')), exp.supTitle);
    ok('후원 국내 문구', el('supBody').innerHTML.indexOf(exp.supToss) >= 0, el('supBody').innerHTML.slice(0, 120));
    ok('후원 계좌 안내', el('supBody').innerHTML.indexOf(exp.supBank) >= 0);
    eq('후원 탭 이름', txt(el('supTabKr')), exp.supTabKr);
    eq('닫기 aria', el('supClose').getAttribute('aria-label'), exp.supClose);
    api.supportSelectTab('global', true);
    eq('해외 탭 제목', txt(el('supTitle')), exp.supTitleGlobal);
    ok('해외 탭 항목', el('supBody').innerHTML.indexOf('Buy me a coffee') >= 0);
    if (exp.lang !== 'ko'){
      ok('후원 모달 한글 없음', !hangul(el('supTitle').textContent + el('supSub').textContent + el('supNote').textContent + el('supBody').innerHTML),
        el('supTitle').textContent);
    }
  },

  /* ---------- 7. 언어 바꿔도 기능 유지 ---------- */
  checkSwitch: function(){
    var api = API();
    el('fClient').value = 'Switch Co';
    el('itemList').querySelectorAll('[data-f="price"]')[0].value = '50000';
    __fire(el('itemList'), 'input');
    var before = String(el('tGrand').textContent).replace(/[^0-9]/g, '');
    api.setLang('de', true);
    eq('전환 후 언어', api.langState().lang, 'de');
    eq('전환 후 값 유지', el('fClient').value, 'Switch Co');
    eq('전환 후 합계 유지', String(el('tGrand').textContent).replace(/[^0-9]/g, ''), before);
    ok('전환 후 단위', String(el('tGrand').textContent).indexOf('KRW') >= 0, el('tGrand').textContent);
    eq('전환 후 저장', localStorage.getItem('ui_lang'), 'de');
    /* 품목 종류를 서비스로 바꾸면 그 언어의 '무상' 표기가 나온다 */
    var row = el('itemList').querySelectorAll('.item-row')[1];
    var sel = row.querySelector('[data-f="kind"]');
    sel.value = 'service';
    __fire(el('itemList'), 'change', { target: sel });
    eq('전환 후 서비스 단가표기', row.querySelector('[data-f="price"]').placeholder, api.tr('item.freePh'));
    api.setLang('ko', true);
    eq('한국어 복귀', api.langState().lang, 'ko');
    eq('한국어 단위 복귀', String(el('tGrand').textContent).indexOf('원') >= 0 ? 'yes' : 'no', 'yes');
  },

  /* ---------- 8. GeoIP 자동 전환 / 수동 선택 고정 ---------- */
  checkGeo: function(){
    var api = API();
    var seen = [];
    function after(code){
      api.geoSetCountry(code, 'api');
      seen.push(api.langState().lang);
      return api.langState().lang;
    }
    eq('부팅 언어(en 브라우저 + KR IP)', api.langState().lang, 'ko');
    eq('JP → ja', after('JP'), 'ja');
    eq('CN → zh', after('CN'), 'zh');
    eq('TW → zh', after('TW'), 'zh');
    eq('ES → es', after('ES'), 'es');
    eq('MX → es', after('MX'), 'es');
    eq('FR → fr', after('FR'), 'fr');
    eq('BE → fr', after('BE'), 'fr');
    eq('DE → de', after('DE'), 'de');
    eq('AT → de', after('AT'), 'de');
    eq('US → en', after('US'), 'en');
    eq('수동 선택 전에는 저장하지 않음', localStorage.getItem('ui_lang'), null);
    api.setLang('fr', true);
    api.geoSetCountry('KR', 'api');
    eq('수동 선택은 GeoIP가 덮지 않음', api.langState().lang, 'fr');
    eq('수동 선택 localStorage 저장', localStorage.getItem('ui_lang'), 'fr');
    eq('화면 언어도 그대로', el('langSel').value, 'fr');
  }
};
