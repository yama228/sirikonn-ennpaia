import './style.css';

type Speed = 0 | 1 | 2 | 4 | 8;
interface State { year:number; day:number; hour:number; speed:Speed; cash:number; debt:number; reputation:number; elapsed:number; log:string[] }
const KEY='silicon-empire-save-v1';
let s:State={year:1970,day:1,hour:8,speed:1,cash:2500000,debt:500000,reputation:10,elapsed:0,log:['1970年1月1日 08:00 — 会社を設立しました。','創業資金を元手に、最初の事業計画を立てましょう。']};
let last=performance.now(),acc=0,saveAt=0;
const money=(n:number)=>new Intl.NumberFormat('ja-JP',{style:'currency',currency:'USD',maximumFractionDigits:0}).format(n);
const date=()=>s.year+'年 '+String(Math.floor((s.day-1)/30)+1).padStart(2,'0')+'月 '+String((s.day-1)%30+1).padStart(2,'0')+'日';
function log(v:string){s.log.unshift(date()+' '+String(s.hour).padStart(2,'0)+':00 — '+v);s.log=s.log.slice(0,30)}
function tick(){s.hour++;s.elapsed++;if(s.hour>=24){s.hour=0;s.day++;s.cash-=2400;if(s.day>360){s.day=1;s.year++;log('新年度。現金残高: '+money(s.cash))}else if(s.day%30===1)log('月次決算。現金残高: '+money(s.cash))}}
function valid(v:unknown):v is State{if(!v||typeof v!=='object')return false;const x=v as State;return Number.isInteger(x.year)&&x.year>=1970&&Number.isInteger(x.day)&&x.day>=1&&x.day<=360&&Number.isInteger(x.hour)&&x.hour>=0&&x.hour<24&&Number.isFinite(x.cash)&&Number.isFinite(x.debt)&&Number.isFinite(x.reputation)&&Number.isInteger(x.elapsed)&&Array.isArray(x.log)}
function save(){try{localStorage.setItem(KEY,JSON.stringify(s));status('保存済み')}catch{status('保存失敗')}}
function status(v:string){const el=document.querySelector('#save-status');if(el)el.textContent=v}
function esc(v:string){return v.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]||c))}
function render(){
 const root=document.querySelector<HTMLDivElement>('#app');if(!root)return;
 const speeds:Speed[]=[0,1,2,4,8];
 root.innerHTML='<header class="topbar"><div class="brand"><span class="brand-mark">Si</span><div><strong>SILICON EMPIRE</strong><small>SEMICONDUCTOR INDUSTRY SIMULATOR</small></div></div><div class="top-actions"><span id="save-status">自動保存有効</span><button class="quiet-button" id="save-button">保存</button></div></header>'+
 '<main><section class="hero"><div><div class="eyebrow">FOUNDER\'S OFFICE · '+s.year+'</div><h1>半導体産業の歴史を、<em>自ら築け。</em></h1><p>1970年。小さなCPUメーカーとして、あなたの帝国が始まる。</p></div><div class="date-panel"><span>SIMULATION DATE</span><strong>'+date()+'</strong><b>'+String(s.hour).padStart(2,'0')+':00</b></div></section>'+
 '<section class="control-strip"><div class="clock-state"><span class="pulse '+(s.speed===0?'paused':'')+'"></span><strong>'+(s.speed===0?'一時停止中':'シミュレーション進行中')+'</strong></div><div class="speed-controls"><span>速度</span>'+speeds.map(v=>'<button data-speed="'+v+'" class="speed-button '+(s.speed===v?'active':'')+'">'+(v===0?'Ⅱ':v+'×')+'</button>').join('')+'</div></section>'+
 '<section class="metrics"><article class="metric-card"><span>現金残高</span><strong>'+money(s.cash)+'</strong><small>運転資金</small></article><article class="metric-card"><span>有利子負債</span><strong>'+money(s.debt)+'</strong><small>借入残高</small></article><article class="metric-card"><span>企業評価</span><strong>'+s.reputation+' <i>/ 100</i></strong><small>市場での信用</small></article><article class="metric-card"><span>累計経過時間</span><strong>'+s.elapsed.toLocaleString('ja-JP')+'<i> 時間</i></strong><small>創業からの時間</small></article></section>'+
 '<section class="content-grid"><article class="panel"><div class="panel-heading"><div><div class="eyebrow">COMPANY PROFILE</div><h2>企業概要</h2></div><span class="tag">創業初期</span></div><div class="company-name">新興半導体工業</div><div class="detail-row"><span>設立</span><strong>1970年</strong></div><div class="detail-row"><span>本日の営業費用</span><strong>$2,400</strong></div><div class="detail-row"><span>本日の売上</span><strong>$0</strong></div><div class="notice"><span>i</span><p>現在はPhase 0。時間・財務・セーブ基盤を検証する段階です。工場や製造設備は次のフェーズで実装します。</p></div></article>'+
 '<article class="panel"><div class="panel-heading"><div><div class="eyebrow">COMPANY CHRONICLE</div><h2>経営記録</h2></div><span class="tag">LATEST</span></div><div class="log-list">'+s.log.map(v=>'<div class="log-entry"><span class="log-dot"></span><p>'+esc(v)+'</p></div>').join('')+'</div></article></section><footer><span>SILICON EMPIRE · DEVELOPMENT BUILD 0.1.0</span><span>PHASE 0 / FOUNDATION</span></footer></main>';
 root.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach(b=>b.addEventListener('click',()=>{s.speed=Number(b.dataset.speed) as Speed;render()}));
 root.querySelector('#save-button')?.addEventListener('click',save);
}
function frame(now:number){const d=Math.min((now-last)/1000,1);last=now;if(s.speed>0){acc+=d*s.speed;while(acc>=1){tick();acc--}}if(now-saveAt>15000){saveAt=now;save()}requestAnimationFrame(frame)}
function boot(){try{const raw=localStorage.getItem(KEY);if(raw){const p:unknown=JSON.parse(raw);if(valid(p)){s=p;log('保存データを読み込みました。')}}}catch{/* ignore invalid local save */}render();requestAnimationFrame(frame)}
boot();
