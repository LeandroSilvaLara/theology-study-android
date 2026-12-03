import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

function buildCorsHeaders(request: Request): Record<string, string> {
  const allowedOrigins = (Deno.env.get('ALLOWED_ORIGINS') ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  const requestOrigin = request.headers.get('Origin') ?? '';
  const headers: Record<string, string> = {
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
  if (requestOrigin && allowedOrigins.includes(requestOrigin)) {
    headers['Access-Control-Allow-Origin'] = requestOrigin;
  }
  return headers;
}

Deno.serve(async (request: Request) => {
  const corsHeaders = buildCorsHeaders(request);
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (request.method !== 'POST') {
    return Response.json({ error: 'Método não permitido.' }, { status: 405, headers: corsHeaders });
  }

  try {
    const authorization = request.headers.get('Authorization');
    if (!authorization?.startsWith('Bearer ')) {
      return Response.json({ error: 'Autenticação necessária.' }, { status: 401, headers: corsHeaders });
    }

    const projectUrl = Deno.env.get('SUPABASE_URL');
    const publicKey = Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY');
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? Deno.env.get('SUPABASE_SECRET_KEY');
    if (!projectUrl || !publicKey || !serviceKey) {
      return Response.json({ error: 'A função de exclusão não está configurada.' }, { status: 500, headers: corsHeaders });
    }

    const token = authorization.slice('Bearer '.length);
    const userClient = createClient(projectUrl, publicKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: { user }, error: userError } = await userClient.auth.getUser(token);
    if (userError || !user) {
      return Response.json({ error: 'Sessão inválida ou expirada.' }, { status: 401, headers: corsHeaders });
    }

    const body = await request.json().catch(() => ({}));
    if (body?.confirm !== true) {
      return Response.json({ error: 'A confirmação explícita é obrigatória.' }, { status: 400, headers: corsHeaders });
    }

    const admin = createClient(projectUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
    if (deleteError) throw deleteError;

    return Response.json({ deleted: true }, { status: 200, headers: corsHeaders });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Erro interno ao excluir a conta.';
    return Response.json({ error: message }, { status: 500, headers: corsHeaders });
  }
});
