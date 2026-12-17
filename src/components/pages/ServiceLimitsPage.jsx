
import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Database,
  ExternalLink,
  LoaderCircle,
  RefreshCw,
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

// Supabase 무료 플랜 데이터베이스 용량 비교 기준
const DATABASE_LIMIT_BYTES = 500 * 1024 * 1024;

const CHART_COLORS = [
  '#E6A23C',
  '#65A9D8',
  '#79B99A',
  '#A18BD0',
  '#E58FA7',
  '#7F9DAF',
  '#C5A66D',
  '#8FA6C8',
];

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
    value.visits.total >= 0 &&
    typeof value.visits.today === 'number' &&
    Number.isSafeInteger(value.visits.today) &&
    value.visits.today >= 0 &&
    USAGE_FIELDS.every((key) => {
      return (
        typeof value.usage[key] === 'number' &&
        Number.isFinite(value.usage[key]) &&
        value.usage[key] >= 0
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

// 테이블별 저장 공간 원형 차트
function TableDonutChart({ tables }) {
  const [selectedTable, setSelectedTable] = useState(null);
  const [hoveredTable, setHoveredTable] = useState(null);

  const totalBytes = tables.reduce(
    (sum, table) => sum + table.sizeBytes,
    0,
  );

  const radius = 78;
  const strokeWidth = 24;
  const circumference = 2 * Math.PI * radius;

  let accumulatedPercentage = 0;

  const chartData = tables.map((table, index) => {
    const percentage =
      totalBytes > 0
        ? (table.sizeBytes / totalBytes) * 100
        : 0;

    const item = {
      ...table,
      percentage,
      color: CHART_COLORS[index % CHART_COLORS.length],
      offset: accumulatedPercentage,
    };

    accumulatedPercentage += percentage;

    return item;
  });

  const activeTable =
    chartData.find(
      (table) =>
        table.tableName === (hoveredTable ?? selectedTable),
    ) ?? null;

  const handleSelect = (tableName) => {
    setSelectedTable((current) =>
      current === tableName ? null : tableName,
    );
    setHoveredTable(null);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 items-center gap-5 lg:grid-cols-2">
        {/* 원형 차트 */}
        <div className="flex justify-center">
          <div
            className="relative size-64 sm:size-72"
            onMouseLeave={() => setHoveredTable(null)}
          >
            <svg
              viewBox="0 0 200 200"
              className="size-full -rotate-90 overflow-visible"
              role="img"
              aria-label="테이블별 저장 공간 비중"
            >
              <circle
                cx="100"
                cy="100"
                r={radius}
                fill="none"
                stroke="var(--color-subtle, #f1f1f1)"
                strokeWidth={strokeWidth}
              />

              {totalBytes > 0 &&
                chartData.map((table) => {
                  const isActive =
                    activeTable?.tableName === table.tableName;

                  const isDimmed =
                    activeTable &&
                    activeTable.tableName !== table.tableName;

                  const dashLength =
                    (table.percentage / 100) * circumference;

                  return (
                    <circle
                      key={table.tableName}
                      cx="100"
                      cy="100"
                      r={radius}
                      fill="none"
                      stroke={table.color}
                      strokeWidth={
                        isActive ? strokeWidth + 7 : strokeWidth
                      }
                      strokeDasharray={`${dashLength} ${circumference - dashLength}`}
                      strokeDashoffset={
                        -(table.offset / 100) * circumference
                      }
                      strokeLinecap="butt"
                      opacity={isDimmed ? 0.3 : 1}
                      className="cursor-pointer transition-all duration-300"
                      onMouseEnter={() =>
                        setHoveredTable(table.tableName)
                      }
                      onClick={() =>
                        handleSelect(table.tableName)
                      }
                      tabIndex={0}
                      role="button"
                      aria-label={`${table.tableName}, ${formatBytes(table.sizeBytes)}, ${table.percentage.toFixed(1)}%`}
                      onKeyDown={(event) => {
                        if (
                          event.key === 'Enter' ||
                          event.key === ' '
                        ) {
                          event.preventDefault();
                          handleSelect(table.tableName);
                        }
                      }}
                    >
                      <title>
                        {table.tableName}: {formatBytes(table.sizeBytes)} (
                        {table.percentage.toFixed(1)}%)
                      </title>
                    </circle>
                  );
                })}
            </svg>

            {/* 중앙 정보 */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-7 text-center">
              {activeTable ? (
                <>
                  <span className="max-w-full truncate text-meta text-muted">
                    {activeTable.tableName}
                  </span>
                  <strong className="mt-1 text-2xl font-bold tabular-nums text-ink">
                    {activeTable.percentage.toFixed(1)}%
                  </strong>
                  <span className="mt-1 text-small font-medium tabular-nums text-muted">
                    {formatBytes(activeTable.sizeBytes)}
                  </span>
                </>
              ) : (
                <>
                  <span className="text-meta text-muted">
                    테이블 저장 공간 합계
                  </span>
                  <strong className="mt-1 text-2xl font-bold tabular-nums text-ink">
                    {formatBytes(totalBytes)}
                  </strong>
                  <span className="mt-1 text-meta text-muted">
                    {tables.length}개 테이블
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* 테이블별 목록 */}
        <div className="min-w-0 space-y-1.5">
          {chartData.map((table) => {
            const isActive =
              activeTable?.tableName === table.tableName;

            const isDimmed =
              activeTable &&
              activeTable.tableName !== table.tableName;

            return (
              <button
                key={table.tableName}
                type="button"
                onClick={() => handleSelect(table.tableName)}
                onMouseEnter={() =>
                  setHoveredTable(table.tableName)
                }
                onMouseLeave={() => setHoveredTable(null)}
                className={`w-full rounded-md px-2.5 py-2 text-left transition-all duration-200 ${
                  isActive
                    ? 'bg-subtle'
                    : 'hover:bg-subtle'
                } ${isDimmed ? 'opacity-40' : 'opacity-100'}`}
                aria-pressed={
                  selectedTable === table.tableName
                }
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="size-2.5 shrink-0 rounded-full"
                      style={{
                        backgroundColor: table.color,
                      }}
                    />
                    <span className="truncate text-small font-medium text-ink">
                      {table.tableName}
                    </span>
                  </div>

                  <span className="shrink-0 text-small font-semibold tabular-nums text-ink">
                    {table.percentage.toFixed(1)}%
                  </span>
                </div>

                <div className="mt-1.5 flex items-center gap-2 pl-[18px]">
                  <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-subtle">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${table.percentage}%`,
                        backgroundColor: table.color,
                      }}
                    />
                  </div>

                  <span className="shrink-0 text-meta tabular-nums text-muted">
                    {formatBytes(table.sizeBytes)}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <p className="text-center text-meta text-muted">
        차트나 항목을 선택하면 상세 정보를 확인할 수 있습니다.
        다시 선택하면 전체 보기로 돌아갑니다.
      </p>
    </div>
  );
}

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

  const sortedTables = database
    ? [...database.tables].sort(
        (a, b) => b.sizeBytes - a.sizeBytes,
      )
    : [];

  const handleRefresh = () => {
    setRefreshKey((key) => key + 1);
  };

  // 데이터베이스 사용량 계산
  const databaseUsedBytes = database?.sizeBytes ?? 0;

  const databaseRemainingBytes = Math.max(
    0,
    DATABASE_LIMIT_BYTES - databaseUsedBytes,
  );

  const databaseOverageBytes = Math.max(
    0,
    databaseUsedBytes - DATABASE_LIMIT_BYTES,
  );

  // 실제 사용률과 진행 바 표시 비율 분리
  const databaseUsagePercentage =
    (databaseUsedBytes / DATABASE_LIMIT_BYTES) * 100;

  const databaseProgressPercentage = Math.min(
    100,
    databaseUsagePercentage,
  );

  const isDatabaseLimitExceeded =
    databaseUsedBytes > DATABASE_LIMIT_BYTES;

  const formattedFetchedAt = fetchedAt
    ? new Intl.DateTimeFormat('ko-KR', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(fetchedAt))
    : '';

  return (
    <div className="space-y-4 pb-6">
      {/* 페이지 헤더 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-bold text-ink">서비스 사용량</h2>
          <p className="mt-1 text-small text-muted">
            STATIC 서비스의 실제 사용 현황
          </p>

          {formattedFetchedAt && (
            <p className="mt-1 text-meta text-muted">
              마지막 갱신: {formattedFetchedAt}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={isLoading || isRefreshing}
          className="ui-btn ui-btn-secondary h-8"
          aria-label="전체 사용량 새로고침"
        >
          {isRefreshing ? (
            <LoaderCircle size={14} className="animate-spin" />
          ) : (
            <RefreshCw size={14} />
          )}
          새로고침
        </button>
      </div>

      {/* 오류 안내 */}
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

      {/* 1. 사이트 접속 횟수 */}
      <section className="ui-card space-y-4 p-5">
        <div className="flex items-center gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-subtle text-muted">
            <Activity size={18} aria-hidden="true" />
          </div>

          <div>
            <h2 className="font-bold text-ink">
              사이트 접속 횟수
            </h2>
            <p className="mt-1 text-small text-muted">
              브라우저 탭을 새로 열면 1회로 집계합니다.
              IP 주소나 계정 정보는 저장하지 않습니다.
            </p>
          </div>
        </div>

        {visits && (
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg border border-line-soft bg-canvas p-4">
              <p className="text-meta text-muted">전체 접속</p>
              <p className="mt-2 text-2xl font-bold tabular-nums text-ink">
                {formatNumber(visits.total)}
              </p>
              <p className="mt-2 text-meta text-muted">
                누적 방문
              </p>
            </div>

            <div className="rounded-lg border border-line-soft bg-canvas p-4">
              <p className="text-meta text-muted">
                오늘 접속
              </p>
              <p className="mt-2 text-2xl font-bold tabular-nums text-ink">
                {formatNumber(visits.today)}
              </p>
              <p className="mt-2 text-meta text-muted">
                한국 시간 기준
              </p>
            </div>
          </div>
        )}

        {!visits && isLoading && (
          <p className="flex items-center gap-2 text-small text-muted">
            <LoaderCircle size={14} className="animate-spin" />
            접속 횟수 불러오는 중...
          </p>
        )}

        {!visits && !isLoading && usageError && (
          <p className="text-small text-muted">
            접속 횟수를 표시할 수 없습니다.
          </p>
        )}
      </section>

      {/* 2. Supabase API 요청 */}
      <section className="ui-card space-y-4 p-5">
        <div className="flex items-center gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-subtle text-muted">
            <Activity size={18} aria-hidden="true" />
          </div>

          <div>
            <h2 className="font-bold text-ink">
              SUPABASE API 요청
            </h2>
            <p className="mt-1 text-small text-muted">
              프로젝트 전체의 최근 24시간 요청 수
            </p>
          </div>
        </div>

        {usage && (
          <>
            {/* 전체 요청 */}
            <div className="rounded-lg border border-line-soft bg-canvas p-4">
              <p className="text-meta text-muted">전체 요청</p>
              <p className="mt-1 text-2xl font-bold tabular-nums text-ink">
                {formatNumber(usage.total)}
              </p>
              <p className="mt-1 text-meta text-muted">
                최근 24시간
              </p>
            </div>

            {/* 서비스별 요청 */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                ['Auth', usage.auth],
                ['REST', usage.rest],
                ['Realtime', usage.realtime],
                ['Storage', usage.storage],
              ].map(([label, count]) => (
                <div
                  key={label}
                  className="rounded-lg border border-line-soft bg-canvas p-3"
                >
                  <p className="text-meta text-muted">
                    {label}
                  </p>
                  <p className="mt-1 font-bold tabular-nums text-ink">
                    {formatNumber(count)}
                  </p>
                </div>
              ))}
            </div>

            <p className="text-meta leading-relaxed text-muted">
              Supabase API 요청 집계값이며 무료 플랜의 사용 한도나
              과금 대상 사용량과는 별개입니다.
            </p>
          </>
        )}

        {!usage && isLoading && (
          <p className="flex items-center gap-2 text-small text-muted">
            <LoaderCircle size={14} className="animate-spin" />
            사용량 불러오는 중...
          </p>
        )}

        {!usage && !isLoading && usageError && (
          <p className="text-small text-muted">
            API 요청 수를 표시할 수 없습니다.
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

      {/* 3. 데이터베이스 사용량 */}
      <section className="ui-card space-y-5 p-5">
        <div className="flex items-center gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-subtle text-muted">
            <Database size={18} aria-hidden="true" />
          </div>

          <div>
            <h2 className="font-bold text-ink">
              SUPABASE DATABASE
            </h2>
            <p className="mt-1 text-small text-muted">
              데이터베이스 저장 공간 사용 현황
            </p>
          </div>
        </div>

        {database && (
          <>
            {/* 전체 데이터베이스 사용량 */}
            <div className="space-y-4 rounded-lg border border-line-soft bg-canvas p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-meta text-muted">
                    현재 데이터베이스 사용량
                  </p>
                  <p className="mt-1 text-2xl font-bold tabular-nums text-ink">
                    {formatBytes(databaseUsedBytes)}
                  </p>
                </div>

                <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-subtle text-muted">
                  <Database size={22} aria-hidden="true" />
                </div>
              </div>

              {/* 사용량 진행 바 */}
              <div className="space-y-2">
                <div
                  className="h-3 overflow-hidden rounded-full bg-subtle"
                  role="progressbar"
                  aria-label="데이터베이스 저장 공간 사용률"
                  aria-valuenow={Math.round(databaseProgressPercentage)}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuetext={`${databaseUsagePercentage.toFixed(1)}% 사용`}
                >
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      isDatabaseLimitExceeded
                        ? 'bg-red-500'
                        : 'bg-amber-500'
                    }`}
                    style={{
                      width: `${databaseProgressPercentage}%`,
                    }}
                  />
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-meta text-muted">
                    기준 용량 대비 사용률
                  </span>
                  <span
                    className={`text-small font-bold tabular-nums ${
                      isDatabaseLimitExceeded
                        ? 'text-red-600'
                        : 'text-ink'
                    }`}
                  >
                    {databaseUsagePercentage.toFixed(1)}%
                  </span>
                </div>
              </div>

              {/* 기준 용량 및 사용 가능 용량 */}
              <div className="grid grid-cols-2 gap-3 border-t border-line-soft pt-4">
                <div>
                  <p className="text-meta text-muted">
                    비교 기준 용량
                  </p>
                  <p className="mt-1 text-base font-bold tabular-nums text-ink">
                    500 MB
                  </p>
                </div>

                <div>
                  <p className="text-meta text-muted">
                    남은 용량
                  </p>
                  <p className="mt-1 text-base font-bold tabular-nums text-ink">
                    {formatBytes(databaseRemainingBytes)}
                  </p>
                </div>
              </div>

              {isDatabaseLimitExceeded ? (
                <p className="text-meta font-medium text-red-600">
                  500MB 기준 초과: {formatBytes(databaseOverageBytes)}
                </p>
              ) : (
                <p className="text-meta text-muted">
                  Supabase 무료 플랜의 데이터베이스 용량 기준으로
                  비교한 값입니다.
                </p>
              )}
            </div>

            {/* 테이블별 저장 공간 원형 차트 */}
            <div className="space-y-4">
              <div>
                <h3 className="font-bold text-ink">
                  테이블별 저장 공간 비교
                </h3>
                <p className="mt-1 text-small text-muted">
                  전체 테이블 저장 공간 합계에서 각 테이블이 차지하는 비중입니다.
                </p>
              </div>

              {sortedTables.length > 0 ? (
                <TableDonutChart tables={sortedTables} />
              ) : (
                <p className="text-small text-muted">
                  표시할 테이블이 없습니다.
                </p>
              )}
            </div>

            <p className="text-meta leading-relaxed text-muted">
              테이블별 크기는 인덱스와 TOAST 저장 공간을 포함합니다.
              전체 데이터베이스 크기와 테이블 크기의 합계는
              조회 방식이 달라 서로 다를 수 있습니다.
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
    </div>
  );
}
