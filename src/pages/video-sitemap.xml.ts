import { videoSitemap } from 'superduper-site-kit/seo';
import { indexedWatch, videos } from '../lib/watch';

export const GET = () => videoSitemap(videos.filter(({ lang }) => indexedWatch(lang)).map(({ video }) => video));
