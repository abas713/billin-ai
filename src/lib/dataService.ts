import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  onSnapshot,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  DEFAULT_GATEWAYS,
  DEFAULT_WA_TEMPLATE,
  formatDateKey,
  formatMonthKey,
  sanitizeId,
  type AppSetting,
  type Customer,
  type Expense,
  type FtthNode,
  type Invoice,
  type NetworkDevice,
  type ServicePackage,
  type Ticket,
  type Transaction,
  type UserProfile,
  type UserRole,
  type WaLog,
} from '../types';

export function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `${prefix}-${Date.now().toString(36).toUpperCase()}-${rand}`;
}

export async function ensureUserProfile(firebaseUser: {
  uid: string;
  email: string | null;
  displayName: string | null;
  emailVerified: boolean;
}): Promise<UserProfile> {
  const ref = doc(db, 'users', firebaseUser.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const isAdminEmail =
      firebaseUser.emailVerified && firebaseUser.email === BOOTSTRAPPED_ADMIN_EMAIL;
    const role: UserRole = isAdminEmail ? 'admin' : 'pelanggan';
    const payload = {
      uid: firebaseUser.uid,
      displayName: (firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Pengguna').slice(0, 120),
      email: (firebaseUser.email || 'user@nusantaranet.id').slice(0, 160),
      role,
      phone: '',
      address: '',
      status: 'aktif' as const,
      partnerCode: role === 'admin' ? 'HQ-ADMIN' : '',
      commissionRate: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return {
      ...payload,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${firebaseUser.uid}`);
  }
}

export async function updateOwnProfile(
  uid: string,
  data: { displayName: string; phone: string; address: string },
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: data.displayName.slice(0, 120),
      phone: data.phone.slice(0, 32),
      address: data.address.slice(0, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function updateUserRole(
  uid: string,
  updates: { role: UserRole; status: 'aktif' | 'nonaktif'; partnerCode?: string; commissionRate?: number },
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      role: updates.role,
      status: updates.status,
      partnerCode: (updates.partnerCode || '').slice(0, 40),
      commissionRate: Math.max(0, Math.min(100, Number(updates.commissionRate || 0))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export function subscribeCollection<T extends { id: string }>(
  colName: string,
  role: UserRole,
  uid: string,
  onData: (items: T[]) => void,
  maxItems = 100,
): Unsubscribe {
  const isStaff = role === 'admin' || role === 'teknisi' || role === 'marketing' || role === 'mitra';
  let q;
  if (colName === 'customers' || colName === 'invoices' || colName === 'transactions' || colName === 'tickets') {
    const ownerField = colName === 'customers' ? 'ownerUid' : 'customerOwnerUid';
    q = isStaff
      ? query(collection(db, colName), limit(maxItems))
      : query(collection(db, colName), where(ownerField, '==', uid), limit(maxItems));
  } else if (colName === 'packages') {
    q = query(collection(db, colName), where('active', 'in', [true, false]), limit(maxItems));
  } else if (colName === 'expenses') {
    q = query(collection(db, colName), where('amount', '>=', 0), limit(maxItems));
  } else if (colName === 'ftth_nodes') {
    q = query(collection(db, colName), where('nodeType', 'in', ['OLT', 'ODC', 'ODP', 'ONT']), limit(maxItems));
  } else if (colName === 'network_devices') {
    q = query(collection(db, colName), where('deviceType', 'in', ['MikroTik', 'RADIUS']), limit(maxItems));
  } else if (colName === 'wa_logs') {
    q = query(collection(db, colName), where('triggerType', 'in', ['H-3', 'H-0', 'H+3_isolir', 'manual']), limit(maxItems));
  } else {
    q = query(collection(db, colName), limit(maxItems));
  }

  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<T, 'id'>) }) as T);
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, colName);
    },
  );
}

export async function fetchAllUsers(): Promise<UserProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(100)));
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function fetchAppSetting(): Promise<AppSetting | null> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'company'));
    return snap.exists() ? (snap.data() as AppSetting) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'settings/company');
  }
}

export async function saveAppSetting(setting: Partial<AppSetting>): Promise<void> {
  try {
    const ref = doc(db, 'settings', 'company');
    const existing = await getDoc(ref);
    const merged: Record<string, unknown> = {
      ispName: (setting.ispName ?? 'NusantaraNet Fiber').slice(0, 120),
      tagline: (setting.tagline ?? 'Internet Cepat & Stabil Tanpa Batas').slice(0, 200),
      phone: (setting.phone ?? '0812-3456-7890').slice(0, 40),
      address: (setting.address ?? 'Jl. Sudirman No. 45, Jakarta Selatan').slice(0, 300),
      waTemplate: (setting.waTemplate ?? DEFAULT_WA_TEMPLATE).slice(0, 1000),
      autoIsolirDays: Math.max(0, Math.min(60, Number(setting.autoIsolirDays ?? 3))),
      gateways: (setting.gateways ?? DEFAULT_GATEWAYS).slice(0, 10),
      updatedAt: serverTimestamp(),
    };
    if (typeof setting.seeded === 'boolean') {
      merged.seeded = setting.seeded;
    } else if (existing.exists() && typeof existing.data().seeded === 'boolean') {
      merged.seeded = existing.data().seeded;
    }
    await setDoc(ref, merged, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/company');
  }
}

export async function savePackage(pkg: Omit<ServicePackage, 'id' | 'createdAt' | 'updatedAt'>, existingId?: string): Promise<string> {
  const id = existingId || makeId('PKG');
  try {
    if (existingId) {
      await updateDoc(doc(db, 'packages', id), {
        name: pkg.name.slice(0, 100),
        speedDownMbps: Number(pkg.speedDownMbps),
        speedUpMbps: Number(pkg.speedUpMbps),
        price: Number(pkg.price),
        mikrotikProfile: pkg.mikrotikProfile.slice(0, 80),
        radiusGroup: (pkg.radiusGroup || '').slice(0, 80),
        description: (pkg.description || '').slice(0, 300),
        active: Boolean(pkg.active),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'packages', id), {
        name: pkg.name.slice(0, 100),
        speedDownMbps: Number(pkg.speedDownMbps),
        speedUpMbps: Number(pkg.speedUpMbps),
        price: Number(pkg.price),
        mikrotikProfile: pkg.mikrotikProfile.slice(0, 80),
        radiusGroup: (pkg.radiusGroup || '').slice(0, 80),
        description: (pkg.description || '').slice(0, 300),
        active: Boolean(pkg.active),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, `packages/${id}`);
  }
}

export async function deleteDocByPath(colName: string, id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, colName, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${colName}/${id}`);
  }
}

export async function saveCustomer(
  data: Omit<Customer, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<string> {
  const id = existingId || makeId('CST');
  try {
    const cleanCode = sanitizeId(data.code || id);
    const payload = {
      code: cleanCode,
      ownerUid: (data.ownerUid || '').slice(0, 128),
      fullName: data.fullName.slice(0, 120),
      phone: data.phone.slice(0, 32),
      email: (data.email || '').slice(0, 160),
      address: data.address.slice(0, 300),
      packageId: (data.packageId || '').slice(0, 128),
      packageName: data.packageName.slice(0, 100),
      monthlyFee: Math.max(0, Number(data.monthlyFee)),
      dueDay: Math.max(1, Math.min(31, Number(data.dueDay || 10))),
      pppoeUser: data.pppoeUser.slice(0, 80),
      ipAddress: (data.ipAddress || '10.20.1.10').slice(0, 45),
      odpCode: (data.odpCode || '').slice(0, 40),
      ontSn: (data.ontSn || '').slice(0, 64),
      rxPowerDbm: Number(data.rxPowerDbm ?? -18.5),
      lat: Number(data.lat),
      lng: Number(data.lng),
      status: data.status,
      onlineStatus: data.onlineStatus,
      bandwidthUsedMbps: Math.max(0, Number(data.bandwidthUsedMbps ?? 0)),
      mitraName: (data.mitraName || '').slice(0, 100),
    };
    if (existingId) {
      await updateDoc(doc(db, 'customers', id), {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, 'customers', id), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, `customers/${id}`);
  }
}

export async function toggleCustomerIsolir(
  customer: Customer,
  targetStatus: 'aktif' | 'isolir',
): Promise<void> {
  try {
    await updateDoc(doc(db, 'customers', customer.id), {
      status: targetStatus,
      onlineStatus: targetStatus === 'isolir' ? 'offline' : 'online',
      bandwidthUsedMbps: targetStatus === 'isolir' ? 0 : customer.bandwidthUsedMbps || 12,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `customers/${customer.id}`);
  }
}

export async function toggleCustomerOnlineStatus(customer: Customer): Promise<void> {
  const nextOnline = customer.onlineStatus === 'online' ? 'offline' : 'online';
  try {
    await updateDoc(doc(db, 'customers', customer.id), {
      onlineStatus: nextOnline,
      bandwidthUsedMbps: nextOnline === 'online' ? Math.max(4, Math.round(customer.monthlyFee / 20000)) : 0,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `customers/${customer.id}`);
  }
}

export async function createInvoiceForCustomer(
  customer: Customer,
  period: string,
  discount = 0,
  tax = 0,
): Promise<string> {
  const id = makeId('INV');
  const dueDate = `${period}-${String(customer.dueDay || 10).padStart(2, '0')}`;
  const total = Math.max(0, customer.monthlyFee - discount + tax);
  try {
    await setDoc(doc(db, 'invoices', id), {
      invoiceNumber: id,
      customerId: customer.id,
      customerName: customer.fullName.slice(0, 120),
      customerOwnerUid: (customer.ownerUid || '').slice(0, 128),
      customerPhone: customer.phone.slice(0, 32),
      packageName: customer.packageName.slice(0, 100),
      period: period.slice(0, 20),
      amount: customer.monthlyFee,
      discount,
      tax,
      total,
      dueDate,
      status: 'belum_bayar',
      paymentMethod: '',
      gatewayRef: '',
      paidAt: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `invoices/${id}`);
  }
}

export async function generateMonthlyInvoices(
  customers: Customer[],
  existingInvoices: Invoice[],
  period: string,
): Promise<number> {
  const eligible = customers.filter(
    (c) =>
      (c.status === 'aktif' || c.status === 'isolir') &&
      !existingInvoices.some((inv) => inv.customerId === c.id && inv.period === period),
  );
  if (eligible.length === 0) return 0;

  try {
    const batch = writeBatch(db);
    eligible.forEach((customer, idx) => {
      const id = `INV-${period.replace('-', '')}-${String(idx + 1).padStart(3, '0')}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
      const dueDate = `${period}-${String(customer.dueDay || 10).padStart(2, '0')}`;
      batch.set(doc(db, 'invoices', id), {
        invoiceNumber: id,
        customerId: customer.id,
        customerName: customer.fullName.slice(0, 120),
        customerOwnerUid: (customer.ownerUid || '').slice(0, 128),
        customerPhone: customer.phone.slice(0, 32),
        packageName: customer.packageName.slice(0, 100),
        period,
        amount: customer.monthlyFee,
        discount: 0,
        tax: 0,
        total: customer.monthlyFee,
        dueDate,
        status: 'belum_bayar',
        paymentMethod: '',
        gatewayRef: '',
        paidAt: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
    return eligible.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'invoices');
  }
}

export async function processPayment(params: {
  invoice: Invoice;
  customer?: Customer;
  method: string;
  channel: 'kasir' | 'gateway_online' | 'transfer_bank';
  amountReceived: number;
  cashierName: string;
  isAdmin: boolean;
}): Promise<Transaction> {
  const { invoice, customer, method, channel, amountReceived, cashierName, isAdmin } = params;
  const txId = makeId('TRX');
  const nowIso = new Date().toISOString();
  const txDate = formatDateKey();
  const monthKey = formatMonthKey();
  const changeAmount = Math.max(0, amountReceived - invoice.total);
  const gatewayRef = `${channel === 'gateway_online' ? 'PG' : 'POS'}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'invoices', invoice.id), {
      status: 'lunas',
      paymentMethod: method.slice(0, 60),
      gatewayRef,
      paidAt: nowIso,
      updatedAt: serverTimestamp(),
    });
    const txPayload = {
      receiptNumber: txId,
      invoiceId: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      customerId: invoice.customerId,
      customerName: invoice.customerName.slice(0, 120),
      customerOwnerUid: (invoice.customerOwnerUid || '').slice(0, 128),
      amount: invoice.total,
      amountReceived: Math.max(invoice.total, amountReceived),
      changeAmount,
      method: method.slice(0, 60),
      channel,
      cashierName: cashierName.slice(0, 100),
      txDate,
      monthKey,
      createdAt: serverTimestamp(),
    };
    batch.set(doc(db, 'transactions', txId), txPayload);

    if (isAdmin && customer && customer.status === 'isolir') {
      batch.update(doc(db, 'customers', customer.id), {
        status: 'aktif',
        onlineStatus: 'online',
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();

    return {
      id: txId,
      ...txPayload,
      createdAt: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `invoices/${invoice.id}`);
  }
}

export async function saveExpense(data: Omit<Expense, 'id' | 'createdAt'>): Promise<string> {
  const id = makeId('EXP');
  try {
    await setDoc(doc(db, 'expenses', id), {
      title: data.title.slice(0, 140),
      category: data.category,
      amount: Math.max(0, Number(data.amount)),
      expenseDate: data.expenseDate,
      monthKey: data.monthKey,
      note: (data.note || '').slice(0, 300),
      recordedBy: data.recordedBy.slice(0, 120),
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `expenses/${id}`);
  }
}

export async function createTicket(data: Omit<Ticket, 'id' | 'ticketNumber' | 'createdAt' | 'updatedAt'>): Promise<string> {
  const id = makeId('TKT');
  try {
    await setDoc(doc(db, 'tickets', id), {
      ticketNumber: id,
      customerId: (data.customerId || '').slice(0, 128),
      customerName: data.customerName.slice(0, 120),
      customerOwnerUid: (data.customerOwnerUid || '').slice(0, 128),
      subject: data.subject.slice(0, 160),
      description: (data.description || '').slice(0, 1000),
      category: data.category,
      priority: data.priority,
      status: data.status || 'baru',
      assignedToName: (data.assignedToName || '').slice(0, 120),
      resolution: (data.resolution || '').slice(0, 500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `tickets/${id}`);
  }
}

export async function updateTicket(
  ticketId: string,
  updates: { status: Ticket['status']; assignedToName?: string; resolution?: string; priority?: Ticket['priority'] },
  isAdmin: boolean,
): Promise<void> {
  try {
    const payload: Record<string, unknown> = {
      status: updates.status,
      assignedToName: (updates.assignedToName || '').slice(0, 120),
      resolution: (updates.resolution || '').slice(0, 500),
      updatedAt: serverTimestamp(),
    };
    if (isAdmin && updates.priority) {
      payload.priority = updates.priority;
    }
    await updateDoc(doc(db, 'tickets', ticketId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `tickets/${ticketId}`);
  }
}

export async function saveFtthNode(
  node: Omit<FtthNode, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<string> {
  const id = existingId || makeId(node.nodeType);
  try {
    const payload = {
      code: sanitizeId(node.code || id),
      name: node.name.slice(0, 120),
      nodeType: node.nodeType,
      parentId: (node.parentId || '').slice(0, 128),
      lat: Number(node.lat),
      lng: Number(node.lng),
      capacity: Math.max(0, Number(node.capacity ?? 8)),
      usedPorts: Math.max(0, Number(node.usedPorts ?? 0)),
      rxPowerDbm: Number(node.rxPowerDbm ?? -17.5),
      status: node.status,
      area: node.area.slice(0, 120),
      customerId: (node.customerId || '').slice(0, 128),
    };
    if (existingId) {
      await updateDoc(doc(db, 'ftth_nodes', id), { ...payload, updatedAt: serverTimestamp() });
    } else {
      await setDoc(doc(db, 'ftth_nodes', id), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, `ftth_nodes/${id}`);
  }
}

export async function saveNetworkDevice(
  device: Omit<NetworkDevice, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<string> {
  const id = existingId || makeId('NAS');
  try {
    const payload = {
      name: device.name.slice(0, 100),
      deviceType: device.deviceType,
      host: device.host.slice(0, 100),
      apiPort: Math.max(1, Math.min(65535, Number(device.apiPort || 8728))),
      status: device.status,
      autoIsolir: Boolean(device.autoIsolir),
      activeSessions: Math.max(0, Number(device.activeSessions ?? 0)),
      totalBandwidthMbps: Math.max(0, Number(device.totalBandwidthMbps ?? 0)),
      cpuLoad: Math.max(0, Math.min(100, Number(device.cpuLoad ?? 12))),
      note: (device.note || '').slice(0, 300),
    };
    if (existingId) {
      await updateDoc(doc(db, 'network_devices', id), { ...payload, updatedAt: serverTimestamp() });
    } else {
      await setDoc(doc(db, 'network_devices', id), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, `network_devices/${id}`);
  }
}

export async function logWaNotification(entry: Omit<WaLog, 'id' | 'createdAt'>): Promise<string> {
  const id = makeId('WAL');
  try {
    await setDoc(doc(db, 'wa_logs', id), {
      customerId: (entry.customerId || '').slice(0, 128),
      customerName: entry.customerName.slice(0, 120),
      phone: entry.phone.slice(0, 32),
      invoiceNumber: (entry.invoiceNumber || '').slice(0, 50),
      message: entry.message.slice(0, 1000),
      triggerType: entry.triggerType,
      status: entry.status,
      sentAt: entry.sentAt || new Date().toISOString(),
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `wa_logs/${id}`);
  }
}

export async function seedSampleIspData(adminName: string): Promise<void> {
  const settingsRef = doc(db, 'settings', 'company');
  try {
    const existing = await getDoc(settingsRef);
    if (existing.exists() && existing.data().seeded === true) {
      return;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'settings/company');
  }

  const monthKey = formatMonthKey();
  const today = formatDateKey();
  const prevMonthDate = new Date();
  prevMonthDate.setMonth(prevMonthDate.getMonth() - 1);
  const prevMonthKey = formatMonthKey(prevMonthDate);

  const batch = writeBatch(db);

  // Settings
  batch.set(
    settingsRef,
    {
      ispName: 'NusantaraNet Fiber',
      tagline: 'Layanan Internet Fiber Optic FTTH Terpercaya',
      phone: '0812-8800-4455',
      address: 'Jl. Gatot Subroto Kav. 28, Jakarta Selatan',
      waTemplate: DEFAULT_WA_TEMPLATE,
      autoIsolirDays: 3,
      gateways: DEFAULT_GATEWAYS,
      seeded: true,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );

  // Packages (4)
  const packages = [
    { id: 'PKG-HOME20', name: 'Home Fiber 20 Mbps', down: 20, up: 10, price: 185000, profile: 'pppoe-20m', group: 'grp-home-20', desc: 'Cocok untuk rumah tangga kecil & streaming HD.' },
    { id: 'PKG-HOME50', name: 'Home Fiber 50 Mbps', down: 50, up: 25, price: 275000, profile: 'pppoe-50m', group: 'grp-home-50', desc: 'Ideal untuk WFH, sekolah online, dan smart TV.' },
    { id: 'PKG-FAM100', name: 'Family Pro 100 Mbps', down: 100, up: 50, price: 395000, profile: 'pppoe-100m', group: 'grp-fam-100', desc: 'Unlimited simetris 2:1 untuk gaming & banyak perangkat.' },
    { id: 'PKG-BIZ200', name: 'Bisnis Dedicated 200 Mbps', down: 200, up: 100, price: 850000, profile: 'pppoe-biz200', group: 'grp-biz-200', desc: 'Prioritas trafik SLA 99.5% untuk kantor & kafe.' },
  ];
  packages.forEach((p) => {
    batch.set(doc(db, 'packages', p.id), {
      name: p.name,
      speedDownMbps: p.down,
      speedUpMbps: p.up,
      price: p.price,
      mikrotikProfile: p.profile,
      radiusGroup: p.group,
      description: p.desc,
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  // Customers (8) around Jakarta Selatan (Kebayoran / Kuningan / Kemang)
  const customers = [
    { id: 'CST-001', name: 'Budi Santoso', phone: '081290011001', addr: 'Jl. Kemang Raya No. 14', pkg: packages[1], due: 10, pppoe: 'budi.kemang@fiber', ip: '10.20.1.11', odp: 'ODP-KMG-01', sn: 'ZTEGC81A0101', rx: -18.2, lat: -6.2608, lng: 106.8134, status: 'aktif', online: 'online', bw: 34, mitra: 'Mitra Kemang Jaya' },
    { id: 'CST-002', name: 'Siti Rahmawati', phone: '081290011002', addr: 'Jl. Bangka II No. 8', pkg: packages[2], due: 10, pppoe: 'siti.bangka@fiber', ip: '10.20.1.12', odp: 'ODP-KMG-01', sn: 'ZTEGC81A0102', rx: -19.1, lat: -6.2569, lng: 106.8162, status: 'aktif', online: 'online', bw: 58, mitra: 'Langsung' },
    { id: 'CST-003', name: 'Hendro Wijaya', phone: '081290011003', addr: 'Jl. Mampang Prapatan IV No. 22', pkg: packages[0], due: 5, pppoe: 'hendro.mampang@fiber', ip: '10.20.1.13', odp: 'ODP-MPM-01', sn: 'HWTC42B0103', rx: -27.4, lat: -6.2495, lng: 106.8245, status: 'isolir', online: 'offline', bw: 0, mitra: 'Mitra Mampang Net' },
    { id: 'CST-004', name: 'Kopi Senja Kemang', phone: '081290011004', addr: 'Jl. Kemang Selatan No. 31', pkg: packages[3], due: 15, pppoe: 'kopisenja@biz', ip: '10.20.2.10', odp: 'ODP-KMG-02', sn: 'ZTEGC81A0104', rx: -17.6, lat: -6.2665, lng: 106.8148, status: 'aktif', online: 'online', bw: 142, mitra: 'Langsung' },
    { id: 'CST-005', name: 'Dewi Lestari', phone: '081290011005', addr: 'Jl. Ampera Raya No. 19', pkg: packages[1], due: 12, pppoe: 'dewi.ampera@fiber', ip: '10.20.1.15', odp: 'ODP-KMG-02', sn: 'HWTC42B0105', rx: -21.0, lat: -6.2712, lng: 106.8194, status: 'aktif', online: 'online', bw: 29, mitra: 'Mitra Kemang Jaya' },
    { id: 'CST-006', name: 'Rizky Pratama', phone: '081290011006', addr: 'Jl. Tendean No. 55', pkg: packages[2], due: 8, pppoe: 'rizky.tendean@fiber', ip: '10.20.1.16', odp: 'ODP-MPM-01', sn: 'ZTEGC81A0106', rx: -29.8, lat: -6.2418, lng: 106.8211, status: 'aktif', online: 'offline', bw: 0, mitra: 'Langsung' },
    { id: 'CST-007', name: 'Andi Kurniawan', phone: '081290011007', addr: 'Jl. Duren Tiga No. 7', pkg: packages[0], due: 20, pppoe: 'andi.durentiga@fiber', ip: '10.20.1.17', odp: 'ODP-MPM-02', sn: 'HWTC42B0107', rx: -18.9, lat: -6.2542, lng: 106.8315, status: 'aktif', online: 'online', bw: 14, mitra: 'Mitra Mampang Net' },
    { id: 'CST-008', name: 'PT Maju Bersama', phone: '081290011008', addr: 'Jl. Kuningan Barat No. 10', pkg: packages[3], due: 1, pppoe: 'majubersama@biz', ip: '10.20.2.14', odp: 'ODP-MPM-02', sn: 'ZTEGC81A0108', rx: -16.8, lat: -6.2389, lng: 106.8278, status: 'aktif', online: 'online', bw: 168, mitra: 'Langsung' },
  ];
  customers.forEach((c) => {
    batch.set(doc(db, 'customers', c.id), {
      code: c.id,
      ownerUid: '',
      fullName: c.name,
      phone: c.phone,
      email: '',
      address: c.addr,
      packageId: c.pkg.id,
      packageName: c.pkg.name,
      monthlyFee: c.pkg.price,
      dueDay: c.due,
      pppoeUser: c.pppoe,
      ipAddress: c.ip,
      odpCode: c.odp,
      ontSn: c.sn,
      rxPowerDbm: c.rx,
      lat: c.lat,
      lng: c.lng,
      status: c.status,
      onlineStatus: c.online,
      bandwidthUsedMbps: c.bw,
      mitraName: c.mitra,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  // FTTH Nodes (OLT, ODC, 4 ODP)
  const nodes = [
    { id: 'OLT-HQ-01', code: 'OLT-HQ-01', name: 'OLT Central POP Mampang', type: 'OLT', parent: '', lat: -6.2465, lng: 106.8235, cap: 64, used: 38, rx: -3.2, status: 'online', area: 'Mampang Prapatan' },
    { id: 'ODC-KMG-01', code: 'ODC-KMG-01', name: 'ODC Distribusi Kemang', type: 'ODC', parent: 'OLT-HQ-01', lat: -6.2585, lng: 106.8170, cap: 32, used: 22, rx: -10.5, status: 'online', area: 'Kemang' },
    { id: 'ODC-MPM-01', code: 'ODC-MPM-01', name: 'ODC Distribusi Mampang', type: 'ODC', parent: 'OLT-HQ-01', lat: -6.2470, lng: 106.8280, cap: 32, used: 19, rx: -11.2, status: 'online', area: 'Mampang' },
    { id: 'ODP-KMG-01', code: 'ODP-KMG-01', name: 'ODP Kemang Raya Blok A', type: 'ODP', parent: 'ODC-KMG-01', lat: -6.2591, lng: 106.8147, cap: 8, used: 6, rx: -17.4, status: 'online', area: 'Kemang Raya' },
    { id: 'ODP-KMG-02', code: 'ODP-KMG-02', name: 'ODP Kemang Selatan', type: 'ODP', parent: 'ODC-KMG-01', lat: -6.2680, lng: 106.8165, cap: 8, used: 5, rx: -18.1, status: 'online', area: 'Kemang Selatan' },
    { id: 'ODP-MPM-01', code: 'ODP-MPM-01', name: 'ODP Mampang IV', type: 'ODP', parent: 'ODC-MPM-01', lat: -6.2455, lng: 106.8230, cap: 8, used: 7, rx: -25.8, status: 'gangguan', area: 'Mampang IV' },
    { id: 'ODP-MPM-02', code: 'ODP-MPM-02', name: 'ODP Duren Tiga', type: 'ODP', parent: 'ODC-MPM-01', lat: -6.2485, lng: 106.8295, cap: 8, used: 4, rx: -16.9, status: 'online', area: 'Duren Tiga' },
  ];
  nodes.forEach((n) => {
    batch.set(doc(db, 'ftth_nodes', n.id), {
      code: n.code,
      name: n.name,
      nodeType: n.type,
      parentId: n.parent,
      lat: n.lat,
      lng: n.lng,
      capacity: n.cap,
      usedPorts: n.used,
      rxPowerDbm: n.rx,
      status: n.status,
      area: n.area,
      customerId: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  // Invoices (8)
  const invConfigs = [
    { id: `INV-${monthKey.replace('-', '')}-001`, c: customers[0], status: 'lunas', method: 'QRIS Midtrans', paidAt: `${today}T09:15:00Z` },
    { id: `INV-${monthKey.replace('-', '')}-002`, c: customers[1], status: 'lunas', method: 'VA BCA', paidAt: `${today}T10:30:00Z` },
    { id: `INV-${monthKey.replace('-', '')}-003`, c: customers[2], status: 'jatuh_tempo', method: '', paidAt: '' },
    { id: `INV-${monthKey.replace('-', '')}-004`, c: customers[3], status: 'lunas', method: 'Tunai Kasir', paidAt: `${today}T11:45:00Z` },
    { id: `INV-${monthKey.replace('-', '')}-005`, c: customers[4], status: 'belum_bayar', method: '', paidAt: '' },
    { id: `INV-${monthKey.replace('-', '')}-006`, c: customers[5], status: 'belum_bayar', method: '', paidAt: '' },
    { id: `INV-${monthKey.replace('-', '')}-007`, c: customers[6], status: 'lunas', method: 'E-Wallet GoPay', paidAt: `${today}T13:20:00Z` },
    { id: `INV-${monthKey.replace('-', '')}-008`, c: customers[7], status: 'lunas', method: 'Transfer Bank', paidAt: `${today}T08:10:00Z` },
  ];
  invConfigs.forEach(({ id, c, status, method, paidAt }) => {
    batch.set(doc(db, 'invoices', id), {
      invoiceNumber: id,
      customerId: c.id,
      customerName: c.name,
      customerOwnerUid: '',
      customerPhone: c.phone,
      packageName: c.pkg.name,
      period: monthKey,
      amount: c.pkg.price,
      discount: 0,
      tax: 0,
      total: c.pkg.price,
      dueDate: `${monthKey}-${String(c.due).padStart(2, '0')}`,
      status,
      paymentMethod: method,
      gatewayRef: status === 'lunas' ? `REF-${id.slice(-3)}99` : '',
      paidAt,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  // Transactions (5 current month + 2 previous month)
  const paidItems = invConfigs.filter((x) => x.status === 'lunas');
  paidItems.forEach(({ id, c, method }, idx) => {
    const txId = `TRX-${monthKey.replace('-', '')}-00${idx + 1}`;
    batch.set(doc(db, 'transactions', txId), {
      receiptNumber: txId,
      invoiceId: id,
      invoiceNumber: id,
      customerId: c.id,
      customerName: c.name,
      customerOwnerUid: '',
      amount: c.pkg.price,
      amountReceived: c.pkg.price,
      changeAmount: 0,
      method,
      channel: method.includes('Kasir') ? 'kasir' : method.includes('Transfer') ? 'transfer_bank' : 'gateway_online',
      cashierName: adminName,
      txDate: today,
      monthKey,
      createdAt: serverTimestamp(),
    });
  });
  batch.set(doc(db, 'transactions', `TRX-${prevMonthKey.replace('-', '')}-901`), {
    receiptNumber: `TRX-${prevMonthKey.replace('-', '')}-901`,
    invoiceId: 'INV-PREV-001',
    invoiceNumber: 'INV-PREV-001',
    customerId: 'CST-008',
    customerName: 'PT Maju Bersama',
    customerOwnerUid: '',
    amount: 1650000,
    amountReceived: 1650000,
    changeAmount: 0,
    method: 'Transfer Bank',
    channel: 'transfer_bank',
    cashierName: adminName,
    txDate: `${prevMonthKey}-12`,
    monthKey: prevMonthKey,
    createdAt: serverTimestamp(),
  });

  // Expenses (4)
  const expenses = [
    { id: 'EXP-001', title: 'Tagihan Bandwidth Upstream Metro-E 1 Gbps', cat: 'bandwidth', amt: 450000, note: 'Biaya bulanan uplink utama' },
    { id: 'EXP-002', title: 'Listrik POP Mampang & AC Rack', cat: 'listrik_tower', amt: 280000, note: 'Token listrik server' },
    { id: 'EXP-003', title: 'Komisi Mitra Kemang Jaya', cat: 'komisi_mitra', amt: 145000, note: 'Bagi hasil 10% bulan berjalan' },
    { id: 'EXP-004', title: 'Pembelian Patchcord & Konektor SC/UPC', cat: 'perawatan_fo', amt: 120000, note: 'Stok teknisi lapangan' },
  ];
  expenses.forEach((e) => {
    batch.set(doc(db, 'expenses', e.id), {
      title: e.title,
      category: e.cat,
      amount: e.amt,
      expenseDate: today,
      monthKey,
      note: e.note,
      recordedBy: adminName,
      createdAt: serverTimestamp(),
    });
  });

  // Tickets (3)
  const tickets = [
    { id: 'TKT-2026-001', c: customers[5], subj: 'Indikator LOS Merah di ONT', desc: 'Koneksi mati sejak pukul 08:30 pagi setelah hujan deras.', cat: 'loss_signal', prio: 'kritis', status: 'diproses', tech: 'Ahmad Fauzi' },
    { id: 'TKT-2026-002', c: customers[4], subj: 'Kecepatan Drop di Malam Hari', desc: 'Speedtest hanya 15 Mbps saat jam 20:00.', cat: 'lambat', prio: 'sedang', status: 'baru', tech: '' },
    { id: 'TKT-2026-003', c: customers[0], subj: 'Konfirmasi Pembayaran QRIS', desc: 'Sudah bayar lewat QRIS, mohon cek status tagihan.', cat: 'billing', prio: 'rendah', status: 'selesai', tech: adminName },
  ];
  tickets.forEach((t) => {
    batch.set(doc(db, 'tickets', t.id), {
      ticketNumber: t.id,
      customerId: t.c.id,
      customerName: t.c.name,
      customerOwnerUid: '',
      subject: t.subj,
      description: t.desc,
      category: t.cat,
      priority: t.prio,
      status: t.status,
      assignedToName: t.tech,
      resolution: t.status === 'selesai' ? 'Pembayaran terverifikasi dan invoice lunas.' : '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  // Network Devices (3)
  const devices = [
    { id: 'NAS-MT-01', name: 'MikroTik CCR2004 Core Mampang', type: 'MikroTik', host: '10.10.0.1', port: 8728, status: 'terhubung', auto: true, sessions: 148, bw: 445, cpu: 24, note: 'PPPoE Concentrator Utama + Queue Tree' },
    { id: 'NAS-MT-02', name: 'MikroTik RB5009 Distribusi Kemang', type: 'MikroTik', host: '10.10.0.2', port: 8728, status: 'terhubung', auto: true, sessions: 94, bw: 286, cpu: 18, note: 'Router distribusi area Kemang & Bangka' },
    { id: 'NAS-RAD-01', name: 'FreeRADIUS Server Utama', type: 'RADIUS', host: '10.10.0.10', port: 1812, status: 'terhubung', auto: true, sessions: 242, bw: 731, cpu: 11, note: 'Autentikasi CoA & Isolir Real-Time' },
  ];
  devices.forEach((d) => {
    batch.set(doc(db, 'network_devices', d.id), {
      name: d.name,
      deviceType: d.type,
      host: d.host,
      apiPort: d.port,
      status: d.status,
      autoIsolir: d.auto,
      activeSessions: d.sessions,
      totalBandwidthMbps: d.bw,
      cpuLoad: d.cpu,
      note: d.note,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  // WA Logs (2)
  batch.set(doc(db, 'wa_logs', 'WAL-001'), {
    customerId: customers[2].id,
    customerName: customers[2].name,
    phone: customers[2].phone,
    invoiceNumber: invConfigs[2].id,
    message: `Pengingat isolir otomatis untuk ${customers[2].name} tagihan ${monthKey}.`,
    triggerType: 'H+3_isolir',
    status: 'terkirim',
    sentAt: `${today}T08:00:00Z`,
    createdAt: serverTimestamp(),
  });
  batch.set(doc(db, 'wa_logs', 'WAL-002'), {
    customerId: customers[4].id,
    customerName: customers[4].name,
    phone: customers[4].phone,
    invoiceNumber: invConfigs[4].id,
    message: `Pengingat tagihan H-3 untuk ${customers[4].name} periode ${monthKey}.`,
    triggerType: 'H-3',
    status: 'terkirim',
    sentAt: `${today}T08:05:00Z`,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seed');
  }
}
