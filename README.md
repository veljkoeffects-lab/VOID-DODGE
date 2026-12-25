# VOID DODGE - paket za Google Play preko GitHub-a

Ovo je kompletan projekat. GitHub sam gradi potpisanu Android aplikaciju (.aab) koju otpremaš na Google Play. Ne treba ti Android Studio.

> Napomena: igra (verzija 2.0) je testirana u Chrome-u, bez grešaka u kodu i sa automatski odigranim partijama. Android build nisam mogao da pokrenem u svom okruženju (nema pristup internetu), pa je prvi build na GitHub-u pravi test. Ako pukne, u poglavlju "Ako nešto pukne" je spisak čestih uzroka, a meni pošalji tekst greške.

## Šta je novo u verziji 2.0
- **Čist skill**: neprijatelji nestaju samo kad se međusobno sudare. Nema power-upova, štita ni prenošenja eksplozije.
- **MULTI CRASH**: više sudara u roku od oko jedne sekunde daje DOUBLE, TRIPLE i QUAD CRASH, uz blesak, zumiranje kamere i veliki bonus. Combo množilac ide do x20.
- **Vatrena aura uz combo**: od x3 kugla gori (ON FIRE!), od x6 je zlatna (BLAZING!), a od x10 bela sa plavim munjama (GODLIKE!). Kad se combo izgubi, plamen se ugasi uz dim.
- **Usporavanje** postoji samo na Perfect i Insane Dodge.
- **Kontrola prstom**: vučeš bilo gde po ekranu, a kugla prati pokret (pojačan oko 1.5x), tako da je prst nikad ne pokriva. Brzina se menja u podešavanjima.
- **INSANE DODGE**: Perfect Dodge između tri neprijatelja, uz bullet-time efekat. Igrač se i dalje kreće punom brzinom dok je sve ostalo usporeno.
- **Teže**: partija počinje sa više neprijatelja, roj raste do 50+ i ubrzava se bez kraja. Ima brze, teške i „dasher" neprijatelje (dasher nacilja i jurne, vidi se isprekidana linija). Prva partija sa tutorijalom je blaža.
- **Napredak**: nivoi i XP, 8 skinova, 3 misije koje se smenjuju, „SO CLOSE!" kad si blizu rekorda, vatromet za novi rekord.
- **Zvuk**: bez muzike, samo zvučni efekti sintetizovani u kodu, u više slojeva, sa odjekom, saturacijom i stereo pozicijom (zvuk sudara dolazi sa strane ekrana gde se desio).
- **Android**: haptika, back dugme (pauza, meni, „pritisni ponovo za izlaz"), ceo ekran bez sistemskih traka, ekran se ne gasi tokom igre, tamni splash.
- **Tutorijal** u prvoj partiji, **podešavanja** (zvuk, vibracija, manje bleskanja, brzina kontrole) i **Share** dugme.
- **Radi offline**: font (Montserrat, OFL licenca) je u aplikaciji, a zvučni efekti se generišu u kodu. Internet se koristi samo za reklame.
- **Reklama posle svake 5. partije** (AdMob), uz GDPR pristanak. Pogledaj odeljak „Reklame".

## Šta je unutra
```
www/index.html, style.css, game.js  igra
www/fonts/                          font (offline) + OFL licenca
native/MainActivity.java            fullscreen + ekran ne gasi (workflow ga ubacuje)
capacitor.config.json               ime i ID aplikacije (OVDE MENJAŠ appId) + AdMob ID-jevi
package.json                        Capacitor 8 + plugini (app, haptics, share, admob)
assets/                             ikonica i splash (Android ih sam generiše)
.github/workflows/android-release.yml   GitHub build + potpis
docs/privacy.html                   politika privatnosti (GitHub Pages)
store/listing.md                    tekstovi i odgovori za Play Console
store/icon-512.png                  ikonica za Play prodavnicu
store/feature-graphic-1024x500.png  feature grafika
store/screenshots/                  6 screenshotova telefona (1080x1920)
```
Zašto Capacitor 8: Google Play od 31. avgusta 2026. traži da nove aplikacije ciljaju Android 16 (API 36), a to Capacitor 8 podržava.

## Probaj igru na računaru pre build-a
U folderu `www` pokreni `python3 -m http.server 8000` i otvori `http://localhost:8000` u Chrome-u. U DevTools uključi prikaz telefona (Ctrl+Shift+M). Mišem se igra direktno, a dodirom se vuče kao na telefonu. Haptika, back dugme i fullscreen rade samo u Android aplikaciji.

## Snimanje za TikTok
Na Androidu uključi ugrađeni snimač ekrana (Screen record u brzim podešavanjima). Najbolji momenti su skupljanje roja u jednu tačku pa MULTI CRASH, INSANE DODGE i preživljavanje u ogromnom roju.

## Najbrži put: igra na tvom telefonu (APK)
Za ovo ne trebaju ključevi, tajne ni Play Console.
1. Stavi projekat na GitHub (Korak 3 ispod, ili preko GitHub Desktop aplikacije).
2. Workflow **Build test APK (install on your phone)** se sam pokrene posle svakog slanja na `main`. Ručno se pokreće iz taba Actions, dugmetom Run workflow.
3. Kad bude zelen (oko 5 do 10 minuta), otvori taj run i dole u **Artifacts** preuzmi `void-dodge-apk`. Dobijaš zip sa fajlom `app-debug.apk`.
4. Prebaci `app-debug.apk` na telefon (USB kabl, Google Drive, mejl sebi…). Otvori ga i dozvoli instalaciju iz tog izvora kad telefon pita. Ako Play Protect upozori na nepoznatu aplikaciju, izaberi instalaciju svejedno.

Ovaj APK je samo za testiranje: prikazuje Google test reklame i ne ide na Play. Potpisan je stalnim test ključem (`native/debug.keystore`, lozinka `android`), pa svaka nova verzija može da se instalira preko stare i napredak ostaje. To nije ključ za Play i nije tajna. Za Play se koristi `.aab` iz Koraka 5.

## Šta ti treba
1. **GitHub nalog** (besplatan).
2. **Google Play Console nalog**, jednokratno 25 USD: https://play.google.com/console
3. **Java (JDK)** na računaru samo da napraviš ključ za potpisivanje (korak 2). Najlakše: instaliraj besplatan Temurin JDK 21 sa adoptium.net.

## Važno: pravilo o 14 dana testiranja
Ako je tvoj lični Play nalog napravljen posle 13. novembra 2023, moraš prvo da odradiš **zatvoreni test sa najmanje 12 testera, svi uključeni neprekidno 14 dana**, pa tek onda možeš da zatražiš produkciju. Interno testiranje se ne računa. Organizacioni nalozi su izuzeti, ali traže D-U-N-S broj. Planiraj oko 3 nedelje do prvog objavljivanja.

---
## Korak 1: izaberi jedinstveni ID aplikacije
Otvori `capacitor.config.json` i promeni `"appId": "com.voiddodge.game"` u nešto svoje, npr. `com.tvojeime.voiddodge`. Samo mala slova, tačke i brojevi. **Posle prvog slanja na Play ovo se više ne može menjati.**

## Korak 2: napravi ključ za potpisivanje
U terminalu (na Windows-u PowerShell), u praznom folderu:
```
keytool -genkeypair -v -storetype PKCS12 -keystore upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
```
Postavi lozinku i odgovori na pitanja (ime itd. može bilo šta). **Sačuvaj `upload.jks` i lozinku na bezbedno mesto (npr. USB + menadžer lozinki).** Nikad ga ne stavljaj u repozitorijum.

Pretvori ga u tekst (base64):
- Windows PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("upload.jks")) | Set-Clipboard`
- Mac: `base64 -i upload.jks | tr -d '\n' | pbcopy`
- Linux: `base64 -w0 upload.jks`

(Pri prvom slanju Play uključuje "Play App Signing", pa ako ikad izgubiš ovaj ključ, Google može da ti dozvoli novi.)

## Korak 3: stavi projekat na GitHub
1. Na github.com napravi **novi repozitorijum** (preporuka: Private), npr. `void-dodge`.
2. U folderu projekta:
```
git init
git add .
git commit -m "VOID DODGE"
git branch -M main
git remote add origin https://github.com/TVOJE_IME/void-dodge.git
git push -u origin main
```
(Pazi da se kopira i skriveni folder `.github`, jer su u njemu oba workflow-a.)

## Korak 4: dodaj tajne (Secrets)
Repozitorijum, **Settings, Secrets and variables, Actions, New repository secret**. Dodaj ta 4 secret-a:

| Ime | Vrednost |
|---|---|
| `KEYSTORE_BASE64` | tekst iz koraka 2 |
| `KEYSTORE_PASSWORD` | lozinka keystore-a |
| `KEY_ALIAS` | `upload` |
| `KEY_PASSWORD` | lozinka ključa (ista kao keystore ako nisi birao drugu) |

## Korak 5: napravi build
Repozitorijum, tab **Actions**, **Build Android release (AAB)**, **Run workflow**. Traje oko 5 do 10 minuta. Kad bude zelen, otvori taj run i dole u **Artifacts** preuzmi `void-dodge-aab`. Unutra je potpisani `.aab` fajl.

## Korak 6: politika privatnosti (potrebna za Play)
1. Otvori `docs/privacy.html` i zameni `YOUR_EMAIL@example.com` svojim emailom, pa pošalji promenu na GitHub.
2. Repozitorijum, **Settings, Pages**: Source = *Deploy from a branch*, Branch = `main`, folder = `/docs`, Save.
3. Posle minut-dva adresa je `https://TVOJE_IME.github.io/void-dodge/privacy.html`. To zalepiš u Play Console.
(Napomena: Pages na privatnom repozitorijumu traži plaćeni GitHub plan. Ako ne želiš, napravi ovaj repo kao Public, u njemu nema tajni jer su ključevi samo u Secrets.)

