"""다국어 화면을 헤드리스 Chromium으로 확인하고 스크린샷을 저장한다.

    python3 tests/capture_i18n.py [출력폴더]

· 320 / 360 / 1280px 에서 가로 넘침이 없는지 잰다.
· 언어별 상단 화면, 미리보기(계산서), 2x PNG를 저장한다.
"""
import os
import sys
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
PAGE = 'file://' + os.path.abspath(os.path.join(HERE, '..', 'index.html'))
OUT = sys.argv[1] if len(sys.argv) > 1 else '/workspace/downloads/invoice-maker-web'
LANGS = ['ko', 'en', 'ja', 'zh', 'es', 'fr', 'de']

os.makedirs(OUT, exist_ok=True)

CHECKS = """() => {
  const sel = ['.brand', '.topbar-inner', '.tabs', '.seg', '.actionbar', '.fx-board', '.parties', '.site-foot', '.auth-card'];
  const bad = [];
  for (const s of sel) {
    document.querySelectorAll(s).forEach((el) => {
      if (el.scrollWidth > el.clientWidth + 1) bad.push(s + ' ' + el.scrollWidth + '>' + el.clientWidth);
    });
  }
  /* 헤더 오른쪽 컨트롤(언어 · 후원 · 계정)이 화면 밖으로 나가지 않는지 */
  for (const s of ['#langSel', '#btnSupport', '#authBtn']) {
    const n = document.querySelector(s);
    if (!n) { bad.push('missing ' + s); continue; }
    const b = n.getBoundingClientRect();
    if (b.right > window.innerWidth + 0.5) bad.push(s + ' right ' + Math.round(b.right));
    if (b.width < 18) bad.push(s + ' too narrow ' + Math.round(b.width));
  }
  const r = document.querySelector('.lang-sel').getBoundingClientRect();
  if (r.right > window.innerWidth + 0.5) bad.push('lang-sel right ' + Math.round(r.right));
  if (document.documentElement.scrollWidth > window.innerWidth + 1) bad.push('doc ' + document.documentElement.scrollWidth);
  const h = document.querySelector('#appTitle').getBoundingClientRect();
  if (h.width < 40) bad.push('title too narrow ' + Math.round(h.width));
  return bad;
}"""


def top_shot(page, lang, width, suffix):
    page.set_viewport_size({'width': width, 'height': 900})
    page.wait_for_timeout(120)
    bad = page.evaluate(CHECKS)
    name = 'i18n-%s-%s.png' % (lang, suffix)
    path = os.path.join(OUT, name)
    page.screenshot(path=path, full_page=False)
    label = page.evaluate('() => document.title')
    title = page.evaluate("() => document.querySelector('#appTitle').textContent")
    print('  %-4s %-5s %-34s %s' % (lang, width, title, 'OK' if not bad else 'OVERFLOW ' + '; '.join(bad)))
    return path, bad, label


def preview(page, lang):
    page.click('#btnPreview')
    page.wait_for_selector('#modal:not([hidden])')
    page.wait_for_timeout(350)
    path = os.path.join(OUT, 'i18n-%s-preview.png' % lang)
    page.screenshot(path=path, full_page=False)
    return path


def png_export(page, lang):
    path = os.path.join(OUT, 'i18n-%s-invoice.png' % lang)
    with page.expect_download() as dl:
        page.click('#btnPng')
    dl.value.save_as(path)
    page.click('#btnClose')
    return path


def fill_sample(page):
    page.fill('#fClient', 'Hanjeol Trading')
    page.fill('#fClientBizNo', '123-45-67890')
    page.fill('#fClientContact', '010-0000-0000')
    page.fill('#fMemo', 'Toss Bank 1001-8520-7715')
    rows = page.query_selector_all('#itemList .item-row')
    rows[0].query_selector('[data-f="name"]').fill('Custom case')
    rows[0].query_selector('[data-f="spec"]').fill('EA')
    rows[0].query_selector('[data-f="price"]').fill('45000')
    rows[1].query_selector('[data-f="name"]').fill('Design work')
    rows[1].query_selector('[data-f="qty"]').fill('2')
    rows[1].query_selector('[data-f="price"]').fill('35000')
    page.wait_for_timeout(150)


def main():
    shots = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        problems = []
        for lang in LANGS:
            ctx = browser.new_context(viewport={'width': 360, 'height': 900}, device_scale_factor=2,
                                      locale={'ko': 'ko-KR', 'en': 'en-US', 'ja': 'ja-JP', 'zh': 'zh-CN',
                                              'es': 'es-ES', 'fr': 'fr-FR', 'de': 'de-DE'}[lang])
            ctx.add_init_script("try{localStorage.setItem('ui_lang','%s');"
                                "localStorage.setItem('supplier_profile', JSON.stringify({name:'Seungbin Trading',"
                                "bizNo:'123-45-67890',ceo:'Seungbin Kim',address:'Seoul, Korea',"
                                "phone:'010-0000-0000',bank:'Toss Bank 1001-8520-7715'}))}catch(e){}" % lang)
            page = ctx.new_page()
            page.goto(PAGE)
            page.wait_for_timeout(300)
            fill_sample(page)
            for w, suffix in ((360, 'top'), (320, '320')):
                path, bad, _ = top_shot(page, lang, w, suffix)
                shots.append(path)
                if bad:
                    problems.append((lang, w, bad))
            page.set_viewport_size({'width': 1280, 'height': 1000})
            page.wait_for_timeout(200)
            bad_wide = page.evaluate(CHECKS)
            print('  %-4s %-5s %-34s %s' % (lang, 1280, page.evaluate("() => document.querySelector('#appTitle').textContent"),
                                             'OK' if not bad_wide else 'OVERFLOW ' + '; '.join(bad_wide)))
            if bad_wide:
                problems.append((lang, 1280, bad_wide))
            path = os.path.join(OUT, 'i18n-%s-wide.png' % lang)
            page.screenshot(path=path, full_page=False)
            shots.append(path)
            page.set_viewport_size({'width': 360, 'height': 900})
            shots.append(preview(page, lang))
            shots.append(png_export(page, lang))
            ctx.close()
        browser.close()
    print()
    print('screenshots:')
    for s in shots:
        print('  ', s)
    print('OVERFLOW', 'none' if not problems else problems)
    return 0 if not problems else 2


if __name__ == '__main__':
    sys.exit(main())
