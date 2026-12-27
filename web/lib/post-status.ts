import type { PostStatus } from '@/db/schema';

export const STATUS_LABEL: Record<PostStatus, string> = {
  draft: 'Draft',
  review: 'Waiting for review',
  published: 'Published',
  returned: 'Needs changes',
};
