# AI Integration & Free-First Policy

## Free-First Gateway (`server/aiGateway.ts`)
- Paid external API usage is **disabled by default** (`paidApiEnabled: false`, `monthlyBudgetUsd: 0`).
- No API key input UI exists anywhere in the frontend.
- All optional Gemini API calls run exclusively server-side when `process.env.GEMINI_API_KEY` is provided in the host environment and `Master Control -> externalAiDisabled` is off.
- Configured model: `gemini-4-hydrogen` via `@google/genai`.

## Manual Prompt Handoff (Zero-Cost Fallback)
- Every dispatched task generates a structured Thai/English prompt bundle (`prompt_bundle`) that users can copy into free external AI web chats and paste the output back into the agency result importer.
- Users can also process tasks through local deterministic rule workflows (`local_automation`) without any external AI call.
