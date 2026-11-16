import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { authed } from '@/lib/api';
import { HttpError } from '@/lib/auth';
import { fitbitConfigured, FITBIT_SCOPES, pkce, redirectUri } from '@/lib/fitbit';

// Starts the OAuth flow (the user already consented to the listed scopes in the app before arriving here).
export const GET = authed(async (req) => {
  if (!fitbitConfigured()) throw new HttpError(503, 'Fitbit is not configured on this server.');
  const { verifier, challenge, state } = pkce();
  const jar = await cookies();
  jar.set('fw_fitbit_oauth', JSON.stringify({ verifier, state }), { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 600 });
  const url = new URL('https://www.fitbit.com/oauth2/authorize');
  url.search = new URLSearchParams({
    response_type: 'code', client_id: process.env.FITBIT_CLIENT_ID!, redirect_uri: redirectUri(new URL(req.url).origin), scope: FITBIT_SCOPES.join(' '),
    code_challenge: challenge, code_challenge_method: 'S256', state,
  }).toString();
  return NextResponse.redirect(url);
});
