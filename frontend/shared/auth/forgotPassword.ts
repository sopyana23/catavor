export interface ForgotPasswordRouteEntry {
  isRecoveryRoute: boolean;
  initialStep: 1 | 2;
  prefillEmail: string;
  prefillOtp: string;
}

export interface ForgotPasswordOtpResponse {
  ok: boolean;
  message: string;
}

export interface ForgotPasswordResetResponse {
  ok: boolean;
  message: string;
  authenticated?: boolean;
  mfaRequired: boolean;
  mfaSetupRequired: boolean;
}

/**
 * Mengurai path /forgot-password dan /reset-password (termasuk query ?email=&otp=)
 * agar semua frontend membuka alur pemulihan akun secara konsisten dan tidak 404.
 */
export function resolveForgotPasswordEntryRoute(
  pathname: string,
  search = '',
): ForgotPasswordRouteEntry {
  const cleanPath = (pathname || '/').split('?')[0].toLowerCase().trim().replace(/\/+$/, '') || '/';
  const isForgot = cleanPath === '/forgot-password';
  const isReset = cleanPath === '/reset-password';
  if (!isForgot && !isReset) {
    return { isRecoveryRoute: false, initialStep: 1, prefillEmail: '', prefillOtp: '' };
  }

  let prefillEmail = '';
  let prefillOtp = '';
  try {
    const params = new URLSearchParams(search.startsWith('?') ? search : search ? `?${search}` : '');
    prefillEmail = (params.get('email') || '').trim();
    prefillOtp = (params.get('otp') || '').replace(/\D/g, '').slice(0, 6);
  } catch {
    // Abaikan query string cacat dan lanjut ke langkah 1 secara aman.
  }

  // Hanya lompat langsung ke langkah 2 jika URL /reset-password membawa email tujuan yang valid;
  // jika belum ada email, arahkan ke langkah 1 agar pengguna dapat meminta OTP terlebih dahulu.
  const initialStep: 1 | 2 = isReset && prefillEmail.includes('@') ? 2 : 1;
  return {
    isRecoveryRoute: true,
    initialStep,
    prefillEmail,
    prefillOtp,
  };
}

export async function requestForgotPasswordOtpApi(
  apiBase: string,
  email: string,
  fetchImpl: typeof fetch = fetch,
): Promise<ForgotPasswordOtpResponse> {
  const cleanBase = (apiBase || '/api').replace(/\/+$/, '');
  try {
    const res = await fetchImpl(`${cleanBase}/auth/forgot-password-request`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: (email || '').trim() }),
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.success) {
      return {
        ok: true,
        message: data.message || 'Kode verifikasi pemulihan telah dikirim ke email Anda.',
      };
    }
    return {
      ok: false,
      message: data?.message || 'Gagal memproses permintaan pemulihan kata sandi.',
    };
  } catch {
    return {
      ok: false,
      message: 'Gagal menghubungi server.',
    };
  }
}

export async function resetForgotPasswordApi(
  apiBase: string,
  input: {
    email: string;
    otp: string;
    newPassword: string;
    confirmPassword: string;
  },
  fetchImpl: typeof fetch = fetch,
): Promise<ForgotPasswordResetResponse> {
  const cleanBase = (apiBase || '/api').replace(/\/+$/, '');
  try {
    const res = await fetchImpl(`${cleanBase}/auth/forgot-password-reset`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: (input.email || '').trim(),
        otp: (input.otp || '').trim(),
        new_password: input.newPassword,
        confirm_password: input.confirmPassword,
      }),
    });
    const data = await res.json().catch(() => null);
    if (res.ok && data?.success) {
      return {
        ok: true,
        message: data.message || 'Kata sandi berhasil diperbarui! Silakan masuk dengan kata sandi baru Anda.',
        authenticated: Boolean(data.authenticated || data.token) && !data.mfa_required && !data.mfa_setup_required,
        mfaRequired: Boolean(data.mfa_required),
        mfaSetupRequired: Boolean(data.mfa_setup_required),
      };
    }
    return {
      ok: false,
      message: data?.message || 'Gagal memperbarui kata sandi.',
      mfaRequired: false,
      mfaSetupRequired: false,
    };
  } catch {
    return {
      ok: false,
      message: 'Gagal menghubungi server.',
      mfaRequired: false,
      mfaSetupRequired: false,
    };
  }
}
