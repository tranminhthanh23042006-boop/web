import React, { useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  Check,
  Database,
  LogOut,
  Package,
  Search,
  User as UserIcon,
  X,
} from 'lucide-react';
import {
  auth,
  cancelCustomerOrder,
  ensureCustomerProfile,
  fetchAllCustomersAdmin,
  fetchCustomerOrders,
  googleProvider,
  isAdminUser,
  updateCustomerProfile,
  type CustomerProfile,
  type FlavorId,
  type OrderRecord,
} from '../firebase';
import { formatVnd, SLIDES } from '../slides';

interface AccountModalProps {
  user: User | null;
  profile: CustomerProfile | null;
  initialTab?: 'profile' | 'orders' | 'database';
  onClose: () => void;
  onProfileChange: (next: CustomerProfile | null) => void;
}

const STATUS_LABEL: Record<string, { text: string; cls: string }> = {
  pending: { text: 'Chờ xác nhận', cls: 'text-amber-300' },
  confirmed: { text: 'Đã xác nhận', cls: 'text-sky-300' },
  delivered: { text: 'Đã giao', cls: 'text-emerald-300' },
  cancelled: { text: 'Đã hủy', cls: 'text-rose-300' },
};

function flavorName(id: string): string {
  return SLIDES.find((s) => s.id === id)?.name || 'Pepsi Nguyên Bản';
}

