// The /landing-gen design gate from superduper-site-kit (DESIGN.md, "Guard"). Runs before every build.
// Not in vitest: vitest cannot load superduper-* code from pnpm's `#` directory (CLAUDE.md).
import { scan } from 'superduper-site-kit/design-gate';
const hits = scan('src', {
  allow: { 'third-party tracker': 'Google Analytics in Base.astro is a product decision (traffic attribution), not a design one; removing it is its own change' },
});
if (hits.length) { console.error(`design gate: ${hits.length} finding(s)\n${hits.join('\n')}`); process.exit(1); }
console.log('design gate: src/ clean');
