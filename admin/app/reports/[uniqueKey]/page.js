'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Download, Store, User, CalendarClock, Loader2, FileText, ChevronDown, ChevronRight, ShoppingBag, Utensils, Wine, Package, RefreshCw, Upload, X, Users, Activity, CreditCard, DollarSign, AlertCircle, BadgeCheck, HeartHandshake, MapPin } from 'lucide-react';

const formatCurrency = (val) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(val);
const formatPct = (val) => `${val.toFixed(1)}%`;

export default function ReportDetail() {
  const params = useParams();
  const router = useRouter();
  const uniqueKey = params.uniqueKey;
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('resumen');
  const [collapsedGroups, setCollapsedGroups] = useState({});
  const [reprocessing, setReprocessing] = useState(false);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const fetchReport = () => {
    if (!uniqueKey) return;
    setLoading(true);
    fetch(`/api/reports/${uniqueKey}`)
      .then(res => res.json())
      .then(json => setReport(json.data || null))
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchReport();
  }, [uniqueKey]);

  const toggleGroup = (groupName) => {
    setCollapsedGroups(prev => ({ ...prev, [groupName]: !prev[groupName] }));
  };

  const handleReprocess = async () => {
    setReprocessing(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/reprocess', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uniqueKey })
      });
      const data = await res.json();
      if (data.success) {
        setFeedback({ type: 'success', message: 'Corte reprocesado exitosamente. Recargando...' });
        setTimeout(() => { fetchReport(); setFeedback(null); }, 1500);
      } else {
        setFeedback({ type: 'error', message: data.error || 'Error al reprocesar' });
      }
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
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
    formData.append('uniqueKey', uniqueKey);

    if (!pdfInput.files[0] && !xlsInput.files[0]) {
      setFeedback({ type: 'error', message: 'Selecciona al menos un archivo' });
      return;
    }

    setUploading(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (data.success) {
        setFeedback({ type: 'success', message: 'Archivos subidos y procesados exitosamente. Recargando...' });
        setShowUploadModal(false);
        setTimeout(() => { fetchReport(); setFeedback(null); }, 1500);
      } else {
        setFeedback({ type: 'error', message: data.error || 'Error al subir archivos' });
      }
    } catch (err) {
      setFeedback({ type: 'error', message: err.message });
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <Loader2 size={32} className="animate-spin text-gray-400" />
      </div>
    );
  }

  if (!report) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 text-gray-500">
        <div className="text-center">
          <h2 className="text-xl font-semibold text-gray-700">Reporte no encontrado</h2>
          <p className="text-sm text-gray-400 mt-2">ID: {uniqueKey}</p>
          <Link href="/" className="text-blue-600 hover:underline mt-4 inline-block">Volver al inicio</Link>
        </div>
      </div>
    );
  }

  // Detect data format: new (object with groups) vs legacy (flat array)
  const isNewFormat = report.productsSold && !Array.isArray(report.productsSold) && report.productsSold.groups;
  const groups = isNewFormat ? report.productsSold.groups : [];
  const summary = isNewFormat ? report.productsSold.summary : null;
  const legacyProducts = Array.isArray(report.productsSold) ? report.productsSold : [];

  const totalProducts = isNewFormat
    ? groups.reduce((sum, g) => sum + g.items.length, 0)
    : legacyProducts.length;

  const pdfUrl = `/api/raw?key=${report.uniqueKey}&type=pdf`;
  const xlsUrl = `/api/raw?key=${report.uniqueKey}&type=xls`;

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 font-sans pb-12">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-8">
        
        {/* Feedback Banner */}
        {feedback && (
          <div className={`rounded-xl p-4 text-sm flex items-center justify-between ${feedback.type === 'success' ? 'bg-green-50 border border-green-200 text-green-800' : 'bg-red-50 border border-red-200 text-red-800'}`}>
            <span>{feedback.type === 'success' ? '✅' : '❌'} {feedback.message}</span>
            <button onClick={() => setFeedback(null)} className="underline text-xs ml-3">Cerrar</button>
          </div>
        )}

        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center space-y-4 sm:space-y-0">
          <div>
            <button onClick={() => router.back()} className="inline-flex items-center text-sm font-medium text-gray-500 hover:text-gray-900 transition-colors mb-2">
              <ArrowLeft size={16} className="mr-1" /> Volver
            </button>
            <h1 className="text-3xl font-bold tracking-tight text-gray-900">Detalle de Corte</h1>
            <p className="text-sm text-gray-500 mt-1">ID: {report.uniqueKey}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleReprocess}
              disabled={reprocessing}
              className="inline-flex items-center px-4 py-2 bg-amber-600 text-white rounded-lg shadow-sm text-sm font-medium hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {reprocessing ? <Loader2 size={16} className="mr-2 animate-spin" /> : <RefreshCw size={16} className="mr-2" />}
              {reprocessing ? 'Reprocesando...' : 'Reprocesar'}
            </button>
            <button
              onClick={() => setShowUploadModal(true)}
              className="inline-flex items-center px-4 py-2 bg-indigo-600 text-white rounded-lg shadow-sm text-sm font-medium hover:bg-indigo-700 transition-colors"
            >
              <Upload size={16} className="mr-2" /> Subir Archivos
            </button>
            <a href={pdfUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center px-4 py-2 border border-gray-200 rounded-lg shadow-sm text-sm font-medium bg-white hover:bg-gray-50 transition-colors">
              <Download size={16} className="mr-2 text-red-500" /> PDF
            </a>
            <a href={xlsUrl} className="inline-flex items-center px-4 py-2 border border-gray-200 rounded-lg shadow-sm text-sm font-medium bg-white hover:bg-gray-50 transition-colors">
              <Download size={16} className="mr-2 text-green-600" /> Excel
            </a>
          </div>
        </div>

        {/* Upload Modal */}
        {showUploadModal && (
          <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-5">
              <div className="flex justify-between items-center">
                <h3 className="text-lg font-bold text-gray-900">Subir Archivos</h3>
                <button onClick={() => setShowUploadModal(false)} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
              </div>
              <p className="text-sm text-gray-500">
                Sube un PDF y/o XLS para reemplazar los archivos actuales de este corte. Se reprocesará automáticamente.
              </p>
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
                  {uploading ? 'Subiendo y procesando...' : 'Subir y Procesar'}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Top Info Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
           <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex items-start space-x-4">
              <div className="bg-blue-50 p-3 rounded-full text-blue-600"><Store size={24} /></div>
              <div>
                 <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Sucursal</p>
              <h3 className="text-lg font-bold mt-1 text-gray-800">{report.meta?.sucursal || 'N/A'}</h3>
              <p className="text-sm text-gray-500 mt-1">Caja: {report.meta?.caja || 'N/A'}</p>
              </div>
           </div>

           <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex items-start space-x-4">
              <div className="bg-purple-50 p-3 rounded-full text-purple-600"><User size={24} /></div>
              <div>
                 <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Operación</p>
              <h3 className="text-lg font-bold mt-1 text-gray-800">Turno {report.meta?.turno || 'N/A'}</h3>
              <p className="text-sm text-gray-500 mt-1">Cajero: {report.meta?.cajero || 'N/A'}</p>
              </div>
           </div>

           <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex items-start space-x-4">
              <div className="bg-orange-50 p-3 rounded-full text-orange-600"><CalendarClock size={24} /></div>
              <div>
                 <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Periodo</p>
                 <h3 className="text-lg font-bold mt-1 text-gray-800">{report.businessDate}</h3>
                 <p className="text-xs text-gray-500 mt-1">
                Del: {report.period?.from ? new Date(report.period.from).toLocaleString('es-MX') : 'N/A'}<br />
                Al: {report.period?.to ? new Date(report.period.to).toLocaleString('es-MX') : 'N/A'}
                 </p>
              </div>
           </div>
        </div>

        {/* --- OPERATIONAL METRICS (NEW) --- */}
        {report.metrics && (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">

            {/* TRAFFIC & AVERAGES */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100 bg-emerald-50/50 flex items-center space-x-2">
                <Users size={18} className="text-emerald-600" />
                <h3 className="font-semibold text-emerald-900">Tráfico y Promedios</h3>
              </div>
              <div className="p-5 space-y-4">
                <div className="flex justify-between items-end">
                  <span className="text-sm text-gray-500">Cuentas Totales</span>
                  <span className="text-lg font-bold text-gray-900">{report.metrics.cuentas || 0}</span>
                </div>
                <div className="flex justify-between items-end">
                  <span className="text-sm text-gray-500">Comensales</span>
                  <span className="text-lg font-bold text-gray-900">{report.metrics.comensales || 0}</span>
                </div>
                <div className="pt-3 border-t border-gray-50 flex justify-between items-end">
                  <span className="text-sm text-gray-500">Ticket Promedio</span>
                  <span className="text-lg font-bold text-gray-900">{formatCurrency(report.metrics.ticketPromedio || 0)}</span>
                </div>
                <div className="flex justify-between items-end">
                  <span className="text-sm text-gray-500">Cuenta Promedio</span>
                  <span className="text-lg font-bold text-gray-900">{formatCurrency(report.metrics.cuentaPromedio || 0)}</span>
                </div>
              </div>
            </div>

            {/* SERVICES */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100 bg-blue-50/50 flex items-center space-x-2">
                <MapPin size={18} className="text-blue-600" />
                <h3 className="font-semibold text-blue-900">Tipo de Servicio</h3>
              </div>
              <div className="p-5 space-y-4">
                <div className="flex justify-between items-end">
                  <span className="text-sm text-gray-500">Comedor</span>
                  <span className="text-lg font-bold text-gray-900">{formatCurrency(report.servicios?.comedor || 0)}</span>
                </div>
                <div className="flex justify-between items-end">
                  <span className="text-sm text-gray-500">Para Llevar (Rápido)</span>
                  <span className="text-lg font-bold text-gray-900">{formatCurrency(report.servicios?.rapido || 0)}</span>
                </div>
                <div className="flex justify-between items-end">
                  <span className="text-sm text-gray-500">Domicilio</span>
                  <span className="text-lg font-bold text-gray-900">{formatCurrency(report.servicios?.domicilio || 0)}</span>
                </div>
              </div>
            </div>

            {/* CASH FLOW */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100 bg-indigo-50/50 flex items-center space-x-2">
                <CreditCard size={18} className="text-indigo-600" />
                <h3 className="font-semibold text-indigo-900">Cobrado y Caja</h3>
              </div>
              <div className="p-5 space-y-4">
                <div className="flex justify-between items-end">
                  <span className="text-sm text-gray-500">Efectivo Final Neto</span>
                  <span className="text-lg font-bold text-gray-900">{formatCurrency(report.caja?.efectivoFinal || 0)}</span>
                </div>
                <div className="flex justify-between items-end">
                  <span className="text-sm text-gray-500">Cobrado c/ Tarjeta</span>
                  <span className="text-lg font-bold text-gray-900">{formatCurrency(report.caja?.tarjetas || 0)}</span>
                </div>
                <div className="pt-3 border-t border-gray-50 flex justify-between items-end">
                  <span className="text-sm text-gray-500 flex items-center"><HeartHandshake size={14} className="mr-1 text-pink-400" /> Propinas Pag.</span>
                  <span className="text-lg font-bold text-pink-600">-{formatCurrency(report.caja?.propinasPagadas || 0)}</span>
                </div>
              </div>
            </div>

            {/* CASHIER CLOSING */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100 bg-amber-50/50 flex items-center space-x-2">
                <Activity size={18} className="text-amber-600" />
                <h3 className="font-semibold text-amber-900">Cuadre del Cajero</h3>
              </div>
              <div className="p-5 space-y-4">
                <div className="flex justify-between items-end">
                  <span className="text-sm text-gray-500">Total Declarado</span>
                  <span className="text-lg font-bold text-gray-900">{formatCurrency(report.caja?.declaracionTotal || 0)}</span>
                </div>

                {report.caja?.sobrante > 0 && (
                  <div className="mt-4 bg-green-50 rounded-lg p-3 border border-green-100">
                    <div className="flex items-center text-green-700 font-semibold text-sm mb-1">
                      <BadgeCheck size={16} className="mr-1" /> Sobrante en Caja
                    </div>
                    <span className="text-xl font-bold text-green-800">+{formatCurrency(report.caja.sobrante)}</span>
                  </div>
                )}

                {report.caja?.faltante > 0 && (
                  <div className="mt-4 bg-red-50 rounded-lg p-3 border border-red-100">
                    <div className="flex items-center text-red-700 font-semibold text-sm mb-1">
                      <AlertCircle size={16} className="mr-1" /> Faltante en Caja
                    </div>
                    <span className="text-xl font-bold text-red-800">-{formatCurrency(report.caja.faltante)}</span>
                  </div>
                )}

                {!report.caja?.faltante && !report.caja?.sobrante && (
                  <div className="mt-4 bg-gray-50 rounded-lg p-3 border border-gray-200 text-center">
                    <span className="text-sm font-medium text-gray-500">Caja Cuadrada Exacta</span>
                  </div>
                )}
              </div>
            </div>

          </div>
        )}

        {/* Financial Overview */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="px-6 py-5 border-b border-gray-100 bg-gray-50/50">
                <h3 className="text-lg font-semibold text-gray-900">Resumen Financiero</h3>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-gray-100">
                <div className="p-6">
                    <p className="text-sm font-medium text-gray-500 mb-1">Subtotal</p>
              <p className="text-2xl font-bold text-gray-900">{formatCurrency(report.totals?.subtotal || 0)}</p>
                </div>
                <div className="p-6">
              <p className="text-sm font-medium text-gray-500 mb-1">Descuentos (-)</p>
              <p className="text-2xl font-bold text-red-600">{formatCurrency(report.totals?.discounts || 0)}</p>
                </div>
                <div className="p-6 bg-green-50/30">
                    <p className="text-sm font-medium text-gray-500 mb-1">Venta Neta</p>
              <p className="text-2xl font-bold text-green-700">{formatCurrency(report.totals?.netSale || 0)}</p>
                </div>
                <div className="p-6">
              <p className="text-sm font-medium text-gray-500 mb-1">Impuestos (+)</p>
              <p className="text-2xl font-bold text-gray-900">{formatCurrency(report.totals?.tax || 0)}</p>
                </div>
            </div>
            <div className="p-6 bg-gray-900 text-white flex justify-between items-center">
            <span className="text-sm font-medium uppercase tracking-widest text-gray-400">Venta Total</span>
            <span className="text-3xl font-extrabold">{formatCurrency((report.totals?.netSale || 0) + (report.totals?.tax || 0))}</span>
            </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex space-x-1 bg-gray-100 rounded-xl p-1">
          <button
            onClick={() => setActiveTab('resumen')}
            className={`flex-1 py-2.5 px-4 rounded-lg text-sm font-semibold transition-colors ${activeTab === 'resumen' ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500 hover:text-gray-700'}`}
          >
            <FileText size={16} className="inline mr-2" />PDF del Corte
          </button>
          <button
            onClick={() => setActiveTab('productos')}
            className={`flex-1 py-2.5 px-4 rounded-lg text-sm font-semibold transition-colors ${activeTab === 'productos' ? 'bg-white shadow-sm text-gray-900' : 'text-gray-500 hover:text-gray-700'}`}
          >
            <ShoppingBag size={16} className="inline mr-2" />Productos Vendidos ({totalProducts})
          </button>
        </div>

        {/* Tab Content: PDF Viewer */}
        {activeTab === 'resumen' && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <iframe
              src={pdfUrl}
              className="w-full border-0"
              style={{ height: '80vh' }}
              title="PDF del Corte de Caja"
            />
          </div>
        )}

        {/* Tab Content: Products - NEW GROUPED FORMAT */}
        {activeTab === 'productos' && isNewFormat && (
          <div className="space-y-4">

            {/* Category Summary Cards */}
            {summary && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 flex items-center space-x-4">
                  <div className="bg-amber-50 p-2.5 rounded-lg text-amber-600"><Utensils size={20} /></div>
                  <div>
                    <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Alimentos</p>
                    <p className="text-lg font-bold text-gray-900">{formatCurrency(summary.alimentos?.amount || 0)}</p>
                    <p className="text-xs text-gray-500">{summary.alimentos?.qty || 0} unidades</p>
                  </div>
                </div>
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 flex items-center space-x-4">
                  <div className="bg-sky-50 p-2.5 rounded-lg text-sky-600"><Wine size={20} /></div>
                  <div>
                    <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Bebidas</p>
                    <p className="text-lg font-bold text-gray-900">{formatCurrency(summary.bebidas?.amount || 0)}</p>
                    <p className="text-xs text-gray-500">{summary.bebidas?.qty || 0} unidades</p>
                  </div>
                </div>
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 flex items-center space-x-4">
                  <div className="bg-gray-50 p-2.5 rounded-lg text-gray-500"><Package size={20} /></div>
                  <div>
                    <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Otros</p>
                    <p className="text-lg font-bold text-gray-900">{formatCurrency(summary.otros?.amount || 0)}</p>
                    <p className="text-xs text-gray-500">{summary.otros?.qty || 0} unidades</p>
                  </div>
                </div>
              </div>
            )}

            {/* Grand Total Banner */}
            {summary && (
              <div className="bg-gray-900 text-white rounded-xl p-5 flex justify-between items-center">
                <div>
                  <span className="text-sm font-medium uppercase tracking-widest text-gray-400">Total Productos</span>
                  <p className="text-xs text-gray-500 mt-0.5">{summary.totalQty} unidades vendidas</p>
                </div>
                <span className="text-2xl font-extrabold">{formatCurrency(summary.totalAmount)}</span>
              </div>
            )}

            {/* Grouped Product Tables */}
            {groups.map((group) => {
              const isCollapsed = collapsedGroups[group.name];
              return (
                <div key={group.id + '-' + group.name} className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                  {/* Group Header */}
                  <button
                    onClick={() => toggleGroup(group.name)}
                    className="w-full px-5 py-4 flex items-center justify-between hover:bg-gray-50/50 transition-colors"
                  >
                    <div className="flex items-center space-x-3">
                      {isCollapsed ? <ChevronRight size={18} className="text-gray-400" /> : <ChevronDown size={18} className="text-gray-400" />}
                      <span className="text-sm font-bold text-gray-900 uppercase tracking-wide">{group.name}</span>
                      <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">
                        {group.items.length} {group.items.length === 1 ? 'producto' : 'productos'}
                      </span>
                    </div>
                    <div className="flex items-center space-x-6 text-sm">
                      <span className="text-gray-500">{group.totals.qty} uds</span>
                      <span className="font-bold text-gray-900">{formatCurrency(group.totals.total)}</span>
                    </div>
                  </button>

                  {/* Group Items Table */}
                  {!isCollapsed && (
                    <div className="border-t border-gray-100 overflow-x-auto">
                      <table className="min-w-full divide-y divide-gray-50">
                        <thead className="bg-gray-50/80">
                          <tr>
                            <th scope="col" className="px-5 py-2.5 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider w-20">Clave</th>
                            <th scope="col" className="px-5 py-2.5 text-left text-xs font-semibold text-gray-400 uppercase tracking-wider">Producto</th>
                            <th scope="col" className="px-5 py-2.5 text-right text-xs font-semibold text-gray-400 uppercase tracking-wider w-16">Cant</th>
                            <th scope="col" className="px-5 py-2.5 text-right text-xs font-semibold text-gray-400 uppercase tracking-wider w-24">Precio</th>
                            <th scope="col" className="px-5 py-2.5 text-right text-xs font-semibold text-gray-400 uppercase tracking-wider w-28">Total</th>
                            <th scope="col" className="px-5 py-2.5 text-right text-xs font-semibold text-gray-400 uppercase tracking-wider w-20">% Grupo</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                          {group.items.map((prod, idx) => (
                            <tr key={idx} className="hover:bg-blue-50/30 transition-colors">
                              <td className="px-5 py-3 whitespace-nowrap text-xs text-gray-400 font-mono">{prod.clave}</td>
                              <td className="px-5 py-3 whitespace-nowrap text-sm text-gray-900">{prod.name}</td>
                              <td className="px-5 py-3 whitespace-nowrap text-sm text-gray-700 text-right font-medium">{prod.qty}</td>
                              <td className="px-5 py-3 whitespace-nowrap text-sm text-gray-400 text-right">{formatCurrency(prod.price)}</td>
                              <td className="px-5 py-3 whitespace-nowrap text-sm text-gray-900 text-right font-semibold">{formatCurrency(prod.total)}</td>
                              <td className="px-5 py-3 whitespace-nowrap text-right">
                                <span className="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
                                  {formatPct(prod.pctGroup)}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot className="bg-gray-50/80">
                          <tr>
                            <td colSpan={2} className="px-5 py-3 text-sm font-bold text-gray-700">Total {group.name}</td>
                            <td className="px-5 py-3 text-sm text-right font-bold text-gray-700">{group.totals.qty}</td>
                            <td className="px-5 py-3"></td>
                            <td className="px-5 py-3 text-sm text-right font-bold text-gray-900">{formatCurrency(group.totals.total)}</td>
                            <td className="px-5 py-3"></td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Tab Content: Products - LEGACY FLAT FORMAT (backward compat) */}
        {activeTab === 'productos' && !isNewFormat && legacyProducts.length > 0 && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="overflow-x-auto">
                 <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                       <tr>
                          <th scope="col" className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Grupo</th>
                          <th scope="col" className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Producto</th>
                          <th scope="col" className="px-6 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Cant</th>
                          <th scope="col" className="px-6 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Precio</th>
                          <th scope="col" className="px-6 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Importe</th>
                       </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-100">
                  {legacyProducts.map((prod, idx) => (
                           <tr key={idx} className="hover:bg-gray-50 transition-colors">
                              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 font-medium">{prod.group || '-'}</td>
                              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{prod.name}</td>
                              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 text-right">{prod.qty}</td>
                              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-400 text-right">{formatCurrency(prod.price)}</td>
                              <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 text-right font-medium">{formatCurrency(prod.amount)}</td>
                           </tr>
                       ))}
                    </tbody>
                 </table>
              </div>
          </div>
        )}

        {activeTab === 'productos' && totalProducts === 0 && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-12 text-center text-gray-500">
            No se encontraron productos en este corte.
          </div>
        )}

      </div>
    </div>
  );
}
