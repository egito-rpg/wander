/**
 * An access token for the Sheets API, from Google Identity Services' token client
 * (https://developers.google.com/identity/oauth2/web/guides/use-token-model). The token
 * lives in memory only, never in storage, and is asked for again when it expires (about
 * an hour). The first request has to come from a click: browsers block the popup
 * otherwise.
 */
import { loadGoogle } from '../../auth/google.ts';

const SCOPE = 'https://www.googleapis.com/auth/spreadsheets';

export function googleSheetsToken(clientId: string) {
  let token: { value: string; expires: number } | null = null;
  let pending: Promise<string> | null = null;

  function request(): Promise<string> {
    pending ??= loadGoogle().then(
      () =>
        new Promise<string>((resolve, reject) => {
          const client = window.google!.accounts.oauth2.initTokenClient({
            client_id: clientId,
            scope: SCOPE,
            callback: (response) => {
              if (!response.access_token) return reject(new Error(response.error_description ?? response.error ?? 'no token'));
              // Renewed a minute early, so a write never starts with a token about to lapse.
              token = { value: response.access_token, expires: Date.now() + ((response.expires_in ?? 3600) - 60) * 1000 };
              resolve(token.value);
            },
            error_callback: (error) => reject(new Error(error.message ?? error.type)),
          });
          client.requestAccessToken({ prompt: '' });
        }),
    ).finally(() => {
      pending = null;
    });
    return pending;
  }

  return {
    /** A valid token, asking Google for one when there's none or it expired. */
    get: () => (token && token.expires > Date.now() ? Promise.resolve(token.value) : request()),
    connected: () => !!token && token.expires > Date.now(),
  };
}
