import React, { useState, useEffect } from 'react';
import { 
  User, 
  Settings, 
  RefreshCcw, 
  CheckCircle, 
  Save, 
  Building, 
  Palette,
  ShieldAlert
} from 'lucide-react';

interface AkunSayaScreenProps {
  onResetSimulation: () => void;
  onBrandingChange?: (branding: { companyName: string; subtitle: string; logoColor: string }) => void;
}

export default function AkunSayaScreen({ onResetSimulation, onBrandingChange }: AkunSayaScreenProps) {
  // Profile settings
  const [name, setName] = useState('Admin Infarm');
  const [email, setEmail] = useState('admin@infarm.co.id');
  const [role, setRole] = useState('Administrator');

  // Branding settings
  const [companyName, setCompanyName] = useState('Infarm Rekrutmen');
  const [subtitle, setSubtitle] = useState('Dashboard HRD');
  const [logoColor, setLogoColor] = useState('#00843b');

  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    // Read branding from localStorage
    const savedCompany = localStorage.getItem('rekrutmen_branding_company_name');
    if (savedCompany) setCompanyName(savedCompany);

    const savedSubtitle = localStorage.getItem('rekrutmen_branding_subtitle');
    if (savedSubtitle) setSubtitle(savedSubtitle);

    const savedColor = localStorage.getItem('rekrutmen_branding_logo_color');
    if (savedColor) setLogoColor(savedColor);
    else setLogoColor('#00843b');
  }, []);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setSuccessMsg('Profil akun berhasil disimpan!');
    setTimeout(() => setSuccessMsg(null), 4000);
  };

  const handleSaveBranding = () => {
    localStorage.setItem('rekrutmen_branding_company_name', companyName);
    localStorage.setItem('rekrutmen_branding_subtitle', subtitle);
    localStorage.setItem('rekrutmen_branding_logo_color', logoColor);

    if (onBrandingChange) {
      onBrandingChange({ companyName, subtitle, logoColor });
    }

    setSuccessMsg('Pengaturan branding & identitas berhasil disimpan! Logo sidebar telah diperbarui.');
    setTimeout(() => setSuccessMsg(null), 4000);
  };

  const colorPresets = [
    { name: 'Hijau Infarm', value: '#00843b', class: 'bg-[#00843b]' },
    { name: 'Hijau Muda', value: '#96D296', class: 'bg-[#96D296]' },
    { name: 'Mint Krem', value: '#F5FFEF', class: 'bg-[#F5FFEF]' },
    { name: 'Emerald', value: '#059669', class: 'bg-[#059669]' }
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-zinc-900 tracking-tight flex items-center gap-2">
          Akun & Konfigurasi Sistem
          <span className="text-xs bg-emerald-50 text-emerald-700 px-2.5 py-0.5 rounded-full border border-emerald-100 font-semibold uppercase">Settings Center</span>
        </h1>
        <p className="text-xs text-zinc-500 mt-1">Konfigurasi profile, branding logo dashboard "Infarm", skema warna, serta kontrol reset data demo simulasi.</p>
      </div>

      {successMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-4 rounded-xl text-xs flex items-center gap-2.5 shadow-sm animate-fade-in">
          <CheckCircle className="h-4.5 w-4.5 text-emerald-600 shrink-0" />
          <span className="font-semibold">{successMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left Side: Profile & Branding Form - 2/3 Column */}
        <div className="lg:col-span-2 space-y-6">
          {/* Profile Section */}
          <div className="bg-white border border-zinc-200 rounded-xl p-5 shadow-2xs space-y-4">
            <h3 className="text-xs font-bold text-zinc-800 uppercase tracking-wider border-b border-zinc-100 pb-2 flex items-center gap-1.5">
              <User className="h-4.5 w-4.5 text-emerald-600" />
              Profil Administrator Utama
            </h3>

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block">Nama Lengkap</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full text-xs px-3.5 py-2.5 border border-zinc-200 rounded-lg focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block">Alamat Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full text-xs px-3.5 py-2.5 border border-zinc-200 rounded-lg focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block">Hak Akses Sistem</label>
                <input
                  type="text"
                  disabled
                  value={role}
                  className="w-full text-xs px-3.5 py-2.5 border border-zinc-200 bg-zinc-50 text-zinc-400 font-semibold rounded-lg"
                />
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg shadow-sm flex items-center gap-1 cursor-pointer"
                >
                  <Save className="h-3.5 w-3.5" />
                  Simpan Profil
                </button>
              </div>
            </form>
          </div>

          {/* Branding Section */}
          <div className="bg-white border border-zinc-200 rounded-xl p-5 shadow-2xs space-y-4">
            <h3 className="text-xs font-bold text-zinc-800 uppercase tracking-wider border-b border-zinc-100 pb-2 flex items-center gap-1.5">
              <Building className="h-4.5 w-4.5 text-emerald-600" />
              Identitas & Branding Instansi
            </h3>

            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block">Nama Instansi / Logo</label>
                  <input
                    type="text"
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="w-full text-xs px-3.5 py-2.5 border border-zinc-200 rounded-lg focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block">Sub-teks Dashboard</label>
                  <input
                    type="text"
                    required
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    className="w-full text-xs px-3.5 py-2.5 border border-zinc-200 rounded-lg focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block flex items-center gap-1">
                  <Palette className="h-4 w-4" />
                  Skema Warna Logo & Aksen Tema
                </label>
                <div className="flex flex-wrap gap-3">
                  {colorPresets.map(preset => (
                    <button
                      key={preset.value}
                      onClick={() => setLogoColor(preset.value)}
                      className={`px-3 py-2 text-xs font-semibold rounded-lg border transition-all flex items-center gap-1.5 cursor-pointer ${
                        logoColor === preset.value
                          ? 'border-emerald-600 ring-2 ring-emerald-500 bg-emerald-50 text-emerald-950 font-bold'
                          : 'border-zinc-200 hover:bg-zinc-50 text-zinc-600'
                      }`}
                    >
                      <span className={`h-3 w-3 rounded-full ${preset.class} inline-block`} />
                      {preset.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={handleSaveBranding}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg shadow-sm flex items-center gap-1 cursor-pointer"
                >
                  <Save className="h-3.5 w-3.5" />
                  Simpan Branding
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Side: Reset System Demo - 1/3 Column */}
        <div className="space-y-6">
          <div className="bg-red-50 border border-red-200 rounded-xl p-5 shadow-2xs space-y-4">
            <h3 className="text-xs font-bold text-red-800 uppercase tracking-wider border-b border-red-100 pb-2 flex items-center gap-1.5">
              <ShieldAlert className="h-4.5 w-4.5 text-red-600 animate-pulse" />
              Tindakan Berbahaya
            </h3>

            <p className="text-xs text-red-700 leading-relaxed font-medium">
              Reset simulasi akan membersihkan semua data kandidat baru, draf pesan belum terkirim, serta lowongan kustom Anda dari memori browser (`localStorage`).
            </p>

            <p className="text-[11px] text-red-600 leading-normal">
              Aplikasi akan dikembalikan ke kondisi awal bawaan (initial data) lengkap dengan pelamar sampel.
            </p>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('PERINGATAN: Apakah Anda benar-benar ingin mereset seluruh database simulasi ke pengaturan pabrik? Semua draf pesan & lowongan kustom akan hilang secara permanen.')) {
                    onResetSimulation();
                  }
                }}
                className="w-full py-2.5 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-lg transition-colors flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
              >
                <RefreshCcw className="h-4 w-4" />
                Reset Seluruh Data Simulasi
              </button>
            </div>
          </div>

          <div className="bg-white border border-zinc-200 rounded-xl p-5 shadow-3xs space-y-3 text-xs text-zinc-500 leading-normal">
            <h4 className="font-bold text-zinc-700">Mengenai Platform ATS</h4>
            <p>
              Aplikasi ini dikembangkan menggunakan teknologi React modern + Tailwind CSS v4, berjalan seutuhnya di sisi klien untuk simulasi alur rekrutmen yang responsif dan privat.
            </p>
            <p className="text-[10px] text-zinc-400">
              Sistem Persistensi: HTML5 Web Storage (`localStorage`).
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
