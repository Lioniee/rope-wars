import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context, reddit } from '@devvit/web/server';
import { resetMyDay } from '../core/game';
import { createPost } from '../core/post';

export const menu = new Hono();

menu.post('/post-create', async (c) => {
  try {
    const post = await createPost();
    return c.json<UiResponse>(
      {
        navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${post.id}`,
      },
      200
    );
  } catch (error) {
    console.error(`Error creating post: ${error}`);
    return c.json<UiResponse>({ showToast: 'Failed to create post' }, 400);
  }
});

// Moderators only (see devvit.json): reset your own day so you can test or record a demo.
menu.post('/reset-my-day', async (c) => {
  try {
    const username = await reddit.getCurrentUsername();
    if (!username) return c.json<UiResponse>({ showToast: 'Log in first' }, 200);
    await resetMyDay(username);
    return c.json<UiResponse>({ showToast: 'Your day is reset: 3 fresh pulls! Reopen the post.' }, 200);
  } catch (error) {
    console.error(`Error resetting day: ${error}`);
    return c.json<UiResponse>({ showToast: 'Reset failed' }, 400);
  }
});
