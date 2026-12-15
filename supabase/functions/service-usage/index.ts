
import { createClient } from 'npm:@supabase/supabase-js@2.119.0'

type UsageBucket = {
  timestamp: string
  total_auth_requests: number
  total_realtime_requests: number
  total_rest_requests: number
  total_storage_requests: number
}

type SiteVisitSummary = {
  total: number
  today: number
}

type DatabaseTableUsage = {
  tableName: string
  sizeBytes: number
  rowCountEstimate: number
}

type DatabaseUsage = {
  sizeBytes: number
  tables: DatabaseTableUsage[]
}

const ALLOWED_ORIGINS = new Set([
  'https://suyeon02.github.io',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
])

function getCorsHeaders(origin: string | null) {
  const headers: Record<string, string> = {
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Cache-Control': 'no-store',
    Vary: 'Origin',
  }

  if (origin) headers['Access-Control-Allow-Origin'] = origin

  return headers
}

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  origin: string | null,
) {
  return Response.json(body, {
    status,
    headers: getCorsHeaders(origin),
  })
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseUsageBucket(value: unknown): UsageBucket | null {
  if (!isRecord(value) || typeof value.timestamp !== 'string') return null

  if (
    typeof value.total_auth_requests !== 'number' ||
    !Number.isFinite(value.total_auth_requests) ||
    typeof value.total_realtime_requests !== 'number' ||
    !Number.isFinite(value.total_realtime_requests) ||
    typeof value.total_rest_requests !== 'number' ||
    !Number.isFinite(value.total_rest_requests) ||
    typeof value.total_storage_requests !== 'number' ||
    !Number.isFinite(value.total_storage_requests)
  ) {
    return null
  }

  return {
    timestamp: value.timestamp,
    total_auth_requests: value.total_auth_requests,
    total_realtime_requests: value.total_realtime_requests,
    total_rest_requests: value.total_rest_requests,
    total_storage_requests: value.total_storage_requests,
  }
}

function parseSiteVisitSummary(value: unknown): SiteVisitSummary | null {
  if (
    !isRecord(value) ||
    typeof value.total_visits !== 'number' ||
    !Number.isSafeInteger(value.total_visits) ||
    typeof value.today_visits !== 'number' ||
    !Number.isSafeInteger(value.today_visits)
  ) {
    return null
  }

  return {
    total: value.total_visits,
    today: value.today_visits,
  }
}

function parseDatabaseUsage(value: unknown): DatabaseUsage | null {
  if (
    !isRecord(value) ||
    typeof value.database_size_bytes !== 'number' ||
    !Number.isFinite(value.database_size_bytes) ||
    value.database_size_bytes < 0 ||
    !Array.isArray(value.tables)
  ) {
    return null
  }

  const tables: DatabaseTableUsage[] = []

  for (const table of value.tables) {
    if (
      !isRecord(table) ||
      typeof table.table_name !== 'string' ||
      typeof table.size_bytes !== 'number' ||
      !Number.isFinite(table.size_bytes) ||
      table.size_bytes < 0 ||
      typeof table.row_count_estimate !== 'number' ||
      !Number.isFinite(table.row_count_estimate)
    ) {
      return null
    }

    tables.push({
      tableName: table.table_name,
      sizeBytes: table.size_bytes,
      rowCountEstimate: table.row_count_estimate,
    })
  }

  return {
    sizeBytes: value.database_size_bytes,
    tables,
  }
}

Deno.serve(async (request) => {
  const origin = request.headers.get('origin')

  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return new Response('Forbidden origin', { status: 403 })
  }

  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: getCorsHeaders(origin),
    })
  }

  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405, origin)
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const managementToken = Deno.env.get('MANAGEMENT_TOKEN')
  const projectRef = Deno.env.get('PROJECT_REF')
  const allowedUserId = Deno.env.get('SERVICE_USAGE_ADMIN_USER_ID')

  if (
    !supabaseUrl ||
    !supabaseAnonKey ||
    !serviceRoleKey ||
    !managementToken ||
    !projectRef ||
    !/^[a-z]{20}$/.test(projectRef) ||
    !allowedUserId
  ) {
    console.error('Service usage function configuration is incomplete.')

    return jsonResponse(
      { error: 'Service usage is not configured.' },
      503,
      origin,
    )
  }

  const authorization = request.headers.get('authorization') || ''

  const accessToken = authorization.startsWith('Bearer ')
    ? authorization.slice('Bearer '.length)
    : ''

  if (!accessToken) {
    return jsonResponse({ error: 'Authentication required.' }, 401, origin)
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })

  const { data: authData, error: authError } =
    await supabase.auth.getUser(accessToken)

  if (authError || !authData.user) {
    return jsonResponse({ error: 'Authentication required.' }, 401, origin)
  }

  if (authData.user.id !== allowedUserId) {
    return jsonResponse(
      { error: 'Not authorized to view service usage.' },
      403,
      origin,
    )
  }

  // Supabase API 요청 사용량 조회
  const usageUrl = new URL(
    `https://api.supabase.com/v1/projects/${projectRef}/analytics/endpoints/usage.api-counts`,
  )

  usageUrl.searchParams.set('interval', '15min')

  let usagePayload: unknown

  try {
    const usageResponse = await fetch(usageUrl, {
      headers: {
        Authorization: `Bearer ${managementToken}`,
      },
      signal: AbortSignal.timeout(10_000),
    })

    if (!usageResponse.ok) {
      console.error(
        'Supabase Management API returned status:',
        usageResponse.status,
      )

      return jsonResponse(
        { error: 'Could not load Supabase usage.' },
        502,
        origin,
      )
    }

    usagePayload = await usageResponse.json()
  } catch (error) {
    console.error(
      'Could not reach the Supabase Management API:',
      error instanceof Error ? error.message : 'Unknown error',
    )

    return jsonResponse(
      { error: 'Could not load Supabase usage.' },
      502,
      origin,
    )
  }

  if (
    !isRecord(usagePayload) ||
    !Array.isArray(usagePayload.result) ||
    (usagePayload.error !== undefined && usagePayload.error !== null)
  ) {
    console.error('Supabase Management API returned an invalid usage response.')

    return jsonResponse(
      { error: 'Could not load Supabase usage.' },
      502,
      origin,
    )
  }

  const buckets = usagePayload.result.map(parseUsageBucket)

  if (buckets.some((bucket) => bucket === null)) {
    console.error('Supabase Management API returned an invalid usage bucket.')

    return jsonResponse(
      { error: 'Could not load Supabase usage.' },
      502,
      origin,
    )
  }

  const cutoff = Date.now() - 24 * 60 * 60 * 1000
  const now = Date.now()

  const recentBuckets = buckets
    .filter((bucket): bucket is UsageBucket => bucket !== null)
    .filter((bucket) => {
      const timestamp = Date.parse(bucket.timestamp)

      return (
        Number.isFinite(timestamp) &&
        timestamp >= cutoff &&
        timestamp <= now
      )
    })

  const usage = recentBuckets.reduce(
    (total, bucket) => ({
      auth: total.auth + bucket.total_auth_requests,
      realtime: total.realtime + bucket.total_realtime_requests,
      rest: total.rest + bucket.total_rest_requests,
      storage: total.storage + bucket.total_storage_requests,
    }),
    {
      auth: 0,
      realtime: 0,
      rest: 0,
      storage: 0,
    },
  )

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })

  // 사이트 방문 기록 조회
  const { data: visitRows, error: visitsError } = await adminClient.rpc(
    'get_site_visit_summary',
  )

  if (visitsError) {
    console.error('Could not load site visit counts:', visitsError.message)

    return jsonResponse(
      { error: 'Could not load site visit counts.' },
      502,
      origin,
    )
  }

  const visits = Array.isArray(visitRows)
    ? parseSiteVisitSummary(visitRows[0])
    : null

  if (!visits) {
    console.error('Site visit summary returned an invalid response.')

    return jsonResponse(
      { error: 'Could not load site visit counts.' },
      502,
      origin,
    )
  }

  // 데이터베이스 전체 및 테이블별 사용량 조회
  const { data: databaseData, error: databaseError } =
    await adminClient.rpc('get_database_usage')

  if (databaseError) {
    console.error(
      'Could not load database usage:',
      databaseError.message,
    )

    return jsonResponse(
      { error: 'Could not load database usage.' },
      502,
      origin,
    )
  }

  const database = parseDatabaseUsage(databaseData)

  if (!database) {
    console.error('Database usage returned an invalid response.')

    return jsonResponse(
      { error: 'Invalid database usage response.' },
      502,
      origin,
    )
  }

  return jsonResponse(
    {
      usage: {
        ...usage,
        total:
          usage.auth +
          usage.realtime +
          usage.rest +
          usage.storage,
      },
      visits,
      database,
      fetchedAt: new Date().toISOString(),
    },
    200,
    origin,
  )
})
