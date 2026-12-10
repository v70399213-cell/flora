import { ChangeEvent, DragEvent, useRef, useState } from 'react';
import {
  Camera,
  ImagePlus,
  Leaf,
  Loader2,
  RotateCcw,
  ScanSearch,
  Search,
} from 'lucide-react';
import { CameraModal } from './components/CameraModal';
import { DiagnosisCard } from './components/DiagnosisCard';
import { PlantSearchPanel } from './components/PlantSearchPanel';
import type { LeafDiagnosis } from './types';

const SPECIMEN_HERO_PATH = '/src/assets/images/flora_leaf_specimen_1796903682215.jpg';

function resizeImageFile(file: File): Promise<{ dataUrl: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const rawDataUrl = reader.result as string;
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
      img.onload = () => {
        const maxDim = 1600;
        let width = img.naturalWidth;
        let height = img.naturalHeight;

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
          resolve({ dataUrl: rawDataUrl, mimeType: file.type || 'image/jpeg' });
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        const compressedUrl = canvas.toDataURL('image/jpeg', 0.88);
        resolve({ dataUrl: compressedUrl, mimeType: 'image/jpeg' });
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export default function App() {
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedImage, setSelectedImage] = useState<{
    dataUrl: string;
    mimeType: string;
    label: string;
  } | null>(null);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [diagnosis, setDiagnosis] = useState<LeafDiagnosis | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [specimenImgFailed, setSpecimenImgFailed] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  async function processSelectedFile(file: File, label: string) {
    if (!file.type.startsWith('image/')) {
      setAnalysisError('Please choose a valid image file (JPG, PNG, or WebP).');
      return;
    }

    try {
      setAnalysisError(null);
      setDiagnosis(null);
      const { dataUrl, mimeType } = await resizeImageFile(file);
      setSelectedImage({ dataUrl, mimeType, label });
    } catch (err) {
      setAnalysisError(
        err instanceof Error ? err.message : 'Unable to load the selected photo.'
      );
    }
  }

  function handleFileInputChange(
    e: ChangeEvent<HTMLInputElement>,
    sourceLabel: string
  ) {
    const file = e.target.files?.[0];
    if (file) {
      processSelectedFile(file, sourceLabel);
    }
    e.target.value = '';
  }

  function handleCameraCapture(dataUrl: string, mimeType: string) {
    setAnalysisError(null);
    setDiagnosis(null);
    setSelectedImage({ dataUrl, mimeType, label: 'Camera capture' });
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processSelectedFile(file, file.name);
    }
  }

  async function handleAnalyzeLeaf() {
    if (!selectedImage) {
      setAnalysisError('Please take a photo or upload a leaf image first.');
      return;
    }

    setIsAnalyzing(true);
    setAnalysisError(null);

    try {
      const response = await fetch('/api/analyze-leaf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: selectedImage.dataUrl,
          mimeType: selectedImage.mimeType,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Leaf analysis failed.');
      }

      setDiagnosis(data as LeafDiagnosis);
    } catch (err) {
      setAnalysisError(
        err instanceof Error
          ? err.message
          : 'Unable to analyze the leaf right now. Please try again.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  }

  function handleScanAnotherLeaf() {
    setSelectedImage(null);
    setDiagnosis(null);
    setAnalysisError(null);
    setIsAnalyzing(false);
  }

  function handleFocusSearch() {
    const el = document.getElementById('plant-search');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    setTimeout(() => {
      searchInputRef.current?.focus();
    }, 250);
  }

  return (
    <div className="min-h-dvh flex flex-col bg-[#F8FBF8] text-[#132A1E]">
      {/* Compact Top Navigation (3-zone contract, <=56px height) */}
      <header className="sticky top-0 z-30 h-14 border-b border-[#DCE8DF] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
          <a
            href="#top"
            className="font-display text-2xl font-bold tracking-tight text-[#132A1E] whitespace-nowrap shrink-0"
          >
            flora
          </a>

          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#476252]"
          >
            <a
              href="#leaf-scanner"
              className="hover:text-[#132A1E] transition-colors whitespace-nowrap shrink-0"
            >
              Leaf Scanner
            </a>
            <a
              href="#diagnosis-card"
              className="hover:text-[#132A1E] transition-colors whitespace-nowrap shrink-0"
            >
              Diagnosis
            </a>
            <a
              href="#plant-search"
              className="hover:text-[#132A1E] transition-colors whitespace-nowrap shrink-0"
            >
              Plant Search
            </a>
          </nav>

          <button
            type="button"
            onClick={handleFocusSearch}
            className="min-h-[40px] inline-flex items-center gap-2 rounded-xl border border-[#CFE0D4] bg-[#FAFDF9] px-3.5 py-2 text-sm font-medium text-[#132A1E] hover:bg-[#EEF6F0] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Search className="h-4 w-4 text-[#15803D]" />
            <span>Ask Flora</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main
        id="top"
        className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-10"
      >
        {/* Intro Heading */}
        <div className="mb-6 sm:mb-8 max-w-2xl">
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#132A1E] leading-tight">
            Identify plants and diagnose leaf health
          </h1>
          <p className="mt-2 text-base sm:text-lg text-[#476252]">
            Capture or upload a clear photo of any leaf for instant species identification and care guidance.
          </p>
        </div>

        {/* Responsive 2-Column Botanical Studio Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Left / Primary Column: Scanner + Diagnosis Card */}
          <div id="leaf-scanner" className="lg:col-span-7 space-y-6">
            <section
              aria-label="Leaf photo scanner"
              className="rounded-3xl border border-[#DCE8DF] bg-white shadow-sm overflow-hidden"
            >
              {/* Upper-Left "Take a Photo" & Upper-Right "Upload Leaf Image" */}
              <div className="flex items-center justify-between gap-2 sm:gap-4 px-3.5 py-3.5 sm:px-6 sm:py-4 border-b border-[#E4EFE6] bg-[#FAFDF9]">
                <button
                  type="button"
                  onClick={() => setIsCameraOpen(true)}
                  className="min-h-[46px] inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-2xl bg-[#15803D] px-3.5 sm:px-5 py-2.5 text-sm sm:text-base font-semibold text-white hover:bg-[#166534] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap shrink-0 shadow-sm"
                >
                  <Camera className="h-4 w-4 sm:h-5 sm:w-5 shrink-0" />
                  <span>Take a Photo</span>
                </button>

                <button
                  type="button"
                  onClick={() => uploadInputRef.current?.click()}
                  className="min-h-[46px] inline-flex items-center justify-center gap-1.5 sm:gap-2 rounded-2xl border border-[#CFE0D4] bg-white px-3.5 sm:px-5 py-2.5 text-sm sm:text-base font-semibold text-[#132A1E] hover:bg-[#EEF6F0] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap shrink-0"
                >
                  <ImagePlus className="h-4 w-4 sm:h-5 sm:w-5 shrink-0 text-[#15803D]" />
                  <span>Upload Leaf Image</span>
                </button>
              </div>

              {/* Hidden File Inputs */}
              <input
                ref={uploadInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => handleFileInputChange(e, 'Uploaded leaf image')}
                className="sr-only"
                aria-label="Upload leaf image from photo library"
              />
              <input
                ref={nativeCameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => handleFileInputChange(e, 'Camera photo')}
                className="sr-only"
                aria-label="Take a photo with device camera"
              />

              {/* Leaf Preview Stage */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`relative w-full transition-colors ${
                  isDragging ? 'bg-[#E9F5EC]' : 'bg-[#F3F8F4]'
                }`}
              >
                {selectedImage ? (
                  <div className="relative flex items-center justify-center p-3 sm:p-5">
                    <img
                      src={selectedImage.dataUrl}
                      alt="Selected leaf preview for analysis"
                      referrerPolicy="no-referrer"
                      className="max-h-[420px] w-full rounded-2xl object-contain bg-white border border-[#DCE8DF]"
                    />
                  </div>
                ) : (
                  <div className="relative aspect-[4/3] w-full overflow-hidden">
                    {!specimenImgFailed ? (
                      <img
                        src={SPECIMEN_HERO_PATH}
                        alt="Fresh botanical leaf specimen ready to scan"
                        referrerPolicy="no-referrer"
                        onError={() => setSpecimenImgFailed(true)}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="h-full w-full bg-gradient-to-br from-[#E4EFE6] via-[#F2F8F3] to-[#DCECE0] flex items-center justify-center">
                        <Leaf className="h-16 w-16 text-[#15803D]/40" />
                      </div>
                    )}
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0D2116]/80 via-[#0D2116]/40 to-transparent px-5 pb-5 pt-12">
                      <p className="text-base sm:text-lg font-medium text-white">
                        Use <span className="font-semibold">Take a Photo</span> or{' '}
                        <span className="font-semibold">Upload Leaf Image</span> above to preview your leaf.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Action Controls: Analyze Leaf + Scan Another Leaf directly below */}
              <div className="p-4 sm:p-6 bg-white border-t border-[#E4EFE6] space-y-3">
                {analysisError && (
                  <div
                    role="alert"
                    className="rounded-2xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-sm sm:text-base text-[#991B1B]"
                  >
                    {analysisError}
                  </div>
                )}

                <button
                  type="button"
                  disabled={!selectedImage || isAnalyzing}
                  onClick={handleAnalyzeLeaf}
                  className="w-full min-h-[52px] inline-flex items-center justify-center gap-2.5 rounded-2xl bg-[#15803D] px-6 py-3.5 text-base sm:text-lg font-semibold text-white hover:bg-[#166534] disabled:bg-[#94B5A0] disabled:cursor-not-allowed active:scale-[0.99] transition-all cursor-pointer shadow-sm"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" />
                      <span>Analyzing Leaf...</span>
                    </>
                  ) : (
                    <>
                      <ScanSearch className="h-5 w-5" />
                      <span>Analyze Leaf</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleScanAnotherLeaf}
                  disabled={!selectedImage && !diagnosis && !analysisError}
                  className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-2xl border border-[#CFE0D4] bg-[#FAFDF9] px-5 py-2.5 text-base font-medium text-[#1F3A2B] hover:bg-[#EEF6F0] disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.99] transition-all cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4 text-[#476252]" />
                  <span>Scan Another Leaf</span>
                </button>
              </div>
            </section>

            {/* Structured Diagnosis Card */}
            {diagnosis && <DiagnosisCard diagnosis={diagnosis} />}
          </div>

          {/* Right Column: Gemini Plant Search */}
          <div className="lg:col-span-5 lg:sticky lg:top-20">
            <PlantSearchPanel inputRef={searchInputRef} />
          </div>
        </div>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[#E4EFE6] bg-white py-5 px-4 sm:px-6 lg:px-8 mt-8">
        <div className="mx-auto max-w-7xl flex flex-col sm:flex-row items-center justify-between gap-2 text-sm text-[#476252]">
          <span className="font-display font-semibold text-[#132A1E]">flora</span>
          <span>Botanical leaf identification &amp; plant health companion</span>
        </div>
      </footer>

      {/* Live Camera Capture Modal */}
      <CameraModal
        isOpen={isCameraOpen}
        onClose={() => setIsCameraOpen(false)}
        onCapture={handleCameraCapture}
        onFallbackToNativeCamera={() => nativeCameraInputRef.current?.click()}
      />
    </div>
  );
}
