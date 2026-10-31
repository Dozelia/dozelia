
function R2Weight({init}){
  const base=init.n==='one'?R2_WEIGHTS.slice(-1):(init.n==='none'||init.fail)?[]:R2_WEIGHTS;
  const[rows,setRows]=React.useState(base);
  const[w,setW]=React.useState(init.err?'abc':''),[dt,setDt]=React.useState(iso(NOW)),[tried,setTried]=React.useState(!!init.err),[saved,setSaved]=React.useState(false);
  const[open,setOpen]=React.useState(null),[ew,setEw]=React.useState(''),[ed,setEd]=React.useState(''),[msg,setMsg]=React.useState('');
  const val=v=>Math.round(+(v||'').trim().replace(',','.')*10)/10;
  const chk=(v,d,t)=>{const s=(v||'').trim().replace(',','.');const a=!t?'':!s?'Podaj swoją wagę.':!/^\d+(\.\d)?$/.test(s)?'Podaj liczbę z co najwyżej jedną cyfrą po przecinku.':(+s<30||+s>300)?'Podaj wartość od 30 do 300 kg.':'';const b=!d?'Podaj prawidłową datę.':parse(d)>NOW?'Data pomiaru nie może być w przyszłości.':'';return[a,b]};
  const[wErr,dErr]=chk(w,dt,tried);
  const submit=e=>{e.preventDefault();setTried(true);setSaved(false);const[a,b]=chk(w,dt,true);if(a||b)return;setRows([...rows,{d:parse(dt),v:val(w)}].sort((x,y)=>x.d-y.d));setW('');setTried(false);setSaved(true)};
  const[eeW,eeD]=open&&open.k==='e'?chk(ew,ed,true):['',''];
  const tg=(k,r)=>{if(open&&open.k===k&&open.id===+r.d)setOpen(null);else{setEw(String(r.v).replace('.',','));setEd(iso(r.d));setOpen({k,id:+r.d})}};
  const saveEd=e=>{e.preventDefault();if(eeW||eeD)return;setRows(rows.map(r=>+r.d===open.id?{d:parse(ed),v:val(ew)}:r).sort((x,y)=>x.d-y.d));setOpen(null);setMsg('Zapisano zmiany w pomiarze.')};
  const hist=rows.map((r,i)=>({...r,ch:i?r.v-rows[i-1].v:null})).reverse();
  const lab=r=>kg(r.v)+', '+dLong(r.d);
  return<main className="pg" id="main">
    <div className="ph"><h1>Dziennik wagi</h1></div>
    <div className="g2 w57">
      <Card className="card-pad" aria-busy={init.loading}><form onSubmit={submit} noValidate style={{display:'grid',gap:16}}>
          <Field id="r2-wd" label="Data pomiaru" err={dErr}><input type="date" className="dz-in" value={dt} max={iso(NOW)} disabled={init.loading} {...fieldProps('r2-wd',dErr)} onChange={e=>setDt(e.target.value)}/></Field>
          <Field id="r2-w" label="Waga (kg)" err={wErr}><input className="dz-in num" inputMode="decimal" value={w} disabled={init.loading} {...fieldProps('r2-w',wErr)} onChange={e=>{setW(e.target.value);setSaved(false)}}/></Field>
          <Button type="submit" className="dz-btn" disabled={init.loading||!!dErr}>Zapisz pomiar</Button>
          <div role="status">{saved&&<p className="nt s" style={{fontWeight:600}}><Ic n="check" s={20}/><span>Zapisano pomiar.</span></p>}</div>
        </form></Card>
      <div style={{display:'grid',gap:16}}>
        {init.loading?<R2Trend pts={R2_WEIGHTS} loading/>
        :<R2Trend pts={rows}/>}
      </div>
    </div>
    <Card className="card-pad" aria-busy={init.loading}><h2>Dziennik wagi</h2>
      {init.loading?<R2Sk rows={5}/>:!rows.length?<R2None>Nie masz jeszcze zapisanych pomiarów.</R2None>:<ul className="rl" aria-label="Historia wpisów wagi">{hist.map(r=>{const ie=open&&open.k==='e'&&open.id===+r.d,id_=open&&open.k==='d'&&open.id===+r.d;return<li key={+r.d} className={'hi'+(ie||id_?' x':'')}>
        <div className="m"><b className="num">{kg(r.v)}</b><span className="num">{dLong(r.d)}</span><span className="sub num">{r.ch===null?'pierwszy wpis':'Zmiana: '+dkg(r.ch)}</span></div>
        <div className="a"><Button type="button" variant="outline" className="dz-btn sm" aria-expanded={!!ie} onClick={()=>tg('e',r)} aria-label={'Popraw ten pomiar: '+lab(r)}><span className="btn-i"><Ic n="edit" s={18}/>Popraw ten pomiar</span></Button><Button type="button" variant="outline" className="dz-btn sm" aria-expanded={!!id_} onClick={()=>tg('d',r)} aria-label={'Usuń: '+lab(r)}><span className="btn-i"><Ic n="trash" s={18}/>Usuń</span></Button></div>
        {ie&&<form className="xp" onSubmit={saveEd} noValidate>
          <Field id="r2-ew" label="Waga (kg)" err={eeW}><input className="dz-in num" inputMode="decimal" value={ew} {...fieldProps('r2-ew',eeW)} onChange={e=>setEw(e.target.value)}/></Field>
          <Field id="r2-ed" label="Data pomiaru" err={eeD}><input type="date" className="dz-in" value={ed} max={iso(NOW)} {...fieldProps('r2-ed',eeD)} onChange={e=>setEd(e.target.value)}/></Field>
          <Button type="submit" className="dz-btn sm" disabled={!!eeD}>Zapisz zmiany</Button></form>}
        {id_&&<div className="xp"><Button type="button" className="dz-btn danger" style={{whiteSpace:'normal',height:'auto',minHeight:48}} onClick={()=>{setRows(rows.filter(x=>+x.d!==r.d&&+x.d!==+r.d));setOpen(null);setMsg('Usunięto pomiar.')}}>{'Usuń pomiar: '+lab(r)}</Button></div>}
      </li>})}</ul>}
      <div role="status" className="sub">{msg}</div>
    </Card>
  </main>;
}
const R2_EV=()=>{const e=[];R2_DOSES.forEach(d=>e.push({d,t:'dose',x:'Mounjaro'}));R2_WEIGHTS.forEach(w=>e.push({d:w.d,t:'w',x:kg(w.v)}));R2_NAUSEA.forEach(d=>e.push({d,t:'n',x:null}));return e.sort((a,b)=>b.d-a.d||(['dose','w','n'].indexOf(a.t)-['dose','w','n'].indexOf(b.t)))};
const R2_TL={dose:['Dawka','dose'],w:['Waga','weight'],n:['Dzień z nudnościami','wave']};
function R2Timeline({init}){
  const[fail,setFail]=React.useState(!!init.fail);
  const all=init.n==='none'?[]:R2_EV(),LIM=14,cut=init.n==='cut'&&all.length>LIM,ev=cut?all.slice(0,LIM):all;
  const days=[];ev.forEach(e=>{const k=iso(e.d);let g=days.find(x=>x.k===k);if(!g)days.push(g={k,d:e.d,items:[]});g.items.push(e)});
  const since=cut?ev[ev.length-1].d:null,pts=since?R2_WEIGHTS.filter(w=>w.d>=since):R2_WEIGHTS;
  return<main className="pg" id="main">
    <div className="ph"><h1>Oś czasu</h1></div>
    {init.loading?<><R2Trend pts={R2_WEIGHTS} loading/><Card className="card-pad" aria-busy="true"><h2><Sk w="40%"/></h2><R2Sk rows={6}/></Card></>
    :fail?<R2Err onRetry={()=>setFail(false)}>Nie udało się wczytać osi czasu.</R2Err>
    :<>
      {cut&&<p className="sub" style={{margin:0}}>Pokazujemy wpisy od {dLong(since)}.</p>}
      <R2Trend pts={pts}/>
      <Card className="card-pad"><h2>Wpisy dzień po dniu</h2>
        {!ev.length?<R2None>Nie masz jeszcze żadnych wpisów.</R2None>:<div>{days.map(g=><section key={g.k} className="day" aria-labelledby={'r2-d'+g.k}><h3 id={'r2-d'+g.k}>{dLong(g.d)}</h3>
          <ul className="rl">{g.items.map((e,i)=><li key={i} className="tli"><span className="ic" aria-hidden="true"><Ic n={R2_TL[e.t][1]} s={20}/></span><span>{e.x?<><b>{R2_TL[e.t][0]}:</b><span className="dt num"> {e.x}</span></>:<b>{R2_TL[e.t][0]}</b>}</span></li>)}</ul></section>)}</div>}
      </Card></>}
  </main>;
}
Object.assign(window,{R2Weight,R2Timeline});
