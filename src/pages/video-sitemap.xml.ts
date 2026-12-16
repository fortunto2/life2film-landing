import { videoSitemap } from 'superduper-site-kit/seo';
import { videos } from '../lib/watch';

export const GET = () => videoSitemap(videos.map(({ video }) => video));
