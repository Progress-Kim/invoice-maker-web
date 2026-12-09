"""정적 검사: 웹 버전 index.html 의 메타데이터·마크업·후원 설정 구조.

    python3 tests/check_static.py
"""
import os
import re
import sys
from html.parser import HTMLParser

HERE = os.path.dirname(os.path.abspath(__file__))
PATH = os.path.join(HERE, '..', 'index.html')
html = open(PATH, encoding='utf-8').read()
script = re.search(r'<script>(.*?)</script>', html, re.S).group(1)

fails = []


def chk(name, cond, detail=''):
    print(('PASS ' if cond else 'FAIL ') + name + ('' if cond else ' :: ' + str(detail)))
    if not cond:
        fails.append(name)


# ---------- 메타데이터 ----------
title = re.search(r'<title>(.*?)</title>', html, re.S)
chk('title 있음', bool(title) and '계산서' in title.group(1), title and title.group(1))
desc = re.search(r'<meta name="description" content="([^"]+)"', html)
chk('meta description 있음', bool(desc) and 60 <= len(desc.group(1)) <= 200, desc and len(desc.group(1)))
for prop in ('og:title', 'og:description', 'og:type', 'og:url', 'og:site_name', 'og:locale'):
    chk('Open Graph %s' % prop, ('property="%s" content="' % prop) in html or
        ('property="%s"' % prop) in html)
chk('og:type=website', 'property="og:type" content="website"' in html)
chk('og:url = 배포 주소', 'progress-kim.github.io/invoice-maker-web/' in html)
chk('twitter:card', 'name="twitter:card"' in html)
chk('canonical', 'rel="canonical"' in html)
chk('canonical = 배포 주소', 'rel="canonical" href="https://progress-kim.github.io/invoice-maker-web/"' in html)
chk('og:title/description/twitter:title/description 있음',
    all(('%s" content="' % k) in html for k in
        ('property="og:title', 'property="og:description', 'name="twitter:title', 'name="twitter:description')))
chk('keywords 에 한·영·일·중 검색어',
    all(k in html for k in ('계산서 발행기', '거래명세서 양식', 'invoice generator', '請求書', '发票')))

# ---------- SEO: robots.txt · sitemap.xml · JSON-LD ----------
robots = os.path.join(HERE, '..', 'robots.txt')
chk('robots.txt 존재', os.path.exists(robots))
if os.path.exists(robots):
    _rb = open(robots, encoding='utf-8').read()
    chk('robots: User-agent: *', 'User-agent: *' in _rb)
    chk('robots: Allow: /', 'Allow: /' in _rb)
    chk('robots: Sitemap 절대주소',
        'Sitemap: https://progress-kim.github.io/invoice-maker-web/sitemap.xml' in _rb)
sm = os.path.join(HERE, '..', 'sitemap.xml')
chk('sitemap.xml 존재', os.path.exists(sm))
if os.path.exists(sm):
    import xml.etree.ElementTree as ET
    _root = ET.parse(sm).getroot()
    _ns = '{http://www.sitemaps.org/schemas/sitemap/0.9}'
    chk('sitemap: urlset', _root.tag == _ns + 'urlset', _root.tag)
    _urls = _root.findall(_ns + 'url')
    chk('sitemap: URL 1개', len(_urls) == 1, len(_urls))
    if _urls:
        _u = _urls[0]
        for tag, want in (('loc', 'https://progress-kim.github.io/invoice-maker-web/'),
                          ('lastmod', '2026-12-10'), ('changefreq', 'weekly'), ('priority', '1.0')):
            _el = _u.find(_ns + tag)
            chk('sitemap: %s' % tag, _el is not None and (_el.text or '').strip() == want,
                _el is not None and _el.text)
