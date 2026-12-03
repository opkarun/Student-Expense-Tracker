import {h,useState,useEffect,S,money,field,select,button,link,submit,card,empty,error,stat,
  TransactionList,Breakdown,Trend,BudgetList,InsightsList} from './components.js';
import {csvText,localAdvice,monthRange} from './model.js';
import {useTracker} from './context.js';
import {Insights} from './data/insights.js';
import {installedAdviceKey,requestAdvice} from './advice.js';

const categories = type => (type==='income'?S().INCOME_CATEGORIES:S().CATEGORIES).map(c=>[c.id,c.label]);
const fresh = () => ({type:'expense',title:'',amount:'',category:'food',date:S().todayStr()});
const positiveMinor = value => {
  const amount = S().toMinor(value);
  return Number.isSafeInteger(amount) && amount>0 && amount<=1e11 ? amount:null;
};
const monthName = month => new Date(month+'-01T12:00:00').toLocaleDateString(undefined,{month:'long',year:'numeric'});
const current = () => S().todayStr().slice(0,7);
function entriesFor(start,end) {
  const values=S().dailyTotals(start,end);
  const entries=[];
  for(let date=start;date<=end && entries.length<91;date=S().addDays(date,1))
    entries.push([date,values[date]||0]);
  return entries;
}
function downloadCsv(rows,name) {
  return Promise.resolve(rows).then(csvText).then(csv=>{
    const url=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));
    const anchor=document.createElement('a');anchor.href=url;anchor.download=name;
    document.body.append(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
}
function moveMonth(month, delta) {
  const [year, number] = month.split('-').map(Number);
  return S().dateStr(new Date(year, number-1+delta, 1)).slice(0,7);
}
function summary(totals) {
  return h('div',{className:'stats'},stat('Income',money(totals.income)),stat('Expenses',money(totals.expenses)),
    stat('Balance',money(totals.net)),stat('Transactions',totals.count));
}

export function Dashboard() {
  const {profile}=useTracker();
  const [period,setPeriod]=useState('30');
  const [problem,setProblem]=useState('');
  const all=S().list();
  const spotlight=S().getGoals().find(g=>!g.completedAt);
  const range=monthRange(current(),S());
  const totals=S().totalsForRange(...range);
  const budget=S().budgetUsage();
  const today=S().todayStr();
  const from=S().addDays(today,1-Number(period));
  return h('div',{className:'flow'},h('h1',null,'Hi, '+(profile.name||'Student').split(/\s/)[0]),
    h('p',{className:'muted'},'Here’s your spending for '+monthName(current())+'.'),summary(totals),
    h('div',{className:'grid'},card('Spending Trend',
      select('Period',period,setPeriod,[['7','Last 7 days'],['30','Last 30 days']]),
      h(Trend,{entries:entriesFor(from,today),label:'Daily spending for the last '+period+' days'})),
    card('Monthly Budget',h('p',null,money(budget.spent)+' spent of '+money(budget.total)),
      h('p',{className:budget.spent>budget.total?'outflow':'positive'},budget.spent>budget.total
        ? money(budget.spent-budget.total)+' over budget':money(budget.total-budget.spent)+' remaining'),
      h('progress',{max:budget.total||1,value:Math.min(budget.spent,budget.total)||0,'aria-label':'Monthly budget usage'}),
      h('p',null,S().streak()+' days within daily budget'),link('Edit budgets','#setup/edit'))),
    h('div',{className:'grid'},card('Recent Transactions',
      h(TransactionList,{rows:S().list({limit:5})}),link('View expenses','#expenses')),
    card('Category Breakdown',h(Breakdown,{values:S().byCategory(...range)}))),
    h('div',{className:'grid'},card('Quick Actions',h('div',{className:'actions'},
      link('Add a transaction','#expenses/add','primary'),link('Create a goal','#goals/add'),link('See analytics','#analytics'),
      button('Export all transactions',()=>downloadCsv(all,'spendsmart-transactions-'+today+'.csv').catch(()=>setProblem('Could not export transactions.')),'secondary',{disabled:!all.length})),error(problem)),
    card('Your Setup',h('p',null,[profile.college,profile.course,profile.living].filter(Boolean).join(' · ')||'Student profile'),
      h(BudgetList),link('Edit setup','#setup/edit'))),
    spotlight && card('Goal Spotlight',h('strong',null,spotlight.emoji+' '+spotlight.name),h('p',null,money(spotlight.saved)+' saved of '+money(spotlight.target)),link('Add savings','#goals')),
    card('Smart Insights',h(InsightsList,{items:Insights.generate()})));
}

export function Expenses({action}) {
  const {refresh}=useTracker();
  const [month,setMonth]=useState(current);
  const [type,setType]=useState('');
  const [filter,setFilter]=useState('');
  const [search,setSearch]=useState('');
  const [form,setForm]=useState(fresh);
  const [editing,setEditing]=useState(null);
  const [open,setOpen]=useState(action==='add');
  const [issue,setIssue]=useState('');
  const [notice,setNotice]=useState('');
  const [removed,setRemoved]=useState(null);
  const [tips,setTips]=useState([]);
  const [pending,setPending]=useState(false);
  useEffect(()=>{if(action==='add')setOpen(true);},[action]);
  const range=monthRange(month,S());
  const totals=S().totalsForRange(...range);
  const rows=S().list({month,type,category:filter,search:search.trim()});
  const update=(key,value)=>setForm(prev=>({...prev,[key]:value}));
  const reset=()=>{setForm(fresh());setEditing(null);setIssue('');};
  const start=(t)=>{setEditing(t.id);setForm({...t,amount:String(S().fromMinor(t.amount))});setIssue('');setOpen(true);};
  function save(e){
    e.preventDefault();setIssue('');setNotice('');
    const amount=positiveMinor(form.amount);
    if(!form.title.trim()||!amount||!S().parseDate(form.date)||form.date>S().todayStr()){
      setIssue('Enter a title, a positive amount, and a date no later than today.');return;
    }
    const data={type:form.type,title:form.title.trim(),amount,category:form.category,date:form.date};
    const result=editing?S().updateTransaction(editing,data):S().addTransaction(data);
    if(!result.ok){setIssue(result.message||'Could not save this transaction.');return;}
    refresh();setMonth(data.date.slice(0,7));setType('');setFilter('');setSearch('');
    setNotice(editing?'Transaction updated.':'Transaction added.');reset();setOpen(false);
  }
  function remove(t){
    const r=S().removeTransaction(t.id);
    if(!r.ok){setIssue(r.message||'Could not delete this transaction.');return;}
    refresh();setRemoved(r.removed);setNotice('Transaction removed.');
    if(editing===t.id){reset();setOpen(false);}
  }
  function undo(){
    const r=S().undoRemove(removed);
    if(!r.ok){setIssue(r.message||'Could not restore this transaction.');return;}
    refresh();setRemoved(null);setNotice('Transaction restored.');
  }
  function exportCsv() {
    setIssue('');
    downloadCsv(rows,'spendsmart-'+month+'.csv').catch(()=>setIssue('Could not export expenses.'));
  }
  function advice(focus){
    setPending(true);setIssue('');
    Promise.resolve().then(()=>{
      const values=S().byCategory(...range);
      const largest=S().CATEGORIES.map(c=>({label:c.label,amount:values[c.id]||0})).sort((a,b)=>b.amount-a.amount)[0];
      const next=localAdvice({total:totals.expenses,budget:S().getProfile()?.monthlyBudget,largest,format:money});
      if(focus)next.unshift(focus.title+': '+money(focus.amount)+' on '+focus.date+'.');
      return next;
    }).then(setTips).catch(()=>setIssue('Could not calculate spending tips.')).finally(()=>setPending(false));
  }
  function remoteAdvice(){
    setPending(true);setIssue('');
    const profile=S().getProfile();
    const values=S().byCategory(...range);
    const categoryTotals=Object.fromEntries(S().CATEGORIES.filter(c=>values[c.id]>0).map(c=>[c.label,S().fromMinor(values[c.id])]));
    requestAdvice({categoryTotals,budget:S().fromMinor(profile?.monthlyBudget),currency:profile?.currency||'INR'})
      .then(setTips).catch(e=>setIssue(e.message||'Could not get Gemini tips. Local tips are still available.'))
      .finally(()=>setPending(false));
  }
  return h('div',{className:'flow'},h('div',{className:'heading'},h('h1',null,'Expenses'),
      button('Add transaction',()=>{reset();setOpen(true);},'primary')),
    summary(totals),error(issue),notice && h('p',{role:'status'},notice,' ',removed && button('Undo delete',undo)),
    open && card(editing?'Edit transaction':'Add transaction',
      h('form',{className:'flow',onSubmit:save},
        h('div',{className:'form-grid'},
          select('Transaction type',form.type,value=>setForm(prev=>({...prev,type:value,category:categories(value)[0][0]})),[['expense','Expense'],['income','Income']]),
          field('Title',form.title,v=>update('title',v),{required:true,maxLength:100}),
          field('Amount',form.amount,v=>update('amount',v),{type:'number',min:'0.01',max:'1000000000',step:'0.01',required:true}),
          select('Category',form.category,v=>update('category',v),categories(form.type)),
          field('Date',form.date,v=>update('date',v),{type:'date',max:S().todayStr(),required:true})),
        h('div',{className:'actions'},submit('Save transaction'),button('Cancel',()=>{reset();setOpen(false);})))) ,
    card('All Transactions',h('div',{className:'actions'},button('Previous month',()=>setMonth(moveMonth(month,-1))),button('Next month',()=>setMonth(moveMonth(month,1)))),h('div',{className:'form-grid'},
      field('Month',month,v=>{if(/^\d{4}-\d{2}$/.test(v))setMonth(v);},{type:'month'}),
      select('Type',type,v=>{setType(v);setFilter('');},[['','All types'],['expense','Expenses'],['income','Income']]),
      select('Category',filter,setFilter,[['','All categories'],...(type?categories(type):[...categories('expense'),...categories('income')])]),
      field('Search titles',search,setSearch,{type:'search'})),
      h('div',{className:'actions'},button('Export CSV',exportCsv,'secondary',{disabled:!rows.length}),
        button(pending?'Calculating…':'Spending tips',()=>advice(),'secondary',{disabled:pending}),
        installedAdviceKey() && button('Send totals to Gemini for tips',remoteAdvice,'secondary',{disabled:pending})),
      h(TransactionList,{rows,onEdit:start,onDelete:remove,onAdvice:advice})),
    tips.length>0 && card('Spending Tips',h('ul',{className:'tips'},tips.map((tip,i)=>h('li',{key:i},tip))),button('Dismiss tips',()=>setTips([]))),
    h('div',{className:'grid'},card('Category Budgets',h(BudgetList)),card('This Week',
      h(Trend,{entries:entriesFor(S().addDays(S().todayStr(),-6),S().todayStr()),label:'Spending over the last seven days'}))));
}

export function Analytics(){
  const [month,setMonth]=useState(current);
  const [period,setPeriod]=useState('month');
  const range=monthRange(month,S());
  const totals=S().totalsForRange(...range);
  const entries=entriesFor(...range);
  const [y,m]=month.split('-').map(Number);
  const earlier=S().dateStr(new Date(y,m-2,1)).slice(0,7);
  const prior=S().totalsForRange(...monthRange(earlier,S()));
  const largest=Math.max(1,...entries.map(([,amount])=>amount));
  const end=month===current()?S().todayStr():range[1];
  const chartEntries=period==='month'?entries:entriesFor(S().addDays(end,1-Number(period)),end);
  return h('div',{className:'flow'},h('div',{className:'heading'},h('h1',null,'Analytics'),
    field('Month',month,v=>{if(/^\d{4}-\d{2}$/.test(v))setMonth(v);},{type:'month'})),summary(totals),
    h('div',{className:'grid'},card('Daily Spending Trend',select('Trend period',period,setPeriod,[['month','Calendar month'],['7','Last 7 days'],['30','Last 30 days'],['90','Last 90 days']]),h(Trend,{entries:chartEntries,label:'Spending through '+end})),
      card('Month Comparison',stat(monthName(month),money(totals.expenses)),stat(monthName(earlier),money(prior.expenses)),
        stat('Change in spending',money(totals.expenses-prior.expenses)))),
    h('div',{className:'grid'},card('Spending Heatmap',h('div',{className:'heatmap'},entries.map(([date,amount])=>
      h('span',{key:date,title:date+': '+money(amount),'aria-label':date+': '+money(amount),
        style:{backgroundColor:'rgba(16,185,129,'+(0.08+0.87*amount/largest)+')'}},Number(date.slice(-2)))))),
      card('Category Breakdown',h(Breakdown,{values:S().byCategory(...range)}))),
    h('div',{className:'grid'},card('Smart Insights',h(InsightsList,{items:Insights.generate()})),
      card('Income vs Expense',stat('Income',money(totals.income)),stat('Expenses',money(totals.expenses)),
        stat('Net',money(totals.net)))));
}
