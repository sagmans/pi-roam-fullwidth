# Full Width

Let a Pi Roam chat session use the whole conversation pane for rows, agent
activity, tool results and the composer instead of a centred 832px column.
Your own messages stay on the end side as WhatsApp/Telegram-style bubbles that
hug their text up to half the row's width; turn the plugin off for Pi Roam's
default reading width.

## Install

Requires Pi Roam `^1.10.0` and `git` on the machine running Pi Roam.
No npm package is published; install the pinned GitHub release (omit
`@v0.1.1` to follow `main`):

```sh
pi-roam plugin install git:github.com/sagmans/pi-roam-fullwidth@v0.1.1 --yes
```

The same source can be added on the Plugins page.

## Develop

`npm run check` needs Node 26.15.1 or newer (Pi Roam's `plugin check`). Run
`scripts/setup-hooks` once after cloning to enable the Git hooks.
`npm run test:browser` starts a test server and drives Chrome; set
`CHROMIUM_BIN` if Chrome is not at the default path.

```sh
npm install --ignore-scripts
npm run format
npm run check
npm test
npm run test:browser
```

## Contributing

Public bug reports are welcome; external contributions are not accepted. See
[CONTRIBUTING.md](CONTRIBUTING.md). Report security issues privately per
[SECURITY.md](SECURITY.md).

## License

MIT No-Claude License (MIT-NC), see [LICENSE](LICENSE).
