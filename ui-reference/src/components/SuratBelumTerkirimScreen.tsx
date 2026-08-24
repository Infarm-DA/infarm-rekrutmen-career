import React, { useState } from 'react';
import { 
  Mail, 
  Smartphone, 
  Send, 
  Trash2, 
  Check, 
  AlertCircle,
  FileText,
  Save,
  CheckCircle,
  Sparkles,
  RefreshCw
} from 'lucide-react';
import { MessageTemplate, CandidateStage } from '../types';

export interface DraftMessage {
  id: string;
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
  createdAt: string;
}

interface SuratBelumTerkirimScreenProps {
  draftMessages: DraftMessage[];
  templates: MessageTemplate[];
  onUpdateTemplates: (updated: MessageTemplate[]) => void;
  onSendDraftMessage: (draftId: string) => void;
  onDeleteDraftMessage: (draftId: string) => void;
  onSendAllDrafts: () => void;
}

export default function SuratBelumTerkirimScreen({
  draftMessages,
  templates,
  onUpdateTemplates,
  onSendDraftMessage,
  onDeleteDraftMessage,
  onSendAllDrafts
}: SuratBelumTerkirimScreenProps) {
  const [activeTab, setActiveTab] = useState<'drafts' | 'templates'>('drafts');
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null);
  const [editingTemplateContent, setEditingTemplateContent] = useState('');
  const [editingTemplateSubject, setEditingTemplateSubject] = useState('');

  // Local editing states for drafts
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);
  const [editingDraftContent, setEditingDraftContent] = useState('');
  const [editingDraftSubject, setEditingDraftSubject] = useState('');

  // Notification states
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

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
    setSuccessMsg('Template notifikasi berhasil diperbarui!');
    setTimeout(() => setSuccessMsg(null), 4000);
  };

  const startEditingTemplate = (tmpl: MessageTemplate) => {
    setEditingTemplateId(tmpl.id);
    setEditingTemplateContent(tmpl.content);
    setEditingTemplateSubject(tmpl.subject || '');
  };

  const getTemplateTypeBadge = (type: string) => {
    if (type.startsWith('Rejection')) {
      return 'bg-red-50 text-red-700 border-red-100';
    } else if (type.startsWith('WA_')) {
      return 'bg-emerald-50 text-emerald-700 border-emerald-100';
    } else {
      return 'bg-blue-50 text-blue-700 border-blue-100';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-zinc-900 tracking-tight flex items-center gap-2">
            Surat & Undangan Belum Terkirim
            <span className="text-xs bg-amber-50 text-amber-700 px-2.5 py-0.5 rounded-full border border-amber-100 font-semibold uppercase">
              Outbox Queue ({draftMessages.length})
            </span>
          </h1>
          <p className="text-xs text-zinc-500 mt-1">Kelola antrean pesan yang di-draf oleh HRD atau edit templat notifikasi otomatis.</p>
        </div>

        {/* Tab switchers */}
        <div className="flex bg-zinc-100 p-1 rounded-lg self-start">
          <button
            onClick={() => setActiveTab('drafts')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${
              activeTab === 'drafts'
                ? 'bg-white text-zinc-900 shadow-2xs'
                : 'text-zinc-500 hover:text-zinc-950'
            }`}
          >
            Antrean Keluar ({draftMessages.length})
          </button>
          <button
            onClick={() => setActiveTab('templates')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${
              activeTab === 'templates'
                ? 'bg-white text-zinc-900 shadow-2xs'
                : 'text-zinc-500 hover:text-zinc-950'
            }`}
          >
            Edit Template ({templates.length})
          </button>
        </div>
      </div>

      {successMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 p-4 rounded-xl text-xs flex items-center gap-2.5 shadow-sm animate-fade-in">
          <CheckCircle className="h-4.5 w-4.5 text-emerald-600 shrink-0" />
          <span className="font-semibold">{successMsg}</span>
        </div>
      )}

      {activeTab === 'drafts' ? (
        <div className="space-y-6">
          {draftMessages.length > 0 ? (
            <>
              {/* Bulk operations top bar */}
              <div className="bg-amber-50 border border-amber-200 p-4 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-xs font-bold text-amber-900">Operasi Pengiriman Massal Tersedia</h4>
                    <p className="text-[11px] text-amber-700 mt-0.5">Ada {draftMessages.length} draf yang belum dikirim ke kandidat. Mengirim massal akan melakukan transisi status kandidat secara otomatis.</p>
                  </div>
                </div>
                
                <button
                  onClick={() => {
                    onSendAllDrafts();
                    setSuccessMsg('Semua draf surat berhasil dikirim & status kandidat diperbarui!');
                    setTimeout(() => setSuccessMsg(null), 5000);
                  }}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg shadow-sm flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" />
                  Kirim Semua Surat ({draftMessages.length})
                </button>
              </div>

              {/* List of drafts */}
              <div className="grid grid-cols-1 gap-4">
                {draftMessages.map(dm => {
                  const isEditing = editingDraftId === dm.id;
                  return (
                    <div key={dm.id} className="bg-white border border-zinc-200 rounded-xl overflow-hidden shadow-2xs flex flex-col md:flex-row">
                      {/* Left Block: Meta info */}
                      <div className="bg-zinc-50/70 p-5 md:w-64 border-r border-zinc-100 flex flex-col justify-between shrink-0">
                        <div className="space-y-3">
                          <div className="flex items-center gap-2">
                            {dm.channel === 'WhatsApp' ? (
                              <div className="p-1.5 bg-emerald-100 text-emerald-800 rounded-md">
                                <Smartphone className="h-4.5 w-4.5" />
                              </div>
                            ) : (
                              <div className="p-1.5 bg-blue-100 text-blue-800 rounded-md">
                                <Mail className="h-4.5 w-4.5" />
                              </div>
                            )}
                            <div>
                              <span className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider block">Saluran</span>
                              <span className="text-xs font-semibold text-zinc-800 block">{dm.channel}</span>
                            </div>
                          </div>

                          <div className="space-y-1">
                            <span className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider block">Kandidat</span>
                            <span className="text-xs font-bold text-zinc-900 block">{dm.candidateName}</span>
                            <span className="text-[11px] text-zinc-500 block truncate">{dm.position}</span>
                          </div>

                          <div className="space-y-1">
                            <span className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider block">Tujuan</span>
                            <span className="text-[11px] font-mono text-zinc-700 block truncate">
                              {dm.channel === 'WhatsApp' ? `+${dm.candidatePhone}` : dm.candidateEmail}
                            </span>
                          </div>
                        </div>

                        <div className="pt-4 border-t border-zinc-100 text-[10px] text-zinc-400">
                          Dibuat: {new Date(dm.createdAt).toLocaleDateString('id-ID', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'})}
                        </div>
                      </div>

                      {/* Right Block: Message content */}
                      <div className="flex-1 p-5 flex flex-col justify-between space-y-4">
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-zinc-700">
                              {dm.type === 'Rejection' ? 'Surat Penolakan Kerja' : 'Undangan Seleksi Lanjutan'}
                            </span>
                            
                            {!isEditing && (
                              <button
                                onClick={() => {
                                  setEditingDraftId(dm.id);
                                  setEditingDraftContent(dm.content);
                                  setEditingDraftSubject(dm.subject || '');
                                }}
                                className="text-xs text-emerald-700 font-semibold hover:underline cursor-pointer"
                              >
                                Edit Konten
                              </button>
                            )}
                          </div>

                          {isEditing ? (
                            <div className="space-y-3">
                              {dm.subject !== undefined && (
                                <div className="space-y-1">
                                  <span className="text-[10px] font-bold text-zinc-400 uppercase">Subjek Email</span>
                                  <input
                                    type="text"
                                    value={editingDraftSubject}
                                    onChange={(e) => setEditingDraftSubject(e.target.value)}
                                    className="w-full text-xs px-3 py-2 border border-zinc-200 rounded-lg focus:outline-none focus:border-emerald-500"
                                  />
                                </div>
                              )}
                              <div className="space-y-1">
                                <span className="text-[10px] font-bold text-zinc-400 uppercase">Isi Pesan</span>
                                <textarea
                                  rows={6}
                                  value={editingDraftContent}
                                  onChange={(e) => setEditingDraftContent(e.target.value)}
                                  className="w-full text-xs font-mono p-3 border border-zinc-200 rounded-lg focus:outline-none focus:border-emerald-500 bg-zinc-50/30 leading-relaxed"
                                />
                              </div>
                              <div className="flex justify-end gap-2">
                                <button
                                  onClick={() => setEditingDraftId(null)}
                                  className="px-2.5 py-1.5 border border-zinc-200 text-xs font-semibold rounded-md hover:bg-zinc-50"
                                >
                                  Batal
                                </button>
                                <button
                                  onClick={() => {
                                    dm.content = editingDraftContent;
                                    if (dm.subject !== undefined) {
                                      dm.subject = editingDraftSubject;
                                    }
                                    setEditingDraftId(null);
                                  }}
                                  className="px-3 py-1.5 bg-emerald-600 text-white font-bold text-xs rounded-md hover:bg-emerald-700"
                                >
                                  Simpan Draf
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="bg-zinc-50 border border-zinc-150 p-4 rounded-xl space-y-2 text-xs">
                              {dm.subject && (
                                <div className="pb-1.5 border-b border-zinc-200/85">
                                  <span className="font-bold text-zinc-700">Subjek: </span>
                                  <span className="text-zinc-600 font-medium">{dm.subject}</span>
                                </div>
                              )}
                              <p className="font-mono text-[11px] whitespace-pre-wrap leading-relaxed text-zinc-600">
                                {dm.content}
                              </p>
                            </div>
                          )}
                        </div>

                        {/* Actions block footer */}
                        {!isEditing && (
                          <div className="flex justify-end items-center gap-3 pt-3 border-t border-zinc-100">
                            <button
                              onClick={() => {
                                if (window.confirm('Hapus draf pesan ini?')) {
                                  onDeleteDraftMessage(dm.id);
                                  setSuccessMsg('Draf pesan berhasil dihapus.');
                                  setTimeout(() => setSuccessMsg(null), 4000);
                                }
                              }}
                              className="text-red-600 hover:text-red-800 p-2 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                              title="Hapus draf"
                            >
                              <Trash2 className="h-4.5 w-4.5" />
                            </button>

                            <button
                              onClick={() => {
                                onSendDraftMessage(dm.id);
                                setSuccessMsg(`Pesan untuk ${dm.candidateName} terkirim dan tahap diperbarui!`);
                                setTimeout(() => setSuccessMsg(null), 5000);
                              }}
                              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg shadow-sm flex items-center gap-1.5 cursor-pointer"
                            >
                              <Send className="h-3.5 w-3.5" />
                              Kirim Sekarang
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="bg-white rounded-xl border border-zinc-200 p-12 text-center max-w-xl mx-auto space-y-4 shadow-3xs">
              <div className="p-3 bg-zinc-50 rounded-full inline-block text-zinc-400">
                <CheckCircle className="h-10 w-10 text-emerald-600" />
              </div>
              <h3 className="text-sm font-bold text-zinc-900">Antrean Keluar Kosong</h3>
              <p className="text-xs text-zinc-500 leading-relaxed">
                Tidak ada draf surat atau undangan yang belum dikirim saat ini. Semua pesan telah dikirim ke kandidat secara langsung.
              </p>
              <p className="text-[11px] text-zinc-400">
                Pilih kandidat di menu **Kandidat**, lalu draf surat baru dan pilih "Simpan ke Surat Belum Terkirim".
              </p>
            </div>
          )}
        </div>
      ) : (
        /* TEMPLATES EDITING TAB */
        <div className="grid grid-cols-1 gap-6">
          <div className="bg-white border border-zinc-200 rounded-xl p-5 shadow-2xs space-y-2">
            <h3 className="text-xs font-bold text-zinc-800 uppercase tracking-wider flex items-center gap-2">
              <Sparkles className="h-4.5 w-4.5 text-indigo-500" />
              Cara Kerja Variabel Template
            </h3>
            <p className="text-xs text-zinc-500 leading-normal">
              Templat ini digunakan oleh sistem rekrutmen untuk menyusun draf surat penolakan atau undangan secara otomatis. Anda dapat menggunakan tag dinamis seperti:
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <span className="text-[10px] font-mono bg-zinc-100 border border-zinc-200 text-zinc-700 px-2 py-0.5 rounded">[Nama Kandidat]</span>
              <span className="text-[10px] font-mono bg-zinc-100 border border-zinc-200 text-zinc-700 px-2 py-0.5 rounded">[Posisi]</span>
              <span className="text-[10px] font-mono bg-zinc-100 border border-zinc-200 text-zinc-700 px-2 py-0.5 rounded">[Nama Perusahaan]</span>
              <span className="text-[10px] font-mono bg-zinc-100 border border-zinc-200 text-zinc-700 px-2 py-0.5 rounded">[Tautan_Form]</span>
              <span className="text-[10px] font-mono bg-zinc-100 border border-zinc-200 text-zinc-700 px-2 py-0.5 rounded">[Tautan_Tes]</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {templates.map(tmpl => {
              const isEditing = editingTemplateId === tmpl.id;
              return (
                <div key={tmpl.id} className="bg-white border border-zinc-200 rounded-xl p-5 shadow-3xs flex flex-col justify-between space-y-4">
                  <div className="space-y-3">
                    <div className="flex items-start justify-between border-b border-zinc-100 pb-2.5">
                      <div>
                        <h4 className="text-xs font-bold text-zinc-900 leading-snug">{tmpl.title}</h4>
                        <span className="text-[10px] font-mono text-zinc-400">ID: {tmpl.id}</span>
                      </div>
                      <span className={`text-[9px] px-2 py-0.5 rounded border font-bold uppercase ${getTemplateTypeBadge(tmpl.type)}`}>
                        {tmpl.type.replace(/_/g, ' ')}
                      </span>
                    </div>

                    {isEditing ? (
                      <div className="space-y-3">
                        {tmpl.subject !== undefined && (
                          <div className="space-y-1">
                            <label className="text-[10px] font-bold text-zinc-500 uppercase">Subjek Email</label>
                            <input
                              type="text"
                              value={editingTemplateSubject}
                              onChange={(e) => setEditingTemplateSubject(e.target.value)}
                              className="w-full text-xs px-3.5 py-2 border border-zinc-200 rounded-lg focus:outline-none focus:border-emerald-500 bg-white"
                            />
                          </div>
                        )}
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-zinc-500 uppercase">Isi Pesan Templat</label>
                          <textarea
                            rows={10}
                            value={editingTemplateContent}
                            onChange={(e) => setEditingTemplateContent(e.target.value)}
                            className="w-full text-xs font-mono p-3 border border-zinc-200 rounded-lg focus:outline-none focus:border-emerald-500 bg-zinc-50/30 leading-relaxed"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2 text-xs text-zinc-600 leading-normal">
                        {tmpl.subject && (
                          <div className="bg-zinc-50 p-2.5 rounded-lg border border-zinc-100">
                            <strong className="text-zinc-700">Subjek: </strong>
                            <span className="font-semibold text-zinc-800">{tmpl.subject}</span>
                          </div>
                        )}
                        <div className="bg-zinc-50/50 p-3.5 border border-zinc-100 rounded-xl font-mono text-[10.5px] leading-relaxed max-h-64 overflow-y-auto whitespace-pre-wrap">
                          {tmpl.content}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end pt-2">
                    {isEditing ? (
                      <div className="flex gap-2">
                        <button
                          onClick={() => setEditingTemplateId(null)}
                          className="px-3.5 py-1.5 border border-zinc-200 text-xs font-semibold rounded-lg hover:bg-zinc-50"
                        >
                          Batal
                        </button>
                        <button
                          onClick={() => handleSaveTemplate(tmpl.id)}
                          className="px-4 py-1.5 bg-emerald-600 text-white font-bold text-xs rounded-lg hover:bg-emerald-700 flex items-center gap-1 shadow-sm cursor-pointer"
                        >
                          <Save className="h-3.5 w-3.5" />
                          Simpan
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => startEditingTemplate(tmpl)}
                        className="px-3.5 py-1.5 border border-zinc-200 hover:bg-zinc-50 text-xs font-semibold text-zinc-700 rounded-lg cursor-pointer flex items-center gap-1.5"
                      >
                        <RefreshCw className="h-3 w-3 text-zinc-400 animate-spin-hover" />
                        Konfigurasi Template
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