_ld = re.search(r'<script[^>]*ld.json[^>]*>(.*?)</script>', html, re.S)
chk('JSON-LD 블록 있음', bool(_ld))
if _ld:
    import json as _json
    try:
        _d = _json.loads(_ld.group(1))
    except Exception as _e:  # noqa: BLE001
        _d = None
        chk('JSON-LD 파싱', False, _e)
    if _d is not None:
        chk('JSON-LD 파싱', True)
        chk('JSON-LD @type=WebApplication', _d.get('@type') == 'WebApplication', _d.get('@type'))
        chk('JSON-LD name/url', bool(_d.get('name')) and _d.get('url') == 'https://progress-kim.github.io/invoice-maker-web/',
            (_d.get('name'), _d.get('url')))
        chk('JSON-LD applicationCategory', _d.get('applicationCategory') == 'BusinessApplication',
            _d.get('applicationCategory'))
        chk('JSON-LD operatingSystem', _d.get('operatingSystem') == 'Any', _d.get('operatingSystem'))
        chk('JSON-LD inLanguage 7개', _d.get('inLanguage') == ['ko', 'en', 'ja', 'zh', 'es', 'fr', 'de'],
            _d.get('inLanguage'))
        _off = _d.get('offers') or {}
        chk('JSON-LD offers 무료', _off.get('@type') == 'Offer' and str(_off.get('price')) == '0'
            and _off.get('priceCurrency') == 'KRW', _off)
chk('파비콘 data URI (🧾)', 'rel="icon"' in html and 'data:image/svg+xml' in html and '%F0%9F%A7%BE' in html)
chk('viewport-fit=cover', 'viewport-fit=cover' in html)
chk('lang="ko"', '<html lang="ko"' in html)
chk('theme-color 라이트/다크', html.count('name="theme-color"') == 2, html.count('name="theme-color"'))

# ---------- 후원 UI ----------
chk('헤더 후원 버튼', 'id="btnSupport"' in html and '☕' in html)
chk('후원 모달 컨테이너', 'id="supportModal"' in html)
chk('국내/해외 탭 버튼', 'data-sup-tab="kr"' in html and 'data-sup-tab="global"' in html)
chk('모달 배지', 'id="supBadge"' in html)
chk('모달 본문', 'id="supBody"' in html)
chk('푸터 후원 링크', 'data-open-support' in html and '개발자 후원하기' in html)
chk('푸터 문구', all(s in html for s in ('무료 온라인 계산서 발행기', '브라우저에만 저장되며 서버로 전송되지 않습니다')))
chk('role=dialog / aria-modal', 'role="dialog"' in html and 'aria-modal="true"' in html)
chk('role=tablist / tab', 'role="tablist"' in html and 'role="tab"' in html)
chk('aria-selected 사용', 'aria-selected' in html)

# ---------- SUPPORT_CONFIG ----------
m = re.search(r'var SUPPORT_CONFIG = \{(.*?)\n\};', script, re.S)
chk('SUPPORT_CONFIG 존재', bool(m))
if m:
    block = m.group(1)
    for key in ('tossUrl', 'kakaoUrl', 'bankName', 'accountNumber', 'accountHolder',
                'buyMeACoffeeUrl', 'kofiUrl', 'paypalUrl'):
        chk('SUPPORT_CONFIG.%s' % key, ("%s:" % key) in block)
    chk('비어 있는 값은 7개 (BMC 링크만 채움)', len(re.findall(r":\s*''", block)) == 7,
        re.findall(r"(\w+):\s*'([^']*)'", block))
    chk('배포본 BMC 링크', "buyMeACoffeeUrl: 'https://buymeacoffee.com/SB74'" in block,
        re.findall(r"buyMeACoffeeUrl:\s*'([^']*)'", block))
    chk('SUPPORT_CONFIG.banks 배열', bool(re.search(r'banks:\s*\[', block)))
    for bank, acc in (('토스뱅크', '1001-8520-7715'), ('카카오뱅크', '7777-02-7043424')):
        chk('계좌 %s %s' % (bank, acc), bank in block and acc in block)
    chk('두 계좌 모두 예금주 김승빈', block.count("accountHolder: '김승빈'") == 2, block)
