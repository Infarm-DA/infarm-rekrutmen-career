import React, { useState, useEffect } from 'react';
import { 
  Save, 
  Plus, 
  Trash2, 
  CheckCircle, 
  Info, 
  FileText, 
  Briefcase, 
  Layers, 
  ChevronRight, 
  BookOpen, 
  CheckSquare,
  Sparkles,
  Award,
  ListPlus
} from 'lucide-react';
import { NaskahPerjanjian, FormTemplate, FormTemplateQuestion, TestTemplate, TestTemplateQuestion, VacancyMapping } from '../types';

// Preset Defaults
const DEFAULT_NASKAH: NaskahPerjanjian[] = [
  { id: 'naskah-1', title: 'Komitmen WFO Standard', content: 'Saya menyatakan bersedia bekerja penuh waktu secara Work From Office (WFO) di kantor Jakarta Selatan dan menyetujui jam kerja standar 09:00 - 18:00.' },
  { id: 'naskah-2', title: 'Komitmen Kerja Shift & Lembur', content: 'Saya menyatakan bersedia bekerja dalam sistem shift bergilir serta bersedia lembur (overtime) apabila dibutuhkan rilis darurat atau penanganan isu kritis.' },
  { id: 'naskah-3', title: 'Komitmen Magang (Internship)', content: 'Saya menyatakan berkomitmen untuk mengikuti seluruh rangkaian magang secara penuh waktu selama minimum 3 bulan dan mengikuti arahan mentor.' }
];

const DEFAULT_FORMS: FormTemplate[] = [
  {
    id: 'form-1',
    title: 'Form Kesesuaian & Gaji Standard',
    jenis: 'screening awal',
    questions: [
      { id: 'fq-1', question: 'Kapan tanggal tercepat Anda bisa bergabung?', type: 'lanjutan' },
      { id: 'fq-2', question: 'Berapa ekspektasi gaji bulanan Anda?', type: 'lanjutan' },
      { id: 'fq-3', question: 'Apakah Anda bersedia ditempatkan di luar kota jika diperlukan?', type: 'lanjutan' }
    ]
  },
  {
    id: 'form-2',
    title: 'Form Pembuktian Portofolio & Kompetensi',
    jenis: 'pertanyaan lanjutan',
    questions: [
      { id: 'fq-4', question: 'Tunjukkan atau jelaskan salah satu pencapaian terbesar Anda di bidang kompetensi ini.', type: 'kompetensi' },
      { id: 'fq-5', question: 'Sebutkan tools penunjang produktivitas yang paling Anda kuasai beserta alasannya.', type: 'kompetensi' }
    ]
  }
];

const DEFAULT_TESTS: TestTemplate[] = [
  {
    id: 'test-1',
    title: 'Ujian Logika & Algoritma Dasar',
    questions: [
      { id: 'tq-1', question: 'Jelaskan perbedaan mendasar antara pemrograman berorientasi objek (OOP) dengan pemrograman fungsional!', isCode: false },
      { id: 'tq-2', question: 'Buatlah fungsi rekursif sederhana untuk menghitung nilai Fibonacci ke-n!', isCode: true }
    ]
  },
  {
    id: 'test-2',
    title: 'Ujian Pengetahuan Khusus React',
    questions: [
      { id: 'tq-3', question: 'Jelaskan perbedaan mendasar antara state dan props pada React, serta kapan waktu terbaik menggunakan React.memo()!', isCode: false },
      { id: 'tq-4', question: 'Tuliskan cuplikan kode React sederhana yang mengambil data (fetch) dari API https://jsonplaceholder.typicode.com/users lalu menampilkannya dalam bentuk list.', isCode: true }
    ]
  },
  {
    id: 'test-3',
    title: 'Ujian Desain UI/UX & Case Study',
    questions: [
      { id: 'tq-5', question: 'Bagaimana pendekatan Anda dalam merancang sistem desain (Design System) yang konsisten untuk aplikasi multi-platform (Web & Mobile)?', isCode: false },
      { id: 'tq-6', question: 'Ceritakan studi kasus di mana Anda harus merancang alur pendaftaran (onboarding) yang rumit menjadi sangat intuitif bagi pengguna awam.', isCode: false }
    ]
  }
];

const DEFAULT_VACANCY_MAPPING: VacancyMapping[] = [
  { positionName: 'Frontend Developer', naskahId: 'naskah-1', formIds: ['form-1', 'form-2'], testIds: ['test-1', 'test-2'] },
  { positionName: 'UI/UX Designer', naskahId: 'naskah-1', formIds: ['form-1', 'form-2'], testIds: ['test-3'] },
  { positionName: 'Backend Engineer', naskahId: 'naskah-2', formIds: ['form-1'], testIds: ['test-1'] },
  { positionName: 'QA Engineer', naskahId: 'naskah-1', formIds: ['form-1'], testIds: ['test-1'] },
  { positionName: 'Data Analyst', naskahId: 'naskah-1', formIds: ['form-1'], testIds: ['test-1'] },
  { positionName: 'Product Manager', naskahId: 'naskah-1', formIds: ['form-1', 'form-2'], testIds: ['test-3'] }
];

interface FormScreeningScreenProps {
  onSaved?: () => void;
}

