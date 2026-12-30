import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Crown,
  Download,
  Edit3,
  ExternalLink,
  Globe,
  ImagePlus,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Package,
  PackageCheck,
  Plus,
  Receipt,
  Save,
  ShieldAlert,
  ShieldCheck,
  Shirt,
  Star,
  Sun,
  Tag,
  Ticket,
  Trash2,
  TrendingUp,
  Trophy,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  apiFetch,
  formatBRL,
  formatDateTime,
  getStoredToken,
  parsePriceToCents,
  sanitizePriceInput,
} from '../lib/api';
import { BoardPermission, DashboardSummary, Order, Product, ProductType, ProductVariant } from '../types';
import { AdminPlansTab } from '../components/admin/AdminPlansTab';
import { AdminUsersTab, BOARD_ROLE_LABEL } from '../components/admin/AdminUsersTab';
import { AdminSiteSettingsTab } from '../components/admin/AdminSiteSettingsTab';
import { AdminCouponsTab } from '../components/admin/AdminCouponsTab';
import { AdminAuditLogsTab } from '../components/admin/AdminAuditLogsTab';
import { AdminSportsTab } from '../components/admin/AdminSportsTab';
import { AdminFinanceTab } from '../components/admin/AdminFinanceTab';
import { AdminEventsTab } from '../components/admin/AdminEventsTab';
import { useTableFilter } from '../hooks/useTableFilter';
import { TableToolbar } from '../components/ui/TableToolbar';
import { PaginationBar } from '../components/ui/PaginationBar';

const PRESET_SIZES = [
  'PP',
  'P',
  'M',
  'G',
  'GG',
  'XG',
  'XGG',
  'P Baby Look',
  'M Baby Look',
  'G Baby Look',
  'GG Baby Look',
];

type AdminTab = 'dashboard' | 'finance' | 'events' | 'orders' | 'catalog' | 'coupons' | 'sports' | 'plans' | 'users' | 'site' | 'logs';

interface ProductEditDraft {
  name: string;
  category: string;
  description: string;
  type: ProductType;
  priceReais: string;
  memberPriceReais: string;
  featured: boolean;
  active: boolean;
}

