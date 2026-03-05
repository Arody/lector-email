'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Calendar, Store, FileText, Loader2, Search, X } from 'lucide-react';
import BackfillPanel from './components/BackfillPanel';

const formatCurrency = (val) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(val);

export default function Dashboard() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const fetchReports = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (dateFrom) params.set('dateFrom', dateFrom);
      if (dateTo) params.set('dateTo', dateTo);
      const res = await fetch(`/api/reports?${params.toString()}`);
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
  }, []);

  const handleFilter = (e) => {
    e.preventDefault();
    fetchReports();
  };

  const clearFilters = () => {
    setDateFrom('');
    setDateTo('');
    setTimeout(() => fetchReports(), 0);
  };

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 font-sans p-8">
      <div className="max-w-6xl mx-auto space-y-8">
        <header>
          <h1 className="text-3xl font-extrabold tracking-tight text-gray-900">SoftRestaurant Cortes</h1>
          <p className="text-gray-500 mt-2">Visor automático de ingestión local</p>
        </header>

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
