Object.assign(ICON,{dash:'M4 4h7v7H4V4Zm9 0h7v4h-7V4Zm0 7h7v9h-7v-9ZM4 13h7v7H4v-7Z',weight:'M5 5h14l2 15H3L5 5Zm4.5 6.5a2.5 2.5 0 0 1 5 0',tl:'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',doc:'M6 3h8l4 4v14H6V3Zm7 0v5h5M9 13h6M9 17h6',user:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 9a7 7 0 0 1 14 0',cal:'M4 6h16v14H4V6Zm0 5h16M8 3v4m8-4v4',print:'M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7v-7Z',link:'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',copy:'M9 9h11v11H9V9ZM5 15V4h11',out:'M10 4H5v16h5M15 8l4 4-4 4M19 12H9',dose:'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z',wave:'M3 12c2-4 4-4 6 0s4 4 6 0 4-4 6 0',refresh:'M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5',edit:'M4 20h4L19 9l-4-4L4 16v4Z',trash:'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13'});
window.Header=()=>null; // legacy round-1 screens render their own header; the shell replaces it
const NOW=new Date(2026,9,31);
const D_=(m,d)=>new Date(2026,m-1,d);
const R2_DOSES=[[10,29],[10,22],[10,15],[10,8],[10,1],[9,24],[9,17],[9,10],[9,3]].map(([m,d])=>D_(m,d));
const R2_WEIGHTS=[[9,3,76.8],[9,10,76.1],[9,17,75.5],[9,24,75.0],[10,1,74.4],[10,8,73.9],[10,15,73.3],[10,22,72.6],[10,29,72.0]].map(([m,d,v])=>({d:D_(m,d),v}));
const R2_NAUSEA=[[9,25],[10,9],[10,16],[10,23],[10,24],[10,30]].map(([m,d])=>D_(m,d));
const fn1=n=>n.toLocaleString('pl-PL',{minimumFractionDigits:1,maximumFractionDigits:1});
const kg=n=>fn1(n)+' kg';
const dkg=n=>(n>0?'+':n<0?'−':'')+fn1(Math.abs(n))+' kg';
const dShort=d=>fmt(d,{day:'numeric',month:'short'});
const dLong=d=>fmt(d,{day:'numeric',month:'long',year:'numeric'});
const R2Nav=React.createContext({go:()=>{},cur:''});
const R2_NAV=[['dashboard','Panel','dash'],['weight','Dziennik wagi','weight'],['timeline','Oś czasu','tl'],['summary','Podsumowanie dla lekarza','doc'],['profile','Profil','user'],['taper','Plan zakończenia terapii','cal']];
const R2_USER='anna.kowalska@example.pl';
function useW(){const ref=React.useRef(null),[w,setW]=React.useState(0);React.useLayoutEffect(()=>{const el=ref.current;if(!el)return;const f=()=>setW(el.clientWidth);f();const ro=new ResizeObserver(f);ro.observe(el);return()=>ro.disconnect()},[]);return[ref,w]}
function R2Links({ids,size=22,onGo}){const{go,cur}=React.useContext(R2Nav);return<>{R2_NAV.filter(n=>!ids||ids.includes(n[0])).map(([id,t,ic])=><a key={id} href="#" aria-current={cur===id?'page':undefined} onClick={e=>{e.preventDefault();go(id);onGo&&onGo()}}><Ic n={ic} s={size}/><span>{t}</span></a>)}</>}
const R2Brand=()=>{const{go}=React.useContext(R2Nav);return<a className="brand" href="#" onClick={e=>{e.preventDefault();go('dashboard')}}><i></i>Dozelia</a>};
function R2Shell({chrome='app',children}){
  const{go}=React.useContext(R2Nav);const[open,setOpen]=React.useState(false);
  if(chrome==='none')return children;
  if(chrome==='min')return<><header className="top plain" style={{justifyContent:'center'}}><a className="brand" href="#" onClick={e=>{e.preventDefault();go('home')}}><i></i>Dozelia</a></header>{children}</>;
  if(chrome==='out')return<><header className="top out"><a className="brand" href="#" onClick={e=>{e.preventDefault();go('home')}}><i></i>Dozelia</a><span className="who-out">Nie jesteś zalogowany</span><div className="out-act"><Button variant="outline" className="dz-btn sm" type="button" onClick={()=>go('login')}>Zaloguj się</Button><Button className="dz-btn sm" type="button" onClick={()=>go('register')}>Załóż konto</Button></div></header>{children}</>;
  const signout=<Button variant="outline" className="dz-btn sm" type="button" onClick={()=>go('home')}><span className="btn-i"><Ic n="out" s={20}/>Wyloguj się</span></Button>;
  return<div className="shell app">
    <header className="top" onKeyDown={e=>{if(e.key==='Escape')setOpen(false)}}>
      <R2Brand/>
      <Button variant="outline" className="dz-btn sm menu-btn" type="button" aria-expanded={open} aria-controls="r2-menu" onClick={()=>setOpen(!open)}><span className="btn-i"><Ic n={open?'x':'menu'} s={20}/>Menu</span></Button>
      {open&&<div id="r2-menu" className="mpanel"><nav className="nl" aria-label="Główna nawigacja"><R2Links onGo={()=>setOpen(false)}/></nav><div className="who">{R2_USER}</div>{signout}</div>}
    </header>
    <aside className="side"><R2Brand/><nav className="nl" aria-label="Główna nawigacja"><R2Links/></nav><div className="usr2"><span>{R2_USER}</span>{signout}</div></aside>
    <div style={{minWidth:0}}>{children}</div>
    <nav className="tabs" aria-label="Główna nawigacja"><div style={{display:'contents'}}><R2Links ids={['dashboard','weight','timeline','summary']} size={22}/></div></nav>
  </div>;
}
const R2Err=({children})=><R2None>{children}</R2None>;
const R2Empty=({title,children,action})=><div className="empty"><h3>{title}</h3><p className="sub">{children}</p>{action}</div>;
function R2Chart({pts}){
  const[ref,w]=useW(),h=200,L=46,Rr=18,T=30,B=34,n=pts.length;
  const alt='Pierwszy pomiar: '+kg(pts[0].v)+' ('+dLong(pts[0].d)+'). Ostatni pomiar: '+kg(pts[n-1].v)+' ('+dLong(pts[n-1].d)+'). Liczba pomiarów na wykresie: '+n+'.';
  let svg=null;
  if(w){
    const vs=pts.map(p=>p.v);let lo=Math.floor(Math.min(...vs)-.5),hi=Math.ceil(Math.max(...vs)+.5);if(hi-lo<2)hi=lo+2;if((hi-lo)%2)hi++;
    const t0=+pts[0].d,t1=+pts[n-1].d,iw=w-L-Rr,ih=h-T-B;
    const X=p=>n===1||t1===t0?L+iw/2:L+(+p.d-t0)/(t1-t0)*iw,Y=v=>T+(hi-v)/(hi-lo)*ih;
    const f=pts[0],l=pts[n-1];
    svg=<svg width={w} height={h} role="img" aria-label={alt} style={{display:'block'}}>
      {[lo,(lo+hi)/2,hi].map(t=><g key={t}><line x1={L} x2={w-Rr} y1={Y(t)} y2={Y(t)} stroke="var(--chart-grid)" strokeWidth="1"/><text x={L-8} y={Y(t)+4} textAnchor="end" className="ch-t">{t}</text></g>)}
      {n>1&&<path d={pts.map((p,i)=>(i?'L':'M')+X(p).toFixed(1)+' '+Y(p.v).toFixed(1)).join('')} fill="none" stroke="var(--chart-line)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round"/>}
      {pts.map((p,i)=><circle key={i} cx={X(p)} cy={Y(p.v)} r={i===0||i===n-1?5.5:3.5} fill={i===n-1?'var(--chart-line)':'var(--card)'} stroke="var(--chart-line)" strokeWidth="2.5"/>)}
      <text x={X(f)} y={Y(f.v)-12} textAnchor={n===1?'middle':'start'} className="ch-v">{fn1(f.v)}</text>
      {n>1&&<text x={X(l)} y={Y(l.v)-12} textAnchor="end" className="ch-v">{fn1(l.v)}</text>}
      <text x={n===1?X(f):L} y={h-10} textAnchor={n===1?'middle':'start'} className="ch-t">{dShort(f.d)}</text>
      {n>1&&<text x={w-Rr} y={h-10} textAnchor="end" className="ch-t">{dShort(l.d)}</text>}
    </svg>;
  }
  return<div ref={ref} className="ch" style={{height:h}}>{svg}</div>;
}
function R2Trend({pts,loading}){
  const n=pts.length;
  if(loading)return<Card className="card-pad" aria-busy="true"><h2>Waga w czasie</h2><dl className="kv" aria-hidden="true">{['Pierwszy pomiar','Ostatni pomiar','Liczba pomiarów na wykresie'].map(t=><div key={t}><dt>{t}</dt><dd><Sk w="4rem"/></dd></div>)}</dl><div style={{height:200,borderRadius:'var(--radius-lg)',background:'var(--muted)',border:'1px solid var(--border)'}} aria-hidden="true"></div></Card>;
  if(n<2)return<Card className="card-pad"><h2>Waga w czasie</h2><R2None>Wykres pojawi się, gdy zapiszesz co najmniej dwa pomiary.</R2None></Card>;
  return<Card className="card-pad"><h2>Waga w czasie</h2>
    <dl className="kv"><div><dt>Pierwszy pomiar</dt><dd>{kg(pts[0].v)}<small>{dShort(pts[0].d)}</small></dd></div><div><dt>Ostatni pomiar</dt><dd>{kg(pts[n-1].v)}<small>{dShort(pts[n-1].d)}</small></dd></div><div><dt>Liczba pomiarów na wykresie</dt><dd>{n}</dd></div></dl>
    <R2Chart pts={pts}/>
  </Card>;
}
const R2None=({children})=><p className="sub" style={{border:'1px dashed var(--input)',borderRadius:'var(--radius-lg)',padding:16,background:'var(--card)',margin:0}}>{children}</p>;
const R2_DISC=['Tylko informacyjnie — to nie jest porada medyczna.','Ten plan posiłków nie zastępuje porady dietetyka ani lekarza. Propozycje posiłków według fazy cyklu mają charakter ogólny i nie zostały zweryfikowane przez dietetyka. Stosuj się do zaleceń lekarza, który przepisał lek, oraz dietetyka.'];
const R2Sk=({rows=4})=><ul className="rl" aria-hidden="true">{Array.from({length:rows},(_,i)=><li key={i} className="rw"><span className="d"><Sk w="3.5rem"/></span><span><Sk w={`${60-i*6}%`}/></span></li>)}</ul>;
Object.assign(window,{NOW,D_,R2_DOSES,R2_WEIGHTS,R2_NAUSEA,fn1,kg,dkg,dShort,dLong,R2Nav,R2_NAV,R2_USER,useW,R2Shell,R2Err,R2Empty,R2Chart,R2Trend,R2Sk,R2None,R2_DISC});
