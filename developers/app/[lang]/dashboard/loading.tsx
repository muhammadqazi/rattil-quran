import { LoadingPage } from '@/components/ui/states';
import { getLang } from '@/lib/lang';
import { UI } from '@/lib/ui';

export default async function Loading() {
  return <LoadingPage label={UI[await getLang()].loading} />;
}
