import json
import sys
import tempfile
import time
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "router"))
import mihui_server as server


class EgressAndUpdateTests(unittest.TestCase):
    def setUp(self):
        server.egress_cache.clear()

    def test_fallback_uses_only_mihomo_port_and_caches_recent_result(self):
        with mock.patch.object(server, "mihomo_api_request", return_value={"mixed-port": 7890}), \
                mock.patch.object(server, "request_egress_json", side_effect=[ValueError(), {
                    "ip": "203.0.113.10", "country_name": "Germany", "city_name": "Berlin", "asn": "64500"
                }]) as lookup:
            result = server.get_egress_info(Path("test"))
            self.assertEqual(result["source"], "api.ip2location.io")
            self.assertEqual(result["city"], "Berlin")
            self.assertEqual([call.args[0] for call in lookup.call_args_list], [7890, 7890])
            self.assertTrue(server.get_egress_info(Path("test"))["cached"])
            self.assertEqual(lookup.call_count, 2)

    def test_ip_only_fallback_and_no_lookup_without_proxy_port(self):
        with mock.patch.object(server, "mihomo_api_request", return_value={"mixed-port": 0, "port": 0}), \
                mock.patch.object(server, "request_egress_json") as lookup:
            self.assertFalse(server.get_egress_info(Path("no-port"))["ok"])
            lookup.assert_not_called()
        with mock.patch.object(server, "mihomo_api_request", return_value={"port": 7891}), \
                mock.patch.object(server, "request_egress_json", side_effect=[ValueError(), {}, {"ip": "203.0.113.11"}]):
            result = server.get_egress_info(Path("legacy-port"))
            self.assertEqual(result["source"], "api.ipify.org")
            self.assertNotIn("country", result)

    def test_https_connect_explicitly_targets_loopback(self):
        with mock.patch.object(server.http.client, "HTTPSConnection") as conn:
            instance = conn.return_value
            instance.getresponse.return_value.status = 200
            instance.getresponse.return_value.read.return_value = b'{"ip":"203.0.113.12"}'
            self.assertEqual(server.request_egress_json(7890, "api.ipify.org", "/")["ip"], "203.0.113.12")
            self.assertEqual(conn.call_args.args, ("127.0.0.1", 7890))
            instance.set_tunnel.assert_called_once_with("api.ipify.org", 443)
            instance.close.assert_called_once()

    def test_persisted_update_status_overrides_in_memory_idle(self):
        with tempfile.TemporaryDirectory() as directory:
            app = Path(directory)
            status = {"phase": "verify", "running": True, "ok": None, "finishedAt": int(time.time())}
            (app / "update-result.json").write_text(json.dumps(status))
            self.assertTrue(server.snapshot_update_state(app)["running"])
            status.update(phase="failed", running=False, ok=False)
            (app / "update-result.json").write_text(json.dumps(status))
            self.assertFalse(server.snapshot_update_state(app)["ok"])

    def test_provider_metadata_cache_invalidates_after_config_change(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "config.yaml"
            path.write_text("proxy-providers:\n  alpha:\n    type: http\n")
            with mock.patch.object(server, "get_config_path", return_value=path), \
                    mock.patch.object(server, "parse_proxy_provider_names", wraps=server.parse_proxy_provider_names) as parse:
                self.assertEqual(server.get_config_proxy_provider_names(Path(directory)), {"alpha"})
                self.assertEqual(server.get_config_proxy_provider_names(Path(directory)), {"alpha"})
                self.assertEqual(parse.call_count, 1)
                path.write_text("proxy-providers:\n  beta-provider:\n    type: http\n")
                self.assertEqual(server.get_config_proxy_provider_names(Path(directory)), {"beta-provider"})
                self.assertEqual(parse.call_count, 2)