chk('SUPPORT_CONFIG 주석 안내', 'toss.me' in script and 'buymeacoffee' in script.lower())

# ---------- GeoIP ----------
chk('api.country.is 사용', 'https://api.country.is/' in script)
chk('ipapi.co 폴백', 'https://ipapi.co/country/' in script)
chk('2.5초 타임아웃 상수', re.search(r'GEO_TIMEOUT_MS = 2500', script))
chk('AbortController 사용', 'AbortController' in script)
chk('sessionStorage.geo_country 캐시', "GEO_KEY = 'geo_country'" in script and 'sessionStorage' in script)
chk('navigator.language 폴백', '/^ko\\b/i.test(' in script)
chk('KR → kr 탭', "=== 'KR' ? 'kr' : 'global'" in script)
chk('국내 배지 문구', '한국 접속 감지 · 국내 후원 추천' in script)
chk('해외 배지 문구', '해외 접속 감지 · Global Support' in script)
chk('준비 중 상태 (국내)', '링크 준비 중' in script)
chk('준비 중 상태 (해외)', 'Coming soon' in script)
chk('빈 href="#" 앵커 없음', not re.search(r'<a\\b[^>]*href="#"', html) and "href='#'" not in html)
chk('링크는 http(s)만', "if (!/^https?:\\/\\//i.test(u))" in script or "return /^https?:\\/\\//i.test(u)" in script or '^https?:\\\\/\\\\/' in script)
chk('target=_blank + rel', 'target="_blank"' in script and 'rel="noopener noreferrer"' in script)
chk('계좌 복사 토스트 문구', '계좌번호를 복사했어요' in script)
chk('계좌 여러 개 렌더', 'function supportBankRowHTML' in script and 'supportBanks' in script)
chk('은행별 복사 data 속성', 'data-copy=' in script and 'data-bank-name=' in script)
chk('clipboard.writeText + textarea 폴백', 'clipboard.writeText' in script and 'createElement(\'textarea\')' in script)

# ---------- 계정 · 클라우드 동기화 (선택 로그인) ----------
chk('헤더 계정 버튼', 'id="authBtn"' in html and 'class="auth-btn"' in html)
chk('헤더 계정 버튼 → authModal', 'aria-controls="authModal"' in html)
chk('계정 모달 컨테이너', 'id="authModal"' in html and 'id="authClose"' in html)
chk('계정 모달 role=dialog', html.count('role="dialog"') >= 2 and html.count('aria-modal="true"') >= 2)
chk('게스트 안내 문구', '로그인 없이도 브라우저에 저장되어 바로 쓸 수 있어요' in html)
chk('Google 로그인 버튼', 'id="btnGoogle"' in html and 'auth.google' in script)
chk('이메일 로그인 폼', all(('id="%s"' % i) in html for i in ('authEmail', 'authPassword', 'authForm', 'btnEmailAuth')))
chk('로그인/회원가입 전환', 'id="btnAuthMode"' in html and 'authState.mode' in script)
chk('인라인 오류 영역', 'id="authError"' in html and 'role="alert"' in html)
chk('로그인 후 패널', all(('id="%s"' % i) in html for i in ('authSignedIn', 'authNameLabel', 'authMailLabel', 'authSync', 'btnSyncNow', 'btnSignOut')))
chk('동기화 배지 id', 'id="authBadge"' in html)
chk('준비 중 안내 블록', 'id="authNotice"' in html and 'auth.setupTitle' in html)
chk('오프라인 안내 블록', 'id="authOffline"' in html and 'auth.offlineTitle' in html)
_m = re.search(r'var FIREBASE_CONFIG = \{(.*?)\n\};', script, re.S)
chk('FIREBASE_CONFIG 존재', bool(_m))
if _m:
    _fbblock = _m.group(1)
    for key in ('apiKey', 'authDomain', 'projectId', 'storageBucket', 'messagingSenderId', 'appId'):
        chk('FIREBASE_CONFIG.%s' % key, ('%s:' % key) in _fbblock)
    chk('배포본 projectId = invoice-maker-web-8af43',
        "projectId: 'invoice-maker-web-8af43'" in _fbblock, re.findall(r"projectId:\s*'([^']*)'", _fbblock))
    chk('배포본 authDomain', "authDomain: 'invoice-maker-web-8af43.firebaseapp.com'" in _fbblock,
        re.findall(r"authDomain:\s*'([^']*)'", _fbblock))
    chk('배포본 Firebase 6개 값 모두 채움', not re.search(r":\s*''", _fbblock),
        re.findall(r"(\w+):\s*'([^']*)'", _fbblock))
    chk('배포본 apiKey 형식', bool(re.search(r"apiKey: 'AIza[0-9A-Za-z_-]{20,}'", _fbblock)),
        re.findall(r"apiKey:\s*'([^']*)'", _fbblock))
