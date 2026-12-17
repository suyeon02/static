
import { createClient } from 'npm:@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const GOOGLE_CLIENT_ID = Deno.env.get('GOOGLE_CLIENT_ID');
const GOOGLE_CLIENT_SECRET = Deno.env.get('GOOGLE_CLIENT_SECRET');
const MAIL_ENCRYPTION_KEY = Deno.env.get('MAIL_ENCRYPTION_KEY');

const GOOGLE_REDIRECT_URI =
  'https://xnsuwqgfpzicjqxummnq.supabase.co/functions/v1/mail-oauth-callback';

const GOOGLE_SCOPE =
  'https://www.googleapis.com/auth/gmail.readonly';

const GOOGLE_API = 'https://gmail.googleapis.com/gmail/v1';

const ALLOWED_ORIGINS = [
  'https://suyeon02.github.io',
  'http://localhost:5173',
];

const corsHeaders = {
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
};

function jsonResponse(
  data: Record<string, unknown>,
  status = 200,
  origin = '',
) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      'Access-Control-Allow-Origin': origin,
      Vary: 'Origin',
    },
  });
}

function createSupabaseClient() {
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

function createRandomState() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));

  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

async function hashState(state: string) {
  const encoded = new TextEncoder().encode(state);
  const digest = await crypto.subtle.digest('SHA-256', encoded);

  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

async function authenticateUser(request: Request) {
  const authorization = request.headers.get('Authorization');

  if (!authorization?.startsWith('Bearer ')) {
    return null;
  }

  const token = authorization.slice(7);

  const authClient = createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    },
  );

  const { data, error } = await authClient.auth.getUser(token);

  if (error || !data.user) {
    return null;
  }

  return data.user;
}

// --------------------------------------------------
// Google OAuth 연결
// --------------------------------------------------

async function startGoogleOAuth(userId: string) {
  if (!GOOGLE_CLIENT_ID) {
    throw new Error('Google OAuth Client ID가 설정되지 않았습니다.');
  }

  const supabase = createSupabaseClient();

  await supabase
    .from('mail_oauth_states')
    .delete()
    .lt('expires_at', new Date().toISOString());

  const state = createRandomState();
  const stateHash = await hashState(state);

  const expiresAt = new Date(
    Date.now() + 10 * 60 * 1000,
  ).toISOString();

  const { error } = await supabase
    .from('mail_oauth_states')
    .insert({
      user_id: userId,
      provider: 'gmail',
      state_hash: stateHash,
      expires_at: expiresAt,
    });

  if (error) {
    throw new Error('Google 인증 상태를 저장하지 못했습니다.');
  }

  const googleUrl = new URL(
    'https://accounts.google.com/o/oauth2/v2/auth',
  );

  googleUrl.searchParams.set('client_id', GOOGLE_CLIENT_ID);
  googleUrl.searchParams.set('redirect_uri', GOOGLE_REDIRECT_URI);
  googleUrl.searchParams.set('response_type', 'code');
  googleUrl.searchParams.set('scope', GOOGLE_SCOPE);
  googleUrl.searchParams.set('access_type', 'offline');
  googleUrl.searchParams.set('prompt', 'consent');
  googleUrl.searchParams.set('include_granted_scopes', 'true');
  googleUrl.searchParams.set('state', state);

  return {
    authorizationUrl: googleUrl.toString(),
  };
}

async function getMailAccounts(userId: string) {
  const supabase = createSupabaseClient();

  const { data, error } = await supabase
    .from('mail_accounts')
    .select(
      'id, provider, email, token_expires_at, created_at, updated_at',
    )
    .eq('user_id', userId)
    .order('created_at', { ascending: true });

  if (error) {
    throw new Error('메일 계정 정보를 불러오지 못했습니다.');
  }

  return {
    accounts: data ?? [],
  };
}

