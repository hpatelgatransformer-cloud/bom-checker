
import React, { useState, useEffect } from 'react';
import FileUpload from '@/components/FileUpload';
import ResultTable from '@/components/ResultTable';
import GRMSTable from '@/components/GRMSTable';
import CTDetailsTable from '@/components/CTDetailsTable';
import XFMRAccessoriesTable from '@/components/XFMRAccessoriesTable';
import BOMFillerTable from '@/components/BOMFillerTable';
import SettingsModal from '@/components/SettingsModal';
import { processPdfTextWithGemini, processExcelWithGemini } from '@/services/geminiService';
import { generatePDFReport } from '@/services/reportService';
import { parseExcelToJson, parseReferenceExcel } from '@/utils/fileHelpers';
import { extractTextFromPdf } from '@/utils/pdfLoader';
import { compareDatasets } from '@/utils/comparisonHelpers';
import { ExtractionResult, GRMSResult, ComparisonMap, BOMMap } from '@/types';

const App: React.FC = () => {
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [excelFile, setExcelFile] = useState<File | null>(null);
  const [bomFile, setBomFile] = useState<File | null>(null);
  
  const [pdfResult, setPdfResult] = useState<ExtractionResult | null>(null);
  const [grmsResult, setGrmsResult] = useState<GRMSResult | null>(null);
  const [bomMap, setBomMap] = useState<BOMMap | undefined>(undefined);
  const [comparisonResult, setComparisonResult] = useState<ComparisonMap | undefined>(undefined);
  
  const [activeTab, setActiveTab] = useState<'pdf' | 'grms' | 'control' | 'bom'>('pdf');
  const [loading, setLoading] = useState<boolean>(false);
  const [progress, setProgress] = useState<{percent: number, text: string}>({ percent: 0, text: "" });
  const [error, setError] = useState<string | null>(null);

  // Search State
  const [searchTerm, setSearchTerm] = useState<string>("");

  // Private Mode State
  const [isPrivateMode, setIsPrivateMode] = useState<boolean>(false);
  const [unlockInput, setUnlockInput] = useState<string>("");

  // Settings Modal State
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);

  // Reset Key to force re-mount of file inputs
  const [resetKey, setResetKey] = useState<number>(0);

  // Auto-run comparison when datasets are available
  useEffect(() => {
    if (pdfResult && grmsResult) {
      const comparison = compareDatasets(pdfResult, grmsResult, bomMap);
      setComparisonResult(comparison);
    } else {
      setComparisonResult(undefined);
    }
  }, [pdfResult, grmsResult, bomMap]);

  // Reset search when changing tabs
  useEffect(() => {
    setSearchTerm("");
  }, [activeTab]);

  const handlePdfUpload = (file: File) => {
    setPdfFile(file);
    setPdfResult(null); 
  };

  const handleExcelUpload = (file: File) => {
    setExcelFile(file);
    setGrmsResult(null);
  };

  const handleBomUpload = (file: File) => {
    setBomFile(file);
    setBomMap(undefined);
  };

  const handleReset = () => {
    if (window.confirm("This will reload the app and clear all uploaded data. Continue?")) {
      window.location.href = window.location.origin + window.location.pathname;
    }
  };

  const processFiles = async () => {
    if (!pdfFile && !excelFile && !bomFile) return;

    setLoading(true);
    setError(null);
    setProgress({ percent: 5, text: "Initializing..." });
    
    let errorMsg = "";
    
    let currentBomMap: BOMMap | undefined = bomMap;
    if (bomFile && !bomMap) {
      try {
        currentBomMap = await parseReferenceExcel(bomFile);
        setBomMap(currentBomMap);
        setProgress(prev => ({ ...prev, percent: 10 }));
      } catch (e) {
        errorMsg += `BOM Map Error: ${e instanceof Error ? e.message : "Unknown"}. `;
      }
    }

    const tasks: Promise<void>[] = [];

    if (pdfFile && !pdfResult) {
      const pdfTask = async () => {
        try {
          setProgress(prev => ({ ...prev, percent: 15, text: "Extracting PDF text (local)..." }));
          const pages = await extractTextFromPdf(pdfFile);
          setProgress(prev => ({ ...prev, percent: 35, text: "Analyzing BOM structure..." }));
          const data = await processPdfTextWithGemini(pages);
          setPdfResult(data);
        } catch (e) {
          if (e instanceof Error && e.message === "API_KEY_MISSING") throw e;
          errorMsg += `PDF Error: ${e instanceof Error ? e.message : "Unknown error"}. `;
        }
      };
      tasks.push(pdfTask());
    }

    if (excelFile && !grmsResult) {
      const excelTask = async () => {
        try {
          const jsonData = await parseExcelToJson(excelFile);
          setProgress(prev => ({ ...prev, percent: 45, text: "Processing GRMS Excel..." }));
          const data = await processExcelWithGemini(jsonData);
          setGrmsResult(data);
        } catch (e) {
          if (e instanceof Error && e.message === "API_KEY_MISSING") throw e;
          errorMsg += `Excel Error: ${e instanceof Error ? e.message : "Unknown error"}. `;
        }
      };
      tasks.push(excelTask());
    }

    try {
      if (tasks.length > 0) {
        await Promise.all(tasks);
      }
      
      setProgress({ percent: 95, text: "Finalizing data..." });
      
      if (errorMsg) {
        setError(errorMsg);
      }
      
    } catch (err) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred");
    } finally {
      setProgress({ percent: 100, text: "Completed!" });
      setTimeout(() => {
        setLoading(false);
        setProgress({ percent: 0, text: "" });
        if (pdfResult && grmsResult) setActiveTab('control');
        else if (pdfResult) setActiveTab('pdf'); 
        else if (grmsResult) setActiveTab('grms');
      }, 600);
    }
  };

  const handleDownloadReport = () => {
    if (pdfResult && grmsResult && comparisonResult) {
      generatePDFReport(pdfResult, grmsResult, comparisonResult);
    }
  };

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (unlockInput === "1234") {
      setIsPrivateMode(false);
      setUnlockInput("");
    } else {
      alert("Incorrect password");
    }
  };

  const hasResults = pdfResult || grmsResult;
  const canDownload = pdfResult && grmsResult && comparisonResult;
  
  const missingSubParts = comparisonResult 
    ? Array.from(comparisonResult.entries()).filter(([_, item]) => item.status === 'MISSING_SUBPART')
    : [];

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-6 lg:px-8 relative">
      <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />

      {/* Private Mode Overlay */}
      {isPrivateMode && (
        <div className="fixed inset-0 bg-black z-50 flex items-center justify-center">
          <form onSubmit={handleUnlock} className="flex flex-col gap-4">
            <input 
              type="password" 
              value={unlockInput}
              onChange={(e) => setUnlockInput(e.target.value)}
              placeholder="Enter Password"
              className="bg-gray-900 border border-gray-700 text-white px-4 py-2 rounded-md outline-none focus:border-indigo-500"
              autoFocus
            />
          </form>
        </div>
      )}

      <div className="w-full max-w-[95%] mx-auto">
        
        {/* Top Controls */}
        <div className="flex justify-end mb-6 gap-3">
           {/* Settings Button */}
           <button
             onClick={() => setIsSettingsOpen(true)}
             className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold text-slate-500 hover:text-indigo-600 bg-white hover:bg-indigo-50 border border-slate-200 hover:border-indigo-200 shadow-sm transition-all"
           >
             <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
             Settings
           </button>
           
           <button 
             onClick={handleReset}
             className="group flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold text-slate-500 hover:text-red-600 bg-white hover:bg-red-50 border border-slate-200 hover:border-red-200 shadow-sm transition-all"
           >
             <svg className="w-4 h-4 group-hover:rotate-180 transition-transform duration-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
               <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
             </svg>
             Reset App
           </button>
        </div>

        {/* Upload Section: Always visible to allow incremental uploads */}
        <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-200 mb-10 transition-all">
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
             <div className="lg:col-span-5">
               <FileUpload 
                key={`pdf-${resetKey}`}
                label="1. Upload PDF (Source)" 
                accept=".pdf"
                file={pdfFile} 
                onFileSelect={handlePdfUpload}
                colorClass="blue"
              />
             </div>
             
             <div className="lg:col-span-5">
              <FileUpload 
                key={`xls-${resetKey}`}
                label="2. Upload GRMS (Excel)" 
                accept=".xlsx,.xls"
                file={excelFile} 
                onFileSelect={handleExcelUpload}
                colorClass="emerald"
              />
             </div>

             <div className="lg:col-span-2 flex flex-col justify-end h-full">
               <label className="block text-xs font-bold text-slate-500 mb-2 uppercase tracking-wide">3. BOM Map (Opt)</label>
               <div 
                 className={`
                   relative border-2 border-dashed rounded-lg p-3 flex flex-col items-center justify-center text-center cursor-pointer transition-all h-[132px]
                   ${bomFile ? 'border-purple-500 bg-purple-50' : 'border-slate-300 hover:border-purple-400 hover:bg-white'}
                 `}
                 onClick={() => document.getElementById('bom-upload')?.click()}
               >
                 <input id="bom-upload" key={`bom-${resetKey}`} type="file" accept=".xlsx,.xls" className="hidden" onChange={(e) => e.target.files && handleBomUpload(e.target.files[0])} />
                 <div className={`mb-1 p-2 rounded-full bg-white shadow-sm ${bomFile ? 'text-purple-600' : 'text-slate-400'}`}>
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                 </div>
                 <span className={`text-xs font-medium ${bomFile ? 'text-purple-700' : 'text-slate-500'}`}>
                   {bomFile ? "BOM Loaded" : "Ref Excel"}
                 </span>
                 {bomFile && <span className="text-[10px] text-purple-500 truncate max-w-full px-2">{bomFile.name}</span>}
               </div>
             </div>
          </div>

          <div className="flex justify-center mt-8">
            <button
              onClick={processFiles}
              disabled={(!pdfFile && !excelFile && !bomFile) || loading}
              className={`
                relative overflow-hidden w-full max-w-md
                px-8 py-4 rounded-full font-bold text-lg shadow-lg transition-all transform hover:-translate-y-1
                ${(!pdfFile && !excelFile && !bomFile) || loading 
                  ? 'bg-slate-200 text-slate-500 cursor-not-allowed' 
                  : 'bg-indigo-600 text-white hover:bg-indigo-700 hover:shadow-indigo-200'}
              `}
            >
              {loading && (
                <div 
                  className="absolute left-0 top-0 bottom-0 bg-indigo-400/30 transition-all duration-300 ease-out"
                  style={{ width: `${progress.percent}%` }}
                />
              )}
              
              <div className="relative z-10 flex items-center justify-center">
                {loading ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <span>{progress.text || `${progress.percent}%`}</span>
                  </>
                ) : (
                  hasResults ? "Re-Process / Add Data" : "Extract & Process Files"
                )}
              </div>
            </button>
          </div>
        </div>

        {error && (
          <div className={`max-w-4xl mx-auto mb-8 p-6 rounded-lg border-l-4 shadow-sm animate-fade-in ${
            error.includes("API_KEY_MISSING") 
              ? "bg-amber-50 border-amber-500" 
              : "bg-red-50 border-red-500"
          }`}>
            {error.includes("API_KEY_MISSING") ? (
              <div>
                <h3 className="text-lg font-bold text-amber-800 mb-2">Configuration Required</h3>
                <p className="text-amber-800 mb-4">
                  The Gemini API key is missing or not configured.
                </p>
                <button 
                  onClick={() => setIsSettingsOpen(true)}
                  className="bg-white text-amber-700 border border-amber-300 px-4 py-2 rounded font-bold text-sm hover:bg-amber-50 shadow-sm"
                >
                  Configure Manually via Settings
                </button>
              </div>
            ) : (
               <p className="text-sm text-red-700 font-medium">{error}</p>
            )}
          </div>
        )}

        {missingSubParts.length > 0 && (
          <div className="max-w-4xl mx-auto mb-8 bg-purple-50 border border-purple-200 rounded-lg p-4 shadow-sm animate-fade-in">
             <div className="flex items-start gap-3">
               <div className="p-2 bg-purple-100 rounded-full text-purple-600">
                 <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
               </div>
               <div>
                 <h3 className="text-lg font-bold text-purple-900">Missing Required Sub-Parts</h3>
                 <p className="text-sm text-purple-700 mb-2">The following sub-parts are required by Main Parts in the PDF but are missing from the GRMS Excel:</p>
                 <div className="flex flex-wrap gap-2">
                   {missingSubParts.map(([partNo, item]) => (
                     <span key={partNo} className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                       {partNo} <span className="ml-1 opacity-75">(for {item.parentPart})</span>
                     </span>
                   ))}
                 </div>
               </div>
             </div>
          </div>
        )}

        {hasResults && (
          <div className="animate-fade-in-up">
            <div className="flex flex-col md:flex-row justify-between items-center max-w-7xl mx-auto mb-6 gap-4">
              
              <div className="bg-white p-1 rounded-xl shadow-sm border border-slate-200 inline-flex flex-wrap gap-1">
                <button
                  onClick={() => setActiveTab('control')}
                  className={`px-4 py-2.5 rounded-lg text-sm font-bold transition-all ${
                    activeTab === 'control'
                      ? 'bg-amber-600 text-white shadow-md'
                      : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Control Sheet
                </button>
                <button
                  onClick={() => setActiveTab('pdf')}
                  className={`px-4 py-2.5 rounded-lg text-sm font-bold transition-all ${
                    activeTab === 'pdf'
                      ? 'bg-indigo-600 text-white shadow-md'
                      : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  PDF Data
                </button>
                <button
                  onClick={() => setActiveTab('grms')}
                  className={`px-4 py-2.5 rounded-lg text-sm font-bold transition-all ${
                    activeTab === 'grms'
                      ? 'bg-emerald-600 text-white shadow-md'
                      : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  GRMS Data
                </button>
                <button
                  onClick={() => setActiveTab('bom')}
                  className={`px-4 py-2.5 rounded-lg text-sm font-bold transition-all ${
                    activeTab === 'bom'
                      ? 'bg-purple-600 text-white shadow-md'
                      : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  BOM Filler
                </button>
              </div>

              <div className="flex-1 max-w-md w-full relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <svg className="h-5 w-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
                <input
                  type="text"
                  placeholder={`Search in ${activeTab.toUpperCase()}...`}
                  className="block w-full pl-10 pr-3 py-2.5 border border-slate-300 rounded-xl leading-5 bg-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm shadow-sm"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>

              <div className="flex items-center gap-3">
                 <button
                    onClick={() => setIsPrivateMode(true)}
                    className="flex items-center gap-2 bg-white border border-slate-300 text-slate-700 px-4 py-2.5 rounded-xl hover:bg-slate-50 transition-colors shadow-sm font-medium"
                 >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                    <span>Private</span>
                 </button>

                 {canDownload && (
                  <button 
                    onClick={handleDownloadReport}
                    className="flex items-center gap-2 bg-slate-800 text-white px-5 py-2.5 rounded-xl hover:bg-slate-900 transition-colors shadow-lg shadow-slate-200"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    Report
                  </button>
                )}
              </div>
            </div>

            <div className="min-h-[500px]">
              {activeTab === 'control' && (
                <div className="space-y-12">
                  <CTDetailsTable pdfData={pdfResult} grmsData={grmsResult} searchTerm={searchTerm} />
                  <div className="border-t-2 border-dashed border-slate-300"></div>
                  <XFMRAccessoriesTable pdfData={pdfResult} grmsData={grmsResult} searchTerm={searchTerm} />
                </div>
              )}
              
              {activeTab === 'pdf' && pdfResult && (
                <ResultTable data={pdfResult} comparisonData={comparisonResult} searchTerm={searchTerm} />
              )}

              {activeTab === 'grms' && grmsResult && (
                <GRMSTable data={grmsResult} comparisonData={comparisonResult} searchTerm={searchTerm} />
              )}

              {activeTab === 'bom' && pdfResult && (
                <BOMFillerTable data={pdfResult} searchTerm={searchTerm} />
              )}
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

export default App;
