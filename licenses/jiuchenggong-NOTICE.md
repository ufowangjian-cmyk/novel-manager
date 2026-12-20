# Third-Party Licenses & Provenance Notice / 第三方版权与溯源声明

**Jiuchenggong Ouyang Kai (九成宫欧楷)** is an open-source derivative typeface family constructed from the following upstream open-source and public-domain sources. Every component's provenance and license terms are preserved below:

## 1. MakeMeAHanzi (`graphics.txt` & `dictionary.txt`)
- **Upstream**: https://github.com/skishore/makemeahanzi
- **Usage**:
  - `graphics.txt` (9,574 Hanzi stroke vector outlines & medians) serves as the structural base for our 12-class Ouyang Xun calligraphic sculpting engine. Originally derived from Arphic Technology's `AR PL UKai` / `AR PL UMing`.
  - `dictionary.txt` (IDS decompositions) is used strictly at build time for structural radical classification and is not bundled inside the compiled `.ttf`/`.woff2` binaries.
- **License**:
  - `graphics.txt` derivatives: **Arphic Public License (1999)** — see [`licenses/ARPHICPL.txt`](licenses/ARPHICPL.txt).
  - `dictionary.txt` (build-time metadata): **GNU LGPL v3**.

## 2. Noto Serif CJK
- **Upstream**: https://github.com/notofonts/noto-cjk
- **Usage**: Provides 2,450 extended rare/modern Hanzi (warped and optical-frame-normalized to Ouyang Xun proportions), modern CJK punctuation, and base Latin/numeral outlines (brush-resculpted).
- **License**: **SIL Open Font License 1.1 (OFL-1.1)** — see [`licenses/OFL-1.1.txt`](licenses/OFL-1.1.txt).

## 3. National Palace Museum Song Rubbing of *Jiuchenggong Liquanming*
- **Source**: 《唐歐陽詢九成宮醴泉銘宋拓本》(National Palace Museum, via Wikimedia Commons: `NPM-贈拓000368`).
- **Usage**: Empirical stroke DNA statistics (1,097 characters analyzed for brush-tip archetypes) plus audited spotless stele original glyphs and 6 hole-free left radicals.
- **License**: **Public Domain** (Tang Dynasty 632 CE stele / Song Dynasty rubbing).

## 4. Build Pipeline, Verification Scripts & Web Demo
- **Scope**: All Python scripts in `scripts/`, CSS in `css/`, and HTML in `demo/`.
- **License**: **MIT License** — see [`licenses/MIT.txt`](licenses/MIT.txt).
