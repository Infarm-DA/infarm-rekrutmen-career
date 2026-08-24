import React from 'react';
import { Candidate, CandidateStage } from '../types';
import { 
  FileText, 
  UserCheck, 
  MessageSquare, 
  ClipboardCheck, 
  Mail, 
  Award, 
  Briefcase, 
  XCircle, 
  ArrowRight,
  UserX,
  Smartphone
} from 'lucide-react';

interface PipelineFlowchartProps {
  candidates: Candidate[];
  activeFilter: string | null;
  onFilterChange: (stage: string | null) => void;
}

export default function PipelineFlowchart({ candidates, activeFilter, onFilterChange }: PipelineFlowchartProps) {
  // Count candidates in each stage
  const getCount = (stage: CandidateStage) => {
    return candidates.filter(c => c.stage === stage).length;
  };

  const getRejectedCount = () => candidates.filter(c => c.stage === CandidateStage.DITOLAK).length;
  const getWithdrawnCount = () => candidates.filter(c => c.stage === CandidateStage.MUNDUR).length;

  const flowStages = [
    {
      id: CandidateStage.LAMARAN_MASUK,
      label: 'Lamaran Masuk',
      sublabel: 'Email, Manual, Glints',
      count: getCount(CandidateStage.LAMARAN_MASUK),
      icon: FileText,
      color: 'border-blue-200 bg-blue-50/50 text-blue-700 hover:bg-blue-50 hover:border-blue-300',
      activeColor: 'border-blue-600 bg-blue-600 text-white',
    },
    {
      id: CandidateStage.SCREENING_CV,
      label: 'Screening CV',
      sublabel: 'HRD Meninjau CV',
      count: getCount(CandidateStage.SCREENING_CV),
      icon: UserCheck,
      color: 'border-amber-200 bg-amber-50/50 text-amber-800 hover:bg-amber-50 hover:border-amber-300',
      activeColor: 'border-amber-600 bg-amber-600 text-white',
    },
    {
      id: CandidateStage.WA_FORM_SENT,
      label: 'Form WhatsApp',
      sublabel: 'Kirim Tautan Komitmen',
      count: getCount(CandidateStage.WA_FORM_SENT),
      icon: Smartphone,
      color: 'border-emerald-200 bg-emerald-50/50 text-emerald-800 hover:bg-emerald-50 hover:border-emerald-300',
      activeColor: 'border-emerald-600 bg-emerald-600 text-white',
    },
    {
      id: CandidateStage.WA_FORM_SUBMITTED,
      label: 'Tinjau Form WA',
      sublabel: 'Review Jawaban Form',
      count: getCount(CandidateStage.WA_FORM_SUBMITTED),
      icon: MessageSquare,
      color: 'border-indigo-200 bg-indigo-50/50 text-indigo-800 hover:bg-indigo-50 hover:border-indigo-300',
      activeColor: 'border-indigo-600 bg-indigo-600 text-white',
    },
    {
      id: CandidateStage.EMAIL_TEST_SENT,
      label: 'Tes Email',
      sublabel: 'Kirim Tautan Tes',
      count: getCount(CandidateStage.EMAIL_TEST_SENT),
      icon: Mail,
      color: 'border-teal-200 bg-teal-50/50 text-teal-800 hover:bg-teal-50 hover:border-teal-300',
      activeColor: 'border-teal-600 bg-teal-600 text-white',
    },
    {
      id: CandidateStage.TEST_SUBMITTED,
      label: 'Tinjau Hasil Tes',
      sublabel: 'Penilaian Jawaban Tes',
      count: getCount(CandidateStage.TEST_SUBMITTED),
      icon: ClipboardCheck,
      color: 'border-violet-200 bg-violet-50/50 text-violet-800 hover:bg-violet-50 hover:border-violet-300',
      activeColor: 'border-violet-600 bg-violet-600 text-white',
    },
    {
      id: CandidateStage.INTERVIEW_SCHEDULED,
      label: 'Wawancara & Offer',
      sublabel: 'Jadwal, Nego & Kerja',
      count: candidates.filter(c => [
        CandidateStage.INTERVIEW_SCHEDULED,
        CandidateStage.INTERVIEW_COMPLETED,
        CandidateStage.OFFERING_SENT,
        CandidateStage.OFFERING_ACCEPTED
      ].includes(c.stage)).length,
      icon: Briefcase,
      color: 'border-sky-200 bg-sky-50/50 text-sky-800 hover:bg-sky-50 hover:border-sky-300',
      activeColor: 'border-sky-600 bg-sky-600 text-white',
    }
  ];

  return (
    <div id="pipeline-flowchart-container" className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-zinc-900">Alur Rekrutmen Interaktif</h2>
          <p className="text-sm text-zinc-500">Klik salah satu tahap untuk menyaring daftar kandidat di bawah.</p>
        </div>
        {activeFilter && (
          <button 
            id="clear-filter-btn"
            onClick={() => onFilterChange(null)}
            className="text-xs font-medium text-indigo-600 hover:text-indigo-800 bg-indigo-50 px-2.5 py-1.5 rounded-md transition-colors"
          >
            Tampilkan Semua ({candidates.length})
          </button>
        )}
      </div>

      {/* Main Flow Grid */}
      <div className="grid grid-cols-1 md:grid-cols-7 gap-2 items-stretch">
        {flowStages.map((stage, idx) => {
          const Icon = stage.icon;
          const isSelected = activeFilter === stage.id;
          return (
            <React.Fragment key={stage.id}>
              <button
                id={`flow-step-${stage.id}`}
                onClick={() => onFilterChange(isSelected ? null : stage.id)}
                className={`flex flex-col items-center justify-between p-3 rounded-lg border text-center transition-all cursor-pointer relative ${
                  isSelected ? stage.activeColor : stage.color
                }`}
              >
                <div className="flex flex-col items-center w-full">
                  <div className={`p-1.5 rounded-md mb-2 ${isSelected ? 'bg-white/20' : 'bg-white shadow-xs'}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="text-xs font-bold block leading-tight">{stage.label}</span>
                  <span className={`text-[10px] mt-0.5 block leading-tight ${isSelected ? 'text-white/80' : 'text-zinc-500'}`}>
                    {stage.sublabel}
                  </span>
                </div>
                <div className={`mt-3 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                  isSelected ? 'bg-white text-zinc-900' : 'bg-zinc-100 text-zinc-800'
                }`}>
                  {stage.count}
                </div>
                
                {/* Visual Arrow connector for desktop */}
                {idx < 6 && (
                  <div className="hidden md:flex absolute -right-2 top-1/2 -translate-y-1/2 z-10 text-zinc-300">
                    <ArrowRight className="h-4 w-4 bg-white rounded-full" />
                  </div>
                )}
              </button>
            </React.Fragment>
          );
        })}
      </div>

      {/* Rejection and Exit States */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1 border-t border-zinc-100">
        <button
          id={`flow-step-${CandidateStage.DITOLAK}`}
          onClick={() => onFilterChange(activeFilter === CandidateStage.DITOLAK ? null : CandidateStage.DITOLAK)}
          className={`flex items-center justify-between p-3 rounded-lg border text-left transition-all ${
            activeFilter === CandidateStage.DITOLAK
              ? 'border-red-600 bg-red-600 text-white'
              : 'border-red-100 bg-red-50/30 text-red-700 hover:bg-red-50 hover:border-red-200'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-md ${activeFilter === CandidateStage.DITOLAK ? 'bg-white/20' : 'bg-white'}`}>
              <XCircle className="h-5 w-5 text-red-600" />
            </div>
            <div>
              <span className="text-xs font-bold block">Tidak Lolos (Surat Penolakan)</span>
              <span className={`text-[10px] block ${activeFilter === CandidateStage.DITOLAK ? 'text-white/80' : 'text-zinc-500'}`}>
                Kandidat yang ditolak di tahap mana pun (CV, Form WA, atau Tes)
              </span>
            </div>
          </div>
          <div className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
            activeFilter === CandidateStage.DITOLAK ? 'bg-white text-zinc-900' : 'bg-red-100 text-red-800'
          }`}>
            {getRejectedCount()}
          </div>
        </button>

        <button
          id={`flow-step-${CandidateStage.MUNDUR}`}
          onClick={() => onFilterChange(activeFilter === CandidateStage.MUNDUR ? null : CandidateStage.MUNDUR)}
          className={`flex items-center justify-between p-3 rounded-lg border text-left transition-all ${
            activeFilter === CandidateStage.MUNDUR
              ? 'border-zinc-700 bg-zinc-700 text-white'
              : 'border-zinc-200 bg-zinc-50/50 text-zinc-700 hover:bg-zinc-100 hover:border-zinc-300'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-md ${activeFilter === CandidateStage.MUNDUR ? 'bg-white/20' : 'bg-white'}`}>
              <UserX className="h-5 w-5 text-zinc-600" />
            </div>
            <div>
              <span className="text-xs font-bold block">Mundur / Tidak Bersedia</span>
              <span className={`text-[10px] block ${activeFilter === CandidateStage.MUNDUR ? 'text-white/80' : 'text-zinc-500'}`}>
                Kandidat yang memilih "Tidak Bersedia" pada Formulir Komitmen WA
              </span>
            </div>
          </div>
          <div className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
            activeFilter === CandidateStage.MUNDUR ? 'bg-white text-zinc-900' : 'bg-zinc-100 text-zinc-800'
          }`}>
            {getWithdrawnCount()}
          </div>
        </button>
      </div>
    </div>
  );
}
