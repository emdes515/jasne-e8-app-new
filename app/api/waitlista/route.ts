import { handleWaitlist } from '../../../src/lib/waitlistServer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  return handleWaitlist(request);
}
