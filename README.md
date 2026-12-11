# 🧾 계산서 발행기 (웹 버전)

무료 온라인 계산서·거래명세서 발행기 — 회원가입 없이 브라우저에서 바로 쓰고, 입력한 내용은 기본으로 이 브라우저(localStorage)에만 저장됩니다. 원하면 **Google·이메일 로그인으로 폰과 PC를 자동 동기화**할 수 있습니다(선택).

- 주소: <https://progress-kim.github.io/invoice-maker-web/>
- 단일 파일: `index.html` (CSS·JS·아이콘 모두 인라인, 기본 외부 라이브러리 0개)
- 주제: 거래명세서 / 청구서 / 간이영수증, 부가세 별도·포함·면세, 일반·서비스·할인(품목별 개별 할인 + 전체 할인, 금액·퍼센트, 여러 단계 연속 할인) 표기, 품목 즐겨찾기, **11개 통화 환율·환산과 목표 합계 역산**, 빨간 도장 미리보기, 2x PNG 저장, 다크 모드, 7개 국어(한·영·일·중·스페인·프랑스·독일)
- 선택 기능: 게스트(로그인 없음) 그대로 + Firebase 로그인·Firestore 클라우드 동기화
- 디자인: **토스 스타일** — `#F2F4F6` 회색 바탕, 22~26px 둥근 흰 카드, `#3182F6` 토스 블루, `#191F28`·`#4E5968`·`#8B95A1` 글자 위계, 파스텔 아이콘 타일·알약 배지, 둥근 사각형 그라데이션 로고, 알약형 탭. 입력 화면과 미리보기 문서·2x PNG가 같은 톤을 씁니다(라이트·다크 모두).
- 글꼴: **Pretendard 계열 산세리프 한 가지**로 통일하고 숫자는 `tabular-nums`(고정폭 숫자)로 맞춥니다. 입력칸·금액·문서 어디에도 고정폭(monospace) 글꼴을 쓰지 않습니다.

## 디자인 (토스 스타일)

| 쓰임 | 색 |
| --- | --- |
| 바탕 | `#F2F4F6` |
| 카드 | `#FFFFFF`, 둥근 모서리 22~24px, `0 2px 12px rgba(25,31,40,.04)` |
| 기본(토스 블루) | `#3182F6` · 눌렀을 때 `#1B64DA` · 옅은 배경 `#E8F3FF` |
| 글자 | `#191F28` / `#4E5968` / `#8B95A1` |
| 할인·경고 | `#F04452` · 배경 `#FEECEE` |
| 서비스·성공 | `#00A854` · 배경 `#E8FAF0` |
| 입력칸 | 배경 `#F9FAFB`, 테두리 `#E5E8EB`, 초점 `#3182F6` + 3px 옅은 링 |

- 색·모서리·그림자는 `:root` 변수(`--paper`, `--sheet`, `--navy`, `--stamp`, `--ok`, `--line`, `--field`, `--r`, `--shadow`, 아이콘 타일 `--t-*`)에 모여 있고, 다크 모드는 `prefers-color-scheme`에서 같은 이름으로 값만 바꿉니다.
- 미리보기 문서는 흰 종이에 `#F2F4F6` 공급자·공급받는 자 카드, 머리글 띠가 있는 표, 합계 배너로 그리고, **2x PNG도 같은 규칙으로 캔버스에 직접 그립니다**(`exportPNG`). 문서 머리의 파란 문서 아이콘 타일, 공급자/공급받는 자 제목의 아이콘 칩, 문서번호 알약, 파란 합계 띠가 HTML 미리보기와 PNG에서 같은 모양으로 나옵니다.
- 도장은 토스 레드(`#F04452`)로 또렷하게 찍히고, 문서 안에서는 공급자 카드 오른쪽 아래에 놓입니다(네 글자 상호는 2×2로).

### 아이콘

