'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Camera, CameraOff, QrCode, Search } from 'lucide-react';
import { resolveQrTarget } from '@/lib/qr/resolve-qr';
import { Button, Input, Label, Modal } from '@/components/ui/primitives';

interface DetectedBarcode {
  rawValue?: string;
}

interface NativeBarcodeDetector {
  detect(source: HTMLVideoElement): Promise<DetectedBarcode[]>;
}

interface NativeBarcodeDetectorCtor {
  new (options?: { formats?: string[] }): NativeBarcodeDetector;
}

function getBarcodeDetectorCtor(): NativeBarcodeDetectorCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as Window & { BarcodeDetector?: NativeBarcodeDetectorCtor };
  return typeof win.BarcodeDetector === 'function' ? win.BarcodeDetector : null;
}

export function QrScannerModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [manualInput, setManualInput] = useState('');
  const [cameraState, setCameraState] = useState<
    'idle' | 'starting' | 'active' | 'unsupported' | 'error'
  >('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const navigateWithRaw = useCallback(
    (raw: string): boolean => {
      const target = resolveQrTarget(raw);
      if (!target) {
        setErrorMsg(
          'Geçerli bir LayerCost QR kodu bulunamadı (ör. LC-PART-ORG-01 veya LC-PLA-KOMUR-01).',
        );
        return false;
      }
      stopCamera();
      setManualInput('');
      setErrorMsg(null);
      onClose();
      router.push(target.href);
      return true;
    },
    [onClose, router, stopCamera],
  );

  useEffect(() => {
    if (!open) {
      stopCamera();
      setCameraState('idle');
      setErrorMsg(null);
      return;
    }

    const DetectorCtor = getBarcodeDetectorCtor();
    if (!DetectorCtor || !navigator.mediaDevices?.getUserMedia) {
      setCameraState('unsupported');
      return;
    }

    let cancelled = false;
    let rafId = 0;
    let lastScan = 0;

    const start = async () => {
      setCameraState('starting');
      setErrorMsg(null);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (cancelled) {
          for (const t of stream.getTracks()) t.stop();
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();
        setCameraState('active');

        const detector = new DetectorCtor({ formats: ['qr_code'] });

        const tick = async (ts: number) => {
          if (cancelled) return;
          if (ts - lastScan >= 180 && video.readyState >= 2) {
            lastScan = ts;
            try {
              const codes = await detector.detect(video);
              const firstVal = codes.find((c) => Boolean(c.rawValue))?.rawValue;
              if (firstVal && navigateWithRaw(firstVal)) {
                return;
              }
            } catch {
              // Tek kare okuma hatasını yoksay, sonraki karede tekrar dene
            }
          }
          rafId = window.requestAnimationFrame(tick);
        };

        rafId = window.requestAnimationFrame(tick);
      } catch {
        if (!cancelled) {
          setCameraState('error');
          setErrorMsg(
            'Kamera erişimi alınamadı. Tarayıcı iznini kontrol edebilir veya aşağıdan kodu elle/barkod okuyucu ile girebilirsiniz.',
          );
        }
      }
    };

    void start();

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      stopCamera();
    };
  }, [open, navigateWithRaw, stopCamera]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    navigateWithRaw(manualInput);
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        stopCamera();
        onClose();
      }}
      title="QR Kod Tarayıcı (Parça & Makara)"
      description="Parça veya makara üzerindeki QR etiketi kameraya gösterin ya da USB okuyucu/klavye ile kodu girin."
    >
      <div className="space-y-4">
        <div className="relative overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
          {cameraState === 'active' || cameraState === 'starting' ? (
            <div className="relative aspect-video w-full">
              <video ref={videoRef} muted playsInline className="h-full w-full object-cover" />
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="h-44 w-44 rounded-2xl border-2 border-amber-400/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
              </div>
              <div className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-zinc-950/80 px-3 py-1 text-[11px] text-amber-300">
                <Camera className="mr-1 inline h-3 w-3" />
                {cameraState === 'starting' ? 'Kamera başlatılıyor...' : 'QR kod taranıyor...'}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center gap-2 px-4 py-8 text-center">
              <CameraOff className="h-8 w-8 text-zinc-500" />
              <p className="text-xs font-medium text-zinc-300">
                {cameraState === 'unsupported'
                  ? 'Bu tarayıcı yerel BarcodeDetector kamera taramasını desteklemiyor.'
                  : 'Canlı kamera şu anda kullanılamıyor.'}
              </p>
              <p className="max-w-sm text-[11px] text-zinc-500">
                Chrome/Edge/Android cihazlarda canlı tarama otomatik açılır. Masaüstünde USB QR
                okuyucu veya manuel kod girişini kullanabilirsiniz.
              </p>
            </div>
          )}
        </div>

        {errorMsg ? (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
            {errorMsg}
          </div>
        ) : null}

        <form onSubmit={handleManualSubmit} className="space-y-2">
          <Label htmlFor="qr-manual-input">QR Kodu veya URL ile Hızlı Git</Label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <QrCode className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-zinc-500" />
              <Input
                id="qr-manual-input"
                value={manualInput}
                onChange={(e) => {
                  setManualInput(e.target.value);
                  if (errorMsg) setErrorMsg(null);
                }}
                placeholder="ör. LC-PART-ORG-01 veya LC-PLA-KOMUR-01"
                className="pl-9 font-mono text-xs"
                autoFocus
              />
            </div>
            <Button type="submit">
              <Search className="h-4 w-4" />
              Aç
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
