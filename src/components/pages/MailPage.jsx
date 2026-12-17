
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Inbox,
  Link2Off,
  LoaderCircle,
  Mail,
  RefreshCw,
  Search,
  X,
  ChevronDown,
  ChevronUp,
  MailOpen,
  Trash2,
  AlertTriangle,
  LockKeyhole,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import PageHeader from '../common/PageHeader';

function formatDate(dateString) {
  if (!dateString) return '';

  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return '';

  const now = new Date();

  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString('ko-KR', {
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  return date.toLocaleDateString('ko-KR', {
    month: 'short',
    day: 'numeric',
  });
}

function getSenderName(from = '') {
  const match = from.match(/^"?([^"<]+)"?\s*<.*>$/);
  return match ? match[1].trim() : from || '보낸 사람 정보 없음';
}

function getSenderEmail(from = '') {
  const match = from.match(/<([^>]+)>/);
  return match ? match[1] : from;
}

function getInitial(name = '') {
  return name.trim().charAt(0).toUpperCase() || '?';
}

function createEmailDocument(html) {
  const securityPolicy = `
    default-src 'none';
    img-src https: http: data:;
    style-src 'unsafe-inline' https: http:;
    font-src https: http: data:;
    form-action 'none';
    connect-src 'none';
    object-src 'none';
    media-src https: http:;
    frame-src 'none';
    base-uri 'none';
  `;

  const baseStyles = `
    html {
      width: 100%;
      margin: 0;
      padding: 0;
      background: #ffffff;
    }

    body {
      width: 100%;
      max-width: 100%;
      margin: 0 auto;
      padding: 20px;
      box-sizing: border-box;
      overflow-wrap: anywhere;
      word-break: break-word;
      color: #222222;
      background: #ffffff;
      font-family: Arial, "Malgun Gothic", sans-serif;
      font-size: 14px;
      line-height: 1.65;
    }

    img {
      max-width: 100% !important;
      height: auto;
    }

    table {
      max-width: 100%;
    }

    a {
      overflow-wrap: anywhere;
    }
  `;

  const headContent = `
    <meta charset="UTF-8">
    <meta http-equiv="Content-Security-Policy" content="${securityPolicy}">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <style>${baseStyles}</style>
  `;

  if (/<head[\s>]/i.test(html)) {
    return html.replace(/<head([^>]*)>/i, `<head$1>${headContent}`);
  }

  return `<!DOCTYPE html>
    <html>
      <head>${headContent}</head>
      <body>${html}</body>
    </html>`;
}

function EmailHtmlViewer({ html }) {
  return (
    <iframe
      title="메일 본문"
      srcDoc={createEmailDocument(html)}
      sandbox=""
      referrerPolicy="no-referrer"
      className="block w-full border-0 bg-white"
      style={{
        minHeight: '650px',
        height: '75vh',
        maxHeight: '1200px',
      }}
    />
  );
}

function IconButton({ onClick, disabled, label, children, className = '' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`flex size-9 shrink-0 items-center justify-center rounded-lg text-muted transition-all duration-200 hover:bg-surface-secondary hover:text-ink active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 ${className}`}
    >
      {children}
    </button>
  );
}

