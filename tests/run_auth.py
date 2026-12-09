"""선택 로그인(Google · 이메일) · 클라우드 동기화 테스트 (QuickJS + DOM 스텁 + Firebase 대역).

    python3 tests/run_auth.py

확인하는 것
  · 배포본 FIREBASE_CONFIG(실제 프로젝트 invoice-maker-web-8af43)가 그대로 반영되어
    SDK 3종을 지연 로딩하고 Google·이메일 로그인이 활성화되는지
  · FIREBASE_CONFIG 를 비우면(테스트에서 덮어씀): 게스트(localStorage) 모드로
    100% 동작, SDK 미호출
  · 설정은 있는데 SDK 를 못 받을 때(오프라인): 게스트 모드 유지 + "게스트 저장 모드" 안내
  · SDK 3종 지연 로딩 순서 · initializeApp · onAuthStateChanged
  · Google 로그인(팝업) · 팝업 차단 시 redirect 대체 · 사용자가 닫으면 조용히
  · 이메일 로그인/회원가입 · 입력 검증 · 오류 코드별 안내 문구
  · 게스트 → 클라우드 merge (계산서 합집합 · updatedAt 최신 우선 · 즐겨찾기 중복 제거 · 내 정보)
  · 삭제 표시(deleted)로 옛 사본 되살아남 방지
  · 600ms 디바운스로 한 번만 쓰기 · 로그아웃 후 로컬 유지 + 클라우드 쓰기 중단
  · 7개 국어 계정 모달 문구
"""
import json, os, re, sys
import quickjs

from guestmode import force_guest

HERE = os.path.dirname(os.path.abspath(__file__))
HTML_PATH = os.path.join(HERE, '..', 'index.html')
STUB = open(os.path.join(HERE, 'domstub.js'), encoding='utf-8').read()
PRELUDE = open(os.path.join(HERE, 'prelude.js'), encoding='utf-8').read()
MOCK = open(os.path.join(HERE, 'firebase_mock.js'), encoding='utf-8').read()
AUTH = open(os.path.join(HERE, 'auth.js'), encoding='utf-8').read()

CONFIG = {'apiKey': 'AIza-test', 'authDomain': 'demo.firebaseapp.com', 'projectId': 'demo',
          'storageBucket': 'demo.appspot.com', 'messagingSenderId': '1234567890',
          'appId': '1:1234567890:web:test'}

LOCAL_INVOICE_A = {
    'id': 'iA', 'number': '2026-12-01-001', 'type': 'statement', 'vatMode': 'exclusive',
    'issueDate': '2026-12-01', 'dueDate': '2026-12-31', 'clientName': 'A상사',
    'items': [{'name': 'A품목', 'spec': 'EA', 'qty': 1, 'price': 1000, 'amount': 1000}],
    'supplyTotal': 1000, 'vatTotal': 100, 'grandTotal': 1000, 'status': 'unpaid',
    'createdAt': '2026-12-01T00:00:00.000Z', 'updatedAt': '2026-12-01T00:00:00.000Z'
}
LOCAL_INVOICE_B = {
    'id': 'iB', 'number': '2026-12-02-001', 'type': 'invoice', 'vatMode': 'exclusive',
    'issueDate': '2026-12-02', 'dueDate': '2027-01-01', 'clientName': 'B상사',
    'items': [{'name': 'B품목', 'spec': 'EA', 'qty': 1, 'price': 2000, 'amount': 2000}],
    'supplyTotal': 2000, 'vatTotal': 200, 'grandTotal': 2000, 'status': 'paid',
    'createdAt': '2026-12-02T00:00:00.000Z', 'updatedAt': '2026-12-02T00:00:00.000Z'
}
LOCAL_PROFILE = {'name': '로컬상사', 'bizNo': '', 'ceo': '', 'address': '', 'phone': '010-0000-0000', 'bank': ''}
LOCAL_FAVS = [{'name': '로컬품목', 'spec': '', 'qty': 1, 'price': 100, 'cur': 'KRW', 'fx': 0, 'kind': 'normal'}]