chk('설정 안내 주석', 'console.firebase.google.com' in script and 'firestore.rules' in script)
chk('SDK 동적 로딩(태그 없이)', 'createElement(\'script\')' in script and 'firebase-app-compat.js' in script)
chk('SDK 버전 고정', "FIREBASE_SDK_VERSION = '10.14.1'" in script and 'gstatic.com/firebasejs/' in script)
chk('SDK 3종 목록', all(f in script for f in ('firebase-app-compat.js', 'firebase-auth-compat.js', 'firebase-firestore-compat.js')))
chk('apiKey 없으면 SDK 미로딩', 'function firebaseConfigured' in script and "if (!authState.configured)" in script)
chk('Firestore 경로 users/{uid}/app/state',
    "CLOUD_COLLECTION = 'users'" in script and "CLOUD_SUB = 'app'" in script and "CLOUD_DOC = 'state'" in script)
chk('merge: updatedAt 최신 우선', 'function invStamp' in script and 'inv.updatedAt || inv.savedAt || inv.createdAt' in script)
chk('merge: 즐겨찾기 중복 제거', 'function mergeFavs' in script and 'favKey(item)' in script)
chk('merge: 내 정보 클라우드 우선', 'function mergeProfile' in script and '클라우드 우선' in script)
chk('merge: 삭제 표시(tombstone)', "DEL_KEY = 'deleted_invoices'" in script and 'function markDeleted' in script)
chk('디바운스 600ms', 'CLOUD_DEBOUNCE_MS = 600' in script and 'function queueCloudSync' in script)
chk('저장·수납·삭제·즐겨찾기·내 정보에서 동기화', script.count('queueCloudSync();') >= 5, script.count('queueCloudSync();'))
chk('로그아웃 시 클라우드 쓰기 중단', 'function isSignedIn' in script and "if (!isSignedIn() || !authState.db) return false;" in script)
chk('팝업 차단 → redirect 대체', 'signInWithRedirect' in script and "'auth/popup-blocked'" in script)
chk('오류 코드 → 문구 표', 'AUTH_ERR_KEY' in script and "'auth/wrong-password'" in script)
chk('아이콘 전용(<=430px)', '.auth-btn .auth-btn-t{display:none;}' in html)
chk('헤더 버튼 컴팩트', '.auth-btn{' in html and 'flex:0 0 auto' in html)
chk('동기화 표시 점', '.auth-btn.is-signed::after' in html)
f_rules = os.path.join(HERE, '..', 'firestore.rules')
chk('firestore.rules 존재', os.path.exists(f_rules))
if os.path.exists(f_rules):
    _rules = open(f_rules, encoding='utf-8').read()
    chk('rules: v2', "rules_version = '2';" in _rules)
    chk('rules: users/{userId}/app/{docId}', 'match /users/{userId}/app/{docId}' in _rules)
    chk('rules: 본인만 읽기/쓰기', 'request.auth != null && request.auth.uid == userId' in _rules)
    chk('rules: 기본 거부', 'allow read, write: if false;' in _rules)
