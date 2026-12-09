import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { ArrowUpRight, Check, Minus, Plus, X } from 'lucide-react';
import {
  fetchCustomerProfile,
  placeCustomerOrder,
  type CustomerProfile,
  type OrderLineItem,
} from '../firebase';
import { formatVnd, SLIDES } from '../slides';
import { AccountModal } from './AccountModal';

export type OverlayKind =
  | null
  | { type: 'cart' }
  | { type: 'search' }
  | { type: 'learn'; slideIdx: number }
  | { type: 'account'; tab?: 'profile' | 'orders' | 'database' }
  | { type: 'info'; section: 'shop' | 'story' | 'contact' };

interface StoreOverlaysProps {
  overlay: OverlayKind;
  setOverlay: React.Dispatch<React.SetStateAction<OverlayKind>>;
  user: User | null;
  profile: CustomerProfile | null;
  onProfileChange: (next: CustomerProfile | null) => void;
  cartItems: number[];
  curSlideIdx: number;
  onUpdateCartItem: (slideIdx: number, delta: number) => void;
  onClearCart: () => void;
  onGoToSlide: (idx: number) => void;
  onShopNow: (idx: number) => void;
}

export function StoreOverlays({
  overlay,
  setOverlay,
  user,
  profile,
  onProfileChange,
  cartItems,
  curSlideIdx,
  onUpdateCartItem,
  onClearCart,
  onGoToSlide,
  onShopNow,
}: StoreOverlaysProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [shipName, setShipName] = useState('');
  const [shipPhone, setShipPhone] = useState('');
  const [shipAddress, setShipAddress] = useState('');
  const [shipCity, setShipCity] = useState('');
  const [orderBusy, setOrderBusy] = useState(false);
  const [orderError, setOrderError] = useState('');
  const [confirmedOrderId, setConfirmedOrderId] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setShipName(profile.fullName || '');
      setShipPhone(profile.phone || '');
      setShipAddress(profile.address || '');
      setShipCity(profile.city || '');
    } else if (user) {
      setShipName(user.displayName || '');
    }
  }, [profile, user]);

  useEffect(() => {
    if (overlay?.type === 'search') setSearchQuery('');
    if (overlay?.type === 'cart') {
      setOrderError('');
      setConfirmedOrderId(null);
    }
  }, [overlay]);

  if (!overlay) return null;

  const totalCartItems = cartItems.reduce((s, n) => s + n, 0);
  const cartSubtotal = cartItems.reduce(
    (sum, qty, i) => sum + qty * SLIDES[i].price,
    0
  );
  const activeSlide = SLIDES[curSlideIdx];

  const filteredSearchSlides = SLIDES.map((s, idx) => ({ s, idx })).filter(
    ({ s }) => {
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.pill.toLowerCase().includes(q) ||
        s.body.join(' ').toLowerCase().includes(q) ||
        s.notes.profile.toLowerCase().includes(q)
      );
    }
  );

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.emailVerified) {
      setOverlay({ type: 'account', tab: 'profile' });
      return;
    }

    const items: OrderLineItem[] = SLIDES.map((s, idx) => ({
      productId: s.id,
      name: s.name,
      quantity: cartItems[idx] || 0,
      unitPrice: s.price,
    })).filter((it) => it.quantity > 0);

    setOrderBusy(true);
    setOrderError('');
    try {
      const order = await placeCustomerOrder(
        user,
        profile,
        {
          customerName: shipName,
          phone: shipPhone,
          shippingAddress: shipAddress,
          city: shipCity,
        },
        items
      );
      setConfirmedOrderId(order.orderId);
      const updated = await fetchCustomerProfile(user.uid);
      if (updated) onProfileChange(updated);
      onClearCart();
    } catch (err: unknown) {
      setOrderError(
        err instanceof Error
          ? err.message
          : 'Không thể lưu đơn hàng. Vui lòng thử lại.'
      );
    } finally {
      setOrderBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{
        backgroundColor: 'rgba(2, 8, 22, 0.72)',
        backdropFilter: 'blur(8px)',
      }}
      onClick={() => setOverlay(null)}
    >
      {overlay.type === 'account' && (
        <AccountModal
          user={user}
          profile={profile}
          initialTab={overlay.tab}
          onClose={() => setOverlay(null)}
          onProfileChange={onProfileChange}
        />
      )}

      {overlay.type === 'cart' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Giỏ hàng Pepsi"
          className="max-h-[88vh] w-full max-w-md overflow-y-auto rounded-2xl border border-white/15 bg-[#060d1f]/95 p-6 text-[#eef4ff] shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <h2
              className="text-2xl text-white"
              style={{
                fontFamily: '"Newsreader", Georgia, serif',
                fontWeight: 600,
              }}
            >
              Giỏ hàng của bạn
            </h2>
            <button
              type="button"
              aria-label="Đóng giỏ hàng"
              onClick={() => setOverlay(null)}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-white/70 transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {confirmedOrderId ? (
            <div className="py-7 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-300">
                <Check className="h-6 w-6" />
              </div>
              <p className="text-base font-semibold text-white">
                Đặt hàng thành công!
              </p>
              <p className="mt-1 text-xs text-[#9cb5dc]">
                Mã đơn hàng: #{confirmedOrderId.slice(-8).toUpperCase()} — Đã
                lưu vào cơ sở dữ liệu khách hàng.
              </p>
              <div className="mt-5 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setOverlay({ type: 'account', tab: 'orders' })}
                  className="inline-flex h-10 cursor-pointer items-center justify-center rounded-full bg-[#1d6ef2] px-5 text-sm font-medium text-white transition hover:bg-[#1a5fd0]"
                >
                  Xem lịch sử đơn
                </button>
                <button
                  type="button"
                  onClick={() => setOverlay(null)}
                  className="inline-flex h-10 cursor-pointer items-center justify-center rounded-full border border-white/20 px-5 text-sm text-white/85 hover:bg-white/10"
                >
                  Đóng
                </button>
              </div>
            </div>
          ) : totalCartItems === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-[#b8cbe8]">
                Giỏ hàng đang trống. Hãy chọn vị Pepsi lon yêu thích!
              </p>
              <button
                type="button"
                onClick={() => {
                  setOverlay(null);
                  window.setTimeout(() => onShopNow(curSlideIdx), 60);
                }}
                className="mt-4 inline-flex h-10 cursor-pointer items-center justify-center rounded-full bg-[#1d6ef2] px-6 text-sm font-medium text-white transition hover:bg-[#1a5fd0]"
              >
                Thêm {activeSlide.name}
              </button>
            </div>
          ) : (
            <>
              <div className="divide-y divide-white/10 py-2">
                {SLIDES.map((s, idx) => {
                  const qty = cartItems[idx];
                  if (!qty) return null;
                  return (
                    <div
                      key={s.id}
                      className="flex items-center justify-between gap-4 py-3"
                    >
                      <button
                        type="button"
                        className="cursor-pointer text-left"
                        onClick={() => {
                          setOverlay(null);
                          onGoToSlide(idx);
                        }}
                      >
                        <div className="text-sm font-medium text-white">
                          {s.name}
                        </div>
                        <div className="text-xs tabular-nums text-[#9cb5dc]">
                          {formatVnd(s.price)} · Lon 320 ml
                        </div>
                      </button>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          aria-label={`Giảm 1 lon ${s.name}`}
                          onClick={() => onUpdateCartItem(idx, -1)}
                          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-white/15 text-white/80 transition hover:bg-white/10"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-6 text-center text-sm font-medium tabular-nums text-white">
                          {qty}
                        </span>
                        <button
                          type="button"
                          aria-label={`Tăng 1 lon ${s.name}`}
                          onClick={() => onUpdateCartItem(idx, 1)}
                          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-white/15 text-white/80 transition hover:bg-white/10"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-2 flex items-center justify-between border-t border-white/10 pt-3 text-sm">
                <span className="text-[#9cb5dc]">
                  Tạm tính ({totalCartItems} lon)
                </span>
                <span className="text-base font-semibold tabular-nums text-white">
                  {formatVnd(cartSubtotal)}
                </span>
              </div>

              {!user || !user.emailVerified ? (
                <div className="mt-5 rounded-xl border border-white/10 bg-white/[0.04] p-4 text-center">
                  <p className="text-xs leading-relaxed text-[#b8cbe8]">
                    Đăng nhập hoặc đăng ký tài khoản để lưu thông tin giao hàng
                    và theo dõi đơn hàng trong cơ sở dữ liệu.
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setOverlay({ type: 'account', tab: 'profile' })
                    }
                    className="mt-3 h-10 w-full cursor-pointer rounded-full bg-[#1d6ef2] text-sm font-medium text-white transition hover:bg-[#1a5fd0]"
                  >
                    Đăng nhập / Đăng ký để đặt hàng
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={handleCheckoutSubmit}
                  className="mt-4 space-y-2.5 border-t border-white/10 pt-4"
                >
                  <div className="text-xs font-medium text-white">
                    Thông tin giao hàng (tự động lưu vào hồ sơ)
                  </div>
                  {orderError && (
                    <div className="rounded-lg border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                      {orderError}
                    </div>
                  )}
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={100}
                    value={shipName}
                    onChange={(e) => setShipName(e.target.value)}
                    placeholder="Họ và tên người nhận *"
                    className="h-9 w-full rounded-xl border border-white/15 bg-white/5 px-3 text-xs text-white placeholder-white/40 focus:border-[#60a5fa] focus:outline-none"
                  />
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="tel"
                      required
                      minLength={6}
                      maxLength={20}
                      value={shipPhone}
                      onChange={(e) => setShipPhone(e.target.value)}
                      placeholder="Số điện thoại *"
                      className="h-9 w-full rounded-xl border border-white/15 bg-white/5 px-3 text-xs text-white placeholder-white/40 focus:border-[#60a5fa] focus:outline-none"
                    />
                    <input
                      type="text"
                      maxLength={80}
                      value={shipCity}
                      onChange={(e) => setShipCity(e.target.value)}
                      placeholder="Tỉnh / Thành phố"
                      className="h-9 w-full rounded-xl border border-white/15 bg-white/5 px-3 text-xs text-white placeholder-white/40 focus:border-[#60a5fa] focus:outline-none"
                    />
                  </div>
                  <input
                    type="text"
                    required
                    minLength={5}
                    maxLength={250}
                    value={shipAddress}
                    onChange={(e) => setShipAddress(e.target.value)}
                    placeholder="Địa chỉ nhận hàng (số nhà, đường, quận) *"
                    className="h-9 w-full rounded-xl border border-white/15 bg-white/5 px-3 text-xs text-white placeholder-white/40 focus:border-[#60a5fa] focus:outline-none"
                  />
                  <div className="flex items-center gap-2.5 pt-2">
                    <button
                      type="submit"
                      disabled={orderBusy}
                      className="h-10 flex-1 cursor-pointer rounded-full bg-[#1d6ef2] text-sm font-medium text-white transition hover:bg-[#1a5fd0] disabled:opacity-60"
                    >
                      {orderBusy ? 'Đang lưu đơn...' : 'Xác nhận đặt hàng'}
                    </button>
                    <button
                      type="button"
                      onClick={onClearCart}
                      className="h-10 cursor-pointer rounded-full border border-white/20 px-4 text-xs text-white/85 hover:bg-white/10"
                    >
                      Xóa hết
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      )}

      {overlay.type === 'search' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Tìm kiếm Pepsi"
          className="w-full max-w-md rounded-2xl border border-white/15 bg-[#060d1f]/95 p-5 text-[#eef4ff] shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center gap-3 border-b border-white/10 pb-3">
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm Pepsi Không Calo, Chanh, Anh Đào, Xoài..."
              className="w-full bg-transparent text-sm text-white placeholder-white/45 focus:outline-none"
            />
            <button
              type="button"
              aria-label="Đóng tìm kiếm"
              onClick={() => setOverlay(null)}
              className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-3 space-y-1">
            {filteredSearchSlides.length === 0 ? (
              <p className="py-4 text-center text-sm text-[#9cb5dc]">
                Không tìm thấy hương vị Pepsi phù hợp.
              </p>
            ) : (
              filteredSearchSlides.map(({ s, idx }) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setOverlay(null);
                    onGoToSlide(idx);
                  }}
                  className="flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-left transition hover:bg-white/8"
                >
                  <div>
                    <div className="text-sm font-medium text-white">
                      {s.name}{' '}
                      <span className="ml-1 text-xs font-normal tabular-nums text-[#9cb5dc]">
                        · {formatVnd(s.price)}
                      </span>
                    </div>
                    <div className="text-xs text-[#9cb5dc]">
                      {s.notes.profile}
                    </div>
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-[#60a5fa]" />
                </button>
              ))
            )}
          </div>
        </div>
      )}

      {overlay.type === 'learn' &&
        (() => {
          const s = SLIDES[overlay.slideIdx];
          return (
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`Thông tin ${s.name}`}
              className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#060d1f]/95 p-7 text-[#eef4ff] shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div
                    className="text-xs font-semibold tracking-[0.14em] uppercase"
                    style={{ color: s.pillColor }}
                  >
                    {s.pill}
                  </div>
                  <h2
                    className="mt-1 text-3xl font-black uppercase tracking-tight text-white"
                    style={{
                      fontFamily: '"Archivo", sans-serif',
                      fontStretch: '112%',
                    }}
                  >
                    {s.name}
                  </h2>
                </div>
                <button
                  type="button"
                  aria-label="Đóng chi tiết"
                  onClick={() => setOverlay(null)}
                  className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-[#b8cbe8]">
                {s.notes.story}
              </p>

              <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-white/10 pt-5 text-xs">
                <div>
                  <dt className="text-[#8da6cc]">Quy cách đóng lon</dt>
                  <dd className="mt-1 text-sm text-white">{s.notes.volume}</dd>
                </div>
                <div>
                  <dt className="text-[#8da6cc]">Năng lượng</dt>
                  <dd className="mt-1 text-sm text-white">
                    {s.notes.calories}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#8da6cc]">Hương vị đặc trưng</dt>
                  <dd className="mt-1 text-sm text-white">{s.notes.profile}</dd>
                </div>
                <div>
                  <dt className="text-[#8da6cc]">Thưởng thức</dt>
                  <dd className="mt-1 text-sm text-white">{s.notes.serving}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-[#8da6cc]">Thành phần chính</dt>
                  <dd className="mt-1 text-xs leading-relaxed text-[#cbd5e1]">
                    {s.notes.ingredients}
                  </dd>
                </div>
              </dl>

              <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-5">
                <span className="text-lg font-semibold tabular-nums text-white">
                  {formatVnd(s.price)}{' '}
                  <span className="text-xs font-normal text-[#9cb5dc]">
                    / lon
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const idx = overlay.slideIdx;
                    setOverlay(null);
                    window.setTimeout(() => onShopNow(idx), 60);
                  }}
                  className="inline-flex h-10 cursor-pointer items-center justify-center rounded-full bg-[#1d6ef2] px-6 text-sm font-medium text-white transition hover:bg-[#1a5fd0]"
                >
                  Thêm vào giỏ
                </button>
              </div>
            </div>
          );
        })()}

      {overlay.type === 'info' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Thông tin Pepsi Việt Nam"
          className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/15 bg-[#060d1f]/95 p-7 text-[#eef4ff] shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <h2
              className="text-2xl text-white"
              style={{
                fontFamily: '"Newsreader", Georgia, serif',
                fontWeight: 600,
              }}
            >
              {overlay.section === 'shop' && 'Trọn bộ Pepsi dạng lon'}
              {overlay.section === 'story' && 'Câu chuyện Pepsi'}
              {overlay.section === 'contact' && 'Liên hệ Pepsi Việt Nam'}
            </h2>
            <button
              type="button"
              aria-label="Đóng"
              onClick={() => setOverlay(null)}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {overlay.section === 'shop' && (
            <div className="mt-4 divide-y divide-white/10">
              {SLIDES.map((s, idx) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-4 py-3.5"
                >
                  <button
                    type="button"
                    className="cursor-pointer text-left"
                    onClick={() => {
                      setOverlay(null);
                      onGoToSlide(idx);
                    }}
                  >
                    <div className="text-sm font-semibold text-white">
                      {s.name}
                    </div>
                    <div className="text-xs text-[#9cb5dc]">
                      {s.notes.calories} ·{' '}
                      <span className="tabular-nums">{formatVnd(s.price)}</span>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOverlay(null);
                      if (idx !== curSlideIdx) {
                        onGoToSlide(idx);
                        window.setTimeout(() => onShopNow(idx), 520);
                      } else {
                        window.setTimeout(() => onShopNow(idx), 60);
                      }
                    }}
                    className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#1d6ef2] px-4 text-xs font-medium text-white transition hover:bg-[#1a5fd0]"
                  >
                    Mua ngay
                  </button>
                </div>
              ))}
            </div>
          )}

          {overlay.section === 'story' && (
            <div className="mt-4 space-y-3 text-sm leading-relaxed text-[#b8cbe8]">
              <p>
                Từ lon Pepsi Nguyên Bản xanh biểu tượng đến dòng Pepsi Không
                Calo, Vị Chanh, Anh Đào và Xoài nhiệt đới, mỗi lon Pepsi đều được
                nạp gas lạnh chuẩn xác để giữ trọn độ giòn bùng nổ khi bật nắp.
              </p>
              <p>
                Đăng ký tài khoản khách hàng để lưu địa chỉ giao hàng nhanh,
                chọn hương vị yêu thích và theo dõi toàn bộ lịch sử đơn hàng
                trực tuyến.
              </p>
            </div>
          )}

          {overlay.section === 'contact' && (
            <div className="mt-4 space-y-3 text-sm text-[#b8cbe8]">
              <p>
                Hỗ trợ đặt hàng trực tuyến, đại lý phân phối và giao hàng ướp
                lạnh tận nơi:
              </p>
              <div className="space-y-1 text-white">
                <div>Hotline: 1900 1220 (8:00 – 21:00)</div>
                <div>Email: chamsockhachhang@pepsivietnam.vn</div>
                <div>Địa chỉ: Quận 1, TP. Hồ Chí Minh, Việt Nam</div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
