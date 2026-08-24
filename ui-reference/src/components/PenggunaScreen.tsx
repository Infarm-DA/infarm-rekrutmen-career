import React, { useState, useEffect } from 'react';
import { 
  Users, 
  UserPlus, 
  Trash2, 
  ShieldCheck, 
  CheckCircle,
  FileText,
  Clock,
  History
} from 'lucide-react';

interface AppUser {
  id: string;
  name: string;
  email: string;
  role: 'Admin' | 'Recruiter' | 'HR Manager';
  lastActive: string;
}

interface ActivityLog {
  id: string;
  user: string;
  action: string;
  time: string;
}

export default function PenggunaScreen() {
  const [users, setUsers] = useState<AppUser[]>([]);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<'Admin' | 'Recruiter' | 'HR Manager'>('Recruiter');
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Mock activity logs
  const [logs, setLogs] = useState<ActivityLog[]>([
    { id: '1', user: 'Admin Infarm', action: 'Meloloskan screening CV pelamar "Farhan Syah"', time: '10 menit lalu' },
    { id: '2', user: 'Ainur Miftah', action: 'Mengubah draf surat penolakan "Ria Lestari"', time: '1 jam lalu' },
    { id: '3', user: 'Dian K.', action: 'Menyetujui Offering Letter untuk kandidat "Zaki Kurniawan"', time: 'Kemarin' },
    { id: '4', user: 'Admin Infarm', action: 'Membuka lowongan baru "Senior Data Analyst"', time: '2 hari lalu' }
  ]);

  useEffect(() => {
    const savedUsers = localStorage.getItem('rekrutmen_dashboard_users');
    if (savedUsers) {
      try {
        setUsers(JSON.parse(savedUsers));
      } catch (e) {
        setDefaultUsers();
      }
    } else {
      setDefaultUsers();
    }
  }, []);

  const setDefaultUsers = () => {
    const defaultList: AppUser[] = [
      { id: '1', name: 'Admin Infarm', email: 'admin@infarm.co.id', role: 'Admin', lastActive: 'Baru saja' },
      { id: '2', name: 'Ainur Miftah', email: 'ainur@infarm.co.id', role: 'Recruiter', lastActive: '2 jam lalu' },
      { id: '3', name: 'Dian K.', email: 'dian.k@infarm.co.id', role: 'HR Manager', lastActive: 'Kemarin' }
    ];
    setUsers(defaultList);
    localStorage.setItem('rekrutmen_dashboard_users', JSON.stringify(defaultList));
  };

  const handleAddUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName || !newEmail) return;

    const newUser: AppUser = {
      id: `user-${Date.now()}`,
      name: newName,
      email: newEmail,
      role: newRole,
      lastActive: 'Belum pernah aktif'
    };

    const updated = [...users, newUser];
    setUsers(updated);
    localStorage.setItem('rekrutmen_dashboard_users', JSON.stringify(updated));

    // Append log
    const newLog: ActivityLog = {
      id: `log-${Date.now()}`,
      user: 'Admin Infarm',
      action: `Menambahkan pengguna baru "${newName}" sebagai ${newRole}`,
      time: 'Baru saja'
    };
    setLogs([newLog, ...logs]);

    setSuccessMsg(`Akun "${newName}" berhasil ditambahkan!`);
    setTimeout(() => setSuccessMsg(null), 4000);

    setNewName('');
    setNewEmail('');
  };

  const handleDeleteUser = (id: string, name: string) => {
    if (id === '1') {
      alert('Tidak dapat menghapus akun administrator utama Anda sendiri!');
      return;
    }
    if (!window.confirm(`Hapus akses pengguna "${name}"?`)) return;

    const updated = users.filter(u => u.id !== id);
    setUsers(updated);
    localStorage.setItem('rekrutmen_dashboard_users', JSON.stringify(updated));

    // Append log
    const newLog: ActivityLog = {
      id: `log-${Date.now()}`,
      user: 'Admin Infarm',
      action: `Menghapus akses pengguna "${name}"`,
      time: 'Baru saja'
    };
    setLogs([newLog, ...logs]);

    setSuccessMsg(`Akses pengguna "${name}" telah dicabut.`);
    setTimeout(() => setSuccessMsg(null), 4000);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-zinc-900 tracking-tight flex items-center gap-2">
          Manajemen Pengguna & Otoritas
          <span className="text-xs bg-emerald-50 text-emerald-700 px-2.5 py-0.5 rounded-full border border-emerald-100 font-semibold uppercase">HR Workspace Access</span>
        </h1>
        <p className="text-xs text-zinc-500 mt-1">Daftarkan tim rekrutmen Anda, berikan izin akses khusus (role), serta pantau riwayat tindakan di dashboard.</p>
      </div>

      {successMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-4 rounded-xl text-xs flex items-center gap-2.5 shadow-sm animate-fade-in">
          <CheckCircle className="h-4.5 w-4.5 text-emerald-600 shrink-0" />
          <span className="font-semibold">{successMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Left Columns (2/3): Users List & Actions */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden shadow-2xs">
            <div className="p-4 border-b border-zinc-100 bg-zinc-50/50 flex items-center justify-between">
              <h3 className="text-xs font-bold text-zinc-800 uppercase tracking-wider flex items-center gap-2">
                <Users className="h-4.5 w-4.5 text-emerald-600" />
                Daftar Anggota Tim ({users.length})
              </h3>
            </div>

            <div className="divide-y divide-zinc-100">
              {users.map(u => (
                <div key={u.id} className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 hover:bg-zinc-50 transition-colors text-xs">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-emerald-50 text-emerald-800 font-bold flex items-center justify-center text-sm shrink-0 border border-emerald-100">
                      {u.name.substring(0, 2).toUpperCase()}
                    </div>
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-zinc-900 text-sm">{u.name}</span>
                        <span className={`px-2 py-0.5 rounded-md text-[9px] font-bold uppercase border ${
                          u.role === 'Admin'
                            ? 'bg-red-50 text-red-700 border-red-100'
                            : u.role === 'HR Manager'
                            ? 'bg-blue-50 text-blue-700 border-blue-100'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-100'
                        }`}>
                          {u.role}
                        </span>
                      </div>
                      <p className="text-zinc-500 font-medium">{u.email}</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-6">
                    <div className="text-right space-y-0.5">
                      <span className="text-[10px] text-zinc-400 block font-semibold uppercase tracking-wider">Terakhir Aktif</span>
                      <span className="text-zinc-600 font-medium flex items-center gap-1">
                        <Clock className="h-3 w-3 text-zinc-400" />
                        {u.lastActive}
                      </span>
                    </div>

                    <button
                      onClick={() => handleDeleteUser(u.id, u.name)}
                      className={`text-red-500 hover:text-red-700 p-2 hover:bg-red-50 rounded-lg transition-colors shrink-0 cursor-pointer ${
                        u.id === '1' ? 'opacity-30 cursor-not-allowed' : ''
                      }`}
                      disabled={u.id === '1'}
                      title="Cabut akses"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Activity Logs */}
          <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden shadow-2xs">
            <div className="p-4 border-b border-zinc-100 bg-zinc-50/50">
              <h3 className="text-xs font-bold text-zinc-800 uppercase tracking-wider flex items-center gap-1.5">
                <History className="h-4.5 w-4.5 text-zinc-500" />
                Log Audit Aktivitas Sistem
              </h3>
            </div>

            <div className="divide-y divide-zinc-100 max-h-[30vh] overflow-y-auto">
              {logs.map(log => (
                <div key={log.id} className="p-3.5 hover:bg-zinc-50 transition-colors flex items-center justify-between text-xs">
                  <div className="space-y-0.5">
                    <p className="text-zinc-700 leading-normal">
                      <span className="font-bold text-zinc-950">{log.user}</span> {log.action}
                    </p>
                  </div>
                  <span className="text-[10px] text-zinc-400 font-semibold shrink-0 ml-4">{log.time}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column (1/3): Add Member Form */}
        <div className="bg-white border border-zinc-200 rounded-xl p-5 shadow-2xs space-y-4">
          <div className="border-b border-zinc-100 pb-3">
            <h3 className="text-xs font-bold text-zinc-800 uppercase tracking-wider flex items-center gap-1.5">
              <UserPlus className="h-4.5 w-4.5 text-emerald-600" />
              Undang Pengguna Baru Tim HR
            </h3>
            <p className="text-[11px] text-zinc-500 mt-1">Formulir undangan resmi akses internal tim Rekrutmen.</p>
          </div>

          <form onSubmit={handleAddUser} className="space-y-4">
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block">Nama Lengkap</label>
              <input
                type="text"
                required
                placeholder="Contoh: Dian Prasetyo"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 border border-zinc-200 rounded-lg focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block">Alamat Email Resmi</label>
              <input
                type="email"
                required
                placeholder="Contoh: dian.prasetyo@infarm.co.id"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 border border-zinc-200 rounded-lg focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block">Peran & Otoritas (Role)</label>
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as any)}
                className="w-full text-xs px-3.5 py-2.5 border border-zinc-200 rounded-lg bg-white focus:outline-none focus:border-emerald-500"
              >
                <option value="Recruiter">Recruiter (Hanya draf surat/proses)</option>
                <option value="HR Manager">HR Manager (Offering & wawancara)</option>
                <option value="Admin">Admin (Otoritas penuh)</option>
              </select>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg transition-colors flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
            >
              <UserPlus className="h-4.5 w-4.5" />
              Kirim Tautan Akses Tim
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
