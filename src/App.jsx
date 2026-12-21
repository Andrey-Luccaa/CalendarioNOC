import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert, Avatar, Box, Button, Chip, Dialog, DialogActions, DialogContent,
  DialogTitle, Divider, Drawer, IconButton, MenuItem, Select, Snackbar, Stack,
  Switch, Menu, TextField, Tooltip, Typography, ThemeProvider, createTheme, CssBaseline
} from '@mui/material';
import {
  Add, ChevronLeft, ChevronRight, Close, DarkMode, Delete, Edit,
  LightMode, Login, Logout, RestartAlt, Save, Today, CheckCircle, DoNotDisturbAlt, AdminPanelSettings
} from '@mui/icons-material';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { collection, deleteDoc, doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import { ADMIN_EMAILS, auth, db, googleProvider } from './firebase';

const DOC_REF = doc(db, 'escala', 'principal');
const ADMINS_REF = collection(db, 'admins');
const fmtKey = (d) => [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
const parseKey = (k) => { const [y,m,d]=k.split('-').map(Number); return new Date(y,m-1,d); };
const ptDate = (d) => d.toLocaleDateString('pt-BR', {day:'2-digit',month:'2-digit',year:'numeric'});
const uid = () => crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
const easterSunday = (year) => {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
};

const addDays = (date, days) => {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
};

const getBrazilHolidays = (year) => {
  const easter = easterSunday(year);
  return [
    {date:new Date(year,0,1), name:'Confraternização Universal'},
    {date:addDays(easter,-2), name:'Sexta-Feira Santa'},
    {date:new Date(year,3,21), name:'Tiradentes'},
    {date:new Date(year,4,1), name:'Dia do Trabalhador'},
    {date:new Date(year,8,7), name:'Independência do Brasil'},
    {date:new Date(year,9,12), name:'N. Sra. Aparecida'},
    {date:new Date(year,10,2), name:'Finados'},
    {date:new Date(year,10,15), name:'Proclamação da República'},
    {date:new Date(year,10,20), name:'Consciência Negra'},
    {date:new Date(year,11,25), name:'Natal'},
    // Salvador/BA e datas móveis
    {date:addDays(easter,-48), name:'Carnaval', badge:'PONTO FACULTATIVO'},
    {date:addDays(easter,-47), name:'Carnaval', badge:'PONTO FACULTATIVO'},
    {date:easter, name:'Páscoa', badge:'DATA COMEMORATIVA'},
    {date:addDays(easter,60), name:'Corpus Christi'},
    {date:new Date(year,5,24), name:'São João'},
    {date:new Date(year,6,2), name:'Independência da Bahia'},
    {date:new Date(year,11,8), name:'N. Sra. da Conceição da Praia'},
  ];
};

const holidayFor = (date) => getBrazilHolidays(date.getFullYear()).find(h => fmtKey(h.date) === fmtKey(date)) || null;

const defaults = {
  team: [
    {id:'andrey', name:'Andrey', color:'#22c55e', active:true},
    {id:'vinicius', name:'Vinicius', color:'#a855f7', active:true},
    {id:'jonatas', name:'Jonatas', color:'#ef4444', active:true},
    {id:'nerivaldo', name:'Nerivaldo', color:'#f97316', active:true},
  ],
  marks: {},
};

function mergeData(value) {
  return {
    ...defaults,
    ...(value || {}),
    team: Array.isArray(value?.team) && value.team.length ? value.team : defaults.team,
    marks: value?.marks || {},
  };
}

const GROUPS = [['H', 'Hora extra'], ['T', 'Trabalha'], ['F', 'Folga']];
const OPTIONS = [['', 'Sem marcação'], ['T', 'Trabalha'], ['H', 'Trabalha + hora extra'], ['F', 'Folga']];

// nome: [cor da barra, segunda cor, efeito]
const THEME = {
  'Natal':['#e11d48','#9f1239'], 'Confraternização Universal':['#6366f1','#4338ca'],
  'N. Sra. da Conceição da Praia':['#3b82f6','#1d4ed8'],
  'Carnaval':['#d946ef','#f59e0b','confetti'], 'Sexta-Feira Santa':['#6b2a5b','#4a1d45','beam'],
  'Páscoa':['#fde68a','#6ee7b7','easter'], 'Tiradentes':['#4d7c0f','#ca8a04','monument'],
  'Dia do Trabalhador':['#f97316','#f59e0b','sunrise'], 'Corpus Christi':['#3730a3','#4f46e5','carpet'],
  'São João':['#ea580c','#c2410c','fire'], 'Independência da Bahia':['#2563eb','#be123c','lighthouse'],
  'Independência do Brasil':['#10b981','#059669','aurora'], 'N. Sra. Aparecida':['#38bdf8','#0ea5e9','stars'],
  'Finados':['#94a3b8','#1e3a5f','candles'], 'Proclamação da República':['#6b8e23','#ca8a04','arch'],
  'Consciência Negra':['#c2603a','#b08d57','afro'],
};
const line = (d, c, o=.4) => <path d={d} fill="none" stroke={c} strokeOpacity={o} strokeWidth="1" vectorEffect="non-scaling-stroke"/>;
const star = (x, y, r) => <path key={`${x}-${y}`} fill="#fde68a" fillOpacity=".7" d={`M${x} ${y-r}l${r*.3} ${r*.7}l${r*.7} ${r*.3}l-${r*.7} ${r*.3}l-${r*.3} ${r*.7}l-${r*.3} -${r*.7}l-${r*.7} -${r*.3}l${r*.7} -${r*.3}z`}/>;
const svg = children => <svg className="sky" viewBox="0 0 100 100" preserveAspectRatio="none">{children}</svg>;

const dots = (n, cls) => Array.from({length:n},(_,i)=><i key={i} className={cls} style={{left:`${(i*37+9)%97}%`,top:`${(i*53+7)%85}%`,animationDelay:`-${(i*0.7)%6}s`}}/>);

function Effect({type}) {
  switch (type) {
    case 'confetti': return <>{dots(16,'confetti')}{dots(6,'bokeh')}{svg(<>{line('M0 70C25 40 50 95 100 55','#e879f9',.6)}{line('M0 85C35 60 65 100 100 72','#fbbf24',.6)}</>)}</>;
    case 'beam': return <><span className="beam"/><span className="mist"/></>;
    case 'easter': return <>{dots(10,'gold')}{svg(<g style={{filter:'drop-shadow(0 0 3px #fde68a)'}}>{line('M70 90L64 52L68 34L75 50L76 90','#fde68a',.9)}{line('M80 90L82 50L90 36L92 56L84 90','#a7f3d0',.9)}</g>)}</>;
    case 'monument': return <><span className="diag"/>{svg(<>{line('M62 100L67 45L70 36L73 45L78 100','#eab308',.7)}{line('M54 100H86M58 94H82','#eab308',.5)}</>)}</>;
    case 'sunrise': return <><span className="sunrise"/>{dots(10,'metal')}</>;
    case 'carpet': return <span className="carpet"/>;
    case 'fire': return <>{dots(14,'ember')}{svg(<>{line('M0 3Q50 18 100 3','#fed7aa')}{[8,22,36,50,64,78,92].map((x,i)=><path key={x} d={`M${x-4} ${5+(3-Math.abs(i-3))*2}h8l-4 9z`} fill={['#f97316','#facc15','#38bdf8'][i%3]} opacity=".5"/>)}<path d="M76 92q-9-10 1-24q0 9 5 11q1-7 5-10q7 15-2 23z" fill="#fb923c" opacity=".8"/>{line('M68 96L94 88M68 88L94 96','#fdba74',.8)}</>)}</>;
    case 'lighthouse': return <><span className="bahia"/>{svg(<>{line('M0 86H100','#93c5fd')}{line('M76 86L78 56H84L86 86M77 56V50H85V56M77 50L81 45L85 50','#fecaca',.8)}{line('M76 52L40 40M86 52L100 46','#fff',.3)}{line('M0 93Q30 89 60 93T100 92','#fb7185')}</>)}</>;
    case 'aurora': return <><span className="aurora"/><span className="aurora gold-wave"/></>;
    case 'stars': return <><span className="halo"/>{svg([[76,22,7],[88,48,4],[62,70,3],[40,18,3],[84,80,5]].map(p=>star(...p)))}</>;
    case 'candles': return <><span className="mist"/>{dots(8,'candle')}</>;
    case 'arch': return <>{dots(10,'gold')}{svg(<>{line('M50 100V66Q62 46 74 66V100M74 66Q86 46 98 66V100','#d9f99d')}{line('M46 62H100M46 57H100','#fde68a')}</>)}</>;
    case 'afro': return <><span className="sunrise amber"/><span className="afro"/></>;
    default: return null;
  }
}

function Deco({name}) {
  return <span className="deco" aria-hidden="true">
    <Effect type={THEME[name]?.[2]}/>
    {name==='Natal' && <>{dots(22,'snow')}<svg viewBox="0 0 160 50" preserveAspectRatio="none">
      {[[14,34],[34,22],[52,12],[112,16],[132,36],[150,26]].map(([x,h])=><path key={x} fill="#1b0a10" d={`M${x} ${50-h}l${h/4} ${h*.45}h-${h/10}l${h/4} ${h*.45}h-${h*.8}l${h/4} -${h*.45}h-${h/10}z`}/>)}
      {[10,19,31,38,52,108,116,134,147].map((x,i)=><circle key={x} cx={x} cy={38+(i*5)%11} r="1" fill="#ffd27a"/>)}
    </svg></>}
    {name==='N. Sra. da Conceição da Praia' && <><span className="rays"/>{dots(9,'gold')}<svg viewBox="0 0 160 30" preserveAspectRatio="none">
      {[0,7,14].map(y=><path key={y} fill="none" stroke="#60a5fa" strokeOpacity={.55-y/50} d={`M0 ${12+y}Q40 ${y-2} 80 ${12+y}T160 ${12+y}`}/>)}
    </svg></>}
    {name==='Confraternização Universal' && <svg className="sky" viewBox="0 0 100 80">
      {[[72,24,22,'#fcd34d'],[42,16,13,'#a5b4fc'],[88,52,12,'#fcd34d']].map(([x,y,r,c],k)=><g key={k} className="burst" style={{transformOrigin:`${x}px ${y}px`,animationDelay:`${k*.8}s`}}>
        {Array.from({length:14},(_,i)=>{const t=i*Math.PI/7; return <line key={i} x1={x+Math.cos(t)*r*.35} y1={y+Math.sin(t)*r*.35} x2={x+Math.cos(t)*r} y2={y+Math.sin(t)*r} stroke={c} strokeWidth=".8" strokeLinecap="round" strokeDasharray="4 2"/>})}
      </g>)}
    </svg>}
  </span>;
}

function App() {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const [view, setView] = useState(new Date(now.getFullYear(), now.getMonth(), 1));
  const [data, setData] = useState(defaults);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const dark = true;
  const [selected, setSelected] = useState(null);
  const [hidden, setHidden] = useState([]);
  const [search, setSearch] = useState(null);
  const [menu, setMenu] = useState(null);
  const [teamOpen, setTeamOpen] = useState(false);
  const [adminsOpen, setAdminsOpen] = useState(false);
  const [admins, setAdmins] = useState([]);
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');

  const normalizedUserEmail = user?.email?.trim().toLowerCase() || '';
  const isBootstrapAdmin = ADMIN_EMAILS.map(e=>e.trim().toLowerCase()).includes(normalizedUserEmail);
  const isAdmin = isBootstrapAdmin || admins.some(item => item.email === normalizedUserEmail && item.active !== false);

  const muiTheme = useMemo(() => createTheme({
    palette: {
      mode: dark ? 'dark' : 'light',
      primary: { main: dark ? '#22d3ee' : '#0284c7' },
      success: { main: '#10b981' },
      background: {
        default: dark ? '#030507' : '#eef5f9',
        paper: dark ? '#0a0f14' : '#ffffff',
      },
      text: {
        primary: dark ? '#f8fbff' : '#10212d',
        secondary: dark ? '#91a2af' : '#607481',
      },
    },
    shape: { borderRadius: 14 },
    typography: { fontFamily: 'Inter, system-ui, -apple-system, Segoe UI, sans-serif' },
    components: {
      MuiButton: { styleOverrides: { root: { textTransform: 'none', fontWeight: 800 } } },
      MuiDialog: { styleOverrides: { paper: { borderRadius: 22 } } },
      MuiTooltip: { styleOverrides: { tooltip: { fontSize: 12 } } },
    },
  }), [dark]);

  useEffect(() => onAuthStateChanged(auth, setUser), []);
  useEffect(() => {
    localStorage.setItem('escala-theme', dark ? 'dark' : 'light');
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }, [dark]);
  useEffect(() => onSnapshot(DOC_REF, (snap) => {
    const next = snap.exists() ? mergeData(snap.data()) : defaults;
    setData(next); setLoading(false);
  }, (err) => { setError(`Erro ao carregar o Firestore: ${err.message}`); setLoading(false); }), []);
  useEffect(() => onSnapshot(ADMINS_REF, (snapshot) => {
    setAdmins(snapshot.docs.map(item => ({
      id: item.id,
      email: (item.data().email || item.id).trim().toLowerCase(),
      ...item.data(),
    })).sort((a,b) => a.email.localeCompare(b.email)));
  }, (err) => setError(`Erro ao carregar administradores: ${err.message}`)), []);

  useEffect(() => {
    if (!user || !isBootstrapAdmin) return;
    ADMIN_EMAILS.forEach(async (email) => {
      const normalized = email.trim().toLowerCase();
      try {
        await setDoc(doc(db, 'admins', normalized), {
          email: normalized,
          active: true,
          bootstrap: true,
          updatedAt: serverTimestamp(),
          updatedBy: normalizedUserEmail,
        }, { merge: true });
      } catch (err) {
        setError(`Não foi possível inicializar os administradores: ${err.message}`);
      }
    });
  }, [user, isBootstrapAdmin, normalizedUserEmail]);

  async function persist(next, message='Alterações salvas') {
    if (!isAdmin) return setError('Somente o administrador pode editar.');
    try {
      const clean = {...next};
      delete clean.saturdayGroups;
      await setDoc(DOC_REF, {...clean, updatedAt: serverTimestamp(), updatedBy: user.email, appVersion:'9.0.0'}, {merge:false});
      setToast(message);
    } catch (err) { setError(err.message); }
  }

  const cells = useMemo(() => {
    const first = new Date(view.getFullYear(),view.getMonth(),1);
    const start = new Date(first); start.setDate(1-first.getDay());
    return Array.from({length:42},(_,i)=>{ const d=new Date(start); d.setDate(start.getDate()+i); return d; });
  }, [view]);
  const monthLabel = view.toLocaleDateString('pt-BR',{month:'long',year:'numeric'});
  const active = data.team.filter(p=>p.active);
  const markOf = (date, id) => data.marks[fmtKey(date)]?.[id] || '';
  const extraToday = active.filter(p=>markOf(today,p.id)==='H').map(p=>p.name).join(' + ');
  const monthDays = cells.filter(d=>d.getMonth()===view.getMonth());
  const extraDaysCount = monthDays.filter(d=>active.some(p=>markOf(d,p.id)==='H')).length;
  const holidayCount = monthDays.filter(d=>holidayFor(d)&&!holidayFor(d).badge).length;

  function setMark(date, id, code) {
    const key = fmtKey(date);
    persist({...data, marks: {...data.marks, [key]: {...data.marks[key], [id]: code}}}, '');
  }

  async function login() {
    try { await signInWithPopup(auth, googleProvider); }
    catch (err) {
      const messages = {
        'auth/popup-blocked': 'O navegador bloqueou a janela de login. Libere os pop-ups deste site.',
        'auth/unauthorized-domain': `O domínio ${window.location.hostname} não está autorizado no Firebase.`,
      };
      setError(messages[err.code] || err.message);
    }
  }

  const shown = active.filter(p=>!hidden.includes(p.id) && p.name.toLowerCase().includes((search||'').toLowerCase()));
  const move = n => setView(new Date(view.getFullYear(),view.getMonth()+n,1));
  const title = monthLabel[0].toUpperCase()+monthLabel.slice(1);
  const run = fn => () => { setMenu(null); fn(); };

  return <ThemeProvider theme={muiTheme}><CssBaseline/><Box className="app dark nx">
    <div className="nx-bar">
      <button className="nx-btn" onClick={()=>move(-1)} aria-label="Mês anterior"><ChevronLeft fontSize="small"/></button>
      <button className="nx-btn" onClick={()=>move(1)} aria-label="Próximo mês"><ChevronRight fontSize="small"/></button>
      <h1>{title}</h1>
      <div className="nx-space"/>
      {active.map(p=><button key={p.id} className={`nx-pill ${hidden.includes(p.id)?'off':''}`} onClick={()=>setHidden(v=>v.includes(p.id)?v.filter(x=>x!==p.id):[...v,p.id])}><i style={{background:p.color}}/>{p.name}</button>)}
      <button className="nx-pill" onClick={()=>isAdmin?setTeamOpen(true):setHidden([])}>+ {isAdmin?'Adicionar filtro':'Mostrar todos'}</button>
      <button className="nx-btn" onClick={()=>setView(new Date(now.getFullYear(),now.getMonth(),1))}><Today fontSize="small"/> Hoje</button>
      {search!==null&&<input className="nx-input" autoFocus placeholder="Buscar pessoa" value={search} onChange={e=>setSearch(e.target.value)}/>}
      <button className="nx-btn" onClick={()=>setSearch(v=>v===null?'':null)} aria-label="Buscar">⌕</button>
      <label className="nx-btn">Mês<input className="nx-input" type="month" value={fmtKey(view).slice(0,7)} onChange={e=>e.target.value&&setView(parseKey(e.target.value+'-01'))}/></label>
      {user
        ? <button className="nx-btn" onClick={()=>signOut(auth)} title={user.email}><Logout fontSize="small"/> Sair</button>
        : <button className="nx-btn nx-login" onClick={login}><Login fontSize="small"/> Entrar com Google</button>}
      <button className="nx-btn" onClick={e=>setMenu(e.currentTarget)} aria-label="Configurações">⚙</button>
      <Menu anchorEl={menu} open={!!menu} onClose={()=>setMenu(null)}>
        {isAdmin&&<MenuItem onClick={run(()=>setTeamOpen(true))}>Equipe</MenuItem>}
        {isAdmin&&<MenuItem onClick={run(()=>setAdminsOpen(true))}>Administradores</MenuItem>}
        {!isAdmin&&<MenuItem disabled>Sem opções de administrador</MenuItem>}
      </Menu>
    </div>

    <div className="nx-kpis">
      {[['◷',extraDaysCount,'Dias com extra'],['▦',holidayCount,'Feriados'],['↗',extraToday||'—','Hora extra hoje']].map(([icon,v,label])=><div key={label}><em>{icon}</em><span><strong>{v}</strong><small>{label}</small></span></div>)}
    </div>

    <div className="nx-scroll"><div className="nx-grid">
      {['DOM','SEG','TER','QUA','QUI','SEX','SÁB'].map(x=><div key={x} className="nx-week">{x}</div>)}
      {cells.map(date=>{
        const key=fmtKey(date); const h=holidayFor(date); const isToday=key===fmtKey(today);
        return <button key={key} className={`nx-day ${date.getMonth()!==view.getMonth()?'outside':''} ${isToday?'today':''} ${h?'holiday':''}`} style={h?{'--h':THEME[h.name]?.[0],'--h2':THEME[h.name]?.[1]}:undefined} onClick={()=>setSelected(date)}>
          {h&&<Deco name={h.name}/>}
          <span className="nx-num">{date.getDate()}{isToday&&<b>HOJE</b>}</span>
          {h&&<><span className="nx-badge">{h.badge||'FERIADO'}</span><span className="nx-name">{h.name}</span></>}
          {GROUPS.map(([code,label])=>{const list=shown.filter(p=>markOf(date,p.id)===code); if(!list.length)return null;
            return <span key={code} className={`nx-card nx-${code}`}><small>{label}</small>{list.map(p=><span key={p.id}><i style={{background:p.color}}/>{p.name}</span>)}</span>})}
        </button>
      })}
    </div></div>

    <DayDialog date={selected} team={active} markOf={markOf} admin={isAdmin} onClose={()=>setSelected(null)} onChange={setMark}/>
    <TeamDialog open={teamOpen} data={data} onClose={()=>setTeamOpen(false)} onSave={async(team)=>{await persist({...data,team});setTeamOpen(false)}} />
    <AdminsDialog
      open={adminsOpen}
      admins={admins}
      bootstrapEmails={ADMIN_EMAILS}
      currentEmail={normalizedUserEmail}
      onClose={()=>setAdminsOpen(false)}
      onAdd={async(email)=>{
        const normalized=email.trim().toLowerCase();
        if(!normalized || !/^\S+@\S+\.\S+$/.test(normalized)) throw new Error('Informe um e-mail válido.');
        await setDoc(doc(db,'admins',normalized),{email:normalized,active:true,bootstrap:ADMIN_EMAILS.map(e=>e.toLowerCase()).includes(normalized),createdAt:serverTimestamp(),updatedAt:serverTimestamp(),updatedBy:normalizedUserEmail},{merge:true});
        setToast('Administrador adicionado');
      }}
      onRemove={async(email)=>{
        const normalized=email.trim().toLowerCase();
        if(ADMIN_EMAILS.map(e=>e.toLowerCase()).includes(normalized)) throw new Error('Este é um administrador principal e não pode ser removido pelo painel.');
        if(normalized===normalizedUserEmail) throw new Error('Você não pode remover o próprio acesso.');
        await deleteDoc(doc(db,'admins',normalized));
        setToast('Administrador removido');
      }}
    />
    <Snackbar open={!!toast} autoHideDuration={3000} onClose={()=>setToast('')} message={toast}/>
    <Snackbar open={!!error} autoHideDuration={6000} onClose={()=>setError('')}><Alert severity="error" onClose={()=>setError('')}>{error}</Alert></Snackbar>
  </Box></ThemeProvider>
}

function DayDialog({date,team,markOf,admin,onClose,onChange}) {
  return <Drawer anchor="right" open={!!date} onClose={onClose} PaperProps={{className:'day-drawer'}} BackdropProps={{className:'drawer-backdrop'}}>
    {date&&<Box className="drawer-shell">
      <Box className="drawer-head">
        <Box><span className="eyebrow">EDITAR ESCALA</span><Typography variant="h5" fontWeight={900}>{ptDate(date)}</Typography></Box>
        <IconButton onClick={onClose}><Close/></IconButton>
      </Box>
      <Box className="drawer-content">
        {!admin&&<Alert severity="info">Você está no modo de visualização.</Alert>}
        {holidayFor(date)&&<Alert severity="warning">{holidayFor(date).name}</Alert>}
        {team.map(p=><Box key={p.id} className="drawer-section">
          <Stack direction="row" spacing={1.3} alignItems="center" mb={1}><Avatar sx={{bgcolor:p.color,width:32,height:32}}>{p.name[0]}</Avatar><Typography fontWeight={900}>{p.name}</Typography></Stack>
          <Select fullWidth size="small" displayEmpty disabled={!admin} value={markOf(date,p.id)} onChange={e=>onChange(date,p.id,e.target.value)}>
            {OPTIONS.map(([v,t])=><MenuItem key={v} value={v}>{t}</MenuItem>)}
          </Select>
        </Box>)}
      </Box>
      <Box className="drawer-actions"><Box sx={{flex:1}}/><Button variant="contained" onClick={onClose}>Fechar</Button></Box>
    </Box>}
  </Drawer>
}

function TeamDialog({open,data,onClose,onSave}) {
  const [team,setTeam]=useState([]); useEffect(()=>{if(open)setTeam(data.team.map(x=>({...x})))},[open,data]);
  const add=()=>setTeam([...team,{id:uid(),name:'Novo integrante',color:'#f5b942',active:true}]);
  return <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm"><DialogTitle>Personalizar equipe</DialogTitle><DialogContent><Stack spacing={1.5} mt={1}>{team.map((p,i)=><Stack key={p.id} direction="row" spacing={1} alignItems="center"><input type="color" value={p.color} onChange={e=>setTeam(team.map(x=>x.id===p.id?{...x,color:e.target.value}:x))}/><TextField size="small" fullWidth value={p.name} onChange={e=>setTeam(team.map(x=>x.id===p.id?{...x,name:e.target.value}:x))}/><Switch checked={p.active} onChange={e=>setTeam(team.map(x=>x.id===p.id?{...x,active:e.target.checked}:x))}/><IconButton onClick={()=>setTeam(team.filter(x=>x.id!==p.id))}><Delete/></IconButton></Stack>)}</Stack><Button startIcon={<Add/>} onClick={add} sx={{mt:2}}>Adicionar integrante</Button></DialogContent><DialogActions><Button onClick={onClose}>Cancelar</Button><Button variant="contained" onClick={()=>onSave(team)}>Salvar</Button></DialogActions></Dialog>
}


function AdminsDialog({open,admins,bootstrapEmails,currentEmail,onClose,onAdd,onRemove}) {
  const [email,setEmail]=useState('');
  const [busy,setBusy]=useState(false);
  const [localError,setLocalError]=useState('');
  const bootstrapSet=new Set(bootstrapEmails.map(item=>item.trim().toLowerCase()));
  const rows=[...new Map([
    ...bootstrapEmails.map(item=>[item.trim().toLowerCase(),{email:item.trim().toLowerCase(),bootstrap:true,active:true}]),
    ...admins.map(item=>[item.email,{...item,bootstrap:item.bootstrap||bootstrapSet.has(item.email)}]),
  ]).values()].sort((a,b)=>a.email.localeCompare(b.email));

  useEffect(()=>{if(open){setEmail('');setLocalError('')}},[open]);

  const add=async()=>{
    setBusy(true);setLocalError('');
    try{await onAdd(email);setEmail('')}catch(err){setLocalError(err.message)}finally{setBusy(false)}
  };
  const remove=async(target)=>{
    setBusy(true);setLocalError('');
    try{await onRemove(target)}catch(err){setLocalError(err.message)}finally{setBusy(false)}
  };

  return <Dialog open={open} onClose={busy?undefined:onClose} fullWidth maxWidth="sm">
    <DialogTitle><Stack direction="row" spacing={1.2} alignItems="center"><AdminPanelSettings color="primary"/><span>Gerenciar administradores</span></Stack></DialogTitle>
    <DialogContent>
      <Typography className="muted" mb={2}>Adicione pessoas que poderão editar a escala. A alteração vale imediatamente, sem novo deploy.</Typography>
      {localError&&<Alert severity="error" sx={{mb:2}}>{localError}</Alert>}
      <Stack direction={{xs:'column',sm:'row'}} spacing={1} mb={2}>
        <TextField fullWidth size="small" label="E-mail Google" placeholder="nome@gmail.com" value={email} onChange={e=>setEmail(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')add()}} disabled={busy}/>
        <Button variant="contained" startIcon={<Add/>} onClick={add} disabled={busy||!email.trim()}>Adicionar</Button>
      </Stack>
      <Stack spacing={1}>
        {rows.map(item=><Box key={item.email} className="admin-row">
          <Avatar sx={{width:36,height:36,bgcolor:item.bootstrap?'primary.main':'success.main'}}>{item.email[0].toUpperCase()}</Avatar>
          <Box sx={{minWidth:0,flex:1}}><Typography fontWeight={800} noWrap>{item.email}</Typography><Typography variant="caption" className="muted">{item.bootstrap?'Administrador principal':'Administrador pelo Firestore'}{item.email===currentEmail?' · Você':''}</Typography></Box>
          {item.bootstrap?<Chip size="small" label="Principal" color="primary" variant="outlined"/>:<IconButton color="error" disabled={busy||item.email===currentEmail} onClick={()=>remove(item.email)} aria-label={`Remover ${item.email}`}><Delete/></IconButton>}
        </Box>)}
      </Stack>
    </DialogContent>
    <DialogActions><Button onClick={onClose} disabled={busy}>Fechar</Button></DialogActions>
  </Dialog>
}

export default App;
