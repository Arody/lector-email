import React from 'react';
import { Users, MapPin, CreditCard, Activity, BadgeCheck, AlertCircle, HeartHandshake } from 'lucide-react';

const formatCurrency = (val) => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(val);

export default function DashboardSummaryCards({ reports }) {
  if (!reports || reports.length === 0) return null;

  // Reduce aggregate values from all reports in current view
  const aggregate = reports.reduce((acc, report) => {
    // Tráfico
    acc.cuentas += (report.metrics?.cuentas || 0);
    acc.comensales += (report.metrics?.comensales || 0);
    
    // Servicios
    acc.comedor += (report.servicios?.comedor || 0);
    acc.rapido += (report.servicios?.rapido || 0);
    acc.domicilio += (report.servicios?.domicilio || 0);
    
    // Caja
    acc.efectivoFinal += (report.caja?.efectivoFinal || 0);
    acc.tarjetas += (report.caja?.tarjetas || 0);
    acc.propinasPagadas += (report.caja?.propinasPagadas || 0);
    
    // Cuadre
    acc.declaracionTotal += (report.caja?.declaracionTotal || 0);
    acc.sobrante += (report.caja?.sobrante || 0);
    acc.faltante += (report.caja?.faltante || 0);
    
    // We need netSale specifically for averages
    acc.netSale += (report.totals?.netSale || 0);

    return acc;
  }, {
    cuentas: 0,
    comensales: 0,
    comedor: 0,
    rapido: 0,
    domicilio: 0,
    efectivoFinal: 0,
    tarjetas: 0,
    propinasPagadas: 0,
    declaracionTotal: 0,
    sobrante: 0,
    faltante: 0,
    netSale: 0
  });

  // Calculate averages across the period
  const ticketPromedio = aggregate.comensales > 0 ? (aggregate.netSale / aggregate.comensales) : 0;
  const cuentaPromedio = aggregate.cuentas > 0 ? (aggregate.netSale / aggregate.cuentas) : 0;

  return (
    <div className="mt-8 border-t border-gray-200 pt-8 pb-4">
      <h2 className="text-xl font-bold text-gray-900 mb-6">Métricas Operativas del Periodo Seleccionado</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">

        {/* TRAFFIC & AVERAGES */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 bg-emerald-50/50 flex items-center space-x-2">
            <Users size={18} className="text-emerald-600" />
            <h3 className="font-semibold text-emerald-900">Tráfico Acumulado</h3>
          </div>
          <div className="p-5 space-y-4">
            <div className="flex justify-between items-end">
              <span className="text-sm text-gray-500">Cuentas Totales</span>
              <span className="text-lg font-bold text-gray-900">{aggregate.cuentas}</span>
            </div>
            <div className="flex justify-between items-end">
              <span className="text-sm text-gray-500">Comensales</span>
              <span className="text-lg font-bold text-gray-900">{aggregate.comensales}</span>
            </div>
            <div className="pt-3 border-t border-gray-50 flex justify-between items-end">
              <span className="text-sm text-gray-500">Ticket Promedio Periodo</span>
              <span className="text-lg font-bold text-gray-900">{formatCurrency(ticketPromedio)}</span>
            </div>
            <div className="flex justify-between items-end">
              <span className="text-sm text-gray-500">Cuenta Promedio Periodo</span>
              <span className="text-lg font-bold text-gray-900">{formatCurrency(cuentaPromedio)}</span>
            </div>
          </div>
        </div>

        {/* SERVICES */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 bg-blue-50/50 flex items-center space-x-2">
            <MapPin size={18} className="text-blue-600" />
            <h3 className="font-semibold text-blue-900">Tipo de Servicio Acumulado</h3>
          </div>
          <div className="p-5 space-y-4">
            <div className="flex justify-between items-end">
              <span className="text-sm text-gray-500">Comedor</span>
              <span className="text-lg font-bold text-gray-900">{formatCurrency(aggregate.comedor)}</span>
            </div>
            <div className="flex justify-between items-end">
              <span className="text-sm text-gray-500">Para Llevar (Rápido)</span>
              <span className="text-lg font-bold text-gray-900">{formatCurrency(aggregate.rapido)}</span>
            </div>
            <div className="flex justify-between items-end">
              <span className="text-sm text-gray-500">Domicilio</span>
              <span className="text-lg font-bold text-gray-900">{formatCurrency(aggregate.domicilio)}</span>
            </div>
          </div>
        </div>

        {/* CASH FLOW */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 bg-indigo-50/50 flex items-center space-x-2">
            <CreditCard size={18} className="text-indigo-600" />
            <h3 className="font-semibold text-indigo-900">Cobrado en Caja Acumulado</h3>
          </div>
          <div className="p-5 space-y-4">
            <div className="flex justify-between items-end">
              <span className="text-sm text-gray-500">Efectivo Final Neto</span>
              <span className="text-lg font-bold text-gray-900">{formatCurrency(aggregate.efectivoFinal)}</span>
            </div>
            <div className="flex justify-between items-end">
              <span className="text-sm text-gray-500">Cobrado c/ Tarjeta</span>
              <span className="text-lg font-bold text-gray-900">{formatCurrency(aggregate.tarjetas)}</span>
            </div>
            <div className="pt-3 border-t border-gray-50 flex justify-between items-end">
              <span className="text-sm text-gray-500 flex items-center"><HeartHandshake size={14} className="mr-1 text-pink-400" /> Propinas Pag.</span>
              <span className="text-lg font-bold text-pink-600">-{formatCurrency(aggregate.propinasPagadas)}</span>
            </div>
          </div>
        </div>

        {/* CASHIER CLOSING */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 bg-amber-50/50 flex items-center space-x-2">
            <Activity size={18} className="text-amber-600" />
            <h3 className="font-semibold text-amber-900">Cuadres del Periodo</h3>
          </div>
          <div className="p-5 space-y-4">
            <div className="flex justify-between items-end">
              <span className="text-sm text-gray-500">Total Declarado Acumulado</span>
              <span className="text-lg font-bold text-gray-900">{formatCurrency(aggregate.declaracionTotal)}</span>
            </div>

            {aggregate.sobrante > 0 && (
              <div className="mt-4 bg-green-50 rounded-lg p-3 border border-green-100">
                <div className="flex items-center text-green-700 font-semibold text-sm mb-1">
                  <BadgeCheck size={16} className="mr-1" /> Total Sobrante
                </div>
                <span className="text-xl font-bold text-green-800">+{formatCurrency(aggregate.sobrante)}</span>
              </div>
            )}

            {aggregate.faltante > 0 && (
              <div className="mt-4 bg-red-50 rounded-lg p-3 border border-red-100">
                <div className="flex items-center text-red-700 font-semibold text-sm mb-1">
                  <AlertCircle size={16} className="mr-1" /> Total Faltante
                </div>
                <span className="text-xl font-bold text-red-800">-{formatCurrency(aggregate.faltante)}</span>
              </div>
            )}

            {aggregate.faltante === 0 && aggregate.sobrante === 0 && (
              <div className="mt-4 bg-gray-50 rounded-lg p-3 border border-gray-200 text-center">
                <span className="text-sm font-medium text-gray-500">Todos los  cuadraron exacto</span>
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
