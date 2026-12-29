<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/logo-dark.svg">
    <img src="assets/logo-light.svg" width="128" alt="zapny-button-card logo">
  </picture>
</p>

# zapny-button-card

Používateľsky prívetivá verzia [custom-cards/button-card](https://github.com/custom-cards/button-card) s **plnohodnotným vizuálnym editorom** (pôvodná karta sa dá nastavovať iba cez YAML).

*User friendly version of button-card with a full visual editor.*

## Kompatibilita

Karta je fork pôvodnej button-card (MIT, pozri `LICENSE`) so všetkými funkciami: JS šablóny `[[[ ... ]]]`, `state`, `styles`, `custom_fields`, `variables`, `template`, `tooltip`, `lock`, `protect`, všetky akcie atď. Existujúca konfigurácia funguje po zmene jediného riadku:

```yaml
type: custom:button-card          # pôvodne
type: custom:zapny-button-card    # teraz
```

Globálne šablóny `button_card_templates` v dashboarde ostávajú rovnaké. Obe karty môžu byť nainštalované súčasne.

## Vizuálny editor

- **Základ**: entita, názov, ikona, popisok (podporuje aj JS šablóny)
- **Zobrazenie**: layout, typ farby, farba, veľkosť, pomer strán, `show_*`
- **Akcie**: tap / hold / double tap a akcie ikony
- **Štýly**: CSS vlastnosti pre card, icon, name, state, label, ... (pridávanie/úprava/mazanie)
- **Stavy**: `state:` zoznam (operátor, hodnota, ikona, farba, popisok, štýly), radenie
- **Pokročilé (YAML)**: všetko ostatné (`template`, `variables`, `custom_fields`, `tooltip`, `lock`, `protect`, špeciálne akcie `javascript`/`multi-actions`/`toast`…). Nič sa nestratí – nepodporované polia sa v editore zachovajú.

Prepínač „Zobraziť editor kódu“ v HA zostáva k dispozícii.

## Inštalácia

HACS → Custom repositories → `zapny-ha/zapny-button-card` (Dashboard) → nainštalovať. Resource: `/hacsfiles/zapny-button-card/zapny-button-card.js`.

## Vývoj

```bash
npm install
npm run build    # lint + rollup -> dist/zapny-button-card.js
```

Testovacie konfigurácie: `test/user-configs.yaml`. Dokumentácia pôvodnej karty: `docs-original/` (všetky voľby platia).

Pôvodný autor: Alexandre Garcia / RomRider a prispievatelia button-card.
