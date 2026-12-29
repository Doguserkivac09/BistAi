import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { createServerClient } from '@/lib/supabase-server';
import { HisseDetayScreen } from '@/components/new/HisseDetayScreen';

interface PageProps {
  params: { sembol: string };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const sembol = (params.sembol ?? '').toUpperCase();
  return {
    title: `${sembol} Hisse Analizi`,
    description: `${sembol} hissesi için fiyat grafiği, finansal veriler, teknik göstergeler ve haberler.`,
    openGraph: {
      title: `${sembol} — Investable Edge Hisse Analizi`,
      description: `${sembol} fiyat grafiği, finansal veriler ve teknik göstergeler.`,
    },
    alternates: { canonical: `/hisse/${sembol}` },
  };
}

// K2 (docs/specs/2026-12-29-k2-hisse-detay.md): HisseDetayScreen başlığı ve 5 sekmeyi (Genel · Finansal ·
// Takas · Teknik · Haberler) yönetir; Haberler yalnız haber + KAP uçlarını okuyan HaberlerSekmesi (eski istemci gömülmez).
export default async function HisseDetailPage({ params }: PageProps) {
  const rawSembol = params.sembol;
  const sembol = (typeof rawSembol === 'string' ? rawSembol : '').toUpperCase();

  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(`/giris?redirect=${encodeURIComponent(`/hisse/${sembol}`)}`);
  }

  const [
    { data: watchlistRow },
    { data: savedSignalsRows },
  ] = await Promise.all([
    supabase
      .from('watchlist')
      .select('id')
      .eq('user_id', user.id)
      .eq('sembol', sembol)
      .maybeSingle(),
    supabase
      .from('saved_signals')
      .select('signal_type')
      .eq('user_id', user.id)
      .eq('sembol', sembol),
  ]);

  const isInWatchlist = !!watchlistRow;
  const savedSignalTypes = new Set(
    (savedSignalsRows ?? []).map((r: { signal_type: string }) => r.signal_type)
  );

  return (
    <div className="py-0 lg:px-7 lg:py-[22px]">
      <HisseDetayScreen
        sembol={sembol}
        isInWatchlist={isInWatchlist}
        savedSignalTypes={Array.from(savedSignalTypes)}
      />
    </div>
  );
}
