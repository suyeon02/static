
import { createClient } from 'npm:@supabase/supabase-js@2';
import { ImapFlow } from 'npm:imapflow';
import PostalMime from 'npm:postal-mime';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const GOOGLE_CLIENT_ID = Deno.env.get('GOOGLE_CLIENT_ID');
const GOOGLE_CLIENT_SECRET = Deno.env.get('GOOGLE_CLIENT_SECRET');
const MAIL_ENCRYPTION_KEY = Deno.env.get('MAIL_ENCRYPTION_KEY');

const GOOGLE_REDIRECT_URI =
  'https://xnsuwqgfpzicjqxummnq.supabase.co/functions/v1/mail-oauth-callback';

const GOOGLE_SCOPE =
  'https://www.googleapis.com/auth/gmail.modify';

const GOOGLE_API = 'https://gmail.googleapis.com/gmail/v1';

const NAVER_IMAP_HOST = 'imap.naver.com';
const NAVER_IMAP_PORT = 993;

const ALLOWED_ORIGINS = [
  'https://suyeon02.github.io',
  'http://localhost:5173',
  'http://localhost:5174',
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
// 암호화 공통 함수
// --------------------------------------------------

function decodeBase64(value: string) {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  return bytes;
}

function encodeBase64(bytes: Uint8Array) {
  let binary = '';

  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }

  return btoa(binary);
}

async function getEncryptionKey(usage: KeyUsage[]) {
  if (!MAIL_ENCRYPTION_KEY) {
    throw new Error('메일 암호화 키가 설정되지 않았습니다.');
  }

  const keyBytes = decodeBase64(MAIL_ENCRYPTION_KEY);

  if (keyBytes.length !== 32) {
    throw new Error('메일 암호화 키의 길이가 올바르지 않습니다.');
  }

  return crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'AES-GCM' },
    false,
    usage,
  );
}

async function encryptCredentials(
  credentials: Record<string, unknown>,
) {
  const key = await getEncryptionKey(['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));

  const encrypted = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv,
    },
    key,
    new TextEncoder().encode(JSON.stringify(credentials)),
  );

  return JSON.stringify({
    version: 1,
    algorithm: 'AES-256-GCM',
    iv: encodeBase64(iv),
    ciphertext: encodeBase64(new Uint8Array(encrypted)),
  });
}

async function decryptCredentials(
  encryptedCredentials: string,
) {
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

  const key = await getEncryptionKey(['decrypt']);

  try {
    const decrypted = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: decodeBase64(envelope.iv),
      },
      key,
      decodeBase64(envelope.ciphertext),
    );

    return JSON.parse(
      new TextDecoder().decode(decrypted),
    ) as Record<string, unknown>;
  } catch {
    throw new Error('메일 인증 정보를 복호화하지 못했습니다.');
  }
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
// 네이버 IMAP 연결
// --------------------------------------------------

function createNaverImapClient(
  email: string,
  appPassword: string,
) {
  const client = new ImapFlow({
    host: NAVER_IMAP_HOST,
    port: NAVER_IMAP_PORT,
    secure: true,
    auth: {
      user: email,
      pass: appPassword,
    },
    logger: false,
    connectionTimeout: 20000,
    greetingTimeout: 20000,
    socketTimeout: 30000,
  });

  // IMAP 연결 중 발생하는 비동기 오류를 처리
  client.on('error', (error) => {
    console.error('Naver IMAP client error:', {
      name: error instanceof Error ? error.name : 'UnknownError',
      message: error instanceof Error
        ? error.message
        : String(error),
      code: (error as any)?.code ?? null,
    });
  });

  return client;
}

// TLS 정상 종료 응답을 기다리지 않고 연결 종료
async function closeImapClient(client: ImapFlow) {
  try {
    client.close();
  } catch {
    // 이미 종료된 연결
  }
}

function logNaverImapError(
  label: string,
  error: unknown,
) {
  const imapError = error as any;

  console.error(label, {
    name: error instanceof Error ? error.name : 'UnknownError',
    message: error instanceof Error
      ? error.message
      : String(error),
    code: imapError?.code ?? null,
    response: imapError?.response ?? null,
  });
}

