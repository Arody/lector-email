'use client';

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { Calendar, Store, FileText, Loader2, Search, X, RefreshCw, AlertTriangle, CheckCircle2, Upload, Download } from 'lucide-react';
import BackfillPanel from './components/BackfillPanel';
import DashboardSummaryCards from './components/DashboardSummaryCards';
import { generateDashboardPDF } from '../lib/pdfGenerator';

const formatCurrency = (val) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(val);

function DashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();

  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);

  // Initialize state from URL params
  const [dateFrom, setDateFrom] = useState(searchParams.get('dateFrom') || '');
  const [dateTo, setDateTo] = useState(searchParams.get('dateTo') || '');

  const [reprocessing, setReprocessing] = useState(false);
  const [reprocessResult, setReprocessResult] = useState(null);
  const [exporting, setExporting] = useState(false);

  // Upload modal state
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadFeedback, setUploadFeedback] = useState(null);

  const updateUrl = (from, to) => {
    const params = new URLSearchParams(searchParams);
    if (from) params.set('dateFrom', from);
    else params.delete('dateFrom');

    if (to) params.set('dateTo', to);
    else params.delete('dateTo');

    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const fetchReports = async (from = dateFrom, to = dateTo) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (from) params.set('dateFrom', from);
      if (to) params.set('dateTo', to);
      const res = await fetch(`/api/reports?${params.toString()}`);
      const json = await res.json();
      setReports(json.data || []);
    } catch (err) {
      console.error('Error fetching reports:', err);
    } finally {
      setLoading(false);
    }
  };

  // Fetch when URL params change (or on mount)
  useEffect(() => {
    const from = searchParams.get('dateFrom') || '';
    const to = searchParams.get('dateTo') || '';
    setDateFrom(from);
    setDateTo(to);
    fetchReports(from, to);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const handleFilter = (e) => {
    e.preventDefault();
    updateUrl(dateFrom, dateTo);
  };

  const clearFilters = () => {
    setDateFrom('');
    setDateTo('');
    updateUrl('', '');
  };

  const handleReprocessAll = async () => {
    if (!confirm('¿Reprocesar TODOS los cortes? Esto puede tomar varios minutos.')) return;
    setReprocessing(true);
    setReprocessResult(null);
    try {
      const res = await fetch('/api/reprocess', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ all: true })
      });
      const data = await res.json();
      setReprocessResult(data);
      if (data.success) fetchReports();
    } catch (err) {
      setReprocessResult({ success: false, error: err.message });
    } finally {
      setReprocessing(false);
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    const form = e.target;
    const formData = new FormData();

    const pdfInput = form.querySelector('#upload-pdf');
    const xlsInput = form.querySelector('#upload-xls');

    if (pdfInput.files[0]) formData.append('pdf', pdfInput.files[0]);
    if (xlsInput.files[0]) formData.append('xls', xlsInput.files[0]);

    if (!pdfInput.files[0] || !xlsInput.files[0]) {
      setUploadFeedback({ type: 'error', message: 'Debes subir AMBOS archivos (PDF y XLS) para crear un corte manual.' });
      return;
    }

    setUploading(true);
    setUploadFeedback(null);
    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (data.success) {
        setUploadFeedback({ type: 'success', message: 'Corte manual creado y procesado exitosamente.' });
        setTimeout(() => {
          setShowUploadModal(false);
          setUploadFeedback(null);
          // Refresh list
          fetchReports();
        }, 2000);
      } else {
        setUploadFeedback({ type: 'error', message: data.error || 'Error al crear corte manual' });
      }
    } catch (err) {
      setUploadFeedback({ type: 'error', message: err.message });
    } finally {
      setUploading(false);
    }
  };

  const handleExportPDF = async () => {
    setExporting(true);
    try {
      const params = new URLSearchParams();
      if (dateFrom) params.set('dateFrom', dateFrom);
      if (dateTo) params.set('dateTo', dateTo);
      params.set('export', 'true');

      const res = await fetch(`/api/reports?${params.toString()}`);
      const json = await res.json();

      if (json.success && json.data) {
        await generateDashboardPDF(json.data, { from: dateFrom, to: dateTo });
      } else {
        throw new Error("No se pudo obtener la data completa para exportar");
      }
    } catch (err) {
      alert("Error al generar PDF: " + err.message);
      console.error(err);
    } finally {
      setExporting(false);
    }
  };

  const handleDelete = async (uniqueKey) => {
    if (!confirm('¿Seguro que deseas eliminar este corte permanentemente?')) return;
    try {
      const res = await fetch(`/api/reports/${uniqueKey}/delete`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        fetchReports(); // Refresh list after deletion
      } else {
        alert(`Error al eliminar: ${data.error}`);
      }
    } catch (err) {
      alert(`Error de conexión: ${err.message}`);
    }
  };

  const missingFiles = reports.filter(r => r.hasRawFiles && (!r.hasRawFiles.pdf || !r.hasRawFiles.xls));

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 font-sans p-8">
      <div className="max-w-6xl mx-auto space-y-8">
        <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-gray-900">SoftRestaurant Cortes</h1>
            <p className="text-gray-500 mt-2">Visor automático de ingestión local</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setShowUploadModal(true)}
              className="inline-flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-semibold hover:bg-indigo-700 transition-colors shadow-sm"
            >
              <Upload size={16} className="mr-2" /> Carga Manual
            </button>
            <button
              onClick={handleReprocessAll}
              disabled={reprocessing || exporting}
              className="inline-flex items-center px-4 py-2 bg-amber-600 text-white rounded-lg text-sm font-semibold hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm"
            >
              {reprocessing ? <Loader2 size={16} className="mr-2 animate-spin" /> : <RefreshCw size={16} className="mr-2" />}
              {reprocessing ? 'Reprocesando...' : 'Reprocesar Todos'}
            </button>
            <button
              onClick={handleExportPDF}
              disabled={exporting || reports.length === 0}
              className="inline-flex items-center px-4 py-2 bg-gray-900 text-white rounded-lg text-sm font-semibold hover:bg-black disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm"
            >
              {exporting ? <Loader2 size={16} className="mr-2 animate-spin" /> : <Download size={16} className="mr-2" />}
              {exporting ? 'Generando...' : 'Exportar PDF'}
            </button>
          </div>
        </header>

        {/* Upload Modal */}
        {showUploadModal && (
          <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-5">
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-bold text-gray-900">Crear Corte Manual</h3>
                <button onClick={() => setShowUploadModal(false)} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
              </div>
              <p className="text-sm text-gray-500">
                Sube el PDF de Corte de Caja y el XLS de Productos Vendidos para crear un reporte manualmente.
              </p>

              {uploadFeedback && (
                <div className={`p-3 rounded-lg text-sm ${uploadFeedback.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
                  {uploadFeedback.type === 'success' ? '✅' : '❌'} {uploadFeedback.message}
                </div>
              )}

              <form onSubmit={handleUpload} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Archivo PDF (Corte de caja)</label>
                  <input id="upload-pdf" type="file" accept=".pdf" className="w-full text-sm border border-gray-200 rounded-lg p-2 file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-red-50 file:text-red-700 hover:file:bg-red-100" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Archivo XLS (Productos vendidos)</label>
                  <input id="upload-xls" type="file" accept=".xls,.xlsx" className="w-full text-sm border border-gray-200 rounded-lg p-2 file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-green-50 file:text-green-700 hover:file:bg-green-100" />
                </div>
                <button
                  type="submit"
                  disabled={uploading}
                  className="w-full py-2.5 bg-indigo-600 text-white rounded-lg text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center"
                >
                  {uploading ? <Loader2 size={16} className="mr-2 animate-spin" /> : <Upload size={16} className="mr-2" />}
                  {uploading ? 'Procesando...' : 'Crear Corte'}
                </button>
              </form>
            </div>
          </div>
        )}

        {reprocessResult && (
          <div className={`rounded-xl p-4 text-sm ${reprocessResult.success ? 'bg-green-50 border border-green-200 text-green-800' : 'bg-red-50 border border-red-200 text-red-800'}`}>
            {reprocessResult.success
              ? `✅ Reprocesados: ${reprocessResult.processed} cortes exitosos, ${reprocessResult.skipped || 0} saltados (incompletos), ${reprocessResult.errors} errores.`
              : `❌ Error: ${reprocessResult.error}`
            }
            <button onClick={() => setReprocessResult(null)} className="ml-3 underline text-xs">Cerrar</button>
          </div>
        )}

        {missingFiles.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 flex flex-col gap-3">
            <div className="flex items-start gap-3">
              <AlertTriangle size={20} className="text-amber-600 mt-0.5 flex-shrink-0" />
              <div>
                <p className="text-sm font-semibold text-amber-800">{missingFiles.length} corte(s) con archivos incompletos</p>
                <p className="text-xs text-amber-600 mt-1">Algunos cortes no tienen PDF o XLS descargados. Puedes subirlos manualmente desde su detalle, o eliminarlos aquí si fueron generados por error.</p>
              </div>
            </div>
            <div className="mt-2 space-y-2">
              {missingFiles.map(r => (
                <div key={r.uniqueKey} className="flex items-center justify-between text-xs bg-white/60 border border-amber-200/50 p-2 rounded-lg">
                  <span className="font-mono text-amber-900">{r.uniqueKey}</span>
                  <button
                    onClick={() => handleDelete(r.uniqueKey)}
                    className="text-red-600 hover:text-red-800 hover:bg-red-50 px-3 py-1 rounded-md transition-colors font-semibold"
                  >
                    Eliminar
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <BackfillPanel />

        {/* Date Filters */}
        <form onSubmit={handleFilter} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <div className="flex flex-wrap items-end gap-4">
            <div className="flex-1 min-w-[160px]">
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Fecha Desde</label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <div className="flex-1 min-w-[160px]">
              <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Fecha Hasta</label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <button type="submit" className="inline-flex items-center px-5 py-2 bg-blue-600 text-white rounded-lg text-sm font-semibold hover:bg-blue-700 transition-colors">
              <Search size={16} className="mr-2" /> Filtrar
            </button>
            {(dateFrom || dateTo) && (
              <button type="button" onClick={clearFilters} className="inline-flex items-center px-4 py-2 border border-gray-200 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors">
                <X size={16} className="mr-1" /> Limpiar
              </button>
            )}
          </div>
        </form>

        {/* Global Financial Summary */}
        {reports.length > 0 && !loading && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Venta Neta Acumulada</p>
              <p className="text-2xl font-extrabold text-gray-900 mt-1">
                {formatCurrency(reports.reduce((sum, r) => sum + (r.totals?.netSale || 0), 0))}
              </p>
            </div>
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Venta Bruta Acumulada</p>
              <p className="text-2xl font-extrabold text-green-600 mt-1">
                {formatCurrency(reports.reduce((sum, r) => sum + (r.totals?.grossSale || 0), 0))}
              </p>
            </div>
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Impuestos Totales</p>
              <p className="text-2xl font-extrabold text-gray-900 mt-1">
                {formatCurrency(reports.reduce((sum, r) => sum + (r.totals?.tax || 0), 0))}
              </p>
            </div>
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Descuentos Aplicados</p>
              <p className="text-2xl font-extrabold text-red-500 mt-1">
                {formatCurrency(reports.reduce((sum, r) => sum + (r.totals?.discounts || 0), 0))}
              </p>
            </div>
          </div>
        )}

        {/* Global Operational Summary Cards */}
        {reports.length > 0 && !loading && (
          <DashboardSummaryCards reports={reports} />
        )}

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 size={32} className="animate-spin text-gray-400" />
          </div>
        ) : reports.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-12 text-center text-gray-500">
              No hay reportes para el rango seleccionado.
          </div>
        ) : (
          <>
            <p className="text-sm text-gray-500">{reports.length} reportes encontrados</p>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {reports.map((report) => {
                    const hasPdf = report.hasRawFiles?.pdf;
                    const hasXls = report.hasRawFiles?.xls;
                    return (
                <div key={report.uniqueKey} className="bg-white rounded-2xl shadow-sm hover:shadow-md transition-shadow duration-200 border border-gray-100 overflow-hidden group flex flex-col">
                  <div className="p-6 flex-grow">
                      <div className="flex justify-between items-start mb-4">
                          <div className="flex items-center space-x-2 text-blue-600 bg-blue-50 px-3 py-1 rounded-full text-sm font-semibold">
                              <Calendar size={16} />
                              <span>{report.businessDate}</span>
                          </div>
                          <span className="text-xs text-gray-400">Turno {report.meta?.turno}</span>
                      </div>
                      
                      <div className="space-y-3">
                          <div className="flex items-center space-x-2 text-gray-700">
                              <Store size={18} className="text-gray-400" />
                              <span className="font-medium text-sm">{report.meta?.sucursal}</span>
                          </div>
                          <div className="flex items-center space-x-2 text-gray-700">
                              <FileText size={18} className="text-gray-400" />
                              <span className="text-sm truncate">Caja: {report.meta?.caja}</span>
                          </div>
                      </div>

                          {/* Completeness badges */}
                          <div className="flex items-center gap-2 mt-4">
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${hasPdf ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'}`}>
                              {hasPdf ? <CheckCircle2 size={12} /> : <AlertTriangle size={12} />} PDF
                            </span>
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${hasXls ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-600'}`}>
                              {hasXls ? <CheckCircle2 size={12} /> : <AlertTriangle size={12} />} XLS
                            </span>
                          </div>

                      <div className="mt-6 pt-6 border-t border-gray-50">
                          <div className="flex justify-between items-end">
                              <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">Venta Neta</span>
                              <span className="text-xl font-bold text-gray-900">{formatCurrency(report.totals?.netSale || 0)}</span>
                          </div>
                      </div>
                  </div>
                  <Link href={`/reports/${report.uniqueKey}`} className="w-full text-center bg-gray-50 hover:bg-gray-100 transition-colors py-4 text-sm font-semibold text-gray-700 mt-auto border-t border-gray-100">
                      Ver Detalle Completo
                  </Link>
                </div>
                    );
                  })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default function Dashboard() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Loader2 size={32} className="animate-spin text-gray-400" />
      </div>
    }>
      <DashboardContent />
    </Suspense>
  )
}
