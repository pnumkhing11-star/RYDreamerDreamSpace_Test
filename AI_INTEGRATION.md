# AI Integration & Free-First Policy

## Free-First Gateway (`server/aiGateway.ts`)
- Paid external API usage is **disabled by default** (`paidApiEnabled: false`, `monthlyBudgetUsd: 0`).
- No API key input UI exists anywhere in the frontend.
- All optional Gemini API calls run exclusively server-side when `process.env.GEMINI_API_KEY` is provided in the host environment and `Master Control -> externalAiDisabled` is off (it is on by default), and the user confirms that specific send.
- Model: `GEMINI_MODEL`, default `gemini-4-hydrogen` (unverified). The status shows Connected only after a successful call is logged.
- A key may incur provider charges depending on the provider account; check before enabling.

## Manual Prompt Handoff (Zero-Cost Fallback)
- Every dispatched task generates a structured Thai/English prompt bundle (`prompt_bundle`) that users can copy into free external AI web chats and paste the output back into the agency result importer.
- Users can also process tasks through local deterministic rule workflows (`local_automation`) without any external AI call.