## Korak 7: Google Play Console
1. **Create app**: ime, jezik, Game, Free, prihvati deklaracije.
2. **Store listing**: kopiraj tekstove iz `store/listing.md` i otpremi slike iz `store/` (ikonica 512, feature grafika, 6 screenshotova).
3. **Policy, App content**: popuni prema `store/listing.md` (politika privatnosti, reklame: **No**, content rating, target audience 13+, data safety).
4. **Testing, Closed testing, Create track / Create release**: otpremi `.aab`, napiši napomenu, sačuvaj i pošalji na pregled.
5. Dodaj testere (lista emailova ili Google grupa) i pošalji im link. Treba ih **najmanje 12 koji ostanu uključeni 14 dana zaredom**. Dobro je da ih uključiš 15 do 20 zbog otpadanja.
6. Posle 14 dana: **Dashboard, Apply for production**, odgovori na pitanja, pa napravi Production release sa istim ili novijim `.aab`.

## Ažuriranje igre kasnije
Izmeni fajlove u `www/` (najčešće `game.js`), pošalji na GitHub i opet pokreni workflow (ili `git tag v1.0.1 && git push --tags`). `versionCode` se sam povećava sa svakim run-om. Preuzmi novi `.aab` i otpremi ga kao novo izdanje.

## Opciono: automatsko slanje na Play
Workflow može sam da pošalje `.aab` na **internal** track kao draft. Treba ti servisni nalog:
1. Google Cloud Console: napravi projekat, uključi "Google Play Android Developer API", napravi service account i JSON ključ.
2. Play Console, **Users and permissions**: pozovi email tog service account-a sa pravom za izdanja.
3. Ceo sadržaj JSON-a dodaj kao secret `PLAY_SERVICE_ACCOUNT_JSON`.
Prvo izdanje svake aplikacije moraš da otpremiš ručno (korak 7), automatika radi tek posle toga.

