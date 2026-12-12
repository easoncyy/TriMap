import Atlas from '@/components/Atlas';
import ObservatoryHome from '@/components/visual/ObservatoryHome';
import { needsWorkbench } from '@/lib/map-link';

export default async function MapPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    const first = Array.isArray(value) ? value[0] : value;
    if (first !== undefined) query.set(key, first);
  }
  return needsWorkbench(query) ? <Atlas /> : <ObservatoryHome startAtMap />;
}
