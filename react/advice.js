// Local tips work without an API key. External advice is only requested via its separate button.
const storageKey = "ss_gemini_api_key";
const endpoint='https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent';
export function installedAdviceKey() {
  try {return window.localStorage.getItem(storageKey)?.trim() || '';}
  catch {return '';}
}
export function requestAdvice({categoryTotals,budget,currency,signal}){
  const key=installedAdviceKey();
  if(!key)return Promise.reject(new Error('No Gemini key is configured.'));
  const prompt='Suggest three short spending tips for a student. Do not ask for personal information. '
    +'These are monthly totals by category in '+currency+': '+JSON.stringify(categoryTotals)
    +'. Monthly budget: '+String(budget||0)+'. Write plain text.';
  return fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':key},
    signal,body:JSON.stringify({contents:[{parts:[{text:prompt}]}]})}).then(res=>{
    if(!res.ok)throw new Error('Gemini could not return tips.');
    return res.json();
  }).then(data=>{
    const text=data.candidates?.[0]?.content?.parts?.map(part=>part.text).filter(Boolean).join('\n');
    if(!text)throw new Error('Gemini returned no tips.');
    return [text];
  });
}
