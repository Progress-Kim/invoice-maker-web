"""후원 모달 · GeoIP 국가 감지 테스트 (QuickJS + DOM 스텁).

    python3 tests/run_support.py

시나리오마다 새 QuickJS 컨텍스트를 만들어 index.html의 스크립트를 그대로 실행하고,
fetch / AbortController / navigator 를 대역으로 갈아 끼운 뒤 결과를 확인한다.
헤더에 계정 버튼(#authBtn)이 붙은 뒤에도 후원 모달과 서로 섞이지 않는지도 본다.
"""
import json, os, re, sys
import quickjs

from guestmode import force_guest

HERE = os.path.dirname(os.path.abspath(__file__))
HTML_PATH = os.path.join(HERE, '..', 'index.html')
STUB = open(os.path.join(HERE, 'domstub.js'), encoding='utf-8').read()
PRELUDE = open(os.path.join(HERE, 'prelude.js'), encoding='utf-8').read()
SUPPORT = open(os.path.join(HERE, 'support.js'), encoding='utf-8').read()

KR_BADGE = '🇰🇷 한국 접속 감지 · 국내 후원 추천'
GL_BADGE = '🌍 해외 접속 감지 · Global Support'

API_KR = {'body': '{"ip":"1.1.1.1","country":"KR","country_name":"South Korea"}'}
API_US = {'body': '{"ip":"8.8.8.8","country":"US","country_name":"United States"}'}


def drain(ctx):
    while True:
        try:
            if not ctx.execute_pending_job():
                break
        except Exception:
            break


class Case:
    def __init__(self, plan=(), lang='ko-KR', cache=None, no_fetch=False):
        html = open(HTML_PATH, encoding='utf-8').read()
        m = re.search(r'<body([^>]*)>(.*)</body>', html, re.S)
        body_attrs, body_html = m.group(1).strip(), m.group(2)
        self.script = re.search(r'<script>(.*?)</script>', html, re.S).group(1)

        ctx = self.ctx = quickjs.Context()
        ctx.eval(STUB)
        # 화면 언어는 한국어로 고정 (이 스위트는 후원 모달의 한국어 문구를 검사한다)
        ctx.eval('localStorage.setItem("ui_lang", "ko");')
        ctx.eval(PRELUDE)
        ctx.eval(SUPPORT)
        ctx.eval('setLanguage(%s);' % json.dumps(lang))
        ctx.eval('setFetchPlan(%s);' % json.dumps(plan))
        if cache:
            ctx.eval('sessionStorage.setItem("geo_country", %s);' % json.dumps(cache))
        if no_fetch:
            ctx.eval('globalThis.fetch = undefined;')
        ctx.eval('__load(%s, %s);' % (json.dumps(body_attrs), json.dumps(body_html, ensure_ascii=False)))
        ctx.eval('globalThis.__invoiceTest = {};')
        ctx.eval(self.script)
        force_guest(ctx)   # 이 스위트는 로그인 없는 게스트 모드를 검사한다
        ctx.eval('__S.capture();')  # 배포본 SUPPORT_CONFIG 스냅숏

    def ev(self, js):
        return self.ctx.eval(js)

    def step(self, js):
        self.ev(js)
        drain(self.ctx)

    def result(self):
        return json.loads(self.ev(
            'JSON.stringify({total:__result.length,'
            'pass:__result.filter(function(r){return r.pass;}).length,'
            'fails:__result.filter(function(r){return !r.pass;})})'))


