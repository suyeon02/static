
-- =====================================================
-- STATIC Mail Integration
-- Gmail + Naver Mail
-- 인증 정보는 서버에서 암호화한 값만 저장
-- =====================================================

-- 1. 메일 계정 정보
CREATE TABLE IF NOT EXISTS public.mail_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  user_id uuid NOT NULL
    REFERENCES auth.users(id) ON DELETE CASCADE,

  provider text NOT NULL
    CHECK (provider IN ('gmail', 'naver')),

  email text NOT NULL,

  -- 서버에서 AES-256-GCM으로 암호화한 인증 정보
  encrypted_credentials text NOT NULL,

  token_expires_at timestamptz,
  scopes text[] NOT NULL DEFAULT '{}',

  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  UNIQUE (user_id, provider)
);

CREATE INDEX IF NOT EXISTS mail_accounts_user_id_idx
  ON public.mail_accounts(user_id);


-- 2. OAuth 인증 임시 상태
CREATE TABLE IF NOT EXISTS public.mail_oauth_states (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  user_id uuid NOT NULL
    REFERENCES auth.users(id) ON DELETE CASCADE,

  provider text NOT NULL
    CHECK (provider IN ('gmail')),

  -- 원본 state가 아닌 SHA-256 해시만 저장
  state_hash text NOT NULL UNIQUE,

  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS mail_oauth_states_expires_at_idx
  ON public.mail_oauth_states(expires_at);


-- 3. RLS 활성화
ALTER TABLE public.mail_accounts
  ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.mail_oauth_states
  ENABLE ROW LEVEL SECURITY;


-- 4. 브라우저 및 일반 사용자 접근 차단
REVOKE ALL ON public.mail_accounts
  FROM PUBLIC, anon, authenticated;

REVOKE ALL ON public.mail_oauth_states
  FROM PUBLIC, anon, authenticated;

-- 서버의 service_role만 접근
GRANT ALL ON public.mail_accounts TO service_role;
GRANT ALL ON public.mail_oauth_states TO service_role;
