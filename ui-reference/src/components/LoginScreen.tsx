import React, { useState } from 'react';
import { 
  Lock, 
  Mail, 
  LogIn, 
  Leaf, 
  AlertCircle 
} from 'lucide-react';

interface LoginScreenProps {
  onLoginSuccess: (user: { name: string; email: string; role: string }) => void;
}

export default function LoginScreen({ onLoginSuccess }: LoginScreenProps) {
  const [email, setEmail] = useState('admin@infarm.co.id');
  const [password, setPassword] = useState('admin');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    setTimeout(() => {
      if (email === 'admin@infarm.co.id' && password === 'admin') {
        onLoginSuccess({
          name: 'Admin Infarm',
          email: 'admin@infarm.co.id',
          role: 'Administrator'
        });
      } else {
        setError('Alamat email atau kata sandi salah. Gunakan email: admin@infarm.co.id & sandi: admin');
        setIsLoading(false);
      }
    }, 600);
  };

  return (
    <div className="min-h-screen bg-[#F6F8F6] flex flex-col items-center justify-center p-4">
      
      {/* Container Card */}
      <div className="w-full max-w-md bg-white border border-zinc-200 rounded-2xl shadow-xl overflow-hidden">
        
        {/* Banner Green */}
        <div className="bg-[#005C2B] p-8 text-center text-white space-y-3 relative overflow-hidden">
          <div className="absolute -top-10 -right-10 w-32 h-32 bg-emerald-700/30 rounded-full blur-xl" />
          <div className="absolute -bottom-10 -left-10 w-32 h-32 bg-green-800/30 rounded-full blur-xl" />

          <div className="h-12 w-12 bg-white rounded-xl shadow-md flex items-center justify-center mx-auto text-[#005C2B]">
            <Leaf className="h-7 w-7" />
          </div>

          <div className="space-y-1">
            <h1 className="text-xl font-extrabold tracking-tight">Infarm Rekrutmen</h1>
            <p className="text-xs text-emerald-200/90 font-medium uppercase tracking-wider">Dashboard Portal HRD</p>
          </div>
        </div>

        {/* Form Body */}
        <div className="p-8 space-y-6">
          <div className="text-center space-y-1">
            <h2 className="text-sm font-bold text-zinc-800">Silakan Masuk Terlebih Dahulu</h2>
            <p className="text-xs text-zinc-500">Gunakan akun administrator utama untuk mengakses sistem.</p>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-800 p-3.5 rounded-xl text-xs flex items-start gap-2 animate-fade-in font-semibold">
              <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            
            {/* Email Field */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Email Admin</label>
              <div className="relative">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full text-xs pl-10 pr-4 py-3 border border-zinc-200 rounded-xl focus:outline-none focus:border-emerald-500"
                  placeholder="admin@infarm.co.id"
                />
                <Mail className="absolute left-3.5 top-3.5 h-4 w-4 text-zinc-400" />
              </div>
            </div>

            {/* Password Field */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Kata Sandi</label>
              <div className="relative">
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full text-xs pl-10 pr-4 py-3 border border-zinc-200 rounded-xl focus:outline-none focus:border-emerald-500"
                  placeholder="••••••••"
                />
                <Lock className="absolute left-3.5 top-3.5 h-4 w-4 text-zinc-400" />
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 bg-[#005C2B] hover:bg-emerald-800 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LogIn className="h-4 w-4" />
              {isLoading ? 'Menghubungkan...' : 'Masuk ke Dashboard'}
            </button>
          </form>

          {/* Quick Info Sample */}
          <div className="bg-zinc-50 border border-zinc-150 p-3.5 rounded-xl text-[10.5px] text-zinc-500 text-center leading-normal">
            <span className="font-bold text-zinc-700">Akun Demo Default:</span>
            <div className="mt-1 font-mono">
              Email: <span className="font-semibold text-zinc-800">admin@infarm.co.id</span><br />
              Sandi: <span className="font-semibold text-zinc-800">admin</span>
            </div>
          </div>
        </div>

      </div>

      <p className="text-[10px] text-zinc-400 mt-6 font-medium">© 2026 PT Infarm Rekrutmen Indonesia. All rights reserved.</p>
    </div>
  );
}
