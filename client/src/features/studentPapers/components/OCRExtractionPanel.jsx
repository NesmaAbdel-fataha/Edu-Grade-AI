import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  BrainCircuit,
  Play,
  RotateCw,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  FileText,
  Sparkles,
  Layers,
} from 'lucide-react';
import Button from '../../../components/ui/Button';
import StatusBadge from '../../../components/ui/StatusBadge';
import LoadingState from '../../../components/ui/LoadingState';
import ErrorAlert from '../../../components/ui/ErrorAlert';
import { studentPapersApi } from '../../../api/studentPapers.api';
import { useLocale } from '../../../i18n/LocaleProvider';
import { formatLocaleNumber } from '../../../i18n/translations';

export default function OCRExtractionPanel({
  paperId,
  ocrStatus = 'Pending',
  publishedPaperCanCorrect = false,
  assessmentStatus = 'Draft',
  onStatusUpdated,
}) {
  const queryClient = useQueryClient();
  const { language } = useLocale();
  const [copied, setCopied] = useState(false);
  const [actionError, setActionError] = useState(null);

  // Fetch OCR Extractions with polling if processing
  const {
    data: extractionsData,
    isLoading: isLoadingExtractions,
    isError: isErrorExtractions,
    error: errorExtractions,
    refetch,
  } = useQuery({
    queryKey: ['ocr-extractions', paperId],
    queryFn: () => studentPapersApi.getExtractions(paperId),
    enabled: Boolean(paperId),
    refetchInterval: ocrStatus === 'Processing' ? 2000 : false,
  });

  const extractions = extractionsData?.data?.extractions || [];
  const latestExtraction = extractions[0] || null;

  // OCR Process / Retry Mutation
  const processMutation = useMutation({
    mutationFn: async () => {
      return await studentPapersApi.processOCR(paperId);
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['ocr-extractions', paperId] });
      queryClient.invalidateQueries({ queryKey: ['student-paper', paperId] });
      queryClient.invalidateQueries({ queryKey: ['student-papers'] });
      setActionError(null);
      onStatusUpdated?.('Completed');
    },
    onError: (err) => {
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        'Failed to process OCR extraction.';
      setActionError(msg);
      queryClient.invalidateQueries({ queryKey: ['ocr-extractions', paperId] });
      queryClient.invalidateQueries({ queryKey: ['student-paper', paperId] });
      onStatusUpdated?.();
    },
  });

  const handleCopyText = (textToCopy) => {
    if (!textToCopy) return;
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const isAssessmentReady = ['ReadyForCorrection', 'Correcting'].includes(assessmentStatus) ||
    (assessmentStatus === 'Published' && publishedPaperCanCorrect);
  const canRunOCR = ['Pending', 'Failed'].includes(ocrStatus);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-700">
            <BrainCircuit className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              Optical Character Recognition (OCR)
            </h3>
            <p className="text-xs text-slate-500">
              Extract student handwritten text, equations, and answers from uploaded exam sheets.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 self-end sm:self-auto">
          <StatusBadge status={ocrStatus} />

          {canRunOCR && (
            <Button
              size="sm"
              variant="primary"
              icon={ocrStatus === 'Failed' ? RotateCw : Play}
              onClick={() => {
                setActionError(null);
                processMutation.mutate();
              }}
              isLoading={processMutation.isPending}
              disabled={!isAssessmentReady}
              title={
                !isAssessmentReady
                  ? 'Assessment must be in Ready for Correction or Correcting status'
                  : 'Start OCR extraction'
              }
            >
              {ocrStatus === 'Failed' ? 'Retry OCR' : 'Extract Text (OCR)'}
            </Button>
          )}
        </div>
      </div>

      {actionError && (
        <ErrorAlert message={actionError} onClose={() => setActionError(null)} />
      )}

      {/* Assessment Status Requirement Notice if not ready */}
      {canRunOCR && !isAssessmentReady && assessmentStatus !== 'Published' && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="font-semibold">Assessment is currently &quot;{assessmentStatus}&quot;</p>
            <p className="text-amber-800">
              <>OCR processing is enabled when the examination workflow transitions to{' '}
                <strong>Ready for Correction</strong> or <strong>Correcting</strong>.</>
            </p>
          </div>
        </div>
      )}

      {/* Content based on OCR Status */}
      {isLoadingExtractions ? (
        <LoadingState message="Loading OCR extraction history..." />
      ) : isErrorExtractions ? (
        <ErrorAlert
          title="Could not load OCR extractions"
          message={errorExtractions?.response?.data?.message || errorExtractions?.message || 'OCR extraction history could not be loaded.'}
          onRetry={refetch}
        />
      ) : ocrStatus === 'Processing' || processMutation.isPending ? (
        <div className="py-8">
          <LoadingState message="Extracting handwriting & text from exam paper images..." />
        </div>
      ) : ocrStatus === 'Failed' ? (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-100 text-rose-800 text-xs flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">OCR Extraction Failed</p>
              <p className="mt-0.5 text-rose-700">
                {latestExtraction?.error || 'An error occurred while processing the uploaded images.'}
              </p>
            </div>
          </div>
          <Button
            size="sm"
            variant="danger"
            icon={RotateCw}
            onClick={() => processMutation.mutate()}
            isLoading={processMutation.isPending}
            disabled={!isAssessmentReady}
          >
            Retry
          </Button>
        </div>
      ) : ocrStatus === 'Completed' && latestExtraction ? (
        <div className="space-y-4">
          {/* Metadata badges */}
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-medium text-slate-700 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                Provider: <span className="font-semibold text-slate-900">{latestExtraction.provider}</span>
              </span>
              <span>•</span>
              <span className="text-slate-500">
                {latestExtraction.pages?.length || 1} page{(latestExtraction.pages?.length || 1) === 1 ? '' : 's'} extracted
              </span>
              {latestExtraction.confidence !== undefined && (
                <>
                  <span>•</span>
                  <span className="font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100">
                    {formatLocaleNumber(Math.round(latestExtraction.confidence * 100), language)}% {language === 'ar' ? 'مستوى الثقة' : 'Confidence'}
                  </span>
                </>
              )}
            </div>

            <Button
              size="sm"
              variant="outline"
              icon={copied ? Check : Copy}
              onClick={() => handleCopyText(latestExtraction.extractedText)}
              className="text-xs shrink-0"
            >
              {copied ? 'Copied' : 'Copy Full Text'}
            </Button>
          </div>

          {/* Extracted Text Content Box */}
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
              Recognized & Transcribed Text
            </label>
            <div className="bg-slate-950 text-slate-100 rounded-xl p-4 font-mono text-xs leading-relaxed max-h-96 overflow-y-auto whitespace-pre-wrap selection:bg-indigo-600 border border-slate-800">
              {latestExtraction.extractedText ? (
                <span data-user-content>{latestExtraction.extractedText}</span>
              ) : (
                <span className="text-slate-500 italic">No text recognized in the uploaded paper.</span>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Pending State */
        <div className="p-6 rounded-xl bg-slate-50 border border-slate-100 text-center space-y-3">
          <FileText className="w-8 h-8 text-slate-400 mx-auto" />
          <div className="space-y-1">
            <h4 className="text-sm font-semibold text-slate-900">
              OCR Not Run Yet
            </h4>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Click &quot;Extract Text (OCR)&quot; to scan the student&apos;s answer sheet and convert handwriting into editable text for evaluation.
            </p>
          </div>
          {isAssessmentReady && (
            <Button
              size="sm"
              variant="primary"
              icon={Play}
              onClick={() => processMutation.mutate()}
              isLoading={processMutation.isPending}
            >
              Run OCR Extraction
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