def run_simple(name, plan, lang, expect, cache=None, no_fetch=False, extra_steps=False):
    fails = []
    total = passed = 0
    try:
        c = Case(plan=plan, lang=lang, cache=cache, no_fetch=no_fetch)
    except Exception as e:
        return ['[%s] LOAD ERROR: %s' % (name, e)], 0, 0

    pre_country = 'KR' if cache else ''
    pre_badge = KR_BADGE if cache else '🌐 접속 국가 확인 중…'
    c.ev('__S.before(%s);' % json.dumps({'country': pre_country, 'badge': pre_badge}, ensure_ascii=False))
    c.step('')  # 마이크로태스크 비우기 (감지 완료)
    c.ev('__S.detect(%s);' % json.dumps(expect, ensure_ascii=False))
    c.step('__S.modal(%s);' % json.dumps({'tab': expect['tab'], 'badge': expect['badge']}, ensure_ascii=False))

    if extra_steps:
        c.step('__S.emptyKr();')
        c.step('__S.emptyGlobal();')
        c.step('__S.filledKr();')
        c.step('__S.filledGlobal();')
        c.step('__S.unsafe();')
        c.step('__S.legacyKr();')
        c.step('__S.copyLegacy();')
        c.step('__S.copyLegacyAfter();')
        c.step('__S.copyNoNameAfter();')
        c.step('__S.shippedKr();')
        c.step('__S.shippedGlobal();')
        c.step('__S.copyFirst();')
        c.step('__S.copyFirstAfter();')
        c.step('__S.copySecond();')
        c.step('__S.copySecondAfter();')
        c.step('__S.copyEmpty();')
        c.step('__S.lateRegion();')

    res = c.result()
    total += res['total']
    passed += res['pass']
    for f in res['fails']:
        fails.append('[%s] %s | %s' % (name, f['name'], f['detail']))
    print('  %-26s %3d/%3d' % (name, res['pass'], res['total']))
    return fails, total, passed


def run_timeout():
    name = '타임아웃 → 언어 폴백'
    fails = []
    try:
        c = Case(plan=[{'hang': True}, {'hang': True}], lang='ko-KR')
    except Exception as e:
        return ['[%s] LOAD ERROR: %s' % (name, e)], 0, 0

    c.ev('__S.before(%s);' % json.dumps({'country': '', 'badge': '🌐 접속 국가 확인 중…'}, ensure_ascii=False))
    c.step('__S.timeoutBefore();')
    c.step('__S.fireTimeout();')
    c.ev('__S.timeoutMid();')
    c.step('__S.fireTimeout();')
    c.ev('__S.detect(%s);' % json.dumps(dict(
        country='KR', region='kr', tab='kr', cache='KR', badge=KR_BADGE, fetchCalls=2), ensure_ascii=False))

    res = c.result()
    for f in res['fails']:
        fails.append('[%s] %s | %s' % (name, f['name'], f['detail']))
    print('  %-26s %3d/%3d' % (name, res['pass'], res['total']))
    return fails, res['total'], res['pass']


def main():
    total = passed = 0
    fails = []

    print('GeoIP 국가 감지 → 기본 탭')
    cases = [
        ('한국 IP (api.country.is)', [API_KR], 'en-US',
         dict(country='KR', region='kr', tab='kr', cache='KR', badge=KR_BADGE, fetchCalls=1), None, False),
        ('미국 IP (api.country.is)', [API_US], 'ko-KR',
         dict(country='US', region='global', tab='global', cache='US', badge=GL_BADGE, fetchCalls=1), None, False),
        ('1차 실패 → ipapi 성공', [{'reject': True}, {'body': 'US\n'}], 'ko-KR',
         dict(country='US', region='global', tab='global', cache='US', badge=GL_BADGE, fetchCalls=2), None, False),
        ('API 실패 + ko-KR 언어', [{'reject': True}, {'reject': True}], 'ko-KR',
         dict(country='KR', region='kr', tab='kr', cache='KR', badge=KR_BADGE, fetchCalls=2), None, False),
        ('API 실패 + en-US 언어', [{'reject': True}, {'reject': True}], 'en-US',
         dict(country='GLOBAL', region='global', tab='global', cache='GLOBAL', badge=GL_BADGE, fetchCalls=2), None, False),
        ('fetch 자체가 없음 + ko-KR', [], 'ko-KR',
         dict(country='KR', region='kr', tab='kr', cache='KR', badge=KR_BADGE, fetchCalls=0), None, True),
        ('sessionStorage 캐시 재사용', [], 'en-US',
         dict(country='KR', region='kr', tab='kr', cache='KR', badge=KR_BADGE, fetchCalls=0), 'KR', False),
    ]
    for i, (name, plan, lang, expect, cache, no_fetch) in enumerate(cases):
        f, t, p = run_simple(name, plan, lang, expect, cache=cache, no_fetch=no_fetch,
                             extra_steps=(i == 0))
        fails += f
        total += t
        passed += p

    f, t, p = run_timeout()
    fails += f
    total += t
    passed += p

    print()
    print('TOTAL %d  PASS %d  FAIL %d' % (total, passed, total - passed))
    for f in fails:
        print('  FAIL:', f)
    return 0 if passed == total else 2


if __name__ == '__main__':
    sys.exit(main())
