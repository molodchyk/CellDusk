# CellDusk

**Dark mode for Excel on the web.** Turn down the brightness of a white worksheet. Hold a button to check a chart, a warning color or a highlight in the original, then release to get your dark view back.

[Get the release](https://github.com/molodchyk/CellDusk/releases/latest) · [Open a sample in Excel Online](https://view.officeapps.live.com/op/view.aspx?src=https%3A%2F%2Fraw.githubusercontent.com%2Fmolodchyk%2FCellDusk%2Fmain%2Fexample%2FProjects.xlsx) · [Privacy](PRIVACY.md) · [Report an issue](https://github.com/molodchyk/CellDusk/issues)

![CellDusk controls next to a fictional weekly schedule](docs/preview.png)

## Try it

1. Install CellDusk in desktop Chrome. Pin it from the extensions menu if you want the eye button close at hand.
2. Open or reload a workbook in Excel on the web. The [example workbook](example/Projects.xlsx) contains fictional projects, totals, status fills and data bars. Its online view uses Microsoft’s public Office viewer and the public copy on GitHub.
3. Pick **Dark** and a theme. Check a status color by holding **Hold to see original** with your pointer, Space or Enter. Only the current tab changes during this check.
4. Choose **Ribbon only** for color-sensitive work. The worksheet keeps its original colors while the toolbar stays dark. Choose **Original** to switch off the filter.

You can also download **CellDusk.html** from [Releases](https://github.com/molodchyk/CellDusk/releases/latest) and open it locally without an installation. It contains the same controls and color calculation on a read-only sample. Its settings are separate from the extension.

## Controls

| Option | Effect |
| --- | --- |
| Graphite, Navy, Pine, Black | Sets the dark palette. Picking a palette in Original brings back the last dark view. |
| Follow system | Uses your choice when the system is dark and shows original colors when it is light. Selecting a different mode changes back to manual control. |
| Hold to see original | Temporarily restores the active tab. Release, leave the popup or close it to restore your saved choice. |
| Reset | Returns to Graphite, Dark and manual control. |

Optional shortcuts for toggling and cycling modes are available in Chrome under **Extensions › Keyboard shortcuts**. Neither command has a default key binding.

Choices apply to supported workbooks in this Chrome profile. The extension saves them automatically to `chrome.storage.local` under `view.v1`. A worker orders changes from different windows, retries interrupted writes and checks the result before confirming. Reopen the popup to see saved choices. Use **Retry** if a write fails. The offline preview uses its own local IndexedDB database named `CellDusk offline preview`. Removing the extension or clearing that preview’s browser data removes the respective settings. There is no account, subscription or cloud sync.

## What changes on screen

The extension detects Excel’s renderer, including when it sits inside another site’s frame, and uses a screen-only SVG color matrix. It leaves the workbook, the print view and other people’s displays alone. The numbered cells in the popup are an example, never a copy of your sheet. The [manifest](manifest.json) limits injection to selected HTTPS Office Apps paths and frames. No access to all websites or to the history database is requested.

**Dark changes the appearance of fills, pictures and charts.** Use Ribbon only or Original for color decisions. A view without a ribbon can show little or no change in Ribbon only. System forced colors take priority. For a useful comparison, exclude Excel from other dark-mode extensions. A screenshot or shared screen will show the colors displayed on your own screen.

This is for desktop Chrome and Excel on the web. Desktop Office, Google Sheets, downloaded files opened directly and self-hosted Office servers are outside its scope. The extension has been exercised on Microsoft’s public viewer and embedded viewer. Different signed-in, managed or regional deployments may have a different layout or site-access policy. If the sheet stays bright, reload it, confirm site access and check the system setting.

The interface is available in English, German, Spanish, French, Brazilian Portuguese, Ukrainian, Vietnamese, Japanese and Simplified Chinese.

## Install from source

Use Node.js 22.15 or later and npm. From the repository root run

```sh
npm ci --ignore-scripts
npm run package
```

Open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked** and select `build/chrome`. A release ZIP can instead be extracted to a permanent folder and loaded the same way. Keep that folder in place. The build compares every ZIP entry with the unpacked file, saves SHA-256 values in `build/checks/package.json` and creates the separate offline preview in `dist`.

See the [verification guide](docs/testing.md) for toolbar, restart, color, accessibility and live checks. For an issue, share the affected view and browser version. Leave out workbook links, screenshots with real values and account details. [Issue tracker](https://github.com/molodchyk/CellDusk/issues)

## License

[GNU GPL version 3 only](LICENSE). The release includes the Inter font and Lucide icon licenses in THIRD_PARTY.txt. The project icon was created for CellDusk with generative image tools. CellDusk is independent of Microsoft. Excel is a Microsoft trademark.
