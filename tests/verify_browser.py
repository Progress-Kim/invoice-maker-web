"""실제 Chromium(헤드리스)에서 데스크톱·390px 모바일 화면을 확인한다.

    python3 tests/verify_browser.py

- 콘솔 오류 0, 페이지 예외 0
- 통화 11종 선택지, 통화 추가/빼기, 주·보조 통화, 미리보기 HTML
- 390px 에서 가로 스크롤이 생기지 않는지
"""
import http.server
import json
import os
import socketserver
import sys
import threading

# 헤드리스 크롬이 요구하는 시스템 라이브러리(이 환경에 미리 내려받아 둔 것)
_LIBS = ['/workspace/.libs/root/usr/lib/x86_64-linux-gnu',
         '/workspace/.libs/nspr/usr/lib/x86_64-linux-gnu']
_have = [d for d in _LIBS if os.path.isdir(d)]
if _have:
    os.environ['LD_LIBRARY_PATH'] = ':'.join(_have + ([os.environ['LD_LIBRARY_PATH']]
                                                      if os.environ.get('LD_LIBRARY_PATH') else []))

from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..'))
PORT = 8823


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def log_message(self, *a):
        pass


def serve():
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(('127.0.0.1', PORT), Handler)
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd


JS_FX = """
() => {
  const sel = document.querySelector('.item-row [data-f="fxcur"]');
  return {
    curs: Array.from(sel.options).map(o => o.value),
    addOpts: Array.from(document.getElementById('fxAddSel').options).map(o => o.value),
    main: Array.from(document.getElementById('fCur').options).map(o => o.value),
    grand: document.getElementById('tGrand').textContent,
    rows: document.querySelectorAll('.item-row').length
  };
}
"""


def collect(page, errors):
    page.on('pageerror', lambda e: errors.append('pageerror: %s' % e))
    page.on('console', lambda m: errors.append('console.%s: %s' % (m.type, m.text))
            if m.type == 'error' else None)


def run(width, height, label, shots):
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={'width': width, 'height': height})
        collect(page, errors)
        page.goto('http://127.0.0.1:%d/index.html' % PORT, wait_until='load')
        page.wait_for_timeout(1200)
        base = page.evaluate(JS_FX)

        # 품목 줄에 외화 단가 입력
        page.fill('.item-row [data-f="name"]', '커스텀 본체')
        page.fill('.item-row [data-f="qty"]', '1')
        page.fill('.item-row [data-f="price"]', '10000')
        page.wait_for_timeout(150)

        # 환율 보드에 유로 추가
        page.select_option('#fxAddSel', 'EUR')
        page.wait_for_timeout(200)
        board = page.evaluate("""() => ({
          cells: document.querySelectorAll('#fxBoard .fx-cell').length,
          extra: !!document.getElementById('fxIn_EUR'),
          rate: document.getElementById('fxRate_EUR') ? document.getElementById('fxRate_EUR').value : ''
        })""")
        page.fill('#fxIn_EUR', '250')
        page.wait_for_timeout(200)
        conv = page.evaluate("""() => ({
          krw: document.getElementById('fxKrwIn').value,
          usd: document.getElementById('fxUsdIn').value,
          cny: document.getElementById('fxRmbIn').value,
          sum: document.getElementById('fxSumNote').textContent
        })""")

        # 주 통화 / 보조 통화
        page.select_option('#fCur', 'EUR')
        page.select_option('#fCur2', 'USD')
        page.wait_for_timeout(250)
        totals = page.evaluate("""() => ({
          grand: document.getElementById('tGrand').textContent,
          supply: document.getElementById('tSupply').textContent,
          ref: document.getElementById('tCurRef').textContent,
          kor: document.getElementById('tKor').textContent
        })""")

        # 미리보기
        page.fill('#fClient', 'Berlin Handel')
        page.evaluate("() => { const b = Array.from(document.querySelectorAll('#btnPreview, #btnPreviewSide')).find(x => x.offsetParent !== null); if (b) b.click(); }")
        page.wait_for_timeout(400)
        sheet = page.evaluate("""() => {
          const w = document.getElementById('sheetWrap');
          return { open: !document.getElementById('modal').hidden, html: w.innerHTML };
        }""")
        page.screenshot(path=os.path.join(HERE, '..', 'browser', 'invoice_%s_preview.png' % label))
        page.click('#btnClose')
        page.wait_for_timeout(150)
        page.fill('#fClient', 'Berlin Handel')
        page.screenshot(path=os.path.join(HERE, '..', 'browser', 'invoice_%s_main.png' % label), full_page=True)

        overflow = page.evaluate("""() => ({
          docW: document.documentElement.scrollWidth,
          winW: window.innerWidth,
          wide: Array.from(document.querySelectorAll('body *')).filter(e => {
            const r = e.getBoundingClientRect();
            return r.width > 0 && r.right > window.innerWidth + 1;
          }).slice(0, 5).map(e => (e.id || e.className || e.tagName) + '@' + Math.round(e.getBoundingClientRect().right))
        })""")
        browser.close()
    return {'base': base, 'board': board, 'conv': conv, 'totals': totals,
            'sheet': sheet, 'overflow': overflow, 'errors': errors}


def main():
    httpd = serve()
    ok = True
    try:
        for width, height, label in ((1280, 900, 'desktop'), (390, 844, 'mobile')):
            r = run(width, height, label, None)
            print('== %s (%dx%d)' % (label, width, height))
            print('   통화 선택지 %d개: %s' % (len(r['base']['curs']), ','.join(r['base']['curs'])))
            print('   주 통화 선택지 %d개 / 추가 가능 %s' % (len(r['base']['main']), ','.join(r['base']['addOpts'])))
            print('   유로칸: %s  유로 환율: %s' % (r['board']['extra'], r['board']['rate']))
            print('   €250 → %s원 · $%s · ¥%s' % (r['conv']['krw'], r['conv']['usd'], r['conv']['cny']))
            print('   품목 합계 문구: %s' % r['conv']['sum'])
            print('   합계(유로): %s / 공급가: %s' % (r['totals']['grand'], r['totals']['supply']))
            print('   기준·보조: %s' % r['totals']['ref'])
            print('   말표기 자리: %s' % r['totals']['kor'])
            print('   미리보기 열림: %s  유로 표기: %s  보조: %s' % (
                r['sheet']['open'], '€' in r['sheet']['html'], '≈ $' in r['sheet']['html']))
            print('   가로 넘침: doc=%s win=%s %s' % (
                r['overflow']['docW'], r['overflow']['winW'], r['overflow']['wide']))
            print('   콘솔 오류: %d %s' % (len(r['errors']), r['errors'][:4]))
            checks = [
                len(r['base']['curs']) == 11,
                r['board']['extra'] is True and r['board']['rate'] != '',
                r['conv']['krw'] == '362,500',
                r['conv']['usd'] == '269.52',
                r['totals']['grand'] == '€7.59',
                r['totals']['ref'].find('≈ $8.18') >= 0,
                r['sheet']['open'] is True and '€7.59' in r['sheet']['html'],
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