async function disconnectMailAccount(
  userId: string,
  provider: string,
) {
  if (!['gmail', 'naver'].includes(provider)) {
    throw new Error('지원하지 않는 메일 서비스입니다.');
  }

  const supabase = createSupabaseClient();

  const { error } = await supabase
    .from('mail_accounts')
    .delete()
    .eq('user_id', userId)
    .eq('provider', provider);

  if (error) {
    throw new Error('메일 계정 연결을 해제하지 못했습니다.');
  }

  return {
    success: true,
    provider,
  };
}

// --------------------------------------------------
// 메일 계정 토큰 복호화 및 Google 인증
// --------------------------------------------------

function decodeBase64(value: string) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  return bytes;
}

async function decryptRefreshToken(encryptedCredentials: string) {
  if (!MAIL_ENCRYPTION_KEY) {
    throw new Error('메일 암호화 키가 설정되지 않았습니다.');
  }

  let envelope: {
    version: number;
    algorithm: string;
    iv: string;
    ciphertext: string;
  };

  try {
    envelope = JSON.parse(encryptedCredentials);
  } catch {
    throw new Error('저장된 메일 인증 정보를 읽을 수 없습니다.');
  }

  if (
    envelope.version !== 1 ||
    envelope.algorithm !== 'AES-256-GCM' ||
    !envelope.iv ||
    !envelope.ciphertext
  ) {
    throw new Error('메일 인증 정보 형식이 올바르지 않습니다.');
  }

  const keyBytes = decodeBase64(MAIL_ENCRYPTION_KEY);

  if (keyBytes.length !== 32) {
    throw new Error('메일 암호화 키의 길이가 올바르지 않습니다.');
  }

  const key = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'AES-GCM' },
    false,
    ['decrypt'],
  );

  const decrypted = await crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: decodeBase64(envelope.iv),
    },
    key,
    decodeBase64(envelope.ciphertext),
  );

  const credentials = JSON.parse(
    new TextDecoder().decode(decrypted),
  );

  if (!credentials.refresh_token) {
    throw new Error('저장된 Google 인증 토큰이 없습니다.');
  }

  return credentials.refresh_token as string;
}

async function getGoogleAccessToken(userId: string) {
  if (
    !GOOGLE_CLIENT_ID ||
    !GOOGLE_CLIENT_SECRET ||
    !MAIL_ENCRYPTION_KEY
  ) {
    throw new Error('Google 메일 연결 설정이 완료되지 않았습니다.');
  }

  const supabase = createSupabaseClient();

  const { data: account, error } = await supabase
    .from('mail_accounts')
    .select('encrypted_credentials')
    .eq('user_id', userId)
    .eq('provider', 'gmail')
    .maybeSingle();

  if (error) {
    throw new Error('연결된 Gmail 계정을 확인하지 못했습니다.');
  }

  if (!account) {
    throw new Error('먼저 Gmail 계정을 연결해 주세요.');
  }

  const refreshToken = await decryptRefreshToken(
    account.encrypted_credentials,
  );

  const response = await fetch(
    'https://oauth2.googleapis.com/token',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: GOOGLE_CLIENT_ID,
        client_secret: GOOGLE_CLIENT_SECRET,
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
      }),
    },
  );

  const tokenData = await response.json();

  if (!response.ok || !tokenData.access_token) {
    console.error('Google token refresh failed:', tokenData.error);

    if (
      tokenData.error === 'invalid_grant' ||
      tokenData.error === 'unauthorized_client'
    ) {
      throw new Error(
        'Google 인증이 만료되었습니다. Gmail 계정을 다시 연결해 주세요.',
      );
    }

    throw new Error('Google 메일 인증에 실패했습니다.');
  }

  const expiresAt = new Date(
    Date.now() + (tokenData.expires_in ?? 3600) * 1000,
  ).toISOString();

  await supabase
    .from('mail_accounts')
    .update({
      token_expires_at: expiresAt,
      updated_at: new Date().toISOString(),
    })
    .eq('user_id', userId)
    .eq('provider', 'gmail');

  return tokenData.access_token as string;
}