chk('README Firebase 안내', 'FIREBASE_CONFIG' in open(os.path.join(HERE, '..', 'README.md'), encoding='utf-8').read())

# ---------- 기존 기능 보존 ----------
chk('기존 탭 3개', all(('data-tab="%s"' % t) in html for t in ('create', 'history', 'supplier')))
chk('블록 01~06', re.findall(r'<span class="block-no">(\d+)</span>', html)[:6] == ['01', '02', '03', '04', '05', '06'])
chk('환율 입력칸 동적 생성(USD·CNY 기존 id 유지)',
    all(k in script for k in ("'fxUsdKrw'", "'fxRmbKrw'", "'fxUsdRmb'")) and 'function fxRateRowHTML' in script)
chk('보드 칸마다 통화 선택·빼기', 'function fxCellHTML' in script and 'function fxChangeSlotCur' in script
    and 'data-act="fxdrop"' in script and "'cur.pickAria'" in script)
chk('보드 통화 목록 저장(자유 선택)', 'function fxNormBoard' in script and 'board: fx.board.slice()' in script
    and 'function fxRenderBoard' in script)
chk('마지막 한 칸은 남김', "if (fx.board.length <= 1) return false" in script)
chk('역산 버튼', 'id="btnReverse"' in html and 'id="btnApplyFx"' in html)
chk('품목 즐겨찾기', 'id="btnFavs"' in html and 'id="favPanel"' in html)
chk('도장 SVG 필터', 'feTurbulence' in html)
chk('PNG 저장', 'id="btnPng"' in html and 'function exportPNG' in script)
chk('저장 키 유지', all(k in script for k in ("'supplier_profile'", "'inv_'", "'inv_seq_'", "'fav_items'", "'fx_rates'")))
chk('alert/confirm/prompt 없음', not re.search(r'\b(alert|confirm|prompt)\s*\(', script),
    re.findall(r'\b(alert|confirm|prompt)\s*\(', script)[:3])
chk('외부 script 없음', '<script src' not in html)
chk('다크모드 미디어쿼리', html.count('prefers-color-scheme: dark') >= 3, html.count('prefers-color-scheme: dark'))
chk('safe-area 지원', 'env(safe-area-inset-bottom)' in html and 'env(safe-area-inset-top)' in html)
chk('min-width:0 사용', html.count('min-width:0') > 20, html.count('min-width:0'))
chk('Pretendard / JetBrains Mono', "'Pretendard'" in html and "'JetBrains Mono'" in html)
chk('tabular-nums', 'tabular-nums' in html)
chk('임시 표식 없음', not re.search(r'TODO|FIXME|placeholder_token', html))

# ---------- 다국어 (ko · en · ja · zh · es · fr · de) ----------
chk('LANGS 7개', bool(re.search(r"var LANGS = \['ko', 'en', 'ja', 'zh', 'es', 'fr', 'de'\]", script)))
chk('LANG_KEY = ui_lang', "LANG_KEY = 'ui_lang'" in script)
chk('언어 선택기', 'id="langSel"' in html and all(('value="%s"' % l) in html for l in ('ko', 'en', 'ja', 'zh', 'es', 'fr', 'de')))
chk('언어 선택기 컴팩트', '.lang-sel{' in html and 'flex:0 0 auto' in html)
chk('헤드라인 줄바꿈 방지', '.brand h1{' in html and 'text-overflow:ellipsis' in html)
chk('data-i18n 표식', html.count('data-i18n=') >= 40, html.count('data-i18n='))
chk('GeoIP 국가→언어 표', 'LANG_BY_COUNTRY' in script and "MX: 'es'" in script and "CH: 'de'" in script)
chk('브라우저 언어 판별', 'function langFromBrowser' in script and 'LANG_BY_BROWSER' in script)
_names = ['ko', 'en', 'ja', 'zh', 'es', 'fr', 'de']
chk('I18N 7개 언어', all(re.search(r'\n%s: \{' % n, script) for n in _names),
    [n for n in _names if not re.search(r'\n%s: \{' % n, script)])
