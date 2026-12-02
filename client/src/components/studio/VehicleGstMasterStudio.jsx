import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  Plus,
  RefreshCw,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Calculator,
  Car,
  Zap,
  ShieldCheck,
  X,
  ChevronLeft,
  ChevronRight,
  Percent,
} from 'lucide-react';
import ApiService from '../../services/api';

const PAGE_SIZE = 50;

const PRESET_SLABS = [
  { label: '5% EV (2.5% + 2.5%)', cgst: 2.5, sgst: 2.5, total: 5 },
  { label: '18% Std (9% + 9%)', cgst: 9, sgst: 9, total: 18 },
  { label: '40% Big/SUV (20% + 20%)', cgst: 20, sgst: 20, total: 40 },
];

const EMPTY_FORM = {
  id: null,
  brand_name: 'HYUNDAI',
  model: '',
  variant: '',
  fuel_type: 'PETROL',
  state: 'Karnataka',
  cgst_percent: 9,
  sgst_percent: 9,
  notes: '',
};

export default function VehicleGstMasterStudio({ tenantId = 'bellad_and_company' }) {
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [stats, setStats] = useState({});
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  // Filters & pagination
  const [search, setSearch] = useState('');
  const [brandFilter, setBrandFilter] = useState('ALL');
  const [slabFilter, setSlabFilter] = useState('ALL');
  const [fuelFilter, setFuelFilter] = useState('ALL');
  const [page, setPage] = useState(0);

  // Add / Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);

  // Live Pre-GST Simulator
  const [simBrand, setSimBrand] = useState('TATA MOTORS');
  const [simModel, setSimModel] = useState('NEXON');
  const [simVariant, setSimVariant] = useState('');
  const [simFuel, setSimFuel] = useState('PETROL');
  const [simExShowroom, setSimExShowroom] = useState('1180000');
  const [simDiscount, setSimDiscount] = useState('0');
  const [simResult, setSimResult] = useState(null);
  const [simLoading, setSimLoading] = useState(false);

  const showToast = (message, isError = false) => {
    setToast({ message, isError });
    setTimeout(() => setToast(null), 4000);
  };

  const loadRates = useCallback(async () => {
    try {
      setLoading(true);
      const res = await ApiService.getVehicleGstRates({
        tenant_id: tenantId,
        brand: brandFilter !== 'ALL' ? brandFilter : undefined,
        gst_slab: slabFilter !== 'ALL' ? slabFilter : undefined,
        fuel_type: fuelFilter !== 'ALL' ? fuelFilter : undefined,
        search: search.trim() || undefined,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      });
      setRows(res.data || []);
      setTotal(res.total || 0);
      setStats(res.stats || {});
      setBrands(res.brands || []);
    } catch (err) {
      showToast(err.message || 'Failed to load GST table', true);
    } finally {
      setLoading(false);
    }
  }, [tenantId, brandFilter, slabFilter, fuelFilter, search, page]);

  useEffect(() => {
    loadRates();
  }, [loadRates]);

  const handleSyncFromAppSheetVehicles = async () => {
    try {
      setSyncing(true);
      const res = await ApiService.syncVehicleGstFromVehicles();
      showToast(res.message || 'Synced AppSheet vehicles into GST Master.');
      setPage(0);
      await loadRates();
    } catch (err) {
      showToast(err.message || 'Sync failed', true);
    } finally {
      setSyncing(false);
    }
  };

  const openAddModal = () => {
    setForm({ ...EMPTY_FORM });
    setModalOpen(true);
  };

  const openEditModal = (row) => {
    setForm({
      id: row.id,
      brand_name: row.brand_name || '',
      model: row.model || '',
      variant: row.variant || '',
      fuel_type: row.fuel_type || '',
      state: row.state || 'Karnataka',
      cgst_percent: Number(row.cgst_percent ?? 9),
      sgst_percent: Number(row.sgst_percent ?? 9),
      notes: row.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.model.trim()) {
      showToast('Model name is required.', true);
      return;
    }
    try {
      setSaving(true);
      const res = await ApiService.saveVehicleGstRate({
        ...form,
        cgst_percent: Number(form.cgst_percent) || 0,
        sgst_percent: Number(form.sgst_percent) || 0,
      });
      showToast(res.message || 'Vehicle GST saved successfully.');
      setModalOpen(false);
      await loadRates();
    } catch (err) {
      showToast(err.message || 'Failed to save GST entry', true);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (row) => {
    if (!window.confirm(`Remove GST entry for "${row.brand_name} ${row.model} ${row.variant || ''}"?`)) return;
    try {
      const res = await ApiService.deleteVehicleGstRate(row.id);
      showToast(res.message || 'Deleted entry.');
      await loadRates();
    } catch (err) {
      showToast(err.message || 'Delete failed', true);
    }
  };

  const handleRunSimulator = async () => {
    try {
      setSimLoading(true);
      const res = await ApiService.simulateVehicleGstPoints({
        brand_name: simBrand,
        model: simModel,
        variant: simVariant,
        fuel_type: simFuel,
        state: 'Karnataka',
        ex_showroom_price: Number(simExShowroom) || 0,
        dealer_cash_discount: Number(simDiscount) || 0,
      });
      setSimResult(res.data || null);
    } catch (err) {
      showToast(err.message || 'Simulation failed', true);
    } finally {
      setSimLoading(false);
    }
  };

  const slabBadgeClass = (gst) => {
    const val = Math.round(Number(gst) || 0);
    if (val === 5) return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (val === 40) return 'bg-amber-50 text-amber-800 border-amber-200';
    return 'bg-blue-50 text-blue-700 border-blue-200';
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="space-y-6 text-slate-900">
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-2xl shadow-xl border flex items-center gap-2.5 text-xs font-bold ${
            toast.isError
              ? 'bg-rose-600 text-white border-rose-500'
              : 'bg-emerald-600 text-white border-emerald-500'
          }`}
        >
          {toast.isError ? <AlertCircle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Header */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-black uppercase text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
              Pre-GST Points Engine
            </span>
            <span className="text-[10px] font-bold text-slate-500">
              AppSheet Post-GST → Strip Discounts → Strip CGST + SGST → Points
            </span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 mt-1">
            Vehicle Model, Variant &amp; Fuel GST Master
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Every vehicle fetched from AppSheet or registered manually is automatically mapped here with State, CGST %, and SGST %. Loyalty points calculate on the Pre-GST Net Ex-Showroom base.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleSyncFromAppSheetVehicles}
            disabled={syncing}
            className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-black flex items-center gap-2 border border-slate-200 transition disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            <span>{syncing ? 'Syncing Vehicles...' : 'Sync AppSheet Vehicles'}</span>
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black flex items-center gap-2 shadow-xs transition"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Model / Variant</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 font-bold">
            <span>Mapped Combos</span>
            <Car className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="text-2xl font-black text-slate-900 mt-1">
            {(stats.total_rows || 0).toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {stats.distinct_brands || 0} Brands • {stats.distinct_models || 0} Models
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-emerald-200 shadow-xs">
          <div className="flex items-center justify-between text-xs text-emerald-700 font-bold">
            <span>5% GST (EV Slab)</span>
            <Zap className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-emerald-700 mt-1">
            {(stats.ev_5_count || 0).toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">2.5% CGST + 2.5% SGST (EV, Ather, Vida)</div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-blue-200 shadow-xs">
          <div className="flex items-center justify-between text-xs text-blue-700 font-bold">
            <span>18% GST (Standard)</span>
            <Percent className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-black text-blue-700 mt-1">
            {(stats.std_18_count || 0).toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">9% CGST + 9% SGST (Small Cars &amp; 2W Hero)</div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-amber-200 shadow-xs">
          <div className="flex items-center justify-between text-xs text-amber-800 font-bold">
            <span>40% GST (SUV / Large)</span>
            <ShieldCheck className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-black text-amber-800 mt-1">
            {(stats.luxury_40_count || 0).toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">20% CGST + 20% SGST (Creta, Harrier, MG ICE...)</div>
        </div>
      </div>

      {/* Live Pre-GST Simulator Bar */}
      <div className="bg-gradient-to-r from-slate-900 to-indigo-950 text-white rounded-3xl p-5 shadow-md space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calculator className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-black">Live Pre-GST Points Simulator</h3>
          </div>
          <span className="text-[11px] text-slate-300">
            Formula: (Ex-Showroom − Discounts) ÷ (1 + (CGST + SGST) / 100) × 1%
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 items-end">
          <div>
            <label className="text-[10px] font-bold text-slate-300 uppercase block mb-1">Brand</label>
            <input
              type="text"
              value={simBrand}
              onChange={(e) => setSimBrand(e.target.value)}
              className="w-full h-9 px-3 rounded-xl bg-white/10 border border-white/20 text-white text-xs font-bold focus:outline-none"
            />
          </div>
          <div>
            <label className="text-[10px] font-bold text-slate-300 uppercase block mb-1">Model</label>
            <input
              type="text"
              value={simModel}
              onChange={(e) => setSimModel(e.target.value)}
              className="w-full h-9 px-3 rounded-xl bg-white/10 border border-white/20 text-white text-xs font-bold focus:outline-none"
            />
          </div>
          <div>
            <label className="text-[10px] font-bold text-slate-300 uppercase block mb-1">Fuel Type</label>
            <input
              type="text"
              value={simFuel}
              onChange={(e) => setSimFuel(e.target.value)}
              placeholder="PETROL / EV"
              className="w-full h-9 px-3 rounded-xl bg-white/10 border border-white/20 text-white text-xs font-bold focus:outline-none"
            />
          </div>
          <div>
            <label className="text-[10px] font-bold text-slate-300 uppercase block mb-1">Ex-Showroom (₹)</label>
            <input
              type="number"
              value={simExShowroom}
              onChange={(e) => setSimExShowroom(e.target.value)}
              className="w-full h-9 px-3 rounded-xl bg-white/10 border border-white/20 text-white text-xs font-bold focus:outline-none"
            />
          </div>
          <div>
            <label className="text-[10px] font-bold text-slate-300 uppercase block mb-1">Discounts (₹)</label>
            <input
              type="number"
              value={simDiscount}
              onChange={(e) => setSimDiscount(e.target.value)}
              className="w-full h-9 px-3 rounded-xl bg-white/10 border border-white/20 text-white text-xs font-bold focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={handleRunSimulator}
            disabled={simLoading}
            className="h-9 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs transition"
          >
            {simLoading ? 'Calculating...' : 'Test Pre-GST'}
          </button>
        </div>

        {simResult && (
          <div className="bg-white/10 rounded-2xl p-3.5 text-xs flex flex-wrap items-center justify-between gap-3 border border-white/15">
            <div className="space-y-0.5">
              <div className="text-emerald-300 font-black">
                Post-GST Net: ₹{Number(simResult.post_gst_net_ex_showroom_price || 0).toLocaleString('en-IN')}
                {' → '}
                Less {simResult.gst_percent}% GST ({simResult.cgst_percent}% CGST + {simResult.sgst_percent}% SGST)
                {' → '}
                Pre-GST Base: ₹{Number(simResult.pre_gst_net_ex_showroom_price || 0).toLocaleString('en-IN')}
              </div>
              <div className="text-[11px] text-slate-300">{simResult.reason_text}</div>
            </div>
            <div className="px-4 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 font-black text-sm">
              +{Number(simResult.points || 0).toLocaleString('en-IN')} PTS
            </div>
          </div>
        )}
      </div>

      {/* Filters & Table */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="Search brand, model, variant, fuel, or state..."
              className="w-full h-10 pl-9 pr-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
          </div>

          <select
            value={brandFilter}
            onChange={(e) => {
              setBrandFilter(e.target.value);
              setPage(0);
            }}
            className="h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700"
          >
            <option value="ALL">All Brands ({brands.length})</option>
            {brands.map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>

          <select
            value={slabFilter}
            onChange={(e) => {
              setSlabFilter(e.target.value);
              setPage(0);
            }}
            className="h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700"
          >
            <option value="ALL">All GST Slabs</option>
            <option value="5">5% (2.5% + 2.5% EV)</option>
            <option value="18">18% (9% + 9% Std)</option>
            <option value="40">40% (20% + 20% SUV/Big)</option>
          </select>

          <select
            value={fuelFilter}
            onChange={(e) => {
              setFuelFilter(e.target.value);
              setPage(0);
            }}
            className="h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700"
          >
            <option value="ALL">All Fuel Types</option>
            <option value="EV">EV / Electric</option>
            <option value="PETROL">Petrol</option>
            <option value="DIESEL">Diesel</option>
            <option value="CNG">CNG</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4">OEM / Brand</th>
                <th className="py-3 px-4">Model</th>
                <th className="py-3 px-4">Variant</th>
                <th className="py-3 px-4">Fuel Type</th>
                <th className="py-3 px-4">State</th>
                <th className="py-3 px-4 text-right">CGST %</th>
                <th className="py-3 px-4 text-right">SGST %</th>
                <th className="py-3 px-4 text-center">Total GST %</th>
                <th className="py-3 px-4 text-right">Vehicles</th>
                <th className="py-3 px-4">Source</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={11} className="py-12 text-center text-slate-400 font-bold">
                    Loading vehicle GST configurations...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-12 text-center text-slate-400 font-bold">
                    No matching models found. Try adjusting filters or clicking "Sync AppSheet Vehicles".
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-4 font-extrabold text-slate-800">{row.brand_name || '—'}</td>
                    <td className="py-2.5 px-4 font-bold text-slate-900">{row.model}</td>
                    <td className="py-2.5 px-4 text-slate-600">{row.variant || <span className="text-slate-300">—</span>}</td>
                    <td className="py-2.5 px-4">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold text-[11px]">
                        {row.fuel_type || 'ANY'}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 font-medium">{row.state}</td>
                    <td className="py-2.5 px-4 text-right font-mono font-bold text-slate-700">{Number(row.cgst_percent)}%</td>
                    <td className="py-2.5 px-4 text-right font-mono font-bold text-slate-700">{Number(row.sgst_percent)}%</td>
                    <td className="py-2.5 px-4 text-center">
                      <span className={`inline-block px-2.5 py-0.5 rounded-full border text-[11px] font-black ${slabBadgeClass(row.total_gst_percent)}`}>
                        {Number(row.total_gst_percent)}%
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-slate-500">
                      {(row.vehicle_count || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-2.5 px-4 text-[11px] text-slate-400">{row.source}</td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(row)}
                          className="p-1.5 rounded-lg hover:bg-indigo-50 text-indigo-600 transition"
                          title="Edit CGST / SGST"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(row)}
                          className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600 transition"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 bg-slate-50/50">
          <span>
            Showing {rows.length} of {total.toLocaleString('en-IN')} mapped combinations (Page {page + 1} of {totalPages})
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white font-bold text-slate-700 disabled:opacity-40 flex items-center gap-1"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Prev
            </button>
            <button
              type="button"
              disabled={page + 1 >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white font-bold text-slate-700 disabled:opacity-40 flex items-center gap-1"
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <form
            onSubmit={handleSave}
            className="w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h3 className="text-base font-black text-slate-900">
                {form.id ? 'Edit Vehicle GST Rate' : 'Add New Model / Variant GST'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-xl hover:bg-slate-200 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              {/* Quick Slab Presets */}
              <div>
                <label className="text-[11px] font-extrabold text-slate-500 uppercase block mb-1.5">Quick GST Slab Preset</label>
                <div className="grid grid-cols-3 gap-2">
                  {PRESET_SLABS.map((s) => (
                    <button
                      key={s.total}
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, cgst_percent: s.cgst, sgst_percent: s.sgst }))}
                      className={`py-2 px-2 rounded-xl border text-[11px] font-black transition ${
                        Number(form.cgst_percent) + Number(form.sgst_percent) === s.total
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-600 block mb-1">OEM / Brand</label>
                  <input
                    type="text"
                    value={form.brand_name}
                    onChange={(e) => setForm({ ...form, brand_name: e.target.value })}
                    placeholder="e.g. HYUNDAI, TATA MOTORS, MG MOTORS"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 font-bold"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600 block mb-1">Model *</label>
                  <input
                    type="text"
                    required
                    value={form.model}
                    onChange={(e) => setForm({ ...form, model: e.target.value })}
                    placeholder="e.g. CRETA, NEXON, WINDSOR EV"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-600 block mb-1">Variant</label>
                  <input
                    type="text"
                    value={form.variant}
                    onChange={(e) => setForm({ ...form, variant: e.target.value })}
                    placeholder="e.g. SX (O) or leave blank / ALL"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 font-semibold"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600 block mb-1">Fuel Type</label>
                  <input
                    type="text"
                    value={form.fuel_type}
                    onChange={(e) => setForm({ ...form, fuel_type: e.target.value })}
                    placeholder="PETROL / DIESEL / CNG / EV"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] font-bold text-slate-600 block mb-1">State</label>
                  <input
                    type="text"
                    value={form.state}
                    onChange={(e) => setForm({ ...form, state: e.target.value })}
                    placeholder="Karnataka"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 font-bold"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600 block mb-1">CGST %</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="50"
                    value={form.cgst_percent}
                    onChange={(e) => setForm({ ...form, cgst_percent: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-slate-600 block mb-1">SGST %</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    max="50"
                    value={form.sgst_percent}
                    onChange={(e) => setForm({ ...form, sgst_percent: e.target.value })}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 font-mono font-bold"
                  />
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-between">
                <span className="font-bold text-indigo-800">Effective Total GST %</span>
                <span className="text-base font-black text-indigo-900">
                  {((Number(form.cgst_percent) || 0) + (Number(form.sgst_percent) || 0)).toFixed(2)}%
                </span>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">Notes</label>
                <input
                  type="text"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Optional note or policy reason"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200"
                />
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save to Database'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
