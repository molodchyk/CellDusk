# CellDusk privacy policy

Effective 29 December 2026 · Version 1.0.0 · [Oleksandr Molodchyk](https://molodchyk.com/#contact)

CellDusk changes the appearance of Excel on the web. **Workbook values stay in Excel.** I receive no workbook, filename, worksheet contents, formula, screenshot, browsing history or usage report from the extension. There are no analytics services, ads, account system, remote code or tracking identifiers in CellDusk.

## During use

- **Excel pages.** Chrome loads the bundled script on the limited HTTPS Office Apps hosts and paths listed in the [manifest](manifest.json). The script checks the hostname, document type and the presence of Excel interface elements. It watches for the worksheet while it loads, then stops that observer. It places a display filter in the workbook frame. The browser renders the result. The script does not read cell values, extract canvas pixels, inspect formulas, log page text or change the file.
- **Controls.** The popup uses the current tab identifier to address a temporary comparison in that tab. It receives a ready signal from the workbook frame and reacts to controls, optional shortcuts, the system color scheme and forced colors. Key and pointer handling is confined to the popup and the optional Chrome commands. CellDusk keeps no log of these events, site addresses or tabs. It does not request the tabs, history, clipboard, cookies or downloads permissions.
- **Settings.** Chrome’s local extension storage contains only the mode, theme, system preference, last dark mode and a revision number for saving. These choices apply across supported workbooks in the current browser profile. CellDusk does not send them to a server or sync them. Reset restores the defaults. Uninstalling removes this extension storage. The separate, optional HTML preview stores only its own choices in the browser’s local IndexedDB database. Clear that file’s site data to remove them.

## Optional links and removal feedback

The help links open this public repository, policy or issue tracker on GitHub when selected. The optional online sample opens a public workbook using Microsoft’s viewer. Those services and the website hosting provider may receive ordinary web request information such as IP addresses and browser headers. Avoid sharing actual spreadsheet data in public issues or feedback.

When CellDusk is removed, Chrome opens an optional page at [molodchyk.com](https://molodchyk.com/extensions/uninstall/#product=celldusk&source=chrome&version=1.0.0&lang=en). The fragment after the # carries the product code, browser family, extension version and interface language. The page reads those fields to show the matching form. They are outside the initial HTTP request. Close the page to skip feedback. No answer is sent automatically.

If you choose to submit, [Formspree](https://formspree.io/legal/privacy-policy/) processes your selected reason, any comments or feature requests, any reply email you give and the product fields above to deliver feedback to me. Hosting, form and mail services may process associated request and delivery metadata. I use responses to understand problems, improve CellDusk and reply when requested. Please leave out private workbooks, links, passwords and other sensitive information. For questions or to request deletion of feedback, [contact me](https://molodchyk.com/#contact).

## Limited use

CellDusk’s use of information received from Google and Chrome APIs follows the [Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq), including the [Limited Use requirements](https://developer.chrome.com/docs/webstore/program-policies/limited-use). Information is used only for the appearance controls and related feedback described here. It is never sold, transferred for unrelated purposes or used for advertising, credit scoring or lending. Changes to this policy will appear here with an updated effective date.