- 24px 격자·2px 둥근 선의 **인라인 SVG 스프라이트**(`<svg class="svg-defs">` 안 `<symbol id="i-…">`)를 쓰고, 화면에서는 `<svg class="ic"><use href="#i-…"/></svg>`로 부릅니다. 외부 라이브러리는 없습니다.
- 섹션 제목은 **파스텔 아이콘 타일**과 짝을 이룹니다: 서류 `#E8F3FF`/`#3182F6`, 공급받는 자 `#EEF2FF`/`#4F46E5`, 품목 `#E8FAF0`/`#00A854`, 환율 `#FFF7E6`/`#F59E0B`, 금액 `#E4F8F4`/`#0BA98B`, 메모 `#F1F3F6`/`#6B7684`.
- 탭·상단 버튼·모달 바·내역 카드 버튼처럼 **글자가 JS나 번역으로 바뀌는 버튼**은 아이콘을 `::before` + CSS 마스크(`--i-…`)로 그려서 글자가 바뀜도 아이콘이 살아남게 했습니다.

## 언어 (한국어 · English · 日本語 · 简体中文 · Español · Français · Deutsch)

- 헤더의 `KO / EN / JA / ZH / ES / FR / DE` 선택기로 바꾸며, 고른 언어는 `localStorage.ui_lang` 에 남아 다음 방문에도 유지됩니다.
- 고르지 않았다면 브라우저 언어(`navigator.language`)로 먼저 정하고, 접속 국가(IP) 확인 결과가 도착하면 그 국가에 맞춰 한 번 더 바꿉니다.
  - `KR`→한국어, `JP`→일본어, `CN·TW·HK·MO`→중국어, 스페인어권 21개국→스페인어, `FR·BE·MC·LU`→프랑스어, `DE·AT·CH·LI`→독일어, 그 밖의 국가→영어
- 화면 문구뿐 아니라 **미리보기 계산서와 2x PNG**의 문서명·표 머리글·공급자/공급받는 자·부가세·합계 문장(`일금 …원정` / `Total … KRW` / `合計 …ウォン` / `合计 …韩元` …)까지 함께 번역됩니다.
- 문구는 `index.html` 안 `I18N` 한 곳에 모여 있어 새 언어를 추가할 때 `LANGS` 와 `I18N` 만 늘리면 됩니다.

## 통화 (11종)

| 통화 | 기호 | 소수 자리 | 기본 환율(1단위=원) |
| --- | --- | --- | --- |
| KRW 원화 | ₩ | 0 | 1 |
| USD 미국 달러 | $ | 2 | 1,345 |
| CNY 중국 위안 (`RMB` 로 저장된 옛 데이터도 그대로 읽음) | ¥ | 2 | 186 |
| EUR 유로 | € | 2 | 1,450 |
| JPY 일본 엔 | ¥ | 0 | 8.9 |
| GBP 영국 파운드 | £ | 2 | 1,700 |
| CAD 캐나다 달러 | C$ | 2 | 965 |
| AUD 호주 달러 | A$ | 2 | 880 |
| HKD 홍콩 달러 | HK$ | 2 | 172 |
| TWD 대만 달러 | NT$ | 0 | 41.5 |
| SGD 싱가포르 달러 | S$ | 2 | 1,000 |