async function connectNaverAccount(
  userId: string,
  emailInput: string,
  appPasswordInput: string,
) {
  const email = String(emailInput ?? '').trim();
  const appPassword = String(appPasswordInput ?? '').trim();

  if (
    !email ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    throw new Error('네이버 이메일 주소를 확인해 주세요.');
  }

  if (
    !appPassword ||
    appPassword.length < 8 ||
    appPassword.length > 200
  ) {
    throw new Error('네이버 앱 비밀번호를 확인해 주세요.');
  }

  if (!MAIL_ENCRYPTION_KEY) {
    throw new Error('메일 암호화 키가 설정되지 않았습니다.');
  }

  const client = createNaverImapClient(email, appPassword);

  try {
    await client.connect();

    const lock = await client.getMailboxLock(
      'INBOX',
      { readOnly: true },
    );

    lock.release();
  } catch (error) {
    logNaverImapError(
      'Naver IMAP connection failed:',
      error,
    );

    throw new Error(
      '네이버 메일 연결에 실패했습니다. IMAP 사용 설정과 앱 비밀번호를 확인해 주세요.',
    );
  } finally {
    await closeImapClient(client);
  }

  const encryptedCredentials = await encryptCredentials({
    email,
    app_password: appPassword,
  });

  const supabase = createSupabaseClient();

  const { error } = await supabase
    .from('mail_accounts')
    .upsert(
      {
        user_id: userId,
        provider: 'naver',
        email,
        encrypted_credentials: encryptedCredentials,
        token_expires_at: null,
        scopes: ['imap:read'],
        updated_at: new Date().toISOString(),
      },
      {
        onConflict: 'user_id,provider',
      },
    );

  if (error) {
    console.error('Naver account save failed:', error.code);
    throw new Error('네이버 계정 정보를 저장하지 못했습니다.');
  }

  return {
    success: true,
    provider: 'naver',
    email,
    message: '네이버 메일 계정이 연결되었습니다.',
  };
}

async function getNaverCredentials(userId: string) {
  if (!MAIL_ENCRYPTION_KEY) {
    throw new Error('메일 암호화 키가 설정되지 않았습니다.');
  }

  const supabase = createSupabaseClient();

  const { data: account, error } = await supabase
    .from('mail_accounts')
    .select('encrypted_credentials')
    .eq('user_id', userId)
    .eq('provider', 'naver')
    .maybeSingle();

  if (error) {
    throw new Error('네이버 계정 정보를 확인하지 못했습니다.');
  }

  if (!account?.encrypted_credentials) {
    throw new Error('먼저 네이버 메일 계정을 연결해 주세요.');
  }

  const credentials = await decryptCredentials(
    account.encrypted_credentials,
  );

  if (
    typeof credentials.email !== 'string' ||
    typeof credentials.app_password !== 'string'
  ) {
    throw new Error('저장된 네이버 인증 정보가 올바르지 않습니다.');
  }

  return {
    email: credentials.email,
    appPassword: credentials.app_password,
  };
}

async function withNaverImap<T>(
  userId: string,
  callback: (client: ImapFlow) => Promise<T>,
): Promise<T> {
  const credentials = await getNaverCredentials(userId);

  const client = createNaverImapClient(
    credentials.email,
    credentials.appPassword,
  );

  try {
    await client.connect();
    return await callback(client);
  } catch (error) {
    logNaverImapError(
      'Naver IMAP request failed:',
      error,
    );

    if (
      error instanceof Error &&
      error.message.includes('연결')
    ) {
      throw error;
    }

    throw new Error(
      '네이버 메일을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.',
    );
  } finally {
    await closeImapClient(client);
  }
}

