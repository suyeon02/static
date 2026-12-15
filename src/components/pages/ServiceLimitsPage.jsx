
import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Cloud,
  Database,
  ExternalLink,
  Gauge,
  Globe2,
  LoaderCircle,
  RefreshCw,
  Server,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';

const EMPTY_USAGE = {
  total: 0,
  auth: 0,
  rest: 0,
  realtime: 0,
  storage: 0,
};

const USAGE_FIELDS = Object.keys(EMPTY_USAGE);
const DATABASE_LIMIT_BYTES = 500 * 1024 * 1024;

function isUsageReport(value) {
  if (
    !value ||
    typeof value !== 'object' ||
    !value.usage ||
    typeof value.usage !== 'object'
  ) {
    return false;
  }

  const validUsage =
    typeof value.fetchedAt === 'string' &&
    value.visits &&
    typeof value.visits.total === 'number' &&
    Number.isSafeInteger(value.visits.total) &&
    typeof value.visits.today === 'number' &&
    Number.isSafeInteger(value.visits.today) &&
    USAGE_FIELDS.every((key) => {
      return (
        typeof value.usage[key] === 'number' &&
        Number.isFinite(value.usage[key])
      );
    });

  const database = value.database;

  const validDatabase =
    database &&
    typeof database.sizeBytes === 'number' &&
    Number.isFinite(database.sizeBytes) &&
    database.sizeBytes >= 0 &&
    Array.isArray(database.tables) &&
    database.tables.every((table) => {
      return (
        table &&
        typeof table.tableName === 'string' &&
        typeof table.sizeBytes === 'number' &&
        Number.isFinite(table.sizeBytes) &&
        table.sizeBytes >= 0 &&
        typeof table.rowCountEstimate === 'number' &&
        Number.isFinite(table.rowCountEstimate)
      );
    });

  return Boolean(validUsage && validDatabase);
}

function formatNumber(value) {
  return new Intl.NumberFormat('ko-KR').format(value);
}

