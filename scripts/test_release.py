"""Regression tests for the files actually shipped in the skill archives."""
import runpy
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / 'skills'
SCRIPT = ROOT / 'apply-hacker-design/scripts/standalone.py'
SOURCE = '<!doctype html><link rel="stylesheet" href="fonts.css"><link rel="stylesheet" href="tokens.css">'


class ReleaseTests(unittest.TestCase):
    def test_compact_requires_a_destination(self):
        with tempfile.TemporaryDirectory() as root:
            cmd = [sys.executable, str(ROOT.parent / "scripts/check.py"), "--compact"]
            result = subprocess.run(cmd,cwd=root,capture_output=True)
            self.assertNotEqual(result.returncode,0)
            self.assertIn(b"Usage:",result.stderr)
            self.assertEqual(list(Path(root).iterdir()),[])

    def test_compact_is_for_fixed_slides_only(self):
        bundle = runpy.run_path(str(SCRIPT))['bundle']
        for name in ('report','design','market','draft.html'):
            with self.assertRaisesRegex(ValueError, 'fixed slides'):
                bundle(name,compact=True)

    def test_compact_glyphs_and_notices(self):
        import base64
        import io
        import re
        try:
            import brotli
            from fontTools.ttLib import TTFont
        except ImportError:
            self.skipTest("optional fonttools[woff] dependencies")
        source = runpy.run_path(str(SCRIPT))
        full = source['bundle']('slides')
        small = source['bundle']('slides',compact=True)
        self.assertLess(len(small), len(full))
        self.assertEqual(source['bundle']('slides'),full)
        for name in source['NOTICES']:
            self.assertIn((source['ASSETS']/'fonts'/name).read_bytes(),small)
        blobs = re.compile(rb'data:font/woff2;base64,([a-zA-Z0-9+/=]+)')
        self.assertEqual(blobs.sub(b'',full),blobs.sub(b'',small))
        expected = set(map(ord,'배송비주문감소베이지실버잉크발표자노트전체화면이전다음0123456789,−×'))
        covered = set()
        for index, blob in enumerate(blobs.findall(small)):
            font = TTFont(io.BytesIO(base64.b64decode(blob)))
            self.assertEqual(font['name'].getDebugName(1),'WorkshopSample'+str(index))
            covered.update(font.getBestCmap())
        self.assertFalse(expected-covered, list(map(chr,expected-covered)))

    def test_R1_custom_build_and_no_overwrite(self):
        with tempfile.TemporaryDirectory() as folder:
            draft = Path(folder) / '새 보고서.html'
            draft.write_text(SOURCE + '<a href="https://example.org/">근거</a>', encoding='utf-8')
            out = draft.with_name('result.html')
            cmd = [sys.executable, str(SCRIPT), str(draft), str(out)]
            subprocess.run(cmd, check=True)
            self.assertEqual(out.read_bytes().count(b'data:font/woff2;base64,'), 3)
            self.assertIn('근거', out.read_text(encoding='utf-8'))
            out.write_bytes(b'keep')
            self.assertNotEqual(subprocess.run(cmd, capture_output=True).returncode, 0)
            self.assertEqual(out.read_bytes(), b'keep')

    def test_R1_external_dependencies(self):
        check = runpy.run_path(str(SCRIPT))['check_offline']
        check('<img src="data:image/png;base64,eA=="><svg><use href="#local"/></svg>')
        for bad in ['<IMG SRC=https://example.org/a>', '<script src="./lib.js"></script>',
                    '<style>@import "remote.css";</style>', '<img srcset="image.jpg 2x">',
                    '<video poster="poster.jpg">', '<svg><image xlink:href="//example.org/"/></svg>',
                    '<div style="background:url(https://example.org/)">', '<iframe src="page.html">']:
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                check(bad)

    def test_R2_originals(self):
        m = runpy.run_path(str(SCRIPT))
        for name in ('slides','report','design','market'):
            self.assertIn(b'SIL OPEN FONT LICENSE', m['bundle'](name).upper())

    def test_R3_ambient_opt_in(self):
        bundle = runpy.run_path(str(SCRIPT))['bundle']
        self.assertEqual(bundle('slides').count(b'data:image/webp;base64,'), 20)
        self.assertNotIn(b'data:image/webp;base64,', bundle('report'))

    def test_palette_is_shared_by_offline_examples(self):
        bundle = runpy.run_path(str(SCRIPT))['bundle']
        for name in ("slides", "report", "design", "market"):
            with self.subTest(name=name):
                page = bundle(name).decode()
                self.assertIn('data-theme="light" data-palette="paper"', page)
                self.assertIn('data-palette="silver"', page)
                self.assertIn('new Event("palettechange")', page)
                self.assertNotIn('src="palette.js"', page)

    def test_R5_customer_csv(self):
        with tempfile.TemporaryDirectory() as folder:
            csv = Path(folder) / '공급처.csv'
            csv.write_text('group,q0,v0,q1,v1\n동,1000,12000,550,7700\n서,1000,8000,1650,13200\n',
                           encoding='utf-8-sig')
            cmd = [sys.executable, str(ROOT / 'write-one-page-report/scripts/bridge.py'), str(csv)]
            result = subprocess.run(cmd, capture_output=True, text=True, check=True)
            self.assertEqual([line.split()[-1] for line in result.stdout.splitlines()],
                             ['(2000)', '(-2200)', '(1100)', '(900)'])
            csv.write_text('group,q0,v0,q1,v1\n동,1000,12000,,7700\n', encoding='utf-8')
            self.assertNotEqual(subprocess.run(cmd, capture_output=True).returncode, 0)

    def test_R5_mix_and_price(self):
        bridge = runpy.run_path(str(ROOT/'write-one-page-report/scripts/bridge.py'))['bridge']
        rows = [('A', 40, 120, 25, 100), ('B', 60, 60, 25, 50)]
        self.assertEqual(bridge(rows), (-90, 10, 50))
        self.assertEqual(bridge([('X', 4, 20, 4, 20)]), (0, 0, 0))
        for bad in [[],rows*2,[('A',0,0,3,4)],[('A',1,1,-1,1)],[('A',1,-2,1,2)]]:
            with self.assertRaises(ValueError):
                bridge(bad)


if __name__ == '__main__':
    unittest.main()
