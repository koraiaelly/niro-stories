import { imageHandlers } from '../../lib/images.js';

const h = imageHandlers('bg:', 'backgrounds', 8 * 1024 * 1024);
export const onRequestGet = h.onRequestGet;
export const onRequestPost = h.onRequestPost;
export const onRequestDelete = h.onRequestDelete;
