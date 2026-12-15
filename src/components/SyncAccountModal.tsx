import React, { useState } from 'react';
import { Cloud, LogOut, RefreshCw, ShieldCheck, User, X } from 'lucide-react';
import { UserProgress } from '../types';
import {
  CloudAuthSession,
  loginCloudAccount,
  registerCloudAccount,
  saveAuthSession,
  syncProgressToCloud,
} from '../state/cloudSync';

interface SyncAccountModalProps {
  session: CloudAuthSession | null;
  progress: UserProgress;
  syncing: boolean;
  onAuthSuccess: (session: CloudAuthSession, mergedProgress: UserProgress) => void;
  onLogout: () => void;
  onManualSync: () => void;
}

export const SyncAccountModal: React.FC<SyncAccountModalProps> = ({
  session,
  progress,
  syncing,
  onAuthSuccess,
  onLogout,
  onManualSync,
}) => {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res =
        mode === 'register'
          ? await registerCloudAccount(username, password, progress)
          : await loginCloudAccount(username, password, progress);
      onAuthSuccess(res.session, res.progress);
      setOpen(false);
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : '通信エラーが発生しました。');
    } finally {
      setLoading(false);
    }
  };

  const handleLogoutClick = () => {
    saveAuthSession(null);
    onLogout();
    setOpen(false);
  };

  return (
    <>
      <button
        className={`sync-account-btn ${session ? 'is-synced' : ''}`}
        onClick={() => setOpen(true)}
        title={session ? `クラウド同期ON (${session.username})` : 'ログインしてスマホ・PC間で進捗を同期'}
      >
        {session ? (
          <>
            <ShieldCheck size={15} />
            <span>{session.username}</span>
          </>
        ) : (
          <>
            <Cloud size={15} />
            <span>クラウド同期</span>
          </>
        )}
      </button>

      {open && (
        <div className="modal-backdrop" onClick={() => setOpen(false)}>
          <div className="result-modal sync-modal" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close-x" onClick={() => setOpen(false)}>
              <X size={18} />
            </button>

            {session ? (
              <div className="sync-logged-in">
                <div className="install-icon-wrap sync-active-orb">
                  <ShieldCheck size={28} />
                </div>
                <h3>クラウド同期 ON</h3>
                <p className="sync-sub">
                  ユーザーID: <strong>{session.username}</strong>
                </p>
                <p className="sync-desc">
                  同じユーザーIDとパスワードでスマホ・PCからログインすると、レベル・XP・★・連続日数・バッジが自動で合体して同期されます！
                </p>
                <div className="result-actions">
                  <button
                    className="btn-primary-glow"
                    onClick={onManualSync}
                    disabled={syncing}
                  >
                    <RefreshCw size={15} className={syncing ? 'spin-icon' : ''} />
                    <span>{syncing ? '同期中...' : '今すぐ同期'}</span>
                  </button>
                  <button className="btn-secondary" onClick={handleLogoutClick}>
                    <LogOut size={15} />
                    <span>ログアウト</span>
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <div className="install-icon-wrap">
                  <User size={26} />
                </div>
                <h3>スマホ ⇄ PC クラウド同期</h3>
                <p className="sync-desc">
                  お好きなユーザーIDとパスワードを作るだけで、今のセーブデータをクラウドに保存。スマホでもPCでも続きから練習できます！
                </p>

                <div className="auth-mode-tabs">
                  <button
                    type="button"
                    className={`auth-tab ${mode === 'register' ? 'is-active' : ''}`}
                    onClick={() => { setMode('register'); setError(null); }}
                  >
                    新規登録
                  </button>
                  <button
                    type="button"
                    className={`auth-tab ${mode === 'login' ? 'is-active' : ''}`}
                    onClick={() => { setMode('login'); setError(null); }}
                  >
                    ログイン
                  </button>
                </div>

                <form className="auth-form" onSubmit={handleSubmit}>
                  <label>
                    <span>ユーザーID（半角英数字・3文字以上）</span>
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="例: rockstar_ken"
                      required
                      minLength={3}
                      maxLength={32}
                      autoComplete="username"
                    />
                  </label>
                  <label>
                    <span>パスワード（4文字以上）</span>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      required
                      minLength={4}
                      maxLength={64}
                      autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    />
                  </label>

                  {error && <div className="auth-error-box">{error}</div>}

                  <button type="submit" className="btn-primary-glow auth-submit-btn" disabled={loading}>
                    <Cloud size={16} />
                    <span>
                      {loading
                        ? '接続中...'
                        : mode === 'register'
                          ? '登録してクラウド同期をはじめる'
                          : 'ログインして同期する'}
                    </span>
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};

// Re-export helper for convenience
export { syncProgressToCloud };
