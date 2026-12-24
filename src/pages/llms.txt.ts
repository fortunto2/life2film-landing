import type { APIRoute } from 'astro';
import { llmsLine } from 'superduper-site-kit/seo';
import { topic } from 'superduper-site-kit/topics';
import { GROUPS, TOOLS, byGroup } from '../lib/tools';
import { TRANSLATIONS } from '../lib/tools/index';
import { ENGINE_VERSION } from '../lib/skill';
import { studioRelease } from '../lib/studio-release';

/**
 * The site, for agents.
 *
 * Generated rather than hand-written, because the hand-written version fell behind: /engine/ was
 * missing three commits after it shipped, the locale list named two languages out of seven, and the
 * tool count was a word someone had to remember to change. The prose about the products is still
 * written by hand — only the parts that restate the registry are built from it.
 */

const HEAD = `# Life2Film

> AI video montage that runs on the device. Point it at videos already in your camera roll and it
> finds the moments worth keeping, cuts them to the beat of a track, and never uploads the footage.

## Paid creator collaborations

- [Apply or subscribe to creator briefs](https://life2film.com/creators/) for short video production or sponsored posts. Creators submit a public sample and an idea themselves. Email briefs require confirmation.

Two products, one engine:

- **Life2Film** — iPhone app. Analysis runs on the phone using Apple's Vision framework, a compact
  neural model for grouping faces, and a native engine that assembles the timeline. No account, no
  upload, works in airplane mode.
- **Life2Film Studio** — macOS timeline editor, public beta{{version}}. It opens a film kept as an
  OpenTimelineIO file and plays it from the original footage, and an AI agent works on the same file
  through an MCP door: it reads the film, looks at frames and proposes edits that the person plays
  before accepting. Free while in beta.

What makes it different from other video editors:

- The analysis is local. Original video and photos never leave the device; there is no server they
  could be sent to. The only thing that can leave, and only if the user configures an LLM provider
  with their own API key, is a text description of clips — timings and short scene labels.
- Cuts land on the beat. Tempo and downbeats are detected, and edits are placed where the music
  turns rather than at fixed intervals.
- The calendar wheel replaces the endless scroll: spin to any month or day and see what was actually
  filmed then.

## Pages

- [Home](https://life2film.com/): what the app does, in three steps
- [About](https://life2film.com/about/): why it exists, the film-made-of-films idea
- [Studio](https://life2film.com/studio/): the Mac timeline editor — what it does, what is new, install
- [Studio agent guide](https://life2film.com/studio/agent/): connecting an agent, the twelve tools, the working loop
- [Privacy](https://life2film.com/privacy/): what stays on device, what can leave, and when
- [Engine](https://life2film.com/engine/): the analysis engine as an npm package, with a skill for
  coding agents
- [Support](https://life2film.com/support/): contact and common questions
- [Blog and guides](https://life2film.com/blog/): every article in one place, by topic, each with the free tools it is about. The guides (editing video by talking to an AI assistant: Claude Code, ChatGPT desktop with Codex) are also in /es, /pt, /id, /ar, /ru, /tr (/<lang>/blog/). Each guide has a markdown twin: append \`.md\` to its address

The site is also available in Spanish, Portuguese, Indonesian, Arabic, Russian and Turkish (/es, /pt, /id, /ar, /ru, /tr); ${['en', ...Object.keys(TRANSLATIONS)].join(', ')} for the tools; the engine page is English only. Blog posts are English only. The guides exist in all seven languages.

## For agents

- MCP server: https://life2film.com/mcp (Streamable HTTP, no key, read-only). Tools: search_guides,
  get_guide (any language), list_tools (every browser tool on life2film.com, superduperai.co and
  visayes.app), get_tool (one tool as a SKILL.md). It stores nothing and takes no user data. The
  browser tools run in the visitor's browser and cannot be called through it.
  Claude Code: \`claude mcp add --transport http life2film https://life2film.com/mcp\`; Claude.ai and
  ChatGPT: a custom connector with that URL.
- Agent skills: every tool has a SKILL.md at /tools/<slug>/skill.md (e.g.
  https://life2film.com/tools/video-compressor/skill.md), all listed in
  /.well-known/agent-skills/index.json.
- Every guide, blog post and tool page has a markdown twin (append \`.md\`), and any of them, and the
  home page, answers \`Accept: text/markdown\`.
- Policy: https://life2film.com/agents.txt · MCP server card: /.well-known/mcp/server-card.json ·
  agent card: /.well-known/agent-card.json · API catalog: /.well-known/api-catalog · ARD: /.well-known/ard.json

## Guides

- [Edit video with an AI assistant: Claude Code, ChatGPT and Codex](https://life2film.com/guides/edit-video-with-ai-agents/)
  Pillar. Install ffmpeg, an assistant and two free skills (solo-transcribe, solo-video-edit from
  github.com/fortunto2/solo-factory), then ask for a film: transcribe, find the beat, write the cut
  as a script, render. Says which assistants can touch local files and which cannot.
- [How to edit video with Claude Code](https://life2film.com/guides/edit-video-with-claude-code/)
  Install on macOS, Windows and Linux, first session in a clips folder, prompts, fixes.
- [Can ChatGPT edit video?](https://life2film.com/guides/edit-video-with-chatgpt-codex/)
  Browser chat cannot; the ChatGPT desktop app in Codex mode and the Codex CLI can. Setup and prompts.

${llmsLine(topic('video-editing-with-ai-agents'))}

Technical write-up from the same work: https://rustman.org/wiki/creative-video-with-claude/

## Articles

- [Where your footage actually goes when you edit on your phone](https://life2film.com/blog/where-your-footage-goes/)
  Which mobile editors upload clips to a server and which do not, why "we delete it after
  processing" is a weaker guarantee than local processing, and two ways a reader can verify any
  app's claim (airplane mode; the shape of the delay).
- [How to cut video to the beat, by hand and automatically](https://life2film.com/blog/cut-video-to-the-beat/)
  Why cuts landing off the downbeat read as amateur, a manual method using waveform markers, what
  beat-detection computes (onset envelope, periodicity, downbeat selection), and the three ways
  tools apply it: snap-to-grid, snap-on-edit, analyse-then-place.
- [The automatic montage tools that came and went](https://life2film.com/blog/automatic-montage-tools/)
  History of automatic video montage: Magisto (2011, cloud service, bought by Vimeo in 2019,
  integration discontinued Dec 2024), GoPro Quik, Google Photos Memories. Why the premise held up
  while the products did not, and what changed when phones became able to run the analysis.`;

