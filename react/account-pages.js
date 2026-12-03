import {h,useState,useEffect,S,money,field,select,button,link,submit,card,empty,error,stat,Brand,progress} from './components.js';
import {useTracker} from './context.js';
import {Auth} from './data/auth.js';
const amountField = {type:'number',min:'0',max:'1000000000',step:'0.01'};
const positive = v=>Number.isFinite(Number(v))&&Number(v)>0&&Number(v)<=1e9;
const sum = values=>values.reduce((a,b)=>a+b,0);

export function Login({action,onLogin}){
  const signup=action==='signup';
  const [form,setForm]=useState({name:'',email:'',password:''});
  const [show,setShow]=useState(false);
  const [problem,setProblem]=useState('');
  const update=(k,v)=>setForm(prev=>({...prev,[k]:v}));
  useEffect(()=>setProblem(''),[action]);
  function handle(mode){
    const auth=Auth;
    const r=mode==='guest'?auth.loginAsGuest():mode==='signup'?auth.signup(form):auth.login(form);
    if(!r.ok){setProblem(r.message||'Could not start a session.');return;}
    onLogin();
  }
  useEffect(()=>{if(action==='guest')handle('guest');},[action]);
  return h('main',{className:'narrow flow'},h(Brand,{full:true}),
    h('h1',null,signup?'Create an account':'Welcome back'),
    empty('Track your student expenses, budgets, and savings in this browser.'),
    card(signup?'Sign up':'Log in',h('form',{className:'flow',onSubmit:e=>{e.preventDefault();handle(signup?'signup':'login');}},
      signup && field('Name',form.name,v=>update('name',v),{required:true,minLength:2,maxLength:50,autoComplete:'name'}),
      field('Email',form.email,v=>update('email',v),{type:'email',required:true,autoComplete:'email'}),
      field('Password',form.password,v=>update('password',v),{type:show?'text':'password',required:true,autoComplete:signup?'new-password':'current-password'}),
      error(problem),h('div',{className:'actions'},submit(signup?'Create account':'Log in'),button(show?'Hide password':'Show password',()=>setShow(!show))))),
    h('div',{className:'actions'},link(signup?'Back to login':'Create an account',signup?'#login':'#login/signup'),
      button('Continue as guest',()=>handle('guest'))),
    empty('Local demo accounts are not an online sign-in. Use a unique demo password or continue as a guest.'));
}

