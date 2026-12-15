import { creatorForm } from '../../src/lib/creator-form.js';
import { creatorApplication } from 'superduper-site-kit/creator';

export const onRequestPost = ({ request, env }) => creatorApplication(request, {
  form: creatorForm,
  domain: 'life2film.com', source: 'life2film',
  key: env.MAILROOM_KEY, store: env.WAITLIST,
  secret: env.TURNSTILE_SECRET,
});
