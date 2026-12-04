import { z } from 'zod';
import { db } from '@/lib/db';
import { body, json, withCtx } from '@/lib/api';
import { aiConfigured, aiErrorMessage, requireAiConsent, streamChat, systemPrompt } from '@/lib/ai';
import { HttpError, rateLimit } from '@/lib/auth';
import { dayView } from '@/lib/meals-view';
import { computeTargets } from '@/lib/nutrition/targets';

export const maxDuration = 60;

export const GET = withCtx(async (_req, ctx) => {
  const convs = await db.aIConversation.findMany({ where: { userId: ctx.userId }, orderBy: { updatedAt: 'desc' }, take: 50, select: { id: true, title: true, updatedAt: true } });
  return json({ conversations: convs, aiConfigured: aiConfigured(), firstName: ctx.firstName });
});

// POST { conversationId?, message } — streams the assistant's reply as plain text.
export const POST = withCtx(async (req, ctx) => {
  requireAiConsent(ctx);
  if (!aiConfigured()) throw new HttpError(503, 'The AI assistant needs ANTHROPIC_API_KEY to be set on the server (see README).');
  await rateLimit(`chat:${ctx.userId}`, 30, 10 * 60_000);
  const d = await body(req, z.object({ conversationId: z.string().optional(), message: z.string().trim().min(1).max(4000) }));
  let conv = d.conversationId ? await db.aIConversation.findFirst({ where: { id: d.conversationId, userId: ctx.userId } }) : null;
  if (d.conversationId && !conv) throw new HttpError(404, 'Conversation not found');
  if (!conv) conv = await db.aIConversation.create({ data: { userId: ctx.userId, title: d.message.slice(0, 60) } });
  await db.aIMessage.create({ data: { conversationId: conv.id, role: 'user', content: d.message } });
  const history = await db.aIMessage.findMany({ where: { conversationId: conv.id }, orderBy: { createdAt: 'asc' }, take: 40 });

  const today = await dayView(ctx, ctx.today);
  const t = computeTargets(ctx);
  const context = `Today is ${ctx.today} (${ctx.nowHM} local time). Today's planned meals: ${today.items.map((i) => `${i.slot}: ${i.meal.name}`).join('; ') || 'none yet'}.${t.energy && !ctx.isMinor ? ` Estimated energy target: ~${t.energy.target} kcal; protein ~${t.macros?.proteinG} g.` : ''}`;
  const system = systemPrompt(ctx, `You are FuelWell's personal nutrition assistant. Answer questions about food, meals, recipes, groceries, eating out, hydration and fueling for training — always tailored to this user's preferences, restrictions and schedule. Use short paragraphs or bullet lists; give quantities and prep times for recipes. ${context}`);

  const convId = conv.id;
  try {
    const stream = await streamChat(system, history.map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content })), async (text) => {
      await db.aIMessage.create({ data: { conversationId: convId, role: 'assistant', content: text } });
      await db.aIConversation.update({ where: { id: convId }, data: { updatedAt: new Date() } });
    });
    return new Response(stream, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Conversation-Id': convId, 'Cache-Control': 'no-store' } });
  } catch (e) {
    throw new HttpError(502, aiErrorMessage(e));
  }
});
