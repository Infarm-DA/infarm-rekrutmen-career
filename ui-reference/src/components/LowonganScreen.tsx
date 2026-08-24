import React, { useState } from 'react';
import { 
  Briefcase, 
  Plus, 
  Trash2, 
  ToggleLeft, 
  ToggleRight, 
  Users, 
  CheckCircle,
  Building,
  DollarSign,
  Search,
  Check
} from 'lucide-react';
import { Candidate, CandidateStage } from '../types';

export interface PositionData {
  id: string;
  name: string;             // Posisi (e.g. Frontend Developer)
  jabatan: string;          // Jabatan (e.g. Staff, Senior, Lead, Manager, Intern)
  kebutuhan: number;        // Kebutuhan (e.g. 3 orang)
  startDate: string;        // Tanggal Buka Lowongan
  endDate: string;          // Tanggal Tutup Lowongan
  associatedTestId: string; // Menentukan test yg harus diikuti kandidat
  department: string;
  salaryBudget: string;
  isActive: boolean;
  createdAt: string;
}

interface LowonganScreenProps {
  candidates: Candidate[];
  positions: PositionData[];
  onAddPosition: (newPos: Omit<PositionData, 'id' | 'createdAt'>) => void;
  onTogglePositionActive: (id: string) => void;
  onDeletePosition: (id: string) => void;
}

