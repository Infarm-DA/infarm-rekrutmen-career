import React, { useState } from 'react';
import { X, Upload, FileText, Mail, Keyboard, ChevronRight, Download } from 'lucide-react';
import { Candidate, CandidateStage } from '../types';

interface AddCandidateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddCandidates: (candidates: Omit<Candidate, 'id' | 'appliedAt' | 'history'>[]) => void;
}

export default function AddCandidateModal({ isOpen, onClose, onAddCandidates }: AddCandidateModalProps) {
  const [activeTab, setActiveTab] = useState<'manual' | 'email' | 'csv'>('manual');
  
  // Manual form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [position, setPosition] = useState('Frontend Developer');
  const [cvName, setCvName] = useState('');

  // Email parser state
  const [emailBody, setEmailBody] = useState(
    `Subjek: Lamaran Pekerjaan - QA Engineer - Muhammad Aris\n\nHalo HRD,\n\nPerkenalkan nama saya Muhammad Aris. Saya sangat tertarik untuk melamar posisi QA Engineer di perusahaan Bapak/Ibu.\n\nBerikut detail kontak saya:\nEmail: aris.qa@email.com\nNo. HP/WA: 081288889999\n\nSaya melampirkan berkas CV saya: CV_Aris_QA_2026.pdf.\n\nTerima kasih atas perhatiannya.\nSalam,\nMuhammad Aris`
  );
  const [isParsing, setIsParsing] = useState(false);

  // CSV State
  const [dragActive, setDragActive] = useState(false);
  const [csvContent, setCsvContent] = useState<string>('');
  const [isUploading, setIsUploading] = useState(false);

  if (!isOpen) return null;

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email || !phone) return;

    onAddCandidates([{
      name,
      email,
      phone,
      position,
      source: 'Manual',
      cvUrl: cvName || `CV_${name.replace(/\s+/g, '_')}.pdf`,
      stage: CandidateStage.LAMARAN_MASUK
    }]);

    // reset
    setName('');
    setEmail('');
    setPhone('');
    setCvName('');
    onClose();
  };

  const handleParseEmail = () => {
    setIsParsing(true);
    // Simulate AI parsing after 800ms
    setTimeout(() => {
      // Regex parsing for demo purposes
      const nameMatch = emailBody.match(/(?:nama saya|Perkenalkan|Salam,\s*)\s*([A-Za-z\s]{3,25})/i);
      const emailMatch = emailBody.match(/([a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+\.[a-zA-Z0-9_-]+)/);
      const phoneMatch = emailBody.match(/(08[0-9]{8,11})/);
      const posMatch = emailBody.match(/(Frontend Developer|UI\/UX Designer|Backend Engineer|QA Engineer|Data Analyst|Product Manager|Mobile Developer|DevOps Engineer)/i);
      const cvMatch = emailBody.match(/([a-zA-Z0-9_-]+\.pdf)/i);

      const parsedName = nameMatch ? nameMatch[1].trim() : 'Kandidat Email';
      const parsedEmail = emailMatch ? emailMatch[1] : 'email.parsed@email.com';
      const parsedPhone = phoneMatch ? phoneMatch[1] : '081200000000';
      const parsedPos = posMatch ? posMatch[1] : 'Frontend Developer';
      const parsedCV = cvMatch ? cvMatch[1] : 'CV_Email_Import.pdf';

      onAddCandidates([{
        name: parsedName,
        email: parsedEmail,
        phone: parsedPhone,
        position: parsedPos,
        source: 'Email',
        cvUrl: parsedCV,
        stage: CandidateStage.LAMARAN_MASUK
      }]);

      setIsParsing(false);
      onClose();
    }, 800);
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleCsvFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleCsvFile(e.target.files[0]);
    }
  };

  const handleCsvFile = (file: File) => {
    setIsUploading(true);
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      setCsvContent(text);
      // Process CSV
      parseAndAddCsv(text);
    };
    reader.readAsText(file);
  };

  const loadMockGlintsCsv = () => {
    setIsUploading(true);
    const mockCsv = `Full Name,Email,Phone,Position,Glints Profile Link,CV Name
"Rudi Hermawan","rudi.hermawan@glints-mail.com","081299991111","Backend Engineer","https://glints.com/id/profile/rudi-hermawan","CV_Rudi_Backend.pdf"
"Anisa Putri","anisa.putri@glints-mail.com","085788882222","UI/UX Designer","https://glints.com/id/profile/anisa-putri","CV_Anisa_UIUX_Portfolio.pdf"
"Taufik Hidayat","taufik.h@glints-mail.com","081377773333","DevOps Engineer","https://glints.com/id/profile/taufik-h","CV_Taufik_Devops_Resume.pdf"`;

    setTimeout(() => {
      parseAndAddCsv(mockCsv);
    }, 600);
  };

  const parseAndAddCsv = (csvText: string) => {
    try {
      const lines = csvText.split('\n');
      const newCandidates: Omit<Candidate, 'id' | 'appliedAt' | 'history'>[] = [];

      for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;

        // Simple CSV parser supporting quotes
        const matches = line.match(/(".*?"|[^",\s]+)(?=\s*,|\s*$)/g) || [];
        const cleanValues = matches.map(val => val.replace(/^"|"$/g, ''));

        if (cleanValues.length >= 4) {
          newCandidates.push({
            name: cleanValues[0],
            email: cleanValues[1],
            phone: cleanValues[2],
            position: cleanValues[3],
            source: 'CSV Glints',
            cvUrl: cleanValues[5] || 'CV_Glints_Imported.pdf',
            stage: CandidateStage.LAMARAN_MASUK
          });
        }
      }

      if (newCandidates.length > 0) {
        onAddCandidates(newCandidates);
      }
      setIsUploading(false);
      onClose();
    } catch (err) {
      alert('Gagal membaca format CSV. Gunakan format sampel yang disediakan.');
      setIsUploading(false);
    }
  };

  const positions = [
    'Frontend Developer',
    'UI/UX Designer',
    'Backend Engineer',
    'QA Engineer',
    'Data Analyst',
    'Product Manager',
    'Mobile Developer',
    'DevOps Engineer'
  ];

  return (
    <div id="add-candidate-modal-overlay" className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 animate-fade-in">
      <div id="add-candidate-modal-content" className="bg-white rounded-xl shadow-xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-zinc-100 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-zinc-900">Input Lamaran Masuk</h3>
            <p className="text-xs text-zinc-500">Tambahkan kandidat baru ke dalam sistem rekrutmen.</p>
          </div>
          <button id="close-add-modal-btn" onClick={onClose} className="p-1 rounded-md hover:bg-zinc-100 text-zinc-400 hover:text-zinc-600">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tab Selector */}
        <div className="flex border-b border-zinc-100 bg-zinc-50/50 p-1 m-4 rounded-lg">
          <button
            id="tab-manual-btn"
            onClick={() => setActiveTab('manual')}
            className={`flex-1 py-2 text-xs font-semibold rounded-md flex items-center justify-center gap-2 transition-all ${
              activeTab === 'manual'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-zinc-500 hover:text-zinc-800'
            }`}
          >
            <Keyboard className="h-4 w-4" />
            Ketik Manual
          </button>
          <button
            id="tab-email-btn"
            onClick={() => setActiveTab('email')}
            className={`flex-1 py-2 text-xs font-semibold rounded-md flex items-center justify-center gap-2 transition-all ${
              activeTab === 'email'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-zinc-500 hover:text-zinc-800'
            }`}
          >
            <Mail className="h-4 w-4" />
            Email Parsing (Mock)
          </button>
          <button
            id="tab-csv-btn"
            onClick={() => setActiveTab('csv')}
            className={`flex-1 py-2 text-xs font-semibold rounded-md flex items-center justify-center gap-2 transition-all ${
              activeTab === 'csv'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-zinc-500 hover:text-zinc-800'
            }`}
          >
            <Upload className="h-4 w-4" />
            CSV Glints
          </button>
        </div>

        {/* Body content */}
        <div className="px-6 pb-6 overflow-y-auto flex-1">
          {activeTab === 'manual' && (
            <form id="manual-add-form" onSubmit={handleManualSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-zinc-700">Nama Lengkap</label>
                  <input
                    id="manual-input-name"
                    type="text"
                    required
                    placeholder="Contoh: Farhan Syah"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full text-sm px-3.5 py-2 border border-zinc-200 rounded-lg focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-zinc-700">Posisi Lowongan</label>
                  <select
                    id="manual-input-position"
                    value={position}
                    onChange={(e) => setPosition(e.target.value)}
                    className="w-full text-sm px-3.5 py-2 border border-zinc-200 rounded-lg bg-white focus:outline-none focus:border-indigo-500"
                  >
                    {positions.map(pos => (
                      <option key={pos} value={pos}>{pos}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-zinc-700">Alamat Email</label>
                  <input
                    id="manual-input-email"
                    type="email"
                    required
                    placeholder="contoh@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full text-sm px-3.5 py-2 border border-zinc-200 rounded-lg focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-zinc-700">No. WhatsApp / HP</label>
                  <input
                    id="manual-input-phone"
                    type="tel"
                    required
                    placeholder="Contoh: 0812xxxxxxxx"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full text-sm px-3.5 py-2 border border-zinc-200 rounded-lg focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-zinc-700">Nama File CV (Simulasi)</label>
                <div className="relative">
                  <input
                    id="manual-input-cv"
                    type="text"
                    placeholder="CV_Farhan_Syah.pdf"
                    value={cvName}
                    onChange={(e) => setCvName(e.target.value)}
                    className="w-full text-sm pl-10 pr-3.5 py-2 border border-zinc-200 rounded-lg focus:outline-none focus:border-indigo-500"
                  />
                  <FileText className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
                </div>
              </div>

              <div className="pt-4 flex justify-end gap-3 border-t border-zinc-100 mt-6">
                <button
                  id="manual-cancel-btn"
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-semibold text-zinc-600 hover:bg-zinc-50 border border-zinc-200 rounded-lg"
                >
                  Batal
                </button>
                <button
                  id="manual-submit-btn"
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg"
                >
                  Tambahkan Kandidat
                </button>
              </div>
            </form>
          )}

          {activeTab === 'email' && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-zinc-700">Isi Email Lamaran (Pekerjaan & Kontak)</label>
                <p className="text-[11px] text-zinc-500 leading-normal">
                  Sistem mensimulasikan parsing teks email otomatis untuk mendeteksi nama, email, no. HP, posisi, dan lampiran berkas.
                </p>
                <textarea
                  id="email-parser-textarea"
                  rows={8}
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value)}
                  className="w-full text-xs font-mono p-3 border border-zinc-200 rounded-lg focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div className="pt-4 flex justify-end gap-3 border-t border-zinc-100 mt-6">
                <button
                  id="email-cancel-btn"
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-semibold text-zinc-600 hover:bg-zinc-50 border border-zinc-200 rounded-lg"
                >
                  Batal
                </button>
                <button
                  id="email-submit-btn"
                  onClick={handleParseEmail}
                  disabled={isParsing}
                  className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg flex items-center gap-1.5"
                >
                  {isParsing ? 'Mengekstrak Data...' : 'Parse & Tambahkan'}
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          {activeTab === 'csv' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-zinc-700">Impor Ekspor CSV Glints</span>
                <button
                  id="glints-load-mock-btn"
                  type="button"
                  onClick={loadMockGlintsCsv}
                  className="text-xs font-semibold text-indigo-700 hover:text-indigo-900 bg-indigo-50 px-2.5 py-1.5 rounded-lg border border-indigo-100 flex items-center gap-1.5"
                >
                  <Download className="h-3.5 w-3.5" />
                  Gunakan Sampel CSV Glints (3 Kandidat)
                </button>
              </div>

              {/* Drag and Drop Zone */}
              <div
                id="csv-drag-zone"
                onDragEnter={handleDrag}
                onDragOver={handleDrag}
                onDragLeave={handleDrag}
                onDrop={handleDrop}
                className={`border-2 border-dashed rounded-xl p-8 text-center flex flex-col items-center justify-center transition-all ${
                  dragActive 
                    ? 'border-indigo-500 bg-indigo-50/50' 
                    : 'border-zinc-200 bg-zinc-50/30'
                }`}
              >
                <div className="p-3 bg-white rounded-full shadow-xs mb-3 text-zinc-400">
                  <Upload className="h-6 w-6" />
                </div>
                <h4 className="text-sm font-bold text-zinc-800">Seret & lepas berkas CSV Anda di sini</h4>
                <p className="text-xs text-zinc-500 mt-1 max-w-sm mx-auto leading-normal">
                  Mendukung ekspor CSV langsung dari Glints Recruitment Portal. File harus berisi kolom Nama, Email, Telepon, dan Posisi.
                </p>
                <div className="mt-4">
                  <input
                    id="csv-file-input"
                    type="file"
                    accept=".csv"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <label
                    htmlFor="csv-file-input"
                    className="px-4 py-2 bg-white border border-zinc-200 text-xs font-semibold text-zinc-700 rounded-lg shadow-xs hover:bg-zinc-50 cursor-pointer inline-block"
                  >
                    Pilih File CSV
                  </label>
                </div>
              </div>

              {isUploading && (
                <div className="text-center py-2 text-xs font-medium text-zinc-600">
                  Memproses berkas CSV...
                </div>
              )}

              <div className="bg-zinc-50 p-3 rounded-lg border border-zinc-100">
                <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block mb-1">
                  Format Kolom yang Didukung:
                </span>
                <code className="text-[10px] font-mono text-zinc-600 leading-relaxed block overflow-x-auto">
                  Full Name,Email,Phone,Position,Glints Profile Link,CV Name
                </code>
              </div>

              <div className="pt-4 flex justify-end gap-3 border-t border-zinc-100 mt-6">
                <button
                  id="csv-close-btn"
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-semibold text-zinc-600 hover:bg-zinc-50 border border-zinc-200 rounded-lg"
                >
                  Tutup
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
