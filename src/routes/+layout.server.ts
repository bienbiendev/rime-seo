import { toPublicUser } from 'rimecms/server';
import type { ServerLoadEvent } from '@sveltejs/kit';

// rime's LiveEdit reads `user` from the page data: keep it in what this load returns.
export const load = ({ locals }: ServerLoadEvent) => {
  return { user: toPublicUser(locals.user) };
};
