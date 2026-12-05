# Revizuirea politicilor GA4 — verificări înainte de publicare

Textele despre Google Analytics 4 și consimțământ au fost aplicate în `cookies.html` și `confidentialitate.html`. Pasajele de mai jos sunt variantele de lucru care au stat la baza lor; paginile HTML sunt sursa curentă. Verificările rămase sunt marcate separat.

## Baza pentru politica de cookies

### Statistici opționale

„Folosim Google Analytics 4 numai după ce alegi «Acceptă» sau activezi «Statistici» în Preferințe. Scopul este să înțelegem ce pagini sunt vizitate și câte clicuri duc către Glovo, Wolt, Bolt Food (dacă va fi adăugat un link) sau către apelarea telefonică. În evenimentele proprii de clic nu adăugăm numere de telefon, nume ori adresele destinațiilor. Dacă refuzi, eticheta Analytics nu se încarcă. Îți poți schimba alegerea oricând folosind «Setări cookies» din subsolul paginii.”

### Stocare

„Alegerea pentru statistici este memorată local în browser, pentru a nu solicita din nou opțiunea la fiecare pagină. După acceptare, Google Analytics poate seta cookie-uri precum `_ga` și `_ga_<id>`. Dacă retragi acordul, site-ul oprește măsurarea viitoare și încearcă să șteargă cookie-urile Analytics la care are acces. Retragerea nu șterge automat datele colectate anterior.”

**De verificat înainte de publicare:** numele reale ale cookie-urilor observate în browser, inclusiv `_ga` și `_ga_S2GP8TM1HS`, durata și domeniul configurate în proprietatea GA4, plus orice alte tehnologii active. Nu prezentați durata implicită din documentația Google ca durată efectivă fără verificarea setărilor proprietății. Fonturile sunt găzduite local și descrise separat în pagina de cookies.

## Baza pentru politica de confidențialitate

### Statistici ale site-ului

„Cu acordul tău, folosim Google Analytics 4 pentru statistici privind vizitarea paginilor și folosirea linkurilor către platforme de comandă sau telefon. Baza pentru această prelucrare este consimțământul tău, pe care îl poți retrage prin «Setări cookies» din subsol. Google poate primi date tehnice asociate vizitei, inclusiv informații despre browser și conexiune. În evenimentele proprii de clic nu adăugăm numere de telefon, nume ori adresele destinațiilor. Retragerea oprește măsurarea viitoare în acest browser; nu șterge automat datele transmise anterior.”

**Identitatea operatorului primită de la proprietar:** LJR SPARE PARTS S.R.L., CUI 48834167; sediul și contactul sunt în `companie.html`. Proprietarul a declarat codul `RO48834167` (litera O după R), dar statutul înregistrării în scopuri de TVA rămâne de verificat oficial în registrul ANAF. Până la confirmare, paginile publice afișează numai CUI.

**De confirmat înainte de publicare:** entitatea Google relevantă pentru contractul proprietății GA4 și rolurile părților; categoriile de date efectiv prelucrate; perioada de păstrare configurată în GA4; informațiile despre transferuri internaționale și garanțiile aplicabile. Nu formulați garanții privind anonimizarea, lipsa oricăror date personale sau conformitatea GDPR fără verificare.

## Configurare GA4 necesară înainte de publicare

- În Web Data Stream → Enhanced Measurement, dezactivați **Page changes based on browser history events**. `send_page_view: false` nu oprește singur acest mecanism; site-ul folosește `replaceState` pentru fragmentele `#`.
- Dezactivați **Outbound clicks** din Enhanced Measurement, pentru ca evenimentul automat `click` să nu dubleze semantic `order_platform_click`.
- Verificați în Network lipsa cererilor Analytics înainte de acceptare; în DebugView/Realtime, verificați că apare un singur `page_view` pe încărcare și un singur eveniment personalizat pe clic.
- Verificați setările de păstrare a datelor, cookie-urilor și semnalelor pentru publicitate, precum și lipsa altor etichete introduse din infrastructura de hosting sau din contul GA4.

## Fonturi locale

Toate cele cinci pagini au fost trecute pe fișiere WOFF2 locale pentru Bebas Neue și Manrope, în variante latin și latin-ext; regulile `@font-face` păstrează `font-display: swap` și aceleași familii și greutăți. Fișierele de licență SIL Open Font License 1.1 sunt în `assets/fonts/` ([Bebas Neue](https://github.com/google/fonts/blob/main/ofl/bebasneue/OFL.txt), [Manrope](https://github.com/google/fonts/blob/main/ofl/manrope/OFL.txt)). Nu există browser local pentru compararea vizuală a aspectului desktop și iPhone; aceasta rămâne o verificare manuală.
