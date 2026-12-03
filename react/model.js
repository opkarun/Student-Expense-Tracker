export const pages = ['dashboard', 'expenses', 'analytics', 'goals', 'login', 'setup'];
const legacyRoutes = {'expenses.html':'expenses', 'analytics.html':'analytics', 'goals.html':'goals',
  'login.html':'login', 'guest-loading.html':'login', 'onboarding.html':'setup'};
export function readRoute(location) {
  const hash = location.hash.replace(/^#/, '');
  const [name, action] = hash.split('/');
  if (pages.includes(name)) return {name, action};
  const filename = location.pathname.split('/').pop();
  return {name:legacyRoutes[filename] || 'dashboard', action:
    filename === 'guest-loading.html' ? 'guest' :
    filename === 'onboarding.html' && name === 'budget' ? 'budget' :
    filename === 'onboarding.html' && new URLSearchParams(location.search).get('edit') === '1' ? 'edit' :
    name === 'signup' || name === 'add' ? name : undefined};
}
export function csvText(transactions) {
  const quote = value => {
    let s = String(value ?? '');
    if (typeof value === 'string' && /^[\s]*[=+@-]|^[\t\r\n]/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"','""') + '"';
  };
  return ['Date,Type,Title,Category,Amount', ...transactions.map(t =>
    [t.date,t.type,t.title,t.category,(t.amount/100).toFixed(2)].map(quote).join(',')
  )].join('\r\n');
}
export function monthRange(month, store) {
  const [year, number] = month.split('-').map(Number);
  return [month+'-01', month+'-'+String(store.daysInMonth(year,number)).padStart(2,'0')];
}
export function localAdvice({total,budget,largest,format}) {
  const advice = [];
  if (total === 0) return ['Log a few expenses to get spending tips for this month.'];
  if (budget > 0) advice.push(total > budget
    ? 'You are '+format(total-budget)+' over your monthly budget. Review optional expenses first.'
    : 'You have '+format(budget-total)+' left in your monthly budget.');
  else advice.push('Set a monthly budget to see how much you have left to spend.');
  if (largest) advice.push(largest.label+' is your largest spending category at '+format(largest.amount)+'.');
  return advice;
}
