/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from 'react';
import { 
  FileText, 
  Settings2, 
  Sparkles, 
  Download, 
  Plus, 
  Trash2, 
  ChevronRight, 
  ChevronLeft,
  Loader2,
  CheckCircle2,
  AlertCircle,
  BookOpen,
  GraduationCap,
  LayoutDashboard,
  Upload,
  FileUp,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { generateQuestions, Question, QuestionParams } from './services/geminiService';
import jsPDF from 'jspdf';
import * as pdfjsLib from 'pdfjs-dist';

// Set up PDF.js worker using Vite's ?url suffix for reliable asset loading
// This avoids dynamic import errors with CDNs
import pdfWorker from 'pdfjs-dist/build/pdf.worker.mjs?url';
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

type Step = 'input' | 'config' | 'generating' | 'results';

export default function App() {
  const [step, setStep] = useState<Step>('input');
  const [material, setMaterial] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [params, setParams] = useState<Omit<QuestionParams, 'material'>>({
    count: 5,
    type: 'pilihan-ganda',
    difficulty: 'sedang',
    level: 'SMA'
  });
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      await processFile(file);
    }
  };

  const processFile = async (file: File) => {
    const fileType = file.type;
    const fileName = file.name;
    setError(null);

    try {
      setIsExtracting(true);
      if (fileType === 'text/plain') {
        const text = await file.text();
        setMaterial(text);
      } else if (fileType === 'application/pdf') {
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        let fullText = '';
        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const textContent = await page.getTextContent();
          const pageText = textContent.items.map((item: any) => item.str).join(' ');
          fullText += pageText + '\n';
        }
        setMaterial(fullText);
      } else {
        setError('Format file tidak didukung. Gunakan .txt atau .pdf');
      }
    } catch (err) {
      console.error('Error processing file:', err);
      setError('Gagal mengekstrak teks dari file.');
    } finally {
      setIsExtracting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave = () => {
    setIsDragging(false);
  };

  const onDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await processFile(file);
    }
  };

  const handleGenerate = async () => {
    if (!material.trim()) {
      setError('Mohon masukkan materi terlebih dahulu.');
      return;
    }
    setError(null);
    setLoading(true);
    setStep('generating');
    
    try {
      const result = await generateQuestions({ ...params, material });
      setQuestions(result);
      setStep('results');
    } catch (err: any) {
      setError('Terjadi kesalahan saat membuat soal. Silakan coba lagi.');
      setStep('config');
    } finally {
      setLoading(false);
    }
  };

  const handleExportPDF = () => {
    const doc = new jsPDF();
    
    // Title
    doc.setFontSize(20);
    doc.text('Bank Soal Otomatis', 105, 15, { align: 'center' });
    doc.setFontSize(10);
    doc.text(`Jenjang: ${params.level} | Kesulitan: ${params.difficulty}`, 105, 22, { align: 'center' });
    
    let yPos = 35;
    
    questions.forEach((q, index) => {
      // Check for page break
      if (yPos > 250) {
        doc.addPage();
        yPos = 20;
      }

      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      const questionLines = doc.splitTextToSize(`${index + 1}. ${q.question}`, 180);
      doc.text(questionLines, 15, yPos);
      yPos += (questionLines.length * 7);

      if (q.options && q.options.length > 0) {
        doc.setFont('helvetica', 'normal');
        q.options.forEach(opt => {
          doc.text(opt, 20, yPos);
          yPos += 7;
        });
      }
      
      yPos += 5;
    });

    // Add Answer Key on new page
    doc.addPage();
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text('Kunci Jawaban & Pembahasan', 15, 20);
    
    yPos = 30;
    questions.forEach((q, index) => {
      if (yPos > 260) {
        doc.addPage();
        yPos = 20;
      }
      
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text(`Jawaban ${index + 1}: ${q.answer}`, 15, yPos);
      yPos += 6;
      
      doc.setFont('helvetica', 'italic');
      const expLines = doc.splitTextToSize(`Pembahasan: ${q.explanation}`, 175);
      doc.text(expLines, 15, yPos);
      yPos += (expLines.length * 6) + 5;
    });

    doc.save(`Soal_${params.level}_${Date.now()}.pdf`);
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10 transition-shadow duration-300">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-blue-600 rounded-lg flex items-center justify-center text-white shadow-sm shadow-blue-200">
              <Sparkles size={18} />
            </div>
            <div>
              <h1 className="font-bold text-xl tracking-tight">SoalGen<span className="text-blue-600">.ai</span></h1>
              <p className="text-[9px] font-extrabold text-slate-400 uppercase tracking-widest leading-none">Edu-Intelligence</p>
            </div>
          </div>
          
          <nav className="hidden md:flex items-center gap-6">
            <a href="#" className="text-sm font-semibold text-slate-600 hover:text-blue-600 transition-colors">Workspace</a>
            <a href="#" className="text-sm font-semibold text-slate-600 hover:text-blue-600 transition-colors">Bank Soal</a>
            <button className="px-4 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-bold hover:bg-slate-800 transition-all shadow-sm">
              Upgrade Pro
            </button>
          </nav>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8 md:py-12">
        {/* Progress Stepper */}
        <div className="mb-12">
          <div className="flex items-center justify-between max-w-2xl mx-auto relative">
            <div className={`absolute top-1/2 left-0 w-full h-0.5 -translate-y-1/2 bg-slate-200 -z-10`} />
            <div 
              className="absolute top-1/2 left-0 h-0.5 -translate-y-1/2 bg-blue-600 transition-all duration-500 -z-10"
              style={{ width: step === 'input' ? '0%' : step === 'config' ? '33%' : step === 'generating' ? '66%' : '100%' }}
            />
            
            {[
              { id: 'input', label: 'Materi', icon: FileText },
              { id: 'config', label: 'Atur', icon: Settings2 },
              { id: 'results', label: 'Review', icon: CheckCircle2 }
            ].map((s, i) => (
              <div key={s.id} className="flex flex-col items-center">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all duration-300 ${
                  (step === s.id || (step === 'generating' && s.id === 'config') || (step === 'results' && i < 2))
                  ? 'bg-blue-600 border-blue-600 text-white shadow-lg shadow-blue-100' 
                  : 'bg-white border-slate-300 text-slate-400'
                }`}>
                  <s.icon size={18} />
                </div>
                <span className={`text-[10px] font-bold uppercase mt-2 tracking-wider ${
                  step === s.id ? 'text-blue-600' : 'text-slate-400'
                }`}>{s.label}</span>
              </div>
            ))}
          </div>
        </div>

        <AnimatePresence mode="wait">
          {step === 'input' && (
            <motion.div 
              key="input"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="max-w-3xl mx-auto"
            >
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 md:p-8">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-10 h-10 bg-blue-50 text-blue-600 rounded-lg flex items-center justify-center">
                    <BookOpen size={20} />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold tracking-tight">Langkah 1: Masukkan Materi</h2>
                    <p className="text-sm text-slate-500">Salin teks materi pelajaran atau topik soal di sini.</p>
                  </div>
                </div>

                <div 
                  onDragOver={onDragOver}
                  onDragLeave={onDragLeave}
                  onDrop={onDrop}
                  className={`relative group transition-all duration-300 rounded-2xl border-2 border-dashed ${
                    isDragging 
                    ? 'border-blue-500 bg-blue-50/50 scale-[1.01]' 
                    : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <textarea
                    className="w-full h-80 bg-transparent p-6 text-slate-700 resize-none outline-none text-base leading-relaxed placeholder:text-slate-300"
                    placeholder="Tuliskan materi di sini, atau geser file PDF/TXT untuk memuat materi secara otomatis..."
                    value={material}
                    onChange={(e) => setMaterial(e.target.value)}
                  />
                  
                  {isExtracting && (
                    <div className="absolute inset-0 bg-white/80 backdrop-blur-[2px] rounded-2xl flex flex-col items-center justify-center z-10 transition-all">
                      <div className="w-12 h-12 bg-blue-600 rounded-xl flex items-center justify-center text-white animate-bounce shadow-lg shadow-blue-100">
                        <FileUp size={24} />
                      </div>
                      <p className="mt-4 text-sm font-bold text-slate-600 animate-pulse">Mengekstrak Isi Dokumen...</p>
                    </div>
                  )}

                  {/* Upload Overlay (Floating Button) */}
                  <div className="absolute bottom-4 right-4 flex gap-2">
                    {material && (
                      <button 
                        onClick={() => setMaterial('')}
                        className="p-3 bg-white border border-slate-200 text-slate-400 hover:text-red-500 hover:border-red-100 rounded-xl transition-all shadow-sm group/btn"
                        title="Hapus Semua"
                      >
                        <Trash2 size={18} />
                      </button>
                    )}
                    <button 
                      onClick={() => fileInputRef.current?.click()}
                      className="flex items-center gap-2 px-5 py-3 bg-slate-900 text-white rounded-xl font-bold hover:bg-slate-800 transition-all shadow-lg active:scale-95"
                    >
                      <Upload size={18} />
                      <span className="text-xs uppercase tracking-wider">Upload File</span>
                    </button>
                  </div>
                  
                  <input 
                    type="file" 
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    className="hidden"
                    accept=".pdf,.txt"
                  />
                </div>

                <div className="mt-4 flex items-center justify-between px-2">
                  <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                    <FileText size={12} /> {material.length.toLocaleString()} Karakter
                  </div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                    Format: PDF, TXT
                  </div>
                </div>

                {error && (
                  <div className="mt-6 p-4 bg-red-50 border border-red-100 rounded-xl flex items-center gap-3 text-red-600 text-sm animate-in fade-in slide-in-from-top-2">
                    <AlertCircle size={18} className="shrink-0" />
                    <span className="font-medium">{error}</span>
                    <button onClick={() => setError(null)} className="ml-auto text-red-300 hover:text-red-600">
                      <X size={16} />
                    </button>
                  </div>
                )}

                <div className="mt-10 flex justify-end">
                  <button
                    onClick={() => setStep('config')}
                    disabled={!material.trim() || isExtracting}
                    className="btn-primary flex items-center gap-2 group"
                  >
                    Atur Parameter <ChevronRight size={18} className="group-hover:translate-x-1 transition-transform" />
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {step === 'config' && (
            <motion.div 
              key="config"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="max-w-3xl mx-auto"
            >
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 md:p-8">
                <div className="flex items-center gap-3 mb-8">
                  <div className="w-10 h-10 bg-slate-50 text-slate-600 rounded-lg flex items-center justify-center">
                    <Settings2 size={20} />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold tracking-tight">Langkah 2: Atur Parameter</h2>
                    <p className="text-sm text-slate-500">Sesuaikan jenis, jumlah, dan tingkat kesulitan soal.</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  {/* Question Count */}
                  <div className="space-y-3">
                    <label className="text-sm font-bold text-slate-700 block text-[10px] uppercase tracking-wider">Jumlah Soal</label>
                    <div className="flex items-center gap-2 bg-slate-50 p-2 rounded-xl border border-slate-200">
                      {[5, 10, 15, 20].map((num) => (
                        <button
                          key={num}
                          onClick={() => setParams({ ...params, count: num })}
                          className={`flex-1 py-1.5 rounded-lg text-sm font-bold transition-all ${
                            params.count === num 
                            ? 'bg-white shadow-sm text-blue-600 ring-1 ring-slate-100' 
                            : 'text-slate-400 hover:text-slate-600'
                          }`}
                        >
                          {num}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Education Level */}
                  <div className="space-y-3">
                    <label className="text-sm font-bold text-slate-700 block text-[10px] uppercase tracking-wider">Jenjang Pendidikan</label>
                    <select
                      value={params.level}
                      onChange={(e) => setParams({ ...params, level: e.target.value })}
                      className="w-full bg-slate-50 p-3 rounded-xl border border-slate-200 text-sm font-semibold focus:outline-none focus:ring-4 focus:ring-blue-500/10 transition-all"
                    >
                      <option value="SD">Sekolah Dasar (SD)</option>
                      <option value="SMP">SMP / Sederajat</option>
                      <option value="SMA">SMA / SMK / Sederajat</option>
                      <option value="Kuliah">Perguruan Tinggi</option>
                    </select>
                  </div>

                  {/* Question Type */}
                  <div className="space-y-3">
                    <label className="text-sm font-bold text-slate-700 block text-[10px] uppercase tracking-wider">Jenis Soal</label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: 'pilihan-ganda', label: 'PG' },
                        { id: 'essay', label: 'Essay' },
                        { id: 'campuran', label: 'Mix' }
                      ].map((t) => (
                        <button
                          key={t.id}
                          onClick={() => setParams({ ...params, type: t.id as any })}
                          className={`py-3 rounded-xl border text-xs font-bold transition-all ${
                            params.type === t.id 
                            ? 'border-blue-600 bg-blue-50 text-blue-600 shadow-sm shadow-blue-50' 
                            : 'border-slate-100 bg-slate-50 text-slate-400 hover:border-slate-200'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Difficulty */}
                  <div className="space-y-3">
                    <label className="text-sm font-bold text-slate-700 block text-[10px] uppercase tracking-wider">Tingkat Kesulitan</label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: 'mudah', label: 'Mudah' },
                        { id: 'sedang', label: 'Sedang' },
                        { id: 'sulit', label: 'Sulit' }
                      ].map((d) => (
                        <button
                          key={d.id}
                          onClick={() => setParams({ ...params, difficulty: d.id as any })}
                          className={`py-3 rounded-xl border text-xs font-bold transition-all ${
                            params.difficulty === d.id 
                            ? 'border-blue-600 bg-blue-50 text-blue-600 shadow-sm shadow-blue-50' 
                            : 'border-slate-100 bg-slate-50 text-slate-400 hover:border-slate-200'
                          }`}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-12 flex justify-between gap-4">
                  <button
                    onClick={() => setStep('input')}
                    className="flex items-center gap-2 px-6 py-3 border border-slate-200 text-slate-500 rounded-xl font-bold hover:bg-slate-50 transition-all active:scale-95"
                  >
                    <ChevronLeft size={18} /> Kembali
                  </button>
                  <button
                    onClick={handleGenerate}
                    className="btn-primary flex-1 flex justify-center items-center gap-2"
                  >
                     Hasilkan Soal <Sparkles size={18} />
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {step === 'generating' && (
            <motion.div 
              key="generating"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.05 }}
              className="max-w-xl mx-auto text-center"
            >
              <div className="bg-white rounded-3xl shadow-xl border border-blue-100 p-12 flex flex-col items-center">
                <div className="relative mb-8">
                  <div className="absolute inset-0 bg-blue-400 rounded-full blur-2xl opacity-20 animate-pulse" />
                  <div className="relative w-20 h-20 bg-blue-600 rounded-2xl flex items-center justify-center text-white rotate-3 animate-bounce shadow-xl shadow-blue-200">
                    <Sparkles size={40} />
                  </div>
                </div>
                <h2 className="text-2xl font-bold mb-3 tracking-tight">AI Sedang Meracik Soal...</h2>
                <p className="text-slate-500 text-sm max-w-xs mx-auto mb-8 leading-relaxed">
                  Kami sedang menganalisis materi Anda menggunakan model tingkat lanjut untuk hasil terbaik.
                </p>
                <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: "100%" }}
                    transition={{ duration: 10, ease: "linear" }}
                    className="h-full bg-blue-600"
                  />
                </div>
                <div className="mt-6 flex items-center gap-2 text-blue-600 font-bold text-[10px] uppercase tracking-widest">
                  <Loader2 className="animate-spin" size={14} /> Sinkronisasi Pengetahuan
                </div>
              </div>
            </motion.div>
          )}

          {step === 'results' && (
            <motion.div 
              key="results"
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col gap-8"
            >
              {/* Toolbar */}
              <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200 flex flex-wrap items-center justify-between gap-4 sticky top-20 z-20">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-slate-900 text-white rounded-lg flex items-center justify-center">
                    <LayoutDashboard size={18} />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm">Dashboard Hasil</h3>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wide">{questions.length} Soal Tergenerate</p>
                  </div>
                </div>
                
                <div className="flex items-center gap-3">
                  <button 
                    onClick={() => setStep('config')}
                    className="px-4 py-2 text-sm font-bold text-slate-500 hover:text-blue-600 transition-colors"
                  >
                    Ulangi
                  </button>
                  <button 
                    onClick={handleExportPDF}
                    className="btn-primary flex items-center gap-2"
                  >
                    <Download size={18} /> Export PDF
                  </button>
                </div>
              </div>

              {/* Questions List */}
              <div className="space-y-6">
                {questions.map((q, idx) => (
                  <motion.div 
                    key={q.id || idx}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.1 }}
                    className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden group"
                  >
                    <div className="p-6 border-b border-slate-100 flex gap-4">
                      <div className="shrink-0 w-8 h-8 bg-slate-50 text-slate-400 border border-slate-100 rounded-lg flex items-center justify-center font-bold text-xs text-slate-600 font-bold">
                        {idx + 1}
                      </div>
                      <div className="flex-1 space-y-4">
                        <p className="text-lg font-semibold text-slate-900 leading-tight tracking-tight">{q.question}</p>
                        
                        {q.options && q.options.length > 0 && (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {q.options.map((opt, i) => {
                              const isCorrect = q.answer.includes(opt.split('.')[0]);
                              return (
                                <div 
                                  key={i} 
                                  className={`p-3 rounded-xl border text-xs font-medium transition-all ${
                                    isCorrect 
                                    ? 'bg-blue-50 border-blue-200 text-blue-700 ring-1 ring-blue-500/10' 
                                    : 'bg-slate-50/50 border-slate-200 text-slate-600'
                                  }`}
                                >
                                  {opt}
                                </div>
                              );
                            })}
                          </div>
                        )}
                        
                        <div className="pt-4 flex flex-wrap gap-4 items-start">
                          <div className="flex-1 bg-slate-50 rounded-xl p-4 border border-slate-200">
                            <span className="text-[9px] uppercase font-bold text-slate-400 tracking-widest block mb-1">AI Solution Insight</span>
                            <p className="text-xs text-slate-700 font-medium leading-relaxed">
                              <span className="font-bold text-blue-600">Jawaban: {q.answer}</span>. {q.explanation}
                            </p>
                          </div>
                          
                          <div className="flex gap-2">
                            <button className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all" title="Edit Soal">
                              <Settings2 size={16} />
                            </button>
                            <button className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all" title="Hapus">
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>

              {/* Bottom CTA */}
              <div className="py-12 border-t border-slate-200 text-center space-y-4">
                <div className="w-12 h-1.5 bg-blue-600 mx-auto rounded-full" />
                <h4 className="font-bold text-xl tracking-tight text-slate-900">Selesaikan Dokumen Evaluasi</h4>
                <p className="text-slate-500 text-sm max-w-sm mx-auto leading-relaxed">
                  Unduh hasil kerja AI kami sekarang untuk langsung digunakan di kelas atau platform pembelajaran Anda.
                </p>
                <div className="flex justify-center gap-4 pt-4">
                  <button 
                    onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                    className="flex items-center gap-2 px-6 py-3 border border-slate-200 rounded-xl font-bold text-slate-500 hover:bg-white transition-all shadow-sm active:scale-95"
                  >
                    Naik Ke Atas
                  </button>
                  <button 
                    onClick={handleExportPDF}
                    className="btn-primary flex items-center gap-2"
                  >
                    Download Sekarang
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <footer className="bg-slate-900 text-slate-400 py-16 px-4 mt-20">
        <div className="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-12">
          <div className="space-y-6">
            <div className="flex items-center gap-2 text-white">
              <Sparkles size={24} className="text-blue-500" />
              <span className="font-bold text-2xl tracking-tighter">SoalGen.ai</span>
            </div>
            <p className="text-sm leading-relaxed text-slate-300">
              Sistem AI cerdas yang membantu pendidik menciptakan materi evaluasi secara presisi dan efisien. Berdayakan pengajaran Anda dengan automasi pintar.
            </p>
          </div>
          
          <div className="space-y-4 pt-2">
            <h5 className="font-bold text-white text-xs uppercase tracking-widest">Platform</h5>
            <ul className="space-y-3 text-sm">
              <li><a href="#" className="hover:text-blue-400 transition-colors">Generator Soal</a></li>
              <li><a href="#" className="hover:text-blue-400 transition-colors">Analisis Kurikulum</a></li>
              <li><a href="#" className="hover:text-blue-400 transition-colors">API Dokumentasi</a></li>
            </ul>
          </div>
          
          <div className="space-y-4 pt-2">
            <h5 className="font-bold text-white text-xs uppercase tracking-widest">Support</h5>
            <ul className="space-y-3 text-sm">
              <li><a href="#" className="hover:text-blue-400 transition-colors">Pusat Bantuan</a></li>
              <li><a href="#" className="hover:text-blue-400 transition-colors">Syarat & Ketentuan</a></li>
              <li><a href="#" className="hover:text-blue-400 transition-colors">Hubungi Kami</a></li>
            </ul>
          </div>
        </div>
        <div className="max-w-5xl mx-auto pt-16 mt-16 border-t border-slate-800 flex flex-wrap justify-between items-center gap-4 text-[10px] uppercase font-bold tracking-widest text-slate-500">
          <p>&copy; {new Date().getFullYear()} SoalGen AI. Crafted for Excellence.</p>
          <div className="flex gap-6">
            <a href="#" className="hover:text-white transition-colors">Privacy Policy</a>
            <a href="#" className="hover:text-white transition-colors">Security</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
