import { AlertTriangle, CheckCircle2, Leaf, ShieldAlert, Sprout } from 'lucide-react';
import type { LeafDiagnosis } from '../types';

interface DiagnosisCardProps {
  diagnosis: LeafDiagnosis;
}

export function DiagnosisCard({ diagnosis }: DiagnosisCardProps) {
  const isHealthy = diagnosis.healthStatus === 'Healthy';

  if (!diagnosis.isPlant) {
    return (
      <section
        aria-label="Diagnosis notice"
        className="rounded-3xl border border-[#DCE8DF] bg-white p-6 sm:p-8 shadow-sm"
      >
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FFF7ED] text-[#C2410C] border border-[#FED7AA]">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="space-y-2">
            <h2 className="font-display text-xl font-semibold text-[#132A1E]">
              Leaf Not Clearly Detected
            </h2>
            <p className="text-base text-[#3A5344] leading-relaxed">
              This image does not appear to show a plant or leaf clearly enough for an accurate botanical diagnosis.
            </p>
            {diagnosis.symptomsAndCauses.length > 0 && (
              <ul className="mt-3 space-y-2 text-base text-[#3A5344]">
                {diagnosis.symptomsAndCauses.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#C2410C]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      id="diagnosis-card"
      aria-label="Leaf diagnosis results"
      className="rounded-3xl border border-[#DCE8DF] bg-white shadow-sm overflow-hidden"
    >
      {/* Plant Name & Health Status Header */}
      <div className="p-6 sm:p-8 bg-gradient-to-b from-[#F4FAF5] to-white border-b border-[#E4EFE6]">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#476252]">
              Plant Identification
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#132A1E] leading-tight">
              {diagnosis.commonName}
            </h2>
            <p className="text-base sm:text-lg italic text-[#476252] font-display">
              {diagnosis.scientificName}
            </p>
          </div>

          <div className="shrink-0">
            <span
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm sm:text-base font-semibold whitespace-nowrap ${
                isHealthy
                  ? 'bg-[#DCFCE7] text-[#14532D] border border-[#86EFAC]'
                  : 'bg-[#FEF2F2] text-[#991B1B] border border-[#FCA5A5]'
              }`}
            >
              {isHealthy ? (
                <CheckCircle2 className="h-5 w-5 text-[#15803D]" />
              ) : (
                <AlertTriangle className="h-5 w-5 text-[#DC2626]" />
              )}
              {diagnosis.healthStatus}
            </span>
          </div>
        </div>
      </div>

      {/* Structured Sections */}
      <div className="divide-y divide-[#E4EFE6]">
        {/* Disease Identified */}
        <div className="p-6 sm:px-8 sm:py-6">
          <div className="flex items-center gap-2.5 mb-2">
            <ShieldAlert
              className={`h-5 w-5 shrink-0 ${
                isHealthy ? 'text-[#15803D]' : 'text-[#EA580C]'
              }`}
            />
            <h3 className="text-sm font-semibold uppercase tracking-wider text-[#476252]">
              Disease Identified
            </h3>
          </div>
          <p
            className={`text-lg sm:text-xl font-semibold ${
              isHealthy ? 'text-[#14532D]' : 'text-[#9A3412]'
            }`}
          >
            {isHealthy ? 'None' : diagnosis.diseaseIdentified}
          </p>
        </div>

        {/* Symptoms and Causes */}
        <div className="p-6 sm:px-8 sm:py-6">
          <div className="flex items-center gap-2.5 mb-3">
            <Leaf className="h-5 w-5 shrink-0 text-[#15803D]" />
            <h3 className="text-sm font-semibold uppercase tracking-wider text-[#476252]">
              Symptoms &amp; Causes
            </h3>
          </div>
          <ul className="space-y-2.5 text-base sm:text-[17px] text-[#1F3A2B] leading-relaxed">
            {diagnosis.symptomsAndCauses.map((symptom, index) => (
              <li key={index} className="flex items-start gap-3">
                <span
                  aria-hidden="true"
                  className={`mt-2.5 h-2 w-2 shrink-0 rounded-full ${
                    isHealthy ? 'bg-[#15803D]' : 'bg-[#EA580C]'
                  }`}
                />
                <span>{symptom}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Treatment and Care Tips */}
        <div className="p-6 sm:px-8 sm:py-7 bg-[#FAFDF9]">
          <div className="flex items-center gap-2.5 mb-4">
            <Sprout className="h-5 w-5 shrink-0 text-[#15803D]" />
            <h3 className="text-sm font-semibold uppercase tracking-wider text-[#476252]">
              Treatment &amp; Care Tips
            </h3>
          </div>
          <ol className="space-y-3.5">
            {diagnosis.treatmentAndCareTips.map((tip, index) => (
              <li
                key={index}
                className="flex items-start gap-3.5 text-base sm:text-[17px] text-[#132A1E] leading-relaxed"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#E4EFE6] text-sm font-bold text-[#14532D] tabular-nums mt-0.5">
                  {index + 1}
                </span>
                <span>{tip}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
