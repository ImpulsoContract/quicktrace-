"use client";

import { useState, useEffect, useRef, useMemo } from "react";
import { 
  Users, UserPlus, Mail, Lock, 
  Building2, Globe, FileText, 
  CheckSquare, Square, ChefHat, 
  Search, ShieldCheck, ChevronRight,
  MoreVertical, Edit, Plus, Trash2,
  X, AlertCircle, Loader2, LogOut,
  Thermometer, Brush, Save, ArrowLeft, RefreshCw, Tag, Filter, ChevronUp, ChevronDown, Menu, ExternalLink,
  Key, Eye, EyeOff, Copy, Check,
  Table, Download, BarChart3, Store, Layers
} from "lucide-react";
import { signIn, signOut } from "next-auth/react";

import Image from "next/image";
import { useI18n } from "@/lib/i18n/I18nContext";
import AdminMcpPanel from "@/components/AdminMcpPanel";

export default function AdminDashboard() {
  const { t, locale } = useI18n();
  const [activeTab, setActiveTab] = useState("create"); // "create", "list", or "plans"
  const [clients, setClients] = useState([]);
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(false);
  const [listLoading, setListLoading] = useState(true);
  const [plansLoading, setPlansLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  // Modals state
  const [editClientModal, setEditClientModal] = useState(null);
  const [changePasswordModal, setChangePasswordModal] = useState(null);
  const [addRecipeModal, setAddRecipeModal] = useState(null);
  const [manageRecipesModal, setManageRecipesModal] = useState(null);
  const [manageCleaningZonesModal, setManageCleaningZonesModal] = useState(null);
  const [manageChambersModal, setManageChambersModal] = useState(null);
  const [termsModal, setTermsModal] = useState(null);
  const [apiKeyModal, setApiKeyModal] = useState(null);
  const [activeMenu, setActiveMenu] = useState(null);
  const [menuPosition, setMenuPosition] = useState({ x: 0, y: 0 });
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  const [sortConfig, setSortConfig] = useState({ key: 'created', direction: 'desc' });
  const [planFilter, setPlanFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(20);
  const [searchTerm, setSearchTerm] = useState('');

  const [affiliates, setAffiliates] = useState([]);
  const [affiliatesLoading, setAffiliatesLoading] = useState(false);
  const [selectedAffiliate, setSelectedAffiliate] = useState(null);
  const [affiliateDetails, setAffiliateDetails] = useState(null);
  const [affiliateDetailsLoading, setAffiliateDetailsLoading] = useState(false);
  const [settleAffiliate, setSettleAffiliate] = useState(null); // { id, email, pending }

  const handleSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') direction = 'desc';
    setSortConfig({ key, direction });
  };

  const processedClients = useMemo(() => {
    let result = [...clients];
    
    if (searchTerm) {
      const lowerSearch = searchTerm.toLowerCase();
      result = result.filter(c => 
        c.email.toLowerCase().includes(lowerSearch) || 
        (c.clientProfile?.razonSocial || '').toLowerCase().includes(lowerSearch) ||
        (c.clientProfile?.nif || '').toLowerCase().includes(lowerSearch)
      );
    }
    
    if (planFilter) {
      result = result.filter(c => c.clientProfile?.plan?.name === planFilter || (planFilter === 'SIN PLAN' && !c.clientProfile?.plan));
    }
    
    if (sortConfig.key) {
      result.sort((a, b) => {
        let aValue, bValue;
        switch(sortConfig.key) {
          case 'name':
            aValue = a.clientProfile?.razonSocial || a.email;
            bValue = b.clientProfile?.razonSocial || b.email;
            break;
          case 'plan':
            aValue = a.clientProfile?.plan?.name || '';
            bValue = b.clientProfile?.plan?.name || '';
            break;
          case 'recipes':
            aValue = a.clientProfile?._count?.recipes || 0;
            bValue = b.clientProfile?._count?.recipes || 0;
            break;
          case 'renewal':
            aValue = new Date(a.clientProfile?.stripeCurrentPeriodEnd || 0).getTime();
            bValue = new Date(b.clientProfile?.stripeCurrentPeriodEnd || 0).getTime();
            break;
          case 'created':
            aValue = new Date(a.createdAt || 0).getTime();
            bValue = new Date(b.createdAt || 0).getTime();
            break;
          case 'login':
            aValue = new Date(a.lastLogin || 0).getTime();
            bValue = new Date(b.lastLogin || 0).getTime();
            break;
          case 'emailVerified':
            aValue = a.emailVerified ? 1 : 0;
            bValue = b.emailVerified ? 1 : 0;
            break;
          case 'demoReactivations':
            aValue = a.clientProfile?.demoReactivationCount || 0;
            bValue = b.clientProfile?.demoReactivationCount || 0;
            break;
          case 'lastDemoReactivation':
            aValue = (a.clientProfile?.demoReactivationCount || 0) > 0 && a.clientProfile?.demoActivatedAt
              ? new Date(a.clientProfile.demoActivatedAt).getTime()
              : 0;
            bValue = (b.clientProfile?.demoReactivationCount || 0) > 0 && b.clientProfile?.demoActivatedAt
              ? new Date(b.clientProfile.demoActivatedAt).getTime()
              : 0;
            break;
          default:
            aValue = ''; bValue = '';
        }
        
        if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
        if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      });
    }
    
    return result;
  }, [clients, sortConfig, planFilter, searchTerm]);

  const totalPages = Math.ceil(processedClients.length / itemsPerPage);
  const currentClients = processedClients.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  useEffect(() => setCurrentPage(1), [planFilter, searchTerm, itemsPerPage]);

  const [formData, setFormData] = useState({
    email: "", password: "", name: "", razonSocial: "", nif: "", phone: "",
    urlClientify: "",
    planId: "",
    personName: "", address: "", postalCode: "", city: "", province: "", country: "España"
  });

  const fetchClients = async () => {
    setListLoading(true);
    try {
      const res = await fetch("/api/admin/clients/list");
      const data = await res.json();
      if (data.error) {
        try {
          const testRes = await fetch("/api/admin/clients/test-query");
          const testData = await testRes.json();
          alert("Error al cargar clientes: " + (testData.error || data.error));
        } catch (e) {
          alert("Error al cargar clientes: " + data.error);
        }
      } else {
        setClients(data);
      }
    } catch (error) {
      console.error("Error loading clients:", error);
      alert("Error de red al cargar clientes");
    } finally {
      setListLoading(false);
    }
  };

  const fetchPlans = async () => {
    setPlansLoading(true);
    try {
      const res = await fetch("/api/admin/plans");
      const data = await res.json();
      if (!data.error) setPlans(data);
    } catch (error) {
      console.error("Error loading plans:", error);
    } finally {
      setPlansLoading(false);
    }
  };

  const fetchAffiliates = async () => {
    setAffiliatesLoading(true);
    try {
      const res = await fetch("/api/admin/affiliates");
      const data = await res.json();
      if (!data.error) setAffiliates(data);
    } catch (error) {
      console.error("Error loading affiliates:", error);
    } finally {
      setAffiliatesLoading(false);
    }
  };

  const fetchAffiliateDetails = async (id) => {
    setAffiliateDetailsLoading(true);
    try {
      const res = await fetch(`/api/admin/affiliates/${id}`);
      const data = await res.json();
      if (!data.error) setAffiliateDetails(data);
      else alert(data.error);
    } catch (error) {
      console.error("Error loading affiliate details:", error);
      alert("Error al cargar detalles del afiliado");
    } finally {
      setAffiliateDetailsLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "list") fetchClients();
    if (activeTab === "plans" || activeTab === "create") fetchPlans();
    if (activeTab === "affiliates") fetchAffiliates();
  }, [activeTab]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleCreateClient = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage({ type: '', text: '' });

    try {
      const res = await fetch("/api/admin/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData)
      });
      const data = await res.json();

      if (data.error) {
        setMessage({ type: 'error', text: data.error });
      } else {
        setMessage({ type: 'success', text: t('admin.create.success') });
        setFormData({
          email: "", password: "", name: "", razonSocial: "", nif: "", phone: "",
          urlClientify: "",
          planId: "",
          personName: "", address: "", postalCode: "", city: "", province: "", country: "España"
        });
        if (activeTab === "list") fetchClients();
      }
    } catch (error) {
      setMessage({ type: 'error', text: t('auth.error_generic') });
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateClient = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/clients/update/${editClientModal.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editClientModal.form)
      });
      const data = await res.json();
      if (data.success) {
        setEditClientModal(null);
        fetchClients();
      } else {
        alert(data.error);
      }
    } catch (error) {
      alert("Error al actualizar cliente");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteClient = async (client) => {
    if (!confirm(`¿Confirmar eliminación total de datos para ${client.clientProfile?.razonSocial}? Se borrarán permanentemente sus recetas, elaboraciones, registros y cuenta.`)) return;
    if (!confirm(`ADVERTENCIA FINAL: Esta acción es irreversible y eliminará TODOS los datos acumulados por este cliente. ¿Seguro que desea proceder?`)) return;

    setLoading(true);
    try {
      const res = await fetch(`/api/admin/clients/delete/${client.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        setMessage({ type: 'success', text: "Cliente eliminado correctamente." });
        fetchClients();
      } else {
        alert(data.error || "Error al eliminar cliente");
      }
    } catch (error) {
       alert("Error de conexión al eliminar cliente");
    } finally {
      setLoading(false);
      setActiveMenu(null);
    }
  };
  
  const handleResyncStripe = async (clientId) => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/clients/resync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId })
      });
      const data = await res.json();
      if (data.success) {
        setMessage({ type: 'success', text: `Sincronización: Plan ${data.data.planName}, Renovación: ${data.data.renewalDate}` });
        fetchClients();
      } else {
        alert(data.error);
      }
    } catch (error) {
      alert("Error al sincronizar con Stripe");
    } finally {
      setLoading(false);
      setActiveMenu(null);
    }
  };

  const handleSyncClientify = async (clientId) => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/clients/sync-clientify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId })
      });
      const data = await res.json();
      if (data.success) {
        setMessage({ type: 'success', text: data.message });
      } else {
        alert(data.error);
      }
    } catch (error) {
      alert("Error al sincronizar con Clientify");
    } finally {
      setLoading(false);
      setActiveMenu(null);
    }
  };

  const handleSendPasswordReset = async (email) => {
    if (!confirm(`¿Seguro que deseas enviar el email de recuperación de contraseña a ${email}?`)) return;
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        alert(`Email de recuperación enviado con éxito a ${email}`);
      } else {
        alert(data.error || "Error al enviar el email de recuperación");
      }
    } catch (error) {
      alert("Error al conectar con el servidor");
    } finally {
      setLoading(false);
      setActiveMenu(null);
    }
  };

  const handleImpersonate = async (targetUserId) => {
    if (!confirm("¿Seguro que quieres entrar como este cliente? Se cerrará tu sesión de administrador.")) return;
    
    setLoading(true);
    try {
      const res = await fetch("/api/admin/impersonate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId })
      });
      const data = await res.json();
      
      if (data.success) {
        // Realizar el login con el token de suplantación
        const result = await signIn("credentials", {
          redirect: false,
          impersonationToken: data.impersonationToken
        });
        
        if (result.ok) {
          window.location.href = "/dashboard";
        } else {
          alert("Error al iniciar sesión como cliente");
        }
      } else {
        alert(data.error || "Error al obtener token de suplantación");
      }
    } catch (error) {
      console.error("Error en impersonate:", error);
      alert("Error de conexión");
    } finally {
      setLoading(false);
      setActiveMenu(null);
    }
  };

  const handleToggleSimpleVersion = async (client) => {
    const currentVal = Boolean(client.clientProfile?.isSimpleVersion);
    const newVal = !currentVal;
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/clients/update/${client.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isSimpleVersion: newVal })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        alert(newVal ? "Cliente enviado a la versión sencilla." : "Cliente enviado a la versión completa.");
        setActiveMenu(null);
        await fetchClients();
      } else {
        alert(data.error || "Error al actualizar la versión del cliente");
      }
    } catch (err) {
      console.error("Error toggling simple version:", err);
      alert("Error de conexión al actualizar la versión");
    } finally {
      setLoading(false);
    }
  };

  const handleToggleLegacyPricing = async (client) => {
    const currentVal = Boolean(client.clientProfile?.useLegacyPricing);
    const newVal = !currentVal;
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/clients/update/${client.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ useLegacyPricing: newVal })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        alert(
          newVal
            ? (t('admin.actions.switched_to_legacy_pricing') || "Plan de precios antiguo asignado al cliente.")
            : (t('admin.actions.switched_to_new_pricing') || "Plan de precios nuevo asignado al cliente.")
        );
        setActiveMenu(null);
        await fetchClients();
      } else {
        alert(data.error || "Error al actualizar el plan de precios del cliente");
      }
    } catch (err) {
      console.error("Error toggling legacy pricing:", err);
      alert("Error de conexión al actualizar el plan de precios");
    } finally {
      setLoading(false);
    }
  };

  const handleTogglePosMode = async (client) => {
    const currentVal = Boolean(client.clientProfile?.hasPosMode);
    const newVal = !currentVal;
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/clients/update/${client.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hasPosMode: newVal })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        alert(newVal ? "Modo TPV activado para este cliente." : "Modo TPV desactivado para este cliente.");
        setActiveMenu(null);
        await fetchClients();
      } else {
        alert(data.error || "Error al actualizar el modo TPV");
      }
    } catch (err) {
      console.error("Error toggling POS mode:", err);
      alert("Error de conexión al actualizar el modo TPV");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc', color: 'var(--text-main)', display: 'flex', flexDirection: 'column' }}>
      
      {/* Mobile Top Header */}
      <div className="mobile-header" style={{ padding: '1rem 1.5rem', background: 'white', borderBottom: '1px solid var(--border)', display: 'none', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, zIndex: 100 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{ position: 'relative', width: '28px', height: '28px' }}>
            <Image src="/images/logo.jpg" alt="Logo" fill style={{ objectFit: 'contain' }} />
          </div>
          <h1 style={{ fontSize: '1.25rem', fontWeight: '800', color: 'var(--corp-green)', margin: 0 }}>
            {t('admin.header.title')}
          </h1>
        </div>
        <button 
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          style={{ background: 'transparent', border: 'none', padding: '0.5rem', cursor: 'pointer', color: 'var(--text-main)' }}
        >
          {isSidebarOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </div>

      <div style={{ display: 'flex', minHeight: '100vh', overflowX: 'hidden' }} className="flex-responsive">
        <aside style={{ 
          width: isSidebarOpen ? '280px' : '0px',
          opacity: isSidebarOpen ? 1 : 0,
          transition: 'width 0.3s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.3s ease',
          borderRight: isSidebarOpen ? '1px solid var(--border)' : 'none', 
          background: 'white', 
          display: 'flex', flexDirection: 'column', position: 'sticky', top: 0, height: '100vh',
          overflow: 'hidden', whiteSpace: 'nowrap'
        }} className={`sidebar-responsive ${isSidebarOpen ? 'open' : ''}`}>
          <div className="desktop-logo" style={{ padding: '2rem', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{ position: 'relative', width: '32px', height: '32px' }}>
              <Image src="/images/logo.jpg" alt="Logo" fill style={{ objectFit: 'contain' }} />
            </div>
            <h1 style={{ fontSize: '1.25rem', fontWeight: '800', color: 'var(--corp-green)' }}>
              {t('admin.sidebar.title') || "QT Admin"}
            </h1>
          </div>

          <nav style={{ padding: '1.5rem', flex: 1, display: 'flex', flexDirection: 'column', gap: '0.5rem', overflowY: 'auto' }}>
            <SidebarBtn 
              icon={<UserPlus size={20} />} label={t('admin.sidebar.create_client')} 
              active={activeTab === 'create'} onClick={() => { setActiveTab('create'); if(window.innerWidth <= 1024) setIsSidebarOpen(false); }} 
            />
            <SidebarBtn 
              icon={<Users size={20} />} label={t('admin.sidebar.view_clients')} 
              active={activeTab === 'list'} onClick={() => { setActiveTab('list'); if(window.innerWidth <= 1024) setIsSidebarOpen(false); }} 
            />
            <SidebarBtn 
              icon={<Table size={20} />} label={t('admin.sidebar.client_report') || "Informe Detallado"} 
              active={activeTab === 'client-report'} onClick={() => { setActiveTab('client-report'); if(window.innerWidth <= 1024) setIsSidebarOpen(false); }} 
            />
            <SidebarBtn 
              icon={<FileText size={20} />} label={t('admin.sidebar.pricing_plans')} 
              active={activeTab === 'plans'} onClick={() => { setActiveTab('plans'); if(window.innerWidth <= 1024) setIsSidebarOpen(false); }} 
            />
            <SidebarBtn 
              icon={<CheckSquare size={20} />} label={t('admin.sidebar.terms_change')} 
              active={activeTab === 'terms'} onClick={() => { setActiveTab('terms'); if(window.innerWidth <= 1024) setIsSidebarOpen(false); }} 
            />
            <SidebarBtn 
              icon={<Tag size={20} />} label={t('admin.sidebar.coupons')} 
              active={activeTab === 'coupons'} onClick={() => { setActiveTab('coupons'); if(window.innerWidth <= 1024) setIsSidebarOpen(false); }} 
            />
            <SidebarBtn 
              icon={<Globe size={20} />} label={t('admin.sidebar.affiliates')} 
              active={activeTab === 'affiliates'} onClick={() => { setActiveTab('affiliates'); if(window.innerWidth <= 1024) setIsSidebarOpen(false); }} 
            />
            <SidebarBtn 
              icon={<ShieldCheck size={20} />} label="MCP Admin" 
              active={activeTab === 'mcp'} onClick={() => { setActiveTab('mcp'); if(window.innerWidth <= 1024) setIsSidebarOpen(false); }} 
            />
          </nav>

          <div style={{ padding: '1.5rem', borderTop: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
              <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'var(--corp-sand)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold' }}>F</div>
              <div style={{ overflow: 'hidden' }}>
                <div style={{ fontSize: '0.85rem', fontWeight: '700', color: 'var(--text-main)' }}>{t('admin.sidebar.admin_name') || "Fernando Admin"}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{t('admin.sidebar.admin_role') || "Administrador"}</div>
              </div>
            </div>
            
            <button 
              onClick={async () => {
                try {
                  await fetch('/api/admin/mcp/sessions', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ revokeAll: true }),
                  });
                } catch {}
                signOut({ callbackUrl: '/login' });
              }}
              style={{ width: '100%', background: '#fef2f2', border: '1px solid #fee2e2', color: '#dc2626', padding: '0.5rem', borderRadius: '0.5rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', fontSize: '0.8rem', fontWeight: '700' }}
            >
              <LogOut size={16} /> {t('admin.sidebar.logout')}
            </button>
          </div>
        </aside>

        <main style={{ flex: 1, padding: '2.5rem', overflowY: 'auto', minWidth: 0, transition: 'padding 0.3s ease' }}>
          
          <div className="desktop-only" style={{ marginBottom: '2rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <button 
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              style={{ background: 'white', border: '1px solid var(--border)', padding: '0.6rem', borderRadius: '0.5rem', cursor: 'pointer', color: 'var(--text-main)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}
            >
              <Menu size={20} />
            </button>
            {!isSidebarOpen && <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: '800', color: 'var(--text-main)' }}>{t('admin.header.subtitle')}</h2>}
          </div>

          <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
          {activeTab === "create" ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '2rem' }}>
                <section className="glass-card" style={{ padding: '2.5rem', background: 'white' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '2.5rem' }}>
                    <UserPlus size={24} color="var(--corp-green)" />
                    <h2 style={{ fontSize: '1.25rem', fontWeight: '800' }}>{t('admin.create.title')}</h2>
                  </div>

                  {message.text && (
                    <div style={{
                      background: message.type === 'success' ? '#f0fdf4' : '#fef2f2',
                      border: `1px solid ${message.type === 'success' ? '#bbf7d0' : '#fee2e2'}`,
                      color: message.type === 'success' ? '#166534' : '#dc2626',
                      padding: '1rem', borderRadius: '0.5rem', marginBottom: '2rem', fontSize: '0.9rem', fontWeight: '500'
                    }}>
                      {message.text}
                    </div>
                  )}

                  <form onSubmit={handleCreateClient} style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem' }}>
                      <div style={{ gridColumn: '1 / -1' }}><h3 className="section-title">{t('admin.create.access_data')}</h3></div>
                      <div><label className="label">{t('auth.email')}</label><input type="email" name="email" value={formData.email} onChange={handleChange} className="input-field" required /></div>
                      <div><label className="label">{t('auth.password')}</label><input type="password" name="password" value={formData.password} onChange={handleChange} className="input-field" required /></div>
                      <div style={{ gridColumn: '1 / -1' }}><label className="label">{t('profile.person_name')}</label><input type="text" name="name" value={formData.name} onChange={handleChange} className="input-field" required /></div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem' }}>
                      <div style={{ gridColumn: '1 / -1' }}><h3 className="section-title">{t('admin.create.fiscal_data')}</h3></div>
                      <div><label className="label">{t('profile.business_name')}</label><input type="text" name="razonSocial" value={formData.razonSocial} onChange={handleChange} className="input-field" required /></div>
                      <div><label className="label">{t('profile.vat_nif')}</label><input type="text" name="nif" value={formData.nif} onChange={handleChange} className="input-field" required /></div>
                      <div><label className="label">{t('profile.phone')}</label><input type="tel" name="phone" value={formData.phone} onChange={handleChange} className="input-field" /></div>
                      <div><label className="label">URL Clientify</label><input type="url" name="urlClientify" value={formData.urlClientify} onChange={handleChange} className="input-field" /></div>
                      <div><label className="label">{t('admin.create.person_name') || t('profile.person_name')}</label><input type="text" name="personName" value={formData.personName} onChange={handleChange} className="input-field" /></div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem' }}>
                      <div style={{ gridColumn: '1 / -1' }}><h3 className="section-title">{t('admin.create.address_data')}</h3></div>
                      <div style={{ gridColumn: '1 / -1' }}><label className="label">{t('profile.address')}</label><input type="text" name="address" value={formData.address} onChange={handleChange} className="input-field" /></div>
                      <div><label className="label">{t('profile.postal_code')}</label><input type="text" name="postalCode" value={formData.postalCode} onChange={handleChange} className="input-field" /></div>
                      <div><label className="label">{t('profile.city')}</label><input type="text" name="city" value={formData.city} onChange={handleChange} className="input-field" /></div>
                      <div><label className="label">{t('profile.province')}</label><input type="text" name="province" value={formData.province} onChange={handleChange} className="input-field" /></div>
                      <div><label className="label">{t('profile.country')}</label><input type="text" name="country" value={formData.country} onChange={handleChange} className="input-field" /></div>
                    </div>

                    <div>
                      <h3 className="section-title">{t('admin.create.pricing_plan')}</h3>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem' }}>
                        <div>
                          <label className="label">{t('admin.create.select_plan')}</label>
                          <select name="planId" value={formData.planId} onChange={handleChange} className="input-field" required>
                            <option value="">{t('admin.create.select_plan_placeholder') || "Selecciona un plan..."}</option>
                            {plans.map(plan => (
                              <option key={plan.id} value={plan.id}>{plan.name}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>

                    <div style={{ borderTop: '1px solid var(--border)', paddingTop: '2.5rem', display: 'flex', justifyContent: 'flex-end' }}>
                      <button type="submit" className="btn-primary" disabled={loading} style={{ minWidth: '200px' }}>
                        {loading ? t('common.loading') : t('admin.create.submit')}
                      </button>
                    </div>
                  </form>
                </section>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                  <SummaryCard title={t('admin.create.active_accounts')} icons={<Users size={20} />} stats={[
                    { label: t('admin.create.clients'), val: clients.filter(c => c.clientProfile?.accountType === 'cliente').length },
                    { label: t('admin.create.demos'), val: clients.filter(c => c.clientProfile?.accountType === 'demo').length || 0 }
                  ]} />
                  <InstructionsCard />
                </div>
              </div>
            </div>
          ) : activeTab === "list" ? (
            <section className="glass-card" style={{ padding: '2.5rem', background: 'white' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1.5rem', marginBottom: '2.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <Users size={24} color="var(--corp-green)" />
                    <h2 style={{ fontSize: '1.25rem', fontWeight: '800' }}>{t('admin.list.title')}</h2>
                  </div>
                  <button 
                    onClick={fetchClients}
                    disabled={listLoading}
                    style={{ 
                      padding: '0.4rem 0.8rem', background: 'white', border: '1px solid var(--border)', 
                      borderRadius: '0.5rem', cursor: 'pointer', display: 'flex', alignItems: 'center', 
                      gap: '0.5rem', fontSize: '0.85rem', fontWeight: '600', color: 'var(--text-main)',
                      opacity: listLoading ? 0.7 : 1
                    }}
                  >
                    <RefreshCw size={16} style={{ animation: listLoading ? 'spin 1s linear infinite' : 'none' }} />
                    {t('admin.list.refresh')}
                  </button>
                  <a
                    href="https://docs.google.com/document/d/1r-yaFAn3IILsi69isekeboDY0YRfIASmak7imsprUIQ/edit?usp=sharing"
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ 
                      padding: '0.4rem 0.8rem', 
                      background: 'var(--corp-green)', 
                      color: 'white', 
                      border: '1px solid var(--corp-green)',
                      borderRadius: '0.5rem', 
                      textDecoration: 'none', 
                      display: 'inline-flex', 
                      alignItems: 'center', 
                      gap: '0.5rem', 
                      fontSize: '0.85rem', 
                      fontWeight: '700',
                      boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
                      transition: 'all 0.2s',
                      cursor: 'pointer'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.opacity = '0.9'}
                    onMouseLeave={(e) => e.currentTarget.style.opacity = '1'}
                  >
                    <FileText size={16} />
                    {t('admin.list.sales_call_script')}
                    <ExternalLink size={14} />
                  </a>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Filter size={16} color="var(--text-muted)" />
                    <select 
                      className="input-field" 
                      style={{ padding: '0.5rem', minWidth: '150px' }}
                      value={planFilter}
                      onChange={(e) => setPlanFilter(e.target.value)}
                    >
                      <option value="">{t('admin.list.all_plans')}</option>
                      {plans.map(p => <option key={p.id} value={p.name}>{p.name}</option>)}
                      <option value="SIN PLAN">{t('admin.list.no_plan')}</option>
                    </select>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <select 
                      className="input-field" 
                      style={{ padding: '0.5rem' }}
                      value={itemsPerPage}
                      onChange={(e) => setItemsPerPage(Number(e.target.value))}
                    >
                      <option value={20}>{t('admin.list.per_page', { count: 20 })}</option>
                      <option value={50}>{t('admin.list.per_page', { count: 50 })}</option>
                      <option value={100}>{t('admin.list.per_page', { count: 100 })}</option>
                    </select>
                  </div>
                  <div style={{ position: 'relative', width: '250px' }}>
                    <Search size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                    <input 
                      type="text" 
                      placeholder={t('admin.list.search_placeholder')} 
                      className="input-field" 
                      style={{ paddingLeft: '2.75rem' }} 
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {listLoading ? (
                 <div style={{ padding: '5rem', textAlign: 'center' }}><Loader2 className="animate-spin" size={32} color="var(--corp-green)" /></div>
              ) : (
                <>
                  <div>
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                      <thead>
                        <tr style={{ textAlign: 'left', borderBottom: '2px solid #f1f5f9' }}>
                          <th onClick={() => handleSort('name')} style={{ padding: '0.85rem 0.65rem', color: 'var(--text-muted)', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.04em', cursor: 'pointer' }}>
                            {t('admin.list.col_client')} {sortConfig.key === 'name' && (sortConfig.direction === 'asc' ? <ChevronUp size={14} style={{display:'inline'}}/> : <ChevronDown size={14} style={{display:'inline'}}/>)}
                          </th>
                          <th onClick={() => handleSort('plan')} style={{ padding: '0.85rem 0.65rem', color: 'var(--text-muted)', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.04em', cursor: 'pointer' }}>
                            {t('admin.list.col_plan')} / {t('admin.list.col_email_verified') || "Email Verif."} {sortConfig.key === 'plan' && (sortConfig.direction === 'asc' ? <ChevronUp size={14} style={{display:'inline'}}/> : <ChevronDown size={14} style={{display:'inline'}}/>)}
                          </th>
                          <th onClick={() => handleSort('demoReactivations')} style={{ padding: '0.85rem 0.65rem', color: 'var(--text-muted)', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.04em', cursor: 'pointer' }}>
                            {t('admin.list.col_demo_reactivations') || "Reactiv. Demo"} {sortConfig.key === 'demoReactivations' && (sortConfig.direction === 'asc' ? <ChevronUp size={14} style={{display:'inline'}}/> : <ChevronDown size={14} style={{display:'inline'}}/>)}
                          </th>
                          <th onClick={() => handleSort('recipes')} style={{ padding: '0.85rem 0.65rem', color: 'var(--text-muted)', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.04em', cursor: 'pointer' }}>
                            {t('admin.list.col_recipes')} {sortConfig.key === 'recipes' && (sortConfig.direction === 'asc' ? <ChevronUp size={14} style={{display:'inline'}}/> : <ChevronDown size={14} style={{display:'inline'}}/>)}
                          </th>
                          <th onClick={() => handleSort('created')} style={{ padding: '0.85rem 0.65rem', color: 'var(--text-muted)', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.04em', cursor: 'pointer' }}>
                            {t('admin.list.col_registered')} {sortConfig.key === 'created' && (sortConfig.direction === 'asc' ? <ChevronUp size={14} style={{display:'inline'}}/> : <ChevronDown size={14} style={{display:'inline'}}/>)}
                          </th>
                          <th onClick={() => handleSort('login')} style={{ padding: '0.85rem 0.65rem', color: 'var(--text-muted)', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.04em', cursor: 'pointer' }}>
                            {t('admin.list.col_last_login')} {sortConfig.key === 'login' && (sortConfig.direction === 'asc' ? <ChevronUp size={14} style={{display:'inline'}}/> : <ChevronDown size={14} style={{display:'inline'}}/>)}
                          </th>
                          <th onClick={() => handleSort('renewal')} style={{ padding: '0.85rem 0.65rem', color: 'var(--text-muted)', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.04em', cursor: 'pointer' }}>
                            {t('admin.list.col_renewal')} {sortConfig.key === 'renewal' && (sortConfig.direction === 'asc' ? <ChevronUp size={14} style={{display:'inline'}}/> : <ChevronDown size={14} style={{display:'inline'}}/>)}
                          </th>
                          <th style={{ padding: '0.85rem 0.5rem', textAlign: 'right' }}></th>
                        </tr>
                      </thead>
                      <tbody>
                        {currentClients.map((client) => (
                          <tr key={client.id} style={{ borderBottom: '1px solid #f1f5f9', transition: 'background 0.2s' }}>
                            <td style={{ padding: '0.95rem 0.65rem' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
                                <span style={{ fontWeight: '700', color: '#1e293b', fontSize: '0.9rem' }}>{client.clientProfile?.razonSocial || t('admin.list.no_razon_social')}</span>
                                {client.clientProfile?.isSimpleVersion && (
                                  <span style={{
                                    background: '#fef3c7',
                                    color: '#92400e',
                                    fontSize: '0.62rem',
                                    fontWeight: '800',
                                    padding: '0.12rem 0.45rem',
                                    borderRadius: '0.35rem',
                                    textTransform: 'uppercase',
                                    letterSpacing: '0.03em'
                                  }}>
                                    {t('admin.list.simple_version_badge') || "Versión sencilla"}
                                  </span>
                                )}
                                {client.clientProfile?.useLegacyPricing && (
                                  <span style={{
                                    background: '#e0f2fe',
                                    color: '#0369a1',
                                    fontSize: '0.62rem',
                                    fontWeight: '800',
                                    padding: '0.12rem 0.45rem',
                                    borderRadius: '0.35rem',
                                    textTransform: 'uppercase',
                                    letterSpacing: '0.03em'
                                  }}>
                                    {t('admin.list.legacy_pricing_badge') || "Precios antiguos"}
                                  </span>
                                )}
                              </div>
                              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>{client.email}</div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap', marginTop: '0.3rem' }}>
                                <span style={{
                                  padding: '0.15rem 0.45rem', borderRadius: '0.25rem', fontSize: '0.65rem', fontWeight: '800', width: 'fit-content',
                                  background: client.clientProfile?.origin === 'META' ? '#dbeafe' : client.clientProfile?.origin === 'GOOGLE' ? '#fef2f2' : client.clientProfile?.origin === 'AFFILIATE' ? '#fde68a' : client.clientProfile?.origin === 'BING' ? '#ecfeff' : client.clientProfile?.origin === 'TIKTOK' ? '#f5f3ff' : '#f1f5f9',
                                  color: client.clientProfile?.origin === 'META' ? '#1e40af' : client.clientProfile?.origin === 'GOOGLE' ? '#991b1b' : client.clientProfile?.origin === 'AFFILIATE' ? '#92400e' : client.clientProfile?.origin === 'BING' ? '#083344' : client.clientProfile?.origin === 'TIKTOK' ? '#4c1d95' : '#64748b',
                                  textTransform: 'uppercase'
                                }}>
                                  {client.clientProfile?.origin || 'DIRECT'}
                                </span>
                                {(client.clientProfile?.origin === 'META' || client.clientProfile?.origin === 'GOOGLE') && (
                                  <span style={{ color: 'var(--text-muted)', fontSize: '0.68rem', lineHeight: '1.2' }}>
                                    <strong style={{ fontWeight: '600' }}>C:</strong> {client.clientProfile.utmCampaign || '-'} · <strong>{client.clientProfile.origin === 'META' ? 'A:' : 'S:'}</strong> {client.clientProfile.origin === 'META' ? (client.clientProfile.utmContent || '-') : (client.clientProfile.utmSource || '-')}
                                  </span>
                                )}
                                {client.clientProfile?.origin === 'OTHER' && (
                                  <span style={{ color: 'var(--text-muted)', fontSize: '0.68rem', lineHeight: '1.2' }}>
                                    S: {client.clientProfile.utmSource || '-'}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td style={{ padding: '0.95rem 0.65rem' }}>
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.35rem' }}>
                                <span style={{
                                  padding: '0.25rem 0.65rem', borderRadius: '2rem', fontSize: '0.7rem', fontWeight: '700',
                                  background: '#dcfce7',
                                  color: '#15803d',
                                  textTransform: 'uppercase',
                                  whiteSpace: 'nowrap'
                                }}>
                                  {client.clientProfile?.plan?.name || t('admin.list.sin_plan_badge')}
                                </span>
                                {client.emailVerified ? (
                                  <span style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.25rem',
                                    padding: '0.2rem 0.55rem',
                                    borderRadius: '2rem',
                                    fontSize: '0.68rem',
                                    fontWeight: '700',
                                    background: '#dcfce7',
                                    color: '#15803d',
                                    whiteSpace: 'nowrap'
                                  }}>
                                    <Check size={12} />
                                    {t('admin.list.email_verified_yes') || "Verificado"}
                                  </span>
                                ) : (
                                  <span style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.25rem',
                                    padding: '0.2rem 0.55rem',
                                    borderRadius: '2rem',
                                    fontSize: '0.68rem',
                                    fontWeight: '700',
                                    background: '#fee2e2',
                                    color: '#b91c1c',
                                    whiteSpace: 'nowrap'
                                  }}>
                                    <X size={12} />
                                    {t('admin.list.email_verified_no') || "No verificado"}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td style={{ padding: '0.95rem 0.65rem' }}>
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '0.25rem' }}>
                                {(client.clientProfile?.demoReactivationCount || 0) > 0 ? (
                                  <>
                                    <span style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      padding: '0.2rem 0.6rem',
                                      borderRadius: '2rem',
                                      fontSize: '0.74rem',
                                      fontWeight: '800',
                                      background: '#fef3c7',
                                      color: '#92400e',
                                      whiteSpace: 'nowrap'
                                    }}>
                                      {client.clientProfile.demoReactivationCount} {client.clientProfile.demoReactivationCount === 1 ? 'vez' : 'veces'}
                                    </span>
                                    {client.clientProfile?.demoActivatedAt && (
                                      <span style={{ fontSize: '0.75rem', color: '#475569', whiteSpace: 'nowrap' }}>
                                        {new Date(client.clientProfile.demoActivatedAt).toLocaleString(locale === 'en' ? 'en-US' : locale === 'it' ? 'it-IT' : locale === 'fr' ? 'fr-FR' : 'es-ES', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                      </span>
                                    )}
                                  </>
                                ) : (
                                  <span style={{ color: '#94a3b8', fontWeight: '600', fontSize: '0.85rem' }}>0</span>
                                )}
                              </div>
                            </td>
                            <td style={{ padding: '0.95rem 0.65rem', fontSize: '0.85rem', fontWeight: '600', whiteSpace: 'nowrap' }}>
                              {client.clientProfile?._count?.recipes || 0} / {client.clientProfile?.plan?.recipesLimit || "∞"}
                            </td>
                            <td style={{ padding: '0.95rem 0.65rem', fontSize: '0.82rem', color: '#475569', whiteSpace: 'nowrap' }}>
                              {client.createdAt ? new Date(client.createdAt).toLocaleString(locale === 'en' ? 'en-US' : locale === 'it' ? 'it-IT' : locale === 'fr' ? 'fr-FR' : 'es-ES', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-'}
                            </td>
                            <td style={{ padding: '0.95rem 0.65rem', fontSize: '0.82rem', color: '#475569', whiteSpace: 'nowrap' }}>
                              {client.lastLogin ? (
                                <div style={{ display: 'flex', flexDirection: 'column' }}>
                                  <span>{new Date(client.lastLogin).toLocaleString(locale === 'en' ? 'en-US' : locale === 'it' ? 'it-IT' : locale === 'fr' ? 'fr-FR' : 'es-ES', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                                  {client.lastLoginLanguage && (
                                    <span style={{ fontSize: '0.7rem', color: 'var(--corp-green)', fontWeight: '700', textTransform: 'uppercase' }}>
                                      {client.lastLoginLanguage}
                                    </span>
                                  )}
                                </div>
                              ) : <span style={{ color: '#94a3b8' }}>-</span>}
                            </td>
                            <td style={{ padding: '0.95rem 0.65rem', fontSize: '0.82rem', color: '#475569', whiteSpace: 'nowrap' }}>
                              {(() => {
                                const profile = client.clientProfile;
                                const isDemo = !profile?.planId || (profile?.plan?.name && profile.plan.name.toLowerCase().includes('demo'));

                                // Fecha de contratación
                                let contractDateStr = null;
                                const rawContract = profile?.contractedAt;
                                if (rawContract) {
                                  try {
                                    const d = new Date(rawContract);
                                    contractDateStr = isNaN(d.getTime()) ? String(rawContract).split('T')[0] : d.toLocaleDateString(locale === 'en' ? 'en-US' : locale === 'it' ? 'it-IT' : locale === 'fr' ? 'fr-FR' : 'es-ES');
                                  } catch (e) {
                                    contractDateStr = String(rawContract);
                                  }
                                } else if (!isDemo && profile?.stripeCurrentPeriodEnd) {
                                  try {
                                    const endD = new Date(profile.stripeCurrentPeriodEnd);
                                    const isMonthly = profile.plan?.stripePriceIdMonthly && profile.stripePriceId === profile.plan.stripePriceIdMonthly;
                                    const startD = new Date(endD);
                                    if (isMonthly) startD.setMonth(startD.getMonth() - 1);
                                    else startD.setFullYear(startD.getFullYear() - 1);
                                    contractDateStr = startD.toLocaleDateString(locale === 'en' ? 'en-US' : locale === 'it' ? 'it-IT' : locale === 'fr' ? 'fr-FR' : 'es-ES');
                                  } catch (e) {
                                    contractDateStr = null;
                                  }
                                }

                                // Fecha de próxima renovación
                                let renewalDateStr = null;
                                const rawRenewal = profile?.stripeCurrentPeriodEnd;
                                if (rawRenewal) {
                                  try {
                                    const d = new Date(rawRenewal);
                                    renewalDateStr = isNaN(d.getTime()) ? String(rawRenewal).split('T')[0] : d.toLocaleDateString(locale === 'en' ? 'en-US' : locale === 'it' ? 'it-IT' : locale === 'fr' ? 'fr-FR' : 'es-ES');
                                  } catch (e) {
                                    renewalDateStr = String(rawRenewal);
                                  }
                                }

                                if (!contractDateStr && !renewalDateStr) {
                                  return <span style={{ color: '#94a3b8' }}>-</span>;
                                }

                                return (
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', textAlign: 'left' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                      <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: '700', textTransform: 'uppercase' }}>
                                        {t('admin.list.hired_date_short') || "Contr:"}
                                      </span>
                                      <span style={{ fontWeight: '700', color: '#1e293b' }}>
                                        {contractDateStr || "-"}
                                      </span>
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                                      <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: '700', textTransform: 'uppercase' }}>
                                        {t('admin.list.renewal_date_short') || "Renov:"}
                                      </span>
                                      <span style={{ fontWeight: '700', color: 'var(--corp-green)', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                                        <Globe size={11} color="var(--corp-green)" />
                                        {renewalDateStr || "-"}
                                      </span>
                                    </div>
                                  </div>
                                );
                              })()}
                            </td>
                            <td style={{ padding: '0.95rem 0.5rem', textAlign: 'right' }}>
                              <button
                                onClick={(e) => {
                                  const rect = e.currentTarget.getBoundingClientRect();
                                  setMenuPosition({ x: rect.left - 180, y: rect.bottom + 10 });
                                  setActiveMenu(activeMenu && activeMenu.id === client.id ? null : client);
                                }}
                                style={{ background: '#f1f5f9', border: 'none', color: '#64748b', cursor: 'pointer', padding: '0.5rem', borderRadius: '0.5rem' }}
                              >
                                <MoreVertical size={18} />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  
                  {/* Paginator */}
                  {totalPages > 1 && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1.5rem', paddingTop: '1.5rem', borderTop: '1px solid #f1f5f9' }}>
                      <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                        {t('admin.list.showing_info', { 
                          start: (currentPage - 1) * itemsPerPage + 1, 
                          end: Math.min(currentPage * itemsPerPage, processedClients.length), 
                          total: processedClients.length 
                        })}
                      </div>
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button
                          onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                          disabled={currentPage === 1}
                          style={{ padding: '0.5rem 1rem', border: '1px solid #e2e8f0', background: 'white', borderRadius: '0.5rem', cursor: currentPage === 1 ? 'not-allowed' : 'pointer', opacity: currentPage === 1 ? 0.5 : 1 }}
                        >
                          {t('common.previous')}
                        </button>
                        <button
                          onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                          disabled={currentPage === totalPages}
                          style={{ padding: '0.5rem 1rem', border: '1px solid #e2e8f0', background: 'white', borderRadius: '0.5rem', cursor: currentPage === totalPages ? 'not-allowed' : 'pointer', opacity: currentPage === totalPages ? 0.5 : 1 }}
                        >
                          {t('common.next')}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Botón inferior para acceder al informe detallado de clientes */}
                  <div style={{
                    marginTop: '2rem',
                    padding: '1.25rem 1.5rem',
                    background: 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)',
                    borderRadius: '0.85rem',
                    border: '1.5px solid #e2e8f0',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '1rem'
                  }}>
                    <div>
                      <div style={{ fontWeight: '800', color: 'var(--text-main)', fontSize: '0.95rem' }}>
                        {t('admin.client_report.btn_open_report') || "Ver tabla detallada de clientes"}
                      </div>
                      <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem', marginTop: '0.2rem' }}>
                        {t('admin.client_report.btn_open_desc') || "Consulta la tabla completa con ID, país, planes, fechas de contratación y baja, tipo de cobro, estado y actividad de cada cliente."}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('client-report')}
                      style={{
                        padding: '0.75rem 1.5rem',
                        background: 'linear-gradient(135deg, #15803d 0%, #166534 100%)',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: '0.65rem',
                        fontWeight: '700',
                        fontSize: '0.9rem',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.6rem',
                        boxShadow: '0 4px 12px rgba(22, 101, 52, 0.25)',
                        transition: 'all 0.2s ease'
                      }}
                    >
                      <Table size={18} />
                      <span>{t('admin.client_report.btn_open_report') || "Ver tabla detallada de clientes"}</span>
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </>
              )}
            </section>
          ) : activeTab === "client-report" ? (
            <ClientReportTab onBack={() => setActiveTab('list')} />
          ) : activeTab === "terms" ? (
            <AdminTermsTab onUpdateSuccess={() => setMessage({ type: 'success', text: t('admin.terms.force_success') || 'Se ha forzado la aceptación de condiciones para todos los clientes.' })} />
          ) : activeTab === "affiliates" ? (
            <AffiliatesTab 
              affiliates={affiliates} 
              loading={affiliatesLoading} 
              onViewDetails={(id) => { setSelectedAffiliate(id); fetchAffiliateDetails(id); }} 
              onSettle={(aff) => setSettleAffiliate(aff)}
            />
          ) : activeTab === "coupons" ? (
            <CouponsTab plans={plans} />
          ) : activeTab === "mcp" ? (
            <AdminMcpPanel />
          ) : (
            <PlansTab plans={plans} loading={plansLoading} onRefresh={fetchPlans} />
          )}
        </div>
      </main>

      {/* AFFILIATE DETAILS MODAL */}
      {selectedAffiliate && (
        <AffiliateDetailsModal 
          details={affiliateDetails} 
          loading={affiliateDetailsLoading} 
          onClose={() => { setSelectedAffiliate(null); setAffiliateDetails(null); }} 
        />
      )}

      {/* SETTLE COMMISSION MODAL */}
      {settleAffiliate && (
        <SettleCommissionsModal 
          affiliate={settleAffiliate} 
          onClose={() => setSettleAffiliate(null)} 
          onSuccess={() => { setSettleAffiliate(null); fetchAffiliates(); }} 
        />
      )}

      {/* FIXED CONTEXT MENU */}
      {activeMenu && typeof activeMenu === 'object' && (
        <>
          <div 
            style={{ position: 'fixed', inset: 0, zIndex: 9998 }} 
            onClick={() => setActiveMenu(null)} 
          />
          <div 
            style={{
              position: 'fixed', 
              left: `${menuPosition.x}px`, 
              top: `${menuPosition.y}px`,
              background: 'white', border: '1px solid var(--border)',
              borderRadius: '0.75rem', width: '220px', zIndex: 9999, 
              boxShadow: '0 10px 25px rgba(0,0,0,0.15)', overflow: 'hidden',
              animation: 'menuFadeIn 0.15s ease-out'
            }}
          >
            <div style={{ padding: '0.75rem 1rem', borderBottom: '1px solid #f1f5f9', background: '#f8fafc', fontSize: '0.7rem', fontWeight: '800', color: 'var(--corp-green)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              {t('admin.actions.title')}: {activeMenu.clientProfile?.razonSocial}
            </div>
            <MenuBtn icon={<ShieldCheck size={16} />} text="Entrar como cliente" onClick={() => handleImpersonate(activeMenu.id)} />
            <MenuBtn 
              icon={<Store size={16} />} 
              text={activeMenu.clientProfile?.hasPosMode ? "Desactivar modo TPV" : "Activar modo TPV"} 
              onClick={() => handleTogglePosMode(activeMenu)} 
            />
            <MenuBtn 
              icon={<Layers size={16} />} 
              text={activeMenu.clientProfile?.isSimpleVersion ? (t('admin.actions.switch_to_full') || "Cambiar a versión completa") : (t('admin.actions.switch_to_simple') || "Cambiar a versión sencilla")} 
              onClick={() => handleToggleSimpleVersion(activeMenu)} 
            />
            <MenuBtn 
              icon={<Tag size={16} />} 
              text={
                activeMenu.clientProfile?.useLegacyPricing
                  ? (t('admin.actions.switch_to_new_pricing') || "Cambiar a plan de precios nuevo")
                  : (t('admin.actions.switch_to_legacy_pricing') || "Cambiar a plan de precios antiguo")
              } 
              onClick={() => handleToggleLegacyPricing(activeMenu)} 
            />
            <MenuBtn icon={<Edit size={16} />} text={t('admin.actions.edit')} onClick={() => { setEditClientModal({ id: activeMenu.id, form: { ...activeMenu, ...activeMenu.clientProfile, personName: activeMenu.clientProfile?.personName || activeMenu.name || "" } }); setActiveMenu(null); }} />
            <MenuBtn
              icon={<Plus size={16} />}
              text={t('admin.actions.add_recipe')}
              disabled={
                activeMenu.clientProfile?.plan?.recipesLimit !== undefined
                  ? (activeMenu.clientProfile.plan.recipesLimit !== null && (activeMenu.clientProfile._count?.recipes || 0) >= activeMenu.clientProfile.plan.recipesLimit)
                  : ((activeMenu.clientProfile?._count?.recipes || 0) >= (activeMenu.clientProfile?.accountType === 'demo' ? 3 : activeMenu.clientProfile?.recetasContratadas))
              }
              onClick={() => { setAddRecipeModal(activeMenu.clientProfile); setActiveMenu(null); }}
            />
            <MenuBtn icon={<ChefHat size={16} />} text={t('admin.actions.manage_recipes')} onClick={() => { setManageRecipesModal(activeMenu.clientProfile); setActiveMenu(null); }} />
            <MenuBtn icon={<CheckSquare size={16} />} text={t('admin.actions.cleaning_zones')} onClick={() => { setManageCleaningZonesModal(activeMenu.clientProfile); setActiveMenu(null); }} />
            <MenuBtn icon={<Thermometer size={16} />} text={t('admin.actions.chambers')} onClick={() => { setManageChambersModal(activeMenu.clientProfile); setActiveMenu(null); }} />
            <MenuBtn icon={<Key size={16} />} text={t('admin.actions.manage_api_key')} onClick={() => { setApiKeyModal(activeMenu); setActiveMenu(null); }} />
            <MenuBtn icon={<RefreshCw size={16} />} text={t('admin.actions.sync_stripe')} onClick={() => handleResyncStripe(activeMenu.id)} />
            <MenuBtn icon={<UserPlus size={16} />} text={t('admin.actions.sync_clientify')} onClick={() => handleSyncClientify(activeMenu.id)} />
            <MenuBtn icon={<Mail size={16} />} text="Enviar email de recuperación de contraseña" onClick={() => handleSendPasswordReset(activeMenu.email)} />
            <MenuBtn icon={<Lock size={16} />} text="Cambiar contraseña" onClick={() => { setChangePasswordModal(activeMenu); setActiveMenu(null); }} />
            <div style={{ borderTop: '1px solid #f1f5f9', marginTop: '0.25rem', paddingTop: '0.25rem' }}>
               <MenuBtn 
                icon={<FileText size={16} />} 
                text={t('admin.actions.view_terms')} 
                onClick={() => { setTermsModal(activeMenu); setActiveMenu(null); }} 
              />
            </div>
            <div style={{ borderTop: '1px solid #f1f5f9', marginTop: '0.25rem', paddingTop: '0.25rem' }}>
              <MenuBtn 
                icon={<Trash2 size={16} />} 
                text={t('admin.actions.delete_client')} 
                danger 
                onClick={() => handleDeleteClient(activeMenu)} 
              />
            </div>
          </div>
        </>
      )}

      {/* MODALS */}
      {editClientModal && (
        <Modal title={t('admin.actions.edit')} onClose={() => setEditClientModal(null)}>
          <form onSubmit={handleUpdateClient} style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem' }}>
              <div style={{ gridColumn: '1 / -1' }}><h3 className="section-title">{t('admin.create.access_data')}</h3></div>
              <div style={{ gridColumn: '1 / -1' }}>
                <label className="label">{t('auth.email')}</label>
                <input type="email" className="input-field" value={editClientModal.form.email} onChange={(e) => setEditClientModal({...editClientModal, form: {...editClientModal.form, email: e.target.value}})} required />
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <label className="label">{t('profile.person_name')}</label>
                <input type="text" className="input-field" value={editClientModal.form.name} onChange={(e) => setEditClientModal({...editClientModal, form: {...editClientModal.form, name: e.target.value}})} required />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem' }}>
              <div style={{ gridColumn: '1 / -1' }}><h3 className="section-title">{t('admin.create.fiscal_data')}</h3></div>
              <div>
                <label className="label">{t('profile.business_name')}</label>
                <input type="text" className="input-field" value={editClientModal.form.razonSocial} onChange={(e) => setEditClientModal({...editClientModal, form: {...editClientModal.form, razonSocial: e.target.value}})} required />
              </div>
              <div>
                <label className="label">{t('profile.vat_nif')}</label>
                <input type="text" className="input-field" value={editClientModal.form.nif} onChange={(e) => setEditClientModal({...editClientModal, form: {...editClientModal.form, nif: e.target.value}})} required />
              </div>
              <div>
                <label className="label">{t('profile.phone')}</label>
                <input type="tel" className="input-field" value={editClientModal.form.phone || ""} onChange={(e) => setEditClientModal({...editClientModal, form: {...editClientModal.form, phone: e.target.value}})} />
              </div>
              <div>
                <label className="label">URL Clientify</label>
                <input type="url" className="input-field" value={editClientModal.form.urlClientify || ""} onChange={(e) => setEditClientModal({...editClientModal, form: {...editClientModal.form, urlClientify: e.target.value}})} />
              </div>
              <div>
                <label className="label">{t('admin.create.person_name') || t('profile.person_name')}</label>
                <input type="text" className="input-field" value={editClientModal.form.personName || ""} onChange={(e) => setEditClientModal({...editClientModal, form: {...editClientModal.form, personName: e.target.value}})} />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem' }}>
              <div style={{ gridColumn: '1 / -1' }}><h3 className="section-title">{t('admin.create.address_data')}</h3></div>
              <div style={{ gridColumn: '1 / -1' }}>
                <label className="label">{t('profile.address')}</label>
                <input type="text" className="input-field" value={editClientModal.form.address || ""} onChange={(e) => setEditClientModal({...editClientModal, form: {...editClientModal.form, address: e.target.value}})} />
              </div>
              <div>
                <label className="label">{t('profile.postal_code')}</label>
                <input type="text" className="input-field" value={editClientModal.form.postalCode || ""} onChange={(e) => setEditClientModal({...editClientModal, form: {...editClientModal.form, postalCode: e.target.value}})} />
              </div>
              <div>
                <label className="label">{t('profile.city')}</label>
                <input type="text" className="input-field" value={editClientModal.form.city || ""} onChange={(e) => setEditClientModal({...editClientModal, form: {...editClientModal.form, city: e.target.value}})} />
              </div>
              <div>
                <label className="label">{t('profile.province')}</label>
                <input type="text" className="input-field" value={editClientModal.form.province || ""} onChange={(e) => setEditClientModal({...editClientModal, form: {...editClientModal.form, province: e.target.value}})} />
              </div>
              <div>
                <label className="label">{t('profile.country')}</label>
                <input type="text" className="input-field" value={editClientModal.form.country || ""} onChange={(e) => setEditClientModal({...editClientModal, form: {...editClientModal.form, country: e.target.value}})} />
              </div>
            </div>

            <div>
              <h3 className="section-title">{t('admin.edit.stripe_config') || "Stripe Config"}</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem' }}>
                <div>
                  <label className="label">{t('admin.edit.assigned_plan') || "Plan"}</label>
                  <select 
                    className="input-field" 
                    value={editClientModal.form.planId || ""} 
                    onChange={(e) => setEditClientModal({...editClientModal, form: {...editClientModal.form, planId: e.target.value}})}
                  >
                    <option value="">{t('admin.create.select_plan_placeholder') || "Selecciona un plan..."}</option>
                    {plans.map(p => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">{t('admin.list.col_contract_date') || "Fecha de contratación"}</label>
                  <input 
                    type="text" 
                    className="input-field" 
                    value={editClientModal.form.contractedAt ? String(editClientModal.form.contractedAt).split('T')[0] : ""} 
                    onChange={(e) => setEditClientModal({...editClientModal, form: {...editClientModal.form, contractedAt: e.target.value}})} 
                    placeholder="YYYY-MM-DD..."
                  />
                </div>
                <div>
                  <label className="label">{t('admin.list.col_renewal')}</label>
                  <input 
                    type="text" 
                    className="input-field" 
                    value={editClientModal.form.stripeCurrentPeriodEnd ? String(editClientModal.form.stripeCurrentPeriodEnd).split('T')[0] : ""} 
                    onChange={(e) => setEditClientModal({...editClientModal, form: {...editClientModal.form, stripeCurrentPeriodEnd: e.target.value}})} 
                    placeholder="YYYY-MM-DD..."
                  />
                </div>
              </div>
            </div>

            <div>
              <h3 className="section-title">{t('admin.edit.ia_config') || "Configuración IA"}</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer', background: '#f8fafc', padding: '1rem', borderRadius: '0.75rem', border: '1px solid var(--border)' }}>
                  <input 
                    type="checkbox" 
                    style={{ width: '1.25rem', height: '1.25rem', cursor: 'pointer', accentColor: 'var(--corp-green)' }}
                    checked={!!editClientModal.form.hasIaGoods} 
                    onChange={(e) => setEditClientModal({...editClientModal, form: {...editClientModal.form, hasIaGoods: e.target.checked}})} 
                  />
                  <span style={{ fontWeight: '600', color: 'var(--text-main)', fontSize: '0.95rem' }}>
                    {t('admin.edit.ia_goods') || "Activar sistema IA para entrada de mercancías"}
                  </span>
                </label>
              </div>
            </div>

            <div style={{ borderTop: '1px solid var(--border)', paddingTop: '2rem', display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
              <button type="button" className="btn-secondary" onClick={() => setEditClientModal(null)}>{t('common.cancel')}</button>
              <button type="submit" className="btn-primary" disabled={loading} style={{ minWidth: '200px' }}>{loading ? t('common.loading') : t('common.save')}</button>
            </div>
          </form>
        </Modal>
      )}

      {addRecipeModal && <AddRecipeModal profile={addRecipeModal} onRefresh={fetchClients} onClose={() => setAddRecipeModal(null)} />}
      {manageRecipesModal && <ManageRecipesModal profile={manageRecipesModal} onRefresh={fetchClients} onClose={() => setManageRecipesModal(null)} />}
      {changePasswordModal && (
        <ChangePasswordModal 
          user={changePasswordModal} 
          onClose={() => setChangePasswordModal(null)} 
        />
      )}
      {manageCleaningZonesModal && (
        <ManageCleaningZonesModal 
          profile={manageCleaningZonesModal} 
          onClose={() => setManageCleaningZonesModal(null)} 
        />
      )}

      {manageChambersModal && (
        <ManageChambersModal 
          profile={manageChambersModal} 
          onClose={() => setManageChambersModal(null)} 
        />
      )}

      {apiKeyModal && (
        <ManageApiKeyModal 
          client={apiKeyModal} 
          onClose={() => setApiKeyModal(null)} 
          onUpdateClient={(updatedApiKey, updatedCreatedAt) => {
            setClients(prev => prev.map(c => {
              if (c.id === apiKeyModal.id) {
                return {
                  ...c,
                  clientProfile: {
                    ...c.clientProfile,
                    apiKey: updatedApiKey,
                    apiKeyCreatedAt: updatedCreatedAt
                  }
                };
              }
              return c;
            }));
            setApiKeyModal(prev => prev ? ({
              ...prev,
              clientProfile: {
                ...prev.clientProfile,
                apiKey: updatedApiKey,
                apiKeyCreatedAt: updatedCreatedAt
              }
            }) : null);
          }}
        />
      )}

      {termsModal && (
        <Modal title={t('admin.terms.title')} onClose={() => setTermsModal(null)}>
          <div style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', paddingBottom: '1rem', borderBottom: '1px solid #f1f5f9' }}>
              <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: '#f0fdf4', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <FileText size={24} color="var(--corp-green)" />
              </div>
              <div>
                <h3 style={{ fontSize: '1.1rem', fontWeight: '700', color: 'var(--text-main)', margin: 0 }}>
                  {termsModal.clientProfile?.razonSocial || termsModal.name || t('admin.create.clients')}
                </h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', margin: 0 }}>{termsModal.email}</p>
              </div>
            </div>

            <div style={{ background: '#f8fafc', padding: '1.5rem', borderRadius: '0.75rem', border: '1px solid #e2e8f0' }}>
              <h4 style={{ fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)', marginBottom: '0.5rem', fontWeight: '700' }}>
                {t('admin.terms.status')}
              </h4>
              
              {termsModal.termsAcceptedAt || termsModal.clientProfile?.acceptedTermsAt ? (
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#166534', fontWeight: '700', fontSize: '1.1rem', marginBottom: '0.5rem' }}>
                    <CheckSquare size={18} /> {t('admin.terms.accepted')}
                  </div>
                  <p style={{ margin: 0, color: 'var(--text-main)', fontSize: '0.95rem' }}>
                    {t('admin.terms.accepted_desc') || "El usuario ha leído y aceptado las Condiciones de Uso y la Política de Privacidad de QuickTrace."}
                  </p>
                  <div style={{ marginTop: '1rem', padding: '0.75rem', background: 'white', borderRadius: '0.5rem', border: '1px solid #e2e8f0', fontSize: '0.85rem' }}>
                    <span style={{ color: 'var(--text-muted)', fontWeight: '600', display: 'block', marginBottom: '0.25rem' }}>{t('admin.terms.accepted_date_label')}:</span>
                    <strong style={{ color: 'var(--text-main)' }}>
                      {new Date(termsModal.termsAcceptedAt || termsModal.clientProfile?.acceptedTermsAt).toLocaleString(locale === 'en' ? 'en-US' : locale === 'it' ? 'it-IT' : locale === 'fr' ? 'fr-FR' : 'es-ES', { 
                        weekday: 'long', year: 'numeric', month: 'long', 
                        day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' 
                      })}
                    </strong>
                  </div>
                </div>
              ) : (
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#ca8a04', fontWeight: '700', fontSize: '1.1rem', marginBottom: '0.5rem' }}>
                    <AlertCircle size={18} /> {t('admin.terms.legacy')}
                  </div>
                  <p style={{ margin: 0, color: 'var(--text-main)', fontSize: '0.95rem' }}>
                    {t('admin.terms.legacy_desc')}
                  </p>
                </div>
              )}
            </div>
            
            <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '1rem' }}>
              <button onClick={() => setTermsModal(null)} className="btn-primary" style={{ padding: '0.75rem 2rem' }}>
                {t('admin.terms.close')}
              </button>
            </div>
          </div>
        </Modal>
      )}



      {activeTab === "coupons" && <CouponsTab plans={plans} />}

      <style jsx global>{`
        :root {
          --foreground-rgb: 15, 23, 42;
          --primary: var(--corp-green);
          --primary-hover: var(--corp-green-light);
          --bg-card: #ffffff;
          --border: #e2e8f0;
          --text-main: #0f172a;
          --text-muted: #64748b;
        }
        .animate-spin { animation: spin 1s linear infinite; }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        .section-title { font-size: 0.9rem; color: var(--corp-green); margin-bottom: 1rem; text-transform: uppercase; letter-spacing: 0.05em; font-weight: 700; }
        .label { display: block; margin-bottom: 0.5rem; font-size: 0.85rem; color: var(--text-muted); font-weight: 600; }
        .input-field { 
          width: 100%; 
          background: #ffffff; 
          border: 1px solid var(--border); 
          border-radius: 0.5rem; 
          padding: 0.75rem; 
          color: var(--text-main); 
          box-sizing: border-box; 
          transition: all 0.2s;
        }
        .input-field:focus { outline: none; border-color: var(--corp-green); box-shadow: 0 0 0 2px rgba(66, 98, 22, 0.1); }
        
        @keyframes menuFadeIn {
          from { opacity: 0; transform: translateY(-10px) scale(0.95); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }

        @media (max-width: 1024px) {
          .flex-responsive { flex-direction: column !important; }
          .mobile-header { display: flex !important; }
          .desktop-logo { display: none !important; }
          .sidebar-responsive { 
            display: none !important; 
            width: 100% !important; 
            height: auto !important; 
            position: relative !important;
            border-right: none !important;
            border-bottom: 1px solid var(--border) !important;
          }
          .sidebar-responsive.open {
            display: flex !important;
            position: fixed !important;
            top: 61px !important;
            left: 0 !important;
            z-index: 90 !important;
            background: white !important;
            height: calc(100vh - 61px) !important;
            overflow-y: auto !important;
          }
          main { padding: 1.5rem !important; }
          .desktop-only { display: none !important; }
        }
      `}</style>
      </div> {/* Close flex-responsive */}
    </div>
  );
}

// Helper Components
function Checkbox({ label, name, checked, onChange, heavy = false }) {
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer', padding: heavy ? '0' : '0.85rem', background: heavy ? 'none' : '#f8fafc', borderRadius: '0.5rem', border: heavy ? 'none' : '1px solid #e2e8f0' }}>
      <input type="checkbox" name={name} checked={checked} onChange={onChange} style={{ width: '18px', height: '18px', accentColor: 'var(--corp-green)' }} />
      <span style={{ fontSize: '0.9rem', fontWeight: heavy ? '700' : '500', color: 'var(--text-main)' }}>{label}</span>
    </label>
  );
}

function SummaryCard({ title, icons, stats }) {
  return (
    <div className="glass-card" style={{ padding: '1.5rem', background: 'white' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem', color: 'var(--corp-green)' }}>
        {icons} <h3 style={{ fontSize: '1rem', fontWeight: '800' }}>{title}</h3>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {stats.map((s, i) => (
          <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.5rem' }}>
            <span style={{ color: 'var(--text-muted)', fontWeight: '500' }}>{s.label}</span>
            <span style={{ fontWeight: '800', color: 'var(--text-main)' }}>{s.val}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function InstructionsCard() {
  const { t } = useI18n();
  return (
    <div className="glass-card" style={{ padding: '1.5rem', background: 'linear-gradient(135deg, rgba(66, 98, 22, 0.05), white)', borderLeft: '4px solid var(--corp-green)' }}>
      <h3 style={{ fontSize: '0.9rem', fontWeight: '800', marginBottom: '0.75rem', color: 'var(--corp-green)' }}>{t('admin.create.instructions_title')}</h3>
      <ul style={{ padding: 0, margin: 0, listStyle: 'none', fontSize: '0.85rem', color: 'var(--text-main)', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
        <li>• {t('admin.create.instruction_1')}</li>
        <li>• {t('admin.create.instruction_2')}</li>
        <li>• {t('admin.create.instruction_3')}</li>
      </ul>
    </div>
  );
}

function PlansTab({ plans, loading, onRefresh }) {
  const { t } = useI18n();
  const [showPlanModal, setShowPlanModal] = useState(null); // { mode: 'create' | 'edit', plan?: any }

  const handleDeletePlan = async (id) => {
    if (!confirm(t('admin.plans.delete_confirm'))) return;
    try {
      const res = await fetch(`/api/admin/plans/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        onRefresh();
      } else {
        alert(data.error);
      }
    } catch (e) { alert("Error al eliminar plan"); }
  };

  return (
    <section className="glass-card" style={{ padding: '2.5rem', background: 'white' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <FileText size={24} color="var(--corp-green)" />
          <h2 style={{ fontSize: '1.25rem', fontWeight: '800' }}>{t('admin.plans.title')}</h2>
        </div>
        <button 
          onClick={() => setShowPlanModal({ mode: 'create' })}
          className="btn-primary" 
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
        >
          <Plus size={18} /> {t('admin.plans.new_plan')}
        </button>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '5rem' }}><Loader2 className="animate-spin" size={32} color="var(--corp-green)" /></div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem' }}>
          {plans.map(plan => (
            <div key={plan.id} className="glass-card" style={{ padding: '1.5rem', background: '#f8fafc', border: '1px solid var(--border)', position: 'relative' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
                <h3 style={{ fontSize: '1.1rem', fontWeight: '800', color: 'var(--text-main)' }}>{plan.name}</h3>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button onClick={() => setShowPlanModal({ mode: 'edit', plan })} style={{ padding: '0.4rem', borderRadius: '0.4rem', border: '1px solid #e2e8f0', background: 'white', color: 'var(--corp-green)', cursor: 'pointer' }}><Edit size={14}/></button>
                  {plan.name !== 'DEMO' && (
                    <button onClick={() => handleDeletePlan(plan.id)} style={{ padding: '0.4rem', borderRadius: '0.4rem', border: '1px solid #fee2e2', background: '#fef2f2', color: '#ef4444', cursor: 'pointer' }}><Trash2 size={14}/></button>
                  )}
                </div>
              </div>

              <div style={{ marginBottom: '1rem' }}>
                <span style={{ fontSize: '1.5rem', fontWeight: '900', color: 'var(--corp-green)' }}>{plan.priceYearly}€</span>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginLeft: '0.5rem' }}>/ {t('common.year') || 'año'}</span>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.85rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-muted)' }}>{t('common.recipes') || 'Recetas'}:</span>
                  <span style={{ fontWeight: '700' }}>{plan.recipesLimit || t('admin.plans.unlimited') || "∞"}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-muted)' }}>{t('common.elaborations') || 'Elaboraciones'}:</span>
                  <span style={{ fontWeight: '700' }}>{plan.elaborationsLimit || t('admin.plans.unlimited') || "∞"}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', opacity: plan.hasCleaning ? 1 : 0.5 }}>
                  <span style={{ color: 'var(--text-muted)' }}>{t('admin.plans.cleaning') || "Limpieza"}:</span>
                  <span style={{ fontWeight: '700' }}>{plan.hasCleaning ? (plan.cleaningLimit || t('admin.plans.unlimited') || "∞") : (t('admin.plans.not_available') || "No disponible")}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', opacity: plan.hasGoods ? 1 : 0.5 }}>
                  <span style={{ color: 'var(--text-muted)' }}>{t('admin.plans.goods') || "Mercancías"}:</span>
                  <span style={{ fontWeight: '700' }}>{plan.hasGoods ? (plan.goodsLimit || t('admin.plans.unlimited') || "∞") : (t('admin.plans.not_available') || "No disponible")}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', opacity: plan.hasTemperatures ? 1 : 0.5 }}>
                  <span style={{ color: 'var(--text-muted)' }}>{t('admin.plans.temperatures') || "Temperaturas"}:</span>
                  <span style={{ fontWeight: '700' }}>{plan.hasTemperatures ? (plan.temperaturesLimit || t('admin.plans.unlimited') || "∞") : (t('admin.plans.not_available') || "No disponible")}</span>
                </div>
              </div>

              <div style={{ marginTop: '1.5rem', paddingTop: '1rem', borderTop: '1px dashed #e2e8f0', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                {t('admin.plans.active_clients', { count: plan._count?.clients || 0 })}
              </div>
            </div>
          ))}
        </div>
      )}

      {showPlanModal && (
        <PlanModal 
          mode={showPlanModal.mode} 
          plan={showPlanModal.plan} 
          onClose={() => setShowPlanModal(null)} 
          onRefresh={onRefresh} 
        />
      )}
    </section>
  );
}

