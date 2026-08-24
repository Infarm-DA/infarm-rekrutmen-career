import React, { useState, useEffect } from 'react';
import { 
  GraduationCap, 
  Save, 
  Plus, 
  Trash2, 
  BookOpen, 
  CheckCircle,
  FileCode,
  FileText,
  Activity,
  Award,
  Sparkles
} from 'lucide-react';
import { MOCK_TEST_QUESTIONS } from '../data/initialData';

interface TestNormaScreenProps {
  onSaved?: () => void;
}

export default function TestNormaScreen({ onSaved }: TestNormaScreenProps) {
  const [positions, setPositions] = useState<string[]>([]);
  const [selectedPosition, setSelectedPosition] = useState('');
  const [questions, setQuestions] = useState<{ id: string; question: string; isCode?: boolean }[]>([]);
  
  // New Question form
  const [newQuestionText, setNewQuestionText] = useState('');
  const [newQuestionIsCode, setNewQuestionIsCode] = useState(false);

  // General parameters
  const [passingScore, setPassingScore] = useState(75);
  const [durationHours, setDurationHours] = useState(3);
  const [normDetails, setNormDetails] = useState('Standard exam for testing analytical skill and logical formatting.');

  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    // Read positions from localStorage or default
    const savedPos = localStorage.getItem('rekrutmen_positions_list');
    let posList = [];
    if (savedPos) {
      try { posList = JSON.parse(savedPos).map((p: any) => p.name); } catch (e) { }
    }
    
    if (posList.length === 0) {
      posList = Object.keys(MOCK_TEST_QUESTIONS);
    }
    setPositions(posList);
    setSelectedPosition(posList[0] || 'Frontend Developer');

    // Read norm parameters
    const savedScore = localStorage.getItem('rekrutmen_norm_passing_score');
    if (savedScore) setPassingScore(Number(savedScore));
    
    const savedDuration = localStorage.getItem('rekrutmen_norm_duration');
    if (savedDuration) setDurationHours(Number(savedDuration));

    const savedDetails = localStorage.getItem('rekrutmen_norm_details');
    if (savedDetails) setNormDetails(savedDetails);
  }, []);

  // Update questions list when position selection changes
  useEffect(() => {
    if (!selectedPosition) return;

    const savedQuestions = localStorage.getItem('rekrutmen_test_questions');
    let qMap: Record<string, any[]> = {};
    if (savedQuestions) {
      try { qMap = JSON.parse(savedQuestions); } catch (e) { }
    }

    const posQuestions = qMap[selectedPosition] || MOCK_TEST_QUESTIONS[selectedPosition] || [];
    setQuestions(posQuestions);
  }, [selectedPosition]);

  const handleSaveQuestions = () => {
    const savedQuestions = localStorage.getItem('rekrutmen_test_questions');
    let qMap: Record<string, any[]> = {};
    if (savedQuestions) {
      try { qMap = JSON.parse(savedQuestions); } catch (e) { }
    }

    qMap[selectedPosition] = questions;
    localStorage.setItem('rekrutmen_test_questions', JSON.stringify(qMap));

    // Save norm params too
    localStorage.setItem('rekrutmen_norm_passing_score', String(passingScore));
    localStorage.setItem('rekrutmen_norm_duration', String(durationHours));
    localStorage.setItem('rekrutmen_norm_details', normDetails);

    setSuccessMsg(`Konfigurasi tes & norma untuk "${selectedPosition}" berhasil disimpan!`);
    setTimeout(() => setSuccessMsg(null), 4000);
    if (onSaved) onSaved();
  };

  const handleAddQuestion = () => {
    if (!newQuestionText) return;
    const newQ = {
      id: `q-custom-${Date.now()}`,
      question: newQuestionText,
      isCode: newQuestionIsCode
    };
    setQuestions([...questions, newQ]);
    setNewQuestionText('');
    setNewQuestionIsCode(false);
  };

  const handleDeleteQuestion = (id: string) => {
    if (!window.confirm('Hapus soal kompetensi ini?')) return;
    const updated = questions.filter(q => q.id !== id);
    setQuestions(updated);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-zinc-900 tracking-tight flex items-center gap-2">
          Test Kompetensi & Norma Penilaian
          <span className="text-xs bg-emerald-50 text-emerald-700 px-2.5 py-0.5 rounded-full border border-emerald-100 font-semibold uppercase">Assessment Manager</span>
        </h1>
        <p className="text-xs text-zinc-500 mt-1">Konfigurasi materi ujian kompetensi teknis (studi kasus) per posisi dan setel parameter penentuan standar kelulusan.</p>
      </div>

      {successMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-4 rounded-xl text-xs flex items-center gap-2.5 shadow-sm animate-fade-in">
          <CheckCircle className="h-4.5 w-4.5 text-emerald-600 shrink-0" />
          <span className="font-semibold">{successMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        
        {/* Left Column (2/3): Test Questions & Configuration */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Position Selector Bar */}
          <div className="bg-white p-5 rounded-xl border border-zinc-200 shadow-3xs space-y-3">
            <label className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider">Pilih Posisi Lowongan</label>
            <div className="flex flex-wrap gap-2">
              {positions.map(pos => (
                <button
                  key={pos}
                  onClick={() => setSelectedPosition(pos)}
                  className={`px-3 py-2 text-xs font-semibold rounded-lg border transition-all cursor-pointer ${
                    selectedPosition === pos
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-2xs'
                      : 'bg-zinc-50 hover:bg-zinc-100 text-zinc-600 border-zinc-200'
                  }`}
                >
                  {pos}
                </button>
              ))}
            </div>
          </div>

          {/* Test Questions Editor */}
          <div className="bg-white border border-zinc-200 rounded-xl p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-2.5">
              <h3 className="text-xs font-bold text-zinc-800 uppercase tracking-wider flex items-center gap-1.5">
                <BookOpen className="h-4.5 w-4.5 text-emerald-600" />
                Daftar Soal Studi Kasus ({questions.length})
              </h3>
              <span className="text-[10px] text-zinc-400 font-bold uppercase">Online Exam Content</span>
            </div>

            <div className="space-y-4">
              {questions.map((q, idx) => (
                <div key={q.id} className="bg-zinc-50/50 border border-zinc-200 p-4 rounded-xl space-y-2 relative">
                  <div className="flex items-center justify-between text-[11px]">
                    <div className="flex items-center gap-1.5 font-bold">
                      <span className="bg-zinc-200 text-zinc-700 px-2 py-0.5 rounded">Soal {idx + 1}</span>
                      {q.isCode ? (
                        <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100 flex items-center gap-1">
                          <FileCode className="h-3 w-3" />
                          Pemrograman (Code)
                        </span>
                      ) : (
                        <span className="text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-100 flex items-center gap-1">
                          <FileText className="h-3 w-3" />
                          Uraian Esai
                        </span>
                      )}
                    </div>

                    <button
                      onClick={() => handleDeleteQuestion(q.id)}
                      className="text-red-500 hover:text-red-700 p-1.5 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                      title="Hapus"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <textarea
                    rows={3}
                    value={q.question}
                    onChange={(e) => {
                      const updated = [...questions];
                      updated[idx].question = e.target.value;
                      setQuestions(updated);
                    }}
                    className="w-full text-xs p-3 border border-zinc-200 rounded-lg bg-white focus:outline-none focus:border-emerald-500 leading-relaxed font-semibold text-zinc-800"
                  />
                </div>
              ))}

              {/* Add New Question Form */}
              <div className="pt-4 border-t border-zinc-150 space-y-3">
                <h4 className="text-xs font-bold text-zinc-800 uppercase tracking-wider">Tambah Pertanyaan Baru</h4>
                <div className="space-y-2">
                  <textarea
                    rows={2}
                    placeholder="Tulis draf pertanyaan studi kasus baru..."
                    value={newQuestionText}
                    onChange={(e) => setNewQuestionText(e.target.value)}
                    className="w-full text-xs p-3 border border-zinc-200 rounded-lg focus:outline-none focus:border-emerald-500"
                  />
                  <div className="flex justify-between items-center">
                    <label className="flex items-center gap-2 text-xs font-semibold text-zinc-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newQuestionIsCode}
                        onChange={(e) => setNewQuestionIsCode(e.target.checked)}
                        className="rounded text-emerald-600 focus:ring-emerald-500"
                      />
                      <span>Gunakan Workspace Editor Kode (Code Editor)</span>
                    </label>

                    <button
                      type="button"
                      onClick={handleAddQuestion}
                      className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                      Sematkan Soal
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex justify-end pt-2">
            <button
              onClick={handleSaveQuestions}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg shadow-sm flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="h-4 w-4" />
              Simpan Konfigurasi & Norma
            </button>
          </div>
        </div>

        {/* Right Column (1/3): Norma kelulusan */}
        <div className="space-y-6">
          <div className="bg-white border border-zinc-200 rounded-xl p-5 shadow-2xs space-y-4">
            <div className="border-b border-zinc-100 pb-2.5">
              <h3 className="text-xs font-bold text-zinc-800 uppercase tracking-wider flex items-center gap-1.5">
                <Award className="h-4.5 w-4.5 text-emerald-600" />
                Norma Penilaian Akhir
              </h3>
              <p className="text-[10px] text-zinc-400 mt-1">Konfigurasi standar minimum kelolosan seleksi ujian.</p>
            </div>

            <div className="space-y-4 text-xs">
              <div className="space-y-1.5">
                <label className="font-bold text-zinc-500 uppercase tracking-wider block text-[10px]">Nilai Kelulusan Minimum (Passing Grade)</label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={passingScore}
                    onChange={(e) => setPassingScore(Number(e.target.value))}
                    className="w-20 px-3 py-2 border border-zinc-200 rounded-lg text-center font-bold text-zinc-800"
                  />
                  <span className="font-semibold text-zinc-500">skor / 100</span>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-zinc-500 uppercase tracking-wider block text-[10px]">Batas Waktu Pengerjaan (Hari)</label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="1"
                    max="14"
                    value={durationHours}
                    onChange={(e) => setDurationHours(Number(e.target.value))}
                    className="w-20 px-3 py-2 border border-zinc-200 rounded-lg text-center font-bold text-zinc-800"
                  />
                  <span className="font-semibold text-zinc-500">hari kalender</span>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-bold text-zinc-500 uppercase tracking-wider block text-[10px]">Catatan / Instruksi Tambahan HRD</label>
                <textarea
                  rows={4}
                  value={normDetails}
                  onChange={(e) => setNormDetails(e.target.value)}
                  className="w-full text-xs p-3 border border-zinc-200 rounded-lg focus:outline-none"
                  placeholder="Catatan pengerjaan..."
                />
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-zinc-800 to-green-950 text-white p-5 rounded-xl border border-zinc-700 shadow-sm space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
              <Activity className="h-4 w-4" />
              Sistem Koreksi Auto-Penilaian
            </h3>
            <p className="text-[11px] text-zinc-200 leading-relaxed">
              Materi ujian kompetensi ini akan disajikan di **Email Simulator** kandidat saat mereka melangsungkan ujian online.
            </p>
            <p className="text-[11px] text-zinc-200 leading-relaxed">
              Skor minimum yang ditentukan di sini akan direkam sebagai acuan tim asisten rekrutmen saat melakukan evaluasi lembar jawaban.
            </p>
          </div>
        </div>

      </div>
    </div>
  );
}
