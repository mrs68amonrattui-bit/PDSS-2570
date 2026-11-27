import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2, X } from 'lucide-react';
import { ApiError, checkAvailability, loginMember, registerMember } from '../lib/api';
import type { MemberProfile } from '../types/pdss';

interface AuthModalProps {
  isOpen: boolean;
  initialMode: 'login' | 'register';
  onClose: () => void;
  onSuccess: (member: MemberProfile, message: string) => void;
}

export function AuthModal({ isOpen, initialMode, onClose, onSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Login fields
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register fields (matching MEMBER schema)
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [gender, setGender] = useState('ไม่ระบุ');
  const [birthDate, setBirthDate] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [availability, setAvailability] = useState<{
    usernameAvailable?: boolean;
    emailAvailable?: boolean;
  }>({});

  useEffect(() => {
    setMode(initialMode);
    setFormError(null);
    setFieldErrors({});
  }, [initialMode, isOpen]);

  useEffect(() => {
    if (!isOpen || mode !== 'register') return;
    const trimmedUser = username.trim();
    if (trimmedUser.length < 3) {
      setAvailability((prev) => ({ ...prev, usernameAvailable: undefined }));
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await checkAvailability({ username: trimmedUser });
        setAvailability((prev) => ({ ...prev, usernameAvailable: res.usernameAvailable }));
      } catch {
        // Ignore silent availability check failures
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [username, mode, isOpen]);

  useEffect(() => {
    if (!isOpen || mode !== 'register') return;
    const trimmedEmail = email.trim();
    if (!trimmedEmail.includes('@')) {
      setAvailability((prev) => ({ ...prev, emailAvailable: undefined }));
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await checkAvailability({ email: trimmedEmail });
        setAvailability((prev) => ({ ...prev, emailAvailable: res.emailAvailable }));
      } catch {
        // Ignore silent availability check failures
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [email, mode, isOpen]);

  if (!isOpen) return null;

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});

    if (!identifier.trim() || !loginPassword) {
      setFormError('กรุณากรอกชื่อผู้ใช้งาน/อีเมล และรหัสผ่านให้ครบถ้วน');
      return;
    }

    setSubmitting(true);
    try {
      const res = await loginMember(identifier.trim(), loginPassword);
      onSuccess(res.member, `ยินดีต้อนรับกลับ คุณ${res.member.full_name}`);
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
      } else {
        setFormError('เกิดข้อผิดพลาดในการเข้าสู่ระบบ กรุณาลองใหม่อีกครั้ง');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const localErrors: Record<string, string> = {};

    if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(username.trim())) {
      localErrors.username = 'ชื่อผู้ใช้งานต้องมี 3–30 ตัวอักษร (ภาษาอังกฤษ ตัวเลข _ . -)';
    }
    if (!fullName.trim() || fullName.trim().length < 2) {
      localErrors.full_name = 'กรุณากรอกชื่อ-นามสกุล';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      localErrors.email = 'รูปแบบอีเมลไม่ถูกต้อง';
    }
    if (password.length < 6) {
      localErrors.password = 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร';
    }
    if (password !== confirmPassword) {
      localErrors.confirmPassword = 'รหัสผ่านทั้งสองช่องไม่ตรงกัน';
    }
    if (phone.trim() && !/^[0-9+\-\s]{8,15}$/.test(phone.trim())) {
      localErrors.phone = 'เบอร์โทรศัพท์ควรเป็นตัวเลข 8–15 หลัก';
    }

    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      setFormError('กรุณาตรวจสอบข้อมูลที่กรอกให้ถูกต้องและครบถ้วน');
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const res = await registerMember({
        username: username.trim(),
        password,
        full_name: fullName.trim(),
        gender,
        birth_date: birthDate,
        email: email.trim(),
        phone: phone.trim(),
      });
      const sheetNote = res.sheets_synced
        ? ' และบันทึกข้อมูลลงชีต MEMBER เรียบร้อยแล้ว'
        : ' และบันทึกข้อมูลสมาชิกในระบบเรียบร้อยแล้ว';
      onSuccess(res.member, `สมัครสมาชิกสำเร็จ${sheetNote}`);
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
        if (err.fieldErrors) setFieldErrors(err.fieldErrors);
      } else {
        setFormError('ไม่สามารถสมัครสมาชิกได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-emerald-950/40 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="relative w-full max-w-lg rounded-2xl border border-emerald-950/10 bg-white p-6 sm:p-8 shadow-xl my-auto">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-lg text-emerald-950/60 hover:bg-emerald-50 hover:text-emerald-950"
          aria-label="ปิดหน้าต่าง"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-6">
          <h2 id="auth-modal-title" className="font-display text-2xl font-bold text-emerald-950">
            {mode === 'login' ? 'เข้าสู่ระบบสมาชิก' : 'สมัครสมาชิกใหม่'}
          </h2>
          <p className="mt-1 text-sm text-emerald-950/65">
            {mode === 'login'
              ? 'เข้าสู่ระบบเพื่อบันทึกและเรียกดูประวัติการประเมิน PDSS ย้อนหลัง'
              : 'ข้อมูลสมาชิกจะถูกเข้ารหัสอย่างปลอดภัยและบันทึกเชื่อมโยงกับตาราง MEMBER'}
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="mb-6 grid grid-cols-2 gap-1 rounded-xl bg-emerald-50 p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setFormError(null);
              setFieldErrors({});
            }}
            className={`min-h-[40px] rounded-lg text-sm font-semibold transition-colors ${
              mode === 'login'
                ? 'bg-white text-pink-600 shadow-xs'
                : 'text-emerald-900/70 hover:text-emerald-950'
            }`}
          >
            เข้าสู่ระบบ
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setFormError(null);
              setFieldErrors({});
            }}
            className={`min-h-[40px] rounded-lg text-sm font-semibold transition-colors ${
              mode === 'register'
                ? 'bg-white text-pink-600 shadow-xs'
                : 'text-emerald-900/70 hover:text-emerald-950'
            }`}
          >
            สมัครสมาชิก
          </button>
        </div>

        {formError && (
          <div
            className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800"
            role="alert"
          >
            <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 mt-0.5" aria-hidden="true" />
            <span>{formError}</span>
          </div>
        )}

        {mode === 'login' ? (
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label htmlFor="login-identifier" className="block text-sm font-medium text-emerald-950 mb-1.5">
                ชื่อผู้ใช้งาน หรือ อีเมล
              </label>
              <input
                id="login-identifier"
                type="text"
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="เช่น amonrat043 หรือ email@example.com"
                className="w-full min-h-[44px] rounded-xl border border-emerald-950/15 bg-white px-3.5 text-sm text-emerald-950 focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-500/20"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-sm font-medium text-emerald-950 mb-1.5">
                รหัสผ่าน
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="กรอกรหัสผ่านของคุณ"
                  className="w-full min-h-[44px] rounded-xl border border-emerald-950/15 bg-white px-3.5 pr-11 text-sm text-emerald-950 focus:border-pink-500 focus:outline-none focus:ring-2 focus:ring-pink-500/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-emerald-950/50 hover:text-emerald-950"
                  aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-pink-600 px-5 text-sm font-semibold text-white hover:bg-pink-700 disabled:opacity-60 transition-colors"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>เข้าสู่ระบบ</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="reg-username" className="block text-sm font-medium text-emerald-950 mb-1">
                  ชื่อผู้ใช้งาน (Username) <span className="text-pink-600">*</span>
                </label>
                <input
                  id="reg-username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="ภาษาอังกฤษ เช่น somchai_99"
                  className={`w-full min-h-[42px] rounded-xl border px-3 text-sm text-emerald-950 focus:outline-none focus:ring-2 ${
                    fieldErrors.username
                      ? 'border-rose-400 focus:ring-rose-200'
                      : 'border-emerald-950/15 focus:border-emerald-500 focus:ring-emerald-500/20'
                  }`}
                />
                {fieldErrors.username ? (
                  <p className="mt-1 text-xs text-rose-600">{fieldErrors.username}</p>
                ) : availability.usernameAvailable === true ? (
                  <p className="mt-1 flex items-center gap-1 text-xs text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> ใช้ชื่อผู้ใช้งานนี้ได้
                  </p>
                ) : availability.usernameAvailable === false ? (
                  <p className="mt-1 text-xs text-rose-600">ชื่อผู้ใช้งานนี้ถูกใช้แล้ว</p>
                ) : null}
              </div>

              <div>
                <label htmlFor="reg-fullname" className="block text-sm font-medium text-emerald-950 mb-1">
                  ชื่อ-นามสกุล <span className="text-pink-600">*</span>
                </label>
                <input
                  id="reg-fullname"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="ชื่อและนามสกุลจริง"
                  className={`w-full min-h-[42px] rounded-xl border px-3 text-sm text-emerald-950 focus:outline-none focus:ring-2 ${
                    fieldErrors.full_name
                      ? 'border-rose-400 focus:ring-rose-200'
                      : 'border-emerald-950/15 focus:border-emerald-500 focus:ring-emerald-500/20'
                  }`}
                />
                {fieldErrors.full_name && (
                  <p className="mt-1 text-xs text-rose-600">{fieldErrors.full_name}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="reg-email" className="block text-sm font-medium text-emerald-950 mb-1">
                  อีเมล <span className="text-pink-600">*</span>
                </label>
                <input
                  id="reg-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className={`w-full min-h-[42px] rounded-xl border px-3 text-sm text-emerald-950 focus:outline-none focus:ring-2 ${
                    fieldErrors.email
                      ? 'border-rose-400 focus:ring-rose-200'
                      : 'border-emerald-950/15 focus:border-emerald-500 focus:ring-emerald-500/20'
                  }`}
                />
                {fieldErrors.email ? (
                  <p className="mt-1 text-xs text-rose-600">{fieldErrors.email}</p>
                ) : availability.emailAvailable === false ? (
                  <p className="mt-1 text-xs text-rose-600">อีเมลนี้ลงทะเบียนแล้ว</p>
                ) : null}
              </div>

              <div>
                <label htmlFor="reg-phone" className="block text-sm font-medium text-emerald-950 mb-1">
                  เบอร์โทรศัพท์
                </label>
                <input
                  id="reg-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0812345678"
                  className={`w-full min-h-[42px] rounded-xl border px-3 text-sm tabular-nums text-emerald-950 focus:outline-none focus:ring-2 ${
                    fieldErrors.phone
                      ? 'border-rose-400 focus:ring-rose-200'
                      : 'border-emerald-950/15 focus:border-emerald-500 focus:ring-emerald-500/20'
                  }`}
                />
                {fieldErrors.phone && (
                  <p className="mt-1 text-xs text-rose-600">{fieldErrors.phone}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="reg-gender" className="block text-sm font-medium text-emerald-950 mb-1">
                  เพศ
                </label>
                <select
                  id="reg-gender"
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border border-emerald-950/15 bg-white px-3 text-sm text-emerald-950 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                >
                  <option value="หญิง">หญิง</option>
                  <option value="ชาย">ชาย</option>
                  <option value="อื่นๆ">อื่นๆ</option>
                  <option value="ไม่ระบุ">ไม่ระบุ</option>
                </select>
              </div>

              <div>
                <label htmlFor="reg-birthdate" className="block text-sm font-medium text-emerald-950 mb-1">
                  วันเดือนปีเกิด
                </label>
                <input
                  id="reg-birthdate"
                  type="date"
                  max={new Date().toISOString().split('T')[0]}
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl border border-emerald-950/15 bg-white px-3 text-sm tabular-nums text-emerald-950 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="reg-password" className="block text-sm font-medium text-emerald-950 mb-1">
                  รหัสผ่าน <span className="text-pink-600">*</span>
                </label>
                <input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="อย่างน้อย 6 ตัวอักษร"
                  className={`w-full min-h-[42px] rounded-xl border px-3 text-sm text-emerald-950 focus:outline-none focus:ring-2 ${
                    fieldErrors.password
                      ? 'border-rose-400 focus:ring-rose-200'
                      : 'border-emerald-950/15 focus:border-emerald-500 focus:ring-emerald-500/20'
                  }`}
                />
                {fieldErrors.password && (
                  <p className="mt-1 text-xs text-rose-600">{fieldErrors.password}</p>
                )}
              </div>

              <div>
                <label htmlFor="reg-confirm-password" className="block text-sm font-medium text-emerald-950 mb-1">
                  ยืนยันรหัสผ่าน <span className="text-pink-600">*</span>
                </label>
                <input
                  id="reg-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="กรอกรหัสผ่านอีกครั้ง"
                  className={`w-full min-h-[42px] rounded-xl border px-3 text-sm text-emerald-950 focus:outline-none focus:ring-2 ${
                    fieldErrors.confirmPassword
                      ? 'border-rose-400 focus:ring-rose-200'
                      : 'border-emerald-950/15 focus:border-emerald-500 focus:ring-emerald-500/20'
                  }`}
                />
                {fieldErrors.confirmPassword && (
                  <p className="mt-1 text-xs text-rose-600">{fieldErrors.confirmPassword}</p>
                )}
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-emerald-950/70 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={showPassword}
                onChange={(e) => setShowPassword(e.target.checked)}
                className="h-4 w-4 rounded border-emerald-300 text-pink-600 focus:ring-pink-500"
              />
              <span>แสดงรหัสผ่านที่กรอก</span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 transition-colors"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>ยืนยันการสมัครสมาชิก</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
