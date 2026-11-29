import { apiFetch } from '../api';
import React, { useState } from 'react';
import { CheckCircle2, Download, RotateCcw, Save, X } from 'lucide-react';
import type { BootstrapPayload } from '../types/app';

interface BackupModalProps {
  data: BootstrapPayload;
  authToken: string | null;
  onRequireAuth: () => void;
  onRefresh: () => Promise<void>;
  /** Called after a restore so the world (including its clock) is loaded again. */
  onRestored: () => Promise<void>;
  onClose: () => void;
}

export const BackupModal: React.FC<BackupModalProps> = ({
  data,
  authToken,
  onRequireAuth,
  onRefresh,
  onRestored,
  onClose,
}) => {
  const [label, setLabel] = useState('จุดบันทึกประจำวัน');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const authHeaders = (): Record<string, string> => {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (authToken) h.Authorization = `Bearer ${authToken}`;
    return h;
  };

  const handleCreateBackup = async () => {
    if (!authToken) {
      onRequireAuth();
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      const res = await apiFetch('/api/backups/create', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ label }),
      });
      const json = (await res.json()) as { id?: string; verified?: boolean; error?: string };
      if (res.ok) {
        setMessage(`สร้างจุดสำรองข้อมูล ${json.id} และตรวจสอบความถูกต้องเรียบร้อยแล้ว`);
        await onRefresh();
      } else {
        setMessage(json.error || 'สร้างจุดสำรองข้อมูลไม่สำเร็จ');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRestore = async (backupId: string) => {
    if (!authToken) {
      onRequireAuth();
      return;
    }
    if (
      !window.confirm(
        'กู้คืนจุดนี้หรือไม่?\n\nจะเขียนทับเฉพาะสถานะโลก (อวาตาร์ บ้าน สัตว์เลี้ยง รูปถ่าย การตั้งค่า)\nงานเอเจนซี ตัวละคร ภารกิจ และเหรียญจะไม่เปลี่ยน\nระบบจะสร้างจุดกู้คืนของข้อมูลปัจจุบันให้ก่อน'
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      const res = await apiFetch('/api/backups/restore', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ backupId, confirmed: true }),
      });
      if (res.ok) {
        setMessage(`กู้คืนสถานะโลกจาก ${backupId} เรียบร้อยแล้ว (สร้างจุดกู้คืนก่อนหน้าไว้ให้ด้วย)`);
        await onRestored();
      } else {
        const err = (await res.json()) as { error?: string };
        setMessage(err.error || 'กู้คืนไม่สำเร็จ');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleExport = async () => {
    if (!authToken) {
      onRequireAuth();
      return;
    }
    const res = await apiFetch('/api/backups/export', { headers: authHeaders() });
    if (!res.ok) {
      const err = (await res.json()) as { error?: string };
      setMessage(err.error || 'ไม่สามารถส่งออกข้อมูลได้');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'rydreamer-active-save.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-4" role="dialog" aria-modal="true" aria-label="ระบบบันทึกและสำรองข้อมูล">
      <div className="w-full max-w-2xl rounded-xl border border-stone-300 bg-[#faf6ee] p-6 text-stone-900 shadow-2xl">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-stone-600">ระบบเซฟเดียว (One Active World Save) · ตอนนี้ปุ่มกู้คืนจะคืนเฉพาะสถานะโลก</p>
            <h2 className="font-display text-xl font-bold">สำรองข้อมูลและกู้คืน (Save & Disaster Recovery)</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างสำรองข้อมูล"
            className="rounded-lg p-1.5 text-stone-600 hover:bg-stone-200 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            aria-label="ป้ายชื่อจุดสำรองข้อมูล"
            className="flex-1 rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
          />
          <button
            type="button"
            disabled={busy}
            onClick={handleCreateBackup}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-stone-900 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            <span>สร้างจุดสำรองที่ยืนยันแล้ว</span>
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-stone-800 hover:bg-stone-100 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>ส่งออก JSON</span>
          </button>
        </div>

        {message && (
          <p role="status" className="mt-3 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-medium text-emerald-900">
            {message}
          </p>
        )}

        <div className="mt-5 max-h-72 overflow-y-auto divide-y divide-stone-200 rounded-xl border border-stone-300 bg-white">
          {data.backups.length === 0 ? (
            <div className="p-6 text-center text-xs text-stone-600">
              ยังไม่มีจุดสำรองข้อมูลด้วยตนเอง คลิก "สร้างจุดสำรองที่ยืนยันแล้ว" เพื่อเก็บจุดกู้คืนแรก
            </div>
          ) : (
            data.backups.map((b) => (
              <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs">
                <div>
                  <div className="flex items-center gap-1.5 font-semibold text-stone-900">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                    <span>{b.label}</span>
                  </div>
                  <div className="mt-0.5 text-stone-500 tabular-nums">
                    {b.id} · {(b.size_bytes / 1024).toFixed(1)} KB · {b.created_at.slice(0, 19).replace('T', ' ')}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleRestore(b.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-700 px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-50 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>กู้คืนจุดนี้</span>
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
