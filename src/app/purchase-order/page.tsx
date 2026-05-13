"use client";
import React, { useState, useEffect, useRef } from 'react';
import { 
  Plus, Search, Save, User, Building2, 
  Trash2, Edit3, Printer, AlertCircle,
  X, Download, Calendar, ChevronLeft, ChevronRight, UserPlus, RefreshCw, History
} from 'lucide-react';
import { supabase } from '../../lib/supabase'; 
import Swal from 'sweetalert2'; // <-- SWEETALERT IMPORTED

export default function PurchaseOrderPage() {
  // --- TABS & EDIT STATE ---
  const [activeTab, setActiveTab] = useState<'new' | 'history'>('new');
  const [savedOrders, setSavedOrders] = useState<any[]>([]);
  const [editingPOId, setEditingPOId] = useState<string | null>(null);

  // --- EXISTING STATES ---
  const [poNumber, setPoNumber] = useState<string>('Loading...');
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [medicinesMaster, setMedicinesMaster] = useState<any[]>([]);
  const [items, setItems] = useState<any[]>([]);
  const [supplier, setSupplier] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSupModalOpen, setIsSupModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [tableSearchTerm, setTableSearchTerm] = useState(''); 
  const [showMedDropdown, setShowMedDropdown] = useState(false);
  const [isFetching, setIsFetching] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const [form, setForm] = useState({ medicine_id: '', name: '', batch: '', qty: '', rate: '', gst: 12 });
  const [newSup, setNewSup] = useState({ name: '', phone: '' });
  const [error, setError] = useState('');

  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    generateNewPONumber();
    fetchInitialData();
  }, []);

  const generateNewPONumber = () => {
    setPoNumber(`PO-${new Date().getFullYear()}${new Date().getMonth() + 1}-00${Math.floor(Math.random() * 1000)}`);
  };

  const fetchInitialData = async () => {
    setIsFetching(true);
    try {
      const [supRes, medRes] = await Promise.all([
        supabase.from('suppliers').select('id, name'),
        supabase.from('medicines').select('id, name, gst_percentage')
      ]);
      if (supRes.data) setSuppliers(supRes.data);
      if (medRes.data) setMedicinesMaster(medRes.data);
    } catch (err) {
      console.error("Fetch Error:", err);
    } finally {
      setIsFetching(false);
    }
  };

  const fetchOrderHistory = async () => {
    setIsFetching(true);
    try {
      const { data, error } = await supabase
        .from('purchase_orders')
        .select(`
          id, po_number, po_date, status, grand_total, supplier_id,
          suppliers ( name ),
          purchase_order_items (
            id, quantity, rate, gst_percentage, total_amount, medicine_id,
            medicines ( name )
          )
        `)
        .order('created_at', { ascending: false });
      if (error) throw error;
      setSavedOrders(data || []);
    } catch (err) {
      console.error("History fetch error", err);
    } finally {
      setIsFetching(false);
    }
  };

  const handleEditSavedOrder = (order: any) => {
    setEditingPOId(order.id);
    setPoNumber(order.po_number);
    setSupplier(order.supplier_id);
    const mappedItems = order.purchase_order_items.map((item: any) => ({
      medicine_id: item.medicine_id,
      name: item.medicines?.name || 'Unknown',
      batch: '', 
      qty: item.quantity,
      rate: item.rate,
      gst: item.gst_percentage,
      amount: item.total_amount || (item.quantity * item.rate * (1 + item.gst_percentage / 100)).toFixed(2),
      date: order.po_date
    }));
    setItems(mappedItems);
    setActiveTab('new');
  };

  const liveQty = parseInt(form.qty as string) || 0;
  const liveRate = parseFloat(form.rate as string) || 0;
  const liveSubtotal = liveQty * liveRate;
  const liveTotal = liveSubtotal + (liveSubtotal * (form.gst / 100));

  const openModal = () => { setIsModalOpen(true); setSearchTerm(''); setShowMedDropdown(false); };
  const closeModal = () => { setIsModalOpen(false); setError(''); setForm({ medicine_id: '', name: '', batch: '', qty: '', rate: '', gst: 12 }); setSearchTerm(''); };

  const handleSaveSupplier = async () => {
    if (!newSup.name) return Swal.fire({ title: 'Missing Info', text: 'Enter Supplier Name!', icon: 'warning', background: '#0b1120', color: '#fff', confirmButtonColor: '#f59e0b' });
    const { data, error } = await supabase.from('suppliers').insert([newSup]).select();
    if (error) return Swal.fire({ title: 'Error', text: `Error adding supplier: ${error.message}`, icon: 'error', background: '#0b1120', color: '#fff', confirmButtonColor: '#ef4444' });
    if (data) {
      setSuppliers([...suppliers, data[0]]);
      setSupplier(data[0].id);
      setIsSupModalOpen(false);
      setNewSup({ name: '', phone: '' });
    }
  };

  const handleSelectMedicine = (med: any) => {
    setForm({ ...form, medicine_id: med.id, name: med.name, gst: med.gst_percentage || 12 });
    setSearchTerm(med.name);
    setShowMedDropdown(false);
  };

  const addItem = () => {
    setError('');
    if (!form.medicine_id) return setError("Select a medicine from the list!");
    if (!form.batch.trim()) return setError("Batch number required!");
    if (liveQty <= 0) return setError("Quantity required!");
    if (liveRate <= 0) return setError("Rate required!");

    const currentDate = new Date().toISOString().split('T')[0];
    setItems([{ ...form, qty: liveQty, rate: liveRate, amount: liveTotal.toFixed(2), date: currentDate }, ...items]);
    closeModal();
  };

  const deleteItem = (index: number) => {
    const actualIndex = (currentPage - 1) * (rowsPerPage === 999999 ? items.length : rowsPerPage) + index;
    setItems(items.filter((_, i) => i !== actualIndex));
  };

  const resetForm = () => {
    setItems([]);
    setSupplier('');
    setEditingPOId(null);
    generateNewPONumber();
  };

  const handleSaveOrder = async () => {
    if (!supplier) return Swal.fire({ title: 'Missing Info', text: '⚠️ Please select a supplier first.', icon: 'warning', background: '#0b1120', color: '#fff', confirmButtonColor: '#f59e0b' });
    if (items.length === 0) return Swal.fire({ title: 'Empty Order', text: '⚠️ No items added to the order.', icon: 'warning', background: '#0b1120', color: '#fff', confirmButtonColor: '#f59e0b' });

    setIsSaving(true);
    try {
      let currentPoId = editingPOId;
      if (editingPOId) {
        const { error: poErr } = await supabase.from('purchase_orders').update({ supplier_id: supplier }).eq('id', editingPOId);
        if (poErr) throw poErr;
        await supabase.from('purchase_order_items').delete().eq('po_id', editingPOId);
      } else {
        const { data: po, error: poErr } = await supabase.from('purchase_orders').insert([{ po_number: poNumber, supplier_id: supplier, status: 'Pending' }]).select().single();
        if (poErr) throw poErr;
        currentPoId = po.id;
      }

      const orderItems = items.map(item => ({
        po_id: currentPoId,
        medicine_id: item.medicine_id,
        quantity: parseInt(item.qty),
        rate: parseFloat(item.rate),
        gst_percentage: parseInt(item.gst)
      }));
      const { error: itemsErr } = await supabase.from('purchase_order_items').insert(orderItems);
      if (itemsErr) throw itemsErr;
      
      Swal.fire({
        title: 'Success!',
        text: `Purchase Order ${editingPOId ? 'Updated' : 'Saved'} Successfully! 🔥`,
        icon: 'success',
        background: '#0b1120',
        color: '#fff',
        confirmButtonColor: '#06b6d4'
      });
      resetForm();
    } catch (err: any) {
      console.error(err);
      Swal.fire({ title: 'Error', text: 'Failed to save Purchase Order.', icon: 'error', background: '#0b1120', color: '#fff', confirmButtonColor: '#ef4444' });
    } finally {
      setIsSaving(false);
    }
  };

  const filteredItems = items.filter(item => {
    const matchesSearch = (item.name?.toLowerCase() || '').includes(tableSearchTerm.toLowerCase()) || 
                          (item.batch?.toLowerCase() || '').includes(tableSearchTerm.toLowerCase());
    let matchesDate = true;
    if (fromDate && item.date) matchesDate = item.date >= fromDate;
    if (toDate && item.date) matchesDate = matchesDate && item.date <= toDate;
    return matchesSearch && matchesDate;
  });

  const rowsNum = rowsPerPage === 999999 ? filteredItems.length || 1 : rowsPerPage;
  const totalPages = Math.max(1, Math.ceil(filteredItems.length / rowsNum));
  const paginatedItems = filteredItems.slice((currentPage - 1) * rowsNum, currentPage * rowsNum);
  const pageNumbers = Array.from({length: totalPages}, (_, i) => i + 1);

  const filteredOptions = medicinesMaster.filter(m => m.name.toLowerCase().includes(searchTerm.toLowerCase().trim()));

  useEffect(() => {
    const handleClick = (e: MouseEvent) => { if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) setShowMedDropdown(false); };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6 pb-20 relative">
      <header className="flex justify-between items-end mb-4 print:hidden">
        <div>
          <h1 className="text-2xl font-bold mb-1 text-white flex items-center gap-2">
            <Building2 className="text-cyan-400" /> Purchase Order Management
          </h1>
          <p className="text-gray-400 text-sm italic">Hachuu, create new orders or manage saved ones.</p>
        </div>
      </header>

      {/* TABS */}
      <div className="flex gap-4 border-b border-white/10 pb-4 mb-6">
        <button 
          onClick={() => { setActiveTab('new'); if(!editingPOId) generateNewPONumber(); }} 
          className={`px-6 py-2.5 rounded-xl font-bold transition flex items-center gap-2 ${activeTab === 'new' ? 'bg-cyan-500 text-black glow-cyan' : 'bg-white/5 text-gray-400 hover:bg-white/10'}`}
        >
          <Plus size={18} /> {editingPOId ? 'Edit Order Details' : 'Create New PO'}
        </button>
        <button 
          onClick={() => { setActiveTab('history'); fetchOrderHistory(); }} 
          className={`px-6 py-2.5 rounded-xl font-bold transition flex items-center gap-2 ${activeTab === 'history' ? 'bg-cyan-500 text-black glow-cyan' : 'bg-white/5 text-gray-400 hover:bg-white/10'}`}
        >
          <History size={18} /> Saved Orders History
        </button>
      </div>

      {activeTab === 'history' ? (
        // HISTORY TAB
        <div className="glass-card overflow-hidden">
          <div className="p-6 border-b border-white/10 flex justify-between items-center bg-[#0b1120]">
             <h2 className="text-lg font-bold text-white flex items-center gap-2"><History className="text-cyan-400"/> Database Records</h2>
             <button onClick={fetchOrderHistory} className="text-gray-400 hover:text-cyan-400 flex items-center gap-1 text-sm"><RefreshCw size={14}/> Refresh</button>
          </div>
         
          <table className="w-full text-left text-sm text-gray-400">
            <thead className="bg-[#0b1120] border-b border-white/10 uppercase text-[10px] tracking-widest text-gray-300">
              <tr>
                <th className="px-6 py-4 w-12 text-center">S.No</th>
                <th className="px-6 py-4">PO Number</th>
                <th className="px-6 py-4">Date</th>
                <th className="px-6 py-4">Supplier</th>
                <th className="px-6 py-4 text-center">Status</th>
                <th className="px-6 py-4 text-right">Grand Total</th>
                <th className="px-6 py-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 bg-white/5">
              {isFetching ? (
                 <tr><td colSpan={7} className="px-6 py-12 text-center text-cyan-400 animate-pulse">Fetching records from Database...</td></tr>
              ) : savedOrders.map((order, index) => (
                <tr key={order.id} className="hover:bg-white/10 transition">
                  <td className="px-6 py-4 text-center text-gray-500 font-medium">{index + 1}</td>
                  <td className="px-6 py-4 text-white font-bold font-mono">{order.po_number}</td>
                  <td className="px-6 py-4">{order.po_date}</td>
                  <td className="px-6 py-4 text-gray-300">{order.suppliers?.name}</td>
                  <td className="px-6 py-4 text-center">
                    <span className="px-3 py-1 rounded-full text-[10px] uppercase tracking-wider font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                      {order.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right text-emerald-400 font-bold font-mono">₹{order.grand_total}</td>
                  <td className="px-6 py-4 text-center">
                    <button onClick={() => handleEditSavedOrder(order)} className="px-4 py-1.5 rounded-lg bg-blue-500/20 text-blue-400 hover:bg-blue-500/40 transition font-bold text-xs flex items-center gap-1 mx-auto">
                      <Edit3 size={14}/> Edit Order
                    </button>
                  </td>
                </tr>
              ))}
              {!isFetching && savedOrders.length === 0 && (
                <tr><td colSpan={7} className="px-6 py-16 text-center text-gray-500 italic">No purchase orders found in database.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        // NEW ORDER TAB
        <div className="space-y-6 animate-in fade-in duration-300">
          <div className="flex justify-end">
            <div className="glass-card px-6 py-2 border-cyan-500/30">
              <p className="text-[10px] text-gray-500 uppercase tracking-widest">{editingPOId ? 'Editing PO Number' : 'New PO Number'}</p>
              <p className="text-xl font-mono text-cyan-400 font-bold">{poNumber}</p>
            </div>
          </div>

          <div className="glass-card p-6 print:hidden">
            <label className="text-sm text-gray-400 font-medium mb-2 block">Supplier Selection</label>
            <div className="flex gap-4">
              <div className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-3 flex items-center gap-3">
                <User size={18} className="text-gray-500" />
                <select value={supplier} onChange={(e) => setSupplier(e.target.value)} className="bg-transparent border-none outline-none text-white w-full appearance-none">
                  <option value="" className="bg-[#0b1120]">-- Select Vendor --</option>
                  {suppliers.map(s => <option key={s.id} value={s.id} className="bg-[#0b1120]">{s.name}</option>)}
                </select>
              </div>
              <button onClick={() => setIsSupModalOpen(true)} className="px-6 py-3 border border-cyan-500/30 text-cyan-400 rounded-xl hover:bg-cyan-500/10 transition flex items-center gap-2 font-bold"><UserPlus size={18} /> Quick Add</button>
            </div>
          </div>

          <div className="flex justify-between items-center bg-white/5 p-4 rounded-t-xl border border-white/10 border-b-0 mt-8 relative print:hidden">
            <div className="flex items-center gap-4 w-1/2">
              <div className="flex-1 flex items-center bg-[#0b1120] border border-white/10 rounded-lg px-3 py-2 focus-within:border-cyan-500/50 transition">
                <Search size={16} className="text-gray-500 mr-2" />
                <input type="text" placeholder="Search items below..." value={tableSearchTerm} onChange={(e) => {setTableSearchTerm(e.target.value); setCurrentPage(1);}} className="bg-transparent border-none outline-none text-sm text-white w-full" />
              </div>
              <button onClick={() => setShowDatePicker(!showDatePicker)} className={`p-2 border border-white/10 rounded-lg transition ${showDatePicker || fromDate || toDate ? 'bg-cyan-500 text-black' : 'text-gray-400 hover:text-white hover:bg-white/5'}`}><Calendar size={18} /></button>
            </div>
            <div className="flex items-center gap-3">
              <button onClick={() => window.print()} className="flex items-center gap-2 px-4 py-2 border border-white/10 text-white rounded-lg hover:bg-white/5 transition text-sm"><Printer size={16} /> Print</button>
              <button onClick={openModal} className="flex items-center gap-2 px-4 py-2 bg-cyan-500 text-black font-bold rounded-lg hover:bg-cyan-400 transition text-sm glow-cyan"><Plus size={16} /> Add Medicine</button>
            </div>

            {/* DATE FILTER POPUP */}
            {showDatePicker && (
              <div className="absolute top-16 left-0 glass-card p-4 z-10 flex gap-4 bg-[#0b1120] border-cyan-500/30 animate-in fade-in zoom-in duration-200 shadow-2xl">
                <div>
                  <label className="text-xs text-gray-400 block mb-1">From Date</label>
                  <input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="bg-white/5 border border-white/10 rounded px-2 py-1 text-sm text-white [color-scheme:dark]" />
                </div>
                <div>
                  <label className="text-xs text-gray-400 block mb-1">To Date</label>
                  <input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="bg-white/5 border border-white/10 rounded px-2 py-1 text-sm text-white [color-scheme:dark]" />
                </div>
                <div className="flex items-end">
                  <button onClick={() => {setFromDate(''); setToDate('');}} className="text-xs text-red-400 hover:underline mb-1">Reset</button>
                </div>
              </div>
            )}
          </div>

          <div className="glass-card overflow-hidden rounded-t-none border-t-0">
            <table className="w-full text-left text-sm text-gray-400">
              <thead className="bg-[#0b1120] border-b border-white/10 uppercase text-[10px] tracking-widest text-gray-300">
                <tr>
                  <th className="px-6 py-4 w-12 text-center">S.No</th>
                  <th className="px-6 py-4">Medicine Name</th>
                  <th className="px-6 py-4">Batch Number</th>
                  <th className="px-6 py-4 text-center">Quantity</th>
                  <th className="px-6 py-4 text-right">Rate</th>
                  <th className="px-6 py-4 text-center">GST %</th>
                  <th className="px-6 py-4 text-right">Amount</th>
                  <th className="px-6 py-4 text-center print:hidden">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 bg-white/5">
                {paginatedItems.map((item, i) => (
                  <tr key={i} className="hover:bg-white/10 transition">
                    <td className="px-6 py-4 text-center text-gray-500 font-medium">{(currentPage - 1) * rowsNum + i + 1}</td>
                    <td className="px-6 py-4 text-white font-medium">{item.name}</td>
                    <td className="px-6 py-4 font-mono text-xs text-gray-400">{item.batch}</td>
                    <td className="px-6 py-4 text-center">{item.qty}</td>
                    <td className="px-6 py-4 text-right font-mono">₹{parseFloat(item.rate).toFixed(2)}</td>
                    <td className="px-6 py-4 text-center">{item.gst}%</td>
                    <td className="px-6 py-4 text-right text-cyan-400 font-bold font-mono">₹{item.amount}</td>
                    <td className="px-6 py-4 print:hidden text-center">
                      <button className="text-gray-500 hover:text-red-400 transition p-1" onClick={() => deleteItem(i)}><Trash2 size={16}/></button>
                    </td>
                  </tr>
                ))}
                {paginatedItems.length === 0 && (<tr><td colSpan={8} className="px-6 py-12 text-center text-gray-500 italic">No medicines found. Click '+ Add Medicine' to create your list.</td></tr>)}
              </tbody>
            </table>
            
            <div className="bg-[#0b1120] border-t border-white/10 p-4 flex justify-between items-center print:hidden">
              <div className="flex items-center gap-2 text-sm text-gray-400">
                <span>Show</span>
                <select value={rowsPerPage} onChange={(e) => {setRowsPerPage(Number(e.target.value)); setCurrentPage(1);}} className="bg-white/5 border border-white/10 rounded px-2 py-1 text-white outline-none">
                  <option value={10} className="bg-[#0b1120]">10</option>
                  <option value={50} className="bg-[#0b1120]">50</option>
                  <option value={999999} className="bg-[#0b1120]">All</option>
                </select>
                <span>entries</span>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1} className="p-2 border border-white/10 rounded-lg hover:bg-white/5 disabled:opacity-30 transition"><ChevronLeft size={16} /></button>
                <div className="flex gap-1">
                  {pageNumbers.map(num => (
                    <button key={num} onClick={() => setCurrentPage(num)} className={`px-3 py-1.5 rounded-lg text-xs font-bold transition border ${currentPage === num ? 'bg-cyan-500 text-black border-cyan-500 glow-cyan' : 'bg-white/5 text-gray-400 border-white/10 hover:border-white/30'}`}>{num}</button>
                  ))}
                </div>
                <button onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages || totalPages === 0} className="p-2 border border-white/10 rounded-lg hover:bg-white/5 disabled:opacity-30 transition"><ChevronRight size={16} /></button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between mt-8 pt-6 border-t border-white/10 print:hidden">
            <div className="flex gap-4">
                
                {/* SWEETALERT FOR DISCARD CONFIRMATION */}
                <button 
                  onClick={() => { 
                    Swal.fire({
                      title: 'Discard changes?',
                      text: "You won't be able to revert this!",
                      icon: 'warning',
                      showCancelButton: true,
                      confirmButtonColor: '#ef4444',
                      cancelButtonColor: '#374151',
                      confirmButtonText: 'Yes, discard it!',
                      background: '#0b1120',
                      color: '#fff'
                    }).then((result) => {
                      if (result.isConfirmed) {
                        resetForm();
                      }
                    });
                  }} 
                  className="px-6 py-3 rounded-xl border border-red-500/30 text-red-400 hover:bg-red-500/10 transition flex items-center gap-2 text-sm"
                >
                    <Trash2 size={18} /> {editingPOId ? 'Cancel Edit' : 'Discard Order'}
                </button>
            </div>
            <div className="flex items-center gap-6">
                <div className="text-right">
                  <p className="text-gray-400 text-xs uppercase tracking-widest">Grand Total</p>
                  <p className="text-3xl font-bold text-emerald-400 font-mono">₹{items.reduce((acc, curr) => acc + parseFloat(curr.amount), 0).toFixed(2)}</p>
                </div>
                <button onClick={handleSaveOrder} disabled={isSaving} className="px-8 py-4 rounded-xl bg-cyan-500 text-black font-bold hover:bg-cyan-400 transition flex items-center gap-2 glow-cyan text-lg">
                    {isSaving ? 'Saving...' : <><Save size={20} /> {editingPOId ? 'Update Order' : 'Save Order'}</>}
                </button>
            </div>
          </div>
        </div>
      )}

      {/* --- ADD MEDICINE MODAL --- */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[1000] flex items-center justify-center p-4 print:hidden">
          <div className="glass-card w-full max-w-2xl bg-[#0b1120] border-cyan-500/30 shadow-2xl scale-in-center overflow-visible">
            <div className="p-6 border-b border-white/10 flex justify-between items-center bg-white/5">
              <h2 className="text-xl font-bold text-white flex items-center gap-2"><Plus className="text-cyan-400"/> New Item Details</h2>
              <button onClick={closeModal} className="text-gray-400 hover:text-white transition"><X size={20} /></button>
            </div>
            <div className="p-6 space-y-4 overflow-visible">
              <div className="grid grid-cols-2 gap-4 overflow-visible">
                <div className="col-span-2 relative" ref={dropdownRef}>
                  <label className="text-[10px] text-gray-400 uppercase tracking-widest font-bold mb-1 block">Medicine Name *</label>
                  <input type="text" placeholder="Type medicine name from master list..." value={searchTerm} onChange={(e) => {setSearchTerm(e.target.value); setShowMedDropdown(true);}} onFocus={() => setShowMedDropdown(true)} className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white outline-none focus:border-cyan-500/50" />
                  {showMedDropdown && searchTerm && (
                    <div className="absolute w-full mt-1 bg-[#1e293b] border border-cyan-500/50 rounded-xl max-h-56 overflow-y-auto z-[99999] shadow-2xl">
                      {filteredOptions.length > 0 ? filteredOptions.map(med => (
                        <div key={med.id} onClick={() => handleSelectMedicine(med)} className="p-4 hover:bg-cyan-500/20 cursor-pointer text-white border-b border-white/5 flex justify-between items-center group transition">
                          <div className="font-bold group-hover:text-cyan-400">{med.name}</div>
                          <span className="text-[10px] bg-white/10 px-2 py-1 rounded text-gray-400 uppercase">Master List</span>
                        </div>
                      )) : <div className="p-4 text-center text-gray-500 text-xs italic">Medicine not found in database.</div>}
                    </div>
                  )}
                </div>
                <div><label className="text-[10px] text-gray-400 uppercase tracking-widest font-bold mb-1 block">Batch Number *</label><input value={form.batch} onChange={(e) => setForm({...form, batch: e.target.value.toUpperCase()})} type="text" className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white outline-none uppercase font-mono" placeholder="B.NO" /></div>
                <div><label className="text-[10px] text-gray-400 uppercase tracking-widest font-bold mb-1 block">GST (%)</label><select value={form.gst} onChange={(e) => setForm({...form, gst: parseInt(e.target.value)})} className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white outline-none"><option value="5" className="bg-[#0b1120]">5%</option><option value="12" className="bg-[#0b1120]">12%</option><option value="18" className="bg-[#0b1120]">18%</option></select></div>
                <div><label className="text-[10px] text-gray-400 uppercase tracking-widest font-bold mb-1 block">Quantity *</label><input value={form.qty} onChange={(e) => setForm({...form, qty: e.target.value})} type="number" className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white outline-none" placeholder="0" /></div>
                <div><label className="text-[10px] text-gray-400 uppercase tracking-widest font-bold mb-1 block">Rate (₹) *</label><input value={form.rate} onChange={(e) => setForm({...form, rate: e.target.value})} type="number" className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white outline-none font-mono" placeholder="0.00" /></div>
              </div>
              {error && <p className="text-red-400 text-xs font-bold">{error}</p>}
            </div>
            <div className="px-6 py-4 bg-white/5 border-t border-white/10 flex justify-between items-center">
              <div><p className="text-[10px] text-gray-500 uppercase tracking-widest">Item Subtotal</p><p className="text-2xl font-bold text-cyan-400 font-mono">₹{liveTotal.toFixed(2)}</p></div>
              <div className="flex gap-3">
                <button onClick={closeModal} className="px-6 py-2 rounded-lg border border-white/10 text-white hover:bg-white/10 transition font-bold">Cancel</button>
                <button onClick={addItem} className="px-6 py-2 rounded-lg bg-cyan-500 text-black font-bold hover:bg-cyan-400 transition glow-cyan">Add to List</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* --- ADD SUPPLIER MODAL --- */}
      {isSupModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[2000] flex items-center justify-center p-4">
          <div className="glass-card w-full max-w-md bg-[#0b1120] border-cyan-500/50 p-8 scale-in-center shadow-2xl">
            <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2"><UserPlus className="text-cyan-400"/> New Supplier</h2>
            <div className="space-y-4">
                <div><label className="text-[10px] text-gray-400 font-bold uppercase mb-1 block">Company Name *</label><input type="text" value={newSup.name} onChange={(e) => setNewSup({...newSup, name: e.target.value})} className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white outline-none focus:border-cyan-500/50" placeholder="e.g. Cipla Ltd" /></div>
                <div><label className="text-[10px] text-gray-400 font-bold uppercase mb-1 block">Phone</label><input type="text" value={newSup.phone} onChange={(e) => setNewSup({...newSup, phone: e.target.value})} className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white outline-none focus:border-cyan-500/50" placeholder="Contact number" /></div>
            </div>
            <div className="flex gap-4 justify-end mt-8">
              <button onClick={() => setIsSupModalOpen(false)} className="px-6 py-2 text-gray-400 hover:text-white font-bold transition">Cancel</button>
              <button onClick={handleSaveSupplier} className="px-8 py-2 bg-cyan-500 text-black font-bold rounded-lg hover:bg-cyan-400 transition">Save Vendor</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}