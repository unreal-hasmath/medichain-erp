"use client";
import React, { useState, useEffect, useRef } from 'react';
import { 
  ShoppingCart, Search, User, Phone, ScanLine, 
  Trash2, Receipt, Printer, X, CheckCircle2, Calculator, Plus, Minus,
  Eye, Undo2, Replace, Wallet, Download, Calendar, ChevronLeft, ChevronRight,
  Building2, CreditCard, MessageCircle, FileText
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import Swal from 'sweetalert2'; // <-- SWEETALERT IMPORTED

export default function POSBillingHub() {
  const [activeView, setActiveView] = useState<'list' | 'pos' | 'preview'>('list');
  
  // --- LIST VIEW STATES ---
  const [allBills, setAllBills] = useState<any[]>([]);
  const [listSearch, setListSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [rowsPerPage, setRowsPerPage] = useState<number | 'All'>(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [isFetchingBills, setIsFetchingBills] = useState(false);

  // --- PREVIEW STATES ---
  const [previewBill, setPreviewBill] = useState<any>(null);

  // --- POS (CREATE/EDIT) STATES ---
  const [customerInfo, setCustomerInfo] = useState({ name: '', phone: '' });
  const [searchQuery, setSearchQuery] = useState('');
  const [barcodeInput, setBarcodeInput] = useState('');
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [cart, setCart] = useState<any[]>([]);
  
  const [overallDiscount, setOverallDiscount] = useState<number | ''>('');
  const [manualGst, setManualGst] = useState<number | ''>(''); 
  const [paidAmount, setPaidAmount] = useState<number | ''>(''); 
  const [alreadyPaid, setAlreadyPaid] = useState<number>(0); 
  const [previousBalance, setPreviousBalance] = useState<number>(0); 
  
  const [billNumber, setBillNumber] = useState('');
  const [editingBillId, setEditingBillId] = useState<string | null>(null); 
  
  const [availableStockDB, setAvailableStockDB] = useState<any[]>([]);
  const [isLoadingStock, setIsLoadingStock] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchStocks();
    fetchBillsList();
  }, []);

  const fetchStocks = async () => {
    setIsLoadingStock(true);
    try {
      const { data } = await supabase
        .from('stocks')
        .select('id, batch_number, available_quantity, selling_price, medicines ( id, name )')
        .gt('available_quantity', 0);
      if (data) {
        const formatted = data.map((item: any) => ({
          stock_id: item.id,
          medicine_id: item.medicines?.id,
          name: item.medicines?.name || 'Unknown',
          batch: item.batch_number,
          availableQty: item.available_quantity,
          price: Number(item.selling_price),
          gst: 0, 
          barcode: item.batch_number 
        }));
        setAvailableStockDB(formatted);
      }
    } catch (e) { console.error(e); } 
    finally { setIsLoadingStock(false); }
  };

  const fetchBillsList = async () => {
    setIsFetchingBills(true);
    try {
      const { data } = await supabase
        .from('bills')
        .select('*')
        .order('created_at', { ascending: false });
      if (data) setAllBills(data);
    } catch (e) { console.error(e); }
    finally { setIsFetchingBills(false); }
  };

  useEffect(() => {
    if (customerInfo.phone.length === 10 && activeView === 'pos' && !editingBillId) {
      checkCustomerBalance(customerInfo.phone);
    } else if (customerInfo.phone.length < 10) {
      setPreviousBalance(0);
    }
  }, [customerInfo.phone, activeView, editingBillId]);

  const checkCustomerBalance = async (mobile: string) => {
    try {
      const { data } = await supabase
        .from('bills')
        .select('balance')
        .eq('customer_mobile', mobile);
      
      if (data && data.length > 0) {
        const totalPending = data.reduce((acc, curr) => acc + Number(curr.balance || 0), 0);
        setPreviousBalance(totalPending);
      } else {
        setPreviousBalance(0);
      }
    } catch (e) { console.error(e); }
  };

  const filteredBills = allBills.filter(bill => {
    const matchesSearch = (bill.customer_name?.toLowerCase().includes(listSearch.toLowerCase())) ||
                          (bill.customer_mobile?.includes(listSearch));
    let matchesDate = true;
    if (bill.bill_date) {
      const bDate = bill.bill_date.split('T')[0];
      if (fromDate) matchesDate = matchesDate && bDate >= fromDate;
      if (toDate) matchesDate = matchesDate && bDate <= toDate;
    }
    return matchesSearch && matchesDate;
  });

  const numRows = rowsPerPage === 'All' ? (filteredBills.length || 1) : Number(rowsPerPage);
  const paginatedBills = filteredBills.slice((currentPage - 1) * numRows, currentPage * numRows);
  const totalPages = Math.max(1, Math.ceil(filteredBills.length / numRows));

  const handleExportExcel = () => {
    if (filteredBills.length === 0) {
      return Swal.fire({ title: 'Oops!', text: 'No data to export!', icon: 'warning', background: '#0b1120', color: '#fff', confirmButtonColor: '#06b6d4' });
    }
    const headers = "Bill No,Date & Time,Customer,Contact,Total,Paid,Balance";
    const rows = filteredBills.map(b => `"${b.bill_number}","${new Date(b.bill_date).toLocaleString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }).toUpperCase()}","${b.customer_name}","${b.customer_mobile}",${b.grand_total},${b.paid_amount},${b.balance}`).join("\n");
    const encodedUri = encodeURI("data:text/csv;charset=utf-8," + headers + "\n" + rows);
    const link = document.createElement("a");
    link.href = encodedUri; link.download = "bills_report.csv";
    link.click();
  };

  // --- ACTIONS ---
  const handleViewBill = async (billId: string, billNo: string) => {
    try {
      const { data: settings } = await supabase.from('system_settings').select('*').limit(1).single();
      const { data: billData } = await supabase.from('bills').select('*, bill_items(quantity, selling_price, batch_number, medicines(name))').eq('id', billId).single();
      if (billData) {
        const calculatedSubtotal = billData.subtotal || billData.bill_items.reduce((acc:any, item:any) => acc + (item.quantity * item.selling_price), 0);
        
        setPreviewBill({
          shopName: settings?.shop_name || "H² PHARMACY",
          gstNumber: settings?.gstin || "33ABCDE1234F1Z5",
          address: settings?.address || "123 Health Avenue, Medical Tech Park, Chennai - 600001",
          phone: settings?.phone || "+91 98765 43210",
          billNumber: billData.bill_number,
          date: new Date(billData.bill_date).toLocaleString('en-GB'),
          customerName: billData.customer_name || "Walk-in Customer",
          customerMobile: billData.customer_mobile || "N/A",
          paymentMethod: billData.payment_method || "Cash",
          items: billData.bill_items.map((item: any) => ({
            name: item.medicines?.name || 'Unknown',
            batch: item.batch_number || '-',
            qty: item.quantity,
            rate: Number(item.selling_price)
          })),
          subtotal: Number(calculatedSubtotal),
          discount: Number(billData.discount_amount || 0),
          gstAmount: Number(billData.gst_amount || 0), 
          paidAmount: Number(billData.paid_amount || 0),
          balance: Number(billData.balance || 0),
          grandTotal: Number(billData.grand_total || 0)
        });
        setActiveView('preview');
      }
    } catch (e) { Swal.fire({ title: 'Error', text: 'Failed to load bill', icon: 'error', background: '#0b1120', color: '#fff', confirmButtonColor: '#ef4444' }); }
  };

  const handleEditBill = async (billId: string, actionType: string) => {
    try {
      const { data: billData } = await supabase.from('bills').select('*, bill_items(*)').eq('id', billId).single();
      if (billData) {
        setEditingBillId(billData.id);
        setBillNumber(billData.bill_number);
        setCustomerInfo({ name: billData.customer_name, phone: billData.customer_mobile || '' });
        setOverallDiscount(Number(billData.discount_amount || 0) === 0 ? '' : Number(billData.discount_amount));
        setManualGst(Number(billData.gst_amount || 0) === 0 ? '' : Number(billData.gst_amount));
        setAlreadyPaid(Number(billData.paid_amount || 0)); 
        setPaidAmount(''); 
        setPreviousBalance(0); 

        const mappedCart = await Promise.all(billData.bill_items.map(async (item: any) => {
           const { data: med } = await supabase.from('medicines').select('name').eq('id', item.medicine_id).single();
           return {
             stock_id: item.stock_id,
             medicine_id: item.medicine_id,
             name: med?.name || 'Unknown',
             batch: item.batch_number,
             qty: item.quantity,
             price: Number(item.selling_price),
             availableQty: 9999 
           };
        }));
        setCart(mappedCart);
        setActiveView('pos');
      }
    } catch (e) { Swal.fire({ title: 'Error', text: 'Error opening bill for edit', icon: 'error', background: '#0b1120', color: '#fff', confirmButtonColor: '#ef4444' }); }
  };

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    const query = e.target.value;
    setSearchQuery(query);
    if (query.trim().length > 0) {
      const filtered = availableStockDB.filter(med => 
        med.availableQty > 0 && 
        (med.name.toLowerCase().includes(query.toLowerCase()) || med.batch.toLowerCase().includes(query.toLowerCase()))
      );
      setSuggestions(filtered);
    } else { setSuggestions([]); }
  };

  const addToCart = (medicine: any) => {
    const existingItem = cart.find(item => item.stock_id === medicine.stock_id);
    if (existingItem) {
      setCart(cart.map(item => item.stock_id === medicine.stock_id ? { ...item, qty: item.qty + 1 } : item));
    } else {
      setCart([...cart, { ...medicine, qty: 1 }]);
    }
    setSearchQuery(''); setSuggestions([]);
  };

  const handleBarcodeScan = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && barcodeInput.trim() !== '') {
      const found = availableStockDB.find(med => med.barcode === barcodeInput || med.batch === barcodeInput.toUpperCase());
      if (found) { addToCart(found); setBarcodeInput(''); } 
      else { Swal.fire({ title: 'Not Found', text: 'Barcode/Batch not found!', icon: 'warning', background: '#0b1120', color: '#fff', confirmButtonColor: '#f59e0b' }); }
    }
  };

  const updateQty = (stock_id: string, newQty: number) => {
    if (newQty <= 0) return removeFromCart(stock_id);
    setCart(cart.map(item => item.stock_id === stock_id ? { ...item, qty: newQty } : item));
  };

  const removeFromCart = (stock_id: string) => { setCart(cart.filter(item => item.stock_id !== stock_id)); };

  const calculations = cart.reduce((acc, item) => {
    acc.subtotal += (item.qty * item.price);
    acc.totalItems += item.qty;
    return acc;
  }, { subtotal: 0, totalItems: 0 });

  const grandTotal = calculations.subtotal + Number(manualGst || 0) - Number(overallDiscount || 0) + previousBalance;
  
  const currentNewPayment = paidAmount === '' ? 0 : Number(paidAmount);
  const totalPaidSoFar = alreadyPaid + currentNewPayment; 
  const pendingBalance = Math.max(0, grandTotal - totalPaidSoFar);

  const handleSaveBill = async () => {
    if (cart.length === 0 && !editingBillId) return Swal.fire({ title: 'Empty Cart', text: 'Please add items to the cart.', icon: 'warning', background: '#0b1120', color: '#fff', confirmButtonColor: '#f59e0b' });
    if (customerInfo.phone && customerInfo.phone.length !== 10) return Swal.fire({ title: 'Invalid Input', text: 'Strict Error: Mobile number must be exactly 10 digits!', icon: 'error', background: '#0b1120', color: '#fff', confirmButtonColor: '#ef4444' });
    if (!customerInfo.name || !customerInfo.phone) return Swal.fire({ title: 'Missing Info', text: 'Customer Name and Phone are required.', icon: 'warning', background: '#0b1120', color: '#fff', confirmButtonColor: '#f59e0b' });

    try {
      const billPayload = {
        customer_name: customerInfo.name,
        customer_mobile: customerInfo.phone,
        payment_method: 'Cash',
        subtotal: calculations.subtotal, 
        discount_amount: Number(overallDiscount || 0),
        gst_amount: Number(manualGst || 0), 
        grand_total: grandTotal,
        paid_amount: totalPaidSoFar,
        balance: pendingBalance
      };

      let currentBillId = editingBillId;

      if (editingBillId) {
        await supabase.from('bills').update(billPayload).eq('id', editingBillId);
        await supabase.from('bill_items').delete().eq('bill_id', editingBillId); 
      } else {
        const { data: bData, error } = await supabase.from('bills').insert(billPayload).select().single();
        if (error) throw error;
        currentBillId = bData.id;
        
        if (previousBalance > 0) {
           await supabase.from('bills').update({ balance: 0 }).eq('customer_mobile', customerInfo.phone).neq('id', currentBillId);
        }
      }

      const billItems = cart.map(item => ({
        bill_id: currentBillId,
        medicine_id: item.medicine_id,
        stock_id: item.stock_id,
        batch_number: item.batch,
        quantity: item.qty,
        selling_price: item.price,
        gst_percentage: 0 
      }));

      if (billItems.length > 0) {
        const { error: itemsError } = await supabase.from('bill_items').insert(billItems);
        if (itemsError) throw itemsError;
      }

      Swal.fire({
        title: 'Success!',
        text: `Bill ${editingBillId ? 'Updated' : 'Generated'} Successfully! 🔥`,
        icon: 'success',
        background: '#0b1120',
        color: '#fff',
        confirmButtonColor: '#06b6d4'
      });
      
      resetPOS();
      fetchBillsList(); 
    } catch (error: any) {
      console.error(error);
      Swal.fire({ title: 'Error', text: `Failed to save bill: ${error.message}`, icon: 'error', background: '#0b1120', color: '#fff', confirmButtonColor: '#ef4444' });
    }
  };

  const resetPOS = () => {
    setCart([]); setCustomerInfo({ name: '', phone: '' });
    setOverallDiscount(''); setManualGst(''); setPaidAmount(''); setPreviousBalance(0); setAlreadyPaid(0);
    setEditingBillId(null); setActiveView('list');
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => { if (searchRef.current && !searchRef.current.contains(e.target as Node)) setSuggestions([]); };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // ============================================================================
  // RENDER: PREVIEW COMPONENT
  // ============================================================================
  if (activeView === 'preview' && previewBill) {
    const calcPreviousArrears = previewBill.grandTotal - previewBill.subtotal - previewBill.gstAmount + previewBill.discount;

    return (
      <div className="p-4 md:p-8 max-w-5xl mx-auto space-y-6 pb-20">
        <header className="flex justify-between items-end print:hidden mb-6">
          <div><h1 className="text-2xl font-bold text-white flex items-center gap-2"><FileText className="text-cyan-400"/> Bill Preview</h1></div>
          <button onClick={() => setActiveView('list')} className="px-6 py-2 bg-white/10 text-white rounded-lg hover:bg-white/20 transition flex items-center gap-2 font-medium"><X size={16}/> Close</button>
        </header>

        <div className="bg-white rounded-xl shadow-2xl p-8 md:p-12 text-black print:p-0 print:shadow-none">
            <div className="text-center border-b-2 border-gray-200 pb-6 mb-6">
              <h1 className="text-3xl font-black text-gray-800 tracking-tight flex justify-center items-center gap-2"><Building2 size={28} className="text-gray-700"/> {previewBill.shopName}</h1>
              <p className="text-gray-500 text-sm mt-2">{previewBill.address}</p>
              <p className="text-gray-500 text-sm">Ph: {previewBill.phone} | GSTIN: <span className="font-bold text-gray-700">{previewBill.gstNumber}</span></p>
              <h2 className="mt-4 inline-block bg-cyan-50 px-6 py-1.5 rounded-full text-sm font-bold text-cyan-800 tracking-widest uppercase border border-cyan-200">Tax Invoice</h2>
            </div>

            <div className="flex justify-between items-start mb-8 text-sm gap-6">
              <div className="bg-gray-50 p-4 rounded-lg border border-gray-100 flex-1">
                <p className="text-gray-500 mb-2 uppercase text-xs font-bold tracking-wider">Billed To:</p>
                <p className="font-bold text-gray-800 text-lg">{previewBill.customerName}</p>
                <p className="text-gray-600">Mobile: {previewBill.customerMobile}</p>
              </div>
              <div className="bg-gray-50 p-4 rounded-lg border border-gray-100 flex-1 text-right">
                <p className="text-gray-500 mb-2 uppercase text-xs font-bold tracking-wider">Invoice Details:</p>
                <p><span className="text-gray-500">Bill No:</span> <span className="font-bold text-gray-800">{previewBill.billNumber}</span></p>
                <p><span className="text-gray-500">Date:</span> <span className="font-medium text-gray-800">{previewBill.date}</span></p>
              </div>
            </div>

            <table className="w-full text-left text-sm mb-6 border-collapse">
              <thead className="bg-gray-800 text-white">
                <tr>
                  <th className="py-3 px-4 font-bold uppercase text-xs rounded-tl-lg">Item Description</th>
                  <th className="py-3 px-2 font-bold uppercase text-xs text-center">Qty</th>
                  <th className="py-3 px-2 font-bold uppercase text-xs text-right">Rate</th>
                  <th className="py-3 px-4 font-bold uppercase text-xs text-right rounded-tr-lg">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {previewBill.items.map((item: any, idx: number) => (
                  <tr key={idx}>
                    <td className="py-4 px-4 border-l border-gray-200"><p className="font-bold text-gray-800">{item.name}</p><p className="text-xs text-gray-500">{item.batch}</p></td>
                    <td className="py-4 px-2 text-center font-medium text-gray-800">{item.qty}</td>
                    <td className="py-4 px-2 text-right text-gray-600">₹{item.rate.toFixed(2)}</td>
                    <td className="py-4 px-4 text-right font-bold text-gray-800 border-r border-gray-200">₹{(item.qty * item.rate).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="border-t-2 border-gray-200 pt-4 w-full md:w-2/3 ml-auto text-sm space-y-2">
              <div className="flex justify-between text-gray-600 px-4"><span>Sub Total:</span><span className="font-medium">₹{previewBill.subtotal.toFixed(2)}</span></div>
              {previewBill.gstAmount > 0 && <div className="flex justify-between text-gray-600 px-4"><span>Total GST Amount:</span><span className="font-medium">+ ₹{previewBill.gstAmount.toFixed(2)}</span></div>}
              {previewBill.discount > 0 && <div className="flex justify-between text-emerald-600 px-4"><span>Discount Applied:</span><span className="font-medium">- ₹{previewBill.discount.toFixed(2)}</span></div>}
              {calcPreviousArrears > 0.01 && <div className="flex justify-between text-red-500 px-4"><span>Previous Arrears Added:</span><span className="font-bold">+ ₹{calcPreviousArrears.toFixed(2)}</span></div>}
              
              <div className="flex justify-between text-lg font-black text-gray-900 px-4 pt-3 border-t border-gray-200 mt-2"><span>Grand Total:</span><span>₹{previewBill.grandTotal.toFixed(2)}</span></div>
              <div className="flex justify-between text-emerald-600 px-4"><span>Amount Paid:</span><span className="font-bold">₹{previewBill.paidAmount.toFixed(2)}</span></div>
              {previewBill.balance > 0 && <div className="flex justify-between text-red-500 px-4"><span>Pending Balance:</span><span className="font-bold">₹{previewBill.balance.toFixed(2)}</span></div>}
            </div>

            <div className="mt-12 text-center text-xs text-gray-500 border-t border-gray-200 pt-6">
              <p className="font-bold flex justify-center items-center gap-1 text-gray-700 mb-1"><CheckCircle2 size={14} className="text-emerald-500"/> Thank you!</p>
            </div>
            
            <div className="bg-gray-100 p-4 flex justify-end gap-4 print:hidden border-t border-gray-200 mt-8">
              <button onClick={() => window.print()} className="px-8 py-2.5 rounded-lg bg-cyan-600 text-white font-bold hover:bg-cyan-700 transition flex items-center gap-2"><Printer size={18} /> Print</button>
            </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // RENDER: LIST VIEW
  // ============================================================================
  if (activeView === 'list') {
    return (
      <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6 pb-20 relative">
        <header className="flex justify-between items-end print:hidden mb-4">
          <div>
            <h1 className="text-2xl font-bold mb-1 text-white flex items-center gap-2"><Receipt className="text-cyan-400" /> POS Billing Ledger</h1>
            <p className="text-gray-400 text-sm">Manage previous bills, customer dues, returns and exchanges.</p>
          </div>
          <button onClick={() => setActiveView('pos')} className="px-6 py-3 bg-cyan-500 text-black font-bold rounded-xl hover:bg-cyan-400 transition shadow-[0_0_15px_rgba(6,182,212,0.3)] flex items-center gap-2">
            <Plus size={18}/> Create New Bill
          </button>
        </header>

        <div className="flex justify-between items-center bg-white/5 p-4 rounded-t-xl border border-white/10 border-b-0 mt-8 relative print:hidden">
          <div className="flex items-center gap-4 w-1/2">
            <div className="flex-1 flex items-center bg-[#0b1120] border border-white/10 rounded-lg px-3 py-2 focus-within:border-cyan-500/50 transition">
              <Search size={16} className="text-gray-500 mr-2" />
              <input type="text" placeholder="Search Customer Name or Mobile..." value={listSearch} onChange={(e) => {setListSearch(e.target.value); setCurrentPage(1);}} className="bg-transparent border-none outline-none text-sm text-white w-full" />
            </div>
            <button onClick={() => setShowDatePicker(!showDatePicker)} className={`p-2 border border-white/10 rounded-lg transition ${showDatePicker || fromDate || toDate ? 'bg-cyan-500 text-black' : 'text-gray-400 hover:text-white hover:bg-white/5'}`}><Calendar size={18} /></button>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={() => window.print()} className="flex items-center gap-2 px-4 py-2 border border-white/10 text-white rounded-lg hover:bg-white/5 transition text-sm"><Printer size={16} /> Print</button>
            <button onClick={handleExportExcel} className="flex items-center gap-2 px-4 py-2 bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 rounded-lg hover:bg-emerald-500/20 transition text-sm font-medium"><Download size={16} /> Export</button>
          </div>
          {showDatePicker && (
            <div className="absolute top-16 left-0 glass-card p-4 z-10 flex gap-4 bg-[#0b1120] border-cyan-500/30 shadow-2xl">
              <div><label className="text-xs text-gray-400 block mb-1">From Date</label><input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="bg-white/5 border border-white/10 rounded px-2 py-1 text-sm text-white [color-scheme:dark]" /></div>
              <div><label className="text-xs text-gray-400 block mb-1">To Date</label><input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="bg-white/5 border border-white/10 rounded px-2 py-1 text-sm text-white [color-scheme:dark]" /></div>
              <div className="flex items-end"><button onClick={() => {setFromDate(''); setToDate('');}} className="px-3 py-1.5 rounded bg-red-500/10 text-red-400 text-xs font-medium hover:bg-red-500/20 transition">Clear</button></div>
            </div>
          )}
        </div>

        <div className="glass-card overflow-hidden rounded-t-none border-t-0 print:border-none print:shadow-none print:bg-transparent">
          <table className="w-full text-left text-sm text-gray-400 print:text-black print:text-xs border-collapse">
            <thead className="bg-[#0b1120] border-b border-white/10 uppercase text-[10px] tracking-widest text-gray-300 print:bg-transparent print:border-black">
              <tr>
                <th className="px-4 py-4 print:py-1 w-12 text-center print:border print:border-gray-300 print:text-black">S.No</th>
                <th className="px-4 py-4 print:py-1 print:border print:border-gray-300 print:text-black">Bill No</th>
                <th className="px-4 py-4 print:py-1 print:border print:border-gray-300 print:text-black">Date & Time</th>
                <th className="px-4 py-4 print:py-1 print:border print:border-gray-300 print:text-black">Name</th>
                <th className="px-4 py-4 print:py-1 print:border print:border-gray-300 print:text-black">Contact</th>
                <th className="px-4 py-4 print:py-1 text-right print:border print:border-gray-300 print:text-black">Total</th>
                <th className="px-4 py-4 print:py-1 text-right print:border print:border-gray-300 print:text-black">Balance</th>
                <th className="px-4 py-4 text-center print:hidden">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 print:divide-gray-300">
              {isFetchingBills ? <tr><td colSpan={8} className="p-8 text-center text-cyan-400 animate-pulse">Loading Database...</td></tr> : 
                paginatedBills.map((b, i) => (
                <tr key={b.id} className="hover:bg-white/5 transition print:text-black">
                  <td className="px-4 py-3 print:py-1 text-center text-gray-500 print:text-black font-medium print:border print:border-gray-300">
                    {(currentPage - 1) * numRows + i + 1}
                  </td>
                  <td className="px-4 py-3 print:py-1 print:border print:border-gray-300"><p className="text-white print:text-black font-mono">{b.bill_number}</p></td>
                  <td className="px-4 py-3 print:py-1 print:border print:border-gray-300 print:text-black">
                    {new Date(b.bill_date).toLocaleString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }).toUpperCase()}
                  </td>
                  <td className="px-4 py-3 print:py-1 font-bold text-white print:text-black print:border print:border-gray-300">{b.customer_name}</td>
                  <td className="px-4 py-3 print:py-1 print:text-black print:border print:border-gray-300">{b.customer_mobile}</td>
                  <td className="px-4 py-3 print:py-1 text-right font-mono text-cyan-400 print:text-black font-bold print:border print:border-gray-300">₹{b.grand_total}</td>
                  <td className="px-4 py-3 print:py-1 text-right font-mono text-red-400 print:text-black font-bold print:border print:border-gray-300">{Number(b.balance) > 0 ? `₹${b.balance}` : '-'}</td>
                  
                  <td className="px-4 py-3 print:hidden">
                    <div className="flex items-center justify-center gap-3">
                      <button onClick={() => handleViewBill(b.id, b.bill_number)} className="text-gray-400 hover:text-cyan-400" title="View Bill"><Eye size={16}/></button>
                      <button onClick={() => handleEditBill(b.id, 'return')} className="text-gray-400 hover:text-amber-400" title="Return Items"><Undo2 size={16}/></button>
                      <button onClick={() => handleEditBill(b.id, 'exchange')} className="text-gray-400 hover:text-purple-400" title="Exchange Items"><Replace size={16}/></button>
                      <button onClick={() => handleEditBill(b.id, 'update')} className="text-gray-400 hover:text-emerald-400" title="Update / Pay Dues"><Wallet size={16}/></button>
                    </div>
                  </td>
                </tr>
              ))}
              {!isFetchingBills && paginatedBills.length === 0 && <tr><td colSpan={8} className="p-12 text-center italic text-gray-500">No bills found in the database.</td></tr>}
            </tbody>
          </table>
          <div className="bg-[#0b1120] border-t border-white/10 p-4 flex justify-between items-center print:hidden">
            <div className="flex items-center gap-2 text-sm text-gray-400">
              <span>Show</span>
              <select value={rowsPerPage} onChange={(e) => {setRowsPerPage(e.target.value === 'All' ? 'All' : Number(e.target.value)); setCurrentPage(1);}} className="bg-white/5 border border-white/10 rounded px-2 py-1 outline-none text-white"><option value="10" className="bg-[#0b1120]">10</option><option value="50" className="bg-[#0b1120]">50</option><option value="All" className="bg-[#0b1120]">All</option></select>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1} className="p-2 border border-white/10 rounded-lg hover:bg-white/5 disabled:opacity-30"><ChevronLeft size={16} /></button>
              <button onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages || totalPages === 0} className="p-2 border border-white/10 rounded-lg hover:bg-white/5 disabled:opacity-30"><ChevronRight size={16} /></button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // RENDER: POS (CREATE / EDIT) COMPONENT
  // ============================================================================
  return (
    <div className="p-4 md:p-8 max-w-[1600px] mx-auto h-[calc(100vh-80px)] flex flex-col gap-6 relative z-0">
      
      <header className="flex justify-between items-end print:hidden shrink-0">
        <div>
          <h1 className="text-2xl font-bold mb-1 text-white flex items-center gap-2">
            <ShoppingCart className="text-cyan-400" /> {editingBillId ? `Editing Bill: ${billNumber}` : 'Create POS Bill'}
          </h1>
          <p className="text-gray-400 text-sm">Track customer balances and process payments easily.</p>
        </div>
        <button onClick={resetPOS} className="px-6 py-2 bg-white/10 text-white rounded-lg hover:bg-white/20 transition text-sm font-medium">Cancel / Back to Ledger</button>
      </header>

      <div className="flex flex-col lg:flex-row gap-6 flex-1 min-h-0 print:hidden">
        <div className="flex-1 flex flex-col gap-4 min-h-0">
          <div className="flex gap-4 relative z-50">
            <div className="glass-card p-2 flex-1 flex items-center gap-3 focus-within:border-emerald-500/50 transition">
              <ScanLine size={20} className="text-emerald-400 ml-2" />
              <input type="text" placeholder="Scan Barcode / Batch" value={barcodeInput} onChange={(e) => setBarcodeInput(e.target.value)} onKeyDown={handleBarcodeScan} className="bg-transparent border-none outline-none text-white w-full placeholder:text-gray-500"/>
            </div>
            <div className="bg-[#0b1120] border border-white/10 rounded-xl p-2 flex-[2] flex items-center gap-3 relative focus-within:border-cyan-500/50 transition z-[100]" style={{ overflow: 'visible' }} ref={searchRef}>
              <Search size={20} className="text-cyan-400 ml-2" />
              <input type="text" placeholder={isLoadingStock ? "Loading stocks..." : "Search Medicine Name..."} value={searchQuery} onChange={handleSearch} disabled={isLoadingStock} className="bg-transparent border-none outline-none text-white w-full placeholder:text-gray-500 disabled:opacity-50"/>
              {suggestions.length > 0 && (
                <div className="absolute top-full mt-2 left-0 w-full bg-[#1e293b] border border-cyan-500/50 rounded-xl shadow-[0_10px_40px_rgba(0,0,0,0.8)] z-[999] max-h-60 overflow-y-auto">
                  {suggestions.map((med) => (
                    <div key={med.stock_id} onClick={() => addToCart(med)} className="p-3 border-b border-white/10 hover:bg-white/10 cursor-pointer flex justify-between items-center transition">
                      <div><p className="text-white font-medium">{med.name} <span className="text-xs text-gray-400 ml-2">({med.batch})</span></p><p className="text-xs text-emerald-400">Available: {med.availableQty}</p></div>
                      <p className="text-cyan-400 font-bold">₹{med.price.toFixed(2)}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="glass-card flex-1 overflow-hidden flex flex-col border-cyan-500/20 relative z-0">
            <div className="overflow-y-auto custom-scrollbar flex-1">
              <table className="w-full text-left text-sm text-gray-400">
                <thead className="bg-[#0b1120] border-b border-white/10 uppercase text-[10px] tracking-widest text-gray-300 sticky top-0 z-10 shadow-md">
                  <tr>
                    <th className="px-4 py-3">Medicine Info</th>
                    <th className="px-4 py-3 text-center">Qty</th>
                    <th className="px-4 py-3 text-right">Price</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {cart.map((item) => (
                    <tr key={item.stock_id} className="hover:bg-white/5 transition">
                      <td className="px-4 py-3"><p className="text-white font-bold">{item.name}</p><p className="text-xs font-mono text-gray-500">{item.batch}</p></td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-center gap-2">
                          <button onClick={() => updateQty(item.stock_id, item.qty - 1)} className="p-1 bg-white/5 rounded hover:bg-white/10 text-white"><Minus size={14}/></button>
                          <input type="number" value={item.qty} onChange={(e) => updateQty(item.stock_id, parseInt(e.target.value) || 0)} className="w-12 bg-transparent text-center text-white font-bold outline-none border-b border-white/20 focus:border-cyan-400"/>
                          <button onClick={() => updateQty(item.stock_id, item.qty + 1)} className="p-1 bg-white/5 rounded hover:bg-white/10 text-white"><Plus size={14}/></button>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right text-gray-300">₹{item.price.toFixed(2)}</td>
                      <td className="px-4 py-3 text-right text-cyan-400 font-bold">₹{(item.qty * item.price).toFixed(2)}</td>
                      <td className="px-4 py-3 text-center"><button onClick={() => removeFromCart(item.stock_id)} className="text-gray-500 hover:text-red-400 transition p-1"><Trash2 size={16}/></button></td>
                    </tr>
                  ))}
                  {cart.length === 0 && <tr><td colSpan={5} className="px-6 py-20 text-center text-gray-500"><ShoppingCart size={40} className="mx-auto text-gray-700 mb-2" /><p>Cart is empty. Search DB medicines to begin billing.</p></td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="w-full lg:w-[400px] flex flex-col gap-4 shrink-0">
          <div className="glass-card p-5 space-y-4">
            <h2 className="text-white font-bold flex items-center gap-2 border-b border-white/10 pb-3 mb-4"><User size={18} className="text-cyan-400" /> Customer Details</h2>
            <div>
              <label className="text-xs text-gray-400 mb-1 block">Mobile Number (Strictly 10 digits) *</label>
              <div className="flex items-center bg-white/5 border border-white/10 rounded-lg px-3 py-2 focus-within:border-cyan-500/50">
                <Phone size={16} className="text-gray-500 mr-2" />
                <input type="tel" maxLength={10} placeholder="Enter exactly 10 digits..." value={customerInfo.phone} onChange={e => setCustomerInfo({...customerInfo, phone: e.target.value.replace(/\D/g, '')})} className="bg-transparent border-none outline-none text-white w-full text-sm"/>
              </div>
            </div>
            <div>
              <label className="text-xs text-gray-400 mb-1 block">Customer Name *</label>
              <input type="text" placeholder="Enter customer name..." value={customerInfo.name} onChange={e => setCustomerInfo({...customerInfo, name: e.target.value})} className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white outline-none focus:border-cyan-500/50 text-sm"/>
            </div>
          </div>

          <div className="glass-card p-5 flex-1 flex flex-col">
            <h2 className="text-white font-bold flex items-center gap-2 border-b border-white/10 pb-3 mb-4"><Calculator size={18} className="text-emerald-400" /> Bill & Payment Summary</h2>
            <div className="space-y-3 text-sm flex-1">
              <div className="flex justify-between text-gray-400"><span>Current Cart Total</span><span className="text-white font-medium">₹{calculations.subtotal.toFixed(2)}</span></div>
              
              <div className="flex justify-between items-center text-gray-400">
                <span>Manual GST (₹)</span>
                <input type="number" value={manualGst === 0 ? '' : manualGst} onChange={(e) => setManualGst(e.target.value === '' ? '' : parseFloat(e.target.value))} placeholder="0.00" className="w-24 bg-white/5 border border-white/10 rounded px-2 py-1 text-right text-emerald-400 outline-none focus:border-emerald-500/50"/>
              </div>

              <div className="flex justify-between items-center text-gray-400">
                <span>Discount (₹)</span>
                <input type="number" value={overallDiscount === 0 ? '' : overallDiscount} onChange={(e) => setOverallDiscount(e.target.value === '' ? '' : parseFloat(e.target.value))} placeholder="0.00" className="w-24 bg-white/5 border border-white/10 rounded px-2 py-1 text-right text-amber-400 outline-none focus:border-amber-500/50"/>
              </div>
              
              {alreadyPaid > 0 && (
                <div className="flex justify-between items-center text-gray-400 pt-2 border-t border-white/5">
                  <span className="text-xs">Historically Paid</span>
                  <span className="text-gray-300 font-mono line-through opacity-70">₹{alreadyPaid.toFixed(2)}</span>
                </div>
              )}

              {previousBalance > 0 && (
                <div className="flex justify-between text-red-400 font-bold bg-red-500/10 p-2 rounded">
                  <span>Previous Arrears (Due)</span><span>+ ₹{previousBalance.toFixed(2)}</span>
                </div>
              )}
            </div>

            <div className="border-t border-white/10 pt-4 mt-4 space-y-4">
              <div className="flex justify-between items-end">
                <span className="text-gray-400 uppercase tracking-widest text-xs">Grand Total</span>
                <span className="text-3xl font-bold text-cyan-400">₹{Math.max(0, grandTotal).toFixed(2)}</span>
              </div>
              
              <div className="flex justify-between items-center bg-[#0b1120] p-3 rounded-lg border border-white/10 focus-within:border-emerald-500/50">
                <span className="text-gray-300 font-bold text-sm">{editingBillId ? 'Pay Now (Current):' : 'Customer Paid:'}</span>
                <div className="flex items-center">
                  <span className="text-emerald-400 font-bold text-lg mr-1">₹</span>
                  <input 
                    type="number" 
                    value={paidAmount} 
                    onChange={(e) => setPaidAmount(e.target.value === '' ? '' : parseFloat(e.target.value))} 
                    placeholder="0.00" 
                    className="w-24 bg-transparent border-none text-right text-emerald-400 font-bold outline-none text-xl placeholder:text-emerald-900"
                  />
                </div>
              </div>
              <div className="flex justify-between items-center px-1">
                <span className="text-red-400/80 text-xs font-bold uppercase tracking-widest">Pending Balance</span>
                <span className="text-red-400 font-bold font-mono">₹{pendingBalance.toFixed(2)}</span>
              </div>
              <button onClick={handleSaveBill} className="w-full py-4 mt-2 rounded-xl bg-cyan-500 text-black font-bold hover:bg-cyan-400 transition text-lg flex items-center justify-center gap-2 glow-cyan">
                <Receipt size={20} /> {editingBillId ? 'Update Bill & Save' : 'Generate Final Bill'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}