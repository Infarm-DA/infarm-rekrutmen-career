import React, { useState } from 'react';
import { 
  Users, 
  UserCheck, 
  XCircle, 
  UserX, 
  Plus, 
  Search, 
  Filter, 
  Smartphone, 
  Mail, 
  FileText, 
  Check, 
  CornerDownRight, 
  Clock, 
  Send,
  AlertCircle,
  HelpCircle,
  Undo,
  MessageSquare,
  Settings,
  ChevronRight,
  UserPlus,
  CheckCircle
} from 'lucide-react';
import { Candidate, CandidateStage, MessageTemplate, StageHistory } from '../types';
import PipelineFlowchart from './PipelineFlowchart';

interface HRDashboardProps {
  candidates: Candidate[];
  templates: MessageTemplate[];
  onUpdateCandidate: (updated: Candidate) => void;
  onOpenAddModal: () => void;
  onOpenSimulator: (candidate: Candidate) => void;
  onUpdateTemplates: (updated: MessageTemplate[]) => void;
  onSaveDraftMessage?: (draft: {
    candidateId: string;
    candidateName: string;
    candidateEmail: string;
    candidatePhone: string;
    position: string;
    type: 'Rejection' | 'WA_Invitation' | 'Email_Invitation';
    nextStage: CandidateStage;
    subject?: string;
    content: string;
    channel: 'WhatsApp' | 'Email';
  }) => void;
}

