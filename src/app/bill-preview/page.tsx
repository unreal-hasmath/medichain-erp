"use client";
import React, { useState, useEffect } from 'react';
import { 
  Printer, Download, MessageCircle, FileText, 
  Search, CheckCircle2, Building2, User, CreditCard
} from 'lucide-react';
import { supabase } from '../../lib/supabase';

// --- DUMMY FALLBACK DATA (Used only while initial loading) ---
const dummyBill = {
  shopName: "H² PHARMACY",
  gstNumber: "33ABCDE1234F1Z5",
  address: "123 Health Avenue, Medical Tech Park, Chennai - 600001",
  phone: "+91 98765 43210",
  billNumber: "Loading...",
  date: "Loading...",
  customerName: "Loading...",
  customerMobile: "...",
  paymentMethod: "...",
  items: [],
  discount: 0.00
};

export default function BillPreviewPage() {
  const [searchBillNo, setSearchBillNo] = useState('');
  const [bill, setBill] = useState<any>(dummyBill);
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    fetchLatestBill();
  }, []);

  const fetchLatestBill = async () => {
    try {
      const { data, error } = await supabase
        .from('bills')
        .select('bill_number')
        .order('created_at', { ascending: false })
        .limit(1)
        .single();
        
      if (data) {
        handleSearchAPI(data.bill_number);
      }
    } catch (e) {
      console.error("No initial bill found");
    }
  };

  const handleSearchAPI = async (billNoToSearch = searchBillNo) => {
    if (!billNoToSearch) return alert("Please enter a Bill Number!");
    
    setIsSearching(true);
    try {
      const { data: settings } = await supabase.from('system_settings').select('*').limit(1).single();
      
      const { data: billData, error } = await supabase
        .from('bills')
        .select(`
          *,
          bill_items (
            quantity, selling_price, gst_percentage, batch_number,
            medicines ( name )
          )
        `)
        .eq('bill_number', billNoToSearch)
        .single();

      if (error) throw error;

      if (billData) {
        setBill({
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
            rate: Number(item.selling_price),
            gst: Number(item.gst_percentage)
          })),
          discount: Number(billData.discount_amount || 0)
        });
        setSearchBillNo(billData.bill_number); 
      }
    } catch (error: any) {
      console.error("Error fetching bill:", error);
      alert("Bill not found! Please check the Bill Number.");
    } finally {
      setIsSearching(false);
    }
  };

  const calculations = bill.items.reduce((acc: any, item: any) => {
    const subtotal = item.qty * item.rate;
    const gstAmt = (subtotal * item.gst) / 100;
    acc.subtotal += subtotal;
    acc.totalGst += gstAmt;
    return acc;
  }, { subtotal: 0, totalGst: 0 });

  const grandTotal = calculations.subtotal + calculations.totalGst - bill.discount;

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPDF = () => {
    alert("To save a High-Quality Vector PDF:\n\n1. In the Print window, change the 'Destination' or 'Printer' to 'Save as PDF'.\n2. Click Save.\n\nThis method ensures crystal-clear, text-searchable bills without blurry images!");
    window.print();
  };

  const handleWhatsAppShare = () => {
    const text = `Hello ${bill.customerName},\n\nThank you for visiting ${bill.shopName}!\nHere are your bill details:\nBill No: ${bill.billNumber}\nTotal Amount: ₹${grandTotal.toFixed(2)}\nPayment: ${bill.paymentMethod}\n\nGet well soon!`;
    const whatsappUrl = `https://wa.me/91${bill.customerMobile !== 'N/A' ? bill.customerMobile : ''}?text=${encodeURIComponent(text)}`;
    window.open(whatsappUrl, '_blank');
  };

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-6 pb-20 relative">
      
      <header className="flex flex-col md:flex-row justify-between items-start md:items-end mb-8 gap-4 print:hidden">
        <div>
          <h1 className="text-2xl font-bold mb-1 text-white flex items-center gap-2">
            <FileText className="text-cyan-400" /> Bill Preview & Export
          </h1>
          <p className="text-gray-400 text-sm">Search old bills, reprint, download PDF or share via WhatsApp.</p>
        </div>
        
        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="glass-card flex items-center px-3 py-2 border-cyan-500/30 focus-within:border-cyan-400 transition w-full md:w-72">
            <Search size={18} className="text-gray-500 mr-2" />
            <input 
              type="text" 
              placeholder="Enter Bill No (e.g. BILL-...)" 
              value={searchBillNo}
              onChange={(e) => setSearchBillNo(e.target.value)}
              className="bg-transparent border-none outline-none text-sm text-white w-full"
            />
          </div>
          <button onClick={() => handleSearchAPI()} className="px-6 py-2.5 bg-white/10 hover:bg-white/20 text-white rounded-lg transition font-medium border border-white/10">
            {isSearching ? 'Searching...' : 'Find'}
          </button>
        </div>
      </header>

      <div className="flex flex-col lg:flex-row gap-8 items-start">
        
        <div 
          id="invoice-print-area" 
          className="w-full lg:flex-1 bg-white rounded-xl shadow-2xl overflow-hidden print:shadow-none print:rounded-none"
        >
          <div className="p-8 md:p-12 print:p-0">
            {/* Invoice Header */}
            <div className="text-center border-b-2 border-gray-200 pb-6 mb-6 print:pb-4 print:mb-4">
              <h1 className="text-3xl font-black text-gray-800 tracking-tight flex justify-center items-center gap-2">
                <Building2 size={28} className="text-gray-700"/> {bill.shopName}
              </h1>
              <p className="text-gray-500 text-sm mt-2">{bill.address}</p>
              <p className="text-gray-500 text-sm">Ph: {bill.phone} | GSTIN: <span className="font-bold text-gray-700">{bill.gstNumber}</span></p>
              
              <h2 className="mt-6 print:mt-4 inline-block bg-cyan-50 px-6 py-1.5 rounded-full text-sm font-bold text-cyan-800 tracking-widest uppercase border border-cyan-200">
                Tax Invoice
              </h2>
            </div>

            {/* FIXED: Customer & Bill Details ALWAYS Side-by-Side */}
            <div className="flex justify-between items-start mb-8 print:mb-4 text-sm gap-6">
              <div className="bg-gray-50 p-4 rounded-lg border border-gray-100 flex-1 w-full">
                <p className="text-gray-500 mb-2 uppercase text-xs font-bold tracking-wider flex items-center gap-1"><User size={14}/> Billed To:</p>
                <p className="font-bold text-gray-800 text-lg">{bill.customerName}</p>
                <p className="text-gray-600">Mobile: {bill.customerMobile}</p>
              </div>
              <div className="bg-gray-50 p-4 rounded-lg border border-gray-100 flex-1 w-full text-right">
                <p className="text-gray-500 mb-2 uppercase text-xs font-bold tracking-wider">Invoice Details:</p>
                <p><span className="text-gray-500">Bill No:</span> <span className="font-bold text-gray-800">{bill.billNumber}</span></p>
                <p><span className="text-gray-500">Date:</span> <span className="font-medium text-gray-800">{bill.date}</span></p>
                <p className="flex items-center justify-end gap-1 mt-1"><CreditCard size={14} className="text-gray-500"/><span className="text-gray-500">Payment:</span> <span className="font-bold text-emerald-600">{bill.paymentMethod}</span></p>
              </div>
            </div>

            {/* Items Table */}
            <table className="w-full text-left text-sm mb-6 print:mb-4 border-collapse">
              <thead className="bg-gray-800 text-white">
                <tr>
                  <th className="py-3 px-4 font-bold uppercase text-xs rounded-tl-lg">Item Description</th>
                  <th className="py-3 px-2 font-bold uppercase text-xs text-center">Qty</th>
                  <th className="py-3 px-2 font-bold uppercase text-xs text-right">Rate</th>
                  <th className="py-3 px-2 font-bold uppercase text-xs text-center">GST%</th>
                  <th className="py-3 px-4 font-bold uppercase text-xs text-right rounded-tr-lg">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {bill.items.map((item: any, idx: number) => (
                  <tr key={idx} className="hover:bg-gray-50">
                    <td className="py-4 print:py-2 px-4 border-l border-gray-200">
                      <p className="font-bold text-gray-800">{item.name}</p>
                      <p className="text-xs text-gray-500">Batch: {item.batch}</p>
                    </td>
                    <td className="py-4 print:py-2 px-2 text-center font-medium text-gray-800">{item.qty}</td>
                    <td className="py-4 print:py-2 px-2 text-right text-gray-600">₹{item.rate.toFixed(2)}</td>
                    <td className="py-4 print:py-2 px-2 text-center text-gray-500 text-xs">{item.gst}%</td>
                    <td className="py-4 print:py-2 px-4 text-right font-bold text-gray-800 border-r border-gray-200">
                       ₹{((item.qty * item.rate) + ((item.qty * item.rate) * item.gst / 100)).toFixed(2)}
                    </td>
                  </tr>
                ))}
                {bill.items.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-gray-500 italic border-l border-r border-gray-200">No items found for this bill.</td>
                  </tr>
                )}
              </tbody>
            </table>

            {/* Totals Section */}
            <div className="border-t-2 border-gray-200 pt-4 print:pt-2 w-full md:w-2/3 ml-auto text-sm space-y-2">
              <div className="flex justify-between text-gray-600 px-4">
                <span>Sub Total:</span>
                <span className="font-medium">₹{calculations.subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-gray-600 px-4">
                <span>Total GST Amount:</span>
                <span className="font-medium">+ ₹{calculations.totalGst.toFixed(2)}</span>
              </div>
              {bill.discount > 0 && (
                <div className="flex justify-between text-emerald-600 px-4">
                  <span>Discount Applied:</span>
                  <span className="font-medium">- ₹{bill.discount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-xl print:text-lg font-black text-gray-900 bg-gray-100 p-4 print:p-3 rounded-lg mt-4 print:mt-2">
                <span>Grand Total:</span>
                <span>₹{Math.max(0, grandTotal).toFixed(2)}</span>
              </div>
            </div>

            {/* Footer */}
            <div className="mt-12 print:mt-6 text-center text-xs text-gray-500 border-t border-gray-200 pt-6 print:pt-4">
              <p className="font-bold flex justify-center items-center gap-1 text-gray-700 mb-1"><CheckCircle2 size={14} className="text-emerald-500"/> Thank you for your purchase!</p>
              <p>Goods once sold cannot be taken back or exchanged without original receipt.</p>
            </div>

          </div>
        </div>

        {/* RIGHT: Action Buttons */}
        <div className="w-full lg:w-80 flex flex-col gap-4 shrink-0 print:hidden sticky top-8">
          <div className="glass-card p-6 space-y-4 border-cyan-500/20">
            <h3 className="text-white font-bold mb-4 border-b border-white/10 pb-2 text-lg">Bill Actions</h3>
            
            <button onClick={handlePrint} className="w-full py-3.5 rounded-xl bg-cyan-500 text-black font-bold hover:bg-cyan-400 transition flex items-center justify-center gap-2 shadow-[0_0_15px_rgba(6,182,212,0.3)]">
              <Printer size={18} /> Print Bill
            </button>
            
            <button 
              onClick={handleDownloadPDF} 
              className="w-full py-3.5 rounded-xl border border-cyan-500/50 text-cyan-400 hover:bg-cyan-500/10 transition flex items-center justify-center gap-2 font-medium"
            >
              <Download size={18} /> Download PDF
            </button>
            
            <div className="my-4 border-t border-white/10"></div>
            
            <button onClick={handleWhatsAppShare} className="w-full py-3.5 rounded-xl bg-[#25D366] text-black font-bold hover:bg-[#20bd5a] transition flex items-center justify-center gap-2 shadow-[0_0_15px_rgba(37,211,102,0.2)]">
              <MessageCircle size={18} /> Share via WhatsApp
            </button>
          </div>
          
          <div className="bg-emerald-500/10 border border-emerald-500/20 p-4 rounded-xl flex items-start gap-3">
            <CheckCircle2 size={20} className="text-emerald-400 shrink-0 mt-0.5" />
            <p className="text-sm text-gray-300">This bill is successfully paid via <strong className="text-emerald-400">{bill.paymentMethod}</strong> and synced to the database.</p>
          </div>
        </div>

      </div>
    </div>
  );
}