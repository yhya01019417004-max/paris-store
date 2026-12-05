import {createClient} from 'https://esm.sh/@supabase/supabase-js@2';
import {SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY} from './config.js';
const db=createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY);
const el=id=>document.getElementById(id);
const status=t=>el('status').textContent=t;
let activeUser=null, generation=0;
async function load(){
 const g=++generation;
 const {data,error}=await db.from('products').select('id,name,size,color,quantity,cost_price,sale_price,wholesale_price').order('name');
 if(g!==generation||!activeUser)return;
 if(error){status(error.message);return;}
 products=data; renderSale(); void historyLoad(); el('rows').replaceChildren();
 for(const p of data){const tr=document.createElement('tr');for(const k of ['name','size','color','quantity','cost_price','sale_price']){const td=document.createElement('td');td.textContent=p[k]??'';tr.append(td);}el('rows').append(tr);}
 status('تم تحديث المخزون');
}
function show(session){activeUser=session?.user??null;el('login').hidden=!!activeUser;el('app').hidden=!activeUser;if(activeUser)void load();else{generation++;products=[];cart.clear();renderSale();historyRows.replaceChildren();historySummary.textContent='';el('rows').replaceChildren();el('productForm').reset();}}
el('loginForm').onsubmit=async e=>{e.preventDefault();const b=e.target.querySelector('button');b.disabled=true;try{const f=new FormData(e.target);const {error}=await db.auth.signInWithPassword({email:String(f.get('email')).trim(),password:String(f.get('password'))});if(error)status('تعذر تسجيل الدخول: '+error.message);else e.target.reset();}catch(err){status(String(err));}finally{b.disabled=false;}};
el('logout').onclick=async()=>{const {error}=await db.auth.signOut();status(error?error.message:'تم تسجيل الخروج');};
el('refresh').onclick=()=>void load();
el('productForm').onsubmit=async e=>{e.preventDefault();if(!activeUser)return;const b=e.target.querySelector('button');b.disabled=true;try{const p=Object.fromEntries(new FormData(e.target));for(const k of ['quantity','cost_price','sale_price','wholesale_price'])p[k]=Number(p[k]);if(!p.name.trim()||!Number.isInteger(p.quantity)||['quantity','cost_price','sale_price','wholesale_price'].some(k=>!Number.isFinite(p[k])||p[k]<0))throw Error('راجع البيانات');p.name=p.name.trim();const {error}=await db.from('products').insert(p);if(error)throw error;e.target.reset();await load();status('تم حفظ المنتج');}catch(err){status(err.message??String(err));}finally{b.disabled=false;}};
db.auth.onAuthStateChange((_event,session)=>{setTimeout(()=>show(session),0);});

let products=[],cart=new Map();
const panel=document.createElement('section');
panel.innerHTML='<h2>فاتورة بيع</h2><form id="saleForm"><label>العميل <input id="customer"></label><label>نوع البيع <select id="saleType"><option value="retail">قطاعي</option><option value="wholesale">جملة</option></select></label><label>المنتج <select id="saleProduct"></select></label><label>الكمية <input id="saleQty" type="number" min="1" value="1"></label><button type="button" id="addLine">إضافة للفاتورة</button><div id="cartLines"></div><label>الخصم <input id="discount" type="number" min="0" step="0.01" value="0"></label><label>المدفوع <input id="paid" type="number" min="0" step="0.01" value="0"></label><button type="button" id="fullPay">دفع كامل</button><label>طريقة الدفع <select id="payment"><option value="cash">نقدي</option><option value="card">بطاقة</option><option value="transfer">تحويل</option><option value="credit">آجل</option></select></label><p id="saleTotals"></p><button>حفظ الفاتورة</button></form><p id="saleMessage" role="status"></p>';
el('app').append(panel);
const price=p=>Number(el('saleType').value==='wholesale'?p.wholesale_price:p.sale_price);
function totals(){let total=0,cost=0;for(const [id,q] of cart){const p=products.find(x=>x.id===id);if(p){total+=price(p)*q;cost+=Number(p.cost_price)*q;}}return {total:total-Number(el('discount').value),cost};}
function renderSale(){const s=el('saleProduct'),old=s.value;s.replaceChildren();for(const p of products){const o=document.createElement('option');o.value=p.id;o.textContent=[p.name,p.size,p.color,'متاح: '+p.quantity].join(' | ');s.append(o);}if(products.some(p=>p.id===old))s.value=old;const lines=el('cartLines');lines.replaceChildren();for(const [id,q] of cart){const p=products.find(x=>x.id===id);if(!p)continue;const row=document.createElement('p');row.textContent=p.name+' × '+q+' = '+(price(p)*q).toFixed(2)+' ';const b=document.createElement('button');b.type='button';b.textContent='حذف';b.onclick=()=>{cart.delete(id);renderSale();};row.append(b);lines.append(row);}const t=totals();el('saleTotals').textContent='الصافي: '+t.total.toFixed(2)+' | الربح المتوقع: '+(t.total-t.cost).toFixed(2)+' | المتبقي: '+(t.total-Number(el('paid').value)).toFixed(2);}
el('addLine').onclick=()=>{const p=products.find(x=>x.id===el('saleProduct').value),q=Number(el('saleQty').value);if(!p||!Number.isInteger(q)||q<=0||q+(cart.get(p.id)||0)>p.quantity){el('saleMessage').textContent='راجع الكمية المتاحة';return;}cart.set(p.id,q+(cart.get(p.id)||0));renderSale();};
for(const id of ['saleType','discount','paid'])el(id).oninput=renderSale;
el('fullPay').onclick=()=>{el('paid').value=Math.max(0,totals().total).toFixed(2);renderSale();};
el('saleForm').onsubmit=async e=>{e.preventDefault();if(!activeUser||!cart.size)return;const b=e.submitter;b.disabled=true;try{const {data,error}=await db.rpc('create_sale',{p_items:Array.from(cart,([product_id,quantity])=>({product_id,quantity})),p_customer:el('customer').value,p_sale_type:el('saleType').value,p_payment_method:el('payment').value,p_discount:Number(el('discount').value),p_paid:Number(el('paid').value)});if(error)throw error;cart.clear();e.target.reset();el('saleMessage').textContent='تم حفظ الفاتورة: '+data;await load();await cashLoad();}catch(err){el('saleMessage').textContent='تعذر حفظ الفاتورة: '+err.message;}finally{b.disabled=false;}};