function formatBytes(bytes) {
  if (bytes < 1024) {
    return `${formatNumber(bytes)} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

const SERVICES = [
  {
    name: 'GitHub Pages',
    description: '사이트 정적 파일 배포 및 호스팅',
    icon: Globe2,
    limits: [
      { label: '게시 사이트 크기', value: '최대 1 GB' },
      { label: '월간 대역폭', value: '100 GB (soft limit)' },
    ],
    note: '현재 GitHub Actions로 배포하므로 시간당 10회 빌드 제한은 적용되지 않습니다. Pages 대역폭 사용량은 공개 API로 조회할 수 없습니다.',
    source:
      'https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits',
    sourceLabel: 'GitHub Pages 제한',
  },
  {
    name: 'Supabase',
    description: '로그인, 데이터베이스, 파일 저장 및 푸시 알림',
    icon: Server,
    limits: [
      { label: '월간 활성 사용자', value: '50,000명' },
      { label: '데이터베이스', value: '500 MB' },
      { label: '파일 저장 공간', value: '1 GB' },
      { label: '월간 데이터 전송', value: '5 GB + 캐시 5 GB' },
      { label: 'Edge Function 실행', value: '월 500,000회' },
      { label: '활성 프로젝트', value: '최대 2개' },
    ],
    note: '무료 프로젝트는 7일간 활동이 적으면 일시 중지될 수 있습니다. API 요청 수는 무제한입니다.',
    source: 'https://supabase.com/pricing',
    sourceLabel: 'Supabase 요금제',
    secondarySource:
      'https://supabase.com/docs/guides/functions/pricing',
    secondarySourceLabel: 'Edge Functions 한도',
  },
  {
    name: 'Open-Meteo',
    description: '대시보드 날씨 정보 API',
    icon: Cloud,
    limits: [
      { label: '일일 요청', value: '10,000회 미만' },
      { label: '시간당 요청', value: '5,000회' },
      { label: '분당 요청', value: '600회' },
    ],
    note: '무료 API는 비상업적 이용만 가능합니다. 계정별 사용량 조회 API는 제공되지 않습니다.',
    source: 'https://open-meteo.com/en/terms',
    sourceLabel: 'Open-Meteo 이용 약관',
  },
];

export default function ServiceLimitsPage() {
  const [usage, setUsage] = useState(null);
  const [visits, setVisits] = useState(null);
  const [database, setDatabase] = useState(null);
  const [fetchedAt, setFetchedAt] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [usageError, setUsageError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  const hasLoadedUsage = useRef(false);

  useEffect(() => {
    let isCurrent = true;
    let isRequestInFlight = false;

    const loadUsage = async () => {
      if (isRequestInFlight) return;

      isRequestInFlight = true;

      if (isCurrent) {
        setIsLoading(!hasLoadedUsage.current);
        setIsRefreshing(hasLoadedUsage.current);
      }

      try {
        const { data, error } =
          await supabase.functions.invoke('service-usage');

        if (error) throw error;

        if (!isUsageReport(data)) {
          throw new Error('Invalid service usage response.');
        }

        if (isCurrent) {
          setUsage(data.usage);
          setVisits(data.visits);
          setDatabase(data.database);
          setFetchedAt(data.fetchedAt);
          setUsageError('');

          hasLoadedUsage.current = true;
        }
      } catch {
        if (isCurrent) {
          setUsageError(
            '사용량을 불러오지 못했습니다. 데이터베이스 조회 SQL, 방문 기록 마이그레이션, 서버 설정과 Management API 권한을 확인해 주세요.',
          );
        }
      } finally {
        isRequestInFlight = false;

        if (isCurrent) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    };

    void loadUsage();

    const timerId = window.setInterval(
      () => void loadUsage(),
      5 * 60 * 1000,
    );

    return () => {
      isCurrent = false;
      window.clearInterval(timerId);
    };
  }, [refreshKey]);

  const databaseUsagePercent = database
    ? (database.sizeBytes / DATABASE_LIMIT_BYTES) * 100
    : 0;

  const databaseRemaining = database
    ? Math.max(0, DATABASE_LIMIT_BYTES - database.sizeBytes)
    : 0;

  const sortedTables = database
    ? [...database.tables].sort((a, b) => b.sizeBytes - a.sizeBytes)
    : [];

  return (
    <div className="space-y-4 pb-6">
      <div className="rounded border border-line-soft bg-subtle p-4 text-small leading-relaxed text-muted">
        <div className="flex items-center gap-2 font-bold text-ink">
          <Gauge size={16} aria-hidden="true" />
          무료 플랜 기준 참고 한도
        </div>

        <p className="mt-1">
          Supabase API 요청은 최근 24시간 사용량을 자동으로 갱신합니다.
          데이터베이스 사용량은 PostgreSQL에서 직접 조회합니다.
          GitHub Pages 대역폭과 Open-Meteo 요청량은 공개 사용량 API가 없어
          실시간 조회할 수 없으며, 무료 한도만 표시합니다.
        </p>

        <p className="mt-2 text-meta">
          사용량은 약 15분 단위로 집계되며 화면은 5분마다 갱신됩니다.
          데이터베이스 한도는 500 MB 기준입니다.
        </p>
      </div>

      {/* 사이트 접속 횟수 */}
      <section className="ui-card space-y-4 p-5">
        <div className="flex items-start gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-subtle text-muted">
            <Activity size={18} aria-hidden="true" />
          </div>

          <div>
            <h2 className="font-bold text-ink">사이트 접속 횟수</h2>
            <p className="mt-1 text-small text-muted">
              브라우저 탭을 새로 열면 1회로 집계합니다.
              IP 주소나 계정 정보는 저장하지 않습니다.
            </p>
          </div>
        </div>

        {visits && (
          <dl className="grid grid-cols-2 gap-2">
            {[
              ['전체 접속', visits.total],
              ['오늘 접속 (한국 시간)', visits.today],
            ].map(([label, count]) => (
              <div
                key={label}
                className="rounded border border-line-soft bg-canvas p-3"
              >
                <dt className="text-meta text-muted">{label}</dt>
                <dd className="mt-1 font-bold tabular-nums text-ink">
                  {formatNumber(count)}
                </dd>
              </div>
            ))}
          </dl>
        )}

        {!visits && isLoading && (
          <p className="flex items-center gap-2 text-small text-muted">
            <LoaderCircle size={14} className="animate-spin" />
            접속 횟수 불러오는 중...
          </p>
        )}
      </section>

      {/* 데이터베이스 사용량 */}
      <section className="ui-card space-y-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-subtle text-muted">
              <Database size={18} aria-hidden="true" />
            </div>

            <div>
              <h2 className="font-bold text-ink">
                SUPABASE DATABASE 사용량
              </h2>
              <p className="mt-1 text-small text-muted">
                전체 데이터베이스 및 테이블별 저장 공간
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setRefreshKey((key) => key + 1)}
            disabled={isLoading || isRefreshing}
            className="ui-btn ui-btn-secondary h-8"
            aria-label="데이터베이스 사용량 새로고침"
          >
            {isRefreshing ? (
              <LoaderCircle size={14} className="animate-spin" />
            ) : (
              <RefreshCw size={14} />
            )}
            새로고침
          </button>
        </div>

        {database && (
          <>
            <div className="rounded border border-line-soft bg-canvas p-4">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className="text-meta text-muted">
                    전체 데이터베이스 크기
                  </p>

                  <p className="mt-1 text-2xl font-bold tabular-nums text-ink">
                    {formatBytes(database.sizeBytes)}
                  </p>
                </div>

                <p className="text-small text-muted">
                  / 500 MB
                </p>
              </div>

              <div
                className="mt-4 h-2 overflow-hidden rounded-full bg-subtle"
                role="progressbar"
                aria-label="데이터베이스 용량 사용률"
                aria-valuenow={Math.min(
                  100,
                  databaseUsagePercent,
                )}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="h-full rounded-full bg-amber-500 transition-all"
                  style={{
                    width: `${Math.min(100, databaseUsagePercent)}%`,
                  }}
                />
              </div>

              <div className="mt-2 flex justify-between gap-2 text-meta text-muted">
                <span>
                  사용률 {databaseUsagePercent.toFixed(2)}%
                </span>

                <span>
                  {databaseUsagePercent > 100
                    ? '한도 초과'
                    : `남은 용량 ${formatBytes(databaseRemaining)}`}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="rounded border border-line-soft bg-canvas p-3">
                <p className="text-meta text-muted">
                  데이터베이스 크기
                </p>
                <p className="mt-1 font-bold tabular-nums text-ink">
                  {formatBytes(database.sizeBytes)}
                </p>
              </div>

              <div className="rounded border border-line-soft bg-canvas p-3">
                <p className="text-meta text-muted">
                  남은 용량
                </p>
                <p className="mt-1 font-bold tabular-nums text-ink">
                  {formatBytes(databaseRemaining)}
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <h3 className="font-bold text-ink">
                  테이블별 사용량
                </h3>
                <p className="mt-1 text-small text-muted">
                  저장 공간이 큰 테이블부터 표시합니다.
                </p>
              </div>

              {sortedTables.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[360px] text-left text-small">
                    <thead>
                      <tr className="border-b border-line-soft text-meta text-muted">
                        <th className="py-2 pr-3 font-medium">
                          테이블
                        </th>
                        <th className="py-2 px-2 text-right font-medium">
                          행 수 (추정)
                        </th>
                        <th className="py-2 pl-2 text-right font-medium">
                          크기
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {sortedTables.map((table) => (
                        <tr
                          key={table.tableName}
                          className="border-b border-line-soft last:border-0"
                        >
                          <td className="py-3 pr-3 font-medium text-ink">
                            {table.tableName}
                          </td>

                          <td className="px-2 py-3 text-right tabular-nums text-muted">
                            {formatNumber(table.rowCountEstimate)}
                          </td>

                          <td className="py-3 pl-2 text-right font-bold tabular-nums text-ink">
                            {formatBytes(table.sizeBytes)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="rounded border border-line-soft bg-subtle p-3 text-small text-muted">
                  표시할 테이블이 없습니다.
                </p>
              )}
            </div>

            <p className="text-meta leading-relaxed text-muted">
              전체 데이터베이스 크기는 PostgreSQL이 보고하는 실제
              데이터베이스 크기이며, 테이블별 크기는 인덱스와
              TOAST 저장 공간을 포함합니다. 테이블별 행 수는
              PostgreSQL 통계 기반 추정치입니다.
            </p>
          </>
        )}

        {!database && isLoading && (
          <p className="flex items-center gap-2 text-small text-muted">
            <LoaderCircle size={14} className="animate-spin" />
            데이터베이스 사용량 불러오는 중...
          </p>
        )}

        {!database && !isLoading && usageError && (
          <p className="text-small text-muted">
            데이터베이스 사용량을 표시할 수 없습니다.
          </p>
        )}
      </section>

      {/* API 요청 사용량 */}
      <section className="ui-card space-y-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-subtle text-muted">
              <Activity size={18} aria-hidden="true" />
            </div>

            <div>
              <h2 className="font-bold text-ink">
                SUPABASE API 요청 · 최근 24시간
              </h2>
              <p className="mt-1 text-small text-muted">
                프로젝트 전체 Auth, REST, Realtime, Storage 요청 수입니다.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setRefreshKey((key) => key + 1)}
            disabled={isLoading || isRefreshing}
            className="ui-btn ui-btn-secondary h-8"
            aria-label="Supabase 사용량 새로고침"
          >
            {isRefreshing ? (
              <LoaderCircle size={14} className="animate-spin" />
            ) : (
              <RefreshCw size={14} />
            )}
            새로고침
          </button>
        </div>

        {usageError && (
          <p
            role="alert"
            className="rounded border border-amber-300 bg-amber-50 p-3 text-small text-amber-900"
          >
            {usageError}{' '}
            <a
              href="https://github.com/suyeon02/static/blob/main/supabase/SERVICE_USAGE_SETUP.md"
              target="_blank"
              rel="noreferrer"
              className="font-bold underline underline-offset-2"
            >
              설정 안내
            </a>
          </p>
        )}

        {usage && (
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {[
              ['전체 요청', usage.total],
              ['Auth', usage.auth],
              ['REST', usage.rest],
              ['Realtime', usage.realtime],
              ['Storage', usage.storage],
            ].map(([label, count]) => (
              <div
                key={label}
                className="rounded border border-line-soft bg-canvas p-3"
              >
                <dt className="text-meta text-muted">{label}</dt>
                <dd className="mt-1 font-bold tabular-nums text-ink">
                  {formatNumber(count)}
                </dd>
              </div>
            ))}
          </dl>
        )}

        {!usage && isLoading && (
          <p className="flex items-center gap-2 text-small text-muted">
            <LoaderCircle size={14} className="animate-spin" />
            사용량 불러오는 중...
          </p>
        )}

        {fetchedAt && (
          <p className="text-meta text-muted">
            마지막 갱신:{' '}
            {new Intl.DateTimeFormat('ko-KR', {
              dateStyle: 'medium',
              timeStyle: 'short',
            }).format(new Date(fetchedAt))}
          </p>
        )}

        <a
          href="https://api.supabase.com/#get-/v1/projects/-ref-/analytics/endpoints/usage.api-counts"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-small font-bold text-ink underline underline-offset-2"
        >
          Supabase 사용량 API 설명
          <ExternalLink size={12} aria-hidden="true" />
        </a>
      </section>

      {/* 서비스별 무료 한도 */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {SERVICES.map((service) => {
          const Icon = service.icon;

          return (
            <section
              key={service.name}
              className="ui-card space-y-4 p-5"
            >
              <div className="flex items-start gap-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-subtle text-muted">
                  <Icon size={18} aria-hidden="true" />
                </div>

                <div className="min-w-0">
                  <h2 className="font-bold text-ink">
                    {service.name}
                  </h2>
                  <p className="mt-1 text-small text-muted">
                    {service.description}
                  </p>
                </div>
              </div>

              <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {service.limits.map((limit) => (
                  <div
                    key={limit.label}
                    className="rounded border border-line-soft bg-canvas p-3"
                  >
                    <dt className="text-meta text-muted">
                      {limit.label}
                    </dt>
                    <dd className="mt-1 font-bold tabular-nums text-ink">
                      {limit.value}
                    </dd>
                  </div>
                ))}
              </dl>

              <p className="rounded border border-line-soft bg-subtle p-3 text-small leading-relaxed text-muted">
                {service.note}
              </p>

              <div className="flex flex-wrap gap-x-4 gap-y-2 text-small">
                <a
                  href={service.source}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-bold text-ink underline underline-offset-2"
                >
                  {service.sourceLabel}
                  <ExternalLink size={12} aria-hidden="true" />
                </a>

                {service.secondarySource && (
                  <a
                    href={service.secondarySource}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-bold text-ink underline underline-offset-2"
                  >
                    {service.secondarySourceLabel}
                    <ExternalLink size={12} aria-hidden="true" />
                  </a>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
