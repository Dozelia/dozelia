const { Button, Input, Alert, AlertDescription, Card } = window.Dozelia;
const TODAY = new Date(2026, 9, 11);
const iso = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate()+n); return x; };
const parse = s => { const [y,m,d] = s.split('-').map(Number); return new Date(y, m-1, d); };
const fmt = (d, o) => new Intl.DateTimeFormat('pl-PL', o).format(d);
const MEDS = ['Ozempic', 'Mounjaro', 'Wegovy'];
const P = { // [name, białko g, porcja]
  normal: [['Skyr naturalny z jagodami i siemieniem lnianym',20,'200 g'],['Omlet z dwóch jajek z ricottą',18,'150 g'],['Koktajl z kefiru, banana i masła orzechowego',22,'250 ml'],['Twaróg półtłusty z rzodkiewką i szczypiorkiem',17,'150 g'],['Hummus z marchewką i serem feta',12,'120 g']],
  long: [['Domowy koktajl proteinowy z kefiru naturalnego, dojrzałego banana, masła orzechowego bez dodatku cukru i płatków owsianych górskich',24,'300 ml'],['Zapiekanka z twarogu półtłustego, jajka i szpinaku z dodatkiem parmezanu i świeżej bazylii',19,'180 g'],['Wysokobiałkowy serek homogenizowany waniliowy z mielonymi orzechami włoskimi',16,'150 g']],
  nausea: [['Rosół z makaronem i kurczakiem',14,'250 ml'],['Skyr waniliowy',15,'150 g'],['Jajko na miękko z grzanką',10,'90 g'],['Budyń waniliowy na mleku',12,'150 g'],['Kefir naturalny',8,'200 ml']],
  nlong: [['Delikatny kleik ryżowy ugotowany na mleku z gotowanym jabłkiem, cynamonem i odżywką białkową bez dodatku cukru',18,'200 g'],['Klarowny rosół z domowym makaronem, marchewką i gotowanym kurczakiem z piersi',14,'250 ml'],['Gotowane jajko na miękko z grzanką z białego pieczywa',10,'90 g']]
};
const ICON = { alert:'M12 3 2 20h20L12 3Zm0 6v5m0 3v.5', info:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 8v5m0-8.5v.5', back:'M19 12H5m6-6-6 6 6 6', check:'M4 12.5 9.5 18 20 6.5', clock:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 5v4.5l3 2', menu:'M4 7h16M4 12h16M4 17h16', x:'M6 6l12 12M18 6 6 18' };
const Ic = ({ n, s = 22 }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICON[n]} /></svg>;
const Sk = ({ w, blk }) => <span className={'skel' + (blk ? ' blk' : '')} style={{ width: w }} aria-hidden="true"></span>;

function Header({ forceOpen, current = 'Pulpit', mode }) {
  const [open, setOpen] = React.useState(!!forceOpen);
  const links = [['Pulpit'], ['Profil'], ['Plan zmniejszania dawki']].map(([t]) => [t, t === current]);
  if (mode === 'min') return <header className="hdr"><div className="hdr-in" style={{ justifyContent: 'center' }}><a className="brand" href="#"><i></i>Dozelia</a></div></header>;
  if (mode === 'out') return <header className="hdr"><div className="hdr-in out"><a className="brand" href="#"><i></i>Dozelia</a><span className="sub who-out">Nie jesteś zalogowany</span><div className="out-act"><Button variant="outline" className="dz-btn sm" type="button">Zaloguj się</Button><Button className="dz-btn sm" type="button">Załóż konto</Button></div></div></header>;
  const nav = cls => links.map(([t, cur]) => <a key={t} href="#" className={cls} aria-current={cur ? 'page' : undefined}>{t}</a>);
  return <header className="hdr">
    <div className="hdr-in">
      <a className="brand" href="#"><i></i>Dozelia</a>
      <nav className="nav" aria-label="Główna nawigacja">{nav()}</nav>
      <div className="usr"><span>anna.kowalska@example.pl</span><Button variant="outline" className="dz-btn sm" type="button">Wyloguj</Button></div>
      <Button variant="outline" className="dz-btn sm menu-btn" type="button" aria-expanded={open} aria-controls="mnav" onClick={() => setOpen(!open)}><Ic n={open ? 'x' : 'menu'} s={20} /><span style={{ marginLeft: 8 }}>Menu</span></Button>
    </div>
    {open && <nav id="mnav" className="mnav" aria-label="Główna nawigacja">{nav()}<div className="who">anna.kowalska@example.pl</div><Button variant="outline" className="dz-btn" type="button">Wyloguj</Button></nav>}
  </header>;
}

