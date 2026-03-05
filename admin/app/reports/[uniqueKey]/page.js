'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Download, Store, User, CalendarClock, Loader2, FileText } from 'lucide-react';

const formatCurrency = (val) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(val);

export default function ReportDetail() {
  const params = useParams();
  const uniqueKey = params.uniqueKey;
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('resumen');

  useEffect(() => {
    if (!uniqueKey) return;
    fetch(`/api/reports/${uniqueKey}`)
      .then(res => res.json())
      .then(json => setReport(json.data || null))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [uniqueKey]);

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

  const totalProducts = report.productsSold?.length || 0;
  const pdfUrl = `/api/raw?key=${report.uniqueKey}&type=pdf`;
  const xlsUrl = `/api/raw?key=${report.uniqueKey}&type=xls`;

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 font-sans pb-12">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-8">
        
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center space-y-4 sm:space-y-0">
          <div>
            <Link href="/" className="inline-flex items-center text-sm font-medium text-gray-500 hover:text-gray-900 transition-colors mb-2">
              <ArrowLeft size={16} className="mr-1" /> Volver
            </Link>
            <h1 className="text-3xl font-bold tracking-tight text-gray-900">Detalle de Corte</h1>
            <p className="text-sm text-gray-500 mt-1">ID: {report.uniqueKey}</p>
          </div>
          <div className="flex space-x-3">
            <a href={pdfUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center px-4 py-2 border border-gray-200 rounded-lg shadow-sm text-sm font-medium bg-white hover:bg-gray-50 transition-colors">
              <Download size={16} className="mr-2 text-red-500" /> PDF
            </a>
            <a href={xlsUrl} className="inline-flex items-center px-4 py-2 border border-gray-200 rounded-lg shadow-sm text-sm font-medium bg-white hover:bg-gray-50 transition-colors">
              <Download size={16} className="mr-2 text-green-600" /> Excel
            </a>
          </div>
        </div>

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
            <span className="text-3xl font-extrabold">{formatCurrency(report.totals?.grossSale || 0)}</span>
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
            Productos Vendidos ({totalProducts})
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

        {/* Tab Content: Products Table */}
        {activeTab === 'productos' && totalProducts > 0 && (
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
                       {report.productsSold?.map((prod, idx) => (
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
