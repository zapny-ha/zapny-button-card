<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/logo-dark.svg">
    <img src="assets/logo-light.svg" width="128" alt="Logo zapny-button-card">
  </picture>
</p>

# zapny-button-card

[English](README.md) | **Slovensky**

Karta [custom-cards/button-card](https://github.com/custom-cards/button-card) pre Home Assistant s vizuálnym editorom. Pôvodná karta sa nastavuje iba cez YAML.

## Kompatibilita

Karta je fork pôvodnej button-card 7.1.1 a podporuje všetky jej možnosti: JS šablóny `[[[ ... ]]]`, `state`, `styles`, `custom_fields`, `variables`, `template`, `tooltip`, `lock`, `protect` a všetky akcie. V existujúcej konfigurácii stačí zmeniť jeden riadok:

```yaml
type: custom:button-card          # pôvodne
type: custom:zapny-button-card    # teraz
```

Šablóny `button_card_templates` v dashboarde ostávajú rovnaké. Obe karty môžu byť nainštalované súčasne.

## Vizuálny editor

Editor sa otvorí v režime **Jednoduché**, ktorý pokrýva bežné nastavenia bez CSS a šablón:

- **Čo karta zobrazuje**: entita, ikona, názov, stav a popisok. Popisok je vlastný text alebo hodnota ľubovoľnej entity či atribútu s jednotkou.
- **Vzhľad**: rozloženie, tvar, farby, veľkosti, zaoblenie rohov, vnútorný okraj a viditeľnosť
- **Ťuknutie a podržanie**
- **Zmeny podľa stavu**: farba ikony a pozadia, animácia alebo iná ikona pre daný stav

Nastavenia urobené inde ostanú zachované a editor ukáže, koľko ich je.

Režim **Pokročilé** obsahuje všetko ostatné. Editor si pamätá naposledy použitý režim.

- **Základ**: entita, názov, ikona, popisok, text stavu, jednotky, obrázok, bublinová nápoveda
- **Zobrazenie**: rozloženie, farba, veľkosť, pomer strán a voľby `show_*`
- **Akcie**: ťuknutie, podržanie, dvojité ťuknutie, stlačenie a uvoľnenie pre kartu aj ikonu. Každú akciu možno upraviť aj ako YAML, napríklad `javascript`, `multi-actions`, `toast`, `confirmation` alebo `haptic`.
- **Štýly (CSS)**: ľubovoľná CSS vlastnosť pre každú časť karty vrátane mriežky, zámku, nápovedy, načítavania a vlastných polí. Editor ponúka bežné hodnoty, animácie a premenné `--button-card-*`, má výber farby a upozorní na hodnotu, ktorú prehliadač neprijme. Patrí sem aj vlastné CSS v `extra_styles`.
- **Stavy**: podmienky, poradie, zmeny vzhľadu a štýly pre jednotlivé stavy
- **Ďalšie možnosti**: otáčanie, načítavanie, skrytie, desatinné miesta, živý obraz kamery a ďalšie
- **Ostatné nastavenia (YAML)**: voľby bez vlastného poľa, napríklad `custom_fields`, `variables`, `template` a `lock`

Tlačidlo **JS** pri poli prepne hodnotu na JavaScript šablónu. Čo editor nevie zobraziť, ponechá v konfigurácii bez zmeny.

## Inštalácia

### Marketplace

1. Otvorte **Nastavenia → Marketplace**, zvoľte **Pridať z odkazu** a vložte `https://github.com/zapny-ha/zapny-button-card`.
2. Nainštalujte **Zapny Button Card** a obnovte stránku prehliadača.

V Home Assistante 2026.10 a staršom pridajte ten istý odkaz v HACS cez **Vlastné repozitáre**, typ **Dashboard**.

### Ručne

1. Z [posledného vydania](https://github.com/zapny-ha/zapny-button-card/releases/latest) stiahnite `zapny-button-card.js` do `/config/www/`.
2. V nastaveniach dashboardov pridajte zdroj `/local/zapny-button-card.js` typu **JavaScript module**.

## Dokumentácia

Všetky voľby opisuje [dokumentácia pôvodnej karty](https://custom-cards.github.io/button-card/stable/). Jej kópia je v priečinku [`docs-original`](docs-original/source).

## Vývoj

```bash
npm install
npm run build    # lint a rollup, výsledok je dist/zapny-button-card.js
```

## Licencia

MIT, pozri [LICENSE](LICENSE). Pôvodnú button-card vytvorili Alexandre Garcia, Jérôme Wiedemann (RomRider) a ďalší prispievatelia.
