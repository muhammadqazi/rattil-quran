import { toNextJsHandler } from 'better-auth/next-js';

import { auth } from '@/lib/auth';
import { ACCOUNTS } from '@/lib/features';

const handlers = toNextJsHandler(auth);
const off = () => new Response('Not found', { status: 404 });

/** Sign-in is switched off for now (lib/features.ts): the endpoints answer 404. */
export const GET = ACCOUNTS ? handlers.GET : off;
export const POST = ACCOUNTS ? handlers.POST : off;