function DoseLog({ loading, draft, setDraft, onSave, saved }) {
  const dateVal = draft.date, future = dateVal && parse(dateVal) > TODAY, missing = !dateVal;
  const err = future ? 'Data dawki nie może być z przyszłości.' : missing ? 'Podaj datę dawki.' : '';
  const noMed = !draft.med, disabled = loading || noMed || !!err;
  return <Card className="card-pad" aria-busy={loading}>
    <h2>Zapisz dawkę</h2>
    <form onSubmit={e => { e.preventDefault(); if (!disabled) onSave(); }} style={{ display: 'grid', gap: 16 }} noValidate>
      <fieldset className="tiles" disabled={loading}>
        <legend className="lbl">Lek</legend>
        {MEDS.map(m => <label key={m} className="tile"><input type="radio" name="med" value={m} checked={draft.med === m} onChange={() => setDraft({ ...draft, med: m })} /><span className="tick"><Ic n="check" s={18} /></span>{m}</label>)}
      </fieldset>
      <div className="field">
        <label className="lbl" htmlFor="dose-date">Data dawki</label>
        <input id="dose-date" type="date" className="dz-in" value={dateVal} max={iso(TODAY)} disabled={loading} aria-invalid={!!err} aria-describedby={err ? 'dose-err' : undefined} onChange={e => setDraft({ ...draft, date: e.target.value })} />
        {err && <p id="dose-err" className="err"><Ic n="alert" s={20} />{err}</p>}
      </div>
      <Button type="submit" className="dz-btn" disabled={disabled} aria-describedby={noMed && !err ? 'dose-hint' : undefined}>Zapisz</Button>
      {noMed && !loading && !err && <p id="dose-hint" className="sub">Wybierz lek, aby zapisać dawkę.</p>}
      <div role="status">{saved && <p className="nt s" style={{ fontWeight: 600 }}><Ic n="check" s={20} /><span>Zapisano dawkę. Plan na dziś jest poniżej.</span></p>}</div>
    </form>
  </Card>;
}

function Cycle({ loading, dose }) {
  if (loading) return <Card className="card-pad" aria-busy="true"><h2>Cykl</h2><div className="stat"><div><p className="sub">Dzień cyklu</p><p className="v"><Sk w="3.5rem" /></p></div><div><p className="sub">Następna dawka</p><p className="v" style={{ fontSize: '1.25rem', lineHeight: 1.4 }}><Sk w="9rem" /></p></div></div><div className="days"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div><p style={{ minHeight: 26 }}><Sk w="60%" /></p></Card>;
  if (!dose) return <Card className="card-pad"><h2>Cykl</h2><div className="empty" style={{ padding: 16 }}><h3>Brak zapisanych dawek</h3><p className="sub">Zapisz pierwszą dawkę, aby zobaczyć dzień cyklu i termin kolejnej.</p></div></Card>;
  const since = Math.round((TODAY - parse(dose.date)) / 864e5), day = since + 1, over = since > 7 ? since - 7 : 0, due = addDays(parse(dose.date), 7), inDays = 7 - since;
  const cd = Math.min(day, 7);
  return <Card className="card-pad"><h2>Cykl</h2>
    <div className="stat">
      <div><p className="sub">Dzień cyklu</p><p className="v num">{cd} <small>z 7</small></p></div>
      <div><p className="sub">Następna dawka</p><p className="v" style={{ fontSize: '1.25rem', lineHeight: 1.4 }}>{fmt(due, { weekday: 'short', day: 'numeric', month: 'long' })}</p></div>
    </div>
    <div className="days" aria-hidden="true">{[1,2,3,4,5,6,7].map(i => <i key={i} className={i < cd ? 'on' : i === cd ? 'now' : ''}></i>)}</div>
    {over ? <Alert className="dz-notice warn"><AlertDescription><span className="nt"><Ic n="alert" /><div><b>Dawka spóźniona o {over} {over === 1 ? 'dzień' : 'dni'}</b>Termin minął {fmt(due, { day: 'numeric', month: 'long' })}. Zapisz dawkę powyżej, gdy ją przyjmiesz.</div></span></AlertDescription></Alert>
      : <p><span className="due num"><Ic n="clock" s={18} />{inDays === 0 ? 'Dawka dziś' : inDays === 1 ? 'Za 1 dzień' : `Za ${inDays} dni`}</span></p>}
  </Card>;
}

