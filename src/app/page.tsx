'use client';

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { AlertTriangle, BarChart3, Banknote, Bell, CheckCircle2, ChevronDown, CreditCard, Download, FileSpreadsheet, Info, LayoutDashboard, LogOut, Moon, Package, PanelLeftClose, PanelLeftOpen, Plus, ReceiptText, Search, Settings2, ShoppingBag, Sun, Trash2, Trophy, UserRound, UtensilsCrossed, Wallet, X, XCircle } from 'lucide-react';
import { supabase } from './supabase';
import { InventoryManager } from './inventory-manager';
import { MenuCogsManager } from './menu-cogs-manager';
import { useSensoryUI } from '@/components/ui/sensory-ui/config/provider';
import type { SoundRole } from '@/components/ui/sensory-ui/config/sound-roles';
import { AlertDialog, AlertDialogAction, AlertDialogContent, AlertDialogDescription, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/sensory-ui/alert-dialog';
import { ImageCropDialog } from '@/components/ui/image-crop-dialog';

type View = 'dashboard' | 'pos' | 'history' | 'stock' | 'menu' | 'reports' | 'expenses' | 'profile';
type Category = { id: number; name: string };
type Product = { id: number; name: string; selling_price: number | string; emoji: string; category_id: number | null; cogs?: number | string };
type Order = { id: number; order_number: string; total: number | string; status: string; created_at: string };
type CartLine = Product & { quantity: number };
type Profile = { full_name: string; role: string; gender: string | null; phone: string | null; avatar_path: string | null };
type StaffMember = { id: string; email: string; full_name: string; role: string; gender: string | null; phone: string | null; avatar_path: string | null; created_at: string };
type Notification = { id: number; type: string; title: string; body: string | null; ingredient_id: number | null; is_read: boolean; created_at: string };
type OrderItem = { order_id: number; product_name: string; quantity: number; unit_price: number | string; cogs_at_sale: number | string; orders: { status: string; created_at: string } | null };
type Payment = { order_id: number; method: string };
type Purchase = { id: number; purchased_at: string; input_quantity: number | string; input_unit: string; total_price: number | string; note: string | null; ingredients: { name: string } | null };
type Expense = { id: string; date: string; name: string; category: string; amount: number | string };
type ToastItem = { id: number; kind: 'success' | 'warning' | 'error' | 'info'; title: string; body?: string };
type SoundKind = 'tap' | 'navigate' | 'success' | 'warning' | 'error' | 'info';
const money = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value);

