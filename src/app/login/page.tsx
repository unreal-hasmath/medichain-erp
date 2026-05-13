"use client";
import React, { useState } from 'react';
import { Lock, User, LogIn, ShieldCheck, Activity } from 'lucide-react';
import { useRouter } from 'next/navigation';
import Swal from 'sweetalert2'; // <-- SWEETALERT IMPORTED

export default function LoginPage() {
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    setTimeout(() => {
      if (userId === 'admin' && password === 'admin123') {
        localStorage.setItem('isAuth', 'true'); 
        
        // --- SWEETALERT SUCCESS ---
        Swal.fire({
          title: 'Welcome Back!',
          text: 'Login Successful! 🔥',
          icon: 'success',
          background: '#0b1120',
          color: '#fff',
          confirmButtonColor: '#06b6d4',
          timer: 1500,
          showConfirmButton: false
        }).then(() => {
          router.push('/'); 
        });

      } else {
        setError('Invalid User ID or Password!');
        setIsLoading(false);
      }
    }, 1000);
  };

  return (
    <div className="min-h-screen bg-[#050b14] flex items-center justify-center p-4 relative overflow-hidden">
      
      {/* Background Neon Effects */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-cyan-500/20 rounded-full blur-[120px] pointer-events-none"></div>
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-emerald-500/10 rounded-full blur-[120px] pointer-events-none"></div>

      <div className="w-full max-w-md relative z-10">
        
        {/* Logo Section */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 shadow-[0_0_30px_rgba(6,182,212,0.4)] mb-4">
            <Activity size={32} className="text-white" />
          </div>
          <h1 className="text-3xl font-black text-white tracking-widest">MediChain</h1>
          <p className="text-cyan-400 text-sm font-bold tracking-widest mt-1 uppercase">Secure Access Portal</p>
        </div>

        {/* Login Form */}
        <div className="glass-card p-8 border-cyan-500/30 shadow-2xl relative overflow-hidden rounded-2xl bg-[#0b1120]/80 backdrop-blur-xl">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-cyan-500 to-blue-500"></div>
          
          <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
            <ShieldCheck className="text-emerald-400" /> Admin Login
          </h2>

          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <label className="text-[10px] text-gray-400 uppercase tracking-widest font-bold mb-1 block">User ID</label>
              <div className="flex items-center bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus-within:border-cyan-500/50 transition">
                <User size={18} className="text-gray-500 mr-3" />
                <input 
                  type="text" 
                  value={userId}
                  onChange={(e) => setUserId(e.target.value)}
                  placeholder="Enter your ID (admin)" 
                  className="bg-transparent border-none outline-none text-white w-full"
                  required
                />
              </div>
            </div>

            <div>
              <label className="text-[10px] text-gray-400 uppercase tracking-widest font-bold mb-1 block">Password</label>
              <div className="flex items-center bg-white/5 border border-white/10 rounded-xl px-4 py-3 focus-within:border-cyan-500/50 transition">
                <Lock size={18} className="text-gray-500 mr-3" />
                <input 
                  type="password" 
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password (admin123)" 
                  className="bg-transparent border-none outline-none text-white w-full tracking-widest"
                  required
                />
              </div>
            </div>

            {error && <p className="text-red-400 text-xs font-bold text-center animate-pulse">{error}</p>}

            <button 
              type="submit" 
              disabled={isLoading}
              className="w-full py-3.5 rounded-xl bg-cyan-500 text-black font-bold hover:bg-cyan-400 transition flex items-center justify-center gap-2 glow-cyan mt-6"
            >
              {isLoading ? 'Authenticating...' : <><LogIn size={18} /> Secure Login</>}
            </button>
          </form>
          
          <p className="text-center text-xs text-gray-500 mt-6">Authorized Personnel Only.</p>
        </div>
      </div>
    </div>
  );
}