CLOUD_STATE = {
    'supplier_profile': {'name': '클라우드상사', 'bizNo': '222-22-22222', 'ceo': '', 'address': '', 'phone': '', 'bank': ''},
    'fav_items': [
        {'name': '로컬품목', 'spec': '', 'qty': 2, 'price': 999, 'cur': 'KRW', 'fx': 0, 'kind': 'normal'},
        {'name': '클라우드품목', 'spec': 'EA', 'qty': 1, 'price': 500, 'cur': 'KRW', 'fx': 0, 'kind': 'normal'}
    ],
    'invoices': {
        'iA': dict(LOCAL_INVOICE_A, grandTotal=1500, updatedAt='2026-12-05T00:00:00.000Z'),
        'iC': {'id': 'iC', 'number': '2026-12-03-001', 'type': 'statement', 'vatMode': 'exclusive',
               'issueDate': '2026-12-03', 'dueDate': '2027-01-02', 'clientName': 'C상사',
               'items': [{'name': 'C품목', 'spec': 'EA', 'qty': 1, 'price': 3000, 'amount': 3000}],
               'supplyTotal': 3000, 'vatTotal': 300, 'grandTotal': 3000, 'status': 'unpaid',
               'createdAt': '2026-12-03T00:00:00.000Z', 'updatedAt': '2026-12-03T00:00:00.000Z'}
    },
    'deleted': {},
    'updatedAt': '2026-12-05T00:00:00.000Z'
}


def drain(ctx):
    while True:
        try:
            if not ctx.execute_pending_job():
                break
        except Exception:
            break


class Case:
    """firebase: SDK 대역 설치 · config: 설정 덮어쓰기(None 이면 게스트 모드)
       shipped: True 면 배포본 index.html 의 FIREBASE_CONFIG 를 그대로 쓴다."""

    def __init__(self, firebase=False, config=None, seed=None, cloud=None, lang='ko', shipped=False):
        html = open(HTML_PATH, encoding='utf-8').read()
        m = re.search(r'<body([^>]*)>(.*)</body>', html, re.S)
        body_attrs, body_html = m.group(1).strip(), m.group(2)
        self.script = re.search(r'<script>(.*?)</script>', html, re.S).group(1)

        ctx = self.ctx = quickjs.Context()
        ctx.eval(STUB)
        ctx.eval(PRELUDE)
        ctx.eval(MOCK)
        ctx.eval('localStorage.setItem(%s, %s);' % (json.dumps('ui_lang'), json.dumps(lang)))
        for k, v in (seed or {}).items():
            ctx.eval('localStorage.setItem(%s, %s);' % (json.dumps(k), json.dumps(json.dumps(v, ensure_ascii=False))))
        if firebase:
            ctx.eval('__fbInstall();')
        if cloud is not None:
            ctx.eval('__fb.docs[%s] = %s;' % (json.dumps('users/u1/app/state'),
                                             json.dumps(cloud, ensure_ascii=False)))
        ctx.eval('__load(%s, %s);' % (json.dumps(body_attrs), json.dumps(body_html, ensure_ascii=False)))
        ctx.eval('globalThis.__invoiceTest = {};')
        ctx.eval(self.script)
        ctx.eval(AUTH)
        if shipped:
            # 배포본 설정을 그대로 두고 부딪본다 (설정 있음 경로)
            pass
        elif config is None:
            # 설정이 비어 있는 게스트 모드 (배포본에는 실제 값이 들어 있음)
            force_guest(ctx)
        else:
            ctx.eval('__invoiceTest.api.setFirebaseConfig(%s);' % json.dumps(config, ensure_ascii=False))
            if not json.loads(ctx.eval('JSON.stringify(__invoiceTest.api.firebaseConfigured())')):
                ctx.eval('__invoiceTest.api.authBoot();')
        drain(ctx)

    def step(self, js):
        self.ctx.eval(js)
        drain(self.ctx)

    def result(self):
        return json.loads(self.ev(
            'JSON.stringify({total:__result.length,'
            'pass:__result.filter(function(r){return r.pass;}).length,'
            'fails:__result.filter(function(r){return !r.pass;})})'))

    def ev(self, js):
        return self.ctx.eval(js)


def run(name, build, steps):
    try:
        c = build()
    except Exception as e:
        return ['[%s] LOAD ERROR: %s' % (name, e)], 0, 0
    try:
        for js in steps:
            c.step(js)
        res = c.result()
    except Exception as e:
        return ['[%s] STEP ERROR: %s' % (name, e)], 0, 0
    fails = ['[%s] %s | %s' % (name, f['name'], f['detail']) for f in res['fails']]
    print('  %-30s %3d/%3d' % (name, res['pass'], res['total']))
    return fails, res['total'], res['pass']


