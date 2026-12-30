/**
 * Service-role Supabase istemcisi — TEK paylaşılan modül (G2, M1; spec "Admin istemcisi"). Yalnız sunucuda ve RLS'in
 * yetmediği işlerde (cron, sistem tabloları) kullanılır. Bugün Dünya Gündemi cron'u ve `/api/chat` kota tablosu
 * (`ai_chat_usage`) kullanır; kalan kopyaların buraya taşınması mimari envanterde ayrı iştir.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

export function createAdminClient(): SupabaseClient {
  if (typeof window !== 'undefined') throw new Error('createAdminClient yalnız sunucuda kullanılır')
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('Supabase yönetici ortam değişkenleri eksik')
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } })
}