// --------------------------------------------------
// Gmail API 공통 요청
// --------------------------------------------------

async function gmailRequest(
  accessToken: string,
  endpoint: string,
) {
  const response = await fetch(`${GOOGLE_API}${endpoint}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  const data = await response.json();

  if (!response.ok) {
    console.error('Gmail API error:', data.error?.code ?? response.status);

    if (response.status === 401) {
      throw new Error(
        'Google 인증이 만료되었습니다. Gmail 계정을 다시 연결해 주세요.',
      );
    }

    if (response.status === 403) {
      throw new Error(
        'Gmail API 접근이 거부되었습니다. Google 계정 권한을 확인해 주세요.',
      );
    }

    if (response.status === 404) {
      throw new Error('요청한 메일을 찾을 수 없습니다.');
    }

    throw new Error('Gmail에서 메일 정보를 불러오지 못했습니다.');
  }

  return data;
}

// --------------------------------------------------
// 받은 메일 목록 및 검색
// --------------------------------------------------

function getHeader(
  headers: Array<{ name: string; value: string }> = [],
  headerName: string,
) {
  return headers.find(
    (header) =>
      header.name.toLowerCase() === headerName.toLowerCase(),
  )?.value ?? '';
}

async function listGmailMessages(
  userId: string,
  options: {
    query?: string;
    pageToken?: string;
    maxResults?: number;
  },
) {
  const accessToken = await getGoogleAccessToken(userId);

  const maxResults = Math.min(
    Math.max(Number(options.maxResults) || 20, 1),
    50,
  );

  const params = new URLSearchParams({
    maxResults: String(maxResults),
  });

  const query = options.query?.trim();

  // 검색어가 없으면 받은편지함만 조회
  if (query) {
    params.set('q', query);
  } else {
    params.set('q', 'in:inbox');
  }

  if (options.pageToken) {
    if (
      typeof options.pageToken !== 'string' ||
      options.pageToken.length > 2000
    ) {
      throw new Error('페이지 정보가 올바르지 않습니다.');
    }

    params.set('pageToken', options.pageToken);
  }

  const listData = await gmailRequest(
    accessToken,
    `/users/me/messages?${params.toString()}`,
  );

  const messageRefs = listData.messages ?? [];

  const messages = await Promise.all(
    messageRefs.map(async (message: { id: string }) => {
      const detail = await gmailRequest(
        accessToken,
        `/users/me/messages/${encodeURIComponent(message.id)}?format=metadata&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Subject&metadataHeaders=Date`,
      );

      const headers = detail.payload?.headers ?? [];

      return {
        id: detail.id,
        threadId: detail.threadId,
        snippet: detail.snippet ?? '',
        from: getHeader(headers, 'From'),
        to: getHeader(headers, 'To'),
        subject: getHeader(headers, 'Subject') || '(제목 없음)',
        date: getHeader(headers, 'Date'),
        internalDate: detail.internalDate ?? null,
        labelIds: detail.labelIds ?? [],
      };
    }),
  );

  return {
    messages,
    nextPageToken: listData.nextPageToken ?? null,
    resultSizeEstimate: listData.resultSizeEstimate ?? 0,
  };
}

// --------------------------------------------------
// 메일 본문 디코딩
// --------------------------------------------------

function decodeBase64Url(value: string) {
  const normalized = value
    .replace(/-/g, '+')
    .replace(/_/g, '/');

  const padded = normalized.padEnd(
    Math.ceil(normalized.length / 4) * 4,
    '=',
  );

  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

function htmlToText(html: string) {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<head[\s\S]*?<\/head>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, '\n')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#(\d+);/g, (_, code) =>
      String.fromCodePoint(Number(code)),
    )
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractMessageBody(payload: any): string {
  if (!payload) {
    return '';
  }

  const mimeType = (payload.mimeType ?? '').toLowerCase();

  if (payload.body?.data && mimeType === 'text/plain') {
    return decodeBase64Url(payload.body.data);
  }

  if (Array.isArray(payload.parts)) {
    const plainPart = payload.parts.find(
      (part: any) =>
        part.mimeType?.toLowerCase() === 'text/plain' &&
        part.body?.data,
    );

    if (plainPart) {
      return decodeBase64Url(plainPart.body.data);
    }

    for (const part of payload.parts) {
      const result = extractMessageBody(part);

      if (result) {
        return result;
      }
    }
  }

  if (payload.body?.data && mimeType === 'text/html') {
    return htmlToText(decodeBase64Url(payload.body.data));
  }

  return '';
}

// --------------------------------------------------
// 메일 상세 조회
// --------------------------------------------------

async function getGmailMessage(
  userId: string,
  messageId: string,
) {
  if (
    !messageId ||
    messageId.length > 200 ||
    !/^[a-zA-Z0-9_-]+$/.test(messageId)
  ) {
    throw new Error('메일 ID가 올바르지 않습니다.');
  }

  const accessToken = await getGoogleAccessToken(userId);

  const detail = await gmailRequest(
    accessToken,
    `/users/me/messages/${encodeURIComponent(messageId)}?format=full`,
  );

  const headers = detail.payload?.headers ?? [];

  return {
    id: detail.id,
    threadId: detail.threadId,
    snippet: detail.snippet ?? '',
    from: getHeader(headers, 'From'),
    to: getHeader(headers, 'To'),
    cc: getHeader(headers, 'Cc'),
    bcc: getHeader(headers, 'Bcc'),
    subject: getHeader(headers, 'Subject') || '(제목 없음)',
    date: getHeader(headers, 'Date'),
    internalDate: detail.internalDate ?? null,
    labelIds: detail.labelIds ?? [],
    body: extractMessageBody(detail.payload),
  };
}

// --------------------------------------------------
// API 요청 처리
// --------------------------------------------------

Deno.serve(async (request: Request) => {
  const origin = request.headers.get('Origin') ?? '';

  if (!ALLOWED_ORIGINS.includes(origin)) {
    return new Response('허용되지 않은 요청입니다.', {
      status: 403,
    });
  }

  if (request.method === 'OPTIONS') {
    return new Response('ok', {
      headers: {
        ...corsHeaders,
        'Access-Control-Allow-Origin': origin,
        Vary: 'Origin',
      },
    });
  }

  if (request.method !== 'POST') {
    return jsonResponse(
      { error: 'POST 요청만 허용됩니다.' },
      405,
      origin,
    );
  }

  try {
    const user = await authenticateUser(request);

    if (!user) {
      return jsonResponse(
        { error: '로그인이 필요하거나 인증이 만료되었습니다.' },
        401,
        origin,
      );
    }

    const body = await request.json();
    const action = body?.action;

    let result: Record<string, unknown>;

    switch (action) {
      case 'start_google_oauth':
        result = await startGoogleOAuth(user.id);
        break;

      case 'get_accounts':
        result = await getMailAccounts(user.id);
        break;

      case 'disconnect_account':
        result = await disconnectMailAccount(
          user.id,
          body.provider,
        );
        break;

      case 'list_messages':
        result = await listGmailMessages(user.id, {
          query: body.query,
          pageToken: body.pageToken,
          maxResults: body.maxResults,
        });
        break;

      case 'get_message':
        result = await getGmailMessage(
          user.id,
          body.messageId,
        );
        break;

      default:
        return jsonResponse(
          { error: '지원하지 않는 요청입니다.' },
          400,
          origin,
        );
    }

    return jsonResponse(result, 200, origin);
  } catch (error) {
    console.error('Mail API error:', error);

    return jsonResponse(
      {
        error: error instanceof Error
          ? error.message
          : '메일 서버 처리 중 오류가 발생했습니다.',
      },
      500,
      origin,
    );
  }
});