_ko = re.search(r'\nko: \{(.*?)\n\},', script, re.S)
chk('ko 사전 블록', bool(_ko))
if _ko:
    _keys = set(re.findall(r"'([A-Za-z0-9_.]+)':", _ko.group(1)))
    _used = set(re.findall(r'data-i18n="([A-Za-z0-9_.]+)"', html))
    _used |= set(re.findall(r'data-i18n-ph="([A-Za-z0-9_.]+)"', html))
    _used |= set(re.findall(r'data-i18n-aria="([A-Za-z0-9_.]+)"', html))
    _used |= set(re.findall(r"tr\('([A-Za-z0-9_.]+)'", script))
    _used = {k for k in _used if not k.endswith('.')}
    _missing = sorted(k for k in _used if k not in _keys)
    chk('쓰는 i18n 키가 모두 사전에 있음', not _missing, _missing[:8])
    chk('키 수 200개 이상', len(_keys) >= 200, len(_keys))
chk('언어별 제목 변경', "document.title = tr('app.docTitle')" in script)
chk('계산서 HTML 번역', "tr('sheet.colName')" in script and "tr('sheet.colAmount')" in script)
chk('PNG 라벨 번역', "var heads = [tr('sheet.colName')" in script)
chk('PNG 다국어 폰트', "'Hiragino Sans'" in script and "'Microsoft YaHei'" in script)
chk('GeoIP 언어 자동 전환', "setLang(nextLang, false, false)" in script)
chk('수동 선택 고정', 'if (!langState.manual' in script and "lsRawSet(LANG_KEY, code)" in script)

# ---------- id 중복 · $() 참조 ----------
ids = re.findall(r'\sid="([^"]+)"', html)
dups = sorted({i for i in ids if ids.count(i) > 1})
chk('중복 id 없음', not dups, dups)
refs = set(re.findall(r"\$\('([A-Za-z0-9_\-]+)'\)", script))
missing = sorted(r for r in refs if ('id="%s"' % r) not in html)
chk('$() 로 찾는 id 모두 존재', not missing, missing)


# ---------- 태그 균형 · 파싱 ----------
for tag in ('section', 'div', 'span', 'label', 'button', 'select', 'p', 'header', 'footer', 'main'):
    opens = len(re.findall(r'<%s[\s>]' % tag, html))
    closes = len(re.findall(r'</%s>' % tag, html))
    chk('태그 균형 <%s>' % tag, opens == closes, (opens, closes))

VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param',
        'source', 'track', 'wbr', 'path', 'circle', 'rect', 'line', 'polyline', 'polygon',
        'stop', 'use', 'ellipse', 'text'}


class Balance(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack = []
        self.errors = []

    def handle_starttag(self, tag, attrs):
        if tag not in VOID:
            self.stack.append(tag)

    def handle_startendtag(self, tag, attrs):
        pass

    def handle_endtag(self, tag):
        if tag in VOID:
            return
        if not self.stack:
            self.errors.append('unexpected </%s>' % tag)
            return
        if self.stack[-1] == tag:
            self.stack.pop()
        elif tag in self.stack:
            while self.stack and self.stack[-1] != tag:
                self.errors.append('unclosed <%s> before </%s>' % (self.stack.pop(), tag))
            if self.stack:
                self.stack.pop()
        else:
            self.errors.append('stray </%s>' % tag)


b = Balance()
b.feed(html)
chk('HTML 파서 오류 없음', not b.errors, b.errors[:5])
chk('미닫힘 태그 없음', not b.stack or b.stack == ['html'], b.stack[:8])

# ---------- CSS 중괄호 균형 ----------
css = re.search(r'<style>(.*?)</style>', html, re.S).group(1)
chk('CSS 중괄호 균형', css.count('{') == css.count('}'), (css.count('{'), css.count('}')))

print()
print('RESULT:', 'ALL PASS' if not fails else ('FAILS: ' + ', '.join(fails)))
sys.exit(0 if not fails else 1)
