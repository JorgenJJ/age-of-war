# Spilldesign

Reglene slik de er implementert nå, tallene bak dem, og hva som bør forbedres.
Tallene her er en øyeblikksbeskrivelse – kildefilene er fasiten.

## Kjernen

To leirer står i hver sin ende av en 1500 enheter lang bane. Begge sider trener
krigere som marsjerer av seg selv mot motstanderen og slåss med det de møter.
Den som ødelegger motstanderens leir, vinner.

Spilleren bestemmer _hva_ som bygges og _når_; krigerne styrer seg selv.

## Økonomi

| Regel                           | Verdi           | Kilde                   |
| ------------------------------- | --------------- | ----------------------- |
| Startgull                       | 150             | `config/balance.ts`     |
| Passiv inntekt                  | 3 gull/sekund   | `config/balance.ts`     |
| Dusør for å felle en fiende     | 60 % av prisen  | `bounty.gold` per enhet |
| Erfaring for å felle en fiende  | 200 % av prisen | `bounty.xp` per enhet   |
| Erfaring når du mister en enhet | 25 % av dusøren | `xpShareOnLoss`         |

Dusøren er bevisst lavere enn prisen: å kaste bort krigere gir motstanderen
gull, mens den som bytter godt, får et forsprang som vokser.

**Erfaring** er en terskel, ikke en valuta: den brukes ikke opp. Når en side har
nok (`evolveXp`, 4000 i steinalderen), kan den gå til neste epoke. Foreløpig
finnes bare én epoke, så knappen viser «Siste epoke».

## Krigere

Opptil 5 krigere kan stå i treningskø. Én trenes om gangen, og en ferdig kriger
venter i køen til utgangen fra leiren er fri.

| Enhet        | Pris | Trening | Liv | Fart | Skade | Slag hvert | Rekkevidde | Rolle                         |
| ------------ | ---: | ------: | --: | ---: | ----: | ---------: | ---------: | ----------------------------- |
| Spydjeger    |   25 |   1,6 s |  80 |   44 |    15 |      0,9 s |   12 (nær) | Billig frontlinje             |
| Steinkaster  |   35 |   2,2 s |  45 |   40 |    13 |      1,3 s | 125 (kast) | Skade bak frontlinja          |
| Mammutrytter |  180 |   6,5 s | 420 |   30 |    45 |      1,8 s |   16 (nær) | Rambukk som bryter stillstand |

### Slik oppfører krigere seg

1. Finn nærmeste fiende (enhet eller leir).
2. Er den innen rekkevidde: stå stille og angrip så ofte nedkjølingen tillater.
3. Ellers: gå framover, men aldri inn i egen kriger foran og aldri nærmere målet
   enn rekkevidden.

Krigere på samme lag går aldri gjennom hverandre. Det gir sjangerens viktigste
taktiske poeng: **nærkampenheter slåss én om gangen**, mens avstandsenheter bak
dem kan skyte samtidig. En dyr enhet slår derfor sin egen pris i billige
nærkjempere, og svaret er steinkastere bak en frontlinje.

Et angrep er en kort animasjon: skaden kommer `windup` sekunder ut i slaget, og
krigeren står fast til slaget er ferdig. Prosjektiler følger målet sitt og
treffer alltid så lenge målet lever; dør målet underveis, lander prosjektilet
der målet sist var.

## Forsvar

Leiren har et vakttårn med plass til tårnvåpen. Én plass er åpen fra start; de
neste koster 250 og 600 gull. Tårnvåpen kan selges for halv pris (trykk to
ganger på plassen).

| Tårnvåpen  | Pris | Skade | Skudd hvert | Rekkevidde | Særtrekk               |
| ---------- | ---: | ----: | ----------: | ---------: | ---------------------- |
| Spydkaster |  120 |    10 |       1,3 s |        220 | Rask, ett mål          |
| Steinvippe |  320 |    22 |       2,8 s |        260 | Flateskade (radius 30) |

Tårnene skyter alltid på fienden nærmest leiren. De er med vilje svake: de
hjelper forsvareren, men stopper ikke et ordentlig angrep alene.

Leiren har 500 liv i steinalderen og reparerer seg ikke.

## Spesialevne

**Urokseflokk** (steinalderen): en flokk stormer fra egen leir til fiendens og
gjør 90 skade én gang på hver fiendtlig kriger den løper over. Leirer skades
ikke. 60 sekunders nedkjøling; klar fra start.

Evnen feller spydjegere og steinkastere direkte og svekker mammuter. Den er
mest verdt når fienden har samlet mange krigere.

## Datamotstanderen

Motstanderen følger samme regler og bruker samme kommandoer som spilleren.
Vanskelighetsgraden justerer bare disse tallene (`ai/profiles.ts`):

| Grad      | Inntekt | Tenker hvert | Maks hær | Foretrekker        | Bruker evnen ved |
| --------- | ------: | -----------: | -------: | ------------------ | ---------------: |
| Lett      |    60 % |    1,6–2,8 s |        5 | billige krigere    |        5 fiender |
| Middels   |   100 % |    0,9–1,8 s |        8 | blandet            |        4 fiender |
| Vanskelig |   140 % |    0,5–1,1 s |       12 | flere dyre krigere |        3 fiender |

Hver gang den «tenker»: bruk evnen hvis det lønner seg, kjøp noe i hast hvis
leiren er angrepet og ingen forsvarer den, og følg ellers en plan med ett punkt
(velg noe å kjøpe, spar, kjøp, velg på nytt).

## Balanse – status

Balansen er et første utkast, justert med `npm run balance` (KI mot KI) og et
par skriptede «menneskestrategier». Det som er verifisert:

- Vanskelighetsgradene er tydelig rangert: _Middels_ slår _Lett_ i 8–10 av 10
  kamper, _Vanskelig_ slår _Lett_ i 10 av 10 på rundt fire–fem minutter.
- En spiller som sparer til mammuter, vinner klart mot _Lett_ og oftest mot
  _Middels_, men ikke mot _Vanskelig_.

Kjente svakheter:

- **Jevne kamper kan låse seg.** To like sterke sider ender ofte i en lang
  dragkamp, fordi forsvareren har kort vei til fronten. I den ferdige
  spillformen er det epokeskiftet som bryter slike låsninger; med bare én epoke
  mangler den ventilen.
- **Mammutrytteren dominerer.** Å bare bygge mammuter er den sterkeste enkle
  strategien. Datamotstanderen svarer ikke bevisst med steinkastere.
- **Rene steinkaster-hærer er svake** uten en frontlinje foran seg. Det er
  tilsiktet, men kan være for hardt.
- Balansen er ikke prøvespilt av mennesker i særlig grad.

## Ideer videre

Ikke implementert – en huskeliste, i omtrent den rekkefølgen de gir mest:

1. **Neste epoke**, slik at erfaring og epokeskifte får en funksjon.
2. **Lyd** (koblet på hendelsene simuleringen allerede sender).
3. **Smartere motstander**: svare på spillerens sammensetning, samle hæren før angrep.
4. **Lagring** av pågående kamp og beste tider.
5. **Flere enhetsroller**: helbreder, rask angriper, beleiringsenhet.
6. **Tydeligere tilbakemelding**: informasjonsrute for enheter, opplæring i første kamp.
