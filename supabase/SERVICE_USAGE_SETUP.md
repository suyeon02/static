# 서비스 사용량 대시보드 설정

대시보드에서는 사이트 접속 횟수와 Supabase 프로젝트의 최근 24시간 API
요청 수를 확인할 수 있습니다. Supabase가 요청 수를 15분 단위로 집계하며,
STATIC 화면은 5분마다 새로 고침합니다. API 요청 수는 무료 플랜 한도
사용량이 아닙니다. 무료 플랜에서는 API 요청 수가 무제한입니다.

사이트 접속 횟수는 브라우저 탭 세션마다 한 번 집계합니다. 새로고침은
중복 집계하지 않으며, IP 주소나 계정 정보는 저장하지 않습니다. 기록은
한국 시간 기준 일별 합계로 저장됩니다. 집계 함수는 공개되어 있어 자동화된
요청으로 수치가 부풀려질 수 있으므로 참고용으로 사용하세요.

GitHub Pages는 공개 API로 대역폭 사용량을 제공하지 않습니다. Open-Meteo는
IP 주소 기준으로 요청을 제한하며 계정별 사용량 API를 제공하지 않습니다.
따라서 두 서비스의 실제 한도 사용량은 이 페이지에서 실시간으로 확인할 수
없고, 공개된 무료 한도만 표시합니다.

## Supabase 사용량 조회 설정

사용량 조회에는 Supabase Management API 토큰이 필요하며, STATIC에 로그인한
사용자 한 명만 조회할 수 있도록 제한되어 있습니다. 토큰은 Supabase Edge
Function 비밀값으로만 저장하세요. `VITE_` 환경 변수, `.env.local`, 저장소
파일에는 넣지 마세요.

1. Supabase 프로젝트 URL에서 프로젝트 참조값을 확인하고, 사용량을 조회할
   계정의 UUID를 **Authentication → Users**에서 확인합니다.
2. 프로젝트 분석 데이터를 읽을 권한이 있는 계정으로 Supabase Management
   API 개인용 액세스 토큰을 만듭니다. 토큰은 만든 계정의 권한을 따릅니다.
3. Supabase 대시보드의 **SQL Editor**에서
   `supabase/migrations/20261215000000_site_visit_counts.sql` 내용을 실행해
   방문 횟수 집계 테이블과 함수를 만듭니다.
4. 저장소 루트에서 Supabase CLI에 로그인하고 기존 프로젝트를 연결합니다.
   그런 다음 값을 Edge Function 비밀값으로 저장하고 두 함수를 배포합니다.
   아래 예시의 자리표시자를 실제 값으로 바꾸세요. 비밀값을 저장소에
   커밋하지 마세요.

   ```sh
   supabase login
   supabase link --project-ref YOUR_PROJECT_REF
   supabase secrets set MANAGEMENT_TOKEN="YOUR_MANAGEMENT_TOKEN" PROJECT_REF="YOUR_PROJECT_REF" SERVICE_USAGE_ADMIN_USER_ID="YOUR_AUTH_USER_UUID"
   supabase functions deploy service-usage
   supabase functions deploy track-site-visit --no-verify-jwt
   ```

함수의 JWT 검증은 활성화된 상태로 유지됩니다. 로그인한 사용자가
`SERVICE_USAGE_ADMIN_USER_ID`와 일치하는지 확인하고, 운영 사이트와 로컬
Vite 개발 주소에서만 사용량 조회를 허용합니다. `track-site-visit`만
로그인 전 방문도 기록하기 위해 JWT 검증을 끕니다. 이 함수는 합계만
증가시키며 개인 정보를 받거나 반환하지 않습니다. 사용량이 표시되지 않으면
토큰의 프로젝트 접근 권한과 Supabase 대시보드의 함수 비밀값을 확인하세요.
