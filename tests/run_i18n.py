"""다국어(ko · en · ja · zh · es · fr · de) 테스트.

    python3 tests/run_i18n.py

사전 완전성(계정·동기화 문구 포함), 브라우저/국가 판별, 부팅 기본 언어, 수동 선택 저장,
GeoIP 자동 전환, 화면 문구, 계산서 미리보기 HTML, 2x PNG 캔버스, 후원 모달,
계정 모달까지 확인한다.
"""
import json, os, re, sys
import quickjs

from guestmode import force_guest

HERE = os.path.dirname(os.path.abspath(__file__))
HTML_PATH = os.path.join(HERE, '..', 'index.html')
STUB = open(os.path.join(HERE, 'domstub.js'), encoding='utf-8').read()
PRELUDE = open(os.path.join(HERE, 'prelude.js'), encoding='utf-8').read()
I18N = open(os.path.join(HERE, 'i18n.js'), encoding='utf-8').read()

EXP = {
    'ko': dict(
        lang='ko', docTitle='계산서 발행기 · 무료 온라인 계산서·거래명세서 발행', title='계산서 발행기',
        tabCreate='새 계산서', tabHistory='발행 내역', docInvoice='청구서',
        colName='품명', colSpec='규격', colQty='수량', colPrice='단가', colAmount='금액',
        partySupplier='공급자', partyClient='공급받는 자', words='일금',
        free='무상', tagService='서비스', tagDiscount='할인',
        issueDate='발행일', memo='비고', unit='원',
        clientPh='예: 한결상사', kindNormal='일반',
        fxNote='두 칸만 채우면 나머지 금액과 환율이 자동으로 맞춰져요.',
        zeroWords='일금 영원정', itemNamePh='품명', favBtn='★ 즐겨찾기',
        footer='무료 온라인 계산서 발행기', emptyTitle='아직 발행한 계산서가 없어요',
        previewBtn='미리보기 & 발행', pngSaved='이미지로 저장했어요', supportBtn='후원하기',
        grossLabel='정가 합계', discLabel='총 할인',
        supTitle='개발자 후원하기', supTitleGlobal='Support the developer',
        supToss='토스로 송금', supBank='계좌로 바로 송금', supTabKr='🇰🇷 국내 후원', supClose='닫기',
    ),
    'en': dict(
        lang='en', docTitle='Invoice Maker · Free online invoice & statement generator', title='Invoice Maker',
        tabCreate='New Invoice', tabHistory='History', docInvoice='Invoice',
        colName='Item', colSpec='Spec', colQty='Qty', colPrice='Unit price', colAmount='Amount',
        partySupplier='Supplier', partyClient='Bill to', words='Total 9,900 KRW',
        free='Free', tagService='Free', tagDiscount='Discount',
        issueDate='Issue date', memo='Memo', unit=' KRW',
        clientPh='e.g. Hanjeol Trading', kindNormal='Normal',
        fxNote='Fill in two cells and the other amount and rate follow automatically.',
        zeroWords='Total 0 KRW (VAT excluded)', itemNamePh='Item', favBtn='★ Favorites',
        footer='Free online invoice maker', emptyTitle='No invoices yet',
        previewBtn='Preview & Issue', pngSaved='Image saved', supportBtn='Support',
        grossLabel='Original', discLabel='Total discount',
        supTitle='Support the developer', supTitleGlobal='Support the developer',
        supToss='Send with Toss', supBank='Send straight to a bank account', supTabKr='🇰🇷 Korea', supClose='Close',
    ),
    'ja': dict(
        lang='ja', docTitle='請求書作成ツール · 無料オンライン請求書・納品書', title='請求書作成ツール',
        tabCreate='新規作成', tabHistory='発行履歴', docInvoice='請求書',
        colName='品名', colSpec='規格', colQty='数量', colPrice='単価', colAmount='金額',
        partySupplier='供給者', partyClient='請求先', words='合計 9,900ウォン',
        free='無償', tagService='サービス', tagDiscount='割引',
        issueDate='発行日', memo='備考', unit='ウォン',
        clientPh='例：ハンギョル商会', kindNormal='通常',
        fxNote='2つの欄を埋めると、残りの金額と為替が自動で合います。',
        zeroWords='合計 0ウォン（税別）', itemNamePh='品名', favBtn='★ お気に入り',
        footer='無料オンライン請求書作成ツール', emptyTitle='発行した請求書はまだありません',
        previewBtn='プレビュー＆発行', pngSaved='画像として保存しました', supportBtn='支援',
        grossLabel='定価小計', discLabel='割引合計',
        supTitle='開発者を支援する', supTitleGlobal='開発者を支援する',
        supToss='Tossで送金', supBank='口座へ直接送金', supTabKr='🇰🇷 国内サポート', supClose='閉じる',
    ),
    'zh': dict(
        lang='zh', docTitle='发票生成器 · 免费在线账单与对账单制作', title='发票生成器',
        tabCreate='新建单据', tabHistory='开票记录', docInvoice='账单',
        colName='项目', colSpec='规格', colQty='数量', colPrice='单价', colAmount='金额',
        partySupplier='供应方', partyClient='客户', words='合计 9,900韩元',
        free='赠送', tagService='赠送', tagDiscount='折扣',
        issueDate='开票日期', memo='备注', unit='韩元',
        clientPh='例：汉杰商社', kindNormal='普通',
        fxNote='填两格，其余金额和汇率会自动对齐。',
        zeroWords='合计 0韩元（不含税）', itemNamePh='项目名称', favBtn='★ 收藏',
        footer='免费在线发票生成器', emptyTitle='还没有开具的单据',
        previewBtn='预览并开具', pngSaved='已保存图片', supportBtn='赞赏支持',
        grossLabel='原价小计', discLabel='总折扣',
        supTitle='支持开发者', supTitleGlobal='支持开发者',
        supToss='用 Toss 转账', supBank='直接转账到账户', supTabKr='🇰🇷 韩国', supClose='关闭',
    ),
    'es': dict(
        lang='es', docTitle='Generador de facturas · Facturas y albaranes online gratis', title='Generador de facturas',
        tabCreate='Nueva factura', tabHistory='Historial', docInvoice='Factura',
        colName='Concepto', colSpec='Espec.', colQty='Cant.', colPrice='Precio', colAmount='Importe',
        partySupplier='Emisor', partyClient='Cliente', words='Total 9,900 KRW',
        free='Gratis', tagService='Gratis', tagDiscount='Descuento',
        issueDate='Emisión', memo='Nota', unit=' KRW',
        clientPh='p. ej. Comercial Hangel', kindNormal='Normal',
        fxNote='Rellena dos casillas y el importe y el tipo de cambio se ajustan solos.',
        zeroWords='Total 0 KRW (IVA no incluido)', itemNamePh='Concepto', favBtn='★ Favoritos',
        footer='Generador de facturas online gratis', emptyTitle='Aún no hay facturas',
        previewBtn='Vista previa y emitir', pngSaved='Imagen guardada', supportBtn='Apoyar',
        grossLabel='Subtotal orig.', discLabel='Descuento total',
        supTitle='Apoyar al desarrollador', supTitleGlobal='Apoyar al desarrollador',
        supToss='Enviar con Toss', supBank='Enviar directo a una cuenta', supTabKr='🇰🇷 Corea', supClose='Cerrar',
    ),
    'fr': dict(
        lang='fr', docTitle='Générateur de factures · Factures et bons de livraison en ligne gratuits', title='Générateur de factures',
        tabCreate='Nouvelle facture', tabHistory='Historique', docInvoice='Facture',
        colName='Article', colSpec='Spéc.', colQty='Qté', colPrice='Prix', colAmount='Montant',
        partySupplier='Fournisseur', partyClient='Client', words='Total 9,900 KRW',
        free='Offert', tagService='Offert', tagDiscount='Remise',
        issueDate='Émission', memo='Note', unit=' KRW',
        clientPh='ex. Hanjeol Trading', kindNormal='Normal',
        fxNote='Remplissez deux cases et le montant et le taux se règlent tout seuls.',
        zeroWords='Total 0 KRW (HT)', itemNamePh='Article', favBtn='★ Favoris',
        footer='Générateur de factures en ligne gratuit', emptyTitle='Aucune facture pour l’instant',
        previewBtn='Aperçu et émettre', pngSaved='Image enregistrée', supportBtn='Soutenir',
        grossLabel='Sous-total brut', discLabel='Remise totale',
        supTitle='Soutenir le développeur', supTitleGlobal='Soutenir le développeur',
        supToss='Envoyer avec Toss', supBank='Envoyer directement sur un compte', supTabKr='🇰🇷 Corée', supClose='Fermer',
    ),
    'de': dict(
        lang='de', docTitle='Rechnungs-Generator · Kostenlose Rechnungen und Lieferscheine online', title='Rechnungs-Generator',
        tabCreate='Neue Rechnung', tabHistory='Verlauf', docInvoice='Rechnung',
        colName='Position', colSpec='Spez.', colQty='Menge', colPrice='Preis', colAmount='Betrag',
        partySupplier='Aussteller', partyClient='Kunde', words='Gesamt 9,900 KRW',
        free='Gratis', tagService='Gratis', tagDiscount='Rabatt',
        issueDate='Ausstellung', memo='Notiz', unit=' KRW',
        clientPh='z. B. Hanjeol Handel', kindNormal='Normal',
        fxNote='Fülle zwei Felder, dann stimmen Betrag und Kurs automatisch.',
        zeroWords='Gesamt 0 KRW (zzgl. MwSt.)', itemNamePh='Bezeichnung', favBtn='★ Favoriten',
        footer='Kostenloser Online-Rechnungs-Generator', emptyTitle='Noch keine Rechnung',
        previewBtn='Vorschau & ausstellen', pngSaved='Bild gespeichert', supportBtn='Unterstützen',
        grossLabel='Urspr. Zwischensumme', discLabel='Gesamtrabatt',
        supTitle='Entwickler unterstützen', supTitleGlobal='Entwickler unterstützen',
        supToss='Mit Toss senden', supBank='Direkt auf ein Konto senden', supTabKr='🇰🇷 Korea', supClose='Schließen',
    ),
}