export default function HRDashboard({
  candidates,
  templates,
  onUpdateCandidate,
  onOpenAddModal,
  onOpenSimulator,
  onUpdateTemplates,
  onSaveDraftMessage
}: HRDashboardProps) {
  const [activeTab, setActiveTab] = useState<'pipeline' | 'templates'>('pipeline');
  const [activeFilter, setActiveFilter] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCandidateId, setSelectedCandidateId] = useState<string | null>(candidates[0]?.id || null);
  
  // Scoring state for test grading
  const [testScore, setTestScore] = useState<number>(85);
  // Rejection/Decision draft state
  const [isDraftingMessage, setIsDraftingMessage] = useState(false);
  const [draftedMessage, setDraftedMessage] = useState({ subject: '', content: '', to: '' });
  const [pendingActionType, setPendingActionType] = useState<'rejection' | 'approval' | null>(null);

  // Active Template edit state
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null);
  const [editingTemplateContent, setEditingTemplateContent] = useState('');
  const [editingTemplateSubject, setEditingTemplateSubject] = useState('');

  const selectedCandidate = candidates.find(c => c.id === selectedCandidateId);

  // Filter candidates based on search term & stage filter
  const filteredCandidates = candidates.filter(c => {
    const matchesSearch = c.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          c.position.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          c.email.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStage = activeFilter ? c.stage === activeFilter : true;
    return matchesSearch && matchesStage;
  });

  // Count helper
  const totalCount = candidates.length;
  const activeCount = candidates.filter(c => 
    c.stage !== CandidateStage.DITOLAK && c.stage !== CandidateStage.MUNDUR
  ).length;
  const rejectedCount = candidates.filter(c => c.stage === CandidateStage.DITOLAK).length;
  const withdrawnCount = candidates.filter(c => c.stage === CandidateStage.MUNDUR).length;
  const hiredCount = candidates.filter(c => {
    return c.stage === CandidateStage.OFFERING_ACCEPTED || c.offeringDetails?.status === 'accepted';
  }).length;

  const handleStageTransition = (candidate: Candidate, nextStage: CandidateStage, note: string) => {
    const historyEntry: StageHistory = {
      stage: nextStage,
      updatedAt: new Date().toISOString(),
      note,
      actor: 'HRD'
    };

    const updated: Candidate = {
      ...candidate,
      stage: nextStage,
      history: [...candidate.history, historyEntry]
    };

    // If entering interview details, initialize with defaults
    if (nextStage === CandidateStage.INTERVIEW_SCHEDULED && !updated.interviewDetails) {
      updated.interviewDetails = {
        date: new Date(Date.now() + 172800000).toISOString().split('T')[0] + 'T10:00:00', // 2 days from now
        interviewer: 'HRD & Team Leader',
        notes: 'Wawancara Kompetensi Teknis dan Kecocokan Budaya.',
        status: 'Menunggu'
      };
    }

    onUpdateCandidate(updated);
    setIsDraftingMessage(false);
    setPendingActionType(null);
  };

  const getSourceBadge = (source: string) => {
    switch(source) {
      case 'CSV Glints': return 'bg-sky-50 text-sky-700 border-sky-100';
      case 'Email': return 'bg-amber-50 text-amber-700 border-amber-100';
      default: return 'bg-zinc-50 text-zinc-700 border-zinc-200';
    }
  };

  const getStageBadge = (stage: CandidateStage) => {
    switch(stage) {
      case CandidateStage.LAMARAN_MASUK: return 'bg-blue-100 text-blue-800 font-semibold';
      case CandidateStage.SCREENING_CV: return 'bg-amber-100 text-amber-800 font-semibold';
      case CandidateStage.WA_FORM_SENT: return 'bg-emerald-100 text-emerald-800 font-semibold';
      case CandidateStage.WA_FORM_SUBMITTED: return 'bg-indigo-100 text-indigo-800 font-semibold';
      case CandidateStage.SIAP_KIRIM_TEST: return 'bg-violet-100 text-violet-800 font-semibold';
      case CandidateStage.EMAIL_TEST_SENT: return 'bg-teal-100 text-teal-800 font-semibold';
      case CandidateStage.TEST_SUBMITTED: return 'bg-violet-100 text-violet-800 font-semibold';
      case CandidateStage.INTERVIEW_SCHEDULED: return 'bg-sky-100 text-sky-800 font-semibold';
      case CandidateStage.INTERVIEW_COMPLETED: return 'bg-orange-100 text-orange-800 font-semibold';
      case CandidateStage.OFFERING_SENT: return 'bg-pink-100 text-pink-800 font-semibold';
      case CandidateStage.OFFERING_ACCEPTED: return 'bg-green-100 text-green-800 font-semibold';
      case CandidateStage.DITOLAK: return 'bg-red-100 text-red-800 font-semibold';
      case CandidateStage.MUNDUR: return 'bg-zinc-100 text-zinc-600 font-semibold border border-zinc-200';
      default: return 'bg-zinc-100 text-zinc-800';
    }
  };

  const getStageLabel = (stage: CandidateStage) => {
    switch(stage) {
      case CandidateStage.LAMARAN_MASUK: return 'Lamaran Masuk';
      case CandidateStage.SCREENING_CV: return 'Screening CV';
      case CandidateStage.WA_FORM_SENT: return 'Form WA Terkirim';
      case CandidateStage.WA_FORM_SUBMITTED: return 'Form WA Diisi';
      case CandidateStage.SIAP_KIRIM_TEST: return 'Siap Kirim Test';
      case CandidateStage.EMAIL_TEST_SENT: return 'Tes Email Terkirim';
      case CandidateStage.TEST_SUBMITTED: return 'Tes Selesai';
      case CandidateStage.INTERVIEW_SCHEDULED: return 'Interview Dijadwalkan';
      case CandidateStage.INTERVIEW_COMPLETED: return 'Interview Selesai';
      case CandidateStage.OFFERING_SENT: return 'Offering Dikirim';
      case CandidateStage.OFFERING_ACCEPTED: return 'Offering Diterima';
      case CandidateStage.DITOLAK: return 'Tidak Lolos (Ditolak)';
      case CandidateStage.MUNDUR: return 'Mundur';
      default: return stage;
    }
  };

  // Prepare a message draft based on template type
  const prepareMessageDraft = (candidate: Candidate, templateType: MessageTemplate['type'], nextStage: CandidateStage) => {
    const template = templates.find(t => t.type === templateType);
    if (!template) return;

    let content = template.content
      .replace(/\[Nama Kandidat\]/g, candidate.name)
      .replace(/\[Posisi\]/g, candidate.position)
      .replace(/\[Nama Perusahaan\]/g, 'Perusahaan Impian');

    if (templateType === 'WA_Form_Invitation') {
      content = content.replace(/\[Tautan_Form\]/g, `https://rekrutmen.impian.id/form-screening/${candidate.id}`);
    } else if (templateType === 'Email_Test_Invitation') {
      content = content.replace(/\[Tautan_Tes\]/g, `https://rekrutmen.impian.id/assessment-test/${candidate.id}`);
    }

    const subject = template.subject 
      ? template.subject.replace(/\[Posisi\]/g, candidate.position).replace(/\[Nama Perusahaan\]/g, 'Perusahaan Impian')
      : '';

    setDraftedMessage({
      to: templateType.startsWith('WA') ? candidate.phone : candidate.email,
      subject,
      content
    });
    setPendingActionType(templateType.startsWith('Rejection') ? 'rejection' : 'approval');
    setIsDraftingMessage(true);
  };

  const handleSaveTemplate = (id: string) => {
    const updated = templates.map(t => {
      if (t.id === id) {
        return {
          ...t,
          content: editingTemplateContent,
          subject: t.subject ? editingTemplateSubject : undefined
        };
      }
      return t;
    });
    onUpdateTemplates(updated);
    setEditingTemplateId(null);
  };

  const startEditingTemplate = (tmpl: MessageTemplate) => {
    setEditingTemplateId(tmpl.id);
    setEditingTemplateContent(tmpl.content);
    setEditingTemplateSubject(tmpl.subject || '');
  };

  return (
    <div id="hr-dashboard" className="space-y-6">
      
      {/* Top Bar Navigation */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-zinc-100 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900 tracking-tight flex items-center gap-2">
            Sistem Pelacakan Rekrutmen (ATS)
            <span className="text-xs bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-full border border-indigo-100 font-semibold uppercase">HRD View</span>
          </h1>
          <p className="text-sm text-zinc-500 mt-1">Kelola siklus hidup rekrutmen kandidat secara efisien lewat otomasi link WA dan email.</p>
        </div>
        
        {/* View Switches */}
        <div className="flex items-center gap-2 self-stretch sm:self-auto">
          <div className="flex bg-zinc-100 p-1 rounded-lg">
            <button
              id="view-pipeline-tab"
              onClick={() => setActiveTab('pipeline')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                activeTab === 'pipeline'
                  ? 'bg-white text-zinc-900 shadow-xs'
                  : 'text-zinc-500 hover:text-zinc-900'
              }`}
            >
              Pipeline Rekrutmen
            </button>
            <button
              id="view-templates-tab"
              onClick={() => setActiveTab('templates')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
                activeTab === 'templates'
                  ? 'bg-white text-zinc-900 shadow-xs'
                  : 'text-zinc-500 hover:text-zinc-900'
              }`}
            >
              Template Notifikasi ({templates.length})
            </button>
          </div>

          <button
            id="hr-add-candidate-btn"
            onClick={onOpenAddModal}
            className="bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-2 text-xs font-bold rounded-lg flex items-center gap-1.5 transition-all shadow-xs"
          >
            <Plus className="h-4 w-4" />
            Lamaran Masuk
          </button>
        </div>
      </div>

      {activeTab === 'pipeline' ? (
        <>
          {/* Top Metrics Row */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <div className="bg-white p-4 rounded-xl border border-zinc-200">
              <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block">Total Pelamar</span>
              <div className="flex items-center gap-3 mt-1.5">
                <div className="p-2 bg-indigo-50 rounded-lg text-indigo-600">
                  <Users className="h-5 w-5" />
                </div>
                <span className="text-2xl font-bold text-zinc-800">{totalCount}</span>
              </div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-zinc-200">
              <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block">Aktif di Pipeline</span>
              <div className="flex items-center gap-3 mt-1.5">
                <div className="p-2 bg-emerald-50 rounded-lg text-emerald-600">
                  <UserCheck className="h-5 w-5" />
                </div>
                <span className="text-2xl font-bold text-zinc-800">{activeCount}</span>
              </div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-zinc-200">
              <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block">Kandidat Hired</span>
              <div className="flex items-center gap-3 mt-1.5">
                <div className="p-2 bg-sky-50 rounded-lg text-sky-600">
                  <UserPlus className="h-5 w-5" />
                </div>
                <span className="text-2xl font-bold text-zinc-800">{hiredCount}</span>
              </div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-zinc-200">
              <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block">Gagal / Gugur</span>
              <div className="flex items-center gap-3 mt-1.5">
                <div className="p-2 bg-red-50 rounded-lg text-red-600">
                  <XCircle className="h-5 w-5" />
                </div>
                <span className="text-2xl font-bold text-zinc-800">{rejectedCount}</span>
              </div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-zinc-200 col-span-2 md:col-span-1">
              <span className="text-[11px] font-bold text-zinc-400 uppercase tracking-wider block">Mundur</span>
              <div className="flex items-center gap-3 mt-1.5">
                <div className="p-2 bg-zinc-100 rounded-lg text-zinc-600">
                  <UserX className="h-5 w-5" />
                </div>
                <span className="text-2xl font-bold text-zinc-800">{withdrawnCount}</span>
              </div>
            </div>
          </div>

          {/* Interactive Flowchart */}
          <div className="bg-white p-5 rounded-xl border border-zinc-200">
            <PipelineFlowchart 
              candidates={candidates} 
              activeFilter={activeFilter} 
              onFilterChange={setActiveFilter} 
            />
          </div>

          {/* Main Dual Pane Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            
            {/* LEFT COLUMN: Candidate List & Controls (5/12 grid) */}
            <div className="lg:col-span-5 bg-white rounded-xl border border-zinc-200 overflow-hidden flex flex-col max-h-[85vh]">
              
              {/* Search and Filters */}
              <div className="p-4 border-b border-zinc-100 space-y-3 bg-zinc-50/50">
                <div className="relative">
                  <input
                    id="candidate-search-input"
                    type="text"
                    placeholder="Cari nama, posisi, atau email..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full text-xs pl-9 pr-4 py-2.5 bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-indigo-500 shadow-2xs"
                  />
                  <Search className="absolute left-3 top-3 h-4 w-4 text-zinc-400" />
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <Filter className="h-3.5 w-3.5" />
                    Daftar Kandidat ({filteredCandidates.length})
                  </span>
                  {activeFilter && (
                    <span className="text-[10px] bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-full border border-indigo-100 font-bold">
                      Filter: {getStageLabel(activeFilter as CandidateStage)}
                    </span>
                  )}
                </div>
              </div>

              {/* Candidates Scroll Container */}
              <div className="divide-y divide-zinc-100 overflow-y-auto max-h-[60vh] flex-1">
                {filteredCandidates.length > 0 ? (
                  filteredCandidates.map((c) => {
                    const isSelected = c.id === selectedCandidateId;
                    const canSimulate = c.stage === CandidateStage.WA_FORM_SENT || c.stage === CandidateStage.EMAIL_TEST_SENT;
                    return (
                      <div
                        id={`cand-card-${c.id}`}
                        key={c.id}
                        onClick={() => {
                          setSelectedCandidateId(c.id);
                          setIsDraftingMessage(false);
                          setPendingActionType(null);
                        }}
                        className={`p-4 transition-all hover:bg-zinc-50 cursor-pointer flex items-center justify-between ${
                          isSelected ? 'bg-indigo-50/30 border-l-4 border-indigo-600' : ''
                        }`}
                      >
                        <div className="space-y-1 pr-3">
                          <h4 className="text-xs font-bold text-zinc-900">{c.name}</h4>
                          <p className="text-[11px] text-zinc-500 font-medium">{c.position}</p>
                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            <span className={`text-[10px] px-1.5 py-0.5 rounded-md ${getStageBadge(c.stage)}`}>
                              {getStageLabel(c.stage)}
                            </span>
                            <span className={`text-[10px] px-1.5 py-0.5 rounded-md border ${getSourceBadge(c.source)}`}>
                              {c.source}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {canSimulate && (
                            <button
                              id={`simulate-shortcut-${c.id}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenSimulator(c);
                              }}
                              className="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[9px] rounded-md transition-all shadow-xs"
                              title="Buka simulator kandidat"
                            >
                              Simulasikan
                            </button>
                          )}
                          <ChevronRight className="h-4 w-4 text-zinc-300" />
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="p-8 text-center text-zinc-400 text-xs">
                    Tidak ada kandidat dalam filter ini.
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT COLUMN: Candidate Detail Panel & Interactive Decision Center (7/12 grid) */}
            <div className="lg:col-span-7 bg-white rounded-xl border border-zinc-200 overflow-hidden flex flex-col max-h-[85vh]">
              {selectedCandidate ? (
                <div className="flex flex-col h-full overflow-y-auto">
                  
                  {/* Top Candidate Panel Header */}
                  <div className="p-5 border-b border-zinc-100 bg-zinc-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2.5">
                        <h3 className="text-base font-bold text-zinc-900">{selectedCandidate.name}</h3>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full ${getStageBadge(selectedCandidate.stage)}`}>
                          {getStageLabel(selectedCandidate.stage)}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-500 font-semibold">{selectedCandidate.position} &bull; Melamar via {selectedCandidate.source}</p>
                      <div className="text-[11px] text-zinc-400">
                        HP/WA: <span className="font-mono text-zinc-700">{selectedCandidate.phone}</span> | Email: <span className="text-zinc-700 font-medium">{selectedCandidate.email}</span>
                      </div>
                    </div>

                    {/* Simulation link button */}
                    <button
                      id="action-simulator-open-btn"
                      onClick={() => onOpenSimulator(selectedCandidate)}
                      className="px-3 py-2 border border-emerald-200 hover:bg-emerald-50 text-emerald-800 font-bold text-xs rounded-lg flex items-center justify-center gap-1.5 transition-colors shrink-0"
                    >
                      <Smartphone className="h-4 w-4 text-emerald-600" />
                      Buka Simulator Kandidat
                    </button>
                  </div>

                  {/* Body details */}
                  <div className="p-5 space-y-6 flex-1">
                    
                    {/* CV file simulation */}
                    <div className="bg-zinc-50 border border-zinc-200 p-3 rounded-lg flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-red-50 text-red-600 rounded-lg">
                          <FileText className="h-5 w-5" />
                        </div>
                        <div>
                          <span className="text-xs font-bold text-zinc-800 block">Curriculum Vitae (PDF)</span>
                          <span className="text-[10px] text-zinc-400 font-mono block">{selectedCandidate.cvUrl || 'CV_Not_Uploaded.pdf'}</span>
                        </div>
                      </div>
                      <a 
                        href="#" 
                        onClick={(e) => { e.preventDefault(); alert('Ini adalah berkas CV simulasi.'); }}
                        className="text-xs font-semibold text-indigo-700 hover:underline"
                      >
                        Pratinjau CV
                      </a>
                    </div>

                    {/* INTERACTIVE FORM DRAFTING AREA */}
                    {isDraftingMessage ? (
                      <div id="rejection-drafting-panel" className="bg-amber-50/50 border-2 border-amber-200 p-5 rounded-xl space-y-4 animate-fade-in">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                            <Send className="h-4 w-4 text-amber-600" />
                            {pendingActionType === 'rejection' ? 'Draf Surat Penolakan Kerja (Otomatis)' : 'Draf Undangan Tahap Berikutnya'}
                          </h4>
                          <span className="text-[9px] text-amber-700 bg-amber-100 px-2 py-0.5 rounded-md font-bold uppercase">Ready to send</span>
                        </div>

                        {draftedMessage.subject && (
                          <div className="space-y-1">
                            <span className="text-[10px] font-bold text-zinc-500 uppercase">Subjek Email</span>
                            <input
                              type="text"
                              value={draftedMessage.subject}
                              onChange={(e) => setDraftedMessage({ ...draftedMessage, subject: e.target.value })}
                              className="w-full text-xs px-3 py-2 border border-zinc-200 rounded-md bg-white focus:outline-none focus:border-indigo-500"
                            />
                          </div>
                        )}

                        <div className="space-y-1">
                          <span className="text-[10px] font-bold text-zinc-500 uppercase">Isi Pesan</span>
                          <textarea
                            rows={8}
                            value={draftedMessage.content}
                            onChange={(e) => setDraftedMessage({ ...draftedMessage, content: e.target.value })}
                            className="w-full text-xs font-mono p-3 border border-zinc-200 rounded-md bg-white focus:outline-none focus:border-indigo-500 leading-relaxed"
                          />
                        </div>

                        <div className="flex justify-end gap-2.5 pt-2 flex-wrap">
                          <button
                            id="draft-cancel-btn"
                            onClick={() => setIsDraftingMessage(false)}
                            className="px-3.5 py-1.5 bg-white border border-zinc-200 text-xs font-semibold rounded-lg hover:bg-zinc-50 text-zinc-700 cursor-pointer"
                          >
                            Batal
                          </button>

                          {onSaveDraftMessage && selectedCandidate && (
                            <button
                              id="draft-save-outbox-btn"
                              onClick={() => {
                                const isRejection = pendingActionType === 'rejection';
                                const nextStage = isRejection 
                                  ? CandidateStage.DITOLAK 
                                  : (selectedCandidate.stage === CandidateStage.LAMARAN_MASUK || selectedCandidate.stage === CandidateStage.SCREENING_CV
                                     ? CandidateStage.WA_FORM_SENT
                                     : CandidateStage.EMAIL_TEST_SENT);
                                     
                                onSaveDraftMessage({
                                  candidateId: selectedCandidate.id,
                                  candidateName: selectedCandidate.name,
                                  candidateEmail: selectedCandidate.email,
                                  candidatePhone: selectedCandidate.phone,
                                  position: selectedCandidate.position,
                                  type: isRejection ? 'Rejection' : (nextStage === CandidateStage.WA_FORM_SENT ? 'WA_Invitation' : 'Email_Invitation'),
                                  nextStage,
                                  subject: draftedMessage.subject || undefined,
                                  content: draftedMessage.content,
                                  channel: isRejection ? 'Email' : (nextStage === CandidateStage.WA_FORM_SENT ? 'WhatsApp' : 'Email')
                                });
                                setIsDraftingMessage(false);
                                setPendingActionType(null);
                              }}
                              className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-lg shadow-2xs cursor-pointer"
                            >
                              Simpan ke Surat Belum Terkirim
                            </button>
                          )}
                          
                          {pendingActionType === 'rejection' ? (
                            <button
                              id="draft-reject-send-btn"
                              onClick={() => handleStageTransition(
                                selectedCandidate, 
                                CandidateStage.DITOLAK, 
                                `Surat penolakan dikirim ke ${selectedCandidate.email}. Lamaran dinyatakan selesai.`
                              )}
                              className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-lg shadow-xs"
                            >
                              Kirim Penolakan & Gugurkan
                            </button>
                          ) : (
                            <button
                              id="draft-approve-send-btn"
                              onClick={() => {
                                const nextStage = selectedCandidate.stage === CandidateStage.LAMARAN_MASUK || selectedCandidate.stage === CandidateStage.SCREENING_CV
                                  ? CandidateStage.WA_FORM_SENT
                                  : CandidateStage.EMAIL_TEST_SENT;
                                
                                const actionNote = nextStage === CandidateStage.WA_FORM_SENT
                                  ? `Link form WhatsApp berhasil dikirim ke +${selectedCandidate.phone}`
                                  : `Link ujian kompetensi dikirim ke ${selectedCandidate.email}`;

                                handleStageTransition(selectedCandidate, nextStage, actionNote);
                              }}
                              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg shadow-xs"
                            >
                              Kirim Undangan & Maju Tahap
                            </button>
                          )}
                        </div>
                      </div>
                    ) : null}

                    {/* CASE SUBMISSIONS & ANSWERS DISPLAY */}
                    {!isDraftingMessage && selectedCandidate.screeningResponse && (
                      <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4">
                        <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                          <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                            <Smartphone className="h-4 w-4 text-emerald-600" />
                            Tanggapan Formulir Komitmen (WhatsApp Form)
                          </h4>
                          {selectedCandidate.isPositionEditedByCandidate && (
                            <span className="bg-amber-100 text-amber-800 border border-amber-200 font-extrabold text-[9px] px-2 py-0.5 rounded-full animate-pulse">
                              POSISI DISUNTING KANDIDAT
                            </span>
                          )}
                          <span className="text-[10px] text-zinc-400 font-mono">
                            {selectedCandidate.screeningResponse.submittedAt ? new Date(selectedCandidate.screeningResponse.submittedAt).toLocaleDateString('id-ID', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}) : '-'}
                          </span>
                        </div>

                        {selectedCandidate.isPositionEditedByCandidate && (
                          <div className="bg-amber-50 border border-amber-200 p-3 rounded-lg text-xs text-amber-900 space-y-1">
                            <p className="font-bold flex items-center gap-1">
                              ⚠️ Perubahan Posisi oleh Pelamar:
                            </p>
                            <p className="leading-relaxed">
                              Pelamar menyunting posisinya dari <strong>{selectedCandidate.originalPosition} ({selectedCandidate.originalJabatan || 'Staff'})</strong> menjadi <strong>{selectedCandidate.position} ({selectedCandidate.jabatan || 'Staff'})</strong>. Silakan sesuaikan database lowongan Anda jika sesuai.
                            </p>
                          </div>
                        )}

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                          <div className="bg-white p-3 rounded-lg border border-slate-100">
                            <span className="text-[10px] text-zinc-400 font-semibold block uppercase">Ekspektasi Gaji</span>
                            <span className="font-bold text-zinc-900 mt-1 block">{selectedCandidate.screeningResponse.expectedSalary}</span>
                          </div>
                          <div className="bg-white p-3 rounded-lg border border-slate-100">
                            <span className="text-[10px] text-zinc-400 font-semibold block uppercase">Tanggal Masuk</span>
                            <span className="font-bold text-zinc-900 mt-1 block">{selectedCandidate.screeningResponse.joiningDate}</span>
                          </div>
                          <div className="bg-white p-3 rounded-lg border border-slate-100 col-span-2">
                            <span className="text-[10px] text-zinc-400 font-semibold block uppercase">Penempatan Luar Kota</span>
                            <span className="font-bold text-zinc-900 mt-1 block">{selectedCandidate.screeningResponse.relocateSedia === 'Ya' ? 'Ya, Bersedia' : 'Tidak Bersedia'}</span>
                          </div>
                        </div>

                        <div className="bg-white p-3.5 rounded-lg border border-slate-100 text-xs">
                          <span className="text-[10px] text-zinc-400 font-semibold block uppercase mb-1.5">Komitmen Kerja WFO & Syarat</span>
                          <div className="flex items-center gap-2">
                            <div className={`p-1 rounded-full ${selectedCandidate.screeningResponse.agreementSigned ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
                              <Check className="h-3.5 w-3.5" />
                            </div>
                            <span className="font-semibold text-zinc-800">
                              {selectedCandidate.screeningResponse.agreementSigned ? 'SETUJU dengan semua syarat & komitmen kerja WFO' : 'TIDAK SETUJU / KEBERATAN'}
                            </span>
                          </div>
                        </div>

                        {selectedCandidate.screeningResponse.portfolioUrl && (
                          <div className="bg-white p-3.5 rounded-lg border border-slate-100 text-xs">
                            <span className="text-[10px] text-zinc-400 font-semibold block uppercase mb-1">Tautan Portofolio Karya</span>
                            <a href={selectedCandidate.screeningResponse.portfolioUrl} target="_blank" rel="noreferrer" className="text-blue-600 font-bold hover:underline break-all block">
                              {selectedCandidate.screeningResponse.portfolioUrl}
                            </a>
                          </div>
                        )}

                        {selectedCandidate.screeningResponse.questionsAnswers.map((item, idx) => (
                          <div key={idx} className="bg-white p-3.5 rounded-lg border border-slate-100 text-xs space-y-1">
                            <span className="text-[10px] text-zinc-400 font-semibold block uppercase">
                              {item.type === 'kompetensi' ? 'Form Pembuktian Kompetensi' : `Pertanyaan Screening ${idx + 1}`}
                            </span>
                            <p className="font-bold text-zinc-800 leading-normal">{item.question}</p>
                            <p className="text-zinc-600 bg-zinc-50 p-2.5 rounded-md mt-1 italic leading-relaxed">"{item.answer}"</p>
                          </div>
                        ))}
                      </div>
                    )}

                    {!isDraftingMessage && selectedCandidate.testResponse && (
                      <div className="bg-sky-50/50 border border-sky-100 rounded-xl p-5 space-y-4">
                        <div className="flex items-center justify-between border-b border-sky-100 pb-2.5">
                          <h4 className="text-xs font-bold text-sky-900 flex items-center gap-1.5">
                            <Mail className="h-4 w-4 text-blue-600" />
                            Hasil Lembar Jawaban Tes Teknis Online
                          </h4>
                          <span className="text-[10px] text-zinc-400 font-mono">
                            {new Date(selectedCandidate.testResponse.submittedAt || '').toLocaleDateString('id-ID', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'})}
                          </span>
                        </div>

                        {/* Grading widget for HRD */}
                        <div className="bg-white p-4 rounded-lg border border-sky-100 flex items-center justify-between gap-4">
                          <div>
                            <span className="text-[10px] text-zinc-400 font-semibold block uppercase">Evaluasi / Penilaian HRD</span>
                            <div className="flex items-baseline gap-1 mt-1">
                              <span className="text-2xl font-bold text-blue-700">{selectedCandidate.testResponse.score || testScore}</span>
                              <span className="text-xs text-zinc-400">/ 100</span>
                            </div>
                          </div>

                          {!selectedCandidate.testResponse.score && (
                            <div className="flex items-center gap-2">
                              <input
                                id="score-grade-input"
                                type="number"
                                min="0"
                                max="100"
                                value={testScore}
                                onChange={(e) => setTestScore(Number(e.target.value))}
                                className="w-16 text-center px-2 py-1.5 text-xs border border-zinc-200 rounded-lg focus:outline-none"
                              />
                              <button
                                id="apply-score-btn"
                                onClick={() => {
                                  const updated = {
                                    ...selectedCandidate,
                                    testResponse: {
                                      ...selectedCandidate.testResponse!,
                                      score: testScore
                                    }
                                  };
                                  onUpdateCandidate(updated);
                                }}
                                className="px-3 py-1.5 bg-blue-600 text-white font-bold text-xs rounded-lg hover:bg-blue-700 transition-colors"
                              >
                                Nilai Ujian
                              </button>
                            </div>
                          )}
                        </div>

                        {selectedCandidate.testResponse.answers.map((item, idx) => (
                          <div key={idx} className="bg-white p-4 rounded-lg border border-sky-100 text-xs space-y-2">
                            <span className="text-[10px] text-zinc-400 font-semibold block uppercase">Soal Tes {idx + 1}</span>
                            <p className="font-bold text-zinc-800 leading-normal">{item.question}</p>
                            
                            <div className="bg-[#1e1e1e] text-emerald-400 p-3.5 rounded-lg font-mono text-[11px] whitespace-pre-wrap leading-relaxed overflow-x-auto">
                              {item.textAnswer}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* INTERVIEW, OFFERING & HIRED SUBSTAGES (Bagian akhir yang sudah ada di sistem) */}
                    {!isDraftingMessage && [
                      CandidateStage.INTERVIEW_SCHEDULED,
                      CandidateStage.INTERVIEW_COMPLETED,
                      CandidateStage.OFFERING_SENT,
                      CandidateStage.OFFERING_ACCEPTED
                    ].includes(selectedCandidate.stage) && (
                      <div className="bg-indigo-50/50 border border-indigo-100 rounded-xl p-5 space-y-4">
                        <h4 className="text-xs font-bold text-indigo-900 flex items-center gap-1.5 border-b border-indigo-100 pb-2">
                          <CheckCircle className="h-4 w-4 text-indigo-700" />
                          Tahap Akhir (Wawancara, Penawaran & Onboarding)
                        </h4>

                        <div className="grid grid-cols-1 md:grid-cols-4 gap-2 text-center text-xs font-semibold relative">
                          <div className={`p-2.5 rounded-lg border ${selectedCandidate.interviewDetails ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-zinc-50 border-zinc-200 text-zinc-400'}`}>
                            Wawancara
                          </div>
                          <div className={`p-2.5 rounded-lg border ${selectedCandidate.interviewDetails?.status === 'Lolos' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-zinc-50 border-zinc-200 text-zinc-400'}`}>
                            Hasil Lolos
                          </div>
                          <div className={`p-2.5 rounded-lg border ${selectedCandidate.offeringDetails?.salary ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-zinc-50 border-zinc-200 text-zinc-400'}`}>
                            Surat Penawaran
                          </div>
                          <div className={`p-2.5 rounded-lg border ${selectedCandidate.offeringDetails?.status === 'accepted' || selectedCandidate.stage === CandidateStage.OFFERING_ACCEPTED ? 'bg-sky-600 text-white font-bold border-sky-600' : 'bg-zinc-50 border-zinc-200 text-zinc-400'}`}>
                            Masuk Kerja
                          </div>
                        </div>

                        {/* Interactive flow clicks */}
                        <div className="bg-white p-4 rounded-lg border border-indigo-100 text-xs space-y-3">
                          <p className="font-bold text-zinc-800">Operasi Tahap Akhir:</p>
                          <div className="flex flex-wrap gap-2">
                            {selectedCandidate.interviewDetails?.status === 'Menunggu' && (
                              <button
                                id="final-interview-pass-btn"
                                onClick={() => {
                                  const updated: Candidate = {
                                    ...selectedCandidate,
                                    stage: CandidateStage.INTERVIEW_COMPLETED,
                                    interviewDetails: {
                                      ...selectedCandidate.interviewDetails!,
                                      status: 'Lolos',
                                      notes: 'Lolos wawancara teknis. Rekomendasi offering.'
                                    }
                                  };
                                  onUpdateCandidate(updated);
                                }}
                                className="px-3 py-1.5 bg-emerald-600 text-white rounded-md text-xs font-bold hover:bg-emerald-700 cursor-pointer"
                              >
                                Tandai Lolos Wawancara
                              </button>
                            )}

                            {selectedCandidate.interviewDetails?.status === 'Lolos' && !selectedCandidate.offeringDetails?.salary && (
                              <button
                                id="final-offering-send-btn"
                                onClick={() => {
                                  const updated: Candidate = {
                                    ...selectedCandidate,
                                    stage: CandidateStage.OFFERING_SENT,
                                    offeringDetails: {
                                      salary: selectedCandidate.screeningResponse?.expectedSalary || 'Rp 12.000.000',
                                      sentAt: new Date().toISOString(),
                                      status: 'pending'
                                    }
                                  };
                                  onUpdateCandidate(updated);
                                }}
                                className="px-3 py-1.5 bg-indigo-600 text-white rounded-md text-xs font-bold hover:bg-indigo-700 cursor-pointer"
                              >
                                Kirim Surat Penawaran (Offering Letter)
                              </button>
                            )}

                            {selectedCandidate.offeringDetails?.salary && selectedCandidate.offeringDetails?.status !== 'accepted' && (
                              <button
                                id="final-hired-btn"
                                onClick={() => {
                                  const updated: Candidate = {
                                    ...selectedCandidate,
                                    stage: CandidateStage.OFFERING_ACCEPTED,
                                    offeringDetails: {
                                      ...selectedCandidate.offeringDetails!,
                                      status: 'accepted'
                                    }
                                  };
                                  onUpdateCandidate(updated);
                                }}
                                className="px-3 py-1.5 bg-sky-600 text-white rounded-md text-xs font-bold hover:bg-sky-700 cursor-pointer"
                              >
                                Kandidat Menyetujui & Masuk Kerja (Hired!)
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* DECISION ACTION CARDS */}
                    {!isDraftingMessage && (
                      <div className="bg-zinc-50 border border-zinc-200 p-5 rounded-xl space-y-4">
                        <h4 className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Aksi & Keputusan HRD</h4>
                        
                        <div className="flex flex-wrap gap-3">
                          
                          {/* LAMARAN_MASUK or SCREENING_CV */}
                          {(selectedCandidate.stage === CandidateStage.LAMARAN_MASUK || selectedCandidate.stage === CandidateStage.SCREENING_CV) && (
                            <>
                              <button
                                id="action-cv-pass-btn"
                                onClick={() => prepareMessageDraft(selectedCandidate, 'WA_Form_Invitation', CandidateStage.WA_FORM_SENT)}
                                className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg shadow-xs flex items-center gap-1.5"
                              >
                                <Check className="h-4 w-4" />
                                Lolos Screening CV (Kirim Link WA Form)
                              </button>
                              
                              <button
                                id="action-cv-reject-btn"
                                onClick={() => prepareMessageDraft(selectedCandidate, 'Rejection_CV', CandidateStage.DITOLAK)}
                                className="px-4 py-2.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold rounded-lg"
                              >
                                Tolak CV (Surat Penolakan)
                              </button>
                            </>
                          )}

                          {/* WA_FORM_SENT */}
                          {selectedCandidate.stage === CandidateStage.WA_FORM_SENT && (
                            <div className="w-full space-y-3">
                              <div className="text-xs text-zinc-500 leading-normal flex items-start gap-2 bg-white p-3 rounded-lg border border-zinc-200">
                                <Clock className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                                <div>
                                  Menunggu kandidat mengisi <strong>Formulir WhatsApp</strong>. Anda dapat mengirim ulang tautan, atau membuka Simulator Kandidat untuk mengisi respons secara langsung.
                                </div>
                              </div>
                              <div className="flex gap-2">
                                <button
                                  id="action-wa-resend-btn"
                                  onClick={() => alert('Link form WhatsApp dikirim ulang.')}
                                  className="px-4 py-2 border border-zinc-200 hover:bg-zinc-100 text-xs font-semibold rounded-lg"
                                >
                                  Kirim Ulang WhatsApp
                                </button>
                                <button
                                  id="action-wa-sim-btn"
                                  onClick={() => onOpenSimulator(selectedCandidate)}
                                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg"
                                >
                                  Simulasikan Isi Form Kandidat
                                </button>
                              </div>
                            </div>
                          )}

                          {/* WA_FORM_SUBMITTED */}
                          {selectedCandidate.stage === CandidateStage.WA_FORM_SUBMITTED && (
                            <>
                              <button
                                id="action-form-pass-btn"
                                onClick={() => prepareMessageDraft(selectedCandidate, 'Email_Test_Invitation', CandidateStage.EMAIL_TEST_SENT)}
                                className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg shadow-xs flex items-center gap-1.5"
                              >
                                <Check className="h-4 w-4" />
                                Lolos Tinjauan Form (Kirim Link Tes Email)
                              </button>
                              
                              <button
                                id="action-form-reject-btn"
                                onClick={() => prepareMessageDraft(selectedCandidate, 'Rejection_Form', CandidateStage.DITOLAK)}
                                className="px-4 py-2.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold rounded-lg"
                              >
                                Tolak Tanggapan (Surat Penolakan)
                              </button>
                            </>
                          )}

                          {/* EMAIL_TEST_SENT */}
                          {selectedCandidate.stage === CandidateStage.EMAIL_TEST_SENT && (
                            <div className="w-full space-y-3">
                              <div className="text-xs text-zinc-500 leading-normal flex items-start gap-2 bg-white p-3 rounded-lg border border-zinc-200">
                                <Clock className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                                <div>
                                  Menunggu kandidat mengerjakan <strong>Tes Teknis Online</strong> lewat email. Anda dapat mengirim ulang undangan tes, atau buka Simulator Kandidat untuk langsung mengerjakannya.
                                </div>
                              </div>
                              <div className="flex gap-2">
                                <button
                                  id="action-email-resend-btn"
                                  onClick={() => alert('Undangan ujian email dikirim ulang.')}
                                  className="px-4 py-2 border border-zinc-200 hover:bg-zinc-100 text-xs font-semibold rounded-lg"
                                >
                                  Kirim Ulang Email Tes
                                </button>
                                <button
                                  id="action-email-sim-btn"
                                  onClick={() => onOpenSimulator(selectedCandidate)}
                                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg"
                                >
                                  Simulasikan Ujian Kandidat
                                </button>
                              </div>
                            </div>
                          )}

                          {/* TEST_SUBMITTED */}
                          {selectedCandidate.stage === CandidateStage.TEST_SUBMITTED && (
                            <>
                              <button
                                id="action-test-pass-btn"
                                onClick={() => handleStageTransition(
                                  selectedCandidate, 
                                  CandidateStage.INTERVIEW_SCHEDULED, 
                                  'Hasil Ujian Teknis disetujui. Lolos ke tahap wawancara langsung.'
                                )}
                                className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg shadow-xs flex items-center gap-1.5"
                              >
                                <Check className="h-4 w-4" />
                                Lolos Tes (Undang Wawancara)
                              </button>
                              
                              <button
                                id="action-test-reject-btn"
                                onClick={() => prepareMessageDraft(selectedCandidate, 'Rejection_Test', CandidateStage.DITOLAK)}
                                className="px-4 py-2.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold rounded-lg"
                              >
                                Tolak Hasil Tes (Surat Penolakan)
                              </button>
                            </>
                          )}

                          {/* DITOLAK / MUNDUR */}
                          {(selectedCandidate.stage === CandidateStage.DITOLAK || selectedCandidate.stage === CandidateStage.MUNDUR) && (
                            <button
                              id="action-restore-btn"
                              onClick={() => handleStageTransition(
                                selectedCandidate, 
                                CandidateStage.SCREENING_CV, 
                                'Memulihkan kandidat kembali ke tahap peninjauan CV.'
                              )}
                              className="px-4 py-2.5 bg-zinc-800 hover:bg-zinc-900 text-white text-xs font-bold rounded-lg flex items-center gap-1.5"
                            >
                              <Undo className="h-4 w-4" />
                              Pulihkan Kandidat (Kembalikan ke Screening CV)
                            </button>
                          )}

                          {/* Complete state */}
                          {(selectedCandidate.stage === CandidateStage.OFFERING_ACCEPTED || selectedCandidate.offeringDetails?.status === 'accepted') && (
                            <div className="w-full bg-emerald-50 border border-emerald-200 p-3.5 rounded-lg text-emerald-800 text-xs font-semibold text-center">
                              Selamat! Kandidat telah diterima bekerja (Hired) dan proses onboarding dimulai.
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* CANDIDATE LOG HISTORY TIMELINE */}
                    <div className="space-y-4">
                      <h4 className="text-xs font-bold text-zinc-500 uppercase tracking-wider">Riwayat Log & Timeline</h4>
                      
                      <div className="relative border-l border-zinc-200 pl-4 ml-2.5 space-y-4 text-xs">
                        {selectedCandidate.history.map((log, idx) => (
                          <div key={idx} className="relative">
                            {/* Dot icon */}
                            <span className="absolute -left-[21px] mt-0.5 bg-white border-2 border-zinc-300 rounded-full h-3 w-3 flex items-center justify-center">
                              <span className="bg-zinc-400 h-1 w-1 rounded-full"></span>
                            </span>
                            
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-zinc-800">{getStageLabel(log.stage)}</span>
                              <span className="text-[10px] text-zinc-400 font-mono">
                                {new Date(log.updatedAt).toLocaleDateString('id-ID', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'})}
                              </span>
                            </div>
                            <p className="text-[11px] text-zinc-500 mt-0.5 leading-normal">{log.note}</p>
                            <span className="text-[9px] bg-zinc-100 text-zinc-600 px-1.5 py-0.5 rounded-sm font-bold block w-max mt-1">
                              Oleh: {log.actor}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                  </div>
                </div>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-zinc-400 text-xs h-64">
                  <Users className="h-8 w-8 text-zinc-300 mb-2" />
                  Silakan pilih kandidat dari kolom kiri untuk melihat rincian proses, tanggapan, dan melakukan keputusan tindakan HRD.
                </div>
              )}
            </div>

          </div>
        </>
      ) : (
        /* TEMPLATE MANAGEMENT TAB */
        <div id="templates-tab-panel" className="bg-white rounded-xl border border-zinc-200 overflow-hidden">
          <div className="p-5 border-b border-zinc-100 bg-zinc-50/50">
            <h3 className="text-base font-bold text-zinc-900">Pengelolaan Template Notifikasi Otomatis</h3>
            <p className="text-xs text-zinc-500 mt-1">
              Sesuaikan pesan surat penolakan kerja (Rejection Letters) dan pesan undangan tautan agar sesuai dengan bahasa komunikasi perusahaan Anda.
            </p>
          </div>

          <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            {templates.map((tmpl) => {
              const isEditing = editingTemplateId === tmpl.id;
              return (
                <div key={tmpl.id} className="bg-zinc-50 border border-zinc-200 p-5 rounded-xl space-y-4 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-zinc-800">{tmpl.title}</span>
                      <span className="text-[9px] bg-indigo-100 text-indigo-700 font-bold px-2 py-0.5 rounded-md uppercase">
                        {tmpl.type.includes('WA') ? 'WhatsApp' : 'Email'}
                      </span>
                    </div>

                    {isEditing ? (
                      <div className="space-y-3 pt-2">
                        {tmpl.subject && (
                          <div className="space-y-1">
                            <label className="text-[10px] font-bold text-zinc-500 uppercase">Subjek</label>
                            <input
                              type="text"
                              value={editingTemplateSubject}
                              onChange={(e) => setEditingTemplateSubject(e.target.value)}
                              className="w-full text-xs px-3 py-2 border border-zinc-200 rounded-md bg-white focus:outline-none focus:border-indigo-500"
                            />
                          </div>
                        )}
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-zinc-500 uppercase">Konten Template</label>
                          <textarea
                            rows={8}
                            value={editingTemplateContent}
                            onChange={(e) => setEditingTemplateContent(e.target.value)}
                            className="w-full text-xs font-mono p-3 border border-zinc-200 rounded-md bg-white focus:outline-none focus:border-indigo-500 leading-relaxed"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2 text-xs pt-1">
                        {tmpl.subject && (
                          <p className="text-zinc-600">
                            <strong className="text-zinc-900">Subjek:</strong> {tmpl.subject}
                          </p>
                        )}
                        <pre className="whitespace-pre-wrap font-sans text-zinc-600 bg-white border border-zinc-200 p-3 rounded-lg overflow-y-auto max-h-48 text-[11px] leading-relaxed">
                          {tmpl.content}
                        </pre>
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end pt-2 border-t border-zinc-200/50 mt-4">
                    {isEditing ? (
                      <div className="flex gap-2">
                        <button
                          id={`tmpl-cancel-${tmpl.id}`}
                          onClick={() => setEditingTemplateId(null)}
                          className="px-3 py-1.5 text-xs text-zinc-600 hover:bg-zinc-100 border border-zinc-200 rounded-lg font-semibold"
                        >
                          Batal
                        </button>
                        <button
                          id={`tmpl-save-${tmpl.id}`}
                          onClick={() => handleSaveTemplate(tmpl.id)}
                          className="px-3 py-1.5 text-xs text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg font-bold"
                        >
                          Simpan
                        </button>
                      </div>
                    ) : (
                      <button
                        id={`tmpl-edit-${tmpl.id}`}
                        onClick={() => startEditingTemplate(tmpl)}
                        className="px-3.5 py-1.5 text-xs text-indigo-700 hover:text-white bg-white border border-indigo-200 hover:bg-indigo-600 rounded-lg font-bold transition-all"
                      >
                        Edit Template
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

    </div>
  );
}