const historyPanel=document.createElement('section');
historyPanel.innerHTML='<h2>سجل الفواتير</h2><button id="historyRefresh">تحديث الفواتير</button><p id="historySummary"></p><div id="historyRows"></div>';
el('app').append(historyPanel);
const historyRows=el('historyRows'),historySummary=el('historySummary');
let historyGeneration=0;
async function historyLoad(){
 const g=++historyGeneration,u=activeUser?.id;if(!u)return;
 const {data,error}=await db.from('sales').select('id,invoice_number,customer_name,sale_type,total_amount,total_cost,paid_amount,discount,payment_method').eq('user_id',u);
 if(g!==historyGeneration||activeUser?.id!==u)return;
 if(error){historySummary.textContent=error.message;return;}
 let total=0,cost=0,paid=0;historyRows.replaceChildren();
 for(const s of data){total+=Number(s.total_amount);cost+=Number(s.total_cost);paid+=Number(s.paid_amount);const p=document.createElement('p');p.textContent='فاتورة '+(s.invoice_number||s.id)+' | '+(s.customer_name||'عميل نقدي')+' | '+s.total_amount+' جنيه';const b=document.createElement('button');b.textContent='عرض وطباعة';b.onclick=()=>printSale(s);p.append(b);historyRows.append(p);}
 historySummary.textContent='إجمالي الفواتير: '+data.length+' | المبيعات: '+total.toFixed(2)+' | مجمل الربح: '+(total-cost).toFixed(2)+' | المحصل حسب الفواتير: '+paid.toFixed(2)+' | المتبقي: '+(total-paid).toFixed(2);
}
el('historyRefresh').onclick=historyLoad;
async function printSale(s){
 const u=activeUser?.id;if(!u)return;
 const {data,error}=await db.from('sale_items').select('product_name,quantity,unit_price').eq('sale_id',s.id);
 if(activeUser?.id!==u)return;
 if(error){historySummary.textContent=error.message;return;}
 const receipt=document.createElement('section');receipt.id='printReceipt';
 const old=el('printReceipt');if(old)old.remove();
 for(const line of ['PARIS STORE','فاتورة '+(s.invoice_number||s.id),'العميل: '+(s.customer_name||'غير محدد'),...data.map(i=>i.product_name+' × '+i.quantity+' — '+i.unit_price+' جنيه للقطعة'),'الخصم: '+s.discount,'الإجمالي: '+s.total_amount,'المدفوع: '+s.paid_amount,'المتبقي: '+(Number(s.total_amount)-Number(s.paid_amount))]){const p=document.createElement('p');p.textContent=line;receipt.append(p);}
 const style=document.createElement('style');style.textContent='@media print {body > *:not(#printReceipt){display:none!important} #printReceipt{display:block!important;background:white;color:black}}';receipt.append(style);
 const b=document.createElement('button');b.textContent='طباعة';b.onclick=()=>{b.hidden=true;close.hidden=true;window.print();b.hidden=false;close.hidden=false;};const close=document.createElement('button');close.textContent='إغلاق';close.onclick=()=>receipt.remove();receipt.append(b,close);document.body.append(receipt);receipt.scrollIntoView();
}

