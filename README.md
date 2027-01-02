# Frame Market Frontend

사용자가 직접 제작한 프레임을 등록하고, 다른 사용자가 원하는 프레임을
선택해 구매할 수 있는 마켓플레이스의 프론트엔드입니다.

현재 프레임 편집기, PNG 다운로드, 공개 상품 목록 및 상세 조회,
회원가입·로그인 및 세션 기반 인증 기능을 구현했습니다.

- [Backend Repository](https://github.com/kimchanhee0309/frame-market-be)

## 기술 스택

| 구분 | 기술 |
|---|---|
| Language | TypeScript |
| Framework | Next.js 16, React 19 |
| Routing | Next.js App Router |
| Styling | Tailwind CSS |
| Server State | TanStack Query v5 |
| Validation | Zod v4 |
| Image Processing | Canvas API |
| Testing | Jest, React Testing Library, User Event |
| Test Environment | jsdom |
| Code Quality | ESLint, TypeScript |

## 주요 기능

| 기능 | 구현 내용 |
|---|---|
| 프레임 편집기 | 사진 업로드, 확대 및 드래그 위치 조절 |
| 이미지 다운로드 | 편집 상태를 반영한 PNG 이미지 생성 |
| 상품 목록 | 공개 상품 조회 및 페이지네이션 |
| 상품 상세 | 상품 정보 조회 및 예외 상황 처리 |
| 회원가입 | 입력값 검증, 이메일 중복 처리 |
| 로그인 | 세션 기반 인증 및 로그인 상태 유지 |
| 로그아웃 | 세션 종료 및 사용자별 캐시 초기화 |
| 요청 제한 | 인증 요청 제한에 따른 카운트다운 |
| 공통 Header | 인증 상태에 따른 메뉴 및 내비게이션 관리 |

## 페이지 구성

| 경로 | 설명 |
|---|---|
| `/` | 프레임 편집기 |
| `/frames` | 프레임 상품 목록 |
| `/frames/[frameId]` | 프레임 상품 상세 |
| `/signup` | 회원가입 |
| `/login` | 로그인 |

## 프로젝트 구조

기능별로 디렉터리를 구성하고 MVC 패턴의 역할 분리를 적용했습니다.

```text
src/
├── app/
│   ├── frames/
│   ├── login/
│   ├── signup/
│   ├── layout.tsx
│   ├── page.tsx
│   └── providers.tsx
├── components/
│   └── Header.tsx
├── features/
│   ├── auth/
│   │   ├── models/
│   │   ├── controllers/
│   │   └── views/
│   ├── frame-editor/
│   └── frame-products/
└── lib/
    └── api-client.ts
```

| 계층 | 역할 |
|---|---|
| Model | 데이터 구조 정의, 입력값 검증, API 통신 및 캐시 관리 |
| Controller | Custom Hook을 통한 상태 관리 및 사용자 이벤트 처리 |
| View | 사용자 인터페이스 렌더링 및 상호작용 |
| App Router | 페이지 구성 및 라우팅 |
| Lib | 공통 API 클라이언트 및 공유 로직 |

화면과 비즈니스 로직의 결합도를 낮추고,
각 계층을 독립적으로 테스트할 수 있도록 구성했습니다.

## 회원가입 및 로그인

### 인증 API 연동

| Method | Endpoint | 설명 |
|---|---|---|
| POST | `/api/auth/signup` | 회원가입 |
| POST | `/api/auth/login` | 로그인 |
| GET | `/api/auth/me` | 현재 인증 사용자 조회 |
| POST | `/api/auth/logout` | 로그아웃 |

백엔드의 PostgreSQL 기반 세션 인증 방식을 사용합니다.

인증 요청에 `credentials: "include"` 옵션을 적용하여
브라우저가 세션 쿠키를 함께 전송하도록 구성했습니다.

회원가입 성공 후에는 로그인 화면으로 이동할 수 있도록 안내하며,
로그인 성공 시 상품 목록 페이지로 이동합니다.

### Zod 기반 입력값 검증

잘못된 입력값에 대한 불필요한 API 요청을 줄이고,
사용자가 입력 오류를 즉시 확인할 수 있도록 Zod를 적용했습니다.

| 항목 | 검증 조건 |
|---|---|
| 이메일 | 이메일 형식, 최대 254자, 공백 제거 및 소문자 변환 |
| 표시명 | 2~20자, 제어 문자 제한 |
| 회원가입 비밀번호 | 15~128자, 공백만으로 구성된 값 제한 |
| 비밀번호 확인 | 입력한 비밀번호와 일치 여부 |
| 로그인 비밀번호 | 1~128자 |

- 유니코드 NFC 정규화 적용
- 유니코드 코드 포인트 기준 문자열 길이 검증
- 입력 오류 발생 시 첫 번째 오류 필드로 포커스 이동
- 중복 이메일 응답을 이메일 필드 오류로 표시
- API 응답 데이터에 대한 런타임 검증

### TanStack Query 기반 인증 상태 관리

여러 페이지와 컴포넌트에서 동일한 인증 정보를 사용하기 위해
TanStack Query로 인증 상태를 관리합니다.

```text
페이지 진입
    ↓
GET /api/auth/me
    ↓
인증 상태 확인
    ├── 로그인 상태 → 사용자 정보 및 로그아웃 버튼 표시
    ├── 비로그인 상태 → 로그인 및 회원가입 링크 표시
    └── 조회 실패 → 오류 안내 및 재시도 제공
```

| Query Key | 역할 |
|---|---|
| `["auth", "me"]` | 현재 인증 사용자 정보 |
| `["private", userId]` | 사용자별 개인 데이터 캐시의 기본 키 |

- 새로고침 시 서버 세션을 통해 인증 상태 복원
- 브라우저에 다시 포커스가 돌아오면 인증 상태 재확인
- 동일한 인증 정보 조회 요청 공유
- 로그인 및 로그아웃 성공 시 인증 캐시 갱신

## 주요 문제 해결 과정

### 1. 지연된 API 응답에 의한 인증 상태 덮어쓰기 방지

#### 문제 상황

로그인 이전에 실행된 사용자 정보 조회 요청이
로그인 성공 이후에 완료될 경우,
새로운 인증 상태가 이전 응답으로 덮어써질 수 있습니다.

```text
기존 사용자 정보 조회 요청
        ↓
로그인 요청 성공
        ↓
인증 캐시 갱신
        ↓
기존 조회 요청의 지연 응답 도착
        ↓
비로그인 상태로 변경될 가능성
```

#### 해결 방법

TanStack Query의 `cancelQueries`와 `setQueryData`를 활용해
세션 변경 시 캐시 갱신 순서를 제어했습니다.

1. 진행 중인 인증 정보 조회 요청 취소
2. 진행 중인 개인 데이터 조회 요청 취소
3. 이전 사용자 관련 개인 캐시 제거
4. 새로운 인증 정보로 캐시 갱신

`AbortSignal`을 API 요청에 전달하여 진행 중인 요청도
취소할 수 있도록 구현했습니다.

#### 결과

로그인 및 로그아웃 이전에 시작된 요청의 지연 응답이
변경된 인증 상태를 덮어쓰지 않는 것을 테스트로 검증했습니다.

### 2. 계정 전환 시 이전 사용자 캐시 노출 방지

#### 문제 상황

동일한 브라우저에서 다른 계정으로 로그인할 경우,
이전 사용자의 개인 데이터가 캐시에 남아 있을 수 있습니다.

반대로 전체 캐시를 초기화하면 공개 상품 데이터까지 제거되어
불필요한 API 재요청이 발생할 수 있습니다.

#### 해결 방법

개인 데이터와 공개 데이터의 Query Key를 분리했습니다.

```ts
const authQueryKey = ["auth", "me"] as const;

const privateRoot = ["private"] as const;

function userQueryKey(userId: string) {
  return [...privateRoot, userId] as const;
}
```

- 로그인 및 로그아웃 시 개인 데이터 캐시 초기화
- 인증 사용자 재확인 시 다른 사용자의 캐시 제거
- 비로그인 상태 확인 시 전체 개인 캐시 제거
- 공개 상품 데이터 캐시 유지

#### 결과

테스트용 개인 데이터 캐시를 구성하여 계정 전환 및 세션 만료 시
이전 사용자 데이터가 제거되고 공개 상품 캐시는 유지되는 것을 검증했습니다.

### 3. 인증 조회 실패와 비로그인 상태 구분

#### 문제 상황

네트워크 장애나 서버 오류를 비로그인 상태로 처리하면
정상적인 세션이 존재하는 사용자에게도 로그인 화면이 표시되거나
개인 캐시가 불필요하게 삭제될 수 있습니다.

#### 해결 방법

HTTP 상태 코드와 서버 오류 코드를 함께 확인하도록 구현했습니다.

| 응답 | 처리 방식 |
|---|---|
| 200 | 인증 사용자 정보 반환 |
| 401 + UNAUTHENTICATED | 비로그인 상태 처리 |
| 네트워크 오류 | 기존 캐시 유지 및 재시도 제공 |
| 기타 서버 오류 | 오류 상태 표시 및 재시도 제공 |

인증 상태 조회가 성공하고 진행 중인 재조회까지 완료된 경우에만
사용자별 캐시 정리를 수행합니다.

로그아웃 요청 실패 시에도 인증 정보를 다시 조회하여
실제 서버 세션 상태를 확인합니다.

#### 결과

일시적인 통신 장애로 인한 잘못된 로그아웃 처리와
개인 캐시 삭제를 방지했습니다.

### 4. 중복 제출 및 인증 요청 제한 처리

#### 문제 상황

빠른 연속 클릭이나 반복 제출로 인해
동일한 인증 요청이 여러 번 발생할 수 있습니다.

또한 서버에서 요청을 제한한 경우 사용자가 재시도 가능한 시점을
알기 어렵다는 문제가 있습니다.

#### 해결 방법

- Mutation의 `isPending`을 활용한 제출 버튼 비활성화
- `useRef`를 활용한 연속 제출 차단
- `useIsMutating`을 활용한 로그아웃 진행 상태 공유
- 요청 제한 처리 로직을 `useAuthCooldown` Hook으로 분리

| HTTP Status | 처리 방식 |
|---|---|
| 429 | 요청 횟수 초과 안내 및 재시도 대기 |
| 503 | 요청 제한 기능 장애 안내 및 재시도 대기 |

서버가 `retryAfterSeconds`를 제공하는 경우
재시도 가능 시각을 계산하여 카운트다운을 표시합니다.

```text
인증 요청
    ↓
요청 제한 응답 수신
    ↓
재시도 가능 시각 계산
    ↓
제출 제한 및 남은 시간 표시
    ↓
대기 시간 종료
    ↓
재제출 허용
```

타이머 실행이 지연되더라도 실제 종료 시각을 기준으로
남은 시간을 다시 계산하도록 구현했습니다.

#### 결과

중복 제출과 제한 시간 내 반복 요청을 줄이고,
사용자가 재시도 가능한 시점을 확인할 수 있도록 개선했습니다.

## 공통 API Client

API 요청 및 오류 처리의 중복을 줄이기 위해
공통 API Client를 구현했습니다.

- GET 및 POST 요청 지원
- JSON 요청 및 응답 처리
- 세션 쿠키 전송 옵션 지원
- AbortSignal 기반 요청 취소
- HTTP 204 응답 처리
- Zod를 활용한 오류 응답 검증
- ApiError를 통한 HTTP 상태 및 서버 오류 코드 관리

## 테스트

Jest와 React Testing Library를 활용하여
Model, Controller, View 계층별 테스트를 작성했습니다.

### 테스트 환경

| 기술 | 사용 목적 |
|---|---|
| Jest | 테스트 실행 및 Mock 관리 |
| React Testing Library | 컴포넌트 및 Custom Hook 테스트 |
| User Event | 실제 사용자 상호작용 시뮬레이션 |
| jest-dom | DOM 상태 검증 |
| jsdom | 브라우저 환경 시뮬레이션 |
| Jest Fake Timers | 카운트다운 및 타이머 동작 검증 |
| V8 | 코드 커버리지 측정 |

### 테스트 결과

회원가입·로그인 기능 구현 완료 시점 기준입니다.

| 테스트 대상 | 테스트 개수 |
|---|---:|
| auth.cache.ts | 7 |
| auth.schema.ts | 50 |
| api-client.ts | 17 |
| auth.api.ts | 20 |
| useAuthCooldown.ts | 12 |
| useAuthController.ts | 9 |
| useSignupController.ts | 12 |
| useLoginController.ts | 13 |
| useLogoutController.ts | 10 |
| SignupView.tsx | 10 |
| LoginView.tsx | 12 |
| AuthStatus.tsx | 10 |
| Header.tsx | 10 |
| **Total** | **192** |

```text
Test Suites: 13 passed, 13 total
Tests:       192 passed, 192 total
Snapshots:   0 total
```

### 테스트 커버리지

| 측정 범위 | Statements | Branches | Functions | Lines |
|---|---:|---:|---:|---:|
| 인증 Model | 100% | 100% | 100% | 100% |
| 인증 Controller | 100% | 100% | 100% | 100% |
| 인증 View | 100% | 100% | 100% | 100% |
| 공통 API Client | 100% | 100% | 100% | 100% |
| 공통 Header | 100% | 100% | 100% | 100% |
| **Frontend 전체** | **43.03%** | **91.16%** | **69.23%** | **43.03%** |

측정 기준 커밋은 `520428c`입니다.

전체 커버리지는 `src` 디렉터리에서 App Router 및 타입 선언 파일을
제외한 범위를 기준으로 측정했습니다.

프레임 편집기와 상품 조회 기능의 자동화 테스트는
추후 별도로 추가할 예정입니다.

### 주요 검증 항목

#### 입력값 검증

- 이메일 형식 및 최대 길이
- 표시명과 비밀번호 길이 경계값
- 유니코드 정규화 및 허용되지 않은 문자
- 비밀번호 확인 일치 여부

#### 인증 API 및 캐시

- 세션 쿠키 전송 옵션
- 정상 및 비정상 API 응답 처리
- 인증 실패와 네트워크 장애 구분
- 계정 전환 시 개인 캐시 제거
- 공개 상품 캐시 유지
- 지연 응답에 의한 인증 상태 덮어쓰기 방지

#### Controller

- 회원가입 및 로그인 중복 제출 방지
- 인증 요청 제한 카운트다운
- 타이머 지연 및 컴포넌트 제거 시 정리
- 로그아웃 실패 시 인증 상태 재확인
- 세션 만료 및 재조회 실패 복구

#### View 및 사용자 상호작용

- 입력 필드 오류 표시 및 포커스 이동
- 요청 진행 상태에 따른 버튼 비활성화
- 인증 상태별 화면 렌더링
- 로그인 및 로그아웃 상태 변경
- 페이지별 Header 렌더링
- 내비게이션 접근성 및 오류 복구

### 테스트 실행

전체 테스트 실행

```bash
npm test
```

변경 감지 모드 실행

```bash
npm run test:watch
```

커버리지 측정

```bash
npm run test:coverage -- --runInBand
```

CI 환경 테스트 실행

```bash
npm run test:ci
```

커버리지 보고서는 다음 경로에서 확인할 수 있습니다.

```text
coverage/lcov-report/index.html
```

## 로컬 실행

### 패키지 설치

```bash
npm ci
```

### 환경 변수 설정

프로젝트 루트의 `.env.example`을 참고하여
`.env.local` 파일을 생성합니다.

```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:4000
```

### 개발 서버 실행

```bash
npm run dev
```

| 구분 | 주소 |
|---|---|
| Frontend | http://localhost:3000 |
| Backend | http://localhost:4000 |

상품 조회 및 인증 기능을 사용하려면 백엔드 서버가 실행되어 있어야
합니다. 백엔드의 FRONTEND_ORIGIN 설정도 프론트엔드 주소와
일치해야 합니다.

### 코드 품질 검사

```bash
npm run typecheck
npm run lint
npm run build
```
