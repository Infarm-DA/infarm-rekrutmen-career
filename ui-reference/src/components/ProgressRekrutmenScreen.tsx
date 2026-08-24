import React, { useState } from 'react';
import { 
  Users, 
  Search, 
  FileText, 
  ChevronRight, 
  CheckCircle, 
  Mail, 
  X, 
  ExternalLink, 
  Trash2, 
  Calendar, 
  MessageSquare, 
  Check, 
  UserX, 
  AlertTriangle, 
  FileSpreadsheet, 
  Upload, 
  Keyboard,
  Clock,
  Briefcase,
  Layers,
  ArrowRight,
  RefreshCw,
  Send,
  FileCheck
} from 'lucide-react';
import { Candidate, CandidateStage } from '../types';

interface ProgressRekrutmenScreenProps {
  candidates: Candidate[];
  positions: any[];
  onUpdateCandidate: (candidate: Candidate) => void;
  onAddCandidates: (newCands: Omit<Candidate, 'id' | 'appliedAt' | 'history'>[]) => void;
  onSaveDraftMessage: (draft: any) => void;
}

export default function ProgressRekrutmenScreen({
  candidates,
  positions,
  onUpdateCandidate,
  onAddCandidates,
  onSaveDraftMessage
}: ProgressRekrutmenScreenProps) {
  const [activeSubTab, setActiveSubTab] = useState<string>('belum_screening');
  const [searchTerm, setSearchTerm] = useState('');
  
  // Selection state for bulk WA send
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  
  // Modal / Pop-up State
  const [reviewingCandidate, setReviewingCandidate] = useState<Candidate | null>(null);
  const [markingLolosCvCand, setMarkingLolosCvCand] = useState<Candidate | null>(null);
  const [reopeningTestCand, setReopeningTestCand] = useState<Candidate | null>(null);
  
  // Lolos CV Modal inputs
  const [selectedPosition, setSelectedPosition] = useState('');
  const [selectedJabatan, setSelectedJabatan] = useState('Staff');
  
  // Reopen test input
  const [reopenReason, setReopenReason] = useState('');

  // Interview Schedule Input
  const [interviewDate, setInterviewDate] = useState('');
  const [interviewTime, setInterviewTime] = useState('');
  const [interviewInterviewer, setInterviewInterviewer] = useState('HRD Team');
  
  // Offering Gaji Input
  const [offeringSalary, setOfferingSalary] = useState('');

  // Manual & Parse Add Candidates inside 'belum screening'
  const [showImportPanel, setShowImportPanel] = useState(false);
  const [importType, setImportType] = useState<'manual' | 'email' | 'csv'>('manual');
  const [manualName, setManualName] = useState('');
  const [manualEmail, setManualEmail] = useState('');
  const [manualPhone, setManualPhone] = useState('');
  const [manualPosition, setManualPosition] = useState('Frontend Developer');
  
  const [emailBody, setEmailBody] = useState(
    `Subjek: Lamaran Pekerjaan - QA Engineer - Muhammad Aris\n\nHalo HRD,\n\nPerkenalkan nama saya Muhammad Aris. Saya sangat tertarik untuk melamar posisi QA Engineer di perusahaan Bapak/Ibu.\n\nBerikut detail kontak saya:\nEmail: aris.qa@email.com\nNo. HP/WA: 081288889999\n\nSaya melampirkan berkas CV saya: CV_Aris_QA_2026.pdf.\n\nTerima kasih atas perhatiannya.\nSalam,\nMuhammad Aris`
  );
  
  const [isParsing, setIsParsing] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Subtabs definitions
  const subTabs = [
    { id: 'belum_screening', label: 'Belum Screening', count: candidates.filter(c => c.stage === CandidateStage.LAMARAN_MASUK).length },
    { id: 'lolos_cv', label: 'Lolos CV', count: candidates.filter(c => c.stage === CandidateStage.SCREENING_CV).length },
    { id: 'dikirim_wa', label: 'Dikirim WA', count: candidates.filter(c => c.stage === CandidateStage.WA_FORM_SENT).length },
    { id: 'form_masuk', label: 'Form Masuk', count: candidates.filter(c => c.stage === CandidateStage.WA_FORM_SUBMITTED).length },
    { id: 'siap_kirim_test', label: 'Siap Kirim Test', count: candidates.filter(c => c.stage === CandidateStage.SIAP_KIRIM_TEST).length },
    { id: 'dikirim_tes', label: 'Dikirim Tes', count: candidates.filter(c => c.stage === CandidateStage.EMAIL_TEST_SENT).length },
    { id: 'tes_selesai', label: 'Tes Selesai', count: candidates.filter(c => c.stage === CandidateStage.TEST_SUBMITTED).length },
    { id: 'penjadwalan_interview', label: 'Penjadwalan Interview', count: candidates.filter(c => c.stage === CandidateStage.INTERVIEW_SCHEDULED).length },
    { id: 'hasil_interview', label: 'Hasil Interview', count: candidates.filter(c => {
      if (c.stage !== CandidateStage.INTERVIEW_COMPLETED && c.stage !== CandidateStage.INTERVIEW_SCHEDULED) return false;
      // If completed, yes. If scheduled but date passed, yes automatically
      if (c.stage === CandidateStage.INTERVIEW_COMPLETED) return true;
      if (c.interviewDetails?.date) {
        const schedDate = new Date(c.interviewDetails.date);
        return schedDate < new Date();
      }
      return false;
    }).length },
    { id: 'offering', label: 'Offering', count: candidates.filter(c => c.stage === CandidateStage.OFFERING_SENT).length },
    { id: 'form_offering', label: 'Form Offering', count: candidates.filter(c => c.stage === CandidateStage.OFFERING_ACCEPTED).length },
    { id: 'mengundurkan_diri', label: 'Mengundurkan Diri', count: candidates.filter(c => c.stage === CandidateStage.MUNDUR).length }
  ];

  // Filter candidates based on active subtab and search term
  const filteredCandidates = candidates.filter(c => {
    // 1. Filter by Stage
    let matchesTab = false;
    switch (activeSubTab) {
      case 'belum_screening':
        matchesTab = c.stage === CandidateStage.LAMARAN_MASUK;
        break;
      case 'lolos_cv':
        matchesTab = c.stage === CandidateStage.SCREENING_CV;
        break;
      case 'dikirim_wa':
        matchesTab = c.stage === CandidateStage.WA_FORM_SENT;
        break;
      case 'form_masuk':
        matchesTab = c.stage === CandidateStage.WA_FORM_SUBMITTED;
        break;
      case 'siap_kirim_test':
        matchesTab = c.stage === CandidateStage.SIAP_KIRIM_TEST;
        break;
      case 'dikirim_tes':
        matchesTab = c.stage === CandidateStage.EMAIL_TEST_SENT;
        break;
      case 'tes_selesai':
        matchesTab = c.stage === CandidateStage.TEST_SUBMITTED;
        break;
      case 'penjadwalan_interview':
        // Only scheduled and date is NOT passed
        if (c.stage === CandidateStage.INTERVIEW_SCHEDULED) {
          if (c.interviewDetails?.date) {
            const schedDate = new Date(c.interviewDetails.date);
            matchesTab = schedDate >= new Date();
          } else {
            matchesTab = true;
          }
        }
        break;
      case 'hasil_interview':
        if (c.stage === CandidateStage.INTERVIEW_COMPLETED) {
          matchesTab = true;
        } else if (c.stage === CandidateStage.INTERVIEW_SCHEDULED) {
          if (c.interviewDetails?.date) {
            const schedDate = new Date(c.interviewDetails.date);
            matchesTab = schedDate < new Date();
          }
        }
        break;
      case 'offering':
        matchesTab = c.stage === CandidateStage.OFFERING_SENT;
        break;
      case 'form_offering':
        matchesTab = c.stage === CandidateStage.OFFERING_ACCEPTED;
        break;
      case 'mengundurkan_diri':
        matchesTab = c.stage === CandidateStage.MUNDUR;
        break;
      default:
        matchesTab = false;
    }

    // 2. Filter by Search Term
    if (!matchesTab) return false;
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    return (
      c.name.toLowerCase().includes(term) ||
      c.email.toLowerCase().includes(term) ||
      c.position.toLowerCase().includes(term) ||
      (c.jabatan && c.jabatan.toLowerCase().includes(term))
    );
  });

  // Action: Tandai Lolos CV -> opens form to fill position & job title
  const handleOpenLolosCv = (cand: Candidate) => {
    setMarkingLolosCvCand(cand);
    setSelectedPosition(cand.position);
    setSelectedJabatan(cand.jabatan || 'Staff');
  };

  const handleSaveLolosCv = () => {
    if (!markingLolosCvCand) return;
    
    const updated: Candidate = {
      ...markingLolosCvCand,
      position: selectedPosition,
      jabatan: selectedJabatan,
      originalPosition: selectedPosition, // save initial set to check candidate edits later
      originalJabatan: selectedJabatan,   // save initial set to check candidate edits later
      stage: CandidateStage.SCREENING_CV,
      history: [
        ...markingLolosCvCand.history,
        {
          stage: CandidateStage.SCREENING_CV,
          updatedAt: new Date().toISOString(),
          note: `Lolos screening CV. Posisi ditetapkan: ${selectedPosition}, Jabatan: ${selectedJabatan}`,
          actor: 'HRD'
        }
      ]
    };
    onUpdateCandidate(updated);
    setMarkingLolosCvCand(null);
    setSuccessMessage(`Kandidat "${updated.name}" berhasil dipindahkan ke Lolos CV.`);
    setTimeout(() => setSuccessMessage(null), 4000);
  };

  // Action: Send WA Form Screening in Bulk (Massal)
  const handleBulkSendWa = () => {
    const activeLolos = candidates.filter(c => c.stage === CandidateStage.SCREENING_CV && (selectedIds.length === 0 || selectedIds.includes(c.id)));
    if (activeLolos.length === 0) return;

    activeLolos.forEach(c => {
      const updated: Candidate = {
        ...c,
        stage: CandidateStage.WA_FORM_SENT,
        history: [
          ...c.history,
          {
            stage: CandidateStage.WA_FORM_SENT,
            updatedAt: new Date().toISOString(),
            note: `Tautan Form Screening WhatsApp dikirim secara massal untuk posisi ${c.position} - ${c.jabatan || 'Staff'}`,
            actor: 'HRD (Bulk Send)'
          }
        ]
      };
      onUpdateCandidate(updated);
    });

    setSuccessMessage(`Berhasil mengirimkan Form Screening ke ${activeLolos.length} kandidat via WhatsApp secara massal!`);
    setSelectedIds([]);
    setTimeout(() => setSuccessMessage(null), 4000);
    setActiveSubTab('dikirim_wa');
  };

  // Action: Kirim Email Tes
  const handleSendEmailTest = (cand: Candidate) => {
    // Simulate email send success/fail (fails if email ends with @gagal.com)
    const isFail = cand.email.toLowerCase().endsWith('@gagal.com');
    const timestamp = new Date().toISOString();
    
    if (isFail) {
      // Create draft message in outbox
      onSaveDraftMessage({
        candidateId: cand.id,
        candidateName: cand.name,
        candidateEmail: cand.email,
        candidatePhone: cand.phone,
        position: cand.position,
        type: 'Email_Invitation',
        nextStage: CandidateStage.EMAIL_TEST_SENT,
        subject: `Undangan Tes Kompetensi Teknis - ${cand.position} - PT Infarm`,
        content: `Halo ${cand.name},\n\nKami mengundang Anda untuk mengikuti Tes Kompetensi Online untuk posisi ${cand.position} (${cand.jabatan || 'Staff'}). Silakan akses tautan tes di simulator Anda.\n\nSalam,\nHRD PT Infarm Rekrutmen`,
        channel: 'Email'
      });
      
      setSuccessMessage(`⚠️ Pengiriman email ke ${cand.email} gagal! Surat dipindahkan ke halaman "Surat Belum Terkirim".`);
      setTimeout(() => setSuccessMessage(null), 6000);
    } else {
      const updated: Candidate = {
        ...cand,
        stage: CandidateStage.EMAIL_TEST_SENT,
        testResponse: {
          startedAt: undefined,
          answers: [],
          expiresAt: new Date(Date.now() + 3 * 86400000).toISOString() // 3 days expiry
        },
        history: [
          ...cand.history,
          {
            stage: CandidateStage.EMAIL_TEST_SENT,
            updatedAt: timestamp,
            note: `Tautan tes online berhasil dikirim ke email ${cand.email}. Berlaku s/d 3 hari ke depan.`,
            actor: 'HRD'
          }
        ]
      };
      onUpdateCandidate(updated);
      setSuccessMessage(`Email undangan tes teknis berhasil dikirim ke ${cand.name}!`);
      setTimeout(() => setSuccessMessage(null), 4000);
      setActiveSubTab('dikirim_tes');
    }
  };

  // Action: Buka Sesi Tes Kembali
  const handleOpenReopenModal = (cand: Candidate) => {
    setReopeningTestCand(cand);
    setReopenReason('');
  };

  const handleSaveReopenTest = () => {
    if (!reopeningTestCand || !reopenReason) return;
    
    const updated: Candidate = {
      ...reopeningTestCand,
      testResponse: {
        ...reopeningTestCand.testResponse,
        answers: reopeningTestCand.testResponse?.answers || [],
        sessionReopened: true,
        reopenedReason: reopenReason,
        expiresAt: new Date(Date.now() + 2 * 86400000).toISOString() // extend for 2 more days
      },
      history: [
        ...reopeningTestCand.history,
        {
          stage: CandidateStage.EMAIL_TEST_SENT,
          updatedAt: new Date().toISOString(),
          note: `Sesi tes dibuka kembali oleh HRD. Alasan: "${reopenReason}"`,
          actor: 'HRD'
        }
      ]
    };
    onUpdateCandidate(updated);
    setReopeningTestCand(null);
    setSuccessMessage(`Sesi pengerjaan tes untuk "${updated.name}" berhasil diaktifkan kembali.`);
    setTimeout(() => setSuccessMessage(null), 4000);
  };

  // Action: Penjadwalan Interview & Kirim Undangan Email
  const handleScheduleInterview = (cand: Candidate) => {
    if (!interviewDate || !interviewTime) {
      alert('Harap isi tanggal dan waktu wawancara!');
      return;
    }

    const isFail = cand.email.toLowerCase().endsWith('@gagal.com');
    const timestamp = new Date().toISOString();
    
    if (isFail) {
      onSaveDraftMessage({
        candidateId: cand.id,
        candidateName: cand.name,
        candidateEmail: cand.email,
        candidatePhone: cand.phone,
        position: cand.position,
        type: 'Email_Invitation',
        nextStage: CandidateStage.INTERVIEW_COMPLETED, // after sending will go here
        subject: `Undangan Wawancara - ${cand.position} - PT Infarm`,
        content: `Halo ${cand.name},\n\nKami mengundang Anda untuk mengikuti wawancara pada tanggal ${interviewDate} pukul ${interviewTime} WIB bersama ${interviewInterviewer}.\n\nSalam,\nHRD PT Infarm`,
        channel: 'Email'
      });
      setSuccessMessage(`⚠️ Gagal mengirim email penjadwalan ke ${cand.email}. Surat dipindahkan ke antrean "Surat Belum Terkirim".`);
      setTimeout(() => setSuccessMessage(null), 6000);
    } else {
      const updated: Candidate = {
        ...cand,
        // Advance to scheduled
        stage: CandidateStage.INTERVIEW_SCHEDULED,
        interviewDetails: {
          date: interviewDate,
          time: interviewTime,
          interviewer: interviewInterviewer,
          notes: cand.interviewDetails?.notes || '',
          status: 'Menunggu',
          sent: true
        },
        history: [
          ...cand.history,
          {
            stage: CandidateStage.INTERVIEW_SCHEDULED,
            updatedAt: timestamp,
            note: `Email undangan wawancara dijadwalkan pada ${interviewDate} pukul ${interviewTime} WIB dengan ${interviewInterviewer}`,
            actor: 'HRD'
          }
        ]
      };
      onUpdateCandidate(updated);
      setSuccessMessage(`Undangan wawancara untuk ${cand.name} berhasil terkirim!`);
      setInterviewDate('');
      setInterviewTime('');
      setTimeout(() => setSuccessMessage(null), 4000);
    }
  };

  // Action: Save Interview Note & Advance to Offering
  const handleSaveInterviewResult = (cand: Candidate, notes: string) => {
    const updated: Candidate = {
      ...cand,
      stage: CandidateStage.OFFERING_SENT,
      interviewDetails: {
        ...cand.interviewDetails,
        notes,
        status: 'Lolos'
      },
      offeringDetails: {
        salary: offeringSalary || 'Rp 10.000.000',
        sentAt: new Date().toISOString(),
        status: 'pending'
      },
      history: [
        ...cand.history,
        {
          stage: CandidateStage.OFFERING_SENT,
          updatedAt: new Date().toISOString(),
          note: `Interview dinyatakan LOLOS. Catatan: ${notes}. Surat penawaran (offering) gaji ${offeringSalary || 'Rp 10.000.000'} dikirim ke email kandidat.`,
          actor: 'HRD'
        }
      ]
    };
    onUpdateCandidate(updated);
    setOfferingSalary('');
    setSuccessMessage(`Surat offering berhasil dikirim ke ${cand.name}!`);
    setTimeout(() => setSuccessMessage(null), 4000);
    setActiveSubTab('offering');
  };

  // Add Candidate Manual/Email Submit
  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualName || !manualEmail || !manualPhone) return;

    onAddCandidates([{
      name: manualName,
      email: manualEmail,
      phone: manualPhone,
      position: manualPosition,
      source: 'Manual',
      cvUrl: `CV_${manualName.replace(/\s+/g, '_')}.pdf`,
      stage: CandidateStage.LAMARAN_MASUK
    }]);

    setSuccessMessage(`Kandidat "${manualName}" berhasil masuk ke tahap Belum Screening.`);
    setTimeout(() => setSuccessMessage(null), 5000);
    
    setManualName('');
    setManualEmail('');
    setManualPhone('');
    setShowImportPanel(false);
  };

  const handleParseEmailInPlace = () => {
    setIsParsing(true);
    setTimeout(() => {
      const nameMatch = emailBody.match(/(?:nama saya|Perkenalkan|Salam,\s*)\s*([A-Za-z\s]{3,25})/i);
      const emailMatch = emailBody.match(/([a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+\.[a-zA-Z0-9_-]+)/);
      const phoneMatch = emailBody.match(/(08[0-9]{8,11})/);
      const posMatch = emailBody.match(/(Frontend Developer|UI\/UX Designer|Backend Engineer|QA Engineer|Data Analyst|Product Manager|Mobile Developer|DevOps Engineer)/i);
      const cvMatch = emailBody.match(/([a-zA-Z0-9_-]+\.pdf)/i);

      const parsedName = nameMatch ? nameMatch[1].trim() : 'Muhammad Aris';
      const parsedEmail = emailMatch ? emailMatch[1] : 'aris.qa@email.com';
      const parsedPhone = phoneMatch ? phoneMatch[1] : '081288889999';
      const parsedPos = posMatch ? posMatch[1] : 'QA Engineer';
      const parsedCV = cvMatch ? cvMatch[1] : 'CV_Aris_QA_2026.pdf';

      onAddCandidates([{
        name: parsedName,
        email: parsedEmail,
        phone: parsedPhone,
        position: parsedPos,
        source: 'Email',
        cvUrl: parsedCV,
        stage: CandidateStage.LAMARAN_MASUK
      }]);

      setSuccessMessage(`Kandidat "${parsedName}" berhasil diekstrak dari email & masuk antrean!`);
      setTimeout(() => setSuccessMessage(null), 5000);
      setIsParsing(false);
      setShowImportPanel(false);
    }, 800);
  };

  const loadMockGlintsInPlace = () => {
    const mockCands = [
      { name: 'Rudi Hermawan', email: 'rudi.hermawan@glints-mail.com', phone: '081299991111', position: 'Backend Engineer', source: 'CSV Glints' as const, cvUrl: 'CV_Rudi_Backend.pdf', stage: CandidateStage.LAMARAN_MASUK },
      { name: 'Anisa Putri', email: 'anisa.putri@glints-mail.com', phone: '085788882222', position: 'UI/UX Designer', source: 'CSV Glints' as const, cvUrl: 'CV_Anisa_UIUX_Portfolio.pdf', stage: CandidateStage.LAMARAN_MASUK }
    ];
    onAddCandidates(mockCands);
    setSuccessMessage(`Berhasil mengimpor ${mockCands.length} kandidat dari Glints CSV!`);
    setTimeout(() => setSuccessMessage(null), 4000);
    setShowImportPanel(false);
  };

  return (
    <div className="space-y-6">
      {/* HEADER SECTION */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-zinc-900 tracking-tight flex items-center gap-2">
            Progress Rekrutmen
            <span className="text-xs bg-emerald-50 text-emerald-700 px-2.5 py-0.5 rounded-full border border-emerald-100 font-semibold uppercase">Workspace ATS</span>
          </h1>
          <p className="text-xs text-zinc-500 mt-1">Pantau dan kelola seluruh siklus kemajuan pelamar secara dinamis melalui 12 sub-tahap seleksi.</p>
        </div>
        
        {/* Bulk Action button or add candidate button */}
        <div className="flex items-center gap-2">
          {activeSubTab === 'belum_screening' && (
            <button
              onClick={() => setShowImportPanel(!showImportPanel)}
              className="px-4 py-2 bg-[#00843b] hover:bg-[#006b2f] text-white text-xs font-bold rounded-lg shadow-sm flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Users className="h-4 w-4" />
              {showImportPanel ? 'Tutup Panel Impor' : 'Impor / Tambah Kandidat'}
            </button>
          )}

          {activeSubTab === 'lolos_cv' && (
            <button
              onClick={handleBulkSendWa}
              className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-lg shadow-sm flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <MessageSquare className="h-4 w-4" />
              Kirim Form WA Massal ({selectedIds.length > 0 ? `${selectedIds.length} Terpilih` : 'Semua'})
            </button>
          )}
        </div>
      </div>

      {/* SUCCESS MESSAGE */}
      {successMessage && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-4 rounded-xl text-xs flex items-center gap-2.5 shadow-sm animate-fade-in">
          <CheckCircle className="h-4.5 w-4.5 text-emerald-600 shrink-0" />
          <span className="font-semibold">{successMessage}</span>
        </div>
      )}

      {/* IMPORT PANEL COLLAPSIBLE (Belum Screening) */}
      {showImportPanel && activeSubTab === 'belum_screening' && (
        <div className="bg-white border border-zinc-200 rounded-xl p-5 shadow-xs space-y-4 animate-fade-in">
          <div className="flex items-center justify-between border-b border-zinc-100 pb-2">
            <span className="text-xs font-bold text-zinc-800 uppercase tracking-wider">Metode Impor Kandidat Baru</span>
            <button onClick={() => setShowImportPanel(false)} className="text-zinc-400 hover:text-zinc-600">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex gap-2">
            <button 
              onClick={() => setImportType('manual')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 ${importType === 'manual' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'text-zinc-500 hover:bg-zinc-50'}`}
            >
              <Keyboard className="h-3.5 w-3.5" /> Ketik Manual
            </button>
            <button 
              onClick={() => setImportType('email')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 ${importType === 'email' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'text-zinc-500 hover:bg-zinc-50'}`}
            >
              <Mail className="h-3.5 w-3.5" /> Email Parsing
            </button>
            <button 
              onClick={() => setImportType('csv')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 ${importType === 'csv' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'text-zinc-500 hover:bg-zinc-50'}`}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" /> Glints CSV
            </button>
          </div>

          {importType === 'manual' && (
            <form onSubmit={handleAddSubmit} className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-500 uppercase">Nama</label>
                <input required type="text" value={manualName} onChange={e => setManualName(e.target.value)} placeholder="Farhan" className="w-full text-xs p-2 border border-zinc-200 rounded" />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-500 uppercase">Email</label>
                <input required type="email" value={manualEmail} onChange={e => setManualEmail(e.target.value)} placeholder="farhan@email.com" className="w-full text-xs p-2 border border-zinc-200 rounded" />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-500 uppercase">No. WA</label>
                <input required type="tel" value={manualPhone} onChange={e => setManualPhone(e.target.value)} placeholder="08123" className="w-full text-xs p-2 border border-zinc-200 rounded" />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-500 uppercase">Posisi</label>
                <select value={manualPosition} onChange={e => setManualPosition(e.target.value)} className="w-full text-xs p-2 border border-zinc-200 rounded bg-white">
                  <option value="Frontend Developer">Frontend Developer</option>
                  <option value="UI/UX Designer">UI/UX Designer</option>
                  <option value="Backend Engineer">Backend Engineer</option>
                  <option value="QA Engineer">QA Engineer</option>
                  <option value="Data Analyst">Data Analyst</option>
                  <option value="Product Manager">Product Manager</option>
                </select>
              </div>
              <div className="md:col-span-4 flex justify-end">
                <button type="submit" className="px-4 py-2 bg-emerald-600 text-white text-xs font-bold rounded hover:bg-emerald-700 cursor-pointer">
                  Daftarkan Pelamar
                </button>
              </div>
            </form>
          )}

          {importType === 'email' && (
            <div className="space-y-3">
              <textarea rows={5} value={emailBody} onChange={e => setEmailBody(e.target.value)} className="w-full text-xs font-mono p-3 border border-zinc-200 rounded bg-zinc-50/50" />
              <div className="flex justify-end">
                <button onClick={handleParseEmailInPlace} disabled={isParsing} className="px-4 py-2 bg-emerald-600 text-white text-xs font-bold rounded hover:bg-emerald-700 cursor-pointer">
                  {isParsing ? 'Parsing...' : 'Ekstrak & Simpan'}
                </button>
              </div>
            </div>
          )}

          {importType === 'csv' && (
            <div className="p-6 border-2 border-dashed border-zinc-200 rounded-lg text-center bg-zinc-50/30">
              <Upload className="h-5 w-5 text-zinc-400 mx-auto mb-2" />
              <p className="text-xs text-zinc-600 font-bold">Impor Massal dari Glints</p>
              <p className="text-[10px] text-zinc-400 mt-1 mb-3">Klik tombol di bawah ini untuk mensimulasikan impor 2 kandidat Glints</p>
              <button type="button" onClick={loadMockGlintsInPlace} className="px-3 py-1.5 bg-white border border-zinc-200 rounded text-xs font-semibold hover:bg-zinc-50 text-zinc-700 cursor-pointer">
                Gunakan Sampel Glints CSV
              </button>
            </div>
          )}
        </div>
      )}

      {/* HORIZONTAL SUB-TABS BAR */}
      <div className="flex border-b border-zinc-200 overflow-x-auto scrollbar-none mb-4">
        {subTabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => {
              setActiveSubTab(tab.id);
              setSelectedIds([]);
            }}
            className={`px-4 py-3 text-xs font-bold border-b-2 transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
              activeSubTab === tab.id
                ? 'border-[#00843b] text-[#00843b]'
                : 'border-transparent text-zinc-500 hover:text-zinc-800'
            }`}
          >
            <span>{tab.label}</span>
            <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-black ${
              activeSubTab === tab.id ? 'bg-[#00843b] text-white' : 'bg-zinc-100 text-zinc-500'
            }`}>
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* SEARCH AND CONTROL BAR */}
      <div className="bg-white p-4 rounded-xl border border-zinc-200 shadow-3xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <input
            type="text"
            placeholder="Cari nama pelamar, posisi, atau jabatan..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full text-xs pl-9 pr-4 py-2 bg-zinc-50 border border-zinc-200 rounded-lg focus:outline-none focus:border-emerald-500 focus:bg-white transition-all"
          />
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
        </div>

        <div className="text-[11px] text-zinc-500 font-bold flex items-center gap-2">
          <span>Menampilkan:</span>
          <span className="text-zinc-800 bg-zinc-100 px-2 py-0.5 rounded font-black">{filteredCandidates.length} pelamar</span>
        </div>
      </div>

      {/* CANDIDATES DATA TABLE */}
      <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-zinc-50 border-b border-zinc-200 text-[10px] text-zinc-500 uppercase tracking-wider font-bold">
                {activeSubTab === 'lolos_cv' && (
                  <th className="p-4 w-10">
                    <input 
                      type="checkbox" 
                      checked={filteredCandidates.length > 0 && selectedIds.length === filteredCandidates.length}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedIds(filteredCandidates.map(c => c.id));
                        } else {
                          setSelectedIds([]);
                        }
                      }}
                    />
                  </th>
                )}
                <th className="p-4">Nama Pelamar</th>
                <th className="p-4">Posisi & Jabatan</th>
                <th className="p-4">Sumber / CV</th>
                <th className="p-4">Tanggal Daftar</th>
                <th className="p-4">Status / Detail</th>
                <th className="p-4 text-right">Aksi HRD</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {filteredCandidates.length > 0 ? (
                filteredCandidates.map(c => {
                  const isChecked = selectedIds.includes(c.id);
                  return (
                    <tr key={c.id} className="hover:bg-zinc-50/50 transition-colors">
                      {activeSubTab === 'lolos_cv' && (
                        <td className="p-4">
                          <input 
                            type="checkbox" 
                            checked={isChecked}
                            onChange={() => {
                              if (isChecked) {
                                setSelectedIds(prev => prev.filter(id => id !== c.id));
                              } else {
                                setSelectedIds(prev => [...prev, c.id]);
                              }
                            }}
                          />
                        </td>
                      )}
                      
                      <td className="p-4">
                        <div className="space-y-0.5">
                          <span className="font-extrabold text-zinc-950 block">{c.name}</span>
                          <span className="text-zinc-500 text-[11px] block">{c.email}</span>
                          <span className="text-zinc-400 text-[10px] block">{c.phone}</span>
                        </div>
                      </td>

                      <td className="p-4">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-bold text-zinc-800">{c.position}</span>
                            {c.jabatan && (
                              <span className="text-[10px] bg-emerald-50 text-emerald-800 border border-emerald-150 px-1.5 py-0.2 rounded font-semibold">
                                {c.jabatan}
                              </span>
                            )}
                          </div>
                          
                          {/* Alert Notice if position edited by candidate in Form Screening */}
                          {c.isPositionEditedByCandidate && (
                            <div className="text-[10px] text-amber-700 bg-amber-50 border border-amber-100 p-1.5 rounded flex items-center gap-1 mt-1 max-w-[240px]">
                              <AlertTriangle className="h-3 w-3 shrink-0" />
                              <span>Diubah pelamar dari: <strong className="font-black">{c.originalPosition} ({c.originalJabatan})</strong></span>
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="p-4">
                        <div className="space-y-1.5">
                          <span className="inline-block text-[10px] text-zinc-500 bg-zinc-100 border border-zinc-200 px-2 py-0.5 rounded-full font-bold">
                            {c.source}
                          </span>
                          {c.cvUrl && (
                            <a href="#" onClick={(e) => { e.preventDefault(); alert(`Membuka simulasi file CV: ${c.cvUrl}`); }} className="text-emerald-700 hover:text-emerald-900 font-semibold flex items-center gap-1 text-[11px]">
                              <FileText className="h-3.5 w-3.5" />
                              {c.cvUrl}
                            </a>
                          )}
                        </div>
                      </td>

                      <td className="p-4 text-zinc-500 text-[11px]">
                        {new Date(c.appliedAt).toLocaleDateString('id-ID', {day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'})}
                      </td>

                      <td className="p-4">
                        {/* Render state specific status */}
                        {activeSubTab === 'belum_screening' && (
                          <span className="text-[10px] bg-zinc-100 text-zinc-700 px-2 py-1 rounded font-bold uppercase tracking-wider">Antrean CV</span>
                        )}
                        {activeSubTab === 'lolos_cv' && (
                          <span className="text-[10px] bg-emerald-50 text-emerald-800 border border-emerald-100 px-2 py-1 rounded font-bold uppercase tracking-wider">Siap Kirim WA</span>
                        )}
                        {activeSubTab === 'dikirim_wa' && (
                          <span className="text-[10px] bg-amber-50 text-amber-800 border border-amber-100 px-2 py-1 rounded font-bold uppercase tracking-wider">Menunggu Form WA</span>
                        )}
                        {activeSubTab === 'form_masuk' && (
                          <div className="space-y-1">
                            <span className="inline-block text-[10px] bg-indigo-50 text-indigo-800 border border-indigo-100 px-2 py-0.5 rounded font-bold uppercase tracking-wider">Form Terisi</span>
                            {c.screeningResponse?.expectedSalary && (
                              <p className="text-[10px] text-zinc-500">Gaji: <strong className="text-zinc-700">{c.screeningResponse.expectedSalary}</strong></p>
                            )}
                          </div>
                        )}
                        {activeSubTab === 'siap_kirim_test' && (
                          <span className="text-[10px] bg-sky-50 text-sky-800 border border-sky-100 px-2 py-1 rounded font-bold uppercase tracking-wider">Siap Kirim Email Tes</span>
                        )}
                        {activeSubTab === 'dikirim_tes' && (
                          <div className="space-y-1">
                            <span className="inline-block text-[10px] bg-purple-50 text-purple-800 border border-purple-100 px-2 py-0.5 rounded font-bold uppercase tracking-wider">Tes Berlangsung</span>
                            {c.testResponse?.expiresAt && (
                              <p className="text-[9.5px] text-zinc-400 flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                Exp: {new Date(c.testResponse.expiresAt).toLocaleDateString('id-ID', {day: 'numeric', month: 'short'})}
                              </p>
                            )}
                          </div>
                        )}
                        {activeSubTab === 'tes_selesai' && (
                          <div className="space-y-1">
                            <span className="inline-block text-[10px] bg-emerald-50 text-emerald-800 border border-emerald-100 px-2 py-0.5 rounded font-bold uppercase tracking-wider">Tes Selesai</span>
                            {c.testResponse?.submittedAt && (
                              <p className="text-[9.5px] text-zinc-400">
                                Selesai: {new Date(c.testResponse.submittedAt).toLocaleDateString('id-ID', {day: 'numeric', month: 'short'})}
                              </p>
                            )}
                          </div>
                        )}
                        {activeSubTab === 'penjadwalan_interview' && (
                          <div className="space-y-1">
                            {c.interviewDetails?.date ? (
                              <div className="text-[10.5px] space-y-0.5">
                                <span className="inline-block text-[9px] bg-amber-100 text-amber-800 px-1.5 py-0.2 rounded font-extrabold uppercase">Terjadwal</span>
                                <p className="font-bold text-zinc-800 flex items-center gap-1">
                                  <Calendar className="h-3.5 w-3.5 text-zinc-400" />
                                  {new Date(c.interviewDetails.date).toLocaleDateString('id-ID', {day: 'numeric', month: 'short'})} {c.interviewDetails.time}
                                </p>
                              </div>
                            ) : (
                              <span className="text-[10px] bg-red-50 text-red-700 border border-red-100 px-2 py-1 rounded font-bold uppercase tracking-wider">Butuh Jadwal</span>
                            )}
                          </div>
                        )}
                        {activeSubTab === 'hasil_interview' && (
                          <div className="space-y-1">
                            <span className="inline-block text-[10px] bg-teal-50 text-teal-800 border border-teal-100 px-2 py-0.5 rounded font-bold uppercase tracking-wider">Selesai Wawancara</span>
                            {c.interviewDetails?.notes && (
                              <p className="text-[10px] text-zinc-500 italic truncate max-w-[150px]">"{c.interviewDetails.notes}"</p>
                            )}
                          </div>
                        )}
                        {activeSubTab === 'offering' && (
                          <div className="space-y-1">
                            <span className="inline-block text-[10px] bg-amber-50 text-amber-800 border border-amber-100 px-2 py-0.5 rounded font-bold uppercase tracking-wider">Offering Terkirim</span>
                            {c.offeringDetails?.salary && (
                              <p className="text-[10px] text-zinc-500">Penawaran: <strong className="text-zinc-700">{c.offeringDetails.salary}</strong></p>
                            )}
                            {c.offeringDetails?.status === 'negotiating' && (
                              <span className="inline-block text-[9px] bg-blue-100 text-blue-800 px-1.5 py-0.2 rounded font-extrabold uppercase">Diskusi Gaji</span>
                            )}
                          </div>
                        )}
                        {activeSubTab === 'form_offering' && (
                          <div className="space-y-1">
                            <span className="inline-block text-[10px] bg-emerald-50 text-emerald-800 border border-emerald-100 px-2 py-0.5 rounded font-bold uppercase tracking-wider">Offering Diterima</span>
                            {c.offeringDetails?.signedDocUrl && (
                              <span className="text-[10px] text-emerald-700 font-semibold flex items-center gap-1">
                                <FileCheck className="h-3 w-3" />
                                {c.offeringDetails.signedDocUrl}
                              </span>
                            )}
                          </div>
                        )}
                        {activeSubTab === 'mengundurkan_diri' && (
                          <div className="space-y-1">
                            <span className="inline-block text-[10px] bg-red-100 text-red-800 px-2 py-0.5 rounded font-bold uppercase tracking-wider">Mundur / Tolak</span>
                            {c.offeringDetails?.rejectReason && (
                              <p className="text-[10px] text-zinc-500 max-w-[150px] truncate" title={c.offeringDetails.rejectReason}>Alasan: {c.offeringDetails.rejectReason}</p>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="p-4 text-right">
                        {/* ACTIONS ACCORDING TO SUB-TAB */}
                        {activeSubTab === 'belum_screening' && (
                          <button
                            onClick={() => handleOpenLolosCv(c)}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold rounded-lg transition-colors cursor-pointer"
                          >
                            Tandai Lolos CV
                          </button>
                        )}

                        {activeSubTab === 'lolos_cv' && (
                          <button
                            onClick={() => {
                              // Send WA for this single applicant
                              const updated: Candidate = {
                                ...c,
                                stage: CandidateStage.WA_FORM_SENT,
                                history: [
                                  ...c.history,
                                  {
                                    stage: CandidateStage.WA_FORM_SENT,
                                    updatedAt: new Date().toISOString(),
                                    note: `Formulir Screening WhatsApp berhasil dikirim ke nomor +${c.phone}`,
                                    actor: 'HRD'
                                  }
                                ]
                              };
                              onUpdateCandidate(updated);
                              setSuccessMessage(`Form Screening WA berhasil dikirim ke +${c.phone} (${c.name})!`);
                              setTimeout(() => setSuccessMessage(null), 4000);
                            }}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold rounded-lg transition-colors cursor-pointer"
                          >
                            Kirim Form WA
                          </button>
                        )}

                        {activeSubTab === 'dikirim_wa' && (
                          <span className="text-[11px] text-zinc-400 italic">Menunggu respon...</span>
                        )}

                        {activeSubTab === 'form_masuk' && (
                          <button
                            onClick={() => setReviewingCandidate(c)}
                            className="px-3 py-1.5 bg-[#00843b] hover:bg-[#006b2f] text-white text-[11px] font-bold rounded-lg transition-colors cursor-pointer"
                          >
                            Tinjau Jawaban
                          </button>
                        )}

                        {activeSubTab === 'siap_kirim_test' && (
                          <button
                            onClick={() => handleSendEmailTest(c)}
                            className="px-3 py-1.5 bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-bold rounded-lg transition-colors cursor-pointer flex items-center gap-1"
                          >
                            <Mail className="h-3 w-3" />
                            Kirim Email Tes
                          </button>
                        )}

                        {activeSubTab === 'dikirim_tes' && (
                          <div className="flex justify-end gap-1.5">
                            <button
                              onClick={() => handleOpenReopenModal(c)}
                              className="px-2.5 py-1.5 bg-amber-500 hover:bg-amber-600 text-white text-[10px] font-bold rounded-lg transition-colors cursor-pointer"
                            >
                              Buka Sesi Kembali
                            </button>
                            <span className="text-[10.5px] text-zinc-400 self-center">Pengerjaan...</span>
                          </div>
                        )}

                        {activeSubTab === 'tes_selesai' && (
                          <button
                            onClick={() => setReviewingCandidate(c)}
                            className="px-3 py-1.5 bg-[#00843b] hover:bg-[#006b2f] text-white text-[11px] font-bold rounded-lg transition-colors cursor-pointer"
                          >
                            Tinjau Hasil Tes
                          </button>
                        )}

                        {activeSubTab === 'penjadwalan_interview' && (
                          <div className="bg-zinc-50 border border-zinc-200 p-2 rounded-lg text-left max-w-xs space-y-2 inline-block">
                            <div className="grid grid-cols-2 gap-1.5">
                              <div>
                                <label className="text-[9px] font-bold text-zinc-500 block">Tgl Interview</label>
                                <input type="date" value={interviewDate} onChange={e => setInterviewDate(e.target.value)} className="w-full text-[10px] p-1 border rounded" />
                              </div>
                              <div>
                                <label className="text-[9px] font-bold text-zinc-500 block">Jam (WIB)</label>
                                <input type="time" value={interviewTime} onChange={e => setInterviewTime(e.target.value)} className="w-full text-[10px] p-1 border rounded" />
                              </div>
                            </div>
                            <div>
                              <label className="text-[9px] font-bold text-zinc-500 block">Pewawancara</label>
                              <input type="text" value={interviewInterviewer} onChange={e => setInterviewInterviewer(e.target.value)} className="w-full text-[10px] p-1 border rounded" />
                            </div>
                            <button
                              onClick={() => handleScheduleInterview(c)}
                              className="w-full py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold rounded cursor-pointer"
                            >
                              Kirim Email Undangan
                            </button>
                          </div>
                        )}

                        {activeSubTab === 'hasil_interview' && (
                          <div className="bg-zinc-50 border border-zinc-200 p-2.5 rounded-lg text-left max-w-xs space-y-2 inline-block">
                            <div>
                              <label className="text-[9px] font-bold text-zinc-500 block mb-0.5">Catatan Interview</label>
                              <textarea rows={2} placeholder="Sangat kompeten..." id={`interview-notes-${c.id}`} className="w-full text-[10.5px] p-1.5 border rounded bg-white" />
                            </div>
                            <div>
                              <label className="text-[9px] font-bold text-zinc-500 block mb-0.5">Penawaran Gaji</label>
                              <input type="text" value={offeringSalary} onChange={e => setOfferingSalary(e.target.value)} placeholder="Contoh: Rp 12.000.000" className="w-full text-[10.5px] p-1 border rounded bg-white" />
                            </div>
                            <button
                              onClick={() => {
                                const notesEl = document.getElementById(`interview-notes-${c.id}`) as HTMLTextAreaElement;
                                handleSaveInterviewResult(c, notesEl?.value || 'Wawancara memuaskan.');
                              }}
                              className="w-full py-1.5 bg-[#00843b] hover:bg-[#006b2f] text-white text-[10.5px] font-bold rounded cursor-pointer flex items-center justify-center gap-1"
                            >
                              <Send className="h-3 w-3" />
                              Lanjutkan Offering
                            </button>
                          </div>
                        )}

                        {activeSubTab === 'offering' && (
                          <div className="space-y-1">
                            <span className="text-[11px] text-zinc-400 block italic">Gaji ditawarkan:</span>
                            <span className="font-extrabold text-zinc-800 text-xs block">{c.offeringDetails?.salary || 'Rp 10.000.000'}</span>
                            {c.offeringDetails?.status === 'negotiating' && (
                              <div className="mt-1 flex flex-col gap-1.5 items-end">
                                <div className="text-[9.5px] text-amber-800 bg-amber-50 p-1 rounded max-w-[180px] text-left">
                                  <strong>Pelamar Minta Diskusi:</strong> {c.offeringDetails?.negotiationNotes || 'Menunggu pembahasan kompensasi.'}
                                </div>
                                <button
                                  onClick={() => {
                                    const newSalary = prompt('Ubah tawaran gaji baru:', c.offeringDetails?.salary || '');
                                    if (newSalary) {
                                      const updated: Candidate = {
                                        ...c,
                                        offeringDetails: {
                                          ...c.offeringDetails,
                                          salary: newSalary,
                                          status: 'pending' // reset to pending waiting response
                                        },
                                        history: [
                                          ...c.history,
                                          {
                                            stage: CandidateStage.OFFERING_SENT,
                                            updatedAt: new Date().toISOString(),
                                            note: `Tawaran gaji direvisi menjadi ${newSalary}. Menunggu persetujuan pelamar.`,
                                            actor: 'HRD'
                                          }
                                        ]
                                      };
                                      onUpdateCandidate(updated);
                                      setSuccessMessage(`Tawaran gaji berhasil direvisi menjadi ${newSalary}.`);
                                      setTimeout(() => setSuccessMessage(null), 4000);
                                    }
                                  }}
                                  className="px-2 py-1 bg-amber-600 text-white text-[9.5px] font-bold rounded"
                                >
                                  Revisi Gaji & Kirim Ulang
                                </button>
                              </div>
                            )}
                          </div>
                        )}

                        {activeSubTab === 'form_offering' && (
                          <span className="text-[11px] text-emerald-700 font-extrabold flex items-center gap-1 justify-end">
                            <Check className="h-3.5 w-3.5" /> Lolos & Bergabung
                          </span>
                        )}

                        {activeSubTab === 'mengundurkan_diri' && (
                          <span className="text-[11px] text-red-600 font-extrabold flex items-center gap-1 justify-end">
                            <UserX className="h-3.5 w-3.5" /> Berkas Berakhir
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="p-12 text-center text-zinc-400 text-xs">
                    Tidak ada pelamar dalam sub-tab <strong>{subTabs.find(t => t.id === activeSubTab)?.label}</strong> saat ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* POP-UP MODAL: LOLOS CV SETUP (POSITION & JABATAN) */}
      {markingLolosCvCand && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 border border-zinc-200 shadow-xl">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <h3 className="font-bold text-sm text-zinc-900 flex items-center gap-1.5">
                <Briefcase className="h-5 w-5 text-emerald-600" />
                Loloskan CV & Tentukan Formasi
              </h3>
              <button onClick={() => setMarkingLolosCvCand(null)} className="text-zinc-400 hover:text-zinc-600">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-500 uppercase block">Pilih Posisi Kerja</label>
                <select
                  value={selectedPosition}
                  onChange={(e) => setSelectedPosition(e.target.value)}
                  className="w-full text-xs p-2.5 border rounded-lg bg-white"
                >
                  {positions.map(p => (
                    <option key={p.id} value={p.name}>{p.name}</option>
                  ))}
                  {/* Fallback */}
                  {!positions.find(p => p.name === selectedPosition) && (
                    <option value={selectedPosition}>{selectedPosition}</option>
                  )}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-500 uppercase block">Tingkatan / Jabatan</label>
                <select
                  value={selectedJabatan}
                  onChange={(e) => setSelectedJabatan(e.target.value)}
                  className="w-full text-xs p-2.5 border rounded-lg bg-white font-bold"
                >
                  <option value="Staff">Staff / Junior</option>
                  <option value="Senior">Senior Specialist</option>
                  <option value="Lead">Team Lead / Supervisor</option>
                  <option value="Manager">Manager / Head</option>
                  <option value="Intern">Internship / Magang</option>
                </select>
              </div>
              
              <p className="text-[10.5px] text-zinc-400 leading-normal bg-zinc-50 p-2.5 rounded-lg border">
                ℹ️ Formasi ini akan dikirimkan ke WhatsApp kandidat. Kandidat tetap dapat menyuntingnya jika tidak sesuai, dan Anda akan menerima notifikasi di dashboard jika ada perubahan.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-zinc-100">
              <button
                onClick={() => setMarkingLolosCvCand(null)}
                className="px-3.5 py-2 bg-white border text-xs font-semibold rounded-lg text-zinc-700 hover:bg-zinc-50"
              >
                Batal
              </button>
              <button
                onClick={handleSaveLolosCv}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-sm"
              >
                Simpan & Tandai Lolos
              </button>
            </div>
          </div>
        </div>
      )}

      {/* POP-UP MODAL: BUKA SESI TES KEMBALI */}
      {reopeningTestCand && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 border border-zinc-200 shadow-xl">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <h3 className="font-bold text-sm text-zinc-900 flex items-center gap-1.5">
                <RefreshCw className="h-4.5 w-4.5 text-amber-500" />
                Buka Sesi Ujian Kembali
              </h3>
              <button onClick={() => setReopeningTestCand(null)} className="text-zinc-400 hover:text-zinc-600">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <p className="text-xs text-zinc-600 leading-relaxed">
                Tindakan ini akan mengaktifkan kembali tautan tes yang lama tanpa harus mengirim tautan baru ke kandidat <strong>{reopeningTestCand.name}</strong>.
              </p>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-zinc-500 uppercase block">Tulis Alasan Pembukaan Sesi (Wajib)</label>
                <textarea
                  required
                  rows={3}
                  placeholder="Contoh: Kandidat mengajukan reschedule karena masalah jaringan listrik mati..."
                  value={reopenReason}
                  onChange={(e) => setReopenReason(e.target.value)}
                  className="w-full text-xs p-2.5 border rounded-lg focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-zinc-100">
              <button
                onClick={() => setReopeningTestCand(null)}
                className="px-3.5 py-2 bg-white border text-xs font-semibold rounded-lg text-zinc-700 hover:bg-zinc-50"
              >
                Batal
              </button>
              <button
                onClick={handleSaveReopenTest}
                disabled={!reopenReason}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-lg disabled:opacity-50"
              >
                Aktifkan Sesi Tes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* POP-UP MODAL: TINJAU JAWABAN SCREENING & JAWABAN TES */}
      {reviewingCandidate && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-xl max-w-2xl w-full p-6 space-y-5 border border-zinc-200 shadow-2xl my-8">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <div>
                <h3 className="font-extrabold text-sm text-zinc-950">
                  {activeSubTab === 'form_masuk' ? 'Hasil Pengisian Form Screening Awal' : 'Hasil Lembar Ujian Kompetensi'}
                </h3>
                <p className="text-[11px] text-zinc-500 mt-0.5">Kandidat: <strong className="text-zinc-700">{reviewingCandidate.name}</strong> - {reviewingCandidate.position} ({reviewingCandidate.jabatan})</p>
              </div>
              <button onClick={() => setReviewingCandidate(null)} className="text-zinc-400 hover:text-zinc-600 bg-zinc-50 p-1 rounded-full border">
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2">
              {/* RENDER FOR 'form_masuk' */}
              {activeSubTab === 'form_masuk' && (
                <div className="space-y-4">
                  {/* Agreement Box */}
                  <div className="bg-emerald-50 border border-emerald-150 p-3.5 rounded-lg text-xs">
                    <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded font-black uppercase">Pernyataan Komitmen</span>
                    <p className="font-semibold text-emerald-950 mt-1.5 leading-relaxed">
                      "Saya menyatakan bersedia bekerja penuh waktu secara Work From Office (WFO) di kantor Jakarta Selatan dan menyetujui jam kerja standar 09:00 - 18:00."
                    </p>
                    <span className="text-[10px] text-emerald-700 font-bold block mt-2">✓ Disetujui & Ditandatangani Kandidat</span>
                  </div>

                  {/* Primary Info */}
                  <div className="grid grid-cols-2 gap-3 bg-zinc-50 p-3.5 rounded-lg text-xs">
                    <div>
                      <span className="text-zinc-400 text-[10px] block">Tanggal Bergabung</span>
                      <strong className="text-zinc-800">{reviewingCandidate.screeningResponse?.joiningDate || 'Segera (Immediate)'}</strong>
                    </div>
                    <div>
                      <span className="text-zinc-400 text-[10px] block">Ekspektasi Gaji Bulanan</span>
                      <strong className="text-zinc-800">{reviewingCandidate.screeningResponse?.expectedSalary || 'Rp 10.000.000'}</strong>
                    </div>
                    <div>
                      <span className="text-zinc-400 text-[10px] block">Kesediaan Penempatan Luar Kota</span>
                      <strong className="text-zinc-800">{reviewingCandidate.screeningResponse?.relocateSedia || 'Ya'}</strong>
                    </div>
                    <div>
                      <span className="text-zinc-400 text-[10px] block">Tautan Portofolio</span>
                      {reviewingCandidate.screeningResponse?.portfolioUrl ? (
                        <a href={reviewingCandidate.screeningResponse.portfolioUrl} target="_blank" rel="noopener noreferrer" className="text-emerald-700 hover:underline font-extrabold flex items-center gap-1">
                          {reviewingCandidate.screeningResponse.portfolioUrl}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <span className="text-zinc-400 italic">Tidak melampirkan</span>
                      )}
                    </div>
                  </div>

                  {/* Custom Questions Answers */}
                  <div className="space-y-3">
                    <h4 className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider">Jawaban Penilaian Kompetensi & Pre-Screening</h4>
                    {(() => {
                      const savedForms = localStorage.getItem('rekrutmen_forms_list');
                      let formsList: any[] = [];
                      if (savedForms) {
                        try {
                          formsList = JSON.parse(savedForms);
                        } catch (e) {}
                      }

                      if (reviewingCandidate.screeningResponse?.questionsAnswers && reviewingCandidate.screeningResponse.questionsAnswers.length > 0) {
                        return reviewingCandidate.screeningResponse.questionsAnswers.map((item, idx) => {
                          const parentForm = formsList.find(f => (f.questions || []).some((q: any) => q.question === item.question));
                          const formTitle = parentForm ? parentForm.title : 'Kuesioner Tambahan';
                          const formJenis = parentForm ? (parentForm.jenis || 'screening awal') : (item.type === 'kompetensi' ? 'pembuktian kompetensi' : 'screening awal');

                          return (
                            <div key={idx} className="border border-zinc-200 p-3.5 rounded-lg space-y-2 text-xs bg-white shadow-2xs">
                              <div className="flex items-center justify-between gap-2 border-b border-zinc-100 pb-1.5 flex-wrap">
                                <span className="text-[10px] font-bold text-zinc-400">Form: {formTitle}</span>
                                <span className="text-[9px] bg-emerald-50 text-emerald-800 font-extrabold uppercase px-1.5 py-0.5 rounded-sm">
                                  {formJenis}
                                </span>
                              </div>
                              <p className="font-bold text-zinc-700">Q: {item.question}</p>
                              <p className="text-zinc-950 font-normal bg-zinc-50 p-2.5 rounded-md italic">A: "{item.answer}"</p>
                            </div>
                          );
                        });
                      } else {
                        return (
                          // Fallback dummy for initial data
                          <div className="space-y-3">
                            <div className="border border-zinc-200 p-3.5 rounded-lg space-y-1.5 text-xs">
                              <p className="font-bold text-zinc-700">Q: Mengapa Anda merasa tertarik dan kompeten untuk mengemban posisi ini?</p>
                              <p className="text-zinc-950 font-normal bg-zinc-50 p-2.5 rounded italic">
                                A: "Saya memiliki pengalaman pengerjaan proyek berskala besar yang relevan dan siap mendedikasikan keahlian saya penuh waktu di PT Infarm."
                              </p>
                            </div>
                            <div className="border border-zinc-200 p-3.5 rounded-lg space-y-1.5 text-xs">
                              <p className="font-bold text-zinc-700">Q: Tunjukkan salah satu studi kasus di mana Anda memecahkan kendala teknis.</p>
                              <p className="text-zinc-950 font-normal bg-zinc-50 p-2.5 rounded italic">
                                A: "Saya memecahkan latensi kueri database dengan menambahkan indeks yang tepat dan merancang caching Redis, menurunkan latensi hingga 80%."
                              </p>
                            </div>
                          </div>
                        );
                      }
                    })()}
                  </div>
                </div>
              )}

              {/* RENDER FOR 'tes_selesai' */}
              {activeSubTab === 'tes_selesai' && (
                <div className="space-y-4 text-xs">
                  <div className="bg-zinc-50 border p-3 rounded-lg flex justify-between items-center">
                    <div>
                      <span className="text-zinc-400 text-[10px] block">Waktu Mulai - Selesai</span>
                      <strong className="text-zinc-800">
                        {reviewingCandidate.testResponse?.startedAt ? new Date(reviewingCandidate.testResponse.startedAt).toLocaleTimeString() : '15:00'} - {reviewingCandidate.testResponse?.submittedAt ? new Date(reviewingCandidate.testResponse.submittedAt).toLocaleTimeString() : '17:10'}
                      </strong>
                    </div>
                    <div className="text-right">
                      <span className="text-zinc-400 text-[10px] block">Skor Evaluasi Otomatis</span>
                      <strong className="text-emerald-700 text-lg font-black">{reviewingCandidate.testResponse?.score || '85'} / 100</strong>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <h4 className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider">Hasil Pengerjaan Kode & Pertanyaan Kasus</h4>
                    {reviewingCandidate.testResponse?.answers && reviewingCandidate.testResponse.answers.length > 0 ? (
                      reviewingCandidate.testResponse.answers.map((ans, idx) => (
                        <div key={idx} className="border border-zinc-200 p-4 rounded-xl space-y-2">
                          <p className="font-extrabold text-zinc-900">Pertanyaan {idx+1}: {ans.question}</p>
                          <div className="bg-zinc-50 p-3 rounded border font-sans text-zinc-850 whitespace-pre-wrap leading-relaxed">
                            {ans.textAnswer}
                          </div>
                          {ans.codeAnswer && (
                            <pre className="bg-zinc-950 text-emerald-400 p-3.5 rounded font-mono text-[11px] overflow-x-auto">
                              <code>{ans.codeAnswer}</code>
                            </pre>
                          )}
                        </div>
                      ))
                    ) : (
                      <div className="p-4 border rounded-lg text-center text-zinc-400 italic">
                        Tidak ada data jawaban tes.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* BUTTON FOOTER WITH 3 ACTIONS FOR REVIEW */}
            <div className="flex flex-col sm:flex-row sm:justify-between items-center gap-3 pt-4 border-t border-zinc-150">
              <span className="text-[10.5px] text-zinc-400 font-bold">Tentukan Keputusan Lamaran Pelamar:</span>
              <div className="flex items-center gap-2 w-full sm:w-auto">
                {/* Tidak Lolos Button */}
                <button
                  onClick={() => {
                    if (!window.confirm('Apakah Anda yakin menyatakan kandidat ini TIDAK LOLOS tahap ini?')) return;
                    const updated: Candidate = {
                      ...reviewingCandidate,
                      stage: CandidateStage.DITOLAK,
                      history: [
                        ...reviewingCandidate.history,
                        {
                          stage: CandidateStage.DITOLAK,
                          updatedAt: new Date().toISOString(),
                          note: `Dinyatakan tidak lolos pada tahap ${activeSubTab === 'form_masuk' ? 'Review Form Screening' : 'Peninjauan Tes Kompetensi'}. Surat penolakan otomatis masuk antrean outbox.`,
                          actor: 'HRD'
                        }
                      ]
                    };
                    onUpdateCandidate(updated);
                    setReviewingCandidate(null);
                    setSuccessMessage(`Kandidat ${updated.name} berhasil ditandai Tidak Lolos.`);
                    setTimeout(() => setSuccessMessage(null), 4000);
                  }}
                  className="flex-1 sm:flex-none px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-lg cursor-pointer"
                >
                  Tidak Lolos
                </button>

                {/* Pertimbangkan Button */}
                <button
                  onClick={() => {
                    const updated: Candidate = {
                      ...reviewingCandidate,
                      // We keep stage as is but can label it or add note
                      history: [
                        ...reviewingCandidate.history,
                        {
                          stage: reviewingCandidate.stage,
                          updatedAt: new Date().toISOString(),
                          note: `Status kandidat dipindahkan ke "DI PERTIMGANGKAN" oleh HRD. Menunggu keputusan lanjutan.`,
                          actor: 'HRD'
                        }
                      ]
                    };
                    // Set status if interview details exist
                    if (updated.interviewDetails) {
                      updated.interviewDetails.status = 'Pertimbangkan';
                    }
                    onUpdateCandidate(updated);
                    setReviewingCandidate(null);
                    setSuccessMessage(`Kandidat ${updated.name} berhasil ditandai untuk Dipertimbangkan.`);
                    setTimeout(() => setSuccessMessage(null), 4000);
                  }}
                  className="flex-1 sm:flex-none px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold rounded-lg cursor-pointer"
                >
                  Pertimbangkan
                </button>

                {/* Lolos / Lanjutkan Button */}
                <button
                  onClick={() => {
                    const nextStage = activeSubTab === 'form_masuk' ? CandidateStage.SIAP_KIRIM_TEST : CandidateStage.INTERVIEW_SCHEDULED;
                    const updated: Candidate = {
                      ...reviewingCandidate,
                      stage: nextStage,
                      history: [
                        ...reviewingCandidate.history,
                        {
                          stage: nextStage,
                          updatedAt: new Date().toISOString(),
                          note: activeSubTab === 'form_masuk' 
                            ? `Formulir Screening disetujui. Lulus ke tahap berikutnya: Siap Kirim Undangan Ujian Online.`
                            : `Ujian kompetensi teknis dinyatakan LOLOS dengan evaluasi memuaskan. Dijadwalkan untuk wawancara.`,
                          actor: 'HRD'
                        }
                      ]
                    };
                    onUpdateCandidate(updated);
                    setReviewingCandidate(null);
                    setSuccessMessage(`Kandidat ${updated.name} berhasil lolos ke tahap berikutnya!`);
                    setTimeout(() => setSuccessMessage(null), 4000);
                    setActiveSubTab(activeSubTab === 'form_masuk' ? 'siap_kirim_test' : 'penjadwalan_interview');
                  }}
                  className="flex-1 sm:flex-none px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg cursor-pointer font-black"
                >
                  {activeSubTab === 'form_masuk' ? 'Lanjutkan Psikotes' : 'Lanjutkan Interview'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
