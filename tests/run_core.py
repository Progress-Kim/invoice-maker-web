"""기존 계산서 발행기 기능 회귀 테스트 (QuickJS + DOM 스텁).

원본 미니앱(work_fx)의 4개 테스트 묶음을 웹 버전 index.html에 그대로 돌린다.
    python3 tests/run_core.py
"""
import json, os, re, sys
import quickjs

from guestmode import force_guest

HERE = os.path.dirname(os.path.abspath(__file__))
HTML_PATH = os.path.join(HERE, '..', 'index.html')
STUB = open(os.path.join(HERE, 'domstub.js'), encoding='utf-8').read()

INVOICE = {
    "id": "i2026120901", "number": "2026-12-09-001", "type": "statement", "vatMode": "inclusive",
    "issueDate": "2026-12-09", "dueDate": "2027-01-08", "clientName": "적극적인잉어4962",
    "clientBizNo": "", "clientContact": "",
    "items": [
        {"name": "커스텀 본체 케이스", "spec": "$45.00 / 약 299 RMB", "qty": 1, "price": 60530, "amount": 60530},
        {"name": "커스텀 팬 커버 240mm", "spec": "$8.50 / 약 56.5 RMB", "qty": 1, "price": 11431, "amount": 11431},
        {"name": "커스텀 팬 (흡기 5 · 배기 4)", "spec": "$2.50/개 · 약 149.5 RMB", "qty": 9, "price": 3363, "amount": 30267},
        {"name": "해외 송금 수수료", "spec": "1식", "qty": 1, "price": 772, "amount": 772},
        {"name": "디자인비 (무제한 수정)", "spec": "1식", "qty": 1, "price": 40000, "amount": 40000},
    ],
    "memo": "제품 합계 $76 (505 RMB) / 배송비 $33(약 44,388원) 미확정으로 별도",
    "supplyTotal": 130000, "vatTotal": 13000, "grandTotal": 143000,
    "status": "unpaid", "createdAt": "2026-12-09T16:37:30.000Z",
}
PROFILE = {"name": "김승빈", "bizNo": "", "ceo": "", "address": "", "phone": "010-7642-2104", "bank": ""}
FAVS = [
    {"name": "단골 할인", "spec": "1식", "qty": 1, "price": 3000, "cur": "KRW", "fx": 0, "kind": "discount"},
    {"name": "본체 케이스", "spec": "$45.00", "qty": 2, "price": 60530, "cur": "USD", "fx": 45, "kind": "normal"},
]


def drain(ctx):
    """QuickJS 마이크로태스크 큐 비우기 (Promise 후속 처리)."""
    while True:
        try:
            if not ctx.execute_pending_job():
                break
        except Exception:
            break


def build(suite, rates=None, seed_all=False):
    html = open(HTML_PATH, encoding='utf-8').read()
    m = re.search(r'<body([^>]*)>(.*)</body>', html, re.S)
    body_attrs, body_html = m.group(1).strip(), m.group(2)
    script = re.search(r'<script>(.*?)</script>', html, re.S).group(1)
    tests = open(os.path.join(HERE, suite), encoding='utf-8').read()

    ctx = quickjs.Context()
    ctx.eval(STUB)
    # 화면 언어는 한국어로 고정 (이 스위트는 한국어 UI 문구를 검사한다)
    ctx.eval('localStorage.setItem("ui_lang", "ko");')
    if rates:
        ctx.eval('localStorage.setItem("fx_rates", JSON.stringify(%s));' % json.dumps(rates))
    if seed_all:
        ctx.eval('localStorage.setItem(%s, %s);' % (
            json.dumps('inv_' + INVOICE['id']), json.dumps(json.dumps(INVOICE, ensure_ascii=False))))
        ctx.eval('localStorage.setItem("inv_seq_20261209", "1");')
        ctx.eval('localStorage.setItem(%s, %s);' % (
            json.dumps('supplier_profile'), json.dumps(json.dumps(PROFILE, ensure_ascii=False))))
        ctx.eval('localStorage.setItem(%s, %s);' % (
            json.dumps('fav_items'), json.dumps(json.dumps(FAVS, ensure_ascii=False))))
    ctx.eval('__load(%s, %s);' % (json.dumps(body_attrs), json.dumps(body_html, ensure_ascii=False)))
    ctx.eval('globalThis.__invoiceTest = {};')
    ctx.eval(script)
    force_guest(ctx)   # 이 스위트는 로그인 없는 게스트 모드를 검사한다
    drain(ctx)
    out = ctx.eval(tests)
    res = json.loads(out)
    return res


SUITES = [
    ('새 계산서 UI·계산', 'core_ui.js', dict(seed_all=False, rates=None)),
    ('저장/재접속', 'core_saved.js', dict(seed_all=True, rates={"usdKrw": 1500, "rmbKrw": 200})),
    ('환율·역산', 'core_fx.js', dict(seed_all=False, rates=None)),
    ('즐겨찾기', 'core_favs.js', dict(seed_all=True, rates={"usdKrw": 1345, "rmbKrw": 186})),
    ('통화 다종(11종)·환산·표시', 'core_curs.js', dict(seed_all=False, rates=None)),
    ('할인 방식(금액·퍼센트)·여러 할인 줄', 'core_disc.js', dict(seed_all=False, rates=None)),
    ('품목별 개별 할인(금액·퍼센트)', 'core_itemdisc.js', dict(seed_all=False, rates=None)),
    ('게스트 모드(로그인 없음)', 'core_guest.js', dict(seed_all=False, rates=None)),
]


def main():
    total = passed = 0
    fails = []
    for label, suite, kw in SUITES:
        try:
            res = build(suite, **kw)
        except Exception as e:
            print('LOAD ERROR [%s]: %s' % (label, e))
            return 1
        total += res['total']
        passed += res['pass']
        print('[%s] %s  %d/%d' % (label, suite, res['pass'], res['total']))
        for f in res['fails']:
            fails.append('[%s] %s | %s' % (label, f['name'], f['detail']))
    print()
    print('TOTAL %d  PASS %d  FAIL %d' % (total, passed, total - passed))
    for f in fails:
        print('  FAIL:', f)
    return 0 if passed == total else 2


if __name__ == '__main__':
    sys.exit(main())