export function Setup({profile,session,onFinish,action}){
  const {onLogout}=useTracker();
  const draftKey='spendsmart.onboarding.draft.'+(session.userId||'guest');
  const [step,setStep]=useState(profile?.onboarded&&action==='budget'?2:0);
  const [issue,setIssue]=useState('');
  const [saveDemo,setSaveDemo]=useState(false);
  const [form,setForm]=useState(()=>{
    let draft={};
    if(!profile?.onboarded)try{draft=JSON.parse(sessionStorage.getItem(draftKey))||{};}catch{}
    const txt=v=>v==null?'':String(v);
    return ({
    name:profile?.name||draft.displayName||session.name||'',college:profile?.college||draft.college||'',course:profile?.course||draft.course||'',
    living:profile?.living||draft.living||'hostel',currency:profile?.currency||draft.currency||'INR',
    income:profile?.monthlyIncome?String(S().fromMinor(profile.monthlyIncome)):txt(draft.monthlyIncome),
    sources:profile?.incomeSources||(Array.isArray(draft.incomeSources)?draft.incomeSources:[]),budget:profile?.monthlyBudget?String(S().fromMinor(profile.monthlyBudget)):txt(draft.monthlyBudget),
    limits:Object.fromEntries(S().CATEGORIES.map(c=>[c.id,profile?.categoryBudgets?.[c.id]?String(S().fromMinor(profile.categoryBudgets[c.id])):txt(draft.categoryBudgets?.[c.id])])),
    goal:'',target:'',deadline:''
    });
  });
  const clearDraft=()=>{try{sessionStorage.removeItem(draftKey);}catch{}};
  useEffect(()=>{
    if(profile?.onboarded)return;
    try{sessionStorage.setItem(draftKey,JSON.stringify({displayName:form.name,college:form.college,course:form.course,
      living:form.living,currency:form.currency,monthlyIncome:form.income,incomeSources:form.sources,
      monthlyBudget:form.budget,categoryBudgets:form.limits}));}catch{}
  },[form,draftKey,profile?.onboarded]);
  const up=(key,value)=>setForm(p=>({...p,[key]:value}));
  const minor=v=>S().toMinor(v||0);
  const assigned=sum(Object.values(form.limits).map(minor));
  const steps=profile?.onboarded?['About you','Money and budget','Category budgets']:
    ['About you','Money and budget','Category budgets','First goal'];
  function split(){
    if(!positive(form.budget)){setIssue('Enter a monthly budget first.');return;}
    const config=S().DEFAULT_SPLITS[form.living]||S().DEFAULT_SPLITS.hostel;
    const total=minor(form.budget);
    let remaining=total;
    const limits=Object.fromEntries(S().CATEGORIES.map((c,i)=>{
      const value=i===S().CATEGORIES.length-1?remaining:Math.floor(total*config[c.id]/100);
      remaining-=value;
      return [c.id,S().fromMinor(value).toFixed(2)];
    }));
    up('limits',limits);setIssue('');
  }
  function skipGuest(){
    const monthlyBudget=1000000;
    const categoryBudgets=Object.fromEntries(Object.entries(S().DEFAULT_SPLITS.hostel).map(([key,pct])=>[key,monthlyBudget*pct/100]));
    const result=S().saveProfile({name:'Guest',college:'',course:'',living:'hostel',currency:'INR',monthlyIncome:0,incomeSources:['Other'],monthlyBudget,categoryBudgets,onboarded:true,createdAt:new Date().toISOString()});
    if(result.ok){clearDraft();onFinish('');}else setIssue(result.message||'Could not save guest setup.');
  }
  function save(e){
    e.preventDefault();setIssue('');
    if(step===0&&!form.name.trim()){setIssue('Enter your display name.');return;}
    if(step===1&&!positive(form.budget)){setIssue('Enter a positive monthly budget.');return;}
    if(step===2&&assigned>minor(form.budget)){setIssue('Category budgets cannot exceed the monthly budget.');return;}
    if(step<steps.length-1){setStep(step+1);return;}
    if(!profile?.onboarded&&(form.goal.trim()||form.target||form.deadline)&&(!form.goal.trim()||!positive(form.target))){
      setIssue('Add a goal name and target amount, or leave the optional goal blank.');return;
    }
    const data={
      name:form.name.trim(),college:form.college.trim(),course:form.course.trim(),living:form.living,
      currency:form.currency,monthlyIncome:minor(form.income),incomeSources:form.sources,
      monthlyBudget:minor(form.budget),categoryBudgets:Object.fromEntries(Object.entries(form.limits).map(([k,v])=>[k,minor(v)])),
      onboarded:true,createdAt:profile?.createdAt||new Date().toISOString()
    };
    const r=S().saveProfile(data);
    if(!r.ok){setIssue(r.message||'Could not save your setup.');return;}
    let warning='';
    if(!profile?.onboarded&&form.goal.trim()){
      const result=S().addGoal({name:form.goal,target:minor(form.target),deadline:form.deadline});
      if(!result.ok)warning='Your setup was saved, but the first goal could not be added.';
    }
    if(!profile?.onboarded&&saveDemo&&!S().seedSampleData().ok)warning+=' Sample data could not be added.';
    clearDraft();onFinish(warning.trim());
  }
  return h('main',{className:'narrow flow'},h(Brand),h('h1',null,profile?.onboarded?'Edit your setup':'Set up SpendSmart'),
    h('p',{className:'muted'},'Step '+(step+1)+' of '+steps.length),
    card(steps[step],h('form',{className:'flow',onSubmit:save},
      step===0 && h('div',{className:'form-grid'},
        field('Display name',form.name,v=>up('name',v),{required:true,maxLength:50}),
        field('College',form.college,v=>up('college',v),{maxLength:100}),
        field('Course',form.course,v=>up('course',v),{maxLength:100}),
        select('Living situation',form.living,v=>up('living',v),[['hostel','Hostel'],['pg','Paying guest'],['home','Home']])),
      step===1 && h('div',{className:'flow'},h('div',{className:'form-grid'},
        select('Currency',form.currency,v=>up('currency',v),['INR','USD','EUR','GBP'].map(c=>[c,c])),
        field('Monthly income',form.income,v=>up('income',v),amountField),
        field('Monthly budget',form.budget,v=>up('budget',v),{...amountField,min:'0.01',required:true})),
        h('fieldset',null,h('legend',null,'Income sources'),S().INCOME_SOURCES.map(source=>h('label',{key:source,className:'check'},
          h('input',{type:'checkbox',checked:form.sources.includes(source),onChange:e=>up('sources',e.target.checked
            ? [...form.sources,source] : form.sources.filter(x=>x!==source))}),source)))),
      step===2 && h('div',{className:'flow'},button('Apply suggested split',split),
        h('div',{className:'form-grid'},S().CATEGORIES.map(c=>field(c.label,form.limits[c.id],v=>
          setForm(p=>({...p,limits:{...p.limits,[c.id]:v}})),amountField))),
        h('p',null,(assigned/100).toFixed(2)+' / '+Number(form.budget).toFixed(2)+' '+form.currency+' allocated')),
      step===3 && h('div',{className:'flow'},empty('Optional. Add a savings goal or skip it.'),
        h('div',{className:'form-grid'},field('Goal name',form.goal,v=>up('goal',v),{maxLength:80}),
          field('Target',form.target,v=>up('target',v),amountField),
          field('Deadline',form.deadline,v=>up('deadline',v),{type:'date',min:S().todayStr()})),
        h('label',{className:'check'},h('input',{type:'checkbox',checked:saveDemo,onChange:e=>setSaveDemo(e.target.checked)}),'Load sample transactions')),
      error(issue),h('div',{className:'actions'},step>0 && button('Back',()=>{setIssue('');setStep(step-1);}),
        submit(step===steps.length-1?'Save setup':'Next'),profile?.onboarded && link('Cancel','#dashboard'),
        session.guest && !profile?.onboarded && button('Skip guest setup',skipGuest),
        !profile?.onboarded && button('Sign out',()=>onLogout())))));
}

