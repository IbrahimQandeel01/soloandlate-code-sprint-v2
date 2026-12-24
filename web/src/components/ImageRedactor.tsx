"use client";

import { useEffect, useRef, useState } from "react";

// Blacks out the identity area (name + university ID) of a plan image in the browser,
// before anything leaves the device. The student sees exactly what will be sent (S4).
export default function ImageRedactor({ file, onReady }: { file: File; onReady: (blob: Blob) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [band, setBand] = useState(19); // % of height covered from the top

  useEffect(() => {
    const url = URL.createObjectURL(file);
    const i = new Image();
    i.onload = () => setImg(i);
    i.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    if (!img || !canvasRef.current) return;
    const c = canvasRef.current;
    const scale = Math.min(1, 1600 / img.width);
    c.width = Math.round(img.width * scale);
    c.height = Math.round(img.height * scale);
    const ctx = c.getContext("2d")!;
    ctx.drawImage(img, 0, 0, c.width, c.height);
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, c.width, Math.round((c.height * band) / 100));
  }, [img, band]);

  return (
    <div className="flex flex-col gap-3">
      <p className="text-muted text-sm">
        غطّينا رأس الورقة (الاسم والرقم الجامعي) باللون الأسود. حرّك المؤشر حتى يختفي اسمك تماماً — <b className="text-ink">هذه الصورة بالضبط هي ما سيصل للذكاء الاصطناعي.</b>
      </p>
      <label className="flex items-center gap-3 text-sm">
        مساحة التغطية
        <input type="range" min={5} max={45} value={band} onChange={(e) => setBand(Number(e.target.value))} className="flex-1 accent-[var(--sr-brand-ink)]" />
        <span className="w-10 text-left">{band}%</span>
      </label>
      <canvas ref={canvasRef} className="w-full max-h-[420px] object-contain rounded-[var(--sr-radius-lg)] bg-white" style={{ boxShadow: "var(--sr-ring)" }} />
      <button
        className="btn self-start"
        disabled={!img}
        onClick={() => canvasRef.current?.toBlob((b) => b && onReady(b), "image/png")}
      >
        أرسل الصورة المغطّاة للقراءة
      </button>
    </div>
  );
}
