---
project: "Dozelia"
version: 1
status: draft
created: 2026-09-14
context_type: greenfield
product_type: web-app
target_scale:
  users: medium
  qps: low
  data_volume: small
timeline_budget:
  mvp_weeks: 3
  hard_deadline: 2026-10-14
  after_hours_only: true
---

## Vision & Problem Statement

Osoby w terapii GLP-1 (Ozempic, Mounjaro, Wegovy) w Polsce mierzą się codziennie z
silnie obniżonym apetytem, ryzykiem utraty masy mięśniowej i nawracającymi dniami
nudności, a przy tym nie mają dedykowanego, polskojęzycznego narzędzia łączącego
dziennik dawek/iniekcji z planowaniem posiłków dopasowanym do tej sytuacji. Dziś
radzą sobie notatkami rozproszonymi po kilku miejscach i generycznymi aplikacjami
dietetycznymi, które zakładają odchudzanie przez świadomy deficyt kaloryczny, a nie
ochronę masy mięśniowej przy naturalnie niskim apetycie wywołanym lekiem.

Kluczowy insight: cel żywieniowy w tej terapii jest odwrotny niż w typowych
aplikacjach fitness — nie chodzi o ograniczanie jedzenia, tylko o wymuszenie
wystarczającej podaży białka mimo naturalnie niskiego apetytu, czego generyczne
kalkulatory kaloryczne i plany dietetyczne nie adresują.

## User & Persona

Osoba dorosła w trakcie terapii GLP-1 (Ozempic/Mounjaro/Wegovy) w Polsce,
samodzielnie zarządzająca swoim leczeniem w domu. Sięga po aplikację przy każdej
dawce/iniekcji, przy planowaniu posiłków, szczególnie w dniach nudności, oraz przy
zbliżającym się zakończeniu terapii.

## Success Criteria

### Primary

- Cały przepływ pierwszej sesji działa end-to-end bez błędów: użytkownik zakłada
  konto, zapisuje pierwszą dawkę/iniekcję, widzi dzisiejszy jadłospis dopasowany
  do dnia cyklu terapii (cel białka + konkretne posiłki), i może oznaczyć „dziś
  nudności", co przełącza jadłospis na wariant lekkostrawny/wysokobiałkowy.

### Secondary

- Przypomnienie o kolejnej dawce faktycznie dociera do użytkownika.

### Guardrails

- Dane zdrowotne (dawki, jadłospis, dziennik nudności) jednego użytkownika nigdy
  nie są widoczne dla innego konta.
- Błędny lub podwójny wpis dawki da się skorygować bez trwałego rozjechania się
  dnia cyklu terapii i powiązanego jadłospisu.

## User Stories

### US-01: Użytkownik loguje pierwszą dawkę i widzi dopasowany jadłospis

- **Given** zalogowany użytkownik bez żadnych zapisanych dawek
- **When** zapisuje pierwszą dawkę/iniekcję (lek, data)
- **Then** system ustawia dzień 1 cyklu terapii i pokazuje dzisiejszy jadłospis
  dopasowany do tego dnia (cel białka + konkretne posiłki)

#### Acceptance Criteria

- Zapis dawki bez wybranego leku lub daty jest odrzucany z czytelnym komunikatem
- Jadłospis pojawia się natychmiast po zapisaniu dawki, bez dodatkowej akcji użytkownika
- Oznaczenie „dziś nudności" na tym samym ekranie przełącza jadłospis na wariant
  lekkostrawny/wysokobiałkowy bez utraty zapisanej dawki

## Functional Requirements

### Autentykacja

- FR-001: Użytkownik może założyć konto (e-mail/hasło lub OAuth). Priority: must-have
  > Socrates: Kontrargument rozważony: brak — FR stoi bez zmian.
- FR-002: Użytkownik może się zalogować do swojego konta. Priority: must-have
  > Socrates: Kontrargument rozważony: "logowanie e-mail/hasło bez 2FA to słabe
  > zabezpieczenie danych zdrowotnych." Rozstrzygnięcie: FR-002 zostaje bez zmian
  > w MVP (e-mail/hasło); 2FA świadomie odłożone do kolejnej wersji, nie ukryte
  > pominięcie.

### Dziennik dawek

- FR-003: Użytkownik może zapisać dawkę/iniekcję (lek, data). Priority: must-have
  > Socrates: Kontrargument rozważony: brak — FR stoi bez zmian.
- FR-004: Zapisana dawka automatycznie ustawia dzień cyklu terapii użytkownika,
  według reguły zależnej od wybranego leku (Ozempic/Mounjaro/Wegovy mają różne
  schematy dawkowania). Priority: must-have
  > Socrates: Kontrargument rozważony: "różne leki mają różne cykle dawkowania —
  > jedna uniwersalna reguła dnia cyklu może być błędna." Rozstrzygnięcie: FR
  > rozszerzony — dzień cyklu liczony według reguły zależnej od wybranego leku,
  > już w MVP.
- FR-005: Użytkownik otrzymuje przypomnienie o kolejnej dawce. Priority: nice-to-have
  > Socrates: Kontrargument rozważony: brak — FR stoi bez zmian.

### Jadłospis

- FR-006: Użytkownik widzi dzisiejszy jadłospis dopasowany do dnia cyklu terapii
  (cel białka + konkretne posiłki), respektujący podstawowe wykluczenia żywieniowe
  z profilu użytkownika (FR-008). Priority: must-have
  > Socrates: Kontrargument rozważony: "brak wiedzy o alergiach/nietolerancjach
  > czyni sugestie niewykonalne lub niebezpieczne." Rozstrzygnięcie: dodano FR-008
  > (podstawowe wykluczenia żywieniowe), a FR-006 je respektuje.