export function AccountModal({
  user,
  profile,
  initialTab = 'profile',
  onClose,
  onProfileChange,
}: AccountModalProps) {
  const admin = isAdminUser(user);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [tab, setTab] = useState<'profile' | 'orders' | 'database'>(
    initialTab === 'database' && !admin ? 'profile' : initialTab
  );

  // Auth form fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [regCity, setRegCity] = useState('');
  const [regFlavor, setRegFlavor] = useState<FlavorId>('pepsi-classic');

  // Profile edit fields
  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [address, setAddress] = useState(profile?.address || '');
  const [city, setCity] = useState(profile?.city || '');
  const [favoriteFlavor, setFavoriteFlavor] = useState<FlavorId>(
    profile?.favoriteFlavor || 'pepsi-classic'
  );

  // Orders & Admin Customer Database state
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [customers, setCustomers] = useState<CustomerProfile[]>([]);
  const [dbLoading, setDbLoading] = useState(false);
  const [dbQuery, setDbQuery] = useState('');

  // Feedback
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName || '');
      setPhone(profile.phone || '');
      setAddress(profile.address || '');
      setCity(profile.city || '');
      setFavoriteFlavor(profile.favoriteFlavor || 'pepsi-classic');
    } else if (user) {
      setFullName(user.displayName || '');
    }
  }, [profile, user]);

  useEffect(() => {
    if (!user) return;
    if (tab === 'orders') {
      setOrdersLoading(true);
      fetchCustomerOrders(user.uid)
        .then((list) => setOrders(list))
        .catch(() => setErrorMsg('Không thể tải danh sách đơn hàng.'))
        .finally(() => setOrdersLoading(false));
    } else if (tab === 'database' && admin) {
      setDbLoading(true);
      fetchAllCustomersAdmin()
        .then((list) => setCustomers(list))
        .catch(() => setErrorMsg('Không thể tải cơ sở dữ liệu khách hàng.'))
        .finally(() => setDbLoading(false));
    }
  }, [tab, user, admin]);

  const handleGoogleAuth = async () => {
    setBusy(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const prof = await ensureCustomerProfile(cred.user);
      onProfileChange(prof);
      setSuccessMsg('Đăng nhập thành công! Thông tin khách hàng đã được đồng bộ.');
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user') {
        setErrorMsg('Bạn đã đóng cửa sổ đăng nhập Google.');
      } else {
        setErrorMsg('Không thể đăng nhập bằng Google. Vui lòng thử lại.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      if (authMode === 'login') {
        const cred = await signInWithEmailAndPassword(
          auth,
          email.trim(),
          password
        );
        if (!cred.user.emailVerified) {
          setErrorMsg(
            'Email chưa được xác minh. Vui lòng kiểm tra hộp thư xác minh hoặc dùng "Tiếp tục với Google" để truy cập ngay.'
          );
          return;
        }
        const prof = await ensureCustomerProfile(cred.user);
        onProfileChange(prof);
        setSuccessMsg('Đăng nhập thành công!');
      } else {
        if (regName.trim().length < 2) {
          setErrorMsg('Vui lòng nhập họ và tên (tối thiểu 2 ký tự).');
          return;
        }
        if (password.length < 6) {
          setErrorMsg('Mật khẩu cần tối thiểu 6 ký tự.');
          return;
        }
        const cred = await createUserWithEmailAndPassword(
          auth,
          email.trim(),
          password
        );
        await updateProfile(cred.user, { displayName: regName.trim() });
        await sendEmailVerification(cred.user);
        setSuccessMsg(
          'Đăng ký tài khoản thành công! Vui lòng mở email để xác minh tài khoản trước khi lưu hồ sơ vào cơ sở dữ liệu.'
        );
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setErrorMsg(
          'Phương thức Email/Mật khẩu chưa được bật trong Firebase Console (Authentication → Sign-in method → Email/Password). Bạn có thể bật trong Console hoặc bấm "Tiếp tục với Google" để đăng nhập & lưu khách hàng ngay.'
        );
      } else if (code === 'auth/email-already-in-use') {
        setErrorMsg('Email này đã được đăng ký. Hãy chuyển sang tab Đăng nhập.');
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        setErrorMsg('Email hoặc mật khẩu không chính xác.');
      } else if (code === 'auth/invalid-email') {
        setErrorMsg('Địa chỉ email không hợp lệ.');
      } else {
        setErrorMsg('Không thể xác thực tài khoản. Vui lòng thử lại.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setBusy(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      let saved: CustomerProfile;
      if (!profile) {
        saved = await ensureCustomerProfile(user, {
          fullName,
          phone,
          address,
          city,
          favoriteFlavor,
        });
      } else {
        saved = await updateCustomerProfile(user.uid, {
          fullName,
          phone,
          address,
          city,
          favoriteFlavor,
        });
      }
      onProfileChange(saved);
      setSuccessMsg('Đã lưu thông tin khách hàng vào cơ sở dữ liệu!');
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Không thể lưu hồ sơ khách hàng.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    if (!user) return;
    setBusy(true);
    setErrorMsg('');
    try {
      await cancelCustomerOrder(user.uid, orderId);
      setOrders((prev) =>
        prev.map((o) =>
          o.orderId === orderId ? { ...o, status: 'cancelled' } : o
        )
      );
    } catch {
      setErrorMsg('Không thể hủy đơn hàng này.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    onProfileChange(null);
    setOrders([]);
    setCustomers([]);
    setSuccessMsg('');
    setErrorMsg('');
  };

  const filteredCustomers = customers.filter((c) => {
    const q = dbQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      c.fullName.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      c.city.toLowerCase().includes(q) ||
      c.address.toLowerCase().includes(q)
    );
  });

  const dbTotalOrders = customers.reduce((s, c) => s + (c.totalOrders || 0), 0);
  const dbTotalRevenue = customers.reduce((s, c) => s + (c.totalSpent || 0), 0);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Tài khoản và cơ sở dữ liệu khách hàng Pepsi"
      className={`w-full ${
        tab === 'database' && user ? 'max-w-3xl' : 'max-w-lg'
      } max-h-[88vh] overflow-y-auto rounded-2xl border border-white/15 bg-[#060d1f]/95 p-6 text-[#eef4ff] shadow-2xl`}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 pb-4">
        <div>
          <h2
            className="text-2xl text-white"
            style={{
              fontFamily: '"Newsreader", Georgia, serif',
              fontWeight: 600,
            }}
          >
            {user ? 'Tài khoản Pepsi' : authMode === 'login' ? 'Đăng nhập' : 'Đăng ký tài khoản'}
          </h2>
          {user && (
            <p className="mt-0.5 text-xs text-[#9cb5dc]">{user.email}</p>
          )}
        </div>
        <button
          type="button"
          aria-label="Đóng"
          onClick={onClose}
          className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-white/70 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Feedback Banner */}
      {errorMsg && (
        <div className="mt-4 rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-xs leading-relaxed text-rose-200">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
          <Check className="h-4 w-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Unauthenticated View */}
      {!user ? (
        <div className="mt-5">
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-white/5 p-1">
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setErrorMsg('');
                setSuccessMsg('');
              }}
              className={`h-9 cursor-pointer rounded-lg text-sm font-medium transition ${
                authMode === 'login'
                  ? 'bg-[#1d6ef2] text-white'
                  : 'text-[#b8cbe8] hover:text-white'
              }`}
            >
              Đăng nhập
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthMode('register');
                setErrorMsg('');
                setSuccessMsg('');
              }}
              className={`h-9 cursor-pointer rounded-lg text-sm font-medium transition ${
                authMode === 'register'
                  ? 'bg-[#1d6ef2] text-white'
                  : 'text-[#b8cbe8] hover:text-white'
              }`}
            >
              Đăng ký
            </button>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleGoogleAuth}
            className="mt-4 flex h-11 w-full cursor-pointer items-center justify-center gap-2.5 rounded-full bg-white text-sm font-semibold text-[#0a1020] transition hover:bg-[#e8effc] disabled:opacity-60"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
              />
              <path
                fill="#34A853"
                d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
              />
              <path
                fill="#EA4335"
                d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>
            <span>
              {authMode === 'login'
                ? 'Đăng nhập nhanh với Google'
                : 'Đăng ký nhanh với Google'}
            </span>
          </button>

          <div className="my-4 flex items-center gap-3 text-xs text-[#8da6cc]">
            <span className="h-px flex-1 bg-white/10" />
            <span>hoặc bằng email</span>
            <span className="h-px flex-1 bg-white/10" />
          </div>

          <form onSubmit={handleEmailAuth} className="space-y-3">
            {authMode === 'register' && (
              <div>
                <label className="mb-1 block text-xs text-[#b8cbe8]">
                  Họ và tên *
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="Nguyễn Văn An"
                  className="h-10 w-full rounded-xl border border-white/15 bg-white/5 px-3 text-sm text-white placeholder-white/35 focus:border-[#60a5fa] focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs text-[#b8cbe8]">
                Email *
              </label>
              <input
                type="email"
                required
                maxLength={150}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ban@example.com"
                className="h-10 w-full rounded-xl border border-white/15 bg-white/5 px-3 text-sm text-white placeholder-white/35 focus:border-[#60a5fa] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-[#b8cbe8]">
                Mật khẩu *
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Tối thiểu 6 ký tự"
                className="h-10 w-full rounded-xl border border-white/15 bg-white/5 px-3 text-sm text-white placeholder-white/35 focus:border-[#60a5fa] focus:outline-none"
              />
            </div>

            {authMode === 'register' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs text-[#b8cbe8]">
                      Số điện thoại
                    </label>
                    <input
                      type="tel"
                      maxLength={20}
                      value={regPhone}
                      onChange={(e) => setRegPhone(e.target.value)}
                      placeholder="0901 234 567"
                      className="h-10 w-full rounded-xl border border-white/15 bg-white/5 px-3 text-sm text-white placeholder-white/35 focus:border-[#60a5fa] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-[#b8cbe8]">
                      Tỉnh / Thành phố
                    </label>
                    <input
                      type="text"
                      maxLength={80}
                      value={regCity}
                      onChange={(e) => setRegCity(e.target.value)}
                      placeholder="TP. Hồ Chí Minh"
                      className="h-10 w-full rounded-xl border border-white/15 bg-white/5 px-3 text-sm text-white placeholder-white/35 focus:border-[#60a5fa] focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#b8cbe8]">
                    Địa chỉ giao hàng
                  </label>
                  <input
                    type="text"
                    maxLength={250}
                    value={regAddress}
                    onChange={(e) => setRegAddress(e.target.value)}
                    placeholder="Số nhà, tên đường, phường/xã"
                    className="h-10 w-full rounded-xl border border-white/15 bg-white/5 px-3 text-sm text-white placeholder-white/35 focus:border-[#60a5fa] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#b8cbe8]">
                    Vị Pepsi yêu thích
                  </label>
                  <select
                    value={regFlavor}
                    onChange={(e) => setRegFlavor(e.target.value as FlavorId)}
                    className="h-10 w-full rounded-xl border border-white/15 bg-[#0c1730] px-3 text-sm text-white focus:border-[#60a5fa] focus:outline-none"
                  >
                    {SLIDES.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={busy}
              className="mt-2 h-11 w-full cursor-pointer rounded-full bg-[#1d6ef2] text-sm font-medium text-white transition hover:bg-[#1a5fd0] disabled:opacity-60"
            >
              {busy
                ? 'Đang xử lý...'
                : authMode === 'login'
                ? 'Đăng nhập bằng Email'
                : 'Tạo tài khoản khách hàng'}
            </button>
          </form>
        </div>
      ) : (
        /* Authenticated Customer Profile, Orders, and Admin Customer DB */
        <div className="mt-5">
          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-white/5 p-1">
            <button
              type="button"
              onClick={() => {
                setTab('profile');
                setErrorMsg('');
                setSuccessMsg('');
              }}
              className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium whitespace-nowrap transition ${
                tab === 'profile'
                  ? 'bg-[#1d6ef2] text-white'
                  : 'text-[#b8cbe8] hover:text-white'
              }`}
            >
              <UserIcon className="h-3.5 w-3.5" />
              Hồ sơ khách hàng
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('orders');
                setErrorMsg('');
                setSuccessMsg('');
              }}
              className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium whitespace-nowrap transition ${
                tab === 'orders'
                  ? 'bg-[#1d6ef2] text-white'
                  : 'text-[#b8cbe8] hover:text-white'
              }`}
            >
              <Package className="h-3.5 w-3.5" />
              Đơn hàng ({profile?.totalOrders ?? 0})
            </button>
            {admin && (
              <button
                type="button"
                onClick={() => {
                  setTab('database');
                  setErrorMsg('');
                  setSuccessMsg('');
                }}
                className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium whitespace-nowrap transition ${
                  tab === 'database'
                    ? 'bg-[#1d6ef2] text-white'
                    : 'text-[#b8cbe8] hover:text-white'
                }`}
              >
                <Database className="h-3.5 w-3.5" />
                CSDL Khách hàng
              </button>
            )}
          </div>

          {/* Tab 1: Customer Profile */}
          {tab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="mt-5 space-y-3.5">
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
                <div>
                  <div className="text-[11px] text-[#9cb5dc]">Tổng đơn hàng</div>
                  <div className="mt-0.5 text-lg font-semibold tabular-nums text-white">
                    {profile?.totalOrders ?? 0} đơn
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#9cb5dc]">Tổng chi tiêu</div>
                  <div className="mt-0.5 text-lg font-semibold tabular-nums text-white">
                    {formatVnd(profile?.totalSpent ?? 0)}
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs text-[#b8cbe8]">
                  Họ và tên *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="h-10 w-full rounded-xl border border-white/15 bg-white/5 px-3 text-sm text-white focus:border-[#60a5fa] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-[#b8cbe8]">
                    Số điện thoại
                  </label>
                  <input
                    type="tel"
                    maxLength={20}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0901 234 567"
                    className="h-10 w-full rounded-xl border border-white/15 bg-white/5 px-3 text-sm text-white placeholder-white/35 focus:border-[#60a5fa] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#b8cbe8]">
                    Tỉnh / Thành phố
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Hà Nội / TP.HCM"
                    className="h-10 w-full rounded-xl border border-white/15 bg-white/5 px-3 text-sm text-white placeholder-white/35 focus:border-[#60a5fa] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs text-[#b8cbe8]">
                  Địa chỉ nhận hàng
                </label>
                <input
                  type="text"
                  maxLength={250}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Số nhà, đường, quận/huyện"
                  className="h-10 w-full rounded-xl border border-white/15 bg-white/5 px-3 text-sm text-white placeholder-white/35 focus:border-[#60a5fa] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-[#b8cbe8]">
                  Hương vị Pepsi yêu thích
                </label>
                <select
                  value={favoriteFlavor}
                  onChange={(e) =>
                    setFavoriteFlavor(e.target.value as FlavorId)
                  }
                  className="h-10 w-full rounded-xl border border-white/15 bg-[#0c1730] px-3 text-sm text-white focus:border-[#60a5fa] focus:outline-none"
                >
                  {SLIDES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="h-10 flex-1 cursor-pointer rounded-full bg-[#1d6ef2] text-sm font-medium text-white transition hover:bg-[#1a5fd0] disabled:opacity-60"
                >
                  {busy ? 'Đang lưu...' : 'Lưu thông tin khách hàng'}
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border border-white/20 px-4 text-xs font-medium text-white/85 transition hover:bg-white/10"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Đăng xuất
                </button>
              </div>
            </form>
          )}

          {/* Tab 2: Customer Order History */}
          {tab === 'orders' && (
            <div className="mt-5">
              {ordersLoading ? (
                <p className="py-8 text-center text-sm text-[#9cb5dc]">
                  Đang tải lịch sử đơn hàng...
                </p>
              ) : orders.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#9cb5dc]">
                  Bạn chưa có đơn hàng Pepsi nào. Hãy chọn vị lon yêu thích và
                  đặt hàng ngay!
                </p>
              ) : (
                <div className="space-y-3">
                  {orders.map((ord) => {
                    const st = STATUS_LABEL[ord.status] || STATUS_LABEL.pending;
                    return (
                      <div
                        key={ord.orderId}
                        className="rounded-xl border border-white/10 bg-white/[0.03] p-4"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-mono text-[#9cb5dc]">
                            #{ord.orderId.slice(-8).toUpperCase()}
                          </span>
                          <span className={`font-medium ${st.cls}`}>
                            {st.text}
                          </span>
                        </div>
                        <div className="mt-2 space-y-1 text-sm text-white">
                          {ord.items.map((it, idx) => (
                            <div
                              key={`${ord.orderId}-${idx}`}
                              className="flex items-center justify-between text-xs"
                            >
                              <span>
                                {it.name} × {it.quantity}
                              </span>
                              <span className="tabular-nums text-[#b8cbe8]">
                                {formatVnd(it.unitPrice * it.quantity)}
                              </span>
                            </div>
                          ))}
                        </div>
                        <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5 text-xs">
                          <span className="truncate pr-2 text-[#9cb5dc]">
                            Giao đến: {ord.shippingAddress}
                          </span>
                          <div className="flex shrink-0 items-center gap-3">
                            <span className="font-semibold tabular-nums text-white">
                              {formatVnd(ord.totalAmount)}
                            </span>
                            {ord.status === 'pending' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleCancelOrder(ord.orderId)}
                                className="cursor-pointer text-rose-300 underline-offset-2 hover:underline"
                              >
                                Hủy đơn
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Tab 3: Customer Database (Admin View) */}
          {tab === 'database' && admin && (
            <div className="mt-5">
              <div className="grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                  <div className="text-[11px] text-[#9cb5dc]">
                    Khách hàng đã lưu
                  </div>
                  <div className="mt-0.5 text-lg font-semibold tabular-nums text-white">
                    {customers.length}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                  <div className="text-[11px] text-[#9cb5dc]">Tổng đơn hàng</div>
                  <div className="mt-0.5 text-lg font-semibold tabular-nums text-white">
                    {dbTotalOrders}
                  </div>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                  <div className="text-[11px] text-[#9cb5dc]">Tổng doanh thu</div>
                  <div className="mt-0.5 text-lg font-semibold tabular-nums text-white">
                    {formatVnd(dbTotalRevenue)}
                  </div>
                </div>
              </div>

              <div className="relative mt-4">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#8da6cc]" />
                <input
                  type="text"
                  value={dbQuery}
                  onChange={(e) => setDbQuery(e.target.value)}
                  placeholder="Tìm theo tên, email, SĐT hoặc thành phố..."
                  className="h-10 w-full rounded-xl border border-white/15 bg-white/5 pr-3 pl-9 text-sm text-white placeholder-white/40 focus:border-[#60a5fa] focus:outline-none"
                />
              </div>

              {dbLoading ? (
                <p className="py-8 text-center text-sm text-[#9cb5dc]">
                  Đang tải dữ liệu khách hàng từ Firestore...
                </p>
              ) : filteredCustomers.length === 0 ? (
                <p className="py-8 text-center text-sm text-[#9cb5dc]">
                  Chưa tìm thấy hồ sơ khách hàng phù hợp.
                </p>
              ) : (
                <div className="mt-4 overflow-x-auto rounded-xl border border-white/10">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-white/10 bg-white/[0.04] text-[#9cb5dc]">
                      <tr>
                        <th className="px-3 py-2.5 font-medium">Khách hàng</th>
                        <th className="px-3 py-2.5 font-medium">Liên hệ</th>
                        <th className="px-3 py-2.5 font-medium">Địa chỉ</th>
                        <th className="px-3 py-2.5 font-medium">Vị yêu thích</th>
                        <th className="px-3 py-2.5 text-right font-medium">
                          Đơn / Chi tiêu
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {filteredCustomers.map((c) => (
                        <tr key={c.uid} className="hover:bg-white/[0.02]">
                          <td className="px-3 py-2.5">
                            <div className="font-medium text-white">
                              {c.fullName}
                            </div>
                            <div className="text-[11px] text-[#8da6cc]">
                              {c.email}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 tabular-nums text-[#cbd5e1]">
                            {c.phone || '—'}
                          </td>
                          <td className="max-w-[180px] truncate px-3 py-2.5 text-[#cbd5e1]">
                            {[c.address, c.city].filter(Boolean).join(', ') ||
                              '—'}
                          </td>
                          <td className="px-3 py-2.5 text-[#cbd5e1]">
                            {flavorName(c.favoriteFlavor)}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums">
                            <div className="font-medium text-white">
                              {formatVnd(c.totalSpent || 0)}
                            </div>
                            <div className="text-[11px] text-[#8da6cc]">
                              {c.totalOrders || 0} đơn
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
