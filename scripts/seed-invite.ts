import { supabase } from '../src/server/config/supabase.js';
import {
  generateInviteCode,
  hashInviteCode,
  normalizeInviteCode,
} from '../src/server/services/cryptoService.js';

function getArg(name: string, fallback: string): string {
  const prefix = `--${name}=`;
  const found = process.argv.find((arg) => arg.startsWith(prefix));
  return found ? found.slice(prefix.length) : fallback;
}

async function main(): Promise<void> {
  const label = getArg('label', 'Dev Testing');
  const maxSessions = Number(getArg('sessions', '5'));
  const maxDevices = Number(getArg('devices', '2'));
  const validDays = Number(getArg('days', '14'));

  const plainCode = generateInviteCode();
  const normalized = normalizeInviteCode(plainCode);
  const codeHash = hashInviteCode(normalized);
  const codeHint = normalized.slice(-4);
  const expiresAt = new Date(Date.now() + validDays * 24 * 60 * 60 * 1000).toISOString();

  const { data, error } = await supabase
    .from('invite_codes')
    .insert({
      code_hash: codeHash,
      code_hint: codeHint,
      label,
      max_sessions: maxSessions,
      max_devices: maxDevices,
      expires_at: expiresAt,
      is_active: true,
    })
    .select('id, label, code_hint, max_sessions, max_devices, expires_at')
    .single();

  if (error || !data) {
    console.error('❌ Gagal membuat kode undangan:', error?.message ?? 'Unknown error');
    process.exit(1);
  }

  console.log('\n✅ Kode undangan berhasil dibuat!');
  console.log('--------------------------------------------------');
  console.log(`🔑 Kode Undangan : ${plainCode}`);
  console.log(`🏷️  Label         : ${data.label}`);
  console.log(`📊 Kuota Sesi    : ${data.max_sessions} sesi`);
  console.log(`📱 Maks Perangkat: ${data.max_devices} perangkat`);
  console.log(`⏳ Berlaku s/d   : ${data.expires_at}`);
  console.log('--------------------------------------------------');
  console.log('⚠️  Simpan kode di atas sekarang — hanya ditampilkan sekali.\n');
}

main().catch((err) => {
  console.error('❌ Error tak terduga:', err);
  process.exit(1);
});
