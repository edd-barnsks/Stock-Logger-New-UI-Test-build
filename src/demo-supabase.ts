// TEST BUILD ONLY. No HTTP requests, no live credentials, no real authentication.
import type { SupabaseClient } from '@supabase/supabase-js';

type Row = Record<string, any>;
type Database = Record<string, Row[]>;
const DB_KEY = 'stocklogger-local-demo-v1';
const SESSION_KEY = 'stocklogger-local-demo-session';
const password = 'StockDemo123!';
const initial = (): Database => ({
  profiles: [
    {id:'10000000-0000-4000-8000-000000000001', username:'demo-admin', first_name:'Demo', last_name:'Admin', email:'admin@stocklogger.test', role:'admin', active:true},
    {id:'10000000-0000-4000-8000-000000000002', username:'demo-cashier', first_name:'Demo', last_name:'Cashier', email:'cashier@stocklogger.test', role:'employee', active:true},
  ],
  products: [
    {sku:'BLB-001', name:'LED bulb 9 W', stock_quantity:28, selling_price:85},
    {sku:'BOX-220', name:'Carton 40x30', stock_quantity:0, selling_price:35},
    {sku:'BLT-001', name:'Hex bolts M8', stock_quantity:115, selling_price:7},
    {sku:'FLA-001', name:'Flashlight', stock_quantity:68, selling_price:125},
    {sku:'PLT-014', name:'Pallet wrap', stock_quantity:42, selling_price:90},
    {sku:'SCR-001', name:'Screwdrvier set', stock_quantity:4, selling_price:230},
    {sku:'PVC-001', name:'PVC pipe 1/2 in', stock_quantity:48, selling_price:110},
    {sku:'HMR-001', name:'Claw hammer', stock_quantity:18, selling_price:240},
  ].map((row,i)=>({...row,id:`20000000-0000-4000-8000-${String(i+1).padStart(12,'0')}`})),
  suppliers: [{id:'supplier-demo-1',name:'Demo Hardware Supply',contact_person:'Sample Contact',phone:'0000000000',email:'supplier@example.test',address:'Demo warehouse',active:true}],
  categories:[{id:'cat-demo-1', name:'Tools'}],
  sales:[], sale_items:[], returns:[], inventory_movements:[], audit_logs:[], deliveries:[],
});
function db(): Database {
  const stored = localStorage.getItem(DB_KEY);
  if (stored) { try { return JSON.parse(stored); } catch { /* reseed invalid data */ } }
  const data=initial(); saveDb(data); return data;
}
function saveDb(data: Database) { localStorage.setItem(DB_KEY, JSON.stringify(data)); }
function caller(): Row | undefined { return db().profiles.find(p=>p.id===localStorage.getItem(SESSION_KEY)); }
function authUser(p: Row) { return {id:p.id,email:p.email}; }
function ok(data: any = null) { return {data,error:null}; }
function fail(message: string, code='demo_error') { return {data:null,error:{message,code}}; }
function admin() { const p=caller(); return p?.active === true && p.role === 'admin'; }
function active() { return caller()?.active === true; }
const now=()=>new Date().toISOString();
const uid=()=>crypto.randomUUID();
const round=(n:number)=>Math.round((n+Number.EPSILON)*100)/100;

class DemoQuery implements PromiseLike<any> {
  private filters: ((row: Row)=>boolean)[]=[];
  private sort?: {key:string,asc:boolean};
  private cap?: number;
  private singleMode: 'single'|'maybe'|null=null;
  private operation: 'read'|'insert'|'upsert'|'unsupported'='read';
  private payload: Row[]=[];
  constructor(private table:string) {}
  select(_columns='*'){return this;}
  eq(key:string,value:any){this.filters.push(r=>r[key]===value);return this;}
  neq(key:string,value:any){this.filters.push(r=>r[key]!==value);return this;}
  in(key:string,values:any[]){this.filters.push(r=>values.includes(r[key]));return this;}
  order(key:string,opts:{ascending?:boolean}={}){this.sort={key,asc:opts.ascending!==false};return this;}
  limit(n:number){this.cap=n;return this;}
  single(){this.singleMode='single';return this;}
  maybeSingle(){this.singleMode='maybe';return this;}
  insert(payload:Row|Row[]){this.operation='insert';this.payload=Array.isArray(payload)?payload:[payload];return this;}
  upsert(payload:Row|Row[],_options?:unknown){this.operation='upsert';this.payload=Array.isArray(payload)?payload:[payload];return this;}
  update(_payload:Row){this.operation='unsupported';return this;}
  delete(){this.operation='unsupported';return this;}
  async execute(){
    if (!active()) return fail('Sign in to the local demo.');
    const data=db();
    if (!data[this.table]) return fail('Table unavailable in the local demo.');
    let rows=data[this.table];
    if (this.operation!=='read') {
      if (!['audit_logs','deliveries'].includes(this.table) || this.operation==='unsupported') return fail('This action is not simulated in the local test build.');
      const written:Row[]=[];
      for(const entry of this.payload){const row={id:uid(),created_at:now(),updated_at:now(),...entry}; const index=rows.findIndex(r=>r.id===row.id); if(this.operation==='upsert'&&index>=0) rows[index]={...rows[index],...row};else rows.push(row);written.push(row);}
      saveDb(data);rows=written;
    }
    if(this.table==='profiles'&&!admin()) rows=rows.filter(r=>r.id===caller()?.id);
    if(this.table==='audit_logs'&&!admin()&&this.operation==='read') return fail('Admin only.');
    rows=rows.filter(row=>this.filters.every(test=>test(row)));
    if(this.sort){const {key,asc}=this.sort;rows=[...rows].sort((a,b)=>String(a[key]??'').localeCompare(String(b[key]??''))*(asc?1:-1));}
    if(this.cap!==undefined) rows=rows.slice(0,this.cap);
    if(this.table==='inventory_movements') rows=rows.map(row=>({...row,products:{sku:data.products.find(p=>p.id===row.product_id)?.sku??''}}));
    if(this.singleMode) return rows.length===1?ok(rows[0]):this.singleMode==='maybe'&&rows.length===0?ok():fail('Expected one matching record.');
    return ok(rows);
  }
  then<TResult1=any,TResult2=never>(onfulfilled?:((value:any)=>TResult1|PromiseLike<TResult1>)|null,onrejected?:((reason:any)=>TResult2|PromiseLike<TResult2>)|null):PromiseLike<TResult1|TResult2>{return this.execute().then(onfulfilled,onrejected);}
}