function PlanModal({ mode, plan, onClose, onRefresh }) {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: plan?.name || "",
    priceMonthly: plan?.priceMonthly || 0,
    priceYearly: plan?.priceYearly || 0,
    stripePriceIdMonthly: plan?.stripePriceIdMonthly || "",
    stripePriceIdYearly: plan?.stripePriceIdYearly || plan?.stripePriceId || "",
    recipesLimit: plan?.recipesLimit === null ? "" : (plan?.recipesLimit || ""),
    elaborationsLimit: plan?.elaborationsLimit === null ? "" : (plan?.elaborationsLimit || ""),
    hasCleaning: plan?.hasCleaning || false,
    cleaningLimit: plan?.cleaningLimit === null ? "" : (plan?.cleaningLimit || ""),
    hasGoods: plan?.hasGoods || false,
    goodsLimit: plan?.goodsLimit === null ? "" : (plan?.goodsLimit || ""),
    hasTemperatures: plan?.hasTemperatures || false,
    temperaturesLimit: plan?.temperaturesLimit === null ? "" : (plan?.temperaturesLimit || "")
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const url = mode === 'create' ? '/api/admin/plans' : `/api/admin/plans/${plan.id}`;
      const method = mode === 'create' ? 'POST' : 'PATCH';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });
      const data = await res.json();
      if (!data.error) {
        onRefresh();
        onClose();
      } else {
        alert(data.error);
      }
    } catch (e) { alert(t('admin.plans.save_error') || "Error al guardar plan"); }
    finally { setLoading(false); }
  };

  return (
    <Modal title={mode === 'create' ? "Nuevo Plan de Precios" : `Editar Plan: ${plan.name}`} onClose={onClose}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '1rem' }}>
          <div>
            <label className="label">Nombre del Plan</label>
            <input type="text" className="input-field" value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})} required placeholder="Ej: Premium, Básico..." />
          </div>
          <div>
            <label className="label">Precio Mensual (€)</label>
            <input type="number" step="0.01" className="input-field" value={formData.priceMonthly} onChange={(e) => setFormData({...formData, priceMonthly: e.target.value})} required />
          </div>
          <div>
            <label className="label">Precio Anual (€)</label>
            <input type="number" step="0.01" className="input-field" value={formData.priceYearly} onChange={(e) => setFormData({...formData, priceYearly: e.target.value})} required />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <div>
            <label className="label">Stripe Price ID Mensual</label>
            <input type="text" className="input-field" value={formData.stripePriceIdMonthly} onChange={(e) => setFormData({...formData, stripePriceIdMonthly: e.target.value})} placeholder="price_..." />
          </div>
          <div>
            <label className="label">Stripe Price ID Anual</label>
            <input type="text" className="input-field" value={formData.stripePriceIdYearly} onChange={(e) => setFormData({...formData, stripePriceIdYearly: e.target.value})} placeholder="price_..." />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <div>
            <label className="label">{t('admin.plans.recipes_limit')}</label>
            <input type="number" className="input-field" value={formData.recipesLimit} onChange={(e) => setFormData({...formData, recipesLimit: e.target.value})} />
          </div>
          <div>
            <label className="label">{t('admin.plans.elaborations_limit')}</label>
            <input type="number" className="input-field" value={formData.elaborationsLimit} onChange={(e) => setFormData({...formData, elaborationsLimit: e.target.value})} />
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', borderTop: '1px solid #f1f5f9', paddingTop: '1rem' }}>
          <h4 style={{ fontSize: '0.8rem', fontWeight: '800', color: 'var(--text-muted)' }}>{t('admin.plans.hygiene_modules')}</h4>
          
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', alignItems: 'center' }}>
            <Checkbox label={t('admin.plans.cleaning')} checked={formData.hasCleaning} onChange={(e) => setFormData({...formData, hasCleaning: e.target.checked})} heavy />
            {formData.hasCleaning && (
              <input type="number" className="input-field" value={formData.cleaningLimit} onChange={(e) => setFormData({...formData, cleaningLimit: e.target.value})} placeholder={t('admin.plans.cleaning_limit')} />
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', alignItems: 'center' }}>
            <Checkbox label={t('admin.plans.goods')} checked={formData.hasGoods} onChange={(e) => setFormData({...formData, hasGoods: e.target.checked})} heavy />
            {formData.hasGoods && (
              <input type="number" className="input-field" value={formData.goodsLimit} onChange={(e) => setFormData({...formData, goodsLimit: e.target.value})} placeholder={t('admin.plans.cleaning_limit')} />
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', alignItems: 'center' }}>
            <Checkbox label={t('admin.plans.temperatures')} checked={formData.hasTemperatures} onChange={(e) => setFormData({...formData, hasTemperatures: e.target.checked})} heavy />
            {formData.hasTemperatures && (
              <input type="number" className="input-field" value={formData.temperaturesLimit} onChange={(e) => setFormData({...formData, temperaturesLimit: e.target.value})} placeholder={t('admin.plans.cleaning_limit')} />
            )}
          </div>
        </div>

        <button type="submit" className="btn-primary" disabled={loading}>
          {loading ? t('common.loading') : t('admin.plans.save_btn')}
        </button>
      </form>
    </Modal>
  );
}

function MenuBtn({ icon, text, onClick, danger = false, disabled = false }) {
  return (
    <button 
      onClick={disabled ? undefined : onClick}
      disabled={disabled}
      style={{ 
        width: '100%', display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.75rem 1rem',
        background: 'none', border: 'none', 
        color: disabled ? 'var(--text-muted)' : (danger ? '#ef4444' : 'var(--text-main)'), 
        fontSize: '0.85rem', cursor: disabled ? 'not-allowed' : 'pointer', textAlign: 'left', transition: 'background 0.2s',
        opacity: disabled ? 0.4 : 1
      }}
      onMouseEnter={(e) => !disabled && (e.currentTarget.style.background = '#f8fafc')}
      onMouseLeave={(e) => !disabled && (e.currentTarget.style.background = 'none')}
    >
      {icon} {text}
    </button>
  );
}

function Modal({ title, children, onClose }) {
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '2rem' }}>
      <div className="glass-card" style={{ background: '#ffffff', width: '100%', maxWidth: '700px', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)' }}>
        <div style={{ padding: '1.5rem', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ fontSize: '1.1rem', fontWeight: '800', color: 'var(--text-main)' }}>{title}</h2>
          <button onClick={onClose} style={{ background: '#f1f5f9', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', width: '32px', height: '32px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><X size={18}/></button>
        </div>
        <div style={{ padding: '2rem', maxHeight: '80vh', overflowY: 'auto' }}>
          {children}
        </div>
      </div>
    </div>
  );
}

function ChangePasswordModal({ user, onClose }) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!password) {
      setError("La contraseña no puede estar vacía");
      return;
    }
    if (password.length < 6) {
      setError("La contraseña debe tener al menos 6 caracteres");
      return;
    }
    if (password !== confirmPassword) {
      setError("Las contraseñas no coinciden");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const res = await fetch(`/api/admin/clients/change-password/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        alert("Contraseña actualizada con éxito");
        onClose();
      } else {
        setError(data.error || "Error al actualizar la contraseña");
      }
    } catch (err) {
      setError("Error de conexión con el servidor");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal title={`Cambiar contraseña de: ${user.clientProfile?.razonSocial || user.email}`} onClose={onClose}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        {error && (
          <div style={{ color: '#ef4444', background: '#fef2f2', padding: '0.75rem', borderRadius: '0.375rem', fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}
        <div>
          <label className="label" style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600' }}>Nueva contraseña</label>
          <input 
            type="password" 
            className="input-field" 
            value={password} 
            onChange={(e) => setPassword(e.target.value)} 
            required 
            placeholder="Mínimo 6 caracteres"
          />
        </div>
        <div>
          <label className="label" style={{ display: 'block', marginBottom: '0.5rem', fontWeight: '600' }}>Confirmar nueva contraseña</label>
          <input 
            type="password" 
            className="input-field" 
            value={confirmPassword} 
            onChange={(e) => setConfirmPassword(e.target.value)} 
            required 
            placeholder="Repite la contraseña"
          />
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '1rem' }}>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={loading}>
            Cancelar
          </button>
          <button type="submit" className="btn-primary" disabled={loading} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {loading ? <Loader2 size={16} className="animate-spin" /> : "Guardar contraseña"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ManageApiKeyModal({ client, onClose, onUpdateClient }) {
  const { t, locale } = useI18n();
  const [apiKey, setApiKey] = useState(client.clientProfile?.apiKey || "");
  const [apiKeyCreatedAt, setApiKeyCreatedAt] = useState(client.clientProfile?.apiKeyCreatedAt || null);
  const [isKeyVisible, setIsKeyVisible] = useState(false);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [showTechDetails, setShowTechDetails] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const fetchFreshKey = async () => {
      try {
        const res = await fetch(`/api/admin/clients/api-key/${client.id}`);
        const data = await res.json();
        if (isMounted && res.ok && data.success) {
          if (data.apiKey !== undefined) setApiKey(data.apiKey || "");
          if (data.apiKeyCreatedAt !== undefined) setApiKeyCreatedAt(data.apiKeyCreatedAt || null);
        }
      } catch (e) {
        console.error("Error fetching fresh API key:", e);
      }
    };
    fetchFreshKey();
    return () => { isMounted = false; };
  }, [client.id]);

  const handleGenerateRandom = () => {
    const randomHex = Array.from(window.crypto.getRandomValues(new Uint8Array(24)))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
    const newKey = `qt_live_${randomHex}`;
    setApiKey(newKey);
    setIsKeyVisible(true);
    setError("");
  };

  const handleCopy = () => {
    if (!apiKey) return;
    navigator.clipboard.writeText(apiKey);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const trimmed = apiKey.trim();
    if (!trimmed) {
      setError(t('admin.api_key.no_key_warning') || "La clave de API no puede estar vacía. Si deseas eliminarla, pulsa en revocar.");
      return;
    }

    setLoading(true);
    setError("");
    setSuccessMsg("");

    try {
      const res = await fetch(`/api/admin/clients/api-key/${client.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey: trimmed })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setApiKey(data.apiKey);
        setApiKeyCreatedAt(data.apiKeyCreatedAt);
        setSuccessMsg(t('admin.api_key.save_success') || "Clave de API guardada y actualizada con éxito.");
        if (onUpdateClient) {
          onUpdateClient(data.apiKey, data.apiKeyCreatedAt);
        }
      } else {
        setError(data.error || "Error al actualizar la clave de API");
      }
    } catch (err) {
      setError("Error de conexión con el servidor");
    } finally {
      setLoading(false);
    }
  };

  const handleRevoke = async () => {
    if (!confirm(t('admin.api_key.confirm_revoke') || "¿Estás seguro de que deseas revocar la clave de API de este cliente?")) {
      return;
    }

    setRevoking(true);
    setError("");
    setSuccessMsg("");

    try {
      const res = await fetch(`/api/admin/clients/api-key/${client.id}`, {
        method: "DELETE"
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setApiKey("");
        setApiKeyCreatedAt(null);
        setIsKeyVisible(false);
        setSuccessMsg(t('admin.api_key.revoke_success') || "Clave de API revocada con éxito.");
        if (onUpdateClient) {
          onUpdateClient(null, null);
        }
      } else {
        setError(data.error || "Error al revocar la clave de API");
      }
    } catch (err) {
      setError("Error de conexión con el servidor");
    } finally {
      setRevoking(false);
    }
  };

  const hasActiveKey = Boolean(apiKeyCreatedAt || (apiKey && client.clientProfile?.apiKey === apiKey));

  return (
    <Modal title={t('admin.api_key.title') || "Gestionar Clave de API"} onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        {/* Client Info Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', paddingBottom: '1.25rem', borderBottom: '1px solid #f1f5f9' }}>
          <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: 'rgba(66, 98, 22, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <Key size={24} color="var(--corp-green)" />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h3 style={{ fontSize: '1.1rem', fontWeight: '800', color: 'var(--text-main)', margin: 0, textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
              {client.clientProfile?.razonSocial || client.name || client.email}
            </h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', margin: '0.2rem 0 0 0', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
              {client.email}
            </p>
          </div>
        </div>

        {/* Status Card */}
        <div style={{ 
          background: hasActiveKey ? 'rgba(34, 197, 94, 0.06)' : '#f8fafc', 
          border: hasActiveKey ? '1px solid rgba(34, 197, 94, 0.3)' : '1px solid var(--border)',
          borderRadius: '0.75rem', 
          padding: '1rem 1.25rem' 
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{
                display: 'inline-block',
                width: '10px',
                height: '10px',
                borderRadius: '50%',
                background: hasActiveKey ? '#16a34a' : '#94a3b8'
              }} />
              <strong style={{ fontSize: '0.9rem', color: hasActiveKey ? '#15803d' : 'var(--text-muted)' }}>
                {hasActiveKey 
                  ? (t('admin.api_key.status_active') || "Clave de API activa") 
                  : (t('admin.api_key.status_inactive') || "Sin clave de API")}
              </strong>
            </div>
            {apiKeyCreatedAt && (
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                {t('admin.api_key.created_at')} {new Date(apiKeyCreatedAt).toLocaleString(locale === 'en' ? 'en-US' : locale === 'it' ? 'it-IT' : locale === 'fr' ? 'fr-FR' : 'es-ES')}
              </span>
            )}
          </div>
          {!hasActiveKey && (
            <p style={{ margin: '0.5rem 0 0 0', fontSize: '0.825rem', color: 'var(--text-muted)', lineHeight: '1.4' }}>
              {t('admin.api_key.no_key_warning')}
            </p>
          )}
        </div>

        {/* Feedback messages */}
        {error && (
          <div style={{ color: '#ef4444', background: '#fef2f2', padding: '0.75rem 1rem', borderRadius: '0.5rem', fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: '0.5rem', border: '1px solid #fee2e2' }}>
            <AlertCircle size={18} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div style={{ color: '#15803d', background: '#f0fdf4', padding: '0.75rem 1rem', borderRadius: '0.5rem', fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: '0.5rem', border: '1px solid #bbf7d0' }}>
            <Check size={18} style={{ flexShrink: 0 }} />
            <span>{successMsg}</span>
          </div>
        )}

        {/* API Key Form */}
        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
              <label className="label" style={{ margin: 0, fontWeight: '700' }}>
                {t('admin.api_key.input_label') || "Clave de API (Generada o manual)"}
              </label>
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <div style={{ position: 'relative', flex: 1 }}>
                <input 
                  type={isKeyVisible ? "text" : "password"}
                  className="input-field" 
                  value={apiKey} 
                  onChange={(e) => {
                    setApiKey(e.target.value);
                    setError("");
                    setSuccessMsg("");
                  }} 
                  placeholder={t('admin.api_key.input_placeholder') || "Escribe una clave personalizada o genera una aleatoria..."}
                  style={{ 
                    margin: 0, 
                    fontFamily: 'monospace', 
                    fontSize: '0.9rem', 
                    paddingRight: '2.5rem',
                    fontWeight: '600'
                  }}
                />
                <button
                  type="button"
                  onClick={() => setIsKeyVisible(!isKeyVisible)}
                  style={{
                    position: 'absolute',
                    right: '0.75rem',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: 'var(--text-muted)',
                    padding: '0.25rem',
                    display: 'flex',
                    alignItems: 'center'
                  }}
                  title={isKeyVisible ? (t('admin.api_key.hide_key') || "Ocultar") : (t('admin.api_key.show_key') || "Mostrar")}
                >
                  {isKeyVisible ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>

              <button
                type="button"
                onClick={handleCopy}
                disabled={!apiKey}
                className="btn-secondary"
                style={{ 
                  display: 'inline-flex', 
                  alignItems: 'center', 
                  gap: '0.4rem', 
                  padding: '0.75rem 1rem', 
                  fontSize: '0.85rem',
                  whiteSpace: 'nowrap'
                }}
                title={t('admin.api_key.copy_btn')}
              >
                {copied ? <Check size={16} color="var(--corp-green)" /> : <Copy size={16} />}
                <span>{copied ? (t('admin.api_key.copied') || "¡Copiada!") : (t('admin.api_key.copy_btn') || "Copiar")}</span>
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
            <button
              type="button"
              onClick={handleGenerateRandom}
              className="btn-secondary"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                fontSize: '0.85rem',
                padding: '0.6rem 1rem',
                borderColor: 'var(--corp-green)',
                color: 'var(--corp-green)',
                fontWeight: '700',
                background: 'white'
              }}
            >
              <RefreshCw size={16} />
              {t('admin.api_key.generate_random_btn') || "Generar clave aleatoria"}
            </button>
          </div>

          {/* Collapsible Technical Details */}
          <div style={{ border: '1px solid #e2e8f0', borderRadius: '0.75rem', overflow: 'hidden' }}>
            <button
              type="button"
              onClick={() => setShowTechDetails(!showTechDetails)}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '0.75rem 1rem',
                background: '#f8fafc',
                border: 'none',
                cursor: 'pointer',
                fontSize: '0.85rem',
                fontWeight: '700',
                color: 'var(--text-main)',
                textAlign: 'left'
              }}
            >
              <span>{t('admin.api_key.tech_details_title') || "Información técnica para conectar los sensores"}</span>
              {showTechDetails ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>

            {showTechDetails && (
              <div style={{ padding: '1rem', background: 'white', display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.8rem', borderTop: '1px solid #e2e8f0' }}>
                <div>
                  <strong style={{ color: 'var(--text-muted)', display: 'block', marginBottom: '0.2rem' }}>
                    {t('admin.api_key.endpoint_label') || "Endpoint de ingesta:"}
                  </strong>
                  <div style={{ background: '#f8fafc', padding: '0.5rem 0.75rem', borderRadius: '0.35rem', fontFamily: 'monospace', border: '1px solid var(--border)' }}>
                    POST https://quicktrace.es/api/sensors/temperatures
                  </div>
                </div>

                <div>
                  <strong style={{ color: 'var(--text-muted)', display: 'block', marginBottom: '0.2rem' }}>
                    {t('admin.api_key.headers_label') || "Cabeceras requeridas:"}
                  </strong>
                  <pre style={{ background: '#0f172a', color: '#e2e8f0', padding: '0.75rem', borderRadius: '0.35rem', margin: 0, fontFamily: 'monospace', fontSize: '0.75rem' }}>
{`Content-Type: application/json
Authorization: Bearer ${apiKey || '<CLAVE_API>'}`}
                  </pre>
                </div>
              </div>
            )}
          </div>

          {/* Modal Actions */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', marginTop: '0.5rem', paddingTop: '1.25rem', borderTop: '1px solid #f1f5f9', flexWrap: 'wrap' }}>
            <div>
              {hasActiveKey && (
                <button
                  type="button"
                  onClick={handleRevoke}
                  disabled={revoking || loading}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    padding: '0.65rem 1rem',
                    background: '#fef2f2',
                    border: '1px solid #fee2e2',
                    color: '#ef4444',
                    borderRadius: '0.5rem',
                    cursor: 'pointer',
                    fontSize: '0.85rem',
                    fontWeight: '700'
                  }}
                >
                  {revoking ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                  <span>{t('admin.api_key.revoke_btn') || "Revocar / Eliminar clave"}</span>
                </button>
              )}
            </div>

            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <button
                type="button"
                className="btn-secondary"
                onClick={onClose}
                disabled={loading || revoking}
                style={{ padding: '0.65rem 1.25rem', fontSize: '0.85rem' }}
              >
                {t('common.close')}
              </button>
              <button
                type="submit"
                className="btn-primary"
                disabled={loading || revoking || !apiKey.trim()}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  padding: '0.65rem 1.5rem',
                  fontSize: '0.85rem'
                }}
              >
                {loading ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                <span>{t('admin.api_key.save_btn') || "Guardar clave"}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </Modal>
  );
}

