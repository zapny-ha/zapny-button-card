<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/logo-dark.svg">
    <img src="assets/logo-light.svg" width="128" alt="zapny-button-card logo">
  </picture>
</p>

# zapny-button-card

**English** | [Slovensky](README.sk.md)

[custom-cards/button-card](https://github.com/custom-cards/button-card) for Home Assistant with a visual editor. The original card can only be configured in YAML.

## Compatibility

The card is a fork of button-card 7.1.1 and supports all of its options: JS templates `[[[ ... ]]]`, `state`, `styles`, `custom_fields`, `variables`, `template`, `tooltip`, `lock`, `protect` and every action. To move an existing configuration, change one line:

```yaml
type: custom:button-card          # before
type: custom:zapny-button-card    # after
```

`button_card_templates` in your dashboard stay the same. Both cards can be installed side by side.

## Visual editor

- **Basic**: entity, name, icon, label, state text, units, picture, tooltip
- **Display**: layout, color, size, aspect ratio and the `show_*` options
- **Actions**: tap, hold, double tap, press and release, for the card and for the icon. Every action can also be edited as YAML, for example `javascript`, `multi-actions`, `toast`, `confirmation` or `haptic`.
- **Styles (CSS)**: any CSS property for every part of the card, including the grid, lock, tooltip, spinner and custom fields. The editor suggests common values, animations and `--button-card-*` variables, has a color picker, and warns about values the browser does not accept. Your own CSS in `extra_styles` is here too.
- **States**: conditions, their order, and the look and styles of each state
- **More options**: rotation, spinner, hiding, decimal places, camera live stream and more
- **Other settings (YAML)**: options without their own field, such as `custom_fields`, `variables`, `template` and `lock`

The **JS** button next to a field turns its value into a JavaScript template. Anything the editor cannot show stays in the configuration unchanged. The editor is available in English and Slovak.

## Installation

### HACS

1. In HACS, open **Custom repositories**.
2. Add `https://github.com/zapny-ha/zapny-button-card` with the type **Dashboard**.
3. Install **Zapny Button Card** and reload the browser page.

### Manual

1. Download `zapny-button-card.js` from the [latest release](https://github.com/zapny-ha/zapny-button-card/releases/latest) to `/config/www/`.
2. In the dashboard settings, add the resource `/local/zapny-button-card.js` as a **JavaScript module**.

## Documentation

All options are described in the [original card's documentation](https://custom-cards.github.io/button-card/stable/). A copy is in [`docs-original`](docs-original/source).

## Development

```bash
npm install
npm run build    # lint and rollup, the result is dist/zapny-button-card.js
```

## License

MIT, see [LICENSE](LICENSE). The original button-card was created by Alexandre Garcia, Jérôme Wiedemann (RomRider) and other contributors.
