# zapny-button-card 1.0.2

## Fixed
- Style and state fields were invisible in current Home Assistant versions, only the trash icons were shown.
- Editing a style entry with several properties dropped the other properties.
- `entity_picture` and `state_display` were not shown anywhere in the editor.
- Invalid YAML in a state was discarded without a message.

## New in the editor
- Styles for every part of the card, including the spinner and each custom field, with suggestions for CSS properties, animations and `--button-card-*` variables.
- Color picker and a warning for values the browser does not accept.
- Your own CSS in `extra_styles`, for example `@keyframes`.
- JS button that turns a value into a JavaScript template.
- Press and release actions, YAML editing for every action, and more card options.

## Documentation
- README in English, with a Slovak version in `README.sk.md`.

Existing configurations keep working without changes.
