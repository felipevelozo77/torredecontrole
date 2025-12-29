import React, { useState, useEffect, useMemo, type FC } from 'react';
import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  signInAnonymously, 
  signInWithCustomToken, 
  onAuthStateChanged,
  type User
} from 'firebase/auth';
import { 
  getFirestore, 
  collection, 
  addDoc, 
  deleteDoc,
  doc,
  onSnapshot, 
  Timestamp,
  type DocumentData
} from 'firebase/firestore';
import { 
  BarChart3, 
  PlusCircle, 
  TrendingUp, 
  Save, 
  Trash2, 
  Calendar, 
  Users, 
  Zap, 
  MessageSquare, 
  ClipboardCheck,
  ChevronRight,
  Info, 
  CheckCircle2, 
  XCircle, 
  Clock
} from 'lucide-react';

// --- DEFINIÇÃO DE TIPOS E INTERFACES ---

declare global {
  interface Window {
    __firebase_config?: string;
    __app_id?: string;
    __initial_auth_token?: string;
  }
}

interface DailyData {
  date: string;
  ingressos: number;
  gravacao: number;
  whatsapp: number;
  pesquisas: number;
  objecoes: string;
}

interface HistoryItem extends DailyData {
  id: string;
  createdAt?: Timestamp;
}

interface DashboardStats {
  totalVendas: number;
  upsellRate: string;
  waRate: string;
  surveyRate: string;
  lastDay: string;
}

// --- CONFIGURAÇÃO E INICIALIZAÇÃO ---

const firebaseConfig = JSON.parse(window.__firebase_config || `{"apiKey": "AIzaSyAZLh0lKb3tvjzaq45P_N-pc1mHFMis-bk", "authDomain": "imersao-d8a0b.firebaseapp.com", "projectId": "imersao-d8a0b"}`);
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = typeof window.__app_id !== 'undefined' ? window.__app_id : 'minha-imersao-comercial-v2';

// --- COMPONENTES AUXILIARES ---

interface StatCardProps {
  icon: any;
  label: string;
  value: string | number;
  color: string;
  suffix?: string;
}

const StatCard: FC<StatCardProps> = ({ icon: Icon, label, value, color, suffix = "" }) => (
  <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4">
    <div className={`p-3 rounded-xl ${color}`}>
      <Icon size={20} className="text-white" />
    </div>
    <div>
      <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">{label}</p>
      <p className="text-xl font-bold text-slate-900">{value}{suffix}</p>
    </div>
  </div>
);

interface NotificationProps {
  message: string;
  type: 'success' | 'error';
  onClose: () => void;
}

const Notification: FC<NotificationProps> = ({ message, type, onClose }) => (
  <div className={`fixed bottom-6 right-6 flex items-center gap-3 px-6 py-4 rounded-2xl shadow-2xl z-50 animate-in slide-in-from-right-10 duration-300 ${
    type === 'success' ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'
  }`}>
    {type === 'success' ? <CheckCircle2 size={20} /> : <XCircle size={20} />}
    <span className="font-medium">{message}</span>
    <button onClick={onClose} className="ml-2 hover:opacity-70 transition">
      <ChevronRight size={18} />
    </button>
  </div>
);

// --- COMPONENTE DE GRÁFICO EM LINHA ---

