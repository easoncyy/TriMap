import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { handleKimi } from '@/lib/kimi/handler';
import { atlasRecord, readKimiUsage, reserveKimiCall } from '@/lib/storage';

export const runtime = 'nodejs';

function handle(req: Request) {
  const service = process.platform === 'darwin' && process.env.KIMI_KEYCHAIN_SERVICE;
  const apiKey = process.env.KIMI_API_KEY;
  return handleKimi(req, {
    configured: !!(service || apiKey),
    limit: process.env.KIMI_CALL_LIMIT,
    async key() {
      if (apiKey) return apiKey;
      if (!service) return '';
      const { stdout } = await promisify(execFile)(
        '/usr/bin/security',
        ['find-generic-password', '-s', service, '-w'],
        { timeout: 10000 },
      );
      return stdout;
    },
    read: readKimiUsage,
    reserve: reserveKimiCall,
    atlas: async (id) => atlasRecord(id),
  });
}
export { handle as GET, handle as POST };
