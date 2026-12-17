
import { createClient } from 'npm:@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get(
  'SUPABASE_SERVICE_ROLE_KEY',
)!;

const GOOGLE_CLIENT_ID = Deno.env.get('GOOGLE_CLIENT_ID')!;
const GOOGLE_CLIENT_SECRET = Deno.env.get('GOOGLE_CLIENT_SECRET')!;
const MAIL_ENCRYPTION_KEY = Deno.env.get('MAIL_ENCRYPTION_KEY')!;

const GOOGLE_REDIRECT_URI =
  'https://xnsuwqgfpzicjqxummnq.supabase.co/functions/v1/mail-oauth-callback';

const APP_REDIRECT_URL = 'https://suyeon02.github.io/static/';

const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_SERVICE_ROLE_KEY,
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  },
);

function redirectToApp(status: 'connected' | 'error') {
  const url = new URL(APP_REDIRECT_URL);

  url.searchParams.set('mail_status', status);
  url.hash = 'mail';

  return Response.redirect(url.toString(), 302);
}

function bytesToBase64(bytes: Uint8Array) {
  let binary = '';

  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }

  return btoa(binary);
}

function base64ToBytes(value: string) {
  const binary = atob(value);

  return Uint8Array.from(binary, (char) =>
    char.charCodeAt(0),
  );
}

async function getEncryptionKey() {
  if (!MAIL_ENCRYPTION_KEY) {
    throw new Error('메일 암호화 키가 설정되지 않았습니다.');
  }

  const keyBytes = base64ToBytes(MAIL_ENCRYPTION_KEY);

  if (keyBytes.length !== 32) {
    throw new Error('메일 암호화 키의 길이가 올바르지 않습니다.');
  }

  return crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'AES-GCM' },
    false,
    ['encrypt', 'decrypt'],
  );
}

async function encryptCredentials(
  credentials: { refresh_token: string },
) {
  const key = await getEncryptionKey();

  const iv = crypto.getRandomValues(
    new Uint8Array(12),
  );

  const plaintext = new TextEncoder().encode(
    JSON.stringify(credentials),
  );

  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    plaintext,
  );

  return JSON.stringify({
    version: 1,
    algorithm: 'AES-256-GCM',
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(
      new Uint8Array(encrypted),
    ),
  });
}

async function decryptCredentials(
  encryptedCredentials: string,
): Promise<{ refresh_token: string }> {
  const envelope = JSON.parse(encryptedCredentials);

  if (
    envelope.version !== 1 ||
    envelope.algorithm !== 'AES-256-GCM'
  ) {
    throw new Error('저장된 인증 정보 형식이 올바르지 않습니다.');
  }

  const key = await getEncryptionKey();

  const decrypted = await crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: base64ToBytes(envelope.iv),
    },
    key,
    base64ToBytes(envelope.ciphertext),
  );

  return JSON.parse(
    new TextDecoder().decode(decrypted),
  );
}

async function hashState(state: string) {
  const encoded = new TextEncoder().encode(state);

  const digest = await crypto.subtle.digest(
    'SHA-256',
    encoded,
  );

  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

async function consumeOAuthState(state: string) {
  if (!/^[a-f0-9]{64}$/i.test(state)) {
    return null;
  }

  const stateHash = await hashState(state);

  // 유효한 상태를 삭제하면서 한 번만 사용할 수 있도록 처리
  const { data, error } = await supabase
    .from('mail_oauth_states')
    .delete()
    .eq('state_hash', stateHash)
    .eq('provider', 'gmail')
    .gt('expires_at', new Date().toISOString())
    .select('user_id')
    .maybeSingle();

  if (error) {
    console.error('OAuth state verification failed:', error);
    return null;
  }

  return data?.user_id ?? null;
}

async function exchangeAuthorizationCode(code: string) {
  const response = await fetch(
    'https://oauth2.googleapis.com/token',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        code,
        client_id: GOOGLE_CLIENT_ID,
        client_secret: GOOGLE_CLIENT_SECRET,
        redirect_uri: GOOGLE_REDIRECT_URI,
        grant_type: 'authorization_code',
      }),
    },
  );

  const result = await response.json();

  if (!response.ok) {
    console.error(
      'Google token exchange failed:',
      result.error,
    );

    throw new Error('Google 인증 토큰을 발급받지 못했습니다.');
  }

  return result as {
    access_token: string;
    refresh_token?: string;
    expires_in?: number;
    scope?: string;
    token_type?: string;
  };
}

