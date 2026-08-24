import { useState, useEffect } from 'react';
import { INITIAL_CANDIDATES, INITIAL_TEMPLATES } from './data/initialData';
import { Candidate, MessageTemplate, CandidateStage } from './types';
import HRDashboard from './components/HRDashboard';
import CandidateSimulator from './components/CandidateSimulator';
import ProgressRekrutmenScreen from './components/ProgressRekrutmenScreen';
import SuratBelumTerkirimScreen, { DraftMessage } from './components/SuratBelumTerkirimScreen';
import LowonganScreen from './components/LowonganScreen';
import FormScreeningScreen from './components/FormScreeningScreen';
import TestNormaScreen from './components/TestNormaScreen';
import PenggunaScreen from './components/PenggunaScreen';
import AkunSayaScreen from './components/AkunSayaScreen';
import LoginScreen from './components/LoginScreen';

import { 
  Users, 
  Mail, 
  Briefcase, 
  CheckSquare, 
  BookOpen, 
  ShieldCheck, 
  Settings, 
  LogOut, 
  Menu, 
  X, 
  Leaf,
  FilePlus,
  Compass,
  ArrowUpRight
} from 'lucide-react';

const DEFAULT_POSITIONS = [
  { id: '1', name: 'Frontend Developer', department: 'Teknologi', salaryBudget: 'Rp 10.000.000 - Rp 15.000.000', isActive: true, createdAt: new Date(Date.now() - 30 * 86400000).toISOString() },
  { id: '2', name: 'UI/UX Designer', department: 'Desain', salaryBudget: 'Rp 8.000.000 - Rp 12.000.000', isActive: true, createdAt: new Date(Date.now() - 25 * 86400000).toISOString() },
  { id: '3', name: 'Backend Engineer', department: 'Teknologi', salaryBudget: 'Rp 12.000.000 - Rp 18.000.000', isActive: true, createdAt: new Date(Date.now() - 20 * 86400000).toISOString() },
  { id: '4', name: 'QA Engineer', department: 'Teknologi', salaryBudget: 'Rp 9.000.000 - Rp 14.000.000', isActive: true, createdAt: new Date(Date.now() - 15 * 86400000).toISOString() },
  { id: '5', name: 'Data Analyst', department: 'Teknologi', salaryBudget: 'Rp 10.000.000 - Rp 15.000.000', isActive: true, createdAt: new Date(Date.now() - 10 * 86400000).toISOString() },
  { id: '6', name: 'Product Manager', department: 'Produk', salaryBudget: 'Rp 15.000.000 - Rp 25.000.000', isActive: true, createdAt: new Date(Date.now() - 5 * 86400000).toISOString() }
];

