import React, { useState, useEffect } from 'react';
import { 
  X, 
  Send, 
  Check, 
  CheckCheck, 
  ArrowLeft, 
  Smartphone, 
  Mail, 
  Globe, 
  Sparkles, 
  FileText,
  AlertCircle,
  Briefcase,
  User,
  Info
} from 'lucide-react';
import { Candidate, CandidateStage } from '../types';
import { getQuestionsForPosition } from '../data/initialData';

interface CandidateSimulatorProps {
  candidate: Candidate;
  onUpdateCandidate: (updatedCandidate: Candidate) => void;
  onClose: () => void;
}

export default function CandidateSimulator({ candidate, onUpdateCandidate, onClose }: CandidateSimulatorProps) {
  // Simulator type determines if we are looking at WhatsApp (Stage 3) or Email (Stage 5)
  const [simulatorType, setSimulatorType] = useState<'whatsapp' | 'email'>('whatsapp');
  
  // View within simulator (inbox vs active form/test)
  const [activeView, setActiveView] = useState<'chat_or_mail' | 'form_filling' | 'test_taking' | 'submitted_success'>('chat_or_mail');

  // Load positions database from localStorage to populate dropdown
  const [positionsList, setPositionsList] = useState<{ id: string; name: string; jabatan?: string }[]>([]);

  // Form State (WhatsApp Form) - Editable personal details as requested!
  const [candName, setCandName] = useState('');
  const [candEmail, setCandEmail] = useState('');
  const [candPosition, setCandPosition] = useState('');
  const [candJabatan, setCandJabatan] = useState('Staff');

  const [isAgreed, setIsAgreed] = useState(true);
  const [joiningDate, setJoiningDate] = useState(new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0]);
  const [expectedSalary, setExpectedSalary] = useState('Rp 12.000.000');
  const [relocateSedia, setRelocateSedia] = useState('Ya');
  const [portfolioUrl, setPortfolioUrl] = useState('');

  // Loaded Screening Config from localStorage
  const [wfoText, setWfoText] = useState('');
  const [followUpQuestions, setFollowUpQuestions] = useState<string[]>([]);
  const [competencyQuestions, setCompetencyQuestions] = useState<string[]>([]);
  const [candidateForms, setCandidateForms] = useState<any[]>([]);

  // Answers maps
  const [followUpAnswers, setFollowUpAnswers] = useState<Record<string, string>>({});
  const [competencyAnswers, setCompetencyAnswers] = useState<Record<string, string>>({});
  const [formAnswers, setFormAnswers] = useState<Record<string, string>>({});

  // Test State (Email Test)
  const [testAnswers, setTestAnswers] = useState<Record<string, string>>({});
  const [customQuestions, setCustomQuestions] = useState<{ id: string; question: string; isCode?: boolean }[]>([]);

  // Load config on mount/candidate update
  useEffect(() => {
    setCandName(candidate.name);
    setCandEmail(candidate.email);
    setCandPosition(candidate.position);
    setCandJabatan(candidate.jabatan || 'Staff');

    // Load vacancy-specific configs using advanced mapping
    const savedMappings = localStorage.getItem('rekrutmen_vacancy_mapping');
    let mappingFound = false;

    if (savedMappings) {
      try {
        const mappings = JSON.parse(savedMappings);
        const mapping = mappings.find((m: any) => m.positionName === candidate.position);
        if (mapping) {
          // 1. Resolve Naskah
          const savedNaskah = localStorage.getItem('rekrutmen_naskah_list');
          let naskahList: any[] = [];
          if (savedNaskah) naskahList = JSON.parse(savedNaskah);
          const naskahObj = naskahList.find((n: any) => n.id === mapping.naskahId);
          setWfoText(naskahObj ? naskahObj.content : "Saya menyatakan bersedia bekerja penuh waktu secara Work From Office (WFO) di kantor Jakarta Selatan dan menyetujui jam kerja standar 09:00 - 18:00.");

          // 2. Resolve Forms
          const savedForms = localStorage.getItem('rekrutmen_forms_list');
          let formsList: any[] = [];
          if (savedForms) {
            try {
              formsList = JSON.parse(savedForms).map((f: any) => ({
                ...f,
                jenis: f.jenis || 'screening awal'
              }));
            } catch (e) {}
          }

          const compiledFollowUps: string[] = [];
          const compiledCompetencies: string[] = [];
          const resolvedForms: any[] = [];

          (mapping.formIds || []).forEach((formId: string) => {
            const form = formsList.find((f: any) => f.id === formId);
            if (form) {
              resolvedForms.push(form);
              (form.questions || []).forEach((q: any) => {
                if (q.type === 'lanjutan') compiledFollowUps.push(q.question);
                if (q.type === 'kompetensi') compiledCompetencies.push(q.question);
              });
            }
          });

          setCandidateForms(resolvedForms);
          setFollowUpQuestions(compiledFollowUps);
          setCompetencyQuestions(compiledCompetencies);

          // 3. Resolve Tests
          const savedTests = localStorage.getItem('rekrutmen_tests_list');
          let testsList: any[] = [];
          if (savedTests) testsList = JSON.parse(savedTests);

          const compiledTestQuestions: any[] = [];
          (mapping.testIds || []).forEach((testId: string) => {
            const test = testsList.find((t: any) => t.id === testId);
            if (test) {
              (test.questions || []).forEach((q: any) => {
                compiledTestQuestions.push({ id: q.id, question: q.question, isCode: q.isCode });
              });
            }
          });

          setCustomQuestions(compiledTestQuestions);
          mappingFound = true;
        }
      } catch (e) {
        console.error('Failed to load dynamic mapping config', e);
      }
    }

    if (!mappingFound) {
      // Fallback: Load WFO & Screening config specific to this candidate's position
      const savedScreenings = localStorage.getItem('rekrutmen_screening_by_position');
      let screeningConfigLoaded = false;
      if (savedScreenings) {
        try {
          const screeningMap = JSON.parse(savedScreenings);
          const config = screeningMap[candidate.position];
          if (config) {
            setWfoText(config.wfoText || "Saya menyatakan bersedia bekerja penuh waktu secara Work From Office (WFO) di kantor Jakarta Selatan dan menyetujui jam kerja standar 09:00 - 18:00.");
            setFollowUpQuestions(config.followUpQuestions || []);
            setCompetencyQuestions(config.competencyQuestions || []);
            screeningConfigLoaded = true;
          }
        } catch (e) {
          console.error('Failed to load position specific screening config', e);
        }
      }

      if (!screeningConfigLoaded) {
        // Fallback to global config or defaults
        const savedWfo = localStorage.getItem('rekrutmen_wfo_text');
        setWfoText(savedWfo || "Saya menyatakan bersedia bekerja penuh waktu secara Work From Office (WFO) di kantor Jakarta Selatan dan menyetujui jam kerja standar 09:00 - 18:00.");

        const savedFollowUp = localStorage.getItem('rekrutmen_screening_followup_questions');
        if (savedFollowUp) {
          try {
            setFollowUpQuestions(JSON.parse(savedFollowUp));
          } catch (e) {
            setFollowUpQuestions(["Kapan tanggal tercepat Anda bisa bergabung?", "Berapa ekspektasi gaji bulanan Anda?", "Apakah Anda bersedia ditempatkan di luar kota jika diperlukan?"]);
          }
        } else {
          setFollowUpQuestions(["Kapan tanggal tercepat Anda bisa bergabung?", "Berapa ekspektasi gaji bulanan Anda?", "Apakah Anda bersedia ditempatkan di luar kota jika diperlukan?"]);
        }

        const savedCompetency = localStorage.getItem('rekrutmen_screening_competency_questions');
        if (savedCompetency) {
          try {
            setCompetencyQuestions(JSON.parse(savedCompetency));
          } catch (e) {
            setCompetencyQuestions(["Tunjukkan atau jelaskan salah satu pencapaian terbesar Anda di bidang kompetensi ini.", "Bagaimana Anda memecahkan masalah teknis yang rumit dalam proyek terakhir Anda?"]);
          }
        } else {
          setCompetencyQuestions(["Tunjukkan atau jelaskan salah satu pencapaian terbesar Anda di bidang kompetensi ini.", "Bagaimana Anda memecahkan masalah teknis yang rumit dalam proyek terakhir Anda?"]);
        }
      }

      // Load Test questions from fallback
      const savedTestQuestions = localStorage.getItem('rekrutmen_test_questions');
      let testQuestionsLoaded = false;
      if (savedTestQuestions) {
        try {
          const parsed = JSON.parse(savedTestQuestions);
          if (parsed[candidate.position] && parsed[candidate.position].length > 0) {
            setCustomQuestions(parsed[candidate.position]);
            testQuestionsLoaded = true;
          }
        } catch (e) {
          console.error(e);
        }
      }
      if (!testQuestionsLoaded) {
        setCustomQuestions(getQuestionsForPosition(candidate.position));
      }
    }

    // Load available positions
    const savedPos = localStorage.getItem('rekrutmen_positions_list');
    if (savedPos) {
      try {
        setPositionsList(JSON.parse(savedPos));
      } catch (e) {
        setPositionsList([]);
      }
    }
  }, [candidate]);

  useEffect(() => {
    // Automatically switch simulation context depending on candidate stage
    if (candidate.stage === CandidateStage.EMAIL_TEST_SENT || candidate.stage === CandidateStage.TEST_SUBMITTED) {
      setSimulatorType('email');
    } else {
      setSimulatorType('whatsapp');
    }
    setActiveView('chat_or_mail');
  }, [candidate]);

  // Handle WA Form Submission
  const handleWaFormSubmit = (e: React.FormEvent, agreed: boolean) => {
    e.preventDefault();
    
    if (!agreed) {
      // Candidate withdraws (Mundur)
      const updatedCandidate: Candidate = {
        ...candidate,
        stage: CandidateStage.MUNDUR,
        screeningResponse: {
          agreementSigned: false,
          joiningDate: '-',
          expectedSalary: expectedSalary || 'N/A',
          relocateSedia: 'Tidak',
          questionsAnswers: [
            { question: 'Klausul WFO', answer: 'Menolak komitmen WFO. Kandidat memilih mundur.', type: 'lanjutan' }
          ],
          portfolioUrl: '',
          submittedAt: new Date().toISOString()
        },
        history: [
          ...candidate.history,
          {
            stage: CandidateStage.MUNDUR,
            updatedAt: new Date().toISOString(),
            note: 'Kandidat menolak kriteria komitmen awal di formulir WhatsApp (Memilih Mundur)',
            actor: 'Kandidat'
          }
        ]
      };
      onUpdateCandidate(updatedCandidate);
      setActiveView('submitted_success');
      return;
    }

    // Candidate submits WA Form successfully
    // Detect position / jabatan edits to alert HRD
    const isPosEdited = candPosition !== candidate.position;
    const isJabEdited = candJabatan !== (candidate.jabatan || 'Staff');
    const isAnyEdited = isPosEdited || isJabEdited;

    const origPos = candidate.originalPosition || candidate.position;
    const origJab = candidate.originalJabatan || (candidate.jabatan || 'Staff');

    // Combine all questions answers
    const qaList: { question: string; answer: string; type: 'lanjutan' | 'kompetensi' }[] = [];
    
    if (candidateForms && candidateForms.length > 0) {
      candidateForms.forEach(form => {
        (form.questions || []).forEach((q: any) => {
          qaList.push({
            question: q.question,
            answer: formAnswers[q.question] || (q.type === 'lanjutan' ? 'Siap bergabung sesuai kesepakatan.' : 'Sangat berpengalaman dalam bidang ini.'),
            type: q.type
          });
        });
      });
    } else {
      followUpQuestions.forEach((q, idx) => {
        qaList.push({
          question: q,
          answer: followUpAnswers[idx] || 'Siap bergabung sesuai kesepakatan.',
          type: 'lanjutan'
        });
      });

      competencyQuestions.forEach((q, idx) => {
        qaList.push({
          question: q,
          answer: competencyAnswers[idx] || 'Sangat berpengalaman dalam mengelola proyek ini dengan efisien.',
          type: 'kompetensi'
        });
      });
    }

    const updatedCandidate: Candidate = {
      ...candidate,
      name: candName || candidate.name,
      email: candEmail || candidate.email,
      position: candPosition || candidate.position,
      jabatan: candJabatan,
      stage: CandidateStage.WA_FORM_SUBMITTED,
      isPositionEditedByCandidate: isAnyEdited ? true : candidate.isPositionEditedByCandidate,
      originalPosition: isAnyEdited ? origPos : candidate.originalPosition,
      originalJabatan: isAnyEdited ? origJab : candidate.originalJabatan,
      screeningResponse: {
        agreementSigned: true,
        joiningDate,
        expectedSalary,
        relocateSedia,
        questionsAnswers: qaList,
        portfolioUrl,
        submittedAt: new Date().toISOString()
      },
      history: [
        ...candidate.history,
        {
          stage: CandidateStage.WA_FORM_SUBMITTED,
          updatedAt: new Date().toISOString(),
          note: isAnyEdited 
            ? `Kandidat menyelesaikan form pre-screening dan memperbarui Jabatan/Posisi (Semula: ${origPos} - ${origJab} menjadi ${candPosition} - ${candJabatan})`
            : `Kandidat mengisi dan mengajukan formulir pre-screening komitmen awal via WhatsApp.`,
          actor: 'Kandidat'
        }
      ]
    };

    onUpdateCandidate(updatedCandidate);
    setActiveView('submitted_success');
  };

  // Handle Email Test Submission
  const handleTestSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const updatedCandidate: Candidate = {
      ...candidate,
      stage: CandidateStage.TEST_SUBMITTED,
      testResponse: {
        startedAt: new Date(Date.now() - 3600000).toISOString(), // 1 hour ago
        submittedAt: new Date().toISOString(),
        answers: customQuestions.map(q => ({
          questionId: q.id,
          question: q.question,
          textAnswer: testAnswers[q.id] || 'Solusi pengerjaan tes selesai diimplementasikan secara optimal.'
        }))
      },
      history: [
        ...candidate.history,
        {
          stage: CandidateStage.TEST_SUBMITTED,
          updatedAt: new Date().toISOString(),
          note: 'Kandidat menyelesaikan dan mengirimkan hasil Ujian Teknis online',
          actor: 'Kandidat'
        }
      ]
    };
    onUpdateCandidate(updatedCandidate);
    setActiveView('submitted_success');
  };

  return (
    <div id="simulator-overlay" className="fixed inset-0 bg-zinc-900/70 flex items-center justify-center z-50 p-4 overflow-y-auto animate-fade-in">
      <div id="simulator-container" className="bg-zinc-100 rounded-2xl shadow-2xl w-full max-w-4xl overflow-hidden flex flex-col md:flex-row h-[88vh]">
        
        {/* Sidebar - Control info */}
        <div className="bg-zinc-900 text-white p-6 md:w-80 flex flex-col justify-between border-r border-zinc-800 shrink-0">
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold tracking-wider text-indigo-400 uppercase">Simulator Perspektif Kandidat</span>
              <button onClick={onClose} className="p-1 rounded-md hover:bg-zinc-800 text-zinc-400 hover:text-white md:hidden">
                <X className="h-4 w-4" />
              </button>
            </div>
            
            <div>
              <h3 className="text-lg font-bold leading-tight">{candidate.name}</h3>
              <p className="text-xs text-zinc-400 mt-1">{candidate.position} ({candidate.jabatan || 'Staff'})</p>
              <span className="inline-block mt-2 px-2.5 py-0.5 text-[10px] font-bold rounded-md bg-zinc-800 text-zinc-300">
                Tahap: {candidate.stage.replace(/_/g, ' ')}
              </span>
            </div>

            <div className="space-y-3 pt-4 border-t border-zinc-800">
              <p className="text-xs text-zinc-400 leading-relaxed">
                Gunakan simulator ini untuk menguji tanggapan kandidat. Kandidat dapat mengedit posisi atau jabatannya jika tidak sesuai di form WhatsApp.
              </p>
              <div className="text-xs font-semibold text-zinc-300">Pilih Tautan Simulator:</div>
              <div className="flex flex-col gap-2">
                <button
                  id="sim-wa-select"
                  onClick={() => {
                    setSimulatorType('whatsapp');
                    setActiveView('chat_or_mail');
                  }}
                  className={`px-3 py-2.5 rounded-lg text-left text-xs font-bold flex items-center gap-2.5 transition-all ${
                    simulatorType === 'whatsapp'
                      ? 'bg-[#00843b] text-white shadow'
                      : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                  }`}
                >
                  <Smartphone className="h-4 w-4" />
                  Simulasi WhatsApp (Form)
                </button>
                <button
                  id="sim-email-select"
                  onClick={() => {
                    setSimulatorType('email');
                    setActiveView('chat_or_mail');
                  }}
                  className={`px-3 py-2.5 rounded-lg text-left text-xs font-bold flex items-center gap-2.5 transition-all ${
                    simulatorType === 'email'
                      ? 'bg-blue-600 text-white shadow'
                      : 'bg-zinc-800 text-zinc-300 hover:bg-zinc-700'
                  }`}
                >
                  <Mail className="h-4 w-4" />
                  Simulasi Email (Tes)
                </button>
              </div>
            </div>
          </div>

          <div className="hidden md:block pt-6 border-t border-zinc-800">
            <button
              id="sim-close-btn"
              onClick={onClose}
              className="w-full py-2.5 bg-zinc-800 hover:bg-zinc-700 text-xs font-bold rounded-lg transition-colors text-zinc-300 hover:text-white cursor-pointer"
            >
              Kembali ke HRD Dashboard
            </button>
          </div>
        </div>

        {/* Main Content Area - Interactive Screen */}
        <div className="flex-1 bg-white flex flex-col h-full relative overflow-hidden">
          
          {/* SIMULATOR: WHATSAPP */}
          {simulatorType === 'whatsapp' && (
            <div id="whatsapp-simulator" className="flex flex-col h-full bg-[#efeae2]">
              
              {/* WhatsApp Header */}
              <div className="bg-[#075e54] text-white px-4 py-3 flex items-center justify-between shadow-md shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-[#128c7e] flex items-center justify-center font-bold text-sm border border-emerald-500 shadow-xs">
                    HR
                  </div>
                  <div>
                    <h4 className="text-sm font-bold">HRD Team - PT Infarm</h4>
                    <span className="text-[10px] text-emerald-100 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block animate-pulse"></span>
                      Online
                    </span>
                  </div>
                </div>
                <div className="text-xs text-emerald-100 hidden sm:block font-medium">WhatsApp Business</div>
              </div>

              {/* Chat View */}
              {activeView === 'chat_or_mail' && (
                <div className="flex-grow p-4 overflow-y-auto space-y-4 flex flex-col justify-end">
                  <div className="mx-auto bg-white/80 text-[10px] text-zinc-600 px-3 py-1 rounded-md shadow-xs uppercase tracking-wide font-medium">
                    Hari Ini
                  </div>

                  {/* Incoming Chat from HR */}
                  <div className="bg-white rounded-lg p-3.5 shadow-xs max-w-[85%] self-start relative text-zinc-800 border border-zinc-200">
                    <p className="text-xs whitespace-pre-wrap leading-relaxed">
                      Halo {candidate.name},
                      {"\n\n"}
                      Selamat! CV Anda untuk posisi <strong>{candidate.position} ({candidate.jabatan || 'Staff'})</strong> dinyatakan LOLOS screening awal oleh HRD.
                      {"\n\n"}
                      Sebelum melangkah ke tahap tes teknis, mohon isi dan setujui formulir komitmen awal & kecocokan posisi di tautan berikut:
                      {"\n"}
                      <span className="text-blue-600 underline cursor-pointer break-all font-semibold block mt-1">
                        https://rekrutmen.infarm.co.id/form-screening/{candidate.id}
                      </span>
                      {"\n"}
                      Mohon diselesaikan secepatnya. Terima kasih!
                    </p>
                    <span className="text-[9px] text-zinc-400 absolute right-2 bottom-1">09:00</span>
                  </div>

                  {/* Outgoing Reply Status */}
                  {candidate.stage !== CandidateStage.WA_FORM_SENT ? (
                    <div className="bg-[#d9fdd3] rounded-lg p-3.5 shadow-xs max-w-[80%] self-end relative text-zinc-800 border border-emerald-100">
                      <p className="text-xs">
                        {candidate.stage === CandidateStage.MUNDUR ? (
                          <span>Saya telah meninjau formulir komitmen awal dan menyatakan <strong>TIDAK BERSEDIA</strong> melanjutkan proses rekrutmen ini. Terima kasih.</span>
                        ) : (
                          <span>Halo HRD, terima kasih! Saya telah mengisi dan mengirimkan formulir komitmen awal rekrutmen saya.</span>
                        )}
                      </p>
                      <span className="text-[9px] text-zinc-500 absolute right-6 bottom-1">09:15</span>
                      <span className="absolute right-2 bottom-1 text-sky-500">
                        <CheckCheck className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  ) : null}

                  {/* Prompt to fill if waiting */}
                  {candidate.stage === CandidateStage.WA_FORM_SENT && (
                    <div className="bg-amber-50 border border-amber-200 p-3.5 rounded-lg text-amber-900 text-xs flex items-start gap-2">
                      <AlertCircle className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
                      <div>
                        <strong>Form Siap Diisi:</strong> Klik tombol di bawah untuk membuka form simulator dan mengisi formulir screening digital kandidat.
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Input WhatsApp simulation bar */}
              {activeView === 'chat_or_mail' && (
                <div className="bg-[#f0f0f0] p-3 border-t border-zinc-200 flex items-center gap-3 shrink-0">
                  {candidate.stage === CandidateStage.WA_FORM_SENT ? (
                    <button
                      id="wa-open-form-btn"
                      onClick={() => setActiveView('form_filling')}
                      className="w-full py-2.5 bg-[#00843b] hover:bg-[#006b2f] text-white font-black text-xs rounded-lg shadow transition-all flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Globe className="h-4 w-4" />
                      Buka Tautan Formulir Screening (Form Simulasi)
                    </button>
                  ) : (
                    <div className="text-center w-full text-xs text-zinc-500 italic py-1 bg-white/60 rounded-md">
                      Tahap WhatsApp Screening Selesai. Status: {candidate.stage === CandidateStage.MUNDUR ? 'Mengundurkan Diri' : 'Telah Mengirim Tanggapan'}
                    </div>
                  )}
                </div>
              )}

              {/* ACTIVE VIEW: WA FORM FILLING */}
              {activeView === 'form_filling' && (
                <div className="flex-grow bg-zinc-50 flex flex-col h-full overflow-hidden">
                  {/* Custom Portal header */}
                  <div className="bg-white border-b border-zinc-200 px-5 py-3 flex items-center justify-between shrink-0">
                    <button 
                      onClick={() => setActiveView('chat_or_mail')}
                      className="text-zinc-600 hover:text-zinc-900 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      Kembali ke WhatsApp
                    </button>
                    <div className="flex items-center gap-1 text-emerald-700 font-extrabold text-xs uppercase tracking-wider">
                      <Sparkles className="h-4 w-4" />
                      PORTAL REKRUTMEN PT INFARM
                    </div>
                  </div>

                  {/* Form fields */}
                  <div className="flex-1 overflow-y-auto p-5 space-y-5">
                    <div className="bg-emerald-700 text-white p-5 rounded-xl">
                      <h3 className="text-sm font-black">Formulir Screening Awal & Komitmen Pelamar</h3>
                      <p className="text-[11px] text-emerald-100 mt-1 leading-normal">
                        Yth. kandidat, silakan isi data kesesuaian posisi Anda di bawah ini dengan jujur untuk melanjutkan seleksi.
                      </p>
                    </div>

                    <form onSubmit={(e) => handleWaFormSubmit(e, isAgreed)} className="space-y-4">
                      
                      {/* Section A: Edit Personal Data & Position */}
                      <div className="bg-white p-4 rounded-xl border border-zinc-200 shadow-2xs space-y-3">
                        <div className="flex items-center gap-1.5 border-b border-zinc-100 pb-1.5">
                          <User className="h-4 w-4 text-emerald-600" />
                          <h4 className="text-xs font-black text-zinc-800 uppercase tracking-wider">1. Profil & Posisi (Dapat Disunting Jika Keliru)</h4>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          <div className="space-y-1">
                            <label className="text-[10px] font-bold text-zinc-500 uppercase">Nama Lengkap</label>
                            <input
                              type="text"
                              required
                              value={candName}
                              onChange={(e) => setCandName(e.target.value)}
                              className="w-full text-xs p-2 border border-zinc-200 rounded-md focus:border-emerald-500 focus:outline-none"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] font-bold text-zinc-500 uppercase">Alamat Email</label>
                            <input
                              type="email"
                              required
                              value={candEmail}
                              onChange={(e) => setCandEmail(e.target.value)}
                              className="w-full text-xs p-2 border border-zinc-200 rounded-md focus:border-emerald-500 focus:outline-none"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          <div className="space-y-1">
                            <label className="text-[10px] font-bold text-zinc-500 uppercase">Posisi Pekerjaan</label>
                            <select
                              value={candPosition}
                              onChange={(e) => setCandPosition(e.target.value)}
                              className="w-full text-xs p-2 border border-zinc-200 rounded-md bg-white focus:border-emerald-500 focus:outline-none"
                            >
                              {positionsList.map(pos => (
                                <option key={pos.id} value={pos.name}>{pos.name}</option>
                              ))}
                              {/* Fallback in case list is empty */}
                              {!positionsList.find(p => p.name === candPosition) && (
                                <option value={candPosition}>{candPosition}</option>
                              )}
                              <option value="Frontend Developer">Frontend Developer</option>
                              <option value="UI/UX Designer">UI/UX Designer</option>
                              <option value="Backend Engineer">Backend Engineer</option>
                              <option value="QA Engineer">QA Engineer</option>
                              <option value="Data Analyst">Data Analyst</option>
                              <option value="Product Manager">Product Manager</option>
                            </select>
                          </div>

                          <div className="space-y-1">
                            <label className="text-[10px] font-bold text-zinc-500 uppercase">Jabatan / Tingkatan</label>
                            <select
                              value={candJabatan}
                              onChange={(e) => setCandJabatan(e.target.value)}
                              className="w-full text-xs p-2 border border-zinc-200 rounded-md bg-white focus:border-emerald-500 focus:outline-none"
                            >
                              <option value="Staff">Staff / Junior</option>
                              <option value="Senior">Senior Specialist</option>
                              <option value="Lead">Team Lead</option>
                              <option value="Manager">Manager</option>
                              <option value="Intern">Internship</option>
                            </select>
                          </div>
                        </div>
                      </div>

                      {/* Section B: Naskah Perjanjian / Komitmen */}
                      <div className="bg-white p-4 rounded-xl border border-zinc-200 shadow-2xs space-y-3">
                        <h4 className="text-xs font-black text-zinc-800 uppercase tracking-wider border-b border-zinc-100 pb-1.5">2. Komitmen Bersedia & Klausul Kerja</h4>
                        
                        <label className="flex items-start gap-3 p-3 bg-zinc-50 rounded-lg hover:bg-zinc-100 cursor-pointer transition-colors border border-zinc-200">
                          <input
                            type="checkbox"
                            checked={isAgreed}
                            onChange={(e) => setIsAgreed(e.target.checked)}
                            className="mt-0.5 rounded text-emerald-600 focus:ring-emerald-500 h-4 w-4 border-zinc-300 cursor-pointer"
                          />
                          <div className="text-xs text-zinc-700">
                            <p className="font-bold text-zinc-900">Saya Menyetujui Persetujuan Berikut:</p>
                            <p className="mt-1 leading-relaxed italic text-zinc-600">
                              "{wfoText}"
                            </p>
                          </div>
                        </label>
                      </div>

                      {/* Section C: Pertanyaan Lanjutan */}
                      <div className="bg-white p-4 rounded-xl border border-zinc-200 shadow-2xs space-y-3">
                        <h4 className="text-xs font-black text-zinc-800 uppercase tracking-wider border-b border-zinc-100 pb-1.5">3. Pertanyaan Lanjutan Kesesuaian</h4>
                        
                        {/* Standard parameters inside candidate object */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs mb-3">
                          <div className="space-y-1">
                            <label className="text-[10px] font-bold text-zinc-500 uppercase">Tanggal Siap Bergabung</label>
                            <input
                              type="date"
                              required
                              value={joiningDate}
                              onChange={(e) => setJoiningDate(e.target.value)}
                              className="w-full text-xs p-2 border border-zinc-200 rounded-md focus:border-emerald-500 focus:outline-none"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] font-bold text-zinc-500 uppercase">Ekspektasi Gaji Bulanan</label>
                            <input
                              type="text"
                              required
                              placeholder="Rp 12.000.000"
                              value={expectedSalary}
                              onChange={(e) => setExpectedSalary(e.target.value)}
                              className="w-full text-xs p-2 border border-zinc-200 rounded-md focus:border-emerald-500 focus:outline-none"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] font-bold text-zinc-500 uppercase">Kesediaan Dinas Luar Kota</label>
                            <select
                              value={relocateSedia}
                              onChange={(e) => setRelocateSedia(e.target.value)}
                              className="w-full text-xs p-2 border border-zinc-200 rounded-md bg-white focus:border-emerald-500 focus:outline-none"
                            >
                              <option value="Ya">Ya, bersedia</option>
                              <option value="Tidak">Tidak bersedia</option>
                            </select>
                          </div>
                        </div>
                      </div>

                      {/* Section C: Formulir Kustom Berdasarkan Pemetaan */}
                      {candidateForms.length > 0 ? (
                        candidateForms.map((form, formIdx) => (
                          <div key={form.id} className="bg-white p-5 rounded-xl border border-zinc-200 shadow-2xs space-y-4">
                            <div className="flex items-center justify-between border-b border-zinc-100 pb-2">
                              <h4 className="text-xs font-black text-zinc-800 uppercase tracking-wider flex items-center gap-1.5">
                                <FileText className="h-4 w-4 text-emerald-600 shrink-0" />
                                {formIdx + 3}. {form.title}
                              </h4>
                              <span className="text-[9px] bg-emerald-50 border border-emerald-150 text-[#00843b] font-bold uppercase px-2 py-0.5 rounded-sm">
                                {form.jenis || 'screening awal'}
                              </span>
                            </div>

                            <div className="space-y-3.5">
                              {(form.questions || []).map((q: any) => (
                                <div key={q.id} className="space-y-1.5 text-xs">
                                  <label className="font-semibold text-zinc-800 block leading-relaxed">{q.question}</label>
                                  {q.type === 'lanjutan' ? (
                                    <input
                                      type="text"
                                      required
                                      placeholder="Ketik tanggapan Anda..."
                                      value={formAnswers[q.question] || ''}
                                      onChange={(e) => setFormAnswers({ ...formAnswers, [q.question]: e.target.value })}
                                      className="w-full text-xs p-2.5 border border-zinc-200 rounded-md focus:border-emerald-500 focus:outline-none"
                                    />
                                  ) : (
                                    <textarea
                                      required
                                      rows={3}
                                      placeholder="Jelaskan jawaban detail atau pembuktian kompetensi Anda..."
                                      value={formAnswers[q.question] || ''}
                                      onChange={(e) => setFormAnswers({ ...formAnswers, [q.question]: e.target.value })}
                                      className="w-full text-xs p-3 border border-zinc-200 rounded-md focus:border-emerald-500 focus:outline-none"
                                    />
                                  )}
                                </div>
                              ))}

                              {form.questions.length === 0 && (
                                <p className="text-xs text-zinc-400 italic">Belum ada pertanyaan di formulir ini.</p>
                              )}
                            </div>
                          </div>
                        ))
                      ) : (
                        <>
                          {/* Extra dynamic follow-up questions from HRD config */}
                          {followUpQuestions.length > 0 && (
                            <div className="bg-white p-4 rounded-xl border border-zinc-200 shadow-2xs space-y-3">
                              <h4 className="text-xs font-black text-zinc-800 uppercase tracking-wider border-b border-zinc-100 pb-1.5">3. Pertanyaan Lanjutan Kesesuaian</h4>
                              {followUpQuestions.map((q, idx) => (
                                <div key={idx} className="space-y-1.5 text-xs">
                                  <label className="font-semibold text-zinc-800 block leading-snug">{q}</label>
                                  <input
                                    type="text"
                                    required
                                    placeholder="Ketik tanggapan Anda..."
                                    value={followUpAnswers[idx] || ''}
                                    onChange={(e) => setFollowUpAnswers({ ...followUpAnswers, [idx]: e.target.value })}
                                    className="w-full text-xs p-2.5 border border-zinc-200 rounded-md focus:border-emerald-500 focus:outline-none"
                                  />
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Section D: Penilaian Kompetensi */}
                          {competencyQuestions.length > 0 && (
                            <div className="bg-white p-4 rounded-xl border border-zinc-200 shadow-2xs space-y-3">
                              <h4 className="text-xs font-black text-zinc-800 uppercase tracking-wider border-b border-zinc-100 pb-1.5">4. Form Pembuktian Kompetensi</h4>
                              {competencyQuestions.map((q, idx) => (
                                <div key={idx} className="space-y-1.5 text-xs">
                                  <label className="font-semibold text-zinc-800 block leading-relaxed">{q}</label>
                                  <textarea
                                    required
                                    rows={3}
                                    placeholder="Jelaskan jawaban teknis secara detail untuk membuktikan kompetensi Anda..."
                                    value={competencyAnswers[idx] || ''}
                                    onChange={(e) => setCompetencyAnswers({ ...competencyAnswers, [idx]: e.target.value })}
                                    className="w-full text-xs p-3 border border-zinc-200 rounded-md focus:border-emerald-500 focus:outline-none"
                                  />
                                </div>
                              ))}
                            </div>
                          )}
                        </>
                      )}

                      <div className="bg-white p-4 rounded-xl border border-zinc-200 shadow-2xs space-y-3">
                        <h4 className="text-xs font-black text-zinc-800 uppercase tracking-wider border-b border-zinc-100 pb-1.5">Tautan Tambahan (Opsional)</h4>
                        <div className="space-y-1 text-xs">
                          <label className="text-[10px] font-bold text-zinc-500 uppercase">Tautan / Link Portofolio Hasil Karya</label>
                          <input
                            type="url"
                            placeholder="https://github.com/... atau https://behance.net/..."
                            value={portfolioUrl}
                            onChange={(e) => setPortfolioUrl(e.target.value)}
                            className="w-full text-xs p-2 border border-zinc-200 rounded-md focus:border-emerald-500 focus:outline-none"
                          />
                        </div>
                      </div>

                      {/* Submit actions */}
                      <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-zinc-200">
                        <button
                          id="form-wa-refuse-btn"
                          type="button"
                          onClick={(e) => handleWaFormSubmit(e, false)}
                          className="flex-1 py-3 text-xs font-bold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors cursor-pointer"
                        >
                          Saya Tidak Bersedia (Mundur dari Proses Seleksi)
                        </button>
                        
                        <button
                          id="form-wa-accept-btn"
                          type="submit"
                          className="flex-1 py-3 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors shadow-md cursor-pointer"
                        >
                          Setuju & Kirim Semua Tanggapan Screening
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* SIMULATOR: EMAIL */}
          {simulatorType === 'email' && (
            <div id="email-simulator" className="flex flex-col h-full bg-zinc-50">
              
              {/* Mail client toolbar */}
              <div className="bg-zinc-800 text-white px-4 py-3 flex items-center justify-between shadow-xs shrink-0">
                <div className="flex items-center gap-2">
                  <div className="p-1 bg-zinc-700 rounded-md">
                    <Mail className="h-4 w-4" />
                  </div>
                  <span className="text-xs font-bold font-mono">MailBox Client - Kandidat Inbox</span>
                </div>
                <div className="text-xs text-zinc-400">{candidate.email}</div>
              </div>

              {/* Email Content */}
              {activeView === 'chat_or_mail' && (
                <div className="flex-1 flex flex-col overflow-hidden">
                  
                  {/* Subject Header */}
                  <div className="bg-white p-5 border-b border-zinc-200 shrink-0">
                    <h3 className="text-base font-bold text-zinc-900">
                      Undangan Tes Teknis Online - {candidate.position} - PT Infarm Rekrutmen
                    </h3>
                    <div className="flex justify-between items-center mt-3 text-xs text-zinc-500">
                      <div>
                        Dari: <strong>hrd@infarm.co.id</strong>
                      </div>
                      <div>Hari ini, 09:30</div>
                    </div>
                  </div>

                  {/* Body Content */}
                  <div className="flex-1 p-6 overflow-y-auto bg-white">
                    <div className="max-w-xl mx-auto space-y-4 text-xs text-zinc-700 leading-relaxed">
                      <p>Yth. <strong>{candidate.name}</strong>,</p>
                      
                      <p>
                        Terima kasih telah mengisi formulir komitmen awal rekrutmen kami untuk posisi <strong>{candidate.position}</strong>. Tanggapan screening Anda telah diverifikasi oleh tim HRD dan dinyatakan lolos untuk mengikuti Ujian Kompetensi Teknis Mandiri.
                      </p>

                      <div className="bg-indigo-50 border border-indigo-100 p-4 rounded-xl my-4 text-zinc-800 space-y-2">
                        <h4 className="font-bold text-indigo-900">Detail Tes Teknis Online:</h4>
                        <ul className="list-disc list-inside space-y-1 text-[11px]">
                          <li>Durasi Pengerjaan: Maksimal 3 Hari</li>
                          <li>Tingkat Kesulitan: Terstandarisasi</li>
                          <li>Tautan Ujian: Bersifat Privat & Unik</li>
                        </ul>
                      </div>

                      <p>Silakan klik tombol di bawah untuk mulai pengerjaan ujian online.</p>

                      {candidate.stage === CandidateStage.EMAIL_TEST_SENT ? (
                        <div className="py-4 text-center">
                          <button
                            id="email-start-test-btn"
                            onClick={() => setActiveView('test_taking')}
                            className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg shadow-md transition-all inline-flex items-center gap-2 text-xs cursor-pointer"
                          >
                            <FileText className="h-4 w-4" />
                            Mulai Kerjakan Tes Teknis
                          </button>
                        </div>
                      ) : (
                        <div className="bg-zinc-100 p-3 rounded-lg text-center font-bold text-zinc-500 italic">
                          Hasil Tes Telah Dikirim & Sedang Ditinjau HRD.
                        </div>
                      )}

                      <p className="pt-4 border-t border-zinc-100">
                        Selamat berjuang, semoga sukses!<br />
                        <strong>PT Infarm HR Staffing</strong>
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* ACTIVE VIEW: TEST TAKING */}
              {activeView === 'test_taking' && (
                <div className="flex-grow bg-[#1e1e1e] text-zinc-100 flex flex-col h-full overflow-hidden">
                  {/* Codepen / Hackerrank layout header */}
                  <div className="bg-[#2d2d2d] border-b border-[#3d3d3d] px-6 py-4 flex items-center justify-between shrink-0">
                    <div>
                      <h4 className="text-xs font-bold text-zinc-400">TES TEKNIS KOMPETENSI</h4>
                      <h3 className="text-sm font-bold text-white">{candidate.position} Assessment</h3>
                    </div>
                    <div className="text-xs font-mono bg-blue-900/30 text-blue-400 px-3 py-1.5 rounded-md border border-blue-900/40">
                      Sisa Waktu: 02 Jam 59 Menit
                    </div>
                  </div>

                  {/* Test Form */}
                  <div className="flex-1 overflow-y-auto p-6 space-y-6">
                    <form onSubmit={handleTestSubmit} className="space-y-6 max-w-2xl mx-auto">
                      
                      {customQuestions.map((q, index) => (
                        <div key={q.id} className="bg-[#252526] p-5 rounded-lg border border-[#3e3e3f] space-y-3">
                          <div className="flex items-center gap-2 text-xs text-zinc-400 font-bold font-mono">
                            <span className="bg-[#3e3e3f] px-2 py-0.5 rounded-sm text-zinc-300">Soal {index + 1}</span>
                            {q.isCode ? 'Code Implementation' : 'Conceptual Question'}
                          </div>
                          
                          <p className="text-xs font-semibold leading-relaxed text-zinc-100">{q.question}</p>
                          
                          {q.isCode ? (
                            <div className="space-y-1">
                              <span className="text-[10px] font-mono text-zinc-500">Workspace Editor (Tulis Kode di Sini)</span>
                              <textarea
                                required
                                rows={6}
                                placeholder={`// Tulis jawaban kode Anda di sini...\nfunction solveChallenge() {\n  \n}`}
                                value={testAnswers[q.id] || ''}
                                onChange={(e) => setTestAnswers({ ...testAnswers, [q.id]: e.target.value })}
                                className="w-full text-xs font-mono p-4 bg-[#1e1e1e] border border-[#3e3e3f] rounded-lg text-emerald-400 focus:outline-none focus:border-blue-500 leading-relaxed"
                              />
                            </div>
                          ) : (
                            <div className="space-y-1">
                              <span className="text-[10px] font-mono text-zinc-500">Jawaban Tulis Tangan</span>
                              <textarea
                                required
                                rows={4}
                                placeholder="Tuliskan analisis atau jawaban teoretis Anda dengan lengkap..."
                                value={testAnswers[q.id] || ''}
                                onChange={(e) => setTestAnswers({ ...testAnswers, [q.id]: e.target.value })}
                                className="w-full text-xs p-3.5 bg-[#1e1e1e] border border-[#3e3e3f] rounded-lg text-zinc-200 focus:outline-none focus:border-blue-500"
                              />
                            </div>
                          )}
                        </div>
                      ))}

                      {/* Submit Actions */}
                      <div className="pt-4 flex justify-end gap-3 border-t border-[#3e3e3f]">
                        <button
                          id="cancel-test-btn"
                          type="button"
                          onClick={() => setActiveView('chat_or_mail')}
                          className="px-4 py-2.5 text-xs font-semibold text-zinc-400 hover:text-white bg-transparent hover:bg-zinc-800 rounded-md transition-colors cursor-pointer"
                        >
                          Batal
                        </button>
                        <button
                          id="submit-test-btn"
                          type="submit"
                          className="px-5 py-2.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-md shadow-md transition-all cursor-pointer"
                        >
                          Kirim Jawaban Tes Teknis
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ACTIVE VIEW: SUBMITTED SUCCESS */}
          {activeView === 'submitted_success' && (
            <div id="simulation-success-view" className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-zinc-50 animate-fade-in">
              <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center mb-4 text-emerald-600 shadow-md">
                <Check className="h-8 w-8 stroke-[3]" />
              </div>
              <h3 className="text-lg font-bold text-zinc-900">Jawaban Berhasil Dikirim!</h3>
              <p className="text-xs text-zinc-600 mt-2 max-w-sm leading-relaxed">
                Terima kasih, simulasi kandidat {candidate.name} memberikan respons telah selesai. Data status dan riwayat di dashboard HRD kini telah diperbarui.
              </p>

              <div className="mt-6 flex flex-col sm:flex-row gap-3">
                <button
                  id="success-back-inbox-btn"
                  onClick={() => {
                    setActiveView('chat_or_mail');
                  }}
                  className="px-4 py-2 text-xs font-semibold text-zinc-700 bg-white hover:bg-zinc-50 border border-zinc-200 rounded-lg shadow-2xs cursor-pointer"
                >
                  Lihat Beranda Simulasi
                </button>
                <button
                  id="success-back-hr-btn"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-bold text-white bg-[#00843b] hover:bg-[#006b2f] rounded-lg shadow-md cursor-pointer"
                >
                  Tutup & Kembali ke HRD Dashboard
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