export default function LowonganScreen({
  candidates,
  positions,
  onAddPosition,
  onTogglePositionActive,
  onDeletePosition
}: LowonganScreenProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newDept, setNewDept] = useState('Teknologi');
  const [newSalary, setNewSalary] = useState('Rp 10.000.000 - Rp 15.000.000');
  const [newJabatan, setNewJabatan] = useState('Staff');
  const [newKebutuhan, setNewKebutuhan] = useState(1);
  const [newStartDate, setNewStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [newEndDate, setNewEndDate] = useState(new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0]);
  const [newTestId, setNewTestId] = useState('Frontend Developer');
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const getCandidateCount = (posName: string) => {
    return candidates.filter(c => c.position === posName).length;
  };

  const getHiredCount = (posName: string) => {
    return candidates.filter(c => 
      c.position === posName && 
      c.stage === CandidateStage.OFFERING_ACCEPTED
    ).length;
  };

  const filteredPositions = positions.filter(pos => 
    pos.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    pos.department.toLowerCase().includes(searchTerm.toLowerCase()) ||
    pos.jabatan.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle) return;

    onAddPosition({
      name: newTitle,
      jabatan: newJabatan,
      kebutuhan: Number(newKebutuhan),
      startDate: newStartDate,
      endDate: newEndDate,
      associatedTestId: newTestId,
      department: newDept,
      salaryBudget: newSalary,
      isActive: true
    });

    setSuccessMsg(`Lowongan baru "${newTitle} (${newJabatan})" berhasil dibuka!`);
    setTimeout(() => setSuccessMsg(null), 4000);

    // Reset Form
    setNewTitle('');
    setNewSalary('Rp 10.000.000 - Rp 15.000.000');
    setNewKebutuhan(1);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-zinc-900 tracking-tight flex items-center gap-2">
          Manajemen Lowongan Pekerjaan
          <span className="text-xs bg-emerald-50 text-emerald-700 px-2.5 py-0.5 rounded-full border border-emerald-100 font-semibold uppercase">HR Staffing</span>
        </h1>
        <p className="text-xs text-zinc-500 mt-1">Kelola daftar posisi pekerjaan yang sedang aktif, rekam departemen, anggaran gaji, serta lacak pelamar.</p>
      </div>

      {successMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-4 rounded-xl text-xs flex items-center gap-2.5 shadow-sm animate-fade-in">
          <CheckCircle className="h-4.5 w-4.5 text-emerald-600 shrink-0" />
          <span className="font-semibold">{successMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        
        {/* Left Column (2/3): Positions Grid / List */}
        <div className="lg:col-span-2 space-y-4">
          
          {/* Filtering bar */}
          <div className="bg-white p-4 rounded-xl border border-zinc-200 shadow-3xs flex items-center gap-3">
            <div className="relative flex-1">
              <input
                type="text"
                placeholder="Cari lowongan atau departemen..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full text-xs pl-9 pr-4 py-2.5 bg-zinc-50 border border-zinc-200 rounded-lg focus:outline-none focus:border-emerald-500 focus:bg-white transition-all"
              />
              <Search className="absolute left-3.5 top-3 h-4 w-4 text-zinc-400" />
            </div>
          </div>

          {/* Grid list of positions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {filteredPositions.map(pos => {
              const appliedCount = getCandidateCount(pos.name);
              const hiredCount = getHiredCount(pos.name);
              return (
                <div key={pos.id} className={`bg-white border rounded-xl p-5 shadow-2xs flex flex-col justify-between space-y-4 transition-all ${
                  pos.isActive ? 'border-zinc-200' : 'border-zinc-200/55 opacity-75'
                }`}>
                  <div className="space-y-3">
                    <div className="flex items-start justify-between">
                      <div className="space-y-1">
                        <div className="flex gap-1">
                          <span className="text-[9px] font-mono uppercase bg-zinc-100 border border-zinc-200 text-zinc-500 px-1.5 py-0.5 rounded">
                            {pos.department}
                          </span>
                          <span className="text-[9px] font-bold uppercase bg-emerald-50 text-emerald-800 border border-emerald-100 px-1.5 py-0.5 rounded">
                            {pos.jabatan || 'Staff'}
                          </span>
                        </div>
                        <h3 className="text-sm font-black text-zinc-950 pt-1 leading-snug">{pos.name}</h3>
                      </div>
                      
                      <button
                        onClick={() => onTogglePositionActive(pos.id)}
                        className="cursor-pointer"
                        title={pos.isActive ? 'Tutup lowongan' : 'Buka lowongan'}
                      >
                        {pos.isActive ? (
                          <ToggleRight className="h-6 w-6 text-emerald-600" />
                        ) : (
                          <ToggleLeft className="h-6 w-6 text-zinc-400" />
                        )}
                      </button>
                    </div>

                    <div className="space-y-1.5 text-xs text-zinc-500">
                      <div className="flex items-center gap-2">
                        <DollarSign className="h-3.5 w-3.5 text-zinc-400" />
                        <span>Budget: <span className="font-semibold text-zinc-700">{pos.salaryBudget}</span></span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Users className="h-3.5 w-3.5 text-zinc-400" />
                        <span>Kebutuhan: <span className="font-extrabold text-zinc-800">{pos.kebutuhan || 1} orang</span></span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        <span>Kandidat Hired: <span className="font-bold text-emerald-700">{hiredCount} orang</span> (Melamar: {appliedCount})</span>
                      </div>
                      <div className="text-[10px] bg-zinc-50 p-2 border rounded border-zinc-150 space-y-0.5 text-zinc-600">
                        <p className="font-semibold text-zinc-700">✓ Ujian: <span className="text-emerald-700 font-extrabold">{pos.associatedTestId || 'Default'}</span></p>
                        <p className="text-zinc-400">Periode: {pos.startDate ? new Date(pos.startDate).toLocaleDateString('id-ID', {day: 'numeric', month: 'short'}) : '-'} s/d {pos.endDate ? new Date(pos.endDate).toLocaleDateString('id-ID', {day: 'numeric', month: 'short'}) : '-'}</p>
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-between items-center pt-3 border-t border-zinc-100">
                    <span className="text-[10px] text-zinc-400">
                      Buka: {new Date(pos.createdAt).toLocaleDateString('id-ID', {day: 'numeric', month: 'short', year: 'numeric'})}
                    </span>

                    <button
                      onClick={() => {
                        if (appliedCount > 0) {
                          if (!window.confirm(`Perhatian: Ada ${appliedCount} kandidat yang melamar untuk posisi ini. Menghapus lowongan tidak akan menghapus kandidat tetapi relasi lowongan akan diubah. Apakah Anda yakin?`)) {
                            return;
                          }
                        } else {
                          if (!window.confirm('Hapus posisi lowongan ini dari sistem?')) return;
                        }
                        onDeletePosition(pos.id);
                        setSuccessMsg(`Lowongan "${pos.name}" berhasil dihapus.`);
                        setTimeout(() => setSuccessMsg(null), 4000);
                      }}
                      className="text-red-500 hover:text-red-700 p-1.5 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                      title="Hapus lowongan"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}

            {filteredPositions.length === 0 && (
              <div className="col-span-full bg-white rounded-xl border border-zinc-200 p-12 text-center text-zinc-400 text-xs">
                Tidak ada lowongan pekerjaan ditemukan dengan kata kunci pencarian tersebut.
              </div>
            )}
          </div>
        </div>

        {/* Right Column (1/3): Add New Position Form */}
        <div className="bg-white border border-zinc-200 rounded-xl p-5 shadow-2xs space-y-4">
          <div className="border-b border-zinc-100 pb-3">
            <h3 className="text-xs font-bold text-zinc-800 uppercase tracking-wider flex items-center gap-1.5">
              <Briefcase className="h-4 w-4 text-emerald-600" />
              Buka Lowongan Baru
            </h3>
            <p className="text-[11px] text-zinc-500 mt-1">Formulir pendaftaran posisi pekerjaan baru dalam tim internal.</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="space-y-1">
              <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block">Posisi (Nama Pekerjaan)</label>
              <input
                type="text"
                required
                placeholder="Contoh: Frontend Developer"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 border border-zinc-200 rounded-lg focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-500 uppercase block">Jabatan</label>
                <select
                  value={newJabatan}
                  onChange={(e) => setNewJabatan(e.target.value)}
                  className="w-full text-xs p-2.5 border border-zinc-200 rounded-lg bg-white"
                >
                  <option value="Staff">Staff / Junior</option>
                  <option value="Senior">Senior Specialist</option>
                  <option value="Lead">Team Lead</option>
                  <option value="Manager">Manager</option>
                  <option value="Intern">Internship</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-500 uppercase block">Kebutuhan (Orang)</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={newKebutuhan}
                  onChange={(e) => setNewKebutuhan(Number(e.target.value))}
                  className="w-full text-xs p-2.5 border border-zinc-200 rounded-lg"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block">Departemen</label>
              <select
                value={newDept}
                onChange={(e) => setNewDept(e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 border border-zinc-200 rounded-lg bg-white focus:outline-none focus:border-emerald-500"
              >
                <option value="Teknologi">Teknologi / Engineering</option>
                <option value="Desain">Desain / UI/UX</option>
                <option value="Produk">Produk & Program</option>
                <option value="Operasional">Operasional / HRD / Keuangan</option>
                <option value="Pemasaran">Pemasaran / Penjualan</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block">Pilih Template Ujian</label>
              <select
                value={newTestId}
                onChange={(e) => setNewTestId(e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 border border-zinc-200 rounded-lg bg-white focus:outline-none focus:border-emerald-500"
              >
                <option value="Frontend Developer">Ujian Frontend Developer</option>
                <option value="UI/UX Designer">Ujian UI/UX Designer</option>
                <option value="Backend Engineer">Ujian Backend Engineer</option>
                <option value="QA Engineer">Ujian QA Engineer</option>
                <option value="Data Analyst">Ujian Data Analyst</option>
                <option value="Product Manager">Ujian Product Manager</option>
                <option value="Mobile Developer">Ujian Mobile Developer</option>
                <option value="DevOps Engineer">Ujian DevOps Engineer</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-500 uppercase block">Tanggal Buka</label>
                <input
                  type="date"
                  required
                  value={newStartDate}
                  onChange={(e) => setNewStartDate(e.target.value)}
                  className="w-full text-xs p-2 border rounded bg-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-500 uppercase block">Tanggal Tutup</label>
                <input
                  type="date"
                  required
                  value={newEndDate}
                  onChange={(e) => setNewEndDate(e.target.value)}
                  className="w-full text-xs p-2 border rounded bg-white"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block">Anggaran Gaji Bulanan</label>
              <input
                type="text"
                required
                placeholder="Contoh: Rp 15.000.000 - Rp 20.000.000"
                value={newSalary}
                onChange={(e) => setNewSalary(e.target.value)}
                className="w-full text-xs px-3.5 py-2.5 border border-zinc-200 rounded-lg focus:outline-none focus:border-emerald-500"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg transition-colors flex items-center justify-center gap-1.5 shadow-sm cursor-pointer mt-2"
            >
              <Plus className="h-4 w-4" />
              Buka Lowongan Sekarang
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
