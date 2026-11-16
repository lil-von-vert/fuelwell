import { z } from 'zod';

const ing = z.object({ name: z.string().trim().min(1).max(100), qty: z.number().min(0).max(10000).nullable().optional(), unit: z.string().max(20).nullable().optional(), cat: z.string().max(20).optional() });

export const customMealSchema = z.object({
  name: z.string().trim().min(1).max(100),
  ingredients: z.array(ing).max(30),
  steps: z.array(z.string().max(500)).max(20).optional(),
  prep: z.number().int().min(0).max(600).optional(),
  portion: z.string().max(120).optional(),
  benefits: z.string().max(500).optional(),
  nutrition: z.object({ kcal: z.number(), protein: z.number(), carbs: z.number(), fat: z.number(), fiber: z.number() }).nullable().optional(),
  reasons: z.array(z.string().max(300)).max(6).optional(),
  aiGenerated: z.boolean().optional(),
});

export const workoutSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  type: z.string().trim().min(1).max(60),
  title: z.string().trim().max(100).nullable().optional(),
  durationMin: z.number().int().min(1).max(900),
  distanceKm: z.number().min(0).max(1000).nullable().optional(),
  exercises: z.array(z.object({ name: z.string().trim().min(1).max(80), sets: z.number().int().min(0).max(50).nullable().optional(), reps: z.string().max(30).nullable().optional(), weight: z.string().max(30).nullable().optional() })).max(40).optional(),
  notes: z.string().max(2000).nullable().optional(),
  effort: z.number().int().min(1).max(10).nullable().optional(),
});

export const dateStr =z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'must be a date (YYYY-MM-DD)');
export const timeStr = z.string().regex(/^\d{2}:\d{2}$/, 'must be a time (HH:MM)');
