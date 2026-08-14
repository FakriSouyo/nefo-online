'use client';
import { useEffect, useState } from 'react';
import { ImagePlus, Pencil, Plus, Trash2, X } from 'lucide-react';
import { rupiah, supabase } from './supabase';
import { ImageCropDialog } from '@/components/ui/image-crop-dialog';

type Product = { id: number; name: string; selling_price: number | string; emoji: string; image_path: string | null; category_id: number | null; categories: { name: string } | null };
type RecipeLine = { product_id: number; ingredient_id: number; quantity: number | string };
type Category = { id: number; name: string };

export function MenuCogsManager(): React.ReactElement {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [recipes, setRecipes] = useState<RecipeLine[]>([]);
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<Product | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState(0);
  const [price, setPrice] = useState('');
  const [emoji, setEmoji] = useState('☕');
  const [image, setImage] = useState<File | null>(null);
  const [cropOpen, setCropOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [removeImage, setRemoveImage] = useState(false);

  const load = async () => {
    if (!supabase) return;
    const [a, b, c] = await Promise.all([
      supabase.from('products').select('id,name,selling_price,emoji,image_path,category_id,categories(name)').eq('active', true).order('name'),
      supabase.from('categories').select('id,name').order('sort_order'),
      supabase.from('recipes').select('product_id,ingredient_id,quantity'),
    ]);
    setProducts((a.data ?? []) as unknown as Product[]);
    setCategories((b.data ?? []) as Category[]);
    setRecipes((c.data ?? []) as unknown as RecipeLine[]);
    if (a.error || b.error || c.error) setError(a.error?.message ?? b.error?.message ?? c.error?.message ?? 'Gagal memuat menu');
  };
  useEffect(() => { void load(); }, []);

  // HPP/COGS is out of the UI, but existing recipe lines are preserved in the
  // database so nothing is lost and stock tracking keeps working quietly.
  const existingRecipe = (id: number) => recipes.filter((x) => x.product_id === id).map((x) => ({ ingredient_id: x.ingredient_id, quantity: Number(x.quantity) }));

  const start = (p?: Product) => { setEdit(p ?? null); setName(p?.name ?? ''); setCategory(p?.category_id ?? categories[0]?.id ?? 0); setPrice(String(p?.selling_price ?? '')); setEmoji(p?.emoji ?? '☕'); setImage(null); setPreviewUrl(null); setRemoveImage(false); setOpen(true); };

  const save = async () => {
    if (!supabase || !name.trim() || !price || !category) return;
    let path = edit?.image_path ?? null;
    if (image) {
      path = `${crypto.randomUUID()}-${image.name}`;
      const up = await supabase.storage.from('menupicture').upload(path, image, { upsert: false });
      if (up.error) { setError(up.error.message); return; }
    } else if (removeImage) {
      path = null;
    }
    const r = await supabase.rpc('save_product_recipe', {
      p_product_id: edit?.id ?? null,
      p_name: name.trim(),
      p_category_id: category,
      p_price: Number(price),
      p_emoji: emoji,
      p_image_path: path,
      p_recipe: edit ? existingRecipe(edit.id) : [],
    });
    if (r.error) { setError(r.error.message); return; }
    setOpen(false);
    await load();
  };

  const remove = async (id: number) => { if (!supabase || !confirm('Hapus menu ini?')) return; const r = await supabase.from('products').delete().eq('id', id); if (r.error) setError(r.error.message); else await load(); };

  const requestPhoto = () => { const input = document.createElement('input'); input.type = 'file'; input.accept = 'image/*'; input.onchange = () => { const f = input.files?.[0]; if (f) { setImage(f); setCropOpen(true); } }; input.click(); };

  return (
    <section>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="sensory-label text-[#1784cb]">MENU · LIVE DATABASE</p><h1 className="mt-2 text-3xl font-black">MENU</h1></div>
        <button onClick={() => start()} className="sensory-button"><Plus className="size-4" />TAMBAH MENU</button>
      </header>
      <div className="mt-7 grid gap-px border border-[#cfe4f5] bg-[#cfe4f5] sm:grid-cols-2 lg:grid-cols-3">
        {products.map((p) => (
          <article key={p.id} className="bg-white p-5">
            <div className="flex gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex gap-3">
                  <span className="grid size-11 shrink-0 place-items-center overflow-hidden bg-[#eaf6fe] text-xl">{p.image_path ? <img className="size-full object-cover" src={supabase?.storage.from('menupicture').getPublicUrl(p.image_path).data.publicUrl} alt="" /> : p.emoji}</span>
                  <div className="min-w-0"><b className="block truncate text-sm">{p.name}</b><span className="sensory-label">{p.categories?.name ?? '-'}</span></div>
                </div>
                <div className="mt-4 border-t border-[#e5f1fa] pt-3 font-mono text-[10px]"><span>HARGA<b className="mt-1 block text-sm text-slate-900">{rupiah(Number(p.selling_price))}</b></span></div>
              </div>
              <div className="flex flex-col gap-1">
                <button className="sensory-button-outline p-2" onClick={() => start(p)}><Pencil className="size-3.5" /></button>
                <button className="sensory-button-outline p-2 text-slate-400" onClick={() => void remove(p.id)}><Trash2 className="size-3.5" /></button>
              </div>
            </div>
          </article>
        ))}
      </div>
      {open && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-slate-950/25 sm:items-center">
          <div className="max-h-[92dvh] w-full max-w-xl overflow-auto bg-white p-6">
            <div className="flex items-center justify-between border-b border-[#cfe4f5] pb-4">
              <div><p className="sensory-label text-[#1784cb]">{edit ? 'EDIT' : 'TAMBAH'} MENU</p><h2 className="text-xl font-black">{edit ? 'EDIT MENU' : 'MENU BARU'}</h2></div>
              <button className="sensory-button-outline" onClick={() => setOpen(false)}><X className="size-3.5" /></button>
            </div>
            <div className="mt-5 flex gap-3">
              <span className="grid size-14 shrink-0 place-items-center overflow-hidden bg-[#eaf6fe] text-2xl">{previewUrl ? <img className="size-full object-cover" src={previewUrl} alt="" /> : edit?.image_path ? <img className="size-full object-cover" src={supabase?.storage.from('menupicture').getPublicUrl(edit.image_path).data.publicUrl} alt="" /> : emoji}</span>
              <div className="flex flex-wrap items-center gap-2">
                <button onClick={requestPhoto} className="sensory-button-outline"><ImagePlus className="size-3.5" />{edit?.image_path || previewUrl ? 'GANTI FOTO' : 'PILIH FOTO'}</button>
                {(edit?.image_path || previewUrl) && <button className="sensory-button-outline text-red-600 hover:border-red-500" onClick={() => { setImage(null); setPreviewUrl(null); setRemoveImage(true); }}>HAPUS FOTO</button>}
                {image && <span className="font-mono text-[10px] text-[#1784cb]">✓ Foto baru siap</span>}
              </div>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <label className="sensory-label">NAMA MENU<input className="mt-2 w-full border border-[#cfe4f5] p-3" value={name} onChange={(e) => setName(e.target.value)} /></label>
              <label className="sensory-label">KATEGORI<select className="mt-2 w-full border border-[#cfe4f5] p-3" value={category} onChange={(e) => setCategory(Number(e.target.value))}>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
              <label className="sensory-label">HARGA JUAL<input className="mt-2 w-full border border-[#cfe4f5] p-3" type="number" value={price} onChange={(e) => setPrice(e.target.value)} /></label>
              <label className="sensory-label">EMOJI<input className="mt-2 w-full border border-[#cfe4f5] p-3" value={emoji} onChange={(e) => setEmoji(e.target.value)} /></label>
            </div>
            <button onClick={() => void save()} className="sensory-button mt-5 w-full">SIMPAN MENU</button>
            {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
          </div>
        </div>
      )}
      <ImageCropDialog open={cropOpen} file={image} onCancel={() => { setCropOpen(false); setImage(null); }} onConfirm={(r) => { setImage(r.file); setPreviewUrl(r.dataUrl); setCropOpen(false); }} />
    </section>
  );
}