export function AdminPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const navigate = useNavigate();
  const hasPerm = useCallback(
    (p: BoardPermission) => {
      const perms = user?.boardPermissions || [];
      return user?.role === 'ADMIN' && (perms.length === 0 || perms.includes(p));
    },
    [user]
  );

  const isExecutive =
    user?.role === 'ADMIN' &&
    (!user.boardRole || user.boardRole === 'PRESIDENTE' || user.boardRole === 'VICE_PRESIDENTE');

  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [tabInitialized, setTabInitialized] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('metralha_admin_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      try {
        localStorage.setItem('metralha_admin_theme', next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<string | null>(null);

  const ordersTable = useTableFilter<Order>({
    items: orders,
    getSearchValues: (o) => [
      o.code,
      o.buyerName,
      o.buyerEmail,
      o.buyerCpf,
      o.buyerRa,
      o.couponCode,
      ...o.items.flatMap((it) => [it.title, it.variantLabel]),
    ],
    filterPredicate: (o, f) => {
      if (f === 'PAID') return o.status === 'PAID';
      if (f === 'PENDING') return o.status === 'PENDING';
      if (f === 'NOT_DELIVERED') return o.status === 'PAID' && !o.delivered;
      if (f === 'CLOSED') return o.status === 'CANCELED' || o.status === 'EXPIRED' || o.status === 'REFUNDED';
      return true;
    },
    initialPageSize: 10,
  });

  const productsTable = useTableFilter<Product>({
    items: products,
    getSearchValues: (p) => [
      p.name,
      p.category,
      p.description,
      ...p.variants.map((v) => v.label),
    ],
    filterPredicate: (p, f) => {
      if (f === 'MERCH') return p.type === 'MERCH';
      if (f === 'INTERMED_PACKAGE') return p.type === 'INTERMED_PACKAGE';
      if (f === 'INACTIVE') return !p.active;
      return true;
    },
    initialPageSize: 10,
  });

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), 4500);
    return () => clearTimeout(timer);
  }, [message]);

  // Stock edit drafts keyed by variantId
  const [drafts, setDrafts] = useState<
    Record<
      number,
      { stockTotal: number; priceReais: string; memberPriceReais: string; active: boolean }
    >
  >({});

  // Full product edit modal/inline state
  const [editingProductId, setEditingProductId] = useState<number | null>(null);
  const [productDraft, setProductDraft] = useState<ProductEditDraft | null>(null);

  // Quick-add variant per existing product
  const [newVariantByProduct, setNewVariantByProduct] = useState<
    Record<number, { color: string; size: string; stockTotal: string }>
  >({});
  const [uploadingProductId, setUploadingProductId] = useState<number | null>(null);

  // New product form
  const [showNewForm, setShowNewForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('Vestuário');
  const [newDescription, setNewDescription] = useState('');
  const [newType, setNewType] = useState<ProductType>('MERCH');
  const [newPrice, setNewPrice] = useState('89.00');
  const [newMemberPrice, setNewMemberPrice] = useState('69.00');
  const [newFeatured, setNewFeatured] = useState(false);
  const [newImageUrl, setNewImageUrl] = useState('');
  const [newGalleryUrls, setNewGalleryUrls] = useState<string[]>([]);
  const [uploadingNewImage, setUploadingNewImage] = useState(false);
  const [sizeMode, setSizeMode] = useState<'UNIQUE' | 'APPAREL'>('APPAREL');
  const [uniqueStock, setUniqueStock] = useState('30');
  const [selectedSizes, setSelectedSizes] = useState<string[]>(['P', 'M', 'G', 'GG']);
  const [customSizeInput, setCustomSizeInput] = useState('');
  const [colorVariants, setColorVariants] = useState<string[]>([]);
  const [colorInput, setColorInput] = useState('');
  // Matrix stock keyed by `${color}::${size}` (or `::${size}` when no colors)
  const [matrixStock, setMatrixStock] = useState<Record<string, number>>({});

  const getMatrixKey = (color: string, size: string) => `${color}::${size}`;
  const getCellStock = (color: string, size: string) => {
    const k = getMatrixKey(color, size);
    return matrixStock[k] !== undefined ? matrixStock[k] : 15;
  };
  const setCellStock = (color: string, size: string, qty: number) => {
    const k = getMatrixKey(color, size);
    setMatrixStock((prev) => ({ ...prev, [k]: Math.max(0, qty) }));
  };

  const syncDraftsFromProducts = (prodList: Product[]) => {
    const map: Record<
      number,
      { stockTotal: number; priceReais: string; memberPriceReais: string; active: boolean }
    > = {};
    for (const p of prodList) {
      for (const v of p.variants) {
        map[v.id] = {
          stockTotal: v.stockTotal,
          priceReais: (v.priceCents / 100).toFixed(2),
          memberPriceReais: (v.memberPriceCents / 100).toFixed(2),
          active: v.active,
        };
      }
    }
    setDrafts(map);
  };

  const loadAll = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const sum = await apiFetch<DashboardSummary>('/api/admin/summary');
      setSummary(sum);
      if (hasPerm('ORDERS')) {
        const ord = await apiFetch<Order[]>('/api/admin/orders');
        setOrders(ord);
      }
      if (hasPerm('CATALOG')) {
        const prod = await apiFetch<Product[]>('/api/admin/products');
        setProducts(prod);
        syncDraftsFromProducts(prod);
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [hasPerm]);

  useEffect(() => {
    if (!user || user.role !== 'ADMIN' || tabInitialized) return;
    if (isExecutive) {
      setTab('dashboard');
    } else {
      const order: { id: AdminTab; perm: BoardPermission }[] = [
        { id: 'orders', perm: 'ORDERS' },
        { id: 'finance', perm: 'FINANCE' },
        { id: 'events', perm: 'EVENTS' },
        { id: 'sports', perm: 'SPORTS' },
        { id: 'catalog', perm: 'CATALOG' },
        { id: 'plans', perm: 'PLANS' },
        { id: 'coupons', perm: 'COUPONS' },
        { id: 'site', perm: 'SITE' },
        { id: 'users', perm: 'USERS' },
        { id: 'logs', perm: 'AUDIT_LOGS' },
      ];
      const first = order.find((item) => hasPerm(item.perm));
      if (first) setTab(first.id);
    }
    setTabInitialized(true);
  }, [user, isExecutive, hasPerm, tabInitialized]);

  useEffect(() => {
    if (user?.role !== 'ADMIN') return;
    if (tab === 'dashboard') {
      if (!isExecutive) {
        const order: { id: AdminTab; perm: BoardPermission }[] = [
          { id: 'orders', perm: 'ORDERS' },
          { id: 'finance', perm: 'FINANCE' },
          { id: 'events', perm: 'EVENTS' },
          { id: 'sports', perm: 'SPORTS' },
          { id: 'catalog', perm: 'CATALOG' },
          { id: 'plans', perm: 'PLANS' },
          { id: 'coupons', perm: 'COUPONS' },
          { id: 'site', perm: 'SITE' },
          { id: 'users', perm: 'USERS' },
          { id: 'logs', perm: 'AUDIT_LOGS' },
        ];
        const firstAllowed = order.find((t) => hasPerm(t.perm));
        if (firstAllowed) setTab(firstAllowed.id);
      }
      return;
    }
    const tabPermMap: Record<Exclude<AdminTab, 'dashboard'>, BoardPermission> = {
      finance: 'FINANCE',
      events: 'EVENTS',
      orders: 'ORDERS',
      catalog: 'CATALOG',
      coupons: 'COUPONS',
      sports: 'SPORTS',
      plans: 'PLANS',
      users: 'USERS',
      site: 'SITE',
      logs: 'AUDIT_LOGS',
    };
    if (!hasPerm(tabPermMap[tab])) {
      const firstAllowed = (Object.keys(tabPermMap) as Exclude<AdminTab, 'dashboard'>[]).find((t) =>
        hasPerm(tabPermMap[t])
      );
      if (firstAllowed) setTab(firstAllowed);
    }
  }, [user, tab, isExecutive, hasPerm]);

  useEffect(() => {
    if (user?.role === 'ADMIN') {
      loadAll();
    } else {
      setLoading(false);
    }
  }, [user, loadAll]);

  const uploadFile = async (file: File): Promise<string> => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await apiFetch<{ url: string }>('/api/admin/uploads', {
      method: 'POST',
      body: formData,
    });
    return res.url;
  };

  const handleNewProductImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploadingNewImage(true);
    setMessage(null);
    try {
      const uploaded: string[] = [];
      for (const file of files) {
        const url = await uploadFile(file);
        uploaded.push(url);
      }
      setNewGalleryUrls((prev) => {
        const merged = [...prev];
        for (const u of uploaded) {
          if (!merged.includes(u)) merged.push(u);
        }
        return merged;
      });
      if (!newImageUrl && uploaded[0]) {
        setNewImageUrl(uploaded[0]);
      }
      setMessage(
        uploaded.length === 1
          ? 'Imagem enviada com sucesso!'
          : `${uploaded.length} imagens adicionadas à galeria!`
      );
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Erro ao enviar imagem.');
    } finally {
      setUploadingNewImage(false);
      e.target.value = '';
    }
  };

  const handleAddGalleryPhoto = async (
    productId: number,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploadingProductId(productId);
    setMessage(null);
    try {
      let updated: Product | null = null;
      for (const file of files) {
        const url = await uploadFile(file);
        updated = await apiFetch<Product>(`/api/admin/products/${productId}/images`, {
          method: 'POST',
          body: JSON.stringify({ imageUrl: url }),
        });
      }
      if (updated) {
        setProducts((prev) => prev.map((p) => (p.id === updated!.id ? updated! : p)));
        setMessage(
          files.length === 1
            ? `Foto adicionada à galeria de "${updated.name}".`
            : `${files.length} fotos adicionadas à galeria de "${updated.name}".`
        );
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Erro ao adicionar foto na galeria.');
    } finally {
      setUploadingProductId(null);
      e.target.value = '';
    }
  };

  const handleDeleteGalleryPhoto = async (productId: number, imageId: number) => {
    setMessage(null);
    try {
      const updated = await apiFetch<Product>(
        `/api/admin/products/${productId}/images/${imageId}`,
        { method: 'DELETE' }
      );
      setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setMessage('Foto removida da galeria.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Erro ao remover foto.');
    }
  };

  const handleSetCoverPhoto = async (productId: number, imageId: number) => {
    setMessage(null);
    try {
      const updated = await apiFetch<Product>(
        `/api/admin/products/${productId}/images/${imageId}/cover`,
        { method: 'PATCH' }
      );
      setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setMessage(`Capa de "${updated.name}" atualizada.`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Erro ao definir capa.');
    }
  };

  const handleReplaceProductImage = async (
    productId: number,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingProductId(productId);
    setMessage(null);
    try {
      const url = await uploadFile(file);
      const updated = await apiFetch<Product>(`/api/admin/products/${productId}/image`, {
        method: 'PATCH',
        body: JSON.stringify({ imageUrl: url }),
      });
      setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setMessage(`Foto de "${updated.name}" atualizada!`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Erro ao trocar imagem.');
    } finally {
      setUploadingProductId(null);
      e.target.value = '';
    }
  };

  const togglePresetSize = (label: string) => {
    setSelectedSizes((prev) =>
      prev.some((s) => s.toLowerCase() === label.toLowerCase())
        ? prev.filter((s) => s.toLowerCase() !== label.toLowerCase())
        : [...prev, label]
    );
  };

  const addCustomSize = () => {
    const clean = customSizeInput.trim();
    if (!clean) return;
    if (!selectedSizes.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setSelectedSizes((prev) => [...prev, clean]);
    }
    setCustomSizeInput('');
  };

  const addColorVariant = () => {
    const clean = colorInput.trim();
    if (!clean) return;
    if (!colorVariants.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      setColorVariants((prev) => [...prev, clean]);
    }
    setColorInput('');
  };

  const removeColorVariant = (color: string) => {
    setColorVariants((prev) => prev.filter((c) => c !== color));
  };

  const startEditProduct = (p: Product) => {
    setEditingProductId(p.id);
    setProductDraft({
      name: p.name,
      category: p.category,
      description: p.description,
      type: p.type,
      priceReais: (p.priceCents / 100).toFixed(2),
      memberPriceReais: (p.memberPriceCents / 100).toFixed(2),
      featured: p.featured,
      active: p.active,
    });
  };

  const saveEditProduct = async (productId: number) => {
    if (!productDraft) return;
    setMessage(null);
    try {
      const updated = await apiFetch<Product>(`/api/admin/products/${productId}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: productDraft.name,
          category: productDraft.category,
          description: productDraft.description,
          type: productDraft.type,
          priceCents: parsePriceToCents(productDraft.priceReais),
          memberPriceCents: parsePriceToCents(productDraft.memberPriceReais),
          featured: productDraft.featured,
          active: productDraft.active,
        }),
      });
      setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setEditingProductId(null);
      setProductDraft(null);
      setMessage(`Produto "${updated.name}" atualizado com sucesso!`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Erro ao atualizar produto.');
    }
  };

  const toggleDelivered = async (order: Order) => {
    setMessage(null);
    try {
      const updated = await apiFetch<Order>(
        `/api/admin/orders/${order.id}/delivered?delivered=${!order.delivered}`,
        { method: 'PATCH' }
      );
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      setMessage(
        `Pedido ${updated.code} atualizado (${updated.delivered ? 'Entregue' : 'Pendente de retirada'}).`
      );
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Erro ao atualizar entrega.');
    }
  };

  const handleExportCsv = async () => {
    const token = getStoredToken();
    const res = await fetch('/api/admin/orders/export.csv', {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: 'include',
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pedidos-metralha.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const saveVariant = async (variant: ProductVariant) => {
    const draft = drafts[variant.id];
    if (!draft) return;
    setMessage(null);
    try {
      const updatedProduct = await apiFetch<Product>(`/api/admin/variants/${variant.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          stockTotal: Number(draft.stockTotal),
          priceCents: parsePriceToCents(draft.priceReais),
          memberPriceCents: parsePriceToCents(draft.memberPriceReais),
          active: draft.active,
        }),
      });
      setProducts((prev) => prev.map((p) => (p.id === updatedProduct.id ? updatedProduct : p)));
      setMessage(`Variação "${variant.label}" salva com sucesso!`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Erro ao salvar variação.');
    }
  };

  const deleteVariant = async (variant: ProductVariant) => {
    setMessage(null);
    try {
      const updatedProduct = await apiFetch<Product>(`/api/admin/variants/${variant.id}`, {
        method: 'DELETE',
      });
      setProducts((prev) => prev.map((p) => (p.id === updatedProduct.id ? updatedProduct : p)));
      setMessage(`Variação "${variant.label}" removida/desativada.`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Erro ao remover variação.');
    }
  };

  const handleAddVariantToExisting = async (product: Product) => {
    const entry = newVariantByProduct[product.id];
    const color = entry?.color?.trim() || '';
    const size = entry?.size?.trim() || '';
    const label = color && size ? `${color} - ${size}` : size || color;
    if (!label) return;
    setMessage(null);
    try {
      const updated = await apiFetch<Product>(`/api/admin/products/${product.id}/variants`, {
        method: 'POST',
        body: JSON.stringify({
          label,
          batchOrder: product.variants.length + 1,
          priceCents: product.priceCents,
          memberPriceCents: product.memberPriceCents,
          stockTotal: Number(entry?.stockTotal || 10),
        }),
      });
      setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setNewVariantByProduct((prev) => ({
        ...prev,
        [product.id]: { color: '', size: '', stockTotal: '10' },
      }));
      const newest = updated.variants[updated.variants.length - 1];
      if (newest) {
        setDrafts((prev) => ({
          ...prev,
          [newest.id]: {
            stockTotal: newest.stockTotal,
            priceReais: (newest.priceCents / 100).toFixed(2),
            memberPriceReais: (newest.memberPriceCents / 100).toFixed(2),
            active: newest.active,
          },
        }));
      }
      setMessage(`Variação "${label}" incluída em "${product.name}".`);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Erro ao adicionar variação.');
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    const priceCents = parsePriceToCents(newPrice);
    const memberPriceCents = parsePriceToCents(newMemberPrice);

    let variants: Array<{
      label: string;
      batchOrder: number;
      priceCents: number;
      memberPriceCents: number;
      stockTotal: number;
    }> = [];

    if (sizeMode === 'UNIQUE') {
      if (colorVariants.length > 0) {
        variants = colorVariants.map((c, idx) => ({
          label: `${c} - Único`,
          batchOrder: idx + 1,
          priceCents,
          memberPriceCents,
          stockTotal: getCellStock(c, 'Único'),
        }));
      } else {
        variants = [
          {
            label: 'Único',
            batchOrder: 1,
            priceCents,
            memberPriceCents,
            stockTotal: Number(uniqueStock),
          },
        ];
      }
    } else if (colorVariants.length > 0) {
      let order = 1;
      for (const c of colorVariants) {
        for (const s of selectedSizes) {
          variants.push({
            label: `${c} - ${s}`,
            batchOrder: order++,
            priceCents,
            memberPriceCents,
            stockTotal: getCellStock(c, s),
          });
        }
      }
    } else {
      variants = selectedSizes.map((s, idx) => ({
        label: s,
        batchOrder: idx + 1,
        priceCents,
        memberPriceCents,
        stockTotal: getCellStock('', s),
      }));
    }

    if (variants.length === 0) {
      setMessage('Adicione pelo menos um tamanho para o produto.');
      return;
    }

    try {
      const allGallery = [
        ...(newImageUrl.trim() ? [newImageUrl.trim()] : []),
        ...newGalleryUrls.filter((u) => u.trim() && u.trim() !== newImageUrl.trim()),
      ];
      const created = await apiFetch<Product>('/api/admin/products', {
        method: 'POST',
        body: JSON.stringify({
          name: newName,
          category: newCategory,
          description: newDescription,
          type: newType,
          priceCents,
          memberPriceCents,
          imageUrl: allGallery[0] || '/logo-metralha.png',
          galleryUrls: allGallery,
          featured: newFeatured,
          variants,
        }),
      });
      setShowNewForm(false);
      setNewName('');
      setNewDescription('');
      setNewImageUrl('');
      setNewGalleryUrls([]);
      setColorVariants([]);
      setMatrixStock({});
      setMessage(`Produto "${created.name}" criado com ${created.variants.length} variação(ões)!`);
      await loadAll(true);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Erro ao criar produto.');
    }
  };

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas">
        <div className="h-10 w-10 motion-safe:animate-pulse rounded-full bg-subtle" />
      </div>
    );
  }

  if (!user || user.role !== 'ADMIN') {
    return <Navigate to="/diretoria/entrar" replace />;
  }

  const currentRoleLabel = user.boardRole
    ? BOARD_ROLE_LABEL[user.boardRole] || user.boardRole
    : 'Diretoria';

  const handleBoardLogout = async () => {
    await logout();
    navigate('/diretoria/entrar', { replace: true });
  };

  const navGroups: {
    label: string;
    items: { id: AdminTab; label: string; shortLabel: string; icon: typeof Landmark; perm: BoardPermission | 'EXECUTIVE'; badge?: number }[];
  }[] = [
    {
      label: 'Principal',
      items: [
        { id: 'dashboard', label: 'Início', shortLabel: 'Início', icon: LayoutDashboard, perm: 'EXECUTIVE' },
        { id: 'orders', label: 'Pedidos', shortLabel: 'Pedidos', icon: PackageCheck, perm: 'ORDERS', badge: orders.length },
        { id: 'catalog', label: 'Lojinha & Estoque', shortLabel: 'Lojinha', icon: Package, perm: 'CATALOG', badge: products.length },
        { id: 'events', label: 'Eventos & Portaria', shortLabel: 'Eventos', icon: Ticket, perm: 'EVENTS' },
        { id: 'finance', label: 'Gestão Financeira', shortLabel: 'Caixa', icon: Landmark, perm: 'FINANCE' },
      ],
    },
    {
      label: 'Gestão',
      items: [
        { id: 'sports', label: 'Esportes & Chamada', shortLabel: 'Esportes', icon: Trophy, perm: 'SPORTS' },
        { id: 'plans', label: 'Membros & Planos', shortLabel: 'Planos', icon: Crown, perm: 'PLANS' },
        { id: 'coupons', label: 'Cupons', shortLabel: 'Cupons', icon: Tag, perm: 'COUPONS' },
      ],
    },
    {
      label: 'Site e segurança',
      items: [
        { id: 'site', label: 'Meu Site', shortLabel: 'Site', icon: Globe, perm: 'SITE' },
        { id: 'users', label: 'Acessos & Cargos', shortLabel: 'Acessos', icon: Users, perm: 'USERS' },
        { id: 'logs', label: 'Histórico', shortLabel: 'Histórico', icon: ShieldAlert, perm: 'AUDIT_LOGS' },
      ],
    },
  ];

  const canSeeNav = (perm: BoardPermission | 'EXECUTIVE') =>
    perm === 'EXECUTIVE' ? isExecutive : hasPerm(perm);

  const allAllowedItems = navGroups.flatMap((g) => g.items).filter((i) => canSeeNav(i.perm));
  const activeNav = allAllowedItems.find((i) => i.id === tab) || allAllowedItems[0];

  const userInitials = (user.name || 'DM')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  const selectTab = (next: AdminTab) => {
    setTab(next);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const dockCandidates: { id: AdminTab; label: string; icon: typeof Landmark; perm: BoardPermission | 'EXECUTIVE' }[] = [
    { id: 'dashboard', label: 'Início', icon: LayoutDashboard, perm: 'EXECUTIVE' },
    { id: 'orders', label: 'Pedidos', icon: PackageCheck, perm: 'ORDERS' },
    { id: 'finance', label: 'Caixa', icon: Landmark, perm: 'FINANCE' },
    { id: 'sports', label: 'Esportes', icon: Trophy, perm: 'SPORTS' },
    { id: 'events', label: 'Portaria', icon: Ticket, perm: 'EVENTS' },
  ];
  const dockItems = dockCandidates.filter((d) => canSeeNav(d.perm)).slice(0, 4);

  return (
    <div data-theme={theme} className="admin-shell flex min-h-screen bg-canvas text-ink-primary">
      {/* Backdrop do drawer mobile (opaco sem blur decorativo) */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
        />
      )}

      {/* Sidebar fixa no desktop + drawer deslizante no mobile */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[252px] flex-col border-r border-line-subtle bg-surface text-ink-primary transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between gap-2.5 border-b border-line-subtle px-4 py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src="/logo-metralha.png"
              alt="Atlética Metralha"
              className="h-9 w-9 shrink-0 rounded-full border border-line-subtle bg-surface p-0.5"
            />
            <div className="min-w-0">
              <p className="font-heading truncate text-base font-extrabold leading-tight text-ink-primary">
                Atlética Metralha
              </p>
              <p className="truncate text-[11px] text-ink-muted">
                Medicina UFMT • A.A.A.P.H.K.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Fechar menu"
            className="rounded-lg p-1.5 text-ink-muted hover:bg-subtle hover:text-ink-primary lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          {navGroups.map((group) => {
            const visible = group.items.filter((i) => canSeeNav(i.perm));
            if (visible.length === 0) return null;
            return (
              <div key={group.label}>
                <p className="mb-1.5 px-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-ink-muted">
                  {group.label}
                </p>
                <div className="space-y-0.5">
                  {visible.map((item) => {
                    const Icon = item.icon;
                    const active = tab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => selectTab(item.id)}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-[13px] font-semibold transition ${
                          active
                            ? 'admin-nav-active'
                            : 'text-ink-secondary hover:bg-subtle hover:text-ink-primary'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 truncate">
                          <Icon className="h-4 w-4 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.badge !== undefined && item.badge > 0 && (
                          <span className="rounded-md bg-subtle px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-ink-secondary">
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-line-subtle p-3">
          {/* Seletor de tema Claro / Escuro */}
          <div className="grid grid-cols-2 gap-1 rounded-lg border border-line-subtle bg-canvas p-1">
            <button
              type="button"
              onClick={() => theme !== 'light' && toggleTheme()}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-bold transition ${
                theme === 'light'
                  ? 'bg-surface text-ink-primary shadow-sm'
                  : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              Claro
            </button>
            <button
              type="button"
              onClick={() => theme !== 'dark' && toggleTheme()}
              className={`inline-flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-bold transition ${
                theme === 'dark'
                  ? 'bg-surface text-ink-primary shadow-sm'
                  : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              Escuro
            </button>
          </div>

          <Link
            to="/"
            className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-line-subtle bg-canvas px-3 py-2 text-xs font-bold text-ink-primary transition hover:bg-subtle"
          >
            Abrir Loja Pública
            <ExternalLink className="h-3.5 w-3.5 text-ink-muted" />
          </Link>

          <div className="flex items-center justify-between gap-2 px-1 pt-1">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line-subtle bg-subtle text-xs font-extrabold text-ink-primary">
                {userInitials}
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-ink-primary">{user.name}</p>
                <p className="truncate text-[10px] text-ink-muted">{currentRoleLabel}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleBoardLogout}
              className="rounded-md px-2 py-1 text-xs font-bold text-accent-text hover:bg-accent-subtle"
            >
              Sair
            </button>
          </div>
        </div>
      </aside>

      {/* Coluna principal */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar compacta apenas no mobile (100% opaca) */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-line-subtle bg-surface px-3 py-2.5 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Abrir menu"
            className="rounded-lg p-2 text-ink-primary hover:bg-subtle"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex min-w-0 items-center gap-2">
            <img
              src="/logo-metralha.png"
              alt="Atlética Metralha"
              className="h-7 w-7 rounded-full border border-line-subtle bg-surface p-0.5"
            />
            <span className="font-heading truncate text-base font-extrabold text-ink-primary">
              Painel Diretoria
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'light' ? 'Ativar tema escuro' : 'Ativar tema claro'}
              className="rounded-lg p-2 text-ink-secondary hover:bg-subtle hover:text-ink-primary"
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
            <Link
              to="/"
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-bold text-ink-secondary hover:bg-subtle hover:text-ink-primary"
            >
              Loja
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-3 py-5 pb-24 sm:px-6 lg:px-8 lg:py-7 lg:pb-12">
          {/* Breadcrumb + Título da seção ativa */}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-line-subtle pb-4">
            <div className="min-w-0">
              <p className="text-xs font-medium text-ink-muted">
                Diretoria <span className="mx-1">/</span>
                <span className="font-semibold text-ink-primary">{activeNav?.label || 'Painel'}</span>
              </p>
              <h1 className="font-heading mt-0.5 text-3xl font-extrabold uppercase text-balance text-ink-primary sm:text-4xl">
                {activeNav?.label || 'Painel da Diretoria'}
              </h1>
            </div>
            {(tab === 'orders' || tab === 'catalog') && (
              <div className="flex flex-wrap gap-2">
                {tab === 'orders' && hasPerm('ORDERS') && (
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-line-input bg-surface px-3.5 py-2 text-xs font-bold text-ink-primary transition hover:bg-subtle"
                  >
                    <Download className="h-3.5 w-3.5 text-ink-secondary" />
                    Exportar CSV
                  </button>
                )}
                {tab === 'catalog' && hasPerm('CATALOG') && (
                  <button
                    type="button"
                    onClick={() => setShowNewForm(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-accent-solid px-4 py-2 text-xs font-bold text-ink-inverse transition hover:bg-accent-hover"
                  >
                    <Plus className="h-4 w-4" />
                    Novo Produto
                  </button>
                )}
              </div>
            )}
          </div>

          {message && (
            <div
              role="status"
              aria-live="polite"
              className={`fixed bottom-20 right-4 z-50 flex max-w-md items-center gap-3 rounded-xl border px-4 py-3 text-sm font-semibold shadow-elevated lg:bottom-5 lg:right-5 ${
                /^(erro|não foi possível|falha)/i.test(message)
                  ? 'border-status-danger-text/30 bg-status-danger-bg text-status-danger-text'
                  : 'border-emerald-600 bg-emerald-600 text-white'
              }`}
            >
              <span className="flex-1">{message}</span>
              <button
                type="button"
                onClick={() => setMessage(null)}
                aria-label="Fechar aviso"
                className="rounded-md p-0.5 opacity-80 transition hover:opacity-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {tab === 'dashboard' && isExecutive ? (
            <div className="space-y-6">
              {summary ? (
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
                  <div className="rounded-xl border border-line-subtle bg-surface p-4">
                    <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
                      <span>Receita Confirmada</span>
                      <TrendingUp className="h-4 w-4 text-status-success-text" />
                    </div>
                    <p className="font-heading mt-1.5 text-2xl font-extrabold tabular-nums text-ink-primary sm:text-3xl">
                      {formatBRL(summary.totalRevenueCents)}
                    </p>
                    <p className="mt-0.5 text-xs text-ink-muted">{summary.paidOrders} pedidos pagos</p>
                  </div>

                  <div className="rounded-xl border border-line-subtle bg-surface p-4">
                    <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
                      <span>Pedidos Totais</span>
                      <Receipt className="h-4 w-4 text-ink-secondary" />
                    </div>
                    <p className="font-heading mt-1.5 text-2xl font-extrabold tabular-nums text-ink-primary sm:text-3xl">
                      {summary.totalOrders}
                    </p>
                    <p className="mt-0.5 text-xs font-medium text-status-warning-text">
                      {summary.pendingOrders} aguardando pagamento
                    </p>
                  </div>

                  <div className="rounded-xl border border-line-subtle bg-surface p-4">
                    <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
                      <span>Sócios Ativos</span>
                      <Crown className="h-4 w-4 text-ink-secondary" />
                    </div>
                    <p className="font-heading mt-1.5 text-2xl font-extrabold tabular-nums text-ink-primary sm:text-3xl">
                      {summary.activeMembersCount}
                    </p>
                    <p className="mt-0.5 text-xs text-ink-muted">Associações vigentes</p>
                  </div>

                  <div className="rounded-xl border border-line-subtle bg-surface p-4">
                    <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
                      <span>Estoque Baixo</span>
                      <AlertTriangle className="h-4 w-4 text-accent-text" />
                    </div>
                    <p className="font-heading mt-1.5 text-2xl font-extrabold tabular-nums text-ink-primary sm:text-3xl">
                      {summary.lowStockVariantsCount}
                    </p>
                    <p className="mt-0.5 text-xs text-ink-muted">Variações com ≤ 5 un.</p>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="h-24 motion-safe:animate-pulse rounded-xl bg-subtle" />
                  ))}
                </div>
              )}

              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                  Acesso rápido aos setores
                </h2>
                <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {allAllowedItems
                    .filter((i) => i.id !== 'dashboard')
                    .map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => selectTab(item.id)}
                          className="flex items-center justify-between rounded-xl border border-line-subtle bg-surface p-4 text-left transition hover:border-line-input hover:bg-subtle"
                        >
                          <div className="flex items-center gap-3">
                            <Icon className="h-5 w-5 text-accent-text" />
                            <span className="text-sm font-bold text-ink-primary">{item.label}</span>
                          </div>
                          {item.badge !== undefined && item.badge > 0 && (
                            <span className="rounded-md bg-subtle px-2 py-0.5 text-xs font-bold tabular-nums text-ink-secondary">
                              {item.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                </div>
              </div>
            </div>
          ) : tab === 'finance' ? (
        <AdminFinanceTab onNotify={setMessage} />
      ) : tab === 'events' ? (
        <AdminEventsTab onNotify={setMessage} />
      ) : tab === 'logs' ? (
        <AdminAuditLogsTab />
      ) : tab === 'sports' ? (
        <AdminSportsTab onNotify={setMessage} />
      ) : tab === 'coupons' ? (
        <AdminCouponsTab onNotify={setMessage} />
      ) : tab === 'plans' ? (
        <AdminPlansTab onNotify={setMessage} />
      ) : tab === 'users' ? (
        <AdminUsersTab onNotify={setMessage} />
      ) : tab === 'site' ? (
        <AdminSiteSettingsTab onNotify={setMessage} />
      ) : loading ? (
        <div className="mt-8 h-64 animate-pulse rounded-2xl bg-slate-200" />
      ) : tab === 'orders' ? (
        <div className="mt-6 space-y-4">
          <TableToolbar
            query={ordersTable.query}
            onQueryChange={ordersTable.setQuery}
            placeholder="Buscar pedido por código, nome, e-mail, CPF, RA, cupom ou produto..."
            totalFiltered={ordersTable.totalFiltered}
            totalItems={orders.length}
            filterValue={ordersTable.filterValue}
            onFilterChange={ordersTable.setFilterValue}
            filterOptions={[
              { value: 'ALL', label: 'Todos' },
              { value: 'PAID', label: 'Pagos' },
              { value: 'PENDING', label: 'Aguardando Pagamento' },
              { value: 'NOT_DELIVERED', label: 'Pendente Entrega' },
              { value: 'CLOSED', label: 'Expirados / Cancelados' },
            ]}
          />
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Código</th>
                  <th className="px-4 py-3">Aluno</th>
                  <th className="px-4 py-3">Itens</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Entrega / Kit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ordersTable.paginatedItems.map((order) => (
                <tr key={order.id} className="hover:bg-slate-50">
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-bold text-ink-primary">
                    {order.code}
                    <span className="block font-sans font-normal text-slate-400">
                      {formatDateTime(order.createdAt)}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-ink-primary">{order.buyerName}</p>
                    <p className="text-xs text-slate-500">
                      {order.buyerEmail} {order.buyerRa ? `• RA ${order.buyerRa}` : ''}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">
                    {order.items.map((i) => (
                      <div key={i.id}>
                        {i.quantity}x {i.title} {i.variantLabel ? `(${i.variantLabel})` : ''}
                      </div>
                    ))}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-bold text-ink-primary">
                    {formatBRL(order.totalCents)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">
                      {order.status}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {order.status === 'PAID' ? (
                      <button
                        type="button"
                        onClick={() => toggleDelivered(order)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                          order.delivered
                            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                            : 'bg-inverse text-gold-onDark hover:bg-inverse-elevated'
                        }`}
                      >
                        {order.delivered ? 'Entregue ✓' : 'Dar baixa'}
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
                {ordersTable.paginatedItems.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                      Nenhum pedido encontrado para os filtros aplicados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            <PaginationBar
              page={ordersTable.page}
              totalPages={ordersTable.totalPages}
              pageSize={ordersTable.pageSize}
              totalFiltered={ordersTable.totalFiltered}
              startItem={ordersTable.startItem}
              endItem={ordersTable.endItem}
              onPageChange={ordersTable.setPage}
              onPageSizeChange={ordersTable.setPageSize}
            />
          </div>
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          {showNewForm && (
            <form
              onSubmit={handleCreateProduct}
              className="rounded-2xl border-2 border-emerald-600/40 bg-white p-6 shadow-md"
            >
              <h2 className="font-heading text-2xl font-extrabold uppercase text-ink-primary">
                Cadastrar Novo Produto / Pacote
              </h2>

              <div className="mt-5 grid gap-5 lg:grid-cols-12">
                {/* Foto e Galeria */}
                <div className="lg:col-span-4">
                  <label className="block text-xs font-bold uppercase text-slate-600">
                    Fotos do Produto (Capa + Galeria)
                  </label>
                  <div className="mt-1.5 overflow-hidden rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-4 text-center">
                    <div className="mx-auto flex h-44 w-full items-center justify-center overflow-hidden rounded-xl bg-inverse">
                      <img
                        src={newImageUrl || newGalleryUrls[0] || '/logo-metralha.png'}
                        alt="Pré-visualização"
                        className={
                          newImageUrl || newGalleryUrls[0]
                            ? 'h-full w-full object-cover'
                            : 'h-24 w-24 object-contain opacity-80'
                        }
                      />
                    </div>
                    <label className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold uppercase text-white transition hover:bg-emerald-700">
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingNewImage ? 'Enviando...' : 'Enviar foto(s) (frente, costas...)'}
                      <input
                        type="file"
                        multiple
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleNewProductImageUpload}
                        className="hidden"
                      />
                    </label>
                    <input
                      type="text"
                      placeholder="Ou cole a URL da imagem de capa..."
                      value={newImageUrl}
                      onChange={(e) => setNewImageUrl(e.target.value)}
                      className="mt-2.5 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                    {newGalleryUrls.length > 0 && (
                      <div className="mt-3 flex flex-wrap justify-center gap-2">
                        {newGalleryUrls.map((url, idx) => (
                          <div
                            key={`${url}-${idx}`}
                            className="relative h-14 w-14 overflow-hidden rounded-lg border border-slate-300 bg-inverse"
                          >
                            <img src={url} alt="" className="h-full w-full object-cover" />
                            <button
                              type="button"
                              onClick={() => {
                                setNewGalleryUrls((prev) => prev.filter((_, i) => i !== idx));
                                if (newImageUrl === url) {
                                  const next = newGalleryUrls.find((u) => u !== url) || '';
                                  setNewImageUrl(next);
                                }
                              }}
                              className="absolute right-0.5 top-0.5 rounded bg-inverse/90 p-0.5 text-white hover:bg-accent-solid"
                              title="Remover foto"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Campos */}
                <div className="space-y-4 lg:col-span-8">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-600">
                        Nome do Produto
                      </label>
                      <input
                        required
                        placeholder="Ex: Camiseta Oversized Metralha"
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-600">
                        Categoria
                      </label>
                      <input
                        required
                        placeholder="Ex: Camiseta, Caneca, Moletom..."
                        value={newCategory}
                        onChange={(e) => setNewCategory(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase text-slate-600">
                      Descrição
                    </label>
                    <textarea
                      required
                      rows={2}
                      placeholder="Detalhes do tecido, modelagem, informações de retirada..."
                      value={newDescription}
                      onChange={(e) => setNewDescription(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-4">
                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-600">
                        Seção do Site
                      </label>
                      <select
                        value={newType}
                        onChange={(e) => setNewType(e.target.value as ProductType)}
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      >
                        <option value="MERCH">Loja Oficial</option>
                        <option value="INTERMED_PACKAGE">Intermed</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-600">
                        Preço Normal (R$)
                      </label>
                      <input
                        required
                        inputMode="decimal"
                        value={newPrice}
                        onChange={(e) => setNewPrice(sanitizePriceInput(e.target.value))}
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-slate-600">
                        Preço Sócio (R$)
                      </label>
                      <input
                        required
                        inputMode="decimal"
                        value={newMemberPrice}
                        onChange={(e) => setNewMemberPrice(sanitizePriceInput(e.target.value))}
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="flex items-end pb-2">
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
                        <input
                          type="checkbox"
                          checked={newFeatured}
                          onChange={(e) => setNewFeatured(e.target.checked)}
                          className="h-4 w-4 accent-emerald-600"
                        />
                        Destaque na Home
                      </label>
                    </div>
                  </div>

                  {/* Grade de Tamanhos + Cores + Estoque Individual por Combinação */}
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                    <span className="block text-xs font-bold uppercase text-slate-600">
                      Tipo de Grade
                    </span>
                    <div className="mt-2 grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setSizeMode('UNIQUE')}
                        className={`flex items-center justify-center gap-2 rounded-xl border-2 px-3 py-2.5 text-xs font-bold uppercase transition ${
                          sizeMode === 'UNIQUE'
                            ? 'border-emerald-600 bg-emerald-600 text-white shadow-md ring-2 ring-emerald-200'
                            : 'border-slate-300 bg-white text-slate-500 hover:border-slate-400'
                        }`}
                      >
                        <Tag className="h-4 w-4" />
                        {sizeMode === 'UNIQUE' ? '✓ Tamanho Único' : 'Tamanho Único'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSizeMode('APPAREL')}
                        className={`flex items-center justify-center gap-2 rounded-xl border-2 px-3 py-2.5 text-xs font-bold uppercase transition ${
                          sizeMode === 'APPAREL'
                            ? 'border-emerald-600 bg-emerald-600 text-white shadow-md ring-2 ring-emerald-200'
                            : 'border-slate-300 bg-white text-slate-500 hover:border-slate-400'
                        }`}
                      >
                        <Shirt className="h-4 w-4" />
                        {sizeMode === 'APPAREL'
                          ? '✓ Roupa / Tamanhos Customizados'
                          : 'Roupa / Tamanhos Customizados'}
                      </button>
                    </div>

                    {/* Cores / Modelos opcionais */}
                    <div className="mt-4 rounded-xl border border-slate-200 bg-white p-3">
                      <span className="block text-[11px] font-bold uppercase text-slate-600">
                        Variações / Cores (opcional — ex: Azul escuro, Branco)
                      </span>
                      <div className="mt-2 flex gap-2">
                        <input
                          type="text"
                          placeholder="Digite uma cor ou modelo e clique em + Cor"
                          value={colorInput}
                          onChange={(e) => setColorInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              addColorVariant();
                            }
                          }}
                          className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={addColorVariant}
                          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold uppercase text-white hover:bg-emerald-700"
                        >
                          + Cor
                        </button>
                      </div>
                      {colorVariants.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {colorVariants.map((c) => (
                            <span
                              key={c}
                              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold text-white"
                            >
                              {c}
                              <button
                                type="button"
                                onClick={() => removeColorVariant(c)}
                                className="hover:text-emerald-200"
                              >
                                ×
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {sizeMode === 'UNIQUE' ? (
                      colorVariants.length > 0 ? (
                        <div className="mt-4 space-y-2">
                          <span className="block text-[11px] font-bold uppercase text-slate-600">
                            Estoque por cor (Tamanho Único):
                          </span>
                          <div className="grid gap-2 sm:grid-cols-2">
                            {colorVariants.map((c) => (
                              <div
                                key={c}
                                className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2"
                              >
                                <span className="text-xs font-bold text-ink-primary">
                                  {c} - Único
                                </span>
                                <input
                                  type="number"
                                  min={0}
                                  value={getCellStock(c, 'Único')}
                                  onChange={(e) =>
                                    setCellStock(c, 'Único', Number(e.target.value))
                                  }
                                  className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-xs font-semibold"
                                />
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="mt-4 max-w-xs">
                          <label className="block text-xs font-bold uppercase text-slate-600">
                            Estoque disponível (Tamanho Único)
                          </label>
                          <input
                            type="number"
                            min={0}
                            required
                            value={uniqueStock}
                            onChange={(e) => setUniqueStock(e.target.value)}
                            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                          />
                        </div>
                      )
                    ) : (
                      <div className="mt-4 space-y-3">
                        <div>
                          <span className="block text-[11px] font-semibold text-slate-500">
                            Clique para ativar/desativar tamanhos rápidos:
                          </span>
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {PRESET_SIZES.map((preset) => {
                              const selected = selectedSizes.some(
                                (s) => s.toLowerCase() === preset.toLowerCase()
                              );
                              return (
                                <button
                                  key={preset}
                                  type="button"
                                  onClick={() => togglePresetSize(preset)}
                                  className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                                    selected
                                      ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm hover:bg-emerald-700'
                                      : 'border-slate-300 bg-white text-slate-700 hover:border-emerald-600 hover:text-emerald-700'
                                  }`}
                                >
                                  {selected ? '✓ ' : '+ '}
                                  {preset}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="flex gap-2">
                          <input
                            type="text"
                            placeholder="Ou digite um tamanho personalizado (ex: M Baby Look, 3G, Só G...)"
                            value={customSizeInput}
                            onChange={(e) => setCustomSizeInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                addCustomSize();
                              }
                            }}
                            className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                          />
                          <button
                            type="button"
                            onClick={addCustomSize}
                            className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold uppercase text-white hover:bg-emerald-700"
                          >
                            + Adicionar
                          </button>
                        </div>

                        {/* Matriz de estoque individual por Cor × Tamanho */}
                        {selectedSizes.length > 0 && (
                          <div className="rounded-xl border border-slate-200 bg-white p-3">
                            <span className="block text-[11px] font-bold uppercase text-slate-600">
                              Estoque individual por variação (coloque 0 onde não houver estoque):
                            </span>
                            {colorVariants.length > 0 ? (
                              <div className="mt-2 overflow-x-auto">
                                <table className="min-w-full text-xs">
                                  <thead>
                                    <tr className="border-b border-slate-200 text-left text-slate-500">
                                      <th className="py-1.5 pr-3">Cor / Variação</th>
                                      {selectedSizes.map((sz) => (
                                        <th key={sz} className="px-2 py-1.5 text-center">
                                          {sz}
                                        </th>
                                      ))}
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                    {colorVariants.map((c) => (
                                      <tr key={c}>
                                        <td className="py-2 pr-3 font-bold text-ink-primary">{c}</td>
                                        {selectedSizes.map((sz) => (
                                          <td key={sz} className="px-1.5 py-1.5 text-center">
                                            <input
                                              type="number"
                                              min={0}
                                              value={getCellStock(c, sz)}
                                              onChange={(e) =>
                                                setCellStock(c, sz, Number(e.target.value))
                                              }
                                              className="w-16 rounded-lg border border-slate-300 px-2 py-1 text-center font-semibold"
                                            />
                                          </td>
                                        ))}
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            ) : (
                              <div className="mt-2 grid gap-2 sm:grid-cols-3">
                                {selectedSizes.map((sz) => (
                                  <div
                                    key={sz}
                                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-1.5"
                                  >
                                    <span className="text-xs font-bold text-ink-primary">{sz}</span>
                                    <div className="flex items-center gap-1.5">
                                      <input
                                        type="number"
                                        min={0}
                                        value={getCellStock('', sz)}
                                        onChange={(e) =>
                                          setCellStock('', sz, Number(e.target.value))
                                        }
                                        className="w-16 rounded-lg border border-slate-300 px-2 py-1 text-xs font-semibold"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => togglePresetSize(sz)}
                                        className="text-slate-400 hover:text-accent-solid"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setShowNewForm(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold uppercase text-slate-600"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold uppercase text-white shadow transition hover:bg-emerald-700"
                >
                  Salvar Produto
                </button>
              </div>
            </form>
          )}

          <TableToolbar
            query={productsTable.query}
            onQueryChange={productsTable.setQuery}
            placeholder="Buscar produto por nome, categoria, cor ou tamanho..."
            totalFiltered={productsTable.totalFiltered}
            totalItems={products.length}
            filterValue={productsTable.filterValue}
            onFilterChange={productsTable.setFilterValue}
            filterOptions={[
              { value: 'ALL', label: 'Todos' },
              { value: 'MERCH', label: 'Loja / Vestuário' },
              { value: 'INTERMED_PACKAGE', label: 'Pacotes Intermed' },
              { value: 'INACTIVE', label: 'Ocultos' },
            ]}
          />

          {productsTable.paginatedItems.map((product) => {
            const addDraft = newVariantByProduct[product.id] || {
              color: '',
              size: '',
              stockTotal: '10',
            };
            const isEditing = editingProductId === product.id && productDraft;

            return (
              <div
                key={product.id}
                className={`rounded-2xl border bg-white p-5 shadow-sm ${
                  product.active ? 'border-slate-200' : 'border-amber-300 bg-amber-50/30'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
                  <div className="flex items-center gap-3.5">
                    <div className="relative h-16 w-16 overflow-hidden rounded-xl bg-inverse">
                      <img
                        src={product.imageUrl || '/logo-metralha.png'}
                        alt={product.name}
                        className={
                          product.imageUrl && product.imageUrl !== '/logo-metralha.png'
                            ? 'h-full w-full object-cover'
                            : 'h-full w-full object-contain p-2'
                        }
                      />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-accent-text">
                          {product.type} • {product.category}
                        </span>
                        {!product.active && (
                          <span className="rounded bg-amber-200 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-900">
                            Oculto na loja
                          </span>
                        )}
                        {product.featured && (
                          <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-800">
                            Destaque Home
                          </span>
                        )}
                      </div>
                      <h3 className="text-lg font-bold text-ink-primary">{product.name}</h3>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        isEditing ? setEditingProductId(null) : startEditProduct(product)
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-ink-primary hover:bg-slate-50"
                    >
                      <Edit3 className="h-3.5 w-3.5 text-emerald-600" />
                      {isEditing ? 'Fechar edição' : 'Editar produto'}
                    </button>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-bold text-ink-primary hover:bg-slate-100">
                      <ImagePlus className="h-3.5 w-3.5 text-emerald-600" />
                      {uploadingProductId === product.id ? 'Enviando...' : '+ Foto na galeria'}
                      <input
                        type="file"
                        multiple
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) => handleAddGalleryPhoto(product.id, e)}
                        className="hidden"
                      />
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-bold text-ink-primary hover:bg-slate-100">
                      <ImagePlus className="h-3.5 w-3.5 text-accent-text" />
                      Trocar capa
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) => handleReplaceProductImage(product.id, e)}
                        className="hidden"
                      />
                    </label>
                    <span className="text-xs font-semibold text-slate-500">
                      Disp: {product.totalStockAvailable} un.
                    </span>
                  </div>
                </div>

                {/* Galeria de fotos do produto */}
                {product.images && product.images.length > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-canvas p-2.5">
                    <span className="text-[11px] font-bold uppercase text-ink-muted">
                      Galeria ({product.images.length}):
                    </span>
                    {product.images.map((img) => {
                      const isCover = img.imageUrl === product.imageUrl;
                      return (
                        <div
                          key={img.id}
                          className={`group relative h-14 w-14 overflow-hidden rounded-lg border-2 bg-inverse ${
                            isCover ? 'border-emerald-600' : 'border-slate-300'
                          }`}
                        >
                          <img src={img.imageUrl} alt="" className="h-full w-full object-cover" />
                          {isCover ? (
                            <span className="absolute bottom-0 inset-x-0 bg-emerald-600/90 text-center text-[9px] font-bold uppercase text-white">
                              Capa
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleSetCoverPhoto(product.id, img.id)}
                              className="absolute bottom-0.5 left-0.5 rounded bg-inverse/90 p-0.5 text-gold-onDark hover:bg-emerald-600 hover:text-white"
                              title="Definir como foto de capa"
                            >
                              <Star className="h-3 w-3" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteGalleryPhoto(product.id, img.id)}
                            className="absolute right-0.5 top-0.5 rounded bg-inverse/90 p-0.5 text-white hover:bg-accent-solid"
                            title="Remover foto da galeria"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Edição completa do produto */}
                {isEditing && productDraft && (
                  <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div>
                        <label className="block text-[11px] font-bold uppercase text-slate-600">
                          Nome
                        </label>
                        <input
                          value={productDraft.name}
                          onChange={(e) =>
                            setProductDraft({ ...productDraft, name: e.target.value })
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold uppercase text-slate-600">
                          Categoria
                        </label>
                        <input
                          value={productDraft.category}
                          onChange={(e) =>
                            setProductDraft({ ...productDraft, category: e.target.value })
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold uppercase text-slate-600">
                          Seção
                        </label>
                        <select
                          value={productDraft.type}
                          onChange={(e) =>
                            setProductDraft({
                              ...productDraft,
                              type: e.target.value as ProductType,
                            })
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        >
                          <option value="MERCH">Loja Oficial</option>
                          <option value="INTERMED_PACKAGE">Intermed</option>
                        </select>
                      </div>
                      <div className="sm:col-span-3">
                        <label className="block text-[11px] font-bold uppercase text-slate-600">
                          Descrição
                        </label>
                        <textarea
                          rows={2}
                          value={productDraft.description}
                          onChange={(e) =>
                            setProductDraft({ ...productDraft, description: e.target.value })
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold uppercase text-slate-600">
                          Preço Base (R$)
                        </label>
                        <input
                          inputMode="decimal"
                          value={productDraft.priceReais}
                          onChange={(e) =>
                            setProductDraft({
                              ...productDraft,
                              priceReais: sanitizePriceInput(e.target.value),
                            })
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold uppercase text-slate-600">
                          Preço Sócio Base (R$)
                        </label>
                        <input
                          inputMode="decimal"
                          value={productDraft.memberPriceReais}
                          onChange={(e) =>
                            setProductDraft({
                              ...productDraft,
                              memberPriceReais: sanitizePriceInput(e.target.value),
                            })
                          }
                          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </div>
                      <div className="flex flex-wrap items-end gap-4 pb-1">
                        <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-slate-700">
                          <input
                            type="checkbox"
                            checked={productDraft.featured}
                            onChange={(e) =>
                              setProductDraft({ ...productDraft, featured: e.target.checked })
                            }
                            className="h-4 w-4 accent-emerald-600"
                          />
                          Destaque Home
                        </label>
                        <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-slate-700">
                          <input
                            type="checkbox"
                            checked={productDraft.active}
                            onChange={(e) =>
                              setProductDraft({ ...productDraft, active: e.target.checked })
                            }
                            className="h-4 w-4 accent-emerald-600"
                          />
                          Visível na loja
                        </label>
                      </div>
                    </div>
                    <div className="mt-3 flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingProductId(null)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-600"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={() => saveEditProduct(product.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-bold uppercase text-white hover:bg-emerald-700"
                      >
                        <Save className="h-3.5 w-3.5" />
                        Salvar Produto
                      </button>
                    </div>
                  </div>
                )}

                <div className="mt-3 overflow-x-auto">
                  <table className="min-w-full text-xs">
                    <thead className="text-left uppercase text-slate-400">
                      <tr>
                        <th className="py-2 pr-3">Variação / Tamanho</th>
                        <th className="py-2 pr-3">Ativo</th>
                        <th className="py-2 pr-3">Vend.</th>
                        <th className="py-2 pr-3">Res.</th>
                        <th className="py-2 pr-3">Estoque Total</th>
                        <th className="py-2 pr-3">Preço (R$)</th>
                        <th className="py-2 pr-3">Sócio (R$)</th>
                        <th className="py-2">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {product.variants.map((v) => {
                        const d = drafts[v.id];
                        if (!d) return null;
                        return (
                          <tr key={v.id} className={d.active ? '' : 'opacity-50'}>
                            <td className="py-2 pr-3 font-bold text-ink-primary">{v.label}</td>
                            <td className="py-2 pr-3">
                              <input
                                type="checkbox"
                                checked={d.active}
                                onChange={(e) =>
                                  setDrafts((prev) => ({
                                    ...prev,
                                    [v.id]: { ...d, active: e.target.checked },
                                  }))
                                }
                                className="h-4 w-4 accent-emerald-600"
                              />
                            </td>
                            <td className="py-2 pr-3">{v.stockSold}</td>
                            <td className="py-2 pr-3">{v.stockReserved}</td>
                            <td className="py-2 pr-3">
                              <input
                                type="number"
                                min={v.stockSold + v.stockReserved}
                                value={d.stockTotal}
                                onChange={(e) =>
                                  setDrafts((prev) => ({
                                    ...prev,
                                    [v.id]: { ...d, stockTotal: Number(e.target.value) },
                                  }))
                                }
                                className="w-20 rounded-lg border border-slate-300 px-2 py-1"
                              />
                            </td>
                            <td className="py-2 pr-3">
                              <input
                                inputMode="decimal"
                                value={d.priceReais}
                                onChange={(e) =>
                                  setDrafts((prev) => ({
                                    ...prev,
                                    [v.id]: { ...d, priceReais: sanitizePriceInput(e.target.value) },
                                  }))
                                }
                                className="w-20 rounded-lg border border-slate-300 px-2 py-1"
                              />
                            </td>
                            <td className="py-2 pr-3">
                              <input
                                inputMode="decimal"
                                value={d.memberPriceReais}
                                onChange={(e) =>
                                  setDrafts((prev) => ({
                                    ...prev,
                                    [v.id]: {
                                      ...d,
                                      memberPriceReais: sanitizePriceInput(e.target.value),
                                    },
                                  }))
                                }
                                className="w-20 rounded-lg border border-slate-300 px-2 py-1"
                              />
                            </td>
                            <td className="flex items-center gap-1.5 py-2">
                              <button
                                type="button"
                                onClick={() => saveVariant(v)}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 font-bold text-white hover:bg-emerald-700"
                              >
                                <Save className="h-3.5 w-3.5" />
                                Salvar
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteVariant(v)}
                                title="Remover ou desativar variação"
                                className="rounded-lg border border-slate-200 p-1.5 text-slate-400 hover:border-accent-solid hover:text-accent-solid"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Adicionar combinação Cor + Tamanho ao produto existente */}
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                  <span className="text-[11px] font-bold uppercase text-slate-500">
                    Adicionar variação:
                  </span>
                  <input
                    type="text"
                    placeholder="Cor (opcional, ex: Azul)"
                    value={addDraft.color}
                    onChange={(e) =>
                      setNewVariantByProduct((prev) => ({
                        ...prev,
                        [product.id]: { ...addDraft, color: e.target.value },
                      }))
                    }
                    className="w-40 rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
                  />
                  <input
                    type="text"
                    placeholder="Tamanho (ex: M Baby Look, G)"
                    value={addDraft.size}
                    onChange={(e) =>
                      setNewVariantByProduct((prev) => ({
                        ...prev,
                        [product.id]: { ...addDraft, size: e.target.value },
                      }))
                    }
                    className="w-48 rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
                  />
                  <input
                    type="number"
                    min={0}
                    placeholder="Qtd"
                    value={addDraft.stockTotal}
                    onChange={(e) =>
                      setNewVariantByProduct((prev) => ({
                        ...prev,
                        [product.id]: { ...addDraft, stockTotal: e.target.value },
                      }))
                    }
                    className="w-20 rounded-lg border border-slate-300 px-2 py-1 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddVariantToExisting(product)}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Incluir
                  </button>
                </div>
              </div>
            );
          })}

          {productsTable.paginatedItems.length === 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-ink-muted">
              Nenhum produto encontrado para esta busca.
            </div>
          )}

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <PaginationBar
              page={productsTable.page}
              totalPages={productsTable.totalPages}
              pageSize={productsTable.pageSize}
              totalFiltered={productsTable.totalFiltered}
              startItem={productsTable.startItem}
              endItem={productsTable.endItem}
              onPageChange={productsTable.setPage}
              onPageSizeChange={productsTable.setPageSize}
            />
          </div>
        </div>
      )}
        </main>
      </div>

      {/* Dock inferior fixo no mobile (opaco, sem blur decorativo) */}
      <nav
        aria-label="Acesso rápido mobile"
        className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-line-subtle bg-surface px-2 py-1.5 lg:hidden"
      >
        {dockItems.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => selectTab(item.id)}
              className={`flex flex-1 flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-[10px] font-bold transition ${
                active ? 'admin-dock-active' : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="flex flex-1 flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-[10px] font-bold text-ink-muted transition hover:text-ink-primary"
        >
          <Menu className="h-4 w-4" />
          <span>Menu</span>
        </button>
      </nav>
    </div>
  );
}