const newGoal=()=>({name:'',target:'',saved:'',deadline:'',emoji:'🎯',colorKey:'green'});
export function Goals({action}){
  const {refresh}=useTracker();
  const [open,setOpen]=useState(action==='add');
  const [form,setForm]=useState(newGoal);
  const [editing,setEditing]=useState(null);
  const [amounts,setAmounts]=useState({});
  const [expanded,setExpanded]=useState({});
  const [issue,setIssue]=useState('');
  const [notice,setNotice]=useState('');
  const [deleteId,setDeleteId]=useState(null);
  useEffect(()=>{if(action==='add')setOpen(true);},[action]);
  const up=(k,v)=>setForm(p=>({...p,[k]:v}));
  const goals=S().getGoals();
  const live=goals.filter(g=>!g.completedAt);
  const completed=goals.filter(g=>g.completedAt);
  function reset(){setForm(newGoal());setEditing(null);setIssue('');}
  function edit(g){
    setEditing(g.id);setIssue('');
    setForm({...g,target:String(S().fromMinor(g.target)),saved:String(S().fromMinor(g.saved)),deadline:g.deadline||''});
    setOpen(true);
  }
  function save(e){
    e.preventDefault();setIssue('');setNotice('');
    if(!form.name.trim()||!positive(form.target)){setIssue('Enter a name and a positive savings target.');return;}
    const target=S().toMinor(form.target);
    const saved=S().toMinor(form.saved||0);
    const updates={name:form.name.trim(),target,deadline:form.deadline||null,emoji:form.emoji,colorKey:form.colorKey};
    const result=editing?S().updateGoal(editing,{...updates,saved,completedAt:saved>=target?(form.completedAt||new Date().toISOString()):null})
      :S().addGoal({...updates,saved});
    if(!result.ok){setIssue(result.message||'Could not save the goal.');return;}
    refresh();setNotice(editing?'Goal updated.':'Goal added.');reset();setOpen(false);
  }
  function contribute(e,g){
    e.preventDefault();setIssue('');
    const amount=amounts[g.id];
    if(!positive(amount)){setIssue('Enter a positive contribution.');return;}
    const r=S().addContribution(g.id,S().toMinor(amount));
    if(!r.ok){setIssue(r.message||'Could not add the contribution.');return;}
    refresh();setAmounts(p=>({...p,[g.id]:''}));setNotice(r.completed?'Goal complete!':'Contribution added.');
  }
  function remove(g){
    const r=S().removeGoal(g.id);
    if(!r.ok){setIssue(r.message||'Could not remove the goal.');return;}
    refresh();setDeleteId(null);setNotice('Goal removed.');
    if(editing===g.id){reset();setOpen(false);}
  }
  function goal(g){
    const pct=Math.round(100*g.saved/g.target);
    const contributions=g.contributions||[];
    return h('article',{className:'card goal',key:g.id,'data-color':g.colorKey},
      h('h3',null,g.emoji+' '+g.name),h('p',null,money(g.saved)+' of '+money(g.target)+' · '+pct+'%'),
      progress(g.saved,g.target,g.name+' progress'),
      g.deadline && h('p',{className:'muted'},'Target date '+g.deadline),
      !g.completedAt && h('form',{className:'actions',onSubmit:e=>contribute(e,g)},
        field('Contribution to '+g.name,amounts[g.id]||'',v=>setAmounts(p=>({...p,[g.id]:v})),
          {...amountField,min:'0.01',required:true}),submit('Add savings')),
      h('div',{className:'actions'},button('Edit',()=>edit(g)),button('Delete',()=>setDeleteId(g.id),'danger'),
        contributions.length>0 && button(expanded[g.id]?'Hide history':'Show history',()=>setExpanded(p=>({...p,[g.id]:!p[g.id]})))),
      deleteId===g.id && h('div',{className:'actions'},h('span',null,'Delete this savings goal?'),
        button('Confirm delete',()=>remove(g),'danger'),button('Keep goal',()=>setDeleteId(null))),
      expanded[g.id] && h('ul',{className:'rows'},contributions.map(c=>h('li',{key:c.id},c.date,money(c.amount)))));
  }
  return h('div',{className:'flow'},h('div',{className:'heading'},h('h1',null,'Goals'),button('New goal',()=>{reset();setOpen(true);},'primary')),
    h('div',{className:'stats'},stat('Active goals',live.length),stat('Total saved',money(sum(goals.map(g=>g.saved)))),
      stat('Completed',completed.length)),error(issue),notice && h('p',{role:'status'},notice),
    open && card(editing?'Edit goal':'Create goal',h('form',{className:'flow',onSubmit:save},
      h('div',{className:'form-grid'},
        field('Goal name',form.name,v=>up('name',v),{required:true,maxLength:80}),
        field('Target amount',form.target,v=>up('target',v),{...amountField,min:'0.01',required:true}),
        field(editing?'Saved amount':'Starting savings',form.saved,v=>up('saved',v),amountField),
        field('Deadline',form.deadline,v=>up('deadline',v),{type:'date'}),
        select('Icon',form.emoji,v=>up('emoji',v),Array.from(new Set([form.emoji,'🎯','💻','📚','✈️','🚲','📱','🏠'])).map(x=>[x,x])),
        select('Color',form.colorKey,v=>up('colorKey',v),S().GOAL_COLORS.map(c=>[c,c]))),
      h('div',{className:'actions'},submit('Save goal'),button('Cancel',()=>{reset();setOpen(false);})))) ,
    h('section',null,h('h2',null,'Active Goals'),live.length?h('div',{className:'grid'},live.map(goal)):empty('No active goals yet.')),
    card('Goal Milestones',live.length?h('ul',{className:'tips'},live.map(g=>h('li',{key:g.id},h('strong',null,g.name),h('ul',null,[25,50,75,100].map(pct=>{const amount=Math.ceil(g.target*pct/100);return h('li',{key:pct},pct+'% · '+money(amount)+(g.saved>=amount?' · reached':''));}))))):empty('Create a goal to see milestones.')),
    card('Smart Saving Tips',empty('Start by setting aside a fixed amount every month. Savings contributions are tracked separately from expenses.')),
    h('section',null,h('h2',null,'Completed Goals'),completed.length?h('div',{className:'grid'},completed.map(goal)):empty('Your completed goals will appear here.')));
}
