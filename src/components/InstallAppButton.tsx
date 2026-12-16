import React, { useEffect, useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const InstallAppButton: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    if (standalone) {
      setIsInstalled(true);
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setShowGuide(false);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  if (isInstalled) return null;

  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isIosChrome = isIos && /CriOS\//i.test(navigator.userAgent);

  const handleClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        className="install-app-btn"
        onClick={handleClick}
        title="スマホやPCのホーム画面に追加してアプリのように起動"
      >
        <Smartphone size={15} />
        <span>ホーム画面に追加</span>
      </button>

      {showGuide && (
        <div className="modal-backdrop" onClick={() => setShowGuide(false)}>
          <div className="result-modal install-modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close-x" onClick={() => setShowGuide(false)}>
              <X size={18} />
            </button>
            <div className="install-icon-wrap">
              <Download size={28} />
            </div>
            <h3>ホーム画面に追加してアプリ化</h3>
            {isIos ? (
              <ol className="install-steps">
                <li>
                  {isIosChrome ? 'Chrome のアドレスバー右側の' : 'お使いのブラウザの'} <strong>共有ボタン <Share size={13} style={{ display: 'inline', verticalAlign: 'middle' }} /></strong> をタップ
                </li>
                <li>
                  メニューから <strong>「ホーム画面に追加」</strong> を選択
                </li>
                <li>
                  右上の <strong>「追加」</strong> をタップすると、ホーム画面からフルスクリーンで起動できます！
                </li>
              </ol>
            ) : (
              <ol className="install-steps">
                <li>
                  ブラウザ右上のメニュー（<strong>⋮</strong> またはアドレスバー右端のインストールアイコン）を開く
                </li>
                <li>
                  <strong>「ホーム画面に追加」</strong> または <strong>「アプリをインストール」</strong> を選択
                </li>
                <li>
                  アイコンが追加され、スマホアプリのように1タップで起動できます！
                </li>
              </ol>
            )}
            <button className="btn-primary-glow" onClick={() => setShowGuide(false)}>
              OK、わかった！
            </button>
          </div>
        </div>
      )}
    </>
  );
};
