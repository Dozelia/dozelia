const R2_LIVES=[[1,'1 dzień'],[7,'7 dni'],[14,'14 dni']];
const hm=d=>fmt(d,{day:'numeric',month:'long',year:'numeric'})+', '+fmt(d,{hour:'2-digit',minute:'2-digit'});
function R2Sections({v}){
  const P_=v==='print',ds=R2_DOSES.slice().sort((a,b)=>a-b);
  const na=d=>{const i=ds.findIndex(x=>+x===+d),nx=ds[i+1];return R2_NAUSEA.filter(x=>x>=d&&(!nx||x<nx)).length};
  const sec=(t,id,c)=>P_?<section className="ps" aria-labelledby={id}><h2 id={id}>{t}</h2>{c}</section>:<Card className="card-pad"><h2 id={id}>{t}</h2>{c}</Card>;
  const row={display:'flex',justifyContent:'space-between',gap:12,alignItems:'baseline'};
  return<>
    {sec('Historia dawek','r2s-d',<ol className="rl">{R2_DOSES.map((d,i)=>{const n=na(d);return<li key={i}><div style={row}><b>Mounjaro</b><time className="num">{dLong(d)}</time></div><span className="sub num">{n>0?'Nudności: '+n+' '+(n===1?'dzień':'dni')+' po dawce':'Brak zapisanych nudności po dawce'}</span></li>})}</ol>)}
    {sec('Pomiary wagi','r2s-w',<ol className="rl">{R2_WEIGHTS.slice().reverse().map((r,i)=><li key={i}><div style={row}><b className="num">{kg(r.v)}</b><time className="num">{dLong(r.d)}</time></div></li>)}</ol>)}
    {sec('Dni z nudnościami','r2s-n',<ol className="rl">{R2_NAUSEA.slice().reverse().map((d,i)=><li key={i}><time className="num">{dLong(d)}</time></li>)}</ol>)}
  </>;
}
const R2Disclaimer=({cls})=><Alert className="dz-notice info" role="note"><AlertDescription><span className="nt i"><Ic n="info"/><div><b>{R2_DISC[0]}</b>{R2_DISC[1]}</div></span></AlertDescription></Alert>;
function R2ShareCard({init}){
  const{go}=React.useContext(R2Nav);
  const[life,setLife]=React.useState(7),[ok,setOk]=React.useState(false),[tried,setTried]=React.useState(!!init.consentErr),[busy,setBusy]=React.useState(!!init.creating),[fail,setFail]=React.useState(!!init.createFail);
  const err=tried&&!ok?'Zaznacz zgodę na udostępnienie podsumowania, aby utworzyć link.':'';
  const submit=e=>{e.preventDefault();setTried(true);setFail(false);if(!ok)return;setBusy(true);tick(700,()=>{setBusy(false);window.R2created=life;go('created')})};
  return<Card className="card-pad" aria-busy={busy}><h2><span className="btn-i" style={{justifyContent:'flex-start'}}><Ic n="link" s={22}/>Udostępnij lekarzowi</span></h2>
    <p className="sub">Możesz utworzyć link do tego podsumowania, który lekarz otworzy bez konta. Lekarz zobaczy dawki, pomiary wagi i dni z nudnościami oraz datę ważności linku, także wpisy dodane już po utworzeniu linku. Nie zobaczy Twojego imienia, adresu e-mail ani innych danych konta. Każdy, kto ma link, może otworzyć podsumowanie do końca jego ważności. Link możesz zakończyć wcześniej na tej stronie. Przestaje działać po upływie wybranego czasu, po jego zakończeniu przez Ciebie albo po usunięciu konta.</p>
    <form onSubmit={submit} noValidate style={{display:'grid',gap:16}}>
      <fieldset className="life" disabled={busy}><legend className="lbl">Jak długo link ma być ważny</legend>
        {R2_LIVES.map(([n,l])=><label key={n} className="tile"><input type="radio" name="r2-life" checked={life===n} onChange={()=>setLife(n)}/><span className="tick"><Ic n="check" s={18}/></span>{l}</label>)}</fieldset>
      <div className="field"><label className="chk" style={err?{borderColor:'var(--destructive)',borderWidth:2}:undefined}><input type="checkbox" required aria-required="true" checked={ok} disabled={busy} aria-invalid={!!err} aria-describedby={err?'r2-consent-err':undefined} onChange={e=>setOk(e.target.checked)}/><span>Zgadzam się na udostępnienie mojego podsumowania, także wpisów dodanych później, każdemu, kto otworzy link, do czasu jego wygaśnięcia albo zakończenia.</span></label>
        {err&&<p id="r2-consent-err" className="err"><Ic n="alert" s={20}/>{err}</p>}</div>
      {fail&&<Alert className="dz-notice bad" role="alert"><AlertDescription><span className="nt b"><Ic n="alert"/><div>Nie udało się utworzyć linku. Spróbuj ponownie.</div></span></AlertDescription></Alert>}
      <Button type="submit" className="dz-btn" disabled={busy}>{busy?'Tworzenie linku...':'Utwórz link'}</Button>
    </form></Card>;
}
function R2Links2({init}){
  const base=[{id:1,c:new Date(2026,9,30,10,42),days:7},{id:2,c:new Date(2026,9,28,18,5),days:14}];
  const[ls,setLs]=React.useState(init.linksEmpty?[]:base),[cf,setCf]=React.useState(init.confirm?1:null),[msg,setMsg]=React.useState(''),[fail,setFail]=React.useState(!!init.linksFail);
  return<Card className="card-pad" aria-busy={init.loading}><h2>Aktywne linki</h2>
    {init.loading?<R2Sk rows={2}/>:fail?<R2Err onRetry={()=>setFail(false)}>Nie udało się wczytać aktywnych linków.</R2Err>
    :!ls.length?<R2None>Nie masz aktywnych linków.</R2None>
    :<div>{ls.map(l=>{const ex=addDays(l.c,l.days),open=cf===l.id;return<div key={l.id} className="al">
      <dl className="kvl num"><dt>Utworzono:</dt><dd>{hm(l.c)}</dd><dt>Ważność:</dt><dd>{l.days===1?'1 dzień':l.days+' dni'}</dd><dt>Link działa do:</dt><dd>{hm(ex)}</dd></dl>
      <div className="a"><Button type="button" variant="outline" className="dz-btn sm danger-o" style={{borderWidth:1}} aria-expanded={open} aria-label={'Zakończ link: '+hm(l.c)} onClick={()=>setCf(open?null:l.id)}>Zakończ link</Button></div>
      {open&&<div className="xp"><p className="sub" style={{margin:0}}>Link przestanie działać od razu. Tego nie można cofnąć.</p><Button type="button" className="dz-btn danger" style={{whiteSpace:'normal',height:'auto',minHeight:48}} onClick={()=>{setLs(ls.filter(x=>x.id!==l.id));setCf(null);setMsg('Link został zakończony. Przestał działać.')}}>{'Zakończ link z dnia '+hm(l.c)}</Button></div>}</div>})}</div>}
    <div role="status" className="sub">{msg}</div>
  </Card>;
}
function R2Summary({init}){
  const{go}=React.useContext(R2Nav);
  return<main className="pg" id="main">
    <div className="ph"><h1>Podsumowanie</h1><Button type="button" variant="outline" className="dz-btn sm"><span className="btn-i"><Ic n="copy" s={20}/>Pobierz CSV</span></Button><Button type="button" variant="outline" className="dz-btn sm" onClick={()=>go('print')}><span className="btn-i"><Ic n="print" s={20}/>Drukuj</span></Button>
      <p className="sub num">Wygenerowano: {dLong(NOW)}</p></div>
    <div className="g2 w75">
      <div className="rev" style={{display:'grid',gap:16}}><R2ShareCard init={init}/><R2Links2 init={init}/></div>
      <div style={{display:'grid',gap:16}}><R2Disclaimer/>{init.loading?<Card className="card-pad" aria-busy="true"><h2><Sk w="30%"/></h2><R2Sk rows={5}/></Card>:<R2Sections v="screen"/>}</div>
    </div>
  </main>;
}
function R2Created(){
  const{go}=React.useContext(R2Nav);const[cp,setCp]=React.useState(false),days=window.R2created||7,ex=addDays(new Date(2026,9,31,10,42),days);
  const url='https://dozelia.example/shared/k7Qm2xVd9RtYb4HnWc8Lp3Za';
  return<main className="pg" id="main" style={{maxWidth:640}}>
    <div className="ph"><h1>Link dla lekarza jest gotowy</h1></div>
    <Card className="card-pad"><div className="linkbox"><label className="lbl" htmlFor="r2-url">Link do podsumowania</label><input id="r2-url" className="dz-in" readOnly value={url} onFocus={e=>e.target.select()}/>
      <Button type="button" className="dz-btn" onClick={()=>setCp(true)}><span className="btn-i"><Ic n={cp?'check':'copy'} s={20}/>{cp?'Skopiowano':'Kopiuj link'}</span></Button><div role="status" className="sr">{cp?'Link skopiowany do schowka.':''}</div></div>
      <p className="sub" style={{margin:0}}>Link działa do: <strong style={{color:'var(--foreground)'}}>{hm(ex)}</strong></p></Card>
    <Banner kind="warn" title="Link wyświetlamy tylko raz.">Skopiuj go teraz, bo później nie będzie można go odczytać.</Banner>
    <Button type="button" variant="outline" className="dz-btn" style={{justifySelf:'start',width:'auto'}} onClick={()=>go('summary')}><span className="btn-i"><Ic n="back" s={20}/>Wróć do podsumowania</span></Button>
  </main>;
}
function R2Print(){
  const[ref,w]=useW(),z=w?Math.min(1,(w-16)/794):1;
  return<div ref={ref}><div className="pbar noprint"><span className="sub">Widok wydruku (A4). Wydruk zawsze jest czarno-biały, niezależnie od motywu.</span><Button type="button" className="dz-btn sm" onClick={()=>window.print()}><span className="btn-i"><Ic n="print" s={20}/>Drukuj</span></Button></div>
    <div className="desk"><div className="paper-wrap" style={{zoom:z}}><article className="paper light" aria-label="Podsumowanie dla lekarza">
      <div className="brandp"><span>Dozelia</span><span className="num">Wygenerowano: {dLong(NOW)}</span></div>
      <h1>Podsumowanie dla lekarza</h1>
      <div className="pn" role="note"><Ic n="info" s={22}/><div><b>{R2_DISC[0]}</b>{R2_DISC[1]}</div></div>
      <R2Sections v="print"/>
    </article></div></div></div>;
}
Object.assign(window,{R2Summary,R2Created,R2Print,R2Sections,R2Disclaimer,hm});
