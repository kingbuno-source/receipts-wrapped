import OpenAI from "openai";

// Receipts Wrapped — core feature powered by Netlify AI Gateway.
// The gateway injects OPENAI_API_KEY + OPENAI_BASE_URL at runtime in
// Netlify Functions, so the official SDK needs no configuration and
// no provider account / key of our own.
export default async (req) => {
  if (req.method !== "POST") return Response.json({ error: "POST only" }, { status: 405 });
  let body;
  try { body = await req.json(); } catch { return Response.json({ error: "Bad JSON" }, { status: 400 }); }
  const notes = String(body.notes || "").slice(0, 6000).trim();
  const name = String(body.name || "You").slice(0, 40);
  const role = String(body.role || "human").slice(0, 60);
  const tone = ["celebratory", "funny", "honest"].includes(body.tone) ? body.tone : "celebratory";
  if (notes.length < 20) return Response.json({ error: "Tell us a bit more about your year (20+ characters)." }, { status: 400 });

  if (!process.env.OPENAI_BASE_URL) {
    return Response.json({ error: "AI Gateway not active yet — deploy to production once, then retry.", code: "gateway_inactive" }, { status: 503 });
  }
  const client = new OpenAI(); // gateway-injected credentials
  const prompt = `You turn a person's raw year notes into a delightful "year in review" wrapped, like a music wrapped but for a life/work year.
Person: ${name}, role: ${role}. Tone: ${tone} (celebratory=warm hype, funny=witty but kind, honest=grounded, no toxic positivity).
Notes (may be messy, bullet points, wins and setbacks):
"""${notes}"""
Rules: only use facts from the notes, never invent specific numbers/dates/names not present. If numbers exist, feature them. Acknowledge setbacks with respect, frame growth. Keep every field short and punchy for cards.
Return ONLY JSON with this shape:
{"persona":"2-4 word title for their year, e.g. The Quiet Comeback","headline":"one-line summary, max 90 chars","stats":[{"value":"short","label":"what it counts"}, x4],"moments":["top moment 1, max 80 chars","moment 2","moment 3"],"plotTwist":"the unexpected turn, max 100 chars","lesson":"what the year taught them, max 100 chars","prophecy":"playful 2027 prediction based on trajectory, max 100 chars","caption":"shareable social caption with 2 hashtags, max 180 chars"}`;
  try {
    const res = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
      max_tokens: 700,
      temperature: 0.8,
    });
    const data = JSON.parse(res.choices[0].message.content);
    return Response.json({ ok: true, source: "netlify-ai-gateway", wrapped: data });
  } catch (e) {
    return Response.json({ error: "AI generation failed, try again.", detail: String(e.message || e).slice(0, 200) }, { status: 502 });
  }
};
export const config = { path: "/api/wrap" };