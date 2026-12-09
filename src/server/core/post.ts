import { reddit } from '@devvit/web/server';

export const createPost = async () => {
  return await reddit.submitCustomPost({
    title: 'Rope Wars: pick a side, pull together, win the day!',
  });
};
