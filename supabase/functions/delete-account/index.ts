// Edge Function: exclui a conta do usuário logado.
// Deploy: supabase functions deploy delete-account
// Usa SUPABASE_URL, SUPABASE_ANON_KEY e SUPABASE_SERVICE_ROLE_KEY, que o Supabase já injeta.
import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Método não permitido' }, 405)

  const authHeader = req.headers.get('Authorization') ?? ''
  const url = Deno.env.get('SUPABASE_URL')!

  // Identifica quem está chamando a partir do token de sessão
  const asUser = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authHeader } },
  })
  const { data: { user }, error: userError } = await asUser.auth.getUser()
  if (userError || !user) return json({ error: 'Sessão inválida' }, 401)

  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

  // Impede excluir o último Super Admin ativo
  const { data: profile } = await admin
    .from('user_profiles')
    .select('is_super_admin, role')
    .eq('id', user.id)
    .single()

  const isSA = profile?.is_super_admin === true || profile?.role === 'super_admin'
  if (isSA) {
    const { count } = await admin
      .from('user_profiles')
      .select('id', { count: 'exact', head: true })
      .eq('is_super_admin', true)
      .eq('status', 'active')
    if ((count ?? 0) <= 1) {
      return json({ error: 'Você é o único Super Admin. Promova outro usuário antes de excluir sua conta.' }, 409)
    }
  }

  // user_profiles.id referencia auth.users sem cascade: remove o perfil primeiro
  const { error: profileError } = await admin.from('user_profiles').delete().eq('id', user.id)
  if (profileError) return json({ error: profileError.message }, 500)

  const { error: deleteError } = await admin.auth.admin.deleteUser(user.id)
  if (deleteError) return json({ error: deleteError.message }, 500)

  return json({ ok: true })
})
