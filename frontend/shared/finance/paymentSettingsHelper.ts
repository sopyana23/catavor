export function buildPaymentSettingsPayload(
  settings: Record<string, string | undefined>,
  resolvedQrisUrl: string,
): Record<string, string> {
  const boolVal = (key: string, defaultOn: boolean): string => {
    const raw = settings[key];
    if (raw === undefined || raw === '') return defaultOn ? '1' : '0';
    return raw === '0' || raw === 'false' ? '0' : '1';
  };

  const rawMode = String(settings.payment_system_mode || 'gateway_aulaa').trim().toLowerCase();
  const isMaintenance = rawMode === 'maintenance';
  const gwDefault = rawMode === 'gateway_aulaa' || rawMode === 'combined' || rawMode === 'hybrid' || rawMode === 'all' || isMaintenance;
  const manDefault = rawMode === 'combined' || rawMode === 'hybrid' || rawMode === 'all' || rawMode.startsWith('manual');
  const gatewayEnabled = boolVal('payment_gateway_aulaa_enabled', gwDefault);
  const manualEnabled = boolVal('payment_manual_enabled', manDefault);

  let derivedMode = rawMode || 'gateway_aulaa';
  if (!isMaintenance) {
    if (gatewayEnabled === '1' && manualEnabled === '1') {
      derivedMode = 'combined';
    } else if (gatewayEnabled === '1') {
      derivedMode = 'gateway_aulaa';
    } else if (manualEnabled === '1') {
      derivedMode = rawMode.startsWith('manual') ? rawMode : 'manual_qris';
    }
  }

  return {
    payment_system_mode: derivedMode,
    payment_gateway_aulaa_enabled: gatewayEnabled,
    payment_manual_enabled: manualEnabled,
    payment_maintenance_title:
      settings.payment_maintenance_title || 'Sistem Pembayaran Dalam Pemeliharaan',
    payment_maintenance_message:
      settings.payment_maintenance_message ||
      'Layanan transaksi pembayaran sedang dalam pemeliharaan berkala untuk peningkatan keandalan jaringan. Silakan hubungi admin atau coba beberapa saat lagi.',
    payment_manual_qris_enabled: boolVal('payment_manual_qris_enabled', true),
    payment_manual_bank_enabled: boolVal('payment_manual_bank_enabled', true),
    payment_manual_ewallet_enabled: boolVal('payment_manual_ewallet_enabled', false),
    payment_qris_manual_image: resolvedQrisUrl,
    payment_qris_manual_merchant:
      settings.payment_qris_manual_merchant || 'Catavor Official Store',
    payment_bank_name: settings.payment_bank_name || 'Bank Central Asia (BCA)',
    payment_bank_account: settings.payment_bank_account || '8830-1928-3920',
    payment_bank_holder: settings.payment_bank_holder || 'PT Catavor Media Digital',
    payment_ewallet_provider: settings.payment_ewallet_provider || 'DANA',
    payment_ewallet_number: settings.payment_ewallet_number || '',
    payment_ewallet_holder:
      settings.payment_ewallet_holder || 'PT Catavor Media Digital',
    payment_aulaa_channel_qris: boolVal('payment_aulaa_channel_qris', true),
    payment_aulaa_channel_va: boolVal('payment_aulaa_channel_va', true),
    payment_aulaa_channel_cc: boolVal('payment_aulaa_channel_cc', false),
    payment_aulaa_channel_ewallet: boolVal('payment_aulaa_channel_ewallet', true),
    aulaa_base_url: settings.aulaa_base_url || 'https://api.aulaa.co/v1',
    aulaa_api_key: settings.aulaa_api_key || '',
    aulaa_webhook_secret: settings.aulaa_webhook_secret || '',
  };
}
