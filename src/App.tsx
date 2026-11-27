/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { AssessmentForm } from './components/AssessmentForm';
import { AuthModal } from './components/AuthModal';
import { DashboardView } from './components/DashboardView';
import { Footer } from './components/Footer';
import { HistoryView } from './components/HistoryView';
import { Navbar, type ActiveTab } from './components/Navbar';
import { ResultView } from './components/ResultView';
import { logoutMember } from './lib/api';
import type { AssessmentRecord, MemberProfile } from './types/pdss';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('assess');
  const [member, setMember] = useState<MemberProfile | null>(null);
  const [latestResult, setLatestResult] = useState<AssessmentRecord | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [formKey, setFormKey] = useState(0);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 5000);
  };

  const handleOpenAuth = (mode: 'login' | 'register') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  };

  const handleAuthSuccess = (loggedInMember: MemberProfile, message: string) => {
    setMember(loggedInMember);
    setAuthModalOpen(false);
    showToast(message);
  };

  const handleLogout = async () => {
    await logoutMember();
    setMember(null);
    if (activeTab === 'history') {
      setActiveTab('assess');
    }
    showToast('ออกจากระบบเรียบร้อยแล้ว');
  };

  const handleAssessmentComplete = (assessment: AssessmentRecord) => {
    setLatestResult(assessment);
    setActiveTab('result');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRetake = () => {
    setFormKey((k) => k + 1);
    setActiveTab('assess');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7FBF9] text-emerald-950">
      <Navbar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        hasResult={Boolean(latestResult)}
        member={member}
        onOpenAuth={handleOpenAuth}
        onLogout={handleLogout}
      />

      {toastMessage && (
        <div className="mx-auto w-full max-w-6xl px-4 pt-4 sm:px-6">
          <div
            className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900"
            role="status"
          >
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>{toastMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              className="rounded-lg p-1 text-emerald-800/70 hover:bg-emerald-100 hover:text-emerald-950"
              aria-label="ปิดการแจ้งเตือน"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {activeTab === 'assess' && (
          <AssessmentForm
            key={formKey}
            member={member}
            onOpenAuth={handleOpenAuth}
            onComplete={handleAssessmentComplete}
          />
        )}

        {activeTab === 'result' && latestResult && (
          <ResultView
            assessment={latestResult}
            member={member}
            onRetake={handleRetake}
            onViewHistory={() => setActiveTab('history')}
            onOpenAuth={handleOpenAuth}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView
            member={member}
            onOpenAuth={handleOpenAuth}
            onStartAssessment={handleRetake}
          />
        )}

        {activeTab === 'dashboard' && <DashboardView onStartAssessment={handleRetake} />}
      </main>

      <Footer />

      <AuthModal
        isOpen={authModalOpen}
        initialMode={authModalMode}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={handleAuthSuccess}
      />
    </div>
  );
}
