"use client";

import * as React from "react";
import { RotateCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export interface CropResult { file: File; dataUrl: string; }
interface ImageCropDialogProps { open: boolean; file: File | null; onCancel: () => void; onConfirm: (result: CropResult) => void; }

const PREVIEW = 280;
const OUTPUT = 512;

export function ImageCropDialog({ open, file, onCancel, onConfirm }: ImageCropDialogProps): React.ReactElement {
  const [source, setSource] = React.useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = React.useState(1);
  const [rotation, setRotation] = React.useState(0);
  const [offset, setOffset] = React.useState({ x: 0, y: 0 });
  const [drag, setDrag] = React.useState<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const pointers = React.useRef(new Map<number, { x: number; y: number }>());
  const pinch = React.useRef<{ distance: number; zoom: number } | null>(null);

  React.useEffect(() => {
    if (!open || !file) return;
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => { setSource(image); setZoom(1); setRotation(0); setOffset({ x: 0, y: 0 }); };
    image.src = url;
    return () => { URL.revokeObjectURL(url); setSource(null); };
  }, [open, file]);

  const geometry = React.useMemo(() => {
    if (!source) return { scale: 1, width: PREVIEW, height: PREVIEW, boundWidth: PREVIEW, boundHeight: PREVIEW };
    const radians = rotation * Math.PI / 180;
    const cos = Math.abs(Math.cos(radians));
    const sin = Math.abs(Math.sin(radians));
    const rawWidth = source.naturalWidth * cos + source.naturalHeight * sin;
    const rawHeight = source.naturalWidth * sin + source.naturalHeight * cos;
    const scale = Math.max(PREVIEW / rawWidth, PREVIEW / rawHeight) * zoom;
    return { scale, width: source.naturalWidth * scale, height: source.naturalHeight * scale, boundWidth: rawWidth * scale, boundHeight: rawHeight * scale };
  }, [source, rotation, zoom]);
  const clamp = React.useCallback((value: { x: number; y: number }) => ({
    x: Math.max(-(geometry.boundWidth - PREVIEW) / 2, Math.min((geometry.boundWidth - PREVIEW) / 2, value.x)),
    y: Math.max(-(geometry.boundHeight - PREVIEW) / 2, Math.min((geometry.boundHeight - PREVIEW) / 2, value.y)),
  }), [geometry]);
  const boundedOffset = clamp(offset);

  const draw = React.useCallback((canvas: HTMLCanvasElement, size: number) => {
    if (!source) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const ratio = size / PREVIEW;
    canvas.width = size; canvas.height = size;
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, size, size);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    ctx.translate(size / 2 + boundedOffset.x * ratio, size / 2 + boundedOffset.y * ratio);
    ctx.rotate(rotation * Math.PI / 180);
    ctx.drawImage(source, -geometry.width * ratio / 2, -geometry.height * ratio / 2, geometry.width * ratio, geometry.height * ratio);
  }, [boundedOffset, geometry, rotation, source]);
  React.useEffect(() => { if (canvasRef.current) draw(canvasRef.current, PREVIEW); }, [draw]);

  function setZoomBounded(value: number): void { setZoom(Math.max(1, Math.min(3, value))); }
  function pointerDown(event: React.PointerEvent<HTMLCanvasElement>): void {
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 2) { const [a, b] = [...pointers.current.values()]; pinch.current = { distance: Math.hypot(a.x - b.x, a.y - b.y), zoom }; setDrag(null); return; }
    setDrag({ x: event.clientX, y: event.clientY, ox: boundedOffset.x, oy: boundedOffset.y });
  }
  function pointerMove(event: React.PointerEvent<HTMLCanvasElement>): void {
    if (pointers.current.has(event.pointerId)) pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pinch.current && pointers.current.size === 2) { const [a, b] = [...pointers.current.values()]; setZoomBounded(pinch.current.zoom * Math.hypot(a.x - b.x, a.y - b.y) / pinch.current.distance); return; }
    if (drag) setOffset(clamp({ x: drag.ox + event.clientX - drag.x, y: drag.oy + event.clientY - drag.y }));
  }
  function pointerUp(event: React.PointerEvent<HTMLCanvasElement>): void { pointers.current.delete(event.pointerId); if (pointers.current.size < 2) pinch.current = null; setDrag(null); }
  function confirm(): void {
    if (!source) return;
    const canvas = document.createElement("canvas"); draw(canvas, OUTPUT);
    canvas.toBlob((blob) => { if (!blob) return; const name = file?.name.replace(/\.[^.]+$/, "") || "foto"; onConfirm({ file: new File([blob], `${name}.jpg`, { type: "image/jpeg" }), dataUrl: canvas.toDataURL("image/jpeg", 0.92) }); }, "image/jpeg", 0.92);
  }
  if (!open) return <React.Fragment />;
  return <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4"><div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto bg-white p-5 shadow-2xl sm:border-2 sm:border-[#1784cb]">
    <header className="flex items-center justify-between border-b border-[#cfe4f5] pb-4"><div><p className="sensory-label text-[#1784cb]">ATUR FOTO</p><h2 className="mt-1 text-xl font-black">POTONG FOTO</h2></div><button onClick={onCancel} className="sensory-button-outline p-2"><X className="size-4" /></button></header>
    <p className="mt-4 text-sm text-slate-500">Geser gambar untuk menentukan area potong. Gunakan slider, roda mouse, atau cubit dua jari untuk zoom.</p>
    <div className="mt-3 flex justify-center"><canvas ref={canvasRef} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp} onWheel={(e) => { e.preventDefault(); setZoomBounded(zoom * (e.deltaY < 0 ? 1.1 : .9)); }} className="cursor-move touch-none bg-slate-950 ring-2 ring-[#1784cb]" width={PREVIEW} height={PREVIEW} /></div>
    <div className="mt-4 flex items-center gap-3"><button type="button" onClick={() => setZoomBounded(zoom - .1)} className="sensory-button-outline size-9 px-0">-</button><input aria-label="Zoom foto" type="range" min="1" max="3" step="0.01" value={zoom} onChange={(e) => setZoomBounded(Number(e.target.value))} className="flex-1 accent-[#1784cb]" /><button type="button" onClick={() => setZoomBounded(zoom + .1)} className="sensory-button-outline size-9 px-0">+</button><button type="button" onClick={() => setRotation((value) => (value + 90) % 360)} className="sensory-button-outline px-2 py-1.5"><RotateCw className="size-3.5" /> ROTASI</button></div>
    <div className="mt-4 grid grid-cols-2 gap-2"><Button variant="outline" onClick={onCancel}>BATAL</Button><Button onClick={confirm} disabled={!source}>GUNAKAN FOTO</Button></div>
  </div></div>;
}
