import React, { useState } from 'react';
import { KeyRound, ShieldCheck, X } from 'lucide-react';

interface AuthModalProps {
  claimed: boolean;
  configuredViaEnv: boolean;
  onSuccess: (token: string) => void;
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  claimed,
  configuredViaEnv,
  onSuccess,
  onClose,
}) => {
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const endpoint = claimed ? '/api/auth/login' : '/api/auth/claim';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setError(data.error || 'ไม่สามารถยืนยันรหัสผ่านได้');
      } else {
        onSuccess(data.token);
      }
    } catch {
      setError('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4" role="dialog" aria-modal="true" aria-label="ยืนยันตัวตนผู้ดูแลเอเจนซี">
      <div className="w-full max-w-md rounded-xl border border-stone-300 bg-[#faf6ee] p-6 text-stone-900 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-amber-700 shrink-0" />
            <h2 className="font-display text-lg font-bold">
              {claimed ? 'ปลดล็อกสิทธิ์เอเจนซีและศูนย์ควบคุม' : 'ตั้งรหัสผ่านผู้ดูแลครั้งแรก'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างยืนยันตัวตน"
            className="rounded-md p-1 text-stone-600 hover:bg-stone-200 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2 text-sm text-stone-700 leading-relaxed">
          {claimed
            ? configuredViaEnv
              ? 'กรอกรหัสผ่านจากสภาพแวดล้อม (AGENCY_ADMIN_PASSCODE) เพื่อเข้าถึงคำสั่งจริงของ AI Agency และการสำรองข้อมูล'
              : 'กรอกรหัสผ่านส่วนตัวของคุณเพื่อเข้าถึงคำสั่งจริงของ AI Agency, ศูนย์ควบคุมหลัก และการสำรองข้อมูล'
            : 'ตั้งรหัสผ่านส่วนตัว (อย่างน้อย 4 ตัวอักษร) เพื่อปกป้องไฟล์จริง คำสั่ง AI Agency และสวิตช์หยุดฉุกเฉิน ระบบจะเก็บรหัสแบบเข้ารหัสทางเดียวบนเซิร์ฟเวอร์'}
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <div>
            <label htmlFor="agency-passcode-input" className="block text-xs font-semibold text-stone-700 mb-1">
              {claimed ? 'รหัสผ่านผู้ดูแล' : 'ตั้งรหัสผ่านใหม่'}
            </label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-500" />
              <input
                id="agency-passcode-input"
                type="password"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="อย่างน้อย 4 ตัวอักษร"
                autoFocus
                className="w-full rounded-lg border border-stone-300 bg-white py-2 pl-9 pr-3 text-sm text-stone-900 focus:border-amber-700 focus:outline-none"
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="rounded-md bg-rose-100 px-3 py-2 text-xs font-medium text-rose-900">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-stone-300 px-4 py-2 text-xs font-medium text-stone-700 hover:bg-stone-200 cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-stone-900 px-4 py-2 text-xs font-semibold text-[#faf6ee] hover:bg-stone-800 disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'กำลังตรวจสอบ...' : claimed ? 'ปลดล็อกระบบ' : 'บันทึกรหัสผ่านและเริ่มใช้งาน'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
