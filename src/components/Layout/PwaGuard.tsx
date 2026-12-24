"use client";
import { usePathname } from "next/navigation";
import React, { useEffect, useState } from "react";
import { showSystemToast } from "@/components/CustomToasts";
import { Download, Library, Smartphone, ShieldCheck } from "lucide-react";
import { motion } from "framer-motion";

export default function PwaGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [isStandalone, setIsStandalone] = useState<boolean | null>(null);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    // Check if app is in standalone mode
    const checkStandalone = () => {
      // Permanent memory for desktop app
      if (typeof window !== 'undefined' && (window.location.search.includes('electron=true') || window.location.search.includes('app=mobile'))) {
        localStorage.setItem('is_electron_app_forever', 'true');
      }

      const isElectronProtocol = typeof window !== 'undefined' && (window.location.protocol === 'app:' || window.location.protocol === 'file:');
      const isElectronPreload = typeof window !== 'undefined' && (window as any).isElectronApp === true;
      const isElectronUrlParam = typeof window !== 'undefined' && (window.location.search.includes('electron=true') || window.location.search.includes('app=mobile'));
      const isElectronUA = typeof navigator !== 'undefined' && navigator.userAgent.toLowerCase().includes('electron');
      const isElectronSaved = typeof window !== 'undefined' && localStorage.getItem('is_electron_app_forever') === 'true';
      
      const isStandaloneMode = window.matchMedia('(display-mode: standalone)').matches || 
                               (window.navigator as any).standalone === true ||
                               isElectronProtocol || isElectronPreload || isElectronUrlParam || isElectronUA || isElectronSaved || (typeof window !== "undefined" && localStorage.getItem("allow_browser_mode") === "true");
      setIsStandalone(isStandaloneMode);
    };

    checkStandalone();
    window.matchMedia('(display-mode: standalone)').addEventListener('change', checkStandalone);

    // Detect iOS
    const ua = window.navigator.userAgent;
    const isIOSDevice = /iPad|iPhone|iPod/.test(ua) && !(window as any).MSStream;
    setIsIOS(isIOSDevice);

    // Catch the install prompt
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    return () => {
      window.matchMedia('(display-mode: standalone)').removeEventListener('change', checkStandalone);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const [showIOSInstructions, setShowIOSInstructions] = useState(false);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setDeferredPrompt(null);
      }
    } else if (isIOS) {
      setShowIOSInstructions(true);
    } else {
      showSystemToast("تنبيه", "تطبيقك يعمل بالفعل في وضع ملء الشاشة.", "warning");
    }
  };

  // While checking, show nothing or a loader
  if (isStandalone === null) {
    return <div className="min-h-screen bg-gray-50 dark:bg-gray-900" />;
  }

  // If already installed and opened as app, render children normally
  if (isStandalone || pathname === '/contact' || pathname === '/login' || pathname === '/setup' || pathname === '/download') {
    return <>{children}</>;
  }

  // If in browser, show the locked landing page
  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50 dark:from-gray-900 dark:via-gray-800 dark:to-indigo-950 flex flex-col items-center justify-center p-6 text-center relative overflow-hidden">
      <div className="absolute top-[-10%] left-[-10%] w-96 h-96 bg-primary/10 rounded-full blur-3xl" />
      <div className="absolute bottom-[-10%] right-[-10%] w-96 h-96 bg-purple-500/10 rounded-full blur-3xl" />
      
      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5 }}
        className="max-w-md w-full bg-white/80 dark:bg-gray-900/80 backdrop-blur-xl p-8 rounded-3xl shadow-2xl border border-white/20 dark:border-gray-700/50 relative z-10"
      >
        <div className="w-24 h-24 bg-white dark:bg-gray-800 rounded-2xl mx-auto flex items-center justify-center shadow-lg shadow-gray-200/50 dark:shadow-black/50 mb-6 p-3 border border-gray-100 dark:border-gray-700">
            <img src="/logo.png" alt="Logo" className="w-full h-full object-contain drop-shadow-sm" />
          </div>
        
        <h1 className="text-3xl font-black text-gray-900 dark:text-white mb-2">
          laissaoui_dev_dz
        </h1>
        
        <p className="text-gray-500 dark:text-gray-400 mb-8 leading-relaxed">
          نظام إدارة المكتبة والمبيعات متوفر حصرياً عبر التطبيق المخصص. اختر نظام جهازك للتثبيت.
        </p>

        <div className="space-y-3">
          <button
            onClick={() => {
              localStorage.setItem('allow_browser_mode', 'true');
              setIsStandalone(true);
            }}
            className="w-full flex items-center justify-center gap-3 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-4 px-6 rounded-xl shadow-lg shadow-indigo-600/25 transition-all active:scale-95 cursor-pointer"
          >
            الدخول وفتح النظام في المتصفح
          </button>
          <a
            href="/download"
            className="w-full flex items-center justify-center gap-3 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-800 dark:text-white border border-gray-200 dark:border-gray-700 font-bold py-3.5 px-6 rounded-xl transition-all active:scale-95"
          >
            <Download className="w-5 h-5" />
            صفحة تحميل التطبيقات
          </a>
        </div>

        {/* iOS Instructions Panel */}
        {showIOSInstructions && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="bg-blue-50 dark:bg-blue-900/30 text-blue-800 dark:text-blue-300 p-5 rounded-xl text-sm leading-relaxed mt-4 border border-blue-200 dark:border-blue-800"
          >
            <p className="font-bold mb-3 text-base">خطوات تثبيت التطبيق على الآيفون:</p>
            <ol className="text-right list-decimal list-inside space-y-2">
              <li>افتح هذا الرابط في متصفح <strong>Safari</strong>.</li>
              <li>اضغط على زر <strong>المشاركة</strong> (المربع الذي يخرج منه سهم للأعلى) في أسفل الشاشة.</li>
              <li>مرر لأسفل واختر <strong>إضافة للشاشة الرئيسية (Add to Home Screen)</strong>.</li>
              <li>اضغط <strong>إضافة</strong> وسيظهر التطبيق على شاشتك الرئيسية.</li>
            </ol>
          </motion.div>
        )}
          
        <div className="flex items-center justify-center gap-2 text-xs text-gray-400 dark:text-gray-500 mt-6">
          <ShieldCheck className="w-4 h-4" />
          <span>تطبيق آمن ومشفر</span>
        </div>
      </motion.div>
    </div>
  );
}
