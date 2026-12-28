"""Synthetic mutations only, always in a temporary copy."""
from pathlib import Path
from tempfile import TemporaryDirectory
from shutil import copytree
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'scripts'))
from e8_verify import ROOT, verify


class Candidate(unittest.TestCase):
    def test_rejections(self):
        self.assertEqual(len(verify(ROOT/'dist')), 249)
        for name, action in [('asset-manifest.json', 'append'), ('_headers', 'delete'),
                             ('index.html', 'append'), ('_worker.js', 'append'),
                             ('link', 'link'), ('dist-link', 'root')]:
            with self.subTest(name=name), TemporaryDirectory() as tmp:
                folder = copytree(ROOT/'dist', Path(tmp)/'copy')
                path = folder/name
                if action == 'append':
                    with path.open('ab') as stream:
                        stream.write(b'x')
                elif action == 'delete':
                    path.unlink()
                elif action == 'link':
                    path.symlink_to('index.html')
                else:
                    link = Path(tmp)/name
                    link.symlink_to(folder)
                    folder = link
                with self.assertRaises(ValueError):
                    verify(folder)


if __name__ == '__main__':
    unittest.main()
