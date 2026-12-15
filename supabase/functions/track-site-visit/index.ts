import { createClient } from 'npm:@supabase/supabase-js@2.119.0'

const ALLOWED_ORIGINS = new Set([
  'https://suyeon02.github.io',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
])

function getCorsHeaders(origin: string) {
  return {
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Origin': origin,
    'Cache-Control': 'no-store',
    Vary: 'Origin',
  }
}

Deno.serve(async (request) => {
  const origin = request.headers.get('origin')
  if (!origin || !ALLOWED_ORIGINS.has(origin)) {
    return new Response('Forbidden origin', { status: 403 })
  }

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: getCorsHeaders(origin) })
  }
  if (request.method !== 'POST') {
    return new Response('Method not allowed', {
      status: 405,
      headers: getCorsHeaders(origin),
    })
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !serviceRoleKey) {
    console.error('Site visit function configuration is incomplete.')
    return Response.json(
      { error: 'Site visit tracking is not configured.' },
      { status: 503, headers: getCorsHeaders(origin) },
    )
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { error } = await supabase.rpc('increment_site_visit')
  if (error) {
    console.error('Could not record a site visit:', error.message)
    return Response.json(
      { error: 'Could not record site visit.' },
      { status: 500, headers: getCorsHeaders(origin) },
    )
  }

  return new Response(null, { status: 204, headers: getCorsHeaders(origin) })
})