export default function FormScreeningScreen({ onSaved }: FormScreeningScreenProps) {
  // Navigation sub-tabs
  const [activeTab, setActiveTab] = useState<'naskah' | 'form' | 'test' | 'pemetaan'>('naskah');

  // Master Lists (persistent in localStorage)
  const [naskahList, setNaskahList] = useState<NaskahPerjanjian[]>([]);
  const [formsList, setFormsList] = useState<FormTemplate[]>([]);
  const [testsList, setTestsList] = useState<TestTemplate[]>([]);
  const [vacancyMappings, setVacancyMappings] = useState<VacancyMapping[]>([]);
  const [positions, setPositions] = useState<string[]>([]);

  // Selected state for Pemetaan / Mapping Tab
  const [mappingPosition, setMappingPosition] = useState('');
  const [mappedNaskah, setMappedNaskah] = useState('');
  const [mappedForms, setMappedForms] = useState<string[]>([]);
  const [mappedTests, setMappedTests] = useState<string[]>([]);

  // Success notifications
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Form Adding States
  // 1. Naskah Perjanjian
  const [newNaskahTitle, setNewNaskahTitle] = useState('');
  const [newNaskahContent, setNewNaskahContent] = useState('');

  // 2. Form Template
  const [newFormTitle, setNewFormTitle] = useState('');
  const [selectedFormIdForQuestions, setSelectedFormIdForQuestions] = useState<string>('');
  const [newQuestionText, setNewQuestionText] = useState('');
  const [newQuestionType, setNewQuestionType] = useState<'lanjutan' | 'kompetensi'>('lanjutan');

  // Dynamic form categories (jenis)
  const [formCategories, setFormCategories] = useState<string[]>(['screening awal', 'pertanyaan lanjutan', 'evaluasi akhir']);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newFormJenis, setNewFormJenis] = useState('screening awal');

  // 3. Test Template
  const [newTestTitle, setNewTestTitle] = useState('');
  const [selectedTestIdForQuestions, setSelectedTestIdForQuestions] = useState<string>('');
  const [newTestQuestionText, setNewTestQuestionText] = useState('');
  const [newTestQuestionIsCode, setNewTestQuestionIsCode] = useState(false);

  // Load all lists on mount
  useEffect(() => {
    // 1. Naskah
    const savedNaskah = localStorage.getItem('rekrutmen_naskah_list');
    if (savedNaskah) {
      try { setNaskahList(JSON.parse(savedNaskah)); } catch (e) { setNaskahList(DEFAULT_NASKAH); }
    } else {
      setNaskahList(DEFAULT_NASKAH);
      localStorage.setItem('rekrutmen_naskah_list', JSON.stringify(DEFAULT_NASKAH));
    }

    // 2. Forms
    const savedForms = localStorage.getItem('rekrutmen_forms_list');
    if (savedForms) {
      try {
        const parsed = JSON.parse(savedForms).map((f: any) => ({
          ...f,
          jenis: f.jenis || 'screening awal'
        }));
        setFormsList(parsed);
      } catch (e) {
        setFormsList(DEFAULT_FORMS);
      }
    } else {
      setFormsList(DEFAULT_FORMS);
      localStorage.setItem('rekrutmen_forms_list', JSON.stringify(DEFAULT_FORMS));
    }

    // Load Form Categories
    const savedCategories = localStorage.getItem('rekrutmen_form_categories');
    if (savedCategories) {
      try {
        const parsed = JSON.parse(savedCategories);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setFormCategories(parsed);
          setNewFormJenis(parsed[0]);
        }
      } catch (e) {}
    } else {
      localStorage.setItem('rekrutmen_form_categories', JSON.stringify(['screening awal', 'pertanyaan lanjutan', 'evaluasi akhir']));
    }

    // 3. Tests
    const savedTests = localStorage.getItem('rekrutmen_tests_list');
    if (savedTests) {
      try { setTestsList(JSON.parse(savedTests)); } catch (e) { setTestsList(DEFAULT_TESTS); }
    } else {
      setTestsList(DEFAULT_TESTS);
      localStorage.setItem('rekrutmen_tests_list', JSON.stringify(DEFAULT_TESTS));
    }

    // 4. Mappings
    const savedMappings = localStorage.getItem('rekrutmen_vacancy_mapping');
    if (savedMappings) {
      try { setVacancyMappings(JSON.parse(savedMappings)); } catch (e) { setVacancyMappings(DEFAULT_VACANCY_MAPPING); }
    } else {
      setVacancyMappings(DEFAULT_VACANCY_MAPPING);
      localStorage.setItem('rekrutmen_vacancy_mapping', JSON.stringify(DEFAULT_VACANCY_MAPPING));
    }

    // 5. Positions list
    const savedPos = localStorage.getItem('rekrutmen_positions_list');
    let posList: string[] = [];
    if (savedPos) {
      try {
        posList = JSON.parse(savedPos).map((p: any) => p.name);
      } catch (e) {}
    }
    if (posList.length === 0) {
      posList = ['Frontend Developer', 'UI/UX Designer', 'Backend Engineer', 'QA Engineer', 'Data Analyst', 'Product Manager'];
    }
    setPositions(posList);
    setMappingPosition(posList[0] || 'Frontend Developer');
  }, []);

  // Update selection bindings when mappingPosition changes
  useEffect(() => {
    if (!mappingPosition) return;
    const currentMapping = vacancyMappings.find(m => m.positionName === mappingPosition);
    if (currentMapping) {
      setMappedNaskah(currentMapping.naskahId);
      setMappedForms(currentMapping.formIds);
      setMappedTests(currentMapping.testIds);
    } else {
      setMappedNaskah(naskahList[0]?.id || '');
      setMappedForms([]);
      setMappedTests([]);
    }
  }, [mappingPosition, vacancyMappings, naskahList]);

  // Set default form & test selections for editing questions
  useEffect(() => {
    if (formsList.length > 0 && !selectedFormIdForQuestions) {
      setSelectedFormIdForQuestions(formsList[0].id);
    }
  }, [formsList]);

  useEffect(() => {
    if (testsList.length > 0 && !selectedTestIdForQuestions) {
      setSelectedTestIdForQuestions(testsList[0].id);
    }
  }, [testsList]);

  const showNotification = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 4000);
  };

  // Add/Delete Naskah Perjanjian
  const handleAddNaskah = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNaskahTitle || !newNaskahContent) return;

    const newNaskah: NaskahPerjanjian = {
      id: `naskah-${Date.now()}`,
      title: newNaskahTitle,
      content: newNaskahContent
    };

    const updated = [...naskahList, newNaskah];
    setNaskahList(updated);
    localStorage.setItem('rekrutmen_naskah_list', JSON.stringify(updated));

    showNotification(`Naskah Perjanjian "${newNaskahTitle}" berhasil ditambahkan!`);
    setNewNaskahTitle('');
    setNewNaskahContent('');
  };

  const handleDeleteNaskah = (id: string) => {
    if (!window.confirm('Hapus template naskah perjanjian ini?')) return;
    const updated = naskahList.filter(n => n.id !== id);
    setNaskahList(updated);
    localStorage.setItem('rekrutmen_naskah_list', JSON.stringify(updated));
    showNotification('Template naskah perjanjian berhasil dihapus.');
  };

  // Add/Delete Form Templates
  const handleAddForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFormTitle) return;

    const newForm: FormTemplate = {
      id: `form-${Date.now()}`,
      title: newFormTitle,
      jenis: newFormJenis || 'screening awal',
      questions: []
    };

    const updated = [...formsList, newForm];
    setFormsList(updated);
    localStorage.setItem('rekrutmen_forms_list', JSON.stringify(updated));

    setSelectedFormIdForQuestions(newForm.id);
    showNotification(`Form Template "${newFormTitle}" (${newForm.jenis}) berhasil dibuat! Silakan tambahkan pertanyaan di bawah.`);
    setNewFormTitle('');
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCategoryName = newCategoryName.trim();
    if (!cleanCategoryName) return;

    if (formCategories.map(c => c.toLowerCase()).includes(cleanCategoryName.toLowerCase())) {
      alert('Jenis formulir ini sudah ada.');
      return;
    }

    const updated = [...formCategories, cleanCategoryName];
    setFormCategories(updated);
    localStorage.setItem('rekrutmen_form_categories', JSON.stringify(updated));
    
    setNewFormJenis(cleanCategoryName);
    setNewCategoryName('');
    showNotification(`Jenis formulir "${cleanCategoryName}" berhasil ditambahkan!`);
  };

  const handleDeleteCategory = (categoryToDelete: string) => {
    if (formCategories.length <= 1) {
      alert('Harus menyisakan minimal satu jenis formulir.');
      return;
    }
    
    const isCategoryUsed = formsList.some(f => f.jenis === categoryToDelete);
    if (isCategoryUsed) {
      if (!window.confirm(`Jenis formulir "${categoryToDelete}" sedang digunakan oleh beberapa template formulir aktif. Jika Anda menghapusnya, template tersebut akan dialihkan ke jenis formulir lain. Lanjutkan?`)) {
        return;
      }
    } else {
      if (!window.confirm(`Hapus jenis formulir "${categoryToDelete}"?`)) {
        return;
      }
    }

    const nextCategory = formCategories.find(c => c !== categoryToDelete) || 'screening awal';
    
    // Update category list
    const updatedCategories = formCategories.filter(c => c !== categoryToDelete);
    setFormCategories(updatedCategories);
    localStorage.setItem('rekrutmen_form_categories', JSON.stringify(updatedCategories));

    // Update form mappings if used
    if (isCategoryUsed) {
      const updatedForms = formsList.map(form => {
        if (form.jenis === categoryToDelete) {
          return { ...form, jenis: nextCategory };
        }
        return form;
      });
      setFormsList(updatedForms);
      localStorage.setItem('rekrutmen_forms_list', JSON.stringify(updatedForms));
    }

    if (newFormJenis === categoryToDelete) {
      setNewFormJenis(nextCategory);
    }

    showNotification(`Jenis formulir "${categoryToDelete}" berhasil dihapus.`);
  };

  const handleDeleteForm = (id: string) => {
    if (!window.confirm('Hapus formulir kustom ini beserta semua pertanyaannya?')) return;
    const updated = formsList.filter(f => f.id !== id);
    setFormsList(updated);
    localStorage.setItem('rekrutmen_forms_list', JSON.stringify(updated));
    showNotification('Template formulir berhasil dihapus.');
  };

  const handleAddQuestionToForm = () => {
    if (!newQuestionText || !selectedFormIdForQuestions) return;

    const updated = formsList.map(form => {
      if (form.id === selectedFormIdForQuestions) {
        return {
          ...form,
          questions: [
            ...form.questions,
            { id: `fq-${Date.now()}`, question: newQuestionText, type: newQuestionType }
          ]
        };
      }
      return form;
    });

    setFormsList(updated);
    localStorage.setItem('rekrutmen_forms_list', JSON.stringify(updated));
    setNewQuestionText('');
    showNotification('Pertanyaan berhasil ditambahkan ke formulir!');
  };

  const handleDeleteQuestionFromForm = (formId: string, questionId: string) => {
    if (!window.confirm('Hapus pertanyaan ini dari formulir?')) return;

    const updated = formsList.map(form => {
      if (form.id === formId) {
        return {
          ...form,
          questions: form.questions.filter(q => q.id !== questionId)
        };
      }
      return form;
    });

    setFormsList(updated);
    localStorage.setItem('rekrutmen_forms_list', JSON.stringify(updated));
    showNotification('Pertanyaan berhasil dihapus.');
  };

  // Add/Delete Test Templates
  const handleAddTest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTestTitle) return;

    const newTest: TestTemplate = {
      id: `test-${Date.now()}`,
      title: newTestTitle,
      questions: []
    };

    const updated = [...testsList, newTest];
    setTestsList(updated);
    localStorage.setItem('rekrutmen_tests_list', JSON.stringify(updated));

    setSelectedTestIdForQuestions(newTest.id);
    showNotification(`Ujian "${newTestTitle}" berhasil dibuat! Silakan tambahkan pertanyaan teknis.`);
    setNewTestTitle('');
  };

  const handleDeleteTest = (id: string) => {
    if (!window.confirm('Hapus template ujian kompetensi ini beserta semua soalnya?')) return;
    const updated = testsList.filter(t => t.id !== id);
    setTestsList(updated);
    localStorage.setItem('rekrutmen_tests_list', JSON.stringify(updated));
    showNotification('Template ujian berhasil dihapus.');
  };

  const handleAddQuestionToTest = () => {
    if (!newTestQuestionText || !selectedTestIdForQuestions) return;

    const updated = testsList.map(test => {
      if (test.id === selectedTestIdForQuestions) {
        return {
          ...test,
          questions: [
            ...test.questions,
            { id: `tq-${Date.now()}`, question: newTestQuestionText, isCode: newTestQuestionIsCode }
          ]
        };
      }
      return test;
    });

    setTestsList(updated);
    localStorage.setItem('rekrutmen_tests_list', JSON.stringify(updated));
    setNewTestQuestionText('');
    setNewTestQuestionIsCode(false);
    showNotification('Soal ujian berhasil ditambahkan!');
  };

  const handleDeleteQuestionFromTest = (testId: string, questionId: string) => {
    if (!window.confirm('Hapus soal kompetensi ini dari template ujian?')) return;

    const updated = testsList.map(test => {
      if (test.id === testId) {
        return {
          ...test,
          questions: test.questions.filter(q => q.id !== questionId)
        };
      }
      return test;
    });

    setTestsList(updated);
    localStorage.setItem('rekrutmen_tests_list', JSON.stringify(updated));
    showNotification('Soal ujian berhasil dihapus.');
  };

  // Save Vacancy Mapping
  const handleSaveMapping = () => {
    if (!mappingPosition) return;

    const currentIdx = vacancyMappings.findIndex(m => m.positionName === mappingPosition);
    const newMapping: VacancyMapping = {
      positionName: mappingPosition,
      naskahId: mappedNaskah,
      formIds: mappedForms,
      testIds: mappedTests
    };

    let updated = [...vacancyMappings];
    if (currentIdx !== -1) {
      updated[currentIdx] = newMapping;
    } else {
      updated.push(newMapping);
    }

    setVacancyMappings(updated);
    localStorage.setItem('rekrutmen_vacancy_mapping', JSON.stringify(updated));

    // Also update candidate simulator fallback data structures dynamically!
    // To ensure compatibility with old code, we compile followUpQuestions and competencyQuestions for this position
    const selectedNaskahObj = naskahList.find(n => n.id === mappedNaskah);
    const compiledFollowUps: string[] = [];
    const compiledCompetencies: string[] = [];

    mappedForms.forEach(formId => {
      const form = formsList.find(f => f.id === formId);
      if (form) {
        form.questions.forEach(q => {
          if (q.type === 'lanjutan') compiledFollowUps.push(q.question);
          if (q.type === 'kompetensi') compiledCompetencies.push(q.question);
        });
      }
    });

    const savedScreenings = localStorage.getItem('rekrutmen_screening_by_position');
    let screeningMap: Record<string, any> = {};
    if (savedScreenings) {
      try { screeningMap = JSON.parse(savedScreenings); } catch (e) {}
    }
    screeningMap[mappingPosition] = {
      wfoText: selectedNaskahObj ? selectedNaskahObj.content : '',
      followUpQuestions: compiledFollowUps,
      competencyQuestions: compiledCompetencies
    };
    localStorage.setItem('rekrutmen_screening_by_position', JSON.stringify(screeningMap));

    // Compile test questions too
    const compiledTestQuestions: { id: string; question: string; isCode?: boolean }[] = [];
    mappedTests.forEach(testId => {
      const test = testsList.find(t => t.id === testId);
      if (test) {
        test.questions.forEach(q => {
          compiledTestQuestions.push({ id: q.id, question: q.question, isCode: q.isCode });
        });
      }
    });

    const savedQuestions = localStorage.getItem('rekrutmen_test_questions');
    let qMap: Record<string, any[]> = {};
    if (savedQuestions) {
      try { qMap = JSON.parse(savedQuestions); } catch (e) {}
    }
    qMap[mappingPosition] = compiledTestQuestions;
    localStorage.setItem('rekrutmen_test_questions', JSON.stringify(qMap));

    showNotification(`Konfigurasi gabungan lowongan "${mappingPosition}" berhasil disimpan!`);
    if (onSaved) onSaved();
  };

  const toggleFormSelection = (id: string) => {
    if (mappedForms.includes(id)) {
      setMappedForms(mappedForms.filter(f => f !== id));
    } else {
      setMappedForms([...mappedForms, id]);
    }
  };

  const toggleTestSelection = (id: string) => {
    if (mappedTests.includes(id)) {
      setMappedTests(mappedTests.filter(t => t !== id));
    } else {
      setMappedTests([...mappedTests, id]);
    }
  };

  const getFormQuestionsCount = (formId: string) => {
    return formsList.find(f => f.id === formId)?.questions.length || 0;
  };

  const getTestQuestionsCount = (testId: string) => {
    return testsList.find(t => t.id === testId)?.questions.length || 0;
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div>
        <h1 className="text-xl font-bold text-zinc-900 tracking-tight flex items-center gap-2">
          Pusat Konfigurasi Formulir & Ujian
          <span className="text-xs bg-[#00843b]/10 text-[#00843b] px-2.5 py-0.5 rounded-full border border-[#00843b]/20 font-semibold uppercase">HR Customizer</span>
        </h1>
        <p className="text-xs text-zinc-500 mt-1">
          Tulis naskah komitmen kerja, rancang templat formulir kustom, buat lembar ujian kompetensi teknis, lalu petakan multi-form/multi-test secara dinamis untuk setiap lowongan.
        </p>
      </div>

      {/* Sub-Tab Navigation Bar */}
      <div className="flex border-b border-zinc-200">
        <button
          onClick={() => setActiveTab('naskah')}
          className={`px-4 py-3 text-xs font-bold border-b-2 transition-all flex items-center gap-2 cursor-pointer ${
            activeTab === 'naskah'
              ? 'border-[#00843b] text-[#00843b]'
              : 'border-transparent text-zinc-500 hover:text-zinc-800'
          }`}
        >
          <FileText className="h-4 w-4" />
          📜 Naskah Perjanjian ({naskahList.length})
        </button>
        <button
          onClick={() => setActiveTab('form')}
          className={`px-4 py-3 text-xs font-bold border-b-2 transition-all flex items-center gap-2 cursor-pointer ${
            activeTab === 'form'
              ? 'border-[#00843b] text-[#00843b]'
              : 'border-transparent text-zinc-500 hover:text-zinc-800'
          }`}
        >
          <CheckSquare className="h-4 w-4" />
          📋 Template Formulir ({formsList.length})
        </button>
        <button
          onClick={() => setActiveTab('test')}
          className={`px-4 py-3 text-xs font-bold border-b-2 transition-all flex items-center gap-2 cursor-pointer ${
            activeTab === 'test'
              ? 'border-[#00843b] text-[#00843b]'
              : 'border-transparent text-zinc-500 hover:text-zinc-800'
          }`}
        >
          <BookOpen className="h-4 w-4" />
          📝 Template Ujian ({testsList.length})
        </button>
        <button
          onClick={() => setActiveTab('pemetaan')}
          className={`px-4 py-3 text-xs font-bold border-b-2 transition-all flex items-center gap-2 cursor-pointer ${
            activeTab === 'pemetaan'
              ? 'border-[#00843b] text-[#00843b]'
              : 'border-transparent text-zinc-500 hover:text-zinc-800'
          }`}
        >
          <Layers className="h-4 w-4" />
          ⚙️ Pemetaan per Lowongan
        </button>
      </div>

      {successMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-4 rounded-xl text-xs flex items-center gap-2.5 shadow-xs animate-fade-in">
          <CheckCircle className="h-4.5 w-4.5 text-[#00843b] shrink-0" />
          <span className="font-semibold">{successMsg}</span>
        </div>
      )}

      {/* Dynamic Tab Body */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        
        {/* TAB 1: NASKAH PERJANJIAN */}
        {activeTab === 'naskah' && (
          <>
            <div className="lg:col-span-2 space-y-4">
              <div className="space-y-3">
                {naskahList.map(n => (
                  <div key={n.id} className="bg-white p-5 rounded-xl border border-zinc-200 shadow-2xs space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-zinc-800 flex items-center gap-1.5">
                        <FileText className="h-4 w-4 text-[#00843b]" />
                        {n.title}
                      </span>
                      <button
                        onClick={() => handleDeleteNaskah(n.id)}
                        className="text-red-500 hover:text-red-700 p-1.5 hover:bg-red-50 rounded-lg cursor-pointer"
                        title="Hapus naskah"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="p-3 bg-zinc-50 border border-zinc-100 rounded-lg text-xs text-zinc-600 leading-relaxed font-mono whitespace-pre-wrap">
                      {n.content}
                    </div>
                  </div>
                ))}

                {naskahList.length === 0 && (
                  <div className="bg-white p-12 text-center text-zinc-400 text-xs rounded-xl border border-zinc-200">
                    Tidak ada template naskah perjanjian. Klik tombol "Tambah Naskah" di kanan untuk membuatnya.
                  </div>
                )}
              </div>
            </div>

            {/* Sidebar Form: Tambah Naskah */}
            <div className="bg-white p-5 rounded-xl border border-zinc-200 shadow-2xs space-y-4">
              <div>
                <h3 className="text-xs font-black text-zinc-800 uppercase tracking-wider flex items-center gap-1.5">
                  <Plus className="h-4 w-4 text-[#00843b]" />
                  Tambah Naskah Perjanjian
                </h3>
                <p className="text-[11px] text-zinc-400 mt-0.5">Tulis draf teks komitmen kerja WFO atau syarat kepatuhan lainnya.</p>
              </div>

              <form onSubmit={handleAddNaskah} className="space-y-3.5">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-zinc-500 uppercase">Judul Naskah</label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Komitmen WFO Standard"
                    value={newNaskahTitle}
                    onChange={(e) => setNewNaskahTitle(e.target.value)}
                    className="w-full text-xs px-3.5 py-2.5 border border-zinc-200 rounded-lg focus:outline-none focus:border-[#00843b]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-zinc-500 uppercase">Isi Teks Perjanjian / Komitmen</label>
                  <textarea
                    rows={6}
                    required
                    placeholder="Tuliskan naskah lengkap yang akan dicentang setuju oleh pelamar kerja..."
                    value={newNaskahContent}
                    onChange={(e) => setNewNaskahContent(e.target.value)}
                    className="w-full text-xs p-3.5 border border-zinc-200 rounded-lg focus:outline-none focus:border-[#00843b] leading-relaxed"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 bg-[#00843b] hover:bg-[#006b2f] text-white font-bold text-xs rounded-lg shadow-sm transition-colors cursor-pointer flex items-center justify-center gap-1"
                >
                  <Plus className="h-4 w-4" /> Simpan Naskah Baru
                </button>
              </form>
            </div>
          </>
        )}

        {/* TAB 2: TEMPLATE FORMULIR KUSTOM */}
        {activeTab === 'form' && (
          <>
            {/* Left Area (2/3 Column): View and Edit Form templates */}
            <div className="lg:col-span-2 space-y-6">
              
              {/* Form Selector and Questions Manager */}
              {formsList.length > 0 ? (
                <div className="bg-white p-5 rounded-xl border border-zinc-200 shadow-2xs space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block">Pilih Template Formulir Untuk Dikelola Soalnya</label>
                    <div className="flex flex-wrap gap-2">
                      {formsList.map(form => (
                        <button
                          key={form.id}
                          onClick={() => setSelectedFormIdForQuestions(form.id)}
                          className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-all cursor-pointer flex items-center gap-1.5 ${
                            selectedFormIdForQuestions === form.id
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 font-extrabold shadow-2xs'
                              : 'bg-zinc-50 hover:bg-zinc-100 text-zinc-600 border-zinc-200'
                          }`}
                        >
                          <CheckSquare className="h-3.5 w-3.5 text-[#00843b]" />
                          <span className="flex items-center gap-1.5 flex-wrap text-left">
                            <span>{form.title}</span>
                            <span className="text-[9px] bg-zinc-200/80 text-zinc-700 font-extrabold uppercase px-1 rounded shrink-0">
                              {form.jenis || 'screening awal'}
                            </span>
                            <span className="text-zinc-400">({form.questions.length})</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Active Form Questions List */}
                  {(() => {
                    const activeForm = formsList.find(f => f.id === selectedFormIdForQuestions);
                    if (!activeForm) return null;

                    return (
                      <div className="pt-3 border-t border-zinc-100 space-y-4">
                        <div className="flex items-center justify-between">
                          <div className="space-y-1">
                            <h4 className="text-xs font-black text-zinc-800 flex items-center gap-1.5 flex-wrap">
                              <span>Butir Pertanyaan: {activeForm.title}</span>
                              <span className="text-[9px] bg-emerald-50 border border-emerald-150 text-[#00843b] font-bold uppercase px-1.5 py-0.5 rounded-sm">
                                {activeForm.jenis || 'screening awal'}
                              </span>
                            </h4>
                            <p className="text-[10px] text-zinc-400">Daftar pertanyaan yang harus dijawab pelamar jika template formulir ini dipetakan.</p>
                          </div>
                          <button
                            onClick={() => handleDeleteForm(activeForm.id)}
                            className="text-red-500 hover:text-red-700 text-xs font-bold px-2.5 py-1.5 bg-red-50 hover:bg-red-100 rounded-lg flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Hapus Form Ini
                          </button>
                        </div>

                        {/* Questions list */}
                        <div className="space-y-2">
                          {activeForm.questions.map((q, idx) => (
                            <div key={q.id} className="bg-zinc-50 border border-zinc-150 px-3.5 py-2.5 rounded-lg flex items-center justify-between text-xs text-zinc-800">
                              <div className="space-y-1">
                                <span className="font-bold text-zinc-700">{idx + 1}. {q.question}</span>
                                <span className={`block text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded w-fit ${
                                  q.type === 'lanjutan' ? 'bg-indigo-50 border border-indigo-100 text-indigo-700' : 'bg-emerald-50 border border-emerald-100 text-emerald-700'
                                }`}>
                                  {q.type === 'lanjutan' ? 'Kesesuaian Dasar' : 'Pembuktian Kompetensi'}
                                </span>
                              </div>
                              <button
                                onClick={() => handleDeleteQuestionFromForm(activeForm.id, q.id)}
                                className="text-red-500 hover:text-red-700 p-1 rounded hover:bg-red-50 transition-colors shrink-0 cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          ))}

                          {activeForm.questions.length === 0 && (
                            <div className="p-8 text-center text-zinc-400 text-xs bg-zinc-50/50 rounded-lg border border-dashed border-zinc-200">
                              Belum ada pertanyaan di formulir ini. Tambahkan pertanyaan di form bawah.
                            </div>
                          )}
                        </div>

                        {/* Add question form */}
                        <div className="pt-3 border-t border-zinc-100 space-y-3">
                          <h4 className="text-[11px] font-bold text-zinc-700 uppercase tracking-wider">Tambah Pertanyaan Baru ke Form ini</h4>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <input
                              type="text"
                              placeholder="Teks butir pertanyaan..."
                              value={newQuestionText}
                              onChange={(e) => setNewQuestionText(e.target.value)}
                              className="sm:col-span-2 text-xs px-3.5 py-2.5 border border-zinc-200 rounded-lg focus:outline-none focus:border-[#00843b]"
                            />
                            <select
                              value={newQuestionType}
                              onChange={(e) => setNewQuestionType(e.target.value as any)}
                              className="text-xs p-2.5 border border-zinc-200 rounded-lg bg-white"
                            >
                              <option value="lanjutan">Kesesuaian Dasar / Lanjutan</option>
                              <option value="kompetensi">Penilaian Kompetensi Esai</option>
                            </select>
                          </div>
                          <button
                            type="button"
                            onClick={handleAddQuestionToForm}
                            className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-white font-bold text-xs rounded-lg transition-colors flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Plus className="h-4 w-4" /> Tambah Pertanyaan ke "{activeForm.title}"
                          </button>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              ) : (
                <div className="bg-white p-12 text-center text-zinc-400 text-xs rounded-xl border border-zinc-200">
                  Tidak ada template formulir tersedia. Buat di kolom kanan terlebih dahulu.
                </div>
              )}
            </div>

            {/* Sidebar Form: Tambah Form Template & Kelola Jenis */}
            <div className="space-y-4">
              <div className="bg-white p-5 rounded-xl border border-zinc-200 shadow-2xs space-y-4">
                <div>
                  <h3 className="text-xs font-black text-zinc-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Plus className="h-4 w-4 text-[#00843b]" />
                    Buat Form Template Baru
                  </h3>
                  <p className="text-[11px] text-zinc-400 mt-0.5">Buat paket formulir baru yang nantinya bisa disatukan untuk lowongan kerja.</p>
                </div>

                <form onSubmit={handleAddForm} className="space-y-3.5">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-zinc-500 uppercase block">Judul Formulir</label>
                    <input
                      type="text"
                      required
                      placeholder="Contoh: Form Evaluasi PM Senior"
                      value={newFormTitle}
                      onChange={(e) => setNewFormTitle(e.target.value)}
                      className="w-full text-xs px-3.5 py-2.5 border border-zinc-200 rounded-lg focus:outline-none focus:border-[#00843b]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-zinc-500 uppercase block">Jenis Formulir</label>
                    <select
                      value={newFormJenis}
                      onChange={(e) => setNewFormJenis(e.target.value)}
                      className="w-full text-xs p-2.5 border border-zinc-200 rounded-lg bg-white focus:outline-none focus:border-[#00843b]"
                    >
                      {formCategories.map(cat => (
                        <option key={cat} value={cat}>
                          {cat.toUpperCase()}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 bg-[#00843b] hover:bg-[#006b2f] text-white font-bold text-xs rounded-lg shadow-sm transition-colors cursor-pointer flex items-center justify-center gap-1"
                  >
                    <Plus className="h-4 w-4" /> Buat Template Formulir
                  </button>
                </form>
              </div>

              {/* Dynamic Category Manager */}
              <div className="bg-white p-5 rounded-xl border border-zinc-200 shadow-2xs space-y-4">
                <div>
                  <h3 className="text-xs font-black text-zinc-800 uppercase tracking-wider flex items-center gap-1.5">
                    <Layers className="h-4 w-4 text-[#00843b]" />
                    Kelola Jenis / Kategori Form
                  </h3>
                  <p className="text-[11px] text-zinc-400 mt-0.5">Tambahkan atau edit pilihan jenis formulir (misal: Screening Awal, Lanjutan, dll).</p>
                </div>

                {/* Categories List with Delete */}
                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                  {formCategories.map(cat => (
                    <div key={cat} className="flex items-center justify-between p-2 bg-zinc-50 border border-zinc-150 rounded-lg text-xs">
                      <span className="font-bold text-zinc-700 capitalize">{cat}</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteCategory(cat)}
                        className="text-red-500 hover:text-red-700 p-1 hover:bg-red-50 rounded-md cursor-pointer shrink-0 transition-colors"
                        title="Hapus jenis formulir"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Add Category Form */}
                <form onSubmit={handleAddCategory} className="pt-2 border-t border-zinc-100 space-y-2">
                  <div className="space-y-1">
                    <label className="text-[9px] font-bold text-zinc-500 uppercase block">Tambah Jenis Baru</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Contoh: screening hrd"
                        value={newCategoryName}
                        onChange={(e) => setNewCategoryName(e.target.value)}
                        className="flex-1 text-xs px-3 py-2 border border-zinc-200 rounded-lg focus:outline-none focus:border-[#00843b]"
                      />
                      <button
                        type="submit"
                        className="px-3 py-2 bg-zinc-900 hover:bg-zinc-800 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer shrink-0"
                      >
                        Tambah
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            </div>
          </>
        )}

        {/* TAB 3: TEMPLATE UJIAN KUSTOM */}
        {activeTab === 'test' && (
          <>
            {/* Left Area (2/3 Column): View and Edit Test templates */}
            <div className="lg:col-span-2 space-y-6">
              
              {/* Test Selector and Questions Manager */}
              {testsList.length > 0 ? (
                <div className="bg-white p-5 rounded-xl border border-zinc-200 shadow-2xs space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block">Pilih Template Ujian Untuk Dikelola Soalnya</label>
                    <div className="flex flex-wrap gap-2">
                      {testsList.map(test => (
                        <button
                          key={test.id}
                          onClick={() => setSelectedTestIdForQuestions(test.id)}
                          className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-all cursor-pointer flex items-center gap-1.5 ${
                            selectedTestIdForQuestions === test.id
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 font-extrabold shadow-2xs'
                              : 'bg-zinc-50 hover:bg-zinc-100 text-zinc-600 border-zinc-200'
                          }`}
                        >
                          <BookOpen className="h-3.5 w-3.5 text-[#00843b]" />
                          {test.title} ({test.questions.length})
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Active Test Questions List */}
                  {(() => {
                    const activeTest = testsList.find(t => t.id === selectedTestIdForQuestions);
                    if (!activeTest) return null;

                    return (
                      <div className="pt-3 border-t border-zinc-100 space-y-4">
                        <div className="flex items-center justify-between">
                          <div className="space-y-0.5">
                            <h4 className="text-xs font-black text-zinc-800">Daftar Soal: {activeTest.title}</h4>
                            <p className="text-[10px] text-zinc-400">Daftar studi kasus praktis atau esai ujian yang dimasukkan ke template ini.</p>
                          </div>
                          <button
                            onClick={() => handleDeleteTest(activeTest.id)}
                            className="text-red-500 hover:text-red-700 text-xs font-bold px-2.5 py-1.5 bg-red-50 hover:bg-red-100 rounded-lg flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Hapus Ujian Ini
                          </button>
                        </div>

                        {/* Questions list */}
                        <div className="space-y-2">
                          {activeTest.questions.map((q, idx) => (
                            <div key={q.id} className="bg-zinc-50 border border-zinc-150 px-3.5 py-2.5 rounded-lg flex items-center justify-between text-xs text-zinc-800">
                              <div className="space-y-1">
                                <span className="font-bold text-zinc-700">{idx + 1}. {q.question}</span>
                                {q.isCode && (
                                  <span className="block text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded w-fit bg-red-50 border border-red-100 text-red-700 font-mono">
                                    [🖥️ CODE EDITOR INTERAKTIF]
                                  </span>
                                )}
                              </div>
                              <button
                                onClick={() => handleDeleteQuestionFromTest(activeTest.id, q.id)}
                                className="text-red-500 hover:text-red-700 p-1 rounded hover:bg-red-50 transition-colors shrink-0 cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          ))}

                          {activeTest.questions.length === 0 && (
                            <div className="p-8 text-center text-zinc-400 text-xs bg-zinc-50/50 rounded-lg border border-dashed border-zinc-200">
                              Belum ada soal ujian di template ini. Tambahkan soal di bawah.
                            </div>
                          )}
                        </div>

                        {/* Add question form */}
                        <div className="pt-3 border-t border-zinc-100 space-y-3">
                          <h4 className="text-[11px] font-bold text-zinc-700 uppercase tracking-wider">Tambah Soal Ujian Baru ke Template Ini</h4>
                          <div className="space-y-2">
                            <input
                              type="text"
                              placeholder="Tuliskan butir soal esai / studi kasus..."
                              value={newTestQuestionText}
                              onChange={(e) => setNewTestQuestionText(e.target.value)}
                              className="w-full text-xs px-3.5 py-2.5 border border-zinc-200 rounded-lg focus:outline-none focus:border-[#00843b]"
                            />
                            <label className="flex items-center gap-2 text-xs font-semibold text-zinc-600 select-none cursor-pointer">
                              <input
                                type="checkbox"
                                checked={newTestQuestionIsCode}
                                onChange={(e) => setNewTestQuestionIsCode(e.target.checked)}
                                className="rounded text-[#00843b] focus:ring-[#00843b] h-4 w-4"
                              />
                              Sediakan editor kode interaktif untuk penulisan skrip (Opsional)
                            </label>
                          </div>
                          <button
                            type="button"
                            onClick={handleAddQuestionToTest}
                            className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-white font-bold text-xs rounded-lg transition-colors flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Plus className="h-4 w-4" /> Tambah Soal ke "{activeTest.title}"
                          </button>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              ) : (
                <div className="bg-white p-12 text-center text-zinc-400 text-xs rounded-xl border border-zinc-200">
                  Tidak ada template ujian tersedia. Buat di kolom kanan terlebih dahulu.
                </div>
              )}
            </div>

            {/* Sidebar Form: Tambah Test Template */}
            <div className="bg-white p-5 rounded-xl border border-zinc-200 shadow-2xs space-y-4">
              <div>
                <h3 className="text-xs font-black text-zinc-800 uppercase tracking-wider flex items-center gap-1.5">
                  <Plus className="h-4 w-4 text-[#00843b]" />
                  Buat Ujian Baru
                </h3>
                <p className="text-[11px] text-zinc-400 mt-0.5">Buat paket ujian kompetensi baru yang nantinya bisa dipetakan ke lowongan kerja.</p>
              </div>

              <form onSubmit={handleAddTest} className="space-y-3.5">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-zinc-500 uppercase">Judul Ujian</label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Tes Pemrograman Kotlin Mobile"
                    value={newTestTitle}
                    onChange={(e) => setNewTestTitle(e.target.value)}
                    className="w-full text-xs px-3.5 py-2.5 border border-zinc-200 rounded-lg focus:outline-none focus:border-[#00843b]"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 bg-[#00843b] hover:bg-[#006b2f] text-white font-bold text-xs rounded-lg shadow-sm transition-colors cursor-pointer flex items-center justify-center gap-1"
                >
                  <Plus className="h-4 w-4" /> Buat Template Ujian
                </button>
              </form>
            </div>
          </>
        )}

        {/* TAB 4: PEMETAAN PER LOWONGAN */}
        {activeTab === 'pemetaan' && (
          <>
            <div className="lg:col-span-2 space-y-5">
              
              {/* Position selector */}
              <div className="bg-white p-5 rounded-xl border border-zinc-200 shadow-2xs space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-zinc-800 uppercase tracking-wider">
                  <Briefcase className="h-4.5 w-4.5 text-[#00843b]" />
                  Pilih Posisi Lowongan Untuk Penggabungan (Mapping)
                </div>
                <div className="flex flex-wrap gap-2">
                  {positions.map(pos => (
                    <button
                      key={pos}
                      onClick={() => setMappingPosition(pos)}
                      className={`px-3.5 py-2 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                        mappingPosition === pos
                          ? 'bg-[#00843b] text-white border-[#00843b] shadow-2xs'
                          : 'bg-zinc-50 hover:bg-zinc-100 text-zinc-600 border-zinc-200'
                      }`}
                    >
                      {pos}
                    </button>
                  ))}
                </div>
              </div>

              {/* Mapping selector areas */}
              <div className="bg-white p-5 rounded-xl border border-zinc-200 shadow-2xs space-y-5">
                
                {/* 1. Naskah Perjanjian select */}
                <div className="space-y-2">
                  <label className="text-[11px] font-extrabold text-zinc-500 uppercase tracking-wider block">
                    1. Pilih Naskah Komitmen / Perjanjian Kerja
                  </label>
                  {naskahList.length > 0 ? (
                    <select
                      value={mappedNaskah}
                      onChange={(e) => setMappedNaskah(e.target.value)}
                      className="w-full text-xs p-3 border border-zinc-200 rounded-lg bg-white font-semibold text-zinc-700 focus:outline-none focus:border-[#00843b]"
                    >
                      <option value="">-- Tanpa Naskah Perjanjian --</option>
                      {naskahList.map(n => (
                        <option key={n.id} value={n.id}>📜 {n.title}</option>
                      ))}
                    </select>
                  ) : (
                    <p className="text-xs text-red-500 italic">Belum ada naskah perjanjian tersedia di sistem. Buat terlebih dahulu di tab "📜 Naskah Perjanjian".</p>
                  )}
                </div>

                {/* 2. Form Template checkbox list */}
                <div className="space-y-2.5">
                  <label className="text-[11px] font-extrabold text-zinc-500 uppercase tracking-wider block">
                    2. Hubungkan Gabungan Template Formulir (Bisa Pilih Beberapa)
                  </label>
                  {formsList.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {formsList.map(form => {
                        const isChecked = mappedForms.includes(form.id);
                        return (
                          <div 
                            key={form.id}
                            onClick={() => toggleFormSelection(form.id)}
                            className={`p-3 rounded-lg border cursor-pointer select-none transition-all flex items-start gap-3 ${
                              isChecked 
                                ? 'bg-emerald-50/55 border-emerald-200 text-emerald-900 font-semibold' 
                                : 'bg-zinc-50 hover:bg-zinc-100 text-zinc-600 border-zinc-200'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              readOnly
                              className="mt-0.5 rounded text-[#00843b] focus:ring-[#00843b] h-4 w-4 cursor-pointer"
                            />
                            <div className="space-y-1">
                              <span className="text-xs font-bold block leading-snug">{form.title}</span>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-[9px] bg-emerald-100 text-emerald-800 font-extrabold uppercase px-1.5 py-0.5 rounded-sm">
                                  {form.jenis || 'screening awal'}
                                </span>
                                <span className="text-[10px] text-zinc-400 font-medium">{form.questions.length} Pertanyaan</span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-red-500 italic">Belum ada template form tersedia. Buat terlebih dahulu di tab "📋 Template Formulir".</p>
                  )}
                </div>

                {/* 3. Test Template checkbox list */}
                <div className="space-y-2.5">
                  <label className="text-[11px] font-extrabold text-zinc-500 uppercase tracking-wider block">
                    3. Hubungkan Ujian Kompetensi (Ujian Gabungan: Test A, B, C)
                  </label>
                  {testsList.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {testsList.map(test => {
                        const isChecked = mappedTests.includes(test.id);
                        return (
                          <div 
                            key={test.id}
                            onClick={() => toggleTestSelection(test.id)}
                            className={`p-3 rounded-lg border cursor-pointer select-none transition-all flex items-start gap-3 ${
                              isChecked 
                                ? 'bg-indigo-50/50 border-indigo-200 text-indigo-900 font-semibold' 
                                : 'bg-zinc-50 hover:bg-zinc-100 text-zinc-600 border-zinc-200'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              readOnly
                              className="mt-0.5 rounded text-indigo-600 focus:ring-indigo-600 h-4 w-4 cursor-pointer"
                            />
                            <div className="space-y-0.5">
                              <span className="text-xs font-bold block">{test.title}</span>
                              <span className="text-[10px] text-zinc-400 block">{test.questions.length} Soal Kompetensi</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-red-500 italic">Belum ada template ujian tersedia. Buat terlebih dahulu di tab "📝 Template Ujian".</p>
                  )}
                </div>

                {/* Action Save Mapping */}
                <div className="pt-3 border-t border-zinc-100 flex justify-end">
                  <button
                    onClick={handleSaveMapping}
                    className="px-5 py-3 bg-[#00843b] hover:bg-[#006b2f] text-white font-black text-xs rounded-lg shadow-sm flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Save className="h-4.5 w-4.5" />
                    Simpan & Terapkan Pemetaan Lowongan
                  </button>
                </div>

              </div>
            </div>

            {/* Sidebar Mapping Summary */}
            <div className="space-y-4">
              <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 text-white space-y-4 shadow-md relative overflow-hidden">
                <div className="absolute top-0 right-0 p-4 opacity-5">
                  <Sparkles className="h-24 w-24 text-white" />
                </div>

                <div>
                  <h3 className="text-xs font-bold text-emerald-400 uppercase tracking-widest flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4" />
                    Ringkasan Hasil Pemetaan
                  </h3>
                  <p className="text-[11px] text-zinc-400 mt-1">Struktur dokumen rekrutmen aktif untuk posisi:</p>
                  <p className="text-sm font-extrabold text-white mt-1">"{mappingPosition}"</p>
                </div>

                <div className="border-t border-white/10 pt-4.5 space-y-3.5 text-xs text-zinc-300">
                  <div className="flex gap-2.5">
                    <span className="font-bold text-emerald-400 text-xs mt-0.5">01.</span>
                    <div className="space-y-0.5">
                      <p className="font-extrabold text-white">Naskah Perjanjian:</p>
                      <p className="text-[11px] text-zinc-400">
                        {naskahList.find(n => n.id === mappedNaskah)?.title || 'Tidak Ada (Kosong)'}
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-2.5">
                    <span className="font-bold text-emerald-400 text-xs mt-0.5">02.</span>
                    <div className="space-y-1">
                      <p className="font-extrabold text-white">Formulir Kustom:</p>
                      <div className="flex flex-wrap gap-1">
                        {mappedForms.length > 0 ? (
                          mappedForms.map(fid => (
                            <span key={fid} className="text-[9.5px] bg-emerald-950 text-emerald-300 px-2 py-0.5 rounded border border-emerald-800 font-semibold block">
                              {formsList.find(f => f.id === fid)?.title || fid}
                            </span>
                          ))
                        ) : (
                          <span className="text-[10px] text-zinc-500 italic">Belum ada form terpilih</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-2.5">
                    <span className="font-bold text-emerald-400 text-xs mt-0.5">03.</span>
                    <div className="space-y-1">
                      <p className="font-extrabold text-white">Ujian Terhubung:</p>
                      <div className="flex flex-wrap gap-1">
                        {mappedTests.length > 0 ? (
                          mappedTests.map(tid => (
                            <span key={tid} className="text-[9.5px] bg-indigo-950 text-indigo-300 px-2 py-0.5 rounded border border-indigo-800 font-semibold block">
                              {testsList.find(t => t.id === tid)?.title || tid}
                            </span>
                          ))
                        ) : (
                          <span className="text-[10px] text-zinc-500 italic">Belum ada ujian terpilih</span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="border-t border-white/10 pt-4 text-[10.5px] text-zinc-400 leading-normal bg-white/3 p-3 rounded-lg border border-white/5">
                  <Info className="h-3.5 w-3.5 inline text-emerald-400 mr-1 shrink-0 -mt-0.5" />
                  Kandidat untuk posisi ini secara dinamis akan mendapatkan seluruh gabungan pertanyaan & naskah komitmen di atas pada simulator rekrutmen.
                </div>
              </div>
            </div>
          </>
        )}

      </div>
    </div>
  );
}
