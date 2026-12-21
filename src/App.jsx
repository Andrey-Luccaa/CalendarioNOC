import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert, Avatar, Box, Button, Chip, Dialog, DialogActions, DialogContent,
  DialogTitle, Divider, Drawer, IconButton, MenuItem, Select, Snackbar, Stack,
  Switch, TextField, Tooltip, Typography, ThemeProvider, createTheme, CssBaseline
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
    {date:addDays(easter,-2), name:'Paixão de Cristo'},
    {date:new Date(year,3,21), name:'Tiradentes'},
    {date:new Date(year,4,1), name:'Dia Mundial do Trabalho'},
    {date:new Date(year,8,7), name:'Independência do Brasil'},
    {date:new Date(year,9,12), name:'Nossa Senhora Aparecida'},
    {date:new Date(year,10,2), name:'Finados'},
    {date:new Date(year,10,15), name:'Proclamação da República'},
    {date:new Date(year,10,20), name:'Dia Nacional de Zumbi e da Consciência Negra'},
    {date:new Date(year,11,25), name:'Natal'},
    // Feriados de Salvador/BA
    {date:new Date(year,5,24), name:'São João'},
    {date:new Date(year,6,2), name:'Independência da Bahia'},
    {date:new Date(year,11,8), name:'N. Sra. da Conceição da Praia'},
  ];
};

const holidayFor = (date) => getBrazilHolidays(date.getFullYear()).find(h => fmtKey(h.date) === fmtKey(date)) || null;

