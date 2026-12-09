import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const ADMIN_EMAIL = 'tranminhthanh23042006@gmail.com';

export const VALID_FLAVORS = [
  'pepsi-classic',
  'pepsi-zero',
  'pepsi-lime',
  'pepsi-cherry',
  'pepsi-mango',
] as const;

export type FlavorId = (typeof VALID_FLAVORS)[number];

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Validate connection to Firestore on startup
async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export interface CustomerProfile {
  uid: string;
  fullName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  favoriteFlavor: FlavorId;
  role: 'customer';
  totalOrders: number;
  totalSpent: number;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface CustomerProfileInput {
  fullName: string;
  phone: string;
  address: string;
  city: string;
  favoriteFlavor: FlavorId;
}

export interface OrderLineItem {
  productId: FlavorId;
  name: string;
  quantity: number;
  unitPrice: number;
}

export type OrderStatus = 'pending' | 'confirmed' | 'delivered' | 'cancelled';

export interface OrderRecord {
  orderId: string;
  customerId: string;
  customerName: string;
  phone: string;
  shippingAddress: string;
  items: OrderLineItem[];
  totalItems: number;
  totalAmount: number;
  status: OrderStatus;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

function sanitizeText(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

function sanitizeFlavor(val: string): FlavorId {
  return (VALID_FLAVORS as readonly string[]).includes(val)
    ? (val as FlavorId)
    : 'pepsi-classic';
}

export function isAdminUser(user: User | null): boolean {
  return Boolean(
    user &&
      user.emailVerified &&
      user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );
}

export async function fetchCustomerProfile(
  uid: string
): Promise<CustomerProfile | null> {
  if (!SAFE_ID_RE.test(uid)) return null;
  const path = `customers/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'customers', uid));
    if (!snap.exists()) return null;
    return snap.data() as CustomerProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function ensureCustomerProfile(
  user: User,
  defaults?: Partial<CustomerProfileInput>
): Promise<CustomerProfile> {
  const uid = user.uid;
  const path = `customers/${uid}`;
  const existing = await fetchCustomerProfile(uid);
  if (existing) return existing;

  const fullNameRaw =
    defaults?.fullName ||
    user.displayName ||
    (user.email ? user.email.split('@')[0] : 'Khách hàng Pepsi');
  const fullName =
    sanitizeText(fullNameRaw, 100).length >= 2
      ? sanitizeText(fullNameRaw, 100)
      : 'Khách hàng Pepsi';

  const payload = {
    uid,
    fullName,
    email: sanitizeText(user.email || '', 150),
    phone: sanitizeText(defaults?.phone || '', 20),
    address: sanitizeText(defaults?.address || '', 250),
    city: sanitizeText(defaults?.city || '', 80),
    favoriteFlavor: sanitizeFlavor(defaults?.favoriteFlavor || 'pepsi-classic'),
    role: 'customer' as const,
    totalOrders: 0,
    totalSpent: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'customers', uid), payload);
    const fresh = await getDoc(doc(db, 'customers', uid));
    return (fresh.data() as CustomerProfile) || {
      ...payload,
      createdAt: null,
      updatedAt: null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCustomerProfile(
  uid: string,
  input: CustomerProfileInput
): Promise<CustomerProfile> {
  const path = `customers/${uid}`;
  const fullName = sanitizeText(input.fullName, 100);
  if (fullName.length < 2) {
    throw new Error('Họ và tên phải có ít nhất 2 ký tự.');
  }

  const patch = {
    fullName,
    phone: sanitizeText(input.phone, 20),
    address: sanitizeText(input.address, 250),
    city: sanitizeText(input.city, 80),
    favoriteFlavor: sanitizeFlavor(input.favoriteFlavor),
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(doc(db, 'customers', uid), patch);
    const fresh = await getDoc(doc(db, 'customers', uid));
    return fresh.data() as CustomerProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchCustomerOrders(uid: string): Promise<OrderRecord[]> {
  if (!SAFE_ID_RE.test(uid)) return [];
  const path = `customers/${uid}/orders`;
  try {
    const q = query(
      collection(db, 'customers', uid, 'orders'),
      where('customerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as OrderRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function placeCustomerOrder(
  user: User,
  profile: CustomerProfile | null,
  shipping: {
    customerName: string;
    phone: string;
    shippingAddress: string;
    city: string;
  },
  items: OrderLineItem[]
): Promise<OrderRecord> {
  const uid = user.uid;
  const boundedItems = items.filter((it) => it.quantity > 0).slice(0, 10);
  if (boundedItems.length === 0) {
    throw new Error('Giỏ hàng đang trống.');
  }

  const customerName = sanitizeText(shipping.customerName, 100);
  const phone = sanitizeText(shipping.phone, 20);
  const addressPart = sanitizeText(shipping.shippingAddress, 250);
  const cityPart = sanitizeText(shipping.city, 80);
  const fullShipping = sanitizeText(
    cityPart ? `${addressPart}, ${cityPart}` : addressPart,
    300
  );

  if (customerName.length < 2) {
    throw new Error('Vui lòng nhập họ tên người nhận (tối thiểu 2 ký tự).');
  }
  if (phone.length < 6) {
    throw new Error('Vui lòng nhập số điện thoại hợp lệ (tối thiểu 6 chữ số).');
  }
  if (fullShipping.length < 5) {
    throw new Error('Vui lòng nhập địa chỉ giao hàng đầy đủ.');
  }

  // Ensure parent customer profile exists and sync latest contact info
  let currentProfile = profile;
  if (!currentProfile) {
    currentProfile = await ensureCustomerProfile(user, {
      fullName: customerName,
      phone,
      address: addressPart,
      city: cityPart,
    });
  } else if (
    currentProfile.fullName !== customerName ||
    currentProfile.phone !== phone ||
    currentProfile.address !== addressPart ||
    currentProfile.city !== cityPart
  ) {
    currentProfile = await updateCustomerProfile(uid, {
      fullName: customerName,
      phone,
      address: addressPart,
      city: cityPart,
      favoriteFlavor: currentProfile.favoriteFlavor,
    });
  }

  const totalItems = boundedItems.reduce((sum, it) => sum + it.quantity, 0);
  const totalAmount = boundedItems.reduce(
    (sum, it) => sum + it.quantity * it.unitPrice,
    0
  );
  const orderId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const orderPath = `customers/${uid}/orders/${orderId}`;

  const orderDoc = {
    orderId,
    customerId: uid,
    customerName,
    phone,
    shippingAddress: fullShipping,
    items: boundedItems,
    totalItems,
    totalAmount,
    status: 'pending' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'customers', uid, 'orders', orderId), orderDoc);
    batch.update(doc(db, 'customers', uid), {
      totalOrders: increment(1),
      totalSpent: increment(totalAmount),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return {
      ...orderDoc,
      createdAt: null,
      updatedAt: null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, orderPath);
  }
}

export async function cancelCustomerOrder(
  uid: string,
  orderId: string
): Promise<void> {
  const path = `customers/${uid}/orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'customers', uid, 'orders', orderId), {
      status: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchAllCustomersAdmin(): Promise<CustomerProfile[]> {
  const path = 'customers';
  try {
    const q = query(
      collection(db, 'customers'),
      orderBy('updatedAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as CustomerProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
