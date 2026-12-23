/**
 * The Editor's connection to Google Sheets. The person agrees once on Google's page, and
 * the wander-sheets function (egito-backend) keeps that access on the server and makes the
 * Sheets calls, so nothing from Google is ever stored in the browser and a refresh changes
 * nothing. The flow is Google's for web servers
 * (https://developers.google.com/identity/protocols/oauth2/web-server).
 */
import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '../../auth/supabase.ts';
import { GOOGLE_CLIENT_ID } from '../../config.ts';

const SCOPE = 'https://www.googleapis.com/auth/spreadsheets';
/** Proves the answer in the address bar belongs to a request this tab made. */
const STATE_KEY = 'wander-sheets-state';

/** Where Google sends the person back. Each one is listed in the Google client's redirect URIs. */
const redirectUri = () => `${location.origin}${import.meta.env.BASE_URL}editor`;

/** This account has no Sheets access kept, or it was taken back in the Google account. */
export class NotConnected extends Error {}

/** Runs one of the function's actions as the signed-in person. */
export async function callSheets<T>(action: string, args: object = {}): Promise<T> {
  const { data, error } = await supabase.functions.invoke('wander-sheets', { body: { action, ...args } });
  if (!error) return data as T;
  if (!(error instanceof FunctionsHttpError)) throw error;
  const answer = await error.context.json().catch(() => ({}));
  const message = answer.error ?? error.message;
  throw answer.code === 'not-connected' ? new NotConnected(message) : new Error(message);
}

/** Leaves for Google's page, which comes back to the Editor. */
export function askGoogle() {
  const state = crypto.randomUUID();
  sessionStorage.setItem(STATE_KEY, state);
  // offline and consent: without both, Google only gives access that lasts an hour.
  const params = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID, redirect_uri: redirectUri(), response_type: 'code', scope: SCOPE, access_type: 'offline', prompt: 'consent', state,
  });
  location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
}

async function finish() {
  const answer = new URLSearchParams(location.search);
  const state = answer.get('state');
  if (!state) return;
  const expected = sessionStorage.getItem(STATE_KEY);
  sessionStorage.removeItem(STATE_KEY);
  // The code works once, so it leaves the address bar before a refresh could send it again.
  history.replaceState(history.state, '', location.pathname);
  if (state !== expected) return;
  const code = answer.get('code');
  // Without a code, the person chose not to allow it.
  if (code) await callSheets('connect', { code, redirectUri: redirectUri() });
}

let finishing: Promise<void> | null = null;
/** Coming back from Google: hands its answer to the function, once. Does nothing on any other page load. */
export function finishConnecting() {
  finishing ??= finish().catch((error) => {
    // The answer is spent, so trying again starts from the connect button.
    finishing = null;
    throw error;
  });
  return finishing;
}
