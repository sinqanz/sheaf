<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/banner-dark.png">
  <img src="docs/images/banner.png" alt="Sheaf" width="330">
</picture>

<h3>Your PDFs stay on your computer.</h3>

<p>
  Sheaf merges, splits, organizes, signs and converts PDFs, right on your own computer.<br>
  No uploads, no account, no internet needed. Free and open source, for Windows, macOS and Linux.
</p>

<p>
  <a href="https://github.com/sinqanz/sheaf/releases/latest"><img src="https://img.shields.io/github/v/release/sinqanz/sheaf?style=for-the-badge&label=Release&color=1F9D62&labelColor=0F2E20" alt="Latest release"></a>
  <a href="https://github.com/sinqanz/sheaf/releases"><img src="https://img.shields.io/github/downloads/sinqanz/sheaf/total?style=for-the-badge&label=Downloads&color=1F9D62&labelColor=0F2E20" alt="Downloads"></a>
  <a href="https://github.com/sinqanz/sheaf/actions/workflows/build.yml"><img src="https://img.shields.io/github/actions/workflow/status/sinqanz/sheaf/build.yml?branch=main&style=for-the-badge&label=Build&labelColor=0F2E20" alt="Build status"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/sinqanz/sheaf?style=for-the-badge&label=License&color=1F9D62&labelColor=0F2E20" alt="License"></a>
</p>

<p>
  <img src="https://img.shields.io/badge/Windows-10_+_11-1F9D62?style=flat-square&logo=windows&logoColor=white&labelColor=137A4A" alt="Windows 10 and 11">
  <img src="https://img.shields.io/badge/macOS-10.15+-1F9D62?style=flat-square&logo=apple&logoColor=white&labelColor=137A4A" alt="macOS 10.15 or later">
  <img src="https://img.shields.io/badge/Linux-AppImage_·_deb_·_rpm-1F9D62?style=flat-square&logo=linux&logoColor=white&labelColor=137A4A" alt="Linux">
  <img src="https://img.shields.io/badge/Tauri-2-1F9D62?style=flat-square&logo=tauri&logoColor=white&labelColor=137A4A" alt="Tauri 2">
  <img src="https://img.shields.io/badge/Rust-stable-1F9D62?style=flat-square&logo=rust&logoColor=white&labelColor=137A4A" alt="Rust">
</p>

<p>
  <a href="#download"><b>Download</b></a>
  &nbsp;·&nbsp;
  <a href="#tools"><b>Tools</b></a>
  &nbsp;·&nbsp;
  <a href="#privacy"><b>Privacy</b></a>
  &nbsp;·&nbsp;
  <a href="#is-it-safe-to-install"><b>Is it safe?</b></a>
  &nbsp;·&nbsp;
  <a href="#building-from-source"><b>Build from source</b></a>
</p>

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/screenshot-dark.png">
  <img src="docs/images/screenshot-light.png" alt="Sheaf's Organize Pages tool: a sidebar with seven tools and a grid of twelve page thumbnails, with Select All, rotate, delete, Undo and Save PDF along the bottom" width="880">
</picture>

</div>

<br>

## Download

<table>
  <tr>
    <td><b>Windows</b><br><sub>10 and 11</sub></td>
    <td>
      <a href="https://github.com/sinqanz/sheaf/releases/latest/download/Sheaf-Windows-Setup.exe"><img src="https://img.shields.io/badge/Installer-.exe-1F9D62?style=for-the-badge&logo=windows&logoColor=white&labelColor=0F2E20" alt="Download Sheaf for Windows (installer)"></a>
      <a href="https://github.com/sinqanz/sheaf/releases/latest/download/Sheaf-Windows.msi"><img src="https://img.shields.io/badge/Installer-.msi-1F9D62?style=for-the-badge&logo=windows&logoColor=white&labelColor=0F2E20" alt="Download Sheaf for Windows (MSI)"></a>
    </td>
  </tr>
  <tr>
    <td><b>macOS</b><br><sub>Intel and Apple silicon</sub></td>
    <td>
      <a href="https://github.com/sinqanz/sheaf/releases/latest/download/Sheaf-macOS.dmg"><img src="https://img.shields.io/badge/Disk_image-.dmg-1F9D62?style=for-the-badge&logo=apple&logoColor=white&labelColor=0F2E20" alt="Download Sheaf for macOS"></a>
      <br><code>brew install --cask sinqanz/tap/sheaf</code>
    </td>
  </tr>
  <tr>
    <td><b>Linux</b><br><sub>x86-64</sub></td>
    <td>
      <a href="https://github.com/sinqanz/sheaf/releases/latest/download/Sheaf-Linux.AppImage"><img src="https://img.shields.io/badge/AppImage-1F9D62?style=for-the-badge&logo=linux&logoColor=white&labelColor=0F2E20" alt="Download Sheaf as an AppImage"></a>
      <a href="https://github.com/sinqanz/sheaf/releases/latest/download/Sheaf-Linux.deb"><img src="https://img.shields.io/badge/Debian_·_Ubuntu-.deb-1F9D62?style=for-the-badge&logo=debian&logoColor=white&labelColor=0F2E20" alt="Download Sheaf as a .deb package"></a>
      <a href="https://github.com/sinqanz/sheaf/releases/latest/download/Sheaf-Linux.rpm"><img src="https://img.shields.io/badge/Fedora-.rpm-1F9D62?style=for-the-badge&logo=fedora&logoColor=white&labelColor=0F2E20" alt="Download Sheaf as an .rpm package"></a>
    </td>
  </tr>
</table>