// Complex Recipe Modals
function AddRecipeModal({ profile, onClose, onRefresh, recipeToEdit = null }) {
  const [loading, setLoading] = useState(false);
  const [recipeForm, setRecipeForm] = useState({
    name: recipeToEdit?.name || "", 
    ingredients: recipeToEdit?.ingredients.map(i => ({
      id: i.id,
      name: i.name,
      amount: i.amount,
      unit: i.unit,
      loteMandatory: i.loteMandatory || false,
      quantityMandatory: i.quantityMandatory || false,
      expandItem: i.expandItem || false,
      expandedText: i.expandedText || ""
    })) || [{ name: "", amount: "", unit: "", loteMandatory: false, quantityMandatory: false, expandItem: false, expandedText: "" }],
    expiryDays: recipeToEdit?.expiryDays || 0,
    expiryType: recipeToEdit?.expiryType || "EXPIRATION",
    elaborationInstructions: recipeToEdit?.elaborationInstructions || "",
    conservationInstructions: recipeToEdit?.conservationInstructions || "",
    energyValue: recipeToEdit?.energyValue || "",
    fats: recipeToEdit?.fats || "",
    saturatedFats: recipeToEdit?.saturatedFats || "",
    carbohydrates: recipeToEdit?.carbohydrates || "",
    sugars: recipeToEdit?.sugars || "",
    proteins: recipeToEdit?.proteins || "",
    salt: recipeToEdit?.salt || "",
    allergens: recipeToEdit?.allergens || []
  });

  const handleAddIngredient = () => {
    setRecipeForm({
      ...recipeForm,
      ingredients: [...recipeForm.ingredients, { name: "", amount: "", unit: "", loteMandatory: false, quantityMandatory: false, expandItem: false, expandedText: "" }]
    });
  };

  const handleRemoveIngredient = (index) => {
    if (recipeForm.ingredients.length === 1) return;
    const newIngs = [...recipeForm.ingredients];
    newIngs.splice(index, 1);
    setRecipeForm({ ...recipeForm, ingredients: newIngs });
  };

  const handleIngredientChange = (index, field, value) => {
    setRecipeForm(prev => {
      const newIngs = prev.ingredients.map((ing, i) => 
        i === index ? { ...ing, [field]: value } : ing
      );
      return { ...prev, ingredients: newIngs };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (recipeForm.ingredients.some(ing => !ing.name.trim())) {
      alert(t('admin.recipes.all_ingredients_required'));
      return;
    }

    setLoading(true);
    const url = recipeToEdit 
      ? `/api/admin/recipes/update/${recipeToEdit.id}` 
      : "/api/admin/recipes";
    const method = recipeToEdit ? "PATCH" : "POST";

    try {
      const res = await fetch(url, {
        method: method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...recipeForm, clientProfileId: profile.id })
      });
      const data = await res.json();
      if (data.success) {
        if (onRefresh) onRefresh();
        onClose();
      } else {
        alert(data.error);
      }
    } catch (error) {
       alert(t('admin.recipes.save_error'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal title={recipeToEdit ? t('admin.recipes.edit_title', { name: recipeToEdit.name }) : t('admin.recipes.add_title', { name: profile.razonSocial })} onClose={onClose}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        <div>
          <label className="label">{t('admin.recipes.name_label')}</label>
          <input type="text" className="input-field" value={recipeForm.name} onChange={(e) => setRecipeForm({...recipeForm, name: e.target.value})} placeholder="Pavo con arroz..." required />
        </div>
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <label className="label" style={{ margin: 0 }}>{t('admin.recipes.ingredients_label')}</label>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div style={{ maxHeight: '400px', overflowY: 'auto', paddingRight: '0.5rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {recipeForm.ingredients.map((ing, idx) => (
                <div key={idx} className="glass-card" style={{ padding: '1rem', background: '#f8fafc', border: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr auto', gap: '0.75rem', alignItems: 'end' }}>
                    <div>
                      <label style={{ fontSize: '0.7rem', fontWeight: '800', color: 'var(--text-muted)' }}>{t('admin.recipes.ingredient_name')}</label>
                      <input 
                        type="text" 
                        className="input-field" 
                        value={ing.name} 
                        onChange={(e) => handleIngredientChange(idx, 'name', e.target.value)}
                        placeholder="Ej. Pollo"
                        required
                        style={{ margin: 0, padding: '0.5rem' }}
                      />
                      
                      <div style={{ marginTop: '0.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontSize: '0.75rem', fontWeight: '600', color: 'var(--text-main)' }}>
                            <input 
                              type="checkbox" 
                              checked={ing.expandItem || false} 
                              onChange={(e) => handleIngredientChange(idx, 'expandItem', e.target.checked)} 
                              style={{ accentColor: 'var(--corp-green)' }} 
                            />
                            Desglosar este ingrediente
                          </label>
                          <button 
                            type="button" 
                            onClick={() => alert(t('admin.recipes.expand_info'))}
                            style={{ background: '#e2e8f0', border: 'none', color: '#475569', cursor: 'pointer', width: '16px', height: '16px', borderRadius: '50%', fontSize: '11px', fontWeight: 'bold', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}
                            title="Información"
                          >
                            ?
                          </button>
                        </div>
                        {ing.expandItem && (
                          <textarea 
                            className="input-field" 
                            value={ing.expandedText || ''} 
                            onChange={(e) => handleIngredientChange(idx, 'expandedText', e.target.value)} 
                            placeholder="Escribe el texto de la etiqueta aquí" 
                            rows={3}
                            style={{ marginTop: '0.5rem', fontSize: '0.8rem', padding: '0.5rem', resize: 'vertical', width: '100%', minHeight: '65px' }} 
                          />
                        )}
                      </div>
                    </div>
                    <div>
                      <label style={{ fontSize: '0.7rem', fontWeight: '800', color: 'var(--text-muted)' }}>CANT. DEFECTO</label>
                      <input 
                        type="text" 
                        className="input-field" 
                        value={ing.amount} 
                        onChange={(e) => handleIngredientChange(idx, 'amount', e.target.value)}
                        placeholder="100"
                        style={{ margin: 0, padding: '0.5rem' }}
                      />
                    </div>
                    <div>
                      <label style={{ fontSize: '0.7rem', fontWeight: '800', color: 'var(--text-muted)' }}>UNIDAD</label>
                      <input 
                        type="text" 
                        className="input-field" 
                        value={ing.unit} 
                        onChange={(e) => handleIngredientChange(idx, 'unit', e.target.value)}
                        placeholder="gr"
                        style={{ margin: 0, padding: '0.5rem' }}
                      />
                    </div>
                    <button 
                      type="button" 
                      onClick={() => handleRemoveIngredient(idx)}
                      style={{ background: '#fef2f2', border: '1px solid #fee2e2', color: '#ef4444', padding: '0.5rem', borderRadius: '0.5rem', cursor: 'pointer', height: '38px' }}
                      disabled={recipeForm.ingredients.length === 1}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>

                  <div style={{ display: 'flex', gap: '1.5rem', borderTop: '1px dashed #e2e8f0', paddingTop: '0.5rem' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                      <input 
                        type="checkbox" 
                        checked={ing.loteMandatory} 
                        onChange={(e) => handleIngredientChange(idx, 'loteMandatory', e.target.checked)} 
                        style={{ width: '16px', height: '16px', accentColor: 'var(--corp-green)' }}
                      />
                      <span style={{ fontSize: '0.8rem', fontWeight: '600' }}>{t('admin.recipes.lote_mandatory')}</span>
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                      <input 
                        type="checkbox" 
                        checked={ing.quantityMandatory} 
                        onChange={(e) => handleIngredientChange(idx, 'quantityMandatory', e.target.checked)} 
                        style={{ width: '16px', height: '16px', accentColor: 'var(--corp-green)' }}
                      />
                      <span style={{ fontSize: '0.8rem', fontWeight: '600' }}>{t('admin.recipes.quantity_mandatory')}</span>
                    </label>
                  </div>
                </div>
              ))}
            </div>

            <button 
              type="button" 
              onClick={handleAddIngredient}
              className="btn-secondary"
              style={{ alignSelf: 'center', padding: '0.5rem 1.25rem', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.5rem' }}
            >
              <Plus size={14} /> {t('admin.recipes.add_another')}
            </button>
          </div>
        </div>

        {(() => {
          const planLimit = profile.plan?.recipesLimit !== undefined 
            ? profile.plan.recipesLimit 
            : (profile.accountType === 'demo' ? 3 : profile.recetasContratadas);
          const isOverLimit = planLimit !== null && profile._count.recipes >= planLimit;
          const displayLimit = planLimit === null ? '∞' : planLimit;
          return (
            <>
              <div style={{ 
                padding: '0.75rem', 
                background: isOverLimit && !recipeToEdit ? 'rgba(239, 68, 68, 0.1)' : 'rgba(59, 130, 246, 0.05)', 
                borderRadius: '0.5rem', fontSize: '0.8rem', color: isOverLimit && !recipeToEdit ? '#ef4444' : 'var(--text-muted)' 
              }}>
                {recipeToEdit ? t('admin.recipes.editing_existing') : t('admin.recipes.quota_usage', { used: profile._count.recipes, limit: displayLimit })}
              </div>

              <button 
                type="submit" 
                className="btn-primary" 
                disabled={loading || (isOverLimit && !recipeToEdit)}
              >
                {loading ? t('common.loading') : recipeToEdit ? t('admin.recipes.update_btn') : t('admin.recipes.create_btn')}
              </button>
            </>
          );
        })()}
      </form>
    </Modal>
  );
}

function ManageRecipesModal({ profile, onClose, onRefresh }) {
  const [recipes, setRecipes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editRecipe, setEditRecipe] = useState(null);

  const fetchRecipes = async () => {
    try {
      const res = await fetch(`/api/admin/recipes?clientId=${profile.id}`);
      const data = await res.json();
      setRecipes(data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchRecipes(); }, []);

  const handleDelete = async (id) => {
    if (!confirm(t('common.confirm_delete'))) return;
    try {
      await fetch(`/api/admin/recipes/delete/${id}`, { method: 'DELETE' });
      if (onRefresh) onRefresh();
      fetchRecipes();
    } catch (e) { alert(t('common.error_generic')); }
  };

  if (editRecipe) {
    return (
      <AddRecipeModal 
        profile={profile} 
        recipeToEdit={editRecipe} 
        onClose={() => { setEditRecipe(null); fetchRecipes(); }} 
      />
    );
  }

  return (
    <Modal title={t('admin.recipes.manage_title', { name: profile.razonSocial })} onClose={onClose}>
      {loading ? (
        <div style={{ textAlign: 'center', padding: '2rem' }}><Loader2 className="animate-spin" /></div>
      ) : recipes.length === 0 ? (
        <p style={{ textAlign: 'center', color: 'var(--text-muted)' }}>{t('common.no_data')}</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {recipes.map(recipe => (
            <div key={recipe.id} className="glass-card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
              <div>
                <div style={{ fontWeight: '800', color: 'var(--text-main)' }}>{recipe.name}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{recipe.ingredients.length} {t('common.ingredients' || 'Ingredientes')}</div>
              </div>
              <div style={{ display: 'flex', gap: '0.75rem' }}>
                <button 
                   onClick={() => setEditRecipe(recipe)}
                   style={{ background: 'white', border: '1px solid #e2e8f0', color: 'var(--corp-green)', padding: '0.5rem', borderRadius: '0.5rem', cursor: 'pointer', boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}
                >
                   <Edit size={16} />
                </button>
                <button 
                   onClick={() => handleDelete(recipe.id)}
                   style={{ background: '#fef2f2', border: '1px solid #fee2e2', color: '#ef4444', padding: '0.5rem', borderRadius: '0.5rem', cursor: 'pointer' }}
                >
                   <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}

function ManageCleaningZonesModal({ profile, onClose }) {
  const { t } = useI18n();
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [zones, setZones] = useState([]);
  const [newZoneName, setNewZoneName] = useState("");
  const [newZoneSections, setNewZoneSections] = useState([]);
  const [newZoneSectionInput, setNewZoneSectionInput] = useState("");
  const [editingZone, setEditingZone] = useState(null); // { id, name, sections: [], sectionInput: "" }

  const fetchZones = async () => {
    try {
      const res = await fetch(`/api/admin/cleaning-zones?clientId=${profile.id}`);
      const data = await res.json();
      if (!data.error) setZones(data);
    } catch (error) {
      console.error("Error fetching zones:", error);
    } finally {
      setInitialLoading(false);
    }
  };

  useEffect(() => {
    fetchZones();
  }, [profile.id]);

  const handleAddNewSection = (e) => {
    e?.preventDefault?.();
    const val = newZoneSectionInput.trim();
    if (val && !newZoneSections.includes(val)) {
      setNewZoneSections([...newZoneSections, val]);
      setNewZoneSectionInput("");
    }
  };

  const handleRemoveNewSection = (sec) => {
    setNewZoneSections(newZoneSections.filter(s => s !== sec));
  };

  const handleAddEditSection = (e) => {
    e?.preventDefault?.();
    if (!editingZone) return;
    const val = (editingZone.sectionInput || "").trim();
    const currentSections = editingZone.sections || [];
    if (val && !currentSections.includes(val)) {
      setEditingZone({
        ...editingZone,
        sections: [...currentSections, val],
        sectionInput: ""
      });
    }
  };

  const handleRemoveEditSection = (sec) => {
    if (!editingZone) return;
    setEditingZone({
      ...editingZone,
      sections: (editingZone.sections || []).filter(s => s !== sec)
    });
  };

  const handleAddZone = async (e) => {
    e.preventDefault();
    if (!newZoneName.trim()) return;
    setLoading(true);
    try {
      const res = await fetch("/api/admin/cleaning-zones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId: profile.id,
          name: newZoneName.trim(),
          sections: newZoneSections
        })
      });
      const data = await res.json();
      if (data.success) {
        setNewZoneName("");
        setNewZoneSections([]);
        setNewZoneSectionInput("");
        fetchZones();
      } else {
        alert(data.error || "Error al añadir zona");
      }
    } catch (error) {
      alert("Error de conexión");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateZone = async (e) => {
    e.preventDefault();
    if (!editingZone || !editingZone.name.trim()) return;
    setLoading(true);
    try {
      const res = await fetch("/api/admin/cleaning-zones", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingZone.id,
          name: editingZone.name.trim(),
          sections: editingZone.sections || []
        })
      });
      const data = await res.json();
      if (data.success) {
        setEditingZone(null);
        fetchZones();
      } else {
        alert(data.error || "Error al actualizar zona");
      }
    } catch (error) {
      alert("Error de conexión");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteZone = async (id) => {
    if (!confirm(t('common.confirm_delete'))) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/cleaning-zones?id=${id}`, { method: "DELETE" });
      const data = await res.json();
      if (data.success) {
        fetchZones();
      } else {
        alert(data.error || "Error al eliminar zona");
      }
    } catch (error) {
      alert("Error de conexión");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal title={t('admin.cleaning.manage_title', { name: profile.razonSocial })} onClose={onClose}>
      {initialLoading ? (
        <div style={{ textAlign: 'center', padding: '2rem' }}><Loader2 className="animate-spin" color="var(--corp-green)" size={32} /></div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          {/* Formulario Añadir */}
          <form onSubmit={handleAddZone} style={{ display: 'flex', flexDirection: 'column', gap: '1rem', padding: '1.5rem', background: '#f8fafc', borderRadius: '1rem', border: '1px solid var(--border)' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '700', marginBottom: '0.5rem' }}>{t('modals.new_zone')}</label>
              <div style={{ display: 'flex', gap: '0.75rem' }}>
                <input 
                  type="text" 
                  className="input-field" 
                  placeholder={t('admin.cleaning.placeholder')} 
                  value={newZoneName}
                  onChange={(e) => setNewZoneName(e.target.value)}
                  disabled={loading}
                  style={{ margin: 0, flex: 1 }}
                  required
                />
                <button type="submit" className="btn-primary" disabled={loading || !newZoneName.trim()} style={{ whiteSpace: 'nowrap', padding: '0 1.5rem' }}>
                  {t('admin.cleaning.new_zone')}
                </button>
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '700', marginBottom: '0.25rem' }}>
                {t('cleaning.sections_label')}
              </label>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>
                {t('cleaning.zone_sections_hint')}
              </p>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <input 
                  type="text"
                  className="input-field"
                  placeholder={t('cleaning.sections_placeholder')}
                  value={newZoneSectionInput}
                  onChange={(e) => setNewZoneSectionInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddNewSection();
                    }
                  }}
                  disabled={loading}
                  style={{ flex: 1, margin: 0 }}
                />
                <button 
                  type="button" 
                  onClick={handleAddNewSection} 
                  className="btn-secondary" 
                  disabled={loading}
                  style={{ padding: '0.6rem 1rem', display: 'flex', alignItems: 'center', gap: '0.25rem', whiteSpace: 'nowrap' }}
                >
                  <Plus size={16} /> {t('cleaning.add_section_btn')}
                </button>
              </div>

              {newZoneSections.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginTop: '0.75rem' }}>
                  {newZoneSections.map((sec, idx) => (
                    <span 
                      key={idx}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        background: 'white',
                        border: '1px solid var(--border)',
                        padding: '0.25rem 0.6rem',
                        borderRadius: '1rem',
                        fontSize: '0.8rem',
                        fontWeight: '600',
                        color: 'var(--text-main)'
                      }}
                    >
                      {sec}
                      <button 
                        type="button" 
                        onClick={() => handleRemoveNewSection(sec)}
                        style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center' }}
                      >
                        <X size={14} />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </form>

          {/* Listado de Zonas */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <h4 style={{ fontSize: '0.9rem', fontWeight: '800', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{t('admin.cleaning.current_zones', { count: zones.length })}</h4>
            {zones.length === 0 ? (
              <p style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)', background: '#f8fafc', borderRadius: '0.75rem', border: '1px dashed var(--border)' }}>{t('common.no_data')}</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {zones.map(zone => (
                  <div key={zone.id} className="glass-card" style={{ padding: '1.25rem', background: 'white', border: '1px solid var(--border)' }}>
                    {editingZone?.id === zone.id ? (
                      <form onSubmit={handleUpdateZone} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', width: '100%' }}>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <input 
                            type="text" 
                            className="input-field" 
                            value={editingZone.name}
                            onChange={(e) => setEditingZone({ ...editingZone, name: e.target.value })}
                            autoFocus
                            required
                            style={{ margin: 0, flex: 1 }}
                          />
                          <button type="submit" className="btn-primary" disabled={loading} style={{ padding: '0 1rem' }}><Save size={16} /></button>
                          <button type="button" className="btn-secondary" onClick={() => setEditingZone(null)} style={{ padding: '0 1rem' }}><ArrowLeft size={16} /></button>
                        </div>

                        <div>
                          <div style={{ fontSize: '0.75rem', fontWeight: '700', color: 'var(--text-muted)', marginBottom: '0.35rem' }}>
                            {t('cleaning.sections_label')}
                          </div>
                          <div style={{ display: 'flex', gap: '0.5rem' }}>
                            <input 
                              type="text"
                              className="input-field"
                              placeholder={t('cleaning.sections_placeholder')}
                              value={editingZone.sectionInput || ""}
                              onChange={(e) => setEditingZone({ ...editingZone, sectionInput: e.target.value })}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleAddEditSection();
                                }
                              }}
                              style={{ flex: 1, margin: 0, fontSize: '0.85rem', padding: '0.5rem 0.75rem' }}
                            />
                            <button 
                              type="button" 
                              onClick={handleAddEditSection} 
                              className="btn-secondary" 
                              style={{ padding: '0.5rem 0.75rem', display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.8rem', whiteSpace: 'nowrap' }}
                            >
                              <Plus size={14} /> {t('cleaning.add_section_btn')}
                            </button>
                          </div>

                          {(editingZone.sections || []).length > 0 ? (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', marginTop: '0.5rem' }}>
                              {(editingZone.sections || []).map((sec, idx) => (
                                <span 
                                  key={idx}
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '0.35rem',
                                    background: '#f8fafc',
                                    border: '1px solid var(--border)',
                                    padding: '0.2rem 0.5rem',
                                    borderRadius: '1rem',
                                    fontSize: '0.8rem',
                                    fontWeight: '600'
                                  }}
                                >
                                  {sec}
                                  <button 
                                    type="button" 
                                    onClick={() => handleRemoveEditSection(sec)}
                                    style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center' }}
                                  >
                                    <X size={14} />
                                  </button>
                                </span>
                              ))}
                            </div>
                          ) : (
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.4rem', fontStyle: 'italic' }}>
                              {t('cleaning.no_sections')}
                            </div>
                          )}
                        </div>
                      </form>
                    ) : (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', flex: 1 }}>
                          <span style={{ fontWeight: '700', color: 'var(--text-main)', fontSize: '1rem' }}>{zone.name}</span>
                          {Array.isArray(zone.sections) && zone.sections.length > 0 ? (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem' }}>
                              {zone.sections.map((sec, idx) => (
                                <span 
                                  key={idx}
                                  style={{
                                    padding: '0.15rem 0.5rem',
                                    background: '#f1f5f9',
                                    color: '#475569',
                                    borderRadius: '0.4rem',
                                    fontSize: '0.75rem',
                                    fontWeight: '500'
                                  }}
                                >
                                  {sec}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
                              {t('cleaning.no_sections')}
                            </span>
                          )}
                        </div>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <button 
                            onClick={() => setEditingZone({ id: zone.id, name: zone.name, sections: Array.isArray(zone.sections) ? [...zone.sections] : [], sectionInput: "" })}
                            disabled={loading}
                            style={{ background: 'white', border: '1px solid #e2e8f0', color: 'var(--corp-green)', padding: '0.5rem', borderRadius: '0.5rem', cursor: 'pointer' }}
                          >
                            <Edit size={16} />
                          </button>
                          <button 
                            onClick={() => handleDeleteZone(zone.id)}
                            disabled={loading}
                            style={{ background: '#fef2f2', border: '1px solid #fee2e2', color: '#ef4444', padding: '0.5rem', borderRadius: '0.5rem', cursor: 'pointer' }}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
function ManageChambersModal({ profile, onClose }) {
  const { t } = useI18n();
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [chambers, setChambers] = useState([]);
  const [newChamberName, setNewChamberName] = useState("");
  const [editingChamber, setEditingChamber] = useState(null);

  const fetchChambers = async () => {
    try {
      const res = await fetch(`/api/admin/chambers?clientId=${profile.id}`);
      const data = await res.json();
      if (!data.error) setChambers(data);
    } catch (error) {
      console.error("Error fetching chambers:", error);
    } finally {
      setInitialLoading(false);
    }
  };

  useEffect(() => {
    fetchChambers();
  }, [profile.id]);

  const handleAddChamber = async (e) => {
    e.preventDefault();
    if (!newChamberName.trim()) return;
    setLoading(true);
    try {
      const res = await fetch("/api/admin/chambers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientId: profile.id, name: newChamberName.trim() })
      });
      const data = await res.json();
      if (data.success) {
        setNewChamberName("");
        fetchChambers();
      } else {
        alert(data.error || "Error al añadir cámara");
      }
    } catch (error) {
      alert("Error de conexión");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateChamber = async (e) => {
    e.preventDefault();
    if (!editingChamber || !editingChamber.name.trim()) return;
    setLoading(true);
    try {
      const res = await fetch("/api/admin/chambers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: editingChamber.id, name: editingChamber.name.trim() })
      });
      const data = await res.json();
      if (data.success) {
        setEditingChamber(null);
        fetchChambers();
      } else {
        alert(data.error || "Error al actualizar cámara");
      }
    } catch (error) {
      alert("Error de conexión");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteChamber = async (id) => {
    if (!confirm(t('common.confirm_delete'))) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/chambers?id=${id}`, { method: "DELETE" });
      const data = await res.json();
      if (data.success) {
        fetchChambers();
      } else {
        alert(data.error || t('common.error_generic'));
      }
    } catch (error) {
      alert(t('auth.error_generic'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal title={t('admin.chambers.manage_title', { name: profile.razonSocial })} onClose={onClose}>
      {initialLoading ? (
        <div style={{ textAlign: 'center', padding: '2rem' }}><Loader2 className="animate-spin" color="var(--corp-green)" size={32} /></div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          <form onSubmit={handleAddChamber} style={{ display: 'flex', gap: '0.75rem', padding: '1.5rem', background: '#f8fafc', borderRadius: '1rem', border: '1px solid var(--border)' }}>
            <input 
              type="text" 
              className="input-field" 
              placeholder={t('admin.chambers.placeholder')} 
              value={newChamberName}
              onChange={(e) => setNewChamberName(e.target.value)}
              disabled={loading}
              style={{ margin: 0 }}
            />
            <button type="submit" className="btn-primary" disabled={loading || !newChamberName.trim()} style={{ whiteSpace: 'nowrap', padding: '0 1.5rem' }}>
              {t('admin.chambers.new_chamber')}
            </button>
          </form>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <h4 style={{ fontSize: '0.9rem', fontWeight: '800', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{t('admin.chambers.current_chambers', { count: chambers.length })}</h4>
            {chambers.length === 0 ? (
              <p style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)', background: '#f8fafc', borderRadius: '0.75rem', border: '1px dashed var(--border)' }}>{t('common.no_data')}</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {chambers.map(chamber => (
                  <div key={chamber.id} className="glass-card" style={{ padding: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'white', border: '1px solid var(--border)' }}>
                    {editingChamber?.id === chamber.id ? (
                      <form onSubmit={handleUpdateChamber} style={{ display: 'flex', gap: '0.5rem', width: '100%' }}>
                        <input 
                          type="text" 
                          className="input-field" 
                          value={editingChamber.name}
                          onChange={(e) => setEditingChamber({ ...editingChamber, name: e.target.value })}
                          autoFocus
                          style={{ margin: 0, padding: '0.5rem' }}
                        />
                        <button type="submit" className="btn-primary" style={{ padding: '0 1rem' }}><Save size={16} /></button>
                        <button type="button" className="btn-secondary" onClick={() => setEditingChamber(null)} style={{ padding: '0 1rem' }}><ArrowLeft size={16} /></button>
                      </form>
                    ) : (
                      <>
                        <span style={{ fontWeight: '700', color: 'var(--text-main)' }}>{chamber.name}</span>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <button 
                            onClick={() => setEditingChamber({ id: chamber.id, name: chamber.name })}
                            disabled={loading}
                            style={{ background: 'white', border: '1px solid #e2e8f0', color: 'var(--corp-green)', padding: '0.5rem', borderRadius: '0.5rem', cursor: 'pointer' }}
                          >
                            <Edit size={16} />
                          </button>
                          <button 
                            onClick={() => handleDeleteChamber(chamber.id)}
                            disabled={loading}
                            style={{ background: '#fef2f2', border: '1px solid #fee2e2', color: '#ef4444', padding: '0.5rem', borderRadius: '0.5rem', cursor: 'pointer' }}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}

function AdminTermsTab({ onUpdateSuccess }) {
  const { t } = useI18n();
  const [loading, setLoading] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const handleForceUpdate = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/terms/update-all', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        onUpdateSuccess();
        alert(t('admin.terms.force_success'));
        setShowConfirm(false);
      } else {
        alert(data.error);
      }
    } catch (e) {
      alert(t('common.error_generic'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="glass-card" style={{ padding: '2.5rem', background: 'white' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '2.5rem' }}>
        <FileText size={24} color="var(--corp-green)" />
        <h2 style={{ fontSize: '1.25rem', fontWeight: '800' }}>{t('admin.terms.force_title')}</h2>
      </div>

      <div style={{ background: '#f8fafc', padding: '2rem', borderRadius: '1rem', border: '1px solid #e2e8f0', marginBottom: '2rem' }}>
        <h3 style={{ fontSize: '1.1rem', fontWeight: '700', color: 'var(--text-main)', marginBottom: '1rem' }}>
          {t('admin.terms.force_subtitle')}
        </h3>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', lineHeight: '1.6', marginBottom: '1.5rem', maxWidth: '800px' }}>
          {t('admin.terms.force_desc')}
        </p>
        
        {!showConfirm ? (
          <button 
            onClick={() => setShowConfirm(true)}
            className="btn-primary" 
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#ea580c' }}
          >
            <AlertCircle size={18} /> {t('admin.terms.force_btn')}
          </button>
        ) : (
          <div style={{ background: '#fff7ed', padding: '1.5rem', borderRadius: '0.75rem', border: '1px solid #fdba74', animation: 'fadeIn 0.3s ease' }}>
            <h4 style={{ color: '#c2410c', fontWeight: '800', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <AlertCircle size={18} /> {t('admin.terms.force_confirm_title')}
            </h4>
            <p style={{ color: '#9a3412', fontSize: '0.9rem', marginBottom: '1.5rem', maxWidth: '800px' }}>
              {t('admin.terms.force_confirm_desc')}
            </p>
            <div style={{ display: 'flex', gap: '1rem' }}>
              <button 
                onClick={() => setShowConfirm(false)}
                className="btn-secondary" 
                style={{ background: 'white', color: '#64748b' }}
                disabled={loading}
              >
                {t('common.cancel')}
              </button>
              <button 
                onClick={handleForceUpdate}
                className="btn-primary" 
                style={{ background: '#ea580c' }}
                disabled={loading}
              >
                {loading ? t('admin.terms.force_processing') : t('admin.terms.force_btn_confirm')}
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}



function AffiliatesTab({ affiliates, loading, onViewDetails, onSettle }) {
  const { t } = useI18n();
  return (
    <section className="glass-card" style={{ padding: '2.5rem', background: 'white' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '2.5rem' }}>
        <Globe size={24} color="var(--corp-green)" />
        <h2 style={{ fontSize: '1.25rem', fontWeight: '800' }}>{t('admin.affiliates.title')}</h2>
      </div>

      {loading ? (
        <div style={{ padding: '5rem', textAlign: 'center' }}><Loader2 className="animate-spin" size={32} color="var(--corp-green)" /></div>
      ) : affiliates.length === 0 ? (
        <p style={{ textAlign: 'center', padding: '4rem', color: 'var(--text-muted)' }}>{t('affiliate.no_referrals_desc')}</p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ textAlign: 'left', borderBottom: '2px solid #f1f5f9' }}>
                <th style={{ padding: '1rem', color: 'var(--text-muted)', fontSize: '0.75rem', textTransform: 'uppercase' }}>{t('admin.affiliates.col_email')}</th>
                <th style={{ padding: '1rem', color: 'var(--text-muted)', fontSize: '0.75rem', textTransform: 'uppercase' }}>{t('admin.affiliates.col_link')}</th>
                <th style={{ padding: '1rem', color: 'var(--text-muted)', fontSize: '0.75rem', textTransform: 'uppercase', textAlign: 'center' }}>{t('admin.affiliates.col_referrals')}</th>
                <th style={{ padding: '1rem', color: 'var(--text-muted)', fontSize: '0.75rem', textTransform: 'uppercase', textAlign: 'right' }}>{t('admin.affiliates.col_balance')}</th>
                <th style={{ padding: '1rem', color: 'var(--text-muted)', fontSize: '0.75rem', textTransform: 'uppercase', textAlign: 'right' }}>{t('dashboard.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {affiliates.map((aff) => (
                <tr key={aff.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '1.25rem 1rem' }}>
                    <div style={{ fontWeight: '700', color: '#1e293b' }}>{aff.clientProfile?.razonSocial || t('admin.list.no_razon_social')}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{aff.email}</div>
                  </td>
                  <td style={{ padding: '1.25rem 1rem' }}>
                    <code style={{ background: '#f1f5f9', padding: '0.2rem 0.5rem', borderRadius: '0.25rem', fontSize: '0.85rem' }}>
                      {aff.clientProfile?.referralCode}
                    </code>
                  </td>
                  <td style={{ padding: '1.25rem 1rem', textAlign: 'center' }}>
                    <span style={{ 
                      background: 'rgba(59, 130, 246, 0.1)', 
                      color: '#2563eb', 
                      padding: '0.3rem 0.6rem', 
                      borderRadius: '0.5rem', 
                      fontWeight: '800', 
                      fontSize: '0.85rem' 
                    }}>
                      {aff.referralCount || 0}
                    </span>
                  </td>
                  <td style={{ padding: '1.25rem 1rem', textAlign: 'right', fontWeight: '700', color: aff.pendingCommission > 0 ? 'var(--corp-green)' : 'var(--text-muted)' }}>
                    {aff.pendingCommission.toFixed(2)} €
                  </td>
                  <td style={{ padding: '1.25rem 1rem', textAlign: 'right' }}>
                    <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                      <button 
                        onClick={() => onSettle({ id: aff.id, email: aff.email, pending: aff.pendingCommission })}
                        disabled={aff.pendingCommission <= 0}
                        className="btn-primary"
                        style={{ padding: '0.5rem 1rem', fontSize: '0.75rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem', opacity: aff.pendingCommission <= 0 ? 0.5 : 1 }}
                      >
                        {t('admin.affiliates.register_settlement')}
                      </button>
                      <button 
                        onClick={() => onViewDetails(aff.id)}
                        className="btn-secondary"
                        style={{ padding: '0.5rem 1rem', fontSize: '0.75rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem', background: 'white' }}
                      >
                        <Search size={14} /> {t('admin.affiliates.details')}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function AffiliateDetailsModal({ details, loading, onClose }) {
  const { t } = useI18n();
  return (
    <Modal title={t('admin.affiliates.details')} onClose={onClose} width="950px">
      {loading || !details ? (
        <div style={{ padding: '5rem', textAlign: 'center' }}><Loader2 className="animate-spin" size={32} color="var(--corp-green)" /></div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem' }}>
            <div className="glass-card" style={{ padding: '1.5rem', background: '#f1f5f9' }}>
              <h4 style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '0.5rem', fontWeight: '800' }}>{t('admin.affiliates.col_total')}</h4>
              <div style={{ fontSize: '1.25rem', fontWeight: '900', color: 'var(--text-main)' }}>{details.totalGenerated.toFixed(2)} €</div>
            </div>
            <div className="glass-card" style={{ padding: '1.5rem', background: '#fef2f2' }}>
              <h4 style={{ fontSize: '0.7rem', color: '#991b1b', textTransform: 'uppercase', marginBottom: '0.5rem', fontWeight: '800' }}>{t('admin.affiliates.settled_total')}</h4>
              <div style={{ fontSize: '1.25rem', fontWeight: '900', color: '#dc2626' }}>{details.totalSettled.toFixed(2)} €</div>
            </div>
            <div className="glass-card" style={{ padding: '1.5rem', background: 'rgba(66, 98, 22, 0.05)', border: '1px solid var(--corp-green)' }}>
              <h4 style={{ fontSize: '0.7rem', color: 'var(--corp-green)', textTransform: 'uppercase', marginBottom: '0.5rem', fontWeight: '800' }}>{t('admin.affiliates.col_balance')}</h4>
              <div style={{ fontSize: '1.5rem', fontWeight: '900', color: 'var(--corp-green)' }}>{details.pendingCommission.toFixed(2)} €</div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
            {/* Referrals List */}
            <div>
              <h3 style={{ fontSize: '1rem', fontWeight: '800', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Users size={18} /> {t('admin.affiliates.referrals', { count: details.referrals.length })}
              </h3>
              {details.referrals.length === 0 ? (
                <p style={{ padding: '1.5rem', background: '#f8fafc', borderRadius: '0.75rem', textAlign: 'center', fontSize: '0.85rem', color: 'var(--text-muted)' }}>{t('admin.affiliates.no_referrals')}</p>
              ) : (
                <div style={{ maxHeight: '400px', overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: '0.75rem' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                    <thead style={{ position: 'sticky', top: 0, background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                      <tr>
                        <th style={{ padding: '0.75rem', textAlign: 'left' }}>{t('admin.create.clients')}</th>
                        <th style={{ padding: '0.75rem', textAlign: 'right' }}>{t('affiliate.commission_column')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {details.referrals.map(ref => (
                        <tr key={ref.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '0.75rem' }}>
                            <div style={{ fontWeight: '700' }}>{ref.razonSocial}</div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{ref.email}</div>
                          </td>
                          <td style={{ padding: '0.75rem', textAlign: 'right', fontWeight: '700' }}>{ref.commission.toFixed(2)}€</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Settlements History */}
            <div>
              <h3 style={{ fontSize: '1rem', fontWeight: '800', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <RefreshCw size={18} /> {t('admin.affiliates.payment_history', { count: details.settlements.length })}
              </h3>
              {details.settlements.length === 0 ? (
                <p style={{ padding: '1.5rem', background: '#f8fafc', borderRadius: '0.75rem', textAlign: 'center', fontSize: '0.85rem', color: 'var(--text-muted)' }}>{t('admin.affiliates.no_settlements')}</p>
              ) : (
                <div style={{ maxHeight: '400px', overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: '0.75rem' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                    <thead style={{ position: 'sticky', top: 0, background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                      <tr>
                        <th style={{ padding: '0.75rem', textAlign: 'left' }}>{t('common.date')}</th>
                        <th style={{ padding: '0.75rem', textAlign: 'right' }}>{t('common.amount')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {details.settlements.map(s => (
                        <tr key={s.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '0.75rem' }}>
                            <div style={{ fontWeight: '600' }}>{new Date(s.date).toLocaleDateString()}</div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{s.notes || t('affiliate.settlements_header')}</div>
                          </td>
                          <td style={{ padding: '0.75rem', textAlign: 'right', fontWeight: '700', color: '#dc2626' }}>-{s.amount.toFixed(2)}€</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}

function SettleCommissionsModal({ affiliate, onClose, onSuccess }) {
  const { t } = useI18n();
  const [amount, setAmount] = useState(affiliate.pending);
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!showConfirm) {
      setShowConfirm(true);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/admin/affiliates/settle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: affiliate.id,
          amount: parseFloat(amount),
          notes
        })
      });
      const data = await res.json();
      if (data.success) {
        onSuccess();
      } else {
        alert(data.error);
        setShowConfirm(false);
      }
    } catch (e) {
      alert(t('common.error_generic'));
      setShowConfirm(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal title={t('admin.affiliates.settle_title', { email: affiliate.email })} onClose={onClose}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        <div style={{ background: 'rgba(66, 98, 22, 0.05)', padding: '1.25rem', borderRadius: '0.75rem', border: '1px solid var(--corp-green)', textAlign: 'center' }}>
          <h4 style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '0.25rem' }}>{t('admin.affiliates.pending_commissions')}</h4>
          <div style={{ fontSize: '1.75rem', fontWeight: '900', color: 'var(--corp-green)' }}>{affiliate.pending.toFixed(2)} €</div>
        </div>

        <div>
          <label className="label">{t('admin.affiliates.amount_to_settle')}</label>
          <input 
            type="number" 
            step="0.01" 
            max={affiliate.pending} 
            min="0.01"
            className="input-field" 
            value={amount} 
            onChange={(e) => setAmount(e.target.value)} 
            required
            style={{ fontSize: '1.25rem', fontWeight: '700', textAlign: 'center' }}
          />
          {parseFloat(amount) > parseFloat(affiliate.pending) && (
            <div style={{ color: '#dc2626', fontSize: '0.8rem', marginTop: '0.5rem', fontWeight: '600' }}>
              {t('admin.affiliates.limit_error')}
            </div>
          )}
        </div>

        <div>
           <label className="label">{t('admin.affiliates.notes_label')}</label>
           <textarea 
             className="input-field" 
             value={notes} 
             onChange={(e) => setNotes(e.target.value)}
             placeholder={t('affiliate.settlements_header')}
             style={{ minHeight: '80px', paddingTop: '0.75rem' }}
           />
        </div>

        {showConfirm && (
          <div style={{ background: '#fff7ed', padding: '1rem', borderRadius: '0.5rem', border: '1px solid #fdba74', animation: 'fadeIn 0.2s ease' }}>
            <p style={{ color: '#9a3412', fontSize: '0.9rem', fontWeight: '700', marginBottom: '0.5rem' }}>
              {t('admin.affiliates.confirm_settlement', { amount: parseFloat(amount).toFixed(2) })}
            </p>
            <p style={{ color: '#9a3412', fontSize: '0.8rem' }}>{t('admin.affiliates.confirm_settlement_desc')}</p>
          </div>
        )}

        <div style={{ display: 'flex', gap: '1rem' }}>
          <button type="button" onClick={onClose} className="btn-secondary" style={{ flex: 1 }}>{t('common.cancel')}</button>
          <button 
            type="submit" 
            className="btn-primary" 
            disabled={loading || amount <= 0 || parseFloat(amount) > parseFloat(affiliate.pending)}
            style={{ flex: 2, background: showConfirm ? '#ea580c' : 'var(--corp-green)' }}
          >
            {loading ? t('common.loading') : showConfirm ? t('admin.affiliates.settle_btn_confirm') : t('admin.affiliates.settle_btn_now')}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function SidebarBtn({ icon, label, active, onClick }) {
  return (
    <button 
      onClick={onClick}
      style={{
        display: 'flex', alignItems: 'center', gap: '0.75rem', width: '100%',
        padding: '0.875rem 1rem', border: 'none', background: active ? 'var(--corp-green)' : 'transparent',
        color: active ? 'white' : 'var(--text-main)', borderRadius: '0.5rem',
        cursor: 'pointer', transition: 'background 0.2s, color 0.2s', fontWeight: active ? '700' : '600',
        textAlign: 'left', fontSize: '0.9rem'
      }}
      onMouseEnter={(e) => { if (!active) { e.currentTarget.style.background = '#f1f5f9'; e.currentTarget.style.color = 'var(--corp-green)'; } }}
      onMouseLeave={(e) => { if (!active) { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-main)'; } }}
    >
      <div style={{ opacity: active ? 1 : 0.7 }}>{icon}</div>
      <span style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>{label}</span>
    </button>
  );
}

function CouponsTab({ plans }) {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);

  const fetchCoupons = async () => {
    try {
      const res = await fetch("/api/admin/coupons");
      const data = await res.json();
      if (data.success) setCoupons(data.coupons);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchCoupons(); }, []);

  const toggleCouponStatus = async (id, currentStatus) => {
    if (!confirm(`¿Seguro que quieres ${currentStatus ? 'desactivar' : 'activar'} este cupón en Stripe?`)) return;
    try {
      const res = await fetch("/api/admin/coupons", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, active: !currentStatus })
      });
      const data = await res.json();
      if (data.success) fetchCoupons();
      else alert(data.error);
    } catch (e) { alert("Error de conexión"); }
  };

  return (
    <section className="glass-card" style={{ padding: '2.5rem', background: 'white' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <Tag size={24} color="var(--corp-green)" />
          <h2 style={{ fontSize: '1.25rem', fontWeight: '800' }}>Cupones de Descuento</h2>
        </div>
        <button 
          onClick={() => setShowAddModal(true)}
          className="btn-primary" 
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
        >
          <Plus size={18} /> Crear Cupón
        </button>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '5rem' }}><Loader2 className="animate-spin" size={32} color="var(--corp-green)" /></div>
      ) : coupons.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '4rem', background: '#f8fafc', borderRadius: '1rem', border: '1px dashed #cbd5e1' }}>
          <Tag size={48} color="#cbd5e1" style={{ marginBottom: '1rem' }} />
          <h3 style={{ fontSize: '1.1rem', fontWeight: '700', color: 'var(--text-main)', marginBottom: '0.5rem' }}>No hay cupones creados</h3>
          <p style={{ color: 'var(--text-muted)' }}>Crea un cupón para ofrecer descuentos a tus clientes durante la contratación en Stripe.</p>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '1.5rem' }}>
          {coupons.map(coupon => (
            <div key={coupon.id} className="glass-card" style={{ padding: '1.5rem', background: '#f8fafc', border: '1px solid var(--border)', opacity: coupon.active ? 1 : 0.6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
                <span style={{ fontSize: '1.25rem', fontWeight: '900', color: 'var(--corp-green)', letterSpacing: '1px' }}>{coupon.code}</span>
                <span style={{ 
                  fontSize: '0.75rem', fontWeight: '700', padding: '0.25rem 0.5rem', borderRadius: '1rem',
                  background: coupon.active ? '#dcfce3' : '#fee2e2', 
                  color: coupon.active ? '#166534' : '#991b1b' 
                }}>
                  {coupon.active ? 'ACTIVO' : 'INACTIVO'}
                </span>
              </div>
              <div style={{ fontSize: '2.5rem', fontWeight: '900', color: 'var(--text-main)', marginBottom: '1rem' }}>
                -{coupon.percentage}%
              </div>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '0.5rem' }}>
                <strong>Duración:</strong> {coupon.duration === 'ONCE' ? 'Primer cobro' : coupon.duration === 'FOREVER' ? 'Para siempre' : `Repetido (${coupon.durationInMonths} meses)`}
              </div>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1.5rem' }}>
                <strong>Planes:</strong> {coupon.plans.length > 0 ? coupon.plans.map(p => p.name).join(', ') : 'Todos válidos'}
              </div>
              
              <button 
                onClick={() => toggleCouponStatus(coupon.id, coupon.active)}
                style={{ width: '100%', padding: '0.75rem', borderRadius: '0.5rem', fontWeight: '600', cursor: 'pointer', border: '1px solid',
                  background: coupon.active ? '#fef2f2' : '#f0fdf4',
                  borderColor: coupon.active ? '#fee2e2' : '#bbf7d0',
                  color: coupon.active ? '#ef4444' : '#16a34a'
                }}
              >
                {coupon.active ? 'Desactivar Cupón' : 'Reactivar Cupón'}
              </button>
            </div>
          ))}
        </div>
      )}

      {showAddModal && <AddCouponModal plans={plans} onClose={() => setShowAddModal(false)} onRefresh={fetchCoupons} />}
    </section>
  );
}

function AddCouponModal({ plans, onClose, onRefresh }) {
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    code: "",
    percentage: 10,
    duration: "ONCE",
    durationInMonths: 12,
    planIds: []
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/admin/coupons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData)
      });
      const data = await res.json();
      if (data.success) {
        onRefresh();
        onClose();
      } else {
        alert(data.error);
      }
    } catch (e) { alert("Error al crear cupón. Verifica la consola."); console.error(e); }
    finally { setLoading(false); }
  };

  const handlePlanToggle = (planId) => {
    setFormData(prev => {
      const isSelected = prev.planIds.includes(planId);
      return {
        ...prev,
        planIds: isSelected ? prev.planIds.filter(id => id !== planId) : [...prev.planIds, planId]
      };
    });
  };

  return (
    <Modal title="Crear Cupón de Descuento (Stripe Promo)" onClose={onClose}>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <div>
            <label className="label">Código (Mayúsculas, ej: VERANO50)</label>
            <input type="text" className="input-field" value={formData.code} onChange={(e) => setFormData({...formData, code: e.target.value.toUpperCase().trim()})} required placeholder="Ej: VERANO50" minLength="3" />
          </div>
          <div>
            <label className="label">Porcentaje de Descuento (%)</label>
            <input type="number" min="1" max="100" className="input-field" value={formData.percentage} onChange={(e) => setFormData({...formData, percentage: parseInt(e.target.value)})} required />
          </div>
        </div>

        <div>
          <label className="label">Duración del código</label>
          <select className="input-field" value={formData.duration} onChange={(e) => setFormData({...formData, duration: e.target.value})}>
            <option value="ONCE">Un solo uso (Solamente el primer cobro del plan)</option>
            <option value="REPEATING">Múltiples meses (Específicamente el primer año / X meses)</option>
            <option value="FOREVER">Para siempre (Mientras dure la suscripción)</option>
          </select>
        </div>

        {formData.duration === "REPEATING" && (
          <div>
            <label className="label">Número de meses en los que aplica</label>
            <input type="number" min="1" max="120" className="input-field" value={formData.durationInMonths} onChange={(e) => setFormData({...formData, durationInMonths: parseInt(e.target.value)})} required />
          </div>
        )}

        <div>
           <label className="label" style={{ marginBottom: '1rem' }}>Planes Aplicables (Si no marcas ninguno, aplicará a todos)</label>
           <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
             {plans.map(plan => (
               <Checkbox 
                 key={plan.id}
                 label={plan.name}
                 checked={formData.planIds.includes(plan.id)}
                 onChange={() => handlePlanToggle(plan.id)}
               />
             ))}
           </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', marginTop: '1.5rem' }}>
          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? "Sincronizando con Stripe..." : "Crear y Activar Cupón"}
          </button>
        </div>
      </form>
    </Modal>
  );
}


function ClientReportTab({ onBack }) {
  const { t, locale } = useI18n();
  const [reportData, setReportData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [planFilter, setPlanFilter] = useState("TODOS");
  const [statusFilter, setStatusFilter] = useState("TODOS");
  const [billingFilter, setBillingFilter] = useState("TODOS");
  const [sortConfig, setSortConfig] = useState({ key: "registrationDate", direction: "desc" });
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(25);

  const fetchReport = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/clients/report");
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setReportData(json.data);
      } else {
        alert(json.error || "Error al cargar el informe de clientes");
      }
    } catch (err) {
      console.error("Error fetching client report:", err);
      alert("Error de conexión al cargar el informe de clientes");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReport();
  }, []);

  const handleSort = (key) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  const filteredData = useMemo(() => {
    return reportData.filter(c => {
      // Plan filter
      if (planFilter !== "TODOS") {
        if (planFilter === "Gratuito" && c.planName !== "Gratuito" && c.planName !== "Demo") return false;
        if (planFilter !== "Gratuito" && c.planName !== planFilter) return false;
      }
      // Status filter
      if (statusFilter !== "TODOS" && c.status !== statusFilter) return false;
      // Billing filter
      if (billingFilter !== "TODOS" && c.billingType !== billingFilter) return false;

      // Search term
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const matchesName = (c.companyName || "").toLowerCase().includes(q);
        const matchesEmail = (c.email || "").toLowerCase().includes(q);
        const matchesNif = (c.nif || "").toLowerCase().includes(q);
        const matchesId = String(c.companyId || "").includes(q);
        const matchesCountry = (c.country || "").toLowerCase().includes(q);
        const matchesOrigin = (c.origin || "").toLowerCase().includes(q);
        const matchesPlan = (c.planName || "").toLowerCase().includes(q);
        if (!matchesName && !matchesEmail && !matchesNif && !matchesId && !matchesCountry && !matchesOrigin && !matchesPlan) {
          return false;
        }
      }
      return true;
    });
  }, [reportData, planFilter, statusFilter, billingFilter, searchTerm]);

  const sortedData = useMemo(() => {
    const list = [...filteredData];
    list.sort((a, b) => {
      let aVal = a[sortConfig.key];
      let bVal = b[sortConfig.key];

      // Handle null/empty
      if (aVal === null || aVal === undefined || aVal === "") return 1;
      if (bVal === null || bVal === undefined || bVal === "") return -1;

      // Numeric comparison
      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return sortConfig.direction === 'asc' ? aVal - bVal : bVal - aVal;
      }

      // Date comparison
      if (sortConfig.key.toLowerCase().includes('date') || sortConfig.key === 'lastLogin') {
        const timeA = new Date(aVal).getTime() || 0;
        const timeB = new Date(bVal).getTime() || 0;
        return sortConfig.direction === 'asc' ? timeA - timeB : timeB - timeA;
      }

      // String comparison
      const strA = String(aVal).toLowerCase();
      const strB = String(bVal).toLowerCase();
      return sortConfig.direction === 'asc' ? strA.localeCompare(strB) : strB.localeCompare(strA);
    });
    return list;
  }, [filteredData, sortConfig]);

  const totalPages = itemsPerPage === -1 ? 1 : Math.ceil(sortedData.length / itemsPerPage);
  const currentRecords = useMemo(() => {
    if (itemsPerPage === -1) return sortedData;
    const start = (currentPage - 1) * itemsPerPage;
    return sortedData.slice(start, start + itemsPerPage);
  }, [sortedData, currentPage, itemsPerPage]);

  const handleExportCSV = () => {
    if (!sortedData || sortedData.length === 0) {
      alert("No hay datos para exportar");
      return;
    }

    const headers = [
      "ID Empresa",
      "Razón Social",
      "NIF/CIF",
      "Email",
      "Fecha Registro",
      "País",
      "Plan Actual",
      "1ª Contratación / Cambios",
      "Tipo Contratación",
      "Estado",
      "Fecha de Baja",
      "Origen Registro",
      "Nº Recetas",
      "Nº Elaboraciones",
      "Nº Entradas Mercancía",
      "Nº Registros Temperatura",
      "Nº Registros Limpieza",
      "Nº Ventas Registradas",
      "Nº Ingredientes con Stock",
      "Nº Ingredientes con Coste",
      "Nº Mercancías Registradas",
      "Nº Albaranes IA",
      "Nº Proveedores",
      "Nº Clientes",
      "Nº Control Agua",
      "Nº Retirada Residuos",
      "Nº Despiece",
      "Nº Retirada Aceites",
      "Nº Desinfección Vegetales",
      "Fecha Último Uso"
    ];

    const rows = sortedData.map(c => [
      c.companyId || "",
      `"${(c.companyName || "").replace(/"/g, '""')}"`,
      `"${(c.nif || "").replace(/"/g, '""')}"`,
      c.email || "",
      c.registrationDate ? new Date(c.registrationDate).toLocaleDateString() : "",
      `"${(c.country || "").replace(/"/g, '""')}"`,
      c.planName || "",
      c.contractDate ? (new Date(c.contractDate).toLocaleDateString() + (c.planChanges ? ` (${c.planChanges})` : "")) : (c.planChanges || ""),
      c.billingType || "",
      c.status || "",
      c.cancellationDate ? new Date(c.cancellationDate).toLocaleDateString() : "",
      `"${(c.origin || "").replace(/"/g, '""')}"`,
      c.recipesCount || 0,
      c.elaborationsCount || 0,
      c.goodsReceiptsCount || 0,
      c.temperatureRecordsCount || 0,
      c.cleaningLogsCount || 0,
      c.salesCount || 0,
      c.ingredientsWithStockCount || 0,
      c.ingredientsWithCostCount || 0,
      c.goodsForSaleCount || 0,
      c.scannedDeliveryNotesCount || 0,
      c.providersCount || 0,
      c.customersCount || 0,
      c.waterMeasurementsCount || 0,
      c.wasteCollectionsCount || 0,
      c.cuttingRecordsCount || 0,
      c.oilCollectionsCount || 0,
      c.vegetableDisinfectionsCount || 0,
      c.lastLogin ? new Date(c.lastLogin).toLocaleString() : ""
    ]);

    const csvContent = "\uFEFF" + [headers.join(";"), ...rows.map(r => r.join(";"))].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `informe_clientes_quicktrace_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const formatDate = (dateStr, includeTime = false) => {
    if (!dateStr) return "";
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return "";
      const loc = locale === 'en' ? 'en-US' : locale === 'it' ? 'it-IT' : locale === 'fr' ? 'fr-FR' : 'es-ES';
      if (includeTime) {
        return d.toLocaleString(loc, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
      }
      return d.toLocaleDateString(loc, { day: '2-digit', month: '2-digit', year: 'numeric' });
    } catch {
      return "";
    }
  };

  // KPIs
  const totalClients = reportData.length;
  const payingClients = reportData.filter(c => c.planName && c.planName !== "Gratuito" && c.planName !== "Demo").length;
  const activeClients = reportData.filter(c => c.status === "Activo").length;
  const cancelledClients = reportData.filter(c => c.status === "Cancelado").length;

  return (
    <section className="glass-card" style={{ padding: '2rem', background: 'white', borderRadius: '1rem' }}>
      {/* Top action bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.75rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
            <button
              type="button"
              onClick={onBack}
              style={{
                background: '#f1f5f9',
                border: '1px solid #cbd5e1',
                padding: '0.4rem 0.8rem',
                borderRadius: '0.5rem',
                color: 'var(--text-main)',
                fontSize: '0.85rem',
                fontWeight: '700',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                transition: 'all 0.15s ease'
              }}
              onMouseEnter={e => e.currentTarget.style.background = '#e2e8f0'}
              onMouseLeave={e => e.currentTarget.style.background = '#f1f5f9'}
            >
              <ArrowLeft size={16} />
              <span>{t('admin.client_report.btn_back_to_list') || "Volver a la lista de clientes"}</span>
            </button>
          </div>
          <h2 style={{ fontSize: '1.4rem', fontWeight: '900', color: 'var(--text-main)', margin: 0, letterSpacing: '-0.02em' }}>
            {t('admin.client_report.title') || "Informe Detallado de Clientes"}
          </h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '0.25rem', marginBottom: 0 }}>
            {t('admin.client_report.subtitle') || "Información comercial, suscripciones, origen, actividad y uso de la aplicación"}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={fetchReport}
            disabled={loading}
            style={{
              padding: '0.55rem 1rem',
              background: 'white',
              border: '1px solid #cbd5e1',
              borderRadius: '0.5rem',
              cursor: loading ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              fontSize: '0.85rem',
              fontWeight: '600',
              color: 'var(--text-main)',
              boxShadow: '0 1px 2px rgba(0,0,0,0.04)'
            }}
          >
            <RefreshCw size={15} style={{ animation: loading ? 'spin 1s linear infinite' : 'none' }} />
            <span>{t('admin.client_report.refresh') || "Actualizar"}</span>
          </button>

          <button
            type="button"
            onClick={handleExportCSV}
            disabled={loading || sortedData.length === 0}
            style={{
              padding: '0.55rem 1.15rem',
              background: 'linear-gradient(135deg, #15803d 0%, #166534 100%)',
              color: '#ffffff',
              border: 'none',
              borderRadius: '0.5rem',
              cursor: (loading || sortedData.length === 0) ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem',
              fontSize: '0.85rem',
              fontWeight: '700',
              boxShadow: '0 2px 6px rgba(22, 101, 52, 0.25)'
            }}
          >
            <Download size={15} />
            <span>{t('admin.client_report.export_csv') || "Exportar a CSV / Excel"}</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
        <div style={{ padding: '1.25rem', background: '#f8fafc', borderRadius: '0.75rem', border: '1px solid #e2e8f0' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: '700', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            {t('admin.client_report.kpi_total_clients') || "Total Clientes"}
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: '900', color: '#0f172a', marginTop: '0.35rem' }}>
            {totalClients}
          </div>
        </div>

        <div style={{ padding: '1.25rem', background: '#f0fdf4', borderRadius: '0.75rem', border: '1px solid #bbf7d0' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: '700', color: '#15803d', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            {t('admin.client_report.kpi_paying_clients') || "Planes de Pago"}
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: '900', color: '#15803d', marginTop: '0.35rem' }}>
            {payingClients}
          </div>
        </div>

        <div style={{ padding: '1.25rem', background: '#eff6ff', borderRadius: '0.75rem', border: '1px solid #bfdbfe' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: '700', color: '#1e40af', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            {t('admin.client_report.kpi_active_clients') || "Activos"}
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: '900', color: '#1e40af', marginTop: '0.35rem' }}>
            {activeClients}
          </div>
        </div>

        <div style={{ padding: '1.25rem', background: '#fef2f2', borderRadius: '0.75rem', border: '1px solid #fecaca' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: '700', color: '#991b1b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            {t('admin.client_report.kpi_cancelled_clients') || "Cancelados"}
          </div>
          <div style={{ fontSize: '1.75rem', fontWeight: '900', color: '#991b1b', marginTop: '0.35rem' }}>
            {cancelledClients}
          </div>
        </div>
      </div>

      {/* Filter and search bar */}
      <div style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '1rem',
        padding: '1rem 1.25rem',
        background: '#f8fafc',
        borderRadius: '0.75rem',
        border: '1px solid #e2e8f0',
        marginBottom: '1.5rem'
      }}>
        <div style={{ position: 'relative', minWidth: '280px', flex: '1 1 280px' }}>
          <Search size={16} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
          <input
            type="text"
            className="input-field"
            value={searchTerm}
            onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
            placeholder={t('admin.client_report.search_placeholder') || "Buscar por empresa, NIF, email, país, origen..."}
            style={{ paddingLeft: '2.4rem', fontSize: '0.85rem' }}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <select
            className="input-field"
            value={planFilter}
            onChange={(e) => { setPlanFilter(e.target.value); setCurrentPage(1); }}
            style={{ fontSize: '0.85rem', padding: '0.5rem 0.75rem', minWidth: '140px' }}
          >
            <option value="TODOS">{t('admin.client_report.filter_plan_all') || "Todos los planes"}</option>
            <option value="Gratuito">Gratuito</option>
            <option value="Básico">Básico</option>
            <option value="Premium">Premium</option>
            <option value="Gold">Gold</option>
          </select>

          <select
            className="input-field"
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
            style={{ fontSize: '0.85rem', padding: '0.5rem 0.75rem', minWidth: '140px' }}
          >
            <option value="TODOS">{t('admin.client_report.filter_status_all') || "Todos los estados"}</option>
            <option value="Activo">Activo</option>
            <option value="Cancelado">Cancelado</option>
            <option value="Impagado">Impagado</option>
          </select>

          <select
            className="input-field"
            value={billingFilter}
            onChange={(e) => { setBillingFilter(e.target.value); setCurrentPage(1); }}
            style={{ fontSize: '0.85rem', padding: '0.5rem 0.75rem', minWidth: '150px' }}
          >
            <option value="TODOS">{t('admin.client_report.filter_billing_all') || "Cualquier contratación"}</option>
            <option value="Mensual">Mensual</option>
            <option value="Anual">Anual</option>
          </select>

          <select
            className="input-field"
            value={itemsPerPage}
            onChange={(e) => { setItemsPerPage(Number(e.target.value)); setCurrentPage(1); }}
            style={{ fontSize: '0.85rem', padding: '0.5rem 0.75rem', width: '120px' }}
          >
            <option value={20}>20 / pág</option>
            <option value={50}>50 / pág</option>
            <option value={100}>100 / pág</option>
            <option value={-1}>Todos</option>
          </select>
        </div>
      </div>

      {/* Main Table */}
      {loading ? (
        <div style={{ padding: '6rem', textAlign: 'center' }}>
          <Loader2 className="animate-spin" size={36} color="var(--corp-green)" style={{ margin: '0 auto' }} />
          <div style={{ marginTop: '1rem', color: 'var(--text-muted)', fontSize: '0.9rem', fontWeight: '600' }}>
            Generando informe detallado de clientes...
          </div>
        </div>
      ) : sortedData.length === 0 ? (
        <div style={{ padding: '4rem', textAlign: 'center', background: '#f8fafc', borderRadius: '0.75rem', border: '1px dashed #cbd5e1' }}>
          <AlertCircle size={32} color="#94a3b8" style={{ margin: '0 auto' }} />
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '0.75rem' }}>
            {t('admin.client_report.no_data') || "No se encontraron clientes con los filtros seleccionados."}
          </p>
        </div>
      ) : (
        <>
          <div style={{ overflowX: 'auto', border: '1px solid #e2e8f0', borderRadius: '0.75rem' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '2600px', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ textAlign: 'left', background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>
                  <th onClick={() => handleSort('companyId')} style={{ padding: '0.9rem 1rem', color: '#475569', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                    {t('admin.client_report.col_company') || "ID Empresa"} {sortConfig.key === 'companyId' && (sortConfig.direction === 'asc' ? '▲' : '▼')}
                  </th>
                  <th onClick={() => handleSort('registrationDate')} style={{ padding: '0.9rem 1rem', color: '#475569', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                    {t('admin.client_report.col_reg_date') || "Fecha Registro"} {sortConfig.key === 'registrationDate' && (sortConfig.direction === 'asc' ? '▲' : '▼')}
                  </th>
                  <th onClick={() => handleSort('country')} style={{ padding: '0.9rem 1rem', color: '#475569', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                    {t('admin.client_report.col_country') || "País"} {sortConfig.key === 'country' && (sortConfig.direction === 'asc' ? '▲' : '▼')}
                  </th>
                  <th onClick={() => handleSort('planName')} style={{ padding: '0.9rem 1rem', color: '#475569', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                    {t('admin.client_report.col_plan') || "Plan Actual"} {sortConfig.key === 'planName' && (sortConfig.direction === 'asc' ? '▲' : '▼')}
                  </th>
                  <th onClick={() => handleSort('contractDate')} style={{ padding: '0.9rem 1rem', color: '#475569', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                    {t('admin.client_report.col_contract_date') || "1ª Contratación / Cambios"} {sortConfig.key === 'contractDate' && (sortConfig.direction === 'asc' ? '▲' : '▼')}
                  </th>
                  <th onClick={() => handleSort('billingType')} style={{ padding: '0.9rem 1rem', color: '#475569', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                    {t('admin.client_report.col_billing_type') || "Tipo"} {sortConfig.key === 'billingType' && (sortConfig.direction === 'asc' ? '▲' : '▼')}
                  </th>
                  <th onClick={() => handleSort('status')} style={{ padding: '0.9rem 1rem', color: '#475569', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                    {t('admin.client_report.col_status') || "Estado"} {sortConfig.key === 'status' && (sortConfig.direction === 'asc' ? '▲' : '▼')}
                  </th>
                  <th onClick={() => handleSort('cancellationDate')} style={{ padding: '0.9rem 1rem', color: '#475569', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                    {t('admin.client_report.col_cancellation_date') || "Fecha Baja"} {sortConfig.key === 'cancellationDate' && (sortConfig.direction === 'asc' ? '▲' : '▼')}
                  </th>
                  <th onClick={() => handleSort('origin')} style={{ padding: '0.9rem 1rem', color: '#475569', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                    {t('admin.client_report.col_origin') || "Origen"} {sortConfig.key === 'origin' && (sortConfig.direction === 'asc' ? '▲' : '▼')}
                  </th>
                  <th onClick={() => handleSort('recipesCount')} style={{ padding: '0.9rem 0.75rem', color: '#475569', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', cursor: 'pointer', whiteSpace: 'nowrap', textAlign: 'center' }}>
                    {t('admin.client_report.col_recipes') || "Recetas"} {sortConfig.key === 'recipesCount' && (sortConfig.direction === 'asc' ? '▲' : '▼')}
                  </th>
                  <th onClick={() => handleSort('elaborationsCount')} style={{ padding: '0.9rem 0.75rem', color: '#475569', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', cursor: 'pointer', whiteSpace: 'nowrap', textAlign: 'center' }}>
                    {t('admin.client_report.col_elaborations') || "Elaboraciones"} {sortConfig.key === 'elaborationsCount' && (sortConfig.direction === 'asc' ? '▲' : '▼')}
                  </th>
                  <th onClick={() => handleSort('goodsReceiptsCount')} style={{ padding: '0.9rem 0.75rem', color: '#475569', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', cursor: 'pointer', whiteSpace: 'nowrap', textAlign: 'center' }}>
                    {t('admin.client_report.col_goods_receipts') || "Entradas mercancía"} {sortConfig.key === 'goodsReceiptsCount' && (sortConfig.direction === 'asc' ? '▲' : '▼')}
                  </th>
                  <th onClick={() => handleSort('temperatureRecordsCount')} style={{ padding: '0.9rem 0.75rem', color: '#475569', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', cursor: 'pointer', whiteSpace: 'nowrap', textAlign: 'center' }}>
                    {t('admin.client_report.col_temperatures') || "Temperaturas"} {sortConfig.key === 'temperatureRecordsCount' && (sortConfig.direction === 'asc' ? '▲' : '▼')}
                  </th>
                  <th onClick={() => handleSort('cleaningLogsCount')} style={{ padding: '0.9rem 0.75rem', color: '#475569', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', cursor: 'pointer', whiteSpace: 'nowrap', textAlign: 'center' }}>
                    {t('admin.client_report.col_cleaning') || "Limpiezas"} {sortConfig.key === 'cleaningLogsCount' && (sortConfig.direction === 'asc' ? '▲' : '▼')}
                  </th>
                  <th onClick={() => handleSort('salesCount')} style={{ padding: '0.9rem 0.75rem', color: '#475569', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', cursor: 'pointer', whiteSpace: 'nowrap', textAlign: 'center' }}>
                    {t('admin.client_report.col_sales') || "Ventas"} {sortConfig.key === 'salesCount' && (sortConfig.direction === 'asc' ? '▲' : '▼')}
                  </th>
                  <th onClick={() => handleSort('ingredientsWithStockCount')} style={{ padding: '0.9rem 0.75rem', color: '#475569', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', cursor: 'pointer', whiteSpace: 'nowrap', textAlign: 'center' }}>
                    {t('admin.client_report.col_ingredients_with_stock') || "Ingredientes con stock"} {sortConfig.key === 'ingredientsWithStockCount' && (sortConfig.direction === 'asc' ? '▲' : '▼')}
                  </th>
                  <th onClick={() => handleSort('ingredientsWithCostCount')} style={{ padding: '0.9rem 0.75rem', color: '#475569', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', cursor: 'pointer', whiteSpace: 'nowrap', textAlign: 'center' }}>
                    {t('admin.client_report.col_ingredients_with_cost') || "Ingredientes con coste"} {sortConfig.key === 'ingredientsWithCostCount' && (sortConfig.direction === 'asc' ? '▲' : '▼')}
                  </th>
                  <th onClick={() => handleSort('goodsForSaleCount')} style={{ padding: '0.9rem 0.75rem', color: '#475569', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', cursor: 'pointer', whiteSpace: 'nowrap', textAlign: 'center' }}>
                    {t('admin.client_report.col_goods_for_sale') || "Mercancías"} {sortConfig.key === 'goodsForSaleCount' && (sortConfig.direction === 'asc' ? '▲' : '▼')}
                  </th>
                  <th onClick={() => handleSort('scannedDeliveryNotesCount')} style={{ padding: '0.9rem 0.75rem', color: '#475569', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', cursor: 'pointer', whiteSpace: 'nowrap', textAlign: 'center' }}>
                    {t('admin.client_report.col_scanned_invoices') || "Albaranes IA"} {sortConfig.key === 'scannedDeliveryNotesCount' && (sortConfig.direction === 'asc' ? '▲' : '▼')}
                  </th>
                  <th onClick={() => handleSort('providersCount')} style={{ padding: '0.9rem 0.75rem', color: '#475569', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', cursor: 'pointer', whiteSpace: 'nowrap', textAlign: 'center' }}>
                    {t('admin.client_report.col_providers') || "Proveedores"} {sortConfig.key === 'providersCount' && (sortConfig.direction === 'asc' ? '▲' : '▼')}
                  </th>
                  <th onClick={() => handleSort('customersCount')} style={{ padding: '0.9rem 0.75rem', color: '#475569', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', cursor: 'pointer', whiteSpace: 'nowrap', textAlign: 'center' }}>
                    {t('admin.client_report.col_customers') || "Clientes"} {sortConfig.key === 'customersCount' && (sortConfig.direction === 'asc' ? '▲' : '▼')}
                  </th>
                  <th onClick={() => handleSort('waterMeasurementsCount')} style={{ padding: '0.9rem 0.75rem', color: '#475569', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', cursor: 'pointer', whiteSpace: 'nowrap', textAlign: 'center' }}>
                    {t('admin.client_report.col_water') || "Control agua"} {sortConfig.key === 'waterMeasurementsCount' && (sortConfig.direction === 'asc' ? '▲' : '▼')}
                  </th>
                  <th onClick={() => handleSort('wasteCollectionsCount')} style={{ padding: '0.9rem 0.75rem', color: '#475569', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', cursor: 'pointer', whiteSpace: 'nowrap', textAlign: 'center' }}>
                    {t('admin.client_report.col_waste') || "Residuos"} {sortConfig.key === 'wasteCollectionsCount' && (sortConfig.direction === 'asc' ? '▲' : '▼')}
                  </th>
                  <th onClick={() => handleSort('cuttingRecordsCount')} style={{ padding: '0.9rem 0.75rem', color: '#475569', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', cursor: 'pointer', whiteSpace: 'nowrap', textAlign: 'center' }}>
                    {t('admin.client_report.col_cutting') || "Despiece"} {sortConfig.key === 'cuttingRecordsCount' && (sortConfig.direction === 'asc' ? '▲' : '▼')}
                  </th>
                  <th onClick={() => handleSort('oilCollectionsCount')} style={{ padding: '0.9rem 0.75rem', color: '#475569', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', cursor: 'pointer', whiteSpace: 'nowrap', textAlign: 'center' }}>
                    {t('admin.client_report.col_oil') || "Aceites"} {sortConfig.key === 'oilCollectionsCount' && (sortConfig.direction === 'asc' ? '▲' : '▼')}
                  </th>
                  <th onClick={() => handleSort('vegetableDisinfectionsCount')} style={{ padding: '0.9rem 0.75rem', color: '#475569', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', cursor: 'pointer', whiteSpace: 'nowrap', textAlign: 'center' }}>
                    {t('admin.client_report.col_vegetables') || "Vegetales"} {sortConfig.key === 'vegetableDisinfectionsCount' && (sortConfig.direction === 'asc' ? '▲' : '▼')}
                  </th>
                  <th onClick={() => handleSort('lastLogin')} style={{ padding: '0.9rem 1rem', color: '#475569', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                    {t('admin.client_report.col_last_login') || "Último Uso"} {sortConfig.key === 'lastLogin' && (sortConfig.direction === 'asc' ? '▲' : '▼')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {currentRecords.map((c, idx) => {
                  const isGold = (c.planName || "").toLowerCase().includes("gold");
                  const isPremium = (c.planName || "").toLowerCase().includes("premium");
                  const isBasico = (c.planName || "").toLowerCase().includes("básico") || (c.planName || "").toLowerCase().includes("basico");

                  return (
                    <tr 
                      key={c.companyId || c.userId || idx} 
                      style={{ 
                        borderBottom: '1px solid #f1f5f9', 
                        background: idx % 2 === 0 ? '#ffffff' : '#fafafa',
                        transition: 'background 0.15s ease'
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.background = '#f1f5f9'}
                      onMouseLeave={(e) => e.currentTarget.style.background = idx % 2 === 0 ? '#ffffff' : '#fafafa'}
                    >
                      {/* ID Empresa y Nombre */}
                      <td style={{ padding: '0.9rem 1rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.2rem' }}>
                          <span style={{ 
                            fontSize: '0.72rem', 
                            fontWeight: '800', 
                            padding: '0.15rem 0.45rem', 
                            borderRadius: '0.35rem', 
                            background: '#e2e8f0', 
                            color: '#334155',
                            fontFamily: 'monospace'
                          }}>
                            #{c.companyId || c.userId}
                          </span>
                          <span style={{ fontWeight: '700', color: '#0f172a' }}>
                            {c.companyName || "-"}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                          {c.nif ? `${c.nif} · ` : ""}{c.email}
                        </div>
                      </td>

                      {/* Fecha de Registro */}
                      <td style={{ padding: '0.9rem 1rem', whiteSpace: 'nowrap', color: '#334155' }}>
                        {formatDate(c.registrationDate)}
                      </td>

                      {/* País */}
                      <td style={{ padding: '0.9rem 1rem', whiteSpace: 'nowrap', color: '#334155' }}>
                        {c.country || "-"}
                      </td>

                      {/* Plan Actual */}
                      <td style={{ padding: '0.9rem 1rem', whiteSpace: 'nowrap' }}>
                        <span style={{
                          padding: '0.25rem 0.65rem',
                          borderRadius: '2rem',
                          fontSize: '0.75rem',
                          fontWeight: '800',
                          display: 'inline-block',
                          textTransform: 'uppercase',
                          background: isGold ? '#fef3c7' : isPremium ? '#ede9fe' : isBasico ? '#dcfce7' : '#f1f5f9',
                          color: isGold ? '#b45309' : isPremium ? '#6d28d9' : isBasico ? '#15803d' : '#64748b',
                          border: isGold ? '1px solid #fde68a' : isPremium ? '1px solid #ddd6fe' : isBasico ? '1px solid #bbf7d0' : '1px solid #e2e8f0'
                        }}>
                          {c.planName || "Gratuito"}
                        </span>
                      </td>

                      {/* 1ª Contratación / Cambios */}
                      <td style={{ padding: '0.9rem 1rem', whiteSpace: 'nowrap' }}>
                        {c.contractDate ? (
                          <div>
                            <div style={{ fontWeight: '600', color: '#0f172a' }}>
                              {formatDate(c.contractDate)}
                            </div>
                            {c.planChanges && (
                              <div style={{ fontSize: '0.72rem', color: '#0284c7', fontWeight: '600' }}>
                                {c.planChanges}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span style={{ color: '#94a3b8' }}>-</span>
                        )}
                      </td>

                      {/* Tipo de Contratación */}
                      <td style={{ padding: '0.9rem 1rem', whiteSpace: 'nowrap' }}>
                        {c.billingType ? (
                          <span style={{
                            padding: '0.2rem 0.55rem',
                            borderRadius: '0.35rem',
                            fontSize: '0.72rem',
                            fontWeight: '700',
                            background: c.billingType === 'Anual' ? '#ecfdf5' : '#eff6ff',
                            color: c.billingType === 'Anual' ? '#047857' : '#1d4ed8',
                            border: c.billingType === 'Anual' ? '1px solid #a7f3d0' : '1px solid #bfdbfe'
                          }}>
                            {c.billingType}
                          </span>
                        ) : (
                          <span style={{ color: '#94a3b8' }}>-</span>
                        )}
                      </td>

                      {/* Estado */}
                      <td style={{ padding: '0.9rem 1rem', whiteSpace: 'nowrap' }}>
                        <span style={{
                          padding: '0.25rem 0.65rem',
                          borderRadius: '2rem',
                          fontSize: '0.75rem',
                          fontWeight: '800',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.3rem',
                          background: c.status === 'Activo' ? '#dcfce7' : c.status === 'Cancelado' ? '#fee2e2' : '#fef3c7',
                          color: c.status === 'Activo' ? '#15803d' : c.status === 'Cancelado' ? '#b91c1c' : '#b45309'
                        }}>
                          <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'currentColor' }} />
                          {c.status || "Activo"}
                        </span>
                      </td>

                      {/* Fecha de Baja */}
                      <td style={{ padding: '0.9rem 1rem', whiteSpace: 'nowrap' }}>
                        {c.cancellationDate ? (
                          <span style={{ color: '#b91c1c', fontWeight: '700' }}>
                            {formatDate(c.cancellationDate)}
                          </span>
                        ) : (
                          <span style={{ color: '#94a3b8' }}>-</span>
                        )}
                      </td>

                      {/* Origen */}
                      <td style={{ padding: '0.9rem 1rem', fontSize: '0.78rem' }}>
                        {c.origin ? (
                          <span style={{
                            padding: '0.2rem 0.5rem',
                            borderRadius: '0.35rem',
                            fontSize: '0.72rem',
                            fontWeight: '800',
                            background: '#f1f5f9',
                            color: '#334155',
                            display: 'inline-block'
                          }}>
                            {c.origin}
                          </span>
                        ) : (
                          <span style={{ color: '#94a3b8' }}>-</span>
                        )}
                      </td>

                      {/* Recetas */}
                      <td style={{ padding: '0.9rem 0.75rem', textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <span style={{ fontWeight: (c.recipesCount || 0) > 0 ? '700' : '400', color: (c.recipesCount || 0) > 0 ? '#0f172a' : '#94a3b8' }}>
                          {c.recipesCount || 0}
                        </span>
                      </td>

                      {/* Elaboraciones */}
                      <td style={{ padding: '0.9rem 0.75rem', textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <span style={{ fontWeight: (c.elaborationsCount || 0) > 0 ? '700' : '400', color: (c.elaborationsCount || 0) > 0 ? '#0f172a' : '#94a3b8' }}>
                          {c.elaborationsCount || 0}
                        </span>
                      </td>

                      {/* Entradas Mercancía */}
                      <td style={{ padding: '0.9rem 0.75rem', textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <span style={{ fontWeight: (c.goodsReceiptsCount || 0) > 0 ? '700' : '400', color: (c.goodsReceiptsCount || 0) > 0 ? '#0f172a' : '#94a3b8' }}>
                          {c.goodsReceiptsCount || 0}
                        </span>
                      </td>

                      {/* Temperaturas */}
                      <td style={{ padding: '0.9rem 0.75rem', textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <span style={{ fontWeight: (c.temperatureRecordsCount || 0) > 0 ? '700' : '400', color: (c.temperatureRecordsCount || 0) > 0 ? '#0f172a' : '#94a3b8' }}>
                          {c.temperatureRecordsCount || 0}
                        </span>
                      </td>

                      {/* Limpiezas */}
                      <td style={{ padding: '0.9rem 0.75rem', textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <span style={{ fontWeight: (c.cleaningLogsCount || 0) > 0 ? '700' : '400', color: (c.cleaningLogsCount || 0) > 0 ? '#0f172a' : '#94a3b8' }}>
                          {c.cleaningLogsCount || 0}
                        </span>
                      </td>

                      {/* Ventas */}
                      <td style={{ padding: '0.9rem 0.75rem', textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <span style={{ fontWeight: (c.salesCount || 0) > 0 ? '700' : '400', color: (c.salesCount || 0) > 0 ? '#0f172a' : '#94a3b8' }}>
                          {c.salesCount || 0}
                        </span>
                      </td>

                      {/* Ingredientes con Stock */}
                      <td style={{ padding: '0.9rem 0.75rem', textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <span style={{ fontWeight: (c.ingredientsWithStockCount || 0) > 0 ? '700' : '400', color: (c.ingredientsWithStockCount || 0) > 0 ? '#0f172a' : '#94a3b8' }}>
                          {c.ingredientsWithStockCount || 0}
                        </span>
                      </td>

                      {/* Ingredientes con Coste */}
                      <td style={{ padding: '0.9rem 0.75rem', textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <span style={{ fontWeight: (c.ingredientsWithCostCount || 0) > 0 ? '700' : '400', color: (c.ingredientsWithCostCount || 0) > 0 ? '#0f172a' : '#94a3b8' }}>
                          {c.ingredientsWithCostCount || 0}
                        </span>
                      </td>

                      {/* Mercancías */}
                      <td style={{ padding: '0.9rem 0.75rem', textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <span style={{ fontWeight: (c.goodsForSaleCount || 0) > 0 ? '700' : '400', color: (c.goodsForSaleCount || 0) > 0 ? '#0f172a' : '#94a3b8' }}>
                          {c.goodsForSaleCount || 0}
                        </span>
                      </td>

                      {/* Albaranes IA */}
                      <td style={{ padding: '0.9rem 0.75rem', textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <span style={{ fontWeight: (c.scannedDeliveryNotesCount || 0) > 0 ? '700' : '400', color: (c.scannedDeliveryNotesCount || 0) > 0 ? '#0f172a' : '#94a3b8' }}>
                          {c.scannedDeliveryNotesCount || 0}
                        </span>
                      </td>

                      {/* Proveedores */}
                      <td style={{ padding: '0.9rem 0.75rem', textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <span style={{ fontWeight: (c.providersCount || 0) > 0 ? '700' : '400', color: (c.providersCount || 0) > 0 ? '#0f172a' : '#94a3b8' }}>
                          {c.providersCount || 0}
                        </span>
                      </td>

                      {/* Clientes */}
                      <td style={{ padding: '0.9rem 0.75rem', textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <span style={{ fontWeight: (c.customersCount || 0) > 0 ? '700' : '400', color: (c.customersCount || 0) > 0 ? '#0f172a' : '#94a3b8' }}>
                          {c.customersCount || 0}
                        </span>
                      </td>

                      {/* Control Agua */}
                      <td style={{ padding: '0.9rem 0.75rem', textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <span style={{ fontWeight: (c.waterMeasurementsCount || 0) > 0 ? '700' : '400', color: (c.waterMeasurementsCount || 0) > 0 ? '#0f172a' : '#94a3b8' }}>
                          {c.waterMeasurementsCount || 0}
                        </span>
                      </td>

                      {/* Residuos */}
                      <td style={{ padding: '0.9rem 0.75rem', textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <span style={{ fontWeight: (c.wasteCollectionsCount || 0) > 0 ? '700' : '400', color: (c.wasteCollectionsCount || 0) > 0 ? '#0f172a' : '#94a3b8' }}>
                          {c.wasteCollectionsCount || 0}
                        </span>
                      </td>

                      {/* Despiece */}
                      <td style={{ padding: '0.9rem 0.75rem', textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <span style={{ fontWeight: (c.cuttingRecordsCount || 0) > 0 ? '700' : '400', color: (c.cuttingRecordsCount || 0) > 0 ? '#0f172a' : '#94a3b8' }}>
                          {c.cuttingRecordsCount || 0}
                        </span>
                      </td>

                      {/* Aceites */}
                      <td style={{ padding: '0.9rem 0.75rem', textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <span style={{ fontWeight: (c.oilCollectionsCount || 0) > 0 ? '700' : '400', color: (c.oilCollectionsCount || 0) > 0 ? '#0f172a' : '#94a3b8' }}>
                          {c.oilCollectionsCount || 0}
                        </span>
                      </td>

                      {/* Vegetales */}
                      <td style={{ padding: '0.9rem 0.75rem', textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <span style={{ fontWeight: (c.vegetableDisinfectionsCount || 0) > 0 ? '700' : '400', color: (c.vegetableDisinfectionsCount || 0) > 0 ? '#0f172a' : '#94a3b8' }}>
                          {c.vegetableDisinfectionsCount || 0}
                        </span>
                      </td>

                      {/* Último Uso */}
                      <td style={{ padding: '0.9rem 1rem', whiteSpace: 'nowrap', fontSize: '0.78rem', color: '#475569' }}>
                        {c.lastLogin ? formatDate(c.lastLogin, true) : <span style={{ color: '#94a3b8' }}>-</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Paginator */}
          {totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1.5rem', paddingTop: '1.5rem', borderTop: '1px solid #f1f5f9', flexWrap: 'wrap', gap: '1rem' }}>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                {t('admin.client_report.showing_info', {
                  start: itemsPerPage === -1 ? 1 : (currentPage - 1) * itemsPerPage + 1,
                  end: itemsPerPage === -1 ? sortedData.length : Math.min(currentPage * itemsPerPage, sortedData.length),
                  total: sortedData.length
                })}
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  style={{
                    padding: '0.45rem 0.9rem',
                    border: '1px solid #cbd5e1',
                    background: 'white',
                    borderRadius: '0.5rem',
                    cursor: currentPage === 1 ? 'not-allowed' : 'pointer',
                    opacity: currentPage === 1 ? 0.5 : 1,
                    fontSize: '0.85rem',
                    fontWeight: '600'
                  }}
                >
                  {t('common.previous') || "Anterior"}
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  style={{
                    padding: '0.45rem 0.9rem',
                    border: '1px solid #cbd5e1',
                    background: 'white',
                    borderRadius: '0.5rem',
                    cursor: currentPage === totalPages ? 'not-allowed' : 'pointer',
                    opacity: currentPage === totalPages ? 0.5 : 1,
                    fontSize: '0.85rem',
                    fontWeight: '600'
                  }}
                >
                  {t('common.next') || "Siguiente"}
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
