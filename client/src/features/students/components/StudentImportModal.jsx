import React, { useState, useRef } from 'react';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { Upload, FileSpreadsheet, CheckCircle, AlertCircle, FileCheck, X } from 'lucide-react';
import Modal from '../../../components/ui/Modal';
import Button from '../../../components/ui/Button';
import ErrorAlert from '../../../components/ui/ErrorAlert';
import { studentsApi } from '../../../api/students.api';
import { classesApi } from '../../../api/classes.api';
import { useLocale } from '../../../i18n/LocaleProvider';
import { formatLocaleNumber } from '../../../i18n/translations';

export default function StudentImportModal({
  isOpen,
  onClose,
  preselectedClassId = null,
  onSuccess,
}) {
  const { language } = useLocale();
  const [selectedClassId, setSelectedClassId] = useState(preselectedClassId || '');
  const [selectedFile, setSelectedFile] = useState(null);
  const [importResult, setImportResult] = useState(null);
  const [errorMessage, setErrorMessage] = useState(null);
  const fileInputRef = useRef(null);

  const queryClient = useQueryClient();

  const { data: classesData } = useQuery({
    queryKey: ['classes', { limit: 100 }],
    queryFn: () => classesApi.getAll({ limit: 100 }),
    enabled: isOpen,
  });

  const availableClasses = classesData?.data?.docs || [];

  React.useEffect(() => {
    if (preselectedClassId) {
      setSelectedClassId(preselectedClassId);
    } else if (availableClasses.length > 0 && !selectedClassId) {
      setSelectedClassId(availableClasses[0]._id || availableClasses[0].id);
    }
  }, [preselectedClassId, availableClasses]);

  const handleClose = () => {
    setSelectedFile(null);
    setImportResult(null);
    setErrorMessage(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    onClose();
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    setErrorMessage(null);
    if (!file) return;

    if (!file.name.endsWith('.xlsx')) {
      setErrorMessage('Please upload a valid Microsoft Excel (.xlsx) file.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setErrorMessage('File size exceeds the 5MB limit.');
      return;
    }

    setSelectedFile(file);
  };

  const importMutation = useMutation({
    mutationFn: async () => {
      if (!selectedClassId) throw new Error('Please select a target classroom.');
      if (!selectedFile) throw new Error('Please select an Excel file to upload.');

      return await studentsApi.importExcel(selectedClassId, selectedFile);
    },
    onSuccess: (data) => {
      setImportResult(data.data || data);
      queryClient.invalidateQueries({ queryKey: ['students'] });
      queryClient.invalidateQueries({ queryKey: ['classStudents'] });
      onSuccess?.(data);
    },
    onError: (err) => {
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        'Failed to import students. Check sheet formatting.';
      setErrorMessage(msg);
    },
  });

  const handleSubmit = (e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    setErrorMessage(null);

    if (!selectedClassId) {
      setErrorMessage('Please select a classroom.');
      return;
    }
    if (!selectedFile) {
      setErrorMessage('Please choose a .xlsx file to upload.');
      return;
    }

    importMutation.mutate();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Import Students from Excel"
      description="Upload a .xlsx spreadsheet to bulk enroll students into a classroom"
    >
      {importResult ? (
        <div className="space-y-5 text-center py-2">
          <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
            <CheckCircle className="w-7 h-7" />
          </div>
          <div>
            <h4 className="text-base font-bold text-slate-900">Import Completed</h4>
            <p className="text-xs text-slate-500 mt-1">
              Student roster records have been processed.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 p-4 bg-slate-50 rounded-xl border border-slate-100 text-center">
            <div className="p-2">
              <p className="text-2xl font-bold text-emerald-600">
                {importResult.inserted ?? 0}
              </p>
              <p className="text-xs font-medium text-slate-600 mt-0.5">Enrolled</p>
            </div>
            <div className="p-2">
              <p className="text-2xl font-bold text-amber-500">
                {importResult.skipped ?? 0}
              </p>
              <p className="text-xs font-medium text-slate-600 mt-0.5">Skipped (Dupes)</p>
            </div>
            <div className="p-2">
              <p className="text-2xl font-bold text-rose-500">
                {importResult.failed ?? 0}
              </p>
              <p className="text-xs font-medium text-slate-600 mt-0.5">Failed</p>
            </div>
          </div>

          <div className="pt-2">
            <Button variant="primary" className="w-full justify-center" onClick={handleClose}>
              Done
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {errorMessage && (
            <ErrorAlert message={errorMessage} onClose={() => setErrorMessage(null)} />
          )}

          <div>
            <label htmlFor="importClass" className="block text-xs font-medium text-slate-700 mb-1">
              Target Classroom *
            </label>
            <select
              id="importClass"
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              disabled={Boolean(preselectedClassId)}
              className="block w-full px-3 py-2 text-sm rounded-lg border border-slate-300 focus:border-indigo-500 focus:ring-indigo-500 bg-white text-slate-900 focus:outline-none focus:ring-2 disabled:bg-slate-100"
            >
              <option value="">-- Select Classroom --</option>
              {availableClasses.map((cls) => (
                <option key={cls._id || cls.id} value={cls._id || cls.id}>
                  {cls.name} ({cls.subject} - {cls.gradeLevel})
                </option>
              ))}
            </select>
          </div>

          {/* Upload Drop Area */}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Excel File (.xlsx) *
            </label>
            <div
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-6 flex flex-col items-center justify-center cursor-pointer transition-colors ${
                selectedFile
                  ? 'border-indigo-300 bg-indigo-50/20'
                  : 'border-slate-300 hover:border-slate-400 bg-slate-50/50'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                onChange={handleFileChange}
                className="hidden"
              />
              {selectedFile ? (
                <div className="flex items-center gap-3 text-left">
                  <div className="w-10 h-10 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                    <FileSpreadsheet className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-800 truncate">
                      {selectedFile.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatLocaleNumber((selectedFile.size / 1024).toFixed(1), language)} KB
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedFile(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="p-1 rounded text-slate-400 hover:text-slate-600"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="text-center space-y-1">
                  <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-2">
                    <Upload className="w-5 h-5" />
                  </div>
                  <p className="text-sm font-medium text-slate-700">
                    Click to select .xlsx file
                  </p>
                  <p className="text-xs text-slate-400">
                    Columns: FirstName, LastName, RollNumber, GuardianName, GuardianPhone
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={importMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={importMutation.isPending}
              disabled={!selectedFile || !selectedClassId}
              icon={Upload}
            >
              Start Import
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