- FR-007: Użytkownik może oznaczyć „dziś nudności", co przełącza jadłospis na wariant lekkostrawny/wysokobiałkowy. Priority: must-have
  > Socrates: Kontrargument rozważony: brak — FR stoi bez zmian.
- FR-008: Użytkownik może określić podstawowe wykluczenia żywieniowe w profilu
  (np. nietolerancja laktozy, wegetarianizm/weganizm). Priority: must-have
  > Socrates: dodany w odpowiedzi na wyzwanie Sokratejskie do FR-006 (patrz wyżej).
- FR-009: Użytkownik może podać swoją wagę (i opcjonalnie cel wagowy) w profilu;
  dzienny cel białka zależy od tej wartości. Priority: must-have
  > Socrates: dodany podczas kaptury logiki biznesowej — reguła biznesowa wymaga
  > wagi jako danej wejściowej, a FR jej wprowadzania nie istniał wcześniej.

### Plan wyjścia z terapii

- FR-010: Użytkownik widzi sugerowany harmonogram stopniowego zmniejszania dawki
  (plan wyjścia z terapii). Priority: must-have
  > Socrates: dodany podczas framingu produktu — był w pierwotnym pomyśle,
  > pominięty przy ścisłym trzymaniu się opisanego przepływu MVP; przywrócony do
  > zakresu jako prosty, statyczny harmonogram (bez automatycznej zmiany
  > dawkowania), z zachowaniem 3-tygodniowego szacunku.

## Non-Functional Requirements

- Dane zdrowotne użytkownika (dawki, waga, wykluczenia żywieniowe, dziennik
  nudności) nigdy nie są udostępniane stronom trzecim bez wyraźnej zgody
  użytkownika.
- Jadłospis/rekomendacja pojawia się widocznie w ciągu 1–2 sekund od zapisania
  dawki lub zgłoszenia nudności — bez odczuwalnego opóźnienia po kluczowej akcji.
- Użytkownik może trwale usunąć swoje konto wraz ze wszystkimi powiązanymi danymi
  na żądanie.

## Business Logic

Aplikacja wylicza dzienny cel białka na dany dzień cyklu terapii i rekomenduje
posiłki o najwyższej gęstości białkowej mieszczące się w realnie małej objętości
jedzenia, zawężając wybór do wariantów lekkostrawnych, gdy użytkownik zgłasza
nudności.

Reguła bierze pod uwagę: dzień cyklu terapii i lek (określają, jak bardzo obniżony
jest apetyt na danym etapie), wagę / cel wagowy użytkownika (wpływa na wielkość
dziennego celu białka), wykluczenia żywieniowe z profilu użytkownika (zawężają pulę
możliwych posiłków) oraz zgłoszenie „dziś nudności" (przełącza pulę rekomendacji na
warianty lekkostrawne). Wynikiem jest dzienny cel białka wyrażony w gramach oraz
lista konkretnych posiłków, które ten cel realizują w małej objętości jedzenia.

Użytkownik styka się z tą regułą na ekranie „dzisiejszy jadłospis", który pojawia
się natychmiast po zalogowaniu dawki/iniekcji — to ten sam ekran, na którym może
oznaczyć „dziś nudności" i zobaczyć przeliczoną rekomendację.

## Access Control

Logowanie (email + hasło / OAuth) — wielu użytkowników, każdy zarządza wyłącznie
własnymi danymi (dawki/iniekcje, jadłospis, dziennik nudności). Rejestracja
samoobsługowa; niezalogowany użytkownik trafiający na dowolną chronioną trasę jest
przekierowywany do ekranu logowania.

Role:

| Rola       | Uprawnienia                                                                                                                                |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Użytkownik | Pełny dostęp do własnych danych (dawki, jadłospis, dziennik nudności, plan wyjścia z terapii). Brak dostępu do danych innych użytkowników. |
| Admin      | Wsparcie/moderacja kont — przegląda i może wyłączyć konto użytkownika. Nie edytuje treści jadłospisów ani danych zdrowotnych użytkowników. |

## Non-Goals

- Brak monitoringu dostępności leku w aptekach — wymagałoby zewnętrznego źródła
  danych bez oficjalnego API (scraping wielu serwisów aptecznych); osobny projekt
  integracyjny, poza zasięgiem 3-tygodniowego MVP.
- Brak pełnej personalizacji diet medycznych / konsultacji dietetycznych — MVP
  obsługuje tylko podstawowe wykluczenia żywieniowe z profilu (FR-008), nie
  zastępuje porady dietetyka ani lekarza.

## Open Questions

1. **Jakie są dokładne, zależne od leku harmonogramy cyklu dawkowania (Ozempic /
   Mounjaro / Wegovy), na których opiera się FR-004?** — TBD by user. Block: no
   (FR-004 może wystartować z jednym schematem, ale reguła musi zostać
   doprecyzowana przed pełną implementacją dla wszystkich trzech leków).
2. **Jaki jest konkretny harmonogram/reguła stopniowego zmniejszania dawki
   prezentowana w FR-010 (plan wyjścia z terapii)?** — TBD by user, ewentualnie
   przy konsultacji z osobą o wiedzy medycznej. Block: no (nie blokuje reszty
   MVP, ale FR-010 nie może zostać zaimplementowany bez tej reguły).
