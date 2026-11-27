import 'server-only';
import { NextResponse } from 'next/server';
import { ZodError, type ZodTypeAny, type z } from 'zod';
import { HttpError, requireUser } from './auth';
import type { User } from '@prisma/client';
import { loadContext, type UserCtx } from './context';

type Ctx = { params: Promise<Record<string, string>> };

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

/** Wraps a route handler with error handling. */
export function route(fn: (req: Request, ctx: Ctx) => Promise<Response>) {
  return async (req: Request, ctx: Ctx) => {
    try {
      return await fn(req, ctx);
    } catch (e) {
      return errorResponse(e);
    }
  };
}

/** Wraps a handler that requires an authenticated user. */
export function authed(fn: (req: Request, user: User, params: Record<string, string>) => Promise<Response>) {
  return route(async (req, ctx) => {
    const user = await requireUser();
    const params = ctx?.params ? await ctx.params : {};
    return fn(req, user, params);
  });
}

/** Wraps a handler that needs the full, normalized user context. */
export function withCtx(fn: (req: Request, ctx: UserCtx, params: Record<string, string>) => Promise<Response>) {
  return authed(async (req, user, params) => fn(req, await loadContext(user.id), params));
}

export function errorResponse(e: unknown) {
  if (e instanceof HttpError) return json({ error: e.message, ...(e.code ? { code: e.code } : {}) }, e.status);
  if (e instanceof ZodError) {
    const first = e.issues[0];
    return json({ error: first ? `${first.path.join('.') || 'input'}: ${first.message}` : 'Invalid input', issues: e.issues }, 400);
  }
  console.error(e);
  return json({ error: 'Something went wrong on our side. Please try again.' }, 500);
}

export async function body<S extends ZodTypeAny>(req: Request, schema: S): Promise<z.infer<S>> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new HttpError(400, 'Invalid JSON body');
  }
  return schema.parse(raw);
}

export function q(req: Request, key: string) {
  return new URL(req.url).searchParams.get(key);
}