- **품목 단가 통화**: 품목 줄의 통화를 바꾸면 그 통화 단가로 입력하고 원화 단가로 환산합니다.
- **환율 보드(04)**: 처음에는 KRW·USD·CNY 세 칸이지만 **고정이 아닙니다**. 칸마다 붙은 통화 선택에서 11개 통화 중 아무거나 고르고(이미 보이는 통화를 고르면 두 칸이 자리를 맞바꿈), `×`로 빼고(최소 한 칸은 남김), `＋ 통화`로 더합니다. 보이는 외화마다 `1 EUR = 1,450원` 환율 칸이 따라 생기고, 두 칸에 금액을 넣으면 나머지 칸과 환율이 자동으로 맞춰집니다. 원화 칸을 빼도 환율은 원화 기준(`per`)으로 남아 있어 품목 통화·표시 통화·역산은 그대로 동작합니다.
- **표시 통화 / 보조 표시 통화**: 금액 블록에서 고르면 합계·미리보기 HTML·2x PNG 가 그 통화로 표시되고, 원화 기준 금액과 보조 통화(`≈ $8.18`)가 함께 적힙니다. 발행한 계산서는 **발행 시점의 환율**을 저장해 두므로 나중에 환율이 바뀌어도 금액이 흔들리지 않습니다.
- 목표 합계 역산도 표시 통화로 넣을 수 있습니다(예: €1,000 → 단가 배분).
- 환율과 보드에 놓인 통화 목록은 `localStorage.fx_rates`(`{ usdKrw, rmbKrw, per: {…}, board: [ … ] }`)에 남고, 로그인하면 클라우드에도 함께 맞춰집니다. 예전 저장값(`usdKrw`, `rmbKrw`, `per`, `RMB` 별칭, `board` 없음)은 그대로 읽습니다. 외부 환율 API는 쓰지 않습니다(오프라인·개인정보 보호).

## 클라우드 동기화 (선택)

배포본(`index.html`)에는 이미 Firebase 웹 앱 설정(`FIREBASE_CONFIG`, 프로젝트 `invoice-maker-web-8af43`)이 들어 있습니다. 로그인하지 않으면 지금처럼 게스트 모드이고, 헤더의 👤 버튼에서 Google·이메일로 로그인하면 폰과 PC가 자동 동기화됩니다. `FIREBASE_CONFIG` 값을 비우면 Firebase SDK도 내려받지 않아 부팅이 그대로 빠르고, 계정 모달에는 `클라우드 동기화 준비 중` 안내만 보입니다.

다른 Firebase 프로젝트로 옮기려면:

1. <https://console.firebase.google.com/> 에서 **프로젝트 만들기**
2. **프로젝트 설정 → 내 앱 → 웹 앱(`</>`)** 추가 → `firebaseConfig` 값 복사
3. `index.html` 안 `FIREBASE_CONFIG` 에 그대로 붙여넣기

   ```js
   var FIREBASE_CONFIG = {
     apiKey: 'AIzaSy...',
     authDomain: 'my-project.firebaseapp.com',
     projectId: 'my-project',
     storageBucket: 'my-project.appspot.com',
     messagingSenderId: '1234567890',
     appId: '1:1234567890:web:abcdef'
   };
   ```

4. **Authentication → 시작하기** 에서 `Google` 과 `이메일/비밀번호` 사용 설정
5. **Authentication → 설정 → 승인된 도메인** 에 `progress-kim.github.io` (테스트용 `localhost` 포함) 추가
6. **Firestore Database** 만들기 → 규칙에 이 저장소의 `firestore.rules` 내용을 붙여넣고 **게시**

   ```
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       match /users/{userId}/app/{docId} {
         allow read, write: if request.auth != null && request.auth.uid == userId;
       }
       match /{document=**} { allow read, write: if false; }
     }
   }
   ```

   CLI로 올리려면 `firebase deploy --only firestore:rules`.

### 어떻게 동작하나

- 로그인하지 않아도 모든 기능은 그대로이고 데이터는 `localStorage`에 남습니다.
- 로그인하면 `users/{uid}/app/state` **문서 하나**를 읽어 로컬 데이터와 합친(merge) 뒤 양쪽에 다시 씁니다. 로그인 1회당 읽기 1·쓰기 1이라 무료 티어에서도 가볍습니다.
  - 계산서: `id` 기준 합집합, 같은 `id`면 `updatedAt`(없으면 `savedAt`/`createdAt`)이 최신인 쪽
  - 즐겨찾기: `name + spec + 통화 + 종류` 기준 중복 제거 (최대 50개)
  - 내 정보: 클라우드 값 우선, 빈 칸만 로컬로 보충 (클라우드가 비어 있으면 로컬 편집분 유지)
  - 삭제: `deleted` 에 삭제 시각을 남겨 다른 기기의 옛 사본이 되살아나지 않게 함
