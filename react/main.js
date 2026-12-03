import './style.css';
import {Auth} from './data/auth.js';
import {Insights} from './data/insights.js';
import {createRoot} from 'react-dom/client';
import {h,useState,useEffect,S,Brand,button,link,InsightsList} from './components.js';
import {Dashboard,Expenses,Analytics} from './expense-pages.js';
import {Goals,Login,Setup} from './account-pages.js';
import {readRoute} from './model.js';
import {TrackerContext,useTracker} from './context.js';

const navigation=[['dashboard','Dashboard'],['expenses','Expenses'],['analytics','Analytics'],['goals','Goals']];
const route=()=>readRoute(window.location);
function Header({active}) {
  const {session,profile,onLogout} = useTracker();
  const [menu,setMenu] = useState(false);
  const [alerts,setAlerts] = useState(false);
  const items=Insights.generate();
  useEffect(()=>{setMenu(false);setAlerts(false);},[active]);
  return h('header',{className:'header'},
    h('a',{href:'#dashboard',className:'brand-link'},h(Brand)),
    h('nav',{'aria-label':'Main navigation'},navigation.map(([id,label])=>h('a',{
      href:'#'+id,key:id,'aria-current':active===id?'page':undefined},label))),
    h('div',{className:'actions'},
      h('div',{className:'user-menu'},
        button('Insights'+(items.length?' ('+items.length+')':''),()=>{setAlerts(!alerts);setMenu(false);},'secondary',{'aria-expanded':alerts}),
        alerts && h('div',{className:'menu alerts'},h(InsightsList,{items}))),
      h('div',{className:'user-menu'},
      button(profile.name||session.name,()=>{setMenu(!menu);setAlerts(false);},'secondary',{'aria-expanded':menu}),
      menu && h('div',{className:'menu'},
        link('Edit profile and budget','#setup/edit'),
        session.guest && button('Create an account',()=>onLogout('login/signup')),
        button('Sign out',()=>onLogout())))));
}
function Tracker() {
  const [screen,setScreen] = useState(route);
  const [session,setSession] = useState(()=>Auth.getSession());
  const [profile,setProfile] = useState(()=>Auth.getSession()?S().getProfile():null);
  const [notice,setNotice] = useState('');
  function refresh(){
    const next=Auth.getSession();
    setSession(next);
    setProfile(next?S().getProfile():null);
  }
  function go(path){
    if(window.location.hash!=='#'+path)window.location.hash=path;
    setScreen(route());
  }
  useEffect(()=>{
    const change=()=>setScreen(route());
    const sync=()=>refresh();
    window.addEventListener('hashchange',change);
    window.addEventListener('storage',sync);
    return ()=>{
      window.removeEventListener('hashchange',change);
      window.removeEventListener('storage',sync);
    };
  },[]);
  const onLogout=(path='login')=>{
    if(!Auth.logout().ok){setNotice('Could not sign out. Check your browser storage settings.');return;}
    setNotice('');
    refresh();
    go(path);
  };
  const onLogin=()=>{
    refresh();
    go(S().getProfile()?.onboarded?'dashboard':'setup');
  };
  const onFinish=(message)=>{refresh();setNotice(message);go('dashboard');};
  const active=screen.name==='login'||screen.name==='setup'?'dashboard':screen.name;
  useEffect(()=>{
    const title=!session?'Log in':(!profile?.onboarded||screen.name==='setup')?'Setup':navigation.find(([id])=>id===active)?.[1];
    document.title=(title||'Dashboard')+' · SpendSmart';
  },[active,session,profile?.onboarded,screen.name]);
  const shared={session,profile,refresh,onLogout};
  const workspace = !session
    ? h(Login,{action:screen.name==='login'?screen.action:undefined,onLogin})
    : (!profile?.onboarded || screen.name==='setup')
      ? h(Setup,{key:'setup:'+(session.userId||'guest'),profile,session,onFinish,action:screen.action})
      : h('div',{className:'shell'},
          h('a',{className:'skip',href:'#main-content',onClick:e=>{e.preventDefault();document.getElementById('main-content')?.focus();}},'Skip to content'),
          h(Header,{active}),
          h('main',{id:'main-content',tabIndex:-1,className:'workspace'},
            notice&&h('p',{role:'status'},notice,' ',button('Dismiss',()=>setNotice(''))),
            active==='expenses'?h(Expenses,{action:screen.action}):active==='analytics'?h(Analytics):
              active==='goals'?h(Goals,{action:screen.action}):h(Dashboard)));
  return h(TrackerContext.Provider,{value:shared},workspace);
}
createRoot(document.getElementById('root')).render(h(Tracker));
