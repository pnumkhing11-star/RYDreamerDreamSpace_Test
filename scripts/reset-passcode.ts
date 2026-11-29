/**
 * Forgot-passcode recovery. Running this requires access to the server's files, which is the
 * proof of ownership. It backs up the database first and removes only the passcode hash.
 *
 *   npm run reset-passcode -- --confirm
 */
import path from 'node:path';
import 'dotenv/config';
import { getDataDirs, getDb, writeAuditLog } from '../server/db';

if (!process.argv.includes('--confirm')) {
  console.log('คำสั่งนี้จะล้างรหัสผ่านผู้ดูแล (ข้อมูลอื่นไม่ถูกลบ และจะสำรองฐานข้อมูลก่อน)');
  console.log('หากต้องการดำเนินการ: npm run reset-passcode -- --confirm');
  process.exit(1);
}

const db = getDb();
const { BACKUP_DIR } = getDataDirs();
const backupPath = path.join(BACKUP_DIR, `pre-passcode-reset-${Date.now()}.db`);
db.prepare('VACUUM INTO ?').run(backupPath);
const result = db.prepare("DELETE FROM system_meta WHERE key = 'admin_passcode_hash'").run();
writeAuditLog(db, 'user', 'reset_admin_passcode', 'Restricted', 'ok', 'ล้างรหัสผ่านผ่านสคริปต์บนเครื่องเซิร์ฟเวอร์');
console.log(`สำรองฐานข้อมูลไว้ที่: ${backupPath}`);
console.log(result.changes ? 'ล้างรหัสผ่านแล้ว ให้ปิดและเปิดเซิร์ฟเวอร์ใหม่ แล้วตั้งรหัสใหม่ในหน้าแอปทันที' : 'ยังไม่เคยตั้งรหัสผ่านในฐานข้อมูลนี้');
if ((process.env.AGENCY_ADMIN_PASSCODE || '').trim()) {
  console.log('หมายเหตุ: ยังมี AGENCY_ADMIN_PASSCODE ตั้งอยู่ ระบบจะใช้รหัสนั้นต่อไป');
}
