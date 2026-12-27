import json
import os
import sys
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "router"))
import mihui_server as server


class RciTokenTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.app_dir = Path(self.temp.name)
        self.token = "test-only-RCI-token_123456789"
        self.old_version = {"release": "5.1.8"}
        self.new_version = {"release": "5.2.0"}
        self.path = self.app_dir / "rci-token"

    def test_older_firmware_does_not_generate_token(self):
        with mock.patch.object(server, "probe_rci_token", return_value=(200, self.old_version)), mock.patch.object(server, "generate_rci_token") as generate:
            result = server.ensure_rci_token(self.app_dir)
        self.assertEqual(result["state"], "not-required")
        generate.assert_not_called()
        self.assertFalse(self.path.exists())

    def test_new_firmware_generates_and_reuses_private_token(self):
        with mock.patch.object(server, "probe_rci_token", side_effect=[(401, None), (403, None), (200, self.new_version), (200, self.new_version)]), mock.patch.object(server, "generate_rci_token", return_value=self.token) as generate:
            first = server.ensure_rci_token(self.app_dir)
            second = server.ensure_rci_token(self.app_dir)
        self.assertEqual(first["state"], "active")
        self.assertEqual(second["state"], "active")
        generate.assert_called_once_with(self.app_dir)
        self.assertEqual(self.path.read_text().strip(), self.token)
        if os.name != "nt":
            self.assertEqual(self.path.stat().st_mode & 0o777, 0o600)
        self.assertNotIn(self.token, json.dumps(first))

    def test_version_52_with_public_version_endpoint_still_generates(self):
        with mock.patch.object(server, "probe_rci_token", return_value=(200, self.new_version)), mock.patch.object(server, "generate_rci_token", return_value=self.token) as generate:
            self.assertEqual(server.ensure_rci_token(self.app_dir)["state"], "active")
        generate.assert_called_once_with(self.app_dir)

    def test_network_errors_do_not_trigger_generation(self):
        with mock.patch.object(server, "probe_rci_token", side_effect=[(401, None), (0, None)]), mock.patch.object(server, "generate_rci_token") as generate:
            self.assertEqual(server.ensure_rci_token(self.app_dir)["state"], "unavailable")
        generate.assert_not_called()

    def test_unavailable_generation_is_throttled_and_manual_fallback_works(self):
        with mock.patch.object(server, "probe_rci_token", return_value=(401, None)), mock.patch.object(server, "generate_rci_token", return_value="") as generate:
            for _ in range(2):
                self.assertEqual(server.ensure_rci_token(self.app_dir)["state"], "manual-required")
        generate.assert_called_once()
        with mock.patch.object(server, "probe_rci_token", return_value=(200, self.new_version)):
            result = server.ensure_rci_token(self.app_dir, manual_token=self.token)
        self.assertEqual(result["state"], "active")
        self.assertNotIn(self.token, json.dumps(result))

    def test_failed_manual_replacement_preserves_existing_token(self):
        self.path.write_text(self.token)
        with mock.patch.object(server, "probe_rci_token", return_value=(403, None)):
            result = server.ensure_rci_token(self.app_dir, manual_token="another-test-token")
        self.assertFalse(result["ok"])
        self.assertEqual(self.path.read_text(), self.token)

    def test_native_command_parses_token_without_returning_raw_output(self):
        for output in (f"value: {self.token}", f"value:\n  {self.token}\n"):
            with mock.patch.object(server, "find_dns_tool", return_value="ndmc"), mock.patch.object(server, "run_dns_tool", return_value={"ok": True, "output": output}) as run:
                self.assertEqual(server.generate_rci_token(self.app_dir), self.token)
            run.assert_called_once_with("ndmc", ["-c", "authentication token generate MihUI"], timeout=5)

    def test_dns_retries_with_token_and_does_not_follow_redirects(self):
        self.path.write_text(self.token)
        response = mock.MagicMock()
        response.__enter__.return_value.read.return_value = b'{"server": []}'
        with mock.patch.object(server.urllib.request, "build_opener") as build:
            build.return_value.open.return_value = response
            result = server.discover_provider_dns_servers(self.app_dir)
        self.assertEqual(result["serversState"], "empty")
        request = build.return_value.open.call_args.args[0]
        self.assertEqual(request.get_header("X-ndma-tkn"), self.token)
        self.assertIsInstance(build.call_args.args[1], server.RciNoRedirect)
        self.path.unlink()
        failure = urllib.error.HTTPError("local", 401, "unauthorized", {}, None)
        def setup(app_dir, **kwargs):
            self.assertEqual(kwargs, {"required_path": "show/ip/name-server"})
            self.path.write_text(self.token)
            return {"state": "active"}
        with mock.patch.object(server, "rci_request", side_effect=[failure, {"server": []}]) as request, mock.patch.object(server, "ensure_rci_token", side_effect=setup):
            self.assertEqual(server.discover_provider_dns_servers(self.app_dir)["serversState"], "empty")
        self.assertEqual(request.call_args.args, ("show/ip/name-server", self.token))

    def test_dns_endpoint_authorization_can_trigger_generation_even_if_version_is_public(self):
        with mock.patch.object(server, "probe_rci_token", side_effect=[(401, None), (401, None), (200, {"server": []})]) as probe, mock.patch.object(server, "generate_rci_token", return_value=self.token):
            result = server.ensure_rci_token(self.app_dir, required_path="show/ip/name-server")
        self.assertEqual(result["state"], "active")
        self.assertEqual(probe.call_args.args, (self.token, "show/ip/name-server"))

    def test_xkeen_editor_mask_preserves_jsonc_and_current_token(self):
        config = self.app_dir / "xkeen.json"
        (self.app_dir / "mihui.env").write_text(f'MIHUI_XKEEN_DIR="{self.app_dir}"\n')
        original = '{\n // policy\n "xkeen": {"rci_token": "' + self.token + '", "policy": []}\n}\n'
        config.write_text(original, encoding="utf-8")
        with mock.patch.object(server, "find_xkeen_binary", return_value="xkeen"):
            public = server.get_xkeen_network_files(self.app_dir)
            self.assertNotIn(self.token, json.dumps(public))
            masked = public["files"]["xkeenConfig"]["text"]
            self.assertIn("// policy", masked)
            self.assertIn(server.XKEEN_RCI_MASK, masked)
            rotated = "another-current-token-123456789"
            config.write_text(original.replace(self.token, rotated), encoding="utf-8")
            edited = masked.replace('"policy": []', '"policy": [{"name":"test"}]')
            result = server.save_xkeen_network_files(self.app_dir, {"xkeenConfig": edited}, restart=False)
            self.assertTrue(result["ok"])
            self.assertEqual(config.read_text(encoding="utf-8"), edited.replace(server.XKEEN_RCI_MASK, rotated))
            removed = server.save_xkeen_network_files(self.app_dir, {"xkeenConfig": "{}"}, restart=False)
            self.assertFalse(removed["ok"])
            self.assertIn(rotated, config.read_text(encoding="utf-8"))
            config.write_text(original[:-3], encoding="utf-8")
            self.assertNotIn(self.token, json.dumps(server.get_xkeen_network_files(self.app_dir)))

    def test_legacy_config_without_token_can_be_repaired(self):
        config = self.app_dir / "xkeen.json"
        (self.app_dir / "mihui.env").write_text(f'MIHUI_XKEEN_DIR="{self.app_dir}"\n')
        config.write_text('{"xkeen": {', encoding="utf-8")
        with mock.patch.object(server, "find_xkeen_binary", return_value="xkeen"):
            public = server.get_xkeen_network_files(self.app_dir)
            self.assertEqual(public["files"]["xkeenConfig"]["text"], '{"xkeen": {')
            self.assertTrue(server.save_xkeen_network_files(self.app_dir, {"xkeenConfig": "{}"}, restart=False)["ok"])

    def test_xkeen_restart_response_does_not_return_token_in_diagnostics(self):
        (self.app_dir / "mihui.env").write_text(f'MIHUI_XKEEN_DIR="{self.app_dir}"\n')
        (self.app_dir / "xkeen.json").write_text(json.dumps({"xkeen": {"rci_token": self.token}}))
        diagnostic = {"ok": True, "output": f"Diagnostic: {self.token}", "health": {"detail": self.token}}
        with mock.patch.object(server, "find_xkeen_binary", return_value="xkeen"), mock.patch.object(server, "run_xkeen_restart", return_value=diagnostic):
            result = server.save_xkeen_network_files(self.app_dir, {"portProxying": "80\n"})
        self.assertTrue(result["ok"])
        self.assertNotIn(self.token, json.dumps(result))

    def test_http_api_does_not_return_tokens_or_allow_unconfirmed_post(self):
        www = self.app_dir / "www"
        www.mkdir()
        (self.app_dir / "mihui.env").write_text(f'MIHUI_XKEEN_DIR="{self.app_dir}"\n')
        (self.app_dir / "xkeen.json").write_text(json.dumps({"xkeen": {"rci_token": self.token}}))
        self.path.write_text(self.token)
        class Handler(server.MihuiHandler):
            app_dir = self.app_dir
        http = ThreadingHTTPServer(("127.0.0.1", 0), lambda *args, **kwargs: Handler(*args, directory=str(www), **kwargs))
        worker = threading.Thread(target=http.serve_forever, daemon=True)
        worker.start()
        self.addCleanup(http.server_close)
        self.addCleanup(worker.join, 5)
        self.addCleanup(http.shutdown)
        base = f"http://127.0.0.1:{http.server_port}"
        with mock.patch.object(server, "probe_rci_token", return_value=(200, self.new_version)):
            for route in ("/api/rci/status", "/api/xkeen/network-files"):
                with urllib.request.urlopen(base + route) as response:
                    self.assertNotIn(self.token, response.read().decode())
            request = urllib.request.Request(base + "/api/rci/token", data=b"{}", method="POST")
            with self.assertRaises(urllib.error.HTTPError) as failure:
                urllib.request.urlopen(request)
            self.assertEqual(failure.exception.code, 403)
            failure.exception.close()
            request = urllib.request.Request(base + "/api/rci/token", data=json.dumps({"token": self.token}).encode(), headers={"X-Mihui-Action": "rci-token"}, method="POST")
            with urllib.request.urlopen(request) as response:
                self.assertNotIn(self.token, response.read().decode())
            with self.assertRaises(urllib.error.HTTPError) as failure:
                urllib.request.urlopen(base + "/rci-token")
            self.assertEqual(failure.exception.code, 404)
            failure.exception.close()


if __name__ == "__main__":
    unittest.main()
