import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
import {SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY} from './config.js';
const db=createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY);
const el=id=>document.getElementById(id);
const status=t=>el('status').textContent=t;
let activeUser=null, generation=0;
async function load(){
 const g=++generation;
 const {data,error}=await db.from('products').select('name,size,color,quantity,cost_price,sale_price').order('name');
 if(g!==generation||!activeUser)return;
 if(error){status(error.message);return;}
 el('rows').replaceChildren();
 for(const p of data){const tr=document.createElement('tr');for(const k of ['name','size','color','quantity','cost_price','sale_price']){const td=document.createElement('td');td.textContent=p[k]??'';tr.append(td);}el('rows').append(tr);}
 status('تم تحديث المخزون');
}
function show(session){activeUser=session?.user??null;el('login').hidden=!!activeUser;el('app').hidden=!activeUser;if(activeUser)void load();else{generation++;el('rows').replaceChildren();el('productForm').reset();}}
el('loginForm').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;try{const f=new FormData(e.target);const {error}=await db.auth.signInWithPassword({email:String(f.get('email')).trim(),password:String(f.get('password'))});if(error)status('تعذر تسجيل الدخول: '+error.message);else e.target.reset();}catch(err){status(String(err));}finally{b.disabled=false;}};
el('logout').onclick=async()=>{const {error}=await db.auth.signOut();status(error?error.message:'تم تسجيل الخروج');};
el('refresh').onclick=()=>void load();
el('productForm').onsubmit=async e=>{e.preventDefault();if(!activeUser)return;const b=e.target.querySelector('button');b.disabled=true;try{const p=Object.fromEntries(new FormData(e.target));for(const k of ['quantity','cost_price','sale_price','wholesale_price'])p[k]=Number(p[k]);if(!p.name.trim()||!Number.isInteger(p.quantity)||['quantity','cost_price','sale_price','wholesale_price'].some(k=>!Number.isFinite(p[k])||p[k]<0))throw Error('راجع البيانات');p.name=p.name.trim();const {error}=await db.from('products').insert(p);if(error)throw error;e.target.reset();await load();status('تم حفظ المنتج');}catch(err){status(err.message??String(err));}finally{b.disabled=false;}};
db.auth.onAuthStateChange((_event,session)=>{setTimeout(()=>show(session),0);});