const LineChart: FC<{ data: HistoryItem[] }> = ({ data }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  
  if (!data || data.length === 0) return (
    <div className="h-80 w-full flex items-center justify-center text-slate-300 italic border-2 border-dashed border-slate-100 rounded-3xl">
      Sem dados para o gráfico.
    </div>
  );

  const margin = { top: 20, right: 30, bottom: 40, left: 50 };
  const width = 800;
  const height = 320;
  const chartWidth = width - margin.left - margin.right;
  const chartHeight = height - margin.top - margin.bottom;

  const maxVal = Math.max(...data.map(d => Math.max(d.ingressos, d.gravacao, d.whatsapp, d.pesquisas, 5)));
  const stepX = chartWidth / (data.length > 1 ? data.length - 1 : 1);
  
  const getY = (val: number) => chartHeight - (val / maxVal) * chartHeight + margin.top;
  const getX = (idx: number) => idx * stepX + margin.left;

  const getPath = (key: keyof DailyData) => {
    if (data.length < 2) return "";
    return data.map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(i)} ${getY(Number(d[key]))}`).join(' ');
  };

  const metrics: { key: keyof DailyData; color: string; label: string }[] = [
    { key: 'ingressos', color: '#2563eb', label: 'Ingressos' },
    { key: 'gravacao', color: '#fbbf24', label: 'Upsell' },
    { key: 'whatsapp', color: '#10b981', label: 'WhatsApp' },
    { key: 'pesquisas', color: '#a855f7', label: 'Pesquisas' },
  ];

  return (
    <div className="relative w-full overflow-x-auto pb-4">
      <div style={{ minWidth: width }}>
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible select-none">
          <line x1={margin.left} y1={margin.top} x2={margin.left} y2={height - margin.bottom} stroke="#e2e8f0" strokeWidth="2" />
          <line x1={margin.left} y1={height - margin.bottom} x2={width - margin.right} y2={height - margin.bottom} stroke="#e2e8f0" strokeWidth="2" />

          {[0, 0.25, 0.5, 0.75, 1].map((tick, i) => (
            <g key={i}>
              <line x1={margin.left} y1={getY(maxVal * tick)} x2={width - margin.right} y2={getY(maxVal * tick)} stroke="#f1f5f9" strokeDasharray="4" />
              <text x={margin.left - 10} y={getY(maxVal * tick)} textAnchor="end" alignmentBaseline="middle" className="text-[10px] fill-slate-400 font-bold">
                {Math.round(maxVal * tick)}
              </text>
            </g>
          ))}

          {metrics.map(m => (
            <path key={m.key} d={getPath(m.key)} fill="none" stroke={m.color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="transition-all duration-500 opacity-80" />
          ))}

          {data.map((day, idx) => (
            <g key={idx}>
              {hoverIdx === idx && (
                <line x1={getX(idx)} y1={margin.top} x2={getX(idx)} y2={height - margin.bottom} stroke="#cbd5e1" strokeWidth="1" strokeDasharray="4" />
              )}
              {metrics.map(m => (
                <circle key={m.key} cx={getX(idx)} cy={getY(Number(day[m.key]))} r={hoverIdx === idx ? 5 : 3} fill="white" stroke={m.color} strokeWidth="2" />
              ))}
              <text x={getX(idx)} y={height - margin.bottom + 20} textAnchor="middle" className={`text-[10px] font-bold ${hoverIdx === idx ? 'fill-blue-600' : 'fill-slate-400'}`}>
                {day.date.split('-').reverse().slice(0, 2).join('/')}
              </text>
              <rect x={getX(idx) - stepX/2} y={0} width={stepX} height={height} fill="transparent" onMouseEnter={() => setHoverIdx(idx)} onMouseLeave={() => setHoverIdx(null)} className="cursor-crosshair" />
            </g>
          ))}
        </svg>

        {hoverIdx !== null && (
          <div className="absolute bg-slate-900 text-white p-4 rounded-2xl shadow-2xl z-20 pointer-events-none min-w-[160px] animate-in fade-in zoom-in duration-200" style={{ left: Math.min(getX(hoverIdx) + 20, width - 180), top: margin.top }}>
            <p className="text-[10px] font-black uppercase text-slate-400 border-b border-white/10 pb-2 mb-2 tracking-widest">{data[hoverIdx].date.split('-').reverse().join('/')}</p>
            <div className="space-y-2">
              {metrics.map(m => (
                <div key={m.key} className="flex justify-between items-center gap-4">
                  <div className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: m.color }}></div>
                    <span className="text-[10px] font-bold text-slate-300 uppercase">{m.label}:</span>
                  </div>
                  <span className="text-xs font-black">{data[hoverIdx][m.key as keyof DailyData]}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// --- COMPONENTE PRINCIPAL ---

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [view, setView] = useState<'input' | 'charts'>('input'); 
  const [notification, setNotification] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const [formData, setFormData] = useState<DailyData>({
    date: new Date().toISOString().split('T')[0],
    ingressos: 0,
    gravacao: 0,
    whatsapp: 0,
    pesquisas: 0,
    objecoes: ''
  });

  const showNotice = (msg: string, type: 'success' | 'error' = 'success') => {
    setNotification({ msg, type });
    setTimeout(() => setNotification(null), 4000);
  };

  useEffect(() => {
    const initAuth = async () => {
      try {
        const token = window.__initial_auth_token;
        if (token) {
          await signInWithCustomToken(auth, token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.error("Erro na autenticação:", err);
      }
    };
    initAuth();
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) return;
    const q = collection(db, 'artifacts', appId, 'public', 'data', 'diario');
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map(doc => ({
        id: doc.id,
        ...(doc.data() as DocumentData)
      } as HistoryItem)).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
      setHistory(docs);
    }, (err) => {
      console.error("Erro Firestore:", err);
      showNotice("Erro ao sincronizar dados", "error");
    });
    return () => unsubscribe();
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || isSubmitting) return;
    setIsSubmitting(true);
    try {
      await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'diario'), {
        ...formData,
        createdAt: Timestamp.now(),
        ingressos: Number(formData.ingressos),
        gravacao: Number(formData.gravacao),
        whatsapp: Number(formData.whatsapp),
        pesquisas: Number(formData.pesquisas),
      });
      showNotice("Registro salvo com sucesso!");
      setFormData({ 
        date: new Date().toISOString().split('T')[0],
        ingressos: 0, 
        gravacao: 0, 
        whatsapp: 0, 
        pesquisas: 0, 
        objecoes: '' 
      });
    } catch (err) {
      showNotice("Erro ao salvar dados.", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const deleteRecord = async (id: string) => {
    const confirmed = window.confirm("Deseja realmente excluir este registro?");
    if (!confirmed) return;

    try {
      await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'diario', id));
      showNotice("Registro removido.");
    } catch (err) {
      showNotice("Erro ao excluir.", "error");
    }
  };

  const dashboardStats = useMemo((): DashboardStats | null => {
    if (history.length === 0) return null;
    const totals = history.reduce((acc, curr) => ({
      ingressos: acc.ingressos + curr.ingressos,
      gravacao: acc.gravacao + curr.gravacao,
      whatsapp: acc.whatsapp + curr.whatsapp,
      pesquisas: acc.pesquisas + curr.pesquisas,
    }), { ingressos: 0, gravacao: 0, whatsapp: 0, pesquisas: 0 });

    const last = history[history.length - 1];
    
    return {
      totalVendas: totals.ingressos,
      upsellRate: ((totals.gravacao / totals.ingressos) * 100 || 0).toFixed(1),
      waRate: ((totals.whatsapp / totals.ingressos) * 100 || 0).toFixed(1),
      surveyRate: ((totals.pesquisas / totals.ingressos) * 100 || 0).toFixed(1),
      lastDay: last.date
    };
  }, [history]);

  if (loading) return (
    <div className="flex flex-col h-screen items-center justify-center bg-slate-50 gap-4">
      <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
      <p className="text-slate-500 font-medium">Sincronizando Torre de Controle...</p>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 font-sans">
      {notification && (
        <Notification 
          message={notification.msg} 
          type={notification.type} 
          onClose={() => setNotification(null)} 
        />
      )}

      <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-blue-600 p-2 rounded-xl shadow-lg shadow-blue-200">
              <BarChart3 className="text-white" size={24} />
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight text-slate-900 leading-none">TORRE DE CONTROLE</h1>
              <p className="text-[10px] uppercase font-bold text-slate-400 mt-1 tracking-widest leading-none">Analytics de Imersão</p>
            </div>
          </div>
          
          <nav className="hidden md:flex bg-slate-100 p-1 rounded-2xl border border-slate-200">
            <button 
              onClick={() => setView('input')}
              className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold transition-all ${view === 'input' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
            >
              <PlusCircle size={16} /> Lançar Dados
            </button>
            <button 
              onClick={() => setView('charts')}
              className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold transition-all ${view === 'charts' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
            >
              <TrendingUp size={16} /> Dashboard
            </button>
          </nav>

          <div className="flex items-center gap-2 text-slate-400 bg-slate-50 px-3 py-1.5 rounded-full border border-slate-100">
            <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></div>
            <span className="text-[10px] font-bold">LIVE SYNC</span>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-4 md:p-8">
        {view === 'input' ? (
          <div className="grid lg:grid-cols-12 gap-8 items-start">
            <section className="lg:col-span-8 bg-white p-8 rounded-3xl shadow-sm border border-slate-200">
              <div className="flex items-center gap-3 mb-8">
                <div className="w-1 h-8 bg-blue-600 rounded-full"></div>
                <h2 className="text-2xl font-bold">Registro Diário</h2>
              </div>

              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="grid md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase flex items-center gap-2 tracking-wider">
                      <Calendar size={14} className="text-blue-500" /> Data do Fechamento
                    </label>
                    <input 
                      type="date" 
                      value={formData.date} 
                      onChange={e => setFormData({...formData, date: e.target.value})} 
                      className="w-full bg-slate-50 border-slate-200 border-2 rounded-2xl p-4 focus:border-blue-500 transition-all outline-none font-medium"
                      required 
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase flex items-center gap-2 tracking-wider">
                      <Users size={14} className="text-blue-500" /> Vendas de Ingressos
                    </label>
                    <input 
                      type="number" 
                      value={formData.ingressos || ''} 
                      onChange={e => setFormData({...formData, ingressos: Number(e.target.value)})} 
                      className="w-full bg-slate-50 border-slate-200 border-2 rounded-2xl p-4 focus:border-blue-500 transition-all outline-none font-medium text-lg"
                      required 
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase flex items-center gap-2 tracking-wider">
                      <Zap size={14} className="text-amber-500" /> Vendas Gravações
                    </label>
                    <input 
                      type="number" 
                      value={formData.gravacao || ''} 
                      onChange={e => setFormData({...formData, gravacao: Number(e.target.value)})} 
                      className="w-full bg-slate-50 border-slate-200 border-2 rounded-2xl p-4 focus:border-amber-500 transition-all outline-none font-medium text-lg"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase flex items-center gap-2 tracking-wider">
                      <MessageSquare size={14} className="text-emerald-500" /> Entradas WhatsApp
                    </label>
                    <input 
                      type="number" 
                      value={formData.whatsapp || ''} 
                      onChange={e => setFormData({...formData, whatsapp: Number(e.target.value)})} 
                      className="w-full bg-slate-50 border-slate-200 border-2 rounded-2xl p-4 focus:border-emerald-500 transition-all outline-none font-medium text-lg"
                    />
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <label className="text-xs font-bold text-slate-500 uppercase flex items-center gap-2 tracking-wider">
                      <ClipboardCheck size={14} className="text-purple-500" /> Pesquisas Respondidas
                    </label>
                    <input 
                      type="number" 
                      value={formData.pesquisas || ''} 
                      onChange={e => setFormData({...formData, pesquisas: Number(e.target.value)})} 
                      className="w-full bg-slate-50 border-slate-200 border-2 rounded-2xl p-4 focus:border-purple-500 transition-all outline-none font-medium text-lg"
                    />
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <label className="text-xs font-bold text-slate-500 uppercase flex items-center gap-2 tracking-wider">
                      <Info size={14} className="text-slate-400" /> Objeções & Notas
                    </label>
                    <textarea 
                      value={formData.objecoes} 
                      onChange={e => setFormData({...formData, objecoes: e.target.value})} 
                      className="w-full bg-slate-50 border-slate-200 border-2 rounded-2xl p-4 focus:border-slate-400 transition-all outline-none font-medium min-h-[100px] resize-none"
                      placeholder="Descreva pontos qualitativos do dia..."
                    ></textarea>
                  </div>
                </div>

                <button 
                  type="submit" 
                  disabled={isSubmitting}
                  className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white p-5 rounded-2xl font-bold text-lg shadow-xl shadow-blue-100 flex items-center justify-center gap-3 transition-all active:scale-[0.98]"
                >
                  {isSubmitting ? <div className="w-6 h-6 border-3 border-white/30 border-t-white rounded-full animate-spin"></div> : <><Save size={24} /> SALVAR REGISTRO</>}
                </button>
              </form>
            </section>

            <aside className="lg:col-span-4 space-y-6">
              <div className="bg-slate-900 text-white p-8 rounded-3xl shadow-2xl relative overflow-hidden">
                <h3 className="text-sm font-bold text-slate-400 uppercase tracking-widest mb-6 flex items-center gap-2">
                  <TrendingUp size={14} className="text-blue-400" /> Acumulado Geral
                </h3>
                
                {dashboardStats ? (
                  <div className="space-y-8">
                    <div>
                      <p className="text-4xl font-black mb-1">{dashboardStats.totalVendas}</p>
                      <p className="text-xs text-slate-400 font-bold uppercase">Total de Ingressos</p>
                    </div>

                    <div className="space-y-5">
                      <div className="space-y-2">
                        <div className="flex justify-between text-[10px] font-bold uppercase">
                          <span className="text-slate-400">Conversão Upsell</span>
                          <span className="text-amber-400">{dashboardStats.upsellRate}%</span>
                        </div>
                        <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                          <div className="h-full bg-amber-400 transition-all duration-1000" style={{width: `${dashboardStats.upsellRate}%`}}></div>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="flex justify-between text-[10px] font-bold uppercase">
                          <span className="text-slate-400">Adesão WhatsApp</span>
                          <span className="text-emerald-400">{dashboardStats.waRate}%</span>
                        </div>
                        <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                          <div className="h-full bg-emerald-500 transition-all duration-1000" style={{width: `${dashboardStats.waRate}%`}}></div>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="flex justify-between text-[10px] font-bold uppercase">
                          <span className="text-slate-400">Engajamento Pesquisa</span>
                          <span className="text-purple-400">{dashboardStats.surveyRate}%</span>
                        </div>
                        <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                          <div className="h-full bg-purple-500 transition-all duration-1000" style={{width: `${dashboardStats.surveyRate}%`}}></div>
                        </div>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-slate-800 flex items-center gap-2 text-slate-500">
                      <Clock size={14} />
                      <span className="text-[10px] font-bold uppercase">Sincronizado: {dashboardStats.lastDay.split('-').reverse().join('/')}</span>
                    </div>
                  </div>
                ) : (
                  <div className="py-12 text-center text-slate-500 text-sm italic">Sem dados registrados.</div>
                )}
              </div>
            </aside>
          </div>
        ) : (
          <div className="space-y-10 animate-in fade-in duration-500">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
               <StatCard icon={Users} label="Total Vendas" value={dashboardStats?.totalVendas || 0} color="bg-blue-600" />
               <StatCard icon={Zap} label="Taxa Upsell" value={dashboardStats?.upsellRate || 0} suffix="%" color="bg-amber-500" />
               <StatCard icon={MessageSquare} label="Adesão WA" value={dashboardStats?.waRate || 0} suffix="%" color="bg-emerald-500" />
               <StatCard icon={ClipboardCheck} label="Engaj. Pesquisa" value={dashboardStats?.surveyRate || 0} suffix="%" color="bg-purple-600" />
            </div>

            <section className="bg-white p-8 rounded-3xl shadow-sm border border-slate-200">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-12">
                <div>
                  <h3 className="text-xl font-bold flex items-center gap-2 text-slate-900">
                    <TrendingUp className="text-blue-600" /> Tendência de Funil (Eixos X/Y)
                  </h3>
                  <p className="text-xs font-medium text-slate-400 mt-1 uppercase tracking-widest">Acompanhamento de longo prazo das métricas diárias</p>
                </div>
                <div className="grid grid-cols-2 md:flex gap-4 text-[10px] font-bold uppercase tracking-tight">
                   <div className="flex items-center gap-2"><div className="w-2.5 h-2.5 bg-blue-600 rounded-full"></div> Ingressos</div>
                   <div className="flex items-center gap-2"><div className="w-2.5 h-2.5 bg-amber-400 rounded-full"></div> Upsell</div>
                   <div className="flex items-center gap-2"><div className="w-2.5 h-2.5 bg-emerald-500 rounded-full"></div> WA</div>
                   <div className="flex items-center gap-2"><div className="w-2.5 h-2.5 bg-purple-500 rounded-full"></div> Pesquisa</div>
                </div>
              </div>

              <LineChart data={history} />
            </section>

            <section className="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="p-6 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
                <h3 className="font-bold text-slate-900 uppercase tracking-wider text-sm">Histórico Detalhado</h3>
                <span className="text-[10px] bg-white border border-slate-200 px-3 py-1 rounded-full font-bold text-slate-500 tracking-widest uppercase">{history.length} REGISTROS</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-white border-b border-slate-100">
                    <tr>
                      <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Data</th>
                      <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center">Vendas</th>
                      <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center text-amber-500">Upsell</th>
                      <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center text-emerald-500">WhatsApp</th>
                      <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center text-purple-500">Pesquisa</th>
                      <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-right text-rose-500">Ação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                    {history.slice().reverse().map((day) => (
                      <tr key={day.id} className="hover:bg-slate-50 transition-colors group">
                        <td className="px-6 py-5 font-bold text-slate-900">{day.date.split('-').reverse().join('/')}</td>
                        <td className="px-6 py-5 text-center"><span className="bg-blue-50 text-blue-700 px-3 py-1 rounded-lg font-black text-sm">{day.ingressos}</span></td>
                        <td className="px-6 py-5 text-center font-bold text-amber-600 text-sm">{((day.gravacao/day.ingressos)*100 || 0).toFixed(1)}%</td>
                        <td className="px-6 py-5 text-center font-bold text-emerald-600 text-sm">{((day.whatsapp/day.ingressos)*100 || 0).toFixed(1)}%</td>
                        <td className="px-6 py-5 text-center font-bold text-purple-600 text-sm">{((day.pesquisas/day.ingressos)*100 || 0).toFixed(1)}%</td>
                        <td className="px-6 py-5 text-right">
                          <button onClick={() => deleteRecord(day.id)} className="p-2 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-all"><Trash2 size={16} /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}
      </main>

      <footer className="max-w-7xl mx-auto px-8 py-12 text-center">
         <p className="text-slate-400 text-[10px] font-bold uppercase tracking-[0.2em] flex items-center justify-center gap-2">
           <Zap size={12} className="text-amber-400" />
           Torre de Controle — Performance e Dados
         </p>
      </footer>
    </div>
  );
}