// --------------------------------------------------
// Google 인증 및 토큰 갱신
// --------------------------------------------------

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

  const credentials = await decryptCredentials(
    account.encrypted_credentials,
  );

  const refreshToken = credentials.refresh_token;

  if (typeof refreshToken !== 'string' || !refreshToken) {
    throw new Error('저장된 Google 인증 토큰이 없습니다.');
  }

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
  options: RequestInit = {},
) {
  const response = await fetch(`${GOOGLE_API}${endpoint}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...options.headers,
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

    throw new Error('Gmail 요청을 처리하지 못했습니다.');
  }

  return data;
}

// --------------------------------------------------
// Gmail 받은 메일 목록 및 검색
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
// 네이버 메일 목록 및 검색
// --------------------------------------------------

function formatImapAddressList(
  addresses?: Array<{ name?: string; address?: string }>,
) {
  if (!addresses?.length) return '';

  return addresses
    .filter((item) => item.address || item.name)
    .map((item) => {
      if (item.name && item.address) {
        return `${item.name} <${item.address}>`;
      }

      return item.address || item.name || '';
    })
    .join(', ');
}

async function listNaverMessages(
  userId: string,
  options: {
    query?: string;
    pageToken?: string;
    maxResults?: number;
  },
) {
  const maxResults = Math.min(
    Math.max(Number(options.maxResults) || 20, 1),
    50,
  );

  const query = String(options.query ?? '').trim();

  if (query.length > 200) {
    throw new Error('검색어는 200자 이하로 입력해 주세요.');
  }

  let offset = 0;

  if (options.pageToken) {
    if (!/^\d+$/.test(options.pageToken)) {
      throw new Error('페이지 정보가 올바르지 않습니다.');
    }

    offset = Number(options.pageToken);

    if (!Number.isSafeInteger(offset) || offset > 100000) {
      throw new Error('페이지 정보가 올바르지 않습니다.');
    }
  }

  return withNaverImap(userId, async (client) => {
    const lock = await client.getMailboxLock(
      'INBOX',
      { readOnly: true },
    );

    try {
      const criteria = query
        ? { text: query }
        : { all: true };

      const allUids = await client.search(
        criteria,
        { uid: true },
      );

      if (!allUids || allUids.length === 0) {
        return {
          messages: [],
          nextPageToken: null,
          resultSizeEstimate: 0,
        };
      }

      const sortedUids = [...allUids].sort((a, b) => b - a);

      const pageUids = sortedUids.slice(
        offset,
        offset + maxResults,
      );

      const fetchedMessages = pageUids.length
        ? await client.fetchAll(
          pageUids,
          {
            envelope: true,
            flags: true,
            internalDate: true,
            uid: true,
          },
          { uid: true },
        )
        : [];

      const messages = fetchedMessages.map((message) => {
        const envelope = message.envelope;

        return {
          id: String(message.uid),
          threadId: null,
          snippet: '',
          from: formatImapAddressList(envelope?.from),
          to: formatImapAddressList(envelope?.to),
          subject: envelope?.subject || '(제목 없음)',
          date: envelope?.date
            ? new Date(envelope.date).toISOString()
            : '',
          internalDate: message.internalDate
            ? new Date(message.internalDate).getTime()
            : null,
          labelIds: [],
          isRead: message.flags?.has('\\Seen') ?? false,
        };
      });

      const nextOffset = offset + maxResults;

      return {
        messages,
        nextPageToken: nextOffset < sortedUids.length
          ? String(nextOffset)
          : null,
        resultSizeEstimate: sortedUids.length,
      };
    } finally {
      lock.release();
    }
  });
}

// --------------------------------------------------
// Gmail 메일 본문 디코딩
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
    .replace(/&#x([0-9a-f]+);/gi, (_, code) =>
      String.fromCodePoint(parseInt(code, 16)),
    )
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractMessageBody(payload: any): {
  html: string;
  text: string;
} {
  const htmlParts: string[] = [];
  const textParts: string[] = [];

  function collectParts(part: any) {
    if (!part) return;

    const mimeType = (part.mimeType ?? '').toLowerCase();
    const encodedData = part.body?.data;

    if (encodedData) {
      if (mimeType === 'text/html') {
        htmlParts.push(decodeBase64Url(encodedData));
      } else if (mimeType === 'text/plain') {
        textParts.push(decodeBase64Url(encodedData));
      }
    }

    if (Array.isArray(part.parts)) {
      part.parts.forEach(collectParts);
    }
  }

  collectParts(payload);

  const html = htmlParts.find((part) => part.trim()) ?? '';
  const text = textParts.find((part) => part.trim()) ?? '';

  return {
    html,
    text: text || (html ? htmlToText(html) : ''),
  };
}

// --------------------------------------------------
// Gmail 메일 상세 조회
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
  const body = extractMessageBody(detail.payload);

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
    bodyHtml: body.html,
    bodyText: body.text,
    body: body.text,
  };
}

// --------------------------------------------------
// 네이버 메일 상세 조회
// --------------------------------------------------

async function getNaverMessage(
  userId: string,
  messageId: string,
) {
  if (
    !messageId ||
    messageId.length > 20 ||
    !/^\d+$/.test(messageId)
  ) {
    throw new Error('네이버 메일 ID가 올바르지 않습니다.');
  }

  const uid = Number(messageId);

  if (!Number.isSafeInteger(uid) || uid <= 0) {
    throw new Error('네이버 메일 ID가 올바르지 않습니다.');
  }

  return withNaverImap(userId, async (client) => {
    const lock = await client.getMailboxLock(
      'INBOX',
      { readOnly: true },
    );

    try {
      const message = await client.fetchOne(
        String(uid),
        {
          source: true,
          envelope: true,
          flags: true,
          internalDate: true,
          uid: true,
        },
        { uid: true },
      );

      if (!message || !message.source) {
        throw new Error('요청한 메일을 찾을 수 없습니다.');
      }

      const parsed = await PostalMime.parse(message.source);

      const from = parsed.from
        ? formatImapAddressList([parsed.from])
        : '';

      const to = formatImapAddressList(parsed.to);
      const cc = formatImapAddressList(parsed.cc);
      const bcc = formatImapAddressList(parsed.bcc);

      const bodyHtml = parsed.html ?? '';
      const bodyText = parsed.text ||
        (bodyHtml ? htmlToText(bodyHtml) : '');

      return {
        id: String(message.uid),
        threadId: null,
        snippet: bodyText.slice(0, 180),
        from,
        to,
        cc,
        bcc,
        subject: parsed.subject || '(제목 없음)',
        date: parsed.date
          ? new Date(parsed.date).toISOString()
          : '',
        internalDate: message.internalDate
          ? new Date(message.internalDate).getTime()
          : null,
        labelIds: [],
        bodyHtml,
        bodyText,
        body: bodyText,
        isRead: message.flags?.has('\\Seen') ?? false,
      };
    } finally {
      lock.release();
    }
  });
}

// --------------------------------------------------
// Gmail 메일 휴지통 이동
// --------------------------------------------------

async function trashGmailMessage(
  userId: string,
  messageId: string,
) {
  if (
    !messageId ||
    typeof messageId !== 'string' ||
    messageId.length > 200 ||
    !/^[a-zA-Z0-9_-]+$/.test(messageId)
  ) {
    throw new Error('메일 ID가 올바르지 않습니다.');
  }

  const accessToken = await getGoogleAccessToken(userId);

  await gmailRequest(
    accessToken,
    `/users/me/messages/${encodeURIComponent(messageId)}/trash`,
    {
      method: 'POST',
    },
  );

  return {
    success: true,
    messageId,
    message: '메일을 휴지통으로 이동했습니다.',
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
    const provider = body?.provider || 'gmail';

    let result: Record<string, unknown>;

    switch (action) {
      case 'start_google_oauth':
        result = await startGoogleOAuth(user.id);
        break;

      case 'get_accounts':
        result = await getMailAccounts(user.id);
        break;

      case 'connect_naver':
        result = await connectNaverAccount(
          user.id,
          body.email,
          body.appPassword,
        );
        break;

      case 'disconnect_account':
        result = await disconnectMailAccount(
          user.id,
          body.provider,
        );
        break;

      case 'list_messages':
        if (provider === 'naver') {
          result = await listNaverMessages(user.id, {
            query: body.query,
            pageToken: body.pageToken,
            maxResults: body.maxResults,
          });
        } else if (provider === 'gmail') {
          result = await listGmailMessages(user.id, {
            query: body.query,
            pageToken: body.pageToken,
            maxResults: body.maxResults,
          });
        } else {
          throw new Error('지원하지 않는 메일 서비스입니다.');
        }
        break;

      case 'get_message':
        if (provider === 'naver') {
          result = await getNaverMessage(
            user.id,
            body.messageId,
          );
        } else if (provider === 'gmail') {
          result = await getGmailMessage(
            user.id,
            body.messageId,
          );
        } else {
          throw new Error('지원하지 않는 메일 서비스입니다.');
        }
        break;

      case 'trash_message':
        if (provider === 'naver') {
          throw new Error(
            '네이버 메일은 현재 읽기 전용으로 연결되어 있습니다.',
          );
        }

        if (provider !== 'gmail') {
          throw new Error('지원하지 않는 메일 서비스입니다.');
        }

        result = await trashGmailMessage(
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
    console.error(
      'Mail API error:',
      error instanceof Error ? error.message : 'Unknown error',
    );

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