def drain(ctx):
    while True:
        try:
            if not ctx.execute_pending_job():
                break
        except Exception:
            break


class Case:
    def __init__(self, lang=None, nav=None, plan=None, geo_cache=None, no_fetch=False):
        html = open(HTML_PATH, encoding='utf-8').read()
        m = re.search(r'<body([^>]*)>(.*)</body>', html, re.S)
        body_attrs, body_html = m.group(1).strip(), m.group(2)
        self.script = re.search(r'<script>(.*?)</script>', html, re.S).group(1)

        ctx = self.ctx = quickjs.Context()
        ctx.eval(STUB)
        if nav is not None:
            ctx.eval(PRELUDE)
            ctx.eval('setLanguage(%s);' % json.dumps(nav))
            ctx.eval('setFetchPlan(%s);' % json.dumps(plan or []))
            if no_fetch:
                ctx.eval('globalThis.fetch = undefined;')
        if geo_cache:
            ctx.eval('sessionStorage.setItem("geo_country", %s);' % json.dumps(geo_cache))
        if lang:
            ctx.eval('localStorage.setItem("ui_lang", %s);' % json.dumps(lang))
        ctx.eval('__load(%s, %s);' % (json.dumps(body_attrs), json.dumps(body_html, ensure_ascii=False)))
        ctx.eval('globalThis.__invoiceTest = {};')
        ctx.eval(self.script)
        ctx.eval(I18N)
        force_guest(ctx)   # 이 스위트는 설정이 아직 비어 있는 상태의 문구를 검사한다
        drain(ctx)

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


