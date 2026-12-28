"""Synthetic HTTP response fixtures. No network access, credentials or uploads."""
import contextlib
from email.message import Message
import io
from pathlib import Path
import sys
import unittest
from unittest.mock import patch
from urllib.parse import unquote

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from e7_verify import ROOT, verify
from e7_live_verify import expected_headers, run, http_get, NoRedirect, USER_AGENT, validated_prefix, asset_sequence

FILES = verify(ROOT / "dist")
POLICIES = expected_headers(FILES)


def responder(fault=None):
    calls = []
    def get(path, limit):
        calls.append(path)
        name = "index.html" if path == "/" else unquote(path.lstrip("/"))
        headers = Message()
        for k, v in POLICIES.items():
            if not (fault == "missing-header" and path == "/" and k == "Referrer-Policy"):
                headers[k] = v
        if fault == "duplicate-header" and path == "/":
            headers["Content-Security-Policy"] = POLICIES["Content-Security-Policy"]
        content_type = {
            ".json": "application/json", ".html": "text/html",
            ".js": "application/javascript", ".mjs": "text/javascript",
            ".wasm": "application/wasm", ".css": "text/css", ".svg": "image/svg+xml",
        }.get(Path(name).suffix, "application/octet-stream")
        if fault == "bad-mime" and name.endswith(".mjs"):
            content_type = "text/html"
        headers["Content-Type"] = content_type
        if name == "_headers":
            if fault == "headers-leak":
                return 200, headers, FILES["_headers"]
            if fault == "fallback":
                return 200, headers, FILES["index.html"]
            return 404, headers, b"not found"
        if fault == "redirect" and path == "/":
            return 302, headers, b""
        if fault == "missing-asset" and path == "/":
            return 404, headers, b""
        data = FILES[name]
        if (fault == "asset-tamper" and path == "/") or (fault == "manifest-tamper" and name == "asset-manifest.json"):
            data = b"x" + data[1:]
        assert len(data) <= limit
        return 200, headers, data
    return get, calls


class TestLiveVerifier(unittest.TestCase):
    def test_valid_404(self):
        get, calls = responder()
        with contextlib.redirect_stdout(io.StringIO()):
            run(FILES, get)
        self.assertEqual(len(calls), 249)
        self.assertEqual(calls[0], "/asset-manifest.json")
        self.assertEqual(calls[-1], "/_headers")
        self.assertEqual(len(set(calls)), 249)

    def test_valid_fallback(self):
        with contextlib.redirect_stdout(io.StringIO()):
            run(FILES, responder("fallback")[0])

    def test_explicit_resume(self):
        from e7_verify import digest
        path, data = asset_sequence(FILES)[0]
        row = f'PASS {path} {len(data)} {digest(data)} {{"status": 200}}'
        self.assertEqual(validated_prefix(FILES, row), 1)
        for bad in (row.replace(path, "/wrong"), row.replace(digest(data), "0"*64), row+"\n"+row):
            with self.assertRaises(ValueError):
                validated_prefix(FILES, bad)
        get, calls = responder()
        with contextlib.redirect_stdout(io.StringIO()):
            run(FILES, get, row)
        self.assertEqual(len(calls), 249)
        self.assertEqual(calls[0], "/asset-manifest.json")
        self.assertEqual(len(set(calls)), 249)

    def test_failures_stop(self):
        for fault in ("manifest-tamper", "asset-tamper", "missing-header",
                      "duplicate-header", "bad-mime", "redirect", "missing-asset",
                      "headers-leak"):
            with self.subTest(fault=fault), contextlib.redirect_stdout(io.StringIO()):
                get, calls = responder(fault)
                with self.assertRaises(ValueError):
                    run(FILES, get)
                self.assertEqual(len(calls), len(set(calls)))
                if fault == "manifest-tamper":
                    self.assertEqual(calls, ["/asset-manifest.json"])


class TransportTests(unittest.TestCase):
    def test_invalid_path_denied_before_transport(self):
        with patch("e7_live_verify.build_opener") as opener:
            for path in ("@example.com/", "//example.com/", "/?query=1", "/#fragment"):
                with self.subTest(path=path), self.assertRaises(ValueError):
                    http_get(path, 30)
            opener.assert_not_called()

    def test_redirect_handler_declines(self):
        self.assertIsNone(NoRedirect().redirect_request(None, None, 302, "", {}, "https://example.com"))

    def test_bounded_get(self):
        class FakeResponse:
            def __init__(self, status=200, body=b"ok", url="https://pdf-toolbox-eric-test.pages.dev/"):
                self.status, self.body, self.url = status, body, url
                self.headers = Message()
            def geturl(self):
                return self.url
            def __enter__(self):
                return self
            def __exit__(self, *args):
                return False
            def read(self, limit):
                self.limit = limit
                return self.body[:limit]
        good = FakeResponse()
        with patch("e7_live_verify.build_opener") as factory:
            opener = factory.return_value
            opener.open.return_value = good
            status, headers, body = http_get("/", 2)
            self.assertEqual((status, body, good.limit), (200, b"ok", 3))
            request = opener.open.call_args.args[0]
            self.assertEqual(request.full_url, good.url)
            self.assertEqual(request.get_method(), "GET")
            self.assertEqual(request.get_header("User-agent"), USER_AGENT)
            self.assertIsNone(request.get_header("Authorization"))
            self.assertIsNone(request.get_header("Cookie"))
            opener.open.assert_called_once()
        def header_response(name, value):
            result = FakeResponse()
            result.headers[name] = value
            return result
        cases = [
            FakeResponse(status=403),
            FakeResponse(status=302),
            FakeResponse(body=b"long"),
            FakeResponse(url="https://example.com/"),
            header_response("Content-Encoding", "gzip"),
            header_response("Content-Length", "999"),
            header_response("Content-Length", "not-a-number"),
        ]
        duplicate = header_response("Content-Length", "2")
        duplicate.headers["Content-Length"] = "2"
        cases.append(duplicate)
        for fake in cases:
            with self.subTest(response=fake), patch("e7_live_verify.build_opener") as factory:
                opener = factory.return_value
                opener.open.return_value = fake
                with self.assertRaises(ValueError):
                    http_get("/", 2)
                opener.open.assert_called_once()


if __name__ == "__main__":
    unittest.main(verbosity=2)
