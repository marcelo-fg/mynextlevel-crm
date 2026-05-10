"use client";

import { useRef, useEffect, useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Eraser, Check, PenLine } from "lucide-react";

interface SignaturePadProps {
  onSign: (dataUrl: string) => void;
  onCancel: () => void;
  title?: string;
  subtitle?: string;
}

export function SignaturePad({ onSign, onCancel, title, subtitle }: SignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [drawing, setDrawing] = useState(false);
  const [isEmpty, setIsEmpty] = useState(true);
  const lastPos = useRef<{ x: number; y: number } | null>(null);

  const initCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0) return; // Not visible yet

    // Retain previous drawings if any
    const tempCanvas = document.createElement("canvas");
    const tempCtx = tempCanvas.getContext("2d");
    if (canvas.width > 0 && canvas.height > 0) {
      tempCanvas.width = canvas.width;
      tempCanvas.height = canvas.height;
      tempCtx?.drawImage(canvas, 0, 0);
    }

    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);
    ctx.strokeStyle = "#1a1a1a";
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (tempCanvas.width > 0) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(tempCanvas, 0, 0);
      ctx.restore();
    }
  }, []);

  // Init canvas
  useEffect(() => {
    const timeout = setTimeout(initCanvas, 100);
    const timeout2 = setTimeout(initCanvas, 400);
    
    // Force smartphone landscape orientation if supported
    if (typeof screen !== "undefined" && screen.orientation && "lock" in screen.orientation) {
      try {
        // Some TS environments don't have the lock method fully typed
        (screen.orientation as any).lock("landscape").catch((err: Error) => {
          console.log("Impossible de bloquer l'orientation :", err.message);
        });
      } catch (e) {
        console.log("screen.orientation.lock not fully supported");
      }
    }

    return () => { 
      clearTimeout(timeout); 
      clearTimeout(timeout2); 
      
      if (typeof screen !== "undefined" && screen.orientation && "unlock" in screen.orientation) {
        try {
          screen.orientation.unlock();
        } catch (e) {
          // ignore
        }
      }
    };
  }, [initCanvas]);

  const getPos = (e: React.MouseEvent | React.TouchEvent, canvas: HTMLCanvasElement) => {
    const rect = canvas.getBoundingClientRect();
    if ("touches" in e) {
      return {
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top,
      };
    }
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const startDraw = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (canvas.width === 0) initCanvas();
    e.preventDefault();
    setDrawing(true);
    setIsEmpty(false);
    lastPos.current = getPos(e, canvas);
  }, [initCanvas]);

  const draw = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    if (!drawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    e.preventDefault();

    const ctx = canvas.getContext("2d");
    if (!ctx || !lastPos.current) return;

    const pos = getPos(e, canvas);
    ctx.beginPath();
    ctx.moveTo(lastPos.current.x, lastPos.current.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
    lastPos.current = pos;
  }, [drawing]);

  const stopDraw = useCallback(() => {
    setDrawing(false);
    lastPos.current = null;
  }, []);

  const clear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
    setIsEmpty(true);
  };

  const validate = () => {
    const canvas = canvasRef.current;
    if (!canvas || isEmpty) return;
    onSign(canvas.toDataURL("image/png"));
  };

  return (
    <div className="flex flex-col gap-4 p-6">
      <div className="flex items-center gap-2 mb-1 mt-2">
        <PenLine className="h-5 w-5 text-blue-600" />
        <h3 className="font-semibold text-gray-900">{title || "Signature"}</h3>
      </div>
      <p className="text-sm text-gray-500 -mt-2">
        {subtitle || "Signez dans le cadre ci-dessous (souris ou doigt)"}
      </p>

      {/* Zone de signature */}
      <div className="relative rounded-xl border-2 border-dashed border-gray-300 bg-gray-50 overflow-hidden"
           style={{ height: 220 }}>
        <canvas
          ref={canvasRef}
          className="w-full h-full touch-none cursor-crosshair"
          onMouseDown={startDraw}
          onMouseMove={draw}
          onMouseUp={stopDraw}
          onMouseLeave={stopDraw}
          onTouchStart={startDraw}
          onTouchMove={draw}
          onTouchEnd={stopDraw}
        />
        {isEmpty && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <p className="text-gray-300 text-sm select-none">Signer ici…</p>
          </div>
        )}
        {/* Ligne de signature */}
        <div className="absolute bottom-10 left-8 right-8 border-b border-gray-300" />
        <p className="absolute bottom-3 left-8 text-xs text-gray-300 select-none">Signature</p>
      </div>

      <div className="flex justify-between items-center">
        <div className="flex gap-2">
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
            Annuler
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={clear} disabled={isEmpty}>
            <Eraser className="h-4 w-4" />
            Effacer
          </Button>
        </div>
        <Button
          type="button"
          size="sm"
          onClick={validate}
          disabled={isEmpty}
        >
          <Check className="h-4 w-4" />
          Valider la signature
        </Button>
      </div>
    </div>
  );
}
