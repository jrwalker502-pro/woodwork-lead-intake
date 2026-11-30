# Quiet Works — AI Lead Intake

A chat-based intake desk for a custom woodworking shop. A visitor describes the piece they
want and can attach up to three reference photos; the assistant asks the questions a maker
would actually ask — dimensions, species, finish, budget, timeline — then files the finished
inquiry to the owner as a structured email.

The interesting part isn't the chat. It's the **tool call**. The model can only end the
conversation by calling `submit_lead`, whose JSON schema *is* the lead record. That turns a
free-form conversation into a typed row without a form, and it means the assistant cannot
finish until it has a name, a contact method, a project type and a timeline.

## How it works

| File | Role |
|---|---|
| `app/page.tsx` | Chat UI. React client component, no UI library. Up to 3 images (JPEG/PNG/WebP/GIF, 15 MB each) sent inline. |
| `app/api/chat/route.ts` | Server route. Calls Claude with the system prompt and tool schema, handles the tool call, emails the lead. |
| `app/globals.css` | Tailwind 4 entry point. |

- **Model:** `claude-haiku-4-5`, 1024 max output tokens.
- **Prompt caching:** the long system prompt is marked `cache_control: ephemeral`.
- **Lead delivery:** Resend, with the reference photos re-attached to the email.
- **State:** none. The conversation lives in the browser and the lead lives in the email.
  There is no database, so there is nothing to leak.

## The prompt is the product

`SYSTEM_PROMPT` in the route file carries the business rules: what the shop builds, what it
turns down (sheds, decks, outdoor furniture), how to redirect an out-of-scope request without
dismissing it, and the ten fields to collect. Change that block plus the business name, and
the same code becomes an intake desk for a cabinet shop, a sign maker, or an upholsterer.

## Run it

```bash
npm install
npm run dev
```

`.env.local`:

```
ANTHROPIC_API_KEY=...
RESEND_API_KEY=...
LEAD_EMAIL=you@example.com
BUSINESS_NAME="Quiet Works Woodworking"
```

`BUSINESS_NAME` is optional and defaults to "the workshop". The service area in the system
prompt is hard-coded to Roswell, GA / metro Atlanta — edit it for another shop.

## Stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · Anthropic SDK · Resend

## Known limits

- No rate limiting on the route. Put it behind a shared limiter before exposing it publicly.
- `from:` is `onboarding@resend.dev`, Resend's sandbox sender — verify a domain to send from
  the shop's own address.
- Images are passed to the model inline; there is no upload bucket.
