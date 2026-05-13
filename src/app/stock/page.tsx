"use client";
import React, { useState, useEffect, useRef } from 'react';
import { 
  Package, Search, Plus, Edit3, Trash2, History, 
  AlertTriangle, CheckCircle2, AlertCircle, X, ChevronLeft, ChevronRight, Download, Printer 
} from 'lucide-react';
import { supabase } from '../../lib/supabase'; 

export default function StockManagementPage() {
  const [stocks, setStocks] = useState<any[]>([]);
  const [medicinesMaster, setMedicinesMaster] = useState<any[]>([]); 
  const [isLoading, setIsLoading] = useState(true); 
  const [searchTerm, setSearchTerm] = useState('');
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [showMedDropdown, setShowMedDropdown] = useState(false); 
  
  const [currentStock, setCurrentStock] = useState<any>(null);
  const [form, setForm] = useState({ medicine_id: '', name: '', batch: '', qty: '', expiry: '', purchasePrice: '', sellingPrice: '' });
  const [error, setError] = useState('');

  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchStocks();
    fetchMedicinesMaster(); 
  }, []);

  const fetchMedicinesMaster = async () => {
    try {
      const { data, error } = await supabase.from('medicines').select('id, name');
      if (error) throw error;
      if (data) setMedicinesMaster(data);
    } catch (error) {
      console.error("Error fetching medicines master:", error);
    }
  };

  const fetchStocks = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('stocks')
        .select(`
          id, batch_number, available_quantity, expiry_date, purchase_price, selling_price,
          medicines ( id, name )
        `);
      if (error) throw error;

      if (data) {
        const formatted = data.map((item: any) => ({
          id: item.id,
          medicine_id: item.medicines?.id || item.medicines?.[0]?.id,
          name: item.medicines?.name || item.medicines?.[0]?.name || 'Unknown',
          batch: item.batch_number,
          qty: item.available_quantity,
          expiry: item.expiry_date,
          purchasePrice: item.purchase_price,
          sellingPrice: item.selling_price,
          history: [] 
        }));
        setStocks(formatted);
      }
    } catch (error) {
      console.error("Error fetching stocks:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const getStockStatus = (qty: number) => {
    if (qty === 0) return { label: "Out of Stock", color: "text-red-400 bg-red-500/10 border-red-500/20", icon: <AlertCircle size={14}/> };
    if (qty <= 20) return { label: "Low Stock", color: "text-amber-400 bg-amber-500/10 border-amber-500/20", icon: <AlertTriangle size={14}/> };
    return { label: "In Stock", color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20", icon: <CheckCircle2 size={14}/> };
  };

  const getExpiryStatus = (expiryDate: string) => {
    const today = new Date();
    const expDate = new Date(expiryDate);
    const monthsDiff = (expDate.getFullYear() - today.getFullYear()) * 12 + (expDate.getMonth() - today.getMonth());
    if (monthsDiff <= 0) return { color: "text-red-400", warning: "Expired!" };
    if (monthsDiff <= 3) return { color: "text-amber-400", warning: "Expiring Soon" };
    return { color: "text-gray-300", warning: "" };
  };

  const handleMedicineSelect = (medicine: any) => {
    const existingStock = stocks.find(s => s.medicine_id === medicine.id);
    setForm({
      ...form,
      medicine_id: medicine.id,
      name: medicine.name,
      purchasePrice: existingStock ? existingStock.purchasePrice : '',
      sellingPrice: existingStock ? existingStock.sellingPrice : ''
    });
    setShowMedDropdown(false);
  };

  const handleAddStock = async () => {
    setError('');
    if (!form.medicine_id) return setError("Please select a Medicine Name from the dropdown list.");
    if (!form.batch || !form.qty || !form.expiry || !form.purchasePrice || !form.sellingPrice) {
      return setError("All fields are required!");
    }
    
    const formattedDate = form.expiry.length === 7 ? `${form.expiry}-01` : form.expiry;

    try {
      const { error: insertError } = await supabase.from('stocks').insert({
        medicine_id: form.medicine_id,
        batch_number: form.batch.toUpperCase(),
        available_quantity: parseInt(form.qty as string),
        expiry_date: formattedDate,
        purchase_price: parseFloat(form.purchasePrice as string),
        selling_price: parseFloat(form.sellingPrice as string)
      });
      if (insertError) {
        console.error("Supabase Error Details:", insertError);
        throw insertError;
      }

      setIsAddModalOpen(false);
      setForm({ medicine_id: '', name: '', batch: '', qty: '', expiry: '', purchasePrice: '', sellingPrice: '' });
      fetchStocks();
      alert("Stock successfully added to Database! 🔥");

    } catch (err: any) {
      console.error("DB Insert Error:", err);
      setError(`DB Error: ${err.message || "Failed to save to database."}`);
    }
  };

  const handleEditStock = () => {
    setError('');
    const updatedStocks = stocks.map(s => s.id === currentStock.id ? { ...currentStock } : s);
    setStocks(updatedStocks);
    setIsEditModalOpen(false);
  };

  const handleDeleteStock = async (id: number) => {
    if(confirm("Are you sure you want to remove this stock completely?")) {
      try {
        await supabase.from('stocks').delete().eq('id', id);
        setStocks(stocks.filter(s => s.id !== id));
      } catch (e) {
        alert("Failed to delete from DB.");
      }
    }
  };

  const exportToCSV = () => {
    const headers = ['Medicine Name', 'Batch Number', 'Available Quantity', 'Expiry Date', 'Purchase Price', 'Selling Price'];
    const csvRows = stocks.map(stock => [
      `"${stock.name}"`,
      `"${stock.batch}"`,
      stock.qty,
      `"${stock.expiry}"`,
      stock.purchasePrice,
      stock.sellingPrice
    ]);
    const csvContent = [headers.join(','), ...csvRows.map(row => row.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Stock_Report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowMedDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filteredStocks = stocks.filter(stock => 
    stock.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    stock.batch.toLowerCase().includes(searchTerm.toLowerCase())
  );
  
  const totalPages = Math.max(1, Math.ceil(filteredStocks.length / (rowsPerPage === 999999 ? filteredStocks.length || 1 : rowsPerPage)));
  const paginatedStocks = filteredStocks.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage);
  
  const pageNumbers = [];
  for (let i = 1; i <= totalPages; i++) pageNumbers.push(i);
  
  const lowStockCount = stocks.filter(s => s.qty > 0 && s.qty <= 20).length;
  const outOfStockCount = stocks.filter(s => s.qty === 0).length;

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6 pb-20 relative">
      
      <header className="flex flex-col md:flex-row justify-between items-start md:items-end mb-8 gap-4 print:hidden">
        <div>
          <h1 className="text-2xl font-bold mb-1 text-white flex items-center gap-2">
            <Package className="text-blue-400" /> Stock Management
          </h1>
          <p className="text-gray-400 text-sm">Track availability, batches, and monitor low/expiring stocks.</p>
        </div>
        <div className="flex gap-4">
          <div className="glass-card px-5 py-2 border-red-500/30 text-center flex flex-col justify-center">
            <p className="text-[10px] text-gray-500 uppercase tracking-widest">Out of Stock</p>
            <p className="text-xl font-bold text-red-400">{outOfStockCount}</p>
          </div>
          <div className="glass-card px-5 py-2 border-amber-500/30 text-center flex flex-col justify-center">
            <p className="text-[10px] text-gray-500 uppercase tracking-widest">Low Stock Alerts</p>
            <p className="text-xl font-bold text-amber-400">{lowStockCount}</p>
          </div>
          <div className="glass-card px-5 py-2 border-blue-500/30 text-center flex flex-col justify-center">
            <p className="text-[10px] text-gray-500 uppercase tracking-widest">Total Value</p>
            <p className="text-xl font-bold text-blue-400">
              ₹{stocks.reduce((acc, curr) => acc + (curr.qty * parseFloat(curr.purchasePrice)), 0).toLocaleString('en-IN', {maximumFractionDigits: 2})}
            </p>
          </div>
        </div>
      </header>

      <div className="flex justify-between items-center bg-white/5 p-4 rounded-t-xl border border-white/10 border-b-0 mt-8 relative print:hidden">
        <div className="flex items-center gap-4 w-1/2">
          <div className="flex-1 flex items-center bg-[#0b1120] border border-white/10 rounded-lg px-3 py-2 focus-within:border-blue-500/50 transition">
            <Search size={16} className="text-gray-500 mr-2" />
            <input 
              type="text" placeholder="Search by Medicine Name or Batch..." 
              value={searchTerm} onChange={(e) => {setSearchTerm(e.target.value); setCurrentPage(1);}}
              className="bg-transparent border-none outline-none text-sm text-white w-full"
            />
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <button onClick={() => window.print()} className="flex items-center gap-2 px-4 py-2 border border-white/10 text-white rounded-lg hover:bg-white/5 transition text-sm">
             <Printer size={16} /> Print
          </button>
          <button onClick={exportToCSV} className="flex items-center gap-2 px-4 py-2 border border-white/10 text-white rounded-lg hover:bg-white/5 transition text-sm">
            <Download size={16} /> Export
          </button>
          <button onClick={() => setIsAddModalOpen(true)} className="flex items-center gap-2 px-4 py-2 bg-blue-500 text-white font-bold rounded-lg hover:bg-blue-400 transition text-sm shadow-[0_0_15px_rgba(59,130,246,0.3)]">
            <Plus size={16} /> Add Stock
          </button>
        </div>
      </div>

      {/* --- PRINT SPACING AND BORDER FIX APPLIED HERE --- */}
      <div className="glass-card overflow-hidden rounded-t-none border-t-0 print:border-none print:shadow-none print:bg-transparent">
        <table className="w-full text-left text-sm text-gray-400 print:text-black print:text-xs border-collapse">
          <thead className="bg-[#0b1120] border-b border-white/10 uppercase text-[10px] tracking-widest text-gray-300 print:bg-transparent print:border-black">
            <tr>
              <th className="px-6 py-4 print:py-1 print:px-2 print:border print:border-gray-300 w-12 text-center print:text-black">S.No</th>
              <th className="px-6 py-4 print:py-1 print:px-2 print:border print:border-gray-300 print:text-black">Medicine Name</th>
              <th className="px-6 py-4 print:py-1 print:px-2 print:border print:border-gray-300 print:text-black">Batch Number</th>
              <th className="px-6 py-4 print:py-1 print:px-2 print:border print:border-gray-300 text-center print:text-black">Available Quantity</th>
              <th className="px-6 py-4 print:py-1 print:px-2 print:border print:border-gray-300 text-center print:text-black">Expiry Date</th>
              <th className="px-6 py-4 print:py-1 print:px-2 print:border print:border-gray-300 text-right print:text-black">Purchase Price</th>
              <th className="px-6 py-4 print:py-1 print:px-2 print:border print:border-gray-300 text-right print:text-black">Selling Price</th>
              <th className="px-6 py-4 text-center print:hidden">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5 bg-white/5 print:bg-transparent print:divide-gray-300">
            {isLoading ? (
              <tr>
                <td colSpan={8} className="px-6 py-12 text-center text-gray-500 italic">Fetching real-time data from database...</td>
              </tr>
            ) : paginatedStocks.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-6 py-12 text-center text-gray-500 italic">No medicines found in stock.</td>
              </tr>
            ) : (
              paginatedStocks.map((stock, index) => {
                const status = getStockStatus(stock.qty);
                const expStatus = getExpiryStatus(stock.expiry);
                return (
                  <tr key={stock.id} className="hover:bg-white/10 transition print:text-black">
                    <td className="px-6 py-4 print:py-1 print:px-2 print:border print:border-gray-300 text-center text-gray-500 font-medium print:text-black">
                      {(currentPage - 1) * rowsPerPage + index + 1}
                    </td>
                    <td className="px-6 py-4 print:py-1 print:px-2 print:border print:border-gray-300 text-white font-medium print:text-black">{stock.name}</td>
                    <td className="px-6 py-4 print:py-1 print:px-2 print:border print:border-gray-300 font-mono text-xs text-gray-400 print:text-black">{stock.batch}</td>
                    <td className="px-6 py-4 print:py-1 print:px-2 print:border print:border-gray-300 text-center">
                      <div className="flex flex-col items-center justify-center gap-1">
                        <span className="text-white font-bold text-base print:text-black">{stock.qty}</span>
                        <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded border flex items-center gap-1 print:border-none print:p-0 print:text-black ${status.color}`}>
                          <span className="print:hidden">{status.icon}</span> {status.label}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 print:py-1 print:px-2 print:border print:border-gray-300 text-center">
                      <div className="flex flex-col items-center justify-center">
                        <span className={`font-medium print:text-black ${expStatus.color}`}>{stock.expiry}</span>
                        {expStatus.warning && <span className={`text-[10px] uppercase font-bold mt-1 print:hidden ${expStatus.color}`}>{expStatus.warning}</span>}
                      </div>
                    </td>
                    <td className="px-6 py-4 print:py-1 print:px-2 print:border print:border-gray-300 text-right text-gray-300 print:text-black">₹{parseFloat(stock.purchasePrice).toFixed(2)}</td>
                    <td className="px-6 py-4 print:py-1 print:px-2 print:border print:border-gray-300 text-right text-emerald-400 font-bold print:text-black">₹{parseFloat(stock.sellingPrice).toFixed(2)}</td>
                    <td className="px-6 py-4 print:hidden">
                      <div className="flex justify-center gap-4">
                        <button onClick={() => { setCurrentStock(stock); setIsHistoryModalOpen(true); }} className="text-gray-400 hover:text-blue-400 transition" title="View Stock History">
                          <History size={16}/>
                        </button>
                        <button onClick={() => { setCurrentStock(stock); setIsEditModalOpen(true); }} className="text-gray-400 hover:text-white transition" title="Edit Stock">
                          <Edit3 size={16}/>
                        </button>
                        <button onClick={() => handleDeleteStock(stock.id)} className="text-gray-400 hover:text-red-400 transition" title="Remove Stock">
                          <Trash2 size={16}/>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
        
        <div className="bg-[#0b1120] border-t border-white/10 p-4 flex justify-between items-center print:hidden">
          <div className="flex items-center gap-2 text-sm text-gray-400">
            <span>Show</span>
            <select 
              value={rowsPerPage === 999999 ? 'All' : rowsPerPage} 
              onChange={(e) => {
                const val = e.target.value;
                setRowsPerPage(val === 'All' ? 999999 : Number(val)); 
                setCurrentPage(1);
              }}
              className="bg-white/5 border border-white/10 rounded px-2 py-1 outline-none text-white focus:border-blue-500/50"
            >
              <option value="10" className="bg-[#0b1120]">10</option>
              <option value="50" className="bg-[#0b1120]">50</option>
              <option value="All" className="bg-[#0b1120]">All</option>
            </select>
            <span>entries</span>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1} className="p-2 border border-white/10 rounded-lg hover:bg-white/5 disabled:opacity-30 transition">
              <ChevronLeft size={16} />
            </button>
            <div className="flex gap-1">
              {pageNumbers.map(num => (
                <button key={num} onClick={() => setCurrentPage(num)} className={`px-3 py-1.5 rounded-lg text-xs font-bold transition border ${currentPage === num ? 'bg-blue-500 text-white border-blue-500 shadow-[0_0_10px_rgba(59,130,246,0.3)]' : 'bg-white/5 text-gray-400 border-white/10 hover:border-white/30'}`}>
                  {num}
                </button>
              ))}
            </div>
            <button onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages || totalPages === 0} className="p-2 border border-white/10 rounded-lg hover:bg-white/5 disabled:opacity-30 transition">
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* --- ADD MODAL --- */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="glass-card w-full max-w-2xl bg-[#0b1120] border-blue-500/30 shadow-2xl scale-in-center overflow-visible">
            <div className="p-6 border-b border-white/10 flex justify-between items-center">
              <h2 className="text-xl font-bold text-white flex items-center gap-2"><Plus className="text-blue-400"/> Add Manual Stock</h2>
              <button onClick={() => setIsAddModalOpen(false)} className="text-gray-400 hover:text-white transition"><X size={20} /></button>
            </div>
            <div className="p-6 space-y-4">
              {error && <div className="bg-red-500/10 border border-red-500/50 text-red-400 px-4 py-2 rounded-lg text-xs">{error}</div>}
              <div className="grid grid-cols-2 gap-4">
                
                <div className="col-span-2 relative" ref={dropdownRef}>
                  <label className="text-xs text-gray-400 mb-1 block">Medicine Name (Select from Master List) *</label>
                  <input 
                    type="text" 
                    placeholder="Type to search medicines..."
                    value={form.name} 
                    onChange={e => {
                      setForm({...form, name: e.target.value, medicine_id: ''});
                      setShowMedDropdown(true);
                    }} 
                    onFocus={() => setShowMedDropdown(true)}
                    className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white outline-none focus:border-blue-500/50 transition" 
                  />
                  
                  {showMedDropdown && form.name && (
                    <div className="absolute w-full mt-1 bg-[#1e293b] border border-cyan-500/50 rounded-xl max-h-48 overflow-y-auto z-50 shadow-[0_10px_40px_rgba(0,0,0,0.8)]">
                      {medicinesMaster
                        .filter(m => m.name.toLowerCase().includes(form.name.toLowerCase()))
                        .map(med => (
                          <div 
                            key={med.id} 
                            className="p-3 hover:bg-white/10 cursor-pointer text-white border-b border-white/5 transition"
                            onClick={() => handleMedicineSelect(med)}
                          >
                            {med.name}
                          </div>
                      ))}
                    </div>
                  )}
                </div>

                <div><label className="text-xs text-gray-400 mb-1 block">Batch Number *</label><input value={form.batch} onChange={e => setForm({...form, batch: e.target.value.toUpperCase()})} type="text" className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white outline-none uppercase focus:border-blue-500/50" /></div>
                <div><label className="text-xs text-gray-400 mb-1 block">Expiry Date *</label><input value={form.expiry} onChange={e => setForm({...form, expiry: e.target.value})} type="month" className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white outline-none focus:border-blue-500/50 [color-scheme:dark]" /></div>
                <div><label className="text-xs text-gray-400 mb-1 block">Quantity *</label><input value={form.qty} onChange={e => setForm({...form, qty: e.target.value})} type="number" className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white outline-none focus:border-blue-500/50" /></div>
                <div><label className="text-xs text-gray-400 mb-1 block">Purchase Price (₹) *</label><input value={form.purchasePrice} onChange={e => setForm({...form, purchasePrice: e.target.value})} type="number" className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white outline-none focus:border-blue-500/50" /></div>
                <div><label className="text-xs text-gray-400 mb-1 block">Selling Price (₹) *</label><input value={form.sellingPrice} onChange={e => setForm({...form, sellingPrice: e.target.value})} type="number" className="w-full bg-white/5 border border-emerald-500/30 rounded-lg px-4 py-3 text-emerald-400 outline-none focus:border-emerald-500/50" /></div>
              </div>
            </div>
            <div className="px-6 py-4 bg-white/5 border-t border-white/10 flex justify-end gap-3 rounded-b-xl">
              <button onClick={() => setIsAddModalOpen(false)} className="px-6 py-2 rounded-lg border border-white/10 text-white hover:bg-white/10 transition">Cancel</button>
              <button onClick={handleAddStock} className="px-6 py-2 rounded-lg bg-blue-500 text-white font-bold hover:bg-blue-400 transition shadow-[0_0_15px_rgba(59,130,246,0.3)]">Save Stock </button>
            </div>
          </div>
        </div>
      )}

      {/* --- EDIT MODAL --- */}
      {isEditModalOpen && currentStock && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="glass-card w-full max-w-2xl bg-[#0b1120] border-amber-500/30 shadow-2xl scale-in-center">
            <div className="p-6 border-b border-white/10 flex justify-between items-center">
              <h2 className="text-xl font-bold text-white flex items-center gap-2"><Edit3 className="text-amber-400"/> Edit Stock Details</h2>
              <button onClick={() => setIsEditModalOpen(false)} className="text-gray-400 hover:text-white transition"><X size={20} /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2"><label className="text-xs text-gray-400 mb-1 block">Medicine Name (Read Only)</label><input value={currentStock.name} disabled type="text" className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white outline-none opacity-50" /></div>
                <div><label className="text-xs text-gray-400 mb-1 block">Batch Number</label><input value={currentStock.batch} onChange={e => setCurrentStock({...currentStock, batch: e.target.value.toUpperCase()})} type="text" className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white outline-none uppercase focus:border-amber-500/50" /></div>
                <div><label className="text-xs text-gray-400 mb-1 block">Expiry Date</label><input value={currentStock.expiry} onChange={e => setCurrentStock({...currentStock, expiry: e.target.value})} type="month" className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white outline-none focus:border-amber-500/50 [color-scheme:dark]" /></div>
                <div><label className="text-xs text-gray-400 mb-1 block">Available Quantity</label><input value={currentStock.qty} onChange={e => setCurrentStock({...currentStock, qty: parseInt(e.target.value) || 0})} type="number" className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white outline-none focus:border-amber-500/50" /></div>
                <div><label className="text-xs text-gray-400 mb-1 block">Purchase Price (₹)</label><input value={currentStock.purchasePrice} onChange={e => setCurrentStock({...currentStock, purchasePrice: e.target.value})} type="number" className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white outline-none focus:border-amber-500/50" /></div>
                <div><label className="text-xs text-gray-400 mb-1 block">Selling Price (₹)</label><input value={currentStock.sellingPrice} onChange={e => setCurrentStock({...currentStock, sellingPrice: e.target.value})} type="number" className="w-full bg-white/5 border border-emerald-500/30 rounded-lg px-4 py-3 text-emerald-400 outline-none focus:border-emerald-500/50" /></div>
              </div>
            </div>
            <div className="px-6 py-4 bg-white/5 border-t border-white/10 flex justify-end gap-3 rounded-b-xl">
              <button onClick={() => setIsEditModalOpen(false)} className="px-6 py-2 rounded-lg border border-white/10 text-white hover:bg-white/10 transition">Cancel</button>
              <button onClick={handleEditStock} className="px-6 py-2 rounded-lg bg-amber-500 text-black font-bold hover:bg-amber-400 transition shadow-[0_0_15px_rgba(245,158,11,0.3)]">Update Stock</button>
            </div>
          </div>
        </div>
      )}

      {/* --- DYNAMIC HISTORY MODAL --- */}
      {isHistoryModalOpen && currentStock && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="glass-card w-full max-w-lg bg-[#0b1120] border-white/20 shadow-2xl scale-in-center">
            <div className="p-6 border-b border-white/10 flex justify-between items-center">
              <div>
                <h2 className="text-xl font-bold text-white flex items-center gap-2"><History className="text-gray-400"/> Stock History</h2>
                <p className="text-cyan-400 text-sm mt-1">{currentStock.name} (Batch: {currentStock.batch})</p>
              </div>
              <button onClick={() => setIsHistoryModalOpen(false)} className="text-gray-400 hover:text-white transition"><X size={20} /></button>
            </div>
            
            <div className="p-6 max-h-[400px] overflow-y-auto custom-scrollbar">
               <div className="space-y-4 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-white/10 before:to-transparent">
                  
                  {currentStock.history && currentStock.history.map((event: any, index: number) => (
                    <div key={index} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
                      <div className={`flex items-center justify-center w-10 h-10 rounded-full border border-white/10 bg-[#0b1120] shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 ${event.type === 'add' ? 'text-emerald-400' : 'text-red-400'}`}>
                        {event.type === 'add' ? <Plus size={16} /> : <Trash2 size={16} />}
                      </div>
                      <div className={`w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] glass-card p-4 rounded-xl ${event.type === 'add' ? 'border-emerald-500/20' : 'border-red-500/20'}`}>
                        <div className="flex items-center justify-between mb-1">
                          <div className="font-bold text-white text-sm">{event.type === 'add' ? 'Stock Added' : 'Stock Sold'}</div>
                          <time className={`text-xs font-medium ${event.type === 'add' ? 'text-emerald-400' : 'text-red-400'}`}>{event.date}</time>
                        </div>
                        <div className="text-gray-400 text-xs">{event.desc}</div>
                      </div>
                    </div>
                  ))}

                  {(!currentStock.history || currentStock.history.length === 0) && (
                    <div className="text-center text-gray-500 italic py-4">No history records found for this item.</div>
                  )}

               </div>
            </div>
            <div className="px-6 py-4 bg-white/5 border-t border-white/10 flex justify-end rounded-b-xl">
              <button onClick={() => setIsHistoryModalOpen(false)} className="px-6 py-2 rounded-lg border border-white/10 text-white hover:bg-white/10 transition">Close</button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}