const defaults = {
  team: [
    {id:'andrey', name:'Andrey', color:'#16c8ff', active:true},
    {id:'vinicius', name:'Vinicius', color:'#ff4f81', active:true},
    {id:'jonatas', name:'Jonatas', color:'#42d392', active:true},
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

// [efeito, cor 1, cor 2, enfeites]
const THEMES = {
  'Confraternização Universal': ['fireworks','#312e81','#0b1026',['🥂','✨']],
  'Paixão de Cristo': ['float','#6b21a8','#2e1065',['✝️','🕊️']],
  'Tiradentes': ['float','#15803d','#854d0e',['🇧🇷','📜']],
  'Dia Mundial do Trabalho': ['float','#c2410c','#7c2d12',['🛠️','👷']],
  'São João': ['flags','#b45309','#7f1d1d',['🔥','🌽','🪗']],
  'Independência da Bahia': ['float','#1d4ed8','#b91c1c',['🎺','⭐']],
  'Independência do Brasil': ['float','#15803d','#a16207',['🇧🇷','🎆']],
  'Nossa Senhora Aparecida': ['float','#1e40af','#172554',['👑','🙏','✨']],
  'Finados': ['float','#475569','#1e293b',['🕯️','🌼']],
  'Proclamação da República': ['float','#166534','#1e3a8a',['🇧🇷','⭐']],
  'Dia Nacional de Zumbi e da Consciência Negra': ['float','#166534','#7f1d1d',['✊🏿','🥁']],
  'N. Sra. da Conceição da Praia': ['float','#0369a1','#0c4a6e',['🌊','⛵','🙏']],
  'Natal': ['snow','#b91c1c','#14532d',['🎄','🎁','⛄']],
};

function HolidayFx({theme}) {
  const [effect,,,icons] = theme;
  return <span className={`fx fx-${effect}`} aria-hidden="true">
    {effect==='snow' && Array.from({length:14},(_,i)=><i key={i} style={{left:`${(i*37)%100}%`,animationDelay:`-${(i*0.7)%5}s`,animationDuration:`${3+i%4}s`}}>❄</i>)}
    {effect==='fireworks' && [[20,25,'#facc15'],[75,35,'#f472b6'],[50,70,'#22d3ee']].map(([x,y,c],i)=><em key={c} style={{left:`${x}%`,top:`${y}%`,color:c,animationDelay:`${i*0.6}s`}}/>)}
    {effect==='flags' && <u/>}
    <span className="fx-icons">{icons.map(x=><b key={x}>{x}</b>)}</span>
  </span>;
}

function App() {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const [view, setView] = useState(new Date(now.getFullYear(), now.getMonth(), 1));
  const [data, setData] = useState(defaults);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [dark, setDark] = useState(() => {
    const saved = localStorage.getItem('escala-theme');
    if (saved) return saved === 'dark';
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? true;
  });
  const [selected, setSelected] = useState(null);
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
  const holidayCount = monthDays.filter(d=>holidayFor(d)).length;

  function setMark(date, id, code) {
    const key = fmtKey(date);
    persist({...data, marks: {...data.marks, [key]: {...data.marks[key], [id]: code}}}, '');
  }

  async function login() {
    try { await signInWithPopup(auth, googleProvider); }
    catch (err) { setError(err.message); }
  }

  return <ThemeProvider theme={muiTheme}><CssBaseline/><Box className={dark ? 'app dark' : 'app light'}>
    <header>
      <Box><Typography variant="h5" fontWeight={800}>Escala de Hora Extra</Typography><Typography className="muted">Painel inteligente da equipe · v9.0</Typography></Box>
      <Stack direction="row" spacing={1} alignItems="center">
        <Chip icon={<CheckCircle/>} label={loading?'Conectando...':'Sincronizado'} color={loading?'default':'success'} variant="outlined" />
        <Tooltip title={dark?'Ativar tema claro':'Ativar tema escuro'}><IconButton className="theme-toggle" onClick={()=>setDark(v=>!v)} aria-label="Alternar tema">{dark?<LightMode/>:<DarkMode/>}</IconButton></Tooltip>
        {user ? <Button startIcon={<Logout/>} onClick={()=>signOut(auth)} variant="outlined">Sair</Button> : <Button startIcon={<Login/>} onClick={login} variant="contained">Entrar</Button>}
      </Stack>
    </header>

    <main>
      <section className="calendar-card">
        <div className="calendar-toolbar">
          <Stack direction="row" spacing={1} alignItems="center">
            <IconButton onClick={()=>setView(new Date(view.getFullYear(),view.getMonth()-1,1))}><ChevronLeft/></IconButton>
            <Typography variant="h5" textTransform="capitalize" fontWeight={750}>{monthLabel}</Typography>
            <IconButton onClick={()=>setView(new Date(view.getFullYear(),view.getMonth()+1,1))}><ChevronRight/></IconButton>
          </Stack>
          <Button startIcon={<Today/>} onClick={()=>setView(new Date(now.getFullYear(),now.getMonth(),1))}>Hoje</Button>
        </div>
        <div className="summary-strip">
          <div><strong>{extraDaysCount}</strong><span>Dias com extra</span></div>
          <div><strong>{holidayCount}</strong><span>Feriados</span></div>
          <div><strong>{extraToday || '—'}</strong><span>Hora extra hoje</span></div>
        </div>
        <div className="calendar-scroll">
        <div className="weekdays">{['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].map(x=><div key={x}>{x}</div>)}</div>
        <div className="calendar-grid">
          {cells.map(date=>{
            const key=fmtKey(date); const h=holidayFor(date);
            const theme=h&&THEMES[h.name]; const outside=date.getMonth()!==view.getMonth(); const isToday=key===fmtKey(today);
            return <button key={key} className={`day ${outside?'outside':''} ${isToday?'today':''} ${h?'holiday-day':''}`} onClick={()=>setSelected(date)} style={theme?{'--h1':theme[1],'--h2':theme[2]}:undefined}>
              {theme&&<HolidayFx theme={theme}/>}
              <span className="day-number">{date.getDate()}</span>
              <div className="events">
                {h&&<div className="holiday-badge" title={h.name}><b>Feriado</b><span>{h.name}</span></div>}
                {GROUPS.map(([code,title])=>{const list=active.filter(p=>markOf(date,p.id)===code); if(!list.length)return null;
                  return <div key={code} className={`group group-${code}`}><b>{title}</b>{list.map(p=><span key={p.id}><i style={{background:p.color}}/>{p.name}</span>)}</div>})}
              </div>
            </button>
          })}
        </div>
        </div>
      </section>

      <aside>
        <div className="panel hero-panel">
          <span className="eyebrow">HOJE · {ptDate(today)}</span>
          <Typography variant="h5" fontWeight={900}>{extraToday || 'Sem hora extra marcada'}</Typography>
          <Typography className="muted">Trabalhando: {active.filter(p=>['T','H'].includes(markOf(today,p.id))).map(p=>p.name).join(', ') || 'ninguém marcado'}</Typography>
          <div className="access-pill">{user ? (isAdmin?'● Administrador conectado':'● Somente visualização') : '● Visualização pública'}</div>
        </div>
        <div className="panel">
          <Stack direction="row" justifyContent="space-between" alignItems="center"><Typography variant="h6" fontWeight={800}>Equipe</Typography>{isAdmin&&<IconButton onClick={()=>setTeamOpen(true)}><Edit/></IconButton>}</Stack>
          <Stack spacing={1.2} mt={2}>{data.team.map(p=><Stack key={p.id} direction="row" spacing={1.3} alignItems="center"><Avatar sx={{width:28,height:28,bgcolor:p.color}}>{p.name[0]}</Avatar><Typography>{p.name}</Typography>{!p.active&&<Chip size="small" label="Inativo"/>}</Stack>)}</Stack>
        </div>
        {isAdmin&&<Stack spacing={1}>
          <Button fullWidth variant="outlined" startIcon={<AdminPanelSettings/>} onClick={()=>setAdminsOpen(true)}>Gerenciar administradores</Button>
        </Stack>}
      </aside>
    </main>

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
