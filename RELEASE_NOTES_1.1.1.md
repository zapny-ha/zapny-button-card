# zapny-button-card 1.1.1

## Fixed
- A color picked in the visual editor was lost. Home Assistant refreshes the editor with every state update, and each refresh reset the control being used. The same happened to sliders and text fields, in both the Simple and the Advanced mode.

## Changed
- Colors, sliders and text fields are applied while you change them. The preview follows right away and there is nothing to confirm.

Existing configurations keep working without changes.
