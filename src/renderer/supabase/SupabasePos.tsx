import { useEffect, useMemo, useState } from 'react';
import { LayoutDashboard, Package, ReceiptText, Search, ShoppingBag, X } from 'lucide-react';

import { supabase } from '../lib/supabase';
import { Button, Input } from '../components/shadcn';

type Category = { id: number; name: string };
type Product = { id: number; name: string; selling_price: number | string; emoji: string; category_id: number | null };
type CartLine = Product & { quantity: number };

const money = (value: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value);

export function SupabasePos({ email }: { email: string }): JSX.Element {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [method, setMethod] = useState<'cash' | 'qris'>('cash');
  const [cash, setCash] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [checkingOut, setCheckingOut] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);

  async function loadCatalog(): Promise<void> {
    if (!supabase) return;
    const [{ data: categoryRows }, { data: productRows }] = await Promise.all([
      supabase.from('categories').select('id,name').order('sort_order'),
      supabase.from('products').select('id,name,selling_price,emoji,category_id').eq('active', true).order('name'),
    ]);
    setCategories((categoryRows ?? []) as Category[]);
    setProducts((productRows ?? []) as Product[]);
  }

  useEffect(() => { void loadCatalog(); }, []);
  const visibleProducts = useMemo(() => products.filter((product) => (categoryId === null || product.category_id === categoryId) && product.name.toLowerCase().includes(query.toLowerCase())), [products, categoryId, query]);
  const total = cart.reduce((sum, item) => sum + Number(item.selling_price) * item.quantity, 0);
  const cashValue = Number(cash.replace(/\D/g, '')) || 0;

  function add(product: Product): void {
    setCart((lines) => {
      const found = lines.find((line) => line.id === product.id);
      return found ? lines.map((line) => line.id === product.id ? { ...line, quantity: line.quantity + 1 } : line) : [...lines, { ...product, quantity: 1 }];
    });
  }
  function changeQuantity(id: number, step: number): void {
    setCart((lines) => lines.flatMap((line) => line.id !== id ? [line] : line.quantity + step > 0 ? [{ ...line, quantity: line.quantity + step }] : []));
  }
  async function checkout(): Promise<void> {
    if (!supabase || !cart.length || (method === 'cash' && cashValue < total)) return;
    setCheckingOut(true); setNotice(null);
    const orderNumber = `NEFO-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${String(Date.now()).slice(-5)}`;
    const { error } = await supabase.rpc('checkout_order', {
      p_order_number: orderNumber,
      p_items: cart.map((item) => ({ product_id: item.id, quantity: item.quantity })),
      p_method: method,
      p_cash_received: method === 'cash' ? cashValue : null,
      p_discount: 0,
    });
    setCheckingOut(false);
    if (error) { setNotice(error.message); return; }
    setNotice(`Transaksi ${orderNumber} berhasil disimpan.${method === 'cash' ? ` Kembalian ${money(cashValue - total)}.` : ''}`);
    setCart([]); setCash('');
  }
  async function signOut(): Promise<void> { await supabase?.auth.signOut(); }

  return (
    <main className="min-h-screen bg-base-200 text-neutral">
      <header className="sticky top-0 z-10 border-b border-base-300 bg-base-100">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between px-4 py-3 sm:px-7">
          <button type="button" className="text-left leading-none" onClick={() => setCategoryId(null)}><span className="block text-2xl font-black tracking-tighter text-primary">NEFO</span><span className="font-mono text-[9px] font-bold tracking-[.23em]">F&B OPERATIONS</span></button>
          <div className="hidden items-center gap-6 md:flex"><span className="border-b-2 border-primary py-2 text-xs font-bold text-primary">POINT OF SALE</span><span className="text-xs font-bold opacity-40">STOK & COGS</span><span className="text-xs font-bold opacity-40">LAPORAN</span></div>
          <div className="flex items-center gap-3"><span className="hidden text-right font-mono text-[10px] opacity-50 sm:block">{email}<br />ONLINE</span><Button variant="ghost" size="sm" type="button" onClick={() => void signOut()}>KELUAR</Button></div>
        </div>
      </header>
      <section className="mx-auto grid max-w-[1600px] grid-cols-1 border-x border-base-300 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 p-4 sm:p-7 lg:border-r lg:border-base-300">
          <p className="font-mono text-[10px] font-bold tracking-[.2em] text-primary">OUTLET UTAMA / POS</p><h1 className="mt-1 text-3xl font-black tracking-tight">BUAT PESANAN</h1>
          <div className="mt-6 flex items-center gap-3 border-y border-base-300 py-4"><Search className="size-4 text-primary" /><Input className="border-0 p-0 shadow-none focus:ring-0" placeholder="Cari menu..." value={query} onChange={(event) => setQuery(event.target.value)} /></div>
          <div className="my-5 flex gap-2 overflow-x-auto pb-1"><Button size="sm" variant={categoryId === null ? 'default' : 'outline'} type="button" onClick={() => setCategoryId(null)}>SEMUA</Button>{categories.map((category) => <Button key={category.id} size="sm" className="shrink-0" variant={category.id === categoryId ? 'default' : 'outline'} type="button" onClick={() => setCategoryId(category.id)}>{category.name.toUpperCase()}</Button>)}</div>
          <div className="grid grid-cols-2 gap-px border border-base-300 bg-base-300 sm:grid-cols-3 xl:grid-cols-4">{visibleProducts.map((product) => <button key={product.id} type="button" className="group min-h-44 bg-base-100 p-4 text-left transition hover:bg-primary hover:text-primary-content" onClick={() => add(product)}><div className="flex items-start justify-between"><span className="grid size-11 place-items-center bg-base-200 text-2xl group-hover:bg-primary-content/15">{product.emoji}</span><span className="text-xl text-primary group-hover:text-primary-content">+</span></div><p className="mt-7 font-bold">{product.name}</p><p className="mt-2 text-sm font-black text-primary group-hover:text-primary-content">{money(Number(product.selling_price))}</p></button>)}</div>
        </div>
        <aside className={`${cartOpen ? 'fixed inset-x-0 bottom-0 z-30 max-h-[82dvh] overflow-auto border-t-2 border-primary shadow-2xl lg:static lg:max-h-none lg:shadow-none' : 'hidden lg:flex'} flex min-h-[500px] flex-col bg-base-100 p-5 sm:p-7`}><div className="flex items-start justify-between border-b border-base-300 pb-4"><div><p className="font-mono text-[10px] font-bold tracking-[.18em] text-primary">PESANAN AKTIF</p><h2 className="mt-1 text-xl font-black">KERANJANG</h2></div><div className="flex gap-1"><Button variant="ghost" size="sm" className="lg:hidden" type="button" onClick={() => setCartOpen(false)}><X className="size-4" /></Button><Button variant="ghost" size="sm" type="button" onClick={() => setCart([])}>HAPUS</Button></div></div><div className="flex-1 py-3">{cart.length === 0 ? <p className="py-10 text-center text-sm opacity-45">Pilih menu untuk memulai pesanan.</p> : cart.map((item) => <div key={item.id} className="flex items-center justify-between border-b border-base-300 py-3"><div><p className="text-sm font-bold">{item.name}</p><p className="text-xs text-primary">{money(Number(item.selling_price))}</p></div><div className="flex items-center gap-2"><Button variant="outline" size="sm" type="button" onClick={() => changeQuantity(item.id, -1)}>-</Button><b className="w-4 text-center text-sm">{item.quantity}</b><Button variant="outline" size="sm" type="button" onClick={() => changeQuantity(item.id, 1)}>+</Button></div></div>)}</div><div className="border-t-2 border-primary pt-4"><div className="flex justify-between"><span className="font-mono text-xs">TOTAL</span><b className="text-2xl font-black text-primary">{money(total)}</b></div><div className="mt-5 grid grid-cols-2 gap-2"><Button type="button" variant={method === 'cash' ? 'default' : 'outline'} onClick={() => setMethod('cash')}>CASH</Button><Button type="button" variant={method === 'qris' ? 'default' : 'outline'} onClick={() => setMethod('qris')}>QRIS</Button></div>{method === 'cash' && <Input className="mt-3" inputMode="numeric" placeholder="Uang diterima" value={cash} onChange={(event) => setCash(event.target.value)} />}{method === 'cash' && cashValue > 0 && <p className="mt-2 text-xs">Kembalian: <b>{money(Math.max(0, cashValue - total))}</b></p>}<Button className="mt-5 w-full" type="button" disabled={!cart.length || checkingOut || (method === 'cash' && cashValue < total)} onClick={() => void checkout()}>{checkingOut ? 'MEMPROSES...' : 'KONFIRMASI PEMBAYARAN'}</Button>{notice && <p role="status" className="mt-3 border-l-4 border-primary bg-base-200 p-3 text-xs leading-5">{notice}</p>}</div></aside>
      </section>
      {cart.length > 0 && <button type="button" onClick={() => setCartOpen(true)} className="fixed inset-x-0 bottom-14 z-20 flex items-center justify-between border-t-2 border-primary bg-base-100 px-5 py-3 text-left shadow-lg lg:hidden"><span><span className="block font-mono text-[10px] opacity-50">{cart.reduce((count, item) => count + item.quantity, 0)} ITEM · KETUK UNTUK DETAIL</span><b className="text-xl text-primary">{money(total)}</b></span><ShoppingBag className="size-5 text-primary" /></button>}
      <nav className="fixed inset-x-0 bottom-0 z-20 flex border-t border-base-300 bg-base-100 lg:hidden"><button className="flex flex-1 flex-col items-center gap-1 bg-primary py-2 text-[9px] font-bold text-primary-content"><ShoppingBag className="size-4" />POS</button><button className="flex flex-1 flex-col items-center gap-1 py-2 text-[9px] font-bold opacity-45"><ReceiptText className="size-4" />RIWAYAT</button><button className="flex flex-1 flex-col items-center gap-1 py-2 text-[9px] font-bold opacity-45"><LayoutDashboard className="size-4" />LAPORAN</button><button className="flex flex-1 flex-col items-center gap-1 py-2 text-[9px] font-bold opacity-45"><Package className="size-4" />STOK</button></nav>
    </main>
  );
}
