import type { Metadata } from 'next';
import { AiAsistanScreen } from '@/components/new/AiAsistanScreen';

export const metadata: Metadata = {
  title: 'AI Asistan | bistAI',
  description: 'Yatırım kavramlarını, portföy kaydını ve son makro kayıtlarını (kaynak ve saatiyle) sade dille açıklayan AI asistan. Yatırım tavsiyesi değildir.',
};

export default function SohbetPage() {
  return <AiAsistanScreen />;
}
