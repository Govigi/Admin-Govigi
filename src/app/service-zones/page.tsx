"use client";
import React, { useState, useEffect, useMemo } from "react";
import axios from "axios";
import { ServiceZoneUrl } from "@/src/libs/utils/API/endpoints";
import ServiceRangeSelector from "@/src/components/ServiceRangeSelector";
import { PlusIcon, TrashIcon, PencilIcon, XMarkIcon, ChevronDownIcon, MagnifyingGlassIcon } from "@heroicons/react/24/outline";
import { gooeyToast } from "goey-toast";

const GOOGLE_MAPS_API_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "";

type Zone = {
  _id: string;
  name: string;
  h3Cells: string[];
  status: string;
};

type ZoneProduct = {
  _id: string;
  name: string;
  defaultPrice: number;
  image: string;
  zoneBasePrice: number | null;
  zoneCommission: number | null;
};

type LocalPricing = {
  basePrice: string;
  commissionPercentage: string;
};

export default function ServiceZonesPage() {
  const [zones, setZones] = useState<Zone[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [editingZone, setEditingZone] = useState<Zone | null>(null);
  const [formName, setFormName] = useState("");
  const [formHexagons, setFormHexagons] = useState<string[]>([]);
  const [formStatus, setFormStatus] = useState("active");
  const [showForm, setShowForm] = useState(false);

  const [selectedZoneId, setSelectedZoneId] = useState("");
  const [zoneProducts, setZoneProducts] = useState<ZoneProduct[]>([]);
  const [localPricing, setLocalPricing] = useState<Record<string, LocalPricing>>({});
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [savingPricing, setSavingPricing] = useState(false);
  const [pricingExpanded, setPricingExpanded] = useState(false);
  const [productSearch, setProductSearch] = useState("");

  useEffect(() => {
    document.title = "Service Zones - Admin | Govigi";
    loadZones();
  }, []);

  const loadZones = async () => {
    setLoading(true);
    try {
      const { data } = await axios.get(ServiceZoneUrl.getAll);
      setZones(data);
    } catch (err) {
      console.error("Failed to load zones:", err);
    } finally {
      setLoading(false);
    }
  };

  const openCreateForm = () => {
    setEditingZone(null);
    setFormName("");
    setFormHexagons([]);
    setFormStatus("active");
    setShowForm(true);
  };

  const openEditForm = (zone: Zone) => {
    setEditingZone(zone);
    setFormName(zone.name);
    setFormHexagons([...zone.h3Cells]);
    setFormStatus(zone.status);
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingZone(null);
  };

  const handleSaveZone = async () => {
    if (!formName.trim()) {
      gooeyToast.error("Zone name is required.");
      return;
    }
    setSaving(true);
    try {
      if (editingZone) {
        await axios.put(ServiceZoneUrl.update(editingZone._id), { name: formName, h3Cells: formHexagons, status: formStatus });
        gooeyToast.success("Zone updated.");
      } else {
        await axios.post(ServiceZoneUrl.create, { name: formName, h3Cells: formHexagons, status: formStatus });
        gooeyToast.success("Zone created.");
      }
      closeForm();
      loadZones();
    } catch (err: any) {
      gooeyToast.error(err.response?.data?.message || "Failed to save zone.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteZone = async (id: string) => {
    if (!confirm("Delete this zone? Product zone pricing for this zone will also be removed.")) return;
    try {
      await axios.delete(ServiceZoneUrl.delete(id));
      gooeyToast.success("Zone deleted.");
      if (selectedZoneId === id) {
        setSelectedZoneId("");
        setZoneProducts([]);
        setLocalPricing({});
      }
      loadZones();
    } catch (err: any) {
      gooeyToast.error(err.response?.data?.message || "Failed to delete zone.");
    }
  };

  const handleZoneSelect = async (zoneId: string) => {
    setSelectedZoneId(zoneId);
    setProductSearch("");
    if (!zoneId) {
      setZoneProducts([]);
      setLocalPricing({});
      return;
    }
    setLoadingProducts(true);
    try {
      const { data } = await axios.get(ServiceZoneUrl.getZoneProducts(zoneId));
      setZoneProducts(data);
      const pricing: Record<string, LocalPricing> = {};
      data.forEach((p: ZoneProduct) => {
        if (p.zoneBasePrice !== null) {
          pricing[p._id] = {
            basePrice: String(p.zoneBasePrice),
            commissionPercentage: String(p.zoneCommission ?? 0),
          };
        }
      });
      setLocalPricing(pricing);
    } catch (err) {
      setZoneProducts([]);
      setLocalPricing({});
    } finally {
      setLoadingProducts(false);
    }
  };

  const updateField = (productId: string, field: "basePrice" | "commissionPercentage", value: string) => {
    setLocalPricing(prev => ({
      ...prev,
      [productId]: {
        basePrice: prev[productId]?.basePrice || "",
        commissionPercentage: prev[productId]?.commissionPercentage || "",
        [field]: value,
      }
    }));
  };

  const clearProductPricing = (productId: string) => {
    setLocalPricing(prev => {
      const next = { ...prev };
      delete next[productId];
      return next;
    });
  };

  const handleSavePricing = async () => {
    if (!selectedZoneId) return;
    setSavingPricing(true);
    try {
      const pricing = zoneProducts.map(p => {
        const entry = localPricing[p._id];
        return {
          productId: p._id,
          basePrice: entry ? Number(entry.basePrice) || 0 : 0,
          commissionPercentage: entry ? Number(entry.commissionPercentage) || 0 : 0,
        };
      });
      await axios.put(ServiceZoneUrl.bulkSetZonePricing(selectedZoneId), { pricing });
      gooeyToast.success("Zone pricing saved.");
    } catch (err: any) {
      gooeyToast.error(err.response?.data?.message || "Failed to save pricing.");
    } finally {
      setSavingPricing(false);
    }
  };

  const filteredProducts = useMemo(() => {
    if (!productSearch.trim()) return zoneProducts;
    const q = productSearch.toLowerCase();
    return zoneProducts.filter(p => p.name.toLowerCase().includes(q));
  }, [zoneProducts, productSearch]);

  const pricedCount = useMemo(() => Object.keys(localPricing).filter(k => Number(localPricing[k]?.basePrice) > 0).length, [localPricing]);
  const selectedZoneName = useMemo(() => zones.find(z => z._id === selectedZoneId)?.name || "", [zones, selectedZoneId]);

  return (
    <div className="min-h-screen bg-white p-4 md:p-8 font-mono text-gray-900 w-full max-w-[100vw] overflow-x-hidden">
      <div className="mb-8 border-b border-gray-200 pb-6">
        <h1 className="text-xl font-bold uppercase tracking-widest text-[#10b981]">Service Zones</h1>
        <p className="text-xs text-gray-400 mt-1">Zone-Based Product Pricing Configuration</p>
      </div>

      {loading ? (
        <div className="py-20 text-center text-xs uppercase tracking-widest text-gray-400">Loading Zones...</div>
      ) : (
        <div className="max-w-7xl space-y-12">

          {/* Zone List */}
          <div>
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xs font-bold uppercase tracking-widest text-[#10b981] border-l-4 border-[#10b981] pl-3">
                01. Service Zones
              </h2>
              <div className="flex items-center gap-3">
                <span className="text-[10px] uppercase tracking-widest bg-gray-100 px-3 py-1 text-gray-500 font-bold">
                  {zones.length} Zone{zones.length !== 1 ? "s" : ""}
                </span>
                <button
                  onClick={openCreateForm}
                  className="flex h-9 items-center gap-2 bg-black px-5 text-[10px] font-bold uppercase tracking-[0.2em] text-white hover:bg-[#10b981] transition-all"
                >
                  <PlusIcon className="h-4 w-4" />
                  New Zone
                </button>
              </div>
            </div>

            <div className="border border-gray-200">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-5 py-3 text-left text-[10px] font-bold text-gray-500 uppercase tracking-widest">Zone Name</th>
                    <th className="px-5 py-3 text-left text-[10px] font-bold text-gray-500 uppercase tracking-widest">H3 Cells</th>
                    <th className="px-5 py-3 text-left text-[10px] font-bold text-gray-500 uppercase tracking-widest">Status</th>
                    <th className="px-5 py-3 text-right text-[10px] font-bold text-gray-500 uppercase tracking-widest">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 bg-white">
                  {zones.length > 0 ? zones.map((zone) => (
                    <tr key={zone._id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-5 py-4 text-xs font-bold text-gray-900 uppercase">{zone.name}</td>
                      <td className="px-5 py-4 text-xs text-gray-500 font-mono">{zone.h3Cells.length} cells</td>
                      <td className="px-5 py-4">
                        <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 ${zone.status === "active" ? "bg-emerald-50 text-emerald-600" : "bg-gray-100 text-gray-400"}`}>
                          {zone.status}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="flex justify-end gap-2">
                          <button onClick={() => openEditForm(zone)} className="text-gray-400 hover:text-black transition-colors p-1" title="Edit">
                            <PencilIcon className="w-4 h-4" />
                          </button>
                          <button onClick={() => handleDeleteZone(zone._id)} className="text-gray-400 hover:text-red-600 transition-colors p-1" title="Delete">
                            <TrashIcon className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )) : (
                    <tr>
                      <td colSpan={4} className="px-6 py-10 text-center text-xs text-gray-500 uppercase tracking-widest">
                        No zones created yet
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Zone Create/Edit Form */}
          {showForm && (
            <div className="border border-gray-200 bg-gray-50/30 p-6 space-y-6">
              <div className="flex justify-between items-center">
                <h2 className="text-xs font-bold uppercase tracking-widest text-[#10b981] border-l-4 border-[#10b981] pl-3">
                  {editingZone ? "Edit Zone" : "Create New Zone"}
                </h2>
                <button onClick={closeForm} className="text-gray-400 hover:text-black transition-colors">
                  <XMarkIcon className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-end">
                <div className="md:col-span-5">
                  <label className="block text-xs uppercase tracking-wider text-gray-500 mb-1">Zone Name</label>
                  <input
                    type="text"
                    placeholder="ENTER ZONE NAME"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="block w-full border-b border-gray-300 bg-transparent py-2 px-0 text-sm focus:border-black focus:ring-0 focus:outline-none transition-colors placeholder-gray-300 uppercase"
                  />
                </div>
                <div className="md:col-span-3">
                  <label className="block text-xs uppercase tracking-wider text-gray-500 mb-1">Status</label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value)}
                    className="block w-full border-b border-gray-300 bg-transparent py-2 px-0 text-sm focus:border-black focus:ring-0 focus:outline-none uppercase"
                  >
                    <option value="active">ACTIVE</option>
                    <option value="inactive">INACTIVE</option>
                  </select>
                </div>
                <div className="md:col-span-4 flex gap-2">
                  <button
                    onClick={handleSaveZone}
                    disabled={saving}
                    className="flex-1 bg-black text-white px-6 py-2 text-xs uppercase tracking-widest hover:bg-[#10b981] disabled:opacity-50 transition-colors h-[38px]"
                  >
                    {saving ? "SAVING..." : editingZone ? "UPDATE ZONE" : "CREATE ZONE"}
                  </button>
                  <button onClick={closeForm} className="px-4 py-2 text-xs uppercase tracking-widest border border-gray-200 text-gray-400 hover:text-black hover:border-black transition-colors h-[38px]">
                    CANCEL
                  </button>
                </div>
              </div>

              <div>
                <div className="flex justify-between items-center mb-4">
                  <label className="text-xs uppercase tracking-wider text-gray-500 font-bold">Select H3 Hexagon Cells for This Zone</label>
                  <span className="text-[10px] uppercase tracking-widest bg-gray-100 px-3 py-1 text-gray-500 font-bold">
                    {formHexagons.length} cells selected
                  </span>
                </div>
                <ServiceRangeSelector
                  center={{ lat: 17.3850, lng: 78.4867 }}
                  selectedHexagons={formHexagons}
                  onChange={(hexagons) => setFormHexagons(hexagons)}
                  apiKey={GOOGLE_MAPS_API_KEY}
                />
              </div>
            </div>
          )}

          {/* Zone Product Pricing — Select zone, see all products */}
          <div>
            <button
              onClick={() => setPricingExpanded(!pricingExpanded)}
              className="flex items-center gap-2 w-full mb-6"
            >
              <h2 className="text-xs font-bold uppercase tracking-widest text-[#10b981] border-l-4 border-[#10b981] pl-3">
                02. Zone Product Pricing
              </h2>
              <ChevronDownIcon className={`w-4 h-4 text-gray-400 transition-transform ${pricingExpanded ? "rotate-180" : ""}`} />
            </button>

            {pricingExpanded && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row gap-4 items-end">
                  <div className="flex-1 max-w-md">
                    <label className="block text-xs uppercase tracking-wider text-gray-500 mb-1">Select Zone</label>
                    <select
                      value={selectedZoneId}
                      onChange={(e) => handleZoneSelect(e.target.value)}
                      className="block w-full border-b border-gray-300 bg-transparent py-2 px-0 text-sm focus:border-black focus:ring-0 focus:outline-none uppercase"
                    >
                      <option value="">-- SELECT ZONE --</option>
                      {zones.filter(z => z.status === "active").map(z => (
                        <option key={z._id} value={z._id}>{z.name}</option>
                      ))}
                    </select>
                  </div>
                  {selectedZoneId && (
                    <span className="text-[10px] uppercase tracking-widest bg-emerald-50 px-3 py-1 text-emerald-600 font-bold">
                      {pricedCount} / {zoneProducts.length} priced
                    </span>
                  )}
                </div>

                {selectedZoneId && (
                  <>
                    <p className="text-xs text-gray-400 uppercase tracking-wide">
                      Set base price & commission for products in <strong className="text-gray-900">{selectedZoneName}</strong>. Empty = uses default product price.
                    </p>

                    {/* Product search */}
                    <div className="relative max-w-sm">
                      <MagnifyingGlassIcon className="absolute left-0 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input
                        type="text"
                        placeholder="FILTER PRODUCTS..."
                        value={productSearch}
                        onChange={(e) => setProductSearch(e.target.value)}
                        className="w-full pl-6 pr-4 py-2 border-b border-gray-200 text-[10px] uppercase font-bold tracking-wider focus:outline-none focus:border-black transition-colors bg-transparent placeholder-gray-300"
                      />
                    </div>

                    {loadingProducts ? (
                      <div className="py-8 text-center text-xs uppercase tracking-widest text-gray-400">Loading products...</div>
                    ) : (
                      <div className="border border-gray-200 max-h-[60vh] overflow-y-auto">
                        <table className="min-w-full divide-y divide-gray-200">
                          <thead className="bg-gray-50 sticky top-0 z-10">
                            <tr>
                              <th className="px-5 py-3 text-left text-[10px] font-bold text-gray-500 uppercase tracking-widest">Product</th>
                              <th className="px-5 py-3 text-left text-[10px] font-bold text-gray-500 uppercase tracking-widest">Default Price</th>
                              <th className="px-5 py-3 text-left text-[10px] font-bold text-gray-500 uppercase tracking-widest">Zone Base Price (₹)</th>
                              <th className="px-5 py-3 text-left text-[10px] font-bold text-gray-500 uppercase tracking-widest">Zone Commission (%)</th>
                              <th className="px-5 py-3 text-left text-[10px] font-bold text-gray-500 uppercase tracking-widest">Zone Customer Price</th>
                              <th className="px-5 py-3 text-right text-[10px] font-bold text-gray-500 uppercase tracking-widest w-12"></th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100 bg-white">
                            {filteredProducts.map(p => {
                              const entry = localPricing[p._id];
                              const bp = Number(entry?.basePrice) || 0;
                              const comm = Number(entry?.commissionPercentage) || 0;
                              const cp = bp > 0 ? Number((bp + (bp * comm) / 100).toFixed(2)) : 0;
                              const hasOverride = entry && bp > 0;
                              return (
                                <tr key={p._id} className={`transition-colors ${hasOverride ? "bg-emerald-50/40" : "hover:bg-gray-50"}`}>
                                  <td className="px-5 py-3 text-xs font-bold text-gray-900">{p.name}</td>
                                  <td className="px-5 py-3 text-xs text-gray-500">₹{p.defaultPrice}</td>
                                  <td className="px-5 py-3">
                                    <input
                                      type="number"
                                      min="0"
                                      step="0.01"
                                      value={entry?.basePrice ?? ""}
                                      onChange={(e) => updateField(p._id, "basePrice", e.target.value)}
                                      placeholder="—"
                                      className="w-24 border-b border-gray-200 bg-transparent py-1 px-0 text-xs focus:border-black focus:ring-0 focus:outline-none placeholder-gray-300"
                                    />
                                  </td>
                                  <td className="px-5 py-3">
                                    <input
                                      type="number"
                                      min="0"
                                      step="0.1"
                                      value={entry?.commissionPercentage ?? ""}
                                      onChange={(e) => updateField(p._id, "commissionPercentage", e.target.value)}
                                      placeholder="—"
                                      className="w-20 border-b border-gray-200 bg-transparent py-1 px-0 text-xs focus:border-black focus:ring-0 focus:outline-none placeholder-gray-300"
                                    />
                                  </td>
                                  <td className="px-5 py-3 text-xs font-bold text-gray-900">
                                    {cp > 0 ? `₹${cp}` : <span className="text-gray-300">—</span>}
                                  </td>
                                  <td className="px-5 py-3 text-right">
                                    {hasOverride && (
                                      <button onClick={() => clearProductPricing(p._id)} className="text-gray-300 hover:text-red-500 transition-colors p-1" title="Clear Override">
                                        <XMarkIcon className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                            {filteredProducts.length === 0 && (
                              <tr>
                                <td colSpan={6} className="px-6 py-10 text-center text-xs text-gray-400 uppercase tracking-widest">
                                  {productSearch ? "No products match filter" : "No active products found"}
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {zoneProducts.length > 0 && (
                      <div className="flex justify-end pt-2">
                        <button
                          onClick={handleSavePricing}
                          disabled={savingPricing}
                          className="bg-black text-white px-8 py-3 text-xs uppercase tracking-widest hover:bg-[#10b981] disabled:opacity-50 transition-colors"
                        >
                          {savingPricing ? "SAVING..." : "SAVE ZONE PRICING"}
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>

        </div>
      )}
    </div>
  );
}
