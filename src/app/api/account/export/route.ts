import { db } from '@/lib/db';
import { authed } from '@/lib/api';

// GET — download every piece of personal data we hold, as JSON (secrets excluded).
export const GET = authed(async (_req, user) => {
  const u = await db.user.findUniqueOrThrow({
    where: { id: user.id },
    include: {
      profile: true, health: true, restrictions: true, foodPrefs: true, schedule: true, settings: true, nutritionPlans: true,
      mealPlans: { include: { items: true } }, savedMeals: true, mealFeedback: true, foodEntries: { include: { items: true } }, personalFoods: true,
      workoutPlans: true, workoutLogs: true, hydrationLogs: true, habitLogs: true, activityDays: true, dailyScores: true,
      challenges: true, achievements: true, progressEntries: true, events: true, notifications: true, reminders: true,
      conversations: { include: { messages: true } }, groceryLists: { include: { items: true } }, fastingSessions: true, weeklyReports: true,
      integrations: { select: { provider: true, status: true, scopes: true, lastSyncAt: true, createdAt: true } },
    },
  });
  const { passwordHash: _pw, ...safe } = u;
  void _pw;
  const blob = JSON.stringify({ exportedAt: new Date().toISOString(), app: 'FuelWell', data: safe }, null, 2);
  return new Response(blob, {
    headers: { 'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename="fuelwell-export-${new Date().toISOString().slice(0, 10)}.json"`, 'Cache-Control': 'no-store' },
  });
});
