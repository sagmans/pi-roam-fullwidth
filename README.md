# Full Width

Let a Pi Roam chat session use the whole conversation pane for rows, agent
activity, tool results and the composer instead of a centred 832px column.
Your own messages stay on the end side as WhatsApp/Telegram-style bubbles that
hug their text up to half the row's width; switch the plugin off for Pi Roam's
default reading width.

## Develop

`npm run check` needs Node 26.15 or newer (Pi Roam's `plugin check`).
`npm run test:browser` starts a test server and drives Chrome; set
`CHROMIUM_BIN` if Chrome is not at the default path.

```sh
npm install --ignore-scripts
npm run format
npm run check
npm test
npm run test:browser
```

## License

MIT-NC, see [LICENSE](LICENSE).