## Reklame (AdMob)
Posle svake 5. partije, između Game Over-a i ekrana sa rezultatom, prikazuje se reklama preko celog ekrana (interstitial). Kad nema interneta, reklama se preskače i igra radi normalno. Pri prvom pokretanju korisnici iz EU dobijaju Google-ov dijalog za pristanak (GDPR), a u Settings se tada pojavljuje dugme „Ad privacy".

Dok ne uneseš svoje ID-jeve, aplikacija prikazuje **Google-ove test reklame**. To je namerno: klikanje na prave reklame sa sopstvenog telefona može da ti ugasi AdMob nalog.

Kako da uključiš prave reklame:
1. Napravi nalog na admob.google.com i dodaj aplikaciju (Android, „nije još objavljena na Play-u" ako nije).
2. Napravi ad unit tipa **Interstitial**.
3. U AdMob-u otvori Privacy & messaging i napravi **GDPR poruku**. Bez nje se dijalog za pristanak ne pojavljuje, a reklame u EU ne rade kako treba.
4. U `capacitor.config.json` upiši ID-jeve:
   ```json
   "plugins": { "AdMob": { "appId": "ca-app-pub-XXXX~YYYY", "interstitialId": "ca-app-pub-XXXX/ZZZZ", "every": 5 } }
   ```
   `appId` ima znak `~`, a `interstitialId` znak `/`. Sa `every` menjaš na koliko partija ide reklama.
5. Pošalji izmenu na GitHub i pokreni build. Workflow sam ubacuje ID u Android manifest i u igru.
6. U Play Console-u promeni deklaraciju na „Contains ads" i popuni Data safety prema `store/listing.md`. Politika privatnosti u `docs/privacy.html` je već ažurirana.
7. Kad objaviš aplikaciju, poveži je sa Play prodavnicom u AdMob-u. Po želji dodaj i `app-ads.txt` na svoj sajt.

## Ako nešto pukne
- **"Could not find ... platforms;android-36"**: ponovo pokreni workflow, SDK se ponekad ne skine iz prvog puta.
- **Greška kod `capacitor-assets`**: proveri da su u `assets/` tri fajla (`icon-only.png`, `icon-foreground.png`, `icon-background.png`).
- **Greška kod potpisivanja**: najčešće pogrešan secret. Proveri da je `KEYSTORE_BASE64` ceo tekst u jednom redu, bez razmaka.
- **Play kaže da `versionCode` već postoji**: pokreni workflow ponovo, broj se uvećava sam.
- **Play kaže da paket već postoji**: promeni `appId` u koraku 1 (samo pre prvog slanja).
- **Greška `MainActivity` / `duplicate class`**: pošalji mi log. Workflow zamenjuje generisani MainActivity svojim iz `native/`.
- **Greška kod `npm install` za plugin**: proveri da su svi `@capacitor/*` paketi u `package.json` na istoj glavnoj verziji (8).
