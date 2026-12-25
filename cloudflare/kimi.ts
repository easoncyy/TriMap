import { handleKimi } from '../src/lib/kimi/handler';
import { environment } from './context';
import { atlasRecord, readKimiUsage, reserveKimiCall } from './storage';

function handle(req: Request) {
  const { KIMI_API_KEY, KIMI_CALL_LIMIT } = environment();
  return handleKimi(req, {
    configured: !!KIMI_API_KEY,
    key: async () => KIMI_API_KEY,
    limit: KIMI_CALL_LIMIT,
    read: readKimiUsage,
    reserve: reserveKimiCall,
    atlas: atlasRecord,
  });
}
export { handle as GET, handle as POST };
