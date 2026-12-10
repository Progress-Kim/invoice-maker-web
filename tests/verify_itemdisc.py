"""실제 Chromium(헤드리스)에서 품목별 개별 할인(금액 · %)을 확인한다.

    python3 tests/verify_itemdisc.py

- 이미 올린 일반 품목 줄에 할인 칸(금액/%)이 보이고, 10%를 넣으면
  줄 금액·미리보기·합계가 바로 바뀌는지 (390px · 1280px)
- 금액 할인, 서비스·할인 줄에서는 칸이 숨는지
- 미리보기 계산서에 '할인 10% -6,053' 배지와 할인 후 금액이 나오는지
- 가로 넘침 없음, 콘솔 오류 0
"""
import http.server
import os
import socketserver
import sys
import threading

_LIBS = ['/workspace/.libs/root/usr/lib/x86_64-linux-gnu',
         '/workspace/.libs/nspr/usr/lib/x86_64-linux-gnu']
_have = [d for d in _LIBS if os.path.isdir(d)]
if _have:
    os.environ['LD_LIBRARY_PATH'] = ':'.join(_have + ([os.environ['LD_LIBRARY_PATH']]
                                                      if os.environ.get('LD_LIBRARY_PATH') else []))

from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..'))
PORT = 8831


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def log_message(self, *a):
        pass


def serve():
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(('127.0.0.1', PORT), Handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


def collect(page, errors):
    page.on('pageerror', lambda e: errors.append('pageerror: %s' % e))
    page.on('console', lambda m: errors.append('console.%s: %s' % (m.type, m.text))
            if m.type == 'error' else None)


SNAP = """() => {
  const row = document.querySelector('.item-row');
  const pick = (r, f) => {const el = r.querySelector('[data-f="' + f + '"]'); return el ? el.value : null;};
  const txt = (r, role) => {const el = r.querySelector('[data-role="' + role + '"]'); return el ? el.textContent : null;};
  return {
    discHidden: row.querySelector('.item-disc').hidden,
    mode: pick(row, 'itemdiscmode'),
    disc: pick(row, 'itemdisc'),
    amount: txt(row, 'amount'),
    prev: txt(row, 'discpreview'),
    grand: document.getElementById('tGrand').textContent,
    supply: document.getElementById('tSupply').textContent,
    has: row.classList.contains('has-itemdisc'),
    kindHidden: row.querySelector('[data-f="kind"]') ? pick(row, 'kind') : null
  };
}"""


def run(width, height, label):
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={'width': width, 'height': height})
        page.add_init_script("try{localStorage.setItem('ui_lang','ko')}catch(e){}")
        collect(page, errors)
        page.goto('http://127.0.0.1:%d/index.html' % PORT, wait_until='load')
        page.wait_for_timeout(1000)

        page.fill('.item-row [data-f="name"]', '커스텀 본체 케이스')
        page.fill('.item-row [data-f="qty"]', '1')
        page.fill('.item-row [data-f="price"]', '60530')
        page.wait_for_timeout(120)
        before = page.evaluate(SNAP)

        # 퍼센트 10%
        page.select_option('.item-row [data-f="itemdiscmode"]', 'percent')
        page.fill('.item-row [data-f="itemdisc"]', '10')
        page.wait_for_timeout(150)
        pct = page.evaluate(SNAP)

        # 금액 5,000
        page.select_option('.item-row [data-f="itemdiscmode"]', 'amount')
        page.fill('.item-row [data-f="itemdisc"]', '5000')
        page.wait_for_timeout(150)
        amt = page.evaluate(SNAP)
        page.evaluate("() => { const el = document.getElementById('itemList'); if (el) el.scrollIntoView({block: 'start'}); }")
        page.wait_for_timeout(200)
        page.screenshot(path=os.path.join(HERE, '..', 'browser', 'itemdisc_%s_row.png' % label))

        # 미리보기 계산서에 할인 표시
        page.select_option('.item-row [data-f="itemdiscmode"]', 'percent')
        page.fill('.item-row [data-f="itemdisc"]', '10')
        page.wait_for_timeout(150)
        page.fill('#fClient', '한결상사')
        page.evaluate("() => { const b = Array.from(document.querySelectorAll('#btnPreview, #btnPreviewSide')).find(x => x.offsetParent !== null); if (b) b.click(); }")
        page.wait_for_timeout(400)
        sheet = page.evaluate("() => document.getElementById('sheetWrap').innerHTML")
        page.evaluate("() => { const el = document.getElementById('sheetWrap'); if (el) el.scrollIntoView({block: 'center'}); }")
        page.wait_for_timeout(150)
        page.screenshot(path=os.path.join(HERE, '..', 'browser', 'itemdisc_%s_sheet.png' % label))
        page.click('#btnClose')
        page.wait_for_timeout(150)

        # 서비스·할인 줄에서는 할인 칸이 숨는다
        page.select_option('.item-row [data-f="kind"]', 'service')
        page.wait_for_timeout(150)
        svc = page.evaluate(SNAP)
        page.select_option('.item-row [data-f="kind"]', 'discount')
        page.wait_for_timeout(150)
        disc = page.evaluate(SNAP)
        page.select_option('.item-row [data-f="kind"]', 'normal')
        page.wait_for_timeout(150)
        back = page.evaluate(SNAP)

        overflow = page.evaluate("""() => ({docW: document.documentElement.scrollWidth, winW: window.innerWidth,
          wide: Array.from(document.querySelectorAll('body *')).filter(e => {
            const r = e.getBoundingClientRect();
            return r.width > 0 && r.right > window.innerWidth + 1;
          }).slice(0, 4).map(e => (e.id || e.className || e.tagName) + '@' + Math.round(e.getBoundingClientRect().right))})""")
        page.screenshot(path=os.path.join(HERE, '..', 'browser', 'itemdisc_%s_main.png' % label), full_page=True)
        browser.close()
    return {'before': before, 'pct': pct, 'amt': amt, 'sheet': sheet, 'svc': svc,
            'disc': disc, 'back': back, 'overflow': overflow, 'errors': errors}