async function getGoogleAccountEmail(accessToken: string) {
  const response = await fetch(
    'https://gmail.googleapis.com/gmail/v1/users/me/profile',
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  );

  if (!response.ok) {
    throw new Error('Gmail 계정 정보를 확인하지 못했습니다.');
  }

  const profile = await response.json();

  if (!profile.emailAddress) {
    throw new Error('Google 계정 이메일을 확인할 수 없습니다.');
  }

  return profile.emailAddress as string;
}

async function saveMailAccount(
  userId: string,
  email: string,
  refreshToken: string,
  expiresIn?: number,
  scope?: string,
) {
  const encryptedCredentials = await encryptCredentials({
    refresh_token: refreshToken,
  });

  const tokenExpiresAt = expiresIn
    ? new Date(Date.now() + expiresIn * 1000).toISOString()
    : null;

  const scopes = scope
    ? scope.split(' ').filter(Boolean)
    : ['https://www.googleapis.com/auth/gmail.readonly'];

  const { error } = await supabase
    .from('mail_accounts')
    .upsert(
      {
        user_id: userId,
        provider: 'gmail',
        email,
        encrypted_credentials: encryptedCredentials,
        token_expires_at: tokenExpiresAt,
        scopes,
        updated_at: new Date().toISOString(),
      },
      {
        onConflict: 'user_id,provider',
      },
    );

  if (error) {
    console.error('Mail account save failed:', error);
    throw new Error('메일 계정 정보를 저장하지 못했습니다.');
  }
}

async function handleCallback(request: Request) {
  const url = new URL(request.url);

  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const googleError = url.searchParams.get('error');

  if (googleError || !code || !state) {
    return redirectToApp('error');
  }

  // 인증 상태는 토큰 교환 전에 검증하고 즉시 소비
  const userId = await consumeOAuthState(state);

  if (!userId) {
    return redirectToApp('error');
  }

  try {
    const tokenData = await exchangeAuthorizationCode(code);

    // Google이 새 Refresh Token을 발급하지 않은 경우
    // 기존에 저장된 토큰을 유지
    let refreshToken = tokenData.refresh_token;

    if (!refreshToken) {
      const { data: existingAccount, error } = await supabase
        .from('mail_accounts')
        .select('encrypted_credentials')
        .eq('user_id', userId)
        .eq('provider', 'gmail')
        .maybeSingle();

      if (error) {
        throw new Error('기존 Gmail 연결 정보를 확인하지 못했습니다.');
      }

      if (existingAccount?.encrypted_credentials) {
        const existingCredentials = await decryptCredentials(
          existingAccount.encrypted_credentials,
        );

        refreshToken = existingCredentials.refresh_token;
      }
    }

    if (!refreshToken) {
      throw new Error('Google Refresh Token을 발급받지 못했습니다.');
    }

    const email = await getGoogleAccountEmail(
      tokenData.access_token,
    );

    await saveMailAccount(
      userId,
      email,
      refreshToken,
      tokenData.expires_in,
      tokenData.scope,
    );

    return redirectToApp('connected');
  } catch (error) {
    console.error(
      'Google OAuth callback failed:',
      error instanceof Error ? error.message : 'Unknown error',
    );

    return redirectToApp('error');
  }
}

Deno.serve(async (request: Request) => {
  if (request.method !== 'GET') {
    return new Response('Method Not Allowed', {
      status: 405,
      headers: {
        Allow: 'GET',
      },
    });
  }

  try {
    return await handleCallback(request);
  } catch (error) {
    console.error('Mail OAuth callback error:', error);
    return redirectToApp('error');
  }
});