def run(name, build, steps):
    """steps = [(이름, js)] 순서대로 실행하고 결과를 모은다."""
    try:
        c = build()
    except Exception as e:
        return ['[%s] LOAD ERROR: %s' % (name, e)], 0, 0
    try:
        for item in steps:
            label, js = item if isinstance(item, (tuple, list)) else ('', item)
            c.step(js)
    except Exception as e:
        return ['[%s] STEP ERROR: %s' % (name, e)], 0, 0
    res = c.result()
    fails = ['[%s] %s | %s' % (name, f['name'], f['detail']) for f in res['fails']]
    print('  %-24s %3d/%3d' % (name, res['pass'], res['total']))
    return fails, res['total'], res['pass']


def main():
    total = passed = 0
    fails = []

    print('사전 · 판별 규칙')
    f, t, p = run('dictionary + detect', lambda: Case(lang='ko'),
                  [('dict', '__I.checkDict();'), ('detect', '__I.checkDetect();')])
    fails += f; total += t; passed += p

    print('언어별 화면 · 계산서 · PNG · 후원')
    for lang in ('ko', 'en', 'ja', 'zh', 'es', 'fr', 'de'):
        exp = json.dumps(EXP[lang], ensure_ascii=False)
        f, t, p = run(lang, (lambda l=lang: Case(lang=l)), [
            ('ui', '__I.checkUi(%s);' % exp),
            ('sheet', '__I.checkSheet(%s);' % exp),
            ('png', '__I.checkPng(%s);' % exp),
            ('support', '__I.checkSupport(%s);' % exp),
        ])
        fails += f; total += t; passed += p

    print('언어 전환 · 저장')
    f, t, p = run('switch', lambda: Case(lang='en'), [('switch', '__I.checkSwitch();')])
    fails += f; total += t; passed += p

    print('부팅 기본 언어 · GeoIP')
    boots = [
        ('ko-KR 브라우저', 'ko-KR', None, 'ko'),
        ('en-US 브라우저', 'en-US', None, 'en'),
        ('ja-JP 브라우저', 'ja-JP', None, 'ja'),
        ('zh-TW 브라우저', 'zh-TW', None, 'zh'),
        ('es-MX 브라우저', 'es-MX', None, 'es'),
        ('fr-CA 브라우저', 'fr-CA', None, 'fr'),
        ('de-AT 브라우저', 'de-AT', None, 'de'),
        ('ru-RU 브라우저 → en', 'ru-RU', None, 'en'),
        ('저장값 ja > 브라우저 en-US', 'en-US', 'ja', 'ja'),
        ('저장값 de > 브라우저 ko-KR', 'ko-KR', 'de', 'de'),
        ('저장값 fr > 브라우저 es-ES', 'es-ES', 'fr', 'fr'),
    ]
    for name, nav, stored, want in boots:
        f, t, p = run(name, (lambda n=nav, s=stored: Case(lang=s, nav=n, plan=[{'reject': True}, {'reject': True}])), [
            ('boot', 'eq("부팅 언어", __invoiceTest.api.langState().lang, "%s");' % want),
            ('html', 'eq("html lang", document.documentElement.getAttribute("lang"), "%s");' % want),
            ('select', 'eq("선택기 값", document.getElementById("langSel").value, "%s");' % want),
        ])
        fails += f; total += t; passed += p

    # en 브라우저 + KR IP → 한국어, 이후 국가별 자동 전환/수동 고정
    f, t, p = run('GeoIP 자동 전환', lambda: Case(nav='en-US', plan=[{'body': '{"ip":"1.1.1.1","country":"KR"}'}]), [
        ('geo', '__I.checkGeo();'),
    ])
    fails += f; total += t; passed += p

    # 언어 선택기 change 이벤트
    f, t, p = run('언어 선택기', lambda: Case(lang='ko'), [
        ('change', '''
var s = document.getElementById("langSel");
eq("옵션 값 순서", Array.prototype.map.call(s.querySelectorAll("option"), function(o){ return o.value; }).join(","), "ko,en,ja,zh,es,fr,de");
s.value = "es";
__fire(s, "change");
eq("change 후 언어", __invoiceTest.api.langState().lang, "es");
eq("change 후 저장", localStorage.getItem("ui_lang"), "es");
eq("change 후 제목", document.title, __invoiceTest.api.tr("app.docTitle"));
eq("change 후 단위", String(document.getElementById("tGrand").textContent).indexOf("KRW") >= 0 ? "yes" : "no", "yes");
'''),
    ])
    fails += f; total += t; passed += p

    # 저장값이 깨진 경우 브라우저 언어로 복구
    f, t, p = run('잘못된 저장값', lambda: Case(lang='pt-BR', nav='fr-FR', plan=[{'reject': True}, {'reject': True}]), [
        ('bad', 'eq("잘못된 저장값은 무시", __invoiceTest.api.langState().lang, "fr");'),
    ])
    fails += f; total += t; passed += p

    print()
    print('TOTAL %d  PASS %d  FAIL %d' % (total, passed, total - passed))
    for x in fails:
        print('  FAIL:', x)
    return 0 if passed == total else 2


if __name__ == '__main__':
    sys.exit(main())