def main():
    total = passed = 0
    fails = []

    print('게스트 모드 (FIREBASE_CONFIG 비어 있음)')
    f, t, p = run('설정 없이 부팅 · 계정 모달 · 발행', lambda: Case(),
                  ['__A.guestBoot();', '__A.guestModal();', '__A.guestInvoice();'])
    fails += f; total += t; passed += p

    print('SDK 로딩 실패 (오프라인) / 성공')
    f, t, p = run('오프라인 → 게스트 유지', lambda: Case(), ['__A.offlineInit();', '__A.offlineDone();'])
    fails += f; total += t; passed += p
    f, t, p = run('SDK 3종 지연 로딩 · 준비', lambda: Case(),
                  ['__A.sdkSequence();', '__A.readyUi();'])
    fails += f; total += t; passed += p

    print('Google 로그인')
    f, t, p = run('팝업 로그인 → 첫 동기화', lambda: Case(firebase=True),
                  ['__A.sdkSequence();', '__A.readyUi();', '__A.googleSignIn();', '__A.afterGoogle();',
                   '__A.syncNowClick();', '__A.syncNowCheck();'])
    fails += f; total += t; passed += p

    print('merge 규칙 (순수 함수)')
    f, t, p = run('합집합 · 충돌 · 즐겨찾기 · 내 정보', lambda: Case(),
                  ['__A.mergeRules();', '__A.conflictRules();', '__A.tombstoneRules();'])
    fails += f; total += t; passed += p

    print('로그인 시 게스트 → 클라우드 / 디바운스 / 로그아웃')
    seed = {
        'inv_iA': LOCAL_INVOICE_A,
        'inv_iB': LOCAL_INVOICE_B,
        'fav_items': LOCAL_FAVS,
        'supplier_profile': LOCAL_PROFILE,
    }
    f, t, p = run('합치기 → 600ms → 삭제 → 로그아웃', lambda: Case(firebase=True, seed=seed, cloud=CLOUD_STATE), [
        '__A.mergeOnLogin();', '__A.mergeAfterLogin();',
        '__A.debounceStart();', '__A.debounceSecond();',
        '__A.debounceFlush();', '__A.debounceCheck();',
        '__A.deleteWhileSignedIn();', '__A.deleteFlush();', '__A.deleteCheck();',
        '__A.signOutNow();', '__A.afterSignOut();', '__A.guestSaveAfterSignOut();',
    ])
    fails += f; total += t; passed += p

    print('이메일 로그인 / 회원가입 / 오류')
    f, t, p = run('이메일 로그인', lambda: Case(firebase=True, config=CONFIG),
                  ['__A.emailValidation();', '__A.emailSignIn();', '__A.emailAfterSignIn();'])
    fails += f; total += t; passed += p

    email_errs = [
        ('auth/user-not-found', 'auth.err.notFound', None, '없는 계정 안내'),
        ('auth/wrong-password', 'auth.err.wrong', None, '비밀번호 오류 안내'),
        ('auth/invalid-credential', 'auth.err.wrong', None, '짝이 없는 자격 증명 안내'),
        ('auth/too-many-requests', 'auth.err.tooMany', None, '시도 초과 안내'),
        ('auth/network-request-failed', 'auth.err.network', None, '네트워크 안내'),
        ('auth/email-already-in-use', 'auth.err.exists', 'signup', '이미 가입된 메일 안내'),
        ('auth/weak-password', 'auth.err.weak', 'signup', '쉬운 비밀번호 안내'),
    ]
    err_steps = ['__A.emailSignUp();', '__A.emailAfterSignUp();', '__A.emailErrors();']
    for code, key, mode, label in email_errs:
        err_steps.append('__A.emailErrStart(%s, %s);' % (json.dumps(code), json.dumps(mode)))
        err_steps.append('eq(%s, T("authError"), API().tr(%s)); eq(%s + " (보임)", E("authError").hidden, false);'
                         % (json.dumps(label), json.dumps(key), json.dumps(label)))
    err_steps.append('__A.emailErrEnd();')
    f, t, p = run('회원가입 · 오류 코드 문구', lambda: Case(firebase=True, config=CONFIG), err_steps)
    fails += f; total += t; passed += p
    f, t, p = run('팝업 차단 → redirect', lambda: Case(firebase=True, config=CONFIG),
                  ['__A.popupRedirect();', '__A.afterPopupRedirect();'])
    fails += f; total += t; passed += p

    print('배포본 설정 (FIREBASE_CONFIG = invoice-maker-web-8af43)')
    f, t, p = run('배포본 설정 → SDK 준비 → 모달', lambda: Case(shipped=True),
                  ['__A.shippedConfig();', '__A.shippedLoad();', '__A.shippedReady();'])
    fails += f; total += t; passed += p

    print('7개 국어 계정 모달')
    f, t, p = run('문구 · 오류 매핑', lambda: Case(), ['__A.i18nAll();', '__A.errorMap();'])
    fails += f; total += t; passed += p

    print()
    print('TOTAL %d  PASS %d  FAIL %d' % (total, passed, total - passed))
    for x in fails:
        print('  FAIL:', x)
    return 0 if passed == total else 2


if __name__ == '__main__':
    sys.exit(main())