const cashPanel=document.createElement('section');cashPanel.id='cashPanel';cashPanel.innerHTML='<h2>الخزينة</h2><button id="cashRefresh">تحديث الخزينة</button><h3 id="cashBalance" style="font-size:1.6rem;color:#d9b66b"></h3><p id="cashChannels"></p><p id="cashSummary"></p><div id="cashRows"></div>';el('app').append(cashPanel);
async function cashLoad(){const u=activeUser?.id;if(!u)return;const {data,error}=await db.from('cash_transactions').select('transaction_type,amount,description,payment_method').eq('user_id',u);if(activeUser?.id!==u)return;el('cashRows').replaceChildren();el('cashBalance').textContent='';el('cashChannels').textContent='';if(error){el('cashSummary').textContent=error.message;return;}let income=0,out=0,other=0,unknown=0;const balances={cash:0,card:0,transfer:0,other:0};for(const t of data){const a=Number(t.amount);if(t.transaction_type==='income')income+=a;else if(t.transaction_type==='expense')out+=a;else {other+=a;unknown++;}if(['income','expense'].includes(t.transaction_type)){const k=['cash','card','transfer'].includes(t.payment_method)?t.payment_method:'other';balances[k]+=(t.transaction_type==='income'?a:-a);}const p=document.createElement('p');p.textContent=[t.description==='Sale invoice'?'فاتورة بيع':t.description,({income:'مقبوضات',expense:'مصروفات'})[t.transaction_type]||t.transaction_type,({cash:'نقدي',card:'بطاقة',transfer:'تحويل'})[t.payment_method]||t.payment_method,a.toFixed(2)+' جنيه'].join(' | ');el('cashRows').append(p);}el('cashBalance').textContent='رصيد الخزينة النقدي: '+balances.cash.toFixed(2)+' جنيه';el('cashChannels').textContent='البطاقات: '+balances.card.toFixed(2)+' | التحويلات: '+balances.transfer.toFixed(2)+' | طرق أخرى: '+balances.other.toFixed(2)+' | صافي الحركات المعروفة: '+(income-out).toFixed(2)+' جنيه (بدون رصيد افتتاحي)'+(unknown?' — توجد حركات غير مصنفة لم تدخل في الرصيد':'');el('cashSummary').textContent='المقبوضات: '+income.toFixed(2)+' | المصروفات: '+out.toFixed(2)+' | حركات أخرى: '+other.toFixed(2);}
el('cashRefresh').onclick=cashLoad;
const nav=document.createElement('section');nav.innerHTML='<h2>القائمة الرئيسية</h2>';el('app').prepend(nav);
const expensePanel=document.createElement('section');expensePanel.innerHTML='<h2>المصروفات</h2><form id="expenseForm"><label>البند<input name="category" required placeholder="إيجار، كهرباء، أجور"></label><label>البيان<input name="description"></label><label>المبلغ<input name="amount" type="number" min="0.01" step="0.01" required></label><label>طريقة الدفع<select name="payment"><option value="cash">نقدي</option><option value="card">بطاقة</option><option value="transfer">تحويل</option></select></label><button>حفظ المصروف</button></form><p id="expenseStatus"></p><div id="expenseRows"></div>';el('app').append(expensePanel);
async function expenseLoad(){const u=activeUser?.id;if(!u)return;const {data,error}=await db.from('expenses').select('category,description,amount,expense_date').eq('user_id',u);if(activeUser?.id!==u)return;el('expenseRows').replaceChildren();if(error){el('expenseStatus').textContent=error.message;return;}let sum=0;for(const t of data){sum+=Number(t.amount);const p=document.createElement('p');p.textContent=[t.expense_date,t.category,t.description,t.amount+' جنيه'].join(' | ');el('expenseRows').append(p);}const p=document.createElement('h3');p.textContent='إجمالي المصروفات: '+sum.toFixed(2)+' جنيه';el('expenseRows').prepend(p);}
el('expenseForm').onsubmit=async e=>{e.preventDefault();if(!activeUser)return;const b=e.submitter;b.disabled=true;try{const f=new FormData(e.target);const {error}=await db.rpc('add_expense',{p_category:String(f.get('category')).trim(),p_description:String(f.get('description')),p_amount:Number(f.get('amount')),p_payment_method:f.get('payment')});if(error)throw error;e.target.reset();el('expenseStatus').textContent='تم حفظ المصروف';await expenseLoad();await cashLoad();}catch(err){el('expenseStatus').textContent=err.message;}finally{b.disabled=false;}};
const sections=Array.from(el('app').children).filter(x=>x.tagName==='SECTION'&&x!==nav);
for(const [i,label] of ['إضافة منتج','المخزون','فاتورة بيع','سجل الفواتير','الخزينة','المصروفات'].entries()){const b=document.createElement('button');b.textContent=label;b.onclick=()=>{sections.forEach((s,j)=>s.hidden=j!==i);if(i===4)void cashLoad();if(i===5)void expenseLoad();sections[i]?.scrollIntoView({behavior:'smooth'});};nav.append(b);}
const all=document.createElement('button');all.textContent='عرض كل الأقسام';all.onclick=()=>sections.forEach(s=>s.hidden=false);nav.append(all);