function Plan({ loading, dose, nausea, setNausea, withheld, long, noMeals }) {
  const blocked = !!withheld;
  const list = long ? (nausea ? P.nlong : P.long) : (nausea ? P.nausea : P.normal);
  const toggle = <button type="button" role="switch" aria-checked={nausea && !blocked} className="sw" disabled={blocked || loading} onClick={() => setNausea(!nausea)} aria-describedby="sw-d">
    <span className="t">Dziś mam nudności<small id="sw-d">{blocked ? 'Niedostępne, gdy cel białkowy jest wstrzymany.' : nausea ? 'Pokazuję lekkie, łatwostrawne posiłki.' : 'Włącz, aby zobaczyć lekkie, łatwostrawne posiłki.'}</small></span>
    <span className="track" aria-hidden="true"></span><span className="sr">{nausea ? 'włączone' : 'wyłączone'}</span>
  </button>;
  let body;
  if (loading) body = <>
    <div className="target" aria-busy="true"><p className="sub">Dzienny cel białka</p><p className="big"><Sk w="7rem" /></p><p className="rule"><Sk w="80%" /></p></div>
    <ul className="meals" aria-hidden="true">{[0,1,2,3,4].map(i => <li key={i} className="meal"><span className="n"><Sk w={`${70 - i * 6}%`} /></span><span className="p"><Sk w="3rem" /></span><span className="q"><Sk w="4rem" /></span></li>)}</ul></>;
  else if (!dose) body = <div className="empty"><h3>Plan pojawi się po zapisaniu dawki</h3><p className="sub">Zapisz pierwszą dawkę w formularzu, a od razu pokażemy plan na dziś.</p></div>;
  else if (blocked) body = <Alert className="dz-notice warn"><AlertDescription><span className="nt"><Ic n="alert" /><div><b>Cel białkowy i lista posiłków są niedostępne</b>{withheld === 'weight' ? 'Twoja masa ciała jest poniżej 50 kg.' : 'W profilu zaznaczono: „lekarz zalecił inną ilość białka”.'} Skonsultuj się z lekarzem lub dietetykiem.</div></span></AlertDescription></Alert>;
  else body = <>
    <div className="target"><p className="sub">Dzienny cel białka</p><p className="big num">86<small>g</small></p><p className="rule">Zasada: 1,2 g białka na kg masy ciała (72 kg). <span className="srcline">Źródło: wytyczne ESPEN.</span></p></div>
    {noMeals ? <div className="empty"><h3>Brak posiłków na ten dzień</h3><p className="sub">Nie mamy teraz propozycji pasujących do Twojego planu. Spróbuj ponownie później.</p></div>
      : <ul className="meals" aria-label={nausea ? 'Lekkie posiłki' : 'Posiłki wysokobiałkowe'}>{list.map(([n, g, q]) => <li key={n} className="meal"><span className="n">{n}</span><span className="p num">{g}<small> g białka</small></span><span className="q num">Porcja: {q}</span></li>)}</ul>}
  </>;
  return <div style={{ display: 'grid', gap: 16 }}>
    {toggle}
    <section className={'plan' + (nausea && !blocked ? ' calm' : '')} aria-busy={loading} aria-labelledby="plan-h">
      <h2 id="plan-h">{loading ? <Sk w="60%" /> : dose && !blocked ? (nausea ? 'Lekkie posiłki na dziś' : 'Plan na dziś') : 'Plan na dziś'}</h2>
      {body}
    </section>
  </div>;
}

function App({ init, forceMenu }) {
  const last0 = init.noDose ? null : { med: 'Mounjaro', date: iso(addDays(TODAY, -(init.daysAgo ?? 2))) };
  const [dose, setDose] = React.useState(last0);
  const [draft, setDraft] = React.useState(init.dateErr ? { med: 'Mounjaro', date: iso(addDays(TODAY, 3)) } : last0 ? { ...last0, date: iso(TODAY) } : { med: '', date: iso(TODAY) });
  const [nausea, setNausea] = React.useState(!!init.nausea);
  const [saved, setSaved] = React.useState(false);
  const save = () => { setDose({ ...draft }); setSaved(true); };
  return <>
    <Header forceOpen={forceMenu} />
    <main className="main" id="main">
      <div className="span2"><h1>Pulpit</h1></div>
      <div className="col">
        <DoseLog loading={init.loading} draft={draft} setDraft={d => { setSaved(false); setDraft(d); }} onSave={save} saved={saved} />
        <Cycle loading={init.loading} dose={dose} />
      </div>
      <div className="col">
        <Plan loading={init.loading} dose={dose} nausea={nausea} setNausea={setNausea} withheld={init.withheld} long={init.long} noMeals={init.noMeals} />
        <Alert className="dz-notice info" role="note"><AlertDescription><span className="nt i"><Ic n="info" /><div><b>Ważna informacja</b>Plan ma charakter informacyjny i nie zastępuje dietetyka ani lekarza.</div></span></AlertDescription></Alert>
      </div>
    </main>
  </>;
}
Object.assign(window, { App, Ic, Header, Sk, TODAY });
