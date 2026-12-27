import { getAuth } from '@/lib/auth';

// Better Auth's endpoints (/api/auth/sign-in/social, /api/auth/callback/google, …), built per request
// because D1 and the secrets exist only inside one.
const handle = async (request: Request) => (await getAuth()).handler(request);

export const GET = handle;
export const POST = handle;
