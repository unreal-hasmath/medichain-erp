"use client";
import React, { useState, useEffect } from 'react';
import { 
  BarChart3, PieChart, TrendingUp, Download, Calendar, 
  Search, Package, ShoppingCart, Percent, Printer,
  AlertTriangle, ArrowUpRight, ChevronLeft, ChevronRight
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import Swal from 'sweetalert2'; // <-- SWEETALERT IMPORTED

const tabs = [
  { id: 'sales', label: 'Daily Sales', icon: <ShoppingCart size={18}/> },
  { id: 'purchase', label: 'Purchase Report', icon: <Package size={18}/> },
  { id: 'stock', label: 'Stock Report', icon: <BarChart3 size={18}/> },
  { id: 'profit', label: 'Profit Report', icon: <TrendingUp size={18}/> },
  { id: 'gst', label: 'GST Report', icon: <Percent size={18}/> },
  { id: 'expiry', label: 'Expiry Report', icon: <AlertTriangle size={18}/> },
];

export default function ReportsPage() {
  const [activeTab, setActiveTab] = useState('sales');
  
  const [reportData, setReportData] = useState<any>({
    sales: [], purchase: [], stock: [], profit: [], gst: [], expiry: []
  });
  
  const [metrics, setMetrics] = useState({
    sales: 0, purchase: 0, profit: 0, gst: 0, activeOrders: 0
  });

  const [searchTerm, setSearchTerm] = useState('');
  const [rowsPerPage, setRowsPerPage] = useState<number | 'All'>(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const { data: bills } = await supabase.from('bills').select('*').order('created_at', { ascending: false });
      const { data: pos } = await supabase.from('purchase_orders').select('*, suppliers(name)').order('created_at', { ascending: false });
      const { data: stocks } = await supabase.from('stocks').select('*, medicines(name)').gt('available_quantity', 0).order('expiry_date', { ascending: true });

      const salesData = (bills || []).map(b => ({
        id: b.bill_number,
        date: b.bill_date ? b.bill_date.split('T')[0] : '',
        customer: b.customer_name || 'Walk-in',
        amount: Number(b.grand_total || 0),
        mode: b.payment_method
      }));

      const purchaseData = (pos || []).map(p => ({
        id: p.po_number,
        date: p.po_date,
        supplier: p.suppliers?.name || 'Unknown',
        amount: Number(p.grand_total || 0),
        status: p.status || 'Pending'
      }));

      const stockData = (stocks || []).map(s => ({
        name: s.medicines?.name || 'Unknown',
        batch: s.batch_number,
        qty: s.available_quantity,
        value: Number(s.available_quantity * s.selling_price)
      }));

      const today = new Date();
      const expiryData = (stocks || []).map(s => {
        const expDate = new Date(s.expiry_date);
        const diffTime = expDate.getTime() - today.getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        return {
           name: s.medicines?.name || 'Unknown',
           batch: s.batch_number,
           expiry: s.expiry_date,
           daysLeft: diffDays 
        }
      }).filter(s => s.daysLeft <= 90).sort((a,b) => a.daysLeft - b.daysLeft);

      const monthlyData: Record<string, any> = {};
      
      (bills || []).forEach(b => {
         if(!b.bill_date) return;
         const date = new Date(b.bill_date);
         const monthYear = date.toLocaleString('default', { month: 'short', year: 'numeric' });
         if(!monthlyData[monthYear]) monthlyData[monthYear] = { revenue: 0, expense: 0, taxable: 0, totalTax: 0 };
         monthlyData[monthYear].revenue += Number(b.grand_total || 0);
         monthlyData[monthYear].totalTax += Number(b.gst_amount || 0);
         monthlyData[monthYear].taxable += Number(b.subtotal || 0);
      });

      (pos || []).forEach(p => {
         if(!p.po_date) return;
         const date = new Date(p.po_date);
         const monthYear = date.toLocaleString('default', { month: 'short', year: 'numeric' });
         if(!monthlyData[monthYear]) monthlyData[monthYear] = { revenue: 0, expense: 0, taxable: 0, totalTax: 0 };
         monthlyData[monthYear].expense += Number(p.grand_total || 0);
      });

      const profitData = Object.keys(monthlyData).map(month => {
          const rev = monthlyData[month].revenue;
          const exp = monthlyData[month].expense;
          const net = rev - exp;
          return { month, revenue: rev, expense: exp, netProfit: net };
      });

      const gstData = Object.keys(monthlyData).map(month => {
          const tax = monthlyData[month].totalTax;
          return { 
            month, 
            taxable: monthlyData[month].taxable, 
            cgst: tax / 2, 
            sgst: tax / 2, 
            totalTax: tax 
          };
      });

      setReportData({
        sales: salesData,
        purchase: purchaseData,
        stock: stockData,
        profit: profitData,
        gst: gstData,
        expiry: expiryData
      });

      const currentMonth = today.toLocaleString('default', { month: 'short', year: 'numeric' });
      const mtdRevenue = monthlyData[currentMonth]?.revenue || 0;
      const mtdExpense = monthlyData[currentMonth]?.expense || 0;
      const mtdGst = monthlyData[currentMonth]?.totalTax || 0;
      const activeOrdersCount = purchaseData.filter(p => p.status === 'Pending').length;

      setMetrics({
         sales: mtdRevenue,
         purchase: mtdExpense,
         profit: mtdRevenue - mtdExpense,
         gst: mtdGst,
         activeOrders: activeOrdersCount
      });

    } catch (err) {
      console.error("Fetch Data Error:", err);
    }
  };

  useEffect(() => {
    setSearchTerm('');
    setCurrentPage(1);
    setFromDate('');
    setToDate('');
    setShowDatePicker(false);
  }, [activeTab]);

  const currentData = reportData[activeTab as keyof typeof reportData] || [];

  const filteredData = currentData.filter((item: any) => {
    const matchesSearch = Object.values(item).some(val => 
      String(val).toLowerCase().includes(searchTerm.toLowerCase())
    );
    
    let matchesDate = true;
    if (item.date) {
      if (fromDate) matchesDate = matchesDate && item.date >= fromDate;
      if (toDate) matchesDate = matchesDate && item.date <= toDate;
    }
    
    return matchesSearch && matchesDate;
  });

  const numRowsPerPage = rowsPerPage === 'All' ? (filteredData.length || 1) : Number(rowsPerPage);
  const totalPages = Math.max(1, Math.ceil(filteredData.length / numRowsPerPage));
  const paginatedData = filteredData.slice((currentPage - 1) * numRowsPerPage, currentPage * numRowsPerPage);

  const pageNumbers = [];
  for (let i = 1; i <= totalPages; i++) pageNumbers.push(i);

  const handleExportExcel = () => {
    if (filteredData.length === 0) return Swal.fire({ title: 'Oops!', text: 'No data to export!', icon: 'warning', background: '#0b1120', color: '#fff', confirmButtonColor: '#f59e0b' });
    const headers = Object.keys(filteredData[0]).join(",");
    const rows = filteredData.map((obj: any) => Object.values(obj).join(",")).join("\n");
    const csvContent = "data:text/csv;charset=utf-8," + headers + "\n" + rows;
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `${activeTab}_report.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 pb-20 relative">
      
      {/* Header */}
      <header className="flex justify-between items-end print:hidden">
        <div>
          <h1 className="text-3xl font-bold text-white flex items-center gap-3">
            <PieChart className="text-cyan-400" /> Business Analytics & Reports
          </h1>
          <p className="text-gray-400 mt-1">Track your pharmacy performance and financial health.</p>
        </div>
      </header>

      {/* Top Metrics Grid (DYNAMIC DATABASE VALUES) */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 print:hidden">
        <div className="glass-card p-6 border-emerald-500/20 relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-3 bg-emerald-500/10 rounded-bl-2xl text-emerald-400">
            <ArrowUpRight size={20} />
          </div>
          <p className="text-gray-500 text-xs uppercase tracking-widest font-bold">Total Sales (MTD)</p>
          <h3 className="text-3xl font-bold text-white mt-2">₹{metrics.sales.toLocaleString('en-IN', {minimumFractionDigits:2})}</h3>
          <p className="text-emerald-400 text-xs mt-2 flex items-center gap-1 font-medium">
            Live Data <span className="text-gray-600">from Database</span>
          </p>
        </div>
        <div className="glass-card p-6 border-blue-500/20 relative overflow-hidden">
          <p className="text-gray-500 text-xs uppercase tracking-widest font-bold">Purchase Cost</p>
          <h3 className="text-3xl font-bold text-white mt-2">₹{metrics.purchase.toLocaleString('en-IN', {minimumFractionDigits:2})}</h3>
          <p className="text-blue-400 text-xs mt-2 font-medium tracking-tight">Active Orders: {String(metrics.activeOrders).padStart(2, '0')}</p>
        </div>
        <div className="glass-card p-6 border-amber-500/20 relative overflow-hidden">
          <p className="text-gray-500 text-xs uppercase tracking-widest font-bold">Net Profit</p>
          <h3 className="text-3xl font-bold text-amber-400 mt-2">₹{metrics.profit.toLocaleString('en-IN', {minimumFractionDigits:2})}</h3>
          <div className="w-full bg-white/5 h-1.5 rounded-full mt-4 overflow-hidden">
             <div className="bg-amber-500 h-full w-[28%]"></div>
          </div>
        </div>
        <div className="glass-card p-6 border-purple-500/20 relative overflow-hidden">
          <p className="text-gray-500 text-xs uppercase tracking-widest font-bold">GST Collected</p>
          <h3 className="text-3xl font-bold text-purple-400 mt-2">₹{metrics.gst.toLocaleString('en-IN', {minimumFractionDigits:2})}</h3>
          <p className="text-gray-600 text-xs mt-2">Current Tax Period</p>
        </div>
      </div>

      {/* Reports Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-white/10 pb-1 print:hidden">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-6 py-3 rounded-t-xl transition-all font-medium text-sm ${
              activeTab === tab.id 
              ? 'bg-white/5 text-cyan-400 border-b-2 border-cyan-400 shadow-[0_4px_15px_-5px_rgba(6,182,212,0.3)]' 
              : 'text-gray-500 hover:text-gray-300'
            }`}
          >
            {tab.icon} {tab.label}
          </button>
        ))}
      </div>

      {/* --- TABLE TOOLBAR (Search, Filter, Print, Export) --- */}
      <div className="flex justify-between items-center bg-white/5 p-4 rounded-t-xl border border-white/10 border-b-0 mt-4 relative print:hidden">
        <div className="flex items-center gap-4 w-1/2">
          <div className="flex-1 flex items-center bg-[#0b1120] border border-white/10 rounded-lg px-3 py-2 focus-within:border-cyan-500/50 transition">
            <Search size={16} className="text-gray-500 mr-2" />
            <input 
              type="text" placeholder={`Search in ${tabs.find(t => t.id === activeTab)?.label}...`}
              value={searchTerm} onChange={(e) => {setSearchTerm(e.target.value); setCurrentPage(1);}}
              className="bg-transparent border-none outline-none text-sm text-white w-full"
            />
          </div>
          
          {/* Calendar Filter Toggle */}
          <button 
            onClick={() => setShowDatePicker(!showDatePicker)}
            className={`p-2 border border-white/10 rounded-lg transition ${showDatePicker || fromDate || toDate ? 'bg-cyan-500 text-black' : 'text-gray-400 hover:text-white hover:bg-white/5'}`}
            title="Filter by Date"
          >
            <Calendar size={18} />
          </button>
        </div>
        
        <div className="flex items-center gap-3">
          <button onClick={() => window.print()} className="flex items-center gap-2 px-4 py-2 border border-white/10 text-white rounded-lg hover:bg-white/5 transition text-sm">
            <Printer size={16} /> Print
          </button>
          <button onClick={handleExportExcel} className="flex items-center gap-2 px-4 py-2 bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 rounded-lg hover:bg-emerald-500/20 transition text-sm font-medium">
            <Download size={16} /> Export to Excel
          </button>
        </div>

        {/* Date Filter Popover */}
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
              <button onClick={() => {setFromDate(''); setToDate('');}} className="px-3 py-1.5 rounded bg-red-500/10 text-red-400 text-xs font-medium hover:bg-red-500/20 transition">Clear</button>
            </div>
          </div>
        )}
      </div>

      {/* --- DYNAMIC TABLE --- */}
      <div className="glass-card overflow-hidden rounded-t-none border-t-0">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-400">
            <thead className="bg-[#0b1120] text-[10px] uppercase tracking-widest text-gray-500 border-b border-white/10">
              {activeTab === 'sales' && (
                <tr>
                  <th className="px-6 py-4">Invoice ID</th>
                  <th className="px-6 py-4">Date</th>
                  <th className="px-6 py-4">Customer</th>
                  <th className="px-6 py-4 text-center">Payment Mode</th>
                  <th className="px-6 py-4 text-right">Amount</th>
                </tr>
              )}
              {activeTab === 'purchase' && (
                <tr>
                  <th className="px-6 py-4">PO Number</th>
                  <th className="px-6 py-4">Date</th>
                  <th className="px-6 py-4">Supplier</th>
                  <th className="px-6 py-4 text-center">Status</th>
                  <th className="px-6 py-4 text-right">Amount</th>
                </tr>
              )}
              {activeTab === 'expiry' && (
                <tr>
                  <th className="px-6 py-4">Medicine Name</th>
                  <th className="px-6 py-4">Batch Number</th>
                  <th className="px-6 py-4">Expiry Date</th>
                  <th className="px-6 py-4 text-center">Status</th>
                </tr>
              )}
              {activeTab === 'stock' && (
                <tr>
                  <th className="px-6 py-4">Medicine Name</th>
                  <th className="px-6 py-4">Batch Number</th>
                  <th className="px-6 py-4 text-center">Qty Available</th>
                  <th className="px-6 py-4 text-right">Stock Value</th>
                </tr>
              )}
               {activeTab === 'profit' && (
                <tr>
                  <th className="px-6 py-4">Period</th>
                  <th className="px-6 py-4">Revenue</th>
                  <th className="px-6 py-4">Expenses</th>
                  <th className="px-6 py-4 text-right text-emerald-400">Net Profit</th>
                </tr>
              )}
               {activeTab === 'gst' && (
                <tr>
                  <th className="px-6 py-4">Period</th>
                  <th className="px-6 py-4">Taxable Amount</th>
                  <th className="px-6 py-4 text-center">CGST (6%)</th>
                  <th className="px-6 py-4 text-center">SGST (6%)</th>
                  <th className="px-6 py-4 text-right">Total Tax</th>
                </tr>
              )}
            </thead>
            <tbody className="divide-y divide-white/5">
              {paginatedData.map((row: any, i: number) => (
                <tr key={i} className="hover:bg-white/5 transition">
                  {activeTab === 'sales' && (
                    <>
                      <td className="px-6 py-4 text-cyan-400 font-mono">{row.id}</td>
                      <td className="px-6 py-4">{row.date}</td>
                      <td className="px-6 py-4 text-white font-medium">{row.customer}</td>
                      <td className="px-6 py-4 text-center"><span className="bg-white/10 px-2 py-1 rounded text-xs">{row.mode}</span></td>
                      <td className="px-6 py-4 text-right text-white font-bold">₹{row.amount.toFixed(2)}</td>
                    </>
                  )}
                  {activeTab === 'purchase' && (
                    <>
                      <td className="px-6 py-4 text-cyan-400 font-mono">{row.id}</td>
                      <td className="px-6 py-4">{row.date}</td>
                      <td className="px-6 py-4 text-white font-medium">{row.supplier}</td>
                      <td className="px-6 py-4 text-center">
                         <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-widest border ${row.status === 'Paid' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-amber-500/10 text-amber-400 border-amber-500/20'}`}>
                            {row.status}
                         </span>
                      </td>
                      <td className="px-6 py-4 text-right text-white font-bold">₹{row.amount.toFixed(2)}</td>
                    </>
                  )}
                  {activeTab === 'expiry' && (
                    <>
                      <td className="px-6 py-4 text-white font-medium">{row.name}</td>
                      <td className="px-6 py-4 font-mono">{row.batch}</td>
                      <td className="px-6 py-4 text-red-400">{row.expiry}</td>
                      <td className="px-6 py-4 text-center">
                        <span className={`px-3 py-1 rounded-full text-[10px] font-bold border uppercase tracking-tighter ${row.daysLeft <= 0 ? 'bg-red-500/20 text-red-400 border-red-500/30' : 'bg-amber-500/10 text-amber-400 border-amber-500/20'}`}>
                          {row.daysLeft <= 0 ? 'Expired' : `Expiring in ${row.daysLeft} Days`}
                        </span>
                      </td>
                    </>
                  )}
                  {activeTab === 'stock' && (
                    <>
                      <td className="px-6 py-4 text-white font-medium">{row.name}</td>
                      <td className="px-6 py-4 font-mono text-xs">{row.batch}</td>
                      <td className="px-6 py-4 text-center">{row.qty}</td>
                      <td className="px-6 py-4 text-right text-cyan-400 font-bold">₹{row.value.toFixed(2)}</td>
                    </>
                  )}
                  {activeTab === 'profit' && (
                    <>
                      <td className="px-6 py-4 text-white font-medium">{row.month}</td>
                      <td className="px-6 py-4">₹{row.revenue.toFixed(2)}</td>
                      <td className="px-6 py-4">₹{row.expense.toFixed(2)}</td>
                      <td className={`px-6 py-4 text-right font-bold text-lg ${row.netProfit >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                        ₹{row.netProfit.toFixed(2)}
                      </td>
                    </>
                  )}
                  {activeTab === 'gst' && (
                    <>
                      <td className="px-6 py-4 text-white font-medium">{row.month}</td>
                      <td className="px-6 py-4">₹{row.taxable.toFixed(2)}</td>
                      <td className="px-6 py-4 text-center text-xs">₹{row.cgst.toFixed(2)}</td>
                      <td className="px-6 py-4 text-center text-xs">₹{row.sgst.toFixed(2)}</td>
                      <td className="px-6 py-4 text-right text-purple-400 font-bold">₹{row.totalTax.toFixed(2)}</td>
                    </>
                  )}
                </tr>
              ))}
              {paginatedData.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-gray-500 italic">No data found for this report.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* --- PAGINATION FOOTER --- */}
        <div className="bg-[#0b1120] border-t border-white/10 p-4 flex justify-between items-center print:hidden">
          <div className="flex items-center gap-2 text-sm text-gray-400">
            <span>Show</span>
            <select 
              value={rowsPerPage === 'All' ? 'All' : rowsPerPage} 
              onChange={(e) => {
                const val = e.target.value;
                setRowsPerPage(val === 'All' ? 'All' : Number(val)); 
                setCurrentPage(1);
              }}
              className="bg-white/5 border border-white/10 rounded px-2 py-1 outline-none text-white focus:border-cyan-500/50"
            >
              <option value="10" className="bg-[#0b1120]">10</option>
              <option value="50" className="bg-[#0b1120]">50</option>
              <option value="All" className="bg-[#0b1120]">All</option>
            </select>
            <span>entries</span>
          </div>

          <div className="flex items-center gap-2">
            <button 
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="p-2 border border-white/10 rounded-lg hover:bg-white/5 disabled:opacity-30 transition"
            ><ChevronLeft size={16} /></button>

            <div className="flex gap-1">
              {pageNumbers.map(num => (
                <button
                  key={num}
                  onClick={() => setCurrentPage(num)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition border ${
                    currentPage === num 
                    ? 'bg-cyan-500 text-black border-cyan-500 glow-cyan' 
                    : 'bg-white/5 text-gray-400 border-white/10 hover:border-white/30'
                  }`}
                >
                  {num}
                </button>
              ))}
            </div>

            <button 
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages || totalPages === 0}
              className="p-2 border border-white/10 rounded-lg hover:bg-white/5 disabled:opacity-30 transition"
            ><ChevronRight size={16} /></button>
          </div>
        </div>

      </div>

    </div>
  );
}