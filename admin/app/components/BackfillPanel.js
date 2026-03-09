'use client';

import { useState, useEffect, useRef } from 'react';
import { Play, Square, Loader2, CheckCircle, AlertTriangle, RefreshCcw } from 'lucide-react';

export default function BackfillPanel() {
  const [progress, setProgress] = useState(null);
  const [loading, setLoading] = useState(false);
  const intervalRef = useRef(null);

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const fetchProgress = async () => {
    try {
      const res = await fetch('/api/backfill');
      const json = await res.json();
      setProgress(json.data);
    } catch {}
  };

  useEffect(() => {
    fetchProgress();
  }, []);

  // Auto-poll when running
  useEffect(() => {
    if (progress && ['processing', 'searching', 'connecting'].includes(progress.status)) {
      intervalRef.current = setInterval(fetchProgress, 2000);
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
    }
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [progress?.status]);

  const startBackfill = async () => {
    setLoading(true);
    try {
      await fetch('/api/backfill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ startDate, endDate })
      });
      // Start polling
      setTimeout(fetchProgress, 1000);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const stopBackfill = async () => {
    setLoading(true);
    try {
      await fetch('/api/backfill', { method: 'DELETE' });
      setTimeout(fetchProgress, 500);
    } catch {}
    finally { setLoading(false); }
  };

  if (!progress) return null;

  const isRunning = ['processing', 'searching', 'connecting'].includes(progress.status);
  const isCompleted = progress.status === 'completed';
  const isError = progress.status === 'error';
  const isDone = isCompleted || progress.status === 'stopped';

  const totalActions = progress.processed + progress.skipped + progress.errors;
  const percent = progress.total > 0 ? Math.round((totalActions / progress.total) * 100) : 0;

  const getStatusIcon = () => {
    if (isRunning) return <Loader2 size={20} className="animate-spin text-blue-500" />;
    if (isCompleted) return <CheckCircle size={20} className="text-green-500" />;
    if (isError) return <AlertTriangle size={20} className="text-red-500" />;
    return null;
  };

  const getStatusText = () => {
    switch (progress.status) {
      case 'idle': return 'Sin iniciar';
      case 'connecting': return 'Conectando a IMAP...';
      case 'searching': return 'Buscando correos...';
      case 'processing': return `Procesando lote... ${totalActions}/${progress.total}`;
      case 'completed': return `¡Completado! ${progress.processed} procesados`;
      case 'stopped': return 'Detenido por usuario';
      case 'error': return `Error: ${progress.errorMessage || 'desconocido'}`;
      default: return progress.status;
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
      <div className="p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between mb-4 gap-4">
          <div>
            <h3 className="text-lg font-semibold text-gray-900">Backfill Histórico</h3>
            <p className="text-sm text-gray-500 mt-0.5">Recuperar correos que no fueron procesados o extraer por fechas.</p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 items-end sm:items-center">
            <div className="flex flex-col">
              <label className="text-xs font-medium text-gray-500 mb-1">Desde</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                disabled={isRunning}
                className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm text-gray-700 bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
              />
            </div>
            <div className="flex flex-col">
              <label className="text-xs font-medium text-gray-500 mb-1">Hasta</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                disabled={isRunning}
                className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm text-gray-700 bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
              />
            </div>

            <div className="flex space-x-2 mt-2 sm:mt-0 pt-0 sm:pt-4">
              {!isRunning && (
                <button
                  onClick={startBackfill}
                  disabled={loading}
                  className="inline-flex items-center px-4 py-2 h-[38px] rounded-lg text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  {isDone ? <RefreshCcw size={16} className="mr-2" /> : <Play size={16} className="mr-2" />}
                  {isDone ? 'Re-ejecutar' : 'Iniciar'}
                </button>
              )}
              {isRunning && (
                <button
                  onClick={stopBackfill}
                  disabled={loading}
                  className="inline-flex items-center px-4 py-2 h-[38px] rounded-lg text-sm font-semibold text-white bg-red-600 hover:bg-red-700 transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  <Square size={16} className="mr-2" /> Detener
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        {(isRunning || isDone || isError) && (
          <div className="space-y-3">
            <div className="flex items-center space-x-2 text-sm">
              {getStatusIcon()}
              <span className="font-medium text-gray-700">{getStatusText()}</span>
            </div>
            
            <div className="w-full bg-gray-100 rounded-full h-3 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${isCompleted ? 'bg-green-500' : isError ? 'bg-red-500' : 'bg-blue-500'}`}
                style={{ width: `${percent}%` }}
              />
            </div>

            <div className="grid grid-cols-4 gap-4 text-center">
              <div>
                <p className="text-2xl font-bold text-gray-900">{progress.total}</p>
                <p className="text-xs text-gray-500 uppercase tracking-wider">Total</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-green-600">{progress.processed}</p>
                <p className="text-xs text-gray-500 uppercase tracking-wider">Procesados</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-gray-400">{progress.skipped}</p>
                <p className="text-xs text-gray-500 uppercase tracking-wider">Omitidos</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-red-500">{progress.errors}</p>
                <p className="text-xs text-gray-500 uppercase tracking-wider">Errores</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
