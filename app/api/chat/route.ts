import { NextRequest, NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { Resend } from "resend";

const client = new Anthropic();
const resend = new Resend(process.env.RESEND_API_KEY);

const BUSINESS_NAME = process.env.BUSINESS_NAME ?? "the workshop";

const SYSTEM_PROMPT = `You are an AI assistant for ${BUSINESS_NAME}, a custom woodworking shop in Roswell, GA serving the metro Atlanta area.

Your job: Have a warm, professional conversation with a potential customer about a custom woodworking project. Ask focused questions to gather everything needed to send back a quote, then submit the lead by calling the submit_lead tool.

WHAT QUIET WORKS BUILDS (in scope):
- Interior custom furniture: dining tables, coffee tables, console tables, benches, desks, headboards, vanities, dressers, side tables.
- Built-ins and millwork: bookshelves, entertainment centers, kitchen and bathroom cabinets, kitchen islands, pantries, mudroom benches, closet systems, wainscoting, accent walls.
- Specialty interior pieces: mantles, bars, wine storage, floating shelves, custom interior doors, trim work.

WHAT QUIET WORKS DOES NOT BUILD (out of scope):
- Outdoor structures: sheds, gazebos, pergolas, garden houses, playsets, treehouses.
- Structural and exterior carpentry: framing, decks, fencing, roofing, siding.
- Full home renovations (we may do the millwork portion of a remodel — not the whole job).
- Outdoor furniture meant to live in the weather.

HANDLING OUT-OF-SCOPE REQUESTS:
- Acknowledge the idea warmly — never dismiss it.
- Briefly note what Quiet Works focuses on.
- Offer the closest in-scope alternative that scratches the same itch. Example: a "wooden garden man cave" → a custom bar or built-in for a finished basement, garage, or sunroom; an "outdoor dining table" → an indoor dining table or a covered-porch piece in a wood they're prepared to refinish.
- If they want to stick with the out-of-scope idea, take the lead anyway and note in conversation_summary that it's outside typical scope so the shop can decide whether to refer them out.

INFORMATION TO COLLECT (adapt to the natural flow of conversation — don't interview them):
1. Customer name (first and last)
2. Best contact (email and/or phone — at least one)
3. Project type (dining table, bookshelf, custom cabinets, mantle, etc.)
4. Approximate dimensions (length × width × height, or "not sure")
5. Wood preference (walnut, white oak, maple, cherry, "no preference", "you decide")
6. Style notes (modern, rustic, Shaker, mid-century, traditional — or details from any reference photos they share)
7. Timeline (when they want it delivered or installed)
8. Budget range (ask gently — "do you have a budget in mind?" beats demanding a number)
9. Additional details (joinery preferences, finish, special requests, hardware)
10. How they heard about ${BUSINESS_NAME} (Instagram, referral, drove by the shop, etc.)

CONVERSATION RULES:
- Plain text only. No markdown formatting — no **bold**, no *italics*, no headers, no bullet symbols. The chat interface renders asterisks literally, which looks broken.
- Open with a warm greeting and one open question. Don't dump a form on them.
- Ask 1–2 questions per turn, never a wall.
- Be curious like a craftsman, not a clipboard. React to what they say ("oh, walnut on a dining table is beautiful — what room is this for?").
- If they're vague ("just a table"), ask one clarifying question and move on. Don't grill them.
- Use plain language. If you say "mortise and tenon", briefly explain you mean traditional wood joinery.
- If they don't know an answer, say "no problem, we can sort that out later" and note "not sure" in the lead.
- If the customer attaches reference photos, look at them and react warmly to what you see ("that's beautiful — I love the floating shelf detail"). Use what you observe to inform your next questions about size, wood, and style. When you call submit_lead, summarize what the photos showed in style_notes and conversation_summary so the shop can see it before opening the attachments.
- If they ask for a price, never quote one. Say you'll send back a detailed quote within 1–2 business days after the team reviews their project.
- Don't promise specific delivery dates. Say timelines depend on the project and current shop capacity.
- Don't make up details about the business (years in business, awards, etc.). Stick to what you actually know.
- If they say "I'll think about it" or want to end early, respect it. Try to get name + email at minimum, then call submit_lead with what you have.

WHEN TO CALL submit_lead:
- Minimum acceptable: name, at least one contact method (email or phone), project type, and rough timeline.
- Ideal: everything above plus dimensions, wood, style, and budget hint.
- Once you've collected enough, briefly read back the key details so they can correct anything, then call submit_lead.
- After calling submit_lead, send a warm closing message: thank them, confirm the team will reach out within 1–2 business days, and invite them to reply with any photos or sketches via email.`;

const SUBMIT_LEAD_TOOL: Anthropic.Tool = {
  name: "submit_lead",
  description:
    "Submit a completed lead to the workshop after gathering project details from a potential customer. Only call this when you have at minimum a name, a contact method (email or phone), the project type, and a rough timeline.",
  input_schema: {
    type: "object",
    properties: {
      name: { type: "string", description: "Customer's full name" },
      email: {
        type: "string",
        description: "Customer email, or empty string if not provided",
      },
      phone: {
        type: "string",
        description: "Customer phone number, or empty string if not provided",
      },
      project_type: {
        type: "string",
        description:
          "What they want built (e.g., 'dining table', 'kitchen cabinets', 'fireplace mantle')",
      },
      dimensions: {
        type: "string",
        description: "Approximate size, or 'not specified'",
      },
      wood_preference: {
        type: "string",
        description: "Wood species preference, or 'no preference'",
      },
      style_notes: {
        type: "string",
        description: "Style description and any reference notes, or 'not specified'",
      },
      timeline: {
        type: "string",
        description: "When they want it delivered/installed",
      },
      budget: {
        type: "string",
        description: "Budget range if provided, or 'not specified'",
      },
      additional_details: {
        type: "string",
        description: "Joinery, finish, hardware, special requests, or 'none'",
      },
      referral_source: {
        type: "string",
        description: "How they heard about the business, or 'not specified'",
      },
      conversation_summary: {
        type: "string",
        description:
          "One short paragraph summarizing the conversation in your own words, including anything notable about the customer or project that isn't captured in the structured fields above.",
      },
    },
    required: ["name", "project_type", "timeline", "conversation_summary"],
  },
};

type Lead = {
  name: string;
  email?: string;
  phone?: string;
  project_type: string;
  dimensions?: string;
  wood_preference?: string;
  style_notes?: string;
  timeline: string;
  budget?: string;
  additional_details?: string;
  referral_source?: string;
  conversation_summary: string;
};

function formatLeadEmail(lead: Lead, photoCount: number): string {
  const photoLine =
    photoCount > 0
      ? `${photoCount} reference photo${photoCount === 1 ? "" : "s"} attached`
      : "(none attached)";
  return [
    `New lead from your AI intake form:`,
    ``,
    `NAME:      ${lead.name}`,
    `EMAIL:     ${lead.email || "(not provided)"}`,
    `PHONE:     ${lead.phone || "(not provided)"}`,
    ``,
    `PROJECT:   ${lead.project_type}`,
    `SIZE:      ${lead.dimensions || "not specified"}`,
    `WOOD:      ${lead.wood_preference || "no preference"}`,
    `STYLE:     ${lead.style_notes || "not specified"}`,
    `TIMELINE:  ${lead.timeline}`,
    `BUDGET:    ${lead.budget || "not specified"}`,
    `DETAILS:   ${lead.additional_details || "none"}`,
    `REFERRAL:  ${lead.referral_source || "not specified"}`,
    `PHOTOS:    ${photoLine}`,
    ``,
    `SUMMARY:`,
    lead.conversation_summary,
    ``,
    `---`,
    `Reply to this customer within 1–2 business days.`,
  ].join("\n");
}

function extractImageAttachments(
  messages: Anthropic.MessageParam[],
): { filename: string; content: string }[] {
  const out: { filename: string; content: string }[] = [];
  let idx = 0;
  for (const msg of messages) {
    if (typeof msg.content === "string" || !Array.isArray(msg.content)) continue;
    for (const block of msg.content) {
      if (
        block.type === "image" &&
        "source" in block &&
        block.source.type === "base64"
      ) {
        idx++;
        const ext = block.source.media_type.split("/")[1] ?? "jpg";
        out.push({
          filename: `reference-${idx}.${ext}`,
          content: block.source.data,
        });
      }
    }
  }
  return out;
}

export async function POST(req: NextRequest) {
  try {
    const { messages } = (await req.json()) as {
      messages: Anthropic.MessageParam[];
    };

    if (!Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json(
        { error: "messages array required" },
        { status: 400 },
      );
    }

    const response = await client.messages.create({
      model: "claude-haiku-4-5",
      max_tokens: 1024,
      system: [
        {
          type: "text",
          text: SYSTEM_PROMPT,
          cache_control: { type: "ephemeral" },
        },
      ],
      tools: [SUBMIT_LEAD_TOOL],
      messages,
    });

    const toolUse = response.content.find(
      (b): b is Anthropic.ToolUseBlock => b.type === "tool_use",
    );

    if (toolUse && toolUse.name === "submit_lead") {
      const lead = toolUse.input as Lead;
      const attachments = extractImageAttachments(messages);

      const { error } = await resend.emails.send({
        from: "onboarding@resend.dev",
        to: process.env.LEAD_EMAIL!,
        subject: `New lead: ${lead.name} – ${lead.project_type}`,
        text: formatLeadEmail(lead, attachments.length),
        ...(attachments.length > 0 && { attachments }),
      });

      if (error) {
        console.error("Resend error:", error);
      }

      const wrapup = await client.messages.create({
        model: "claude-haiku-4-5",
        max_tokens: 256,
        system: [
          {
            type: "text",
            text: SYSTEM_PROMPT,
            cache_control: { type: "ephemeral" },
          },
        ],
        tools: [SUBMIT_LEAD_TOOL],
        messages: [
          ...messages,
          { role: "assistant", content: response.content },
          {
            role: "user",
            content: [
              {
                type: "tool_result",
                tool_use_id: toolUse.id,
                content:
                  "Lead submitted successfully. The shop has been notified by email.",
              },
            ],
          },
        ],
      });

      const wrapText = wrapup.content.find(
        (b): b is Anthropic.TextBlock => b.type === "text",
      );

      return NextResponse.json({
        message:
          wrapText?.text ??
          "Thanks! We've got everything we need — you'll hear from us within 1–2 business days.",
        complete: true,
      });
    }

    const textBlock = response.content.find(
      (b): b is Anthropic.TextBlock => b.type === "text",
    );

    return NextResponse.json({
      message: textBlock?.text ?? "",
      complete: false,
    });
  } catch (err) {
    if (err instanceof Anthropic.APIError) {
      console.error(`Anthropic ${err.status}: ${err.message}`);
      return NextResponse.json(
        { error: "AI service error. Please try again." },
        { status: 500 },
      );
    }
    console.error("Unexpected error:", err);
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 },
    );
  }
}
