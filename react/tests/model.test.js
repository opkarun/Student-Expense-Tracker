import {test} from 'node:test';
import assert from 'node:assert/strict';
import {csvText,readRoute,monthRange,localAdvice} from '../model.js';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

test('old and React URLs route correctly',()=>{
  assert.deepEqual(readRoute({pathname:'/expenses.html',hash:'#add'}),{name:'expenses',action:'add'});
  assert.deepEqual(readRoute({pathname:'/onboarding.html',hash:'',search:'?edit=1'}),{name:'setup',action:'edit'});
  assert.deepEqual(readRoute({pathname:'/index.html',hash:'#login/signup'}),{name:'login',action:'signup'});
  assert.deepEqual(readRoute({pathname:'/guest-loading.html',hash:''}),{name:'login',action:'guest'});
});
test('CSV preserves values and escapes spreadsheet formulas',()=>{
  const text=csvText([{date:'2024-02-29',type:'expense',title:'=SUM("x,y")',category:'food',amount:1234}]);
  assert.match(text,/"'=SUM\(""x,y""\)"/);
  assert.match(text,/"12\.34"$/);
});
test('local spending tips report budget and largest category',()=>{
  assert.deepEqual(localAdvice({total:0}),['Log a few expenses to get spending tips for this month.']);
  assert.deepEqual(localAdvice({total:120,budget:100,largest:{label:'Food',amount:90},format:n=>String(n)}),
    ['You are 20 over your monthly budget. Review optional expenses first.','Food is your largest spending category at 90.']);
});
test('existing storage persists session, profile, transactions and goals across a reload',()=>{
  const data=new Map();
  const document={addEventListener(){}};
  const create=()=>{
    const localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
    const context={document,localStorage,addEventListener(){}};
    context.window=context;
    for (const file of ['auth.js','store.js','insights.js']) {
      runInNewContext(readFileSync(new URL('../../js/'+file,import.meta.url),'utf8'),context);
    }
    return context;
  };
  const a=create();
  assert.equal(a.Auth.loginAsGuest().ok,true);
  assert.equal(a.Store.saveProfile({name:'Guest',currency:'INR',monthlyBudget:50000,onboarded:true,categoryBudgets:{food:10000}}).ok,true);
  const d=a.Store.todayStr();
  const t=a.Store.addTransaction({title:'Lunch',type:'expense',amount:1250,category:'food',date:d}).transaction;
  assert.equal(a.Store.addGoal({name:'Books',target:10000}).ok,true);
  const b=create();
  assert.equal(b.Auth.getSession().guest,true);
  assert.equal(b.Store.getProfile().monthlyBudget,50000);
  assert.equal(b.Store.list()[0].title,'Lunch');
  assert.equal(b.Store.budgetUsage().catSpent.food,1250);
  assert.equal(b.Store.updateTransaction(t.id,{amount:1500}).ok,true);
  assert.equal(b.Store.removeTransaction(t.id).ok,true);
  assert.equal(b.Store.list().length,0);
  assert.equal(b.Store.undoRemove(t).ok,true);
  assert.equal(b.Store.list().length,1);
  const goal=b.Store.getGoals()[0];
  assert.equal(b.Store.addContribution(goal.id,10000).completed,true);
  assert.equal(create().Store.getGoals()[0].saved,10000);
  assert.deepEqual(monthRange('2024-02',b.Store),['2024-02-01','2024-02-29']);
});
