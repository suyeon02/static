
import React, { useCallback, useEffect, useState } from 'react';
import {
  Mail,
  Search,
  RefreshCw,
  Link2,
  Unlink,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  Inbox,
  LoaderCircle,
  AlertCircle,
  ExternalLink,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';

function formatDate(value) {
  if (!value) return '';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat('ko-KR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function getSenderName(value = '') {
  const match = value.match(/^"?([^"<]+)"?\s*<.*>$/);

  if (match) {
    return match[1].trim();
  }

  return value || '보낸 사람 정보 없음';
}

export default function MailPage() {
  const [accounts, setAccounts] = useState([]);
  const [messages, setMessages] = useState([]);
  const [selectedMessage, setSelectedMessage] = useState(null);

  const [searchText, setSearchText] = useState('');
  const [currentQuery, setCurrentQuery] = useState('');
  const [nextPageToken, setNextPageToken] = useState(null);
  const [pageTokens, setPageTokens] = useState([]);

  const [isLoadingAccounts, setIsLoadingAccounts] = useState(true);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);

  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const gmailAccount = accounts.find(
    (account) => account.provider === 'gmail',
  );

  const callMailApi = useCallback(async (body) => {
    const { data, error: invokeError } =
      await supabase.functions.invoke('mail-api', {
        body,
      });

    if (invokeError) {
      let message = invokeError.message;

      try {
        const response = invokeError.context;

        if (response && typeof response.json === 'function') {
          const responseData = await response.json();

          if (responseData?.error) {
            message = responseData.error;
          }
        }
      } catch {
        // 응답 본문을 읽지 못하면 기본 오류 메시지를 사용합니다.
      }

      throw new Error(message || '메일 서버와 통신하지 못했습니다.');
    }

    if (data?.error) {
      throw new Error(data.error);
    }

    return data;
  }, []);

  const loadAccounts = useCallback(async () => {
    setIsLoadingAccounts(true);
    setError('');

    try {
      const data = await callMailApi({
        action: 'get_accounts',
      });

      setAccounts(data.accounts ?? []);

      return data.accounts ?? [];
    } catch (err) {
      setError(err.message || '메일 계정을 불러오지 못했습니다.');
      return [];
    } finally {
      setIsLoadingAccounts(false);
    }
  }, [callMailApi]);

  const loadMessages = useCallback(async (
    query = '',
    pageToken = null,
  ) => {
    setIsLoadingMessages(true);
    setError('');
    setSelectedMessage(null);

    try {
      const data = await callMailApi({
        action: 'list_messages',
        query,
        pageToken,
        maxResults: 20,
      });

      setMessages(data.messages ?? []);
      setNextPageToken(data.nextPageToken ?? null);
      setCurrentQuery(query);

      return true;
    } catch (err) {
      setError(err.message || '메일 목록을 불러오지 못했습니다.');
      setMessages([]);
      setNextPageToken(null);

      return false;
    } finally {
      setIsLoadingMessages(false);
    }
  }, [callMailApi]);

  const refreshMail = useCallback(async () => {
    setPageTokens([]);
    await loadMessages(currentQuery, null);
  }, [currentQuery, loadMessages]);

  useEffect(() => {
    let isMounted = true;

    const initialize = async () => {
      const params = new URLSearchParams(window.location.search);
      const mailStatus = params.get('mail_status');
      const mailError = params.get('error');

      if (mailStatus === 'connected') {
        setNotice('Gmail 계정이 성공적으로 연결됐습니다.');
      } else if (mailError) {
        setError(
          mailError === 'access_denied'
            ? 'Google 계정 연결이 취소됐습니다.'
            : 'Google 계정 연결 중 문제가 발생했습니다.',
        );
      }

      if (mailStatus || mailError) {
        window.history.replaceState(
          {},
          '',
          `${window.location.pathname}${window.location.hash}`,
        );
      }

      const { data: sessionData, error: sessionError } =
        await supabase.auth.getSession();

      if (!isMounted) return;

      if (sessionError || !sessionData?.session) {
        setError('로그인 상태를 확인할 수 없습니다. 다시 로그인해 주세요.');
        setIsLoadingAccounts(false);
        return;
      }

      const loadedAccounts = await loadAccounts();

      if (!isMounted) return;

      const hasGmail = loadedAccounts.some(
        (account) => account.provider === 'gmail',
      );

      if (hasGmail) {
        await loadMessages('', null);
      }
    };

    initialize();

    return () => {
      isMounted = false;
    };
  }, [loadAccounts, loadMessages]);

  const handleConnectGmail = async () => {
    setIsConnecting(true);
    setError('');
    setNotice('');

    try {
      const data = await callMailApi({
        action: 'start_google_oauth',
      });

      if (!data.authorizationUrl) {
        throw new Error('Google 인증 주소를 받지 못했습니다.');
      }

      window.location.assign(data.authorizationUrl);
    } catch (err) {
      setError(err.message || 'Gmail 연결을 시작하지 못했습니다.');
      setIsConnecting(false);
    }
  };

  const handleDisconnectGmail = async () => {
    const confirmed = window.confirm(
      'Gmail 계정 연결을 해제할까요? 저장된 인증 정보도 삭제됩니다.',
    );

    if (!confirmed) return;

    setIsDisconnecting(true);
    setError('');
    setNotice('');

    try {
      await callMailApi({
        action: 'disconnect_account',
        provider: 'gmail',
      });

      setAccounts((previous) =>
        previous.filter((account) => account.provider !== 'gmail'),
      );

      setMessages([]);
      setSelectedMessage(null);
      setNextPageToken(null);
      setPageTokens([]);
      setSearchText('');
      setCurrentQuery('');

      setNotice('Gmail 계정 연결을 해제했습니다.');
    } catch (err) {
      setError(err.message || '계정 연결을 해제하지 못했습니다.');
    } finally {
      setIsDisconnecting(false);
    }
  };

  const handleSearch = async (event) => {
    event.preventDefault();

    setPageTokens([]);
    await loadMessages(searchText.trim(), null);
  };

  const handleNextPage = async () => {
    if (!nextPageToken || isLoadingMessages) return;

    const success = await loadMessages(
      currentQuery,
      nextPageToken,
    );

    if (success) {
      setPageTokens((previous) => [
        ...previous,
        nextPageToken,
      ]);
    }
  };

  const handlePreviousPage = async () => {
    if (pageTokens.length === 0 || isLoadingMessages) return;

    const previousTokens = [...pageTokens];
    previousTokens.pop();

    const previousPageToken =
      previousTokens.length > 0
        ? previousTokens[previousTokens.length - 1]
        : null;

    const success = await loadMessages(
      currentQuery,
      previousPageToken,
    );

    if (success) {
      setPageTokens(previousTokens);
    }
  };

  const handleOpenMessage = async (message) => {
    setIsLoadingDetail(true);
    setError('');

    try {
      const data = await callMailApi({
        action: 'get_message',
        messageId: message.id,
      });

      setSelectedMessage(data);
    } catch (err) {
      setError(err.message || '메일 내용을 불러오지 못했습니다.');
    } finally {
      setIsLoadingDetail(false);
    }
  };

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <header>
        <h1 className="text-heading font-extrabold tracking-[-0.02em]">
          메일
        </h1>
        <p className="mt-1 text-small text-muted">
          여러 메일 계정을 한곳에서 확인하는 공간입니다.
        </p>
      </header>

      {/* 메일 계정 */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-line bg-surface p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface-secondary">
                <Mail size={21} className="text-ink" />
              </div>

              <div className="min-w-0">
                <p className="text-sm font-bold text-ink">Gmail</p>
                <p className="mt-1 truncate text-xs text-muted">
                  {gmailAccount?.email || 'Google 계정 연결'}
                </p>
              </div>
            </div>

            <span
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${
                gmailAccount
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-surface-secondary text-muted'
              }`}
            >
              {isLoadingAccounts
                ? '확인 중'
                : gmailAccount
                  ? '연결됨'
                  : '미연결'}
            </span>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {gmailAccount ? (
              <button
                type="button"
                onClick={handleDisconnectGmail}
                disabled={isDisconnecting}
                className="inline-flex items-center gap-2 rounded-xl border border-line px-4 py-2.5 text-xs font-semibold text-muted transition hover:bg-surface-secondary disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isDisconnecting ? (
                  <LoaderCircle size={15} className="animate-spin" />
                ) : (
                  <Unlink size={15} />
                )}
                연결 해제
              </button>
            ) : (
              <button
                type="button"
                onClick={handleConnectGmail}
                disabled={isConnecting || isLoadingAccounts}
                className="inline-flex items-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-xs font-semibold text-white transition hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isConnecting ? (
                  <LoaderCircle size={15} className="animate-spin" />
                ) : (
                  <Link2 size={15} />
                )}
                Google 계정 연결
                <ExternalLink size={13} />
              </button>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-line bg-surface p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface-secondary">
                <Mail size={21} className="text-ink" />
              </div>

              <div className="min-w-0">
                <p className="text-sm font-bold text-ink">
                  네이버 메일
                </p>
                <p className="mt-1 text-xs text-muted">
                  네이버 계정 연결
                </p>
              </div>
            </div>

            <span className="shrink-0 rounded-full bg-surface-secondary px-3 py-1 text-xs text-muted">
              준비 중
            </span>
          </div>

          <p className="mt-5 text-xs leading-5 text-muted">
            네이버 메일은 무료로 연동할 수 있는 방법을 확인한 후 추가할 예정입니다.
          </p>
        </div>
      </section>

      {/* 알림 */}
      {notice && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <Mail size={17} className="mt-0.5 shrink-0" />
          <p>{notice}</p>
          <button
            type="button"
            onClick={() => setNotice('')}
            className="ml-auto text-xs font-semibold"
          >
            닫기
          </button>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle size={17} className="mt-0.5 shrink-0" />
          <p className="min-w-0 flex-1 break-words">{error}</p>
          <button
            type="button"
            onClick={() => setError('')}
            className="shrink-0 text-xs font-semibold"
          >
            닫기
          </button>
        </div>
      )}

      {/* 메일 목록 및 상세 */}
      <section className="min-w-0 overflow-hidden rounded-2xl border border-line bg-surface">
        {selectedMessage ? (
          <div className="min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
              <button
                type="button"
                onClick={() => setSelectedMessage(null)}
                className="inline-flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-semibold text-muted transition hover:bg-surface-secondary hover:text-ink"
              >
                <ArrowLeft size={17} />
                메일 목록
              </button>
            </div>

            <article className="min-w-0 p-5 md:p-7">
              <h2 className="break-words text-lg font-bold leading-7 text-ink">
                {selectedMessage.subject}
              </h2>

              <div className="mt-5 space-y-2 border-b border-line pb-5 text-xs">
                <p className="break-words text-ink">
                  <span className="mr-2 text-muted">보낸 사람</span>
                  {selectedMessage.from}
                </p>

                {selectedMessage.to && (
                  <p className="break-words text-ink">
                    <span className="mr-2 text-muted">받는 사람</span>
                    {selectedMessage.to}
                  </p>
                )}

                {selectedMessage.cc && (
                  <p className="break-words text-ink">
                    <span className="mr-2 text-muted">참조</span>
                    {selectedMessage.cc}
                  </p>
                )}

                <p className="text-muted">
                  {formatDate(
                    selectedMessage.internalDate
                      ? Number(selectedMessage.internalDate)
                      : selectedMessage.date,
                  )}
                </p>
              </div>

              <div className="min-h-48 whitespace-pre-wrap break-words py-6 text-sm leading-7 text-ink">
                {selectedMessage.body || selectedMessage.snippet || '표시할 메일 본문이 없습니다.'}
              </div>
            </article>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-4 border-b border-line p-4 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="text-sm font-bold text-ink">
                  받은 메일
                </h2>
                <p className="mt-1 text-xs text-muted">
                  {gmailAccount
                    ? gmailAccount.email
                    : 'Gmail 계정을 연결해 주세요.'}
                </p>
              </div>

              {gmailAccount && (
                <button
                  type="button"
                  onClick={refreshMail}
                  disabled={isLoadingMessages}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-line px-3 py-2 text-xs font-semibold text-muted transition hover:bg-surface-secondary disabled:opacity-50"
                >
                  <RefreshCw
                    size={14}
                    className={isLoadingMessages ? 'animate-spin' : ''}
                  />
                  새로고침
                </button>
              )}
            </div>

            {gmailAccount && (
              <form
                onSubmit={handleSearch}
                className="flex gap-2 border-b border-line p-4"
              >
                <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-line bg-surface-secondary px-3">
                  <Search size={16} className="shrink-0 text-muted" />
                  <input
                    type="text"
                    value={searchText}
                    onChange={(event) => setSearchText(event.target.value)}
                    placeholder="메일 검색 (예: from:google subject:안내)"
                    className="min-w-0 flex-1 bg-transparent py-3 text-sm text-ink outline-none placeholder:text-muted"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isLoadingMessages}
                  className="shrink-0 rounded-xl bg-ink px-4 text-xs font-semibold text-white transition hover:opacity-80 disabled:opacity-50"
                >
                  검색
                </button>
              </form>
            )}

            {!gmailAccount && !isLoadingAccounts ? (
              <div className="flex min-h-64 flex-col items-center justify-center px-5 py-12 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-secondary">
                  <Inbox size={25} className="text-muted" />
                </div>

                <p className="mt-4 text-sm font-semibold text-ink">
                  연결된 메일이 없습니다.
                </p>

                <p className="mt-2 text-xs leading-5 text-muted">
                  Gmail 계정을 연결하면 받은 메일을 이곳에서 확인할 수 있습니다.
                </p>
              </div>
            ) : isLoadingAccounts || isLoadingMessages ? (
              <div className="flex min-h-64 flex-col items-center justify-center gap-3 text-muted">
                <LoaderCircle size={24} className="animate-spin" />
                <p className="text-xs">메일을 불러오는 중입니다.</p>
              </div>
            ) : messages.length === 0 ? (
              <div className="flex min-h-64 flex-col items-center justify-center px-5 py-12 text-center">
                <Inbox size={28} className="text-muted" />

                <p className="mt-4 text-sm font-semibold text-ink">
                  메일이 없습니다.
                </p>

                <p className="mt-2 text-xs text-muted">
                  {currentQuery
                    ? '검색 조건에 맞는 메일을 찾지 못했습니다.'
                    : '받은편지함에 표시할 메일이 없습니다.'}
                </p>
              </div>
            ) : (
              <>
                <div className="divide-y divide-line">
                  {messages.map((message) => (
                    <button
                      key={message.id}
                      type="button"
                      onClick={() => handleOpenMessage(message)}
                      className="flex w-full min-w-0 flex-col gap-2 px-4 py-4 text-left transition hover:bg-surface-secondary md:px-5"
                    >
                      <div className="flex min-w-0 items-start justify-between gap-3">
                        <p className="min-w-0 truncate text-sm font-semibold text-ink">
                          {getSenderName(message.from)}
                        </p>

                        <span className="shrink-0 text-[11px] text-muted">
                          {formatDate(
                            message.internalDate
                              ? Number(message.internalDate)
                              : message.date,
                          )}
                        </span>
                      </div>

                      <p className="truncate text-sm font-medium text-ink">
                        {message.subject}
                      </p>

                      <p className="line-clamp-2 break-words text-xs leading-5 text-muted">
                        {message.snippet}
                      </p>
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-between border-t border-line px-4 py-3">
                  <span className="text-xs text-muted">
                    {pageTokens.length + 1} 페이지
                  </span>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handlePreviousPage}
                      disabled={pageTokens.length === 0 || isLoadingMessages}
                      className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-2 text-xs font-semibold text-muted transition hover:bg-surface-secondary disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ChevronLeft size={15} />
                      이전
                    </button>

                    <button
                      type="button"
                      onClick={handleNextPage}
                      disabled={!nextPageToken || isLoadingMessages}
                      className="inline-flex items-center gap-1 rounded-lg border border-line px-3 py-2 text-xs font-semibold text-muted transition hover:bg-surface-secondary disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      다음
                      <ChevronRight size={15} />
                    </button>
                  </div>
                </div>
              </>
            )}
          </>
        )}
      </section>

      {isLoadingDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20">
          <div className="flex items-center gap-3 rounded-xl bg-surface px-5 py-4 shadow-lg">
            <LoaderCircle size={19} className="animate-spin text-ink" />
            <span className="text-sm font-medium text-ink">
              메일 내용을 불러오는 중입니다.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