- 로그인 중 저장·수납 표시·삭제·즐겨찾기·내 정보 변경은 **600ms 디바운스** 후 한 번만 올립니다.
- 로그아웃해도 로컬 데이터는 그대로 두고 클라우드 쓰기만 멈춥니다.
- SDK(`firebase-app/auth/firestore-compat.js` 10.14.1)는 `apiKey`가 있을 때만, 첫 화면을 그린 뒤(계정 모달을 열 때 또는 부팅 직후) 비동기로 불러옵니다. 오프라인이면 게스트 모드로 계속 동작합니다.

### 알아 둘 점

- 한 문서(1MB)에 들어가는 만큼만 동기화됩니다. 계산서 수백 건까지는 문제없고, 그 이상은 사용자별 하위 컬렉션으로 나누는 편이 좋습니다.
- 두 기기에서 **동시에** 같은 계산서를 고치면 나중에 저장된 쪽(`updatedAt`)이 남습니다.
- `FIREBASE_CONFIG`의 `apiKey`는 웹 앱 식별자라 공개되어도 되지만, 꼭 `firestore.rules` 를 게시해 본인만 자기 문서에 접근하도록 두세요.
- 18세 미만이거나 계정을 만들고 싶지 않다면 그냥 게스트 모드로 쓰면 됩니다. 로그인은 선택입니다.

## 후원 링크 넣기 (1분)

`index.html` 안의 `SUPPORT_CONFIG` 한 곳만 고치면 됩니다.

```js
var SUPPORT_CONFIG = {
  kr: {
    tossUrl: 'https://toss.me/아이디',            // 토스 송금 링크
    kakaoUrl: 'https://qr.kakaopay.com/xxxxxxx',  // 카카오페이 송금 링크
    banks: [                                      // 계좌는 여러 개 · 각각 복사 버튼
      { bankName: '토스뱅크', accountNumber: '1001-8520-7715', accountHolder: '김승빈' },
      { bankName: '카카오뱅크', accountNumber: '7777-02-7043424', accountHolder: '김승빈' }
    ]
  },
  global: {
    buyMeACoffeeUrl: 'https://www.buymeacoffee.com/아이디',
    kofiUrl: 'https://ko-fi.com/아이디',
    paypalUrl: 'https://paypal.me/아이디'
  }
};
```

- `banks` 배열에 넣은 계좌가 국내 후원 탭에 한 줄씩 표시되고, 줄마다 `복사` 버튼과 `토스뱅크 계좌번호를 복사했어요` 같은 안내가 나옵니다.
- 예전처럼 계좌 하나만 쓸 때는 `banks`를 빼고 `bankName` / `accountNumber` / `accountHolder`를 채우면 그대로 동작합니다.
- 값을 `''`로 두면 해당 버튼은 **“링크 준비 중” / “Coming soon”** 비활성 카드로 표시됩니다. 깨진 링크(`href="#"`)는 생기지 않습니다.
- `http://` 또는 `https://`로 시작하는 주소만 링크로 쓰입니다.
- 후원 모달은 접속 국가(IP)를 한 번 확인해 **국내 후원 / Global** 탭을 자동으로 골라 열어 줍니다. 방문자는 언제든 탭을 바꿀 수 있습니다.

접속 국가 확인 순서: `sessionStorage.geo_country` 캐시 → `https://api.country.is/` (2.5초 제한) → `https://ipapi.co/country/` → 브라우저 언어(`ko*` → 국내) → 해외.

## GitHub Pages 켜기

1. 이 폴더를 `invoice-maker-web` 저장소로 push
2. GitHub → **Settings → Pages**
3. **Build and deployment → Source: Deploy from a branch**, Branch: `main` / 폴더: `/ (root)` → **Save**
4. 1~2분 뒤 `https://<아이디>.github.io/invoice-maker-web/` 접속

`.nojekyll` 파일이 있어 Jekyll 처리 없이 그대로 올라갑니다.