<details>
<summary><b>Opening Sheaf the first time</b></summary>

<br>

Sheaf isn’t signed with a paid certificate yet, so your system asks once whether you trust it.

- **Windows:** if SmartScreen says “Windows protected your PC”, click **More info**, then **Run anyway**.
- **macOS:** open the disk image and drag Sheaf into **Applications**. Open it once and close the warning, then go to **System Settings › Privacy & Security** and click **Open Anyway**.
- **Linux:** make the AppImage executable (`chmod +x Sheaf-Linux.AppImage`) and run it, or install the `.deb` or `.rpm` with your package manager.

</details>

## Tools

| | Tool | What it does |
|---|---|---|
| <img src="docs/images/tools/merge.png" width="32" alt=""> | **Merge PDFs** | Combine several PDFs into one. Drag them into the order you want. |
| <img src="docs/images/tools/split.png" width="32" alt=""> | **Split PDF** | Save every page on its own, or split by ranges like `1-3, 4, 5-8`. |
| <img src="docs/images/tools/organize.png" width="32" alt=""> | **Organize Pages** | Reorder, rotate, delete or extract pages, with Undo. |
| <img src="docs/images/tools/sign.png" width="32" alt=""> | **Sign PDF** | Draw, type or load your signature and place it on any page. Add the date or other text. |
| <img src="docs/images/tools/images-to-pdf.png" width="32" alt=""> | **Images to PDF** | Photos and scans (JPG, PNG, HEIC, WebP…) to one PDF, upright even if taken on their side. |
| <img src="docs/images/tools/pdf-to-images.png" width="32" alt=""> | **PDF to Images** | Every page, or the ones you pick, as PNG or JPG. |
| <img src="docs/images/tools/page-numbers.png" width="32" alt=""> | **Page Numbers** | Six positions, four styles, any start number, with or without the cover page. |

Drop files anywhere in the window and they open in the right tool. Double-clicking a PDF, or choosing Sheaf under **Open With**, works too.

<table>
  <tr>
    <td width="33%"><img src="docs/images/all-tools.png" alt="The start page with all seven tools as large cards"></td>
    <td width="33%"><img src="docs/images/merge.png" alt="Merge PDFs with four files in a row, numbered 1 to 4"></td>
    <td width="33%"><img src="docs/images/page-numbers.png" alt="Page Numbers with a page preview and options for position, format, size and start number"></td>
  </tr>
</table>

## Privacy

Many PDF tools on the web want you to upload your contracts, IDs and bank statements to their servers. Sheaf works the other way round:

- **Nothing leaves your computer.** Every PDF is read, changed and saved right there. Sheaf makes no network requests at all.
- **No account, no ads, no watermark, no page limit.**
- **Works offline.** Turn off Wi-Fi and everything still works.
- **Your signature isn’t stored.** It stays in Sheaf only until you close it.

## Is it safe to install?

Instead of a paid certificate, you get something you can check yourself:

- **The code is public.** Everything Sheaf does is in this repository.
- **Every installer is built by GitHub**, by [GitHub Actions](.github/workflows/release.yml) straight from this code, not on someone’s computer.
- **Every download can be verified.** Releases come with a `SHA256SUMS.txt` file and a GitHub build attestation that proves the file came from this repository:

  ```sh
  gh attestation verify Sheaf-Windows-Setup.exe --repo sinqanz/sheaf
  ```

- **It’s tested on all three systems.** For every change, GitHub builds Sheaf on Windows, macOS and Linux and runs its self-test in the real app: saving and reading files, drawing pages, merging, splitting, numbering and converting.

## Building from source

Sheaf is a [Tauri 2](https://tauri.app) app: a small Rust program that opens a window, with the tools written in plain HTML, CSS and JavaScript in [`ui/`](ui). There’s no build step for the interface and no Node.js needed to run it.

You need [Rust](https://rustup.rs) and, on Linux, the WebKit libraries (`sudo apt install libwebkit2gtk-4.1-dev libxdo-dev libssl-dev librsvg2-dev`). Then:

```sh
cd src-tauri
cargo run
```

To build the installers, use the Tauri command-line tool:

```sh
npx @tauri-apps/cli@2 build
```

Run the self-test, which opens Sheaf, works through every tool and closes it again:

```sh
cargo build --manifest-path src-tauri/Cargo.toml
python3 tools/selftest.py src-tauri/target/debug/sheaf
```

<details>
<summary><b>Command-line options</b></summary>

| Option | What it does |
|---|---|
| `sheaf file.pdf …` | Opens the files in the best tool, like dropping them on the window |
| `sheaf --tool merge a.pdf b.pdf` | Opens a given tool: `merge`, `split`, `organize`, `sign`, `images-to-pdf`, `pdf-to-images` or `page-numbers` |
| `sheaf --theme dark` | Shows Sheaf `light` or `dark`, whatever the system is set to |
| `sheaf --self-test <folder>` | Runs the self-test, writes `selftest.json` to the folder and quits |

</details>

## Contributing

Found a bug or missing a tool? [Open an issue](https://github.com/sinqanz/sheaf/issues/new/choose). Pull requests are welcome; please run the self-test before sending one.

## License

Sheaf is free and open source under the [Apache License 2.0](LICENSE).

It’s built on [pdf-lib](https://github.com/Hopding/pdf-lib) by Andrew Dillon (MIT) for changing PDFs, [PDF.js](https://github.com/mozilla/pdf.js) by Mozilla (Apache 2.0) for drawing them, and [Tauri](https://tauri.app) (MIT or Apache 2.0) for the window. Their licenses are in [`ui/vendor`](ui/vendor).
