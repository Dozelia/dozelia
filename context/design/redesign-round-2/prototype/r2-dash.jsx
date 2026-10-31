const dDay=s=>dLong(parse(s));
function R2DoseLog({loading,draft,setDraft,onSave,saved,hasDose}){
  const dv=draft.date,future=dv&&parse(dv)>NOW,err=future?'Data dawki nie może być w przyszłości.':!dv?'Podaj prawidłową datę.':'';
  const noMed=!draft.med,disabled=loading||noMed||!!err;
  return<Card className="card-pad" aria-busy={loading}>
    <form onSubmit={e=>{e.preventDefault();if(!disabled)onSave()}} style={{display:'grid',gap:16}} noValidate>
      <fieldset className="tiles" disabled={loading}><legend className="lbl">Lek</legend>
        {MEDS.map(m=><label key={m} className="tile"><input type="radio" name="r2-med" value={m} checked={draft.med===m} onChange={()=>setDraft({...draft,med:m})}/><span className="tick"><Ic n="check" s={18}/></span>{m}</label>)}
      </fieldset>
      <div className="field"><label className="lbl" htmlFor="r2-dose-date">Data dawki</label>
        <input id="r2-dose-date" type="date" className="dz-in" value={dv} max={iso(NOW)} disabled={loading} aria-invalid={!!err} aria-describedby={err?'r2-dose-err':undefined} onChange={e=>setDraft({...draft,date:e.target.value})}/>
        {err&&<p id="r2-dose-err" className="err"><Ic n="alert" s={20}/>{err}</p>}</div>
      <Button type="submit" className="dz-btn" disabled={disabled} aria-describedby={noMed&&!err?'r2-dose-hint':undefined}>{hasDose?'Zapisz kolejną dawkę':'Zapisz dawkę'}</Button>
      {noMed&&!loading&&!err&&<p id="r2-dose-hint" className="sub">Wybierz lek.</p>}
      <div role="status">{saved&&<p className="nt s" style={{fontWeight:600}}><Ic n="check" s={20}/><span>Zapisano.</span></p>}</div>
    </form>
  </Card>;
}
const R2_W={Ozempic:5,Mounjaro:4,Wegovy:5};
function R2Cycle({loading,dose}){
  const big={fontSize:'2rem',lineHeight:1.1,fontWeight:700};
  if(loading)return<Card className="card-pad" aria-busy="true"><div><p className="sub">Lek</p><p className="num" style={big}><Sk w="8rem"/></p></div><p className="num" style={big}><Sk w="10rem"/></p><div className="days"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div><p style={{minHeight:26}}><Sk w="60%"/></p></Card>;
  if(!dose)return null;
  const L=7,W=R2_W[dose.med]||4,dd=Math.max(0,Math.round((NOW-parse(dose.date))/864e5)),k=Math.floor(dd/L),n=dd-k*L,sched=addDays(parse(dose.date),k*L);
  const st=dd<L?'on':n===0?'due':n<=W?'over':'miss',md=dd<L?0:n>W?k:k-1,gap=md>=2,cd=dd+1;
  const fd=x=>fmt(x,{weekday:'short',day:'numeric',month:'short'});
  const pill=t=><p><span className="due num"><Ic n="clock" s={18}/>{t}</span></p>;
  return<Card className="card-pad">
    <div><p className="sub">Lek</p><p className="num" style={big}>{dose.med}</p></div>
    <p className="num" style={big}>{st==='on'?'Dzień '+cd+' / 7':'Dzień '+cd+' od ostatniej dawki'}</p>
    {st==='on'&&<div className="days" aria-hidden="true">{[1,2,3,4,5,6,7].map(i=><i key={i} className={i<cd?'on':i===cd?'now':''}></i>)}</div>}
    {st==='on'&&pill('Termin następnej dawki: '+fd(addDays(parse(dose.date),L)))}
    {st==='due'&&pill('Termin następnej dawki: dziś')}
    {st==='over'&&<Alert className="dz-notice warn"><AlertDescription><span className="nt"><Ic n="alert"/><div><b>Opóźnienie: {n} {n===1?'dzień':'dni'}</b>Zgodnie z informacją o leku {dose.med} pominiętą dawkę można jeszcze przyjąć w ciągu {W} dni od zaplanowanego dnia — do {fd(addDays(sched,W))}.</div></span></AlertDescription></Alert>}
    {st==='miss'&&<p className="sub">Zgodnie z informacją o leku {dose.med} okno na dawkę zaplanowaną na {fd(sched)} już minęło: pomiń ją i przyjmij kolejną dawkę w swoim zwykłym dniu, {fd(addDays(sched,L))}.</p>}
    {gap&&<Alert className="dz-notice warn"><AlertDescription><span className="nt"><Ic n="alert"/><div>Pominięto kilka dawek. Skonsultuj się z lekarzem przed wznowieniem — dawka może wymagać dostosowania.</div></span></AlertDescription></Alert>}
    {st!=='on'&&<Alert className="dz-notice info" role="note"><AlertDescription><span className="nt i"><Ic n="info"/><div><b>Tylko informacyjnie — to nie jest porada medyczna.</b>Postępuj zgodnie z zaleceniami lekarza, który przepisał lek.</div></span></AlertDescription></Alert>}
  </Card>;
}
function R2Plan({loading,dose,nausea,withheld,long,noMeals}){
  if(!dose&&!loading)return null;
  const blocked=!!withheld,list=long?(nausea?P.nlong:P.long):(nausea?P.nausea:P.normal);
  const cd=dose?Math.round((NOW-parse(dose.date))/864e5)+1:1,ph=cd<=2?['Po wstrzyknięciu','dni 1–2']:cd<=5?['Środek cyklu','dni 3–5']:['Przed kolejną dawką','dni 6–7+'];
  const disc=<Alert className="dz-notice info" role="note"><AlertDescription><span className="nt i"><Ic n="info"/><div><b>{R2_DISC[0]}</b>{R2_DISC[1]}</div></span></AlertDescription></Alert>;
  let body;
  if(loading)body=<div className="plan-in" aria-busy="true"><div className="target"><p className="sub">Dzisiejszy cel białkowy</p><p className="big"><Sk w="7rem"/></p><p className="rule"><Sk w="80%"/></p></div><ul className="meals" aria-hidden="true">{[0,1,2,3,4].map(i=><li key={i} className="meal"><span className="n"><Sk w={String(70-i*6)+'%'}/></span><span className="p"><Sk w="3rem"/></span><span className="q"><Sk w="4rem"/></span></li>)}</ul></div>;
  else if(blocked)body=<Alert className="dz-notice warn" role="note"><AlertDescription><span className="nt"><Ic n="alert"/><div>{withheld==='weight'?'Nie pokazujemy celu białkowego ani propozycji posiłków opartych na białku przy masie ciała poniżej 50 kg. Porozmawiaj z lekarzem lub dietetykiem o tym, ile białka jest dla Ciebie odpowiednie.':'Z Twojej odpowiedzi wynika, że lekarz zalecił inne spożycie białka, więc nie pokazujemy celu białkowego ani propozycji posiłków opartych na białku. Postępuj zgodnie z zaleceniami lekarza lub dietetyka dotyczącymi tego, ile białka jest dla Ciebie odpowiednie.'}</div></span></AlertDescription></Alert>;
  else body=<div className="plan-in"><div className="target"><p className="sub">Dzisiejszy cel białkowy</p><p className="big num">86<small>g</small></p>
    <p className="rule">1,2 g białka na kg Twojej masy ciała (72 kg, wpis z 29 października).</p>
    <p className="rule">Źródło: <a href="#" onClick={e=>e.preventDefault()}>Wspólne stanowisko ACLM, ASN, OMA i TOS, Am J Clin Nutr 2025</a>.</p>
    <p className="rule">Dla porównania, polska norma RDA dla dorosłych wynosi 0,83 g/kg (<a href="#" onClick={e=>e.preventDefault()}>Polska norma RDA dla dorosłych, NIZP PZH-PIB</a>).</p>
    <p className="rule">Źródła opierają ten cel na skorygowanej masie ciała osób z otyłością; ta aplikacja używa Twojej rzeczywistej masy ciała.</p>
    <p className="rule">To ogólne wskazówki z opublikowanych źródeł. Nie zostały zweryfikowane przez dietetyka.</p></div>
    <p className="phase" style={{margin:0,color:'var(--primary)',fontSize:'.9375rem',fontWeight:600}}>{ph[0]} · {ph[1]}</p>
    {noMeals?<R2None>Obecnie brak posiłków pasujących do Twoich wykluczeń w tej fazie.</R2None>
    :<ul className="meals" aria-label="Posiłki na dziś">{list.map(([n,g,q])=><li key={n} className="meal"><span className="n">{n}</span><span className="p num">— {g}<small> g białka</small></span><span className="q">{q}</span></li>)}</ul>}</div>;
  return<section className={'plan'+(nausea&&!blocked&&dose?' calm':'')} aria-busy={loading} aria-labelledby="r2-plan-h"><h2 id="r2-plan-h">{loading?<Sk w="40%"/>:'Posiłki na dziś'}</h2>{!loading&&disc}{body}</section>;
}
function R2Toggle({nausea,setNausea,loading}){
  return<button type="button" role="switch" aria-checked={nausea} className="sw" disabled={loading} onClick={()=>setNausea(!nausea)}>
    <span className="t">Mam dziś nudności (pokaż tylko lżejsze posiłki)</span>
    <span className="track" aria-hidden="true"></span><span className="sr">{nausea?'włączone':'wyłączone'}</span></button>;
}
function R2History({loading,doses,setDoses,init}){
  const sorted=doses.slice().sort((a,b)=>b.date.localeCompare(a.date));
  const[open,setOpen]=React.useState(init.hist&&sorted[0]?{k:init.hist==='edit'?'e':'d',id:sorted[0].id}:null),[dr,setDr]=React.useState(sorted[0]?{med:sorted[0].med,date:sorted[0].date}:{}),[msg,setMsg]=React.useState('');
  const nz=d=>{const i=sorted.indexOf(d),nx=i>0?sorted[i-1].date:null;return R2_NAUSEA.map(iso).filter(x=>x>=d.date&&(!nx||x<nx)).length};
  const lab=d=>d.med+', '+dDay(d.date);
  const tg=(k,d)=>{if(open&&open.k===k&&open.id===d.id)setOpen(null);else{setDr({med:d.med,date:d.date});setOpen({k,id:d.id})}};
  const saveEd=e=>{e.preventDefault();if(errEd)return;setDoses(doses.map(d=>d.id===open.id?{...d,...dr}:d));setOpen(null);setMsg('Zapisano zmiany w dawce.')};
  const errEd=dr.date&&parse(dr.date)>NOW?'Data dawki nie może być w przyszłości.':!dr.date?'Podaj prawidłową datę.':'';
  return<Card className="card-pad" aria-busy={loading}><h2>Historia dawek</h2>
    {loading?<R2Sk rows={4}/>:!sorted.length?<R2None>Nie masz jeszcze zapisanych dawek.</R2None>
    :<ul className="rl" aria-label="Historia dawek">{sorted.map(d=>{const ie=open&&open.k==='e'&&open.id===d.id,id_=open&&open.k==='d'&&open.id===d.id,n=nz(d);return<li key={d.id} className={'hi'+(ie||id_?' x':'')}>
      <div className="m"><b>{d.med}</b><span className="num">{dDay(d.date)}</span><span className="sub num">{n>0?'Nudności: '+n+' '+(n===1?'dzień':'dni')+' po dawce':'Brak zapisanych nudności po dawce'}</span></div>
      <div className="a"><Button type="button" variant="outline" className="dz-btn sm" aria-expanded={!!ie} onClick={()=>tg('e',d)} aria-label={'Popraw tę dawkę: '+lab(d)}><span className="btn-i"><Ic n="edit" s={18}/>Popraw tę dawkę</span></Button><Button type="button" variant="outline" className="dz-btn sm" aria-expanded={!!id_} onClick={()=>tg('d',d)} aria-label={'Usuń: '+lab(d)}><span className="btn-i"><Ic n="trash" s={18}/>Usuń</span></Button></div>
      {ie&&<form className="xp" onSubmit={saveEd} noValidate>
        <fieldset className="tiles"><legend className="lbl">Lek</legend>{MEDS.map(m=><label key={m} className="tile"><input type="radio" name="r2-ed-med" checked={dr.med===m} onChange={()=>setDr({...dr,med:m})}/><span className="tick"><Ic n="check" s={18}/></span>{m}</label>)}</fieldset>
        <div className="field"><label className="lbl" htmlFor="r2-ed-date">Data dawki</label><input id="r2-ed-date" type="date" className="dz-in" max={iso(NOW)} value={dr.date} aria-invalid={!!errEd} aria-describedby={errEd?'r2-ed-err':undefined} onChange={e=>setDr({...dr,date:e.target.value})}/>{errEd&&<p id="r2-ed-err" className="err"><Ic n="alert" s={20}/>{errEd}</p>}</div>
        <Button type="submit" className="dz-btn sm" disabled={!!errEd}>Zapisz zmiany</Button></form>}
      {id_&&<div className="xp"><Button type="button" className="dz-btn danger" style={{whiteSpace:'normal',height:'auto',minHeight:48}} onClick={()=>{setDoses(doses.filter(x=>x.id!==d.id));setOpen(null);setMsg('Usunięto dawkę.')}}>{'Usuń dawkę: '+lab(d)}</Button></div>}
    </li>})}</ul>}
    <div role="status" className="sub">{msg}</div>
  </Card>;
}
function R2Dash({init}){
  const D0=init.noDose?[]:(init.daysAgo!==undefined?[addDays(NOW,-init.daysAgo),...R2_DOSES.filter(x=>x<addDays(NOW,-init.daysAgo))]:R2_DOSES).map((d,i)=>({id:i+1,med:'Mounjaro',date:iso(d)}));
  const[doses,setDoses]=React.useState(D0);
  const last=doses.slice().sort((a,b)=>b.date.localeCompare(a.date))[0];
  const[draft,setDraft]=React.useState(init.dateErr?{med:'Mounjaro',date:iso(addDays(NOW,3))}:{med:last?last.med:'',date:iso(NOW)});
  const[nausea,setNausea]=React.useState(!!init.nausea),[saved,setSaved]=React.useState(false);
  const save=()=>{setDoses([...doses,{id:Date.now(),...draft}]);setSaved(true)};
  return<main className="pg" id="main">
    <div className="ph"><h1>Panel</h1><p className="sub">Witaj, <b style={{color:'var(--foreground)',overflowWrap:'anywhere'}}>{R2_USER}</b></p></div>
    <div className={last||init.loading?"g2":""}><R2DoseLog hasDose={!!last} loading={init.loading} draft={draft} setDraft={d=>{setSaved(false);setDraft(d)}} onSave={save} saved={saved}/><R2Cycle loading={init.loading} dose={last}/></div>
    <R2Plan loading={init.loading} dose={last} nausea={nausea} withheld={init.withheld} long={init.long} noMeals={init.noMeals}/>
    {last&&!init.withheld&&<R2Toggle nausea={nausea} setNausea={setNausea} loading={init.loading}/>}
    <R2History loading={init.loading} doses={doses} setDoses={setDoses} init={init}/>
  </main>;
}
Object.assign(window,{R2Dash});