> 카톡·SNS 공유 미리보기에 큰 이미지를 넣고 싶다면 `og-image.png`(권장 1200×630)을 추가하고 `<head>`에 `<meta property="og:image" content="https://progress-kim.github.io/invoice-maker-web/og-image.png">` 한 줄을 넣으면 됩니다.

## 로컬에서 보기

```bash
python3 -m http.server 8000
# http://localhost:8000/
```

> `file://`로 열어도 화면은 뜨지만, 그 경우 클립보드 복사와 GeoIP 요청이 브라우저 보안 정책에 막힐 수 있습니다.

## 할인 (품목별 개별 할인 + 전체 할인)

### 이미 올린 품목에 바로 거는 개별 할인 (여러 단계 연속)

- 일반(`일반`) 품목 줄마다 단가 아래에 **할인** 칸이 있고, 단계마다 `금액` / `%`를 고릅니다. 이미 올린 상품에도 그대로 걸 수 있습니다.
- `+ 할인 추가`로 단계를 얼마든지 더하고, `×`로 아무 단계나 뺄 수 있습니다. 마지막 단계까지 빼면 빈 칸 한 줄로 돌아갑니다.
- 단계는 **원본 금액에 차례로 겹쳐** 적용됩니다(`%`는 그 시점 금액의 `round(금액 × %/100)`, `금액`은 원화 그대로, 단계마다 0원 아래로 내려가지 않음). 그래서 100,000원에 8% 다음 10%는 `100,000 → 92,000 → 82,800`(총 -17,200)이고, 18,000을 빼는 한 번의 18%와는 다릅니다.
- 미리보기 줄에 `8% → 10% · −17,200 → 82,800`처럼 단계·할인액·할인 후 금액이 바로 보이고, 줄 금액·합계도 즉시 바뀝니다.
- 미리보기 HTML·2x PNG에는 품명 아래 `할인 8% → 10% (-17,200)`(한 단계면 `할인 10% -6,053`)이 작은 빨간 글씨로 붙고, 금액 칸에는 할인 후 금액이 들어갑니다.
- 품목별 할인은 `itemDiscounts: [{ value, mode }]`(순서대로) 로 저장되고, 예전 필드 `itemDiscount` + `itemDiscountMode`도 첫 단계로 함께 채워 둡니다. 즐겨찾기(★)·localStorage·클라우드 동기화에 그대로 실리며, 예전 저장본·즐겨찾기(단계 배열 없음)는 `itemDiscount` 한 단계로 읽어 금액이 똑같이 나옵니다.

### 계산서 전체 할인 줄

- 품목 줄의 종류를 `할인`으로 바꾸면 옆에 **할인 방식** 선택(`금액` / `%`)이 나타납니다. `금액`은 할인액을 원화로 넣고, `%`는 할인율(0~100)을 넣습니다.
- 여러 할인 줄을 넣을 수 있고, **퍼센트 할인은 품목별 할인을 뺀 일반 품목 합계**를 기준으로 계산합니다. 그래서 금액 할인과 퍼센트 할인을 어떤 순서로 놓아도 합계가 같습니다.
- 부가세는 할인 후 공급가액에 붙습니다(기존과 같음). 미리보기 HTML·2x PNG에는 `품명 (10%)`와 빨간 `-10,000`으로 표시됩니다.
- **목표 합계 역산**은 품목별 할인(여러 단계 포함)과 전체 할인을 모두 반영합니다. 줄마다 `순액 = 줄 금액에 단계 할인을 차례로 적용한 금액`(`calcItemNetFromGross`)으로 두고 전체 할인을 되돌려 일반 합계 목표를 구한 뒤, 비중대로 나눠 단가 ±1원으로 반올림 차이까지 흡수해 목표 합계를 정확히 맞춥니다. 순액은 단가가 늘면 줄지 않는 함수라 단계가 섞여 있어도 이분 탐색으로 풀립니다. 품목이 전부 100% 할인이거나 전체 할인율 합이 100% 이상이면 안내 문구를 보여 줍니다.
- 즐겨찾기(★)도 할인 방식을 함께 저장·복원하고, 예전에 저장한 계산서·즐겨찾기(`discountMode` 없음)는 금액 할인으로 읽습니다.