async function rpc(name:string,args:Row){
  if(!active())return fail('Sign in to the local demo.');
  const data=db();
  if(name==='admin_update_product_details'){
    if(!admin())return fail('Only active administrators can edit products.','42501');
    const {p_sku,p_name,p_price}=args;
    const product=data.products.find(p=>p.sku===p_sku);
    if(!product)return fail('Product not found.');
    if((p_name!==null&&(typeof p_name!=='string'||!p_name.trim()||p_name.trim().length>160))||typeof p_price!=='number'||!Number.isFinite(p_price)||p_price<0||p_price>99999999.99||Math.abs(p_price*100-Math.round(p_price*100))>0.0001)return fail('Invalid product name or unit price.');
    if(p_name!==null)product.name=p_name.trim();product.selling_price=p_price;saveDb(data);
    return ok({...product});
  }
  if(name==='complete_pos_sale'){
    const lines=args.p_lines as Row[];
    if(!Array.isArray(lines)||!lines.length||!Number.isFinite(args.p_discount_rate)||args.p_discount_rate<0||args.p_discount_rate>100)return fail('Invalid order.');
    let subtotal=0;const saleId=uid();const details:Row[]=[];
    for(const line of lines){const p=data.products.find(row=>row.sku===line.sku);if(!p||!Number.isInteger(line.qty)||line.qty<=0||p.stock_quantity<line.qty||!(p.selling_price>0))return fail('Check stock and saved prices.');const total=round(p.selling_price*line.qty);subtotal+=total;p.stock_quantity-=line.qty;details.push({id:uid(),sale_id:saleId,product_id:p.id,product_name:p.name,quantity:line.qty,unit_price:p.selling_price,line_total:total});data.inventory_movements.push({id:uid(),product_id:p.id,movement_type:'stock_out',quantity:line.qty,note:`Demo sale ${args.p_sale_number}`,created_by:caller()?.id,created_at:now()});}
    subtotal=round(subtotal);const discount=round(subtotal*args.p_discount_rate/100);const vat=round((subtotal-discount)*.12);const total=round(subtotal-discount+vat);if(total<=0)return fail('Sale total must be positive.');
    data.sales.push({id:saleId,sale_number:args.p_sale_number,customer_name:args.p_customer_name,reference:args.p_reference,subtotal,discount,total,created_at:now()});data.sale_items.push(...details);saveDb(data);return ok({sale_id:saleId,sale_number:args.p_sale_number,line_count:lines.length,subtotal,discount,vat,total});
  }
  if(name==='record_stock_movement'){
    const {p_sku,p_type,p_quantity,p_note,p_name}=args;
    if(!Number.isInteger(p_quantity)||p_quantity<=0||!['stock_in','stock_out'].includes(p_type))return fail('Invalid movement.');
    let p=data.products.find(row=>row.sku===p_sku);
    if(!p){if(p_type!=='stock_in'||!p_name)return fail('Product not found.');p={id:uid(),sku:p_sku,name:p_name,stock_quantity:0,selling_price:0};data.products.push(p);}
    if(p_type==='stock_out'&&p.stock_quantity<p_quantity)return fail('Insufficient stock.');p.stock_quantity+=p_type==='stock_in'?p_quantity:-p_quantity;data.inventory_movements.push({id:uid(),product_id:p.id,movement_type:p_type,quantity:p_quantity,note:p_note,created_by:caller()?.id,created_at:now()});saveDb(data);return ok({...p});
  }
  return fail('This RPC is not simulated in the local test build.');
}
const demoClient = {
  from:(table:string)=>new DemoQuery(table),rpc,
  auth:{
    async signInWithPassword(input:{email:string,password:string}){const p=db().profiles.find(r=>r.email===input.email.toLowerCase());if(!p||input.password!==password)return fail('Invalid email or password.','invalid_credentials');localStorage.setItem(SESSION_KEY,p.id);return ok({user:authUser(p),session:{user:authUser(p),access_token:'local-demo-only'}});},
    async getSession(){const p=caller();return ok({session:p?{user:authUser(p),access_token:'local-demo-only'}:null});},
    async getUser(){const p=caller();return p?ok({user:authUser(p)}):fail('No local session.');},
    async signOut(){localStorage.removeItem(SESSION_KEY);return ok();},
    async resetPasswordForEmail(){return fail('Password recovery is not simulated in this local demo.');},
    async updateUser(){return fail('Account editing is not simulated in this local demo.');},
  },
  functions:{async invoke(){return fail('Account management Edge Functions are not simulated in this local demo.');}},
};
// Match the real client type for the existing application; this is deliberately a limited test double.
export const supabase = demoClient as unknown as SupabaseClient;
