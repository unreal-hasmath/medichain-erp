"use client";
import React, { useState, useEffect } from 'react';
import { 
  Zap, Database, BellRing, Receipt, PackagePlus, 
  ShoppingCart, RefreshCw, Save, ShieldAlert
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import Swal from 'sweetalert2'; // <-- SWEETALERT IMPORTED

export default function AutomationSettingsPage() {
  const [isSaving, setIsSaving] = useState(false);
  const [settingsId, setSettingsId] = useState<string | null>(null);
  
  const [settings, setSettings] = useState({
    poToInvoice: true,
    invoiceToStock: true,
    posToStock: true,
    expiryAlerts: true,
    lowStockAlerts: true,
    autoBillNum: true,
    autoInvoiceNum: true
  });

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const { data, error } = await supabase.from('system_settings').select('*').limit(1).single();
      if (error && error.code !== 'PGRST116') throw error; 
      
      if (data) {
        setSettingsId(data.id);
        setSettings({
          poToInvoice: data.auto_po_to_invoice ?? true,
          invoiceToStock: data.auto_invoice_to_stock ?? true,
          posToStock: data.auto_pos_to_stock ?? true,
          expiryAlerts: data.enable_expiry_alerts ?? true,
          lowStockAlerts: data.enable_low_stock_alerts ?? true,
          autoBillNum: data.auto_generate_bill_num ?? true,
          autoInvoiceNum: data.auto_generate_invoice_num ?? true
        });
      }
    } catch (err) {
      console.error("Error fetching automation settings:", err);
    }
  };

  const handleToggle = (key: keyof typeof settings) => {
    setSettings({ ...settings, [key]: !settings[key] });
  };

  const handleSaveSettings = async () => {
    setIsSaving(true);
    try {
      const updates = {
        auto_po_to_invoice: settings.poToInvoice,
        auto_invoice_to_stock: settings.invoiceToStock,
        auto_pos_to_stock: settings.posToStock,
        enable_expiry_alerts: settings.expiryAlerts,
        enable_low_stock_alerts: settings.lowStockAlerts,
        auto_generate_bill_num: settings.autoBillNum,
        auto_generate_invoice_num: settings.autoInvoiceNum,
        updated_at: new Date().toISOString()
      };

      if (settingsId) {
        const { error } = await supabase.from('system_settings').update(updates).eq('id', settingsId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('system_settings').insert([updates]);
        if (error) throw error;
      }

      Swal.fire({
        title: 'Saved!',
        text: 'Automation Rules Saved Successfully to Database!\n\nThe system will now follow these background processes.',
        icon: 'success',
        background: '#0b1120',
        color: '#fff',
        confirmButtonColor: '#06b6d4'
      });
    } catch (error: any) {
      console.error("Error saving settings:", error);
      Swal.fire({ title: 'Error', text: `Failed to save automation rules: ${error.message}`, icon: 'error', background: '#0b1120', color: '#fff', confirmButtonColor: '#ef4444' });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-8 pb-20">
      
      {/* Header */}
      <header className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 border-b border-white/10 pb-6">
        <div>
          <h1 className="text-3xl font-bold text-white flex items-center gap-3">
            <Zap className="text-cyan-400 fill-cyan-400/20" size={32} /> System Automation
          </h1>
          <p className="text-gray-400 mt-2">Manage background processes, triggers, and auto-generations.</p>
        </div>
        <button 
          onClick={handleSaveSettings}
          disabled={isSaving}
          className="flex items-center gap-2 px-8 py-3 bg-cyan-500 text-black font-bold rounded-xl hover:bg-cyan-400 transition shadow-[0_0_15px_rgba(6,182,212,0.3)] disabled:opacity-70"
        >
          {isSaving ? <RefreshCw className="animate-spin" size={18} /> : <Save size={18} />}
          {isSaving ? 'Saving Rules...' : 'Save Automation Rules'}
        </button>
      </header>

      {/* Main Flow Visualization */}
      <div className="glass-card p-6 border-cyan-500/20 bg-gradient-to-br from-[#0b1120] to-[#0f172a]">
        <h2 className="text-white font-bold text-sm uppercase tracking-widest mb-6 flex items-center gap-2">
          <Database size={16} className="text-cyan-400"/> Core Database Flow
        </h2>
        
        <div className="flex flex-col md:flex-row items-center justify-between gap-4 text-center">
          <div className="flex-1 w-full bg-white/5 border border-white/10 p-4 rounded-xl relative">
             <ShoppingCart size={24} className="mx-auto text-blue-400 mb-2"/>
             <p className="text-white font-bold text-sm">1. Purchase Order</p>
             {settings.poToInvoice && <div className="hidden md:block absolute -right-6 top-1/2 -translate-y-1/2 text-cyan-400"><RefreshCw size={20} /></div>}
          </div>
          
          <div className={`flex-1 w-full p-4 rounded-xl border relative transition-all ${settings.poToInvoice ? 'bg-cyan-500/10 border-cyan-500/30 shadow-[0_0_15px_rgba(6,182,212,0.1)]' : 'bg-white/5 border-white/10 opacity-50'}`}>
             <Receipt size={24} className="mx-auto text-cyan-400 mb-2"/>
             <p className="text-white font-bold text-sm">2. Invoice (Receipt)</p>
             {settings.invoiceToStock && <div className="hidden md:block absolute -right-6 top-1/2 -translate-y-1/2 text-emerald-400"><RefreshCw size={20} /></div>}
          </div>

          <div className={`flex-1 w-full p-4 rounded-xl border relative transition-all ${settings.invoiceToStock ? 'bg-emerald-500/10 border-emerald-500/30 shadow-[0_0_15px_rgba(16,185,129,0.1)]' : 'bg-white/5 border-white/10 opacity-50'}`}>
             <PackagePlus size={24} className="mx-auto text-emerald-400 mb-2"/>
             <p className="text-white font-bold text-sm">3. Stock Inventory</p>
             {settings.posToStock && <div className="hidden md:block absolute -right-6 top-1/2 -translate-y-1/2 text-amber-400"><RefreshCw size={20} /></div>}
          </div>

          <div className={`flex-1 w-full p-4 rounded-xl border relative transition-all ${settings.posToStock ? 'bg-amber-500/10 border-amber-500/30 shadow-[0_0_15px_rgba(245,158,11,0.1)]' : 'bg-white/5 border-white/10 opacity-50'}`}>
             <ShoppingCart size={24} className="mx-auto text-amber-400 mb-2"/>
             <p className="text-white font-bold text-sm">4. POS Billing</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        
        {/* Automatic Processes Settings */}
        <div className="space-y-4">
          <h3 className="text-white font-bold flex items-center gap-2 mb-6">
            <RefreshCw size={18} className="text-emerald-400" /> Automatic Data Sync
          </h3>

          <div className="glass-card p-5 flex items-center justify-between border-white/5 hover:bg-white/5 transition rounded-xl">
            <div>
              <p className="text-white font-medium flex items-center gap-2">Purchase Save <span className="text-gray-500">→</span> Invoice Page</p>
              <p className="text-xs text-gray-400 mt-1">Automatically pushes PO items to goods receiving invoice.</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input type="checkbox" checked={settings.poToInvoice} onChange={() => handleToggle('poToInvoice')} className="sr-only peer" />
              <div className="w-11 h-6 bg-gray-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
            </label>
          </div>

          <div className="glass-card p-5 flex items-center justify-between border-white/5 hover:bg-white/5 transition rounded-xl">
            <div>
              <p className="text-white font-medium flex items-center gap-2">Invoice Save <span className="text-gray-500">→</span> Update Stock</p>
              <p className="text-xs text-gray-400 mt-1">Increases available inventory upon saving supplier invoice.</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input type="checkbox" checked={settings.invoiceToStock} onChange={() => handleToggle('invoiceToStock')} className="sr-only peer" />
              <div className="w-11 h-6 bg-gray-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
            </label>
          </div>

          <div className="glass-card p-5 flex items-center justify-between border-white/5 hover:bg-white/5 transition rounded-xl">
            <div>
              <p className="text-white font-medium flex items-center gap-2">Bill Save <span className="text-gray-500">→</span> Reduce Stock</p>
              <p className="text-xs text-gray-400 mt-1">Automatically deducts items from inventory during POS sale.</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input type="checkbox" checked={settings.posToStock} onChange={() => handleToggle('posToStock')} className="sr-only peer" />
              <div className="w-11 h-6 bg-gray-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-500"></div>
            </label>
          </div>
        </div>

        {/* Alerts & Generators Settings */}
        <div className="space-y-4">
          <h3 className="text-white font-bold flex items-center gap-2 mb-6">
            <BellRing size={18} className="text-blue-400" /> System Alerts & Generators
          </h3>

          <div className="glass-card p-5 flex items-center justify-between border-white/5 hover:bg-white/5 transition rounded-xl">
            <div>
              <p className="text-white font-medium flex items-center gap-2"><ShieldAlert size={16} className="text-red-400"/> Expiry Alerts</p>
              <p className="text-xs text-gray-400 mt-1">Enable automated push notifications for expiring batches.</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input type="checkbox" checked={settings.expiryAlerts} onChange={() => handleToggle('expiryAlerts')} className="sr-only peer" />
              <div className="w-11 h-6 bg-gray-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-500"></div>
            </label>
          </div>

          <div className="glass-card p-5 flex items-center justify-between border-white/5 hover:bg-white/5 transition rounded-xl">
            <div>
               <p className="text-white font-medium flex items-center gap-2"><ShieldAlert size={16} className="text-amber-400"/> Low Stock Alerts</p>
              <p className="text-xs text-gray-400 mt-1">Enable notifications when inventory drops below 20 units.</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input type="checkbox" checked={settings.lowStockAlerts} onChange={() => handleToggle('lowStockAlerts')} className="sr-only peer" />
              <div className="w-11 h-6 bg-gray-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-500"></div>
            </label>
          </div>

          <div className="glass-card p-5 flex items-center justify-between border-white/5 hover:bg-white/5 transition rounded-xl">
            <div>
              <p className="text-white font-medium">Auto Number Generation</p>
              <p className="text-xs text-gray-400 mt-1">Auto-generate POS Bill Numbers and Supplier Invoice Numbers.</p>
            </div>
            
            <div className="flex flex-col gap-3 min-w-[100px]">
              <div className="flex items-center justify-between">
                 <span className="text-[11px] text-gray-500 font-mono font-bold tracking-wider">BILL_NO</span>
                 <label className="relative inline-flex items-center cursor-pointer">
                  <input type="checkbox" checked={settings.autoBillNum} onChange={() => handleToggle('autoBillNum')} className="sr-only peer" />
                  <div className="w-9 h-5 bg-gray-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-cyan-500"></div>
                </label>
              </div>
              <div className="flex items-center justify-between">
                 <span className="text-[11px] text-gray-500 font-mono font-bold tracking-wider">INV_NO</span>
                 <label className="relative inline-flex items-center cursor-pointer">
                  <input type="checkbox" checked={settings.autoInvoiceNum} onChange={() => handleToggle('autoInvoiceNum')} className="sr-only peer" />
                  <div className="w-9 h-5 bg-gray-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-cyan-500"></div>
                </label>
              </div>
            </div>
          </div>

        </div>
      </div>
      
    </div>
  );
}