import {test} from 'node:test';
import assert from 'node:assert/strict';
import {csvText,readRoute,monthRange,localAdvice} from '../model.js';
import {Auth} from '../data/auth.js';
import {Store} from '../data/store.js';

test('all screens route from a single HTML entry point',()=>{
  assert.deepEqual(readRoute({hash:''}),{name:'dashboard',action:undefined});
  assert.deepEqual(readRoute({hash:'#expenses/add'}),{name:'expenses',action:'add'});
  assert.deepEqual(readRoute({hash:'#setup/edit'}),{name:'setup',action:'edit'});
  assert.deepEqual(readRoute({hash:'#login/signup'}),{name:'login',action:'signup'});
  assert.deepEqual(readRoute({hash:'#unknown'}),{name:'dashboard',action:undefined});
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
  const create=()=>{
    const localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
    globalThis.window={localStorage};
    return {Auth,Store};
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
  assert.equal(b.Auth.logout().ok,true);
  assert.equal(b.Auth.getSession(),null);
  assert.equal(b.Auth.loginAsGuest().ok,true);
  assert.equal(b.Store.list()[0].title,'Lunch');
  delete globalThis.window;
});
