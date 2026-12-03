import {chromium} from 'playwright';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';

const base='http://127.0.0.1:4173';
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4173','--strictPort'],{stdio:'inherit'});
let browser;
try {
  for(let attempts=0;;attempts++){
    if(await fetch(base).then(r=>r.ok).catch(()=>false))break;
    if(attempts>=49||server.exitCode!==null)throw new Error('Preview server did not start');
    await new Promise(r=>setTimeout(r,200));
  }
  browser=await chromium.launch();
  const page=await browser.newPage();
  page.setDefaultTimeout(10_000);
  const pageErrors=[];
  page.on('pageerror',e=>pageErrors.push(e.message));
  const heading=(name)=>page.getByRole('heading',{name,exact:true}).waitFor();
  const button=name=>page.getByRole('button',{name,exact:true});
  const nav=page.getByRole('navigation',{name:'Main navigation'});
  const field=name=>page.getByLabel(name,{exact:true});
  await page.goto(base);
  await heading('Welcome back');
  const logos=page.locator('.brand img');
  assert.equal(await logos.count(),2);
  await page.waitForFunction(()=>[...document.querySelectorAll('.brand img')].every(i=>i.complete&&i.naturalWidth>0));
  await button('Continue as guest').click();
  await heading('Set up SpendSmart');
  await button('Skip guest setup').click();
  await heading('Hi, Guest');
  await nav.getByRole('link',{name:'Expenses'}).click();
  await button('Add transaction').click();
  await field('Title').fill('Browser smoke lunch');
  await field('Amount').fill('42.50');
  await button('Save transaction').click();
  let row=page.locator('li').filter({hasText:'Browser smoke lunch'});
  await row.waitFor();
  await row.getByRole('button',{name:'Edit'}).click();
  await field('Amount').fill('43.00');
  await button('Save transaction').click();
  await page.reload();
  row=page.locator('li').filter({hasText:'Browser smoke lunch'});
  await row.getByText('−₹43',{exact:true}).waitFor();
  const downloadEvent=page.waitForEvent('download');
  await button('Export CSV').click();
  const download=await downloadEvent;
  assert.match(download.suggestedFilename(),/^spendsmart-\d{4}-\d{2}\.csv$/);
  await row.getByRole('button',{name:'Delete'}).click();
  await row.waitFor({state:'detached'});
  await button('Undo delete').click();
  await row.waitFor();
  await button('Spending tips').click();
  await heading('Spending Tips');

  await nav.getByRole('link',{name:'Analytics'}).click();
  await heading('Spending Heatmap');
  await field('Trend period').selectOption('90');
  await nav.getByRole('link',{name:'Goals'}).click();
  await button('New goal').click();
  await field('Goal name').fill('Books');
  await field('Target amount').fill('50');
  await button('Save goal').click();
  const goal=page.locator('article').filter({hasText:'Books'});
  await goal.getByLabel('Contribution to Books').fill('50');
  await goal.getByRole('button',{name:'Add savings'}).click();
  await page.getByText('Goal complete!',{exact:true}).waitFor();
  await page.reload();
  await goal.getByText(/100%/).waitFor();
  await page.goto(base+'/#expenses/add');
  await heading('Add transaction');
  assert.equal(new URL(page.url()).pathname,'/');
  await button('Guest').click();
  await button('Sign out').click();
  await heading('Welcome back');
  await button('Continue as guest').click();
  await heading('Hi, Guest');
  await nav.getByRole('link',{name:'Expenses'}).click();
  await row.waitFor();
  assert.deepEqual(pageErrors,[]);
  console.log('Browser smoke: images, guest setup, transactions, reload, CSV, advice, analytics, goals, direct React URL and sign-out passed.');
} finally {
  if(browser)await browser.close();
  if(server.exitCode===null&&server.signalCode===null){const end=once(server,'exit');server.kill();await end;}
}
