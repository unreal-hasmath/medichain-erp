"use client";
import React, { useEffect, useState } from 'react';
import { 
  TrendingUp, ShoppingCart, Package, AlertTriangle, 
  Clock, FileText, Activity, Zap, Plus, FileBarChart, 
  ArrowRight, ShieldAlert, CreditCard, RefreshCw
} from 'lucide-react';
import Link from 'next/link';
import { supabase } from '../lib/supabase'; // <-- DATABASE CONNECTION IMPORT

export default function DashboardPage() {
  const [loading, setLoading] = useState(true);
  
  // Real-time Data States
  const [metrics, setMetrics] = useState({ todaySales: 0, totalPurchases: 0, totalStock: 0, pendingPayments: 0 });
  const [recentBills, setRecentBills] = useState<any[]>([]);
  const [lowStock, setLowStock] = useState<any[]>([]);
  const [expiryAlerts, setExpiryAlerts] = useState<any[]>([]);

  // Profit Summary (Keeping static for now until reports are fully dynamic)
  const [profitSummary] = useState({
    month: new Date().toLocaleString('default', { month: 'short', year: 'numeric' }),
    revenue: 0, expenses: 0, netProfit: 0, growth: '0%'
  });

  // --- FETCH DATA FROM SUPABASE ---
  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      // 1. Fetch Today's Sales (Using your SQL View)
      const { data: salesData } = await supabase.from('view_today_sales').select('*').single();
      
      // 2. Fetch Low Stock Alerts (Using your SQL View)
      const { data: lowStockData } = await supabase.from('view_low_stock_alerts').select('*');
      
      // 3. Fetch Expiry Alerts (Using your SQL View)
      const { data: expiryData } = await supabase.from('view_expiry_alerts').select('*');
      
      // 4. Fetch Recent Bills
      const { data: billsData } = await supabase.from('bills').select('*').order('created_at', { ascending: false }).limit(4);

      // 5. Total Purchases (Sum of all POs)
      const { data: poData } = await supabase.from('purchase_orders').select('grand_total');
      const totalPur = poData?.reduce((sum, po) => sum + Number(po.grand_total), 0) || 0;

      // 6. Total Stock Items
      const { count: stockCount } = await supabase.from('stocks').select('*', { count: 'exact', head: true });

      // Update UI with real data
      setMetrics({
        todaySales: salesData?.total_sales || 0,
        totalPurchases: totalPur,
        totalStock: stockCount || 0,
        pendingPayments: salesData?.total_pending || 0
      });
      
      setLowStock(lowStockData || []);
      setExpiryAlerts(expiryData || []);
      setRecentBills(billsData || []);

    } catch (error) {
      console.error("Error fetching dashboard data:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6 pb-20 relative">
      
      {/* HEADER & QUICK ACTIONS */}
      <header className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 mb-4">
        <div>
          <h1 className="text-3xl font-bold text-white flex items-center gap-3">
            <Activity className="text-cyan-400" /> Pharmacy Dashboard
          </h1>
          <p className="text-gray-400 mt-1">Real-time system overview from Supabase Database.</p>
        </div>
        
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={fetchDashboardData} className="p-2 border border-white/10 text-gray-400 rounded-lg hover:text-white hover:bg-white/5 transition" title="Refresh Data">
            <RefreshCw size={18} className={loading ? "animate-spin text-cyan-400" : ""} />
          </button>
          <Link href="/billing" className="flex items-center gap-2 px-4 py-2 bg-cyan-500 text-black font-bold rounded-lg hover:bg-cyan-400 transition shadow-[0_0_15px_rgba(6,182,212,0.3)]">
            <Zap size={16} /> Quick Billing
          </Link>
          <Link href="/purchase-order" className="flex items-center gap-2 px-4 py-2 border border-emerald-500/50 text-emerald-400 bg-emerald-500/10 rounded-lg hover:bg-emerald-500/20 transition font-medium">
            <Plus size={16} /> Quick Purchase Entry
          </Link>
          <Link href="/reports" className="flex items-center gap-2 px-4 py-2 border border-white/10 text-white rounded-lg hover:bg-white/5 transition text-sm">
            <FileBarChart size={16} /> View Reports
          </Link>
        </div>
      </header>

      {/* TOP 4 METRICS */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="glass-card p-6 border-cyan-500/20 relative overflow-hidden group hover:border-cyan-500/50 transition">
          <div className="absolute top-0 right-0 p-4 bg-cyan-500/10 rounded-bl-2xl text-cyan-400">
            <TrendingUp size={24} />
          </div>
          <p className="text-gray-500 text-xs uppercase tracking-widest font-bold">Today Sales</p>
          <h3 className="text-3xl font-bold text-white mt-2">
            {loading ? '...' : `₹${metrics.todaySales.toFixed(2)}`}
          </h3>
        </div>

        <div className="glass-card p-6 border-blue-500/20 relative overflow-hidden hover:border-blue-500/50 transition">
          <div className="absolute top-0 right-0 p-4 bg-blue-500/10 rounded-bl-2xl text-blue-400">
            <ShoppingCart size={24} />
          </div>
          <p className="text-gray-500 text-xs uppercase tracking-widest font-bold">Total Purchases</p>
          <h3 className="text-3xl font-bold text-white mt-2">
            {loading ? '...' : `₹${metrics.totalPurchases.toFixed(2)}`}
          </h3>
        </div>

        <div className="glass-card p-6 border-purple-500/20 relative overflow-hidden hover:border-purple-500/50 transition">
          <div className="absolute top-0 right-0 p-4 bg-purple-500/10 rounded-bl-2xl text-purple-400">
            <Package size={24} />
          </div>
          <p className="text-gray-500 text-xs uppercase tracking-widest font-bold">Total Stock Items</p>
          <h3 className="text-3xl font-bold text-white mt-2">
            {loading ? '...' : metrics.totalStock}
          </h3>
        </div>

        <div className="glass-card p-6 border-amber-500/20 relative overflow-hidden hover:border-amber-500/50 transition">
          <div className="absolute top-0 right-0 p-4 bg-amber-500/10 rounded-bl-2xl text-amber-400">
            <CreditCard size={24} />
          </div>
          <p className="text-gray-500 text-xs uppercase tracking-widest font-bold">Pending Payments</p>
          <h3 className="text-3xl font-bold text-amber-400 mt-2">
             {loading ? '...' : `₹${metrics.pendingPayments.toFixed(2)}`}
          </h3>
        </div>
      </div>

      {/* MIDDLE SECTION: RECENT BILLS & PROFIT SUMMARY */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* RECENT BILLS */}
        <div className="glass-card lg:col-span-2 overflow-hidden flex flex-col">
          <div className="p-5 border-b border-white/10 flex justify-between items-center bg-white/5">
            <h2 className="text-white font-bold flex items-center gap-2">
              <FileText size={18} className="text-cyan-400"/> Recent Bills (Database)
            </h2>
            <Link href="/bill-preview" className="text-xs text-cyan-400 hover:underline flex items-center gap-1">
              View All <ArrowRight size={12}/>
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-gray-400">
              <thead className="bg-[#0b1120] text-[10px] uppercase tracking-widest text-gray-500">
                <tr>
                  <th className="px-5 py-3">Bill No</th>
                  <th className="px-5 py-3">Time</th>
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {loading ? (
                  <tr><td colSpan={4} className="px-5 py-8 text-center">Loading data...</td></tr>
                ) : recentBills.length === 0 ? (
                  <tr><td colSpan={4} className="px-5 py-8 text-center text-gray-500">No bills found in database.</td></tr>
                ) : (
                  recentBills.map((bill, i) => (
                    <tr key={i} className="hover:bg-white/5 transition">
                      <td className="px-5 py-3 text-cyan-400 font-mono">{bill.bill_number}</td>
                      <td className="px-5 py-3 flex items-center gap-2"><Clock size={12} className="text-gray-500"/> {new Date(bill.created_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</td>
                      <td className="px-5 py-3 text-white">{bill.customer_name || 'Walk-in'}</td>
                      <td className="px-5 py-3 text-right text-white font-bold">₹{Number(bill.grand_total).toFixed(2)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* MONTHLY PROFIT SUMMARY */}
        <div className="glass-card p-6 flex flex-col">
          <h2 className="text-white font-bold flex items-center gap-2 border-b border-white/10 pb-4 mb-4">
            <TrendingUp size={18} className="text-emerald-400"/> Monthly Profit Summary
          </h2>
          <div className="flex-1 flex flex-col justify-center space-y-6 opacity-50">
            <p className="text-center text-xs text-gray-400 mb-4">(Awaiting Reports Integration)</p>
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="text-gray-400">Revenue</span>
                <span className="text-white font-bold">₹{profitSummary.revenue}</span>
              </div>
              <div className="w-full bg-white/5 h-2 rounded-full overflow-hidden">
                <div className="bg-cyan-500 h-full w-[0%]"></div>
              </div>
            </div>
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="text-gray-400">Expenses</span>
                <span className="text-white font-bold">₹{profitSummary.expenses}</span>
              </div>
              <div className="w-full bg-white/5 h-2 rounded-full overflow-hidden">
                <div className="bg-red-400 h-full w-[0%]"></div>
              </div>
            </div>
            <div className="pt-4 border-t border-white/10 text-center">
              <p className="text-xs text-gray-500 uppercase tracking-widest mb-1">Net Profit ({profitSummary.month})</p>
              <p className="text-3xl font-black text-gray-500 flex items-center justify-center gap-2">
                ₹{profitSummary.netProfit} 
              </p>
            </div>
          </div>
        </div>

      </div>

      {/* BOTTOM SECTION: ALERTS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* LOW STOCK ALERTS */}
        <div className="glass-card overflow-hidden">
           <div className="p-4 border-b border-white/10 bg-amber-500/5 flex justify-between items-center">
            <h2 className="text-amber-400 font-bold flex items-center gap-2 text-sm">
              <AlertTriangle size={18} /> Low Stock Alerts
            </h2>
            <span className="bg-amber-500 text-black text-xs font-bold px-2 py-0.5 rounded-full">{lowStock.length}</span>
          </div>
          <div className="p-4 space-y-3">
            {loading ? <p className="text-center text-gray-500 text-sm">Loading alerts...</p> : 
             lowStock.length === 0 ? <p className="text-center text-gray-500 text-sm">No low stock items.</p> :
             lowStock.map((item, i) => (
              <div key={i} className="flex justify-between items-center bg-white/5 p-3 rounded-lg border border-white/5">
                <p className="text-white text-sm font-medium">{item.medicine_name}</p>
                <div className="flex items-center gap-3">
                  <span className={`text-xs font-bold px-2 py-1 rounded ${item.total_available === 0 ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'}`}>
                    {item.total_available === 0 ? 'Out of Stock' : `${item.total_available} Left`}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* EXPIRY ALERTS */}
        <div className="glass-card overflow-hidden">
           <div className="p-4 border-b border-white/10 bg-red-500/5 flex justify-between items-center">
            <h2 className="text-red-400 font-bold flex items-center gap-2 text-sm">
              <ShieldAlert size={18} /> Expiry Alerts
            </h2>
             <span className="bg-red-500 text-white text-xs font-bold px-2 py-0.5 rounded-full">{expiryAlerts.length}</span>
          </div>
          <div className="p-4 space-y-3">
            {loading ? <p className="text-center text-gray-500 text-sm">Loading alerts...</p> : 
             expiryAlerts.length === 0 ? <p className="text-center text-gray-500 text-sm">No expiring items.</p> :
             expiryAlerts.map((item, i) => (
              <div key={i} className="flex justify-between items-center bg-white/5 p-3 rounded-lg border border-white/5">
                <div>
                  <p className="text-white text-sm font-medium">{item.medicine_name}</p>
                  <p className="text-gray-500 text-xs font-mono mt-0.5">Batch: {item.batch_number}</p>
                </div>
                <div className="text-right">
                  <span className="bg-red-500/10 text-red-400 border border-red-500/30 text-xs font-bold px-2 py-1 rounded uppercase">
                    Expires: {new Date(item.expiry_date).toLocaleDateString()}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>

    </div>
  );
}