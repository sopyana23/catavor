import { ensureGoogleIdentityClient } from './googleIdentityLoader.ts';

export const DEFAULT_GOOGLE_CLIENT_ID =
  '580067295416-0lh89i8pug3kju8smc3vasg3g34auenb.apps.googleusercontent.com';

export interface GoogleStepUpReauthResult {
  googleReauthToken: string;
  expiresInSeconds: number;
}

export interface RequestGoogleStepUpReauthOptions {
  apiBase?: string;
  expectedEmail?: string | null;
  googleClientId?: string | null;
  fetchImpl?: typeof fetch;
  win?: any;
  requestGoogleAccessToken?: (clientId: string, hintEmail: string) => Promise<string>;
}

function resolveGoogleClientId(explicitClientId?: string | null, win?: any): string {
  const envClientId =
    typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_GOOGLE_CLIENT_ID
      ? String((import.meta as any).env.VITE_GOOGLE_CLIENT_ID).trim()
      : '';
  const winClientId = win?.GOOGLE_CLIENT_ID ? String(win.GOOGLE_CLIENT_ID).trim() : '';
  return (explicitClientId || '').trim() || envClientId || winClientId || DEFAULT_GOOGLE_CLIENT_ID;
}

async function defaultRequestGoogleAccessToken(
  clientId: string,
  hintEmail: string,
  win: any,
): Promise<string> {
  const ready = await ensureGoogleIdentityClient({ timeoutMs: 4500, win });
  if (!ready || !win?.google?.accounts?.oauth2?.initTokenClient) {
    throw new Error(
      'Layanan Google Sign-In belum siap atau diblokir oleh browser. Pastikan pop-up diizinkan lalu coba kembali.',
    );
  }

  return new Promise<string>((resolve, reject) => {
    let settled = false;
    const finishErr = (message: string) => {
      if (settled) return;
      settled = true;
      reject(new Error(message));
    };

    try {
      const client = win.google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope:
          'https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/userinfo.email',
        hint: hintEmail || undefined,
        prompt: 'select_account',
        callback: (tokenResponse: any) => {
          if (settled) return;
          if (tokenResponse?.access_token) {
            settled = true;
            resolve(String(tokenResponse.access_token));
            return;
          }
          finishErr('Verifikasi ulang Google tidak menghasilkan token akses yang sah.');
        },
        error_callback: () => {
          finishErr('Verifikasi ulang Google dibatalkan atau jendela pop-up diblokir browser.');
        },
      });
      client.requestAccessToken({
        hint: hintEmail || undefined,
        prompt: 'select_account',
      });
    } catch {
      finishErr('Gagal membuka jendela verifikasi akun Google.');
    }
  });
}

export async function requestGoogleStepUpReauth(
  options: RequestGoogleStepUpReauthOptions = {},
): Promise<GoogleStepUpReauthResult> {
  const win = options.win !== undefined ? options.win : typeof window !== 'undefined' ? window : null;
  const fetchFn = options.fetchImpl ?? fetch;
  const apiBase = (options.apiBase || '/api').replace(/\/+$/, '');
  const hintEmail = String(options.expectedEmail || '').trim();
  const clientId = resolveGoogleClientId(options.googleClientId, win);

  const googleAccessToken = options.requestGoogleAccessToken
    ? await options.requestGoogleAccessToken(clientId, hintEmail)
    : await defaultRequestGoogleAccessToken(clientId, hintEmail, win);

  const res = await fetchFn(`${apiBase}/auth/reauth/google`, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      token: googleAccessToken,
    }),
  });

  const data = await res.json().catch(() => ({} as Record<string, any>));
  if (!res.ok || !data?.success || !data?.google_reauth_token) {
    throw new Error(
      String(data?.message || 'Verifikasi ulang akun Google gagal. Pastikan Anda memilih akun Google yang sama.'),
    );
  }

  return {
    googleReauthToken: String(data.google_reauth_token),
    expiresInSeconds: Number(data.expires_in_seconds || 300),
  };
}
