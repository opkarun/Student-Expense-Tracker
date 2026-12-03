import {createElement as h, useEffect, useState} from 'react';
import {Store} from './data/store.js';
import {images,loadImage} from './images.js';

export {h, useState, useEffect};
export const S = () => Store;
export const money = n => S().fmt(n || 0);
export const category = t => (S().CATEGORIES[t.category] || S().INCOME_CATEGORIES[t.category])?.label || t.category;
export const number = (value, min=0) => {
  const n = Number(value);
  return value !== '' && Number.isFinite(n) && n >= min && n <= 1e9 ? n : null;
};
export const field = (label, value, onChange, attrs={}) =>
  h('label',{className:'field',key:label},label,h('input',{...attrs,value,onChange:e=>onChange(e.target.value)}));
export const select = (label, value, onChange, options) =>
  h('label',{className:'field'},label,h('select',{'aria-label':label,value,onChange:e=>onChange(e.target.value)},
    options.map(([id,name])=>h('option',{key:id,value:id},name))));
export const button = (label, onClick, className='secondary', options={}) =>
  h('button',{type:'button',className,onClick,...options},label);
export const link = (label, href, className='secondary') => h('a',{className,href},label);
export const submit = label => h('button',{type:'submit',className:'primary'},label);
export const card = (label, ...children) => h('section',{className:'card'},h('h2',null,label),...children);
export const empty = text => h('p',{className:'muted'},text);
export const error = text => text ? h('p',{className:'error',role:'alert'},text) : null;
export const progress = (value, max, label) => h('progress',{'aria-label':label,value:Math.max(0,Math.min(max||1,value)),max:max||1});
export function stat(label, value) {return h('div',{className:'stat',key:label},h('span',null,label),h('strong',null,value));}

export function Brand({full=false}) {
  const [ready, setReady] = useState(false);
  useEffect(()=>{
    let active=true;
    Promise.allSettled(images.map(loadImage)).then(()=>{
      if(active) setReady(true);
    });
    return ()=>{active=false;};
  },[]);
  return h('span',{className:'brand','data-images-loaded':ready},
    images.filter(img=>full || img.id==='mark').map(img=>
      h('img',{key:img.id,src:img.src,alt:img.alt,width:40,height:40})),
    h('span',null,'SpendSmart'));
}

export function TransactionList({rows, onEdit, onDelete, onAdvice}) {
  if (!rows.length) return empty('No matching transactions.');
  return h('ul',{className:'rows'},rows.map(t=>h('li',{key:t.id},
    h('div',null,h('strong',null,t.title),h('small',null,category(t)+' · '+t.date+(t.sample?' · sample':''))),
    h('span',{className:t.type==='income'?'positive':'outflow'},(t.type==='income'?'+':'−')+money(t.amount)),
    onEdit && h('div',{className:'actions'},button('Edit',()=>onEdit(t)),button('Delete',()=>onDelete(t),'danger'),
      onAdvice && t.type==='expense' && button('Tips',()=>onAdvice(t)))
  )));
}

export function Breakdown({values}) {
  const total=Object.values(values).reduce((a,b)=>a+b,0);
  if (!total) return empty('No spending for this period.');
  return h('ul',{className:'rows breakdown'},S().CATEGORIES.filter(c=>values[c.id]>0).map(c=>
    h('li',{key:c.id},h('div',null,h('strong',null,c.label),progress(values[c.id],total,c.label+' share')),
      h('span',null,money(values[c.id])))));
}

export function Trend({entries, label}) {
  const max=Math.max(1,...entries.map(([,amount])=>amount));
  return entries.some(([,amount])=>amount) ? h('svg',{className:'chart',viewBox:'0 0 600 150',role:'img','aria-label':label},
    entries.map(([date,amount],i)=>{
      const step=580/entries.length;
      const height=120*amount/max;
      return h('rect',{key:date,x:10+i*step,y:135-height,width:Math.max(1,step*.8),height,rx:2},
        h('title',null,date+': '+money(amount)));
    })) : empty('Nothing to chart yet.');
}

export function BudgetList() {
  const usage=S().budgetUsage();
  const budgets=S().getProfile()?.categoryBudgets || {};
  return h('ul',{className:'rows breakdown'},S().CATEGORIES.map(c=>h('li',{key:c.id},
    h('div',null,h('strong',null,c.label),budgets[c.id]>0 && progress(usage.catSpent[c.id]||0,budgets[c.id],c.label+' budget')),
    h('span',{className:budgets[c.id] && usage.catSpent[c.id]>budgets[c.id]?'outflow':''},
      money(usage.catSpent[c.id])+' / '+(budgets[c.id]?money(budgets[c.id]):'No limit')))));
}

export function InsightsList({items}) {
  return items.length ? h('ul',{className:'rows'},items.map(t=>h('li',{key:t.id},h('div',null,
    h('strong',null,t.icon+' '+t.title),h('small',null,t.desc))))) : empty('Keep logging expenses to see personalized insights.');
}
