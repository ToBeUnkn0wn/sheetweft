# SheetWeft

**[Use SheetWeft in your browser](https://sheetweft.pages.dev/)** · [Front examples](sheetweft/public/examples/fronts.pdf) · [Back examples](sheetweft/public/examples/backs.pdf)

Arrange PDF pages and images into printable sheets of business cards, inserts, labels and small prints. Match each front with its back, save printer corrections and export cut marks in a PDF. Browser processing runs on your device. You can also automate repeat jobs from the terminal.

![SheetWeft print editor with ten cards on US Letter](sheetweft/public/preview.jpg)

## A first print run

1. Choose artwork. Use one design per PDF page or one image per file. If you have one PDF with alternating front and back pages, select that option. Otherwise add one shared back or a back page for each front.
2. In Layout, choose paper and finished size. You can use inches or millimetres. Margin is measured from paper edges to the artwork. Gap is additional space between bleed areas. Fit preserves the full design. Fill makes a centered crop. For full bleed, include enough artwork on every edge.
3. In Alignment, match the printer’s long-edge or short-edge flip. For a test sheet, download the calibration PDF and print it at actual size with duplex enabled. View from the back with light behind the page. A dot that is 2 mm right and 1 mm down needs X = −2 mm and Y = −1 mm. Feed skew is a separate issue.
4. Turn on guides to check IDs and trim. Download and print at 100%, one PDF page per side. Try one physical sheet first. For manual duplex, export fronts and backs separately, with an option to reverse the sheet order of the backs. Always verify which way your printer feeds.
5. Save a named layout in Presets. Browser storage and JSON presets contain settings only. When changing computers, export the preset and bring your original artwork.

## CLI

Install Node 24 or later and run `npm ci`. The CLI uses the same layout and PDF code as the browser. Flags that take lengths use millimetres. The paper preset `press` means 12 × 18 inches.

```sh
node sheetweft/cli.mjs --front sheetweft/public/examples/fronts.pdf --back sheetweft/public/examples/backs.pdf --copies 2 --out example.pdf --map positions.csv
node sheetweft/cli.mjs --calibration --paper a4 --flip short --out measure.pdf
node sheetweft/cli.mjs --front paired.pdf --alternating --paper press --card us --gap 3.2 --order stack --out run.pdf
node sheetweft/cli.mjs --front a.png --front b.png --back logo.png --config sheetweft-settings.json --out cards.pdf
node sheetweft/cli.mjs --help
```

Choose a new output path for each run. For phone photos with EXIF rotation, use the web app or rotate the stored image before using the CLI.

- `cycle` repeats the full set. `group` keeps a design’s copies together.
- `stack` puts consecutive designs at the same position on consecutive sheets. Stack the sheets in order, cut and gather piles from top left to bottom right.
- The CSV uses 1-based file, page and slot numbers. The first source file is the first front file, followed by the remaining front files, then the back files. Coordinates in millimetres start at the upper left of each printed face. Full maps always include both faces when a back is provided.

## Why the reverse side works

For portrait stock with a long-edge flip, column c becomes columns − 1 − c. For a short-edge flip, the equivalent reflection applies to rows. Landscape reverses those two rules. The formula uses the full grid, including the final sheet’s empty cells. Text on the back remains readable. Optional corrections are applied to the back coordinates after reflection.

## Development

Run `npm test`, `npm run typecheck` and `npm run dev`. The preview runs on the loopback interface. Use `npm run build` to produce static assets in `deploy/sheetweft/public`. Run `node sheetweft/samples/examples.mjs` to regenerate the original vector examples.

The tests cover duplex geometry, single shared backs, partially filled sheets, 500 unique items, all three collation modes, custom stock, real vector PDFs, PNGs, rotated crop boxes, blank pages, calibration and UI behavior.

## Scope

Up to 1,000 designs, 20,000 cards, 1,000 sheets and 160 MB per job. Available browser memory can lower practical limits. Input formats are unlocked PDFs, JPEG and PNG. The app places source PDF content as PDF form objects and uses low-resolution thumbnails only in the editor. Flatten PDF fields and annotations first. Check color profiles, overprint and other specialist requirements with your print provider. Keep clear of unprintable margins. Printer feed and duplex registration vary.

MIT license. Third-party notices and font licenses are included.