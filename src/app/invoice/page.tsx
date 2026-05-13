"use client";
import React, { useState, useEffect } from 'react';
import { 
  Save, FileText, PackageCheck, AlertCircle, 
  CheckCircle2, ChevronDown, Check
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import Swal from 'sweetalert2'; // <-- SWEETALERT IMPORTED

export default function InvoiceReceivingPage() {
  const [invoiceNumber, setInvoiceNumber] = useState<string>('');
  const [pendingPOs, setPendingPOs] = useState<any[]>([]);
  const [selectedPO, setSelectedPO] = useState<string>('');
  const [supplierName, setSupplierName] = useState<string>('');
  const [receivedItems, setReceivedItems] = useState<any[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    setInvoiceNumber(`INV-REC-${new Date().getFullYear()}-${Math.floor(Math.random() * 10000)}`);
    fetchPendingPOs();
  }, []);

  const fetchPendingPOs = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('purchase_orders')
        .select(`
          id, po_number, status,
          suppliers ( name ),
          purchase_order_items (
            id, quantity, rate, medicine_id,
            medicines ( name )
          )
        `)
        .eq('status', 'Pending');
      if (error) throw error;
      setPendingPOs(data || []);
    } catch (err: any) {
      console.error("Error fetching POs:", err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePOSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const poId = e.target.value;
    setSelectedPO(poId);
    if (poId) {
      const foundPO = pendingPOs.find(p => p.id === poId);
      if (foundPO) {
        setSupplierName(foundPO.suppliers?.name || 'Unknown Supplier');
        const loadedItems = foundPO.purchase_order_items.map((item: any) => ({
          medicine_id: item.medicine_id,
          name: item.medicines?.name || 'Unknown',
          batch: '', 
          orderedQty: item.quantity,
          receivedQty: item.quantity,
          remarks: '', 
          rate: item.rate || 0, 
          expiryDate: '' 
        }));
        setReceivedItems(loadedItems);
      }
    } else {
      setSupplierName('');
      setReceivedItems([]);
    }
  };

  const handleItemChange = (index: number, field: string, value: any) => {
    const updatedItems = [...receivedItems];
    updatedItems[index][field] = value;
    setReceivedItems(updatedItems);
  };

  const handleSaveInvoice = async () => {
    if (!selectedPO) return Swal.fire({ title: 'Missing Info', text: 'Select a PO first.', icon: 'warning', background: '#0b1120', color: '#fff', confirmButtonColor: '#f59e0b' });
    const missingInfo = receivedItems.some(item => !item.batch || !item.expiryDate);
    if (missingInfo) return Swal.fire({ title: 'Missing Details', text: 'Enter Batch and Expiry for all items.', icon: 'warning', background: '#0b1120', color: '#fff', confirmButtonColor: '#f59e0b' });

    setIsSaving(true);
    try {
      const { data: invData, error: invError } = await supabase
        .from('invoices')
        .insert({ invoice_number: invoiceNumber, po_id: selectedPO, total_amount: totalInvoiceValue })
        .select().single();
      if (invError) throw invError;

      for (const item of receivedItems) {
        if (item.receivedQty > 0) {
          await supabase.from('stocks').insert({
            medicine_id: item.medicine_id,
            batch_number: item.batch.toUpperCase(),
            expiry_date: `${item.expiryDate}-01`,
            available_quantity: item.receivedQty,
            purchase_price: item.rate,
            selling_price: item.rate * 1.2
          });
        }
      }

      await supabase.from('purchase_orders').update({ status: 'Received' }).eq('id', selectedPO);
      setShowSuccessModal(true);
    } catch (err) {
      console.error("Save Error:", err);
      Swal.fire({ title: 'Error', text: 'Failed to update stock.', icon: 'error', background: '#0b1120', color: '#fff', confirmButtonColor: '#ef4444' });
    } finally {
      setIsSaving(false);
    }
  };

  const resetFormAfterSave = () => {
    setShowSuccessModal(false);
    setSelectedPO('');
    setSupplierName('');
    setReceivedItems([]);
    setInvoiceNumber(`INV-REC-${new Date().getFullYear()}-${Math.floor(Math.random() * 10000)}`);
    fetchPendingPOs();
  };

  const totalInvoiceValue = receivedItems.reduce((acc, item) => acc + (item.receivedQty * item.rate), 0);

  return (
    <div className="p-8 max-w-[1600px] mx-auto space-y-6 pb-20 relative">
      <header className="flex justify-between items-end mb-8">
        <div>
          <h1 className="text-2xl font-bold mb-1 text-white flex items-center gap-2">
            <PackageCheck className="text-emerald-400" /> Goods Receipt
          </h1>
          <p className="text-gray-400 text-sm">Update inventory based on supplier delivery.</p>
        </div>
        <div className="text-right glass-card px-6 py-2 border-emerald-500/30">
          <p className="text-[10px] text-gray-500 uppercase tracking-widest">Invoice No</p>
          <p className="text-xl font-mono text-emerald-400 font-bold">{invoiceNumber}</p>
        </div>
      </header>

      <div className="glass-card p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <label className="text-sm text-gray-400 mb-2 block font-bold">Select Pending PO</label>
          <select 
            value={selectedPO} 
            onChange={handlePOSelect}
            className="w-full bg-[#0b1120] border border-white/10 rounded-xl px-4 py-3 text-white outline-none focus:border-emerald-500/50 cursor-pointer"
          >
            <option value="">{isLoading ? 'Loading POs...' : '-- Select Purchase Order --'}</option>
            {pendingPOs.map(po => (
              <option key={po.id} value={po.id} className="bg-[#0b1120]">{po.po_number} - {po.suppliers?.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-sm text-gray-400 mb-2 block font-bold">Supplier</label>
          <div className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-gray-300">{supplierName || '---'}</div>
        </div>
      </div>

      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full text-left text-sm text-gray-400 min-w-[1000px]">
            <thead className="bg-[#0b1120] border-b border-white/10 uppercase text-[10px] tracking-widest">
              <tr>
                <th className="px-4 py-4 w-12 text-center">S.No</th>
                <th className="px-4 py-4">Medicine</th>
                <th className="px-4 py-4">Batch No</th>
                <th className="px-4 py-4 text-center">Ordered</th>
                <th className="px-4 py-4 text-center">Received</th>
                <th className="px-4 py-4 text-center">Not Received</th>
                <th className="px-4 py-4">Remarks</th>
                <th className="px-4 py-4">Rate</th>
                <th className="px-4 py-4">Expiry Date</th>
                <th className="px-4 py-4 text-right">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 bg-white/5">
              {receivedItems.map((item, i) => {
                const missingQty = Math.max(0, item.orderedQty - item.receivedQty);
                return (
                  <tr key={i} className="hover:bg-white/10 transition">
                    <td className="px-4 py-4 text-center text-gray-500 font-medium">{i + 1}</td>
                    <td className="px-4 py-4 text-white font-medium">{item.name}</td>
                    <td className="px-4 py-4">
                      <input 
                        type="text" 
                        placeholder="BATCH"
                        value={item.batch}
                        onChange={(e) => handleItemChange(i, 'batch', e.target.value.toUpperCase())}
                        className="w-full min-w-[100px] bg-[#0b1120] border border-white/10 rounded-lg px-2 py-1.5 text-center text-white outline-none focus:border-emerald-500/50 transition"
                      />
                    </td>
                    <td className="px-4 py-4 text-center font-bold text-gray-400">{item.orderedQty}</td>
                    <td className="px-4 py-4 text-center">
                      <input 
                        type="number" 
                        value={item.receivedQty}
                        onChange={(e) => handleItemChange(i, 'receivedQty', parseInt(e.target.value) || 0)}
                        max={item.orderedQty}
                        min="0"
                        className="w-full max-w-[80px] mx-auto bg-[#0b1120] border border-white/10 rounded-lg px-2 py-1.5 text-center text-emerald-400 font-bold outline-none focus:border-emerald-500/50 transition"
                      />
                    </td>
                    <td className="px-4 py-4 text-center font-bold text-red-400">
                      {missingQty > 0 ? missingQty : '-'}
                    </td>
                    <td className="px-4 py-4">
                      <input 
                        type="text" 
                        placeholder={missingQty > 0 ? "Reason for missing..." : "-"}
                        value={item.remarks}
                        onChange={(e) => handleItemChange(i, 'remarks', e.target.value)}
                        disabled={missingQty === 0}
                        className={`w-full min-w-[140px] bg-[#0b1120] border border-white/10 rounded-lg px-3 py-1.5 text-white outline-none transition ${missingQty === 0 ? 'opacity-30 cursor-not-allowed' : 'focus:border-red-400/50'}`}
                      />
                    </td>
                    <td className="px-4 py-4">₹{item.rate.toFixed(2)}</td>
                    <td className="px-4 py-4">
                      <input 
                        type="month" 
                        value={item.expiryDate}
                        onChange={(e) => handleItemChange(i, 'expiryDate', e.target.value)}
                        className="bg-[#0b1120] border border-white/10 rounded-lg px-2 py-1.5 text-white outline-none focus:border-emerald-500/50 transition [color-scheme:dark]"
                      />
                    </td>
                    <td className="px-4 py-4 text-right text-emerald-400 font-bold">₹{(item.receivedQty * item.rate).toFixed(2)}</td>
                  </tr>
                );
              })}
              {receivedItems.length === 0 && (
                <tr>
                  <td colSpan={10} className="px-6 py-12 text-center text-gray-500 italic">Select a Purchase Order to view items.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex justify-end pt-6">
          <div className="flex items-center gap-8">
            <div className="text-right">
              <p className="text-gray-400 text-xs uppercase">Total Bill Value</p>
              <p className="text-3xl font-bold text-emerald-400">₹{totalInvoiceValue.toFixed(2)}</p>
            </div>
            <button 
              onClick={handleSaveInvoice} 
              disabled={!selectedPO || isSaving}
              className={`px-10 py-4 rounded-xl font-bold transition shadow-lg ${selectedPO ? 'bg-emerald-500 text-black hover:bg-emerald-400 hover:shadow-emerald-500/20' : 'bg-white/5 text-gray-500 cursor-not-allowed'}`}
            >
              {isSaving ? 'Processing...' : 'Confirm Goods Receipt'}
            </button>
          </div>
      </div>

      {showSuccessModal && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="glass-card bg-[#0b1120] p-10 text-center border-emerald-500/50 max-w-sm scale-in-center">
            <CheckCircle2 size={50} className="text-emerald-400 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-white mb-6">Inventory Updated! 🔥</h2>
            <button onClick={resetFormAfterSave} className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 transition text-black rounded-xl font-bold">Continue</button>
          </div>
        </div>
      )}
    </div>
  );
}