import { useEffect, useRef, useState } from 'react';
import { Camera, RefreshCw, X } from 'lucide-react';

interface CameraModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCapture: (dataUrl: string, mimeType: string) => void;
  onFallbackToNativeCamera: () => void;
}

export function CameraModal({
  isOpen,
  onClose,
  onCapture,
  onFallbackToNativeCamera,
}: CameraModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [isReady, setIsReady] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    let cancelled = false;
    setIsReady(false);
    setErrorMessage(null);

    async function startCamera() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        onClose();
        onFallbackToNativeCamera();
        return;
      }

      try {
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((track) => track.stop());
          streamRef.current = null;
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: facingMode },
            width: { ideal: 1600 },
            height: { ideal: 1200 },
          },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setIsReady(true);
        }
      } catch {
        if (!cancelled) {
          setErrorMessage(
            'Camera access is unavailable or blocked. You can still use your device camera picker or upload an image.'
          );
        }
      }
    }

    startCamera();

    return () => {
      cancelled = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
    };
  }, [isOpen, facingMode, onClose, onFallbackToNativeCamera]);

  if (!isOpen) {
    return null;
  }

  function handleSnapPhoto() {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      return;
    }

    const maxDim = 1600;
    let width = video.videoWidth;
    let height = video.videoHeight;

    if (width > maxDim || height > maxDim) {
      if (width >= height) {
        height = Math.round((height * maxDim) / width);
        width = maxDim;
      } else {
        width = Math.round((width * maxDim) / height);
        height = maxDim;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }

    ctx.drawImage(video, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    onCapture(dataUrl, 'image/jpeg');
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Take a leaf photo"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl border border-[#DCE8DF]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E4EFE6]">
          <h2 className="font-display text-lg font-semibold text-[#132A1E]">
            Take a Photo
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-[#476252] hover:bg-[#F1F7F2] hover:text-[#132A1E] transition-colors cursor-pointer"
            aria-label="Close camera"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="relative aspect-[4/3] w-full bg-[#0F1F16] flex items-center justify-center overflow-hidden">
          {errorMessage ? (
            <div className="px-6 py-8 text-center text-white space-y-4">
              <p className="text-sm leading-relaxed text-[#E4EFE6]">
                {errorMessage}
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onFallbackToNativeCamera();
                }}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#15803D] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#166534] transition-colors cursor-pointer whitespace-nowrap"
              >
                <Camera className="h-4 w-4" />
                Open Device Camera
              </button>
            </div>
          ) : (
            <>
              <video
                ref={videoRef}
                playsInline
                muted
                className="h-full w-full object-cover"
              />
              {!isReady && (
                <div className="absolute inset-0 flex items-center justify-center bg-[#0F1F16]/80">
                  <p className="text-sm font-medium text-white">
                    Starting camera...
                  </p>
                </div>
              )}
            </>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 px-5 py-4 bg-[#FAFDF9]">
          <button
            type="button"
            onClick={() =>
              setFacingMode((prev) =>
                prev === 'environment' ? 'user' : 'environment'
              )
            }
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-[#CFE0D4] bg-white px-4 py-2 text-sm font-medium text-[#132A1E] hover:bg-[#F1F7F2] transition-colors cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="h-4 w-4" />
            Flip
          </button>

          <button
            type="button"
            disabled={!isReady || Boolean(errorMessage)}
            onClick={handleSnapPhoto}
            className="min-h-[48px] flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#15803D] px-6 py-3 text-base font-semibold text-white hover:bg-[#166534] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
          >
            <Camera className="h-5 w-5" />
            Capture Leaf
          </button>
        </div>
      </div>
    </div>
  );
}
