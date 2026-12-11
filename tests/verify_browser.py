"""실제 Chromium(헤드리스)에서 데스크톱·390px 모바일 화면을 확인한다.

    python3 tests/verify_browser.py

- 콘솔 오류 0, 페이지 예외 0
- 04 환율 보드: 칸마다 통화 선택(11종)·× 빼기, 기본 통화(KRW·USD·CNY) 빼기,
  칸의 통화 바꾸기(위안→파운드), 이미 보이는 통화 고르면 두 칸 맞바꾸기,
  원화 칸이 없어도 금액이 환산되는지, 새로고침해도 보드가 그대로인지
- 통화 11종을 모두 올려도 390px 에서 가로 스크롤이 생기지 않는지
- 주·보조 통화, 미리보기 HTML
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
ALL_CURS = ['KRW', 'USD', 'CNY', 'EUR', 'JPY', 'GBP', 'CAD', 'AUD', 'HKD', 'TWD', 'SGD']

BOARD_JS = """() => ({
  board: Array.from(document.querySelectorAll('#fxBoard .fx-cell')).map(c => c.getAttribute('data-cur')),
  picks: Array.from(document.querySelectorAll('#fxBoard .fx-cur-sel')).map(s => s.options.length),
  drops: document.querySelectorAll('#fxBoard .fx-drop').length,
  aside: document.getElementById('fxBoardAside').textContent,
  rates: Array.from(document.querySelectorAll('#fxRates .fx-rate span')).map(s => s.textContent)
})"""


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


def collect(page, errors):
    page.on('pageerror', lambda e: errors.append('pageerror: %s' % e))
    page.on('console', lambda m: errors.append('console.%s: %s' % (m.type, m.text))
            if m.type == 'error' else None)


def overflow_of(page):
    return page.evaluate("""() => ({
      docW: document.documentElement.scrollWidth,
      winW: window.innerWidth,
      wide: Array.from(document.querySelectorAll('body *')).filter(e => {
        const r = e.getBoundingClientRect();
        return r.width > 0 && r.right > window.innerWidth + 1;
      }).slice(0, 5).map(e => (e.id || e.className || e.tagName) + '@' + Math.round(e.getBoundingClientRect().right))
    })""")


def run(width, height, label):
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={'width': width, 'height': height})
        collect(page, errors)
        page.goto('http://127.0.0.1:%d/index.html' % PORT, wait_until='load')
        page.wait_for_timeout(1200)
        base = page.evaluate("""() => {
          const sel = document.querySelector('.item-row [data-f="fxcur"]');
          return {
            curs: Array.from(sel.options).map(o => o.value),
            addOpts: Array.from(document.getElementById('fxAddSel').options).map(o => o.value),
            main: Array.from(document.getElementById('fCur').options).map(o => o.value),
            grand: document.getElementById('tGrand').textContent,
            rows: document.querySelectorAll('.item-row').length
          };
        }""")
        boot_board = page.evaluate(BOARD_JS)

        # 품목 줄에 외화 단가 입력
        page.fill('.item-row [data-f="name"]', '커스텀 본체')
        page.fill('.item-row [data-f="qty"]', '1')
        page.fill('.item-row [data-f="price"]', '10000')
        page.wait_for_timeout(150)

        # 환율 보드에 유로 추가
        page.select_option('#fxAddSel', 'EUR')
        page.wait_for_timeout(200)
        added = page.evaluate(BOARD_JS)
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

        # ---- 04 환율 보드: 기본 통화 빼기 ----
        page.click('#fxBoard .fx-cell[data-cur="KRW"] .fx-drop')
        page.wait_for_timeout(250)
        removed = page.evaluate("""() => ({
          board: Array.from(document.querySelectorAll('#fxBoard .fx-cell')).map(c => c.getAttribute('data-cur')),
          krwGone: !document.getElementById('fxKrwIn'),
          usd: document.getElementById('fxUsdIn').value,
          eur: document.getElementById('fxIn_EUR').value
        })""")
        # 원화 칸이 없어도 달러→유로/위안 환산 (앞서 넣은 금액은 비우고 하나만 넣는다)
        page.fill('#fxIn_EUR', '')
        page.wait_for_timeout(120)
        page.fill('#fxUsdIn', '100')
        page.wait_for_timeout(250)
        no_krw = page.evaluate("""() => ({
          eur: document.getElementById('fxIn_EUR').value,
          cny: document.getElementById('fxRmbIn').value,
          note: document.getElementById('fxNote').textContent
        })""")

        # ---- 칸의 통화 바꾸기: 위안 → 파운드 ----
        page.select_option('#fxBoard .fx-cell[data-cur="CNY"] .fx-cur-sel', 'GBP')
        page.wait_for_timeout(250)
        changed = page.evaluate("""() => ({
          board: Array.from(document.querySelectorAll('#fxBoard .fx-cell')).map(c => c.getAttribute('data-cur')),
          gbp: (document.getElementById('fxIn_GBP') || {}).value,
          rate: (document.getElementById('fxRate_GBP') || {}).value,
          cnyGone: !document.getElementById('fxRmbKrw') === false ? false : true
        })""")

        # ---- 이미 보이는 통화를 고르면 두 칸 맞바꾸기: USD 칸 → EUR ----
        page.select_option('#fxBoard .fx-cell[data-cur="USD"] .fx-cur-sel', 'EUR')
        page.wait_for_timeout(250)
        swapped = page.evaluate("""() => ({
          board: Array.from(document.querySelectorAll('#fxBoard .fx-cell')).map(c => c.getAttribute('data-cur')),
          eur: (document.getElementById('fxIn_EUR') || {}).value,
          usd: (document.getElementById('fxUsdIn') || {}).value
        })""")

        # ---- 새로고침해도 보드가 그대로인지 ----
        before_reload = page.evaluate(BOARD_JS)
        page.reload(wait_until='load')
        page.wait_for_timeout(700)
        after_reload = page.evaluate(BOARD_JS)

        # ---- 11통화를 모두 올려도 넘치지 않는지 ----
        for code in ALL_CURS:
            opt = page.evaluate("""(code) => {
              const sel = document.getElementById('fxAddSel');
              return Array.from(sel.options).some(o => o.value === code);
            }""", code)
            if opt:
                page.select_option('#fxAddSel', code)
                page.wait_for_timeout(90)
        full = page.evaluate(BOARD_JS)
        page.screenshot(path=os.path.join(HERE, '..', 'browser', 'invoice_%s_board.png' % label), full_page=True)
        overflow = overflow_of(page)

        # 마지막 한 칸은 못 뺀다: 한 칸만 남을 때까지 × 를 누른다
        guard = 0
        while guard < 12:
            left = page.evaluate("() => document.querySelectorAll('#fxBoard .fx-drop').length")
            hidden = page.evaluate("() => Array.from(document.querySelectorAll('#fxBoard .fx-drop')).every(b => b.hidden)")
            if hidden:
                break
            page.evaluate("""() => {
              const b = Array.from(document.querySelectorAll('#fxBoard .fx-drop')).find(x => !x.hidden);
              if (b) b.click();
            }""")
            page.wait_for_timeout(90)
            guard += 1
        last = page.evaluate(BOARD_JS)
        browser.close()
    return {'base': base, 'bootBoard': boot_board, 'added': added, 'conv': conv, 'totals': totals,
            'sheet': sheet, 'removed': removed, 'noKrw': no_krw, 'changed': changed,
            'swapped': swapped, 'reloadSame': before_reload['board'] == after_reload['board'],
            'reloaded': after_reload, 'full': full, 'last': last,
            'overflow': overflow, 'errors': errors}


def run_discount(width, height, label):
    """합계 칸의 정가 합계·총 할인 줄: 할인이 있을 때만, 공급가액 위에."""
    errors = []
    out = {}
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={'width': width, 'height': height})
        collect(page, errors)
        page.add_init_script("localStorage.setItem('ui_lang','ko')")
        page.goto('http://127.0.0.1:%d/index.html' % PORT, wait_until='load')
        page.wait_for_timeout(1000)

        page.fill('.item-row [data-f="name"]', '커스텀 본체')
        page.fill('.item-row [data-f="qty"]', '1')
        page.fill('.item-row [data-f="price"]', '100000')
        page.wait_for_timeout(200)
        out['plain'] = page.evaluate("""() => ({
          grossHidden: document.getElementById('tGrossRow').hidden,
          discHidden: document.getElementById('tDiscRow').hidden,
          grand: document.getElementById('tGrand').textContent
        })""")

        # 품목 줄 개별 할인 10%
        page.select_option('.item-row [data-f="itemdiscmode"]', 'percent')
        page.fill('.item-row [data-f="itemdisc"]', '10')
        page.wait_for_timeout(250)
        out['item'] = page.evaluate("""() => ({
          grossHidden: document.getElementById('tGrossRow').hidden,
          gross: document.getElementById('tGross').textContent,
          disc: document.getElementById('tDisc').textContent,
          supply: document.getElementById('tSupply').textContent
        })""")

        # 문서 전체 할인 5,000원
        page.click('#btnAddItem')
        page.wait_for_timeout(200)
        page.select_option('.item-row:last-child [data-f="kind"]', 'discount')
        page.wait_for_timeout(200)
        page.fill('.item-row:last-child [data-f="price"]', '5000')
        page.wait_for_timeout(250)
        out['both'] = page.evaluate("""() => ({
          gross: document.getElementById('tGross').textContent,
          disc: document.getElementById('tDisc').textContent,
          supply: document.getElementById('tSupply').textContent,
          grand: document.getElementById('tGrand').textContent,
          labelGross: document.getElementById('tGrossRow').querySelector('span').textContent,
          labelDisc: document.getElementById('tDiscRow').querySelector('span').textContent,
          discColor: getComputedStyle(document.getElementById('tDisc')).color
        })""")
        page.screenshot(path=os.path.join(HERE, '..', 'browser', 'summary_%s_editor.png' % label), full_page=True)

        # 미리보기 요약 칸
        page.fill('#fClient', '한결상사')
        page.evaluate("() => { const b = Array.from(document.querySelectorAll('#btnPreview, #btnPreviewSide')).find(x => x.offsetParent !== null); if (b) b.click(); }")
        page.wait_for_timeout(500)
        out['sheet'] = page.evaluate("""() => {
          const w = document.getElementById('sheetWrap');
          const lines = Array.from(w.querySelectorAll('.sheet-lines .sl')).map(s => ({
            label: s.querySelector('span').textContent,
            value: s.querySelector('b').textContent,
            color: getComputedStyle(s.querySelector('b')).color,
            disc: s.className.indexOf('disc') >= 0
          }));
          return { open: !document.getElementById('modal').hidden, lines: lines, html: w.innerHTML };
        }""")
        try:
            page.locator('#sheetWrap .sheet-sum').screenshot(
                path=os.path.join(HERE, '..', 'browser', 'summary_%s_sheet.png' % label))
        except Exception as e:
            out['shotErr'] = str(e)
        out['overflowSheet'] = overflow_of(page)
        page.click('#btnClose')
        page.wait_for_timeout(200)

        # 할인을 모두 지우면 원래대로 (줄 숨김)
        page.fill('.item-row:last-child [data-f="price"]', '')
        page.fill('.item-row [data-f="itemdisc"]', '')
        page.wait_for_timeout(250)
        out['cleared'] = page.evaluate("""() => ({
          grossHidden: document.getElementById('tGrossRow').hidden,
          discHidden: document.getElementById('tDiscRow').hidden,
          supply: document.getElementById('tSupply').textContent
        })""")
        page.evaluate("() => { const b = Array.from(document.querySelectorAll('#btnPreview, #btnPreviewSide')).find(x => x.offsetParent !== null); if (b) b.click(); }")
        page.wait_for_timeout(400)
        out['plainSheet'] = page.evaluate("() => document.getElementById('sheetWrap').innerHTML")
        page.click('#btnClose')
        page.wait_for_timeout(150)
        out['overflow'] = overflow_of(page)
        browser.close()
    out['errors'] = errors
    return out


def main():
    httpd = serve()
    ok = True
    try:
        for width, height, label in ((1280, 900, 'desktop'), (390, 844, 'mobile')):
            r = run(width, height, label)
            print('== %s (%dx%d)' % (label, width, height))
            print('   통화 선택지 %d개: %s' % (len(r['base']['curs']), ','.join(r['base']['curs'])))
            print('   주 통화 선택지 %d개 / 추가 가능 %s' % (len(r['base']['main']), ','.join(r['base']['addOpts'])))
            print('   기본 보드: %s · 칸마다 선택 %s · × %d개 · 환율줄 %s' % (
                ','.join(r['bootBoard']['board']), r['bootBoard']['picks'], r['bootBoard']['drops'],
                r['bootBoard']['rates']))
            print('   유로 추가 후: %s (선택지 %s)' % (','.join(r['added']['board']), r['added']['picks']))
            print('   €250 → %s원 · $%s · ¥%s' % (r['conv']['krw'], r['conv']['usd'], r['conv']['cny']))
            print('   품목 합계 문구: %s' % r['conv']['sum'])
            print('   합계(유로): %s / 공급가: %s' % (r['totals']['grand'], r['totals']['supply']))
            print('   기준·보조: %s' % r['totals']['ref'])
            print('   말표기 자리: %s' % r['totals']['kor'])
            print('   미리보기 열림: %s  유로 표기: %s  보조: %s' % (
                r['sheet']['open'], '€' in r['sheet']['html'], '≈ $' in r['sheet']['html']))
            print('   원화 칸 빼기 → 보드 %s (원화칸 없음 %s, 남은 값 USD %s)' % (
                ','.join(r['removed']['board']), r['removed']['krwGone'], r['removed']['usd']))
            print('   원화 없이 $100 → €%s · ¥%s' % (r['noKrw']['eur'], r['noKrw']['cny']))
            print('   위안칸→파운드: 보드 %s · £%s · 환율 %s' % (
                ','.join(r['changed']['board']), r['changed']['gbp'], r['changed']['rate']))
            print('   달러칸→유로(맞바꾸기): 보드 %s · €%s · $%s' % (
                ','.join(r['swapped']['board']), r['swapped']['eur'], r['swapped']['usd']))
            print('   새로고침 뒤 보드 같음: %s (%s)' % (r['reloadSame'], ','.join(r['reloaded']['board'])))
            print('   11통화 전부: %d칸 · 환율줄 %d · 추가목록 %s' % (
                len(r['full']['board']), len(r['full']['rates']), r['full']['aside']))
            print('   마지막 한 칸: %s (× 남김)' % ','.join(r['last']['board']))
            print('   가로 넘침: doc=%s win=%s %s' % (
                r['overflow']['docW'], r['overflow']['winW'], r['overflow']['wide']))
            print('   콘솔 오류: %d %s' % (len(r['errors']), r['errors'][:4]))
            checks = [
                len(r['base']['curs']) == 11,
                r['bootBoard']['board'] == ['KRW', 'USD', 'CNY'],
                r['bootBoard']['picks'] and set(r['bootBoard']['picks']) == {11},
                r['bootBoard']['drops'] == 3,
                r['added']['board'] == ['KRW', 'USD', 'CNY', 'EUR'],
                r['conv']['krw'] == '362,500',
                r['conv']['usd'] == '269.52',
                r['totals']['grand'] == '€7.59',
                r['totals']['ref'].find('≈ $8.18') >= 0,
                r['sheet']['open'] is True and '€7.59' in r['sheet']['html'],
                r['removed']['board'] == ['USD', 'CNY', 'EUR'],
                r['removed']['krwGone'] is True,
                r['noKrw']['eur'] == '92.76',
                r['noKrw']['cny'] == '723.12',
                r['changed']['board'] == ['USD', 'GBP', 'EUR'],
                r['changed']['rate'] == '1,700',
                r['swapped']['board'] == ['EUR', 'GBP', 'USD'],
                r['swapped']['eur'] == '92.76',
                r['swapped']['usd'] == '100.00',
                r['reloadSame'] is True,
                len(r['full']['board']) == 11,
                len(r['last']['board']) == 1,
                r['overflow']['docW'] <= r['overflow']['winW'],
                len(r['errors']) == 0,
            ]
            if not all(checks):
                ok = False
                print('   !! 실패한 검사:', [i for i, c in enumerate(checks) if not c])
        ok = report_discount() and ok
    finally:
        httpd.shutdown()
    print()
    print('RESULT:', 'ALL PASS' if ok else 'FAIL')
    return 0 if ok else 2


def report_discount():
    print('== 합계 칸: 정가 합계 · 총 할인')
    good = True
    for width, height, label in ((1280, 900, 'desktop'), (390, 844, 'mobile')):
        try:
            r = run_discount(width, height, label)
        except Exception as e:
            print('   !! 실행 실패 (%s): %s' % (label, e))
            return False
        lines = r['sheet']['lines']
        print('   [%s] 할인 없음: 정가줄 숨김 %s · 총할인줄 숨김 %s' % (
            label, r['plain']['grossHidden'], r['plain']['discHidden']))
        print('   [%s] 품목 10%%: 정가 %s · %s · 공급가 %s' % (
            label, r['item']['gross'], r['item']['disc'], r['item']['supply']))
        print('   [%s] 품목 10%% + 전체 5,000: %s / %s / 공급가 %s / 합계 %s' % (
            label, r['both']['gross'], r['both']['disc'], r['both']['supply'], r['both']['grand']))
        print('   [%s] 미리보기 요약 줄 %d개: %s' % (
            label, len(lines), ' | '.join(s['label'] + ' ' + s['value'] for s in lines)))
        print('   [%s] 할인부 색 %s / 일반부 색 %s' % (
            label, lines[1]['color'] if len(lines) > 1 else '-', lines[0]['color'] if lines else '-'))
        print('   [%s] 지우면 숨김: %s · 공급가 %s' % (
            label, r['cleared']['grossHidden'], r['cleared']['supply']))
        print('   [%s] 할인 없는 미리보기에 정가 줄 없음: %s' % (
            label, '정가 합계' not in r['plainSheet']))
        print('   [%s] 가로 넘침(미리보기 열림) doc=%s win=%s %s' % (
            label, r['overflowSheet']['docW'], r['overflowSheet']['winW'], r['overflowSheet']['wide']))
        print('   [%s] 콘솔 오류 %d %s' % (label, len(r['errors']), r['errors'][:3]))
        checks = [
            r['plain']['grossHidden'] is True,
            r['plain']['discHidden'] is True,
            r['item']['grossHidden'] is False,
            r['item']['gross'] == '100,000원',
            r['item']['disc'] == '-10,000원',
            r['item']['supply'] == '90,000원',
            r['both']['gross'] == '100,000원',
            r['both']['disc'] == '-15,000원',
            r['both']['supply'] == '85,000원',
            r['both']['grand'] == '93,500원',
            r['both']['labelGross'] == '정가 합계',
            r['both']['labelDisc'] == '총 할인',
            r['both']['discColor'].startswith('rgb('),
            len(lines) == 5,
            lines[0]['label'] == '정가 합계' and lines[0]['value'] == '100,000',
            lines[1]['label'] == '총 할인' and lines[1]['value'] == '-15,000',
            lines[2]['label'] == '공급가액' and lines[2]['value'] == '85,000',
            lines[3]['value'] == '8,500',
            lines[4]['label'] == '합계' and lines[4]['value'] == '93,500',
            lines[1]['disc'] is True and lines[1]['color'] == 'rgb(200, 62, 55)',
            lines[0]['disc'] is False,
            r['cleared']['grossHidden'] is True and r['cleared']['discHidden'] is True,
            r['cleared']['supply'] == '100,000원',
            '정가 합계' not in r['plainSheet'] and '총 할인' not in r['plainSheet'],
            r['overflowSheet']['docW'] <= r['overflowSheet']['winW'],
            r['overflow']['docW'] <= r['overflow']['winW'],
            len(r['errors']) == 0,
        ]
        if not all(checks):
            good = False
            print('   !! 실패한 검사:', [i for i, c in enumerate(checks) if not c])
    return good


if __name__ == '__main__':
    sys.exit(main())