def main():
    httpd = serve()
    ok = True
    try:
        for width, height, label in ((1280, 900, 'desktop'), (390, 844, 'mobile')):
            r = run(width, height, label)
            print('== %s (%dx%d)' % (label, width, height))
            print('   할인 전: 칸숨김=%s 방식=%s 줄금액=%s 합계=%s' % (
                r['before']['discHidden'], r['before']['mode'], r['before']['amount'], r['before']['grand']))
            print('   10%%: 줄금액=%s 미리보기=%s 합계=%s 강조=%s' % (
                r['pct']['amount'], r['pct']['prev'], r['pct']['grand'], r['pct']['has']))
            print('   금액 5000: 줄금액=%s 미리보기=%s 합계=%s' % (
                r['amt']['amount'], r['amt']['prev'], r['amt']['grand']))
            print('   계산서 배지=%s / 할인 후 54,477=%s' % (
                '할인 10% -6,053' in r['sheet'], '54,477' in r['sheet']))
            print('   서비스 줄 숨김=%s / 할인 줄 숨김=%s / 일반 복귀=%s' % (
                r['svc']['discHidden'], r['disc']['discHidden'], r['back']['discHidden']))
            print('   가로 넘침: doc=%s win=%s %s' % (
                r['overflow']['docW'], r['overflow']['winW'], r['overflow']['wide']))
            print('   콘솔 오류: %d %s' % (len(r['errors']), r['errors'][:4]))
            checks = [
                r['before']['discHidden'] is False,
                r['before']['mode'] == 'amount',
                r['before']['amount'] == '60,530',
                r['pct']['amount'] == '54,477',
                r['pct']['prev'] == '10% · −6,053 → 54,477',
                r['pct']['grand'] == '59,925원',
                r['pct']['has'] is True,
                r['amt']['amount'] == '55,530',
                r['amt']['grand'] == '61,083원',
                '할인 10% -6,053' in r['sheet'],
                '54,477' in r['sheet'],
                r['svc']['discHidden'] is True,
                r['disc']['discHidden'] is True,
                r['back']['discHidden'] is False,
                r['overflow']['docW'] <= r['overflow']['winW'],
                len(r['errors']) == 0,
            ]
            if not all(checks):
                ok = False
                print('   !! 실패한 검사:', [i for i, c in enumerate(checks) if not c])
    finally:
        httpd.shutdown()
    print()
    print('RESULT:', 'ALL PASS' if ok else 'FAIL')
    return 0 if ok else 2


if __name__ == '__main__':
    sys.exit(main())
