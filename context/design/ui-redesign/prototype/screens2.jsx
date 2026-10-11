const { Button: Btn, Card: Crd } = window.Dozelia;
function Pw({ id, label, placeholder, value, onChange, err, disabled, shown, setShown, ac }) {
  return <Field id={id} label={label} err={err}>
    <div className="pw"><input className="dz-in" type={shown ? 'text' : 'password'} autoComplete={ac} placeholder={placeholder} value={value} disabled={disabled} onChange={e => onChange(e.target.value)} {...fieldProps(id, err)} />
      <button type="button" disabled={disabled} aria-pressed={shown} aria-controls={id} aria-label={shown ? 'Ukryj hasło' : 'Pokaż hasło'} onClick={() => setShown(!shown)}>{shown ? 'Ukryj' : 'Pokaż'}</button></div>
  </Field>;
}
function Auth({ mode, init, onNav }) {
  const reg = mode === 'register';
  const [email, setEmail] = React.useState(init.email ?? ''), [pw, setPw] = React.useState(init.pw ?? ''), [pw2, setPw2] = React.useState(init.pw2 ?? '');
  const [shown, setShown] = React.useState(!!init.shown), [loading, setLoading] = React.useState(!!init.loading), [tried, setTried] = React.useState(!!init.err), [server, setServer] = React.useState(!!init.server);
  const eErr = tried && !/^\S+@\S+\.\S+$/.test(email) ? (email ? 'Podaj poprawny adres e-mail.' : 'Podaj adres e-mail.') : '';
  const pErr = tried && (reg ? (pw.length < 6 ? 'Hasło musi mieć co najmniej 6 znaków.' : '') : (!pw ? 'Podaj hasło.' : ''));
  const p2Err = tried && reg && pw.length >= 6 && pw2 !== pw ? 'Hasła nie są takie same.' : '';
  const submit = e => { e.preventDefault(); setTried(true); setServer(false); if (eErr || pErr || p2Err || (reg && (!/^\S+@\S+\.\S+$/.test(email) || pw.length < 6 || pw2 !== pw)) || (!reg && (!email || !pw))) return; setLoading(true); tick(900, () => { setLoading(false); if (reg) onNav ? onNav('confirm') : setServer(true); else setServer(true); }); };
  return <>
    <Header mode="min" />
    <main className="page narrow">
      <h1>{reg ? 'Rejestracja' : 'Logowanie'}</h1>
      {server && <Banner kind="bad" title="Błąd" role="alert">{reg ? 'Nie udało się utworzyć konta. Spróbuj ponownie.' : 'Nieprawidłowy e-mail lub hasło.'}</Banner>}
      <Crd className="card-pad" aria-busy={loading}>
        <form onSubmit={submit} noValidate style={{ display: 'grid', gap: 16 }}>
          <Field id="a-email" label="E-mail" err={eErr}><input className="dz-in" type="email" autoComplete="email" placeholder="ty@example.com" value={email} disabled={loading} onChange={e => setEmail(e.target.value)} {...fieldProps('a-email', eErr)} /></Field>
          <Pw id="a-pw" label="Hasło" placeholder={reg ? 'Min. 6 znaków' : 'Twoje hasło'} value={pw} onChange={setPw} err={pErr} disabled={loading} shown={shown} setShown={setShown} ac={reg ? 'new-password' : 'current-password'} />
          {reg && <Pw id="a-pw2" label="Powtórz hasło" placeholder="Wpisz hasło ponownie" value={pw2} onChange={setPw2} err={p2Err} disabled={loading} shown={shown} setShown={setShown} ac="new-password" />}
          <Btn type="submit" className="dz-btn" disabled={loading}>{loading ? (reg ? 'Tworzenie konta...' : 'Logowanie...') : (reg ? 'Załóż konto' : 'Zaloguj się')}</Btn>
        </form>
      </Crd>
      <p style={{ textAlign: 'center' }}>{reg ? 'Masz już konto? ' : 'Nie masz konta? '}<a href="#" style={{ fontWeight: 600, display: 'inline-flex', minHeight: 44, alignItems: 'center' }} onClick={e => { e.preventDefault(); onNav && onNav(reg ? 'login' : 'register'); }}>{reg ? 'Zaloguj się' : 'Załóż konto'}</a></p>
    </main>
  </>;
}
function Confirm({ onNav }) {
  const go = () => onNav && onNav('login');
  return <><Header mode="min" /><main className="page narrow">
    <h1>Rejestracja zakończona</h1>
    <Crd className="card-pad"><h2>Sprawdź swoją skrzynkę e-mail</h2><p>Wysłaliśmy link potwierdzający na Twój adres e-mail. Kliknij go, aby aktywować konto.</p>
      <div className="btns"><Btn type="button" className="dz-btn" onClick={go}>Przejdź do logowania</Btn><Btn type="button" variant="outline" className="dz-btn" onClick={go}>Wróć do logowania</Btn></div></Crd>
  </main></>;
}
function Home({ init }) {
  const F = [['Dziennik dawek', 'Zapisuj dawki i sprawdzaj, który dzień cyklu masz dziś.'], ['Jadłospis na dany dzień cyklu', 'Posiłki bogate w białko, dopasowane do małego apetytu.'], ['Plan wyjścia z terapii', 'Przykładowy harmonogram zmniejszania dawki.']];
  return <><Header mode="out" /><main className="page" style={{ maxWidth: 1000 }}>
    {init.deleted && <Banner kind="info" title="Informacja" role="status">Twoje konto zostało usunięte.</Banner>}
    {init.nobackend && <Banner kind="warn" title="Aplikacja nie jest skonfigurowana" role="alert">Brak połączenia z serwerem. Logowanie i rejestracja są chwilowo niedostępne.</Banner>}
    <section className="hero"><h1>Dozelia</h1><p className="lead">Dziennik dawek i jadłospis dla osób na terapii GLP-1.</p>
      <div className="cta"><Btn type="button" className="dz-btn" disabled={!!init.nobackend}>Załóż konto</Btn><Btn type="button" variant="outline" className="dz-btn" disabled={!!init.nobackend}>Zaloguj się</Btn></div></section>
    <section className="feat" aria-label="Funkcje">{F.map(([t, d]) => <Crd key={t} className="card-pad"><h3>{t}</h3><p className="sub">{d}</p></Crd>)}</section>
  </main></>;
}
Object.assign(window, { Auth, Confirm, Home });
