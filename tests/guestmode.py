"""게스트(설정 없음) 모드를 테스트에서 재현하는 공용 도우미.

배포본 index.html 의 FIREBASE_CONFIG 에는 실제 Firebase 웹 앱 설정
(프로젝트 invoice-maker-web-8af43)이 들어 있다. 설정이 비어 있을 때의
동작(게스트 우선 · SDK 미로딩 · "준비 중" 안내)을 검사하는 스위트는
부팅 직후 설정을 비우고 authBoot() 를 다시 불러 그 상태를 만든다.

    from guestmode import force_guest
    force_guest(ctx)          # ctx.eval(script) 다음, drain 앞에서
"""

UNCONFIGURED = ("{ apiKey: '', authDomain: '', projectId: '', "
                "storageBucket: '', messagingSenderId: '', appId: '' }")


def force_guest(ctx):
    """설정을 비우고 게스트 모드로 다시 부팅한다 (배포본 값은 건드리지 않음)."""
    ctx.eval('__invoiceTest.api.setFirebaseConfig(%s); '
             '__invoiceTest.api.authBoot();' % UNCONFIGURED)
