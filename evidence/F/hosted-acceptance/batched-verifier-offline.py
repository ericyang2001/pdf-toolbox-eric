"""No network; reused fixed candidate fixtures, test fail-closed bounded batches."""
import contextlib
from io import StringIO
import unittest
from f_release_verifier_offline import FILES,responder,COUNT,sequence
from f6_batched_verify import run

class Tests(unittest.TestCase):
    def test_success_fallback(self):
        for fault in [None,"fallback"]:
            with self.subTest(fault=fault),contextlib.redirect_stdout(StringIO()):
                get,calls=responder(fault)
                run(FILES,get)
                self.assertEqual(len(calls),COUNT)
                self.assertEqual(len(set(calls)),COUNT)
                self.assertEqual(calls[0],"/asset-manifest.json")
                self.assertEqual(calls[-1],"/_headers")
    def test_manifest_stop(self):
        with contextlib.redirect_stdout(StringIO()):
            get,calls=responder("manifest")
            with self.assertRaises(ValueError):run(FILES,get)
            self.assertEqual(calls,["/asset-manifest.json"])
    def test_failed_batch_stops(self):
        for fault in ["asset","missing-policy","duplicate-policy","mime","redirect"]:
            with self.subTest(fault=fault),contextlib.redirect_stdout(StringIO()):
                get,calls=responder(fault)
                with self.assertRaises(ValueError):run(FILES,get)
                paths=[p for p,_ in sequence(FILES)]
                fault_path=next(p for p in paths if p.endswith(".mjs")) if fault=="mime" else "/"
                fail_at=paths.index(fault_path)
                expected_end=min(len(paths),1+4*((fail_at-1)//4+1))
                self.assertEqual(len(calls),expected_end)
                self.assertEqual(set(calls),set(paths[:expected_end]))
                self.assertEqual(len(calls),len(set(calls)))
    def test_headers_leak(self):
        with contextlib.redirect_stdout(StringIO()):
            get,calls=responder("raw-headers")
            with self.assertRaises(ValueError):run(FILES,get)
            self.assertEqual(len(calls),COUNT)
            self.assertEqual(calls[-1],"/_headers")

if __name__=="__main__":unittest.main(verbosity=2)