function LoadingSkeleton() {
  return (
    <div className="divide-y divide-line">
      {Array.from({ length: 7 }).map((_, index) => (
        <div key={index} className="flex items-start gap-3 px-4 py-4">
          <div className="size-9 shrink-0 animate-pulse rounded-full bg-surface-secondary" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex justify-between gap-3">
              <div className="h-3 w-24 animate-pulse rounded bg-surface-secondary" />
              <div className="h-3 w-10 animate-pulse rounded bg-surface-secondary" />
            </div>
            <div className="h-3 w-3/4 animate-pulse rounded bg-surface-secondary" />
            <div className="h-3 w-full animate-pulse rounded bg-surface-secondary" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function MailPage() {
  const [accounts, setAccounts] = useState([]);
  const [selectedProvider, setSelectedProvider] = useState('gmail');

  const account = accounts.find(
    (item) => item.provider === selectedProvider,
  ) || null;

  const [messages, setMessages] = useState([]);
  const [selectedMessage, setSelectedMessage] = useState(null);

  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [nextPageToken, setNextPageToken] = useState(null);
  const [pageTokens, setPageTokens] = useState([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isConnectingNaver, setIsConnectingNaver] = useState(false);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [deletingMessageId, setDeletingMessageId] = useState(null);

  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showSenderDetails, setShowSenderDetails] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);

  const [showNaverModal, setShowNaverModal] = useState(false);
  const [naverEmail, setNaverEmail] = useState('');
  const [naverAppPassword, setNaverAppPassword] = useState('');

  const [confirmModal, setConfirmModal] = useState(null);
  const [isConfirming, setIsConfirming] = useState(false);
  const [toast, setToast] = useState(null);

  const isNaver = selectedProvider === 'naver';

  const callMailApi = useCallback(async (action, extra = {}) => {
    const { data, error: invokeError } =
      await supabase.functions.invoke('mail-api', {
        body: {
          action,
          ...extra,
        },
      });

    if (invokeError) {
      let message = invokeError.message;

      if (invokeError.context) {
        try {
          const responseData = await invokeError.context.json();
          if (responseData?.error) message = responseData.error;
        } catch {
          // 기본 오류 메시지 사용
        }
      }

      throw new Error(message || '메일 서버와 통신하지 못했습니다.');
    }

    if (data?.error) throw new Error(data.error);

    return data;
  }, []);

  const showToast = useCallback((type, message) => {
    setToast({
      id: Date.now(),
      type,
      message,
    });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;

    const timer = window.setTimeout(() => {
      setToast(null);
    }, 3500);

    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (notice) {
      showToast('success', notice);
      setNotice('');
    }
  }, [notice, showToast]);

  useEffect(() => {
    if (error) {
      showToast('error', error);
      setError('');
    }
  }, [error, showToast]);

  const loadMessages = useCallback(async (
    query = '',
    pageToken = null,
    provider = selectedProvider,
  ) => {
    const data = await callMailApi('list_messages', {
      provider,
      query,
      pageToken: pageToken || undefined,
      maxResults: 20,
    });

    setMessages(data.messages || []);
    setNextPageToken(data.nextPageToken || null);
    setSelectedMessage(null);
    setShowSenderDetails(false);
  }, [callMailApi, selectedProvider]);

  const loadAccounts = useCallback(async () => {
    const data = await callMailApi('get_accounts');
    const loadedAccounts = data.accounts || [];

    setAccounts(loadedAccounts);

    const preferredProvider = loadedAccounts.some(
      (item) => item.provider === selectedProvider,
    )
      ? selectedProvider
      : loadedAccounts.some((item) => item.provider === 'gmail')
        ? 'gmail'
        : loadedAccounts.some((item) => item.provider === 'naver')
          ? 'naver'
          : 'gmail';

    setSelectedProvider(preferredProvider);

    setSearchInput('');
    setSearchQuery('');
    setPageTokens([]);
    setNextPageToken(null);

    if (loadedAccounts.some(
      (item) => item.provider === preferredProvider,
    )) {
      await loadMessages('', null, preferredProvider);
    } else {
      setMessages([]);
      setSelectedMessage(null);
    }

    return loadedAccounts;
  }, [callMailApi, loadMessages, selectedProvider]);

  const initialize = useCallback(async () => {
    setIsLoading(true);
    setError('');

    try {
      await loadAccounts();
    } catch (err) {
      setError(err.message || '메일 정보를 불러오지 못했습니다.');
    } finally {
      setIsLoading(false);
    }
  }, [loadAccounts]);

  useEffect(() => {
    initialize();

    const params = new URLSearchParams(window.location.search);
    const status = params.get('mail_status');

    if (status === 'connected') {
      setNotice('Gmail 계정이 연결되었습니다.');
    } else if (status === 'error') {
      setError(
        params.get('message') ||
        'Google 계정 연결 중 오류가 발생했습니다.',
      );
    }

    if (status) {
      params.delete('mail_status');
      params.delete('message');

      const query = params.toString();
      const newUrl =
        window.location.pathname +
        (query ? `?${query}` : '') +
        window.location.hash;

      window.history.replaceState({}, '', newUrl);
    }
  }, [initialize]);

  const currentPage = pageTokens.length + 1;

  const selectedIndex = useMemo(
    () => messages.findIndex(
      (message) => message.id === selectedMessage?.id,
    ),
    [messages, selectedMessage],
  );

  const handleConnect = async () => {
    setIsConnecting(true);
    setError('');

    try {
      const data = await callMailApi('start_google_oauth');

      if (!data.authorizationUrl) {
        throw new Error('Google 인증 주소를 받지 못했습니다.');
      }

      window.location.assign(data.authorizationUrl);
    } catch (err) {
      setError(err.message || 'Google 계정 연결에 실패했습니다.');
      setIsConnecting(false);
    }
  };

  const handleConnectNaver = async (event) => {
    event.preventDefault();

    if (!naverEmail.trim() || !naverAppPassword.trim()) {
      setError('네이버 이메일 주소와 앱 비밀번호를 입력해 주세요.');
      return;
    }

    setIsConnectingNaver(true);
    setError('');

    try {
      await callMailApi('connect_naver', {
        email: naverEmail.trim(),
        appPassword: naverAppPassword.trim(),
      });

      setNaverAppPassword('');
      setShowNaverModal(false);
      setSelectedProvider('naver');
      setSearchInput('');
      setSearchQuery('');
      setPageTokens([]);
      setNextPageToken(null);

      const data = await callMailApi('get_accounts');
      setAccounts(data.accounts || []);

      await loadMessages('', null, 'naver');

      setNotice('네이버 메일 계정이 연결되었습니다.');
    } catch (err) {
      setError(err.message || '네이버 메일 연결에 실패했습니다.');
    } finally {
      setIsConnectingNaver(false);
    }
  };

  const handleSelectProvider = async (provider) => {
    if (provider === selectedProvider || isLoading) return;

    const targetAccount = accounts.find(
      (item) => item.provider === provider,
    );

    setSelectedProvider(provider);
    setSearchInput('');
    setSearchQuery('');
    setPageTokens([]);
    setNextPageToken(null);
    setSelectedMessage(null);
    setShowSenderDetails(false);
    setMessages([]);

    if (!targetAccount) return;

    setIsLoading(true);
    setError('');

    try {
      await loadMessages('', null, provider);
    } catch (err) {
      setError(err.message || '메일 목록을 불러오지 못했습니다.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    setError('');

    try {
      await loadMessages(searchQuery, null, selectedProvider);
      setPageTokens([]);
      setNotice('메일 목록을 새로고침했습니다.');
    } catch (err) {
      setError(err.message || '메일을 새로고침하지 못했습니다.');
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleSearch = async (event) => {
    event.preventDefault();

    const query = searchInput.trim();

    setSearchQuery(query);
    setPageTokens([]);
    setNextPageToken(null);
    setSelectedMessage(null);
    setIsLoading(true);
    setError('');

    try {
      await loadMessages(query, null, selectedProvider);
    } catch (err) {
      setError(err.message || '메일 검색에 실패했습니다.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleClearSearch = async () => {
    setSearchInput('');
    setSearchQuery('');
    setPageTokens([]);
    setSelectedMessage(null);
    setIsLoading(true);
    setError('');

    try {
      await loadMessages('', null, selectedProvider);
    } catch (err) {
      setError(err.message || '메일 목록을 불러오지 못했습니다.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleNextPage = async () => {
    if (!nextPageToken) return;

    const currentToken = nextPageToken;

    setIsLoading(true);
    setError('');

    try {
      setPageTokens((current) => [...current, currentToken]);
      await loadMessages(searchQuery, currentToken, selectedProvider);
    } catch (err) {
      setError(err.message || '다음 메일을 불러오지 못했습니다.');
    } finally {
      setIsLoading(false);
    }
  };

  const handlePreviousPage = async () => {
    if (pageTokens.length === 0) return;

    const newTokens = pageTokens.slice(0, -1);
    const previousToken = newTokens.length > 0
      ? newTokens[newTokens.length - 1]
      : null;

    setIsLoading(true);
    setError('');

    try {
      setPageTokens(newTokens);
      await loadMessages(searchQuery, previousToken, selectedProvider);
    } catch (err) {
      setError(err.message || '이전 메일을 불러오지 못했습니다.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenMessage = async (message) => {
    setIsLoadingDetail(true);
    setSelectedMessage(null);
    setShowSenderDetails(false);
    setCopiedEmail(false);
    setError('');

    try {
      const data = await callMailApi('get_message', {
        provider: selectedProvider,
        messageId: message.id,
      });

      setSelectedMessage(data);
    } catch (err) {
      setError(err.message || '메일 내용을 불러오지 못했습니다.');
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const openConfirmModal = (options) => {
    setConfirmModal(options);
  };

  const handleConfirmAction = async () => {
    if (!confirmModal?.onConfirm || isConfirming) return;

    setIsConfirming(true);

    try {
      await confirmModal.onConfirm();
      setConfirmModal(null);
    } catch (err) {
      setError(err.message || '요청을 처리하지 못했습니다.');
    } finally {
      setIsConfirming(false);
    }
  };

  const performTrashMessage = async (message) => {
    if (!message?.id || deletingMessageId) return;

    setDeletingMessageId(message.id);
    setError('');

    try {
      await callMailApi('trash_message', {
        provider: 'gmail',
        messageId: message.id,
      });

      setMessages((current) =>
        current.filter((item) => item.id !== message.id),
      );

      if (selectedMessage?.id === message.id) {
        setSelectedMessage(null);
        setShowSenderDetails(false);
      }

      setNotice('메일을 Gmail 휴지통으로 이동했습니다.');
    } catch (err) {
      setError(err.message || '메일을 휴지통으로 이동하지 못했습니다.');
    } finally {
      setDeletingMessageId(null);
    }
  };

  const handleTrashMessage = (message) => {
    if (isNaver || !message?.id || deletingMessageId) return;

    openConfirmModal({
      type: 'danger',
      icon: 'trash',
      title: '메일을 휴지통으로 이동할까요?',
      description: `${message.subject || '(제목 없음)'} 메일이 Gmail 휴지통으로 이동합니다. 휴지통에서 복구할 수 있습니다.`,
      confirmLabel: '휴지통으로 이동',
      onConfirm: () => performTrashMessage(message),
    });
  };

  const handleAdjacentMessage = async (direction) => {
    const nextIndex = selectedIndex + direction;

    if (nextIndex < 0 || nextIndex >= messages.length) return;

    await handleOpenMessage(messages[nextIndex]);
  };

  const handleCopyEmail = async () => {
    const email = getSenderEmail(selectedMessage?.from || '');

    if (!email || email === '보낸 사람 정보 없음') return;

    try {
      await navigator.clipboard.writeText(email);
      setCopiedEmail(true);
      setNotice('이메일 주소를 복사했습니다.');

      window.setTimeout(() => {
        setCopiedEmail(false);
      }, 1800);
    } catch {
      setError('이메일 주소를 복사하지 못했습니다. 브라우저 권한을 확인해 주세요.');
    }
  };

  const performDisconnect = async (provider) => {
    setIsLoading(true);
    setError('');

    try {
      await callMailApi('disconnect_account', { provider });

      const remainingAccounts = accounts.filter(
        (item) => item.provider !== provider,
      );

      setAccounts(remainingAccounts);

      const nextProvider = remainingAccounts.some(
        (item) => item.provider === selectedProvider,
      )
        ? selectedProvider
        : remainingAccounts[0]?.provider || 'gmail';

      setSelectedProvider(nextProvider);
      setSearchInput('');
      setSearchQuery('');
      setPageTokens([]);
      setNextPageToken(null);
      setSelectedMessage(null);

      if (remainingAccounts.some(
        (item) => item.provider === nextProvider,
      )) {
        await loadMessages('', null, nextProvider);
      } else {
        setMessages([]);
      }

      setNotice(
        provider === 'gmail'
          ? 'Gmail 계정 연결을 해제했습니다.'
          : '네이버 메일 계정 연결을 해제했습니다.',
      );
    } catch (err) {
      setError(err.message || '계정 연결을 해제하지 못했습니다.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDisconnect = (provider) => {
    const providerName = provider === 'gmail' ? 'Gmail' : '네이버 메일';

    openConfirmModal({
      type: 'danger',
      icon: 'disconnect',
      title: `${providerName} 연결을 해제할까요?`,
      description: `STATIC에 저장된 ${providerName} 연결 정보가 삭제됩니다. 이후 메일을 확인하려면 다시 연결해야 합니다.`,
      confirmLabel: '연결 해제',
      onConfirm: () => performDisconnect(provider),
    });
  };

  const handleBackToList = () => {
    setSelectedMessage(null);
    setShowSenderDetails(false);
  };

  const renderMessageList = () => (
    <div className="flex min-h-0 flex-1 flex-col bg-surface-secondary/70">
      <form
        onSubmit={handleSearch}
        className="border-b border-line px-3 py-3 sm:px-4"
      >
        <div className="group flex min-w-0 items-center gap-2 rounded-xl border border-line bg-surface px-3 transition-all duration-200 focus-within:border-ink/30 focus-within:shadow-sm">
          <Search
            size={15}
            className="shrink-0 text-muted transition-colors group-focus-within:text-ink"
          />

          <input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="메일 검색..."
            className="min-w-0 flex-1 bg-transparent py-2.5 text-xs text-ink outline-none placeholder:text-muted"
          />

          {searchInput && (
            <button
              type="button"
              onClick={() => {
                setSearchInput('');
                if (searchQuery) handleClearSearch();
              }}
              aria-label="검색어 지우기"
              className="flex size-6 items-center justify-center rounded-md text-muted transition hover:bg-surface-secondary hover:text-ink"
            >
              <X size={13} />
            </button>
          )}
        </div>

        {searchQuery && (
          <div className="mt-2 flex items-center justify-between gap-2">
            <p className="min-w-0 truncate text-[10px] text-muted">
              검색: <span className="font-semibold text-ink">{searchQuery}</span>
            </p>
            <button
              type="button"
              onClick={handleClearSearch}
              className="shrink-0 text-[10px] font-semibold text-muted transition hover:text-ink"
            >
              초기화
            </button>
          </div>
        )}
      </form>

      <div className="flex items-center justify-between border-b border-line bg-surface-secondary px-4 py-2.5">
        <span className="text-[11px] font-semibold text-ink">
          받은편지함
        </span>
        <span className="text-[10px] tabular-nums text-muted">
          {isLoading ? '불러오는 중' : `${messages.length}개`}
        </span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {isLoading ? (
          <LoadingSkeleton />
        ) : messages.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-5 text-center">
            <div className="flex size-11 items-center justify-center rounded-xl bg-surface text-muted">
              <Inbox size={21} />
            </div>
            <p className="mt-3 text-xs font-semibold text-ink">
              {searchQuery ? '검색 결과가 없습니다.' : '받은 메일이 없습니다.'}
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              {searchQuery
                ? '다른 검색어로 다시 검색해 보세요.'
                : '새로운 메일이 도착하면 여기에 표시됩니다.'}
            </p>
            {searchQuery && (
              <button
                type="button"
                onClick={handleClearSearch}
                className="mt-3 rounded-lg px-3 py-2 text-[11px] font-semibold text-ink transition hover:bg-surface"
              >
                전체 메일 보기
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-line/80 p-2">
            {messages.map((message) => {
              const sender = getSenderName(message.from);
              const isSelected = selectedMessage?.id === message.id;
              const isDeleting = deletingMessageId === message.id;

              return (
                <div
                  key={message.id}
                  className={`group relative my-1 flex min-w-0 items-start gap-1 rounded-lg border px-2 transition-all duration-200 sm:px-3 ${
                    isSelected
                      ? 'border-gray-200 bg-gray-50 shadow-sm'
                      : 'border-transparent bg-transparent hover:border-gray-100 hover:bg-gray-50'
                  }`}
                >
                  <span
                    className={`absolute bottom-2 left-0 top-2 w-[3px] rounded-r-full transition-colors ${
                      isSelected ? 'bg-ink' : 'bg-transparent group-hover:bg-ink/30'
                    }`}
                  />

                  <button
                    type="button"
                    onClick={() => handleOpenMessage(message)}
                    className="flex min-w-0 flex-1 items-start gap-2.5 py-3.5 pl-1 text-left"
                  >
                    <div
                      className={`flex size-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold transition-colors ${
                        isSelected
                          ? 'bg-surface-secondary text-ink'
                          : 'bg-surface text-muted'
                      }`}
                    >
                      {getInitial(sender)}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex min-w-0 items-center justify-between gap-2">
                        <span className={`truncate text-xs text-ink ${
                          isSelected ? 'font-bold' : 'font-semibold'
                        }`}>
                          {sender}
                        </span>
                        <span className="shrink-0 text-[10px] tabular-nums text-muted">
                          {formatDate(
                            message.internalDate
                              ? Number(message.internalDate)
                              : message.date,
                          )}
                        </span>
                      </div>

                      <p className={`mt-1 truncate text-xs text-ink ${
                        isSelected ? 'font-semibold' : 'font-medium'
                      }`}>
                        {message.subject || '(제목 없음)'}
                      </p>

                      <p className="mt-1 line-clamp-1 text-[10px] leading-relaxed text-muted">
                        {message.snippet || '미리보기가 없습니다.'}
                      </p>
                    </div>
                  </button>

                  {!isNaver && (
                    <div className="flex shrink-0 items-center self-center">
                      <IconButton
                        onClick={() => handleTrashMessage(message)}
                        disabled={Boolean(deletingMessageId)}
                        label="메일 휴지통으로 이동"
                        className="size-8 text-muted opacity-100 hover:bg-red-50 hover:text-red-600 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
                      >
                        {isDeleting ? (
                          <LoaderCircle size={15} className="animate-spin" />
                        ) : (
                          <Trash2 size={15} />
                        )}
                      </IconButton>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {!isLoading && messages.length > 0 && (
        <div className="flex shrink-0 items-center justify-between border-t border-line bg-surface-secondary/70 px-3 py-2.5 sm:px-4">
          <span className="text-[10px] text-muted">
            {currentPage} 페이지
          </span>

          <div className="flex items-center gap-1">
            <IconButton
              onClick={handlePreviousPage}
              disabled={pageTokens.length === 0 || isLoading}
              label="이전 페이지"
            >
              <ChevronLeft size={15} />
            </IconButton>

            <IconButton
              onClick={handleNextPage}
              disabled={!nextPageToken || isLoading}
              label="다음 페이지"
            >
              <ChevronRight size={15} />
            </IconButton>
          </div>
        </div>
      )}
    </div>
  );

  const renderMessageDetail = () => {
    if (isLoadingDetail) {
      return (
        <div className="flex min-h-[450px] flex-1 flex-col items-center justify-center gap-3 text-xs text-muted">
          <LoaderCircle size={23} className="animate-spin text-ink/60" />
          메일 내용을 불러오는 중...
        </div>
      );
    }

    if (!selectedMessage) {
      return (
        <div className="flex min-h-[450px] flex-1 flex-col items-center justify-center px-6 py-12 text-center">
          <div className="flex size-16 items-center justify-center rounded-2xl bg-surface-secondary text-muted">
            <MailOpen size={27} strokeWidth={1.5} />
          </div>
          <p className="mt-5 text-sm font-semibold text-ink">
            메일을 선택해 주세요.
          </p>
          <p className="mt-2 max-w-xs text-xs leading-relaxed text-muted">
            왼쪽 목록에서 메일을 선택하면 이곳에서 본문을 확인할 수 있습니다.
          </p>
        </div>
      );
    }

    return (
      <div className="flex min-h-0 flex-1 flex-col animate-[mailSlideIn_0.2s_ease-out] bg-surface">
        <div className="border-b border-line bg-surface px-4 py-5 sm:px-6 sm:py-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-md bg-surface-secondary px-2.5 py-1 text-[10px] font-semibold text-muted">
              받은 메일
            </span>
            <span className="text-[11px] text-muted">
              {selectedMessage.date || ''}
            </span>
          </div>

          <h3 className="break-words text-lg font-bold leading-snug tracking-[-0.025em] text-ink sm:text-xl">
            {selectedMessage.subject || '(제목 없음)'}
          </h3>

          <div className="mt-5 flex min-w-0 items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-secondary text-sm font-semibold text-muted">
              {getInitial(getSenderName(selectedMessage.from))}
            </div>

            <div className="min-w-0 flex-1">
              <button
                type="button"
                onClick={() => setShowSenderDetails((current) => !current)}
                aria-expanded={showSenderDetails}
                className="group flex max-w-full items-center gap-1.5 text-left"
              >
                <span className="truncate text-sm font-semibold text-ink">
                  {getSenderName(selectedMessage.from)}
                </span>
                {showSenderDetails ? (
                  <ChevronUp size={14} className="shrink-0 text-muted" />
                ) : (
                  <ChevronDown size={14} className="shrink-0 text-muted transition-transform group-hover:translate-y-0.5" />
                )}
              </button>

              <p className="mt-0.5 break-all text-xs text-muted">
                {getSenderEmail(selectedMessage.from)}
              </p>

              {showSenderDetails ? (
                <div className="mt-3 max-w-lg animate-[mailSlideIn_0.18s_ease-out] rounded-xl border border-line bg-surface-secondary/50 p-3.5">
                  <div className="space-y-2.5 text-xs">
                    <div className="flex items-start gap-3">
                      <span className="w-14 shrink-0 text-muted">보낸 사람</span>
                      <span className="min-w-0 break-all font-medium text-ink">
                        {selectedMessage.from || '-'}
                      </span>
                    </div>

                    <div className="flex items-start gap-3">
                      <span className="w-14 shrink-0 text-muted">받는 사람</span>
                      <span className="min-w-0 break-all text-ink">
                        {selectedMessage.to || '-'}
                      </span>
                    </div>

                    {selectedMessage.cc && (
                      <div className="flex items-start gap-3">
                        <span className="w-14 shrink-0 text-muted">참조</span>
                        <span className="min-w-0 break-all text-ink">
                          {selectedMessage.cc}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-3 border-t border-line pt-2.5">
                      <span className="text-muted">발신자 이메일</span>
                      <button
                        type="button"
                        onClick={handleCopyEmail}
                        className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 font-semibold text-ink transition hover:bg-surface hover:text-ink active:scale-95"
                      >
                        {copiedEmail ? (
                          <Check size={13} className="text-emerald-600" />
                        ) : (
                          <Copy size={13} />
                        )}
                        {copiedEmail ? '복사됨' : '주소 복사'}
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowSenderDetails(true)}
                  className="mt-2 text-[11px] text-muted transition hover:text-ink"
                >
                  받는 사람 및 세부정보 보기
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto bg-surface-secondary/40 p-2 sm:p-4">
          <div className="overflow-hidden rounded-xl border border-line bg-white shadow-sm shadow-black/[0.02]">
            {selectedMessage.bodyHtml ? (
              <EmailHtmlViewer html={selectedMessage.bodyHtml} />
            ) : (
              <div className="min-h-64 whitespace-pre-wrap break-words p-5 text-sm leading-7 text-ink sm:p-7">
                {selectedMessage.bodyText ||
                  selectedMessage.body ||
                  selectedMessage.snippet ||
                  '메일 본문이 비어 있습니다.'}
              </div>
            )}
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-line bg-surface px-4 py-3">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-muted">
            <span className="size-1.5 rounded-full bg-emerald-500" />
            {isNaver
              ? '네이버 메일 · 읽기 전용 조회'
              : 'Gmail · 메일 조회 및 휴지통 이동'}
          </span>

          <span className="text-[10px] text-muted">
            {selectedIndex >= 0
              ? `${selectedIndex + 1} / ${messages.length}`
              : ''}
          </span>
        </div>
      </div>
    );
  };

  const renderAccountCard = (provider) => {
    const isGmail = provider === 'gmail';
    const providerAccount = accounts.find(
      (item) => item.provider === provider,
    );
    const isSelected = selectedProvider === provider;

    return (
      <div
        key={provider}
        className={`flex min-w-0 items-center justify-between gap-3 rounded-xl border bg-surface px-4 py-3 transition-colors duration-200 ${
          isSelected ? 'border-ink/30' : 'border-line hover:border-ink/15'
        }`}
      >
        <button
          type="button"
          onClick={() => providerAccount && handleSelectProvider(provider)}
          disabled={!providerAccount || isLoading}
          className="flex min-w-0 flex-1 items-center gap-3 text-left disabled:cursor-default"
        >
          <div className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${
            isGmail
              ? 'bg-[#FCEFEF] text-[#D94F45]'
              : 'bg-[#EAF7EF] text-[#03A94D]'
          }`}>
            <Mail size={18} />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-sm font-semibold text-ink">
                {isGmail ? 'Gmail' : '네이버 메일'}
              </p>
              {isSelected && providerAccount && (
                <span className="rounded bg-surface-secondary px-1.5 py-0.5 text-[9px] font-semibold text-muted">
                  선택됨
                </span>
              )}
            </div>
            <p className="mt-0.5 truncate text-xs text-muted">
              {providerAccount?.email || (
                isGmail ? 'Google 계정 연결' : '네이버 계정 연결'
              )}
            </p>
          </div>
        </button>

        {providerAccount ? (
          <button
            type="button"
            onClick={() => handleDisconnect(provider)}
            disabled={isLoading}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium text-muted transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
          >
            <Link2Off size={13} />
            연결 해제
          </button>
        ) : isGmail ? (
          <button
            type="button"
            onClick={handleConnect}
            disabled={isConnecting || isLoading}
            className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-ink px-3 py-2 text-xs font-semibold text-white transition hover:opacity-85 active:scale-95 disabled:opacity-50"
          >
            {isConnecting && (
              <LoaderCircle size={13} className="animate-spin" />
            )}
            계정 연결
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setShowNaverModal(true)}
            disabled={isConnectingNaver || isLoading}
            className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-[#03A94D] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#029642] active:scale-95 disabled:opacity-50"
          >
            계정 연결
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-[1440px] flex-col gap-5">
      <PageHeader
        title="메일"
        description="연결된 메일을 확인하고 검색할 수 있습니다."
      >
        {account && (
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing || isLoading}
            className="group inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-xs font-semibold text-ink transition-all duration-200 hover:bg-surface-secondary active:scale-[0.97] disabled:opacity-50"
          >
            <RefreshCw
              size={14}
              className={isRefreshing ? 'animate-spin' : 'group-hover:rotate-45 transition-transform'}
            />
            새로고침
          </button>
        )}
      </PageHeader>

      <section className="-mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {renderAccountCard('gmail')}
        {renderAccountCard('naver')}
      </section>

      <section className="min-w-0 overflow-hidden rounded-xl border border-line bg-surface shadow-sm shadow-black/[0.02]">
        <div className="flex min-h-[58px] items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-secondary text-muted">
              <Inbox size={16} />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-ink">메일함</h2>
              <p className="text-[10px] text-muted">
                {account
                  ? '목록에서 메일을 선택하세요.'
                  : '메일 계정을 연결해 주세요.'}
              </p>
            </div>
          </div>

          {account && (
            <span className="shrink-0 rounded-md bg-surface-secondary px-2 py-1 text-[10px] font-medium text-muted">
              {isNaver ? '네이버 메일 연결됨' : 'Gmail 연결됨'}
            </span>
          )}
        </div>

        {!account && !isLoading ? (
          <div className="flex min-h-80 flex-col items-center justify-center px-5 py-12 text-center">
            <div className="flex size-14 items-center justify-center rounded-2xl bg-surface-secondary text-muted">
              <Mail size={25} />
            </div>
            <p className="mt-4 text-sm font-semibold text-ink">
              연결된 메일 계정이 없습니다.
            </p>
            <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-muted">
              Gmail 또는 네이버 메일 계정을 연결하면 받은 메일을 이곳에서 확인할 수 있습니다.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={handleConnect}
                disabled={isConnecting}
                className="inline-flex items-center gap-2 rounded-lg bg-ink px-4 py-2.5 text-xs font-semibold text-white transition hover:opacity-85 active:scale-95 disabled:opacity-50"
              >
                {isConnecting && (
                  <LoaderCircle size={14} className="animate-spin" />
                )}
                Gmail 연결하기
              </button>
              <button
                type="button"
                onClick={() => setShowNaverModal(true)}
                className="inline-flex items-center gap-2 rounded-lg bg-[#03A94D] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#029642] active:scale-95"
              >
                네이버 연결하기
              </button>
            </div>
          </div>
        ) : (
          <div className="flex min-h-[620px] flex-col md:min-h-[720px] md:flex-row">
            <div
              className={`flex min-h-[520px] w-full flex-col border-b border-line bg-surface-secondary/70 md:min-h-0 md:w-[360px] md:shrink-0 md:border-b-0 md:border-r lg:w-[390px] ${
                selectedMessage || isLoadingDetail
                  ? 'hidden md:flex'
                  : 'flex'
              }`}
            >
              {renderMessageList()}
            </div>

            <div
              className={`min-w-0 flex-1 flex-col bg-surface ${
                selectedMessage || isLoadingDetail
                  ? 'flex'
                  : 'hidden md:flex'
              }`}
            >
              <div className="flex shrink-0 items-center justify-between border-b border-line bg-surface px-3 py-2.5 md:hidden">
                <button
                  type="button"
                  onClick={handleBackToList}
                  disabled={!selectedMessage && !isLoadingDetail}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-muted transition hover:bg-surface-secondary hover:text-ink disabled:opacity-40"
                >
                  <ArrowLeft size={15} />
                  메일 목록
                </button>

                {selectedMessage && (
                  <div className="flex items-center gap-1">
                    <IconButton
                      onClick={() => handleAdjacentMessage(-1)}
                      disabled={selectedIndex <= 0 || isLoadingDetail || Boolean(deletingMessageId)}
                      label="이전 메일"
                    >
                      <ChevronLeft size={16} />
                    </IconButton>

                    <IconButton
                      onClick={() => handleAdjacentMessage(1)}
                      disabled={selectedIndex < 0 || selectedIndex >= messages.length - 1 || isLoadingDetail || Boolean(deletingMessageId)}
                      label="다음 메일"
                    >
                      <ChevronRight size={16} />
                    </IconButton>

                    {!isNaver && (
                      <IconButton
                        onClick={() => handleTrashMessage(selectedMessage)}
                        disabled={Boolean(deletingMessageId)}
                        label="메일 휴지통으로 이동"
                        className="text-red-500 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 size={16} />
                      </IconButton>
                    )}
                  </div>
                )}
              </div>

              <div className="hidden shrink-0 items-center justify-between border-b border-line bg-surface px-4 py-2.5 md:flex">
                <span className="text-[11px] font-semibold text-muted">
                  {selectedMessage ? '메일 내용' : '미리보기'}
                </span>

                {selectedMessage && (
                  <div className="flex items-center gap-1">
                    <span className="mr-2 text-[10px] tabular-nums text-muted">
                      {selectedIndex >= 0
                        ? `${selectedIndex + 1} / ${messages.length}`
                        : ''}
                    </span>

                    <IconButton
                      onClick={() => handleAdjacentMessage(-1)}
                      disabled={selectedIndex <= 0 || isLoadingDetail || Boolean(deletingMessageId)}
                      label="이전 메일"
                    >
                      <ChevronLeft size={16} />
                    </IconButton>

                    <IconButton
                      onClick={() => handleAdjacentMessage(1)}
                      disabled={selectedIndex < 0 || selectedIndex >= messages.length - 1 || isLoadingDetail || Boolean(deletingMessageId)}
                      label="다음 메일"
                    >
                      <ChevronRight size={16} />
                    </IconButton>

                    {!isNaver && (
                      <IconButton
                        onClick={() => handleTrashMessage(selectedMessage)}
                        disabled={Boolean(deletingMessageId)}
                        label="메일 휴지통으로 이동"
                        className="ml-1 text-red-500 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 size={16} />
                      </IconButton>
                    )}
                  </div>
                )}
              </div>

              {renderMessageDetail()}
            </div>
          </div>
        )}
      </section>

      <p className="text-[11px] leading-relaxed text-muted">
        Gmail은 메일 조회 및 휴지통 이동을 지원합니다. 네이버 메일은 읽기 전용으로 연결되어 메일 조회와 검색만 가능합니다.
      </p>

      {/* 네이버 메일 연결 모달 */}
      {showNaverModal && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 px-4 py-6 backdrop-blur-[3px] animate-[mailFadeIn_0.18s_ease-out]"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !isConnectingNaver
            ) {
              setShowNaverModal(false);
              setNaverAppPassword('');
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="naver-connect-title"
            className="w-full max-w-[420px] overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl shadow-black/15 animate-[mailModalIn_0.22s_ease-out]"
          >
            <div className="flex items-start justify-between border-b border-line px-5 py-5">
              <div className="flex items-center gap-3">
                <div className="flex size-10 items-center justify-center rounded-xl bg-[#EAF7EF] text-[#03A94D]">
                  <Mail size={20} />
                </div>
                <div>
                  <h3
                    id="naver-connect-title"
                    className="text-base font-bold text-ink"
                  >
                    네이버 메일 연결
                  </h3>
                  <p className="mt-0.5 text-[11px] text-muted">
                    IMAP을 통해 받은 메일을 불러옵니다.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowNaverModal(false);
                  setNaverAppPassword('');
                }}
                disabled={isConnectingNaver}
                aria-label="닫기"
                className="flex size-8 items-center justify-center rounded-lg text-muted transition hover:bg-surface-secondary hover:text-ink disabled:opacity-50"
              >
                <X size={17} />
              </button>
            </div>

            <form onSubmit={handleConnectNaver}>
              <div className="space-y-4 px-5 py-5">
                <div>
                  <label
                    htmlFor="naver-email"
                    className="mb-1.5 block text-xs font-semibold text-ink"
                  >
                    네이버 이메일 주소
                  </label>
                  <input
                    id="naver-email"
                    type="email"
                    autoComplete="username"
                    value={naverEmail}
                    onChange={(event) => setNaverEmail(event.target.value)}
                    placeholder="example@naver.com"
                    required
                    disabled={isConnectingNaver}
                    className="w-full rounded-xl border border-line bg-surface px-3.5 py-3 text-sm text-ink outline-none transition placeholder:text-muted focus:border-ink/40 disabled:opacity-60"
                  />
                </div>

                <div>
                  <label
                    htmlFor="naver-app-password"
                    className="mb-1.5 block text-xs font-semibold text-ink"
                  >
                    네이버 앱 비밀번호
                  </label>
                  <input
                    id="naver-app-password"
                    type="password"
                    autoComplete="new-password"
                    value={naverAppPassword}
                    onChange={(event) => setNaverAppPassword(event.target.value)}
                    placeholder="앱 비밀번호 입력"
                    required
                    disabled={isConnectingNaver}
                    className="w-full rounded-xl border border-line bg-surface px-3.5 py-3 text-sm text-ink outline-none transition placeholder:text-muted focus:border-ink/40 disabled:opacity-60"
                  />
                </div>

                <div className="rounded-xl bg-surface-secondary/70 p-3.5">
                  <div className="flex items-start gap-2">
                    <LockKeyhole size={15} className="mt-0.5 shrink-0 text-muted" />
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-ink">
                        안전한 연결 안내
                      </p>
                      <p className="mt-1 text-[11px] leading-relaxed text-muted">
                        앱 비밀번호는 암호화하여 저장합니다. 네이버 메일은 읽기 전용으로 연결되며 메일 보내기, 삭제, 읽음 상태 변경은 지원하지 않습니다.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-line bg-surface-secondary/50 px-5 py-4">
                <button
                  type="button"
                  onClick={() => {
                    setShowNaverModal(false);
                    setNaverAppPassword('');
                  }}
                  disabled={isConnectingNaver}
                  className="rounded-xl border border-line bg-surface px-4 py-2.5 text-xs font-semibold text-ink transition hover:bg-surface-secondary disabled:opacity-50"
                >
                  취소
                </button>

                <button
                  type="submit"
                  disabled={isConnectingNaver}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#03A94D] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#029642] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isConnectingNaver && (
                    <LoaderCircle size={14} className="animate-spin" />
                  )}
                  {isConnectingNaver ? '연결 확인 중...' : '네이버 메일 연결'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 확인 모달 */}
      {confirmModal && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 px-4 py-6 backdrop-blur-[3px] animate-[mailFadeIn_0.18s_ease-out]"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isConfirming) {
              setConfirmModal(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="mail-confirm-title"
            className="w-full max-w-[400px] overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl shadow-black/15 animate-[mailModalIn_0.22s_ease-out]"
          >
            <div className="px-6 pb-5 pt-6 text-center">
              <div className={`mx-auto flex size-12 items-center justify-center rounded-2xl ${
                confirmModal.type === 'danger'
                  ? 'bg-red-50 text-red-500'
                  : 'bg-surface-secondary text-ink'
              }`}>
                {confirmModal.icon === 'disconnect' ? (
                  <Link2Off size={22} />
                ) : confirmModal.icon === 'trash' ? (
                  <Trash2 size={22} />
                ) : (
                  <AlertTriangle size={22} />
                )}
              </div>

              <h3
                id="mail-confirm-title"
                className="mt-4 text-base font-bold tracking-tight text-ink"
              >
                {confirmModal.title}
              </h3>

              <p className="mx-auto mt-2 max-w-[310px] whitespace-pre-line text-xs leading-relaxed text-muted">
                {confirmModal.description}
              </p>
            </div>

            <div className="flex items-center gap-2 border-t border-line bg-surface-secondary/50 px-5 py-4">
              <button
                type="button"
                onClick={() => setConfirmModal(null)}
                disabled={isConfirming}
                className="flex-1 rounded-xl border border-line bg-surface px-4 py-2.5 text-xs font-semibold text-ink transition hover:bg-surface-secondary disabled:opacity-50"
              >
                취소
              </button>

              <button
                type="button"
                onClick={handleConfirmAction}
                disabled={isConfirming}
                className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 ${
                  confirmModal.type === 'danger'
                    ? 'bg-red-500 hover:bg-red-600'
                    : 'bg-ink hover:opacity-85'
                }`}
              >
                {isConfirming && (
                  <LoaderCircle size={14} className="animate-spin" />
                )}
                {isConfirming ? '처리 중...' : confirmModal.confirmLabel || '확인'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 성공 / 오류 토스트 */}
      {toast && (
        <div className="pointer-events-none fixed bottom-5 right-5 z-[110] w-[calc(100%-40px)] max-w-[380px] animate-[mailToastIn_0.25s_ease-out] sm:bottom-7 sm:right-7">
          <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3.5 shadow-xl shadow-black/10">
            <div className={`flex size-9 shrink-0 items-center justify-center rounded-xl ${
              toast.type === 'success'
                ? 'bg-emerald-50 text-emerald-600'
                : 'bg-red-50 text-red-500'
            }`}>
              {toast.type === 'success' ? (
                <CheckCircle2 size={18} />
              ) : (
                <AlertCircle size={18} />
              )}
            </div>

            <p className="min-w-0 flex-1 break-words text-xs font-medium leading-relaxed text-ink">
              {toast.message}
            </p>

            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="알림 닫기"
              className="flex size-7 shrink-0 items-center justify-center rounded-lg text-muted transition hover:bg-surface-secondary hover:text-ink"
            >
              <X size={15} />
            </button>
          </div>
        </div>
      )}

      <style>{`
        @keyframes mailSlideIn {
          from {
            opacity: 0;
            transform: translateY(5px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes mailFadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        @keyframes mailModalIn {
          from {
            opacity: 0;
            transform: translateY(10px) scale(0.97);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        @keyframes mailToastIn {
          from {
            opacity: 0;
            transform: translateY(12px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @media (prefers-reduced-motion: reduce) {
          * {
            scroll-behavior: auto !important;
            animation-duration: 0.01ms !important;
            transition-duration: 0.01ms !important;
          }
        }
      `}</style>
    </div>
  );
}
