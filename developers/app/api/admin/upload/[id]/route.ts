import { cleanId } from '@/lib/admin/input';
import { can } from '@/lib/admin/roles';
import { adminEnv, currentStaff } from '@/lib/admin/staff';

/**
 * The photo sent with a mosque request, from the private bucket, for staff only. Served as an image
 * that can't run anything, isn't cached anywhere and isn't sniffed as something else.
 */
const TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const staff = await currentStaff();
  if (!staff || !can(staff.role, 'requests.decide')) return new Response('Not found', { status: 404 });
  const id = cleanId((await params).id);
  if (!id) return new Response('Not found', { status: 404 });
  const env = await adminEnv();
  const row = await env.MOSQUES_DB.prepare('SELECT photo_key FROM mosque_submissions WHERE id = ?').bind(id).first<{ photo_key: string | null }>();
  if (!row?.photo_key) return new Response('Not found', { status: 404 });
  const obj = await env.UPLOADS.get(row.photo_key);
  const type = obj?.httpMetadata?.contentType ?? '';
  if (!obj || !TYPES.has(type)) return new Response('Not found', { status: 404 });
  return new Response(obj.body, {
    headers: {
      'Content-Type': type,
      'Content-Length': String(obj.size),
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'Cross-Origin-Resource-Policy': 'same-origin',
    },
  });
}
