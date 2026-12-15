# Repository audit

Audit date: 2026-12-15. Star counts and license identifiers come from the GitHub REST API on that date. I read each project's README, license and source layout. **No code, prompts, assets or datasets were copied from these repositories.**

## Included references

| Repository | License | Stars | Architecture | Model approach | Safe to reuse | Decision |
| --- | --- | ---: | --- | --- | --- | --- |
| [abi/screenshot-to-code](https://github.com/abi/screenshot-to-code) | MIT | 81,797 | React frontend + Python FastAPI backend, WebSocket streaming, HTML/React/Vue/Bootstrap/Ionic/SVG outputs, evals | Hosted multimodal LLMs via API keys (Claude, GPT-4o/o-series, Gemini), optional OpenAI-compatible/Ollama | Yes, with MIT notice | No code copied. Product and flow reference only. |
| [wandb/openui](https://github.com/wandb/openui) | Apache-2.0 | 22,973 | Python FastAPI + React/Next.js frontend; OpenUI Lang component grammar | Text prompt to UI with hosted/local LLMs | Yes, with Apache-2.0 NOTICE | No code copied. Grammar idea studied. |
| [SawyerHood/draw-a-ui](https://github.com/SawyerHood/draw-a-ui) | MIT | 13,560 | Next.js tldraw canvas, API route, sandboxed iframe preview | GPT-4o vision with a user API key | Yes, with MIT notice | No code copied. Edit loop and preview pattern referenced. |
| [leigest519/ScreenCoder](https://github.com/leigest519/ScreenCoder) | Apache-2.0 | 3,024 | Research multi-agent pipeline: grounding, layout, HTML/CSS generation, self-refinement | Hosted multimodal LLMs; optional fine-tuned models | Yes, with Apache-2.0 NOTICE | No code copied. Grounding ideas noted. |
| [mostafasadeghi97/design2code](https://github.com/mostafasadeghi97/design2code) | MIT | 690 | Research benchmark and models for screenshot to HTML/CSS | Fine-tuned baselines and API comparisons | Yes, with MIT notice | No code copied. Metrics ideas noted. |
| [zzlvr/snap-to-code](https://github.com/zzlvr/snap-to-code) | MIT | 1 | Small React/Next.js tool, shadcn-oriented output | Bring-your-own external vision API | Yes, with MIT notice | No code copied because of low maturity. |
| [emilwallner/Screenshot-to-code](https://github.com/emilwallner/Screenshot-to-code) | NOASSERTION (mixed MIT/Apache-2.0 files reported) | 16,539 | Educational CNN + transformer trained on Bootstrap sites | Custom small network trained from scratch | **No** | Excluded from reuse because the license is not a single permissive license. |

### Strengths and weaknesses

- **abi/screenshot-to-code**: strongest mature feature set, multiple output stacks, evaluation harness. Weaknesses: Python backend, API keys, screenshots leave the device, heavy setup.
- **wandb/openui**: component grammar gives structured React output and provider flexibility. Weaknesses: mostly prompt-to-UI, not pixel-level screenshot reconstruction; needs a backend and credentials.
- **SawyerHood/draw-a-ui**: simple and effective sketch-to-UI plus English edits. Weaknesses: server route and API key; drawing-centric; no local inference.
- **leigest519/ScreenCoder**: decomposition improves complex screenshots and produces editable HTML/CSS. Weaknesses: multiple LLM calls, Python setup, research packaging.
- **mostafasadeghi97/design2code**: benchmark metrics and reproducible baselines. Weaknesses: not an app, ML infrastructure, raw HTML/CSS.
- **zzlvr/snap-to-code**: simple shadcn-oriented flow. Weaknesses: minimal adoption and verification, API key required.
- **emilwallner/Screenshot-to-code**: useful historical explainer. Weaknesses: outdated, toy output, training setup, unclear license.

## Excluded repositories

| Repository | License | Stars | Reason |
| --- | --- | ---: | --- |
| [bravekingzhang/gpt-frontend-code-gen](https://github.com/bravekingzhang/gpt-frontend-code-gen) | None detected by GitHub (upstream terms reported as CC BY-NC-ND) | 299 | Non-commercial/no-derivatives terms or missing license. |
| [blue-idea/liorui](https://github.com/blue-idea/liorui) | NOASSERTION (custom EULA) | 123 | Custom EULA, not permissive. |
| [lutfi-haslab/hascode-ui](https://github.com/lutfi-haslab/hascode-ui) | AGPL-3.0 | 8 | AGPL is excluded by policy. |
| [schech1/Screen2Code](https://github.com/schech1/Screen2Code) | GPL-3.0 | 0 | GPL is excluded by policy; weak reference. |

## Names searched without a strong canonical match

- **frontend-coder**: no strong matching repository; search results were unrelated.
- **gpt-frontend-code-gen**: closest match is bravekingzhang's project, which is excluded.
- **html-generator**: no strong screenshot-to-code project under that name.
- **Screen2Code**: only small or GPL projects found; not reused.
- **v0-style clones**: the notable ones found use AGPL-3.0 or a custom EULA.

## What this project actually reused

- **No code** from any audited repository.
- **Feather Icons** GitHub mark path (MIT, Cole Bemis) in `components/github-icon.tsx`; full notice in `THIRD_PARTY_NOTICES.md`.
- **Generic product ideas** only: output tabs, sandboxed iframe preview, and an English edit loop. These are functional ideas, not copied expression.

Machine-readable source for `npm run s2c -- audit`: [`docs/repo-audit.json`](repo-audit.json).
