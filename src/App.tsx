import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { User as UserIcon } from 'lucide-react';
import {
  auth,
  ensureCustomerProfile,
  fetchCustomerProfile,
  isAdminUser,
  type CustomerProfile,
} from './firebase';
import { StoreOverlays, type OverlayKind } from './components/StoreOverlays';
import { formatVnd, SLIDES, type SlideSpec } from './slides';

// Slide switch physics constants
const K = 2302;
const P = 2.4;
const OLD_COPY = 1.13;
const A = 214;
const T0 = 0.533;
const TAU = 0.197;
const CAP = 900;
const IN_ART = 0.47;
const F0 = 0.18;
const F1 = 0.82;
const END = 1.7;
const V0 = 750;
const KS = 0.07;

const AUTOPLAY_MS = 4500;
const STEP_WINDOW_MS = 1100;
const QUEUE_TTL_MS = 1600;
const FLY_DUR_MS = 1050;

interface SwitchState {
  from: number;
  to: number;
  dir: 1 | -1;
  carry: number;
  start: number;
  lastIx: number;
  swappedUi: boolean;
  hidFrom: boolean;
  fromArtGhosts: HTMLElement[];
  fromCopyGhosts: HTMLElement[];
  toArtGhosts: HTMLElement[];
  toCopyGhosts: HTMLElement[];
  rafId: number;
}

function smoothstep(x: number): number {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
}

function applyPlateSmear(
  layers: HTMLElement[],
  xDesign: number,
  L: number,
  u: number
): void {
  const n = layers.length;
  if (L < 1.5) {
    const tf = `translate3d(${xDesign * u}px,0,0)`;
    layers[0].style.transform = tf;
    layers[0].style.opacity = '1';
    for (let j = 1; j < n; j++) {
      layers[j].style.transform = tf;
      layers[j].style.opacity = '0.001';
    }
    return;
  }
  for (let j = 0; j < n; j++) {
    const off = (j / (n - 1) - 0.5) * L;
    layers[j].style.transform = `translate3d(${(xDesign + off) * u}px,0,0)`;
    layers[j].style.opacity = String(1 / (j + 1));
  }
}

function applyCopySmear(
  layers: HTMLElement[],
  xDesign: number,
  L: number,
  u: number
): void {
  const n = layers.length;
  if (L < 1.5) {
    const tf = `translate3d(${xDesign * u}px,0,0)`;
    layers[0].style.transform = tf;
    layers[0].style.opacity = '1';
    for (let j = 1; j < n; j++) {
      layers[j].style.transform = tf;
      layers[j].style.opacity = '0.001';
    }
    return;
  }
  const w = String(1 - 0.75 * Math.min(1, L / 20));
  for (let j = 0; j < n; j++) {
    const off = (j / (n - 1) - 0.5) * L;
    layers[j].style.transform = `translate3d(${(xDesign + off) * u}px,0,0)`;
    layers[j].style.opacity = w;
  }
}

