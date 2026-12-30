/**
 * AI Sohbet — Streaming Chat API
 *
 * POST /api/chat
 * Body: { messages: ChatMessage[], context?: { sembol?: string } }
 *
 * BIST verisini ve yatırım kavramlarını açıklayan asistan; talimat İ1–İ7'ye bağlı
 * (docs/specs/2026-12-30-ai-asistan-talimati.md). Bağlamı (portföy kaydı, makro göstergeler)
 * yalnız sunucu üretir; istemcinin bağlam metni yok sayılır (G4).
 *
 * Model: claude-sonnet-4-6
 * Rate limit: RATE_LIMIT mesaj/dakika per IP
 * Auth: zorunlu (giriş yapmış kullanıcı; misafir kapalı)
 * Günlük kota: tier başına DAILY_LIMITS (lib/sohbet/girdi.ts, tek kaynak)
 */

import { NextRequest } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { checkRateLimit, getClientIP } from '@/lib/rate-limit';
import { createServerClient } from '@/lib/supabase-server';
import { isGuestUser, GUEST_BLOCKED_MESSAGE } from '@/lib/guest';
import { createAdminClient } from '@/lib/supabase-admin';
import { checkAndRecordAiBudget } from '@/lib/ai-budget';
import { DAILY_LIMITS, limitMetni, sohbetGirdisi, type SohbetMesaji } from '@/lib/sohbet/girdi';
import { sohbetTalimati } from '@/lib/sohbet/talimat';
import { makroBaglami, portfoyBaglami } from '@/lib/sohbet/baglam-veri';
import { sseAkisi } from '@/lib/sohbet/akis';

const RATE_LIMIT = 20;
const WINDOW_MS = 60_000;

// Tier başına max_tokens (kalite farkı)
const MAX_TOKENS_BY_TIER: Record<string, number> = {
  free: 900,
  pro: 1500,
  premium: 2000,
};

export type ChatMessage = SohbetMesaji;

/** İstemcinin gönderebileceği tek bağlam alanı; diğer alanlar sunucuda yok sayılır. */
export interface ChatContext {
  sembol?: string;          // Hisse bağlamı (ör: THYAO)
}

// ── Günlük mesaj sayısı kontrolü ─────────────────────────────────────

// Kota DB hatasında fail-open (bilinçli, değişmedi): sayım okunamazsa 0 sayılır, kayıt yazılamazsa geçilir;
// üst sınırı global AI bütçesi (`checkAndRecordAiBudget`) koyar. Karar spec "Açık işler"de. Loga yalnız hata kodu.

function kotaHatasi(islem: string, hata: unknown): void {
  const kod = hata && typeof hata === 'object' && 'code' in hata ? String((hata as { code: unknown }).code)
    : hata instanceof Error ? hata.name : 'bilinmiyor';
  console.error(`[chat] kota ${islem} başarısız: ${kod}`);
}

async function getDailyCount(userId: string): Promise<number> {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const { count, error } = await createAdminClient()
      .from('ai_chat_usage')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .gte('created_at', `${today}T00:00:00Z`);
    if (error) kotaHatasi('sayımı', error);
    return count ?? 0;
  } catch (e) {
    kotaHatasi('sayımı', e);
    return 0;
  }
}

async function recordUsage(userId: string): Promise<void> {
  try {
    const { error } = await createAdminClient().from('ai_chat_usage').insert({ user_id: userId });
    if (error) kotaHatasi('kaydı', error);
  } catch (e) {
    kotaHatasi('kaydı', e);
  }
}

// ── Ana Handler ──────────────────────────────────────────────────────

export async function POST(request: NextRequest) {
  // Rate limit
  const ip = getClientIP(request.headers);
  const rl = checkRateLimit(`chat:${ip}`, RATE_LIMIT, WINDOW_MS);
  if (!rl.allowed) {
    return new Response(JSON.stringify({ error: 'Çok fazla istek. Lütfen bekleyin.' }), {
      status: 429,
      headers: { 'Content-Type': 'application/json', 'Retry-After': String(Math.ceil(rl.resetMs / 1000)) },
    });
  }

  // Auth
  const supabase = await createServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return new Response(JSON.stringify({ error: 'Giriş yapmanız gerekiyor.' }), {
      status: 401, headers: { 'Content-Type': 'application/json' },
    });
  }

  // MİSAFİR KAPISI: anonim giriş her tıklamada YENİ kullanıcı yaratır; günlük AI
  // kotası kullanıcı başına olduğu için misafir çıkış-giriş yaparak kotayı sonsuz
  // yenileyebilir → sınırsız model maliyeti. Bu yüzden sohbet misafire kapalı.
  // (Önbellekli AI uçları açık: oradaki maliyet ziyaretçiyle değil sembolle artar.)
  if (isGuestUser(user)) {
    return new Response(JSON.stringify({ error: GUEST_BLOCKED_MESSAGE, guestBlocked: true }), {
      status: 403, headers: { 'Content-Type': 'application/json' },
    });
  }

  // Tier + günlük limit
  const { data: profile } = await supabase
    .from('profiles')
    .select('tier')
    .eq('id', user.id)
    .single();

  const tier = (profile?.tier as string) ?? 'free';
  const dailyLimit = DAILY_LIMITS[tier] ?? DAILY_LIMITS.free;
  const dailyCount = await getDailyCount(user.id);

  if (dailyCount >= dailyLimit) {
    return new Response(JSON.stringify({
      error: limitMetni(dailyLimit),
      limitReached: true,
      tier,
    }), { status: 429, headers: { 'Content-Type': 'application/json' } });
  }

  // Global günlük bütçe kontrolü
  const budget = await checkAndRecordAiBudget();
  if (!budget.allowed) {
    return new Response(JSON.stringify({
      error: 'AI servisi bugün günlük limitine ulaştı. Yarın tekrar deneyin.',
      limitReached: true,
    }), { status: 503, headers: { 'Content-Type': 'application/json' } });
  }

  // Body parse + doğrulama (G4: rol kümesi, string içerik, toplam karakter sınırı; istemci bağlamından yalnız sembol)
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Geçersiz istek.' }), {
      status: 400, headers: { 'Content-Type': 'application/json' },
    });
  }
  const girdi = sohbetGirdisi(body);
  if (!girdi.tamam) {
    return new Response(JSON.stringify({ error: girdi.hata }), {
      status: girdi.durum, headers: { 'Content-Type': 'application/json' },
    });
  }

  // Bağlam yalnız sunucuda üretilir
  const [portfoy, makro] = await Promise.all([portfoyBaglami(supabase, user.id), makroBaglami()]);

  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return new Response(JSON.stringify({ error: 'AI servisi yapılandırılmamış.' }), {
      status: 500, headers: { 'Content-Type': 'application/json' },
    });
  }

  // Kullanım kaydet
  await recordUsage(user.id);

  // Streaming response
  const client = new Anthropic({ apiKey });
  const systemPrompt = sohbetTalimati({ portfoy, makro, sembol: girdi.sembol });
  const maxTokens = MAX_TOKENS_BY_TIER[tier] ?? MAX_TOKENS_BY_TIER.free;

  const stream = sseAkisi(
    () => client.messages.stream({
      model: 'claude-sonnet-4-6',
      max_tokens: maxTokens,
      system: systemPrompt,
      messages: girdi.messages,
    }),
    { remaining: Math.max(0, dailyLimit - dailyCount - 1), dailyLimit },
  );

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}