export default function App() {
  // Authentication State
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(() => {
    return localStorage.getItem('rekrutmen_is_logged_in') === 'true';
  });

  // Current session user details
  const [currentUser, setCurrentUser] = useState(() => {
    const saved = localStorage.getItem('rekrutmen_current_user');
    return saved ? JSON.parse(saved) : { name: 'Admin Infarm', email: 'admin@infarm.co.id', role: 'Administrator' };
  });

  // Navigation sidebar state
  const [activeMenu, setActiveMenu] = useState<string>(() => {
    return localStorage.getItem('rekrutmen_active_menu') || 'kandidat';
  });

  // Mobile sidebar open state
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Candidates state
  const [candidates, setCandidates] = useState<Candidate[]>(() => {
    const saved = localStorage.getItem('rekrutmen_candidates');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('Failed to parse candidates', e);
      }
    }
    return INITIAL_CANDIDATES;
  });

  // Message templates state
  const [templates, setTemplates] = useState<MessageTemplate[]>(() => {
    const saved = localStorage.getItem('rekrutmen_templates');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('Failed to parse templates', e);
      }
    }
    return INITIAL_TEMPLATES;
  });

  // Outbox / Draft message queue
  const [draftMessages, setDraftMessages] = useState<DraftMessage[]>(() => {
    const saved = localStorage.getItem('rekrutmen_draft_messages');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error(e);
      }
    }
    return [];
  });

  // Positions database state
  const [positions, setPositions] = useState<any[]>(() => {
    const saved = localStorage.getItem('rekrutmen_positions_list');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error(e);
      }
    }
    return DEFAULT_POSITIONS;
  });

  // Company identity & Branding settings
  const [branding, setBranding] = useState(() => {
    const savedCompany = localStorage.getItem('rekrutmen_branding_company_name') || 'Infarm Rekrutmen';
    const savedSubtitle = localStorage.getItem('rekrutmen_branding_subtitle') || 'Dashboard HRD';
    const savedColor = localStorage.getItem('rekrutmen_branding_logo_color') || '#00843b';
    return { companyName: savedCompany, subtitle: savedSubtitle, logoColor: savedColor };
  });

  // Selected candidate to focus and view details in 'kandidat' view
  const [focusCandidateId, setFocusCandidateId] = useState<string | null>(null);

  // Active Simulator Overlay state
  const [simulatedCandidate, setSimulatedCandidate] = useState<Candidate | null>(null);

  // Sync variables to localStorage
  useEffect(() => {
    localStorage.setItem('rekrutmen_candidates', JSON.stringify(candidates));
  }, [candidates]);

  useEffect(() => {
    localStorage.setItem('rekrutmen_templates', JSON.stringify(templates));
  }, [templates]);

  useEffect(() => {
    localStorage.setItem('rekrutmen_draft_messages', JSON.stringify(draftMessages));
  }, [draftMessages]);

  useEffect(() => {
    localStorage.setItem('rekrutmen_positions_list', JSON.stringify(positions));
  }, [positions]);

  useEffect(() => {
    localStorage.setItem('rekrutmen_is_logged_in', String(isLoggedIn));
  }, [isLoggedIn]);

  useEffect(() => {
    localStorage.setItem('rekrutmen_current_user', JSON.stringify(currentUser));
  }, [currentUser]);

  useEffect(() => {
    localStorage.setItem('rekrutmen_active_menu', activeMenu);
  }, [activeMenu]);

  const handleLogin = (user: { name: string; email: string; role: string }) => {
    setCurrentUser(user);
    setIsLoggedIn(true);
    setActiveMenu('kandidat');
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    setIsMobileSidebarOpen(false);
  };

  const handleUpdateCandidate = (updated: Candidate) => {
    setCandidates(prev => prev.map(c => c.id === updated.id ? updated : c));
    if (simulatedCandidate && simulatedCandidate.id === updated.id) {
      setSimulatedCandidate(updated);
    }
  };

  const handleAddCandidates = (newCands: Omit<Candidate, 'id' | 'appliedAt' | 'history'>[]) => {
    const processed: Candidate[] = newCands.map((c, index) => {
      const timestamp = new Date().toISOString();
      const id = `cand-${Date.now()}-${index}`;
      return {
        ...c,
        id,
        appliedAt: timestamp,
        history: [
          {
            stage: CandidateStage.LAMARAN_MASUK,
            updatedAt: timestamp,
            note: `Lamaran masuk secara otomatis via ${c.source}`,
            actor: 'System'
          }
        ]
      };
    });

    setCandidates(prev => [...processed, ...prev]);
  };

  // Action callback to save draft message
  const handleSaveDraftMessage = (draft: Omit<DraftMessage, 'id' | 'createdAt'>) => {
    const newDraft: DraftMessage = {
      ...draft,
      id: `draft-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      createdAt: new Date().toISOString()
    };
    setDraftMessages(prev => [...prev, newDraft]);
  };

  // Action callback to send specific draft
  const handleSendDraftMessage = (draftId: string) => {
    const draft = draftMessages.find(d => d.id === draftId);
    if (!draft) return;

    const candidate = candidates.find(c => c.id === draft.candidateId);
    if (candidate) {
      const actionNote = draft.type === 'Rejection'
        ? `Surat penolakan dikirim ke ${candidate.email}. Lamaran dinyatakan selesai.`
        : (draft.nextStage === CandidateStage.WA_FORM_SENT
          ? `Link form WhatsApp berhasil dikirim ke +${candidate.phone}`
          : `Link ujian kompetensi dikirim ke ${candidate.email}`);

      const historyEntry = {
        stage: draft.nextStage,
        updatedAt: new Date().toISOString(),
        note: actionNote,
        actor: 'HRD (Via Outbox)'
      };

      const updatedCandidate: Candidate = {
        ...candidate,
        stage: draft.nextStage,
        history: [...candidate.history, historyEntry]
      };

      // Set default interview details if advancing to interview offering stage
      if (draft.nextStage === CandidateStage.INTERVIEW_SCHEDULED && !updatedCandidate.interviewDetails) {
        updatedCandidate.interviewDetails = {
          date: new Date(Date.now() + 172800000).toISOString().split('T')[0] + 'T10:00:00',
          interviewer: 'HRD & Team Leader',
          notes: 'Wawancara Kompetensi Teknis dan Kecocokan Budaya.',
          status: 'Menunggu'
        };
      }

      handleUpdateCandidate(updatedCandidate);
    }

    setDraftMessages(prev => prev.filter(d => d.id !== draftId));
  };

  const handleDeleteDraftMessage = (draftId: string) => {
    setDraftMessages(prev => prev.filter(d => d.id !== draftId));
  };

  const handleSendAllDrafts = () => {
    let updatedCandidates = [...candidates];
    
    draftMessages.forEach(draft => {
      const candidateIdx = updatedCandidates.findIndex(c => c.id === draft.candidateId);
      if (candidateIdx !== -1) {
        const candidate = updatedCandidates[candidateIdx];
        const actionNote = draft.type === 'Rejection'
          ? `Surat penolakan dikirim ke ${candidate.email}. Lamaran dinyatakan selesai.`
          : (draft.nextStage === CandidateStage.WA_FORM_SENT
            ? `Link form WhatsApp berhasil dikirim ke +${candidate.phone}`
            : `Link ujian kompetensi dikirim ke ${candidate.email}`);

        const historyEntry = {
          stage: draft.nextStage,
          updatedAt: new Date().toISOString(),
          note: actionNote,
          actor: 'HRD (Bulk Outbox Send)'
        };

        const updatedCandidate: Candidate = {
          ...candidate,
          stage: draft.nextStage,
          history: [...candidate.history, historyEntry]
        };

        if (draft.nextStage === CandidateStage.INTERVIEW_SCHEDULED && !updatedCandidate.interviewDetails) {
          updatedCandidate.interviewDetails = {
            date: new Date(Date.now() + 172800000).toISOString().split('T')[0] + 'T10:00:00',
            interviewer: 'HRD & Team Leader',
            notes: 'Wawancara Kompetensi Teknis dan Kecocokan Budaya.',
            status: 'Menunggu'
          };
        }

        updatedCandidates[candidateIdx] = updatedCandidate;
      }
    });

    setCandidates(updatedCandidates);
    setDraftMessages([]);
  };

  const handleResetSimulation = () => {
    localStorage.removeItem('rekrutmen_candidates');
    localStorage.removeItem('rekrutmen_templates');
    localStorage.removeItem('rekrutmen_draft_messages');
    localStorage.removeItem('rekrutmen_positions_list');
    localStorage.removeItem('rekrutmen_branding_company_name');
    localStorage.removeItem('rekrutmen_branding_subtitle');
    localStorage.removeItem('rekrutmen_branding_logo_color');
    localStorage.removeItem('rekrutmen_dashboard_users');
    localStorage.removeItem('rekrutmen_wfo_text');
    localStorage.removeItem('rekrutmen_screening_general_questions');
    localStorage.removeItem('rekrutmen_test_questions');
    localStorage.removeItem('rekrutmen_naskah_list');
    localStorage.removeItem('rekrutmen_forms_list');
    localStorage.removeItem('rekrutmen_tests_list');
    localStorage.removeItem('rekrutmen_vacancy_mapping');
    
    setCandidates(INITIAL_CANDIDATES);
    setTemplates(INITIAL_TEMPLATES);
    setDraftMessages([]);
    setPositions(DEFAULT_POSITIONS);
    setBranding({ companyName: 'Infarm Rekrutmen', subtitle: 'Dashboard HRD', logoColor: '#00843b' });
    setSimulatedCandidate(null);
    setActiveMenu('kandidat');
  };

  // Navigates directly to Candidate pipeline detail view
  const handleNavigateToCandidate = (candidateId: string) => {
    setFocusCandidateId(candidateId);
    setActiveMenu('kandidat');
  };

  // Render Login state first if unauthorized
  if (!isLoggedIn) {
    return <LoginScreen onLoginSuccess={handleLogin} />;
  }

  // Sidebar navigation options
  const sidebarItems = [
    { id: 'kandidat', label: 'Kandidat', icon: Users },
    { id: 'progress_rekrutmen', label: 'Progress rekrutmen', icon: FilePlus },
    { id: 'surat_belum_terkirim', label: 'Surat belum terkirim', icon: Mail, badge: draftMessages.length },
    { id: 'lowongan', label: 'Lowongan', icon: Briefcase },
    { id: 'form_screening', label: 'Form screening', icon: CheckSquare },
    { id: 'test_norma', label: 'Test & norma', icon: BookOpen },
    { id: 'pengguna', label: 'Pengguna', icon: ShieldCheck },
    { id: 'akun_saya', label: 'Akun saya', icon: Settings },
  ];

  return (
    <div id="app-workspace" className="min-h-screen bg-[#F5FFEF] flex flex-col md:flex-row text-zinc-900 font-sans antialiased">
      
      {/* MOBILE HEADER BAR */}
      <div className="md:hidden bg-[#00843b] text-white p-4 flex items-center justify-between sticky top-0 z-40 shadow-md">
        <div className="flex items-center gap-2">
          <Leaf className="h-5 w-5 text-[#96D296]" />
          <span className="font-extrabold text-sm tracking-tight">{branding.companyName}</span>
        </div>
        <button
          onClick={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}
          className="p-1 text-white hover:bg-[#96D296] hover:text-[#00843b] rounded-lg transition-colors"
        >
          {isMobileSidebarOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* SIDEBAR NAVIGATION - PERSISTENT LEFT BAR */}
      <aside 
        style={{ backgroundColor: '#00843b' }}
        className={`fixed md:sticky top-0 left-0 bottom-0 z-40 w-64 text-white flex flex-col justify-between shrink-0 transition-transform duration-300 ease-in-out md:translate-x-0 ${
          isMobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } h-screen overflow-y-auto`}
      >
        <div className="p-6 space-y-6">
          {/* Brand header */}
          <div className="flex items-center gap-3 border-b border-[#96D296]/30 pb-5">
            <div 
              style={{ color: '#00843b' }}
              className="h-10 w-10 bg-white rounded-xl shadow-md flex items-center justify-center shrink-0"
            >
              <Leaf className="h-6 w-6" />
            </div>
            <div className="space-y-0.5 truncate">
              <h2 className="text-sm font-black tracking-tight leading-none text-white truncate">{branding.companyName}</h2>
              <span className="text-[10px] text-[#96D296] font-bold uppercase tracking-wider block">{branding.subtitle}</span>
            </div>
          </div>

          {/* Nav list */}
          <nav className="space-y-1">
            <span className="text-[9px] font-bold text-[#96D296]/80 uppercase tracking-widest block mb-2 px-3">MENU UTAMA</span>
            {sidebarItems.map(item => {
              const Icon = item.icon;
              const isActive = activeMenu === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setActiveMenu(item.id);
                    setIsMobileSidebarOpen(false);
                  }}
                  className={`w-full text-left px-3.5 py-2.5 rounded-lg text-xs font-bold flex items-center justify-between transition-all cursor-pointer ${
                    isActive 
                      ? 'bg-white text-[#00843b] shadow-sm' 
                      : 'text-white hover:bg-[#96D296] hover:text-[#00843b]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <Icon className={`h-4.5 w-4.5 ${isActive ? 'text-[#00843b]' : 'text-white'}`} />
                    <span className="truncate">{item.label}</span>
                  </div>
                  
                  {item.badge !== undefined && item.badge > 0 && (
                    <span className="bg-red-500 text-white font-black text-[9px] px-2 py-0.5 rounded-full shadow-2xs">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* User context footer */}
        <div className="p-4 border-t border-white/10 bg-[#00843b] space-y-3">
          <div className="flex items-center gap-2.5 bg-[#96D296]/20 p-2.5 rounded-lg border border-white/10">
            <div className="h-8 w-8 rounded-full bg-[#96D296] text-[#00843b] font-black flex items-center justify-center text-xs shrink-0">
              {currentUser.name.substring(0, 2).toUpperCase()}
            </div>
            <div className="space-y-0.5 truncate text-[10.5px]">
              <span className="font-bold text-white block truncate leading-none">{currentUser.name}</span>
              <span className="text-[#96D296] block truncate leading-none text-[9.5px]">{currentUser.email}</span>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="w-full py-2 bg-[#96D296] hover:bg-[#F5FFEF] text-[#00843b] hover:text-[#00843b] rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LogOut className="h-4.5 w-4.5" />
            Keluar (Logout)
          </button>
        </div>
      </aside>

      {/* MOBILE OVERLAY BACKGROUND */}
      {isMobileSidebarOpen && (
        <div 
          onClick={() => setIsMobileSidebarOpen(false)}
          className="fixed inset-0 bg-black/50 z-30 md:hidden"
        />
      )}

      {/* MAIN CANVAS WRAPPER - SCROLLABLE RIGHT CANVAS */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 md:p-8 overflow-y-auto space-y-6">
        
        {/* Dynamic content router based on active sidebar tab */}
        <div className="animate-fade-in">
          {activeMenu === 'kandidat' && (
            <HRDashboard 
              candidates={candidates}
              templates={templates}
              onUpdateCandidate={handleUpdateCandidate}
              onOpenAddModal={() => setActiveMenu('progress_rekrutmen')}
              onOpenSimulator={setSimulatedCandidate}
              onUpdateTemplates={setTemplates}
              onSaveDraftMessage={handleSaveDraftMessage}
            />
          )}

          {activeMenu === 'progress_rekrutmen' && (
            <ProgressRekrutmenScreen 
              candidates={candidates}
              positions={positions}
              onUpdateCandidate={handleUpdateCandidate}
              onAddCandidates={handleAddCandidates}
              onSaveDraftMessage={handleSaveDraftMessage}
            />
          )}

          {activeMenu === 'surat_belum_terkirim' && (
            <SuratBelumTerkirimScreen 
              draftMessages={draftMessages}
              templates={templates}
              onUpdateTemplates={setTemplates}
              onSendDraftMessage={handleSendDraftMessage}
              onDeleteDraftMessage={handleDeleteDraftMessage}
              onSendAllDrafts={handleSendAllDrafts}
            />
          )}

          {activeMenu === 'lowongan' && (
            <LowonganScreen 
              candidates={candidates}
              positions={positions}
              onAddPosition={(newPos) => {
                const added = {
                  ...newPos,
                  id: `pos-${Date.now()}`,
                  createdAt: new Date().toISOString()
                };
                setPositions(prev => [...prev, added]);
              }}
              onTogglePositionActive={(id) => {
                setPositions(prev => prev.map(p => p.id === id ? { ...p, isActive: !p.isActive } : p));
              }}
              onDeletePosition={(id) => {
                setPositions(prev => prev.filter(p => p.id !== id));
              }}
            />
          )}

          {activeMenu === 'form_screening' && (
            <FormScreeningScreen />
          )}

          {activeMenu === 'test_norma' && (
            <TestNormaScreen />
          )}

          {activeMenu === 'pengguna' && (
            <PenggunaScreen />
          )}

          {activeMenu === 'akun_saya' && (
            <AkunSayaScreen 
              onResetSimulation={handleResetSimulation}
              onBrandingChange={(newBrand) => {
                setBranding(newBrand);
              }}
            />
          )}
        </div>

      </main>

      {/* SIMULATORS */}
      {simulatedCandidate && (
        <CandidateSimulator 
          candidate={simulatedCandidate}
          onUpdateCandidate={handleUpdateCandidate}
          onClose={() => setSimulatedCandidate(null)}
        />
      )}

    </div>
  );
}
