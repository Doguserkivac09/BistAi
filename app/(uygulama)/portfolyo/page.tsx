import type { Metadata } from 'next';
import { PortfolyoHubScreen } from '@/components/new/PortfolyoHubScreen';
import { hubSekmesiCoz } from '@/lib/portfolyo-sekmeleri';

export const metadata: Metadata = {
  title: 'Portföyüm | bistAI',
  description: 'Pozisyonların, kâr/zarar ve sektör dağılımı; takip listen, alarmların ve günün sinyalleri — tek ekranda.',
};

/** `?tab=` beyaz listeyle doğrulanır (bilinmeyen → Özet); istemci ilk boyamada doğru sekmeyi açar. */
export default function PortfolyoPage({ searchParams }: { searchParams: { tab?: string | string[] } }) {
  return <PortfolyoHubScreen initialTab={hubSekmesiCoz(searchParams.tab)} />;
}
