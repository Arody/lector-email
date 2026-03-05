'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Calendar, Store, FileText, Loader2 } from 'lucide-react';
import BackfillPanel from './components/BackfillPanel';

const formatCurrency = (val) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(val);

export default function Dashboard() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchReports = async () => {
    try {
      const res = await fetch('/api/reports');
      const json = await res.json();
      setReports(json.data || []);
    } catch (err) {
      console.error('Error fetching reports:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
    // Auto-refresh every 30 seconds to pick up newly backfilled reports
    const interval = setInterval(fetchReports, 30000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 font-sans p-8">
      <div className="max-w-6xl mx-auto space-y-8">
        <header className="flex justify-between items-end">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-gray-900">SoftRestaurant Cortes</h1>
            <p className="text-gray-500 mt-2">Visor automático de ingestión local</p>
          </div>
          <button onClick={fetchReports} className="text-sm text-blue-600 hover:text-blue-800 font-medium">
            ↻ Actualizar
          </button>
        </header>

        <BackfillPanel />

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 size={32} className="animate-spin text-gray-400" />
          </div>
        ) : reports.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-12 text-center text-gray-500">
             No hay reportes procesados aún. Ingestor en espera.
          </div>
        ) : (
          <>
            <p className="text-sm text-gray-500">{reports.length} reportes encontrados</p>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {reports.map((report) => (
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
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
