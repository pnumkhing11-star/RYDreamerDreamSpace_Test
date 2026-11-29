import React, { useState } from 'react';
import { Download, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        aria-label="ติดตั้งแอปลงอุปกรณ์ (PWA)"
        className="flex items-center gap-1.5 rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-3.5 h-3.5" />
        <span>ติดตั้งแอป</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          aria-label="วิธีติดตั้งบน iPhone หรือ iPad"
          className="flex items-center gap-1.5 rounded-lg border border-stone-300 bg-[#f7f2e8] px-2.5 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-200 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>ติดตั้ง iOS</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-sm rounded-xl border border-stone-300 bg-[#faf6ee] p-5 text-stone-900 shadow-xl">
              <h3 className="text-base font-semibold">ติดตั้งลงหน้าจอโฮม iPhone / iPad</h3>
              <p className="mt-2 text-sm text-stone-700 leading-relaxed">
                1. แตะปุ่ม <strong>แชร์ (Share)</strong> ใน Safari<br />
                2. เลื่อนลงและเลือก <strong>เพิ่มไปยังหน้าจอโฮม (Add to Home Screen)</strong>
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded-lg bg-stone-800 py-2 text-sm font-medium text-white hover:bg-stone-900 cursor-pointer"
              >
                ปิดคำแนะนำ
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 left-4 z-50 flex items-center gap-2 rounded-lg border border-amber-700 bg-amber-100 px-3 py-1.5 text-xs font-medium text-amber-950 shadow-md"
    >
      <WifiOff className="w-3.5 h-3.5" />
      <span>ออฟไลน์ — ตอนนี้ยังบันทึกการเปลี่ยนแปลงไม่ได้ (ยังไม่มีระบบรอซิงค์)</span>
    </div>
  );
};