const PAGE_SIZE = 1000;
async function fetchAllRows<T>(build: (from: number, to: number) => PromiseLike<any>): Promise<{ data: T[]; error: null }> {
  const all: T[] = [];
  let from = 0;
  for (;;) {
    const { data, error } = await build(from, from + PAGE_SIZE - 1);
    if (error) return { data: all, error: null };
    const batch = (data ?? []) as T[];
    all.push(...batch);
    if (batch.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }
  return { data: all, error: null };
}

const SOUND_ROLES: Record<SoundKind, SoundRole> = { tap: 'interaction.tap', navigate: 'navigation.forward', success: 'notification.success', warning: 'notification.warning', error: 'notification.error', info: 'notification.info' };

export default function Home(): React.ReactElement {
  const [session, setSession] = useState<Session | null>(null); const [ready, setReady] = useState(false); const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<View>('dashboard'); const [categories, setCategories] = useState<Category[]>([]); const [products, setProducts] = useState<Product[]>([]); const [orders, setOrders] = useState<Order[]>([]); const [waitingOrders, setWaitingOrders] = useState<Order[]>([]); const [profile, setProfile] = useState<Profile | null>(null); const [notifications, setNotifications] = useState<Notification[]>([]);   const [orderItems, setOrderItems] = useState<OrderItem[]>([]); const [payments, setPayments] = useState<Payment[]>([]);   const [purchases, setPurchases] = useState<Purchase[]>([]); const [target, setTarget] = useState(0); const [expenses, setExpenses] = useState<Expense[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null); const [search, setSearch] = useState(''); const [cart, setCart] = useState<CartLine[]>([]); const [cartOpen, setCartOpen] = useState(false); const [method, setMethod] = useState<'cash' | 'qris'>('cash'); const [cash, setCash] = useState(''); const [saving, setSaving] = useState(false); const [notifOpen, setNotifOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [moreOpen, setMoreOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [dark, setDark] = useState(false);
  useEffect(() => { const stored = window.localStorage.getItem('nefo-theme'); setDark(stored ? stored === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches); }, []);
  useEffect(() => { document.documentElement.classList.toggle('dark', dark); window.localStorage.setItem('nefo-theme', dark ? 'dark' : 'light'); }, [dark]);
  const toastId = useRef(0);
  const { playSound } = useSensoryUI();
  const play = useCallback((kind: SoundKind, volume = 0.55) => { void playSound(SOUND_ROLES[kind], { volume }); }, [playSound]);

  useEffect(() => {
    if (!supabase) { setReady(true); return; }
    let cancelled = false;
    // Restore the persisted session. If restoring fails (e.g. a stale or
    // clock-skewed JWT from a previous session), do not trust it and fall
    // through to a clean login instead of a dead "logged in" state.
    void supabase.auth.getSession().then(({ data, error }) => {
      if (cancelled) return;
      if (!error) setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      // Token refresh failed / session dropped — usually a stored JWT that is
      // invalid (expired, or "issued at future" from device/server clock skew).
      // Purge it so the app recovers to the login screen instead of freezing.
      if (event === 'TOKEN_REFRESH_FAILED' || (event === 'SIGNED_OUT' && !next)) {
        void supabase.auth.signOut();
      }
    });
    return () => { cancelled = true; data.subscription.unsubscribe(); };
  }, []);
  const pushToast = useCallback((kind: ToastItem['kind'], title: string, body?: string) => {
    const id = ++toastId.current;
    setToasts((list) => [...list.slice(-2), { id, kind, title, body }]);
    window.setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 4800);
  }, []);
  const refresh = useCallback(async (): Promise<void> => { if (!supabase || !session) return; const [a, b, c, d, e, f, g, h, i, j, k] = await Promise.all([supabase.from('categories').select('id,name').order('name'), supabase.from('products').select('id,name,selling_price,emoji,category_id,cogs').eq('active', true).order('name'), fetchAllRows<Order>((from, to) => supabase!.from('orders').select('id,order_number,total,status,created_at').eq('status', 'paid').order('created_at', { ascending: false }).range(from, to)), supabase.from('profiles').select('full_name,role,gender,phone,avatar_path').eq('id', session.user.id).maybeSingle(), supabase.from('notifications').select('id,type,title,body,ingredient_id,is_read,created_at').order('created_at', { ascending: false }).limit(20), fetchAllRows<OrderItem>((from, to) => supabase!.from('order_items').select('order_id,product_name,quantity,unit_price,cogs_at_sale,orders(status,created_at)').range(from, to)), supabase.from('outlet_settings').select('daily_revenue_target').eq('id', true).maybeSingle(), fetchAllRows<Payment>((from, to) => supabase!.from('payments').select('order_id,method').range(from, to)), supabase.from('orders').select('id,order_number,total,status,created_at').eq('status', 'waiting').order('created_at', { ascending: false }), fetchAllRows<Purchase>((from, to) => supabase!.from('stock_purchases').select('id,purchased_at,input_quantity,input_unit,total_price,note,ingredients(name)').order('purchased_at', { ascending: false }).range(from, to)), supabase.from('expenses').select('id,date,name,category,amount').order('date', { ascending: false })]); setCategories((a.data ?? []) as Category[]); setProducts((b.data ?? []) as Product[]); setOrders((c.data ?? []) as Order[]); setProfile(d.data as Profile | null); setNotifications((e.data ?? []) as Notification[]); setOrderItems((f.data ?? []) as unknown as OrderItem[]); setTarget((g.data?.daily_revenue_target ?? 0) as number); setPayments((h.data ?? []) as Payment[]); setWaitingOrders((i.data ?? []) as Order[]); setPurchases((j.data ?? []) as unknown as Purchase[]); setExpenses((k.data ?? []) as Expense[]); const firstError = [a, b, c, d, e, f, g, h, i, j, k].find((r) => r.error)?.error?.message; if (firstError) setError(firstError); }, [session]);
  useEffect(() => { if (refresh) void refresh(); }, [refresh]);

  const soldQty = useMemo(() => { const map = new Map<string, number>(); for (const it of orderItems) { if (it.orders?.status !== 'paid') continue; map.set(it.product_name, (map.get(it.product_name) ?? 0) + it.quantity); } return map; }, [orderItems]); const visible = useMemo(() => products.filter((item) => (selectedCategory === null || item.category_id === selectedCategory) && item.name.toLowerCase().includes(search.toLowerCase())).sort((x, y) => ((soldQty.get(y.name) ?? 0) - (soldQty.get(x.name) ?? 0)) || x.name.localeCompare(y.name)), [products, selectedCategory, search, soldQty]); const total = cart.reduce((sum, line) => sum + Number(line.selling_price) * line.quantity, 0); const cashValue = Number(cash.replace(/\D/g, '')) || 0; const unread = notifications.filter((n) => !n.is_read).length;
  function navigate(next: View): void { play('tap'); setView(next); setCartOpen(false); }
  function add(product: Product): void { play('tap'); setCart((current) => current.some((line) => line.id === product.id) ? current.map((line) => line.id === product.id ? { ...line, quantity: line.quantity + 1 } : line) : [...current, { ...product, quantity: 1 }]); }
  function changeQty(id: number, step: number): void { play('tap'); setCart((current) => current.flatMap((line) => line.id !== id ? [line] : line.quantity + step > 0 ? [{ ...line, quantity: line.quantity + step }] : [])); }
  async function login(event: React.FormEvent): Promise<void> { event.preventDefault(); if (!supabase) return; setError(null); const { error: failure } = await supabase.auth.signInWithPassword({ email, password }); if (failure) { play('error'); setError(failure.message && failure.message.length > 0 ? failure.message : 'Email atau password tidak valid.'); } }
  async function checkout(): Promise<void> { if (!supabase || !cart.length || (method === 'cash' && cashValue < total)) return; setSaving(true); setError(null); const orderNumber = `NEFO-${Date.now()}`; const { error: failure } = await supabase.rpc('checkout_order', { p_order_number: orderNumber, p_items: cart.map((line) => ({ product_id: line.id, quantity: line.quantity })), p_method: method, p_cash_received: method === 'cash' ? cashValue : null, p_discount: 0 }); setSaving(false); if (failure) { play('error'); setError(failure.message); return; } play('success'); pushToast('success', 'Pembayaran berhasil', `${orderNumber} · ${method.toUpperCase()} · ${money(total)}`); setCart([]); setCash(''); setCartOpen(false); void refresh(); }
  async function saveWaitingOrder(): Promise<void> { if (!supabase || !cart.length) return; setSaving(true); setError(null); const orderNumber = `NEFO-${Date.now()}`; const { error: failure } = await supabase.rpc('create_waiting_order', { p_order_number: orderNumber, p_items: cart.map((line) => ({ product_id: line.id, quantity: line.quantity })), p_discount: 0 }); setSaving(false); if (failure) { play('error'); setError(failure.message); return; } play('success'); pushToast('info', 'Pesanan disimpan sebagai tunggu', `${orderNumber} · ${money(total)}`); setCart([]); setCash(''); setCartOpen(false); void refresh(); }
  async function payWaitingOrder(order: Order, paymentMethod: 'cash' | 'qris', received?: number): Promise<void> { if (!supabase || (paymentMethod === 'cash' && (received ?? 0) < Number(order.total))) return; setSaving(true); setError(null); const { error: failure } = await supabase.rpc('pay_waiting_order', { p_order_id: order.id, p_method: paymentMethod, p_cash_received: paymentMethod === 'cash' ? received : null }); setSaving(false); if (failure) { play('error'); setError(failure.message); return; } play('success'); pushToast('success', 'Pembayaran berhasil', `${order.order_number} · ${paymentMethod.toUpperCase()}`); void refresh(); }
  async function cancelWaitingOrder(order: Order): Promise<void> { if (!supabase || !window.confirm(`Batalkan ${order.order_number}? Stok bahan akan dikembalikan.`)) return; setSaving(true); setError(null); const { error: failure } = await supabase.rpc('cancel_waiting_order', { p_order_id: order.id }); setSaving(false); if (failure) { play('error'); setError(failure.message); return; } play('info'); pushToast('info', 'Pesanan tunggu dibatalkan', order.order_number); void refresh(); }
  async function markRead(id: number): Promise<void> { if (!supabase) return; await supabase.from('notifications').update({ is_read: true }).eq('id', id); void refresh(); }
  async function saveTarget(value: number): Promise<void> { if (!supabase) return; const { error: failure } = await supabase.from('outlet_settings').update({ daily_revenue_target: value }).eq('id', true); if (failure) { play('error'); setError(failure.message); return; } play('success'); pushToast('success', 'Target disimpan'); void refresh(); }
  async function deleteOrder(order: Order): Promise<void> { if (!supabase) return; const { error: failure } = await supabase.rpc('delete_order', { p_order_id: order.id }); if (failure) { play('error'); setError(failure.message); return; } play('info'); pushToast('info', 'Transaksi dihapus', order.order_number); void refresh(); }
  if (!ready) return <main className="grid min-h-screen place-items-center bg-[#f6faff]"><span className="sensory-label animate-pulse">MEMUAT NEFO...</span></main>;
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return <main className="grid min-h-screen place-items-center p-6 text-center">Konfigurasi Supabase belum tersedia.</main>;
  if (!session) return <Login email={email} password={password} error={error} setEmail={setEmail} setPassword={setPassword} login={login} />;
  const mainNav = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'pos', label: 'POS', icon: ShoppingBag },
    { id: 'menu', label: 'Menu', icon: UtensilsCrossed },
    { id: 'expenses', label: 'Pengeluaran', icon: Wallet },
    { id: 'reports', label: 'Laporan', icon: BarChart3 },
  ] as const;
  const extraNav = [
    { id: 'stock', label: 'Stok', icon: Package },
    { id: 'history', label: 'Riwayat', icon: ReceiptText },
  ] as const;
  const avatarUrl = supabase && profile?.avatar_path ? `${supabase.storage.from('profilepicture').getPublicUrl(profile.avatar_path).data.publicUrl}?v=${encodeURIComponent(profile.avatar_path)}` : null;
  const initials = (profile?.full_name ?? session.user.email ?? '?').slice(0, 2).toUpperCase();
  const bellButton = (
    <button onClick={() => { play('tap'); setNotifOpen((o) => !o); }} className="sensory-button-outline relative"><Bell className="size-4" />{unread > 0 && <span className="absolute -right-1.5 -top-1.5 grid size-4 place-items-center rounded-full bg-[#1784cb] text-[9px] font-bold text-white">{unread}</span>}</button>
  );
  const profileActions = (
    <div className="flex items-center gap-2">
      <button onClick={() => { play('tap'); setDark((d) => !d); }} className="sensory-button-outline" title={dark ? 'Mode terang' : 'Mode gelap'}>{dark ? <Sun className="size-4" /> : <Moon className="size-4" />}</button>
      {bellButton}
      <button onClick={() => navigate('profile')} className="sensory-button-outline lg:hidden"><UserRound className="size-4" /><span className="hidden max-w-28 truncate sm:inline">{profile?.full_name ?? session.user.email}</span></button>
      <button onClick={() => void supabase?.auth.signOut()} className="sensory-button-outline lg:hidden">KELUAR</button>
    </div>
  );
  const sidebarNav = sidebarCollapsed ? (
    <nav className="flex-1 space-y-1 p-3">
      {mainNav.map(({ id, label, icon: Icon }) => <button key={id} title={label} onClick={() => navigate(id)} className={`flex w-full items-center justify-center px-3 py-2.5 ${view === id ? 'bg-[#1784cb] text-white' : 'text-slate-500 hover:bg-[#f1f8fe]'}`}><Icon className="size-4" /></button>)}
      <div className="border-t border-[#e5f1fa] pt-1">
        {extraNav.map(({ id, label, icon: Icon }) => <button key={id} title={label} onClick={() => navigate(id)} className={`flex w-full items-center justify-center px-3 py-2.5 ${view === id ? 'bg-[#1784cb] text-white' : 'text-slate-500 hover:bg-[#f1f8fe]'}`}><Icon className="size-4" /></button>)}
      </div>
    </nav>
  ) : (
    <nav className="flex-1 space-y-1 p-3">
      {mainNav.map(({ id, label, icon: Icon }) => <button key={id} onClick={() => navigate(id)} className={`flex w-full items-center gap-3 px-3 py-2.5 text-sm font-bold ${view === id ? 'bg-[#1784cb] text-white' : 'text-slate-500 hover:bg-[#f1f8fe]'}`}><Icon className="size-4" />{label}</button>)}
      <div className="pt-1">
        <button onClick={() => setMoreOpen((o) => !o)} className="flex w-full items-center justify-between px-3 py-2.5 text-sm font-bold text-slate-500 hover:bg-[#f1f8fe]"><span>Lainnya</span><ChevronDown className={`size-4 transition-transform ${moreOpen ? 'rotate-180' : ''}`} /></button>
        {moreOpen && <div className="space-y-1">{extraNav.map(({ id, label, icon: Icon }) => <button key={id} onClick={() => navigate(id)} className={`flex w-full items-center gap-3 px-3 py-2.5 text-sm font-bold ${view === id ? 'bg-[#1784cb] text-white' : 'text-slate-500 hover:bg-[#f1f8fe]'}`}><Icon className="size-4" />{label}</button>)}</div>}
      </div>
    </nav>
  );
  return (
    <main className="min-h-screen bg-[#f6faff] pb-14 text-slate-900">
      <aside className={`fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-[#cfe4f5] bg-white transition-all duration-200 lg:flex ${sidebarCollapsed ? 'w-16' : 'w-60'}`}>
        {sidebarCollapsed ? (
          <div className="flex justify-center border-b border-[#cfe4f5] px-3 py-4">
            <button onClick={() => setSidebarCollapsed(false)} title="Perluas sidebar"><PanelLeftOpen className="size-4 text-slate-400 hover:text-[#1784cb]" /></button>
          </div>
        ) : (
          <div className="flex items-center justify-between border-b border-[#cfe4f5] px-5 py-4">
            <button onClick={() => navigate('dashboard')} className="text-left"><b className="block text-2xl leading-none tracking-tighter text-[#1784cb]">NEFO</b><span className="font-mono text-[9px] tracking-[.22em]">F&B OPERATIONS</span></button>
            <button onClick={() => setSidebarCollapsed(true)} title="Kecilkan sidebar"><PanelLeftClose className="size-4 text-slate-400 hover:text-[#1784cb]" /></button>
          </div>
        )}
        {sidebarNav}
        {sidebarCollapsed ? (
          <div className="flex flex-col items-center gap-2 border-t border-[#cfe4f5] p-3">
            <button onClick={() => navigate('profile')} title="Profil"><span className="grid size-9 place-items-center overflow-hidden rounded-full bg-[#1784cb] font-black text-white">{avatarUrl ? <img className="size-full object-cover" src={avatarUrl} alt="" /> : initials}</span></button>
            <button onClick={() => void supabase?.auth.signOut()} title="Keluar" className="text-slate-400 hover:text-red-600"><LogOut className="size-4" /></button>
          </div>
        ) : (
          <div className="border-t border-[#cfe4f5] p-3">
            <div className="flex items-center gap-3 rounded-none bg-[#f1f8fe] p-3">
              <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-[#1784cb] font-black text-white">{avatarUrl ? <img className="size-full object-cover" src={avatarUrl} alt="" /> : initials}</span>
              <div className="min-w-0 flex-1">
                <b className="block truncate text-sm">{profile?.full_name ?? session.user.email}</b>
                <p className="font-mono text-[9px] uppercase tracking-widest text-[#1784cb]">{(profile?.role ?? '-')}</p>
              </div>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button onClick={() => navigate('profile')} className="sensory-button-outline"><Settings2 className="size-3.5" />PROFIL</button>
              <button onClick={() => void supabase?.auth.signOut()} className="sensory-button-outline text-red-600 hover:border-red-500"><LogOut className="size-3.5" />KELUAR</button>
            </div>
          </div>
        )}
      </aside>
      <div className={`transition-all duration-200 ${sidebarCollapsed ? 'lg:pl-16' : 'lg:pl-60'}`}>
        <header className="sticky top-0 z-20 border-b border-[#cfe4f5] bg-white/95 backdrop-blur relative">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <button onClick={() => navigate('dashboard')} className="lg:hidden">
              <b className="block text-2xl leading-none tracking-tighter text-[#1784cb]">NEFO</b>
              <span className="font-mono text-[9px] tracking-[.22em]">F&B OPERATIONS</span>
            </button>
            <nav className="hidden gap-1 md:flex lg:hidden">{[...mainNav, ...extraNav].map(({ id, label, icon: Icon }) => <button key={id} onClick={() => navigate(id)} className={view === id ? 'sensory-button' : 'sensory-button-outline'}><Icon className="size-3.5" />{label}</button>)}</nav>
            <div className="flex gap-2">{profileActions}</div>
          </div>
          {notifOpen && <NotificationDropdown notifications={notifications} markRead={markRead} close={() => setNotifOpen(false)} />}
        </header>
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
          {view === 'dashboard' && <DashboardView orders={orders} expenses={expenses} products={products} isOwner={profile?.role === 'owner'} />}
          {view === 'pos' && <PosView categories={categories} products={visible} selected={selectedCategory} setSelected={setSelectedCategory} search={search} setSearch={setSearch} add={add} />}
          {view === 'history' && <HistoryView orders={orders} waitingOrders={waitingOrders} orderItems={orderItems} payments={payments} onDelete={deleteOrder} onPayWaiting={payWaitingOrder} onCancelWaiting={cancelWaitingOrder} saving={saving} />}
          {view === 'stock' && <InventoryManager />}
          {view === 'menu' && <MenuCogsManager />}
          {view === 'reports' && <ReportsView orders={orders} orderItems={orderItems} purchases={purchases} expenses={expenses} target={target} setTarget={setTarget} saveTarget={saveTarget} isOwner={profile?.role === 'owner'} />}
          {view === 'expenses' && <ExpensesView expenses={expenses} onRefresh={() => { void refresh(); }} />}
          {view === 'profile' && <ProfileView session={session} profile={profile} onSaved={() => void refresh()} />}
        </div>
      </div>
      {view === 'pos' && (
        <>
          <div className="hidden lg:block fixed right-[max(1.5rem,calc((100vw-95rem)/2))] top-[5.5rem] w-[340px]">
            <Cart cart={cart} total={total} method={method} setMethod={setMethod} cash={cash} setCash={setCash} cashValue={cashValue} saving={saving} changeQty={changeQty} checkout={checkout} saveWaitingOrder={saveWaitingOrder} waitingOrders={waitingOrders} orderItems={orderItems} onPayWaiting={payWaitingOrder} onCancelWaiting={cancelWaitingOrder} play={play} clear={() => setCart([])} close={() => setCartOpen(false)} />
          </div>
          {cart.length > 0 && <button onClick={() => { play('tap'); setCartOpen(true); }} className="fixed bottom-16 right-4 z-20 flex items-center gap-2 border-2 border-[#1784cb] bg-white px-4 py-2.5 shadow-lg lg:hidden"><span className="grid size-5 place-items-center rounded-full bg-[#1784cb] font-mono text-[10px] font-bold text-white">{cart.reduce((n, x) => n + x.quantity, 0)}</span><span className="sensory-label hidden sm:block">TOTAL</span><b className="text-lg text-[#1784cb]">{money(total)}</b><ShoppingBag className="text-[#1784cb]" /></button>}
          {cartOpen && <div className="fixed inset-0 z-30 bg-slate-950/25 lg:hidden"><div className="absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-auto bg-white p-5"><Cart cart={cart} total={total} method={method} setMethod={setMethod} cash={cash} setCash={setCash} cashValue={cashValue} saving={saving} changeQty={changeQty} checkout={checkout} saveWaitingOrder={saveWaitingOrder} waitingOrders={waitingOrders} orderItems={orderItems} onPayWaiting={payWaitingOrder} onCancelWaiting={cancelWaitingOrder} play={play} clear={() => setCart([])} close={() => setCartOpen(false)} /></div></div>}
        </>
      )}
      <nav className="fixed inset-x-0 bottom-0 z-20 flex border-t border-[#cfe4f5] bg-white lg:hidden">{[...mainNav, ...extraNav].map(({ id, label, icon: Icon }) => <button key={id} onClick={() => navigate(id)} className={`flex flex-1 flex-col items-center gap-1 py-2 text-[9px] font-bold ${view === id ? 'bg-[#1784cb] text-white' : 'text-slate-400'}`}><Icon className="size-4" />{label}</button>)}</nav>
      <ToastHost toasts={toasts} onClose={(id) => setToasts((list) => list.filter((t) => t.id !== id))} />
      {error && <p className="fixed right-4 bottom-20 z-40 max-w-sm border-l-4 border-red-500 bg-white p-3 text-sm text-red-600 shadow">{error}</p>}
    </main>
  );
}

function ToastHost({ toasts, onClose }: { toasts: ToastItem[]; onClose: (id: number) => void }): React.ReactElement {
  return <>{toasts.map((t, index) => <ToastCard key={t.id} toast={t} index={index} onClose={() => onClose(t.id)} />)}</>;
}

function ToastCard({ toast, index, onClose }: { toast: ToastItem; index: number; onClose: () => void }): React.ReactElement {
  const config = { success: { icon: CheckCircle2, color: 'text-green-600' }, warning: { icon: AlertTriangle, color: 'text-amber-500' }, error: { icon: XCircle, color: 'text-red-600' }, info: { icon: Info, color: 'text-[#1784cb]' } } as const;
  const { icon: Icon, color } = config[toast.kind];
  return (
    <AlertDialog open onOpenChange={(open) => { if (!open) onClose(); }} sound={SOUND_ROLES[toast.kind]} closeSound={false} volume={0.7}>
      <AlertDialogContent overlayClassName="bg-transparent pointer-events-none" className="left-auto right-4 top-auto -translate-x-0 -translate-y-0 border-[#1784cb] p-4" style={{ bottom: 16 + index * 124 }}>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2 text-sm"><Icon className={`size-5 ${color}`} />{toast.title}</AlertDialogTitle>
          {toast.body && <AlertDialogDescription className="pl-7 text-xs">{toast.body}</AlertDialogDescription>}
          <div className="flex justify-end"><AlertDialogAction onClick={onClose} className="mt-2 px-3 py-1.5 text-xs">OK</AlertDialogAction></div>
        </AlertDialogHeader>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function Login(props: { email: string; password: string; error: string | null; setEmail: (v: string) => void; setPassword: (v: string) => void; login: (e: React.FormEvent) => Promise<void> }): React.ReactElement {
  return (
    <main className="grid min-h-screen bg-[#f6faff] p-5 sm:place-items-center">
      <form onSubmit={(e) => void props.login(e)} className="grid w-full max-w-4xl overflow-hidden sensory-surface sm:grid-cols-2">
        <section className="bg-[#1784cb] p-10 text-white">
          <p className="font-mono text-xs tracking-[.2em]">NEFO F&B / SECURE POS</p>
          <h1 className="mt-12 text-5xl font-black leading-none">Feel the<br /><span className="text-blue-200">difference.</span></h1>
          <p className="mt-6 max-w-sm text-sm leading-6 text-blue-100">Satu workspace aman untuk transaksi, stok, dan laporan outlet.</p>
        </section>
        <section className="p-10">
          <p className="sensory-label text-[#1784cb]">AKSES KARYAWAN</p>
          <h2 className="mt-3 text-3xl font-black">Masuk ke NEFO</h2>
          <label className="mt-8 block text-xs font-bold">EMAIL<input className="mt-2 w-full border border-[#cfe4f5] p-3 outline-[#1784cb]" type="email" value={props.email} onChange={(e) => props.setEmail(e.target.value)} required /></label>
          <label className="mt-4 block text-xs font-bold">PASSWORD<input className="mt-2 w-full border border-[#cfe4f5] p-3 outline-[#1784cb]" type="password" value={props.password} onChange={(e) => props.setPassword(e.target.value)} required /></label>
          {props.error && <p className="mt-4 text-sm text-red-600">{props.error}</p>}
          <button className="sensory-button mt-7 w-full">MASUK KE POS</button>
        </section>
      </form>
    </main>
  );
}

function PosView({ categories, products, selected, setSelected, search, setSearch, add }: { categories: Category[]; products: Product[]; selected: number | null; setSelected: (id: number | null) => void; search: string; setSearch: (v: string) => void; add: (p: Product) => void }): React.ReactElement {
  return (
    <section className="pr-0 lg:pr-[365px]">
      <p className="sensory-label text-[#1784cb]">OUTLET UTAMA / POS</p>
      <h1 className="mt-2 text-3xl font-black">BUAT PESANAN</h1>
      <label className="mt-6 flex items-center gap-2 border-y border-[#cfe4f5] py-4"><Search className="size-4 text-[#1784cb]" /><input className="w-full bg-transparent outline-none" placeholder="Cari menu..." value={search} onChange={(e) => setSearch(e.target.value)} /></label>
      <div className="my-5 flex gap-1.5 overflow-x-auto pb-1"><button onClick={() => setSelected(null)} className={`${selected === null ? 'sensory-button' : 'sensory-button-outline'} shrink-0 whitespace-nowrap px-3 py-2 text-[10px]`}>SEMUA</button>{categories.map((c) => <button key={c.id} onClick={() => setSelected(c.id)} className={`${selected === c.id ? 'sensory-button' : 'sensory-button-outline'} shrink-0 whitespace-nowrap px-3 py-2 text-[10px]`}>{c.name}</button>)}</div>
      <div className="grid grid-cols-2 gap-1.5 border border-[#cfe4f5] bg-[#cfe4f5] sm:grid-cols-3 lg:grid-cols-4">{products.map((p) => <button key={p.id} onClick={() => add(p)} className="group bg-white px-3.5 py-3 text-left hover:bg-[#eff8ff]"><b className="block truncate text-sm leading-tight">{p.name}</b><span className="mt-1 block text-sm font-black text-[#1784cb]">{money(Number(p.selling_price))}</span></button>)}</div>
      {products.length === 0 && <p className="sensory-surface p-8 text-center text-sm text-slate-500">Belum ada menu aktif untuk ditampilkan.</p>}
    </section>
  );
}

function Cart({ cart, total, method, setMethod, cash, setCash, cashValue, saving, changeQty, checkout, saveWaitingOrder, waitingOrders, orderItems, onPayWaiting, onCancelWaiting, play, clear, close }: { cart: CartLine[]; total: number; method: 'cash' | 'qris'; setMethod: (m: 'cash' | 'qris') => void; cash: string; setCash: (v: string) => void; cashValue: number; saving: boolean; changeQty: (id: number, step: number) => void; checkout: () => Promise<void>; saveWaitingOrder: () => Promise<void>; waitingOrders: Order[]; orderItems: OrderItem[]; onPayWaiting: (order: Order, method: 'cash' | 'qris', received?: number) => Promise<void>; onCancelWaiting: (order: Order) => Promise<void>; play: (kind: SoundKind) => void; clear: () => void; close: () => void }): React.ReactElement {
  const [tab, setTab] = useState<'kasir' | 'tunggu'>('kasir');
  useEffect(() => { if (tab === 'tunggu' && waitingOrders.length === 0) setTab('kasir'); }, [tab, waitingOrders.length]);
  return (
    <aside className="sensory-surface flex min-h-[420px] flex-col p-5">
      <header className="flex items-center justify-between gap-2 border-b border-[#cfe4f5] pb-4">
        <div className="flex gap-1.5">
          <button onClick={() => { play('tap'); setTab('kasir'); }} className={tab === 'kasir' ? 'sensory-button px-4 py-2 text-xs' : 'sensory-button-outline px-4 py-2 text-xs'}>KASIR</button>
          <button onClick={() => { play('tap'); setTab('tunggu'); }} className={tab === 'tunggu' ? 'sensory-button px-4 py-2 text-xs' : 'sensory-button-outline px-4 py-2 text-xs'}>TUNGGU{waitingOrders.length > 0 && <span className="ml-1.5 rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-amber-950">{waitingOrders.length}</span>}</button>
        </div>
        <div className="flex gap-2"><button className="sensory-button-outline lg:hidden" onClick={close}><X className="size-3" /></button>{tab === 'kasir' && <button className="sensory-button-outline" onClick={clear}>HAPUS</button>}</div>
      </header>
      {tab === 'tunggu' ? (
        <div className="flex-1 overflow-auto py-3">
          {waitingOrders.length === 0 ? <p className="py-10 text-center text-sm text-slate-400">Belum ada pesanan tunggu.</p> : <div className="space-y-2">{waitingOrders.map((order) => <WaitingOrderPayment key={order.id} order={order} items={orderItems.filter((item) => item.order_id === order.id)} saving={saving} onPay={onPayWaiting} onCancel={onCancelWaiting} />)}</div>}
        </div>
      ) : (
        <div className="flex-1 py-3">{cart.length === 0 ? <p className="py-10 text-center text-sm text-slate-400">Pilih menu untuk memulai pesanan.</p> : cart.map((x) => <div key={x.id} className="flex items-center justify-between border-b border-[#e3f0fa] py-3"><div><b className="text-sm">{x.name}</b><p className="text-xs text-[#1784cb]">{money(Number(x.selling_price))}</p></div><div className="flex items-center gap-2"><button className="sensory-button-outline px-2" onClick={() => changeQty(x.id, -1)}>-</button><b>{x.quantity}</b><button className="sensory-button-outline px-2" onClick={() => changeQty(x.id, 1)}>+</button></div></div>)}</div>
      )}
      {tab === 'kasir' && <footer className="border-t-2 border-[#1784cb] pt-4">
        <div className="flex justify-between"><span className="sensory-label">TOTAL</span><b className="text-2xl text-[#1784cb]">{money(total)}</b></div>
        <div className="mt-4 grid grid-cols-2 gap-2"><button className={method === 'cash' ? 'sensory-button' : 'sensory-button-outline'} onClick={() => { play('tap'); setMethod('cash'); }}>CASH</button><button className={method === 'qris' ? 'sensory-button' : 'sensory-button-outline'} onClick={() => { play('tap'); setMethod('qris'); }}>QRIS</button></div>
        {method === 'cash' && <div className="mt-3"><div className="flex items-center gap-2"><input className="min-w-0 flex-1 border border-[#cfe4f5] p-3" inputMode="numeric" placeholder="Uang diterima" value={cash} onChange={(e) => setCash(e.target.value)} /><button className="sensory-button-outline shrink-0 px-3 py-3 text-xs" onClick={() => { play('tap'); setCash(String(total)); }}>UANG PAS</button></div>
          <div className="mt-2 grid grid-cols-5 gap-1">{[5000, 10000, 20000, 50000, 100000].map((denom) => <button key={denom} className="sensory-button-outline px-0 py-1.5 font-mono text-[10px]" onClick={() => { play('tap'); setCash(String(cashValue + denom)); }}>{denom / 1000}K</button>)}</div></div>}
        {method === 'cash' && cashValue > 0 && <p className="mt-2 text-xs">Kembalian: <b>{money(Math.max(0, cashValue - total))}</b></p>}
        <div className="mt-5 grid grid-cols-2 gap-2"><button disabled={!cart.length || saving} onClick={() => { void saveWaitingOrder(); setTab('tunggu'); }} className="sensory-button-outline">SIMPAN TUNGGU</button><button disabled={!cart.length || saving || (method === 'cash' && cashValue < total)} onClick={() => void checkout()} className="sensory-button">{saving ? 'MEMPROSES...' : 'BAYAR SEKARANG'}</button></div>
      </footer>}
    </aside>
  );
}

function DataView({ title, subtitle, headers, rows }: { title: string; subtitle: string; headers: string[]; rows: string[][] }): React.ReactElement {
  return (
    <section>
      <p className="sensory-label text-[#1784cb]">OPERASIONAL</p>
      <h1 className="mt-2 text-3xl font-black">{title}</h1>
      <p className="mt-2 text-sm text-slate-500">{subtitle}</p>
      <div className="sensory-surface mt-7 overflow-auto">
        <table className="w-full min-w-[550px] text-left text-sm">
          <thead className="border-b border-[#cfe4f5] font-mono text-[10px] tracking-widest text-slate-500"><tr>{headers.map((h) => <th key={h} className="p-4">{h}</th>)}</tr></thead>
          <tbody>{rows.length ? rows.map((row, i) => <tr key={i} className="border-b border-[#eff6fb] last:border-0">{row.map((cell, j) => <td key={j} className="p-4">{cell}</td>)}</tr>) : <tr><td className="p-8 text-center text-slate-400" colSpan={headers.length}>Belum ada data.</td></tr>}</tbody>
        </table>
      </div>
    </section>
  );
}

function WaitingOrderPayment({ order, items, saving, onPay, onCancel }: { order: Order; items: OrderItem[]; saving: boolean; onPay: (order: Order, method: 'cash' | 'qris', received?: number) => Promise<void>; onCancel: (order: Order) => Promise<void> }): React.ReactElement {
  const [method, setMethod] = useState<'cash' | 'qris'>('cash'); const [cash, setCash] = useState(''); const [details, setDetails] = useState(false); const total = Number(order.total); const received = Number(cash.replace(/\D/g, '')) || 0;
  return <div className="border border-amber-300 bg-amber-50 p-3"><div className="flex items-start justify-between gap-2"><div><b className="block text-xs">{order.order_number}</b><span className="font-mono text-[10px] text-slate-500">{new Date(order.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</span></div><b className="text-sm text-amber-700">{money(total)}</b></div><button onClick={() => setDetails((open) => !open)} className="mt-2 text-xs font-bold text-[#1784cb]">{details ? 'SEMBUNYIKAN DETAIL' : `LIHAT DETAIL (${items.length} ITEM)`}</button>{details && <div className="mt-2 border-y border-amber-200 py-2 text-xs">{items.length === 0 ? <p className="text-slate-500">Detail item belum dimuat.</p> : items.map((item, index) => <div key={index} className="flex justify-between gap-2 py-1"><span>{item.quantity} x {item.product_name}</span><span>{money(Number(item.unit_price) * item.quantity)}</span></div>)}</div>}<div className="mt-2 grid grid-cols-2 gap-1"><button onClick={() => setMethod('cash')} className={method === 'cash' ? 'sensory-button py-1.5 text-[10px]' : 'sensory-button-outline py-1.5 text-[10px]'}>CASH</button><button onClick={() => setMethod('qris')} className={method === 'qris' ? 'sensory-button py-1.5 text-[10px]' : 'sensory-button-outline py-1.5 text-[10px]'}>QRIS</button></div>{method === 'cash' && <div className="mt-2"><div className="flex gap-1"><input className="min-w-0 flex-1 border border-amber-200 bg-white p-2 text-xs" inputMode="numeric" placeholder="Uang diterima" value={cash} onChange={(event) => setCash(event.target.value)} /><button onClick={() => setCash(String(total))} className="sensory-button-outline px-2 py-1 text-[10px]">PAS</button></div><div className="mt-1 grid grid-cols-5 gap-1">{[5000, 10000, 20000, 50000, 100000].map((value) => <button key={value} onClick={() => setCash(String(received + value))} className="sensory-button-outline px-0 py-1 text-[9px]">{value / 1000}K</button>)}</div>{received > 0 && <p className="mt-1 text-[10px]">Kembalian: <b>{money(Math.max(0, received - total))}</b></p>}</div>}<div className="mt-2 grid grid-cols-2 gap-1"><button disabled={saving} onClick={() => void onCancel(order)} className="border border-red-300 bg-white py-1.5 text-[10px] font-bold text-red-600">BATALKAN</button><button disabled={saving || (method === 'cash' && received < total)} onClick={() => void onPay(order, method, method === 'cash' ? received : undefined)} className="sensory-button py-1.5 text-[10px]">SELESAIKAN</button></div></div>;
}

function HistoryView({ orders, waitingOrders, orderItems, payments, onDelete, onPayWaiting, onCancelWaiting, saving }: { orders: Order[]; waitingOrders: Order[]; orderItems: OrderItem[]; payments: Payment[]; onDelete: (order: Order) => Promise<void>; onPayWaiting: (order: Order, method: 'cash' | 'qris', received?: number) => Promise<void>; onCancelWaiting: (order: Order) => Promise<void>; saving: boolean }): React.ReactElement {
  const [expanded, setExpanded] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Order | null>(null);
  const [showAllProducts, setShowAllProducts] = useState(false);
  const paidItems = orderItems.filter((it) => it.orders?.status === 'paid');
  const byOrder = useMemo(() => { const map = new Map<number, OrderItem[]>(); for (const it of paidItems) { const list = map.get(it.order_id) ?? []; list.push(it); map.set(it.order_id, list); } return map; }, [paidItems]);
  const allLeaderboard = useMemo(() => { const map = new Map<string, { qty: number; revenue: number }>(); for (const it of paidItems) { const cur = map.get(it.product_name) ?? { qty: 0, revenue: 0 }; cur.qty += it.quantity; cur.revenue += Number(it.unit_price) * it.quantity; map.set(it.product_name, cur); } return [...map.entries()].sort((a, b) => b[1].qty - a[1].qty); }, [paidItems]);
  const leaderboard = allLeaderboard.slice(0, 5);
  const maxQty = Math.max(1, ...allLeaderboard.map(([, v]) => v.qty));
  const methodOf = (orderId: number) => payments.find((p) => p.order_id === orderId)?.method ?? 'cash';
  return (
    <section>
      <p className="sensory-label text-[#1784cb]">OUTLET UTAMA / RIWAYAT</p>
      <h1 className="mt-2 text-3xl font-black">RIWAYAT TRANSAKSI</h1>
      <p className="mt-2 text-sm text-slate-500">{orders.length} transaksi berbayar · produk terlaris dari {orders.length} transaksi.</p>
      {waitingOrders.length > 0 && <article className="mt-6 border border-amber-300 bg-amber-50 p-5"><p className="sensory-label text-amber-700">MENUNGGU PEMBAYARAN</p><h2 className="mt-1 font-black">{waitingOrders.length} pesanan belum dibayar</h2><div className="mt-4 grid gap-3 md:grid-cols-2">{waitingOrders.map((order) => <WaitingOrderPayment key={order.id} order={order} items={orderItems.filter((item) => item.order_id === order.id)} saving={saving} onPay={onPayWaiting} onCancel={onCancelWaiting} />)}</div></article>}
      <article className="sensory-surface mt-7 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2"><p className="sensory-label">PRODUK TERLARIS</p><button onClick={() => setShowAllProducts(true)} className="sensory-button-outline px-3 py-1 text-[10px]">LIHAT SEMUA ({allLeaderboard.length})</button></div>
        <div className="mt-4 space-y-4">{leaderboard.length === 0 ? <p className="py-6 text-center text-sm text-slate-400">Belum ada penjualan tercatat.</p> : leaderboard.map(([name, v], index) => (
          <div key={name} className="flex items-center gap-3">
            <span className="grid size-8 shrink-0 place-items-center bg-[#f1f8fe] text-sm font-black text-[#1784cb]">{index === 0 ? <Trophy className="size-4 text-amber-500" /> : index + 1}</span>
            <div className="min-w-0 flex-1"><div className="flex items-baseline justify-between gap-2"><b className="truncate text-sm">{name}</b><span className="shrink-0 font-mono text-[10px] text-slate-500">{v.qty} terjual · {money(v.revenue)}</span></div><div className="mt-1.5 h-2 bg-[#eef5fc]"><div className="h-full bg-[#1784cb]" style={{ width: `${Math.round((v.qty / maxQty) * 100)}%` }} /></div></div>
          </div>
        ))}</div>
      </article>
      {showAllProducts && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4">
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col bg-white shadow-2xl sm:border-2 sm:border-[#1784cb]">
            <div className="flex items-center justify-between border-b border-[#cfe4f5] p-4"><div><p className="sensory-label text-[#1784cb]">RANKING PENJUALAN</p><h2 className="mt-1 text-xl font-black">SEMUA PRODUK TERLARIS</h2></div><button onClick={() => setShowAllProducts(false)} className="sensory-button-outline p-2"><X className="size-4" /></button></div>
            <div className="flex-1 overflow-auto p-4">
              {allLeaderboard.length === 0 ? <p className="py-8 text-center text-sm text-slate-400">Belum ada penjualan tercatat.</p> : (
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#cfe4f5] font-mono text-[10px] tracking-widest text-slate-500"><tr><th className="p-3">#</th><th className="p-3">PRODUK</th><th className="p-3 text-right">TERJUAL</th><th className="p-3 text-right">PENDAPATAN</th></tr></thead>
                  <tbody>{allLeaderboard.map(([name, v], index) => (
                    <tr key={name} className="border-b border-[#eff6fb] last:border-0">
                      <td className="p-3 font-mono text-xs text-slate-500">{index === 0 ? <Trophy className="size-4 text-amber-500" /> : index + 1}</td>
                      <td className="p-3 font-bold">{name}</td>
                      <td className="p-3 text-right font-mono text-xs">{v.qty}</td>
                      <td className="p-3 text-right font-mono text-xs font-black text-[#1784cb]">{money(v.revenue)}</td>
                    </tr>
                  ))}</tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
      <div className="sensory-surface mt-6 overflow-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-[#cfe4f5] font-mono text-[10px] tracking-widest text-slate-500"><tr><th className="p-4">WAKTU</th><th className="p-4">PESANAN</th><th className="p-4">ITEM</th><th className="p-4">METODE</th><th className="p-4 text-right">TOTAL</th><th className="p-4" /></tr></thead>
          <tbody>{orders.length === 0 ? <tr><td className="p-8 text-center text-slate-400" colSpan={6}>Belum ada transaksi.</td></tr> : orders.map((order) => { const items = byOrder.get(order.id) ?? []; const open = expanded === order.id; return (
            <Fragment key={order.id}>
              <tr className="border-b border-[#eff6fb] last:border-0">
                <td className="p-4 font-mono text-xs">{new Date(order.created_at).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</td>
                <td className="p-4 font-bold">{order.order_number}</td>
                <td className="p-4"><button onClick={() => setExpanded(open ? null : order.id)} className="inline-flex items-center gap-1 rounded-none border border-[#cfe4f5] px-2 py-1 text-xs font-bold hover:border-[#1784cb] hover:text-[#1784cb]">{items.length} item <ChevronDown className={`size-3 transition-transform ${open ? 'rotate-180' : ''}`} /></button></td>
                <td className="p-4">{methodOf(order.id) === 'cash' ? <span className="inline-flex items-center gap-1 border border-[#1784cb]/40 bg-[#eaf6fe] px-2 py-1 font-mono text-[10px] font-bold text-[#1784cb]"><Banknote className="size-3" />CASH</span> : <span className="inline-flex items-center gap-1 border border-emerald-600/40 bg-emerald-50 px-2 py-1 font-mono text-[10px] font-bold text-emerald-700"><CreditCard className="size-3" />QRIS</span>}</td>
                <td className="p-4 text-right font-black text-[#1784cb]">{money(Number(order.total))}</td>
                <td className="p-4 text-right"><button aria-label={`Hapus ${order.order_number}`} onClick={() => setConfirmDelete(order)} className="sensory-button-outline px-2 text-red-600 hover:border-red-500"><Trash2 className="size-3.5" /></button></td>
              </tr>
              {open && <tr className="border-b border-[#eff6fb] bg-[#f8fbff]"><td className="p-4" colSpan={6}><div className="space-y-1">{items.length === 0 ? <p className="text-xs text-slate-400">Detail item tidak tersedia.</p> : items.map((it, i) => <div key={i} className="flex items-center justify-between gap-3 text-xs"><span className="min-w-0 truncate">{it.quantity} × {it.product_name}</span><span className="shrink-0 font-mono">{money(Number(it.unit_price) * it.quantity)}</span></div>)}</div></td></tr>}
            </Fragment>
          ); })}</tbody>
        </table>
      </div>
      {confirmDelete !== null && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/40 p-4"><div className="w-full max-w-md bg-white p-5 shadow-2xl sm:border-2 sm:border-[#1784cb]"><div className="flex items-center justify-between border-b border-[#cfe4f5] pb-4"><div><p className="sensory-label text-[#1784cb]">HAPUS TRANSAKSI</p><h2 className="mt-1 text-xl font-black">Hapus transaksi?</h2></div><button onClick={() => setConfirmDelete(null)} className="sensory-button-outline p-2"><X className="size-4" /></button></div><p className="mt-4 text-sm text-slate-600">Data transaksi {confirmDelete.order_number} beserta pergerakan stok akan dihapus permanen. Tindakan ini tidak dapat dibatalkan.</p><div className="mt-5 grid grid-cols-2 gap-2"><button onClick={() => setConfirmDelete(null)} className="sensory-button-outline">BATAL</button><button onClick={() => { void onDelete(confirmDelete); setConfirmDelete(null); }} className="bg-red-600 px-3 py-2 font-bold text-white hover:bg-red-700">HAPUS</button></div></div></div>}
    </section>
  );
}

function DashboardView({ orders, expenses, products, isOwner }: { orders: Order[]; expenses: Expense[]; products: Product[]; isOwner: boolean }): React.ReactElement {
  const fmt = (v: number) => (isOwner ? money(v) : '••••••');
  const isoDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const isoMonth = (d: Date) => isoDate(d).slice(0, 7);
  const dayKey = (iso: string) => isoDate(new Date(iso));
  const monthKey = (iso: string) => isoMonth(new Date(iso));
  const [period, setPeriod] = useState<'all' | 'daily' | 'monthly'>('monthly');
  const [selectedDay, setSelectedDay] = useState(() => isoDate(new Date()));
  const [selectedMonth, setSelectedMonth] = useState(() => isoMonth(new Date()));
  // Order timestamps are full date-times; expense dates are YYYY-MM-DD.
  const inPeriod = (iso: string): boolean => { if (period === 'daily') return dayKey(iso) === selectedDay; if (period === 'monthly') return monthKey(iso) === selectedMonth; return true; };
  const inDatePeriod = (date: string): boolean => { if (period === 'daily') return date === selectedDay; if (period === 'monthly') return date.slice(0, 7) === selectedMonth; return true; };
  const periodOrders = orders.filter((o) => inPeriod(o.created_at));
  const periodExpenses = expenses.filter((e) => inDatePeriod(e.date)).reduce((n, e) => n + Number(e.amount), 0);
  const omzet = periodOrders.reduce((n, o) => n + Number(o.total), 0);
  const labaBersih = omzet - periodExpenses;
  return (
    <section>
      <p className="sensory-label text-[#1784cb]">OUTLET UTAMA / DASHBOARD</p>
      <h1 className="mt-2 text-3xl font-black">RINGKASAN BISNIS</h1>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div className="flex border border-[#cfe4f5]">
          {(['all', 'daily', 'monthly'] as const).map((p) => (
            <button key={p} className={period === p ? 'sensory-button rounded-none' : 'sensory-button-outline rounded-none'} onClick={() => setPeriod(p)}>{p === 'all' ? 'Semua' : p === 'daily' ? 'Harian' : 'Bulanan'}</button>
          ))}
        </div>
        {period === 'daily' && (
          <label className="flex items-center gap-1 border border-[#cfe4f5] bg-white px-2 py-1 font-mono text-[10px] text-slate-500"><span>TANGGAL</span><input max={isoDate(new Date())} className="bg-transparent text-[11px] text-slate-900 outline-none" type="date" value={selectedDay} onChange={(event) => setSelectedDay(event.target.value)} /></label>
        )}
        {period === 'monthly' && (
          <label className="flex items-center gap-1 border border-[#cfe4f5] bg-white px-2 py-1 font-mono text-[10px] text-slate-500"><span>BULAN</span><input max={isoMonth(new Date())} className="bg-transparent text-[11px] text-slate-900 outline-none" type="month" value={selectedMonth} onChange={(event) => setSelectedMonth(event.target.value)} /></label>
        )}
      </div>
      <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="PENDAPATAN / OMZET" value={fmt(omzet)} />
        <Metric label="KAS KELUAR" value={fmt(periodExpenses)} />
        <Metric label="LABA BERSIH" value={fmt(labaBersih)} accent />
        <Metric label="TRANSAKSI TOTAL" value={String(periodOrders.length)} />
      </div>
      <div className="mt-6">
        <div className="sensory-surface p-5">
          <p className="sensory-label">MENU TERDAFTAR</p>
          <b className="mt-3 block text-3xl text-[#1784cb]">{products.length}</b>
          <p className="mt-1 text-sm text-slate-500">Produk aktif di katalog POS.</p>
        </div>
      </div>
      <div className="mt-6"><DataView title="TRANSAKSI TERAKHIR" subtitle="5 pesanan berbayar terbaru." headers={['ORDER', 'WAKTU', 'TOTAL']} rows={orders.slice(0, 5).map((o) => [o.order_number, new Date(o.created_at).toLocaleString('id-ID'), money(Number(o.total))])} /></div>
    </section>
  );
}

function ReportsView({ orders, orderItems, purchases, expenses, target, setTarget, saveTarget, isOwner }: { orders: Order[]; orderItems: OrderItem[]; purchases: Purchase[]; expenses: Expense[]; target: number; setTarget: (v: number) => void; saveTarget: (v: number) => Promise<void>; isOwner: boolean }): React.ReactElement {
  const DAY_PAGE_SIZE = 8;
  const [dayPage, setDayPage] = useState(1);
  const [now, setNow] = useState(() => new Date());
  const fmt = (v: number) => (isOwner ? money(v) : '••••••');
  const isoDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const isoMonth = (d: Date) => isoDate(d).slice(0, 7);
  const [selectedDay, setSelectedDay] = useState(() => isoDate(new Date()));
  useEffect(() => { const timer = window.setInterval(() => setNow(new Date()), 1000); return () => window.clearInterval(timer); }, []);
  const dayKey = (iso: string) => isoDate(new Date(iso));
  const today = isoDate(now);
  useEffect(() => { setSelectedDay(today); }, [today]);
  const daily = new Map<string, { count: number; sales: number }>();
  for (const o of orders) { const k = dayKey(o.created_at); const d = daily.get(k) ?? { count: 0, sales: 0 }; d.count += 1; d.sales += Number(o.total); daily.set(k, d); }
  const expensesByDay = new Map<string, number>(); for (const e of expenses) expensesByDay.set(e.date, (expensesByDay.get(e.date) ?? 0) + Number(e.amount));
  const rows = [...daily.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([k, v]) => ({ day: k, count: v.count, sales: v.sales, expenses: expensesByDay.get(k) ?? 0, laba: v.sales - (expensesByDay.get(k) ?? 0) }));
  const todayRow = rows.find((r) => r.day === today); const todaySales = todayRow?.sales ?? 0; const goalPct = target > 0 ? Math.min(100, Math.round((todaySales / target) * 100)) : 0;
  const selectedRow = rows.find((r) => r.day === selectedDay); const selectedSales = selectedRow?.sales ?? 0; const selectedExpense = expenses.filter((expense) => expense.date === selectedDay).reduce((sum, expense) => sum + Number(expense.amount), 0); const selectedLaba = selectedSales - selectedExpense;
  const itemsByOrder = useMemo(() => { const map = new Map<number, OrderItem[]>(); for (const it of orderItems) { if (it.orders?.status !== 'paid') continue; const list = map.get(it.order_id) ?? []; list.push(it); map.set(it.order_id, list); } return map; }, [orderItems]);
  const selectedOrders = useMemo(() => orders.filter((o) => dayKey(o.created_at) === selectedDay).sort((a, b) => a.created_at.localeCompare(b.created_at)), [orders, selectedDay]);
  const dayRows = rows.filter((r) => r.day === selectedDay); const dayPageCount = Math.max(1, Math.ceil(dayRows.length / DAY_PAGE_SIZE)); const dayPageSafe = Math.min(dayPage, dayPageCount); const dayPageRows = dayRows.slice((dayPageSafe - 1) * DAY_PAGE_SIZE, dayPageSafe * DAY_PAGE_SIZE);
  const days = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - (6 - i)); return isoDate(d); }); const maxSales = Math.max(1, ...days.map((d) => daily.get(d)?.sales ?? 0));
  const [period, setPeriod] = useState<'daily' | 'monthly'>('daily');
  const monthKey = (iso: string) => isoMonth(new Date(iso));
  const monthly = new Map<string, { count: number; sales: number }>();
  for (const o of orders) { const k = monthKey(o.created_at); const d = monthly.get(k) ?? { count: 0, sales: 0 }; d.count += 1; d.sales += Number(o.total); monthly.set(k, d); }
  const expensesByMonth = new Map<string, number>(); for (const e of expenses) { const m = e.date.slice(0, 7); expensesByMonth.set(m, (expensesByMonth.get(m) ?? 0) + Number(e.amount)); }
  const monthRows = [...monthly.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([k, v]) => { const expenses = expensesByMonth.get(k) ?? 0; return { month: k, count: v.count, sales: v.sales, expenses, laba: v.sales - expenses }; });
  const currentMonth = isoMonth(now);
  const [selectedMonth, setSelectedMonth] = useState(() => isoMonth(new Date()));
  useEffect(() => { setSelectedMonth(currentMonth); }, [currentMonth]);
  const [expandedDays, setExpandedDays] = useState<ReadonlySet<string>>(new Set());
  const toggleDay = (day: string): void => setExpandedDays((prev) => { const next = new Set(prev); if (next.has(day)) next.delete(day); else next.add(day); return next; });
  useEffect(() => { if (dayPage > dayPageCount) setDayPage(dayPageCount); }, [dayPage, dayPageCount]);
  const monthSalesTotal = monthRows.reduce((n, r) => n + r.sales, 0); const monthExpensesTotal = monthRows.reduce((n, r) => n + r.expenses, 0); const monthLabaTotal = monthSalesTotal - monthExpensesTotal; const allSalesTotal = rows.reduce((n, r) => n + r.sales, 0); const allExpensesTotal = expenses.reduce((n, e) => n + Number(e.amount), 0); const allLabaTotal = allSalesTotal - allExpensesTotal;
  // Per-day breakdown of the SELECTED month (every calendar day) plus the
  // items sold each day — feeds the "Laporan per hari" table, the item
  // detail list, and the monthly CSV/PDF export.
  const daysInSelectedMonth = new Date(Number(selectedMonth.slice(0, 4)), Number(selectedMonth.slice(5, 7)), 0).getDate();
  const monthDaily = (() => {
    const byDay = new Map<string, { count: number; sales: number; items: Map<string, { qty: number; revenue: number }> }>();
    for (const o of orders) { if (monthKey(o.created_at) !== selectedMonth) continue; const k = dayKey(o.created_at); const d = byDay.get(k) ?? { count: 0, sales: 0, items: new Map() }; d.count += 1; d.sales += Number(o.total); byDay.set(k, d); }
    for (const it of orderItems) { if (it.orders?.status !== 'paid' || !it.orders.created_at) continue; if (monthKey(it.orders.created_at) !== selectedMonth) continue; const k = dayKey(it.orders.created_at); const d = byDay.get(k) ?? { count: 0, sales: 0, items: new Map() }; const item = d.items.get(it.product_name) ?? { qty: 0, revenue: 0 }; item.qty += it.quantity; item.revenue += Number(it.unit_price) * it.quantity; d.items.set(it.product_name, item); byDay.set(k, d); }
    const rows: Array<{ day: string; count: number; itemQty: number; sales: number; expenses: number; laba: number; items: Array<{ name: string; qty: number; revenue: number }> }> = [];
    for (let day = 1; day <= daysInSelectedMonth; day++) {
      const key = `${selectedMonth}-${String(day).padStart(2, '0')}`;
      const d = byDay.get(key);
      const items = d ? [...d.items.entries()].sort((a, b) => b[1].revenue - a[1].revenue).map(([name, v]) => ({ name, qty: v.qty, revenue: v.revenue })) : [];
      const sales = d?.sales ?? 0; const expenses = expensesByDay.get(key) ?? 0;
      rows.push({ day: key, count: d?.count ?? 0, itemQty: items.reduce((n, i) => n + i.qty, 0), sales, expenses, laba: sales - expenses, items });
    }
    return rows;
  })();
  const selectedMonthSales = monthDaily.reduce((n, r) => n + r.sales, 0); const selectedMonthExpenses = monthDaily.reduce((n, r) => n + r.expenses, 0); const selectedMonthLaba = selectedMonthSales - selectedMonthExpenses; const selectedMonthTransactions = monthDaily.reduce((n, r) => n + r.count, 0);
  const monthLabel = new Date(`${selectedMonth}-01T00:00:00`).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' }).toUpperCase();
  const monthDaysWithItems = monthDaily.filter((r) => r.items.length > 0);
  return (
    <section className="flex flex-col">
      <div className="print-hide flex flex-wrap items-end justify-between gap-4">
        <div><p className="sensory-label text-[#1784cb]">Operasional · LIVE DATABASE</p><h1 className="mt-1 text-3xl font-black">DASHBOARD OUTLET</h1></div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex border border-[#cfe4f5]"><button className={period === 'daily' ? 'sensory-button rounded-none' : 'sensory-button-outline rounded-none'} onClick={() => { setPeriod('daily'); setDayPage(1); }}>Harian</button><button className={period === 'monthly' ? 'sensory-button rounded-none' : 'sensory-button-outline rounded-none'} onClick={() => { setPeriod('monthly'); setDayPage(1); }}>Bulanan</button></div>
          <label className="flex items-center gap-1 border border-[#cfe4f5] bg-white px-2 py-1 font-mono text-[10px] text-slate-500"><span>{period === 'monthly' ? 'BULAN' : 'TANGGAL'}</span>{period === 'monthly' ? <input max={currentMonth} className="bg-transparent text-[11px] text-slate-900 outline-none" type="month" value={selectedMonth} onChange={(event) => setSelectedMonth(event.target.value)} /> : <input max={today} className="bg-transparent text-[11px] text-slate-900 outline-none" type="date" value={selectedDay} onChange={(event) => setSelectedDay(event.target.value)} />}</label>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => { const csv = period === 'monthly' ? ['BULAN,TRANSAKSI,PENJUALAN,PENGELUARAN,LABA BERSIH', ...monthRows.map((r) => `${r.month},${r.count},${r.sales},${r.expenses},${r.laba}`), '', `LAPORAN PER HARI (${selectedMonth})`, 'TANGGAL,TRANSAKSI,ITEM TERJUAL,PENJUALAN,PENGELUARAN,LABA BERSIH', ...monthDaily.map((r) => `${r.day},${r.count},${r.itemQty},${r.sales},${r.expenses},${r.laba}`), '', `DETAIL ITEM TERJUAL (${selectedMonth})`, 'TANGGAL,ITEM,QTY,TOTAL', ...monthDaily.flatMap((r) => r.items.map((i) => `${r.day},"${i.name.replace(/"/g, '""')}",${i.qty},${i.revenue}`))].join('\n') : ['TANGGAL,TRANSAKSI,PENJUALAN,PENGELUARAN,LABA BERSIH', ...rows.map((r) => `${r.day},${r.count},${r.sales},${r.expenses},${r.laba}`)].join('\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = `nefo-report-${today}.csv`; a.click(); }} className="sensory-button-outline"><Download className="size-3.5" /> CSV</button>
            <button onClick={() => window.print()} className="sensory-button-outline"><FileSpreadsheet className="size-3.5" /> PDF</button>
          </div>
        </div>
      </div>
      <article className="print-hide mt-6 border border-[#cfe4f5] bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-2"><h2 className="font-bold">TARGET PENJUALAN HARI INI</h2><p className="font-mono text-[10px] text-slate-500">{now.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}<span className="mx-1">·</span><span className="text-[#1784cb]">{now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span></p></div>
        <div className="mt-4 flex flex-wrap items-end gap-3"><label className="font-mono text-[10px] text-slate-500">GOAL (Rp)<input min="0" className="mt-1 block w-40 border border-[#cfe4f5] p-2 text-sm" type="number" value={target || ''} onChange={(e) => setTarget(Number(e.target.value))} /></label><button onClick={() => void saveTarget(target)} className="sensory-button">Simpan goal</button></div>
        <div className="mt-4"><div className="mb-1 flex justify-between font-mono text-[10px]"><span>{fmt(todaySales)} / {fmt(target)}</span><span>{goalPct}%</span></div><div className="h-3 overflow-hidden bg-zinc-100"><div className="h-full bg-[#1784cb] transition-all" style={{ width: `${goalPct}%` }} /></div></div>
      </article>
      <div className="print-hide mt-6 grid gap-px border border-[#cfe4f5] bg-[#cfe4f5] sm:grid-cols-2 lg:grid-cols-4">
        <ReportMetric label={period === 'monthly' ? 'PENDAPATAN BULAN' : 'PENDAPATAN HARI INI'} value={fmt(period === 'monthly' ? selectedMonthSales : selectedSales)} />
        <ReportMetric label={period === 'monthly' ? 'PENGELUARAN BULAN' : 'PENGELUARAN HARI INI'} value={fmt(period === 'monthly' ? selectedMonthExpenses : selectedExpense)} />
        <ReportMetric label={period === 'monthly' ? 'LABA BERSIH BULAN' : 'LABA BERSIH HARI INI'} value={fmt(period === 'monthly' ? selectedMonthLaba : selectedLaba)} />
        <ReportMetric label="TRANSAKSI" value={String(period === 'monthly' ? selectedMonthTransactions : (selectedRow?.count ?? 0))} />
      </div>
      {period === 'monthly' ? (
        <Fragment>
        <article className="mt-6 overflow-x-auto border border-[#cfe4f5] bg-white">
          <div className="border-b border-[#cfe4f5] p-4"><h2 className="font-bold">LAPORAN KEUANGAN BULANAN</h2></div>
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="bg-[#1784cb] font-mono text-[10px] tracking-widest text-white"><tr><th className="p-3">BULAN</th><th className="p-3">TRANSAKSI</th><th className="p-3">PENJUALAN</th><th className="p-3">PENGELUARAN</th><th className="p-3">LABA BERSIH</th></tr></thead>
            <tbody>{monthRows.length === 0 ? <tr><td className="p-8 text-center text-slate-400" colSpan={5}>Belum ada transaksi tercatat.</td></tr> : monthRows.map((r) => <tr key={r.month} className="border-t border-[#cfe4f5]"><td className="p-3 font-mono">{new Date(`${r.month}-01T00:00:00`).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}</td><td className="p-3">{r.count}</td><td className="p-3 font-bold">{money(r.sales)}</td><td className="p-3 text-red-600">{money(r.expenses)}</td><td className="p-3 font-bold text-[#1784cb]">{money(r.laba)}</td></tr>)}</tbody>
          </table>
        </article>
        <article className="mt-6 overflow-x-auto border border-[#cfe4f5] bg-white">
          <div className="border-b border-[#cfe4f5] p-4"><h2 className="font-bold">LAPORAN PER HARI · {monthLabel}</h2><p className="mt-1 font-mono text-[10px] text-slate-400">Klik baris tanggal untuk melihat detail item terjual.</p></div>
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead className="bg-[#1784cb] font-mono text-[10px] tracking-widest text-white"><tr><th className="p-3">TANGGAL</th><th className="p-3">TRANSAKSI</th><th className="p-3">ITEM TERJUAL</th><th className="p-3">PENJUALAN</th><th className="p-3">PENGELUARAN</th><th className="p-3">LABA BERSIH</th></tr></thead>
            <tbody>{monthDaily.map((r) => (
              <Fragment key={r.day}>
                <tr onClick={() => toggleDay(r.day)} className={`cursor-pointer border-t border-[#cfe4f5] transition-colors hover:bg-[#f2f8fd] ${expandedDays.has(r.day) ? 'bg-[#eef7fd]' : ''}`}>
                  <td className="p-3 font-mono"><span className="inline-flex items-center gap-1.5"><ChevronDown className={`size-3 text-slate-400 transition-transform ${expandedDays.has(r.day) ? 'rotate-180' : ''}`} />{new Date(`${r.day}T00:00:00`).toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' })}</span></td>
                  <td className="p-3">{r.count}</td>
                  <td className="p-3">{r.itemQty}</td>
                  <td className="p-3 font-bold">{money(r.sales)}</td>
                  <td className="p-3 text-red-600">{money(r.expenses)}</td>
                  <td className="p-3 font-bold text-[#1784cb]">{money(r.laba)}</td>
                </tr>
                {expandedDays.has(r.day) && r.items.length > 0 && (
                  <tr className="border-t border-[#eef5fc] bg-[#f8fbff]">
                    <td colSpan={6} className="p-3 pl-9">
                      <div className="space-y-1">{r.items.map((i) => (
                        <div key={i.name} className="flex items-center justify-between gap-3 text-xs">
                          <span className="text-slate-600">{i.qty} × {i.name}</span>
                          <span className="font-mono font-bold text-[#1784cb]">{money(i.revenue)}</span>
                        </div>
                      ))}</div>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}</tbody>
            <tfoot><tr className="border-t-2 border-[#1784cb] bg-[#f2f8fd]"><td className="p-3 font-bold">TOTAL BULAN</td><td className="p-3 font-bold">{selectedMonthTransactions}</td><td className="p-3 font-bold">{monthDaily.reduce((n, r) => n + r.itemQty, 0)}</td><td className="p-3 font-bold">{money(selectedMonthSales)}</td><td className="p-3 font-bold">{money(selectedMonthExpenses)}</td><td className="p-3 font-bold text-[#1784cb]">{money(selectedMonthLaba)}</td></tr></tfoot>
          </table>
        </article>
        <article className="print-only mt-6 border border-[#cfe4f5] bg-white">
          <div className="border-b border-[#cfe4f5] p-4"><h2 className="font-bold">DETAIL ITEM TERJUAL PER HARI · {monthLabel}</h2></div>
          {monthDaysWithItems.length === 0 ? <p className="p-8 text-center text-sm text-slate-400">Tidak ada item terjual pada bulan ini.</p> : monthDaysWithItems.map((r) => (
            <div key={r.day} className="no-page-break border-t border-[#cfe4f5] p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="font-bold">{new Date(`${r.day}T00:00:00`).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</h3><span className="font-mono text-[10px] text-slate-500">{r.count} TRANSAKSI · {r.itemQty} ITEM · {money(r.sales)}</span></div>
              <table className="mt-3 w-full text-left text-xs">
                <thead className="font-mono text-[10px] tracking-widest text-slate-500"><tr><th className="border-b border-[#e5f1fa] pb-2">ITEM</th><th className="border-b border-[#e5f1fa] pb-2 text-right">QTY</th><th className="border-b border-[#e5f1fa] pb-2 text-right">TOTAL</th></tr></thead>
                <tbody>{r.items.map((i) => <tr key={i.name} className="border-b border-[#eef5fc]"><td className="py-2">{i.name}</td><td className="py-2 text-right font-mono">{i.qty}</td><td className="py-2 text-right font-mono font-bold text-[#1784cb]">{money(i.revenue)}</td></tr>)}</tbody>
              </table>
            </div>
          ))}
        </article>
        </Fragment>
      ) : (
        <article className="mt-6 overflow-x-auto border border-[#cfe4f5] bg-white">
          <div className="border-b border-[#cfe4f5] p-4"><h2 className="font-bold">LAPORAN KEUANGAN HARIAN</h2></div>
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="bg-[#1784cb] font-mono text-[10px] tracking-widest text-white"><tr><th className="p-3">TANGGAL</th><th className="p-3">TRANSAKSI</th><th className="p-3">PENJUALAN</th><th className="p-3">PENGELUARAN</th><th className="p-3">LABA BERSIH</th></tr></thead>
            <tbody>{dayRows.length === 0 ? <tr><td className="p-8 text-center text-slate-400" colSpan={5}>Belum ada transaksi tercatat.</td></tr> : dayPageRows.map((r) => <tr key={r.day} className="border-t border-[#cfe4f5]"><td className="p-3 font-mono">{new Date(r.day).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}</td><td className="p-3">{r.count}</td><td className="p-3 font-bold">{money(r.sales)}</td><td className="p-3 text-red-600">{money(r.expenses)}</td><td className="p-3 font-bold text-[#1784cb]">{money(r.laba)}</td></tr>)}</tbody>
          </table>
          {dayRows.length > DAY_PAGE_SIZE && <div className="print-hide flex items-center justify-between border-t border-[#cfe4f5] p-3"><span className="font-mono text-[10px] text-slate-500">HALAMAN {dayPageSafe} / {dayPageCount}</span><div className="flex gap-1"><button className="sensory-button-outline px-2 py-1 text-[10px]" disabled={dayPageSafe <= 1} onClick={() => setDayPage((p) => Math.max(1, p - 1))}>SEBELUMNYA</button><button className="sensory-button-outline px-2 py-1 text-[10px]" disabled={dayPageSafe >= dayPageCount} onClick={() => setDayPage((p) => Math.min(dayPageCount, p + 1))}>BERIKUTNYA</button></div></div>}
        </article>
      )}
      <div className="mt-6">
        <article className="print-hide border border-[#cfe4f5] bg-white p-5"><h2 className="font-bold">GRAFIK HARIAN (7 HARI)</h2><div className="mt-6 flex h-44 items-end justify-between gap-2 border-b border-[#cfe4f5] sm:gap-3">{days.map((d) => { const sales = daily.get(d)?.sales ?? 0; return <div key={d} className="flex flex-1 flex-col items-center gap-2"><i className="w-full bg-[#1784cb]" style={{ height: `${Math.max(4, Math.round((sales / maxSales) * 160))}px` }} /><span className="font-mono text-[8px] sm:text-[9px]">{d.slice(8)}</span></div>; })}</div></article>
      </div>
      <article className="print-hide sensory-surface mt-6 p-5">
        <p className="sensory-label text-[#1784cb]">RANGKUMAN TOTAL PENDAPATAN</p>
        <h2 className="mt-1 text-xl font-black">RINGKASAN KEUANGAN</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="border border-[#cfe4f5] bg-[#f8fbff] p-4"><p className="font-mono text-[10px] text-slate-500">{period === 'monthly' ? 'BULAN TERCATAT' : 'TRANSAKSI'}</p><b className="mt-1 block text-2xl text-slate-900">{period === 'monthly' ? monthRows.length : rows.reduce((n, r) => n + r.count, 0)}</b></div>
          <div className="border border-[#cfe4f5] bg-[#f8fbff] p-4"><p className="font-mono text-[10px] text-slate-500">TOTAL PENDAPATAN</p><b className="mt-1 block text-2xl text-[#1784cb]">{money(period === 'monthly' ? monthSalesTotal : allSalesTotal)}</b></div>
          <div className="border border-[#cfe4f5] bg-[#f8fbff] p-4"><p className="font-mono text-[10px] text-slate-500">TOTAL PENGELUARAN</p><b className="mt-1 block text-2xl text-red-600">{money(period === 'monthly' ? monthExpensesTotal : allExpensesTotal)}</b></div>
          <div className="border border-[#cfe4f5] bg-[#f8fbff] p-4"><p className="font-mono text-[10px] text-slate-500">TOTAL LABA BERSIH</p><b className="mt-1 block text-2xl text-[#1784cb]">{money(period === 'monthly' ? monthLabaTotal : allLabaTotal)}</b></div>
        </div>
      </article>
      {period === 'daily' && (
      <article className="print-order-first mt-6 border border-[#cfe4f5] bg-white p-5">
        <p className="sensory-label text-[#1784cb]">DAFTAR TRANSAKSI</p>
        <h2 className="mt-1 text-xl font-black">TRANSAKSI PADA TANGGAL INI</h2>
        <p className="mt-2 text-sm text-slate-500">{selectedOrders.length} transaksi · {new Date(`${selectedDay}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
        <div className="mt-4 divide-y divide-[#e5f1fa]">{selectedOrders.length === 0 ? <p className="py-5 text-center text-sm text-slate-400">Tidak ada transaksi pada tanggal ini.</p> : selectedOrders.map((order) => { const items = itemsByOrder.get(order.id) ?? []; return (
          <div key={order.id} className="py-3">
            <div className="flex items-center justify-between gap-3"><div><b className="text-sm">{order.order_number}</b><p className="font-mono text-[10px] text-slate-500">{new Date(order.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</p></div><b className="text-sm text-[#1784cb]">{money(Number(order.total))}</b></div>
            <div className="mt-2 space-y-1 border-t border-[#eef5fc] pt-2">{items.length === 0 ? <p className="text-xs text-slate-400">Item tidak tersedia.</p> : items.map((it, index) => <div key={index} className="flex justify-between gap-3 text-xs"><span>{it.quantity} × {it.product_name}</span><span className="font-mono">{money(Number(it.unit_price) * it.quantity)}</span></div>)}</div>
          </div>
        ); })}</div>
      </article>
      )}
    </section>
  );
}

function ExpensesView({ expenses, onRefresh }: { expenses: Expense[]; onRefresh: () => void }): React.ReactElement {
  const [open, setOpen] = useState(false); const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10)); const [name, setName] = useState(''); const [category, setCategory] = useState('Operasional'); const [amount, setAmount] = useState(''); const [error, setError] = useState<string | null>(null); const [saving, setSaving] = useState(false);
  const total = expenses.reduce((sum, e) => sum + Number(e.amount), 0);
  const byCategory = new Map<string, number>(); for (const e of expenses) byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + Number(e.amount));
  async function save(): Promise<void> { if (!supabase || !name.trim() || !amount) return; setSaving(true); setError(null); const r = await supabase.from('expenses').insert({ date, name: name.trim(), category: category.trim(), amount: Number(amount) }); setSaving(false); if (r.error) { setError(r.error.message); return; } setOpen(false); setName(''); setCategory('Operasional'); setAmount(''); await onRefresh(); }
  async function remove(e: Expense): Promise<void> { if (!supabase || !window.confirm(`Hapus pengeluaran "${e.name}" sebesar ${money(Number(e.amount))}?`)) return; const r = await supabase.from('expenses').delete().eq('id', e.id); if (r.error) { setError(r.error.message); return; } await onRefresh(); }
  return <section><div className="flex flex-wrap items-end justify-between gap-4"><div><p className="sensory-label text-[#1784cb]">KAS KELUAR · LIVE DATABASE</p><h1 className="mt-2 text-3xl font-black">PENGELUARAN</h1></div><button onClick={() => setOpen(true)} className="sensory-button"><Plus className="size-4" />TAMBAH PENGELUARAN</button></div><div className="mt-6 grid gap-px border border-[#cfe4f5] bg-[#cfe4f5] sm:grid-cols-2 lg:grid-cols-3"><ReportMetric label="TOTAL PENGELUARAN" value={money(total)} /><ReportMetric label="JUMLAH TRANSAKSI" value={String(expenses.length)} /><ReportMetric label="KATEGORI TERBESAR" value={byCategory.size ? [...byCategory.entries()].sort((a, b) => b[1] - a[1])[0][0] : '-'} /></div><div className="mt-6 grid gap-6 lg:grid-cols-3"><div className="sensory-surface overflow-auto lg:col-span-2"><table className="w-full min-w-[640px] text-left text-xs"><thead className="bg-[#1784cb] font-mono text-[10px] tracking-widest text-white"><tr><th className="p-4">TANGGAL</th><th className="p-4">NAMA</th><th className="p-4">KATEGORI</th><th className="p-4 text-right">JUMLAH</th><th className="p-4" /></tr></thead><tbody>{expenses.length === 0 ? <tr><td className="p-8 text-center text-slate-400" colSpan={5}>Belum ada pengeluaran tercatat.</td></tr> : expenses.map((e) => <tr key={e.id} className="border-t border-[#e5f1fa]"><td className="p-4 font-mono">{new Date(e.date).toLocaleDateString('id-ID')}</td><td className="p-4 font-bold">{e.name}</td><td className="p-4">{e.category}</td><td className="p-4 text-right font-mono font-black text-red-600">{money(Number(e.amount))}</td><td className="p-4"><button onClick={() => void remove(e)} className="text-slate-400 hover:text-red-600"><Trash2 className="size-4" /></button></td></tr>)}</tbody></table></div><div className="sensory-surface p-5"><p className="sensory-label">PER KATEGORI</p><div className="mt-4 space-y-4">{byCategory.size === 0 ? <p className="py-6 text-center text-sm text-slate-400">Belum ada kategori.</p> : [...byCategory.entries()].sort((a, b) => b[1] - a[1]).map(([cat, sum]) => { const pct = total > 0 ? Math.round((sum / total) * 100) : 0; return <div key={cat} className="flex items-center gap-3"><div className="min-w-0 flex-1"><div className="flex items-baseline justify-between gap-2"><b className="truncate text-sm">{cat}</b><span className="shrink-0 font-mono text-[10px] text-slate-500">{money(sum)} · {pct}%</span></div><div className="mt-1.5 h-2 bg-[#eef5fc]"><div className="h-full bg-[#1784cb]" style={{ width: `${pct}%` }} /></div></div></div>; })}</div></div></div>{open && <div className="fixed inset-0 z-40 grid place-items-end bg-slate-950/30 sm:place-items-center sm:p-5"><div className="w-full max-w-lg bg-white p-5 shadow-2xl"><header className="flex items-center justify-between border-b border-[#cfe4f5] pb-4"><h2 className="font-black">TAMBAH PENGELUARAN</h2><button onClick={() => setOpen(false)}><X className="size-5" /></button></header><div className="space-y-4 pt-5"><label className="sensory-label block">TANGGAL<input className="mt-1 w-full border border-[#cfe4f5] p-3 text-sm" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label><label className="sensory-label block">NAMA PENGELUARAN<input placeholder="Contoh: Listrik, Gaji karyawan, Sewa" className="mt-1 w-full border border-[#cfe4f5] p-3 text-sm" value={name} onChange={(e) => setName(e.target.value)} /></label><label className="sensory-label block">KATEGORI<input placeholder="Contoh: Operasional, Dapur, Kopi" className="mt-1 w-full border border-[#cfe4f5] p-3 text-sm" value={category} onChange={(e) => setCategory(e.target.value)} /></label><label className="sensory-label block">JUMLAH (Rp)<input min="0" className="mt-1 w-full border border-[#cfe4f5] p-3 text-sm" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>{error && <p className="text-sm text-red-600">{error}</p>}<button disabled={!name.trim() || !amount || saving} onClick={() => void save()} className="sensory-button w-full">{saving ? 'MENYIMPAN…' : 'SIMPAN PENGELUARAN'}</button></div></div></div>}</section>;
}

function ReportMetric({ label, value }: { label: string; value: string }): React.ReactElement {
  return <article className="bg-white p-5"><p className="font-mono text-[10px] text-slate-500">{label}</p><p className="mt-4 text-xl font-black text-[#1784cb]">{value}</p></article>;
}

function Metric({ label, value, accent }: { label: string; value: string; accent?: boolean }): React.ReactElement {
  return <div className="sensory-surface p-5"><p className="sensory-label">{label}</p><b className={`mt-3 block text-2xl ${accent ? 'text-[#1784cb]' : 'text-slate-900'}`}>{value}</b></div>;
}

function NotificationDropdown({ notifications, markRead, close }: { notifications: Notification[]; markRead: (id: number) => Promise<void>; close: () => void }): React.ReactElement {
  return (
    <>
      <button aria-label="Tutup notifikasi" onClick={close} className="fixed inset-0 z-30 cursor-default" />
      <div className="absolute right-4 top-16 z-40 w-[min(100vw-2rem,22rem)] border-2 border-[#1784cb] bg-white shadow-xl sm:right-6">
        <div className="flex items-center justify-between border-b border-[#cfe4f5] bg-[#1784cb] px-4 py-3 text-white">
          <div><p className="font-mono text-[9px] uppercase tracking-widest opacity-80">Pusat notifikasi</p><h2 className="font-black">NOTIFIKASI</h2></div>
          <button onClick={close} className="grid size-9 place-items-center text-white hover:bg-white/15"><X className="size-4" /></button>
        </div>
        <div className="max-h-80 overflow-y-auto">
          {notifications.length === 0 ? <p className="p-8 text-center text-xs text-slate-400">Belum ada notifikasi.</p> : notifications.map((n) => (
            <button key={n.id} type="button" onClick={() => void markRead(n.id)} className={`w-full border-b border-[#cfe4f5] px-4 py-3 text-left transition-colors last:border-0 hover:bg-[#eff8ff] ${n.is_read ? 'opacity-60' : ''}`}>
              <p className="text-xs font-bold">{n.title}</p>
              {n.body && <p className="mt-1 font-mono text-[10px] text-zinc-500">{n.body}</p>}
              <p className="mt-1 font-mono text-[9px] text-slate-400">{new Date(n.created_at).toLocaleString('id-ID')}</p>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

function ProfileView({ session, profile, onSaved }: { session: Session; profile: Profile | null; onSaved: () => void }): React.ReactElement {
  const [fullName, setFullName] = useState(profile?.full_name ?? ''); const [phone, setPhone] = useState(profile?.phone ?? ''); const [gender, setGender] = useState(profile?.gender ?? 'prefer_not_to_say'); const [avatar, setAvatar] = useState<File | null>(null); const [cropOpen, setCropOpen] = useState(false); const [avatarPath, setAvatarPath] = useState(profile?.avatar_path ?? null); const [previewUrl, setPreviewUrl] = useState<string | null>(null); const [saving, setSaving] = useState(false); const [message, setMessage] = useState<string | null>(null); const [error, setError] = useState<string | null>(null);
  const avatarUrl = previewUrl ?? (supabase && avatarPath ? `${supabase.storage.from('profilepicture').getPublicUrl(avatarPath).data.publicUrl}?v=${encodeURIComponent(avatarPath)}` : null);
  const badges = [
    { label: 'OWNER', icon: '👑', tone: 'bg-amber-100 ring-amber-300 text-amber-700', hint: 'Kontrol penuh outlet' },
    { label: 'BARISTA', icon: '☕', tone: 'bg-[#eaf6fe] ring-[#1784cb]/40 text-[#1784cb]', hint: 'Kelola stok & menu' },
    { label: 'KASIR', icon: '🧾', tone: 'bg-emerald-50 ring-emerald-300 text-emerald-700', hint: 'Transaksi harian' },
    { label: 'KOKI', icon: '🍳', tone: 'bg-orange-50 ring-orange-300 text-orange-700', hint: 'Produksi dapur & resep' },
  ];
  const roleLabel: Record<string, string> = { owner: 'OWNER', barista: 'BARISTA', cashier: 'KASIR', chef: 'KOKI' };
  const currentBadge = roleLabel[profile?.role ?? 'cashier'] ?? (profile?.role ?? 'cashier').toUpperCase();
  const initials = (fullName || session.user.email || '?').slice(0, 2).toUpperCase();
  useEffect(() => { setFullName(profile?.full_name ?? ''); setPhone(profile?.phone ?? ''); setGender(profile?.gender ?? 'prefer_not_to_say'); setAvatarPath(profile?.avatar_path ?? null); setAvatar(null); setPreviewUrl(null); }, [profile]);
  async function save(): Promise<void> { if (!supabase || !fullName.trim()) return; setSaving(true); setMessage(null); setError(null); let path = avatarPath; const oldPath = avatarPath; if (avatar) { path = `${session.user.id}/${crypto.randomUUID()}-${avatar.name}`; const up = await supabase.storage.from('profilepicture').upload(path, avatar, { upsert: false }); if (up.error) { setError(up.error.message); setSaving(false); return; } } const r = await supabase.from('profiles').update({ full_name: fullName.trim(), phone: phone.trim() || null, gender, avatar_path: path }).eq('id', session.user.id); if (r.error) { setError(r.error.message); setSaving(false); return; } if (oldPath && oldPath !== path) { await supabase.storage.from('profilepicture').remove([oldPath]); } setAvatarPath(path); setAvatar(null); setPreviewUrl(null); setMessage('Profil berhasil diperbarui.'); setSaving(false); onSaved(); }
  function requestPhoto(): void { const input = document.createElement('input'); input.type = 'file'; input.accept = 'image/*'; input.onchange = () => { const f = input.files?.[0]; if (f) { setAvatar(f); setCropOpen(true); } }; input.click(); }
  function clearPhoto(): void { setAvatar(null); setAvatarPath(null); setPreviewUrl(null); setMessage('Foto profil dihapus. Simpan untuk menerapkan.'); }
  return (
    <section className="max-w-2xl">
      <p className="sensory-label text-[#1784cb]">PENGATURAN AKUN</p>
      <h1 className="mt-2 text-3xl font-black">PROFIL SAYA</h1>
      <div className="sensory-surface mt-7 overflow-hidden">
        <div className="flex items-center gap-5 border-b border-[#cfe4f5] bg-gradient-to-r from-[#eaf6fe] to-white p-6">
          <div className="relative">
            <span className="grid size-20 place-items-center overflow-hidden rounded-full bg-[#1784cb] text-3xl font-black text-white ring-4 ring-white shadow">{avatarUrl ? <img className="size-full object-cover" src={avatarUrl} alt="" /> : initials}</span>
            <button onClick={requestPhoto} className="absolute -bottom-1 -right-1 grid size-8 place-items-center rounded-full border-2 border-white bg-[#1784cb] text-white hover:bg-[#106da8]" title="Ganti foto"><UserRound className="size-4" /></button>
          </div>
          <div className="min-w-0"><b className="block truncate text-xl">{profile?.full_name ?? fullName}</b><p className="text-xs text-slate-500">{session.user.email}</p><span className="mt-2 inline-flex items-center gap-1 border border-[#1784cb]/40 bg-white px-2 py-0.5 font-mono text-[9px] font-bold tracking-widest text-[#1784cb]">ROLE: {currentBadge}</span></div>
        </div>
        <div className="p-6">
          <div className="flex flex-wrap items-center gap-3">
            <span className="sensory-label">BADGE AKUN</span>
            {badges.map((b) => <div key={b.label} className={`flex items-center gap-2 rounded-full px-3 py-1.5 ring-2 ${b.tone} ${b.label === currentBadge ? 'opacity-100' : 'opacity-40'}`}><span className="text-base">{b.icon}</span><span className="font-mono text-[9px] font-bold tracking-widest">{b.label}</span></div>)}
          </div>
          <p className="mt-2 text-xs text-slate-500">{badges.find((b) => b.label === currentBadge)?.hint ?? ''}</p>
          <label className="mt-6 block text-xs font-bold">NAMA LENGKAP<input className="mt-2 w-full border border-[#cfe4f5] p-3" value={fullName} onChange={(e) => setFullName(e.target.value)} /></label>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <label className="block text-xs font-bold">NO. HP<input className="mt-2 w-full border border-[#cfe4f5] p-3" value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
            <label className="block text-xs font-bold">JENIS KELAMIN<select className="mt-2 w-full border border-[#cfe4f5] p-3" value={gender} onChange={(e) => setGender(e.target.value)}><option value="male">Laki-laki</option><option value="female">Perempuan</option><option value="prefer_not_to_say">Tidak ingin menyebut</option></select></label>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button onClick={requestPhoto} className="sensory-button-outline"><UserRound className="size-3.5" />{avatarPath || previewUrl ? 'GANTI FOTO' : 'UPLOAD FOTO'}</button>
            {(avatarPath || previewUrl) && <button onClick={clearPhoto} className="sensory-button-outline text-red-600 hover:border-red-500">HAPUS FOTO</button>}
            {avatar && <span className="font-mono text-[10px] text-[#1784cb]">✓ Foto baru dipilih — simpan untuk mengunggah</span>}
          </div>
          {message && <p className="mt-4 text-sm text-green-600">{message}</p>}
          {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
          <button disabled={saving || !fullName.trim()} onClick={() => void save()} className="sensory-button mt-6 w-full">{saving ? 'MENYIMPAN...' : 'SIMPAN PERUBAHAN'}</button>
        </div>
      </div>
      {profile?.role === 'owner' && <Fragment><StaffManager /><StaffAccountForm /></Fragment>}
      <ImageCropDialog open={cropOpen} file={avatar} onCancel={() => { setCropOpen(false); setAvatar(null); }} onConfirm={(result) => { setAvatar(result.file); setPreviewUrl(result.dataUrl); setCropOpen(false); setAvatarPath(null); setMessage('Foto siap — simpan untuk mengunggah.'); }} />
    </section>
  );
}

function StaffManager(): React.ReactElement {
  const [staff, setStaff] = useState<StaffMember[] | null>(null); const [error, setError] = useState<string | null>(null); const [message, setMessage] = useState<string | null>(null); const [resetFor, setResetFor] = useState<string | null>(null); const [resetPassword, setResetPassword] = useState(''); const [saving, setSaving] = useState(false);
  const roleLabel: Record<string, string> = { owner: 'OWNER', barista: 'BARISTA', cashier: 'KASIR', chef: 'KOKI' };
  const load = useCallback(async () => { if (!supabase) return; const { data, error: failure } = await supabase.rpc('owner_list_staff'); if (failure) { setError(failure.message); return; } setStaff((data ?? []) as StaffMember[]); }, []);
  useEffect(() => { void load(); }, [load]);
  async function resetPasswordFor(id: string): Promise<void> { if (!supabase || resetPassword.length < 8) return; setSaving(true); setError(null); setMessage(null); const { error: failure } = await supabase.rpc('owner_reset_password', { p_user_id: id, p_new_password: resetPassword }); setSaving(false); if (failure) { setError(failure.message); return; } setResetFor(null); setResetPassword(''); setMessage('Password karyawan berhasil diganti.'); }
  return (
    <article className="sensory-surface mt-6 p-6">
      <p className="sensory-label text-[#1784cb]">KHUSUS OWNER</p>
      <h2 className="mt-1 text-xl font-black">AKUN KARYAWAN</h2>
      <p className="mt-2 text-sm text-slate-500">Daftar akun karyawan beserta rolenya. Owner dapat mengganti password bila karyawan lupa.</p>
      {message && <p className="mt-4 text-sm text-green-600">{message}</p>}
      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      {!staff ? <p className="mt-4 text-sm text-slate-400">Memuat daftar karyawan...</p> : staff.length === 0 ? <p className="mt-4 text-sm text-slate-400">Belum ada akun karyawan.</p> : (
        <div className="mt-4 divide-y divide-[#eff6fb] border border-[#cfe4f5]">
          {staff.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
              <div className="min-w-0">
                <b className="block truncate text-sm">{s.full_name}</b>
                <p className="font-mono text-[10px] text-slate-500">{s.email}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="border border-[#1784cb]/40 bg-white px-2 py-0.5 font-mono text-[9px] font-bold tracking-widest text-[#1784cb]">{roleLabel[s.role] ?? s.role.toUpperCase()}</span>
                {resetFor === s.id ? (
                  <span className="flex flex-wrap items-center gap-1">
                    <input className="border border-[#cfe4f5] p-1.5 font-mono text-[11px]" type="password" minLength={8} placeholder="Password baru (min 8)" value={resetPassword} onChange={(e) => setResetPassword(e.target.value)} />
                    <button disabled={saving || resetPassword.length < 8} onClick={() => void resetPasswordFor(s.id)} className="sensory-button px-2 py-1 text-[10px]">SIMPAN</button>
                    <button onClick={() => { setResetFor(null); setResetPassword(''); }} className="sensory-button-outline px-2 py-1 text-[10px]">BATAL</button>
                  </span>
                ) : (
                  <button onClick={() => { setResetFor(s.id); setResetPassword(''); setError(null); }} className="sensory-button-outline px-2 py-1 text-[10px]">RESET PASSWORD</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </article>
  );
}

function StaffAccountForm(): React.ReactElement {
  const [name, setName] = useState(''); const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [role, setRole] = useState<'barista' | 'cashier' | 'chef'>('cashier'); const [saving, setSaving] = useState(false); const [message, setMessage] = useState<string | null>(null); const [error, setError] = useState<string | null>(null);
  async function create(): Promise<void> { if (!supabase || !name.trim() || !email.trim() || password.length < 8) return; setSaving(true); setMessage(null); setError(null); const { error: failure } = await supabase.rpc('owner_create_staff', { p_email: email.trim(), p_password: password, p_full_name: name.trim(), p_role: role }); setSaving(false); if (failure) { setError(failure.message); return; } setName(''); setEmail(''); setPassword(''); setRole('cashier'); setMessage('Akun karyawan dibuat dan email sudah dikonfirmasi. Karyawan dapat langsung masuk lalu melengkapi profilnya sendiri.'); }
  return <article className="sensory-surface mt-6 p-6"><p className="sensory-label text-[#1784cb]">KHUSUS OWNER</p><h2 className="mt-1 text-xl font-black">BUAT AKUN KARYAWAN</h2><p className="mt-2 text-sm text-slate-500">Buat akun yang dapat langsung digunakan. Foto, nomor telepon, dan detail profil diatur sendiri oleh karyawan setelah masuk.</p><div className="mt-5 grid gap-3 sm:grid-cols-2"><label className="text-xs font-bold">NAMA LENGKAP<input className="mt-2 w-full border border-[#cfe4f5] p-3" value={name} onChange={(event) => setName(event.target.value)} /></label><label className="text-xs font-bold">ROLE<select className="mt-2 w-full border border-[#cfe4f5] p-3" value={role} onChange={(event) => setRole(event.target.value as 'barista' | 'cashier' | 'chef')}><option value="cashier">Kasir</option><option value="barista">Barista</option><option value="chef">Koki</option></select></label><label className="text-xs font-bold">EMAIL<input className="mt-2 w-full border border-[#cfe4f5] p-3" type="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label><label className="text-xs font-bold">PASSWORD AWAL<input className="mt-2 w-full border border-[#cfe4f5] p-3" type="password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} /><span className="mt-1 block font-normal text-slate-500">Minimal 8 karakter.</span></label></div>{message && <p className="mt-4 text-sm text-green-600">{message}</p>}{error && <p className="mt-4 text-sm text-red-600">{error}</p>}<button disabled={saving || !name.trim() || !email.trim() || password.length < 8} onClick={() => void create()} className="sensory-button mt-5">{saving ? 'MEMBUAT...' : 'BUAT AKUN KARYAWAN'}</button></article>;
}
