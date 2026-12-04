import { z } from 'zod';
import { db } from '@/lib/db';
import { body, json, route } from '@/lib/api';
import { createSession, hashPassword, HttpError, passwordProblems, rateLimit } from '@/lib/auth';
import { ageOn, todayIn } from '@/lib/shared/dates';

const schema = z
  .object({
    firstName: z.string().trim().min(1, 'is required').max(50),
    lastName: z.string().trim().min(1, 'is required').max(50),
    username: z.string().trim().min(3, 'must be at least 3 characters').max(30).regex(/^[a-zA-Z0-9_.]+$/, 'may only contain letters, numbers, dots and underscores'),
    email: z.string().trim().email('must be a valid email').max(254),
    password: z.string().max(128),
    confirmPassword: z.string(),
    dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'is required'),
    timezone: z.string().max(64).optional(),
    remember: z.boolean().optional(),
    acceptTerms: z.literal(true, { errorMap: () => ({ message: 'Please agree to the Terms of Service and Privacy Policy.' }) }),
    healthConsent: z.literal(true, { errorMap: () => ({ message: 'Please give consent for your health details to be used for your plan.' }) }),
    guardianConsent: z.boolean().optional(),
  })
  .refine((d) => d.password === d.confirmPassword, { message: 'Passwords do not match', path: ['confirmPassword'] });

export const POST = route(async (req) => {
  await rateLimit(`signup:${req.headers.get('x-forwarded-for') ?? 'local'}`, 10, 15 * 60_000);
  const d = await body(req, schema);
  const problems = passwordProblems(d.password);
  if (problems.length) throw new HttpError(400, `Password needs ${problems.join(', ')}.`);
  const age = ageOn(d.dateOfBirth, todayIn(d.timezone || 'UTC'));
  if (age < 13) throw new HttpError(400, 'You must be at least 13 years old to create an account.');
  if (age > 120 || d.dateOfBirth > todayIn('UTC')) throw new HttpError(400, 'Please enter a valid date of birth.');
  if (age < 18 && !d.guardianConsent) throw new HttpError(400, 'Please confirm a parent or guardian has agreed to you using FuelWell.');
  const username = d.username.toLowerCase();
  const email = d.email.toLowerCase();
  const clash = await db.user.findFirst({ where: { OR: [{ username }, { email }] }, select: { username: true, email: true } });
  if (clash?.username === username) throw new HttpError(409, 'That username is already taken.');
  if (clash?.email === email) throw new HttpError(409, 'An account with that email already exists. Try signing in.');

  const user = await db.user.create({
    data: {
      firstName: d.firstName, lastName: d.lastName, username, email, passwordHash: await hashPassword(d.password), dateOfBirth: new Date(d.dateOfBirth + 'T00:00:00Z'),
      termsAcceptedAt: new Date(), healthConsentAt: new Date(), guardianConsentAt: age < 18 ? new Date() : null,
      profile: { create: { timezone: d.timezone || 'UTC' } },
      settings: { create: {} },
    },
  });
  await createSession(user.id, d.remember ?? false);
  return json({ ok: true, next: '/onboarding' });
});
