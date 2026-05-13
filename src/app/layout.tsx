"use client";
import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import "./globals.css";
import { 
  LayoutDashboard, ShoppingCart, FileText, Package, 
  Receipt, BarChart3, Cpu, User, Mail, Phone, 
  Eye, EyeOff, Lock, Edit3, X, CheckCircle2, ShieldCheck, AlertCircle, LogOut
} from "lucide-react";
import Swal from 'sweetalert2'; // <-- SWEETALERT IMPORTED

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(""); 
  
  const [profile, setProfile] = useState({
    userId: "H2-ADMIN-01",
    name: "Hasmath (Hassi)",
    email: "admin@h2pharmacy.com",
    mobile: "9876543210",
    password: "adminpassword123"
  });

  useEffect(() => {
    const isAuth = localStorage.getItem('isAuth');
    if (!isAuth && pathname !== '/login') {
      router.push('/login'); 
    }
  }, [pathname, router]);

  const handleLogout = async () => {
    // --- SWEETALERT CONFIRM LOGOUT ---
    const result = await Swal.fire({
      title: 'Secure Logout',
      text: "Are you sure you want to log out?",
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#374151',
      confirmButtonText: 'Yes, Logout',
      background: '#0b1120',
      color: '#fff'
    });

    if (result.isConfirmed) {
      localStorage.removeItem('isAuth');
      setIsProfileOpen(false);
      router.push('/login');
    }
  };

  const handleSaveProfile = () => {
    setError(""); 
    if (!profile.name.trim()) return setError("Name cannot be empty.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email)) return setError("Please enter a valid email address.");
    if (!/^\d{10}$/.test(profile.mobile)) return setError("Mobile number must be exactly 10 digits.");
    setIsEditing(false);
    
    // --- SUCCESS TOAST FOR PROFILE SAVE ---
    Swal.fire({ title: 'Profile Updated!', icon: 'success', background: '#0b1120', color: '#fff', timer: 1500, showConfirmButton: false });
  };

  const closeProfile = () => {
    setIsProfileOpen(false);
    setIsEditing(false);
    setError("");
    setShowPassword(false);
  };

  const isLoginPage = pathname === '/login';

  if (isLoginPage) {
    return (
      <html lang="en">
        <body className="antialiased bg-[#050b14] text-slate-50 w-full h-screen">
          {children}
        </body>
      </html>
    );
  }

  return (
    <html lang="en">
      <body className="antialiased bg-[#0b1120] text-slate-50 flex h-screen overflow-hidden">
        
        {/* SIDEBAR */}
        <aside className="w-64 border-r border-white/10 flex flex-col p-6 h-full flex-shrink-0 z-10">
          <div className="flex items-center gap-3 mb-10 px-2">
            <div className="w-8 h-8 bg-cyan-500 rounded-lg glow-cyan flex items-center justify-center font-bold text-black">M</div>
            <span className="text-xl font-bold tracking-tight">MediChain</span>
          </div>

          <nav className="flex-1 space-y-2 overflow-y-auto pr-2 custom-scrollbar">
            {[
              { name: ' Dashboard', icon: LayoutDashboard, path: '/' },
              { name: ' Purchase Order', icon: ShoppingCart, path: '/purchase-order' },
              { name: ' Invoice', icon: FileText, path: '/invoice' },
              { name: ' Stock Mgt', icon: Package, path: '/stock' },
              { name: ' POS Billing', icon: Receipt, path: '/billing' },
              { name: ' Reports', icon: BarChart3, path: '/reports' },
              { name: ' Automation', icon: Cpu, path: '/automation' },
            ].map((item) => {
              const isActive = pathname === item.path;
              return (
                <Link 
                  href={item.path}
                  key={item.name}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 ${
                    isActive 
                      ? 'bg-cyan-500/10 text-cyan-400 font-bold border-l-4 border-cyan-400 shadow-[inset_4px_0_10px_rgba(6,182,212,0.1)]' 
                      : 'text-gray-400 hover:bg-white/5 hover:text-cyan-400 border-l-4 border-transparent font-medium'
                  }`}
                >
                  <item.icon size={20} />
                  <span className="text-sm">{item.name}</span>
                </Link>
              );
            })}
          </nav>

          <div className="pt-6 border-t border-white/10 mt-auto">
            <button 
              onClick={() => setIsProfileOpen(true)}
              className="w-full bg-white/5 hover:bg-cyan-500/10 hover:border-cyan-500/30 border border-transparent p-4 rounded-xl transition-all flex items-center gap-3 group text-left"
            >
              <div className="w-10 h-10 rounded-full bg-[#0b1120] border border-white/10 flex items-center justify-center group-hover:border-cyan-400 group-hover:text-cyan-400 transition-colors">
                <User size={18} />
              </div>
              <div>
                <p className="text-xs text-gray-500 mb-0.5">Logged in as</p>
                <p className="text-sm font-bold text-white group-hover:text-cyan-400 transition-colors">{profile.name}</p>
              </div>
            </button>
          </div>
        </aside>

        {/* MAIN CONTENT AREA */}
        <main className="flex-1 overflow-y-auto h-full relative z-0">
          {children}
        </main>

        {/* --- PROFILE MODAL --- */}
        {isProfileOpen && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-[#0b1120] border border-cyan-500/30 rounded-2xl shadow-[0_0_40px_rgba(6,182,212,0.15)] scale-in-center overflow-hidden">
              
              <div className="p-6 border-b border-white/10 flex justify-between items-center bg-gradient-to-r from-cyan-500/10 to-transparent">
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                  <ShieldCheck className="text-cyan-400"/> Admin Profile
                </h2>
                <div className="flex items-center gap-2">
                  {!isEditing ? (
                    <button onClick={() => { setIsEditing(true); setError(""); }} className="p-2 text-gray-400 hover:text-cyan-400 bg-white/5 hover:bg-white/10 rounded-lg transition" title="Edit Profile">
                      <Edit3 size={18} />
                    </button>
                  ) : (
                    <button onClick={handleSaveProfile} className="px-3 py-1.5 text-xs font-bold text-black bg-cyan-500 hover:bg-cyan-400 rounded-lg transition flex items-center gap-1 shadow-[0_0_10px_rgba(6,182,212,0.4)]">
                      <CheckCircle2 size={14} /> Save
                    </button>
                  )}
                  <button onClick={closeProfile} className="p-2 text-gray-400 hover:text-red-400 bg-white/5 hover:bg-white/10 rounded-lg transition">
                    <X size={18} />
                  </button>
                </div>
              </div>

              <div className="p-6 space-y-5">
                
                {error && (
                  <div className="bg-red-500/10 border border-red-500/30 text-red-400 px-4 py-2.5 rounded-xl text-xs font-medium flex items-center gap-2">
                    <AlertCircle size={14} className="shrink-0" /> {error}
                  </div>
                )}

                <div>
                  <label className="text-xs text-gray-500 font-bold uppercase tracking-wider mb-1.5 block">User ID (Non-Editable)</label>
                  <div className="flex items-center bg-white/5 border border-white/5 rounded-xl px-4 py-3 opacity-70">
                    <ShieldCheck size={16} className="text-gray-500 mr-3" />
                    <input type="text" value={profile.userId} disabled className="bg-transparent border-none outline-none text-white w-full font-mono text-sm" />
                  </div>
                </div>

                <div>
                  <label className="text-xs text-gray-400 mb-1.5 block">Full Name</label>
                  <div className={`flex items-center rounded-xl px-4 py-3 transition-colors ${isEditing ? 'bg-[#060b14] border border-cyan-500/50' : 'bg-white/5 border border-white/10'}`}>
                    <User size={16} className={`${isEditing ? 'text-cyan-400' : 'text-gray-500'} mr-3`} />
                    <input 
                      type="text" value={profile.name} onChange={e => setProfile({...profile, name: e.target.value})} disabled={!isEditing} 
                      className="bg-transparent border-none outline-none text-white w-full text-sm" 
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs text-gray-400 mb-1.5 block">Email Address</label>
                  <div className={`flex items-center rounded-xl px-4 py-3 transition-colors ${isEditing ? 'bg-[#060b14] border border-cyan-500/50' : 'bg-white/5 border border-white/10'}`}>
                    <Mail size={16} className={`${isEditing ? 'text-cyan-400' : 'text-gray-500'} mr-3`} />
                    <input 
                      type="email" value={profile.email} onChange={e => setProfile({...profile, email: e.target.value})} disabled={!isEditing} 
                      className="bg-transparent border-none outline-none text-white w-full text-sm" 
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs text-gray-400 mb-1.5 block">Mobile Number</label>
                  <div className={`flex items-center rounded-xl px-4 py-3 transition-colors ${isEditing ? 'bg-[#060b14] border border-cyan-500/50' : 'bg-white/5 border border-white/10'}`}>
                    <Phone size={16} className={`${isEditing ? 'text-cyan-400' : 'text-gray-500'} mr-3`} />
                    <input 
                      type="tel" maxLength={10} value={profile.mobile} onChange={e => setProfile({...profile, mobile: e.target.value.replace(/\D/g, '')})} disabled={!isEditing} 
                      className="bg-transparent border-none outline-none text-white w-full text-sm" 
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs text-gray-500 font-bold uppercase tracking-wider mb-1.5 block">Password (Non-Editable)</label>
                  <div className="flex items-center bg-white/5 border border-white/5 rounded-xl px-4 py-3 opacity-70">
                    <Lock size={16} className="text-gray-500 mr-3" />
                    <input 
                      type={showPassword ? "text" : "password"} value={profile.password} disabled 
                      className={`bg-transparent border-none outline-none text-white w-full text-sm ${showPassword ? '' : 'tracking-widest'}`} 
                    />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} className="text-gray-500 hover:text-cyan-400 transition ml-2 focus:outline-none">
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                {/* --- LOGOUT BUTTON --- */}
                <div className="border-t border-white/10 pt-5 mt-2">
                  <button onClick={handleLogout} className="w-full py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 font-bold hover:bg-red-500/20 transition flex items-center justify-center gap-2">
                    <LogOut size={18} /> Secure Logout
                  </button>
                </div>

              </div>
            </div>
          </div>
        )}

      </body>
    </html>
  );
}