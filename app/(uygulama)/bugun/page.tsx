import type { Metadata } from 'next';
import { BugunScreen } from '@/components/new/BugunScreen';

export const metadata: Metadata = {
  title: 'Bugün | bistAI',
  description:
    'Günün özeti: portföyün ve takip listen, piyasada ölçülen olağan dışı hareketler, işlem hacmi, sektörler, gündem ve yaklaşan bilançolar. Gözlemdir, yatırım tavsiyesi değildir.',
};

export default function BugunPage() {
  return <BugunScreen />;
}