export default function App() {
  const heroRef = useRef<HTMLElement | null>(null);
  const cartRef = useRef<HTMLAnchorElement | null>(null);
  const badgeRef = useRef<HTMLSpanElement | null>(null);

  const slideRefs = useRef<(HTMLElement | null)[]>([]);
  const artRefs = useRef<(HTMLDivElement | null)[]>([]);
  const mvRefs = useRef<(HTMLDivElement | null)[]>([]);
  const plateImgRefs = useRef<(HTMLImageElement | null)[]>([]);
  const copyRefs = useRef<(HTMLDivElement | null)[]>([]);
  const dashRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // Imperative slider engine state
  const curRef = useRef<number>(0);
  const curURef = useRef<number>(1);
  const swRef = useRef<SwitchState | null>(null);
  const reducedMotionRef = useRef<boolean>(false);
  const autoplayTimerRef = useRef<number | null>(null);
  const activeFlightsRef = useRef<Set<number>>(new Set());

  // Wheel / touch / step throttling state
  const lastStepAtRef = useRef<number>(-Infinity);
  const queuedStepRef = useRef<{ dir: 1 | -1; at: number } | null>(null);
  const queueTimerRef = useRef<number | null>(null);
  const wheelHistRef = useRef<number[]>([]);
  const wheelArmedRef = useRef<boolean>(true);
  const wheelDirRef = useRef<1 | -1>(1);
  const wheelLastAtRef = useRef<number>(0);

  // Firebase Auth & Customer Profile state
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<CustomerProfile | null>(null);

  // Cart & Overlay React state
  const [cartItems, setCartItems] = useState<number[]>(() =>
    SLIDES.map(() => 0)
  );
  const cartCountRef = useRef<number>(0);
  const [overlay, setOverlay] = useState<OverlayKind>(null);
  const overlayRef = useRef<OverlayKind>(null);
  const [uiSlideIdx, setUiSlideIdx] = useState<number>(0);

  useEffect(() => {
    overlayRef.current = overlay;
  }, [overlay]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser && nextUser.emailVerified) {
        try {
          const existing = await fetchCustomerProfile(nextUser.uid);
          if (existing) {
            setProfile(existing);
          } else {
            const created = await ensureCustomerProfile(nextUser);
            setProfile(created);
          }
        } catch {
          setProfile(null);
        }
      } else {
        setProfile(null);
      }
    });
    return unsubscribe;
  }, []);

  const stopAutoplay = useCallback(() => {
    if (autoplayTimerRef.current !== null) {
      window.clearTimeout(autoplayTimerRef.current);
      autoplayTimerRef.current = null;
    }
  }, []);

  const syncFixedUi = useCallback((idx: number) => {
    const hero = heroRef.current;
    if (hero) {
      hero.style.setProperty('--navInk', SLIDES[idx].navInk);
    }
    dashRefs.current.forEach((btn, i) => {
      if (!btn) return;
      const on = i === idx;
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    setUiSlideIdx(idx);
  }, []);

  const createArtGhosts = useCallback((slideIdx: number): HTMLElement[] => {
    const art = artRefs.current[slideIdx];
    const mv = mvRefs.current[slideIdx];
    if (!art || !mv) return [];

    const plateImg = mv.querySelector('img.plate');
    const mirL = mv.querySelector('i.mir.l');
    const mirR = mv.querySelector('i.mir.r');

    const ghosts: HTMLElement[] = [];
    for (let i = 0; i < 3; i++) {
      const g = document.createElement('div');
      g.className = 'mv ghost';
      g.setAttribute('aria-hidden', 'true');
      (g as HTMLElement & { inert: boolean }).inert = true;
      g.style.opacity = '0.001';

      if (plateImg) {
        const imgClone = plateImg.cloneNode(false) as HTMLImageElement;
        imgClone.alt = '';
        g.appendChild(imgClone);
      }
      if (mirL) g.appendChild(mirL.cloneNode(false));
      if (mirR) g.appendChild(mirR.cloneNode(false));

      art.appendChild(g);
      ghosts.push(g);
    }
    return ghosts;
  }, []);

  const createCopyGhosts = useCallback((slideIdx: number): HTMLElement[] => {
    const slide = slideRefs.current[slideIdx];
    const copy = copyRefs.current[slideIdx];
    if (!slide || !copy) return [];

    const ghosts: HTMLElement[] = [];
    for (let i = 0; i < 9; i++) {
      const g = copy.cloneNode(true) as HTMLElement;
      g.classList.add('ghost');
      g.setAttribute('aria-hidden', 'true');
      (g as HTMLElement & { inert: boolean }).inert = true;
      g.style.opacity = '0.001';
      g.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
      g.querySelectorAll('img').forEach((img) => img.setAttribute('alt', ''));
      g.querySelectorAll('a, button').forEach((el) =>
        el.setAttribute('tabindex', '-1')
      );
      slide.appendChild(g);
      ghosts.push(g);
    }
    return ghosts;
  }, []);

  const finishSwitch = useCallback(
    (sw: SwitchState, interrupting = false) => {
      window.cancelAnimationFrame(sw.rafId);

      for (const el of sw.fromArtGhosts) el.remove();
      for (const el of sw.fromCopyGhosts) el.remove();
      for (const el of sw.toArtGhosts) el.remove();
      for (const el of sw.toCopyGhosts) el.remove();

      const fromSlide = slideRefs.current[sw.from];
      const toSlide = slideRefs.current[sw.to];
      const fromMv = mvRefs.current[sw.from];
      const fromCopy = copyRefs.current[sw.from];
      const toMv = mvRefs.current[sw.to];
      const toCopy = copyRefs.current[sw.to];

      if (fromMv) {
        fromMv.style.transform = '';
        fromMv.style.opacity = '';
      }
      if (fromCopy) {
        fromCopy.style.transform = '';
        fromCopy.style.opacity = '';
      }
      if (toMv) {
        toMv.style.transform = '';
        toMv.style.opacity = '';
      }
      if (toCopy) {
        toCopy.style.transform = '';
        toCopy.style.opacity = '';
      }

      if (fromSlide) {
        fromSlide.classList.remove('is-on');
        fromSlide.style.visibility = 'hidden';
        fromSlide.style.opacity = '0';
        fromSlide.style.zIndex = '0';
      }

      if (toSlide) {
        toSlide.classList.add('is-on');
        toSlide.style.visibility = 'visible';
        toSlide.style.opacity = '1';
        toSlide.style.zIndex = interrupting ? '1' : '2';
      }

      if (!sw.swappedUi) {
        syncFixedUi(sw.to);
      }

      if (swRef.current === sw) {
        swRef.current = null;
      }
    },
    [syncFixedUi]
  );

  const goRef = useRef<(nextIdx: number, dir?: 1 | -1) => void>(() => {});

  const restartAutoplay = useCallback(() => {
    stopAutoplay();
    if (reducedMotionRef.current || document.hidden || overlayRef.current) {
      return;
    }
    autoplayTimerRef.current = window.setTimeout(() => {
      goRef.current((curRef.current + 1) % SLIDES.length, 1);
    }, AUTOPLAY_MS);
  }, [stopAutoplay]);

  const go = useCallback(
    (nextRaw: number, forcedDir?: 1 | -1) => {
      const n = SLIDES.length;
      const to = ((nextRaw % n) + n) % n;
      const from = curRef.current;

      restartAutoplay();
      if (to === from) return;

      const dir: 1 | -1 = forcedDir ?? (to < from ? -1 : 1);

      if (reducedMotionRef.current) {
        if (swRef.current) finishSwitch(swRef.current);
        slideRefs.current.forEach((el, i) => {
          if (!el) return;
          const active = i === to;
          el.classList.toggle('is-on', active);
          el.style.visibility = active ? 'visible' : 'hidden';
          el.style.opacity = active ? '1' : '0';
          el.style.zIndex = active ? '2' : '0';
        });
        curRef.current = to;
        syncFixedUi(to);
        return;
      }

      let carry = 0;
      if (swRef.current) {
        carry = swRef.current.lastIx;
        finishSwitch(swRef.current, true);
      }

      slideRefs.current.forEach((el, i) => {
        if (!el) return;
        if (i !== from && i !== to) {
          el.classList.remove('is-on');
          el.style.visibility = 'hidden';
          el.style.opacity = '0';
          el.style.zIndex = '0';
        }
      });

      const fromSlide = slideRefs.current[from];
      const toSlide = slideRefs.current[to];
      const fromMv = mvRefs.current[from];
      const fromCopy = copyRefs.current[from];
      const toMv = mvRefs.current[to];
      const toCopy = copyRefs.current[to];
      if (!fromSlide || !toSlide || !fromMv || !fromCopy || !toMv || !toCopy) {
        return;
      }

      fromSlide.classList.add('is-on');
      fromSlide.style.visibility = 'visible';
      fromSlide.style.opacity = '1';
      fromSlide.style.zIndex = '1';

      toSlide.classList.add('is-on');
      toSlide.style.visibility = 'visible';
      toSlide.style.opacity = '0.001';
      toSlide.style.zIndex = '2';

      curRef.current = to;

      const fromArtGhosts = createArtGhosts(from);
      const fromCopyGhosts = createCopyGhosts(from);
      const toArtGhosts = createArtGhosts(to);
      const toCopyGhosts = createCopyGhosts(to);

      const fromArtLayers = [fromMv, ...fromArtGhosts];
      const fromCopyLayers = [fromCopy, ...fromCopyGhosts];
      const toArtLayers = [toMv, ...toArtGhosts];
      const toCopyLayers = [toCopy, ...toCopyGhosts];

      const u0 = curURef.current;
      applyPlateSmear(fromArtLayers, carry * IN_ART, 0, u0);
      applyCopySmear(fromCopyLayers, carry, 0, u0);
      applyPlateSmear(toArtLayers, dir * CAP * IN_ART, 0, u0);
      applyCopySmear(toCopyLayers, dir * CAP, 0, u0);

      const sw: SwitchState = {
        from,
        to,
        dir,
        carry,
        start: performance.now(),
        lastIx: dir * CAP,
        swappedUi: false,
        hidFrom: false,
        fromArtGhosts,
        fromCopyGhosts,
        toArtGhosts,
        toCopyGhosts,
        rafId: 0,
      };
      swRef.current = sw;

      const tick = (now: number) => {
        if (swRef.current !== sw) return;
        const t = Math.max(0, (now - sw.start) / 1000);
        const u = curURef.current;

        const f = smoothstep((t - F0) / (F1 - F0));
        toSlide.style.opacity = String(Math.max(f, 0.001));

        if (f >= 0.5 && !sw.swappedUi) {
          sw.swappedUi = true;
          syncFixedUi(to);
        }

        if (f >= 1 && !sw.hidFrom) {
          sw.hidFrom = true;
          fromSlide.style.visibility = 'hidden';
        }

        if (f < 1) {
          const baseOut = dir * (-K * Math.pow(t, P));
          const vOut = t > 0 ? K * P * Math.pow(t, P - 1) : 0;

          const outArtX = baseOut + carry * IN_ART;
          const LOutArt = Math.min(220, Math.max(0, vOut - V0) * KS);
          applyPlateSmear(fromArtLayers, outArtX, LOutArt, u);

          const outCopyX = baseOut * OLD_COPY + carry;
          const vOutCopy = vOut * OLD_COPY;
          const LOutCopy = Math.min(220, Math.max(0, vOutCopy - V0) * KS);
          applyCopySmear(fromCopyLayers, outCopyX, LOutCopy, u);
        }

        const rawIx = A * Math.exp(-(t - T0) / TAU);
        const capped = rawIx >= CAP;
        const ix = capped ? CAP : rawIx;
        const inCopyX = dir * ix;
        sw.lastIx = inCopyX;

        const vInCopy = capped ? 0 : ix / TAU;
        const LInCopy = Math.min(220, Math.max(0, vInCopy - V0) * KS);
        applyCopySmear(toCopyLayers, inCopyX, LInCopy, u);

        const inArtX = dir * ix * IN_ART;
        const vInArt = vInCopy * IN_ART;
        const LInArt = Math.min(220, Math.max(0, vInArt - V0) * KS);
        applyPlateSmear(toArtLayers, inArtX, LInArt, u);

        if (t >= END) {
          finishSwitch(sw);
        } else {
          sw.rafId = window.requestAnimationFrame(tick);
        }
      };

      sw.rafId = window.requestAnimationFrame(tick);
    },
    [
      createArtGhosts,
      createCopyGhosts,
      finishSwitch,
      restartAutoplay,
      syncFixedUi,
    ]
  );

  useEffect(() => {
    goRef.current = go;
  }, [go]);

  const requestStep = useCallback(
    (dir: 1 | -1) => {
      const execStep = (stepDir: 1 | -1) => {
        const target = curRef.current + stepDir;
        if (target < 0 || target >= SLIDES.length) {
          restartAutoplay();
          return;
        }
        lastStepAtRef.current = performance.now();
        goRef.current(target, stepDir);
      };

      const now = performance.now();
      const elapsed = now - lastStepAtRef.current;

      if (elapsed >= STEP_WINDOW_MS) {
        if (queueTimerRef.current !== null) {
          window.clearTimeout(queueTimerRef.current);
          queueTimerRef.current = null;
        }
        queuedStepRef.current = null;
        execStep(dir);
        return;
      }

      queuedStepRef.current = { dir, at: now };
      if (queueTimerRef.current === null) {
        const wait = Math.max(0, STEP_WINDOW_MS - elapsed);
        queueTimerRef.current = window.setTimeout(() => {
          queueTimerRef.current = null;
          const q = queuedStepRef.current;
          queuedStepRef.current = null;
          if (q && performance.now() - q.at < QUEUE_TTL_MS) {
            execStep(q.dir);
          }
        }, wait);
      }
    },
    [restartAutoplay]
  );

  const bumpCart = useCallback((slideIdx: number, animate = true) => {
    const prevCount = cartCountRef.current;
    const nextCount = prevCount + 1;
    cartCountRef.current = nextCount;

    setCartItems((prev) => {
      const copy = [...prev];
      copy[slideIdx] = (copy[slideIdx] || 0) + 1;
      return copy;
    });

    const cartEl = cartRef.current;
    if (!cartEl) return;

    cartEl.setAttribute('aria-label', `Giỏ hàng, ${nextCount} sản phẩm`);

    let badge = badgeRef.current;
    const isFirst = prevCount === 0;
    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'badge';
      cartEl.appendChild(badge);
      badgeRef.current = badge;
    }
    badge.textContent = String(nextCount);

    if (!animate || reducedMotionRef.current) return;

    if (typeof cartEl.animate === 'function') {
      cartEl.animate(
        [
          { transform: 'scale(1, 1)', offset: 0 },
          { transform: 'scale(1.14, 0.84)', offset: 0.28 },
          { transform: 'scale(0.95, 1.08)', offset: 0.58 },
          { transform: 'scale(1.02, 0.98)', offset: 0.8 },
          { transform: 'scale(1, 1)', offset: 1 },
        ],
        { duration: 560, easing: 'ease-out' }
      );
    }

    if (typeof badge.animate === 'function') {
      badge.animate(
        [
          { transform: isFirst ? 'scale(0)' : 'scale(1)', offset: 0 },
          { transform: 'scale(1.35)', offset: 0.45 },
          { transform: 'scale(1)', offset: 1 },
        ],
        {
          duration: 420,
          easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)',
          fill: 'forwards',
        }
      );
    }
  }, []);

  const updateCartItem = useCallback((slideIdx: number, delta: number) => {
    setCartItems((prev) => {
      const next = [...prev];
      next[slideIdx] = Math.max(0, (next[slideIdx] || 0) + delta);
      const total = next.reduce((s, n) => s + n, 0);
      cartCountRef.current = total;
      const cartEl = cartRef.current;
      if (cartEl) {
        cartEl.setAttribute(
          'aria-label',
          total === 0 ? 'Giỏ hàng' : `Giỏ hàng, ${total} sản phẩm`
        );
      }
      if (total === 0 && badgeRef.current) {
        badgeRef.current.remove();
        badgeRef.current = null;
      } else if (total > 0) {
        let badge = badgeRef.current;
        if (!badge && cartEl) {
          badge = document.createElement('span');
          badge.className = 'badge';
          cartEl.appendChild(badge);
          badgeRef.current = badge;
        }
        if (badge) badge.textContent = String(total);
      }
      return next;
    });
  }, []);

  const clearCart = useCallback(() => {
    setCartItems(SLIDES.map(() => 0));
    cartCountRef.current = 0;
    if (badgeRef.current) {
      badgeRef.current.remove();
      badgeRef.current = null;
    }
    if (cartRef.current) {
      cartRef.current.setAttribute('aria-label', 'Giỏ hàng');
    }
  }, []);

  const handleShopNow = useCallback(
    (slideIdx: number, e?: React.MouseEvent) => {
      if (e) e.preventDefault();
      restartAutoplay();

      if (reducedMotionRef.current) {
        bumpCart(slideIdx, false);
        return;
      }

      const plateImg = plateImgRefs.current[slideIdx];
      const cartEl = cartRef.current;
      if (!plateImg || !cartEl) {
        bumpCart(slideIdx, true);
        return;
      }

      const imgRect = plateImg.getBoundingClientRect();
      const cartRect = cartEl.getBoundingClientRect();
      if (imgRect.width <= 0 || cartRect.width <= 0) {
        bumpCart(slideIdx, true);
        return;
      }

      const natW = plateImg.naturalWidth || 1600;
      const natH = plateImg.naturalHeight || 900;
      const imgAspect = natW / natH;
      const boxAspect = imgRect.width / imgRect.height;

      let renderedW: number;
      let renderedH: number;
      if (boxAspect > imgAspect) {
        renderedW = imgRect.width;
        renderedH = imgRect.width / imgAspect;
      } else {
        renderedH = imgRect.height;
        renderedW = imgRect.height * imgAspect;
      }

      const offsetX = (imgRect.width - renderedW) * 0.5;
      const offsetY = (imgRect.height - renderedH) * 0.42;

      const box = SLIDES[slideIdx].canBox;
      const w = box.w * renderedW;
      const h = box.h * renderedH;
      const canLeft = imgRect.left + offsetX + box.x * renderedW;
      const canTop = imgRect.top + offsetY + box.y * renderedH;

      const sx = canLeft + w / 2;
      const sy = canTop + h / 2;
      const ex = cartRect.left + cartRect.width / 2;
      const ey = cartRect.top + 0.55 * cartRect.height;

      const cx = sx + 0.8 * (ex - sx);
      const cy = Math.max(6, ey - 80);

      const fly = document.createElement('div');
      fly.className = 'fly';
      fly.style.width = `${w}px`;
      fly.style.height = `${h}px`;
      fly.style.backgroundImage = `url("${plateImg.currentSrc || plateImg.src}")`;
      fly.style.backgroundSize = `${renderedW}px ${renderedH}px`;
      fly.style.backgroundPosition = `${-box.x * renderedW}px ${-box.y * renderedH}px`;
      fly.style.transform = `translate3d(${sx - w / 2}px, ${sy - h / 2}px, 0)`;
      document.body.appendChild(fly);

      const endScale = (0.95 * cartRect.height) / h;
      const rotSign = ex >= sx ? 1 : -1;
      const startTime = performance.now();

      let rafId = 0;
      const step = (now: number) => {
        activeFlightsRef.current.delete(rafId);
        const p = Math.min(1, (now - startTime) / FLY_DUR_MS);
        const t =
          p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;

        const mt = 1 - t;
        const x = mt * mt * sx + 2 * mt * t * cx + t * t * ex;
        const y = mt * mt * sy + 2 * mt * t * cy + t * t * ey;

        const lift =
          p < 0.14
            ? 1 + 0.06 * Math.sin((p / 0.14) * (Math.PI / 2))
            : 1.06;
        const scale = lift * (1 + (endScale - 1) * Math.pow(t, 0.6));
        const rot = rotSign * 14 * Math.sin(Math.PI * t);
        const opacity = p > 0.9 ? Math.max(0, (1 - p) / 0.1) : 1;

        fly.style.transform = `translate3d(${x - w / 2}px, ${y - h / 2}px, 0) rotate(${rot}deg) scale(${scale})`;
        fly.style.opacity = String(opacity);

        if (p < 1) {
          rafId = window.requestAnimationFrame(step);
          activeFlightsRef.current.add(rafId);
        } else {
          fly.remove();
          bumpCart(slideIdx, true);
        }
      };

      rafId = window.requestAnimationFrame(step);
      activeFlightsRef.current.add(rafId);
    },
    [bumpCart, restartAutoplay]
  );

  useEffect(() => {
    const hero = heroRef.current;
    if (!hero) return;

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotionRef.current = mq.matches;

    const onMotionChange = (ev: MediaQueryListEvent) => {
      reducedMotionRef.current = ev.matches;
      if (ev.matches) stopAutoplay();
      else restartAutoplay();
    };
    mq.addEventListener('change', onMotionChange);

    const fit = () => {
      const W = hero.clientWidth || window.innerWidth;
      const H = hero.clientHeight || window.innerHeight;
      const sm = W <= 820 || H > W;
      hero.classList.toggle('sm', sm);

      let u: number;
      let ox: number;
      let oy: number;
      let nu: number;

      if (!sm) {
        const contain = Math.min(W / 1440, H / 900);
        const cover = Math.max(W / 1440, H / 900);
        nu = Math.min(W / 1440, Math.max(H / 900, 0.8));
        u = Math.min(cover, contain * 1.12, (H - 68 * nu) / 790);
        ox = (W - 1440 * u) / 2;
        oy = Math.min((H - 900 * u) / 2, H - 870 * u);
      } else {
        let copyH = 240;
        for (const el of copyRefs.current) {
          if (el && el.offsetHeight > copyH) copyH = el.offsetHeight;
        }
        const navH = 64;
        const dashH = 64;
        u = Math.max(
          0.18,
          Math.min(W / 600, (H - navH - dashH - copyH - 8) / 425)
        );
        ox = W / 2 - 728 * u;
        oy =
          navH +
          Math.max(0, (H - navH - dashH - (425 * u + copyH)) / 2) -
          80 * u;
        nu = Math.max(0.62, Math.min(W / 760, 1));
      }

      curURef.current = u;
      hero.style.setProperty('--u', `${u}px`);
      hero.style.setProperty('--ox', `${ox}px`);
      hero.style.setProperty('--oy', `${oy}px`);
      hero.style.setProperty('--nu', `${nu}px`);

      hero.classList.toggle('gx', ox > 0.5 || ox + 1440 * u < W - 0.5);
      hero.classList.toggle('gy', oy > 0.5);
    };

    fit();
    syncFixedUi(0);

    window.addEventListener('resize', fit);
    const ro = new ResizeObserver(fit);
    ro.observe(hero);

    let cancelled = false;
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) fit();
      });
    }

    const decodePromises = plateImgRefs.current.map((img) => {
      if (!img) return Promise.resolve();
      if (typeof img.decode === 'function') return img.decode().catch(() => {});
      if (img.complete) return Promise.resolve();
      return new Promise<void>((resolve) => {
        img.addEventListener('load', () => resolve(), { once: true });
        img.addEventListener('error', () => resolve(), { once: true });
      });
    });

    Promise.all(decodePromises).then(() => {
      if (!cancelled) restartAutoplay();
    });

    const onVisibility = () => {
      if (document.hidden) stopAutoplay();
      else restartAutoplay();
    };
    document.addEventListener('visibilitychange', onVisibility);

    const onWheel = (e: WheelEvent) => {
      if (overlayRef.current) return;
      e.preventDefault();

      let raw =
        Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (e.deltaMode === 1) raw *= 40;
      else if (e.deltaMode === 2) raw *= window.innerHeight;

      const a = Math.abs(raw);
      if (a < 1) return;

      const dir: 1 | -1 = raw > 0 ? 1 : -1;
      const now = performance.now();
      const inWindow = now - lastStepAtRef.current < STEP_WINDOW_MS;
      const gapLimit = inWindow ? 400 : 180;

      if (
        now - wheelLastAtRef.current > gapLimit ||
        dir !== wheelDirRef.current
      ) {
        wheelHistRef.current = [];
        wheelArmedRef.current = true;
        wheelDirRef.current = dir;
      }
      wheelLastAtRef.current = now;

      const hist = wheelHistRef.current;
      const prev = hist.length > 0 ? hist[hist.length - 1] : 0;

      if (hist.length > 0 && a < prev * 0.97) wheelArmedRef.current = true;

      const tail4 = hist.slice(-4);
      const avg4 = tail4.length
        ? tail4.reduce((s, val) => s + val, 0) / tail4.length
        : 0;

      if (
        wheelArmedRef.current &&
        (hist.length === 0 || (a > avg4 * 1.35 + 2 && a > prev * 1.1))
      ) {
        requestStep(dir);
        wheelArmedRef.current = false;
      } else if (
        hist.length >= 2 &&
        a >= avg4 * 0.98 &&
        a >= 8 &&
        now - lastStepAtRef.current >= STEP_WINDOW_MS
      ) {
        requestStep(dir);
      }

      hist.push(a);
      if (hist.length > 8) hist.shift();
    };
    hero.addEventListener('wheel', onWheel, { passive: false });

    let touchStartX = 0;
    let touchStartY = 0;
    let trackingTouch = false;

    const onTouchStart = (e: TouchEvent) => {
      if (overlayRef.current || e.touches.length !== 1) {
        trackingTouch = false;
        return;
      }
      trackingTouch = true;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (overlayRef.current) return;
      e.preventDefault();
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (
        !trackingTouch ||
        overlayRef.current ||
        e.changedTouches.length === 0
      ) {
        return;
      }
      trackingTouch = false;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      if (Math.max(Math.abs(dx), Math.abs(dy)) > 40) {
        if (Math.abs(dx) > Math.abs(dy)) requestStep(dx < 0 ? 1 : -1);
        else requestStep(dy < 0 ? 1 : -1);
      }
    };

    hero.addEventListener('touchstart', onTouchStart, { passive: true });
    hero.addEventListener('touchmove', onTouchMove, { passive: false });
    hero.addEventListener('touchend', onTouchEnd, { passive: true });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (overlayRef.current) setOverlay(null);
        return;
      }
      if (overlayRef.current) return;

      if (
        e.key === 'ArrowDown' ||
        e.key === 'ArrowRight' ||
        e.key === 'PageDown'
      ) {
        e.preventDefault();
        requestStep(1);
      } else if (
        e.key === 'ArrowUp' ||
        e.key === 'ArrowLeft' ||
        e.key === 'PageUp'
      ) {
        e.preventDefault();
        requestStep(-1);
      } else if (
        (e.key === ' ' || e.code === 'Space') &&
        e.target === document.body
      ) {
        e.preventDefault();
        requestStep(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      cancelled = true;
      mq.removeEventListener('change', onMotionChange);
      window.removeEventListener('resize', fit);
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      hero.removeEventListener('wheel', onWheel);
      hero.removeEventListener('touchstart', onTouchStart);
      hero.removeEventListener('touchmove', onTouchMove);
      hero.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('keydown', onKeyDown);
      stopAutoplay();
      if (queueTimerRef.current !== null) {
        window.clearTimeout(queueTimerRef.current);
      }
      if (swRef.current) finishSwitch(swRef.current);
      activeFlightsRef.current.forEach((id) => window.cancelAnimationFrame(id));
      activeFlightsRef.current.clear();
      document.querySelectorAll('.fly').forEach((el) => el.remove());
    };
  }, [finishSwitch, requestStep, restartAutoplay, stopAutoplay, syncFixedUi]);

  useEffect(() => {
    if (overlay) stopAutoplay();
    else restartAutoplay();
  }, [overlay, restartAutoplay, stopAutoplay]);

  const admin = isAdminUser(user);
  const accountLabel = !authReady
    ? 'Tài khoản'
    : profile?.fullName
    ? profile.fullName.split(' ').slice(-1)[0]
    : user?.displayName
    ? user.displayName.split(' ').slice(-1)[0]
    : 'Đăng nhập';

  return (
    <main
      ref={heroRef}
      className="hero"
      aria-roledescription="carousel"
      aria-label="Các dòng nước uống dạng lon Pepsi"
    >
      {/* Fixed Navigation */}
      <header className="nav">
        <a
          className="logo"
          href="#trang-chu"
          onClick={(e) => {
            e.preventDefault();
            setOverlay(null);
            go(0, -1);
          }}
        >
          Pepsi
        </a>

        <nav className="links" aria-label="Điều hướng chính">
          <a
            href="#trang-chu"
            onClick={(e) => {
              e.preventDefault();
              setOverlay(null);
              go(0, -1);
            }}
          >
            Trang chủ
          </a>
          <a
            href="#san-pham"
            onClick={(e) => {
              e.preventDefault();
              setOverlay({ type: 'info', section: 'shop' });
            }}
          >
            Sản phẩm
          </a>
          <a
            href="#cau-chuyen"
            onClick={(e) => {
              e.preventDefault();
              setOverlay({ type: 'info', section: 'story' });
            }}
          >
            Câu chuyện
          </a>
          <a
            href="#khach-hang"
            onClick={(e) => {
              e.preventDefault();
              setOverlay({
                type: 'account',
                tab: admin ? 'database' : 'profile',
              });
            }}
          >
            Khách hàng
          </a>
          <a
            href="#lien-he"
            onClick={(e) => {
              e.preventDefault();
              setOverlay({ type: 'info', section: 'contact' });
            }}
          >
            Liên hệ
          </a>
        </nav>

        <div className="actions">
          <button
            type="button"
            className="search"
            aria-label="Tìm kiếm hương vị Pepsi"
            onClick={() =>
              setOverlay((prev) =>
                prev?.type === 'search' ? null : { type: 'search' }
              )
            }
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <circle cx="10.5" cy="10.5" r="7" />
              <line x1="16" y1="16" x2="21.5" y2="21.5" />
            </svg>
          </button>

          <button
            type="button"
            className="account-btn"
            aria-label={user ? 'Tài khoản khách hàng' : 'Đăng nhập hoặc đăng ký'}
            onClick={() =>
              setOverlay((prev) =>
                prev?.type === 'account'
                  ? null
                  : { type: 'account', tab: 'profile' }
              )
            }
          >
            <UserIcon className="h-3.5 w-3.5 shrink-0" />
            <span>{accountLabel}</span>
          </button>

          <a
            ref={cartRef}
            className="cart"
            href="#gio-hang"
            aria-label="Giỏ hàng"
            onClick={(e) => {
              e.preventDefault();
              setOverlay((prev) =>
                prev?.type === 'cart' ? null : { type: 'cart' }
              );
            }}
          >
            Giỏ hàng
          </a>
        </div>
      </header>

      {/* Five Pepsi Canned Product Slides */}
      {SLIDES.map((slide: SlideSpec, i: number) => {
        const HeadingTag = i === 0 ? 'h1' : 'h2';
        const slideVars = {
          '--stage': slide.stage,
          '--ink': slide.ink,
          '--muted': slide.muted,
          '--pill': slide.pillColor,
          '--fill': slide.fill,
          '--fillInk': slide.fillInk,
          '--line': slide.line,
          '--lineInk': slide.lineInk,
          '--navInk': slide.navInk,
          '--img': `url("${slide.plateSrc}")`,
        } as React.CSSProperties;

        return (
          <section
            key={slide.id}
            ref={(el) => {
              slideRefs.current[i] = el;
            }}
            className={`slide${i === 0 ? ' is-on' : ''}`}
            style={slideVars}
            role="tabpanel"
            id={`slide-${slide.id}`}
            aria-label={slide.name}
          >
            <div
              className="art"
              ref={(el) => {
                artRefs.current[i] = el;
              }}
            >
              <div
                className="mv"
                ref={(el) => {
                  mvRefs.current[i] = el;
                }}
              >
                <img
                  ref={(el) => {
                    plateImgRefs.current[i] = el;
                  }}
                  className="plate"
                  src={slide.plateSrc}
                  alt={slide.alt}
                  width={1920}
                  height={1080}
                  decoding="async"
                  fetchPriority={i === 0 ? 'high' : 'auto'}
                  referrerPolicy="no-referrer"
                />
                <i className="mir l" aria-hidden="true" />
                <i className="mir r" aria-hidden="true" />
              </div>
            </div>

            <div
              className="copy"
              ref={(el) => {
                copyRefs.current[i] = el;
              }}
            >
              <div className="pill">{slide.pill}</div>
              <HeadingTag className="hl">
                <span>{slide.headline[0]}</span>
                <span>{slide.headline[1]}</span>
              </HeadingTag>
              <p className="body">
                <span>{slide.body[0]}</span> <span>{slide.body[1]}</span>
              </p>
              <div className="btns">
                <a
                  href={`#mua-${slide.id}`}
                  className="btn fill"
                  onClick={(e) => handleShopNow(i, e)}
                >
                  Mua ngay · {formatVnd(slide.price)}
                </a>
                <a
                  href={`#chi-tiet-${slide.id}`}
                  className="btn line"
                  onClick={(e) => {
                    e.preventDefault();
                    restartAutoplay();
                    setOverlay({ type: 'learn', slideIdx: i });
                  }}
                >
                  Tìm hiểu thêm
                </a>
              </div>
            </div>
          </section>
        );
      })}

      {/* Fixed Side Arrows */}
      <button
        id="prev"
        type="button"
        className="arrow"
        aria-label="Hương vị trước"
        onClick={() => go(curRef.current - 1, -1)}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="#0b0f18"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M15 5l-7 7 7 7" />
        </svg>
      </button>

      <button
        id="next"
        type="button"
        className="arrow"
        aria-label="Hương vị tiếp theo"
        onClick={() => go(curRef.current + 1, 1)}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="#0b0f18"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M9 5l7 7-7 7" />
        </svg>
      </button>

      {/* Fixed Slide Dashes (5 Pepsi cans) */}
      <div id="dashes" role="tablist" aria-label="Chọn dòng Pepsi">
        {SLIDES.map((slide, i) => (
          <button
            key={slide.id}
            ref={(el) => {
              dashRefs.current[i] = el;
            }}
            type="button"
            role="tab"
            className={`dash${i === 0 ? ' is-on' : ''}`}
            aria-selected={i === 0}
            aria-controls={`slide-${slide.id}`}
            aria-label={slide.name}
            onClick={() => {
              if (i !== curRef.current) {
                go(i, i < curRef.current ? -1 : 1);
              } else {
                restartAutoplay();
              }
            }}
          />
        ))}
      </div>

      {/* Overlays: Account/DB, Cart/Checkout, Search, Details, Catalog */}
      <StoreOverlays
        overlay={overlay}
        setOverlay={setOverlay}
        user={user}
        profile={profile}
        onProfileChange={setProfile}
        cartItems={cartItems}
        curSlideIdx={uiSlideIdx}
        onUpdateCartItem={updateCartItem}
        onClearCart={clearCart}
        onGoToSlide={(idx) => {
          if (idx !== curRef.current) {
            go(idx, idx < curRef.current ? -1 : 1);
          }
        }}
        onShopNow={(idx) => handleShopNow(idx)}
      />
    </main>
  );
}
