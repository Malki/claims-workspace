# Claims Workspace — AI-Assisted Damage Assessment

An internal prototype for insurance claims agents. It turns submitted vehicle
photos into a structured damage assessment and draft repair estimate, then
keeps the claims agent in control of every correction and submission.

> **Human–AI contract:** the AI proposes, the claims agent reviews and submits,
> and the senior adjuster retains approval authority. Nothing is automatically
> approved, denied, or authorised for payment.

All AI output is deterministic and mocked from local JSON fixtures. The
prototype demonstrates the intended workflow and control model—not production
computer-vision accuracy.

## What the prototype demonstrates

- Claim selection and vehicle context.
- Photo upload or bundled sample evidence.
- Simulated input-quality checks before inference.
- Annotated damage findings with confidence and explicit limitations.
- Editable line-item estimates with pricing provenance.
- Confidence-based routing: **Review-ready**, **Verify**, or
  **Unable to assess**.
- Agent acceptance, correction, rejection, and addition of missing items.
- AI abstention without removing the agent’s ability to author an estimate.
- A sourced handoff package and audit trail for senior-adjuster approval.

## Quick start

### Prerequisites

- Node.js `>=22.12.0`
- npm

### Run locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite, then select a demo claim. No environment
variables, API keys, backend, or database are required.

## Recommended demo path

Use **Scenario B** for the primary walkthrough:

1. Select the Honda CR-V claim and load the sample evidence.
2. Run the simulated AI assessment.
3. Inspect the annotated evidence and the claim-level **Verify** route.
4. Bulk-accept the high-confidence line.
5. Edit or reject the medium-confidence tail-lamp line with a reason code.
6. Optionally add a missing damage or repair operation.
7. Continue to handoff and inspect the final breakdown, provenance, changes,
   totals, and audit trail before submitting for senior-adjuster approval.

Then show **Scenario C** briefly to demonstrate explicit AI abstention,
specific photo guidance, and preserved human control.

## Demo scenarios

| Scenario | Vehicle | Route | What it demonstrates |
| --- | --- | --- | --- |
| A | 2019 Toyota Corolla | Review-ready | Two high-confidence findings and a short validation path. |
| B | 2021 Honda CR-V | Verify | A high-confidence finding plus a material uncertainty requiring focused review. |
| C | 2017 BMW 3 Series | Unable to assess | Insufficient evidence, an actionable photo request, and a clearly human-authored estimate path. |

## Production build and verification

Run the same checks used for the audited prototype:

```bash
npx tsc --noEmit
npm run lint
npm run build
```

Preview the Cloudflare Worker build locally. The first run may ask `npx` to
download Wrangler:

```bash
npm run preview
```

The build output is written to `.output/`; Wrangler serves the generated worker
using `.output/server/wrangler.json`.

## Deployment

### Cloudflare Workers

The current Nitro build target is `cloudflare-module`, and the production build
generates `.output/server/wrangler.json`.

```bash
npx wrangler login
npm run deploy
```

The deploy script builds the application before publishing the generated
Cloudflare Worker.

After deployment, verify:

- the root page loads over HTTPS;
- all three images under `/samples/` load;
- Scenario B reaches Review and Handoff;
- Scenario C can request photos or continue to a human-authored estimate; and
- a fresh session starts with no claim data, as expected for this prototype.

## Architecture

- **Stack:** React, TypeScript, Vite, Tailwind CSS, and TanStack Router/Start.
- **UI:** the workflow screens use custom Tailwind-styled JSX. A configured
  shadcn/ui component scaffold is included for future use, but the current
  screens do not import its components.
- **Routes:** `/` → `/evidence` → `/review` → `/handoff`.
- **State:** a typed React context holds the selected claim, uploaded photos,
  per-line decisions, agent-added lines, submission state, and audit trail for
  the current session.
- **Mock AI:** `src/mocks/scenario-{a,b,c}.json` contains evidence quality,
  findings, confidence, regions, line items, routing, model version, and mock
  pricing provenance.
- **Sample evidence:** `public/samples/` contains synthetic, AI-generated demo
  images. They do not depict real claims or policyholders.
- **Route guards:** routes without a selected claim redirect to initiation;
  handoff also redirects to review until every AI estimate line is resolved,
  or until an agent-authored line exists after AI abstention.

## Intended production approach

1. An input-quality model checks that required views are usable.
2. A vision model returns schema-validated findings: part, damage type,
   severity, evidence region, confidence, and unknowns.
3. A deterministic estimator maps those findings and the vehicle configuration
   to the insurer’s approved parts, labour times, and regional rates.
4. A calibrated router focuses human effort according to the weakest material
   finding and deterministic business rules.
5. The claims agent corrects commissions and omissions; the senior adjuster
   keeps the existing approval role.

## Scope and limitations

- No real model inference or live repair-cost integration.
- Uploaded photos receive the selected scenario’s mocked response.
- No persistence: refreshing clears the in-progress assessment.
- No authentication, adjuster-side portal, fraud detection, shop integration,
  policyholder tracking, PDF export, or notifications.
- Desktop-first at 1280 px and above; mobile is not designed.
- Structural or mechanical damage, total loss, liability, coverage decisions,
  and autonomous approval or denial are outside automated-estimate eligibility.
