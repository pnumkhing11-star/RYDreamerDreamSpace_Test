import React, { useEffect, useState } from 'react';
import { Camera, Check, Minus, Plus, RotateCcw, X } from 'lucide-react';
import type { WorldCanvasHandle } from './WorldCanvas';

export const PHOTO_LIMIT = 12;
const MAX_PHOTO_WIDTH = 1280;

type Frame = 'none' | 'polaroid' | 'storybook';

const FRAMES: Array<[Frame, string]> = [
  ['none', 'ไม่มีกรอบ'],
  ['polaroid', 'โพลารอยด์'],
  ['storybook', 'กรอบนิทาน'],
];

/** Copies the live canvas into a smaller JPEG so the album stays within the save size limit. */
function composePhoto(source: HTMLCanvasElement, frame: Frame, caption: string): string | null {
  const scale = Math.min(1, MAX_PHOTO_WIDTH / source.width);
  const w = Math.round(source.width * scale);
  const h = Math.round(source.height * scale);
  const border = frame === 'polaroid' ? Math.round(w * 0.03) : 0;
  const footer = frame === 'polaroid' ? Math.max(48, Math.round(w * 0.08)) : 0;

  const output = document.createElement('canvas');
  output.width = w + border * 2;
  output.height = h + border * 2 + footer;
  const ctx = output.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#fbf8f0';
  ctx.fillRect(0, 0, output.width, output.height);
  ctx.drawImage(source, border, border, w, h);

  if (frame === 'polaroid' && caption) {
    ctx.fillStyle = '#292524';
    ctx.font = `600 ${Math.round(footer * 0.34)}px "Noto Sans Thai", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(caption, output.width / 2, h + border + (footer + border) / 2, w);
  }
  if (frame === 'storybook') {
    const unit = Math.max(6, Math.round(w * 0.012));
    ctx.lineWidth = unit;
    ctx.strokeStyle = '#5c3d2e';
    ctx.strokeRect(unit / 2, unit / 2, w - unit, h - unit);
    ctx.lineWidth = Math.max(2, unit / 3);
    ctx.strokeStyle = '#d4af37';
    ctx.strokeRect(unit * 1.5, unit * 1.5, w - unit * 3, h - unit * 3);
  }
  return output.toDataURL('image/jpeg', 0.82);
}

interface PhotoModeProps {
  canvasRef: React.RefObject<WorldCanvasHandle | null>;
  photoCount: number;
  hideLabels: boolean;
  onHideLabelsChange: (hide: boolean) => void;
  /** Resolves to an error message, or null when the photo was saved. */
  onSave: (dataUrl: string, caption: string) => Promise<string | null>;
  onExit: () => void;
}

const buttonClass =
  'inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-2 font-medium hover:bg-stone-100 cursor-pointer';

export const PhotoMode: React.FC<PhotoModeProps> = ({
  canvasRef,
  photoCount,
  hideLabels,
  onHideLabelsChange,
  onSave,
  onExit,
}) => {
  const [caption, setCaption] = useState('มุมสงบบนหมู่เกาะลอยฟ้า');
  const [frame, setFrame] = useState<Frame>('none');
  const [grid, setGrid] = useState(true);
  const [preview, setPreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const albumFull = photoCount >= PHOTO_LIMIT;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (preview) setPreview(null);
      else onExit();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [preview, onExit]);

  const shoot = () => {
    const source = canvasRef.current?.getCanvas();
    const photo = source ? composePhoto(source, frame, caption.trim()) : null;
    if (photo) {
      setMessage('');
      setPreview(photo);
    } else {
      setMessage('ถ่ายภาพไม่สำเร็จ กรุณาลองอีกครั้ง');
    }
  };

  const confirm = async () => {
    if (!preview) return;
    setSaving(true);
    const error = await onSave(preview, caption.trim() || 'ไม่มีคำบรรยาย');
    setSaving(false);
    if (error) {
      setMessage(`ยังไม่ได้บันทึกรูป: ${error}`);
      return;
    }
    setPreview(null);
    setMessage('บันทึกลงอัลบั้มแล้ว');
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between p-3 text-xs text-stone-900">
      {grid && !preview && (
        <div aria-hidden="true" className="absolute inset-0">
          {['33.333%', '66.666%'].map((at) => (
            <React.Fragment key={at}>
              <div className="absolute top-0 bottom-0 w-px bg-white/45" style={{ left: at }} />
              <div className="absolute left-0 right-0 h-px bg-white/45" style={{ top: at }} />
            </React.Fragment>
          ))}
        </div>
      )}

      <div className="pointer-events-auto relative flex items-start justify-between gap-2">
        <span className="rounded-lg bg-stone-900/85 px-3 py-2 text-white">
          โหมดถ่ายภาพ · ลากเพื่อจัดมุม · อัลบั้ม {photoCount}/{PHOTO_LIMIT}
        </span>
        <button type="button" onClick={onExit} className={buttonClass}>
          <X className="h-3.5 w-3.5" /> ออก
        </button>
      </div>

      {preview ? (
        <div className="pointer-events-auto absolute inset-0 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-label="ตัวอย่างภาพถ่าย">
          <div className="flex max-h-full w-full max-w-3xl flex-col gap-3 rounded-xl bg-[#faf6ee] p-4 shadow-2xl">
            <img src={preview} alt={caption} className="min-h-0 flex-1 object-contain" />
            {albumFull && (
              <p className="rounded-lg bg-amber-100 px-3 py-2 text-amber-950">
                อัลบั้มเต็มแล้ว ถ้าบันทึกรูปนี้ รูปที่เก่าที่สุดจะถูกลบออก
              </p>
            )}
            {message && <p role="alert" className="text-rose-800">{message}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPreview(null)} className={buttonClass}>
                <RotateCcw className="h-3.5 w-3.5" /> ถ่ายใหม่
              </button>
              <button
                type="button"
                onClick={confirm}
                disabled={saving}
                className="inline-flex items-center gap-1 rounded-lg bg-stone-900 px-4 py-2 font-semibold text-white disabled:opacity-60 cursor-pointer"
              >
                <Check className="h-3.5 w-3.5" />
                {saving ? 'กำลังบันทึก…' : albumFull ? 'บันทึกและลบรูปเก่าสุด' : 'บันทึกลงอัลบั้ม'}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="pointer-events-auto relative mx-auto flex w-full max-w-3xl flex-col gap-2 rounded-xl border border-stone-400/80 bg-[#faf6ee]/95 p-3 shadow-lg">
          {message && <p role="status">{message}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" aria-label="ซูมออก" onClick={() => canvasRef.current?.zoomBy(0.85)} className={buttonClass}>
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button type="button" aria-label="ซูมเข้า" onClick={() => canvasRef.current?.zoomBy(1.18)} className={buttonClass}>
              <Plus className="h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={() => canvasRef.current?.focusAvatar()} className={buttonClass}>
              หาอวาตาร์
            </button>
            <select
              aria-label="กรอบรูป"
              value={frame}
              onChange={(e) => setFrame(e.target.value as Frame)}
              className="rounded-lg border border-stone-300 bg-white px-2 py-2"
            >
              {FRAMES.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
            <label className="flex items-center gap-1 cursor-pointer">
              <input type="checkbox" checked={grid} onChange={(e) => setGrid(e.target.checked)} /> เส้นช่วยจัดภาพ
            </label>
            <label className="flex items-center gap-1 cursor-pointer">
              <input type="checkbox" checked={hideLabels} onChange={(e) => onHideLabelsChange(e.target.checked)} /> ซ่อนป้ายชื่อ
            </label>
          </div>
          <div className="flex gap-2">
            <input
              aria-label="คำบรรยายภาพ"
              value={caption}
              maxLength={80}
              onChange={(e) => setCaption(e.target.value)}
              className="min-w-0 flex-1 rounded-lg border border-stone-300 bg-white px-3 py-2"
            />
            <button
              type="button"
              onClick={shoot}
              className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-4 py-2 font-semibold text-white whitespace-nowrap cursor-pointer"
            >
              <Camera className="h-4 w-4 text-amber-400" /> ถ่ายภาพ
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