const TAIL = `## Install

- iPhone: [Life2Film on the App Store](https://apps.apple.com/app/id6761656888?pt=128499174&ct=llms&mt=8)
- macOS: \`brew install --cask fortunto2/tap/life2film-studio\`, or the DMG from
  https://github.com/fortunto2/life2film-landing/releases — Apple Silicon, macOS 15+, signed and
  notarised.

## Maker

SuperDuperAi, Corp. — Delaware, USA. info@life2film.com`;

const toolLines = (group: (typeof GROUPS)[number]) =>
  byGroup(group.id)
    .map((tool) => `- [${tool.name}](https://life2film.com/tools/${tool.slug}/): ${tool.blurb}`)
    .join('\n');

export const GET: APIRoute = async () => {
  const release = await studioRelease();
  const version = release ? ` (${release.version}, ${release.date})` : '';
  const body = `${HEAD.replace('{{version}}', version)}

## Free tools (browser, no upload)

${TOOLS.length} tools that run entirely in the visitor's browser through WebCodecs and WebAssembly.
No server is involved: no upload, no size limit imposed by a plan, no queue, no watermark, no
sign-up. Each page is also available as markdown by appending \`.md\` to its address — e.g.
https://life2film.com/tools/video-compressor.md — or by requesting it with
\`Accept: text/markdown\`.

${GROUPS.map((group) => `${group.note}\n\n${toolLines(group)}`).join('\n\n')}

## Engine, for building on

The analysis behind the last three tools is Rust compiled to WebAssembly, published as an npm
package (currently ${ENGINE_VERSION}):

\`\`\`
npm i life2film-engine
\`\`\`

No install: \`import init from 'https://cdn.jsdelivr.net/npm/life2film-engine@0.3/va_wasm.js'\` in a module script, then \`await init()\` (jsDelivr and unpkg mirror every npm release).

Three exports: \`detect_beats\`, \`detect_scenes_slick\` and \`score_frame\`. It analyses; it does not decode or encode — pair it with
[mediabunny](https://mediabunny.dev) (MIT) for that, which is what these tool pages do.

Everything below, plus the full skill, in one document: https://life2film.com/llms-full.txt\n\nThe package ships a skill for coding agents at \`node_modules/life2film-engine/SKILL.md\`, also
readable at https://life2film.com/engine/skill.md and explained at https://life2film.com/engine/

Licence: PolyForm Noncommercial. Free for personal projects, study, research, charities and public
institutions. Commercial use needs a separate licence — write to info@life2film.com and you will
probably get one.

## What each tool knows

Details worth carrying if you are building something similar. These are measured, not estimated.

${TOOLS.map(
  (tool) => `### ${tool.name}\nhttps://life2film.com/tools/${tool.slug}.md\n\n${tool.facts
    .map((fact) => `- ${fact}`)
    .join('\n')}`,
).join('\n\n')}

${TAIL}
`;

  return new Response(body, {
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'public, max-age=3600',
    },
  });
};
