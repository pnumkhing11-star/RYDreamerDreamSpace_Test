import React, { useState } from 'react';
import { HelpCircle, X } from 'lucide-react';
import { HELP_TIPS_TH } from '../i18n/translations';

interface HelpTooltipProps {
  tipKey: keyof typeof HELP_TIPS_TH;
  label?: string;
}

export const HelpTooltip: React.FC<HelpTooltipProps> = ({ tipKey, label }) => {
  const [open, setOpen] = useState(false);
  const tip = HELP_TIPS_TH[tipKey];
  if (!tip) return null;

  return (
    <span className="relative inline-flex items-center">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        aria-label={label || `คำอธิบาย: ${tip.title}`}
        title={tip.title}
        className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-stone-400/70 bg-stone-100 text-stone-700 hover:bg-amber-100 hover:text-amber-900 cursor-pointer"
      >
        <HelpCircle className="h-3.5 w-3.5" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={tip.title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-stone-300 bg-[#faf6ee] p-5 text-stone-900 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <h4 className="text-base font-semibold text-stone-900">{tip.title}</h4>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="ปิดคำอธิบาย"
                className="rounded-md p-1 text-stone-600 hover:bg-stone-200 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <dl className="mt-3 space-y-2 text-sm text-stone-700">
              <div>
                <dt className="font-semibold text-stone-900">ทำหน้าที่อะไร:</dt>
                <dd>{tip.meaning}</dd>
              </div>
              <div>
                <dt className="font-semibold text-stone-900">จำเป็นต้องตั้งค่าไหม:</dt>
                <dd>{tip.required}</dd>
              </div>
              <div>
                <dt className="font-semibold text-stone-900">ผลกระทบเมื่อเปลี่ยน:</dt>
                <dd>{tip.impact}</dd>
              </div>
              <div>
                <dt className="font-semibold text-stone-900">ค่าเริ่มต้นที่แนะนำ:</dt>
                <dd>{tip.defaultNote}</dd>
              </div>
            </dl>
          </div>
        </div>
      )}
    </span>
  );
};