### 합계 칸의 `정가 합계` · `총 할인`

- 할인이 하나라도 걸려 있으면 편집 화면 **05 금액** 칸과 미리보기 HTML·2x PNG의 요약 칸에서 `공급가액` 바로 위에 두 줄이 붙습니다: `정가 합계`(품목별·전체 할인 전 단가×수량 합)와 `총 할인`(품목별 할인 + 전체 할인, 빨간 `-금액`).
- `discountBreakdown(items)`가 `{ gross, item, invoice, total }`을 한 번에 구합니다. `정가 합계 - 총 할인`은 할인 후 품목 합계(부가세 별도면 공급가액, 포함이면 합계금액)와 같습니다.
- 표시 통화가 외화면 발행 시점 환율로 환산해 보여 주고(`dispMoney`), 할인이 0인 계산서는 두 줄을 숨겨 요약 칸이 예전과 똑같습니다.
- 7개 국어 라벨: 정가 합계 = `Original` / `定価小計` / `原价小计` / `Subtotal orig.` / `Sous-total brut` / `Urspr. Summe`, 총 할인 = `Total discount` / `割引合計` / `总折扣` / `Descuento total` / `Remise totale` / `Gesamtrabatt`.

## 테스트

```bash
python3 tests/check_static.py   # 메타데이터·마크업·후원/계정 설정·i18n 키 정적 검사
python3 tests/run_core.py       # 기존 발행기 기능 회귀 + 통화 11종·보드 자유 선택 + 할인(품목별·연속 단계·전체)·정가 합계·총 할인·역산 + 게스트 모드 (833개)
python3 tests/run_support.py    # GeoIP 분기·후원 모달·계좌 복사 (345개)
python3 tests/run_i18n.py       # 7개 국어 사전·판별·화면·계산서·PNG·정가 합계/총 할인 라벨 (640개)
python3 tests/run_auth.py       # 배포본 설정·로그인·클라우드 동기화·merge·디바운스 (393개)
```

QuickJS(`pip install quickjs`)와 DOM 스텁(`tests/domstub.js`)으로 브라우저 없이 실행합니다.

화면을 눈으로 확인하려면 (Playwright 설치 환경):

```bash
python3 tests/capture_i18n.py   # 320/360/1280px 넘침 검사 + 언어별 스크린샷·PNG
python3 tests/verify_browser.py # 데스크톱·390px 헤드리스 크롬에서 보드 자유 선택·빼기·맞바꾸기 + 합계 칸 정가 합계/총 할인 확인 (콘솔 오류 0)
python3 tests/verify_itemdisc.py # 데스크톱·390px에서 품목별 할인 단계 추가·빼기·미리보기·계산서 배지 확인 (콘솔 오류 0)
```

## 파일

```
index.html            앱 전체 (배포 대상)
firestore.rules       Firestore 보안 규칙 (클라우드 동기화용 · 선택)
.nojekyll             GitHub Pages 용
tests/                정적 검사 + QuickJS 회귀 테스트 (run_auth.py 는 Firebase 대역 포함)
                      verify_browser.py 는 실제 크롬 확인용(선택)
```

## 개인정보

- 로그인하지 않으면 계산서·상인 정보는 `localStorage`에만 저장되며 어디로도 전송되지 않습니다.
- 로그인하면 동기화를 위해 같은 내용이 **본인 Firebase 프로젝트의 `users/{본인uid}/app/state`** 에만 저장되고, 다른 사람은 읽을 수 없습니다(위 규칙). 로그아웃하면 전송이 멈춥니다.
- 후원 모달을 열 때(정확히는 페이지 로드 시) 접속 국가 확인을 위해 IP가 `api.country.is`(실패 시 `ipapi.co`)에 한 번 조회되고, 결과 국가 코드만 `sessionStorage`에 남습니다.
- Firebase를 설정하지 않으면 외부로 나가는 요청은 위 국가 확인뿐입니다.
